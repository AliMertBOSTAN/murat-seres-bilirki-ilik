/**
 * Hangi aracı hangi sürücü kullanıyordu — tek kaynak. Seçim araçta durur (`araclar[].surucu`):
 *  - sürücünün sırası (1, 2 …) · 'yok': sürücüsüz (park hâlinde vb.) · 'secilmedi': bilirkişi boşalttı / sürücüsü silindi
 *  - alan yoksa (eski dosyalar) aynı sıradaki sürücü; o sürücü başka araçta açıkça seçildiyse eşleşme yok
 */
type Varliklar = { araclar: Record<string, unknown>[]; suruculer: Record<string, unknown>[] }
export const SURUCU_ALANI = 'surucu', SURUCUSUZ = 'yok', SECILMEDI = 'secilmedi'

/** Araçta açıkça seçilen sürücünün dizini; seçim yoksa / geçersizse undefined */
const acik = (c: Varliklar, arac: number): number | undefined => {
  const n = Number(c.araclar[arac]?.[SURUCU_ALANI] || NaN)
  return Number.isInteger(n) && n >= 1 && n <= c.suruculer.length ? n - 1 : undefined
}
const metin = (v: unknown) => String(v ?? '').trim().toLocaleLowerCase('tr-TR')
export const surucusuzMu = (c: Varliklar, arac: number) => metin(c.araclar[arac]?.[SURUCU_ALANI]) === SURUCUSUZ
/** Seçim yapılmamış, sıraya göre eşleniyor */
export const siradanMi = (c: Varliklar, arac: number) => metin(c.araclar[arac]?.[SURUCU_ALANI]) === ''

/** Aracın sürücüsünün dizini (0'dan); sürücüsüz / belirsiz araçta null */
export function aracinSurucusu(c: Varliklar, arac: number): number | null {
  const a = acik(c, arac)
  if (a !== undefined) return a
  if (!siradanMi(c, arac) || arac >= c.araclar.length || arac >= c.suruculer.length) return null
  return c.araclar.some((_, i) => i !== arac && acik(c, i) === arac) ? null : arac
}
/** Sürücünün kullandığı aracın dizini; aracı yoksa null */
export function surucununAraci(c: Varliklar, surucu: number): number | null {
  const i = c.araclar.findIndex((_, k) => aracinSurucusu(c, k) === surucu)
  return i < 0 ? null : i
}
const adli = (no: number, tur: string, ad: unknown) => { const s = String(ad ?? '').trim(); return `${no}. ${tur}${s ? ` — ${s}` : ''}` }
export const surucuAdi = (c: Varliklar, i: number) => adli(i + 1, 'Sürücü', c.suruculer[i]?.adi)
export const aracAdi = (c: Varliklar, i: number) => adli(i + 1, 'Araç', c.araclar[i]?.plaka)

export interface EslesmeUyarisi { metin: string; arac?: number; surucu?: number }
export function eslesmeUyarilari(c: Varliklar): EslesmeUyarisi[] {
  const out: EslesmeUyarisi[] = []
  if (!c.araclar.length || !c.suruculer.length) return out
  c.suruculer.forEach((_, s) => {
    const xs = c.araclar.map((_a, i) => i).filter((i) => aracinSurucusu(c, i) === s)
    if (xs.length > 1) out.push({ surucu: s, arac: xs[1], metin: `${surucuAdi(c, s)} birden fazla araçta sürücü seçili: ${xs.map((i) => aracAdi(c, i)).join(', ')}.` })
    if (!xs.length) out.push({ surucu: s, metin: `${surucuAdi(c, s)} hiçbir araçta sürücü olarak seçili değil.` })
  })
  c.araclar.forEach((_, i) => { if (aracinSurucusu(c, i) === null && !surucusuzMu(c, i)) out.push({ arac: i, metin: `${aracAdi(c, i)} için sürücü seçilmedi; sürücüsüzse “Sürücüsüz” seçin.` }) })
  return out
}
/** Silme öncesi: sıraya göre kurulan eşleşmeler açık seçime çevrilir (sıra kayınca bozulmasın) */
export function eslesmeyiSabitle(c: Varliklar): void {
  const es = c.araclar.map((_, i) => aracinSurucusu(c, i))
  c.araclar.forEach((a, i) => { if (siradanMi(c, i) && (es[i] !== null || i < c.suruculer.length)) a[SURUCU_ALANI] = es[i] === null ? SECILMEDI : es[i]! + 1 })
}
