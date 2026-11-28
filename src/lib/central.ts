/** Merkezi Ayarlar (Netlify Functions + Blobs) istemcisi. Çevrimdışı/yerel geliştirmede nazikçe düşer. */
import type { Settings } from '@/store/settingsStore'

const base = '/api'

export async function adminLogin(passcode: string): Promise<string | null> {
  try {
    const r = await fetch(`${base}/auth-admin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode }) })
    if (r.ok) { const j = (await r.json()) as { token: string }; return j.token }
    if (r.status === 401) return null
  } catch { /* function yok (yerel statik önizleme) */ }
  // Çevrimdışı demo: yerel parola
  return passcode === 'seres' ? `local.${Date.now()}` : null
}

export interface CentralSnapshot { settings: Settings | null; publishedAt?: string; publishedBy?: string }

/** Merkezi (yayımlı) ayarı okur. `null`: merkez erişilemiyor (statik önizleme / çevrimdışı); `{settings:null}`: henüz yayın yok. */
export async function pullCentral(): Promise<CentralSnapshot | null> {
  try {
    const r = await fetch(`${base}/settings-get`, { cache: 'no-store' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('application/json')) return null
    const j = (await r.json()) as { settings?: Settings | null; publishedAt?: string; publishedBy?: string; error?: string }
    if (j.error && !j.settings) return null
    return { settings: j.settings ?? null, publishedAt: j.publishedAt, publishedBy: j.publishedBy }
  } catch { return null }
}

/** Geriye uyumluluk: yalnız ayar nesnesi. */
export async function pullCentralSettings(): Promise<Settings | null> {
  return (await pullCentral())?.settings ?? null
}

export type PushResult =
  | { ok: true; publishedAt?: string; publishedBy?: string }
  | { ok: false; reason: 'conflict'; current?: { version?: string; hash?: string; publishedAt?: string; publishedBy?: string } }
  | { ok: false; reason: 'yetki' | 'cevrimdisi' | 'hata'; message: string }

/** Yayınlar. `baseHash`: taslağın dayandığı merkezi sürüm; merkez o arada değiştiyse 409 (conflict) döner. */
export async function pushCentral(s: Settings, token: string, baseHash: string | null, force = false): Promise<PushResult> {
  try {
    const r = await fetch(`${base}/settings-put`, { method: 'PUT', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ settings: s, baseHash: baseHash ?? undefined, force }) })
    const isJson = (r.headers.get('content-type') ?? '').includes('application/json')
    const j = isJson ? ((await r.json()) as { error?: string; publishedAt?: string; publishedBy?: string; current?: { version?: string; hash?: string; publishedAt?: string; publishedBy?: string } }) : {}
    if (r.ok && isJson) return { ok: true, publishedAt: j.publishedAt, publishedBy: j.publishedBy }
    if (r.status === 409) return { ok: false, reason: 'conflict', current: j.current }
    if (r.status === 401 || r.status === 403) return { ok: false, reason: 'yetki', message: `${j.error ?? 'Yetkisiz'} — yönetici olarak yeniden giriş yapın.` }
    if (!isJson) return { ok: false, reason: 'cevrimdisi', message: 'Merkezi depo bu ortamda yok (statik önizleme). `npm run dev`, `netlify dev` ya da Netlify üzerinde çalıştırın.' }
    return { ok: false, reason: 'hata', message: j.error ?? `HTTP ${r.status}` }
  } catch { return { ok: false, reason: 'cevrimdisi', message: 'Sunucuya ulaşılamadı.' } }
}

export async function pushCentralSettings(s: Settings, token: string): Promise<boolean> {
  return (await pushCentral(s, token, null, true)).ok
}

/* ---------------- Kullanıcı girişi (iki rollü demo kapısı) ---------------- */
export type UserRole = 'admin' | 'kullanici'
export interface LoginResult { token: string; role: UserRole; username: string }

/** Çevrimdışı demo hesapları (Netlify Function erişilemezse). README › "Giriş ve roller". */
export const DEMO_USERS: readonly { username: string; password: string; role: UserRole }[] = [
  { username: 'admin', password: 'seres', role: 'admin' },
  { username: 'bilirkisi', password: 'seres123', role: 'kullanici' },
]

/** Önce `POST /api/auth-login`; Function yoksa (ağ hatası, 404, JSON olmayan yanıt) DEMO_USERS ile çevrimdışı doğrulama. 401 ise fallback yapılmaz. */
export async function loginRequest(username: string, password: string): Promise<LoginResult | null> {
  const uname = username.trim().toLowerCase()
  try {
    const r = await fetch(`${base}/auth-login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: uname, password }) })
    const isJson = (r.headers.get('content-type') ?? '').includes('application/json')
    if (r.status === 401 && isJson) return null
    if (r.ok && isJson) {
      const j = (await r.json()) as Partial<LoginResult>
      if (j.token && j.role && j.username) return { token: j.token, role: j.role, username: j.username }
    }
  } catch { /* function yok (yerel statik önizleme) */ }
  const demo = DEMO_USERS.find((u) => u.username === uname && u.password === password)
  return demo ? { token: `local.${demo.role}.${Date.now()}`, role: demo.role, username: demo.username } : null
}
