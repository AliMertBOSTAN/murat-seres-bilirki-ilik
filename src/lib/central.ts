/** Merkezi Ayarlar (Netlify Functions + Blobs) istemcisi. Çevrimdışı/yerel geliştirmede nazikçe düşer. */
import type { Settings } from '@/store/settingsStore'
import type { RaporIstegi, RaporIzniSonucu } from '@/lib/raporKayitlari'
import type { MahkemeBagi } from '@/lib/mahkemeAdi'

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
export interface LoginResult { token: string; role: UserRole; username: string; rol?: KullaniciRolu; kalanPdf?: number | null; pdfSiniri?: number | null; test?: boolean; /** Hakim / hakime hesabının mahkemesi */ mahkeme?: string }

/** Çevrimdışı demo hesapları (Netlify Function erişilemezse). README › "Giriş ve roller". */
export const DEMO_USERS: readonly { username: string; password: string; role: UserRole }[] = [
  { username: 'admin', password: 'seres', role: 'admin' },
  { username: 'bilirkisi', password: 'seres123', role: 'kullanici' },
]

/** Önce `POST /api/auth-login`; Function yoksa (ağ hatası, 404, JSON olmayan yanıt) DEMO_USERS ile çevrimdışı doğrulama. 401 ise fallback yapılmaz. */
export async function loginRequest(username: string, password: string): Promise<LoginResult | null> {
  const uname = username.trim().toLowerCase()
  sonGirisHatasi = null
  try {
    const r = await fetch(`${base}/auth-login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: uname, password, cihazId: cihazKimligi() }) })
    const isJson = (r.headers.get('content-type') ?? '').includes('application/json')
    if (r.status === 401 && isJson) { sonGirisHatasi = ((await r.json().catch(() => ({}))) as { error?: string }).error ?? null; return null }
    if (r.ok && isJson) {
      const j = (await r.json()) as Partial<LoginResult>
      if (j.token && j.role && j.username) return { token: j.token, role: j.role, username: j.username, rol: j.rol, kalanPdf: j.kalanPdf, pdfSiniri: j.pdfSiniri, test: j.test, mahkeme: j.mahkeme }
    }
  } catch { /* function yok (yerel statik önizleme) */ }
  const demo = DEMO_USERS.find((u) => u.username === uname && u.password === password)
  return demo ? { token: `local.${demo.role}.${Date.now()}`, role: demo.role, username: demo.username } : null
}

/* ---------------- Test kullanıcıları ve kullanım sayacı ---------------- */
/** Bu tarayıcının kalıcı, rastgele cihaz kimliği (MAC adresi tarayıcıdan okunamaz; cihazlar bununla ayırt edilir). */
export function cihazKimligi(): string | undefined {
  try {
    let id = localStorage.getItem('seres-cihaz')
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('seres-cihaz', id) }
    return id
  } catch { return undefined }
}
export interface GirisKaydi { at: string; ip: string | null; konum: string | null; cihaz: string; tarayici: string; cihazId: string | null }
export interface KullaniciSatiri { username: string; rol: UserRole; yerlesik: boolean; createdAt: string | null; createdBy: string | null; note: string | null; lastLoginAt: string | null; pdfCount: number; lastPdfAt: string | null; girisler?: GirisKaydi[]; cihazSayisi?: number
  /** Sınırlar (eski sunucuda yok): yetki, son geçerli gün, kalan gün, PDF sınırı / kalan, pasif, DOCX sayısı */
  yetki?: 'yonetici' | KullaniciRolu; mahkeme?: MahkemeBagi; bitis?: string | null; kalanGun?: number | null; pdfSiniri?: number | null; kalanPdf?: number | null; pasif?: boolean; docxCount?: number
  /** Pasifin nedeni: 'pdf-siniri' (son rapor hakkı kullanılınca otomatik) · 'yonetici' (elle); pasif değilse null */
  pasifNedeni?: 'pdf-siniri' | 'yonetici' | null; pasifTarihi?: string | null }
/** Silinmiş test kullanıcısı: adı yeniden kullanılamaz, rapor kayıtları denetim için saklanır. */
export interface SilinenKullanici { username: string; silindi: string; by: string }
export type KullaniciYaniti = { ok: true; users: KullaniciSatiri[]; silinenler: SilinenKullanici[] } | { ok: false; message: string; cevrimdisi?: boolean }

async function kullaniciIstegi(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', token: string, body?: unknown, query = ''): Promise<KullaniciYaniti> {
  try {
    const r = await fetch(`${base}/users${query}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
    const isJson = (r.headers.get('content-type') ?? '').includes('application/json')
    if (!isJson) return { ok: false, cevrimdisi: true, message: 'Kullanıcı deposu bu ortamda yok (statik önizleme). `npm run dev`, `netlify dev` ya da Netlify üzerinde çalıştırın.' }
    const j = (await r.json()) as { users?: KullaniciSatiri[]; silinenler?: SilinenKullanici[]; error?: string }
    if (r.ok && j.users) return { ok: true, users: j.users, silinenler: j.silinenler ?? [] }
    return { ok: false, message: r.status === 401 ? `${j.error ?? 'Yetkisiz'} — yönetici olarak yeniden giriş yapın.` : (j.error ?? `HTTP ${r.status}`) }
  } catch { return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı.' } }
}
export const kullanicilariGetir = (token: string) => kullaniciIstegi('GET', token)
export const kullaniciEkle = (token: string, username: string, password: string, note?: string) => kullaniciIstegi('POST', token, { username, password, note })
export const kullaniciSil = (token: string, username: string) => kullaniciIstegi('DELETE', token, undefined, `?username=${encodeURIComponent(username)}`)

/** PDF / yazdırma sayacı (sunucu yoksa sessizce geçer). */
export async function pdfSayaci(token: string): Promise<void> {
  try { await fetch(`${base}/usage`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ olay: 'pdf' }), keepalive: true }) } catch { /* çevrimdışı */ }
}

/** Oturum geçerli mi? `false` yalnız sunucu açıkça reddederse (silinen test kullanıcısı / süresi dolmuş token). */
export async function oturumGecerli(token: string): Promise<boolean> {
  if (token.startsWith('local.')) return true
  try {
    const r = await fetch(`${base}/auth-me`, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' })
    const isJson = (r.headers.get('content-type') ?? '').includes('application/json')
    return !(r.status === 401 && isJson)
  } catch { return true }
}

/* ---------------- Test kullanıcısı sınırları: süre, PDF sınırı, pasif, rol ---------------- */
/** 'bilirkisi': tam kullanıcı · 'personel': veri girer + analiz eder, raporu yazdıramaz / dışa aktaramaz ·
 *  'veri-girisi': yalnız veri girişi ve ekler; dosyayı bir bilirkişiye atar (analiz / rapor sayfaları kapalı; bkz. lib/yetki, lib/atama). */
/** 'hakim': yalnız bağlı olduğu mahkemeye sunulan raporları okur (lib/mahkemeEkrani) */
export type KullaniciRolu = 'bilirkisi' | 'personel' | 'veri-girisi' | 'hakim'
/** Yönetici düzenlemesi: `bitis` / `pdfSiniri` için null sınırı kaldırır. */
export interface KullaniciSinirlari { bitis?: string | null; pdfSiniri?: number | null; pasif?: boolean; rol?: KullaniciRolu; mahkeme?: MahkemeBagi; note?: string }
/** Son reddedilen girişin sunucu gerekçesi (ör. "Hesap pasif", "Hesabın süresi doldu"). */
export let sonGirisHatasi: string | null = null
export const kullaniciEkleSinirli = (token: string, username: string, password: string, s: KullaniciSinirlari) => kullaniciIstegi('POST', token, { username, password, ...s })
export const kullaniciDuzenle = (token: string, username: string, d: KullaniciSinirlari & { yeniParola?: string; pdfSifirla?: boolean }) => kullaniciIstegi('PATCH', token, { username, ...d })

/** `pdfCount`: kullanılan rapor çıktısı (PDF + DOCX); `test`: yönetici panelinden tanımlanan test kullanıcısı mı */
export interface OturumBilgisi { rol: KullaniciRolu; kalanPdf: number | null; pdfSiniri: number | null; bitis: string | null; kalanGun: number | null; pdfCount?: number | null; test?: boolean; mahkeme?: string }
/** `auth-me`: `{gecerli:false, hata}` yalnız sunucu açıkça reddederse; sunucu yoksa `{gecerli:true}` (bilgi yok). */
export async function oturumBilgisi(token: string): Promise<{ gecerli: boolean; hata?: string; bilgi?: OturumBilgisi }> {
  if (token.startsWith('local.')) return { gecerli: true }
  try {
    const r = await fetch(`${base}/auth-me`, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { gecerli: true }
    const j = (await r.json()) as Partial<OturumBilgisi> & { error?: string }
    if (r.status === 401) return { gecerli: false, hata: j.error }
    if (!r.ok) return { gecerli: true }
    return { gecerli: true, bilgi: { rol: j.rol ?? 'bilirkisi', kalanPdf: j.kalanPdf ?? null, pdfSiniri: j.pdfSiniri ?? null, bitis: j.bitis ?? null, kalanGun: j.kalanGun ?? null, pdfCount: j.pdfCount ?? null, test: j.test, mahkeme: j.mahkeme } }
  } catch { return { gecerli: true } }
}

/**
 * Rapor çıktısı izni + sayaç + üretilen raporlar kütüğü (`POST /api/usage`).
 * `rapor` verilirse dosyanın o anki kopyası gönderilir; sunucu SHA-256 özetini hesaplar, kopyayı dondurur (Hesabım › Raporlarım).
 * Sunucu reddederse (personel / PDF sınırı / pasif / süre / kopya çok büyük) `{izin:false, mesaj}`.
 * Son hak kullanıldıysa izin verilir ve `hesapPasif: true` + `mesaj` döner (hesap pasif oldu; oturum bu sayfadan sonra kapanır).
 * Sunucu yoksa (statik önizleme / çevrimdışı) izin verilir — `kesin` (test kullanıcısı, personel) değilse: o zaman sunucu
 * onayı olmadan çıktı YOK (istek engellenerek ücretsiz çıktı alınamasın).
 */
export async function raporIzni(token: string, olay: 'pdf' | 'docx' | 'udf', rapor?: RaporIstegi, kesin = false): Promise<RaporIzniSonucu> {
  const red: RaporIzniSonucu = { izin: false, mesaj: 'Rapor çıktısı için sunucu onayı alınamadı. Bağlantınızı denetleyip yeniden deneyin; rapor hakkınızdan düşülmedi.' }
  if (token.startsWith('local.')) return kesin ? red : { izin: true }
  try {
    const r = await fetch(`${base}/usage`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ olay, ...(rapor ?? {}) }), cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return kesin ? red : { izin: true }
    const j = (await r.json()) as { error?: string; kalanPdf?: number | null; hesapPasif?: boolean; mesaj?: string; kayit?: RaporIzniSonucu['kayit'] }
    if (r.ok) return { izin: true, kalanPdf: j.kalanPdf ?? null, kayit: j.kayit ?? null, ...(j.hesapPasif ? { hesapPasif: true, mesaj: j.mesaj } : {}) }
    if (r.status === 401 || r.status === 403) return { izin: false, mesaj: j.error ?? 'Rapor çıktısı alma yetkiniz yok.', kalanPdf: j.kalanPdf ?? 0, oturumBitti: r.status === 401 }
    if (r.status === 413) return { izin: false, mesaj: j.error ?? 'Rapor verisi çok büyük.' }
    return kesin ? { ...red, mesaj: j.error ?? red.mesaj } : { izin: true }
  } catch { return kesin ? red : { izin: true } }
}
