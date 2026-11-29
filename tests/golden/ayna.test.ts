/** Ayna Görüş Analizi — altın örnekler (docs/moduller/ayna-literatur.md §4 Adım 6). */
import { describe, expect, it } from 'vitest'
import { AYNA_VARSAYILAN, KATEGORI_AD, type AynaAyar } from '@/modules/ayna/ayar'
import { aynaAnalizi, slab, kutuAraligi, birlesim, toplam, type AynaAnalizi } from '@/modules/ayna/compute'

const I = 'Mevcut — işlevsel, uygun ayarlı'
const ayar: AynaAyar = AYNA_VARSAYILAN
const vaka = (ayna: Record<string, unknown>, cinsi = '') => ({ araclar: [{ cinsi, ayna }], suruculer: [{}] })
const analiz = (ayna: Record<string, unknown>, cinsi = '', a: AynaAyar = ayar): AynaAnalizi => aynaAnalizi(vaka(ayna, cinsi) as never, 0, a, 1.5)
const sinif = (a: AynaAnalizi, ad: string) => a.senaryolar[0].fiili.siniflar.find((k) => `${k.kullanilan}-${k.fiziksel}` === ad)

const ORNEK1 = { kategori: KATEGORI_AD('M1'), genislik: 1.8, gozYan: 0.4, s1: I, s3Sol: I, s3Sag: I, manevra: 'Sol şerit değişimi', hedef: 'Motosiklet', x0: -8, y0: 3, vx: 20 }
const ORNEK2 = { kategori: KATEGORI_AD('N3'), genislik: 2.55, gozYan: 0.6, gozOn: 1.2, gozYukseklik: 2.4, pencereAlt: 1.9, s2Sol: I, s2Sag: I, s4Sol: I, s4Sag: I, s5Sag: I, s6: I,
  manevra: 'Sağa dönüş', hedef: 'Bisikletli', x0: -1, y0: -2.85, vx: 5, hedefYukseklik: 1.7 }

describe('aralık yardımcıları', () => {
  it('slab ve kutu kesişimi kapalı biçimde', () => {
    expect(slab(-8, 5.5556, -Infinity, -20)![0]).toBeCloseTo(2.16, 2)
    expect(slab(3, 0, 0.4, 4.4)).toEqual([-Infinity, Infinity])
    expect(slab(5, 0, 0.4, 4.4)).toBeNull()
    expect(kutuAraligi({ xmin: -Infinity, xmax: -20, ymin: 0.4, ymax: 4.4 }, -8, 3, 20 / 3.6, 0, 3)).toEqual([expect.closeTo(2.16, 6), 3])
    expect(birlesim([[0, 1], [0.5, 2], [3, 4]])).toEqual([[0, 2], [3, 4]])
    expect(toplam([[0, 1], [0.5, 2]])).toBe(2)
  })
})

describe('Örnek 1 — M1 sola şerit değiştirme, arkadan motosiklet', () => {
  const a = analiz(ORNEK1)
  const s = a.senaryolar[0]
  it('Sınıf III sol asgari alanında 2,16–3,00 s; R46 asgari görüş alanı dışında geçen süre 2,16 s', () => {
    expect(sinif(a, 'III-sol')!.araliklar).toEqual([[expect.closeTo(2.16, 6), 3]])
    expect(s.fiili.sureGorunur).toBeCloseTo(0.84, 6)
    expect(s.fiili.sureDisinda).toBeCloseTo(2.16, 6)
    expect(s.fiili.ilkGorunme).toBe(3)
    expect(s.theta0).toBeCloseTo(159.44, 2)
    expect(s.bolge0).toBe('arka')
    expect(s.fiili.dogrudan).toEqual([])
  })
  it('etiket G2 (kısmen), bir ayna bakışına yeterli süre (0,84 ≥ 0,68)', () => {
    expect(a.etiket).toBe('G2'); expect(s.altEtiket).toBe('yeterli'); expect(s.azaldi).toBe(false)
    expect(a.etiketMetni).not.toMatch(/kör alan/i)
  })
})

describe('Örnek 2 — N3 sağa dönüş, sağda bisikletli', () => {
  const a = analiz(ORNEK2)
  const s = a.senaryolar[0]
  it('V sağ [0; 0,54], IV sağ [0,36; 3], II sağ şeridi [2,16; 3] → pencerenin tamamı', () => {
    expect(sinif(a, 'V-sag')!.araliklar).toEqual([[0, expect.closeTo(0.54, 6)]])
    expect(sinif(a, 'IV-sag')!.araliklar).toEqual([[expect.closeTo(0.36, 6), 3]])
    expect(sinif(a, 'II-sag')!.araliklar).toEqual([[expect.closeTo(2.16, 6), 3]])
    expect(sinif(a, 'VI-on')!.araliklar).toEqual([])
    expect(s.fiili.sureGorunur).toBeCloseTo(3, 6)
    expect(a.etiket).toBe('G1')
  })
  it('yan cam alt kenarı: d_g = 9,36 m, h_gerek = 1,669 m', () => {
    expect(a.pencereAlti!.dg).toBeCloseTo(9.36, 6)
    expect(a.pencereAlti!.hGerek).toBeCloseTo(1.6692, 4)
    expect(a.pencereAlti!.gorunen).toBeCloseTo(0.0308, 3)
  })
})

describe('Örnek 3 — teknik eksiklik: V kırık, IV ayarsız', () => {
  const a = analiz({ ...ORNEK2, s5Sag: 'Kırık / çatlak / görüntü bozuk', s4Sag: 'Mevcut — ayarı yetersiz / görüş alanı dışına yönelmiş' })
  const s = a.senaryolar[0]
  it('uygun aynalarla G1 (3 s), mevcut durumla G2 (0,84 s)', () => {
    expect(s.varsayimsal.sureGorunur).toBeCloseTo(3, 6)
    expect(s.fiili.sureGorunur).toBeCloseTo(0.84, 6)
    expect(a.etiket).toBe('G2'); expect(s.azaldi).toBe(true)
  })
  it('II de yoksa G4 (uygun aynalarla görülecekti)', () => {
    const b = analiz({ ...ORNEK2, s5Sag: 'Kırık / çatlak / görüntü bozuk', s4Sag: 'Yok', s2Sag: 'Yok' })
    expect(b.etiket).toBe('G4')
    expect(b.etiketMetni).toMatch(/ölçüm\/keşif gerekli/)
  })
})

describe('Örnek 4 — kenar durumları', () => {
  it('vx = 0: sabit hedef, tam sınırda (kapalı aralık)', () => {
    const a = analiz({ ...ORNEK1, x0: -25, y0: 4.4, vx: 0 })
    expect(a.senaryolar[0].fiili.sureGorunur).toBeCloseTo(3, 6); expect(a.etiket).toBe('G1')
  })
  it('direksiyon sağda: ayna görüntüsü simetrik', () => {
    const sol = analiz(ORNEK1), sag = analiz({ ...ORNEK1, direksiyon: 'Sağda', y0: -3, s3Sol: I, s3Sag: I })
    expect(sag.senaryolar[0].fiili.sureGorunur).toBeCloseTo(sol.senaryolar[0].fiili.sureGorunur, 6)
    expect(sag.etiket).toBe(sol.etiket)
  })
  it('kamyon kategorisi seçilmemiş → G0 ve uyarı; motosiklet → R46 kapsamı dışında (GX)', () => {
    const k = analiz({ ...ORNEK1, kategori: '' }, 'Kamyon')
    expect(k.etiket).toBe('G0'); expect(k.uyarilar.join(' ')).toMatch(/kategorisi belirlenemedi/)
    const m = analiz({ ...ORNEK1, kategori: '' }, 'Motosiklet')
    expect(m.etiket).toBe('GX'); expect(m.kapsamDisi).toBe(true); expect(m.etiketMetni).toMatch(/R46 kapsamı dışında/)
    expect(analiz({ ...ORNEK1, kategori: '' }, 'Otomobil').kategori).toBe('M1')
  })
  it('hiçbir alanda değil → G3 (kör alan olasılığı yalnız ölçüm/keşif ibaresiyle)', () => {
    const a = analiz({ ...ORNEK1, x0: -10, y0: 3, vx: 0 })
    expect(a.etiket).toBe('G3'); expect(a.etiketMetni).toMatch(/ölçüm\/keşif gerekli/)
  })
  it('M1: III sol yoksa II sol ikame edilir', () => {
    const a = analiz({ ...ORNEK1, s3Sol: 'Yok', s2Sol: I })
    const r = a.satirlar.find((x) => x.sinif === 'III' && x.fiziksel === 'sol')!
    expect(r.ikameEdildi).toBe(true); expect(r.kullanilan).toBe('II')
    // Sınıf II ana alanı 30 m'den itibaren: τ ≥ (30 − 8)/5,556 = 3,96 s → pencerede yok; 1 m şerit de yok
    expect(a.etiket).toBe('G3')
  })
  it('belirsizlik: iki uç senaryo; etiketler farklıysa senaryoya bağlı', () => {
    const a = analiz({ ...ORNEK1, x0Min: -25, x0Max: -8 })
    expect(a.senaryolar.map((x) => x.ad)).toEqual(['Esas', 'Alt uç', 'Üst uç'])
    expect(a.senaryolar[1].etiket).toBe('G1'); expect(a.senaryolar[2].etiket).toBe('G2')
    expect(a.senaryoyaBagli).toBe(true); expect(a.etiketMetni).toBe('Senaryoya bağlı (G1 / G2)')
  })
  it('kontrol aralığı ayardan; A sütunu engeli doğrudan görüşten çıkarılır', () => {
    const a = analiz({ ...ORNEK1, x0: 10, y0: 3, vx: 0, aSutunuYon: 16.7, aSutunuAci: 6 }, '', { ...ayar, pencere: 2 })
    expect(a.P).toBe(2)
    expect(a.senaryolar[0].fiili.dogrudan).toEqual([])
    expect(a.bayraklar.aSutunuSure).toBeCloseTo(2, 6)
    expect(analiz({ ...ORNEK1, x0: 10, y0: 3, vx: 0 }).etiket).toBe('G1')
  })
  it('gözcü notu: ağır vasıta geri manevrası, hedef R46 alanı dışında', () => {
    const a = analiz({ ...ORNEK2, manevra: 'Geri hareket', x0: -30, y0: 0, vx: 0 })
    expect(a.etiket).toBe('G3'); expect(a.bayraklar.gozcu).toBe(true)
  })
})
