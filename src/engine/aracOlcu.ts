/**
 * Veri Girişi › Araçlar'daki hız ve fren izi uzunluğu — modüllerin ortak okuyucusu. "70", "70,5" ve birimiyle yazılmış "70 km/sa"
 * aynı okunur; "70-80" gibi aralık tahmin edilmez (okunamadı sayılır). Uygulamada "km/s" de saatteki kilometredir.
 */
import { parseNumberTR } from './excel-compat'

type Arac = Record<string, unknown> | undefined
const birimsiz = (v: unknown, birim: RegExp) => parseNumberTR(typeof v === 'string' ? v.trim().replace(birim, '') : v)
const pozitif = (n: number | undefined) => (n !== undefined && n >= 0 ? n : undefined)
const HIZ = /\s*(km\s*\/\s*(saat|sa|s|h)|kmh|kms|km)\.?$/i, UZUNLUK = /\s*(metre|mt|m)\.?$/i

export const hizOku = (v: unknown) => pozitif(birimsiz(v, HIZ))
export const aracHizi = (a: Arac) => hizOku(a?.hiz)
export const aracFrenIzi = (a: Arac) => pozitif(birimsiz(a?.frenUzunlugu, UZUNLUK))
/** Yazılmış ama sayıya çevrilemeyen değer (kullanıcıya gösterilir; sessizce atlanmaz) */
export const okunamayanHiz = (a: Arac) => { const s = String(a?.hiz ?? '').trim(); return s && aracHizi(a) === undefined ? s : undefined }
