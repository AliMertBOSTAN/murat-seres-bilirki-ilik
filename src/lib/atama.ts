/**
 * Veri girişi → bilirkişiye dosya atama istemcisi (/api/atama; sunucu: netlify/functions/_atamaCore.ts).
 *
 * Atama akışı (`dosyayiAta`): açık dosya yerelde kaydedilir ve sunucuya yüklenir (caseSync kuyruğu), eklerin sunucu yedeği
 * tamamlanır (ekDepo kuyruğu), sonra sunucu dosyayı ve eklerini seçilen bilirkişinin alanına taşır. Başarıda dosya bu
 * cihazdan da kaldırılır (artık düzenlenemez) ve boş bir veri girişi kaydı açılır.
 */
import type { CaseData } from '@/model/case'
import { useAuthStore } from '@/store/authStore'
import { useCaseStore } from '@/store/caseStore'
import { deleteCase, saveCase } from '@/store/db'
import { kaydedildi, kuyruguIsle, useCaseSyncStore, yereldenSilindi, esitlemeSahibi } from './caseSync'
import { ekKuyrugunuIsle, ekYedekDurumu } from './ekDepo'
import { ekIdleri } from './ekler'
import { ORNEK_ID } from './caseSyncMerge'
import { ASAMALAR, type Asama } from './dosyaDurumu'
import { tutanakMi } from './raporTuru'
import { veriGirisiMi } from './yetki'
import { listItems } from '@/content'
import { useSettingsStore } from '@/store/settingsStore'

const API = '/api/atama'
export type AtamaDurumu = 'atandi' | 'inceleniyor'
/** Dosyanın içindeki atama bilgisi (case.atama) */
export interface AtamaBilgisi { atayan: string; atanan: string; atanmaTarihi: string; durum: AtamaDurumu; not?: string }
/** Bilirkişinin seçtiği dosya aşaması; yoksa inceleme sürüyordur */
interface AsamaIzi { asama?: Asama; asamaTarihi?: string }
export interface Giden extends AsamaIzi { caseId: string; title: string; atanan: string; atanmaTarihi: string; durum: AtamaDurumu; not?: string; acilmaTarihi?: string }
export interface Gelen extends AsamaIzi { caseId: string; title: string; atayan: string; atanmaTarihi: string; durum: AtamaDurumu; not?: string; acilmaTarihi?: string }
export interface Kutuk extends AsamaIzi { caseId: string; atayan: string; atanan: string; atanmaTarihi: string; durum: AtamaDurumu; acilmaTarihi?: string }
export interface BilirkisiSecenegi { username: string; ad: string }

export const DURUM_ETIKETI: Record<AtamaDurumu, string> = { atandi: 'Atandı — açılmadı', inceleniyor: 'Bilirkişi inceliyor' }
export const atamaDurumu = (a: { durum: AtamaDurumu } & AsamaIzi) => (a.asama && a.asama !== 'inceleme' ? ASAMALAR.find((x) => x.id === a.asama)?.ad : undefined) ?? DURUM_ETIKETI[a.durum]
export const CEVRIMDISI = 'Atama için sunucu bağlantısı gerekir (çevrimdışı demo oturumunda / statik önizlemede kullanılamaz).'

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))
type Sonuc<T> = { ok: true; veri: T } | { ok: false; message: string; status?: number }

function token(): string | null {
  const u = useAuthStore.getState().user
  return u && !u.token.startsWith('local.') ? u.token : null
}

async function istek<T>(method: 'GET' | 'POST', query = '', body?: unknown): Promise<Sonuc<T>> {
  const t = token()
  if (!t) return { ok: false, message: CEVRIMDISI }
  try {
    const r = await fetch(`${API}${query}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, message: CEVRIMDISI }
    const j = (await r.json()) as T & { error?: string }
    if (r.ok) return { ok: true, veri: j }
    return { ok: false, status: r.status, message: j.error ?? `HTTP ${r.status}` }
  } catch { return { ok: false, message: 'Sunucuya ulaşılamadı.' } }
}

export const bilirkisileriGetir = () => istek<{ bilirkisiler: BilirkisiSecenegi[] }>('GET', '?islem=bilirkisiler')
export const atamalariGetir = () => istek<{ atadiklarim: Giden[]; gelenler: Gelen[] }>('GET')
export const tumAtamalar = () => istek<{ kayitlar: Kutuk[] }>('GET', '?islem=tumu')
/** Bilirkişi atanan dosyayı açtı (rozet "Yeni atanan" → "inceleniyor"). Hata sessizce yok sayılır. */
export const atamaGoruldu = (caseId: string) => istek<{ ok: boolean }>('POST', '?islem=goruldu', { caseId })

/** Boş dosya açar; trafik memurunun dosyası kaza tutanağıdır (türü Giriş ve Kapak'tan değiştirilebilir) */
export function yeniDosyaAc() {
  const st = useCaseStore.getState(); st.newCase()
  const tur = veriGirisiMi(useAuthStore.getState().user) && listItems('rapor-turu', useSettingsStore.getState().settings.listOverrides).find((raporTuru) => tutanakMi({ dosya: { raporTuru } }))
  if (tur) st.setField('dosya.raporTuru', tur)
}

/** Atamadan önce dosyanın hazır olup olmadığı: boş başlık, örnek dosya vb. Sorun yoksa null. */
export function atamaEngeli(c: CaseData): string | null {
  if (c.id === ORNEK_ID) return 'Örnek dosya atanamaz. "Yeni kaza tutanağı" ile bir kayıt açın.'
  if (!String(c.title ?? '').trim()) return 'Önce Giriş sayfasında dosya başlığını yazın.'
  return null
}

/**
 * Açık dosyayı seçilen bilirkişiye atar. Dönüş: başarıda bilgi iletisi; başarısızlıkta hata iletisi.
 * `uyar`: yalnız bu cihazda kalacak (sunucu sınırını aşan) ekler varsa onay ister; false dönerse vazgeçilir.
 */
export async function dosyayiAta(hedef: string, not: string, uyar: (m: string) => boolean = () => true): Promise<{ ok: boolean; mesaj: string }> {
  const c = useCaseStore.getState().caseData
  const engel = atamaEngeli(c)
  if (engel) return { ok: false, mesaj: engel }
  if (!token()) return { ok: false, mesaj: CEVRIMDISI }
  // 1) dosyayı yerelde kaydet ve sunucuya yükle
  await saveCase(c, esitlemeSahibi())
  await kaydedildi(c)
  // Kuyruk o an başka bir yüklemeyle meşgulse kısa aralıklarla yeniden dene
  const hazir = () => { const d = useCaseSyncStore.getState().durum[c.id]; return !!d?.base && !d.dirty }
  for (let i = 0; i < 4 && !hazir(); i++) { await kuyruguIsle(); if (!hazir()) await bekle(400) }
  const st = useCaseSyncStore.getState().durum[c.id]
  if (!st?.base || st.dirty || st.conflict || st.error) {
    return { ok: false, mesaj: st?.error ? `Dosya sunucuya yüklenemedi: ${st.error}` : st?.conflict ? 'Dosyada sürüm çakışması var; Giriş sayfasındaki "Kayıtlı dosyalar" listesinden çözün.' : 'Dosya sunucuya yüklenemedi. Bağlantıyı kontrol edip yeniden deneyin.' }
  }
  // 2) eklerin sunucu yedeği
  const ekler = [...ekIdleri(c)]
  let durumlar: Awaited<ReturnType<typeof ekYedekDurumu>>[] = []
  for (let i = 0; i < 4; i++) {
    await ekKuyrugunuIsle()
    durumlar = await Promise.all(ekler.map((id) => ekYedekDurumu(id)))
    if (!durumlar.includes('bekliyor')) break
    await bekle(500)
  }
  if (durumlar.some((d) => d === 'bekliyor')) return { ok: false, mesaj: 'Bazı ekler henüz sunucuya yüklenmedi. Biraz bekleyip yeniden deneyin.' }
  const buyuk = durumlar.filter((d) => d === 'buyuk' || d === 'yerel').length
  if (buyuk && !uyar(`${buyuk} ek sunucu sınırını aştığı için yalnız bu cihazda; bilirkişiye gitmeyecek. Yine de atansın mı?`)) return { ok: false, mesaj: 'Atama yapılmadı.' }
  // 3) atama
  const r = await istek<{ ok: boolean; atama: AtamaBilgisi; ekSayisi: number }>('POST', '', { caseId: c.id, hedef, not, baseUpdatedAt: st.base })
  if (!r.ok) return { ok: false, mesaj: r.message }
  // 4) bu cihazdan kaldır, yeni boş kayıt aç
  yeniDosyaAc()
  await deleteCase(c.id)
  yereldenSilindi(c.id)
  return { ok: true, mesaj: `"${c.title}" ${hedef} bilirkişisine atandı${r.veri.ekSayisi ? ` (${r.veri.ekSayisi} ek ile)` : ''}. Dosya artık bilirkişide; yeni bir kaza tutanağı açıldı.` }
}
