import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { sheetsToCase } from '@/lib/veriSablonu'
import { effectiveFactors } from '@/engine/selectors'
import { listItems, SAMPLE_CASE } from '@/content'
import { evaluateAll, ozetHesapla } from '@/engine/selectors'
import { belgeBasligiVar } from '@/lib/belgeBasligi'
import { mahkemeSablonuMu, sablonluRaporPlani } from '@/lib/mahkemeSablonu'
import { raporIstegi } from '@/lib/raporKayitlari'
import { raporModeli } from '@/lib/raporModeli'
import { ciktiAdi, dolduranMetni, trafikBuroSecenekleri, tutanakMi, tutanakYoluAcik } from '@/lib/raporTuru'
import { tutanakEksikleri, tutanakModulleri } from '@/lib/tutanak'
import { suretIcin } from '@/lib/veriTablolari'
import { udfIcerigi } from '@/lib/udf'
import { normalizeCase, type CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'

const TUR = 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI'
const S = useSettingsStore.getState().settings
const ornek = (raporTuru: string): CaseData => {
  const c = normalizeCase(JSON.parse(JSON.stringify(SAMPLE_CASE)))
  Object.assign(c.dosya, { raporTuru, trafikBuro: 'AYAŞ TRAFİK BÜRO MÜDÜRLÜĞÜ', tutanakPersoneli: 'Deneme Personel', tutanakSicilNo: '4455', tutanakNo: '2026/17', mahkemeAdi: 'AĞIR CEZA MAHKEMESİ', mahkemeNo: 3, dosyaNo: '2025/216 ESAS' })
  Object.assign(c.bilirkisi, { ad: 'Deneme Uzman' })
  c.suruculer[0].adi = 'Birinci Kişi'
  c.araclar[0].plaka = '06 ABC 123'
  c.kaza.olusSekli = 'Arkadan çarpma'
  return c
}
const model = (c: CaseData, bolumler: Record<string, boolean> = {}) => { const all = evaluateAll(c, S); return raporModeli(c, ozetHesapla(all, S.summaryScope), all, S, { bolumler, haricKartlar: new Set() }, new Date('2026-12-26T10:00:00Z')) }

describe('Rapor türü → sistem düzeni', () => {
  it('yalnız tutanak türü düzeni değiştirir; öteki türler rapor düzeninde kalır', () => {
    const turler = listItems('rapor-turu')
    expect(turler.filter((raporTuru) => tutanakMi({ dosya: { raporTuru } }))).toEqual([TUR])
    expect(tutanakMi({ dosya: {} })).toBe(false)
  })
  it('analiz sayfaları kapalı, veri ve çıktı sayfaları açık', () => {
    for (const y of ['/dosya/giris', '/dosya/veri', '/dosya/ekler', '/rapor/onizleme', '/ayarlar/listeler', '/modul/kavsak', '/modul/gunes/hesap', '/modul/iz-analizi']) expect(tutanakYoluAcik(y), y).toBe(true)
    for (const y of ['/sonuc', '/analiz/surucu/1', '/modul/sorumluluk', '/modul/kacinma', '/modul/kacinma/surucu', '/modul/sucun-nevi/yaya', '/rapor/aciklamalar', '/rapor/bilirkisiler', '/bag-haritasi']) expect(tutanakYoluAcik(y), y).toBe(false)
  })
  it('trafik büro önerileri seçilen il ve ilçeyle dolar; yer yoksa kalıp görünmez', () => {
    const l = listItems('trafik-buro')
    expect(trafikBuroSecenekleri(l, 'İzmir', 'Çiğli')).toEqual(expect.arrayContaining(['ÇİĞLİ TRAFİK BÜRO MÜDÜRLÜĞÜ', 'İZMİR TRAFİK DENETLEME ŞUBE MÜDÜRLÜĞÜ']))
    expect(trafikBuroSecenekleri(l)).toEqual([])
    expect(trafikBuroSecenekleri([...l, 'SABİT BÜRO'])).toEqual(['SABİT BÜRO'])
    expect(trafikBuroSecenekleri(l, 'İzmir').some((x) => /[{}]/.test(x))).toBe(false)
  })
})

describe('Tutanak çıktısı', () => {
  it('birim, tutanak no, tespitler ve personel yazılır; mahkeme, bilirkişi, etken ve kusur yazılmaz', () => {
    const c = ornek(TUR)
    const metin = JSON.stringify(model(c))
    for (const x of ['AYAŞ TRAFİK BÜRO MÜDÜRLÜĞÜ', TUR, '2026/17', 'Deneme Personel', '4455', '06 ABC 123', 'Birinci Kişi', 'Arkadan çarpma', 'KAZANIN YERİ VE ZAMANI', '26.12.2026']) expect(metin, x).toContain(x)
    expect(metin).not.toMatch(/mahkeme|bilirkişi|mütalaa|müteala|kusur|etken|Deneme Uzman|2025\/216/i)
    expect(metin.toLocaleLowerCase('tr-TR')).not.toMatch(/mahkeme|bilirkişi|mütalaa|kusur/)
    expect(udfIcerigi(model(c))).toContain('Deneme Personel')
  })
  it('kapatılan bölüm çıkar, numaralar kayar; boş dosyada hata olmaz', () => {
    const c = ornek(TUR)
    const basliklar = (b: Record<string, boolean>) => model(c, b).flatMap((x) => (x.tur === 'baslik' ? [x.metin] : []))
    expect(basliklar({})[0]).toBe('1. KAZANIN YERİ VE ZAMANI')
    expect(basliklar({ 'tut-yer': false })[0]).toMatch(/^1\. YOL/)
    expect(model({ ...normalizeCase({}), dosya: { raporTuru: TUR } }).length).toBeGreaterThan(2)
  })
  it('Aranmadı yapılan alanın eski değeri tutanağa girmez', () => {
    const c = ornek(TUR); c.aranmadi = ['suruculer[0].adi']
    expect(JSON.stringify(model(c).filter((x) => x.tur === 'tablo'))).not.toContain('Birinci Kişi')
  })
  it('mahkeme şablonu ve belge başlığı seçili kalsa da tutanakta kullanılmaz', () => {
    const c = ornek(TUR); c.rapor!.sablon = 'mahkeme'; c.rapor!.bolumler['belge-basligi'] = true
    expect(mahkemeSablonuMu(c)).toBe(false); expect(belgeBasligiVar(c)).toBe(false); expect(ciktiAdi(c)).toBe('2026_17')
    c.dosya.raporTuru = 'BİLİRKİŞİ RAPORUDUR'
    expect(mahkemeSablonuMu(c)).toBe(true); expect(belgeBasligiVar(c)).toBe(true); expect(ciktiAdi(c)).toBe('2025_216_ESAS')
  })
  it('eksikler yalnız tutanak alanlarını sorar', () => {
    const e = tutanakEksikleri({ ...normalizeCase({}), dosya: { raporTuru: TUR } })
    expect(e.map((x) => x.id)).toEqual(expect.arrayContaining(['dosya.trafikBuro', 'dosya.tutanakPersoneli', 'kazaYeri.tarih']))
    expect(e.some((x) => /mahkeme|bilirkisi/.test(x.id))).toBe(false)
  })
})

describe('Tutanakta isteğe bağlı modüller', () => {
  const dolu = () => {
    const { caseData } = sheetsToCase(XLSX, XLSX.read(readFileSync('ornek-dosyalar/SERES_ornek_dolu.xlsx'), { type: 'buffer', cellDates: true }), 'paket', effectiveFactors({ ...S, showLegacy: true }))
    caseData.dosya.raporTuru = TUR
    caseData.suruculer[0].kemer = { kanaat: 'Kullanılmadı', cevaplar: { m3: 'Hayır' } } as never
    return caseData
  }
  it('verisi olan modül seçenek olur, işaretlenmeden tutanağa yazılmaz; işaretlenince numaralı bölüm olur', () => {
    const c = dolu(), idler = tutanakModulleri(c, S).map((m) => m.id)
    expect(idler).toEqual(expect.arrayContaining(['tut-modul-kavsak', 'tut-modul-emniyet-kemeri']))
    const basliklar = (b: Record<string, boolean>) => model(c, b).flatMap((x) => (x.tur === 'baslik' ? [String(x.metin)] : []))
    const once = basliklar({})
    expect(once.some((x) => /KAVŞAK ANALİZİ|KEMER/.test(x))).toBe(false)
    expect(basliklar({ 'tut-modul-kavsak': true })).toEqual([...once.filter((x) => /^\d/.test(x)), expect.stringMatching(/^\d+\. KAVŞAK ANALİZİ$/), ...once.filter((x) => !/^\d/.test(x))])
  })
  it('kaçınma, kusur ve sürücü mütalaası seçenek değildir; bütün seçenekler açıkken de mahkeme / mütalaa / bilirkişi notu yazılmaz', () => {
    const c = dolu(), l = tutanakModulleri(c, S)
    expect(l.some((m) => /kacinma|sorumluluk|surucu-fizyo/.test(m.id))).toBe(false)
    const metin = JSON.stringify(model(c, Object.fromEntries(l.map((m) => [m.id, true])))).toLocaleLowerCase('tr-TR')
    expect(metin).toContain('personel kanaati')
    expect(metin).not.toMatch(/mütalaa|sayın mahkeme|kusur atf|bilirkişi (notu|kanaati(?! yerine)|değerlendirmesi)/)
  })
  it('boş dosyada modül seçeneği çıkmaz', () => expect(tutanakModulleri({ ...normalizeCase({}), dosya: { raporTuru: TUR } }, S)).toEqual([]))
  it('modül etiketi personele çevrilir, çekince cümlesi durur', () => {
    expect(dolduranMetni('Bilirkişi notu: x')).toBe('Personel notu: x')
    expect(dolduranMetni('Resmî hız tespiti veya bilirkişi kanaati yerine geçmez')).toBe('Resmî hız tespiti veya bilirkişi kanaati yerine geçmez')
  })
})

describe('Öteki rapor türleri', () => {
  it('dolu tutanak alanları raporu etkilemez; plan ve metin aynıdır', () => {
    for (const tur of listItems('rapor-turu').filter((t) => t !== TUR)) for (const sablon of ['serbest', 'mahkeme'] as const) {
      const c = ornek(tur); c.rapor!.sablon = sablon
      const yalin = structuredClone(c); for (const k of ['trafikBuro', 'tutanakNo', 'tutanakPersoneli', 'tutanakSicilNo'] as const) delete yalin.dosya[k]
      expect(model(c)).toEqual(model(yalin))
      expect(sablonluRaporPlani(c, S, evaluateAll(c, S), { bolumler: {}, haricKartlar: new Set() }).some((b) => b.tur === 'tutanak-baslik')).toBe(false)
    }
  })
  it('tür değişip geri dönünce mahkeme ve bilirkişi bilgisi yerindedir', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
    const st = useCaseStore.getState(); st.loadCase(ornek('BİLİRKİŞİ RAPORUDUR'))
    st.setField('dosya.raporTuru', TUR); st.setField('dosya.tutanakPersoneli', 'Başka Personel'); st.setField('dosya.raporTuru', 'BİLİRKİŞİ RAPORUDUR')
    const c = useCaseStore.getState().caseData
    expect(c.dosya).toMatchObject({ mahkemeAdi: 'AĞIR CEZA MAHKEMESİ', mahkemeNo: 3, dosyaNo: '2025/216 ESAS' }); expect(c.bilirkisi.ad).toBe('Deneme Uzman')
  })
})

it('dondurulmuş kopya: yeni tutanak tutanak kalır, işaretsiz eski kopya alındığı rapor düzeniyle gösterilir', () => {
  const i = raporIstegi(ornek(TUR))
  expect(i.kimlik).toMatchObject({ dosyaNo: '2026/17', mahkeme: 'AYAŞ TRAFİK BÜRO MÜDÜRLÜĞÜ' })
  expect(tutanakMi(suretIcin(normalizeCase(i.snapshot as never)))).toBe(true)
  expect(tutanakMi(suretIcin(ornek(TUR)))).toBe(false)
})
