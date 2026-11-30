/**
 * OpenStreetMap Nominatim istemcisi — yalnız kullanıcı açıkça düğmeye bastığında çağrılır (otomatik istek yok).
 * Kullanım politikası (https://operations.osmfoundation.org/policies/nominatim/): saniyede en çok 1 istek (sıra +
 * bekleme), sonuçlar oturum içinde önbellekte, kimlik bilgisi / kişisel veri gönderilmez (çerez yok, referrer yalnız
 * site kökü — uygulamanın genel tanıtıcısı; tarayıcı User-Agent başlığının değiştirilmesine izin vermez).
 * Açılıp kapanması: Ayarlar › Genel › Kaza yeri adresi ve konum (settings.adres.cevrimiciArama).
 */
import type { NominatimAdres } from '@/engine/adres'

const TABAN = 'https://nominatim.openstreetmap.org'
const ARALIK_MS = 1100
let sonIstek = 0
let sira: Promise<unknown> = Promise.resolve()
const onbellek = new Map<string, Promise<unknown>>()

async function getir<T>(yol: string, q: Record<string, string>): Promise<T> {
  const url = `${TABAN}${yol}?${new URLSearchParams({ format: 'jsonv2', 'accept-language': 'tr', ...q })}`
  const hazir = onbellek.get(url)
  if (hazir) return hazir as Promise<T>
  const p = (sira = sira.catch(() => undefined).then(async () => {
    const bekle = sonIstek + ARALIK_MS - Date.now()
    if (bekle > 0) await new Promise((r) => setTimeout(r, bekle))
    sonIstek = Date.now()
    const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'origin', headers: { accept: 'application/json' } })
    if (!r.ok) throw new Error(r.status === 429 ? 'Nominatim istek sınırı aşıldı; biraz sonra yeniden deneyin.' : `Nominatim yanıtı ${r.status}`)
    return (await r.json()) as T
  })) as Promise<T>
  onbellek.set(url, p)
  p.catch(() => onbellek.delete(url))
  return p
}

export interface NominatimSonuc { lat: string; lon: string; display_name: string; address?: NominatimAdres; type?: string; category?: string }

/** Koordinattan adres (ters arama). Gönderilen: yalnız enlem / boylam. */
export function tersArama(lat: number, lon: number): Promise<NominatimSonuc & { error?: string }> {
  return getir('/reverse', { lat: lat.toFixed(6), lon: lon.toFixed(6), zoom: '18', addressdetails: '1' })
}

/** Adres metninden koordinat (ileri arama, Türkiye ile sınırlı). Gönderilen: yalnız sorgu metni. */
export function adresAra(sorgu: string): Promise<NominatimSonuc[]> {
  return getir('/search', { q: sorgu, countrycodes: 'tr', limit: '5', addressdetails: '1' })
}
