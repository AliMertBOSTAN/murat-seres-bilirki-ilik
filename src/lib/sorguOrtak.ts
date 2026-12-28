/**
 * Vatandaş sorgusunun sunucuda ve tarayıcıda ortak kuralları (netlify/functions/_sorguCore.ts, pages/SorguPage, components/TarafSorgu).
 * Sunucuda da çalışır: `@/` yolu içermemeli.
 */
/** Yönetici ayarı (Ayarlar › Genel). Aydınlatma metni yazılmadan sayfa açılmaz. */
export interface SorguAyar { acik: boolean; aydinlatma: string }
export const SORGU_VARSAYILAN: SorguAyar = { acik: false, aydinlatma: '' }
export const sorguAyarBirlestir = (p: unknown): SorguAyar => { const a = (p ?? {}) as Partial<SorguAyar>; return { acik: a.acik === true, aydinlatma: typeof a.aydinlatma === 'string' ? a.aydinlatma : '' } }
export const sorguAcik = (a: SorguAyar) => a.acik && a.aydinlatma.trim() !== ''

export const NOT_SINIRI = 2000, NOT_SAYISI = 10, DOSYA_SAYISI = 10, SORGU_DOSYA_SINIRI = 4 * 1024 * 1024
/** Karışan harf ve rakamlar (0/O, 1/I) yok; 16 karakter = 80 bit */
export const KOD_HARFLERI = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', KOD_UZUNLUGU = 16
export const kodDuzelt = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const kodGecerli = (s: string) => s.length === KOD_UZUNLUGU && [...s].every((h) => KOD_HARFLERI.includes(h))
export const kodBicimle = (s: string) => kodDuzelt(s).slice(0, KOD_UZUNLUGU).replace(/(.{4})(?=.)/g, '$1-')

/** Sorgu kodu verilebilecek kişiler. `key` kusur tablosundaki taraf anahtarıyla aynıdır. */
export interface SorguKisi { key: string; ad: string; etiket: string }
export function sorguKisileri(c: Record<string, unknown>): SorguKisi[] {
  const l = (alan: string, on: string, etiket: string, ad: (x: Record<string, unknown>) => unknown) =>
    (Array.isArray(c[alan]) ? c[alan] as Record<string, unknown>[] : []).map((x, i) => ({ key: `${on}-${i}`, ad: String(ad(x ?? {}) ?? '').trim(), etiket: `${i + 1}. ${etiket}` }))
  return [...l('suruculer', 'surucu', 'sürücü', (x) => x.adi), ...l('yayalar', 'yaya', 'yaya', (x) => x.adSoyad), ...l('yolcular', 'yolcu', 'yolcu', (x) => x.adSoyad)]
}
export const adEsi = (ad: unknown) => String(ad ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR')

/** Bilirkişinin yayımladığı son oranlar (case.sorguOranlari). `ad` yalnız "siz" işareti içindir, sorgulayana gönderilmez. */
export interface SorguOranlari { tarih: string; taraflar: { key: string; etiket: string; oran: number; ad?: string }[] }
const ETIKET = /^(\d{1,2}\. )?(sürücü|yaya|yolcu|kurum|kuruluş|taraf)$/
/** Biçimi bozuk, içinde ad geçebilecek ya da toplamı %100 olmayan oranlar yok sayılır */
export function sorguOranlariOku(v: unknown): SorguOranlari | null {
  const o = v as Partial<SorguOranlari> | null | undefined
  if (!o || typeof o.tarih !== 'string' || !Array.isArray(o.taraflar) || !o.taraflar.length || o.taraflar.length > 60) return null
  if (!o.taraflar.every((t) => t && typeof t.key === 'string' && ETIKET.test(t.etiket) && typeof t.oran === 'number' && t.oran >= 0 && t.oran <= 100)) return null
  return Math.abs(o.taraflar.reduce((a, t) => a + t.oran, 0) - 100) < 0.01 ? (o as SorguOranlari) : null
}

export interface Gonderi {
  id: string; taraf: string; etiket: string; tarih: string; tur: 'not' | 'dosya'; durum: 'bekliyor' | 'alindi' | 'alinmadi'
  metin?: string; ad?: string; type?: string; size?: number
}
/** Sorgulayana giden yanıt: başka hiçbir tarafın adı, plakası, gönderisi içinde yoktur */
export interface SorguYaniti {
  kisi: { ad: string; etiket: string }
  kaza: { tarih: string | null; il: string | null; ilce: string | null }
  asama: { ad: string; tarih: string | null }
  oranlar: { tarih: string; taraflar: { etiket: string; oran: number; siz: boolean }[] } | null
  /** Rapor tamamlandı mı (oran yoksa "bilirkişi oran yayımlamadı" denir) */
  raporHazir: boolean
  eklemeAcik: boolean
  gonderiler: Pick<Gonderi, 'tarih' | 'tur' | 'metin' | 'ad'>[]
  kalan: { not: number; dosya: number }
}
/** Bilirkişinin göreceği kod listesi; kodun kendisi saklanmaz, yalnız verildiği an gösterilir */
export interface KodDurumu extends SorguKisi { kod: { tarih: string; /** kod verildikten sonra dosyadaki ad değişti: kod çalışmaz */ degisti: boolean } | null }
export interface TarafSorguDurumu { acik: boolean; kisiler: KodDurumu[]; gonderiler: Gonderi[] }
