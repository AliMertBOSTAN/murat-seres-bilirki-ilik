import { describe, it, expect, beforeEach } from 'vitest'
import { ALL_FACTORS, CONTENT_VERSION, FACTOR_BY_ID, effectiveProfiles, listItems } from '@/content'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { useCaseStore } from '@/store/caseStore'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { INCELEME_DURUMLARI, type FactorDef, type FactorEntry, type FactorResult, type St02Entry } from '@/engine/types'
import { normalizeCase, type CaseData } from '@/model/case'
import { evaluateFactor } from '@/engine/factor'
import { buildSummary } from '@/engine/summary'
import { raporModeli } from '@/lib/raporModeli'
import { udfIcerigi } from '@/lib/udf'
import { decideStatus } from '@/engine/status'
import { STATUS_PROFILE_BY_ID } from '@/content'
import { bagVarDer, bagYokDer, belirsizDer, mutalaaTaslagi, siddetVarDer, tamamlanmadiDer, TAKDIR, takdirAnahtari, takdirCumlesi, tedbirAdi } from '@/lib/mutalaaTaslagi'
import { ilgiEki, KONULAR, konuAdi, kullanilabilirAd, ozelAdEki, varlikKimligi } from '@/lib/mutalaaKonulari'
import { doldurulabilir, taslaklariYaz } from '@/lib/mutalaaYaz'
import { oneriYamasi } from '@/engine/oneri'
import { raporIstegi } from '@/lib/raporKayitlari'

const ST = ALL_FACTORS.filter((f) => f.st02 && !f.legacy && !f.draft), KISI = ALL_FACTORS.filter((f) => !f.st02 && !f.legacy && !f.draft)
const st02Kart = (def: FactorDef, e: St02Entry, ek: Partial<FactorEntry> = {}) => {
  const d = decideStatus(STATUS_PROFILE_BY_ID.get('st02')!, e.derece ?? '')
  return { def, entityIndex: def.perEntity ? 0 : null, entry: { factorId: def.id, st02: e, ...ek } as FactorEntry, result: { durum: d.durum, durumDefined: d.defined, st02: { derece: e.derece ?? '', sinifAd: e.sinif ?? '', somutTespit: '', incelemeDurumu: e.incelemeDurumu ?? '', delilKodlari: '' } } as unknown as FactorResult }
}
const kisiKart = (def: FactorDef, inceleme: string, deger = '', durum?: string) => {
  // 22.12.2026: bu kartlarda durumu derece belirler; yalnız İnceleme Durumu seçiliyken durum boştur
  const dereceli = STATUS_PROFILE_BY_ID.get(def.statusProfile)!.input === 'nedensellikDerecesi', d = decideStatus(STATUS_PROFILE_BY_ID.get(def.statusProfile)!, dereceli ? '' : inceleme)
  return { def, entityIndex: def.perEntity ? 0 : null, entry: { factorId: def.id, incelemeDurumu: inceleme } as FactorEntry, result: { durum: durum ?? d.durum, durumDefined: d.defined, durumGirdisi: dereceli ? 'derece' : 'inceleme', durumSecimi: dereceli ? '' : inceleme, incelemeDurumu: inceleme, valueText: deger } as unknown as FactorResult }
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
    expect(metin({})).toEqual({ metin: '' })
  })
  it('derece seçilmeden: kaydedileni aktarır, bağ konusunda sonuç bildirmez, eksik derece söylenir', () => {
    const x = metin({ sinif: 'Asfalt' })
    expect(x.metin).toBe(`Yolun kaplama cinsi “Asfalt” olarak kaydedilmiştir. Bu hususun olayla ilişkisi, diğer teknik bulgularla birlikte değerlendirilmelidir. ${TAKDIR.ceza}`)
    expect(x.uyari).toContain('Nedensellik derecesi seçilmedi')
    expect(metin({ incelemeDurumu: 'Aranmadı / İncelenmedi' }).metin).toContain('incelenmemiştir')
    expect(metin({ incelemeDurumu: 'Belirsiz' }).metin).toContain('kesin kanaat bildirilememiştir')
    expect(metin({ sinif: 'Asfalt' }, 'ayrintili').metin).not.toContain('Nedensellik derecesi')
    expect(metin({ tedbirler: ['x'] })).toMatchObject({ metin: '', uyari: expect.stringContaining('nedensellik derecesi seçin') })
  })
  it('2.28, 2.29 ve bütün yol / araç kartları: derecesiz hiçbir seçim sessiz kalmaz, hiçbiri sonuç iddia etmez', () => {
    for (const id of ['yol-elemanlari.gorus-mesafesi-ve-gorulebilirlik-alani', 'yol-elemanlari.drenaj-ve-su-tahliyesi']) expect(ST.some((f) => f.id === id), id).toBe(true)
    for (const def of ST) {
      const s = def.st02!
      let metinli = 0
      const secimler: St02Entry[] = [...s.siniflar.map((x) => ({ sinif: x.ad })), ...s.incelemeDurumlari.map((x) => ({ incelemeDurumu: x.metin })), ...s.somutTespitler.map((x) => ({ somutTespitler: [x.metin] })),
        ...s.siniflar.map((x, i) => ({ sinif: x.ad, incelemeDurumu: s.incelemeDurumlari[i % Math.max(1, s.incelemeDurumlari.length)]?.metin, somutTespitler: s.somutTespitler.length ? [s.somutTespitler[i % s.somutTespitler.length].metin] : [] }))]
      for (const e of secimler) for (const t of ['kisa', 'ayrintili'] as const) {
        const x = mutalaaTaslagi(st02Kart(def, { ...e, derece: '' }), t), yer = `${def.id} ${JSON.stringify(e)} ${t}`
        if ([e.sinif, e.incelemeDurumu, ...(e.somutTespitler ?? [])].some(Boolean)) expect(x.uyari, yer).toBeTruthy()
        if (!x.metin) continue
        metinli++
        expect(x.metin, yer).not.toMatch(YASAK); BICIM(x.metin)
        expect(tirnaksiz(x.metin), yer).not.toMatch(KUSUR); expect(tirnaksiz(x.metin), yer).not.toMatch(/etken|zorunlu unsur|katkı sağlayan|tespit edilmemiş/)
      }
      expect(metinli, def.id).toBeGreaterThan(0)
    }
  }, 60_000)
  it('derece kaldırılınca eski sonuç cümlesi kalmaz', () => {
    expect(metin({ derece: 'Doğrudan etkili', sinif: 'Asfalt' }).metin).toContain('etken niteliği')
    expect(metin({ derece: '', sinif: 'Asfalt' }).metin).not.toContain('etken')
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
    expect(g.metin).toContain('teknik bir bulgu niteliği taşımamaktadır'); expect(g.uyari).toContain('Nedensellik derecesi seçilmedi'); expect(g.uyari).not.toContain('ETKEN')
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
      expect(m, f.id).toMatch(/^1\. (aracın|araçtaki|araca|sürücünün|yolcunun|yayanın|yayaya) /)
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

/* ── Ad / plaka ve kişi kartlarının yeni bölümleri (22.12.2026) ── */
const AD = { surucu: 'Ahmet YILMAZ', yolcu: 'Ayşe KAYA', yaya: 'Mehmet DEMİR', plaka: '06 ABC 123' }
const TC = ['12345678901', '10987654321', '11122233344']
/** Adı, plakası ve karta bağlı Veri Girişi bilgileri dolu dosya */
const DOLU = {
  kazaYeri: { tarih: '2026-05-10' },
  araclar: [{ plaka: AD.plaka }, {}],
  suruculer: [{ adi: AD.surucu, tckn: TC[2], cinsiyet: 'Erkek', dogumTarihi: '1980-03-12', boy: 180, kilo: 82, tenGozRengi: 'Esmer', belgeDurumu: 'Belgesi var', belgeNo: '987654', adaylik: 'Aday değil', alkol: '0,00', koruyucuTertibat: 'Kask', kazaSonucu: 'Yaralı', ogrenim: 'Lise', meslek: 'Şoför', psikoFizikselSuphe: 'Tespit edilmedi', egitim: 'SRC 2', ozelTertibat: 'Gözlük' }, {}],
  yolcular: [{ adSoyad: AD.yolcu, tckn: TC[0], dogumTarihi: '2015-06-01', aractaYer: 'Arka sağ koltuk', guvenlikEkipmani: 'Çocuk koltuğu', kazaSonucu: 'Yaralı' }, {}],
  yayalar: [{ adSoyad: AD.yaya, tckn: TC[1], dogumTarihi: '1950-01-20', cinsiyet: 'Erkek', boy: 170, kilo: 75, giysi: 'Koyu renk mont', carpilmaNoktasi: 'Sağ ön tampon', alkol: '1,20 promil', saglikDurumu: 'İşitme kaybı', kazaSonucu: 'Ölü', kazadakiIzler: 'Sol bacakta kırık', tespitler: 'Yaya geçidi dışında karşıya geçiyordu', kurallar: 'Yaya geçidini kullanmamak', kusurlar: 'Geçit dışından geçmek', kazaOncesiHareket: 'Soldan sağa koşarak geçiş', sorumlulukKuranIlliyet: 'Aniden yola çıkma' }, {}],
}
const dosya = (ek: Partial<CaseData> = {}, entries: FactorEntry[] = []) => normalizeCase({ ...structuredClone(DOLU), ...ek, factorEntries: entries } as never)
const BOS = () => normalizeCase({ araclar: [{}, {}], suruculer: [{}, {}], yolcular: [{}, {}], yayalar: [{}, {}] } as never)
/** Dosyadaki kartın hazır mütalaası (kayıt verilirse dosyadaki yerine o kullanılır) */
const yazi = (c: CaseData, id: string, idx: number | null, tur: 'kisa' | 'ayrintili' = 'kisa', kayit?: Partial<FactorEntry>) => {
  const def = FACTOR_BY_ID.get(id)!
  const entry = kayit ? ({ factorId: id, entityIndex: idx, ...kayit } as FactorEntry) : c.factorEntries.find((e) => e.factorId === id && (e.entityIndex ?? null) === idx)
  const result = evaluateFactor(def, entry, { caseData: c as never, profiles: effectiveProfiles(S), settings: S.engine, contentVersion: CONTENT_VERSION })
  return { ...mutalaaTaslagi({ def, entityIndex: idx, entry, result }, tur, undefined, c), durum: result.durum }
}
const KISILER = KISI.filter((f) => f.perEntity === 'surucu' || f.perEntity === 'yolcu' || f.perEntity === 'yaya')
const YOLCU_YAYA = KISILER.filter((f) => f.perEntity !== 'surucu')
const DERECELER = ['Bağ yok', 'Ortam belirleyici', 'Katkı sağlayıcı', 'Doğrudan etkili', 'Kritik / zorunlu bağ', 'Belirlenemedi']
/** ST-02 kartlarıyla aynı karşılıklar */
const dereceDurumu = (d: string) => (d === 'Doğrudan etkili' ? 'ETKEN' : ['Bağ yok', 'Belirlenemedi'].includes(d) ? 'ETKEN DEĞİL' : 'İNCELENMELİ')
const ADSIZ = new Set(['yolcu.adi-soyadi', 'yaya.adi-soyadi'])

describe('Hazır mütalaa — kişinin adı ve aracın plakası', () => {
  it('özel ada hâl eki: ünlü uyumu, kaynaştırma, büyük harf ve İ / I, baş harf, sayı, noktalama', () => {
    const ornekler: [string, string, string][] = [
      ['Ahmet YILMAZ', 'Ahmet YILMAZ’ın', 'Ahmet YILMAZ’a'], ['Ayşe KAYA', 'Ayşe KAYA’nın', 'Ayşe KAYA’ya'], ['Ali ÇELİK', 'Ali ÇELİK’in', 'Ali ÇELİK’e'], ['Elif GÜL', 'Elif GÜL’ün', 'Elif GÜL’e'],
      ['Okan KOÇ', 'Okan KOÇ’un', 'Okan KOÇ’a'], ['Zeynep ÖZTÜRK', 'Zeynep ÖZTÜRK’ün', 'Zeynep ÖZTÜRK’e'], ['Ali Veli', 'Ali Veli’nin', 'Ali Veli’ye'], ['Banu SU', 'Banu SU’nun', 'Banu SU’ya'],
      ['Nur IŞIK', 'Nur IŞIK’ın', 'Nur IŞIK’a'], ['Ece İNCİ', 'Ece İNCİ’nin', 'Ece İNCİ’ye'], ['Can Ünlü', 'Can Ünlü’nün', 'Can Ünlü’ye'], ['Ece Doğru', 'Ece Doğru’nun', 'Ece Doğru’ya'],
      ['ahmet yılmaz', 'ahmet yılmaz’ın', 'ahmet yılmaz’a'], ['A. Y.', 'A. Y.’nin', 'A. Y.’ye'], ['Ahmet K.', 'Ahmet K.’nin', 'Ahmet K.’ye'], ['Hasan A.', 'Hasan A.’nın', 'Hasan A.’ya'], ['M.Ö.', 'M.Ö.’nün', 'M.Ö.’ye'],
      ['Mustafa Kemal', 'Mustafa Kemal’in', 'Mustafa Kemal’e'], ['Meral', 'Meral’in', 'Meral’e'], ['Kartal', 'Kartal’ın', 'Kartal’a'], ['Resul', 'Resul’ün', 'Resul’e'], ['Kemâl', 'Kemâl’in', 'Kemâl’e'],
      ['Ahmet YILMAZ,', 'Ahmet YILMAZ’ın', 'Ahmet YILMAZ’a'], ['Yolcu 3', 'Yolcu 3’ün', 'Yolcu 3’e'], ['Yolcu 6', 'Yolcu 6’nın', 'Yolcu 6’ya'], ['Kişi 10', 'Kişi 10’un', 'Kişi 10’a'], ['Ali (ölen)', 'Ali (ölen)’in', 'Ali (ölen)’e'],
    ]
    for (const [ad, ilgi, yonelme] of ornekler) { expect(ozelAdEki(ad), ad).toBe(ilgi); expect(ozelAdEki(ad, 'yonelme'), ad).toBe(yonelme) }
  })
  it('yazılamayan ad / plaka: boş, noktalar, "bilinmiyor" gibi yer tutucular; ad baştan sondan kırpılır, yazıldığı gibi kalır', () => {
    for (const x of ['', '   ', '....', '…', '-', '?', 'X', 'xxx', 'MMMMMMM', 'Bilinmiyor', 'bilinmiyor.', 'BELİRSİZ', 'Tespit edilemedi', 'Aranmadı', 'Kimliği belirsiz', 'Yok', '12345', 'A', 'Ahmet ?', 'Ahmet ..']) expect(kullanilabilirAd(x), x).toBe('')
    for (const x of ['', '....', 'Plakasız', 'Bilinmiyor', 'Plaka yok', '-', '?', '7']) expect(kullanilabilirAd(x, true), x).toBe('')
    expect(kullanilabilirAd('  Ahmet   YILMAZ ')).toBe('Ahmet YILMAZ'); expect(kullanilabilirAd('ahmet y.')).toBe('ahmet y.')
    expect(kullanilabilirAd(' 06 abc 123 ', true)).toBe('06 abc 123'); expect(kullanilabilirAd('B-MW 1234', true)).toBe('B-MW 1234')
  })
  it('konu adı: "Aracın / Araçtaki / Araca / Sürücünün / Yayaya" ile başlayan her biçim ad ya da plakayla kurulur', () => {
    const p = { ad: AD.plaka, sirali: false }, a = { ad: AD.surucu, sirali: false }
    expect(konuAdi('Aracın fren sistemi', false, 'arac', 0, p)).toEqual({ yalin: '06 ABC 123 plakalı aracın fren sistemi', ilgi: '06 ABC 123 plakalı aracın fren sisteminin' })
    expect(konuAdi('Araçtaki yükün cinsi', false, 'arac', 0, p).yalin).toBe('06 ABC 123 plakalı araçtaki yükün cinsi')
    expect(konuAdi('Araca ilişkin Güvence Hesabı kaydı', false, 'arac', 0, p).ilgi).toBe('06 ABC 123 plakalı araca ilişkin Güvence Hesabı kaydının')
    expect(konuAdi('Özel kart', true, 'arac', 1, p)).toEqual({ yalin: '06 ABC 123 plakalı araç bakımından “Özel kart” hususu', ilgi: '06 ABC 123 plakalı araç bakımından “Özel kart” hususunun' })
    expect(konuAdi('Lastik durumu', false, 'arac', 0, p).yalin).toBe('06 ABC 123 plakalı araç bakımından lastik durumu')
    expect(konuAdi('Aracın fren sistemi', false, 'arac', 1, { ad: AD.plaka, sirali: true }).yalin).toBe('06 ABC 123 plakalı 2. aracın fren sistemi')
    expect(konuAdi('Sürücünün yaşı ve cinsiyeti', false, 'surucu', 0, a)).toEqual({ yalin: 'sürücü Ahmet YILMAZ’ın yaşı ve cinsiyeti', ilgi: 'sürücü Ahmet YILMAZ’ın yaşı ve cinsiyetinin' })
    expect(konuAdi('Yayaya ilişkin tespitler', false, 'yaya', 0, { ad: AD.yaya, sirali: false }).yalin).toBe('yaya Mehmet DEMİR’e ilişkin tespitler')
    expect(konuAdi('Özel kart', true, 'yolcu', 0, { ad: AD.yolcu, sirali: false }).yalin).toBe('yolcu Ayşe KAYA bakımından “Özel kart” hususu')
    expect(konuAdi('Reaksiyon', false, 'surucu', 2, a).ilgi).toBe('sürücü Ahmet YILMAZ bakımından reaksiyonun')
    expect(konuAdi('Sürücünün yaşı', false, 'surucu', 1, { ad: AD.surucu, sirali: true }).yalin).toBe('2. sürücü Ahmet YILMAZ’ın yaşı')
    // Ad / plaka yoksa bugünkü biçim
    expect(konuAdi('Aracın fren sistemi', false, 'arac', 0)).toEqual({ yalin: '1. aracın fren sistemi', ilgi: '1. aracın fren sisteminin' })
    expect(konuAdi('Sürücünün yaşı', false, 'surucu', 1).yalin).toBe('2. sürücünün yaşı')
  })
  const ilk = (f: FactorDef, c: CaseData, idx = 0) => yazi(c, f.id, idx, 'kisa', f.st02 ? { st02: { derece: 'Bağ yok' } } : { incelemeDurumu: 'Aranmadı' }).metin
  const OZNE: Record<string, RegExp> = { arac: /^06 ABC 123 plakalı (aracın|araçtaki|araca) /, surucu: /^Sürücü Ahmet YILMAZ’ın /, yolcu: /^Yolcu Ayşe KAYA’nın /, yaya: /^Yaya Mehmet DEMİR’(in|e) / }
  it('varlığa bağlı her kart (ST-02 ve kişi): özne ad / plaka; kısa ve ayrıntılıda, her cümlede aynı; ikinci kayıt girilmemişse numarayla', () => {
    const c = dosya()
    let n = 0
    for (const f of [...ST, ...KISI]) if (f.perEntity) {
      n++
      const m = ilk(f, c)
      if (ADSIZ.has(f.id)) { expect(m, f.id).toMatch(/^1\. (yolcunun|yayanın) adı ve soyadı /); continue }
      expect(m, f.id).toMatch(OZNE[f.perEntity]); expect(m, f.id).not.toMatch(/\b1\. /); expect(m, f.id).not.toMatch(YASAK); BICIM(m)
      expect(ilk(f, c, 1), f.id).toMatch(/^2\. (aracın|araçtaki|araca|sürücünün|yolcunun|yayanın|yayaya) /)
      // İlgi hâli ve "bakımından" kullanılan cümleler
      const uzun = yazi(c, f.id, 0, 'ayrintili', f.st02 ? { st02: { derece: 'Doğrudan etkili' } } : { incelemeDurumu: 'Yok', st02: { derece: 'Belirlenemedi' } }).metin
      const ad = f.perEntity === 'arac' ? '06 ABC 123 plakalı ara' : f.perEntity === 'surucu' ? 'ürücü Ahmet YILMAZ’ın' : f.perEntity === 'yolcu' ? 'olcu Ayşe KAYA’nın' : 'aya Mehmet DEMİR’'
      expect(uzun.split(ad).length, f.id).toBeGreaterThanOrEqual(3); expect(uzun, f.id).not.toMatch(/\b1\. /); BICIM(uzun)
    }
    expect(n).toBeGreaterThan(90)
  })
  it('ad / plaka boş, yer tutucu ya da "Aranmadı" ise bugünkü "1. sürücünün / 1. aracın" biçimi', () => {
    const eski = (f: FactorDef) => ilk(f, BOS())
    for (const [surucu, plaka] of [['', ''], ['....', '…'], ['Bilinmiyor', 'Plakasız'], ['Tespit edilemedi', '-']]) {
      const c = dosya({ araclar: [{ plaka }], suruculer: [{ adi: surucu }], yolcular: [{ adSoyad: surucu }], yayalar: [{ adSoyad: surucu }] })
      for (const f of [...ST, ...KISI]) if (f.perEntity && !f.veriAlanlari?.length) { expect(ilk(f, c), `${f.id} ${surucu}`).toBe(eski(f)); expect(ilk(f, c), f.id).toMatch(/^1\. /) }
    }
    const c = dosya({ aranmadi: ['suruculer[0].adi', 'araclar[0].plaka', 'yolcular[0].adSoyad', 'yayalar[0].adSoyad'] })
    for (const id of ['surucu.psikoteknik', 'arac-st02.arac-fren-sistemleri', 'yolcu.yolcunun-emniyet-kemeri', 'yaya.yayanin-giysi-rengi']) expect(ilk(FACTOR_BY_ID.get(id)!, c), id).toMatch(/^1\. /)
    // Eski dosyadaki yolcu adı alanı (adi) da okunur
    expect(ilk(FACTOR_BY_ID.get('yolcu.yolcunun-emniyet-kemeri')!, dosya({ yolcular: [{ adi: 'Veli CAN' }] }))).toMatch(/^Yolcu Veli CAN’ın /)
  })
  it('aynı ad ya da plaka iki kayıtta: sıra numarası da yazılır, metinler ayırt edilir', () => {
    const c = dosya({ araclar: [{ plaka: '06 ABC 123' }, { plaka: '06abc123' }, { plaka: '34 XY 1' }], suruculer: [{ adi: 'Ahmet YILMAZ' }, { adi: 'ahmet  yılmaz' }, { adi: 'Veli CAN' }], yayalar: [{ adSoyad: 'Ali KURT' }, { adSoyad: 'Ali KURT' }] })
    const fren = FACTOR_BY_ID.get('arac-st02.arac-fren-sistemleri')!, psiko = FACTOR_BY_ID.get('surucu.psikoteknik')!, giysi = FACTOR_BY_ID.get('yaya.yayanin-giysi-rengi')!
    expect(ilk(fren, c, 0)).toMatch(/^06 ABC 123 plakalı 1\. aracın fren sistemi /); expect(ilk(fren, c, 1)).toMatch(/^06abc123 plakalı 2\. aracın fren sistemi /); expect(ilk(fren, c, 2)).toMatch(/^34 XY 1 plakalı aracın /)
    expect(ilk(psiko, c, 0)).toMatch(/^1\. sürücü Ahmet YILMAZ’ın /); expect(ilk(psiko, c, 1)).toMatch(/^2\. sürücü ahmet yılmaz’ın /); expect(ilk(psiko, c, 2)).toMatch(/^Sürücü Veli CAN’ın /)
    expect(ilk(giysi, c, 0)).not.toBe(ilk(giysi, c, 1))
    expect(varlikKimligi(c, 'surucu', 2)).toEqual({ ad: 'Veli CAN', sirali: false })
  })
})

describe('Hazır mütalaa — ad / plaka dosyada değişince', () => {
  const st = () => useCaseStore.getState()
  const FREN = 'arac-st02.arac-fren-sistemleri', KEMER = 'yolcu.yolcunun-emniyet-kemeri', GIYSI = 'yaya.yayanin-giysi-rengi', PSIKO = 'surucu.psikoteknik'
  const oku = (id: string) => evaluateAll(st().caseData, S).get(keyOf(id, 0))!.entry!.muteala!
  beforeEach(() => useCaseStore.setState({ caseData: normalizeCase({ araclar: [{}], suruculer: [{}], yolcular: [{}], yayalar: [{}] } as never) }))
  it('Veri Girişi’nde ad / plaka yazılınca, değişince ve silinince metin hemen izler; bilirkişinin yazdığı metin değişmez', () => {
    st().updateEntry(FREN, 0, { st02: { derece: 'Bağ yok' } }); st().updateEntry(PSIKO, 0, { incelemeDurumu: 'Var' }); st().updateEntry(KEMER, 0, { incelemeDurumu: 'Yok' }); st().updateEntry(GIYSI, 0, { incelemeDurumu: 'Var' })
    st().updateEntry('surucu.emniyet-kemeri', 0, { muteala: 'Benim metnim: 1. sürücünün kemeri.', mutalaaTaslak: null })
    expect(oku(FREN)).toMatch(/^1\. aracın fren sistemi incelenmiştir\. 1\. aracın fren sisteminin /); expect(oku(PSIKO)).toContain('1. sürücünün psikoteknik değerlendirmesinin bulunduğu')
    expect(oku(KEMER)).toContain('1. yolcunun emniyet kemeri kullanımının bulunmadığı'); expect(oku(GIYSI)).toMatch(/^1\. yayanın giysi rengi /)
    st().setFields({ 'araclar[0].plaka': '06 ABC 123', 'suruculer[0].adi': 'Ahmet YILMAZ', 'yolcular[0].adSoyad': 'Ayşe KAYA', 'yayalar[0].adSoyad': 'Mehmet DEMİR' })
    expect(oku(FREN)).toMatch(/^06 ABC 123 plakalı aracın fren sistemi incelenmiştir\. 06 ABC 123 plakalı aracın fren sisteminin /)
    expect(oku(PSIKO)).toContain('sürücü Ahmet YILMAZ’ın psikoteknik değerlendirmesinin bulunduğu'); expect(oku(KEMER)).toContain('yolcu Ayşe KAYA’nın emniyet kemeri kullanımının bulunmadığı'); expect(oku(GIYSI)).toMatch(/^Yaya Mehmet DEMİR’in giysi rengi /)
    st().setFields({ 'araclar[0].plaka': '34 XY 4567', 'suruculer[0].adi': 'Elif GÜL' })
    expect(oku(FREN)).toMatch(/^34 XY 4567 plakalı aracın /); expect(oku(FREN)).not.toContain('06 ABC'); expect(oku(PSIKO)).toContain('sürücü Elif GÜL’ün'); expect(oku(PSIKO)).not.toContain('YILMAZ')
    // Kayıtta metin durmaz, yalnız işaret; bilirkişinin metni aynen kalır
    for (const e of st().caseData.factorEntries) if (e.mutalaaTaslak) expect(e.muteala).toBe('')
    expect(oku('surucu.emniyet-kemeri')).toBe('Benim metnim: 1. sürücünün kemeri.')
    st().setFields({ 'araclar[0].plaka': '', 'suruculer[0].adi': '   ' })
    expect(oku(FREN)).toMatch(/^1\. aracın /); expect(oku(PSIKO)).toContain('1. sürücünün')
  })
  it('kart, toplu doldurma, dondurulmuş kopya, rapor modeli (A4 / DOCX) ve UDF aynı metni taşır; dondurulmuş kopya sonradan değişmez', () => {
    st().setFields({ 'araclar[0].plaka': '06 ABC 123', 'yolcular[0].adSoyad': 'Ayşe KAYA', 'yayalar[0].adSoyad': 'Mehmet DEMİR', 'yayalar[0].giysi': 'Koyu renk mont' })
    st().updateEntry(FREN, 0, { st02: { derece: 'Katkı sağlayıcı' } }); st().updateEntry(KEMER, 0, { incelemeDurumu: 'Yok' }); st().updateEntry(GIYSI, 0, { incelemeDurumu: 'Var', st02: { derece: 'Katkı sağlayıcı' } })
    const c = st().caseData, all = evaluateAll(c, S)
    const kart = [FREN, KEMER, GIYSI].map((id) => all.get(keyOf(id, 0))!.entry!.muteala!)
    expect(kart[0]).toContain('06 ABC 123 plakalı aracın fren sisteminin olayın oluşumuna katkı sağlayan'); expect(kart[1]).toContain('yolcu Ayşe KAYA’nın'); expect(kart[2]).toContain('giysi özelliği “Koyu renk mont”')
    // Kartta gösterilen metin (MutalaaAlani aynı işlevi dosyayla çağırır)
    ;[FREN, KEMER, GIYSI].forEach((id, i) => expect(yazi(c, id, 0).metin).toBe(kart[i]))
    const yazili = taslaklariYaz(c, S), kopya = raporIstegi(c).snapshot as CaseData
    for (const d of [yazili, kopya]) expect([FREN, KEMER, GIYSI].map((id) => d.factorEntries.find((e) => e.factorId === id)!.muteala)).toEqual(kart)
    const sm = buildSummary([...all.values()].map((k) => ({ def: k.def, result: k.result, muteala: String(k.entry?.muteala ?? '') })))
    const bloklar = raporModeli(c, { ...sm, etken: 0, incelenmeli: 0 }, all, S)
    const rapor = JSON.stringify(bloklar), udf = udfIcerigi(bloklar)
    for (const m of kart) { expect(rapor).toContain(JSON.stringify(m).slice(1, -1)); expect(udf).toContain(m.replace(/&/g, '&amp;')) }
    // Dondurulmuş kopya: ad sonradan değişse de metin aynı kalır
    st().setFields({ 'yolcular[0].adSoyad': 'Başka AD', 'araclar[0].plaka': '01 A 0001' })
    const sonra = evaluateAll(kopya, S)
    ;[FREN, KEMER, GIYSI].forEach((id, i) => expect(sonra.get(keyOf(id, 0))!.entry!.muteala).toBe(kart[i]))
    expect(evaluateAll(st().caseData, S).get(keyOf(KEMER, 0))!.entry!.muteala).toContain('yolcu Başka AD’ın')
    // Toplu doldurma adayı: ad kullanan metin kurulabiliyor
    const d = normalizeCase({ yolcular: [{ adSoyad: 'Ayşe KAYA' }], factorEntries: [{ factorId: KEMER, entityIndex: 0, incelemeDurumu: 'Yok' }] } as never)
    expect(doldurulabilir(evaluateAll(d, S).values(), d).map((k) => k.def.id)).toEqual([KEMER])
  })
})

describe('Hazır mütalaa — yolcu ve yaya kartları; kişi kartlarının derece, somut tespit, tedbir ve Veri Girişi bilgisi', () => {
  it('görünen yolcu ve yaya kartlarının tamamı tabloda; boş başlıklı taslaklar dışında', () => {
    expect(YOLCU_YAYA.length).toBe(29)
    expect(YOLCU_YAYA.filter((f) => /Boş başlık/.test(f.title))).toEqual([])
  })
  it('her yolcu / yaya kartı × her inceleme durumu × kısa / ayrıntılı: karta özel, adlı, yasak ifadesiz metin', () => {
    const bos = BOS(), dolu = dosya()
    let n = 0
    for (const f of YOLCU_YAYA) {
      const hepsi = new Set<string>()
      for (const inc of INCELEME_DURUMLARI) for (const t of ['kisa', 'ayrintili'] as const) {
        const yer = `${f.id} | ${inc} | ${t}`
        // Veri girilmemiş dosya: her seçimde metin var, sıra numarasıyla
        const a = yazi(bos, f.id, 0, t, { incelemeDurumu: inc })
        expect(a.metin, yer).toMatch(/^(1\. (yolcunun|yayanın|yayaya) |Yapılan incelemede 1\. (yolcunun|yayanın) )/); expect(a.metin, yer).not.toMatch(YASAK); expect(tirnaksiz(a.metin), yer).not.toMatch(KUSUR); BICIM(a.metin)
        // Dolu dosya: ad ve karta bağlı bilgi metinde
        const b = yazi(dolu, f.id, 0, t, { incelemeDurumu: inc })
        expect(b.metin, yer).toBeTruthy(); expect(b.metin, yer).not.toMatch(YASAK); expect(tirnaksiz(b.metin), yer).not.toMatch(KUSUR); BICIM(b.metin)
        if (!ADSIZ.has(f.id)) expect(b.metin, yer).toContain(f.perEntity === 'yolcu' ? 'olcu Ayşe KAYA’nın' : 'aya Mehmet DEMİR’')
        for (const tc of TC) expect(b.metin, yer).not.toContain(tc)
        expect(b.metin, yer).not.toMatch(/etken olduğu|doğrudan etkili|etken niteliği|etken olmadığı/)
        if (inc === 'Aranmadı') expect(b.metin, yer).toContain('kanaat bildirilmemiştir'); if (inc === 'Belirsiz') expect(b.metin, yer).toContain('kesin kanaat bildirilememiştir')
        if (inc === 'Yapıldı') { expect(b.metin, yer).toContain('inceleme yapılmıştır'); expect(b.uyari, yer).not.toContain('kuralı') }
        expect(b.uyari, yer).toContain('Nedensellik derecesi seçilmedi: kartın durumu boş kalır')
        if (inc === 'Davranış') expect(b.metin, yer).toContain('“Davranış” olarak kaydedilmiştir')
        hepsi.add(`${t}:${b.metin}`); n++
      }
      // Her inceleme durumunun metni ötekilerden farklı
      expect(hepsi.size, f.id).toBe(INCELEME_DURUMLARI.length * 2)
    }
    expect(n).toBe(29 * 8 * 2)
  })
  it('karta bağlı Veri Girişi bilgisi metne girer (kısa ve ayrıntılı), değişince metin değişir, silinince eski hâline döner; T.C. ve belge numarası yazılmaz', () => {
    const veri = (c: CaseData, f: FactorDef) => f.veriAlanlari!.map((p) => { const [kok, alan] = p.split('[].'); return [kok, alan, (c as never as Record<string, Record<string, unknown>[]>)[kok][0][alan]] as const })
    let n = 0
    for (const f of KISILER) if (f.veriAlanlari?.length) for (const t of ['kisa', 'ayrintili'] as const) {
      const dolu = dosya(), once = yazi(dolu, f.id, 0, t, { incelemeDurumu: 'Var' }).metin
      for (const [kok, alan, deger] of veri(dolu, f)) {
        const yer = `${f.id} ${alan} ${t}`
        if (alan === 'tckn' || alan === 'belgeNo') { expect(once, yer).not.toContain(String(deger)); continue }
        const c = dosya(); (c as never as Record<string, Record<string, unknown>[]>)[kok][0][alan] = alan === 'dogumTarihi' ? '1990-01-01' : alan === 'boy' || alan === 'kilo' ? 99 : alan === 'adSoyad' ? 'Derya DENİZ' : 'Değişen kayıt'
        const degisen = yazi(c, f.id, 0, t, { incelemeDurumu: 'Var' }).metin
        expect(degisen, yer).not.toBe(once); expect(degisen, yer).toMatch(alan === 'dogumTarihi' ? /01\.01\.1990 \(kaza günü 36 yaşında\)/ : alan === 'boy' ? /boyu 99 cm/ : alan === 'kilo' ? /kilosu 99 kg/ : alan === 'adSoyad' ? /“Derya DENİZ”/ : /“Değişen kayıt”/); BICIM(degisen); n++
        ;(c as never as Record<string, Record<string, unknown>[]>)[kok][0][alan] = deger
        expect(yazi(c, f.id, 0, t, { incelemeDurumu: 'Var' }).metin, yer).toBe(once)
        // "Aranmadı" işaretli alan yazılmaz
        if (alan !== 'adSoyad' && alan !== 'dogumTarihi' && alan !== 'boy' && alan !== 'kilo') expect(yazi(dosya({ aranmadi: [`${kok}[0].${alan}`] }), f.id, 0, t, { incelemeDurumu: 'Var' }).metin, yer).not.toContain(`“${String(deger)}”`)
      }
    }
    expect(n).toBeGreaterThan(60)
    const tc = yazi(dosya(), 'yaya.t-c-nosu', 0, 'kisa', { incelemeDurumu: 'Var' }).metin
    expect(tc).toContain('T.C. kimlik numarası dosyada kayıtlıdır; numara bu metne alınmamıştır.'); expect(tc).toMatch(/^Yaya Mehmet DEMİR’in T\.C\. kimlik numarası /)
    expect(yazi(BOS(), 'yaya.t-c-nosu', 0, 'kisa', { incelemeDurumu: 'Var' }).metin).not.toContain('kayıtlıdır')
    expect(yazi(dosya(), 'yaya.yaya-ihlalleri', 0, 'kisa', { incelemeDurumu: 'Var' }).metin).toContain('kural ihlaline ilişkin kayıt “Geçit dışından geçmek”')
    // Kayıt dosyada varken "kayıt veya bulgu olmadığı" yazılmaz
    const yok = yazi(dosya(), 'yaya.dogum-tarihi-yasi', 0, 'kisa', { incelemeDurumu: 'Yok' })
    expect(yok.metin).toContain('durum “Yok” olarak kaydedilmiştir'); expect(yok.metin).not.toContain('olmadığı'); expect(yok.uyari).toContain('Veri Girişi’nde bu karta bağlı bilgi var')
    expect(yazi(BOS(), 'yaya.dogum-tarihi-yasi', 0, 'kisa', { incelemeDurumu: 'Yok' }).metin).toContain('kayıt veya bulgu olmadığı kaydedilmiştir')
  })
  it('her kişi kartında derece, somut tespit, tedbir ve değer metni değiştirir; kaldırılınca eski metin geri gelir; durumu yalnız derece değiştirir', () => {
    for (const f of KISILER) {
      const c = dosya(), yer = f.id
      const taban = { incelemeDurumu: 'Var' }, m = (ek: Partial<FactorEntry> = {}, t: 'kisa' | 'ayrintili' = 'ayrintili') => yazi(c, f.id, 0, t, { ...taban, ...ek })
      const once = m(), onceKisa = m({}, 'kisa')
      expect(once.metin, yer).toBeTruthy()
      const haller = [...DERECELER.map((derece) => m({ st02: { derece } })), m({ st02: { somutTespitler: ['Kamera kaydında görülmüştür'] } }), m({ st02: { somutTespitler: ['Kamera kaydında görülmüştür', 'İkinci tespit'] } }),
        m({ st02: { tedbirler: ['Reflektif yelek kullanılması'] } }), m({ st02: { tedbirler: ['Reflektif yelek kullanılması', 'İkinci tedbir'] } }), m({ selectedValue: 'Özel kayıt değeri' }),
        m({ st02: { derece: 'Katkı sağlayıcı', somutTespitler: ['Kamera kaydında görülmüştür'], tedbirler: ['Reflektif yelek kullanılması'] } })]
      expect(new Set([once.metin, ...haller.map((h) => h.metin)]).size, yer).toBe(haller.length + 1)
      for (const h of haller) { expect(h.metin, yer).not.toMatch(YASAK); expect(tirnaksiz(h.metin), yer).not.toMatch(KUSUR); BICIM(h.metin) }
      expect(once.durum, yer).toBe(''); expect(haller.map((h) => h.durum), yer).toEqual([...DERECELER.map(dereceDurumu), '', '', '', '', '', 'İNCELENMELİ'])
      // Derece kısa metni de değiştirir; tespit ve tedbir yalnız ayrıntılıda
      const kisalar = DERECELER.map((derece) => m({ st02: { derece } }, 'kisa').metin)
      expect(new Set([onceKisa.metin, ...kisalar]).size, yer).toBe(DERECELER.length + 1)
      expect(m({ st02: { somutTespitler: ['Kamera kaydında görülmüştür'], tedbirler: ['x tedbiri'] } }, 'kisa').metin, yer).toBe(onceKisa.metin)
      // Kaldırınca (boş dizi / boş derece) eski metin
      expect(m({ st02: { derece: '', somutTespitler: [], somutTespit: '', tedbirler: [], tedbir: '' }, selectedValue: '' }).metin, yer).toBe(once.metin)
      expect(m().metin, yer).toBe(once.metin)
      const tam = haller.at(-1)!.metin
      expect(tam, yer).toContain('İncelemede kaydedilen somut tespitler: “Kamera kaydında görülmüştür”.'); expect(tam, yer).toContain('Tedbir yönünden kaydedilen maddeler: “Reflektif yelek kullanılması”.')
      expect(tam, yer).toContain('olayın oluşumuna katkı sağlayan nitelikte olduğu değerlendirilmiştir'); expect(tam, yer).toContain('Nedensellik derecesi “Katkı sağlayıcı” olarak belirlenmiştir.')
    }
  })
  it('derece cümlesi bilirkişinin seçtiği derecededir; bulgu dereceyle uyuşmuyorsa uyarır, metni yine yazar', () => {
    const c = dosya(), ALKOL = 'yaya.yayanin-alkol-durumu'
    const m = (inc: string, derece: string, t: 'kisa' | 'ayrintili' = 'kisa', id = ALKOL) => yazi(c, id, 0, t, { incelemeDurumu: inc, st02: { derece } })
    expect(m('Var', 'Doğrudan etkili').metin).toContain('Yaya Mehmet DEMİR’in alkol durumunun olayın oluşumuna doğrudan etkili olduğu ve olayda etken niteliği taşıdığı değerlendirilmiştir.')
    // Alkol "Var" + doğrudan etkili: durum dereceden gelir (ETKEN), çelişki yoktur
    expect(m('Var', 'Doğrudan etkili').uyari).toBeUndefined()
    expect(m('Yeterli', 'Doğrudan etkili').uyari).toContain('İnceleme Durumu “Yeterli”, seçilen derece “Doğrudan etkili”: bulgu bir eksiklik göstermiyor')
    expect(m('Var', 'Katkı sağlayıcı', 'kisa', 'surucu.psikoteknik').uyari).toContain('bulgu bir eksiklik göstermiyor')
    expect(m('Var', 'Bağ yok').metin).toContain('olaya etken olmadığı değerlendirilmiştir'); expect(m('Var', 'Bağ yok').uyari).toBeUndefined()
    expect(m('Yok', 'Bağ yok').uyari ?? '').not.toContain('Kartın durumu')
    expect(m('Var', 'Belirlenemedi', 'ayrintili').metin).toContain('olumlu veya olumsuz kesin kanaat bildirilememiştir'); expect(m('Var', 'Belirlenemedi', 'ayrintili').metin).not.toContain('Nedensellik derecesi')
    expect(m('Var', 'Ortam belirleyici').metin).toContain('koşulları belirleyen unsurlar arasında'); expect(m('Var', 'Kritik / zorunlu bağ').metin).toContain('zorunlu unsur niteliği')
    // Kartın durumunu derece belirler (22.12.2026); İnceleme Durumu değiştirmez
    for (const d of DERECELER) for (const inc of ['Var', 'Yok', '']) expect(m(inc, d).durum, `${inc} ${d}`).toBe(dereceDurumu(d))
    for (const inc of ['Var', 'Yok']) expect(m(inc, '').durum).toBe('')
    // Emniyet kemeri: sonucun ağırlığı oluşumdan ayrı; koşul / etken seçilirse uyarır
    const KEMER = 'yolcu.yolcunun-emniyet-kemeri', kemersiz = dosya({ yolcular: [{ adSoyad: AD.yolcu, guvenlikEkipmani: 'Emniyet kemeri takılı değil' }] })
    const k = yazi(kemersiz, KEMER, 0, 'kisa', { incelemeDurumu: 'Yok', st02: { derece: 'Bağ yok' } })
    expect(k.metin).toContain('olayın oluşumu yönünden etken olmadığı değerlendirilmiştir. Bu durumun yaralanma veya ölüm sonucunun ağırlığına etkisi')
    expect(yazi(kemersiz, KEMER, 0, 'kisa', { incelemeDurumu: 'Yok', st02: { derece: 'Doğrudan etkili' } }).uyari).toContain('sonucunun ağırlığını etkiler')
    expect(yazi(kemersiz, KEMER, 0, 'kisa', { incelemeDurumu: 'Var' })).toMatchObject({ metin: '' }); expect(yazi(kemersiz, KEMER, 0, 'kisa', { incelemeDurumu: 'Var' }).uyari).toContain('Veri Girişi kaydı “Emniyet kemeri takılı değil”')
    expect(yazi(c, 'surucu.surucunun-daha-once-kazasi-varmi', 0, 'kisa', { incelemeDurumu: 'Var', st02: { derece: 'Katkı sağlayıcı' } }).uyari).toContain('geçmiş kayıttır')
    expect(yazi(c, 'yaya.t-c-nosu', 0, 'kisa', { incelemeDurumu: 'Var', st02: { derece: 'Ortam belirleyici' } }).uyari).toContain('kimlik kaydıdır')
  })
  it('yalnız derece seçiliyse metin dereceye dayanır ve bunu söyler; yalnız tespit / tedbir / değerle metin kurulmaz, neden kurulmadığı söylenir', () => {
    const c = dosya()
    for (const f of KISILER) for (const derece of DERECELER) for (const t of ['kisa', 'ayrintili'] as const) {
      const x = yazi(c, f.id, 0, t, { st02: { derece } }), yer = `${f.id} ${derece} ${t}`
      expect(x.metin, yer).toMatch(/incelenmiştir\./); expect(x.metin, yer).not.toMatch(YASAK); BICIM(x.metin); expect(x.uyari, yer).toContain('İnceleme Durumu seçilmedi'); expect(x.uyari, yer).not.toContain('durumu boş'); expect(x.durum, yer).toBe(dereceDurumu(derece))
      if (derece === 'Belirlenemedi') expect(x.metin, yer).toContain('kesin kanaat bildirilememiştir')
    }
    const GIYSI = 'yaya.yayanin-giysi-rengi'
    expect(yazi(c, GIYSI, 0, 'kisa', { st02: { derece: 'Bağ yok' } }).metin).toBe('Yaya Mehmet DEMİR’in giysi rengi incelenmiştir. Dosya kapsamında kaydedilen bilgiler: giysi özelliği “Koyu renk mont”. Yaya Mehmet DEMİR’in giysi renginin olayın oluşumuyla teknik bağlantısı tespit edilmemiş olup olaya etken olmadığı değerlendirilmiştir. Kesin hukuki nitelendirme ve sorumluluk takdiri Sayın Mahkemenin/Hâkimin takdirindedir.')
    for (const kayit of [{ st02: { somutTespitler: ['Bir tespit'] } }, { st02: { tedbirler: ['Bir tedbir'] } }, { selectedValue: 'Bir değer' }] as Partial<FactorEntry>[]) {
      const x = yazi(c, GIYSI, 0, 'ayrintili', kayit); expect(x.metin).toBe(''); expect(x.uyari).toContain('İnceleme Durumu ya da nedensellik derecesi seçin')
    }
    expect(yazi(c, GIYSI, 0, 'kisa', {})).toEqual({ metin: '', durum: '' })
    expect(yazi(c, GIYSI, 0, 'kisa', { st02: { derece: 'Yöneticinin eklediği derece' } }).uyari).toContain('derecesi için hazır metin tanımlı değil')
  })
  it('çelişen seçimlerde metin yazılmaz, nedeni söylenir; araştırılmayan ya da verisi yetersiz konuda kesin kanaat yazılmaz', () => {
    const c = dosya(), GIYSI = 'yaya.yayanin-giysi-rengi'
    for (const f of KISILER) for (const derece of ['Ortam belirleyici', 'Katkı sağlayıcı', 'Doğrudan etkili', 'Kritik / zorunlu bağ']) for (const inc of ['Aranmadı', 'Belirsiz']) {
      const x = yazi(c, f.id, 0, 'ayrintili', { incelemeDurumu: inc, st02: { derece } }); expect(x.metin, `${f.id} ${derece} ${inc}`).toBe(''); expect(x.uyari).toContain('çelişiyor')
    }
    expect(yazi(c, GIYSI, 0, 'kisa', { incelemeDurumu: 'Aranmadı', st02: { somutTespitler: ['Bir tespit'] } })).toMatchObject({ metin: '' })
    expect(yazi(c, 'yolcu.yolcunun-emniyet-kemeri', 0, 'kisa', { incelemeDurumu: 'Var', selectedValue: 'Tespit edilemedi', st02: { derece: 'Doğrudan etkili' } })).toMatchObject({ metin: '' })
    for (const inc of ['Aranmadı', 'Belirsiz']) {
      const x = yazi(c, GIYSI, 0, 'ayrintili', { incelemeDurumu: inc, st02: { derece: 'Bağ yok' } })
      expect(x.metin, inc).toMatch(/kanaat bildiril(e)?memiştir/); expect(x.metin, inc).not.toMatch(/etken olmadığı|Nedensellik derecesi/); expect(x.uyari, inc).toContain('“Bağ yok” seçilmiş ama')
    }
    expect(yazi(c, GIYSI, 0, 'kisa', { incelemeDurumu: 'Aranmadı' }).metin).not.toContain('Koyu renk mont')
  })
})
