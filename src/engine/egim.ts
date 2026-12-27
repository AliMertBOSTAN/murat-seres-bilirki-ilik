/**
 * Kaza yeri koordinatından yaklaşık boyuna eğim — saf hesap (ağsız; veri lib/egimVeri'den gelir).
 *
 * Yöntem: kaza noktasına en yakın yolun hattı iki yana en çok 150 m izlenir, hat boyunca 25 m'de bir açık yükseklik verisinden kot
 * okunur, kotlara en küçük kareler doğrusu geçirilir; doğrunun eğimi (%) sonuçtur. Yol hattı alınamazsa bilirkişinin yazdığı yön kullanılır.
 * Sonuç DOĞAL ARAZİNİN yaklaşık eğimidir: köprü, viyadük, tünel, yarma ve dolguda yolun gerçek eğimi farklıdır; ölçüm yerine geçmez.
 */
import type { CaseData } from '@/model/case'
import { konumOku, type Konum } from './konum'

export type Nokta = [x: number, y: number]
/** Kaza noktası merkezli yerel düzlemde (m; x doğu, y kuzey) yol parçası */
export interface YolParcasi { ad: string; sinif: string; yapi?: 'kopru' | 'tunel'; /** hat yönünde tek yönlü */ tekYon?: true; hat: Nokta[] }
export interface EgimTahmini {
  lat: number; lon: number
  /** `yon` doğrultusunda gidişte boyuna eğim (%): + çıkış, − iniş */
  yuzde: number
  /** Kesimin doğrultusu (pusula derecesi) */
  yon: number
  uzunluk: number; kotBas: number; kotSon: number
  yontem: 'yol' | 'yon'; yol?: string
  uyarilar: string[]; tarih: string
  /** Rapora not olarak yazılsın mı (varsayılan hayır) */
  rapora?: boolean
}

export const YARI_KESIM = 150, ADIM = 25, YOL_ARAMA = 60
export const EGIM_KARTI = 'yol-elemanlari.yolun-dikey-egimi'
const R = Math.PI / 180

/* ── düzlem ── */
export const duzlem = (o: Konum) => {
  const kx = 111320 * Math.cos(o.lat * R), ky = 110950
  return { xy: (lon: number, lat: number): Nokta => [(lon - o.lon) * kx, (lat - o.lat) * ky], konum: ([x, y]: Nokta): Konum => ({ lat: o.lat + y / ky, lon: o.lon + x / kx }) }
}
const uzaklik = (a: Nokta, b: Nokta) => Math.hypot(b[0] - a[0], b[1] - a[1])
/** Pusula derecesi (0 = kuzey, 90 = doğu) */
export const azimut = (a: Nokta, b: Nokta) => (Math.atan2(b[0] - a[0], b[1] - a[1]) / R + 360) % 360
const aciFarki = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
const YONLER = ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu', 'güney', 'güneybatı', 'batı', 'kuzeybatı']
export const yonAdi = (az: number) => YONLER[Math.round((((az % 360) + 360) % 360) / 45) % 8]

/** Noktanın hat üzerindeki izdüşümü */
function izdusum(hat: Nokta[], p: Nokta): { d: number; i: number; nokta: Nokta } {
  let en = { d: Infinity, i: 0, nokta: hat[0] }
  for (let i = 0; i + 1 < hat.length; i++) {
    const [a, b] = [hat[i], hat[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy
    const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0
    const q: Nokta = [a[0] + t * dx, a[1] + t * dy], d = uzaklik(p, q)
    if (d < en.d) en = { d, i, nokta: q }
  }
  return en
}

/* ── yol hattı ── */
export interface YolAdayi { ad: string; uzaklik: number; parca: YolParcasi }
const SINIF: Record<string, string> = { motorway: 'Otoyol', trunk: 'Ana yol', primary: 'Ana yol', secondary: 'İkincil yol', tertiary: 'Üçüncül yol', minor: 'Adsız yol', service: 'Servis yolu', track: 'Tarla / orman yolu' }
export const yolAdi = (y: YolParcasi) => y.ad || SINIF[y.sinif] || 'Adsız yol'
/** Kaza noktasına 60 m içindeki yollar, en olası önce (aynı adlı yol bir kez) */
export function yolAdaylari(yollar: YolParcasi[]): YolAdayi[] {
  const out = new Map<string, YolAdayi>()
  for (const parca of yollar) {
    if (parca.hat.length < 2) continue
    const d = izdusum(parca.hat, [0, 0]).d, ad = yolAdi(parca)
    if (d <= YOL_ARAMA && d < (out.get(ad)?.uzaklik ?? Infinity)) out.set(ad, { ad, uzaklik: d, parca })
  }
  // Servis / tarla yolu, nokta tam üstünde değilse yakındaki asıl yolun önüne geçmez
  const sira = (a: YolAdayi) => a.uzaklik + (a.uzaklik > 8 && /^(service|track)$/.test(a.parca.sinif) ? 30 : 0)
  return [...out.values()].sort((a, b) => sira(a) - sira(b))
}
/** Hattın bir yönünde `hedef` metreye kadar ilerler; parça bitince doğrultusu en az değişen parçayla sürer (kavşakta dönmez). */
function ilerle(yollar: YolParcasi[], bas: YolParcasi, yonu: 1 | -1, hedef: number): { noktalar: Nokta[]; yapilar: Set<string> } {
  const ilk = izdusum(bas.hat, [0, 0])
  const noktalar: Nokta[] = [ilk.nokta], yapilar = new Set<string>()
  let parca = bas, i = yonu === 1 ? ilk.i + 1 : ilk.i, y = yonu, kalan = hedef
  for (let tur = 0; tur < 40 && kalan > 0; tur++) {
    if (parca.yapi) yapilar.add(parca.yapi)
    for (; i >= 0 && i < parca.hat.length && kalan > 0; i += y) {
      const son = noktalar.at(-1)!, q = parca.hat[i], d = uzaklik(son, q)
      if (d < 0.01) continue
      if (d >= kalan) { const t = kalan / d; noktalar.push([son[0] + t * (q[0] - son[0]), son[1] + t * (q[1] - son[1])]); kalan = 0 } else { noktalar.push(q); kalan -= d }
    }
    if (kalan <= 0 || noktalar.length < 2) break
    const uc = noktalar.at(-1)!, az = azimut(noktalar.at(-2)!, uc)
    let en: { puan: number; parca: YolParcasi; i: number; y: 1 | -1 } | null = null
    for (const p of yollar) {
      if (p === parca || p.hat.length < 2) continue
      const z = izdusum(p.hat, uc)
      if (z.d > 2.5) continue
      for (const s of [1, -1] as const) {
        let j = s === 1 ? z.i + 1 : z.i
        while (j >= 0 && j < p.hat.length && uzaklik(uc, p.hat[j]) < 3) j += s
        if (j < 0 || j >= p.hat.length) continue
        const f = aciFarki(az, azimut(uc, p.hat[j])) + (yolAdi(p) === yolAdi(parca) ? 0 : 15)
        if (f < 50 && (!en || f < en.puan)) en = { puan: f, parca: p, i: j, y: s }
      }
    }
    if (!en) break
    ;({ parca, i, y } = en)
  }
  return { noktalar, yapilar }
}
export interface Kesim { noktalar: Nokta[]; yapilar: string[]; yol?: string }
export function yolKesimi(yollar: YolParcasi[], secilen: YolParcasi): Kesim {
  const g = ilerle(yollar, secilen, -1, YARI_KESIM), i = ilerle(yollar, secilen, 1, YARI_KESIM)
  return { noktalar: [...g.noktalar.slice(1).reverse(), ...i.noktalar], yapilar: [...new Set([...g.yapilar, ...i.yapilar])], yol: yolAdi(secilen) }
}
/** Yol hattı yoksa: kaza noktasından verilen doğrultuda düz kesim */
export function yonKesimi(yon: number): Kesim {
  const v: Nokta = [Math.sin(yon * R) * YARI_KESIM, Math.cos(yon * R) * YARI_KESIM]
  return { noktalar: [[-v[0], -v[1]], [0, 0], v], yapilar: [] }
}
/** Hat boyunca eşit aralıklı noktalar ve hat başından uzaklıkları */
export function ornekle(hat: Nokta[], adim = ADIM): { s: number; nokta: Nokta }[] {
  const top = hat.slice(1).reduce((t, p, i) => t + uzaklik(hat[i], p), 0), n = Math.max(1, Math.round(top / adim))
  const out: { s: number; nokta: Nokta }[] = []
  let i = 0, gecen = 0
  for (let k = 0; k <= n; k++) {
    const s = (top * k) / n
    while (i + 2 < hat.length && gecen + uzaklik(hat[i], hat[i + 1]) < s) { gecen += uzaklik(hat[i], hat[i + 1]); i++ }
    const L = uzaklik(hat[i], hat[i + 1]) || 1, t = Math.min(1, (s - gecen) / L)
    out.push({ s, nokta: [hat[i][0] + t * (hat[i + 1][0] - hat[i][0]), hat[i][1] + t * (hat[i + 1][1] - hat[i][1])] })
  }
  return out
}

/* ── yükseklik karoları (Web Mercator, Terrarium: kot = R·256 + G + B/256 − 32768) ── */
export const karoXY = (k: Konum, z: number): Nokta => { const n = 2 ** z, r = k.lat * R; return [((k.lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n] }
export const terrariumKot = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768
/** Çift doğrusal ara değer; piksel(x, y): dünya pikselindeki kot */
export function kotOku(k: Konum, z: number, piksel: (x: number, y: number) => number | undefined): number | undefined {
  const [tx, ty] = karoXY(k, z), x = tx * 256 - 0.5, y = ty * 256 - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
  const a = piksel(x0, y0), b = piksel(x0 + 1, y0), c = piksel(x0, y0 + 1), d = piksel(x0 + 1, y0 + 1)
  return a === undefined || b === undefined || c === undefined || d === undefined ? undefined : (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
}

/* ── sonuç ── */
export function egimHesapla(konum: Konum, kesim: Kesim, kotlar: { s: number; kot: number }[], tarih = new Date()): EgimTahmini {
  const n = kotlar.length
  if (n < 3) throw new Error('Kesim eğim hesabı için çok kısa.')
  const os = kotlar.reduce((t, x) => t + x.s, 0) / n, ok = kotlar.reduce((t, x) => t + x.kot, 0) / n
  const m = kotlar.reduce((t, x) => t + (x.s - os) * (x.kot - ok), 0) / kotlar.reduce((t, x) => t + (x.s - os) ** 2, 0)
  const sapma = Math.max(...kotlar.map((x) => Math.abs(x.kot - (ok + m * (x.s - os))))), uzunluk = kotlar[n - 1].s - kotlar[0].s, yuzde = m * 100
  const uyarilar: string[] = []
  if (kesim.yapilar.length) uyarilar.push(`Haritada bu kesimde ${kesim.yapilar.map((y) => (y === 'tunel' ? 'tünel' : 'köprü / viyadük')).join(' ve ')} kayıtlı: hesap yolun değil arazinin eğimini verir, bu yol için kullanmayın.`)
  if (uzunluk < 200) uyarilar.push(`Kesim kısa (${Math.round(uzunluk)} m): yükseklik verisinin hatası sonucu belirgin biçimde değiştirebilir.`)
  if (sapma > 2) uyarilar.push('Kot kesim boyunca düzgün değişmiyor (tepe, çukur ya da yarma / dolgu olabilir): tek bir eğim değeri kesimi iyi temsil etmez.')
  if (Math.abs(yuzde) > 12) uyarilar.push('Bulunan eğim bir yol için olağandışı yüksek: yol yarma, dolgu ya da yapı üzerinde olabilir; yerinde ölçün.')
  if (kotlar.every((x) => Math.abs(x.kot) < 0.5)) uyarilar.push('Yükseklik verisi bu noktada sıfır: veri eksik olabilir ya da nokta su yüzeyindedir.')
  const y1 = (x: number) => Math.round(x * 10) / 10
  return {
    lat: konum.lat, lon: konum.lon, yuzde: y1(yuzde) || 0, yon: Math.round(azimut(kesim.noktalar[0], kesim.noktalar.at(-1)!)) % 360, uzunluk: Math.round(uzunluk),
    kotBas: y1(kotlar[0].kot), kotSon: y1(kotlar[n - 1].kot), yontem: kesim.yol ? 'yol' : 'yon', ...(kesim.yol ? { yol: kesim.yol } : {}), uyarilar, tarih: tarih.toISOString(),
  }
}

const sayi = (x: number) => x.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
/** "yaklaşık %4,2 — kuzeydoğu yönünde gidişte çıkış, güneybatı yönünde gidişte iniş" */
export function egimCumlesi(e: EgimTahmini): string {
  if (Math.abs(e.yuzde) < 0.5) return `yaklaşık %${sayi(Math.abs(e.yuzde))} — belirgin bir boyuna eğim görünmüyor`
  const [cikis, inis] = e.yuzde > 0 ? [e.yon, e.yon + 180] : [e.yon + 180, e.yon]
  return `yaklaşık %${sayi(Math.abs(e.yuzde))} — ${yonAdi(cikis)} yönünde gidişte çıkış, ${yonAdi(inis)} yönünde gidişte iniş`
}
/** Aracın seyir yönüne göre çıkış / iniş; yol doğrultusuna uymayan yönde null */
export function aracaGore(e: EgimTahmini, seyirYonu: number | null | undefined): string | null {
  if (seyirYonu === null || seyirYonu === undefined || !Number.isFinite(seyirYonu) || Math.abs(e.yuzde) < 0.5) return null
  const f = aciFarki(e.yon, seyirYonu)
  if (f > 60 && f < 120) return null
  return (f <= 60) === (e.yuzde > 0) ? 'çıkış' : 'iniş'
}
export const EGIM_UYARISI = 'Bu değer doğal arazinin yaklaşık eğimidir, yerinde ölçüm değildir. Köprü, viyadük, tünel, altgeçit, yarma, dolgu ve istinat duvarı bulunan yerlerde, sık yapılaşmış ya da ağaçlık alanda yolun gerçek eğiminden farklı olabilir. Enine eğim (dever) bu yolla hesaplanamaz.'
export const EGIM_KAYNAGI = 'Yükseklik: Terrain Tiles (AWS Open Data; Türkiye’de EU-DEM / Copernicus, SRTM). Yol hattı: OpenFreeMap © OpenMapTiles, © OpenStreetMap katkıcıları.'

export const egimOku = (c: Pick<CaseData, 'kazaYeri'>): EgimTahmini | null => { const e = c.kazaYeri?.egimTahmini as EgimTahmini | null | undefined; return e && Number.isFinite(e.yuzde) && Number.isFinite(e.yon) ? e : null }
/** Hesap kayıtlı koordinata mı ait? (koordinat sonradan değiştiyse eskir) */
export const egimGuncel = (c: Pick<CaseData, 'kazaYeri'>, e: EgimTahmini) => { const k = konumOku(c.kazaYeri?.konum); return !!k && Math.abs(k.lat - e.lat) < 1e-6 && Math.abs(k.lon - e.lon) < 1e-6 }
/** Rapora giren not; yalnız bilirkişi işaretlediyse ve koordinat değişmediyse */
export function egimNotu(c: Pick<CaseData, 'kazaYeri'>): string {
  const e = egimOku(c)
  if (!e?.rapora || !egimGuncel(c, e)) return ''
  const b = egimCumlesi(e)
  return [`${b.charAt(0).toLocaleUpperCase('tr-TR')}${b.slice(1)}.`, `Kaza yeri koordinatından, ${e.yol ? `“${e.yol}” hattı` : 'bilirkişinin belirttiği doğrultu'} boyunca ${e.uzunluk} m’lik kesimde açık yükseklik verisiyle hesaplanmıştır (kot ${sayi(e.kotBas)} m – ${sayi(e.kotSon)} m).`, EGIM_UYARISI, ...e.uyarilar.map((u) => u.replace(/, bu yol için kullanmayın\.$/, '.'))].join(' ')
}
