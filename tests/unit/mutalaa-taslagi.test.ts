import { describe, it, expect, beforeEach } from 'vitest'
import { ALL_FACTORS, FACTOR_BY_ID, listItems } from '@/content'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { useCaseStore } from '@/store/caseStore'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { INCELEME_DURUMLARI, type FactorDef, type FactorEntry, type FactorResult, type St02Entry } from '@/engine/types'
import { normalizeCase } from '@/model/case'
import { decideStatus } from '@/engine/status'
import { STATUS_PROFILE_BY_ID } from '@/content'
import { bagVarDer, bagYokDer, belirsizDer, mutalaaTaslagi, siddetVarDer, tamamlanmadiDer, TAKDIR, takdirAnahtari, takdirCumlesi, tedbirAdi } from '@/lib/mutalaaTaslagi'
import { ilgiEki, KONULAR, konuAdi } from '@/lib/mutalaaKonulari'
import { doldurulabilir, taslaklariYaz } from '@/lib/mutalaaYaz'
import { oneriYamasi } from '@/engine/oneri'
import { raporIstegi } from '@/lib/raporKayitlari'

const ST = ALL_FACTORS.filter((f) => f.st02 && !f.legacy && !f.draft), KISI = ALL_FACTORS.filter((f) => !f.st02 && !f.legacy && !f.draft)
const st02Kart = (def: FactorDef, e: St02Entry, ek: Partial<FactorEntry> = {}) => {
  const d = decideStatus(STATUS_PROFILE_BY_ID.get('st02')!, e.derece ?? '')
  return { def, entityIndex: def.perEntity ? 0 : null, entry: { factorId: def.id, st02: e, ...ek } as FactorEntry, result: { durum: d.durum, durumDefined: d.defined, st02: { derece: e.derece ?? '', sinifAd: e.sinif ?? '', somutTespit: '', incelemeDurumu: e.incelemeDurumu ?? '', delilKodlari: '' } } as unknown as FactorResult }
}
const kisiKart = (def: FactorDef, inceleme: string, deger = '', durum?: string) => {
  const d = decideStatus(STATUS_PROFILE_BY_ID.get(def.statusProfile)!, inceleme)
  return { def, entityIndex: def.perEntity ? 0 : null, entry: { factorId: def.id, incelemeDurumu: inceleme } as FactorEntry, result: { durum: durum ?? d.durum, durumDefined: d.defined, incelemeDurumu: inceleme, valueText: deger } as unknown as FactorResult }
}
/** Hiçbir hazır metinde bulunamaz */
const YASAK = /undefined|\bnull\b|(?<![a-zçğıöşü])nan(?![a-zçğıöşü])|\[object|“”|“\s|\s”|  |\?|\.\.|[{}]/i
/** Metnin kendi cümlesinde kusur tayini / kanun atfı olamaz (tırnak içindeki seçenek adı, ör. muayenede “Hafif kusurlu”, serbest) */
const KUSUR = /kusur|suçlu|sayılı .*kanun/i
const tirnaksiz = (m: string) => m.replace(/“[^”]*”/g, '')
const ETKILI = /etken niteliği taşıdığı|katkı sağlayan nitelikte|zorunlu unsur/
const BICIM = (m: string) => { expect(m.endsWith(TAKDIR.ceza)).toBe(true); expect(m.split(TAKDIR.ceza).length).toBe(2); for (const p of m.split('\n')) { expect(p).toMatch(/^[“A-ZÇĞİÖŞÜ0-9]/); expect(p).toMatch(/\.$/) } }

describe('Hazır mütalaa — bütün seçenek birleşimleri', () => {
  it('ST-02: her kart × derece × inceleme durumu × sınıf: cümle seçilen dereceyle uyumlu, yasak ifade yok', () => {
    let n = 0, metinli = 0
    for (const def of ST) {
      const st = def.st02!
      const siniflar = [...new Set(['', ...st.siniflar.map((x) => x.ad)])], incler = ['', ...st.incelemeDurumlari.map((x) => x.metin)]
      // Her sınıf en az bir, her inceleme durumu her dereceyle denenir
      for (const d of st.dereceler) for (let i = 0; i < Math.max(siniflar.length, incler.length); i++) {
        const sinif = siniflar[i % siniflar.length], inc = incler[i % incler.length], tespit = st.somutTespitler.length ? [st.somutTespitler[i % st.somutTespitler.length].metin] : []
        const k = st02Kart(def, { derece: d.ad, sinif, incelemeDurumu: inc, somutTespitler: tespit })
        const kisa = mutalaaTaslagi(k, 'kisa'), uzun = mutalaaTaslagi(k, 'ayrintili')
        n++
        const yer = `${def.id} | ${d.ad} | ${sinif} | ${inc} | ${tespit}`
        expect(!!kisa.metin, yer).toBe(!!uzun.metin)
        if (!kisa.metin) { expect(kisa.uyari, yer).toBeTruthy(); continue }
        metinli++
        for (const m of [kisa.metin, uzun.metin]) {
          expect(m, yer).not.toMatch(YASAK); expect(tirnaksiz(m), yer).not.toMatch(KUSUR); BICIM(m)
          const etkili = ['Katkı sağlayıcı', 'Doğrudan etkili', 'Kritik / zorunlu bağ'].includes(d.ad)
          expect(ETKILI.test(m), yer).toBe(etkili)
          if (d.ad !== 'Bağ yok') expect(m, yer).not.toMatch(/etken olmadığı|etken bir durum bulunmamaktadır/)
          if (d.ad === 'Belirlenemedi') expect(m, yer).toMatch(/kanaat bildiril(e)?memiştir/)
          // Veri eksik / inceleme sürüyor: kesin olumsuz kanaat yok
          if ([inc, sinif, ...tespit].some((x) => x && !/^diğer/i.test(x) && (tamamlanmadiDer(x) && x !== sinif || belirsizDer(x) && (x === inc || x === sinif || tespit.length === 1))) || /aranmadı|incelenmedi/i.test(inc)) expect(m, yer).not.toMatch(/etken olmadığı/)
          if (inc === 'Yok' && sinif && !/yok$|bulunmuyor$|bulunmayan$|değil$|belirlenem|^diğer|uygulanamaz/i.test(sinif)) throw new Error(`var olan sınıf + Yok: ${yer}`)
        }
        // Metin seçimle çelişen bir etiketi taşımaz
        const sec = [sinif, inc, ...tespit]
        if (sec.some(bagVarDer)) expect(d.ad, yer).toMatch(/Katkı|Doğrudan|Kritik/)
        if (sec.some(bagYokDer)) expect(d.ad, yer).toMatch(/Bağ yok|Ortam/)
      }
    }
    expect(n).toBeGreaterThan(10000)
    expect(metinli / n).toBeGreaterThan(0.45)
  }, 60_000)
  it('kişi kartları: her kart × inceleme durumu × listesindeki değer: nedensellik iddia edilmez', () => {
    for (const def of KISI) for (const inc of INCELEME_DURUMLARI) for (const deger of ['', 'Kemer takılı', 'Kemer takılı değil', 'Alkollü', 'Reşit', 'Sağlık taraması Yok', 'İncelenmeli', 'Üstüme geliyor', '2. Kapalı Kasa Dorse (Dry Van/Box Trailer)']) {
      const k = kisiKart(def, inc, deger), yer = `${def.id} | ${inc} | ${deger}`
      for (const t of ['kisa', 'ayrintili'] as const) {
        const x = mutalaaTaslagi(k, t)
        if (!x.metin) { expect(x.uyari, yer).toBeTruthy(); continue }
        expect(x.metin, yer).not.toMatch(YASAK); expect(tirnaksiz(x.metin), yer).not.toMatch(KUSUR); BICIM(x.metin)
        expect(x.metin, yer).not.toMatch(/etken olduğu|doğrudan etkili|etken niteliği/)
        if (inc === 'Yok' || inc === 'Yetersiz') expect(x.metin, yer).not.toMatch(/tespit edilmemiştir/)
        if (inc === 'Aranmadı') expect(x.metin, yer).toContain('kanaat bildirilmemiştir')
        if (inc === 'Belirsiz') expect(x.metin, yer).toContain('kesin kanaat bildirilememiştir')
      }
    }
  }, 60_000)
  it('seçenek sınıflayıcıları birbirini dışlar; "olası", "incelendi", "değil" gibi ifadeler bağ sayılmaz', () => {
    for (const f of ST) for (const x of [...f.st02!.siniflar.map((a) => a.ad), ...f.st02!.somutTespitler.map((a) => a.metin), ...f.st02!.incelemeDurumlari.map((a) => a.metin)]) expect([bagVarDer, bagYokDer, belirsizDer, siddetVarDer, tamamlanmadiDer].filter((g) => g(x)).length, x).toBeLessThanOrEqual(1)
    for (const x of ['Maddenin kaza oluşumuna olası etkisi mevcut', 'Kaza oluşumu bağlantısı incelendi', 'Oluşuma etkili değil', 'Sonuç şiddetine teknik etkisi mevcut', 'Araç hareketine etkili']) expect(bagVarDer(x), x).toBe(false)
    for (const x of ['Teknik bağlantı mevcut', 'Yol geometrisinin kaza oluşumuna doğrudan etkisi belirlendi', 'Gabari/yükleme kaza oluşumunda etkili']) expect(bagVarDer(x), x).toBe(true)
    for (const x of ['Teknik bağlantı bulunmadı', 'Etkisiz', 'Teknik etki tespit edilmedi']) expect(bagYokDer(x), x).toBe(true)
  })
})

describe('Hazır mütalaa — mantık', () => {
  const tip = FACTOR_BY_ID.get('yol-elemanlari.yolun-kaplama-cinsi')!
  const metin = (e: St02Entry, t: 'kisa' | 'ayrintili' = 'kisa') => mutalaaTaslagi(st02Kart(tip, e), t)
  it('sorun yoksa etken olmadığı; varsa derecesine göre; belirlenemediyse kanaat yok', () => {
    expect(metin({ derece: 'Bağ yok', sinif: 'Asfalt' }).metin).toBe('Yolun kaplama cinsi “Asfalt” olarak kaydedilmiştir. Yolun kaplama cinsinin olayın oluşumuyla teknik bağlantısı tespit edilmemiş olup olaya etken olmadığı değerlendirilmiştir. Kesin hukuki nitelendirme ve sorumluluk takdiri Sayın Mahkemenin/Hâkimin takdirindedir.')
    expect(metin({ derece: 'Doğrudan etkili', sinif: 'Asfalt' }).metin).toContain('olayda etken niteliği taşıdığı')
    expect(metin({ derece: 'Belirlenemedi', sinif: 'Asfalt' }).metin).toContain('kesin kanaat bildirilememiştir')
    expect(metin({ sinif: 'Asfalt' }).metin).toBe('')
  })
  it('çelişkide metin yazılmaz, nedeni söylenir', () => {
    for (const e of [{ derece: 'Doğrudan etkili', incelemeDurumu: 'Teknik bağlantı bulunmadı' }, { derece: 'Bağ yok', incelemeDurumu: 'Teknik bağlantı mevcut' }, { derece: 'Katkı sağlayıcı', incelemeDurumu: 'Aranmadı / İncelenmedi' }, { derece: 'Doğrudan etkili', sinif: 'Belirlenemedi' }]) {
      const x = metin(e); expect(x.metin, JSON.stringify(e)).toBe(''); expect(x.uyari).toContain('çelişiyor')
    }
  })
  it('denetim bulguları: ek inceleme gereken konuda kesin kanaat yok; zorunlu unsur cümlesi karşı-olgu kurmaz; uygulanamaz sınıf; yokluk', () => {
    const ek = metin({ derece: 'Bağ yok', sinif: 'Asfalt', incelemeDurumu: 'Ek teknik inceleme gerekli' })
    expect(ek.metin).toContain('Bu aşamada'); expect(ek.uyari).toBeTruthy()
    for (const sinif of ['Teknik veri bulunamadı', 'Veri yetersiz', 'Plaka belirlenememiş']) expect(metin({ derece: 'Bağ yok', sinif }).metin, sinif).toContain('kesin kanaat bildirilememiştir')
    for (const e of [{ derece: 'Doğrudan etkili', incelemeDurumu: 'Ek inceleme gerekli' }, { derece: 'Doğrudan etkili', sinif: 'Uygulanamaz' }, { derece: 'Bağ yok', sinif: 'Kontrol kaybına katkı' }, { derece: 'Katkı sağlayıcı', sinif: 'Asfalt', incelemeDurumu: 'Yok' }, { derece: 'Kritik / zorunlu bağ', incelemeDurumu: 'Teknik kusur bulunmadı' }]) expect(metin(e).metin, JSON.stringify(e)).toBe('')
    expect(metin({ derece: 'Kritik / zorunlu bağ', sinif: 'Asfalt' }).metin).not.toContain('bulunmasaydı')
    expect(metin({ derece: 'Doğrudan etkili', incelemeDurumu: 'Yok' }, 'ayrintili').metin).toContain('incelemede “Yok” kaydedilmiştir')
    expect(metin({ derece: 'Belirlenemedi', incelemeDurumu: 'Uygulanamaz' }).metin).not.toContain('Mevcut veriler')
    expect(metin({ derece: 'Bağ yok', sinif: 'Diğer: ........' }, 'ayrintili').metin).not.toContain('Diğer')
    expect(metin({ derece: 'Bağ yok', incelemeDurumu: 'Sonuç şiddetine teknik etkisi mevcut' }).metin).toContain('olayın oluşumu yönünden etken olmadığı')
  })
  it('incelenmeyen konuda tespit sıralanmaz; sonucun ağırlığı oluşumdan ayrı tutulur', () => {
    const x = metin({ derece: 'Bağ yok', incelemeDurumu: 'Aranmadı / İncelenmedi', somutTespitler: ['Kaplama olay alanı boyunca aynı'] }, 'ayrintili')
    expect(x.metin).not.toContain('somut tespitler'); expect(x.uyari).toBeTruthy()
    expect(metin({ derece: 'Bağ yok', incelemeDurumu: 'Sonuç şiddetine teknik etkisi mevcut' }).metin).toContain('olayın oluşumundan ayrı')
  })
  it('yöneticinin değiştirdiği kuralla durum dereceye uymuyorsa metin yazılmaz', () => {
    const k = st02Kart(tip, { derece: 'Bağ yok', sinif: 'Asfalt' }); k.result.durum = 'ETKEN'
    expect(mutalaaTaslagi(k, 'kisa')).toMatchObject({ metin: '' })
  })
  it('kişi kartı: kemer oluşuma değil sonuca da bağlanır; geçmiş kayıt bulgu sayılmaz; karışmış liste değeri metne girmez', () => {
    const f = (id: string) => FACTOR_BY_ID.get(id)!
    expect(mutalaaTaslagi(kisiKart(f('surucu.emniyet-kemeri'), 'Yok'), 'kisa').metin).toMatch(/sonucunun ağırlığına etkisi/)
    for (const id of ['surucu.emniyet-kemeri', 'yolcu.yolcunun-emniyet-kemeri', 'surucu.surucu-kisisel-koruyucu-ekipmanlari']) for (const i of INCELEME_DURUMLARI) expect(mutalaaTaslagi(kisiKart(f(id), i), 'ayrintili').metin).not.toContain('oluşum')
    const g = mutalaaTaslagi(kisiKart(f('surucu.surucunun-daha-once-kazasi-varmi'), 'Yok'), 'kisa')
    expect(g.metin).toContain('teknik bir bulgu niteliği taşımamaktadır'); expect(g.uyari).toContain('ETKEN sayıyor')
    expect(mutalaaTaslagi(kisiKart(f('yaya.yayanin-kilosu'), 'Var', 'Kemer takılı'), 'kisa').metin).not.toContain('Kemer')
    expect(mutalaaTaslagi(kisiKart(f('yolcu.yolcunun-emniyet-kemeri'), 'Var', 'Kemer takılı değil'), 'kisa').metin).toBe('')
  })
})

describe('Hazır mütalaa — dosyadaki yaşamı', () => {
  const ID = 'yol-elemanlari.yolun-tipi', st = () => useCaseStore.getState()
  const kart = () => evaluateAll(st().caseData, S).get(keyOf(ID, null))!
  beforeEach(() => useCaseStore.setState({ caseData: normalizeCase({}) }))
  it('seçim yapılınca boş kutu dolar, seçim değişince güncellenir, üstüne yazılınca sabitlenir', () => {
    st().updateEntry(ID, null, { st02: { derece: 'Bağ yok' } })
    expect(kart().entry!.muteala).toContain('etken olmadığı')
    expect(st().caseData.factorEntries[0].muteala).toBe('')
    st().updateEntry(ID, null, { st02: { derece: 'Doğrudan etkili' } })
    expect(kart().entry!.muteala).toContain('doğrudan etkili')
    st().updateEntry(ID, null, { muteala: 'Benim metnim', mutalaaTaslak: null })
    st().updateEntry(ID, null, { st02: { derece: 'Bağ yok' } })
    expect(kart().entry!.muteala).toBe('Benim metnim')
    // Bilerek boşaltılan kutu yeniden dolmaz
    st().updateEntry(ID, null, { muteala: '', mutalaaTaslak: null })
    st().updateEntry(ID, null, { st02: { derece: 'Ortam belirleyici' } })
    expect(kart().entry!.muteala).toBe('')
  })
  it('yazılmış mütalaaya, seçim dışı değişikliğe ve modül önerisine dokunmaz', () => {
    st().updateEntry(ID, null, { st02: { tedbirler: ['Güneş gözlüğü'] }, sorumlu: 'Sürücü', ekBilirkisi: ['İnşaat Mühendisliği'] })
    expect(st().caseData.factorEntries[0].mutalaaTaslak).toBeUndefined()
    st().updateEntry(ID, null, { st02: { derece: 'Bağ yok' }, muteala: 'Modül metni' })
    expect(kart().entry!.muteala).toBe('Modül metni')
  })
  it('önceden yazılmış mütalaa korunur: her seçim değişikliğinde, toplu doldurmada, dondurulan kopyada ve öneride', () => {
    const METIN = '  Eskiden yazdığım mütalaa.\n\nİkinci paragraf; “tırnaklı”. '
    const KISI = 'surucu.emniyet-kemeri'
    const c = normalizeCase({ suruculer: [{}], factorEntries: [{ factorId: ID, entityIndex: null, muteala: METIN, st02: { derece: 'Bağ yok' } }, { factorId: KISI, entityIndex: 0, incelemeDurumu: 'Var', muteala: METIN }] })
    useCaseStore.setState({ caseData: c })
    for (const d of ['Doğrudan etkili', 'Belirlenemedi', '']) st().updateEntry(ID, null, { st02: { derece: d, sinif: 'Cadde', incelemeDurumu: 'Belirsiz', somutTespitler: ['x'] } })
    for (const i of ['Yok', 'Aranmadı', '']) st().updateEntry(KISI, 0, { incelemeDurumu: i, selectedValue: 'Kemer takılı' })
    const son = st().caseData, all = evaluateAll(son, S)
    for (const e of son.factorEntries) { expect(e.muteala).toBe(METIN); expect(e.mutalaaTaslak).toBeUndefined() }
    for (const k of [keyOf(ID, null), keyOf(KISI, 0)]) expect(all.get(k)!.entry!.muteala).toBe(METIN)
    expect(doldurulabilir(all.values(), son)).toEqual([])
    expect((raporIstegi(son).snapshot as typeof son).factorEntries.map((e) => e.muteala)).toEqual([METIN, METIN])
    expect(oneriYamasi(FACTOR_BY_ID.get(ID)!, son.factorEntries[0], { moduleId: 'm', moduleVersion: '1', title: '', summary: '', muteala: 'Öneri' } as never).muteala).toBe(`${METIN}\nÖneri`)
    // Hazır metin ise öneriye karışıp sabitlenmez
    expect(oneriYamasi(FACTOR_BY_ID.get(ID)!, { ...son.factorEntries[0], muteala: 'hazır', mutalaaTaslak: 'kisa' }, { moduleId: 'm', moduleVersion: '1', title: '', summary: '', muteala: 'Öneri' } as never).muteala).toBe('Öneri')
  })
  it('eski dosya kendiliğinden değişmez; toplu doldurmaya aday gösterilir; dondurulan kopyada metin düz yazılıdır', () => {
    const c = normalizeCase({ factorEntries: [{ factorId: ID, entityIndex: null, st02: { derece: 'Bağ yok' } }] })
    const all = evaluateAll(c, S)
    expect(all.get(keyOf(ID, null))!.entry!.muteala ?? '').toBe('')
    expect(doldurulabilir(all.values(), c).map((k) => k.def.id)).toEqual([ID])
    expect(taslaklariYaz(c, S)).toBe(c)
    const d = { ...c, factorEntries: [{ ...c.factorEntries[0], mutalaaTaslak: 'kisa' as const }] }
    const kopya = (raporIstegi(d).snapshot as typeof d).factorEntries[0]
    expect(kopya.muteala).toContain('etken olmadığı'); expect('mutalaaTaslak' in kopya).toBe(false)
  })
})

describe('Hazır mütalaa — başlığa özel ve bütün seçimlere duyarlı', () => {
  const ALAN = ['Makine Mühendisliği', 'İnşaat Mühendisliği']
  const EKB = 'Bu hususta ek bilirkişi incelemesi (“Makine Mühendisliği” ve “İnşaat Mühendisliği”) yapılması gerektiği değerlendirilmektedir.'
  it('etkin her ST-02 kartının kendi adı var; adlar benzersiz; varlığa bağlı ad numarayla başlar', () => {
    expect(ST.filter((f) => !KONULAR[f.id]).map((f) => f.id)).toEqual([])
    expect(Object.keys(KONULAR).filter((id) => !FACTOR_BY_ID.get(id)?.st02)).toEqual([])
    expect(new Set(Object.values(KONULAR).map((k) => k.ad)).size).toBe(Object.keys(KONULAR).length)
    for (const f of [...ST, ...KISI]) if (f.perEntity) {
      const m = mutalaaTaslagi(f.st02 ? st02Kart(f, { derece: 'Bağ yok' }) : kisiKart(f, 'Aranmadı'), 'kisa').metin
      expect(m, f.id).toMatch(/^1\. (aracın|araçtaki|araca|sürücünün|yolcunun|yayanın) /)
    }
    expect(konuAdi('Özel kart', true, 'arac', 1)).toEqual({ yalin: '2. araç bakımından “Özel kart” hususu', ilgi: '2. araç bakımından “Özel kart” hususunun' })
  })
  it('ilgi eki', () => {
    for (const [a, b] of [['kaplama cinsi', 'kaplama cinsinin'], ['durumu', 'durumunun'], ['görülebilirlik', 'görülebilirliğin'], ['son hâli', 'son hâlinin'], ['hususlar', 'hususların'], ['bulunduğu yer', 'bulunduğu yerin'], ['görüş', 'görüşün']]) expect(ilgiEki(a)).toBe(b)
  })
  it('ST-02: her kartta her seçim alanı ayrıntılı metni değiştirir, kaldırılınca eski hâline döner', () => {
    for (const def of ST) {
      const taban: St02Entry = { derece: 'Belirlenemedi' }, m = (e: St02Entry, ek: Partial<FactorEntry> = {}) => { const k = st02Kart(def, { ...taban, ...e }, ek); k.result.st02!.delilKodlari = (e.delilKodlari ?? []).join('; '); return mutalaaTaslagi(k, 'ayrintili').metin }
      const once = m({})
      const haller = [m({ tedbirler: ['Güneş gözlüğü'] }), m({ delilKodlari: ['D-001'] }), m({ somutTespitler: ['Tespit örneği'] }), m({ incelemeDurumu: 'Tespit edildi' }), m({ derece: 'Ortam belirleyici' }), m({ sinif: 'Örnek sınıf' }), m({}, { sorumlu: 'Sürücü' }), m({}, { hakimSavciTespit: 'Dosya Üzerinden' }), m({}, { ekBilirkisi: ['Yol Bilirkişisi'] })]
      expect(new Set([once, ...haller]).size, def.id).toBe(haller.length + 1)
      for (const h of haller) { expect(h).not.toMatch(YASAK); BICIM(h) }
      expect(m({})).toBe(once)
      // Karttan kaldırılan eski seçim metni değiştirmez
      expect(m({ uzmanlik: ALAN })).toBe(once)
    }
  })
  it('kişi kartları: her kartta her seçim alanı ayrıntılı metni değiştirir', () => {
    for (const def of KISI) {
      const m = (ek: Partial<FactorEntry>) => { const k = kisiKart(def, 'Belirsiz'); Object.assign(k.entry, ek); return mutalaaTaslagi(k, 'ayrintili').metin }
      const t = { yontemler: [], puanlar: [] }
      const haller = [{}, { sorumlu: 'Sürücü' }, { hakimSavciTespit: 'Dosya Üzerinden' }, { ekBilirkisi: ['Sağlık Bilirkişisi'] }, { altSecim: 'Seçim' }, { tespit: { ...t, yontemler: ['Kamera kayıtları,'] } }, { tespit: { ...t, delilKodu: 'D-001' } }, { tespit: { ...t, dogrulama: 'Doğrulandı' } }].map(m)
      expect(new Set(haller).size, def.id).toBe(haller.length)
      for (const h of haller) { expect(h).not.toMatch(YASAK); BICIM(h) }
    }
  })
  it('ek bilirkişi isteği ayrıntılı metne girer, seçilmeyen bir şey eklemez; kısa metne girmez; mühendislik adı da bilirkişi adı da cümleye uyar', () => {
    const f = FACTOR_BY_ID.get('arac-st02.arac-fren-sistemleri')!, m = (derece: string, t: 'kisa' | 'ayrintili' = 'ayrintili', ekBilirkisi = ALAN) => mutalaaTaslagi(st02Kart(f, { derece }, { ekBilirkisi }), t).metin
    for (const d of ['Bağ yok', 'Doğrudan etkili', 'Katkı sağlayıcı', 'Ortam belirleyici', 'Belirlenemedi']) { expect(m(d), d).toContain(EKB); expect(m(d), d).not.toContain('yeniden ele alınmalıdır') }
    expect(m('Bağ yok', 'kisa')).not.toContain('Mühendisliği')
    expect(m('Bağ yok', 'ayrintili', ['Yol Bilirkişisi', 'Yol Bilirkişisi'])).toContain('ek bilirkişi incelemesi (“Yol Bilirkişisi”) yapılması')
    expect(m('Bağ yok', 'ayrintili', [])).not.toMatch(/bilirkişi/i)
    for (const durum of ['Yok', 'Var']) { const k = kisiKart(FACTOR_BY_ID.get('surucu.psikoteknik')!, durum); k.entry.ekBilirkisi = ['Sağlık Bilirkişisi']
    expect(mutalaaTaslagi(k, 'ayrintili').metin).toMatch(/ek bilirkişi incelemesi \(“Sağlık Bilirkişisi”\) yapılması gerektiği değerlendirilmektedir\.\n/) }
  })
  it('denetim bulguları (2): tedbir adı, çok gruplu sınıf, not / yokluk / uygulanamaz sınıfı, araştırılmayan kayıt, doğrulama', () => {
    // Muhatabıyla başlayan madde muhatabın adına kısalmaz; cümle kısaltmada ve noktalı virgülde kesilmez
    expect(tedbirAdi('Islak — İdare: Yolun eğimini standartta tutmak (drenaj). İkinci cümle.')).toBe('Islak — İdare: Yolun eğimini standartta tutmak (drenaj)')
    expect(tedbirAdi('Çok şeritli yol — Şerit genişliklerinin standartlara (genellikle min. 3.25 - 3.50 m) uygun olması gereklidir.')).toContain('3.50 m) uygun olması gereklidir')
    expect(tedbirAdi('Minibüs — Sürücü hız limitlerine riayet etmek; işletmeci ise emniyet donanımını sağlamak zorundadır.')).toContain('işletmeci ise')
    expect(tedbirAdi('Gündüz — Görüş Alanının Açık Tutulması: Trafik sahasında görüşü engelleyen unsurlar kaldırılmalıdır.')).toBe('Görüş Alanının Açık Tutulması')
    for (const t of new Set(ST.flatMap((x) => x.st02!.tedbirler.map((y) => y.metin)))) expect(tedbirAdi(t), t).not.toMatch(/^(İdare|Sürücü|Yol|Kolluk)( \/ [\p{L} ]+)?$|\(genellikle min$/u)
    const kart = (id: string, e: St02Entry, t: 'kisa' | 'ayrintili' = 'kisa') => mutalaaTaslagi(st02Kart(FACTOR_BY_ID.get(id)!, e), t)
    expect(kart('yol-elemanlari.yolun-yuzeyi', { derece: 'Bağ yok', tedbirler: ['Islak — İdare: Yolun eğimini standartta tutmak.'] }, 'ayrintili').metin).toContain('Tedbir yönünden kaydedilen maddeler: “Islak — İdare: Yolun eğimini standartta tutmak”.')
    // Grubu olmadan anlamsız kalan sınıf grubuyla yazılır; birden çok grupta geçen ad yalın kalır
    const lastik = kart('arac-st02.lastik-ve-jant-incelemesi', { derece: 'Katkı sağlayıcı', sinif: 'Sol ön; Düşük; Belirlenemedi' }).metin
    expect(lastik).toContain('“Lastik Konumu: Sol ön” ve “Lastik Basıncı: Düşük” kaydedilmiştir'); expect(lastik).not.toContain('Belirlenemedi')
    expect(kart('yol-elemanlari.virajli-yol', { derece: 'Bağ yok', sinif: 'Sağa viraj' }).metin).toContain('“Sağa viraj” olarak')
    // Sınıf listesine karışmış kullanım notu sınıf gibi yazılmaz
    expect(kart('yol-elemanlari.yolun-kesitsel-yapisal-duzeni', { derece: 'Bağ yok', sinif: 'Bölünmüş yol; Bu alan da gerektiğinde çoklu seçimli kullanılmalıdır.' }).metin).not.toContain('kullanılmalıdır')
    // Konunun olayda bulunmadığını söyleyen sınıf olayın koşulu ya da etkeni olamaz
    for (const derece of ['Ortam belirleyici', 'Doğrudan etkili']) expect(kart('yol-elemanlari.yolda-calisma', { derece, sinif: 'Çalışma bulunmuyor' }), derece).toMatchObject({ metin: '' })
    expect(kart('yol-elemanlari.yolda-calisma', { derece: 'Bağ yok', sinif: 'Çalışma bulunmuyor' }).metin).toContain('etken olmadığı')
    expect(kart('yol-elemanlari.yolda-aydinlatma-durumu', { derece: 'Doğrudan etkili', sinif: 'Aydınlatma mevcut değil' }).metin).toContain('doğrudan etkili')
    // Bir grubun "Uygulanamaz"ı öteki sınıfları örtmez
    const korna = kart('arac-st02.korna-ve-sesli-ikaz-sistemi-incelemesi', { derece: 'Bağ yok', sinif: 'Elektrikli korna; İşlevsel; Uygulanamaz' }).metin
    expect(korna).toContain('Elektrikli korna'); expect(korna).not.toContain('uygulanabilir nitelikte değildir')
    // Araştırılmayan / aktarılacak kayıtta kesin olumsuz kanaat yok
    expect(kart('arac-st02.zorunlu-trafik-sigortasi', { derece: 'Bağ yok', sinif: 'Araştırılmadı' }).metin).toContain('kesin kanaat bildirilememiştir')
    expect(kart('arac-st02.zorunlu-trafik-sigortasi', { derece: 'Bağ yok', incelemeDurumu: 'İlgili teknik inceleme alanına aktarılacak' }).metin).toContain('Bu aşamada')
    // Kayıt başlığı "ortam" seçilince de, koruyucu donanım oluşuma bağlanınca da uyarılır
    expect(kart('yol-elemanlari.kaza-yeri-isaretleme', { derece: 'Ortam belirleyici' }).uyari).toContain('kayıt veya belge')
    expect(kart('arac-st02.aracin-fenni-muayenesi', { derece: 'Doğrudan etkili' }).uyari).toContain('kayıt veya belge')
    expect(kart('arac-st02.aracin-emniyet-kemeri', { derece: 'Kritik / zorunlu bağ' }).uyari).toContain('sonucunun ağırlığını')
    expect(kart('arac-st02.aracin-emniyet-kemeri', { derece: 'Bağ yok' }).uyari).toBeUndefined()
    // Kişi kartı
    const f = (id: string) => FACTOR_BY_ID.get(id)!, kisi = (id: string, inc: string, ek: Partial<FactorEntry> = {}, deger = '') => { const k = kisiKart(f(id), inc, deger); Object.assign(k.entry, ek); return mutalaaTaslagi(k, 'ayrintili').metin }
    const dog = { tespit: { yontemler: [], puanlar: [], dogrulama: 'Doğrulandı' } }
    expect(kisi('surucu.psikoteknik', 'Belirsiz', dog)).toContain('Tespit doğrulama kaydı: “Doğrulandı”.'); expect(kisi('surucu.psikoteknik', 'Belirsiz', dog)).not.toContain('Tespit doğrulanmıştır')
    expect(kisi('surucu.psikoteknik', 'Var', dog)).toContain('Tespit doğrulanmıştır.')
    expect(kisi('surucu.emniyet-kemeri', 'Yok')).toContain('1. sürücünün emniyet kemeri kullanımının bulunmadığı kaydedilmiştir')
    expect(kisi('surucu.surucunun-cinsiyeti-yasi', 'Yok')).toContain('Bu kaydın bulunmaması tek başına olayın oluşumuna ilişkin bir tespit içermemektedir.')
    for (const d of ['2. Kapalı Kasa Dorse (Dry Van/Box Trailer)', '5. Tanker Dorse']) expect(kisi('arac.kapali-kasa-dorse-dry-van-box-trailer', 'Var', {}, d), d).toContain(`Kaydedilen değer: “${d.slice(3)}”.`)
  })
  it('her tedbir, sorumlu ve hâkim / savcı seçeneği düzgün cümle kurar', () => {
    const liste = (id: string) => listItems(id, {})
    const tedbirler = new Set(ST.flatMap((f) => f.st02!.tedbirler.map((t) => t.metin)))
    for (const t of tedbirler) { const a = tedbirAdi(t); expect(a.length, t).toBeGreaterThan(2); const m = mutalaaTaslagi(st02Kart(ST[0], { derece: 'Bağ yok', tedbirler: [t] }), 'ayrintili').metin; expect(m, t).not.toMatch(YASAK); BICIM(m) }
    for (const derece of ['Bağ yok', 'Doğrudan etkili', 'Belirlenemedi']) {
      for (const sorumlu of liste('sorumlu')) { const m = mutalaaTaslagi(st02Kart(ST[0], { derece }, { sorumlu }), 'ayrintili').metin; expect(m).toMatch(/sorumlu/i); expect(m).not.toMatch(YASAK); BICIM(m) }
      for (const hakimSavciTespit of liste('hakim-savci-tespit')) { const m = mutalaaTaslagi(st02Kart(ST[0], { derece }, { hakimSavciTespit }), 'ayrintili').metin; expect(m).not.toMatch(/Trafından|yapılasına|bölümünde/); BICIM(m) }
    }
  })
  it('incelenmeyen konuda "tespit dosya üzerinden yapılmıştır" yazılmaz', () => {
    expect(mutalaaTaslagi(st02Kart(ST[0], { derece: 'Bağ yok', incelemeDurumu: 'Aranmadı / İncelenmedi' }, { hakimSavciTespit: 'Dosya Üzerinden' }), 'ayrintili').metin).not.toContain('yapılmıştır')
  })
  it('kayıt / belge başlığı etkili seçilirse uyarır', () => {
    const u = (id: string) => mutalaaTaslagi(st02Kart(FACTOR_BY_ID.get(id)!, { derece: 'Doğrudan etkili' }), 'kisa').uyari
    expect(u('arac-st02.kasko-sigortasi')).toContain('kayıt veya belge'); expect(u('arac-st02.arac-fren-sistemleri')).toBeUndefined()
  })
  it('son cümle dosya türüne göre, yöneticinin metniyle ve her çıktıda aynı; boş bırakılırsa yazılmaz', () => {
    expect(takdirCumlesi({ dosyaTuru: 'ceza' })).toContain('Sayın Mahkemenin/Hâkimin'); expect(takdirCumlesi({ dosyaTuru: 'savcilik' })).toContain('Sayın Cumhuriyet Başsavcılığının'); expect(takdirCumlesi(undefined)).toBe(TAKDIR.ceza)
    const ID = 'yol-elemanlari.yolun-tipi'
    for (const tur of ['ceza', 'hukuk', 'savcilik', 'icra'] as const) for (const t of ['kisa', 'ayrintili'] as const) {
      const c = normalizeCase({ dosya: { dosyaTuru: tur }, factorEntries: [{ factorId: ID, entityIndex: null, st02: { derece: 'Bağ yok' }, mutalaaTaslak: t }] } as never)
      const oku = (s: typeof S) => evaluateAll(c, s).get(keyOf(ID, null))!.entry!.muteala!
      expect(oku(S).endsWith(TAKDIR[tur])).toBe(true)
      expect(taslaklariYaz(c, S).factorEntries[0].muteala).toBe(oku(S))
      expect(oku({ ...S, textOverrides: { [takdirAnahtari(tur)]: 'Yöneticinin cümlesi.' } }).endsWith('Yöneticinin cümlesi.')).toBe(true)
      expect(oku({ ...S, textOverrides: { [takdirAnahtari(tur)]: '' } })).not.toContain('takdir')
    }
  })
})
