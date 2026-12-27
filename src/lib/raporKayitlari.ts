/**
 * Üretilen raporlar kütüğü — istemci (sunucu: netlify/functions/_raporlarCore.ts; veri biçimleri orada belgelenir).
 *
 * - Rapor çıktısı (PDF / DOCX) alınırken `raporIstegi(c)` ile dosyanın o anki kopyası `POST /api/usage`'a eklenir
 *   (bkz. central.ts › raporIzni). Sunucu kopyanın SHA-256 özetini hesaplar ve kopyayı dondurur.
 * - Hesabım sayfası `raporlariGetir` ile listeyi, `raporGetir` ile dondurulmuş kopyayı okur; kopya YALNIZ salt okunur
 *   önizlemede gösterilir (düzenlenen dosya deposuna yüklenmez).
 * - Geçmiş rapor yalnız SURET olarak yeniden basılır: içerik sunucudaki dondurulmuş kopyadır, görünüm salt okunurdur,
 *   her sayfada "SURET — <rapor no> — <ilk düzenleme tarihi>" yazar, DOCX verilmez, hak düşmez (`suretIzni`).
 *   Dosya kimliğiyle (caseId) ücretsiz yeniden baskı YOKTUR: düzeltilen dosyadan her çıktı yeni, ücretli rapordur.
 * - Onaylı her çıktıya sunucunun verdiği rapor kayıt no basılır (`damgaMetni`; PDF altbilgisi, DOCX altbilgisi).
 * - Yönetici: `kullaniciRaporlari` / `raporGetir(…, user)` ile her test kullanıcısının kayıtları (denetim).
 */
import { taslaklariYaz } from '@/lib/mutalaaYaz'
import { useSettingsStore } from '@/store/settingsStore'
import { kurumHesabi } from '@/modules/sorumluluk/ayar'
import { mahkemeTamAdi } from '@/lib/mahkeme'
import { tutanakMi } from '@/lib/raporTuru'
import type { CaseData } from '@/model/case'

/** 'udf': UYAP Doküman Editörü dosyası (düzenlenebilir; DOCX gibi sayılır) */
export type RaporOlayi = 'pdf' | 'docx' | 'udf'
export interface RaporKimlik { dosyaAdi: string | null; dosyaNo: string | null; mahkeme: string | null }
/** Sunucudaki `RaporKaydi` ile aynı biçim. */
export interface RaporKaydi extends RaporKimlik { id: string; no: number; tarih: string; olay: RaporOlayi; caseId: string | null; hash: string | null; boyut: number | null; kopya: boolean; suretSayisi?: number; sonSuret?: string }
/** `POST /api/usage` gövdesine eklenen rapor bilgisi. */
export interface RaporIstegi { caseId?: string; kimlik?: Partial<RaporKimlik>; snapshot?: unknown }
export interface RaporIzniSonucu {
  izin: boolean; mesaj?: string; kalanPdf?: number | null; oturumBitti?: boolean
  /** Son rapor hakkı bu çıktıyla kullanıldı; hesap pasif oldu (`mesaj` gerekçe). */
  hesapPasif?: boolean
  kayit?: Pick<RaporKaydi, 'id' | 'no' | 'hash' | 'kopya'> | null
}

/** Ekranda rapor numarası: "R-0007" */
export const raporNoMetni = (no: number) => `R-${String(no).padStart(4, '0')}`
const tarihSaatTR = (s: string) => new Date(s).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' })
/** Onaylı çıktının doğrulama damgası (her sayfanın altına / DOCX altbilgisine): rapor no, kayıt kimliği, kullanıcı, özet başı. */
export function damgaMetni(k: Pick<RaporKaydi, 'id' | 'no' | 'hash'>, kullanici?: string | null): string {
  return [`Rapor kayıt no: ${raporNoMetni(k.no)}`, k.id, kullanici, k.hash ? `SHA-256 ${k.hash.slice(0, 12)}` : null].filter(Boolean).join(' · ')
}
/** SURET işareti: "SURET — R-0007 — 20.11.2026 12:30" (ilk düzenleme tarihi, Türkiye saati). */
export const suretMetni = (k: Pick<RaporKaydi, 'no' | 'tarih'>) => `SURET — ${raporNoMetni(k.no)} — ${tarihSaatTR(k.tarih)}`

/** Dosyadan rapor isteği: kimlik alanları + kopya (sunucu özetler ve saklar). */
export function raporIstegi(c: CaseData): RaporIstegi {
  const d = c.dosya ?? {}
  const metin = (v: unknown) => (v === null || v === undefined ? undefined : String(v).trim() || undefined)
  return {
    caseId: c.id,
    // Tutanakta boş alan "—" gider: sunucu boş kimliği kopyadaki mahkeme / dosya no ile doldurur
    kimlik: { dosyaAdi: metin(c.title) ?? null, ...(tutanakMi(c) ? { dosyaNo: metin(d.tutanakNo) ?? '—', mahkeme: metin(d.trafikBuro) ?? '—' } : { dosyaNo: metin(d.dosyaNo) ?? null, mahkeme: metin(mahkemeTamAdi(d)) ?? null }) },
    // Hazır mütalaalar düz metin olarak dondurulur: suret, kurallar sonradan değişse de aynı kalır
    snapshot: { ...taslaklariYaz(c, useSettingsStore.getState().settings), rapor: { ...(c.rapor ?? { bolumler: {}, haricKartlar: [] }), veriTablolari: 2, durumKurali: 'derece', numaralama: 'sirali', tespitKusuru: true, ayniKurum: true, kurumHesabi: kurumHesabi(useSettingsStore.getState().settings.sorumluluk), tutanak: tutanakMi(c) } },
  }
}

const base = '/api'
export type KutukYaniti<T> = { ok: true; veri: T } | { ok: false; message: string; cevrimdisi?: boolean; yetki?: boolean; yok?: boolean }

async function istek<T>(token: string, query: string, method: 'GET' | 'POST' = 'GET'): Promise<KutukYaniti<T>> {
  if (token.startsWith('local.')) return { ok: false, cevrimdisi: true, message: 'Rapor kayıtları çevrimdışı demo oturumunda tutulmaz (sunucu yok).' }
  try {
    const r = await fetch(`${base}/raporlar${query}`, { method, headers: { authorization: `Bearer ${token}` }, cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, cevrimdisi: true, message: 'Rapor kayıtları bu ortamda yok (statik önizleme). `npm run dev`, `netlify dev` ya da Netlify üzerinde çalıştırın.' }
    const j = (await r.json()) as T & { error?: string }
    if (r.ok) return { ok: true, veri: j }
    return { ok: false, yetki: r.status === 401, yok: r.status === 404, message: j.error ?? `HTTP ${r.status}` }
  } catch { return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı.' } }
}

/** GET /api/raporlar — kendi rapor kayıtları (yeniden eskiye). */
export const raporlariGetir = (token: string) => istek<{ raporlar: RaporKaydi[]; toplam: number }>(token, '')
const kimden = (user?: string | null) => (user ? `&user=${encodeURIComponent(user)}` : '')
/** GET /api/raporlar?id= — dondurulmuş kopya (sahibi; `user` ile yönetici). */
export const raporGetir = (token: string, id: string, user?: string | null) => istek<{ kayit: RaporKaydi; case: CaseData }>(token, `?id=${encodeURIComponent(id)}${kimden(user)}`)
/** GET /api/raporlar?user= — yönetici: bir kullanıcının (silinmiş olsa da) rapor kayıtları. */
export const kullaniciRaporlari = (token: string, user: string) => istek<{ raporlar: RaporKaydi[]; toplam: number }>(token, `?user=${encodeURIComponent(user)}`)
/** POST /api/raporlar?id=&islem=suret — dondurulmuş kopyanın yeniden baskı izni (hak düşmez; sayısı kayda işlenir). */
export const suretIzni = (token: string, id: string, user?: string | null) => istek<{ ok: true; kayit: RaporKaydi; suret: { sira: number; tarih: string } }>(token, `?id=${encodeURIComponent(id)}&islem=suret${kimden(user)}`, 'POST')
