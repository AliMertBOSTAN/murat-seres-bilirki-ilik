/** Etken kartı "Tespit" bölümü: yöntem / delil kodu değerlerinin temizlenmesi ve rapordaki okunur cümle. */
import { delilKoduNormal, type EvidenceCode } from '@/content'

export const TESPIT_EDILEMEDI = 'Tespit edilemedi'
/** Eski (v1) yöntem listesindeki "Belirsiz": yöntem değil; doğrulama alanında zaten var. Eski kayıtlarda okunur. */
export const YONTEM_BELIRSIZ = 'Belirsiz'

/** Excel hücrelerinden kalan baş/son boşluk ve sondaki virgül atılır: " Olay tutanakları, " → "Olay tutanakları". */
export const yontemTemiz = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim().replace(/\s*,$/, '').trim()

/** Kayıtlı yöntemler (tekil, temiz). */
export const yontemleriOku = (list: unknown[] | undefined): string[] => {
  const out: string[] = []
  for (const v of list ?? []) { const t = yontemTemiz(v); if (t && !out.includes(t)) out.push(t) }
  return out
}

/** "ÇEV-02, GRŞ-01" → ["ÇEV-02", "GRŞ-01"] (ÇAL → YÇL eşlemesiyle, tekil). */
export const delilKodlariOku = (v: unknown): string[] => {
  const out: string[] = []
  for (const p of String(v ?? '').split(/\s*[,;]\s*/)) { const k = delilKoduNormal(p); if (k && !out.includes(k)) out.push(k) }
  return out
}

const kucuk = (s: string) => s.charAt(0).toLocaleLowerCase('tr-TR') + s.slice(1)
const buyuk = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1)
/** ["a","b","c"] → "a, b ve c" */
const birlestir = (l: string[]) => l.length <= 1 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} ve ${l[l.length - 1]}`

/** Rapordaki "Tespit Yöntemi" satırı: ham kodlar yerine okunur cümle.
 *  Örnek: "Olay tutanakları ve kamera kayıtları ile tespit edilmiştir. Delil: GRŞ-01 (Görüşü kesen unsurun …). Puan 3/3/3/3. Doğrulama: Doğrulandı." */
export function tespitCumlesi(t: { yontemler?: unknown[]; delilKodu?: unknown; puanlar?: unknown[]; dogrulama?: unknown } | null | undefined, kodlar: EvidenceCode[]): string {
  if (!t) return ''
  const yont = yontemleriOku(t.yontemler)
  const yontemler = yont.filter((y) => y !== TESPIT_EDILEMEDI && y !== YONTEM_BELIRSIZ)
  const parca: string[] = []
  if (yontemler.length) parca.push(`${buyuk(birlestir(yontemler.map((y, i) => i === 0 ? y : kucuk(y))))} ile tespit edilmiştir.`)
  else if (yont.includes(TESPIT_EDILEMEDI)) parca.push('Tespit edilemedi.')
  else if (yont.includes(YONTEM_BELIRSIZ)) parca.push('Tespit yöntemi belirsiz.')
  const ad = new Map(kodlar.map((k) => [k.kod, k.ad]))
  const delil = delilKodlariOku(t.delilKodu)
  if (delil.length) parca.push(`Delil: ${delil.map((k) => ad.get(k) ? `${k} (${ad.get(k)})` : k).join(', ')}.`)
  const puan = (t.puanlar ?? []).filter((p) => p !== null && p !== undefined && p !== '')
  if (puan.length) parca.push(`Puan ${(t.puanlar ?? []).map((p) => p ?? '–').join('/')}.`)
  const dog = String(t.dogrulama ?? '').trim()
  if (dog) parca.push(`Doğrulama: ${dog}.`)
  return parca.join(' ')
}
