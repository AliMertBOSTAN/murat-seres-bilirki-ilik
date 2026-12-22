/**
 * Yönetici yedeği — dosya biçimi, doğrulama ve sayılar (saf; hem sunucu `_yedekCore.ts` hem istemci `src/lib/yedek.ts` kullanır).
 *
 * Yedek dosyası (.json, UTF-8):
 *   {
 *     tur: 'seres-yedek', surum: 1,
 *     olusturma: ISO tarih, olusturan: yönetici adı,
 *     eklerDahil: boolean          — ekler (fotoğraf, PDF…) dosyaya base64 olarak alındı mı
 *     ekAnahtarlari?: string[]     — ekler alınmadıysa yalnız anahtar listesi (neyin eksik olduğu görünsün)
 *     sayilar: YedekSayilari       — bölüm sayıları; geri yüklemede yeniden hesaplanır, tutmazsa dosya bozuk sayılır
 *     depolar: {
 *       ayarlar:      { [anahtar]: değer }   Blobs 'settings'  (current, history/…)
 *       kullanicilar: { [anahtar]: değer }   Blobs 'users'     (doc: kullanıcılar + PBKDF2 parola özetleri + istatistikler + girişler)
 *       dosyalar:     { [anahtar]: değer }   Blobs 'cases'     (u/<k>/index, u/<k>/c/<id>, atamalar, gelenler, meta/…)
 *       raporlar:     { [anahtar]: değer }   Blobs 'raporlar'  (u/<k>/index, u/<k>/r/<id> dondurulmuş kopyalar)
 *     }
 *     ekler: { [u/<k>/f/<dosya>/<ek>]: { tur, boyut, guncelleme, veri: base64 } }
 *   }
 *
 * GİZLİLİK: dosya kişisel veri (kaza dosyaları) ve parola özetleri içerir; yalnız güvenli yerde saklanmalıdır.
 */

export const YEDEK_TURU = 'seres-yedek'
export const YEDEK_SURUMU = 1
export const DEPOLAR = ['ayarlar', 'kullanicilar', 'dosyalar', 'raporlar'] as const
export type DepoAdi = (typeof DEPOLAR)[number]
export type GeriYuklemeKipi = 'birlestir' | 'degistir'

/** Tek ekin sınırı (_caseFilesCore.ts EK_DOSYA_SINIRI ile aynı) */
export const EK_SINIRI = 5 * 1024 * 1024
/** Yedek dosyasına alınabilecek eklerin toplam (ham) boyutu: tarayıcıda tek JSON metni olarak kurulduğu için sınırlıdır. */
export const EK_TOPLAM_SINIRI = 250 * 1024 * 1024
/** Bir istek / yanıt gövdesinde taşınan veri bütçesi (Netlify Functions gövde sınırı ~6 MB). */
export const PARCA_BUTCESI = 4 * 1024 * 1024

export interface YedekEki { tur: string; boyut: number; guncelleme: string; veri: string }
export interface YedekSayilari {
  kazaDosyasi: number; kullanici: number; silinenKullanici: number; istatistik: number
  rapor: number; raporKopyasi: number; atama: number; ayar: number; ayarGecmisi: number
  ek: number; ekBoyutu: number; toplamOge: number
}
export interface YedekDosyasi {
  tur: typeof YEDEK_TURU; surum: number; olusturma: string; olusturan: string
  eklerDahil: boolean; ekAnahtarlari?: string[]
  sayilar: YedekSayilari
  depolar: Record<DepoAdi, Record<string, unknown>>
  ekler: Record<string, YedekEki>
}

/* ---------------- anahtar kuralları ---------------- */
const SEG = /^[A-Za-z0-9_][\w.-]{0,99}$/
const ID = /^[A-Za-z0-9][\w.-]{0,79}$/
/** Güvenli depo anahtarı: 1–6 parça, her parça [A-Za-z0-9_][\w.-]*, '..' yok. */
export function anahtarGuvenli(k: unknown): k is string {
  if (typeof k !== 'string' || !k || k.length > 300) return false
  const p = k.split('/')
  return p.length <= 6 && p.every((x) => SEG.test(x) && x !== '.' && x !== '..')
}
/** Ek anahtarı: u/<kullanıcı>/f/<dosyaId>/<ekId> */
export function ekAnahtari(k: unknown): k is string {
  if (!anahtarGuvenli(k)) return false
  const p = k.split('/')
  return p.length === 5 && p[0] === 'u' && p[2] === 'f' && ID.test(p[3]) && ID.test(p[4])
}
/** 'cases' deposundaki ikili ek anahtarı mı? (JSON listesinden ayrılır; yerel depoda .meta yan dosyaları da bu biçimde) */
export const ekAlaniMi = (k: string) => /^u\/[^/]+\/f\//.test(k)
/** Depoya göre anahtar geçerli mi? */
export function depoAnahtari(depo: DepoAdi, k: unknown): k is string {
  if (!anahtarGuvenli(k)) return false
  if (depo === 'dosyalar' && ekAlaniMi(k)) return false
  return true
}

/* ---------------- değer biçimleri (özel anahtarlar) ---------------- */
const nesne = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
/** Anahtara göre değer biçimi; sorun varsa Türkçe gerekçe. */
export function degerSorunu(depo: DepoAdi, k: string, v: unknown): string | null {
  if (v === undefined) return 'değer yok'
  if (depo === 'kullanicilar' && k === 'doc') {
    if (!nesne(v) || !Array.isArray(v.users)) return 'kullanıcı belgesinde users[] yok'
    for (const u of v.users as unknown[]) {
      if (!nesne(u) || typeof u.username !== 'string' || typeof u.salt !== 'string' || typeof u.hash !== 'string') return 'kullanıcı kaydı eksik (username / salt / hash)'
    }
    if (v.stats !== undefined && !nesne(v.stats)) return 'istatistikler nesne değil'
    if (v.girisler !== undefined && !nesne(v.girisler)) return 'giriş kayıtları nesne değil'
    if (v.silinenler !== undefined && !Array.isArray(v.silinenler)) return 'silinenler dizi değil'
  }
  if (depo === 'raporlar' && /^u\/[^/]+\/index$/.test(k)) {
    if (!nesne(v) || typeof v.sira !== 'number' || !Array.isArray(v.raporlar)) return 'rapor dizini { sira, raporlar[] } değil'
    for (const r of v.raporlar as unknown[]) if (!nesne(r) || typeof r.id !== 'string' || typeof r.no !== 'number') return 'rapor kaydı eksik (id / no)'
  }
  if (depo === 'raporlar' && /^u\/[^/]+\/r\/[^/]+$/.test(k)) {
    if (!nesne(v) || !nesne(v.kayit) || typeof v.kayit.id !== 'string') return 'dondurulmuş kopya { kayit, case } değil'
  }
  if (depo === 'dosyalar' && /^u\/[^/]+\/index$/.test(k)) {
    if (!nesne(v) || !nesne(v.cases)) return 'dosya dizini { cases } değil'
  }
  if (depo === 'dosyalar' && /^u\/[^/]+\/c\/[^/]+$/.test(k)) {
    if (!nesne(v) || !nesne(v.case) || typeof v.updatedAt !== 'string') return 'kaza dosyası kaydı { case, updatedAt } değil'
  }
  if (depo === 'dosyalar' && k === 'meta/atamalar' && (!nesne(v) || !Array.isArray(v.kayitlar))) return 'atama kütüğü { kayitlar[] } değil'
  return null
}

/* ---------------- base64 ---------------- */
export function base64Yaz(b: ArrayBuffer | Uint8Array): string {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b)
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}
export function base64Oku(s: string): Uint8Array {
  const b = atob(s)
  const u = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i)
  return u
}
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/
/** base64 metninin çözülmüş bayt uzunluğu */
const base64Uzunlugu = (s: string) => (s.length / 4) * 3 - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0)

/* ---------------- sayılar ---------------- */
export function yedekSayilari(depolar: Record<DepoAdi, Record<string, unknown>>, ekler: Record<string, YedekEki>): YedekSayilari {
  const doc = depolar.kullanicilar.doc as { users?: unknown[]; silinenler?: unknown[]; stats?: Record<string, unknown> } | undefined
  const dk = Object.keys(depolar.dosyalar), rk = Object.keys(depolar.raporlar), ak = Object.keys(depolar.ayarlar)
  const rapor = rk.filter((k) => /^u\/[^/]+\/index$/.test(k)).reduce((t, k) => t + ((depolar.raporlar[k] as { raporlar?: unknown[] })?.raporlar?.length ?? 0), 0)
  const atama = ((depolar.dosyalar['meta/atamalar'] as { kayitlar?: unknown[] } | undefined)?.kayitlar ?? []).length
  const ekListe = Object.values(ekler)
  return {
    kazaDosyasi: dk.filter((k) => /^u\/[^/]+\/c\/[^/]+$/.test(k)).length,
    kullanici: Array.isArray(doc?.users) ? doc.users.length : 0,
    silinenKullanici: Array.isArray(doc?.silinenler) ? doc.silinenler.length : 0,
    istatistik: doc?.stats && typeof doc.stats === 'object' ? Object.keys(doc.stats).length : 0,
    rapor,
    raporKopyasi: rk.filter((k) => /^u\/[^/]+\/r\/[^/]+$/.test(k)).length,
    atama,
    ayar: ak.includes('current') ? 1 : 0,
    ayarGecmisi: ak.filter((k) => k !== 'current' && k !== 'ortak-liste').length,
    ek: ekListe.length,
    ekBoyutu: ekListe.reduce((t, e) => t + e.boyut, 0),
    toplamOge: dk.length + rk.length + ak.length + Object.keys(depolar.kullanicilar).length + ekListe.length,
  }
}

/** Ekranda gösterilecek bölüm adları (özet tablosu) */
export const SAYI_ETIKETLERI: { alan: keyof YedekSayilari; etiket: string }[] = [
  { alan: 'kazaDosyasi', etiket: 'Kaza dosyası' },
  { alan: 'ek', etiket: 'Ek / fotoğraf' },
  { alan: 'kullanici', etiket: 'Test kullanıcısı' },
  { alan: 'silinenKullanici', etiket: 'Silinmiş kullanıcı (ad kilidi)' },
  { alan: 'istatistik', etiket: 'Kullanım istatistiği' },
  { alan: 'rapor', etiket: 'Rapor kaydı' },
  { alan: 'raporKopyasi', etiket: 'Dondurulmuş rapor kopyası' },
  { alan: 'atama', etiket: 'Dosya ataması' },
  { alan: 'ayar', etiket: 'Yayındaki ayar' },
  { alan: 'ayarGecmisi', etiket: 'Ayar yayın geçmişi' },
]

/* ---------------- doğrulama ---------------- */
export type DogrulamaSonucu = { ok: true; yedek: YedekDosyasi } | { ok: false; hata: string }
const red = (hata: string): DogrulamaSonucu => ({ ok: false, hata })

/** Yedek dosyasını (JSON metni ya da çözümlenmiş nesne) baştan sona denetler. Bozuk / yanlış biçimli dosya reddedilir. */
export function yedekDogrula(girdi: unknown): DogrulamaSonucu {
  let x = girdi
  if (typeof x === 'string') { try { x = JSON.parse(x) } catch { return red('Dosya geçerli bir JSON değil (bozuk ya da yarım indirilmiş olabilir).') } }
  if (!nesne(x)) return red('Dosya bir yedek nesnesi içermiyor.')
  if (x.tur !== YEDEK_TURU) return red('Bu dosya bir SERES yedeği değil ("tur": "seres-yedek" bekleniyor).')
  if (typeof x.surum !== 'number' || !Number.isInteger(x.surum) || x.surum < 1) return red('Yedek sürümü geçersiz.')
  if (x.surum > YEDEK_SURUMU) return red(`Yedek daha yeni bir uygulama sürümüyle alınmış (sürüm ${x.surum}); bu sürüm en çok ${YEDEK_SURUMU} okuyabilir.`)
  if (typeof x.olusturma !== 'string' || Number.isNaN(Date.parse(x.olusturma))) return red('Yedek tarihi (olusturma) eksik ya da geçersiz.')
  if (typeof x.eklerDahil !== 'boolean') return red('eklerDahil alanı eksik.')
  if (!nesne(x.depolar)) return red('depolar bölümü eksik.')
  if (!nesne(x.ekler)) return red('ekler bölümü eksik.')
  if (!nesne(x.sayilar)) return red('sayilar bölümü eksik.')
  const bilinmeyen = Object.keys(x.depolar).filter((d) => !(DEPOLAR as readonly string[]).includes(d))
  if (bilinmeyen.length) return red(`Bilinmeyen depo: ${bilinmeyen.join(', ')}`)
  const depolar = {} as Record<DepoAdi, Record<string, unknown>>
  for (const d of DEPOLAR) {
    const v = x.depolar[d]
    if (!nesne(v)) return red(`"${d}" deposu eksik ya da nesne değil.`)
    for (const [k, deger] of Object.entries(v)) {
      if (!depoAnahtari(d, k)) return red(`"${d}" deposunda geçersiz anahtar: ${String(k).slice(0, 80)}`)
      const s = degerSorunu(d, k, deger)
      if (s) return red(`"${d}" › ${k}: ${s}`)
    }
    depolar[d] = v
  }
  const ekler: Record<string, YedekEki> = {}
  for (const [k, e] of Object.entries(x.ekler)) {
    if (!ekAnahtari(k)) return red(`Geçersiz ek anahtarı: ${String(k).slice(0, 80)}`)
    if (!nesne(e) || typeof e.tur !== 'string' || typeof e.boyut !== 'number' || typeof e.veri !== 'string' || typeof e.guncelleme !== 'string') return red(`Ek kaydı eksik: ${k}`)
    if (e.veri.length % 4 !== 0 || !BASE64.test(e.veri)) return red(`Ek verisi base64 değil: ${k}`)
    if (base64Uzunlugu(e.veri) !== e.boyut) return red(`Ek boyutu tutmuyor (dosya bozulmuş olabilir): ${k}`)
    if (e.boyut > EK_SINIRI) return red(`Ek çok büyük (${k}; sınır ${EK_SINIRI / 1024 / 1024} MB)`)
    ekler[k] = { tur: e.tur, boyut: e.boyut, guncelleme: e.guncelleme, veri: e.veri }
  }
  if (!x.eklerDahil && Object.keys(ekler).length) return red('eklerDahil=false ama dosyada ek var.')
  const sayilar = yedekSayilari(depolar, ekler)
  const beyan = x.sayilar as Record<string, unknown>
  const tutmayan = (Object.keys(sayilar) as (keyof YedekSayilari)[]).filter((k) => beyan[k] !== sayilar[k])
  if (tutmayan.length) return red(`Yedekteki sayılar içerikle tutmuyor (${tutmayan.join(', ')}); dosya değiştirilmiş ya da eksik olabilir.`)
  const ekAnahtarlari = Array.isArray(x.ekAnahtarlari) ? x.ekAnahtarlari.filter(ekAnahtari) : undefined
  return { ok: true, yedek: { tur: YEDEK_TURU, surum: x.surum, olusturma: x.olusturma, olusturan: typeof x.olusturan === 'string' ? x.olusturan : '', eklerDahil: x.eklerDahil, ...(ekAnahtarlari ? { ekAnahtarlari } : {}), sayilar, depolar, ekler } }
}
