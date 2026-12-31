/**
 * Kaza tespit tutanağı okuma: metinli PDF doğrudan, taranmış PDF ve fotoğraf görüntü tanıma ile. Belge tarayıcıdan dışarı çıkmaz.
 * Bu dosya (pdfjs ve tesseract ile) yalnız "Tutanaktan doldur" penceresi açılınca yüklenir.
 */
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { hizala, kutudakiler, uygula, type Hiza, type Sozcuk } from './hizala'
import { ALANLAR, BOY, type SayfaTuru } from './sablon'
import { coz, type Cozum, type HamSayfa, type Okunan } from './coz'
import { formuTani, kutulariOku, Okuyucu, tuvalAc, type Tuval } from './gorselOku'
import { gorselMi } from '@/lib/ekTuru'
import { getMahalleler } from '@/data/reference'
import { mahalleEslestir } from '@/engine/adres'

export type Ilerleme = (yazi: string, oran: number) => void
export interface SayfaOzeti { ad: string; tur: SayfaTuru | null; yontem: 'metin' | 'goruntu' }
export interface EkOnerisi { id: string; ad: string; aciklama: string; tur: 'kroki' | 'foto' | 'belge'; /** küçük resim (data URL) */ onizleme?: string; dosya: () => Promise<File> }
export interface OkumaSonucu { sayfalar: SayfaOzeti[]; cozum: Cozum; ekler: EkOnerisi[]; yontem: 'metin' | 'goruntu' }

export const SAYFA_ADI: Record<SayfaTuru, string> = { yer: 'Kaza yeri, yol ve çevre', arac: 'Araçlar ve sürücüler', kisi: 'Yolcu / yaya ve kazanın özeti', kroki: 'Kaza yeri krokisi ve onay' }
const SAYFA_SINIRI = 60, BOYUT_SINIRI = 60 * 1024 * 1024
/** Kroki sayfasında krokinin çerçevesi (punto) */
const KROKI_KUTUSU = [49, 29, 548, 571] as const

interface Kaynak { ad: string; /** metinli PDF'in sözcükleri (punto) */ sozcukler: Sozcuk[]; ciz: (uzunKenar: number) => Promise<Tuval>; gorselVar: boolean }

async function pdfAc(dosya: File): Promise<{ belge: PDFDocumentProxy; kapat: () => void }> {
  const [pdfjs, { default: Isci }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')])
  const port = new Isci(), isci = new pdfjs.PDFWorker({ port: port as never }), is = pdfjs.getDocument({ data: new Uint8Array(await dosya.arrayBuffer()), worker: isci, isEvalSupported: false, verbosity: 0 })
  const kapat = () => { void is.destroy().catch(() => {}); isci.destroy(); port.terminate() }
  try { return { belge: await is.promise, kapat } } catch (e) {
    kapat()
    if ((e as Error)?.name === 'PasswordException') throw new Error(`"${dosya.name}" parolalı; parolasız kaydedip yeniden deneyin.`)
    throw new Error(`"${dosya.name}" açılamadı; dosya bozuk olabilir.`)
  }
}
async function pdfSayfasi(p: PDFPageProxy, ad: string, OPS: { [k: string]: number }): Promise<Kaynak> {
  const v = p.getViewport({ scale: 1 }), sozcukler: Sozcuk[] = []
  for (const i of (await p.getTextContent()).items) {
    if (!('str' in i) || !i.str.trim()) continue
    // Sayfanın kendi dönüşü (Rotate) hesaba katılır
    const [a, b, c, d, e, f] = v.transform, m = i.transform as number[], x = a * m[4] + c * m[5] + e, y = b * m[4] + d * m[5] + f, h = Math.hypot(a * m[2] + c * m[3], b * m[2] + d * m[3])
    if (h) sozcukler.push({ s: i.str, x, y: y - h * 0.83, w: i.width, h })
  }
  const gorselVar = (await p.getOperatorList()).fnArray.some((f) => f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageMaskXObject)
  const ciz = async (uzun: number) => { const g = p.getViewport({ scale: uzun / Math.max(v.width, v.height) }), { t, c } = tuvalAc(g.width, g.height); c.fillStyle = '#fff'; c.fillRect(0, 0, t.width, t.height); await p.render({ canvasContext: c, viewport: g }).promise; return t }
  return { ad, sozcukler, ciz, gorselVar }
}
async function gorselSayfasi(dosya: File): Promise<Kaynak> {
  let b: ImageBitmap
  try { b = await createImageBitmap(dosya, { imageOrientation: 'from-image' }) } catch { throw new Error(/hei[cf]/i.test(dosya.name + dosya.type) ? `"${dosya.name}" HEIC biçiminde ve bu tarayıcı açamıyor; fotoğrafı JPEG olarak kaydedip yükleyin.` : `"${dosya.name}" görsel olarak açılamadı.`) }
  const uzun = Math.max(b.width, b.height), k = Math.min(1, 4200 / uzun), { t, c } = tuvalAc(b.width * k, b.height * k)
  c.fillStyle = '#fff'; c.fillRect(0, 0, t.width, t.height); c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, t.width, t.height); b.close()
  return { ad: dosya.name, sozcukler: [], gorselVar: true, ciz: async (u) => { const o = u / Math.max(t.width, t.height); if (o >= 1) return t; const y = tuvalAc(t.width * o, t.height * o); y.c.imageSmoothingQuality = 'high'; y.c.drawImage(t, 0, 0, y.t.width, y.t.height); return y.t } }
}

const jpeg = (t: Tuval, ad: string) => new Promise<File>((ok, hata) => t.toBlob((b) => (b ? ok(new File([b], ad, { type: 'image/jpeg' })) : hata(new Error('Görüntü kaydedilemedi.'))), 'image/jpeg', 0.9))
function kucukResim(t: Tuval): string { const k = 160 / Math.max(t.width, t.height), y = tuvalAc(t.width * k, t.height * k); y.c.fillStyle = '#fff'; y.c.fillRect(0, 0, y.t.width, y.t.height); y.c.drawImage(t, 0, 0, y.t.width, y.t.height); return y.t.toDataURL('image/jpeg', 0.7) }
/** Kenarlardaki beyaz boşluğu atar */
function kirp(t: Tuval): Tuval {
  const k = Math.max(1, Math.round(Math.max(t.width, t.height) / 400)), kw = Math.floor(t.width / k), kh = Math.floor(t.height / k), y = tuvalAc(kw, kh)
  y.c.drawImage(t, 0, 0, kw, kh)
  const d = y.c.getImageData(0, 0, kw, kh).data
  let x0 = kw, y0 = kh, x1 = -1, y1 = -1
  for (let i = 0; i < kw * kh; i++) if (Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) < 235) { const a = i % kw, b = (i - a) / kw; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b) }
  if (x1 < x0) return t
  x0 = Math.max(0, x0 - 1) * k; y0 = Math.max(0, y0 - 1) * k; x1 = Math.min(t.width, (x1 + 2) * k); y1 = Math.min(t.height, (y1 + 2) * k)
  const o = tuvalAc(x1 - x0, y1 - y0); o.c.drawImage(t, -x0, -y0)
  return o.t
}
function krokiyiKes(t: Tuval, h: Hiza): Tuval {
  const [a, b, c, d] = KROKI_KUTUSU, k = [[a, b], [c, b], [a, d], [c, d]].map(([x, y]) => uygula(h.ileri, x, y)), xs = k.map((p) => p[0]), ys = k.map((p) => p[1])
  const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys)), o = tuvalAc(Math.min(t.width, Math.max(...xs)) - x0, Math.min(t.height, Math.max(...ys)) - y0)
  o.c.fillStyle = '#fff'; o.c.fillRect(0, 0, o.t.width, o.t.height); o.c.drawImage(t, -x0, -y0)
  return o.t
}

/** Tutanaktaki mahalle / köy adı, seçilen ilçenin listesindeki adına çevrilir ("OLTAN" → "Oltan Mahallesi") */
async function mahalleyiBul(z: Cozum): Promise<Cozum> {
  const d = (yol: string) => z.oneriler.find((o) => o.yol === yol), m = d('dosya.mahalle'), il = d('dosya.il')?.deger as string | undefined, ilce = d('dosya.ilce')?.deger as string | undefined
  if (!m || !il || !ilce) return z
  const b = mahalleEslestir(await getMahalleler(il, ilce).catch(() => []), m.deger)
  if (b) m.deger = b; else m.suphe ??= 'Seçilen ilçenin mahalle listesinde bulunamadı.'
  return z
}

/** Dosyaları okur. Form bulunamazsa hata; `iptal` işaretlenince AbortError. */
export async function tutanakOku(dosyalar: File[], ilerle: Ilerleme, iptal: AbortSignal): Promise<OkumaSonucu> {
  const dur = () => { if (iptal.aborted) throw new DOMException('İptal', 'AbortError') }
  const kapatilacak: (() => void)[] = [], ham: HamSayfa[] = [], sayfalar: SayfaOzeti[] = [], ekler: EkOnerisi[] = []
  let okuyucu: Okuyucu | undefined
  const iptalEt = () => void okuyucu?.kapat()
  iptal.addEventListener('abort', iptalEt)
  try {
    const kaynaklar: Kaynak[] = []
    ilerle('Belge açılıyor…', 0.01)
    for (const f of dosyalar) {
      if (f.size > BOYUT_SINIRI) throw new Error(`"${f.name}" çok büyük; sınır 60 MB.`)
      if (gorselMi(f.type, f.name)) { kaynaklar.push(await gorselSayfasi(f)); continue }
      const { belge, kapat } = await pdfAc(f), { OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')
      kapatilacak.push(kapat)
      if (belge.numPages + kaynaklar.length > SAYFA_SINIRI) throw new Error(`Belge ${belge.numPages} sayfa; en çok ${SAYFA_SINIRI} sayfa okunabilir.`)
      for (let i = 1; i <= belge.numPages; i++) { dur(); kaynaklar.push(await pdfSayfasi(await belge.getPage(i), `${i}. sayfa`, OPS as never)) }
    }
    // 1) Yazısı olan sayfalar doğrudan okunur
    const metinli = kaynaklar.map((k) => (k.sozcukler.length > 20 ? hizala(k.sozcukler) : null)), metinVar = metinli.some(Boolean)
    // 2) Yazısı olmayan sayfalar: belgede hiç metinli form sayfası yoksa taranmış demektir; varsa kalan görüntüler fotoğraftır
    const taranacak = kaynaklar.map((k, i) => !metinli[i] && !metinVar && k.gorselVar), T = taranacak.filter(Boolean).length
    let t = 0
    for (const [i, k] of kaynaklar.entries()) {
      dur()
      const no = i + 1, m = metinli[i]
      let hiza: Hiza | null = m, deger: Record<string, Okunan> | null = m ? Object.fromEntries(ALANLAR[m.tur].map((a) => [a.id, { s: kutudakiler(m, k.sozcukler, a.b) }])) : null
      let kroki: Tuval | undefined
      if (taranacak[i]) {
        const taban = 0.05 + (0.9 * t) / T, pay = 0.9 / T, ad = `${k.ad} (${++t} / ${T})`
        if (!okuyucu) { ilerle('Görüntü tanıma hazırlanıyor (ilk kullanımda yaklaşık 6 MB iner)…', 0.03); okuyucu = new Okuyucu(); await okuyucu.hazirla() }
        dur(); ilerle(`${ad} inceleniyor…`, taban)
        const g = await formuTani(okuyucu, await k.ciz(3500), dur)
        if (g) { hiza = g.hiza; if (g.hiza.tur === 'kroki') kroki = krokiyiKes(g.tuval, g.hiza); deger = await kutulariOku(okuyucu, g, (o) => ilerle(`${ad} okunuyor: ${SAYFA_ADI[g.hiza.tur]}`, taban + pay * (0.3 + 0.7 * o)), dur) }
      }
      sayfalar.push({ ad: k.ad, tur: hiza?.tur ?? null, yontem: m ? 'metin' : 'goruntu' })
      if (hiza && deger) ham.push({ no, tur: hiza.tur, deger })
      if (hiza?.tur === 'kroki') {
        if (!kroki) { const h = m!, c = await k.ciz(BOY * 3), o = c.height / BOY; kroki = krokiyiKes(c, { ...h, ileri: h.ileri.map((v, j) => (j < 6 ? v * o : v)) as Hiza['ileri'] }) }
        const r = kroki; ekler.push({ id: `kroki${no}`, ad: 'Tutanak krokisi.jpg', aciklama: 'Kaza tespit tutanağındaki kroki', tur: 'kroki', onizleme: kucukResim(r), dosya: () => jpeg(r, 'Tutanak krokisi.jpg') })
      } else if (!hiza && k.gorselVar) {
        const r = kirp(await k.ciz(1600)), n = ekler.filter((e) => e.tur === 'foto').length + 1, yazi = k.sozcukler.map((s) => s.s.trim()).join(' ').trim().slice(0, 120)
        ekler.push({ id: `foto${no}`, ad: `Tutanak fotoğrafı ${n}.jpg`, aciklama: yazi || `Kaza tespit tutanağı eki, ${k.ad}`, tur: 'foto', onizleme: kucukResim(r), dosya: () => jpeg(r, `Tutanak fotoğrafı ${n}.jpg`) })
      }
    }
    if (!ham.length) throw new Error(kaynaklar.length === 1 && t ? 'Bu görüntüde kaza tespit tutanağının sayfası tanınmadı. Sayfanın tamamı görünsün, net ve aydınlık çekilmiş olsun.' : 'Bu belgede “Ölümlü / Yaralanmalı Trafik Kazası Tespit Tutanağı” sayfası bulunamadı. Şimdilik yalnız bu resmî form okunuyor.')
    ilerle('Bilgiler hazırlanıyor…', 0.98)
    // Aynı araç sayfası iki kez taranmışsa bir kez sayılır
    const tekil = ham.filter((p, i) => p.tur === 'arac' || ham.findIndex((x) => x.tur === p.tur && (p.tur !== 'kisi' || JSON.stringify(x.deger) === JSON.stringify(p.deger))) === i)
    dosyalar.forEach((f, i) => { if (!gorselMi(f.type, f.name)) ekler.push({ id: `belge${i}`, ad: f.name, aciklama: 'Kaza tespit tutanağı', tur: 'belge', dosya: async () => f }) })
    return { sayfalar, cozum: await mahalleyiBul(coz(tekil)), ekler, yontem: metinVar ? 'metin' : 'goruntu' }
  } finally { iptal.removeEventListener('abort', iptalEt); void okuyucu?.kapat(); for (const k of kapatilacak) k() }
}
