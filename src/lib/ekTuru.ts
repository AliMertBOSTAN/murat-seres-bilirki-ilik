/** Ek türü kuralları. Sunucuda da çalışır (netlify/functions/_mahkemeCore.ts), `@/` yolu içermemeli. */
const GORSEL_UZANTI = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i
/** Görsel mi (tür ya da uzantıdan; HEIC'te tarayıcı türü boş verebilir) */
export function gorselMi(type: string | undefined, name?: string): boolean {
  if (/^image\//i.test(type ?? '')) return !/svg/i.test(type ?? '')
  return (!type || /^application\/octet-stream$/i.test(type)) && GORSEL_UZANTI.test(name ?? '')
}
/** Rapora eklensin mi (tanımsızsa görsellerde varsayılan evet) */
export const rapordaMi = (e: { raporaEkle?: boolean; type: string; name: string }) => e.raporaEkle ?? gorselMi(e.type, e.name)
