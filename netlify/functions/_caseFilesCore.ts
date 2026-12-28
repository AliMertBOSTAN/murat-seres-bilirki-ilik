/**
 * Kaza dosyası ekleri (fotoğraf, kroki, tutanak PDF…) — sunucu yedeği. Netlify Blobs 'cases' deposunda, ikili
 * içerik olarak; yerelde .local-data/cases (bkz. scripts/devCaseFilesKV.ts).
 *
 * Anahtar: u/<kullanıcı>/f/<dosyaId>/<ekId>   (_casesCore'da bu kullanım için ayrılmıştı)
 * Gizlilik: yalnız sahibinin oturumuyla (aktifOturum); kullanıcı adı ad alanıdır, başkasının ekine erişim yolu yoktur.
 * İçerik ve dosya adları hiçbir yerde loglanmaz.
 *
 * Uç nokta /api/case-files:
 *   PUT    ?caseId=&id=   gövde: ham bayt, content-type: ekin türü   → { ok, size }   (sınır EK_DOSYA_SINIRI → 413)
 *   GET    ?caseId=&id=   → ham bayt (content-type kayıtlı tür; görsel/PDF dışı octet-stream, her zaman attachment + nosniff)
 *   DELETE ?caseId=&id=   → { ok }  (yoksa da ok)
 *   DELETE ?caseId=       → dosyanın tüm ekleri { ok, silinen }  (depo listelemeyi destekliyorsa)
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, type Secrets } from './_usersCore.ts'
import { adAlani, gecerliId } from './_casesCore.ts'

export const EK_DOSYA_SINIRI = 5 * 1024 * 1024 // küçültülmüş görsel / PDF başına

export interface EkMetaVeri { type: string; size: number; updatedAt: string }
/** İkili içerikli depo (Netlify Blobs: set(key, ArrayBuffer, {metadata}) / getWithMetadata(key, {type:'arrayBuffer'})) */
export interface FilesKV {
  getBinary: (key: string) => Promise<{ data: ArrayBuffer; metadata: Partial<EkMetaVeri> } | null>
  setBinary: (key: string, data: ArrayBuffer, metadata: EkMetaVeri) => Promise<void>
  delete: (key: string) => Promise<void>
  /** Önekle anahtar listesi (toplu silme için; isteğe bağlı) */
  list?: (prefix: string) => Promise<string[]>
}

const anahtar = (u: string, caseId: string, id?: string) => `u/${u}/f/${caseId}/${id ?? ''}`
export { anahtar as ekYolu }
/** Saklanan tür: yalnız basit MIME (tip/alt-tip), aksi halde octet-stream */
const temizTur = (t: string | null) => { const m = (t ?? '').split(';')[0].trim().toLowerCase(); return /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(m) ? m.slice(0, 100) : 'application/octet-stream' }
/** Yanıtta tarayıcının yorumlayabileceği türler sınırlı (aynı kökenden HTML/SVG sunulmasın) */
const sunumTuru = (t: string | undefined) => /^image\/(jpeg|png|gif|webp|bmp|heic|heif|avif)$/.test(t ?? '') || t === 'application/pdf' ? t! : 'application/octet-stream'

/** Ekin içeriği; çağıran erişim yetkisini denetlemiş olmalı (sahibi ya da _mahkemeCore.ts) */
export async function ekYaniti(kv: FilesKV, u: string, caseId: string, id: string): Promise<Response> {
  const r = await kv.getBinary(anahtar(u, caseId, id))
  if (!r) return json({ error: 'Ek bulunamadı' }, 404)
  return new Response(r.data, { status: 200, headers: { 'content-type': sunumTuru(r.metadata.type), 'content-length': String(r.data.byteLength), 'content-disposition': 'attachment', 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' } })
}

export async function handleCaseFiles(req: Request, kv: FilesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  const u = adAlani(o.username)
  const q = new URL(req.url).searchParams
  const caseId = q.get('caseId'), id = q.get('id')
  if (!gecerliId(caseId)) return json({ error: 'Geçersiz dosya kimliği' }, 400)
  if (id !== null && !gecerliId(id)) return json({ error: 'Geçersiz ek kimliği' }, 400)

  if (req.method === 'DELETE' && id === null) {
    if (!kv.list) return json({ error: 'Toplu silme desteklenmiyor' }, 501)
    const keys = await kv.list(anahtar(u, caseId))
    for (const key of keys) await kv.delete(key)
    return json({ ok: true, silinen: keys.length })
  }
  if (id === null) return json({ error: 'id gerekli' }, 400)
  const key = anahtar(u, caseId, id)

  if (req.method === 'GET') return ekYaniti(kv, u, caseId, id)

  if (req.method === 'PUT') {
    const uzunluk = Number(req.headers.get('content-length') ?? NaN)
    if (Number.isFinite(uzunluk) && uzunluk > EK_DOSYA_SINIRI) return json({ error: `Ek çok büyük (sınır ${EK_DOSYA_SINIRI / 1024 / 1024} MB).`, tooLarge: true }, 413)
    const data = await req.arrayBuffer().catch(() => null)
    if (!data) return json({ error: 'Gövde okunamadı' }, 400)
    if (data.byteLength > EK_DOSYA_SINIRI) return json({ error: `Ek çok büyük (sınır ${EK_DOSYA_SINIRI / 1024 / 1024} MB).`, tooLarge: true }, 413)
    if (data.byteLength === 0) return json({ error: 'Boş ek' }, 400)
    await kv.setBinary(key, data, { type: temizTur(req.headers.get('content-type')), size: data.byteLength, updatedAt: new Date().toISOString() })
    return json({ ok: true, size: data.byteLength })
  }

  if (req.method === 'DELETE') {
    await kv.delete(key)
    return json({ ok: true })
  }

  return json({ error: 'Desteklenmeyen yöntem' }, 405)
}
