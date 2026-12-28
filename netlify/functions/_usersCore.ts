/**
 * Kullanıcılar ve kullanım sayaçları (Netlify Blobs 'users' deposu; yerelde .local-data/users).
 *
 * - Yerleşik hesaplar: admin (ADMIN_PASSCODE) ve bilirkisi (USER_PASSCODE) — ortam değişkenleriyle.
 * - Test kullanıcıları: yönetici panelinden eklenir / silinir. Parola düz metin saklanmaz (PBKDF2-SHA256, tuzlu).
 *   Test kullanıcısı "kullanici" rolündedir; token USER_PASSCODE ile imzalanır, yükünde `test: true` bulunur.
 * - Sayaç: rapor önizlemede PDF / yazdırma her açıldığında kullanıcının `pdfCount` değeri bir artar.
 * - Silinen test kullanıcısının oturumu, istemcinin düzenli `auth-me` denetiminde kapanır.
 * - Sınırlar (yönetici; hepsi isteğe bağlı, alanı olmayan eski kayıt = sınırsız, aktif, rol 'bilirkisi'):
 *   `bitis` (YYYY-MM-DD, o gün dahil, Türkiye saati) · `pdfSiniri` (en çok rapor çıktısı: PDF + DOCX) ·
 *   `pasif` (giriş ve oturum kapalı) · `rol` ('bilirkisi' tam kullanıcı; 'personel' veri girer, rapor yazdıramaz / dışa aktaramaz).
 *   Süresi dolan / pasifleştirilen kullanıcının `auth-me` denetimi 401 döner → açık oturum kapanır.
 * - Otomatik pasif: PDF sınırı olan test kullanıcısı SON hakkını kullandığında o çıktı yine verilir, ardından hesap
 *   `pasif: true, pasifNedeni: 'pdf-siniri', pasifTarihi` olur; sonraki her istek / giriş 401 + "Rapor hakkınız doldu (n/n)…".
 *   Yönetici sınırı kullanımın üstüne çıkarırsa, sınırı kaldırırsa ya da sayacı sıfırlarsa (`pdfSifirla`) bu otomatik pasif
 *   kendiliğinden kalkar; yöneticinin elle verdiği pasif (`pasifNedeni: 'yonetici'` ya da nedeni olmayan eski kayıt) kalır.
 * - Her başarılı çıktı üretilen raporlar kütüğüne yazılır (bkz. _raporlarCore.ts).
 * - Silinen test kullanıcısının adı YENİDEN KULLANILAMAZ (`silinenler` mezar taşı listesi): raporlar kütüğü ve kaza dosyaları
 *   kullanıcı adıyla ad alanına ayrıldığından, aynı adla açılan yeni hesap eski kayıtları okuyabilirdi. Kayıtlar denetim
 *   (uyuşmazlık) için saklanır, yönetici `GET /api/raporlar?user=` ile görür. Mezar taşı olmadan silinmiş eski hesaplar için
 *   de ekleme sırasında raporlar / dosyalar deposunda o ada ait dizin varsa ad reddedilir (`handleUsers` depoları alırsa).
 */
import { bearer, issueToken, json, tokenPayload, verifyToken } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { adAlani, type CasesKV } from './_casesCore.ts'
import { tutanakMi } from '../../src/lib/raporTuru.ts'
import { bagAdi, bagOku, type MahkemeBagi } from '../../src/lib/mahkemeAdi.ts'
import { KOPYA_SINIRI, raporHazirla, raporKaydet, type RaporKaydi } from './_raporlarCore.ts'

/** 'bilirkisi' tam kullanıcı · 'personel' veri girer + analiz eder, rapor çıktısı alamaz · 'veri-girisi' yalnız veri girer, ekleri yükler
 *  ve dosyayı bir bilirkişiye atar (analiz / rapor sayfaları kapalı, çıktı alamaz; bkz. _atamaCore.ts) ·
 *  'hakim' yalnız bağlı olduğu mahkemeye sunulan raporları okur ve ek rapor ister (_mahkemeCore.ts; öteki uçlar kapalı). */
export type KullaniciRolu = 'bilirkisi' | 'personel' | 'veri-girisi' | 'hakim'
/** Rapor çıktısı (PDF / DOCX) alamayan roller; yalnız kaza tutanağının çıktısını alabilirler (tutanakKopyasiMi) */
export const CIKTI_ALAMAZ: readonly KullaniciRolu[] = ['personel', 'veri-girisi']
/**
 * Gönderilen dosya kopyası kaza tutanağı mı? Kopyasız istek tutanak sayılmaz. Belge istemcide dizildiğinden sunucu basılan sayfayı göremez;
 * dayanak, kütükte dondurulan kopyadır (denetimde görülür).
 */
export const tutanakKopyasiMi = (v: unknown): boolean => {
  const c = v as { dosya?: unknown; rapor?: { tutanak?: unknown } } | null
  return !!c && typeof c === 'object' && !!c.dosya && c.rapor?.tutanak === true && tutanakMi(c as Parameters<typeof tutanakMi>[0])
}
export type PasifNedeni = 'pdf-siniri' | 'yonetici'
export interface TestUser {
  username: string; salt: string; hash: string; createdAt: string; createdBy: string; note?: string; lastLoginAt?: string
  /** Son geçerli gün (YYYY-MM-DD, dahil). Yoksa süresiz. */
  bitis?: string
  /** En çok rapor çıktısı (PDF + DOCX). Yoksa sınırsız. */
  pdfSiniri?: number
  pasif?: boolean
  /** Pasifin nedeni: 'pdf-siniri' (son rapor hakkı kullanılınca otomatik) · 'yonetici' (elle). Yoksa elle sayılır. */
  pasifNedeni?: PasifNedeni
  /** Pasife alındığı an (ISO). */
  pasifTarihi?: string
  /** Yoksa 'bilirkisi'. */
  rol?: KullaniciRolu
  /** Yalnız 'hakim' rolünde: bağlı olduğu mahkeme (zorunlu) */
  mahkeme?: MahkemeBagi
}
export interface Stat { pdfCount: number; lastPdfAt?: string; docxCount?: number }
/** Bir giriş kaydı. MAC adresi tarayıcıdan alınamaz; cihaz, tarayıcıda saklanan rastgele cihaz kimliğiyle ayırt edilir. */
export interface Giris { at: string; ip: string | null; konum: string | null; cihaz: string; tarayici: string; cihazId: string | null }
/** Silinmiş test kullanıcısı (adı yeniden kullanılamaz; kayıtları denetim için saklanır). */
export interface Silinen { username: string; silindi: string; by: string }
interface Doc { users: TestUser[]; stats: Record<string, Stat>; girisler: Record<string, Giris[]>; silinenler: Silinen[] }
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

const ROLLER: readonly KullaniciRolu[] = ['bilirkisi', 'personel', 'veri-girisi', 'hakim']
const TARIH = /^\d{4}-\d{2}-\d{2}$/
const GUN = 86_400_000
/** `bitis` gününün sonu (Türkiye saati, UTC+3). */
const bitisAni = (bitis: string) => Date.parse(`${bitis}T23:59:59.999+03:00`)
/** Kalan gün (bugün son gün ise 1); süresizse null, dolduysa 0. */
export function kalanGun(u: Pick<TestUser, 'bitis'>, simdi = Date.now()): number | null {
  if (!u.bitis) return null
  return Math.max(0, Math.ceil((bitisAni(u.bitis) - simdi) / GUN))
}
/** Kullanılan rapor çıktısı (PDF + DOCX). */
const kullanilan = (st?: Stat) => (st?.pdfCount ?? 0) + (st?.docxCount ?? 0)
/** Kalan rapor hakkı; sınırsızsa null. */
export function kalanPdf(u: Pick<TestUser, 'pdfSiniri'> | undefined, st?: Stat): number | null {
  return typeof u?.pdfSiniri === 'number' ? Math.max(0, u.pdfSiniri - kullanilan(st)) : null
}
/** Son rapor hakkı kullanılınca hesabın kapanma iletisi. */
export const pdfSiniriIletisi = (kullanilanSayi: number, sinir: number) => `Rapor hakkınız doldu (${kullanilanSayi}/${sinir}). Hesabınız pasif duruma alındı. Ek hak için yöneticiyle iletişime geçin.`
/** Hesap kullanılabilir mi? Değilse Türkçe gerekçe. `st` verilirse PDF sınırı iletisi gerçek kullanımı gösterir. */
export function hesapEngeli(u: TestUser, simdi = Date.now(), st?: Stat): string | null {
  if (u.pasif && u.pasifNedeni === 'pdf-siniri') { const n = u.pdfSiniri ?? 0; return pdfSiniriIletisi(st ? kullanilan(st) : n, n) }
  if (u.pasif) return 'Hesap pasif. Yöneticiyle görüşün.'
  if (u.bitis && simdi > bitisAni(u.bitis)) return 'Hesabın süresi doldu. Yöneticiyle görüşün.'
  return null
}
const engelKodu = (u: TestUser) => (u.pasif ? (u.pasifNedeni === 'pdf-siniri' ? 'pdf-siniri' : 'pasif') : 'suresi-doldu')
/** Otomatik (PDF sınırı) pasifi, hak yeniden açıldıysa kaldırır. Elle verilen pasife dokunmaz. */
function otomatikPasifiKaldir(u: TestUser, st?: Stat) {
  if (!u.pasif || u.pasifNedeni !== 'pdf-siniri') return
  const kalan = kalanPdf(u, st)
  if (kalan === null || kalan > 0) { delete u.pasif; delete u.pasifNedeni; delete u.pasifTarihi }
}

/** Yönetici gövdesindeki sınır alanlarını uygular; `null`/'' sınırı kaldırır. Hata → Türkçe ileti. */
function sinirlariUygula(u: TestUser, b: Record<string, unknown>): string | null {
  if (b.bitis !== undefined) {
    if (b.bitis === null || b.bitis === '') delete u.bitis
    else if (typeof b.bitis === 'string' && TARIH.test(b.bitis) && !Number.isNaN(bitisAni(b.bitis))) u.bitis = b.bitis
    else return 'Geçerlilik tarihi YYYY-AA-GG biçiminde olmalı.'
  }
  if (b.pdfSiniri !== undefined) {
    if (b.pdfSiniri === null || b.pdfSiniri === '') delete u.pdfSiniri
    else { const n = Number(b.pdfSiniri); if (!Number.isInteger(n) || n < 0 || n > 100_000) return 'PDF sınırı 0 ya da pozitif tam sayı olmalı.'; u.pdfSiniri = n }
  }
  if (b.pasif !== undefined) {
    if (b.pasif === true) { if (!u.pasif) { u.pasif = true; u.pasifNedeni = 'yonetici'; u.pasifTarihi = new Date().toISOString() } } // zaten pasifse nedeni korunur
    else { delete u.pasif; delete u.pasifNedeni; delete u.pasifTarihi }
  }
  if (b.rol !== undefined) {
    if (!ROLLER.includes(b.rol as KullaniciRolu)) return 'Rol "bilirkisi", "personel", "veri-girisi" ya da "hakim" olmalı.'
    u.rol = b.rol as KullaniciRolu
  }
  if (u.rol !== 'hakim') delete u.mahkeme
  else {
    if (b.mahkeme !== undefined) { const m = bagOku(b.mahkeme); if (m) u.mahkeme = m; else return 'Hakim / hakime hesabı için mahkemenin ilini ve adını seçin (no yalnız pozitif tam sayı olabilir).' }
    if (!u.mahkeme) return 'Hakim / hakime hesabı bir mahkemeye bağlanmalı.'
  }
  if (b.note !== undefined) { const n = String(b.note ?? '').trim().slice(0, 200); if (n) u.note = n; else delete u.note }
  return null
}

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
  return { users: d?.users ?? [], stats: d?.stats ?? {}, girisler: d?.girisler ?? {}, silinenler: Array.isArray(d?.silinenler) ? d.silinenler : [] }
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
/** Yönetici sırrıyla imzalı, rolü 'admin' olan token → yönetici adı; değilse null. Diğer çekirdekler de kullanır (_raporlarCore). */
export async function yonetici(req: Request, s: Secrets) {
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
  const engel = hesapEngeli(u, Date.now(), doc.stats[uname])
  if (engel) return json({ error: engel, kod: engelKodu(u) }, 401)
  u.lastLoginAt = new Date().toISOString()
  girisKaydet(doc, uname, req, ist, cihazId)
  await kv.set('doc', doc)
  const rol = u.rol ?? 'bilirkisi'
  const token = await issueToken(s.user, 12 * 60 * 60 * 1000, { sub: 'kullanici', role: 'kullanici', username: uname, test: true, rol })
  return json({ token, role: 'kullanici', username: uname, test: true, rol, ...(rol === 'hakim' ? { mahkeme: bagAdi(u.mahkeme) } : {}), kalanPdf: kalanPdf(u, doc.stats[uname]), pdfSiniri: u.pdfSiniri ?? null, bitis: u.bitis ?? null, expiresIn: 43200 })
}

/**
 * GET /api/auth-me — oturum hâlâ geçerli mi (silinen / pasif / süresi dolmuş test kullanıcısı → 401).
 * Yanıt güncel sınırları da taşır: `rol`, `kalanPdf` (null = sınırsız), `pdfSiniri`, `pdfCount`, `bitis`, `kalanGun`.
 */
export async function handleMe(req: Request, kv: KV, s: Secrets): Promise<Response> {
  const o = await oturum(req, s)
  if (!o) return json({ error: 'Yetkisiz' }, 401)
  const doc = await oku(kv)
  if (!o.test) return json({ ok: true, username: o.username, role: o.role, test: false, rol: 'bilirkisi', kalanPdf: null, pdfSiniri: null, pdfCount: kullanilan(doc.stats[o.username]), bitis: null, kalanGun: null })
  const u = doc.users.find((x) => x.username === o.username)
  if (!u) return json({ error: 'Kullanıcı silinmiş' }, 401)
  const st = doc.stats[o.username]
  const engel = hesapEngeli(u, Date.now(), st)
  if (engel) return json({ error: engel, kod: engelKodu(u) }, 401)
  return json({ ok: true, username: o.username, role: o.role, test: true, rol: u.rol ?? 'bilirkisi', ...(u.rol === 'hakim' ? { mahkeme: bagAdi(u.mahkeme) } : {}), kalanPdf: kalanPdf(u, st), pdfSiniri: u.pdfSiniri ?? null, pdfCount: kullanilan(st), bitis: u.bitis ?? null, kalanGun: kalanGun(u), createdAt: u.createdAt })
}

/**
 * /api/users (yalnız yönetici) — GET liste · POST ekle {username,password,note?,bitis?,pdfSiniri?,pasif?,rol?} ·
 * PATCH düzenle {username, bitis?, pdfSiniri?, pasif?, rol?, note?, yeniParola?, pdfSifirla?} · DELETE ?username=
 * `bitis` / `pdfSiniri` için null ya da '' sınırı kaldırır. GET yanıtında `silinenler` (silinmiş test kullanıcıları) da vardır.
 * DELETE adı mezar taşı listesine ekler; POST silinmiş ya da kayıtları duran bir adı 409 ile reddeder (`depolar` verilirse
 * raporlar kütüğünde / kaza dosyalarında o ada ait dizin de denetlenir — mezar taşı öncesi silinmiş hesaplar için).
 */
export async function handleUsers(req: Request, kv: KV, s: Secrets, depolar: { raporKv?: CasesKV; casesKv?: CasesKV } = {}): Promise<Response> {
  const by = await yonetici(req, s)
  if (!by) return json({ error: 'Yalnız yönetici' }, 401)
  const doc = await oku(kv)
  const satir = (username: string, rol: string, yerlesik: boolean, u?: TestUser) => ({
    username, rol, yerlesik, createdAt: u?.createdAt ?? null, createdBy: u?.createdBy ?? null, note: u?.note ?? null, lastLoginAt: u?.lastLoginAt ?? null,
    pdfCount: doc.stats[username]?.pdfCount ?? 0, lastPdfAt: doc.stats[username]?.lastPdfAt ?? null, docxCount: doc.stats[username]?.docxCount ?? 0,
    yetki: rol === 'admin' ? 'yonetici' : (u?.rol ?? 'bilirkisi'), ...(u?.mahkeme ? { mahkeme: u.mahkeme } : {}), bitis: u?.bitis ?? null, kalanGun: u ? kalanGun(u) : null,
    pdfSiniri: u?.pdfSiniri ?? null, kalanPdf: u ? kalanPdf(u, doc.stats[username]) : null, pasif: !!u?.pasif,
    pasifNedeni: u?.pasif ? (u.pasifNedeni ?? 'yonetici') : null, pasifTarihi: u?.pasif ? (u.pasifTarihi ?? null) : null,
    girisler: doc.girisler[username] ?? [],
    cihazSayisi: new Set((doc.girisler[username] ?? []).map((g) => g.cihazId ?? `${g.cihaz}|${g.tarayici}|${g.ip}`)).size,
  })
  const liste = () => json({ users: [...YERLESIK.map((n) => satir(n, ROLE[n], true)), ...doc.users.map((u) => satir(u.username, 'kullanici', false, u))], silinenler: doc.silinenler })
  if (req.method === 'GET') return liste()
  if (req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as { username?: string; password?: string } & Record<string, unknown>
    const uname = (b.username ?? '').trim().toLowerCase()
    if (!KULLANICI_ADI.test(uname)) return json({ error: 'Kullanıcı adı 3–32 karakter olmalı: küçük harf, rakam, nokta, tire, alt çizgi (Türkçe karakter yok).' }, 400)
    if ((YERLESIK as readonly string[]).includes(uname) || doc.users.some((u) => u.username === uname)) return json({ error: `"${uname}" zaten var.` }, 409)
    if (doc.silinenler.some((x) => x.username === uname) || (await kayitlariVar(uname, depolar))) return json({ error: SILINMIS_AD(uname), kod: 'silinmis-ad' }, 409)
    if (!b.password || b.password.length < 6) return json({ error: 'Parola en az 6 karakter olmalı.' }, 400)
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
    const yeni: TestUser = { username: uname, salt, hash: await ozet(b.password, salt), createdAt: new Date().toISOString(), createdBy: by }
    const hata = sinirlariUygula(yeni, { bitis: b.bitis, pdfSiniri: b.pdfSiniri, pasif: b.pasif, rol: b.rol, mahkeme: b.mahkeme, note: b.note ?? '' })
    if (hata) return json({ error: hata }, 400)
    doc.users.push(yeni)
    await kv.set('doc', doc)
    return liste()
  }
  if (req.method === 'PATCH') {
    const b = (await req.json().catch(() => ({}))) as { username?: string; yeniParola?: unknown; pdfSifirla?: unknown } & Record<string, unknown>
    const uname = (b.username ?? '').trim().toLowerCase()
    if ((YERLESIK as readonly string[]).includes(uname)) return json({ error: 'Yerleşik hesaplar düzenlenemez / sınırlanamaz.' }, 400)
    const u = doc.users.find((x) => x.username === uname)
    if (!u) return json({ error: 'Kullanıcı yok.' }, 404)
    const kopya: TestUser = { ...u }
    const hata = sinirlariUygula(kopya, { bitis: b.bitis, pdfSiniri: b.pdfSiniri, pasif: b.pasif, rol: b.rol, mahkeme: b.mahkeme, note: b.note })
    if (hata) return json({ error: hata }, 400)
    if (b.yeniParola !== undefined && b.yeniParola !== null && b.yeniParola !== '') {
      if (typeof b.yeniParola !== 'string' || b.yeniParola.length < 6) return json({ error: 'Parola en az 6 karakter olmalı.' }, 400)
      kopya.salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
      kopya.hash = await ozet(b.yeniParola, kopya.salt)
    }
    if (b.pdfSifirla === true) doc.stats[uname] = { ...doc.stats[uname], pdfCount: 0, docxCount: 0 }
    // Sınır artırıldı / kaldırıldı ya da sayaç sıfırlandı → PDF sınırından gelen otomatik pasif kalkar (elle pasif kalır)
    otomatikPasifiKaldir(kopya, doc.stats[uname])
    doc.users = doc.users.map((x) => (x.username === uname ? kopya : x))
    await kv.set('doc', doc)
    return liste()
  }
  if (req.method === 'DELETE') {
    const uname = (new URL(req.url).searchParams.get('username') ?? '').trim().toLowerCase()
    if ((YERLESIK as readonly string[]).includes(uname)) return json({ error: 'Yerleşik hesaplar silinemez.' }, 400)
    if (!doc.users.some((u) => u.username === uname)) return json({ error: 'Kullanıcı yok.' }, 404)
    doc.users = doc.users.filter((u) => u.username !== uname)
    delete doc.girisler[uname]
    // Ad yeniden kullanılamaz: kaza dosyaları ve raporlar kütüğü bu adla ad alanına ayrılı; kayıtlar denetim için kalır
    if (!doc.silinenler.some((x) => x.username === uname)) doc.silinenler.push({ username: uname, silindi: new Date().toISOString(), by })
    await kv.set('doc', doc)
    return liste()
  }
  return json({ error: 'Desteklenmeyen yöntem' }, 405)
}

/**
 * POST /api/usage {olay:'pdf'|'docx'|'udf', caseId?, kimlik?, snapshot?} — rapor çıktısı izni + sayaç + üretilen raporlar kütüğü.
 * Test kullanıcısında önce denetlenir: pasif / süresi dolmuş → 401; rol 'personel' / 'veri-girisi' (kaza tutanağı dışında) ya da PDF sınırı dolmuş → 403 (sayaç artmaz).
 * Son hak kullanıldığında çıktı verilir (200) ve hesap otomatik pasif olur: yanıtta `hesapPasif: true` + `mesaj`.
 * `raporKv` verilirse başarılı çıktı kütüğe yazılır (yanıtta `kayit`); kopya 2 MB'ı aşarsa 413 (sayaç artmaz).
 * Yanıtta `kalanPdf` (null = sınırsız).
 */
export async function handleUsage(req: Request, kv: KV, s: Secrets, raporKv?: CasesKV): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'POST bekleniyor' }, 405)
  const o = await oturum(req, s).catch(() => null)
  if (!o) return json({ error: 'Yetkisiz' }, 401)
  const metin = await req.text().catch(() => '')
  if (enc.encode(metin).length > KOPYA_SINIRI + 64 * 1024) return json({ error: `Rapor verisi çok büyük (sınır ${KOPYA_SINIRI / 1024 / 1024} MB). Rapor hakkınızdan düşülmedi.`, kod: 'buyuk' }, 413)
  let b: Record<string, unknown> = {}
  try { const p = JSON.parse(metin) as unknown; if (p && typeof p === 'object') b = p as Record<string, unknown> } catch { /* aşağıda */ }
  if (b.olay !== 'pdf' && b.olay !== 'docx' && b.olay !== 'udf') return json({ error: 'Bilinmeyen olay' }, 400)
  const olay = b.olay
  const doc = await oku(kv)
  const u = o.test ? doc.users.find((x) => x.username === o.username) : undefined
  if (o.test && !u) return json({ error: 'Kullanıcı silinmiş' }, 401)
  if (u) {
    const engel = hesapEngeli(u, Date.now(), doc.stats[o.username])
    if (engel) return json({ error: engel, kod: engelKodu(u) }, 401)
    const rol = u.rol ?? 'bilirkisi'
    if (rol === 'hakim') return json({ error: 'Hakim / hakime hesabı rapor üretmez; sunulan raporun suretini alır.', kod: 'hakim' }, 403)
    if (CIKTI_ALAMAZ.includes(rol) && !(raporKv && tutanakKopyasiMi(b.snapshot))) return json({ error: rol === 'veri-girisi' ? 'Trafik memuru yalnız kaza tutanağının çıktısını alabilir; rapor için dosyayı bir bilirkişiye atayın.' : 'Personel rolü yalnız kaza tutanağının çıktısını alabilir; raporu yazdıramaz / dışa aktaramaz.', kod: rol, kalanPdf: 0 }, 403)
    if (kalanPdf(u, doc.stats[o.username]) === 0) return json({ error: `PDF sınırına ulaşıldı (${u.pdfSiniri} rapor). Yöneticiyle görüşün.`, kod: 'sinir', kalanPdf: 0 }, 403)
  }
  // Kopya hak düşülmeden önce doğrulanır (çok büyükse reddedilir, sayaç artmaz)
  const hz = raporKv ? await raporHazirla(b) : null
  if (hz && !hz.ok) return json({ error: hz.error, kod: hz.status === 413 ? 'buyuk' : 'gecersiz' }, hz.status)
  const simdi = new Date()
  const st = doc.stats[o.username] ?? { pdfCount: 0 }
  doc.stats[o.username] = olay === 'pdf'
    ? { ...st, pdfCount: st.pdfCount + 1, lastPdfAt: simdi.toISOString() }
    : { ...st, docxCount: (st.docxCount ?? 0) + 1 } // DOCX ve UDF (düzenlenebilir çıktılar) aynı sayaçta; ikisi de PDF hakkından düşer
  const yeni = doc.stats[o.username]
  // Son hak kullanıldı → bu çıktı verilir, hesap hemen pasif olur
  let hesapPasif = false
  if (u && typeof u.pdfSiniri === 'number' && kalanPdf(u, yeni) === 0) {
    u.pasif = true; u.pasifNedeni = 'pdf-siniri'; u.pasifTarihi = simdi.toISOString()
    hesapPasif = true
  }
  await kv.set('doc', doc)
  let kayit: Pick<RaporKaydi, 'id' | 'no' | 'hash' | 'kopya'> | null = null
  if (raporKv && hz?.ok) {
    try { const r = await raporKaydet(raporKv, o.username, olay, hz.h, simdi); kayit = { id: r.id, no: r.no, hash: r.hash, kopya: r.kopya } } catch { /* kütük yazılamazsa çıktı yine verilir */ }
  }
  return json({
    ok: true, pdfCount: yeni.pdfCount, docxCount: yeni.docxCount ?? 0, kalanPdf: kalanPdf(u, yeni), kayit,
    ...(hesapPasif && u ? { hesapPasif: true, mesaj: pdfSiniriIletisi(kullanilan(yeni), u.pdfSiniri!) } : {}),
  })
}

const SILINMIS_AD = (u: string) => `"${u}" adı daha önce silinmiş bir hesaba ait. O hesabın rapor kayıtları denetim için saklandığından ad yeniden kullanılamaz; başka bir kullanıcı adı seçin.`
/** Bu ada ait raporlar kütüğü ya da kaza dosyası dizini duruyor mu (mezar taşı öncesi silinmiş hesaplar)? */
async function kayitlariVar(uname: string, d: { raporKv?: CasesKV; casesKv?: CasesKV }): Promise<boolean> {
  const u = adAlani(uname)
  for (const kv of [d.raporKv, d.casesKv]) {
    if (!kv) continue
    try { if (await kv.get(`u/${u}/index`)) return true } catch { /* depo okunamadı: ad yine eklenebilir */ }
  }
  return false
}

/** Geçerli oturum + silinmiş test kullanıcısı denetimi (kullanıcı deposu verilirse). Diğer çekirdekler için (_casesCore).
 *  Test kullanıcısında `rol` da döner. Hakim / hakime hesabı yalnız `hakim: true` diyen uçta geçerlidir: dosya, ek, atama, rapor kütüğü ve
 *  istatistik uçları ona kendiliğinden kapalıdır. */
export async function aktifOturum(req: Request, s: Secrets, usersKv?: KV, izin: { hakim?: boolean } = {}): Promise<{ username: string; role: string; test?: boolean; rol?: KullaniciRolu; mahkeme?: string } | null> {
  // Bozuk biçimli token (base64 değil) verifyToken'da istisna atar → yetkisiz say
  const o = await oturum(req, s).catch(() => null)
  if (!o) return null
  if (o.test && usersKv) {
    const u = (await oku(usersKv)).users.find((x) => x.username === o.username)
    if (!u || hesapEngeli(u)) return null // silinmiş, pasif ya da süresi dolmuş test kullanıcısı
    if (u.rol === 'hakim') return izin.hakim ? { ...o, rol: 'hakim', mahkeme: bagAdi(u.mahkeme) } : null
    return { ...o, rol: u.rol ?? 'bilirkisi' }
  }
  return o
}
