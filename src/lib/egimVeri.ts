/**
 * Yaklaşık eğim ve krokiye yol getirme için açık veri (yalnız bilirkişi düğmeye basınca; Ayarlar › Genel › Kaza yeri adresi ve konum'dan kapatılır).
 * Kesin koordinat gönderilmez: sunucular yalnız kaza yerini içeren harita karesinin (≈ 2–4 km) numarasını görür; hesap tarayıcıda yapılır.
 *  - Yükseklik: Terrain Tiles, AWS Open Data (Terrarium PNG; Türkiye'de EU-DEM / SRTM) — https://registry.opendata.aws/terrain-tiles/
 *  - Yol hattı: OpenFreeMap vektör karoları (OpenStreetMap, ODbL) — https://openfreemap.org/
 */
import { duzlem, egimHesapla, karoXY, kotOku, ornekle, terrariumKot, yolAdaylari, yolKesimi, yonKesimi, type EgimTahmini, type Kesim, type Nokta, type YolAdayi, type YolParcasi } from '@/engine/egim'
import type { Konum } from '@/engine/konum'
import { kirp } from '@/lib/kroki/harita'

const YUKSEKLIK = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium', YZ = 13
const YOL = 'https://tiles.openfreemap.org/planet', VZ = 14
const YOL_SINIFI = /^(motorway|trunk|primary|secondary|tertiary|minor|service|track)$/

async function getir(url: string): Promise<Response> {
  const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`sunucu yanıtı ${r.status}`)
  return r
}
const onbellek = new Map<string, Promise<unknown>>()
const bir = <T,>(url: string, f: () => Promise<T>): Promise<T> => {
  const h = onbellek.get(url) as Promise<T> | undefined
  if (h) return h
  const p = f(); onbellek.set(url, p); p.catch(() => onbellek.delete(url)); return p
}
/** Noktaların düştüğü karolar */
const karolar = (ks: Konum[], z: number) => [...new Set(ks.map((k) => karoXY(k, z).map(Math.floor).join('/')))]

/** Kaza noktasının çevresindeki yollar (yerel düzlemde, m). `kirpik`: komşu karoların taşan kısımları atılır, yol iki kez gelmez (kroki) */
export async function yollariGetir(konum: Konum, cevreM = 250, kirpik = false): Promise<YolParcasi[]> {
  const { xy, konum: geri } = duzlem(konum)
  const [{ PbfReader }, { VectorTile }, tj] = await Promise.all([import('pbf'), import('@mapbox/vector-tile'), bir(YOL, async () => (await getir(YOL)).json() as Promise<{ tiles: string[] }>)])
  const cevre = ([[0, 0], [-cevreM, -cevreM], [cevreM, -cevreM], [-cevreM, cevreM], [cevreM, cevreM]] as Nokta[]).map(geri)
  const hepsi = await Promise.all(karolar(cevre, VZ).map(async (k) => {
    const [x, y] = k.split('/'), url = tj.tiles[0].replace('{z}', String(VZ)).replace('{x}', x).replace('{y}', y)
    const vt = new VectorTile(new PbfReader(await bir(url, async () => new Uint8Array(await (await getir(url)).arrayBuffer()))))
    const oku = (katman: string) => {
      const L = vt.layers[katman], out: { p: Record<string, unknown>; hat: Nokta[] }[] = []
      for (let i = 0; L && i < L.length; i++) {
        const f = L.feature(i)
        if (f.type !== 2 || !YOL_SINIFI.test(String(f.properties.class))) continue
        const g = f.toGeoJSON(Number(x), Number(y), VZ).geometry as { type: string; coordinates: unknown }
        for (const c of (g.type === 'LineString' ? [g.coordinates] : g.coordinates) as Nokta[][]) out.push({ p: f.properties, hat: c.map(([lon, lat]) => xy(lon, lat)) })
      }
      return out.filter((h) => h.hat.some(([a, b]) => Math.abs(a) < 600 && Math.abs(b) < 600))
    }
    // Ad ayrı katmandadır: orta noktası aynı hatta düşen ad parçası
    const adlar = oku('transportation_name')
    const kose = (a: number, b: number) => xy((a / 2 ** VZ) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * b) / 2 ** VZ))) * 180) / Math.PI)
    const [x0, y1] = kose(Number(x), Number(y)), [x1, y0] = kose(Number(x) + 1, Number(y) + 1)
    return oku('transportation').flatMap((h) => {
      if (!kirpik) return [h]
      const hat = Number(h.p.oneway) === -1 ? [...h.hat].reverse() : h.hat
      return kirp(hat, [x0, y0, x1, y1]).map((k) => ({ p: h.p, hat: k }))
    }).map(({ p, hat }): YolParcasi => ({ ad: adBul(hat, String(p.class), adlar), sinif: String(p.class), ...(p.brunnel === 'bridge' ? { yapi: 'kopru' as const } : p.brunnel === 'tunnel' ? { yapi: 'tunel' as const } : {}), ...(kirpik && Number(p.oneway) ? { tekYon: true as const } : {}), hat }))
  }))
  return hepsi.flat()
}
function adBul(hat: Nokta[], sinif: string, adlar: { p: Record<string, unknown>; hat: Nokta[] }[]): string {
  // Kaza noktasına en yakın parçanın ortası (uzun hatta ad değişebilir)
  let en: { d: number; n: Nokta; u: Nokta } | null = null
  for (let i = 0; i + 1 < hat.length; i++) { const n: Nokta = [(hat[i][0] + hat[i + 1][0]) / 2, (hat[i][1] + hat[i + 1][1]) / 2], d = Math.hypot(...n); if (!en || d < en.d) en = { d, n, u: [hat[i + 1][0] - hat[i][0], hat[i + 1][1] - hat[i][1]] } }
  if (!en) return ''
  // Orta nokta kavşağa düşerse kesişen yolun adı da tutar: önce aynı doğrultudaki, yoksa ilk bulunan
  let ilk: string | null = null
  for (const a of adlar) if (a.p.class === sinif) for (let i = 0; i + 1 < a.hat.length; i++) {
    const [p, q] = [a.hat[i], a.hat[i + 1]], dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((en.n[0] - p[0]) * dx + (en.n[1] - p[1]) * dy) / L))
    if (Math.hypot(p[0] + t * dx - en.n[0], p[1] + t * dy - en.n[1]) < 2) {
      const ad = String(a.p.name ?? a.p.ref ?? '')
      if (Math.abs(dx * en.u[0] + dy * en.u[1]) > 0.8 * Math.hypot(dx, dy) * Math.hypot(...en.u)) return ad
      ilk ??= ad
    }
  }
  return ilk ?? ''
}

/** Bir yükseklik karosunun pikselleri (RGBA) */
const pikseller = (url: string) => bir(url, async () => {
  const bmp = await createImageBitmap(await (await getir(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const t = document.createElement('canvas'); t.width = bmp.width; t.height = bmp.height
  const g = t.getContext('2d', { willReadFrequently: true })!
  g.drawImage(bmp, 0, 0)
  return g.getImageData(0, 0, bmp.width, bmp.height).data
})
async function kesimdenHesapla(konum: Konum, kesim: Kesim): Promise<EgimTahmini> {
  const geri = duzlem(konum).konum, ornekler = ornekle(kesim.noktalar)
  const ks = ornekler.map((o) => geri(o.nokta)), z = 2 ** YZ * 256
  // Ara değer için komşu piksel de gerekir: karo sınırındaki nokta için bitişik karo da alınır
  const gerekli = karolar(ks.flatMap((k) => ([-1, 1] as const).flatMap((s) => ([-1, 1] as const).map((t) => ({ lat: k.lat + (s * 360 * Math.cos((k.lat * Math.PI) / 180)) / z, lon: k.lon + (t * 360) / z })))), YZ)
  const veri = new Map(await Promise.all(gerekli.map(async (k) => [k, await pikseller(`${YUKSEKLIK}/${YZ}/${k}.png`)] as const)))
  const piksel = (x: number, y: number) => { const d = veri.get(`${x >> 8}/${y >> 8}`), i = ((y & 255) * 256 + (x & 255)) * 4; return d ? terrariumKot(d[i], d[i + 1], d[i + 2]) : undefined }
  const kotlar = ornekler.map((o, i) => ({ s: o.s, kot: kotOku(ks[i], YZ, piksel) })).filter((x): x is { s: number; kot: number } => x.kot !== undefined)
  return egimHesapla(konum, kesim, kotlar)
}

/** Yol hattı boyunca; `secilen` verilmezse en yakın yol */
export async function yoldanEgim(konum: Konum, secilen?: string): Promise<{ sonuc: EgimTahmini | null; adaylar: YolAdayi[] }> {
  const yollar = await yollariGetir(konum), adaylar = yolAdaylari(yollar), a = adaylar.find((x) => x.ad === secilen) ?? adaylar[0]
  return { sonuc: a ? await kesimdenHesapla(konum, yolKesimi(yollar, a.parca)) : null, adaylar }
}
export const yondenEgim = (konum: Konum, yon: number) => kesimdenHesapla(konum, yonKesimi(yon))
