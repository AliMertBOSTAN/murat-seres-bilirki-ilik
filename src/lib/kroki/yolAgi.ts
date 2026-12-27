/**
 * Noktalı yolların (öğe türü 'hat': haritadan gelen ya da elle çizilen eğri yol) geometrisi. Yollar ayrı öğelerdir; kesiştikleri
 * yerde kavşak çizim sırasında kurulur (çizgiler kesilir, köşeler yuvarlanır). Bu yüzden yol sürüklenince kavşak da kendiliğinden düzelir.
 * Kroki düzlemi: x sağa, y aşağı (m).
 */
import type { Oge } from './model'

export type N = [number, number]
const uz = (a: N, b: N) => Math.hypot(b[0] - a[0], b[1] - a[1])
const birim = (a: N, b: N): N => { const d = uz(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d] }

/** Öğenin kendi eksenindeki nokta ↔ kroki düzlemi */
export const dunyaya = (o: Pick<Oge, 'x' | 'y' | 'aci'>, [x, y]: N): N => { const r = (o.aci * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [o.x + x * c - y * s, o.y + x * s + y * c] }
export const yerele = (o: Pick<Oge, 'x' | 'y' | 'aci'>, [x, y]: N): N => { const r = (-o.aci * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), dx = x - o.x, dy = y - o.y; return [dx * c - dy * s, dx * s + dy * c] }

/** Köşeleri kısa yaylarla yumuşatır; uçlar yerinde kalır, yol noktalardan en çok bir iki metre uzaklaşır */
export function yumusat(p: N[]): N[] {
  const out: N[] = [p[0]]
  for (let i = 1; i + 1 < p.length; i++) {
    const v = p[i], g = birim(v, p[i - 1]), c = birim(v, p[i + 1]), t = Math.min(6, uz(v, p[i - 1]) / 2, uz(v, p[i + 1]) / 2)
    const a: N = [v[0] + g[0] * t, v[1] + g[1] * t], b: N = [v[0] + c[0] * t, v[1] + c[1] * t]
    for (let k = 0; k <= 6; k++) { const u = k / 6, w = 1 - u; out.push([w * w * a[0] + 2 * w * u * v[0] + u * u * b[0], w * w * a[1] + 2 * w * u * v[1] + u * u * b[1]]) }
  }
  out.push(p[p.length - 1])
  return out.filter((q, i) => !i || uz(q, out[i - 1]) > 0.01)
}
/** Eksene paralel çizgi; artı kayma, gidiş yönünün sağı */
export function paralel(p: N[], k: number): N[] {
  if (!k || p.length < 2) return p
  return p.map((q, i) => {
    const a = birim(p[Math.max(0, i - 1)], p[Math.max(1, i)]), b = birim(p[Math.min(p.length - 2, i)], p[Math.min(p.length - 1, i + 1)])
    const nx = -(a[1] + b[1]), ny = a[0] + b[0], d = Math.hypot(nx, ny) || 1, cos = Math.max(0.5, (nx * -a[1] + ny * a[0]) / d)
    return [q[0] + (nx / d) * (k / cos), q[1] + (ny / d) * (k / cos)]
  })
}
export interface Izdusum { d: number; /** hat başından uzaklık */ s: number; nokta: N; yon: N; toplam: number }
export function izdusum(hat: N[], p: N): Izdusum {
  let en: Izdusum = { d: Infinity, s: 0, nokta: hat[0], yon: [0, -1], toplam: 0 }, gecen = 0
  for (let i = 0; i + 1 < hat.length; i++) {
    const a = hat[i], b = hat[i + 1], L = uz(a, b)
    if (!L) continue
    const u = birim(a, b), t = Math.max(0, Math.min(L, (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1])), q: N = [a[0] + u[0] * t, a[1] + u[1] * t], d = uz(p, q)
    if (d < en.d) en = { d, s: gecen + t, nokta: q, yon: u, toplam: 0 }
    gecen += L
  }
  return { ...en, toplam: gecen }
}
export function boyunca(hat: N[], s: number): { nokta: N; yon: N } {
  let kalan = Math.max(0, s)
  for (let i = 0; i + 1 < hat.length; i++) {
    const L = uz(hat[i], hat[i + 1]), u = birim(hat[i], hat[i + 1])
    if (kalan <= L || i + 2 === hat.length) { const t = Math.min(kalan, L); return { nokta: [hat[i][0] + u[0] * t, hat[i][1] + u[1] * t], yon: u } }
    kalan -= L
  }
  return { nokta: hat[0], yon: [0, -1] }
}

/** Kroki düzleminde bir yol: eksen ve yarım genişlik */
export interface AgYolu { id: string; eksen: N[]; yari: number; kaldirim: boolean }

const gecisBellek = new WeakMap<AgYolu[], { ids: [string, string]; yol: AgYolu }[]>()
/** Kavşakta adı değişse de düz devam eden iki yol tek geçiş sayılır: karşısındaki yolun çizgisi orada kesilir */
function gecisler(ag: AgYolu[]) {
  const hazir = gecisBellek.get(ag)
  if (hazir) return hazir
  const out: { ids: [string, string]; yol: AgYolu }[] = []
  for (let i = 0; i < ag.length; i++) for (let j = i + 1; j < ag.length; j++) for (const ti of [false, true]) for (const tj of [false, true]) {
    const A = ti ? [...ag[i].eksen].reverse() : ag[i].eksen, B = tj ? [...ag[j].eksen].reverse() : ag[j].eksen
    if (A.length < 2 || B.length < 2 || uz(A[A.length - 1], B[0]) > 1.5) continue
    const a = birim(A[A.length - 2], A[A.length - 1]), b = birim(B[0], B[1])
    if (a[0] * b[0] + a[1] * b[1] > 0.8) out.push({ ids: [ag[i].id, ag[j].id], yol: { ...ag[i], yari: Math.max(ag[i].yari, ag[j].yari), eksen: [...A, ...B.slice(1)] } })
  }
  gecisBellek.set(ag, out)
  return out
}
/** Bir yolun çizgilerini kesebilecek yollar */
export const komsular = (id: string, ag: AgYolu[]): AgYolu[] => [...ag.filter((y) => y.id !== id), ...gecisler(ag).filter((g) => !g.ids.includes(id)).map((g) => g.yol)]

/** Yolun içinden (ya da ağzından) geçtiği başka yol varsa çizgi orada kesilir; yan yana giden yol çizgiyi kesmez */
function kesik(p: N, yon: N, komsu: AgYolu[]): boolean {
  return komsu.some((k) => {
    const z = izdusum(k.eksen, p)
    // Yolun bittiği yerin ötesi o yola ait değildir: T kavşakta karşı kenar çizgisi sürer
    if (z.d > k.yari + 2.5 || z.s < 0.6 || z.s > z.toplam - 0.6) return false
    return z.d < k.yari + (Math.abs(yon[0] * z.yon[0] + yon[1] * z.yon[1]) < 0.94 ? 2.5 : 0)
  })
}
/** Yol çizgisinin çizilecek parçaları (öğenin kendi ekseninde) */
export function cizgiParcalari(o: Oge, kayma: number, komsu: AgYolu[]): N[][] {
  const hat = paralel(yumusat(o.noktalar ?? []), kayma)
  if (!komsu.length) return [hat]
  const top = izdusum(hat, hat[0]).toplam, n = Math.min(500, Math.max(2, Math.ceil(top / 0.5))), out: N[][] = []
  let par: N[] = []
  for (let i = 0; i <= n; i++) {
    const { nokta, yon } = boyunca(hat, (top * i) / n), p = dunyaya(o, nokta), q = dunyaya(o, [nokta[0] + yon[0], nokta[1] + yon[1]])
    if (kesik(p, [q[0] - p[0], q[1] - p[1]], komsu)) { if (par.length > 1) out.push(par); par = [] } else par.push(nokta)
  }
  if (par.length > 1) out.push(par)
  return out
}

function kesisim(a: N, b: N, c: N, d: N): N | null {
  const r: N = [b[0] - a[0], b[1] - a[1]], s: N = [d[0] - c[0], d[1] - c[1]], p = r[0] * s[1] - r[1] * s[0]
  if (Math.abs(p) < 1e-9) return null
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / p, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / p
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null
}
/** Yolların birleştiği noktalar */
export function dugumler(yollar: AgYolu[]): N[] {
  const out: N[] = [], ekle = (p: N) => { if (!out.some((q) => uz(p, q) < 3)) out.push(p) }
  for (let i = 0; i < yollar.length; i++) for (let j = i + 1; j < yollar.length; j++) {
    const A = yollar[i].eksen, B = yollar[j].eksen
    for (let a = 0; a + 1 < A.length; a++) for (let b = 0; b + 1 < B.length; b++) { const k = kesisim(A[a], A[a + 1], B[b], B[b + 1]); if (k) ekle(k) }
    for (const [X, Y] of [[A, B], [B, A]]) for (const u of [X[0], X[X.length - 1]]) { const z = izdusum(Y, u); if (z.d < 1.5) ekle(z.nokta) }
  }
  return out
}
/** Kavşak köşelerinin yuvarlatmaları (SVG yol verisi). `ek`: kaldırım payı */
export function koseler(yollar: AgYolu[], ek = 0): string[] {
  const s = (v: number) => String(Math.round(v * 1000) / 1000), out: string[] = []
  for (const m of dugumler(yollar)) {
    const kollar = yollar.flatMap((y) => {
      const z = izdusum(y.eksen, m)
      if (z.d > 1.6) return []
      return ([1, -1] as const).filter((t) => (t === 1 ? z.toplam - z.s : z.s) > 3).map((t) => { const q = boyunca(y.eksen, z.s + t * Math.min(8, t === 1 ? z.toplam - z.s : z.s)).nokta, u = birim(z.nokta, q); return { u, aci: Math.atan2(u[1], u[0]), yari: y.yari + ek } })
    }).sort((a, b) => a.aci - b.aci)
    if (kollar.length < 3) continue
    kollar.forEach((a, i) => {
      const b = kollar[(i + 1) % kollar.length], f = (b.aci - a.aci + 2 * Math.PI) % (2 * Math.PI)
      if (f < 0.45 || f > 2.6) return
      const r = Math.min(Math.max(0.5, 4 - ek), 8 * Math.tan(f / 2)), t = r / Math.tan(f / 2), al = b.yari / Math.sin(f), be = a.yari / Math.sin(f)
      // Çok dar açıda köşe, kolların düz sayıldığı yerin dışına düşer
      if (Math.max(al, be) + t > Math.max(14, 1.5 * (a.yari + b.yari) + 6)) return
      const n = (x: number, y: number): string => `${s(m[0] + a.u[0] * x + b.u[0] * y)} ${s(m[1] + a.u[1] * x + b.u[1] * y)}`
      out.push(`M${n(al - 0.15, be - 0.15)}L${n(al + t, be - 0.15)}L${n(al + t, be)}A${s(r)} ${s(r)} 0 0 0 ${n(al, be + t)}L${n(al - 0.15, be + t)}Z`)
    })
  }
  return out
}
