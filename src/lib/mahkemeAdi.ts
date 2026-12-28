/** Mahkeme adı ve hesabın bağlandığı mahkeme. Sunucuda da çalışır (netlify/functions/_mahkemeCore.ts), `@/` yolu içermemeli. */
interface Alanlar { mahkemeIli?: unknown; mahkemeNo?: unknown; mahkemeAdi?: unknown }
/** Hakim / hakime hesabının mahkemesi (yönetici seçer): il ve ad zorunlu, tek numaralı olmayan mahkemede no boş kalır */
export interface MahkemeBagi { il: string; no?: number; ad: string }

/** Görevlendiren mahkemenin tam adı: "ANKARA 3 AĞIR CEZA MAHKEMESİ". İl seçilmemişse yazılmaz (kaza ilinden alınmaz). */
export const mahkemeTamAdi = (d: object | null | undefined): string => {
  const x = (d ?? {}) as Alanlar
  return [String(x.mahkemeIli ?? '').trim().toLocaleUpperCase('tr-TR'), x.mahkemeNo, x.mahkemeAdi].filter(Boolean).join(' ')
}
export const bagAdi = (b: MahkemeBagi | null | undefined): string => (b ? mahkemeTamAdi({ mahkemeIli: b.il, mahkemeNo: b.no, mahkemeAdi: b.ad }) : '')
/** Karşılaştırma biçimi: büyük harf, tek boşluk */
export const mahkemeEsi = (ad: string | null | undefined): string => String(ad ?? '').toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ').trim()
/** Dosyada hakimin görebilmesi için gereken mahkeme alanları dolu mu (il isteğe bağlıdır ama ilsiz ad hangi mahkeme olduğunu göstermez) */
export const mahkemeBelli = (d: object | null | undefined): boolean => { const x = (d ?? {}) as Alanlar; return !!String(x.mahkemeIli ?? '').trim() && !!String(x.mahkemeAdi ?? '').trim() }

/** Yönetici formundan gelen mahkeme; geçersizse null */
export function bagOku(v: unknown): MahkemeBagi | null {
  const b = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const yazi = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '')
  const il = yazi(b.il, 40), ad = yazi(b.ad, 120), no = b.no === undefined || b.no === null || b.no === '' ? undefined : Number(b.no)
  if (!il || !ad || (no !== undefined && (!Number.isInteger(no) || no < 1 || no > 999))) return null
  return { il, ad, ...(no !== undefined ? { no } : {}) }
}
