/** Taranmış sayfa / fotoğraf için görüntü işlemleri (gri tonlu, saf): zemin düzeltme, eğim bulma, kutuyu şablona göre kesme, çizgi silme. */
import { uygula, type Donusum } from './hizala'
import type { Bolge } from './sablon'

export interface Gri { d: Uint8Array; w: number; h: number }

export function griYap(rgba: Uint8ClampedArray, w: number, h: number): Gri {
  const d = new Uint8Array(w * h)
  for (let i = 0, j = 0; i < d.length; i++, j += 4) d[i] = (rgba[j] * 77 + rgba[j + 1] * 151 + rgba[j + 2] * 28) >> 8
  return { d, w, h }
}
/** Gölge ve sarımsı kâğıt: her bölgenin en açık tonu beyaz sayılır */
export function zeminDuzelt(g: Gri, kare = Math.max(16, Math.round(g.w / 60))): Gri {
  const kw = Math.ceil(g.w / kare), kh = Math.ceil(g.h / kare), z = new Float32Array(kw * kh)
  const say = new Uint32Array(256)
  for (let ky = 0; ky < kh; ky++) for (let kx = 0; kx < kw; kx++) {
    say.fill(0); let n = 0
    for (let y = ky * kare; y < Math.min(g.h, (ky + 1) * kare); y += 2) for (let x = kx * kare; x < Math.min(g.w, (kx + 1) * kare); x += 2) { say[g.d[y * g.w + x]]++; n++ }
    let t = 0, v = 255
    for (; v > 0; v--) { t += say[v]; if (t > n * 0.2) break }
    z[ky * kw + kx] = Math.max(40, v)
  }
  // Koyu (tamamen yazı / resim) karelerin zemini komşularından alınır
  const y2 = new Float32Array(z.length)
  for (let ky = 0; ky < kh; ky++) for (let kx = 0; kx < kw; kx++) { let m = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = z[Math.min(kh - 1, Math.max(0, ky + a)) * kw + Math.min(kw - 1, Math.max(0, kx + b))]; if (u > m) m = u } y2[ky * kw + kx] = m }
  const o = new Uint8Array(g.d.length)
  for (let y = 0; y < g.h; y++) {
    const fy = Math.min(kh - 1, Math.max(0, y / kare - 0.5)), y0 = Math.floor(fy), y1 = Math.min(kh - 1, y0 + 1), ay = fy - y0
    for (let x = 0; x < g.w; x++) {
      const fx = Math.min(kw - 1, Math.max(0, x / kare - 0.5)), x0 = Math.floor(fx), x1 = Math.min(kw - 1, x0 + 1), ax = fx - x0
      const t = (y2[y0 * kw + x0] * (1 - ax) + y2[y0 * kw + x1] * ax) * (1 - ay) + (y2[y1 * kw + x0] * (1 - ax) + y2[y1 * kw + x1] * ax) * ay
      o[y * g.w + x] = Math.min(255, (g.d[y * g.w + x] * 250) / t)
    }
  }
  return { d: o, w: g.w, h: g.h }
}
export function kucult(g: Gri, enBuyuk: number): Gri {
  const k = Math.ceil(Math.max(g.w, g.h) / enBuyuk)
  if (k <= 1) return g
  const w = Math.floor(g.w / k), h = Math.floor(g.h / k), d = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) t += g.d[(y * k + a) * g.w + x * k + b]; d[y * w + x] = t / (k * k) }
  return { d, w, h }
}
/** Yazı satırlarının / çizgilerin iki eksendeki açısı (derece; ilki 0, ikincisi 90 dolayında): izdüşümü en keskin olan açılar. Hangisinin yazı yönü olduğu okumayla anlaşılır. */
export function egimBul(g: Gri): [number, number] {
  const k = kucult(g, 900), nok: number[] = []
  for (let y = 0; y < k.h; y++) for (let x = 0; x < k.w; x++) if (k.d[y * k.w + x] < 150) nok.push(x - k.w / 2, y - k.h / 2)
  if (nok.length < 200) return [0, 90]
  const adim = Math.max(1, Math.floor(nok.length / 2 / 60000)) * 2, R = Math.ceil(Math.hypot(k.w, k.h) / 2) + 2
  const puan = (aci: number) => { const c = Math.cos((aci * Math.PI) / 180), s = Math.sin((aci * Math.PI) / 180), b = new Float32Array(R * 2 + 2); for (let i = 0; i < nok.length; i += adim) { const v = nok[i + 1] * c - nok[i] * s + R, k = Math.floor(v), o = v - k; b[k] += 1 - o; b[k + 1] += o } let t = 0; for (let i = 1; i < b.length; i++) t += (b[i] - b[i - 1]) ** 2; return t }
  // 45° dolayında piksel ızgarası yanıltır; elle çekilen sayfa da 25°'den fazla eğik olmaz
  const enIyi = (orta: number) => {
    let en = 0, p = -1
    const dene = (a: number) => { const x = puan(a); if (x > p) { p = x; en = a } }
    for (let a = orta - 25; a <= orta + 25; a += 1) dene(a)
    for (const e of [0.5, 0.25, 0.1]) { const o = en; dene(o - e); dene(o + e) }
    return en
  }
  return [enIyi(0), enIyi(90)]
}
/** Şablondaki kutunun görüntüden kesilmiş, düzeltilmiş hali (olcek: punto başına piksel) */
export function kutuKes(g: Gri, ileri: Donusum, [x0, y0, x1, y1]: Bolge, olcek: number): Gri {
  const w = Math.max(1, Math.round((x1 - x0) * olcek)), h = Math.max(1, Math.round((y1 - y0) * olcek)), d = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [u, v] = uygula(ileri, x0 + (x + 0.5) / olcek, y0 + (y + 0.5) / olcek), a = Math.floor(u), b = Math.floor(v)
    if (a < 0 || b < 0 || a + 1 >= g.w || b + 1 >= g.h) { d[y * w + x] = 255; continue }
    const i = b * g.w + a, s = u - a, t = v - b
    d[y * w + x] = (g.d[i] * (1 - s) + g.d[i + 1] * s) * (1 - t) + (g.d[i + g.w] * (1 - s) + g.d[i + g.w + 1] * s) * t
  }
  return { d, w, h }
}
export interface Yazi { g: Gri; /** harf / rakam parçalarının (kesitte) soldan sağa sınırları */ parcalar: [number, number][]; /** yazının yüksekliği (punto) */ boy: number }
/** Kutunun çevresinden de alınan pay (punto): kenar çizgileri boydan boya görünsün, yazıdan ayrılabilsin */
export const PAY = 12
/**
 * `kutuKes` ile PAY kadar geniş kesilmiş görüntüden yalnız kutunun içindeki yazıyı bırakır: uzun çizgiler, merkezi kutunun dışında
 * kalan parçalar (komşu yazılar) ve benekler silinir. Boş kutuda null.
 */
export function yaziyiAyikla(g: Gri, olcek: number): Yazi | null {
  const { w, h } = g, esik = 165, murekkep = new Uint8Array(w * h), sil = new Uint8Array(w * h), pay = PAY * olcek
  for (let i = 0; i < murekkep.length; i++) murekkep[i] = g.d[i] < esik ? 1 : 0
  // Komşu satırlara bakılır: hafif eğik kalan çizgi de kesintisiz sayılır
  const kos = (n: number, m: number, ix: (a: number, b: number) => number, sinir: number) => {
    for (let a = 1; a < n - 1; a++) for (let b = 0, u = 0; b <= m; b++) {
      if (b < m && (murekkep[ix(a, b)] || (murekkep[ix(a - 1, b)] && murekkep[ix(a + 1, b)]))) { u++; continue }
      if (u >= sinir) for (let t = b - u; t < b; t++) for (const e of [-1, 0, 1]) sil[ix(a + e, t)] = 1
      u = 0
    }
  }
  kos(h, w, (a, b) => a * w + b, 11 * olcek); kos(w, h, (a, b) => b * w + a, 8 * olcek)
  const et = new Int32Array(w * h), yigin: number[] = [], kal: { x0: number; y0: number; x1: number; y1: number; n: number; id: number }[] = []
  let id = 0
  for (let i = 0; i < et.length; i++) {
    if (et[i] || !murekkep[i] || sil[i]) continue
    const p = { x0: w, y0: h, x1: 0, y1: 0, n: 0, id: ++id }
    et[i] = id; yigin.push(i)
    while (yigin.length) {
      const j = yigin.pop()!, x = j % w, y = (j - x) / w
      p.n++; p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y)
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = x + a, v = y + b, q = v * w + u; if (u >= 0 && v >= 0 && u < w && v < h && !et[q] && murekkep[q] && !sil[q]) { et[q] = id; yigin.push(q) } }
    }
    const bw = p.x1 - p.x0 + 1, bh = p.y1 - p.y0 + 1, mx = (p.x0 + p.x1) / 2, my = (p.y0 + p.y1) / 2
    if (mx < pay || mx > w - pay || my < pay || my > h - pay || p.n < 0.12 * olcek * olcek) continue
    // Çizgi kalıntısı: çok ince ve uzun parça
    if ((bw < 1.5 * olcek && bh > 6.5 * olcek) || (bh < 1 * olcek && bw > 6 * olcek)) continue
    kal.push(p)
  }
  const buyuk = kal.filter((p) => p.y1 - p.y0 + 1 >= 2.2 * olcek)
  if (!buyuk.length) return null
  const k = [Math.min(...buyuk.map((p) => p.x0)), Math.min(...buyuk.map((p) => p.y0)), Math.max(...buyuk.map((p) => p.x1)), Math.max(...buyuk.map((p) => p.y1))]
  // Harf işaretleri (İ noktası, Ğ, Ş) için kutunun biraz dışı da alınır
  const bos = Math.round(3 * olcek), ust = Math.round(1.6 * olcek), tut = new Set(kal.map((p) => p.id)), X0 = Math.max(0, k[0] - ust), Y0 = Math.max(0, k[1] - ust), X1 = Math.min(w - 1, k[2] + ust), Y1 = Math.min(h - 1, k[3] + ust)
  const W = X1 - X0 + 1 + bos * 2, H = Y1 - Y0 + 1 + bos * 2, d = new Uint8Array(W * H).fill(255)
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    let yakin = false
    for (let a = -1; a <= 1 && !yakin; a++) for (let b = -1; b <= 1; b++) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < w && v < h && tut.has(et[v * w + u])) { yakin = true; break } }
    if (yakin) d[(y - Y0 + bos) * W + x - X0 + bos] = g.d[y * w + x]
  }
  return { g: { d, w: W, h: H }, parcalar: buyuk.map((p): [number, number] => [p.x0 - X0 + bos, p.x1 - X0 + bos]).sort((a, b) => a[0] - b[0]), boy: (k[3] - k[1]) / olcek }
}
/** Yazının [bas, son) parçaları (ör. plakanın yalnız rakamları), kenar boşluğuyla */
export function parcaKes({ g, parcalar }: Yazi, bas: number, son: number): Gri {
  const x0 = parcalar[bas][0] - 1, x1 = parcalar[son - 1][1] + 1, bos = 15, W = x1 - x0 + 1 + bos * 2, d = new Uint8Array(W * g.h).fill(255)
  for (let y = 0; y < g.h; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && x < g.w) d[y * W + x - x0 + bos] = g.d[y * g.w + x]
  return { d, w: W, h: g.h }
}
