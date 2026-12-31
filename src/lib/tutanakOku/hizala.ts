/**
 * Okunan sayfayı form şablonuna oturtma. Sayfadaki sözcükler formun basılı sözcükleriyle eşlenir; en çok sözcüğün uyduğu dönüşüm
 * bulunur (kayma, ölçek, dönme, telefon fotoğrafındaki perspektif). Yeterince sözcük uymuyorsa sayfa bu formun sayfası değildir.
 */
import { capalar, type Bolge, type Capa, type SayfaTuru } from './sablon'

export interface Sozcuk { s: string; /** sol üst köşe */ x: number; y: number; w: number; h: number }
/** Düzlemsel dönüşüm (3×3, son eleman 1) */
export type Donusum = [number, number, number, number, number, number, number, number]
type Cift = { a: [number, number]; b: [number, number] }

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }
export const yalin = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (c) => TR[c]).replace(/[^a-z0-9]/g, '')
export const uygula = (d: Donusum, x: number, y: number): [number, number] => { const w = d[6] * x + d[7] * y + 1; return [(d[0] * x + d[1] * y + d[2]) / w, (d[3] * x + d[4] * y + d[5]) / w] }

/** Doğrusal denklem takımı (Gauss, satır değiştirmeli); tekilse null */
function coz(A: number[][], b: number[]): number[] | null {
  const n = b.length, m = A.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
    if (Math.abs(m[p][c]) < 1e-9) return null
    ;[m[c], m[p]] = [m[p], m[c]]
    for (let r = 0; r < n; r++) if (r !== c) { const f = m[r][c] / m[c][c]; if (f) for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k] }
  }
  return m.map((r, i) => r[n] / r[i])
}
/** En küçük kareler; perspektif = false iken 6, true iken 8 bilinmeyen. Sayılar ölçeklenir ki kök karesi büyük değerlerde bozulmasın. */
function kareler(c: Cift[], perspektif: boolean): Donusum | null {
  const n = perspektif ? 8 : 6, O = Math.max(1, ...c.map((p) => Math.max(Math.abs(p.a[0]), Math.abs(p.a[1])))), H = Math.max(1, ...c.map((p) => Math.max(Math.abs(p.b[0]), Math.abs(p.b[1]))))
  const N = Array.from({ length: n }, () => Array<number>(n).fill(0)), v = Array<number>(n).fill(0)
  for (const { a, b } of c) {
    const x = a[0] / O, y = a[1] / O, X = b[0] / H, Y = b[1] / H
    for (const [r, t] of [[[x, y, 1, 0, 0, 0, -x * X, -y * X], X], [[0, 0, 0, x, y, 1, -x * Y, -y * Y], Y]] as [number[], number][]) for (let i = 0; i < n; i++) { v[i] += r[i] * t; for (let j = 0; j < n; j++) N[i][j] += r[i] * r[j] }
  }
  const s = coz(N, v)
  if (!s) return null
  const [p, q, r, t, u, w, g = 0, h = 0] = s
  return [(p * H) / O, (q * H) / O, r * H, (t * H) / O, (u * H) / O, w * H, g / O, h / O]
}
/** Tek harf farkı (OCR'da "kazasi" → "kazası" dışında kalan küçük okuma hataları) */
function yakin(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length < 6 || Math.abs(a.length - b.length) > 1) return false
  let i = 0, j = 0, f = 0
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue } if (++f > 1) return false; if (a.length >= b.length) i++; if (b.length >= a.length) j++ }
  return f + (a.length - i) + (b.length - j) <= 1
}
const hata = (d: Donusum, c: Cift) => { const [x, y] = uygula(d, c.a[0], c.a[1]); return Math.hypot(x - c.b[0], y - c.b[1]) }

export interface Hiza { tur: SayfaTuru; /** şablon → sayfa */ ileri: Donusum; /** sayfa → şablon */ geri: Donusum; uyan: number; toplam: number }

function oturt(tur: SayfaTuru, capa: Capa[], sozcukler: { k: string; x: number; y: number }[]): Hiza | null {
  const ciftler: Cift[] = []
  for (const c of capa) { const u = sozcukler.filter((s) => yakin(c.k, s.k)); if (u.length && u.length <= 3) for (const s of u) ciftler.push({ a: [c.x, c.y], b: [s.x, s.y] }) }
  const enAz = Math.max(8, Math.ceil(capa.length * 0.15))
  if (ciftler.length < enAz) return null
  // Rastgele üçlülerden (her çalışmada aynı sıra) en çok sözcüğün uyduğu dönüşüm; pay sayfa köşegeninin %1,5'i
  let t = 7
  const rasgele = () => { t = (t * 48271) % 2147483647; return t % ciftler.length }
  const xs = ciftler.map((c) => c.b[0]), ys = ciftler.map((c) => c.b[1]), pay = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.015
  let iyi: Cift[] = []
  for (let i = 0; i < 600; i++) {
    const u = [ciftler[rasgele()], ciftler[rasgele()], ciftler[rasgele()]], [p, q, r] = u.map((c) => c.a)
    if (Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])) < 6000) continue // birbirine yakın / aynı doğrultuda
    const d = kareler(u, false)
    // Aynadaki görüntü olmaz; sayfa bir yönde aşırı esnemez
    if (!d || d[0] * d[4] - d[1] * d[3] <= 0) continue
    const sx = Math.hypot(d[0], d[3]), sy = Math.hypot(d[1], d[4])
    if (sx / sy > 1.5 || sy / sx > 1.5) continue
    const uyan = ciftler.filter((c) => hata(d, c) < pay * 2)
    if (uyan.length > iyi.length) iyi = uyan
  }
  if (iyi.length < enAz) return null
  let ileri: Donusum | null = null
  for (const p of [2, 1, 0.5]) { ileri = kareler(iyi, iyi.length >= 12); if (!ileri) return null; const d = ileri, y = ciftler.filter((c) => hata(d, c) < pay * p); if (y.length >= enAz) iyi = y }
  ileri = kareler(iyi, iyi.length >= 12)
  const geri = kareler(iyi.map(({ a, b }) => ({ a: b, b: a })), iyi.length >= 12)
  return ileri && geri && iyi.length >= enAz ? { tur, ileri, geri, uyan: iyi.length, toplam: capa.length } : null
}

/** Sayfanın türü ve şablona oturuşu; bu formun sayfası değilse null */
export function hizala(sozcukler: Sozcuk[]): Hiza | null {
  // PDF'te tek parça olan "KAZA YERİ KROKİSİ" sözcüklere bölünür (harf sayısıyla orantılı)
  const l = sozcukler.flatMap(({ s, x, y, w, h }) => { let p = 0; return s.split(/(\s+)/).flatMap((q) => { const m = x + (w * (p + q.length / 2)) / Math.max(1, s.length); p += q.length; const k = yalin(q); return k.length >= 5 ? [{ k, x: m, y: y + h / 2 }] : [] }) })
  let en: Hiza | null = null
  for (const tur of ['yer', 'arac', 'kisi', 'kroki'] as const) { const h = oturt(tur, capalar(tur), l); if (h && (!en || h.uyan / h.toplam > en.uyan / en.toplam)) en = h }
  return en
}

/** Kutunun içine düşen yazılar (metinli PDF): satır satır, soldan sağa */
export function kutudakiler(h: Hiza, sozcukler: Sozcuk[], [x0, y0, x1, y1]: Bolge): string {
  const ic = sozcukler.map((w) => { const [x, y] = uygula(h.geri, w.x + w.w / 2, w.y + w.h / 2), [sol] = uygula(h.geri, w.x, w.y + w.h / 2); return { s: w.s, x, y, sol } }).filter((w) => w.x >= x0 && w.x <= x1 && w.y >= y0 && w.y <= y1).sort((a, b) => a.y - b.y)
  const satirlar: (typeof ic)[] = []
  for (const w of ic) { const s = satirlar.at(-1); if (s && w.y - s[0].y < 3.5) s.push(w); else satirlar.push([w]) }
  return satirlar.map((s) => s.sort((a, b) => a.sol - b.sol).map((w) => w.s.trim()).filter(Boolean).join(' ')).join('\n')
}
