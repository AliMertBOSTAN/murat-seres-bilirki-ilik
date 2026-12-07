/**
 * Merkezi ayar deposunun saf mantığı. Netlify'da Blobs, yerel geliştirmede (vite dev) dosya deposu ile çalışır;
 * böylece "Yayınla" yerelde de aynı kurallarla (yetki, çakışma denetimi, geçmiş) işler.
 */
import { bearer, json, tokenPayload, verifyToken } from './_auth.ts'

export interface KV {
  get: (key: string) => Promise<unknown | null>
  set: (key: string, value: unknown) => Promise<void>
  /** Önekle anahtar listesi (yedekleme için; isteğe bağlı). Netlify Blobs list(), yerelde dizin taraması. */
  list?: (prefix?: string) => Promise<string[]>
  /** Anahtarı siler (isteğe bağlı; yoksa null yazılır) */
  delete?: (key: string) => Promise<void>
}

interface StoredSettings { version?: string; lastHash?: string; [k: string]: unknown }
interface Envelope { settings: StoredSettings; publishedAt: string; publishedBy: string }

/** Eski kayıtlar doğrudan ayar nesnesi olarak saklanmış olabilir; zarf biçimine çevrilir. */
function unwrap(raw: unknown): Envelope | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<Envelope> & StoredSettings
  if (r.settings && typeof r.settings === 'object') return { settings: r.settings, publishedAt: r.publishedAt ?? '', publishedBy: r.publishedBy ?? '' }
  return { settings: r, publishedAt: '', publishedBy: '' }
}

export async function handleSettingsGet(kv: KV): Promise<Response> {
  try {
    const env = unwrap(await kv.get('current'))
    return json(env ? { settings: env.settings, publishedAt: env.publishedAt, publishedBy: env.publishedBy } : { settings: null })
  } catch (e) { return json({ settings: null, error: String(e) }, 200) }
}

/**
 * Yayınlama. Gövde: { settings, baseHash, force? }.
 * baseHash, yöneticinin taslağa başladığı merkezi sürümün hash'idir; merkez o arada değiştiyse 409 döner
 * (iki yönetici birbirinin değişikliğini sessizce ezmesin). force=true bilinçli üzerine yazmadır.
 */
export async function handleSettingsPut(req: Request, kv: KV, adminSecret: string | undefined): Promise<Response> {
  if (req.method !== 'PUT' && req.method !== 'POST') return json({ error: 'PUT bekleniyor' }, 405)
  if (!adminSecret) return json({ error: 'ADMIN_PASSCODE tanımlı değil' }, 500)
  const token = bearer(req)
  if (!(await verifyToken(adminSecret, token))) return json({ error: 'Yetkisiz' }, 401)
  const payload = tokenPayload(token)
  if (payload?.role && payload.role !== 'admin') return json({ error: 'Yalnız yönetici yayınlayabilir' }, 403)
  const body = (await req.json().catch(() => null)) as { settings?: StoredSettings; baseHash?: string; force?: boolean } | null
  if (!body?.settings) return json({ error: 'settings gerekli' }, 400)
  const current = unwrap(await kv.get('current'))
  const currentHash = current?.settings.lastHash ?? 'paket'
  if (!body.force && current && body.baseHash !== undefined && body.baseHash !== currentHash) {
    return json({ error: 'Merkezde daha yeni bir sürüm var', conflict: true, current: { version: current.settings.version, hash: currentHash, publishedAt: current.publishedAt, publishedBy: current.publishedBy } }, 409)
  }
  const publishedBy = typeof payload?.username === 'string' ? payload.username : 'admin'
  const envelope: Envelope = { settings: body.settings, publishedAt: new Date().toISOString(), publishedBy }
  await kv.set('current', envelope)
  // Tam anlık görüntü: gerektiğinde eski bir sürüme dönmek için.
  await kv.set(`history/${Date.now()}-${body.settings.version ?? 'x'}`, envelope)
  return json({ ok: true, version: body.settings.version, hash: body.settings.lastHash, publishedAt: envelope.publishedAt, publishedBy })
}
