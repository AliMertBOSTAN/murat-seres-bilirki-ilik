import { describe, it, expect } from 'vitest'
import { SR, carpanHesapla, etiketle, kanaatPuani, sinifBul, sorumlulukHesapla, yuzdeYuvarla } from '@/modules/sorumluluk/compute'
import { computeSurucuKacinma, computeKurumKacinma } from '@/modules/kacinma-mutalaa/compute'
import { DEFAULT_SETTINGS as PAKET } from '@/store/settingsStore'
import { newCase } from '@/model/case'
import { NORMATIF, hesaplaListe } from '@/engine/normatif'

// Excel'de kurumlarda KD yoktur
const DEFAULT_SETTINGS = { ...PAKET, sorumluluk: { ...PAKET.sorumluluk, kurumKd: 0 } }

/**
 * Trafik Kazası Bilirkişiliği 001.xlsb — Sorumluluk zinciri (SRNK → SKKİ → TKSR → KŞDZ → KNAT).
 * Önbellek değerleri: SRNK!AS47 = 1004, AS97 = 892; SKKİ!AM20 = 1004, AM43 = 1248,8, AR90 = 426, AR122 = 280;
 * TKSR!AR148 = 0,5 / AR150 = 0,375; KNAT tablo 3: 3834 / 2520 → 0,603399 / 0,396601.
 */
describe('Excel formülleri', () => {
  it('SKKİ: kaçınma puanı (1. sürücü [0,0,1,0,0] → 1004; 2. sürücü [0,0,1,2,0] → 1248,8)', () => {
    expect(computeSurucuKacinma({ aldigiYol: null, yolunZamani: null, temelKusurPuani: 1004, senaryoPuanlari: [0, 0, 1, 0, 0] }).toplamKusur).toBe(1004)
    expect(computeSurucuKacinma({ aldigiYol: null, yolunZamani: null, temelKusurPuani: 892, senaryoPuanlari: [0, 0, 1, 2, 0] }).toplamKusur).toBeCloseTo(1248.8, 9)
    expect(computeKurumKacinma({ temelKusur: 426, bilgiSuresi: 'Belirsiz', senaryoPuani: 5 }).AR).toBe(426)
  })
  it('KNAT AA: S·(1+KD·Ç) − S·W/100 (KD > 0) · S·(1 − W/100); Excel önbellek çarpanıyla 1506 / 1873,2 / 426 / 280', () => {
    expect(kanaatPuani(1004, 1, 0.5, 0)).toBe(1506)
    expect(kanaatPuani(1248.8, 1, 0.5, 0)).toBeCloseTo(1873.2, 9)
    expect(kanaatPuani(426, 0, 0.375, null)).toBe(426)
    expect(kanaatPuani(280, null, 0.375, 0)).toBe(280)
    expect(kanaatPuani(1000, 1, 0.5, 10)).toBe(1400) // W pozitif → azaltır
    expect(kanaatPuani(1000, null, 0, -10)).toBe(1100) // W negatif → artırır (Excel % formülünde FALSE, #60)
  })
  it('KNAT AL: sıra → ASLİ / 1. TALİ / 2. TALİ / 3. TALİ; 0 → KUSURSUZ; tablo 3 önbelleği 0,603399 / 0,396601', () => {
    expect(etiketle([1506, 1873.2, 426, 280])).toEqual(['1. TALİ KUSUR', 'ASLİ KUSUR', '2. TALİ KUSUR', '3. TALİ KUSUR'])
    expect(etiketle([426, 280, 0])).toEqual(['ASLİ KUSUR', '1. TALİ KUSUR', 'KUSURSUZ'])
    const x = [426 * 9, 280 * 9]
    expect(x[0] / (x[0] + x[1])).toBeCloseTo(0.603399, 6)
  })
  it('TKSR: çarpan = ORTALAMA(suçun nevi, kaza hareketleri) × 0,05; sınıf bantları', () => {
    expect(SR.carpan.katsayi).toBe(0.05)
    expect(carpanHesapla(10, 10)).toBe(0.5) // Excel önbelleği (AN = AP = 10)
    expect(carpanHesapla(10, 8)).toBeCloseTo(0.45, 9) // amaçlanan: AP20 ve AP87
    expect(carpanHesapla(null, null)).toBe(0)
    expect(sinifBul(10)?.ad).toBe('Yükseltici Taksir'); expect(sinifBul(30)?.ad).toBe('Bilinçli taksir'); expect(sinifBul(7)?.ad).toBe('Taksir')
    expect(SR.sucunNevi.surucuSorulari.length).toBe(7)
    expect(SR.kazaHareketi.gruplar.flatMap((g) => g.maddeler.map((m) => m.kod))).toEqual(['1.1', '1.2', '2.1', '2.2', '2.3'])
  })
  it('yüzde yuvarlama toplamı 100 tutar', () => {
    expect(yuzdeYuvarla([1506, 1873.2, 426, 280])).toEqual([37, 46, 10, 7])
    expect(yuzdeYuvarla([1, 1, 1]).reduce((a, b) => a + b)).toBe(100)
  })
})

describe('Uygulama zinciri (sorumlulukHesapla)', () => {
  const dosya = () => {
    const c = newCase('test', 'paket')
    c.suruculer = [{ adi: 'A Sürücü' }, { adi: 'B Sürücü' }]
    c.araclar = [{ plaka: '06 A 1' }, { plaka: '06 B 2' }]
    c.yayalar = []
    c.modules['kacinma-mutalaa'] = {
      suruculer: [{ temelKusurPuani: 1004, senaryoPuanlari: [0, 0, 1, 0, 0] }, { temelKusurPuani: 892, senaryoPuanlari: [0, 0, 1, 2, 0] }],
      kurumlar: [{ kurum: 'Belediye', temelKusur: 426, bilgiSuresi: 'Belirsiz', senaryoPuani: 5 }, { kurum: 'Müteahhit', temelKusur: 280, bilgiSuresi: '', senaryoPuani: 5 }],
    }
    c.modules.sorumluluk = { taraflar: {
      'surucu-0': { kd: 1, sucunNevi: [1, 2, 1, 2, 2, 1, 1], kazaHareketi: { '1.1': 5, '2.2': 3 }, siddet: 5 },
      'surucu-1': { kd: 1, sucunNevi: [1, 2, 1, 2, 2, 1, 1], kazaHareketi: { '1.1': 5, '2.2': 3 }, siddet: 5 },
      'kurum-0': { sucunNevi: [3, 3, 3, 3, 3, 3, 3], kazaHareketi: { '1.1': 5, '2.2': 3 }, siddet: 9 },
      'kurum-1': { sucunNevi: [1, 1, 1, 1, 1, 1, 1], kazaHareketi: { '1.1': 2 }, siddet: 9 },
    } }
    return c
  }
  it('Excel zinciri: kaçınma → çarpan → kanaat → şiddet ağırlıklı oran → etiket', () => {
    const r = sorumlulukHesapla(dosya(), DEFAULT_SETTINGS)
    expect(r.taraflar.map((t) => t.key)).toEqual(['surucu-0', 'surucu-1', 'kurum-0', 'kurum-1'])
    expect(r.taraflar.map((t) => t.S)).toEqual([1004, expect.closeTo(1248.8, 6), 426, 280])
    expect(r.taraflar.map((t) => [t.sn, t.kh])).toEqual([[10, 8], [10, 8], [21, 8], [7, 2]])
    expect(r.taraflar[0].carpan).toBeCloseTo(0.45, 9)
    expect(r.taraflar[0].AA).toBeCloseTo(1004 * 1.45, 9)
    expect(r.taraflar[2].AA).toBe(426) // kurum: KD yok → çarpan etkisiz (Excel ile aynı)
    expect(r.agirlikli).toBe(true)
    const X = [1004 * 1.45 * 5, 1248.8 * 1.45 * 5, 426 * 9, 280 * 9], T = X.reduce((a, b) => a + b)
    r.taraflar.forEach((t, i) => expect(t.hesaplananOran).toBeCloseTo((X[i] / T) * 100, 9))
    expect(r.taraflar.map((t) => t.etiket)).toEqual(['1. TALİ KUSUR', 'ASLİ KUSUR', '2. TALİ KUSUR', '3. TALİ KUSUR'])
    expect(r.taraflar[0].sinif).toBe('Yükseltici Taksir')
  })
  it('şiddet eksikse ağırlıksız oran ve uyarı; bilirkişi oranı (%100) etiketleri belirler', () => {
    const c = dosya()
    const v = c.modules.sorumluluk as { taraflar: Record<string, Record<string, unknown>> }
    delete v.taraflar['kurum-1'].siddet
    let r = sorumlulukHesapla(c, DEFAULT_SETTINGS)
    expect(r.agirlikli).toBe(false); expect(r.uyarilar.join()).toMatch(/şiddet/i)
    Object.assign(v.taraflar['surucu-0'], { oran: 60 }); Object.assign(v.taraflar['surucu-1'], { oran: 25 }); Object.assign(v.taraflar['kurum-0'], { oran: 15 }); Object.assign(v.taraflar['kurum-1'], { oran: 0 })
    r = sorumlulukHesapla(c, DEFAULT_SETTINGS)
    expect(r.sonOranTamam).toBe(true)
    expect(r.taraflar.map((t) => t.sonEtiket)).toEqual(['ASLİ KUSUR', '1. TALİ KUSUR', '2. TALİ KUSUR', 'KUSURSUZ'])
    Object.assign(v.taraflar['kurum-0'], { oran: 10 })
    r = sorumlulukHesapla(c, DEFAULT_SETTINGS)
    expect(r.sonOranTamam).toBe(false); expect(r.uyarilar.join()).toMatch(/%100/)
  })
  it('kaldırılan taraf değerlendirmeye ve orana girmez, listede geri eklenebilir olarak durur', () => {
    const c = dosya()
    ;(c.modules.sorumluluk as { cikarilanlar?: string[] }).cikarilanlar = ['kurum-1']
    const r = sorumlulukHesapla(c, DEFAULT_SETTINGS)
    expect(r.taraflar.map((t) => t.key)).toEqual(['surucu-0', 'surucu-1', 'kurum-0'])
    expect(r.cikarilanlar).toEqual([{ key: 'kurum-1', ad: 'Müteahhit', altBilgi: 'Sorumlu kurum / zilyet' }])
    expect(r.taraflar.reduce((a, t) => a + t.hesaplananOran, 0)).toBeCloseTo(100, 9)
    expect(c.modules['kacinma-mutalaa']).toMatchObject({ kurumlar: [{ kurum: 'Belediye' }, { kurum: 'Müteahhit' }] }) // dosyadaki kayıt durur
  })

  it('kaçınma temel puanı boşsa sürücünün normatif toplamı kullanılır', () => {
    const c = dosya()
    ;(c.modules['kacinma-mutalaa'] as { suruculer: Record<string, unknown>[] }).suruculer[0].temelKusurPuani = undefined
    const liste = NORMATIF.listeler.find((l) => l.id === 'srnk-4')!
    const maddeler = liste.maddeler.filter((m) => !m.baslik).slice(0, 3)
    c.kazaYeri.azamiHiz = 50
    c.suruculer[0].normatif = { listeler: ['srnk-4'], kayit: { 'srnk-4': { cevaplar: Object.fromEntries(maddeler.map((m) => [m.key, 'Hayır'])) } } }
    const beklenen = hesaplaListe(liste, { cevaplar: Object.fromEntries(maddeler.map((m) => [m.key, 'Hayır'])) }, 50).toplam
    expect(beklenen).toBeGreaterThan(0)
    const r = sorumlulukHesapla(c, DEFAULT_SETTINGS)
    expect(r.taraflar[0].N).toBe(beklenen)
    expect(r.taraflar[0].S).toBe(beklenen) // senaryo [0,0,1,0,0] → temel puanın tamamı
    expect(r.taraflar[0].Skaynak).toMatch(/normatif toplamdan/)
  })
})
