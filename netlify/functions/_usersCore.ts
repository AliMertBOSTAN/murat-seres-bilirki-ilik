/**
 * Kullanıcılar ve kullanım sayaçları (Netlify Blobs 'users' deposu; yerelde .local-data/users).
 *
 * - Yerleşik hesaplar: admin (ADMIN_PASSCODE) ve bilirkisi (USER_PASSCODE) — ortam değişkenleriyle.
 * - Test kullanıcıları: yönetici panelinden eklenir / silinir. Parola düz metin saklanmaz (PBKDF2-SHA256, tuzlu).
 *   Test kullanıcısı "kullanici" rolündedir; token USER_PASSCODE ile imzalanır, yükünde `test: true` bulunur.
 * - Sayaç: rapor önizlemede PDF / yazdırma her açıldığında kullanıcının `pdfCount` değeri bir artar.
 * - Silinen test kullanıcısının oturumu, istemcinin düzenli `auth-me` denetiminde kapanır.
 */
import { bearer, issueToken, json, tokenPayload, verifyToken } from './_auth.ts'
import type { KV } from './_settingsCore.ts'

export interface TestUser { username: string; salt: string; hash: string; createdAt: string; createdBy: string; note?: string; lastLoginAt?: string }
export interface Stat { pdfCount: number; lastPdfAt?: string }
/** Bir giriş kaydı. MAC adresi tarayıcıdan alınamaz; cihaz, tarayıcıda saklanan rastgele cihaz kimliğiyle ayırt edilir. */
export interface Giris { at: string; ip: string | null; konum: string | null; cihaz: string; tarayici: string; cihazId: string | null }
interface Doc { users: TestUser[]; stats: Record<string, Stat>; girisler: Record<string, Giris[]> }
/** İsteği yapanın IP'si ve konumu (Netlify context; yerelde başlıklar). */
export interface Istemci { ip?: string | null; konum?: string | null }
export const GIRIS_SINIRI = 100

/** User-Agent → "macOS · Chrome 131" gibi kısa cihaz / tarayıcı adı */
export function cihazAdi(ua: string): { cihaz: string; tarayici: string } {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Bilinmeyen sistem'
  const m = /Edg\/(\d+)/.exec(ua) ?? /OPR\/(\d+)/.exec(ua) ?? /Firefox\/(\d+)/.exec(ua) ?? /Chrome\/(\d+)/.exec(ua) ?? /Version\/(\d+).*Safari/.exec(ua)
  const ad = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Bilinmeyen tarayıcı'
  return { cihaz: os, tarayici: m ? `${ad} ${m[1]}` : ad }
}

function girisKaydet(doc: Doc, username: string, req: Request, ist: Istemci, cihazId: unknown) {
  const ip = ist.ip ?? req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
  const id = typeof cihazId === 'string' && /^[\w-]{8,64}$/.test(cihazId) ? cihazId : null
  const kayit: Giris = { at: new Date().toISOString(), ip, konum: ist.konum ?? null, ...cihazAdi(req.headers.get('user-agent') ?? ''), cihazId: id }
  doc.girisler[username] = [kayit, ...(doc.girisler[username] ?? [])].slice(0, GIRIS_SINIRI)
}

export const YERLESIK = ['admin', 'bilirkisi'] as const
const ROLE: Record<string, 'admin' | 'kullanici'> = { admin: 'admin', bilirkisi: 'kullanici' }
const KULLANICI_ADI = /^[a-z0-9][a-z0-9._-]{2,31}$/
const ITER = 100_000
const enc = new TextEncoder()
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

async function ozet(password: string, salt: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITER }, k, 256))
}
/** Sabit süreli karşılaştırma */
function esit(a: string, b: string) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

async function oku(kv: KV): Promise<Doc> {
  const d = (await kv.get('doc')) as Partial<Doc> | null
  return { users: d?.users ?? [], stats: d?.stats ?? {}, girisler: d?.girisler ?? {} }
}

export interface Secrets { admin?: string; user?: string }

/** Token'ı doğrular (yönetici ya da kullanıcı sırrıyla imzalı olabilir). Diğer çekirdekler de kullanır (_casesCore). */
export async function oturum(req: Request, s: Secrets): Promise<{ username: string; role: string; test?: boolean } | null> {
  const t = bearer(req)
  const ok = (s.admin && (await verifyToken(s.admin, t))) || (s.user && (await verifyToken(s.user, t)))
  if (!ok) return null
  const p = tokenPayload(t) as { username?: string; role?: string; test?: boolean } | null
  return p?.username ? { username: p.username, role: p.role ?? 'kullanici', test: p.test } : null
}
async function yonetici(req: Request, s: Secrets) {
  if (!s.admin) return null
  const t = bearer(req)
  if (!(await verifyToken(s.admin, t))) return null
  const p = tokenPayload(t)
  return p?.role && p.role !== 'admin' ? null : (p?.username ?? 'admin')
}

/** POST /api/auth-login — yerleşik hesaplar ya da test kullanıcıları. */
export async function handleLogin(req: Request, kv: KV, s: Secrets, ist: Istemci = {}): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'POST bekleniyor' }, 405)
  const { username, password, cihazId } = (await req.json().catch(() => ({}))) as { username?: string; password?: string; cihazId?: string }
  const uname = (username ?? '').trim().toLowerCase()
  if (!uname || !password) return json({ error: 'Kullanıcı adı veya parola hatalı' }, 401)
  const role = ROLE[uname]
  if (role) {
    const secret = role === 'admin' ? s.admin : s.user
    if (!secret) return json({ error: role === 'admin' ? 'ADMIN_PASSCODE tanımlı değil' : 'USER_PASSCODE tanımlı değil' }, 500)
    if (password !== secret) return json({ error: 'Kullanıcı adı veya parola hatalı' }, 401)
    try { const doc = await oku(kv); girisKaydet(doc, uname, req, ist, cihazId); await kv.set('doc', doc) } catch { /* kayıt girişi engellemez */ }
    const token = await issueToken(secret, 12 * 60 * 60 * 1000, { sub: role, role, username: uname })
    return json({ token, role, username: uname, expiresIn: 43200 })
  }
  if (!s.user) return json({ error: 'USER_PASSCODE tanımlı değil' }, 500)
  const doc = await oku(kv)
  const u = doc.users.find((x) => x.username === uname)
  if (!u || !esit(await ozet(password, u.salt), u.hash)) return json({ error: 'Kullanıcı adı veya parola hatalı' }, 401)
  u.lastLoginAt = new Date().toISOString()
  girisKaydet(doc, uname, req, ist, cihazId)
  await kv.set('doc', doc)
  const token = await issueToken(s.user, 12 * 60 * 60 * 1000, { sub: 'kullanici', role: 'kullanici', username: uname, test: true })
  return json({ token, role: 'kullanici', username: uname, test: true, expiresIn: 43200 })
}

/** GET /api/auth-me — oturum hâlâ geçerli mi (silinen test kullanıcısı → 401). */
export async function handleMe(req: Request, kv: KV, s: Secrets): Promise<Response> {
  const o = await oturum(req, s)
  if (!o) return json({ error: 'Yetkisiz' }, 401)
  if (o.test && !(await oku(kv)).users.some((u) => u.username === o.username)) return json({ error: 'Kullanıcı silinmiş' }, 401)
  return json({ ok: true, username: o.username, role: o.role })
}

/** /api/users — GET liste, POST ekle {username,password,note}, DELETE ?username= (yalnız yönetici). */
export async function handleUsers(req: Request, kv: KV, s: Secrets): Promise<Response> {
  const by = await yonetici(req, s)
  if (!by) return json({ error: 'Yalnız yönetici' }, 401)
  const doc = await oku(kv)
  const satir = (username: string, rol: string, yerlesik: boolean, u?: TestUser) => ({
    username, rol, yerlesik, createdAt: u?.createdAt ?? null, createdBy: u?.createdBy ?? null, note: u?.note ?? null, lastLoginAt: u?.lastLoginAt ?? null,
    pdfCount: doc.stats[username]?.pdfCount ?? 0, lastPdfAt: doc.stats[username]?.lastPdfAt ?? null,
    girisler: doc.girisler[username] ?? [],
    cihazSayisi: new Set((doc.girisler[username] ?? []).map((g) => g.cihazId ?? `${g.cihaz}|${g.tarayici}|${g.ip}`)).size,
  })
  const liste = () => json({ users: [...YERLESIK.map((n) => satir(n, ROLE[n], true)), ...doc.users.map((u) => satir(u.username, 'kullanici', false, u))] })
  if (req.method === 'GET') return liste()
  if (req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as { username?: string; password?: string; note?: string }
    const uname = (b.username ?? '').trim().toLowerCase()
    if (!KULLANICI_ADI.test(uname)) return json({ error: 'Kullanıcı adı 3–32 karakter olmalı: küçük harf, rakam, nokta, tire, alt çizgi (Türkçe karakter yok).' }, 400)
    if ((YERLESIK as readonly string[]).includes(uname) || doc.users.some((u) => u.username === uname)) return json({ error: `"${uname}" zaten var.` }, 409)
    if (!b.password || b.password.length < 6) return json({ error: 'Parola en az 6 karakter olmalı.' }, 400)
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
    doc.users.push({ username: uname, salt, hash: await ozet(b.password, salt), createdAt: new Date().toISOString(), createdBy: by, note: (b.note ?? '').trim().slice(0, 200) || undefined })
    await kv.set('doc', doc)
    return liste()
  }
  if (req.method === 'DELETE') {
    const uname = (new URL(req.url).searchParams.get('username') ?? '').trim().toLowerCase()
    if ((YERLESIK as readonly string[]).includes(uname)) return json({ error: 'Yerleşik hesaplar silinemez.' }, 400)
    if (!doc.users.some((u) => u.username === uname)) return json({ error: 'Kullanıcı yok.' }, 404)
    doc.users = doc.users.filter((u) => u.username !== uname)
    delete doc.girisler[uname]
    await kv.set('doc', doc)
    return liste()
  }
  return json({ error: 'Desteklenmeyen yöntem' }, 405)
}

/** POST /api/usage {olay:'pdf'} — oturumdaki kullanıcının PDF sayacını artırır. */
export async function handleUsage(req: Request, kv: KV, s: Secrets): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'POST bekleniyor' }, 405)
  const o = await oturum(req, s)
  if (!o) return json({ error: 'Yetkisiz' }, 401)
  const b = (await req.json().catch(() => ({}))) as { olay?: string }
  if (b.olay !== 'pdf') return json({ error: 'Bilinmeyen olay' }, 400)
  const doc = await oku(kv)
  if (o.test && !doc.users.some((u) => u.username === o.username)) return json({ error: 'Kullanıcı silinmiş' }, 401)
  const st = doc.stats[o.username] ?? { pdfCount: 0 }
  doc.stats[o.username] = { pdfCount: st.pdfCount + 1, lastPdfAt: new Date().toISOString() }
  await kv.set('doc', doc)
  return json({ ok: true, pdfCount: doc.stats[o.username].pdfCount })
}

/** Geçerli oturum + silinmiş test kullanıcısı denetimi (kullanıcı deposu verilirse). Diğer çekirdekler için (_casesCore). */
export async function aktifOturum(req: Request, s: Secrets, usersKv?: KV): Promise<{ username: string; role: string; test?: boolean } | null> {
  // Bozuk biçimli token (base64 değil) verifyToken'da istisna atar → yetkisiz say
  const o = await oturum(req, s).catch(() => null)
  if (!o) return null
  if (o.test && usersKv && !(await oku(usersKv)).users.some((u) => u.username === o.username)) return null
  return o
}
