import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS, mergeSettings } from '@/store/settingsStore'
import { newCase, type CaseData } from '@/model/case'
import { izAnalizi, izHesapla, ortamOlustur, aralikOku, birlesikHiz, searle, type IzKaydi } from '@/modules/iz-analizi/compute'
import { IZ_VARSAYILAN, izAyarBirlestir, type IzAyar } from '@/modules/iz-analizi/ayar'
import { hesapla } from '@/modules/gorus-fren-hiz/compute'

/** Literatür ve tasarım belgesi §4'teki sayısal örnekler (docs/moduller/iz-analizi-literatur.md). Tolerans 0,01 km/sa. */
const ayar: IzAyar = { ...IZ_VARSAYILAN, uzunlukToleransOrani: 0, uzunlukToleransMin: 0 }
const dosya = (cinsi = 'Otomobil', yuzey = 'Kuru'): CaseData => {
  const c = newCase('2.0.0', 'paket')
  c.araclar = [{ cinsi }]; c.suruculer = [{}]; c.yolCevre = { yolYuzeyi: yuzey }
  return c
}
const o = (c = dosya()) => ortamOlustur(c, DEFAULT_SETTINGS.gfh)
const yak = (v: number | null | undefined, e: number) => expect(v).toBeCloseTo(e, 2)
const kayit = (k: Partial<IzKaydi>): IzKaydi => ({ id: 'x', tur: 'savrulma', sahipTur: 'arac', sahipNo: 1, kaynakBelge: 'Kroki', ...k })

describe('İz Analizi — altın örnekler', () => {
  it('S1 savrulma: R, R_ak, kritik hız, ölçüm + μ aralığı, Lambourn bandı, dever', () => {
    const r = izHesapla(kayit({ kiris: { deger: 20, min: 19.9, max: 20.1 }, ortaOrdinat: { deger: 1, min: 0.98, max: 1.02 }, izGenisligi: 1.5, izTarafi: 'dis', kirisBastan: 'evet', frenUygulaniyor: 'hayir' }), 1, o(), ayar)
    expect(r.adimlar.find((a) => a.step === 'Yarıçap')!.detail).toContain('50,500')
    expect(r.adimlar.find((a) => a.step === 'Ağırlık merkezi yarıçapı')!.detail).toContain('49,750')
    yak(r.nominal, 66.54)
    yak(r.aralik!.min, 62.19); yak(r.aralik!.max!, 70.85)
    yak(r.yontemBandi!.min, 59.89); yak(r.yontemBandi!.max!, 73.19)
    yak(r.kapsayici!.min, 59.89); yak(r.kapsayici!.max!, 73.19)
    expect(r.durum).toBe('hesaplandi')
    const e = izHesapla(kayit({ kiris: { deger: 20 }, ortaOrdinat: { deger: 1 }, izGenisligi: 1.5, dever: 3 }), 1, o(), ayar)
    yak(e.nominal, 68.68)
  })
  it('S1: frenleme ve kiriş başı koşulları uyarı ve "koşul sağlanmadı" üretir', () => {
    const r = izHesapla(kayit({ kiris: { deger: 30 }, ortaOrdinat: { deger: 1 }, kirisBastan: 'hayir', frenUygulaniyor: 'evet' }), 1, o(), ayar)
    expect(r.durum).toBe('kosul-saglanmadi')
    expect(r.uyarilar.map((u) => u.metin).join(' ')).toMatch(/iz başından.*fazla tahmin|fazla tahmin/s)
    expect(r.uyarilar.some((u) => /önerilen 15–20 m/.test(u.metin))).toBe(true)
  })
  it('S2 birleşik fren izi: v_son = 0 ve 30 km/sa, μ ±%10', () => {
    const k = kayit({ tur: 'fren-bilesik', bolumler: [{ uzunluk: { deger: 12 }, mu: { deger: 0.7 } }, { uzunluk: { deger: 8 }, mu: { deger: 0.4 } }], egim: 0 })
    const r = izHesapla(k, 1, o(), ayar)
    yak(r.nominal, 54.31); yak(r.aralik!.min, 51.52); yak(r.aralik!.max!, 56.96)
    expect(r.etiket).toBe('asgari-hiz')
    yak(izHesapla({ ...k, vSon: { deger: 30 } }, 1, o(), ayar).nominal, 62.05)
  })
  it('S2: bölüm yüzeyi μ tablosundan (araç grubu × koşul) okunur', () => {
    const r = izHesapla(kayit({ tur: 'fren-bilesik', bolumler: [{ uzunluk: { deger: 12 }, kosulId: 'kuru' }, { uzunluk: { deger: 8 }, kosulId: 'gevsek' }], egim: 0 }), 1, o(), ayar)
    yak(r.nominal, 54.31)
  })
  it('kesintili iz: alt sınır yalnız görünen bölümler, üst sınır boşluk dahil', () => {
    const r = izHesapla(kayit({ tur: 'fren-kesintili', bolumler: [{ uzunluk: { deger: 12 } }, { uzunluk: { deger: 3 }, frenVar: false }, { uzunluk: { deger: 8 } }], egim: 0 }), 1, o(), { ...ayar, muBandi: 0 })
    yak(r.aralik!.min, birlesikHiz([{ d: 20, mu: 0.7 }], 9.81, 0).v)
    yak(r.aralik!.max!, birlesikHiz([{ d: 23, mu: 0.7 }], 9.81, 0).v)
  })
  it('S3 ABS izi: asgari hız; başlangıç belirsizse üst sınır yok', () => {
    const r = izHesapla(kayit({ tur: 'abs', uzunluk: { deger: 18 } }), 1, o(), ayar)
    yak(r.nominal, 56.6); yak(r.aralik!.min, 53.7); yak(r.aralik!.max!, 59.37)
    expect(r.etiket).toBe('asgari-hiz')
    expect(izHesapla(kayit({ tur: 'abs', uzunluk: { deger: 18 }, izBaslangiciBelirsiz: 'evet' }), 1, o(), ayar).aralik!.max).toBeNull()
  })
  it('S4 çarpma sonrası sürüklenme: f = [0,5 ; 1,0]·μ', () => {
    const r = izHesapla(kayit({ tur: 'carpma-sonrasi', uzunluk: { deger: 15 } }), 1, o(), ayar)
    yak(r.aralik!.min, 36.54); yak(r.aralik!.max!, 51.67)
    expect(r.etiket).toBe('carpma-sonrasi-hiz')
  })
  it('S5 motosiklet kayması (genel): [0,35 ; 0,61]', () => {
    const r = izHesapla(kayit({ tur: 'motosiklet-kayma', uzunluk: { deger: 25 } }), 1, o(dosya('Motosiklet')), ayar)
    yak(r.aralik!.min, 47.17); yak(r.aralik!.max!, 62.27); yak(r.nominal, 55.24)
  })
  it('S6 yaya fırlatma: Searle, Wood, Hill/Dettinger; kapsayıcı ve ortak aralık; Toor / Appleby pasif', () => {
    const c = dosya(); c.yayalar = [{ dogumTarihi: '1980-01-01' }]; c.kazaYeri = { tarih: '2025-06-14' }
    const r = izHesapla(kayit({ tur: 'yaya-firlatma', sahipTur: 'yaya', firlatma: { deger: 20 }, yayaZemin: 'asfalt', carpismaTipi: 'sarma' }), 1, o(c), { ...ayar, yayaMuBandi: 0 })
    const m = Object.fromEntries(r.modeller!.map((x) => [x.id, x]))
    yak(m.searle.min, 48.35); yak(m.searle.max, 57.93)
    yak(m.wood.min, 31.39); yak(m.wood.max, 60.69)
    yak(m.hill.min, 57.65); yak(m.hill.max, 57.65)
    expect(m.toor.durum).toBe('devre-disi'); expect(m.appleby.durum).toBe('devre-disi')
    yak(r.kapsayici!.min, 31.39); yak(r.kapsayici!.max!, 60.69)
    yak(r.ortak!.min, 57.65); yak(r.ortak!.max!, 57.65)
  })
  it('S6b Searle μ 0,60 ile 0,79 arasında', () => {
    expect(searle(0.6, 20, 9.81)!.min).toBeCloseTo(47.37, 2)
    expect(searle(0.79, 20, 9.81)!.max).toBeCloseTo(63.38, 2)
    const r = izHesapla(kayit({ tur: 'yaya-firlatma', sahipTur: 'yaya', firlatma: { deger: 20 }, yayaMu: { min: 0.6, max: 0.79 } }), 1, o(), ayar)
    const s = r.modeller!.find((x) => x.id === 'searle')!
    yak(s.min, 47.37); yak(s.max, 63.38)
  })
  it('çocuk yayada Wood çocuk katsayıları (yaş eşiği ayardan)', () => {
    const c = dosya(); c.yayalar = [{ dogumTarihi: '2015-01-01' }]; c.kazaYeri = { tarih: '2025-06-14' }
    const r = izHesapla(kayit({ tur: 'yaya-firlatma', sahipTur: 'yaya', firlatma: { deger: 20 } }), 1, o(c), ayar)
    yak(r.modeller!.find((x) => x.id === 'wood')!.min, 7.308 * Math.sqrt(20))
    expect(r.modeller!.find((x) => x.id === 'hill')!.durum).toBe('girdi-eksik')
  })
  it('Searle yükseklik terimi ayarla açılır (varsayılan kapalı)', () => {
    expect(IZ_VARSAYILAN.searleYukseklik).toBe(false)
    expect(searle(0.66, 20, 9.81, 1)!.max).toBeCloseTo(Math.sqrt(2 * 0.66 * 9.81 * (20 - 0.66)) * 3.6, 6)
  })
  it('GFH çapraz kontrol: tek bölümlü, bantsız birleşik iz = GFH fren izi hızı (Excel J sütunu)', () => {
    const r = izHesapla(kayit({ tur: 'fren-bilesik', uzunluk: { deger: 20 }, egim: 0 }), 1, o(), { ...ayar, muBandi: 0 })
    const gfh = hesapla({ frenIzi: 20, mu: 0.7, egim: 0 }).frenIziHiz as number
    yak(gfh, 59.66); yak(r.nominal, gfh); yak(r.aralik!.min, gfh)
  })
  it('azami hız karşılaştırması ve nitel kayıtlar; çarpma noktası sıralaması', () => {
    const c = dosya(); c.kazaYeri = { azamiHiz: 50 }
    c.modules['iz-analizi'] = { izler: [
      kayit({ id: 'a', tur: 'dokuntu', poiMesafe: 14, referans: 'ÇN' }),
      kayit({ id: 'b', tur: 'kazima', poiMesafe: 0.5, referans: 'ÇN' }),
      kayit({ id: 'c', tur: 'abs', uzunluk: { deger: 18 } }),
    ] }
    const a = izAnalizi(c, DEFAULT_SETTINGS.gfh, ayar)
    expect(a.sonuclar[0].durum).toBe('nitel')
    expect(a.sonuclar[2].azami).toBe('ustu')
    expect(a.poi.map((p) => p.kayit.id)).toEqual(['b', 'a'])
    expect(a.genelUyarilar.some((u) => /döküntü/.test(u.metin))).toBe(true)
  })
  it('aralık okuma: "20", "19,8 – 20,2", sayı', () => {
    expect(aralikOku('20')).toEqual({ deger: 20 }); expect(aralikOku(12.5)).toEqual({ deger: 12.5 })
    expect(aralikOku('19,8 – 20,2')).toEqual({ min: 19.8, max: 20.2 }); expect(aralikOku('—')).toBeUndefined()
  })
})

describe('İz Analizi — ayarlar', () => {
  it('eski ayarda iz yoksa varsayılan gelir ve modül açılır; kısmi ayar tamamlanır', () => {
    const eski = mergeSettings({ enabledModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk'], knownModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk'] } as never)
    expect(eski.iz).toEqual(IZ_VARSAYILAN)
    expect(eski.enabledModules).toContain('iz-analizi')
    const kapali = mergeSettings({ enabledModules: ['gorus-fren-hiz'], knownModules: [...DEFAULT_SETTINGS.knownModules] } as never)
    expect(kapali.enabledModules).not.toContain('iz-analizi')
    const k = izAyarBirlestir({ muBandi: 0.2, metinler: { baslik: 'X' } } as never)
    expect(k.muBandi).toBe(0.2); expect(k.metinler.baslik).toBe('X'); expect(k.metinler.sinirlar).toBe(IZ_VARSAYILAN.metinler.sinirlar)
    expect(k.poiSirasi.length).toBe(IZ_VARSAYILAN.poiSirasi.length)
  })
  it('μ tablosu GFH ile ortak: tablo değişince İz sonucu da değişir', () => {
    const gfh = { ...DEFAULT_SETTINGS.gfh, muTablosu: { ...DEFAULT_SETTINGS.gfh.muTablosu, gruplar: DEFAULT_SETTINGS.gfh.muTablosu.gruplar.map((g) => (g.id === 'otomobil' ? { ...g, degerler: { ...g.degerler, kuru: 0.8 } } : g)) } }
    const r = izHesapla(kayit({ tur: 'abs', uzunluk: { deger: 18 } }), 1, ortamOlustur(dosya(), gfh), { ...ayar, muBandi: 0 })
    yak(r.nominal, Math.sqrt(2 * 9.81 * 0.8 * 18) * 3.6)
  })
})
