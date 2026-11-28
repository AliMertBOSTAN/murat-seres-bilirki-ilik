/** Kaza yeri koordinatı (kazaYeri.konum): Veri Girişi'nde adresin yanında girilir; Güneş modülü, rapor ve 1. Kazanın Yeri sayfası buradan okur. */
export type Konum = { lat: number; lon: number }

export function konumOku(v: unknown): Konum | null {
  const k = v as { lat?: unknown; lon?: unknown } | null | undefined
  const lat = Number(k?.lat), lon = Number(k?.lon)
  return k && k.lat !== undefined && k.lon !== undefined && k.lat !== null && k.lon !== null && Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null
}
/** 40.018600, 32.340400 → "40,0186° K · 32,3404° D" */
export function konumMetni(v: unknown): string {
  const k = konumOku(v)
  if (!k) return ''
  const f = (x: number) => Math.abs(x).toLocaleString('tr-TR', { maximumFractionDigits: 6 })
  return `${f(k.lat)}° ${k.lat >= 0 ? 'K' : 'G'} · ${f(k.lon)}° ${k.lon >= 0 ? 'D' : 'B'}`
}
export const haritaBaglantisi = (v: unknown) => { const k = konumOku(v); return k ? `https://www.openstreetmap.org/?mlat=${k.lat}&mlon=${k.lon}#map=18/${k.lat}/${k.lon}` : '' }
