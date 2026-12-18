import { describe, expect, it } from 'vitest'
import { kartSayfalari, MM, YAZDIRMA_YUKSEKLIGI_MM, ALTBILGI_BOSLUGU_MM, PAY_MM } from '@/lib/sayfalama'

const kapasite = (ust: number, alt: number) => (YAZDIRMA_YUKSEKLIGI_MM - ALTBILGI_BOSLUGU_MM - PAY_MM) * MM - ust - alt

describe('kart sayfalama (PDF / yazdırma)', () => {
  it('ölçüm yokken 3\'er kart', () => {
    expect(kartSayfalari(['a', 'b', 'c', 'd'], null)).toEqual([[0, 3], [3, 4]])
  })
  it('kartlar sığdığı kadar aynı sayfada; sığmayan sonraki sayfaya geçer, kart bölünmez', () => {
    const k = kapasite(100, 50)
    const olcum = { ust: 100, alt: 50, baslik: 0, kart: { a: k * 0.4, b: k * 0.4, c: k * 0.4, d: k * 0.1, e: k * 0.1 } }
    expect(kartSayfalari(['a', 'b', 'c', 'd', 'e'], olcum)).toEqual([[0, 2], [2, 5]])
  })
  it('ilk sayfada grup başlığının yeri ayrılır', () => {
    const k = kapasite(0, 0)
    const olcum = { ust: 0, alt: 0, baslik: k * 0.3, kart: { a: k * 0.4, b: k * 0.4 } }
    expect(kartSayfalari(['a', 'b'], olcum)).toEqual([[0, 1], [1, 2]])
  })
  it('tek başına sayfadan uzun kart kendi sayfasında kalır', () => {
    const k = kapasite(0, 0)
    const olcum = { ust: 0, alt: 0, baslik: 0, kart: { a: k * 0.2, b: k * 1.5, c: k * 0.2 } }
    expect(kartSayfalari(['a', 'b', 'c'], olcum)).toEqual([[0, 1], [1, 2], [2, 3]])
  })
  it('çok sayıda kısa kart tek sayfada', () => {
    const k = kapasite(0, 0)
    const kart = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`k${i}`, k / 7]))
    expect(kartSayfalari(Object.keys(kart), { ust: 0, alt: 0, baslik: 0, kart })).toEqual([[0, 6]])
  })
})
