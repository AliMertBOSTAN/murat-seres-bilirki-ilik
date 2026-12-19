import { describe, it, expect, beforeEach } from 'vitest'
import { ALL_FACTORS, FACTOR_BY_ID } from '@/content'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { useCaseStore } from '@/store/caseStore'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { INCELEME_DURUMLARI, type FactorDef, type FactorEntry, type FactorResult, type St02Entry } from '@/engine/types'
import { normalizeCase } from '@/model/case'
import { decideStatus } from '@/engine/status'
import { STATUS_PROFILE_BY_ID } from '@/content'
import { bagVarDer, bagYokDer, belirsizDer, mutalaaTaslagi, siddetVarDer, tamamlanmadiDer, TAKDIR } from '@/lib/mutalaaTaslagi'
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
const BICIM = (m: string) => { expect(m.endsWith(TAKDIR)).toBe(true); expect(m.split(TAKDIR).length).toBe(2); for (const p of m.split('\n')) { expect(p).toMatch(/^[“A-ZÇĞİÖŞÜ0-9]/); expect(p).toMatch(/\.$/) } }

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
    expect(metin({ derece: 'Bağ yok', sinif: 'Asfalt' }).metin).toBe('“Yolun kaplama cinsi” hususunda yapılan incelemede “Asfalt” kaydedilmiştir. Bu hususun olayın oluşumuyla teknik bağlantısı tespit edilmemiş olup olaya etken olmadığı değerlendirilmiştir. Kesin hukuki nitelendirme ve sorumluluk takdiri Sayın Mahkemenin/Hâkimin takdirindedir.')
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
    expect(metin({ derece: 'Doğrudan etkili', incelemeDurumu: 'Yok' }, 'ayrintili').metin).toContain('bulunmadığı kaydedilmiştir')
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
    st().updateEntry(ID, null, { st02: { uzmanlik: ['İnşaat Mühendisliği'] } })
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
