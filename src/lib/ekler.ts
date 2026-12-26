/**
 * Ek dosyaları: yüklemede görsel küçültme (tarayıcıda, canvas) ve saf yardımcılar (boyut hesabı, tür tanıma,
 * görsel başlığından piksel boyutu okuma). Dexie ve React'tan bağımsızdır; testler buradaki saf işlevleri kullanır.
 */
import type { EkMeta } from '@/model/ek'

/** Küçültülmüş görselin uzun kenarı (piksel) */
export const MAKS_KENAR = 1600
export const JPEG_KALITE = 0.82
/** Saklanan dosya başına yerel sınır (görselde küçültme sonrası) */
export const EK_SINIRI = 10 * 1024 * 1024
/** Küçültülecek ham görsel için üst sınır (çok büyük dosyanın tarayıcıda açılması bellek tüketir) */
export const HAM_GORSEL_SINIRI = 40 * 1024 * 1024
/** Sunucu yedeği sınırı (Netlify Functions istek gövdesi ~6 MB) — _caseFilesCore.EK_DOSYA_SINIRI ile aynı */
export const SUNUCU_EK_SINIRI = 5 * 1024 * 1024

const GORSEL_UZANTI = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i
/** Görsel mi (tür ya da uzantıdan; HEIC'te tarayıcı türü boş verebilir) */
export function gorselMi(type: string | undefined, name?: string): boolean {
  if (/^image\//i.test(type ?? '')) return !/svg/i.test(type ?? '')
  return (!type || /^application\/octet-stream$/i.test(type)) && GORSEL_UZANTI.test(name ?? '')
}
/** Rapora eklensin mi (tanımsızsa görsellerde varsayılan evet) */
export const rapordaMi = (e: Pick<EkMeta, 'raporaEkle' | 'type' | 'name'>) => e.raporaEkle ?? gorselMi(e.type, e.name)

/** Uzun kenarı `maks`ı aşan görselin hedef boyutu (en-boy oranı korunur, tam sayı, en az 1 px). Küçükse aynen. */
export function olcekBoyutu(w: number, h: number, maks = MAKS_KENAR): { w: number; h: number; olcek: number } {
  if (!(w > 0) || !(h > 0)) return { w: 0, h: 0, olcek: 1 }
  const uzun = Math.max(w, h)
  if (uzun <= maks) return { w: Math.round(w), h: Math.round(h), olcek: 1 }
  const olcek = maks / uzun
  return { w: Math.max(1, Math.round(w * olcek)), h: Math.max(1, Math.round(h * olcek)), olcek }
}

/** Kutuya sığdırma (DOCX): `kutuW × kutuH` içine oran korunarak, büyütmeden. */
export function sigdir(w: number | undefined, h: number | undefined, kutuW: number, kutuH: number): { w: number; h: number } {
  if (!w || !h) return { w: kutuW, h: Math.round(kutuW * 0.75) }
  const o = Math.min(kutuW / w, kutuH / h, 1)
  return { w: Math.max(1, Math.round(w * o)), h: Math.max(1, Math.round(h * o)) }
}

export function boyutMetni(b: number): string {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`
  return `${(b / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB`
}

/** Görsel biçimi ve piksel boyutu (PNG / JPEG / GIF / BMP başlığından). Tanınmazsa null. */
export function gorselBilgisi(bytes: Uint8Array): { tur: 'png' | 'jpg' | 'gif' | 'bmp'; w: number; h: number } | null {
  const b = bytes
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
    return { tur: 'png', w: dv.getUint32(16), h: dv.getUint32(20) }
  }
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { tur: 'gif', w: b[6] | (b[7] << 8), h: b[8] | (b[9] << 8) }
  if (b.length >= 26 && b[0] === 0x42 && b[1] === 0x4d) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
    return { tur: 'bmp', w: Math.abs(dv.getInt32(18, true)), h: Math.abs(dv.getInt32(22, true)) }
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue }
      const m = b[i + 1]
      if (m === 0xff) { i++; continue }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue }
      const len = (b[i + 2] << 8) | b[i + 3]
      // SOF0..SOF15 (DHT c4, JPG c8, DAC cc hariç)
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { tur: 'jpg', h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] }
      i += 2 + len
    }
    return { tur: 'jpg', w: 0, h: 0 }
  }
  return null
}

/** Dosyada üst verisi bulunan tüm ek kimlikleri (dosya düzeyi + yüklenen kroki + kart ekleri) */
export function ekIdleri(c: { ekler?: EkMeta[]; kroki?: unknown; factorEntries?: { ekler?: EkMeta[] }[] }): Set<string> {
  const kroki = (c.kroki as { dosya?: EkMeta } | undefined)?.dosya
  return new Set([...(c.ekler ?? []), ...(kroki?.id ? [kroki] : []), ...(c.factorEntries ?? []).flatMap((e) => e.ekler ?? [])].map((e) => e.id))
}

export function yeniEkId(): string { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}` }

export interface HazirEk { blob: Blob; type: string; size: number; w?: number; h?: number }

/** Görseli tarayıcıda açar (createImageBitmap; yoksa <img>). Açılamazsa hata. */
async function gorseliAc(file: Blob): Promise<{ kaynak: CanvasImageSource; w: number; h: number; kapat: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { kaynak: bmp, w: bmp.width, h: bmp.height, kapat: () => bmp.close() }
    } catch { /* <img> ile dene */ }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    await new Promise<void>((ok, hata) => { img.onload = () => ok(); img.onerror = () => hata(new Error('decode')); img.src = url })
    return { kaynak: img, w: img.naturalWidth, h: img.naturalHeight, kapat: () => {} }
  } finally { URL.revokeObjectURL(url) }
}

/**
 * Yüklenen dosyayı saklamaya hazırlar. Görsel: uzun kenar en çok 1600 px, JPEG q≈0,82 (beyaz zemin; EXIF/konum
 * bilgisi atılır). Diğer dosyalar (PDF vb.) olduğu gibi. Sınır aşımı / açılamayan görselde Türkçe hata fırlatır.
 */
export async function ekHazirla(file: File): Promise<HazirEk> {
  const ad = file.name || 'dosya'
  if (!gorselMi(file.type, file.name)) {
    if (file.size > EK_SINIRI) throw new Error(`"${ad}" çok büyük (${boyutMetni(file.size)}); dosya başına sınır ${boyutMetni(EK_SINIRI)}.`)
    return { blob: file, type: file.type || 'application/octet-stream', size: file.size }
  }
  if (file.size > HAM_GORSEL_SINIRI) throw new Error(`"${ad}" çok büyük (${boyutMetni(file.size)}); görsel için sınır ${boyutMetni(HAM_GORSEL_SINIRI)}.`)
  let g: Awaited<ReturnType<typeof gorseliAc>>
  try { g = await gorseliAc(file) } catch {
    throw new Error(/\.(heic|heif)$/i.test(ad) || /hei[cf]/i.test(file.type) ? `"${ad}" HEIC biçiminde ve bu tarayıcı açamıyor. Telefonda "En Uyumlu" (JPEG) biçimini seçin ya da fotoğrafı JPEG olarak kaydedip yükleyin.` : `"${ad}" görsel olarak açılamadı (bozuk ya da desteklenmeyen biçim).`)
  }
  try {
    const { w, h } = olcekBoyutu(g.w, g.h)
    if (!w || !h) throw new Error(`"${ad}" görsel boyutu okunamadı.`)
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Tarayıcı görsel işleyemiyor (canvas).')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h) // saydam PNG kroki JPEG'de siyah olmasın
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(g.kaynak, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', JPEG_KALITE))
    if (!blob) throw new Error(`"${ad}" küçültülemedi.`)
    if (blob.size > EK_SINIRI) throw new Error(`"${ad}" küçültmeden sonra da çok büyük (${boyutMetni(blob.size)}).`)
    return { blob, type: 'image/jpeg', size: blob.size, w, h }
  } finally { g.kapat() }
}
