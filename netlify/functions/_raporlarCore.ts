/**
 * Üretilen raporlar kütüğü (Netlify Blobs 'raporlar', güçlü tutarlılık; yerelde .local-data/raporlar).
 *
 * Her başarılı rapor çıktısı (`POST /api/usage` {olay:'pdf'|'docx'}) kullanıcının kütüğüne bir kayıt ekler ve
 * raporun üretildiği andaki dosya verisinin DONDURULMUŞ kopyasını saklar; rapor sonradan aynen görüntülenebilir.
 * Kayıtları sahibi okur; yönetici denetim / uyuşmazlık için `?user=` ile her kullanıcının (silinmiş olanlar dahil) kayıtlarını
 * okuyabilir. Başka hiçbir kullanıcı okuyamaz.
 *
 * Anahtarlar (kullanıcı adı `adAlani` ile güvenli biçime çevrilir):
 *   u/<kullanıcı>/index   → RaporIndex   { sira: son verilen rapor no, raporlar: RaporKaydi[] (yeniden eskiye) }
 *   u/<kullanıcı>/r/<id>  → RaporKopyasi { kayit: RaporKaydi, case: <dosya verisi (CaseData JSON)> }
 *
 * Veri biçimleri:
 *   RaporKaydi {
 *     id: string            — "R000007-3f9a1c" (kullanıcıya özel sıra no + rastgele ek; tahmin edilemez, URL güvenli)
 *     no: number            — kullanıcıya özel sıra (1, 2, …); ekranda "R-0007"
 *     tarih: string         — ISO (sunucu zamanı)
 *     olay: 'pdf' | 'docx' | 'udf' — udf: UYAP Doküman Editörü dosyası
 *     caseId: string | null — dosya kimliği (istemci `caseId`, yoksa kopyadaki `id`)
 *     dosyaAdi / dosyaNo / mahkeme: string | null — istemcinin `kimlik` alanından (yoksa kopyadan), temizlenmiş, ≤ 200 karakter
 *     hash: string | null   — SHA-256 (hex), kopyanın KANONİK JSON'u üzerinden SUNUCUDA hesaplanır (anahtarlar sıralı, undefined yok)
 *     boyut: number | null  — kanonik JSON bayt sayısı
 *     kopya: boolean        — dondurulmuş kopya saklandı mı (eski istemci kopya göndermezse false; sayaç yine işler)
 *     suretSayisi?: number  — bu kayıttan alınan SURET (yeniden baskı) sayısı; sonSuret?: string (ISO)
 *   }
 *
 * İstek gövdesi (POST /api/usage; geriye uyumlu — yalnız {olay} gönderen eski istemci de sayılır):
 *   { olay: 'pdf'|'docx', caseId?: string, kimlik?: { dosyaAdi?, dosyaNo?, mahkeme? }, snapshot?: CaseData }
 *   Kopya sınırı KOPYA_SINIRI (2 MB, kanonik JSON); aşılırsa 413, hak DÜŞÜLMEZ.
 *
 * Uç nokta /api/raporlar (pasif / süresi dolmuş / silinmiş test kullanıcısı 401):
 *   GET                       → { raporlar: RaporKaydi[], toplam }      (kendi kayıtları)
 *   GET ?id=                  → { kayit: RaporKaydi, case }             (başkasının ya da olmayan kayıt 404)
 *   POST ?id=&islem=suret     → { ok, kayit, suret: { sira, tarih } }   SURET (aynı raporun yeniden baskısı) izni
 *   GET ?user=  · GET ?user=&id=  · POST ?user=&id=&islem=suret        (YALNIZ yönetici; denetim) — başkası 403
 *
 * Kötüye kullanım kuralları (sahibi bu dosyayı ve _usersCore.ts'yi okusun):
 *   - Her canlı çıktı (`POST /api/usage`) bir hak düşer ve YENİ bir rapor no alır — içerik aynı olsa bile. Canlı çıktıda
 *     "aynı içerik ücretsiz" kuralı YOKTUR, çünkü basılan sayfa istemcide dizilir; istemci eski kopyayı gönderip başka içerik
 *     basabilirdi (özet, basılan içeriğe bağlanamaz).
 *   - Ücretsiz yeniden baskı yalnız SURET'tir: içerik sunucudaki dondurulmuş kopyadan (kayıt `id` → `hash`) gelir, dosya
 *     kimliği (`caseId`) ile ASLA eşleştirilmez; görünüm salt okunurdur, her sayfada "SURET — <rapor no> — <ilk tarih>" yazar,
 *     DOCX (düzenlenebilir) verilmez. Hak düşmez; sayısı kayda işlenir. Personel ve veri girişi rolleri yalnız kaza tutanağının
 *     çıktısını ve suretini alır; ötekiler 403.
 *   - Dosya kilidi yok: dosya düzeltilebilir, ama düzeltilmiş içerikle her çıktı yeni, ücretli rapordur (yukarıdaki kural).
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { adAlani, type CasesKV } from './_casesCore.ts'
import { aktifOturum, CIKTI_ALAMAZ, tutanakKopyasiMi, yonetici, type Secrets } from './_usersCore.ts'

export const KOPYA_SINIRI = 2 * 1024 * 1024
/** Dizinde tutulan en çok kayıt (kopyalar ayrı anahtarlarda kalır). */
export const DIZIN_SINIRI = 5000
const METIN_SINIRI = 200

export type RaporOlayi = 'pdf' | 'docx' | 'udf'
export interface RaporKimlik { dosyaAdi: string | null; dosyaNo: string | null; mahkeme: string | null }
export interface RaporKaydi extends RaporKimlik { id: string; no: number; tarih: string; olay: RaporOlayi; caseId: string | null; hash: string | null; boyut: number | null; kopya: boolean; suretSayisi?: number; sonSuret?: string }
export interface RaporIndex { sira: number; raporlar: RaporKaydi[] }
export interface RaporKopyasi { kayit: RaporKaydi; case: unknown }

const ID = /^R\d{6}-[0-9a-f]{6}$/
const CASE_ID = /^[A-Za-z0-9][\w.-]{0,79}$/
const k = { index: (u: string) => `u/${u}/index`, kopya: (u: string, id: string) => `u/${u}/r/${id}` }
const enc = new TextEncoder()
const bayt = (s: string) => enc.encode(s).length

/** Anahtarları sıralı, `undefined` / işlev içermeyen kararlı JSON (özet için). */
export function kanonikJson(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null)
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined || typeof x === 'function' ? 'null' : kanonikJson(x))).join(',')}]`
  const o = v as Record<string, unknown>
  return `{${Object.keys(o).filter((key) => o[key] !== undefined && typeof o[key] !== 'function').sort().map((key) => `${JSON.stringify(key)}:${kanonikJson(o[key])}`).join(',')}}`
}
export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s))
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
/** Kontrol karakterlerini atar, boşlukları sadeleştirir, kısaltır; boşsa null. */
export function metinTemizle(v: unknown): string | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null
  // eslint-disable-next-line no-control-regex
  const s = String(v).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, METIN_SINIRI)
  return s || null
}

/** Usage gövdesinden kayda hazır bilgi. Kopya sınırı aşılırsa hata (hak düşülmeden reddedilir). */
export type RaporHazirligi = { caseId: string | null; kimlik: RaporKimlik; kopya: unknown | null; hash: string | null; boyut: number | null }
export async function raporHazirla(b: Record<string, unknown>): Promise<{ ok: true; h: RaporHazirligi } | { ok: false; status: number; error: string }> {
  const snap = b.snapshot
  let kopya: unknown | null = null, hash: string | null = null, boyut: number | null = null
  if (snap !== undefined && snap !== null) {
    if (typeof snap !== 'object' || Array.isArray(snap)) return { ok: false, status: 400, error: 'Rapor verisi (snapshot) geçersiz.' }
    const kj = kanonikJson(snap)
    boyut = bayt(kj)
    if (boyut > KOPYA_SINIRI) return { ok: false, status: 413, error: `Rapor verisi çok büyük (${(boyut / 1024 / 1024).toFixed(1)} MB; sınır ${KOPYA_SINIRI / 1024 / 1024} MB). Rapor hakkınızdan düşülmedi. Dosyadaki çok uzun metinleri kısaltıp yeniden deneyin ya da yöneticiyle görüşün.` }
    hash = await sha256Hex(kj)
    kopya = JSON.parse(kj)
  }
  const s = (kopya ?? {}) as { id?: unknown; title?: unknown; dosya?: { dosyaNo?: unknown; mahkemeIli?: unknown; mahkemeNo?: unknown; mahkemeAdi?: unknown } }
  const ki = (b.kimlik && typeof b.kimlik === 'object' ? b.kimlik : {}) as Record<string, unknown>
  const cid = typeof b.caseId === 'string' && CASE_ID.test(b.caseId) ? b.caseId : typeof s.id === 'string' && CASE_ID.test(s.id) ? s.id : null
  const kimlik: RaporKimlik = {
    dosyaAdi: metinTemizle(ki.dosyaAdi) ?? metinTemizle(s.title),
    dosyaNo: metinTemizle(ki.dosyaNo) ?? metinTemizle(s.dosya?.dosyaNo),
    mahkeme: metinTemizle(ki.mahkeme) ?? metinTemizle([typeof s.dosya?.mahkemeIli === 'string' ? s.dosya.mahkemeIli.toLocaleUpperCase('tr-TR') : '', s.dosya?.mahkemeNo, s.dosya?.mahkemeAdi].filter((x) => typeof x === 'string' && x).join(' ')),
  }
  return { ok: true, h: { caseId: cid, kimlik, kopya, hash, boyut } }
}

async function indexOku(kv: KV, u: string): Promise<RaporIndex> {
  const d = (await kv.get(k.index(u))) as Partial<RaporIndex> | null
  return { sira: typeof d?.sira === 'number' ? d.sira : 0, raporlar: Array.isArray(d?.raporlar) ? d.raporlar : [] }
}

/** Başarılı çıktıyı kullanıcının kütüğüne yazar (dizin + dondurulmuş kopya). */
export async function raporKaydet(kv: CasesKV, username: string, olay: RaporOlayi, h: RaporHazirligi, simdi = new Date()): Promise<RaporKaydi> {
  const u = adAlani(username)
  const idx = await indexOku(kv, u)
  const no = idx.sira + 1
  const ek = [...crypto.getRandomValues(new Uint8Array(3))].map((x) => x.toString(16).padStart(2, '0')).join('')
  const kayit: RaporKaydi = { id: `R${String(no).padStart(6, '0')}-${ek}`, no, tarih: simdi.toISOString(), olay, caseId: h.caseId, ...h.kimlik, hash: h.hash, boyut: h.boyut, kopya: h.kopya !== null }
  if (h.kopya !== null) await kv.set(k.kopya(u, kayit.id), { kayit, case: h.kopya } satisfies RaporKopyasi)
  await kv.set(k.index(u), { sira: no, raporlar: [kayit, ...idx.raporlar].slice(0, DIZIN_SINIRI) } satisfies RaporIndex)
  return kayit
}

const KULLANICI = /^[a-z0-9][a-z0-9._-]{0,63}$/

/** SURET: dondurulmuş kopyanın yeniden baskı izni — hak düşmez, sayısı kayda (kopya + dizin) işlenir. */
async function suretVer(kv: CasesKV, u: string, id: string, simdi = new Date()): Promise<Response> {
  const r = (await kv.get(k.kopya(u, id))) as RaporKopyasi | null
  if (!r) return json({ error: 'Rapor kaydı bulunamadı (suret yalnız dondurulmuş kopyası olan rapordan alınır).' }, 404)
  const tarih = simdi.toISOString()
  const kayit: RaporKaydi = { ...r.kayit, suretSayisi: (r.kayit.suretSayisi ?? 0) + 1, sonSuret: tarih }
  await kv.set(k.kopya(u, id), { kayit, case: r.case } satisfies RaporKopyasi)
  const idx = await indexOku(kv, u)
  const i = idx.raporlar.findIndex((x) => x.id === id)
  if (i >= 0) { idx.raporlar[i] = { ...idx.raporlar[i], suretSayisi: kayit.suretSayisi, sonSuret: tarih }; await kv.set(k.index(u), idx) }
  return json({ ok: true, kayit, suret: { sira: kayit.suretSayisi, tarih } })
}

/**
 * /api/raporlar — GET liste · GET ?id= dondurulmuş kopya · POST ?id=&islem=suret yeniden baskı (SURET) izni.
 * `?user=` yalnız yönetici içindir (denetim): o kullanıcının — silinmiş olsa da — kayıtları.
 */
export async function handleRaporlar(req: Request, kv: CasesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  const q = new URL(req.url).searchParams
  const hedef = q.get('user')
  let u: string, yalnizTutanak = false
  if (hedef !== null) {
    if (!(await yonetici(req, s))) return json({ error: 'Başka kullanıcının rapor kayıtlarını yalnız yönetici görebilir.' }, 403)
    const ad = hedef.trim().toLowerCase()
    if (!KULLANICI.test(ad)) return json({ error: 'Geçersiz kullanıcı adı' }, 400)
    u = adAlani(ad)
  } else {
    const o = await aktifOturum(req, s, usersKv)
    if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
    yalnizTutanak = !!o.rol && CIKTI_ALAMAZ.includes(o.rol)
    u = adAlani(o.username)
  }
  const id = q.get('id')
  if (id !== null && !ID.test(id)) return json({ error: 'Geçersiz rapor kimliği' }, 400)
  if (req.method === 'POST') {
    if (q.get('islem') !== 'suret' || id === null) return json({ error: 'POST ?id=&islem=suret bekleniyor' }, 400)
    // Çıktı alamayan roller yalnız kendi kaza tutanaklarının suretini basar
    if (yalnizTutanak && !tutanakKopyasiMi(((await kv.get(k.kopya(u, id))) as RaporKopyasi | null)?.case)) return json({ error: 'Bu rol rapor yazdıramaz (suret dahil); yalnız kaza tutanağının sureti alınabilir.', kod: 'rol' }, 403)
    return suretVer(kv, u, id)
  }
  if (req.method !== 'GET') return json({ error: 'GET ya da POST bekleniyor' }, 405)
  if (id === null) {
    const idx = await indexOku(kv, u)
    return json({ raporlar: idx.raporlar, toplam: idx.raporlar.length })
  }
  const r = (await kv.get(k.kopya(u, id))) as RaporKopyasi | null
  if (!r) return json({ error: 'Rapor kaydı bulunamadı' }, 404)
  return json({ kayit: r.kayit, case: r.case })
}
