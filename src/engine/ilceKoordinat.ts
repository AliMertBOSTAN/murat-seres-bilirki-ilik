/**
 * İl / ilçe merkez koordinatları — yerel tablo (data/reference/ilce-koordinat.json, Wikidata CC0;
 * üretici: scripts/extract/build_ilce_koordinat.py). "İl / ilçe merkezine git" ve harita başlangıç merkezi
 * için; hiçbir dış servise istek göndermez. Tablo ilk çağrıda dinamik import ile yüklenir (ana pakete girmez).
 */
import { trUpper } from './excel-compat'
import { resolveIlce } from './yerlesim'

export type IlceMerkezi = { lat: number; lon: number; duzey: 'ilce' | 'il' }
type Nokta = { lat: number; lon: number }
export type IlceKoordinatTablosu = { kaynak: string; lisans: string; tarih: string; iller: Record<string, Nokta & { ilceler: Record<string, Nokta> }> }

/** Büyük/küçük harf ve aksan duyarsız anahtar (tr-TR): "İSTANBUL", "istanbul", "Istanbul" → "ISTANBUL" */
export const konumAnahtari = (s: string): string =>
  trUpper(String(s ?? '').replace(/\s+/g, ' ').trim())
    .replace(/İ/g, 'I')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

let yukleme: Promise<IlceKoordinatTablosu> | null = null
/** Tabloyu tembel yükler (tek sefer). */
export function ilceKoordinatTablosu(): Promise<IlceKoordinatTablosu> {
  yukleme ??= import('@data/reference/ilce-koordinat.json').then((m) => (m.default ?? m) as unknown as IlceKoordinatTablosu)
  return yukleme
}

/** Yüklenmiş tablodan eşzamanlı arama (testler ve önceden yüklenmiş tablo için). */
export function ilceMerkeziBul(t: IlceKoordinatTablosu, il: string | null | undefined, ilce?: string | null): IlceMerkezi | null {
  const ilAd = String(il ?? '').trim()
  if (!ilAd) return null
  const k = konumAnahtari(ilAd)
  const ilKey = Object.keys(t.iller).find((x) => konumAnahtari(x) === k)
  if (!ilKey) return null
  const kayit = t.iller[ilKey]
  if (ilce && String(ilce).trim()) {
    const adlar = Object.keys(kayit.ilceler)
    const ad = resolveIlce(ilKey, ilce, adlar) ?? adlar.find((x) => konumAnahtari(x) === konumAnahtari(String(ilce)))
    if (ad) return { lat: kayit.ilceler[ad].lat, lon: kayit.ilceler[ad].lon, duzey: 'ilce' }
  }
  return { lat: kayit.lat, lon: kayit.lon, duzey: 'il' }
}

/**
 * İl (ve varsa ilçe) merkezinin yaklaşık koordinatı. İlçe bulunamazsa il merkezi (`duzey: 'il'`),
 * il bulunamazsa null döner.
 */
export async function ilceMerkezi(il: string | null | undefined, ilce?: string | null): Promise<IlceMerkezi | null> {
  if (!String(il ?? '').trim()) return null
  return ilceMerkeziBul(await ilceKoordinatTablosu(), il, ilce)
}
