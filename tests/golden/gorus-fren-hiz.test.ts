import { describe, it, expect } from 'vitest'
import expected from './expected-gorus-fren-hiz.json'
import { GFH, GFH_VARSAYILAN, cozumle, hesapla, kontrolSatiri, type Girdi } from '@/modules/gorus-fren-hiz/compute'

/** Gorus_Mesafesi_Fren_Izi_Hiz_Analiz_Sistemi.xlsx önbellek değerleri (scripts/extract/build_gorus_fren_hiz.py). */
const girdi = (g: Record<string, number | null>): Girdi => Object.fromEntries(Object.entries(g).filter(([, v]) => v !== null)) as Girdi
const yakin = (a: unknown, b: unknown) => {
  if (b === null || b === '') expect(a).toBe('')
  else if (typeof b === 'number') expect(a as number).toBeCloseTo(b, 9)
  else expect(a).toBe(b)
}

describe('Görüş – Fren izi – Hız: Sürücü Analizi (Excel birebir)', () => {
  for (const r of expected.surucuAnalizi) {
    it(`satır ${r.satir}: I…Q Excel ile aynı`, () => {
      const s = hesapla(girdi(r.girdi as Record<string, number | null>))
      for (const [k, v] of Object.entries(r.cikti)) yakin(s[k as keyof typeof s], v)
    })
  }
  it('Excel içeriği: 7 girdi (4 ölçüm, 3 parametre), 9 hesap, 11 açıklama; varsayılanlar μ 0,6 · 1,5 sn · %0', () => {
    expect(GFH.sutunlar.filter((s) => s.tur === 'olcum').map((s) => s.key)).toEqual(['gorusMesafesi', 'frenIzi', 'kameraMesafe', 'kameraSure'])
    expect(GFH.sutunlar.filter((s) => s.tur === 'parametre').map((s) => s.key)).toEqual(['mu', 'tepkiSuresi', 'egim'])
    expect(GFH.sutunlar.filter((s) => s.tur === 'hesap').length).toBe(9)
    expect(GFH.aciklamalar.length).toBe(11)
    expect([GFH_VARSAYILAN.mu, GFH_VARSAYILAN.tepkiSuresi, GFH_VARSAYILAN.egim, GFH_VARSAYILAN.g]).toEqual([0.6, 1.5, 0, 9.81])
  })
})

describe('Hız Kontrol Tablosu (Excel birebir, varsayılan parametrelerle)', () => {
  it('25 satır (10–130 km/sa) aynı', () => {
    expect(expected.hizKontrol.length).toBe(25)
    for (const r of expected.hizKontrol) {
      const s = kontrolSatiri(r.hiz, { mu: GFH.kontrolTablosu.mu, tepkiSuresi: GFH.kontrolTablosu.tepkiSuresi, gorusMesafesi: GFH.kontrolTablosu.gorusMesafesi })
      for (const k of ['hizMs', 'tepkiMesafesi', 'etkinYavaslama', 'frenMesafesi', 'durmaMesafesi', 'marj'] as const) expect(s[k]).toBeCloseTo(r[k], 9)
    }
  })
})

describe('Uygulama katmanı (cozumle)', () => {
  it('μ tablodan belirlenemezse yedek değer (Excel varsayılanı 0,6) ve uyarı; sonuç Excel 1. satırla aynı', () => {
    const a = cozumle({ gfh: { gorusMesafesi: '50', frenIzi: '12', kameraMesafe: '7,5', kameraSure: '3,6' } }, 0, GFH_VARSAYILAN)
    expect(a.kaynak).toMatchObject({ mu: 'varsayilan', tepkiSuresi: 'varsayilan', egim: 'varsayilan', gorusMesafesi: 'girildi' })
    expect(a.sonuc.gorusAzamiHiz).toBeCloseTo(61.15915321032223, 9)
    expect(a.uyarilar.some((u) => /tablodan belirlenemedi/.test(u.metin))).toBe(true)
  })
  it('μ sistemce belirlenir: araç cinsi × 3.5 yol yüzeyi; yüzey boşsa 2.3 hava durumu; elle yazılan μ yok sayılır', () => {
    const o = cozumle({ gfh: { gorusMesafesi: 50, mu: 0.95 } }, 0, GFH_VARSAYILAN, { aracCinsi: 'Otomobil', yolYuzeyi: '1. Kuru', havaDurumu: 'Yağmur' })
    expect(o.girdi.mu).toBe(0.7); expect(o.kaynak.mu).toBe('tablo')
    expect(o.muBilgi.aciklama).toMatch(/Otomobil.*Kuru.*3\.5 Yol yüzeyi/)
    const k = cozumle({ gfh: { gorusMesafesi: 50 } }, 0, GFH_VARSAYILAN, { aracCinsi: 'Kamyon', havaDurumu: 'Yağmur' })
    expect(k.girdi.mu).toBe(0.4); expect(k.muBilgi.kosulKaynak).toBe('hava')
    const d = cozumle({ gfh: { gorusMesafesi: 50 } }, 0, GFH_VARSAYILAN, { aracCinsi: 'Diğer', yolYuzeyi: 'Islak' })
    expect(d.girdi.mu).toBe(0.6); expect(d.muBilgi.eksik.join()).toMatch(/Diğer/)
  })
  it('Ayarlar tablosundaki değer kullanılır', () => {
    const ayar = { ...GFH_VARSAYILAN, muTablosu: { ...GFH_VARSAYILAN.muTablosu, gruplar: GFH_VARSAYILAN.muTablosu.gruplar.map((g) => (g.id === 'otomobil' ? { ...g, degerler: { ...g.degerler, islak: 0.55 } } : g)) } }
    expect(cozumle({ gfh: { gorusMesafesi: 50 } }, 0, ayar, { aracCinsi: 'Taksi', yolYuzeyi: 'Islak' }).girdi.mu).toBe(0.55)
  })
  it('veri yoksa analiz yok; tepki süresi sürücü reaksiyon süresinden alınabilir', () => {
    expect(cozumle({}, 0, GFH_VARSAYILAN).veriVar).toBe(false)
    const a = cozumle({ reaksiyonSuresi: 1, gfh: { gorusMesafesi: 40 } }, 0, GFH_VARSAYILAN)
    expect(a.kaynak.tepkiSuresi).toBe('surucu'); expect(a.girdi.tepkiSuresi).toBe(1)
  })
  it('Excel tuzakları uyarılır ama sayılar değişmez: kamera mesafesi boş → 0 km/sa; yokuş aşağı μ+eğim ≤ 0', () => {
    const a = cozumle({ gfh: { gorusMesafesi: 50, kameraSure: 2 } }, 0, GFH_VARSAYILAN)
    expect(a.sonuc.kameraHiz).toBe(0)
    expect(a.uyarilar.map((u) => u.metin).join(' ')).toMatch(/#50/)
    const b = cozumle({ gfh: { gorusMesafesi: 50, egim: -20, kameraMesafe: 10, kameraSure: 1 } }, 0, GFH_VARSAYILAN, { aracCinsi: 'Motosiklet', yolYuzeyi: 'Buzlu' })
    expect(b.girdi.mu).toBe(0.05)
    expect(b.sonuc.etkinYavaslama).toBe(0.01)
    expect(b.uyarilar.map((u) => u.metin).join(' ')).toMatch(/#52/)
  })
  it('azami hız aşımı yalnız bilgi olarak eklenir', () => {
    const a = cozumle({ gfh: { gorusMesafesi: 60, kameraMesafe: 20, kameraSure: 1 } }, 0, GFH_VARSAYILAN, { azamiHiz: 50 })
    expect(a.sonuc.kameraHiz).toBeCloseTo(72, 9)
    expect(a.uyarilar.some((u) => /azami hızı 50/.test(u.metin))).toBe(true)
  })
})
