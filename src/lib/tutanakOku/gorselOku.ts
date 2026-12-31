/**
 * Taranmış sayfa / fotoğraf okuma (Tesseract, tarayıcıda). İki adım: önce bütün sayfadaki sözcüklerle form tanınır ve şablona
 * oturtulur (hizala.ts), sonra her kutu ayrı kesilip okunur. Kutu ayrı okunduğu için satırlar ve sütunlar karışmaz.
 */
import type { Worker } from 'tesseract.js'
import { hizala, type Hiza, type Sozcuk } from './hizala'
import { egimBul, griYap, kutuKes, parcaKes, PAY, yaziyiAyikla, zeminDuzelt, type Gri, type Yazi } from './goruntu'
import { ALANLAR, type Alan } from './sablon'
import type { Okunan } from './coz'
import { OCR_YOLU } from './ocrYolu'

export type Tuval = HTMLCanvasElement
export function tuvalAc(w: number, h: number): { t: Tuval; c: CanvasRenderingContext2D } {
  const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(w)); t.height = Math.max(1, Math.round(h))
  const c = t.getContext('2d', { willReadFrequently: true })
  if (!c) throw new Error('Tarayıcı görüntü işleyemiyor (canvas).')
  return { t, c }
}
function tuvale(g: Gri): Tuval {
  const { t, c } = tuvalAc(g.w, g.h), r = c.createImageData(g.w, g.h)
  for (let i = 0, j = 0; i < g.d.length; i++, j += 4) { r.data[j] = r.data[j + 1] = r.data[j + 2] = g.d[i]; r.data[j + 3] = 255 }
  c.putImageData(r, 0, 0)
  return t
}
/** Görüntüyü saat yönünün tersine `aci` kadar döndürür (eğimi giderir) */
export function dondur(t: Tuval, aci: number): Tuval {
  if (Math.abs(aci) < 0.15) return t
  const r = (aci * Math.PI) / 180, c0 = Math.abs(Math.cos(r)), s0 = Math.abs(Math.sin(r)), { t: o, c } = tuvalAc(t.width * c0 + t.height * s0, t.width * s0 + t.height * c0)
  c.fillStyle = '#fff'; c.fillRect(0, 0, o.width, o.height); c.imageSmoothingQuality = 'high'
  c.translate(o.width / 2, o.height / 2); c.rotate(-r); c.drawImage(t, -t.width / 2, -t.height / 2)
  return o
}

/** Aynı anda çalışan tanıyıcı sayısı: zayıf bilgisayarı yormamak için çekirdek sayısına göre */
const ISCI = () => Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)))
export class Okuyucu {
  private isciler: Promise<Worker>[] = []
  private bos: Worker[] = []
  private bekleyen: ((w: Worker) => void)[] = []
  private kapandi = false
  private durdur!: (e: unknown) => void
  /** Kapatılınca süren okumalar beklemede kalmasın */
  private kapaninca = new Promise<never>((_, r) => { this.durdur = r })
  constructor() { this.kapaninca.catch(() => {}) }
  private async ac(): Promise<Worker> {
    const { createWorker, OEM } = await import('tesseract.js'), kok = `${location.origin}/${OCR_YOLU}`
    return createWorker('tur', OEM.LSTM_ONLY, { workerPath: `${kok}/worker.min.js`, corePath: kok, langPath: kok, workerBlobURL: false, gzip: true, errorHandler: () => { /* sonuç beklenen yerde yakalanır */ } })
  }
  /** Tanıyıcıları açar; ilk kez kullanılırken dosyaları indirir */
  async hazirla(): Promise<void> {
    if (this.isciler.length) return
    // İlki dosyaları indirir ve önbelleğe yazar; ötekiler oradan açılır
    const ilk = this.ac(); this.isciler.push(ilk)
    try { this.birak(await Promise.race([ilk, this.kapaninca])) } catch (e) { if ((e as Error)?.name === 'AbortError') throw e
      throw new Error('Görüntü tanıma dosyaları yüklenemedi. İnternet bağlantınızı denetleyip yeniden deneyin.')
    }
    for (let i = 1; i < ISCI(); i++) { const p = this.ac(); this.isciler.push(p); p.then((w) => this.birak(w), () => { /* eksik tanıyıcıyla sürer */ }) }
  }
  private birak(w: Worker) { const b = this.bekleyen.shift(); if (b) b(w); else this.bos.push(w) }
  private al(): Promise<Worker> { const w = this.bos.pop(); return w ? Promise.resolve(w) : new Promise((r) => this.bekleyen.push(r)) }
  async oku(t: Tuval, psm: string, izinli = ''): Promise<{ metin: string; guven: number; sozcukler: (Sozcuk & { guven: number })[] }> {
    const w = await Promise.race([this.al(), this.kapaninca])
    try {
      await w.setParameters({ tessedit_pageseg_mode: psm as never, tessedit_char_whitelist: izinli, user_defined_dpi: '300' })
      const { data } = await Promise.race([w.recognize(t, {}, { blocks: true, text: true }), this.kapaninca])
      const s = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
      return { metin: data.text.trim(), guven: data.confidence, sozcukler: s.map((x) => ({ s: x.text, guven: x.confidence, x: x.bbox.x0, y: x.bbox.y0, w: x.bbox.x1 - x.bbox.x0, h: x.bbox.y1 - x.bbox.y0 })) }
    } finally { this.birak(w) }
  }
  kapat() { if (this.kapandi) return; this.kapandi = true; this.durdur(new DOMException('İptal', 'AbortError')); for (const p of this.isciler) void p.then((w) => w.terminate(), () => {}) }
}

const griAl = (t: Tuval) => griYap(t.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, t.width, t.height).data, t.width, t.height)
const nefes = () => new Promise<void>((r) => setTimeout(r))

export interface GorselSayfa { hiza: Hiza; gri: Gri; tuval: Tuval }
/** Görüntü bu formun sayfası mı? Eğik, yan ya da baş aşağı duruyorsa düzeltilir. */
export async function formuTani(o: Okuyucu, tuval: Tuval, dur: () => void): Promise<GorselSayfa | null> {
  // Küçük yazılar için sayfa en az ~3300, en çok ~4200 piksel yüksekliğinde okunur
  const uzun = Math.max(tuval.width, tuval.height), k = uzun < 3300 ? Math.min(3, 3300 / uzun) : uzun > 4200 ? 4200 / uzun : 1
  let t = tuval
  if (Math.abs(k - 1) > 0.02) { const y = tuvalAc(tuval.width * k, tuval.height * k); y.c.imageSmoothingQuality = 'high'; y.c.drawImage(tuval, 0, 0, y.t.width, y.t.height); t = y.t }
  await nefes(); dur()
  // Dört yön küçük görüntüde birlikte denenir; en çok sözcük okunan yön sayfanın yönüdür. Hiçbirinde yazı yoksa fotoğraftır.
  const [yatay, dikey] = egimBul(zeminDuzelt(griAl(t))), yonler = [yatay, dikey, yatay + 180, dikey + 180], kk = Math.min(1, 1900 / Math.max(t.width, t.height)), kucuk = tuvalAc(t.width * kk, t.height * kk)
  kucuk.c.imageSmoothingQuality = 'high'; kucuk.c.drawImage(t, 0, 0, kucuk.t.width, kucuk.t.height)
  const okunan = await Promise.all(yonler.map(async (aci) => { const k = dondur(kucuk.t, aci); return { k, l: (await o.oku(tuvale(zeminDuzelt(griAl(k))), '11')).sozcukler } })), puanlar = okunan.map(({ l }) => l.filter((s) => s.guven > 60 && /^\p{L}{4,}$/u.test(s.s)).length)
  await nefes(); dur()
  const enCok = Math.max(...puanlar)
  if (enCok < 4) return null
  const n = puanlar.indexOf(enCok), d = dondur(t, yonler[n]), gri = zeminDuzelt(griAl(d)), { k: kt, l } = okunan[n], ox = d.width / kt.width, oy = d.height / kt.height
  await nefes(); dur()
  // Küçük görüntüdeki sözcükler sayfayı oturtmaya yetmiyorsa büyük görüntü de okunur
  let hiza = hizala(l.filter((s) => s.guven > 30).map((s) => ({ ...s, x: s.x * ox, w: s.w * ox, y: s.y * oy, h: s.h * oy })))
  if (!hiza || hiza.uyan < 40) { const b = hizala((await o.oku(tuvale(gri), '11')).sozcukler.filter((s) => s.guven > 30)); if (b && (!hiza || b.uyan > hiza.uyan)) hiza = b }
  dur()
  return hiza && { hiza, gri, tuval: d }
}

const OLCEK = 5
const RAKAM = '0123456789'
const HARF = 'ABCDEFGHIJKLMNOPRSTUVYZWXQ'
const PLAKA = /^(0[1-9]|[1-7]\d|8[01])[A-Z]{1,3}\d{2,5}$/
/** Rakama benzeyen harfler */
const BENZER: Record<string, string> = { ı: '1', i: '1', I: '1', İ: '1', l: '1', '|': '1', '!': '1', T: '1', O: '0', o: '0', Q: '0', D: '0', S: '5', s: '5', Z: '2', z: '2', B: '8', A: '4', G: '6', q: '9', g: '9' }
const rakama = (s: string) => [...s].map((c) => BENZER[c] ?? c).join('')
/** Plaka hem bütün hem il kodu / harfler / rakamlar ayrı okunur. İkisi uyuşmazsa ayrı okunan yazılır ama şüpheli sayılır. */
async function plakaOku(o: Okuyucu, y: Yazi): Promise<Okunan> {
  const t = tuvale(y.g), n = y.parcalar.length
  let tam: Okunan | undefined
  for (const [psm, izin] of [['7', ''], ['7', RAKAM + HARF], ['8', '']]) {
    const r = await o.oku(t, psm, izin), s = r.metin.replace(/[\s.\-|]/g, '').toLocaleUpperCase('tr-TR').replace(/İ/g, 'I')
    if (PLAKA.test(s) && s.length === n) { tam = { s, guven: tam ? Math.min(r.guven, 80) : r.guven, dolu: true }; break }
    tam ??= { s, guven: Math.min(r.guven, 50), dolu: true }
  }
  if (n < 5 || n > 9) return tam!
  // Hangi parça harf? Yalnız harf sorulduğunda güvenle okunan ya da serbest okumada rakama benzemeyen harf çıkan parça
  const oku = async (a: number, b: number, izin: string) => (await o.oku(tuvale(parcaKes(y, a, b)), b - a === 1 ? '10' : '7', izin))
  const tek = await Promise.all(y.parcalar.slice(2).map(async (_, i) => { const h = await oku(i + 2, i + 3, HARF), s = await oku(i + 2, i + 3, ''); return { h: h.metin.trim(), harf: (h.guven >= 50 && !!h.metin.trim()) || /^[ACEFHJKMNPRUVWXYG]/.test(s.metin.trim()) } }))
  let L = 0
  while (L < tek.length && tek[L].harf) L++
  if (!L || n - 2 - L < 2) return tam!
  const [il, orta, son] = await Promise.all([oku(0, 2, RAKAM), oku(2, 2 + L, HARF), oku(2 + L, n, RAKAM)]).then((l) => l.map((r) => r.metin.replace(/\s/g, '')))
  // Harfler birbirine değmişse parça sayısı harf sayısından azdır: birlikte okunur
  const harfler = orta.length >= L ? orta : tek.slice(0, L).map((x) => x.h).join(''), parcali = il + harfler + son
  if (il.length !== 2 || son.length !== n - 2 - L || !PLAKA.test(parcali)) return tam!
  return { s: parcali, guven: parcali === tam!.s ? Math.max(tam!.guven ?? 0, 60) : 60, dolu: true }
}
/** Tek harflik kutular */
const TEK_HARF: [RegExp, string][] = [[/\.cins$/, 'EK'], [/^fotoVar$/, 'AB']]
async function kutuOku(o: Okuyucu, p: GorselSayfa, a: Alan): Promise<Okunan> {
  const [x0, y0, x1, y1] = a.b, y = yaziyiAyikla(kutuKes(p.gri, p.hiza.ileri, [x0 - PAY, y0 - PAY, x1 + PAY, y1 + PAY], OLCEK), OLCEK)
  if (!y) return { s: '' }
  const t = tuvale(y.g), n = y.parcalar.length
  if (a.tur === 'blok') { const r = await o.oku(t, '6'); return { s: r.metin, guven: r.guven, dolu: true } }
  if (a.tur === 'kod' || a.tur === 'sayi') {
    // Rakamlar birbirine değmez: okunan rakam sayısı kutudaki parça sayısını tutmuyorsa okuma şüphelidir
    const izin = a.tur === 'kod' ? RAKAM : `${RAKAM}.,:/-`, denemeler: Okunan[] = []
    for (const psm of n === 1 ? ['10', '8', '13'] : ['7', '8', '6']) {
      const r = await o.oku(t, psm, izin), u = r.metin.replace(/\D/g, '').length
      if (u && u === n) return { s: r.metin, guven: denemeler.length ? Math.min(r.guven, 80) : r.guven, dolu: true }
      denemeler.push({ s: r.metin, guven: Math.min(r.guven, 40) })
    }
    if (n === 1) { const s = rakama((await o.oku(t, '10')).metin); if (/^\d$/.test(s)) return { s, guven: 50, dolu: true } }
    const d = denemeler.find((x) => x.s) ?? denemeler[0]
    return { ...d, guven: d.s ? d.guven : 0, dolu: true }
  }
  if (a.id.endsWith('.plaka')) return plakaOku(o, y)
  const harf = TEK_HARF.find(([r]) => r.test(a.id))?.[1]
  if (harf) { const r = await o.oku(t, '10', harf); return { s: r.metin, guven: n === 1 ? r.guven : Math.min(r.guven, 50), dolu: true } }
  const r = await o.oku(t, y.boy > 9.5 ? '6' : '7')
  // Baştaki / sondaki çizgi ve benek kalıntıları
  return { s: r.metin.replace(/^[^\p{L}\p{N}(]+|[^\p{L}\p{N}).]+$/gu, '').replace(/(?<=\S{2,})\s[a-zıiğüşöç]$/u, ''), guven: r.guven, dolu: true }
}
/** Bütün kutuları okur. ilerle: 0–1 */
export async function kutulariOku(o: Okuyucu, p: GorselSayfa, ilerle: (oran: number) => void, dur: () => void): Promise<Record<string, Okunan>> {
  const alanlar = ALANLAR[p.hiza.tur], out: Record<string, Okunan> = {}
  let sira = 0, biten = 0
  await Promise.all(Array.from({ length: ISCI() + 1 }, async () => {
    while (sira < alanlar.length) { const a = alanlar[sira++]; dur(); const r = await kutuOku(o, p, a); out[a.id] = r.dolu ? { ...r, resim: tuvale(kutuKes(p.gri, p.hiza.ileri, a.b, 2.5)).toDataURL('image/jpeg', 0.7) } : r; ilerle(++biten / alanlar.length); if (biten % 12 === 0) await nefes() }
  }))
  return out
}
