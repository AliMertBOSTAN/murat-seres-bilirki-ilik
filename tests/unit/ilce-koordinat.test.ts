import { describe, expect, it } from 'vitest'
import ilIlce from '@data/reference/il-ilce.json'
import tablo from '@data/reference/ilce-koordinat.json'
import { ilceMerkezi, ilceMerkeziBul, type IlceKoordinatTablosu } from '@/engine/ilceKoordinat'

const T = tablo as unknown as IlceKoordinatTablosu & { eksik: string[] }
const REF = (ilIlce as { data: Record<string, string[]> }).data

const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
const kutuda = (p: { lat: number; lon: number }) => p.lat >= 35.8 && p.lat <= 42.2 && p.lon >= 25.6 && p.lon <= 44.9

describe('il / ilçe merkez koordinatları (yerel tablo)', () => {
  it('kaynak ve lisans başlıkta', () => {
    expect(T.kaynak).toMatch(/Wikidata/)
    expect(T.lisans).toMatch(/CC0/)
    expect(T.tarih).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it("il-ilce.json'daki her il ve ilçe tabloda (aynı yazımla) — kapsam %100", () => {
    const eksik: string[] = []
    for (const [il, ilceler] of Object.entries(REF)) {
      if (!T.iller[il]) { eksik.push(il); continue }
      for (const ilce of ilceler) if (!T.iller[il].ilceler[ilce]) eksik.push(`${il}/${ilce}`)
    }
    expect(eksik).toEqual([])
    expect(Object.keys(T.iller)).toHaveLength(81)
    expect(Object.values(T.iller).reduce((n, v) => n + Object.keys(v.ilceler).length, 0)).toBe(973)
    expect(T.eksik).toEqual([]) // il merkezine düşen ilçe yok
  })

  it('tüm noktalar Türkiye sınır kutusunda, ilçeler il merkezine makul uzaklıkta', () => {
    for (const [il, v] of Object.entries(T.iller)) {
      expect(kutuda(v), il).toBe(true)
      for (const [ilce, p] of Object.entries(v.ilceler)) {
        expect(kutuda(p), `${il}/${ilce}`).toBe(true)
        expect(km(p, v), `${il}/${ilce}`).toBeLessThan(200) // en uzak: Mersin/Anamur ≈ 179 km
      }
    }
  })

  it('bilinen ilçe merkezleri birkaç km içinde', () => {
    const bilinen: [string, string, number, number][] = [
      ['Ankara', 'Ayaş', 40.0186, 32.3404],
      ['Bursa', 'İnegöl', 40.0806, 29.5097],
      ['İstanbul', 'Kadıköy', 40.9906, 29.0290],
    ]
    for (const [il, ilce, lat, lon] of bilinen) {
      const m = ilceMerkeziBul(T, il, ilce)
      expect(m?.duzey).toBe('ilce')
      expect(km(m!, { lat, lon }), `${il}/${ilce}`).toBeLessThan(5)
    }
  })

  it('büyük/küçük harf ve aksan duyarsız; eski ad ve "X Merkez" biçimi', () => {
    const a = ilceMerkeziBul(T, 'BURSA', 'İNEGÖL')!
    expect(a).toEqual(ilceMerkeziBul(T, 'bursa', 'inegol'))
    expect(ilceMerkeziBul(T, 'istanbul', 'KADIKÖY')?.duzey).toBe('ilce')
    expect(ilceMerkeziBul(T, 'Ankara', 'Kazan')).toEqual({ ...T.iller.Ankara.ilceler.Kahramankazan, duzey: 'ilce' })
    expect(ilceMerkeziBul(T, 'Adıyaman', 'Adıyaman Merkez')).toEqual({ lat: T.iller['Adıyaman'].lat, lon: T.iller['Adıyaman'].lon, duzey: 'ilce' })
  })

  it('ilçe bilinmiyorsa il merkezi, il bilinmiyorsa null', async () => {
    expect(ilceMerkeziBul(T, 'Ankara', 'Olmayanilçe')).toEqual({ lat: T.iller.Ankara.lat, lon: T.iller.Ankara.lon, duzey: 'il' })
    expect(ilceMerkeziBul(T, 'Ankara')).toEqual({ lat: T.iller.Ankara.lat, lon: T.iller.Ankara.lon, duzey: 'il' })
    expect(ilceMerkeziBul(T, 'Atlantis', 'Merkez')).toBeNull()
    expect(await ilceMerkezi('')).toBeNull()
    expect((await ilceMerkezi('Ankara', 'Ayaş'))?.duzey).toBe('ilce') // tembel yükleme
  })
})
