/**
 * Üretilen raporlar kütüğü — istemci (sunucu: netlify/functions/_raporlarCore.ts; veri biçimleri orada belgelenir).
 *
 * - Rapor çıktısı (PDF / DOCX) alınırken `raporIstegi(c)` ile dosyanın o anki kopyası `POST /api/usage`'a eklenir
 *   (bkz. central.ts › raporIzni). Sunucu kopyanın SHA-256 özetini hesaplar ve kopyayı dondurur.
 * - Hesabım sayfası `raporlariGetir` ile listeyi, `raporGetir` ile dondurulmuş kopyayı okur; kopya YALNIZ salt okunur
 *   önizlemede gösterilir (düzenlenen dosya deposuna yüklenmez).
 * - Geçmiş raporun yeniden yazdırılması / dışa aktarılması şimdilik kapalıdır (`GECMIS_RAPOR_CIKTI_IZNI`); kilitleme,
 *   yeniden yazdırma kuralları ve filigran bu modülün ve `handleRaporlar`'ın üzerine eklenecek.
 */
import type { CaseData } from '@/model/case'

export type RaporOlayi = 'pdf' | 'docx'
export interface RaporKimlik { dosyaAdi: string | null; dosyaNo: string | null; mahkeme: string | null }
/** Sunucudaki `RaporKaydi` ile aynı biçim. */
export interface RaporKaydi extends RaporKimlik { id: string; no: number; tarih: string; olay: RaporOlayi; caseId: string | null; hash: string | null; boyut: number | null; kopya: boolean }
/** `POST /api/usage` gövdesine eklenen rapor bilgisi. */
export interface RaporIstegi { caseId?: string; kimlik?: Partial<RaporKimlik>; snapshot?: unknown }
export interface RaporIzniSonucu {
  izin: boolean; mesaj?: string; kalanPdf?: number | null; oturumBitti?: boolean
  /** Son rapor hakkı bu çıktıyla kullanıldı; hesap pasif oldu (`mesaj` gerekçe). */
  hesapPasif?: boolean
  kayit?: Pick<RaporKaydi, 'id' | 'no' | 'hash' | 'kopya'> | null
}

/** Geçmiş raporun salt okunur görünümünden yeniden çıktı alınabilir mi (şimdilik hayır; yazdırma boş uyarı basar). */
export const GECMIS_RAPOR_CIKTI_IZNI = false

/** Ekranda rapor numarası: "R-0007" */
export const raporNoMetni = (no: number) => `R-${String(no).padStart(4, '0')}`

/** Dosyadan rapor isteği: kimlik alanları + kopya (sunucu özetler ve saklar). */
export function raporIstegi(c: CaseData): RaporIstegi {
  const d = c.dosya ?? {}
  const metin = (v: unknown) => (v === null || v === undefined ? undefined : String(v).trim() || undefined)
  return {
    caseId: c.id,
    kimlik: { dosyaAdi: metin(c.title) ?? null, dosyaNo: metin(d.dosyaNo) ?? null, mahkeme: metin([d.mahkemeNo, d.mahkemeAdi].filter(Boolean).join(' ')) ?? null },
    snapshot: c,
  }
}

const base = '/api'
export type KutukYaniti<T> = { ok: true; veri: T } | { ok: false; message: string; cevrimdisi?: boolean; yetki?: boolean; yok?: boolean }

async function istek<T>(token: string, query: string): Promise<KutukYaniti<T>> {
  if (token.startsWith('local.')) return { ok: false, cevrimdisi: true, message: 'Rapor kayıtları çevrimdışı demo oturumunda tutulmaz (sunucu yok).' }
  try {
    const r = await fetch(`${base}/raporlar${query}`, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, cevrimdisi: true, message: 'Rapor kayıtları bu ortamda yok (statik önizleme). `npm run dev`, `netlify dev` ya da Netlify üzerinde çalıştırın.' }
    const j = (await r.json()) as T & { error?: string }
    if (r.ok) return { ok: true, veri: j }
    return { ok: false, yetki: r.status === 401, yok: r.status === 404, message: j.error ?? `HTTP ${r.status}` }
  } catch { return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı.' } }
}

/** GET /api/raporlar — kendi rapor kayıtları (yeniden eskiye). */
export const raporlariGetir = (token: string) => istek<{ raporlar: RaporKaydi[]; toplam: number }>(token, '')
/** GET /api/raporlar?id= — dondurulmuş kopya (yalnız sahibi). */
export const raporGetir = (token: string, id: string) => istek<{ kayit: RaporKaydi; case: CaseData }>(token, `?id=${encodeURIComponent(id)}`)
