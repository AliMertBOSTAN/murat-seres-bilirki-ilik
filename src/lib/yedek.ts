/**
 * Yönetici yedeği — istemci (sunucu: netlify/functions/_yedekCore.ts; dosya biçimi: _yedekBicim.ts).
 *
 * `yedekAl`: anahtar listesini alır, değerleri ~4 MB'lık parçalar hâlinde okur, (isteğe bağlı) ekleri tek tek indirip base64'e
 * çevirir ve tek bir yedek nesnesi kurar. `yedekGeriYukle`: doğrulanmış yedeği parça parça yazar, ekleri tek tek yükler,
 * sonunda `bitir` ile (değiştirme kipinde) fazlalıkları sildirir ve sayaçları yeniden hesaplatır.
 * Son yedek tarihi bu tarayıcının localStorage'ında tutulur (hatırlatma için).
 */
import {
  DEPOLAR, EK_TOPLAM_SINIRI, PARCA_BUTCESI, YEDEK_SURUMU, YEDEK_TURU, base64Oku, base64Yaz, yedekDogrula, yedekSayilari,
  type DepoAdi, type DogrulamaSonucu, type GeriYuklemeKipi, type YedekDosyasi, type YedekEki, type YedekSayilari,
} from '../../netlify/functions/_yedekBicim'

export { yedekDogrula, EK_TOPLAM_SINIRI, type YedekDosyasi, type YedekSayilari, type GeriYuklemeKipi, type DogrulamaSonucu }
export { SAYI_ETIKETLERI } from '../../netlify/functions/_yedekBicim'

type Getir = (url: string, init?: RequestInit) => Promise<Response>
export interface YedekSecenekleri { ekler: boolean; ilerleme?: (ileti: string) => void; getir?: Getir }
export type YedekSonucu<T> = { ok: true; deger: T } | { ok: false; message: string; cevrimdisi?: boolean }

const base = '/api/yedek'
const metinBoyu = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length

/** JSON yanıtı oku; JSON değilse (statik önizleme) çevrimdışı say. */
async function jsonYanit<T>(r: Response): Promise<{ ok: true; j: T } | { ok: false; message: string; cevrimdisi?: boolean }> {
  if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, cevrimdisi: true, message: 'Yedekleme sunucusu bu ortamda yok (statik önizleme). `npm run dev`, `netlify dev` ya da Netlify üzerinde çalıştırın.' }
  const j = (await r.json().catch(() => ({}))) as T & { error?: string }
  if (!r.ok) return { ok: false, message: r.status === 401 ? `${j.error ?? 'Yetkisiz'} — yönetici olarak yeniden giriş yapın.` : r.status === 403 ? (j.error ?? 'Yalnız yönetici.') : (j.error ?? `HTTP ${r.status}`) }
  return { ok: true, j }
}
const basliklar = (token: string, ek: Record<string, string> = {}) => ({ authorization: `Bearer ${token}`, ...ek })

/** Tüm kalıcı veriyi yedek nesnesine toplar. */
export async function yedekAl(token: string, sec: YedekSecenekleri): Promise<YedekSonucu<YedekDosyasi>> {
  const getir = sec.getir ?? fetch
  const ilerle = sec.ilerleme ?? (() => {})
  try {
    ilerle('Anahtar listesi alınıyor…')
    const l = await jsonYanit<{ olusturma: string; olusturan: string; anahtarlar: Record<DepoAdi, string[]>; ekler: string[] }>(await getir(`${base}?islem=liste`, { headers: basliklar(token), cache: 'no-store' }))
    if (!l.ok) return l
    const { olusturma, olusturan, anahtarlar, ekler: ekAnahtarlari } = l.j
    const depolar = Object.fromEntries(DEPOLAR.map((d) => [d, {} as Record<string, unknown>])) as Record<DepoAdi, Record<string, unknown>>
    const bekleyen = DEPOLAR.flatMap((depo) => (anahtarlar[depo] ?? []).map((anahtar) => ({ depo, anahtar })))
    const toplam = bekleyen.length
    while (bekleyen.length) {
      ilerle(`Kayıtlar okunuyor… ${toplam - bekleyen.length}/${toplam}`)
      // İstek gövdesi yalnız anahtarlardır; sunucu yanıtı ~4 MB'ta keser, kalanlar sonraki istekte
      const parca = bekleyen.slice(0, 500)
      const r = await jsonYanit<{ degerler: { depo: DepoAdi; anahtar: string; deger: unknown }[]; okunan: number }>(await getir(`${base}?islem=oku`, { method: 'POST', headers: basliklar(token, { 'content-type': 'application/json' }), body: JSON.stringify({ ogeler: parca }), cache: 'no-store' }))
      if (!r.ok) return r
      if (!r.j.okunan) return { ok: false, message: 'Sunucu kayıt döndürmedi.' }
      // Okuma arasında silinen anahtar (null) yedeğe alınmaz
      for (const v of r.j.degerler) if (v.deger !== null) depolar[v.depo][v.anahtar] = v.deger
      bekleyen.splice(0, r.j.okunan)
    }
    const ekler: Record<string, YedekEki> = {}
    if (sec.ekler) {
      let toplamBayt = 0
      for (let i = 0; i < ekAnahtarlari.length; i++) {
        const anahtar = ekAnahtarlari[i]
        ilerle(`Ekler indiriliyor… ${i + 1}/${ekAnahtarlari.length}`)
        const r = await getir(`${base}?islem=ek&anahtar=${encodeURIComponent(anahtar)}`, { headers: basliklar(token), cache: 'no-store' })
        if (r.status === 404) continue // arada silinmiş
        if (!r.ok) { const j = await jsonYanit<unknown>(r); return j.ok ? { ok: false, message: `Ek indirilemedi: HTTP ${r.status}` } : j }
        const data = new Uint8Array(await r.arrayBuffer())
        toplamBayt += data.byteLength
        if (toplamBayt > EK_TOPLAM_SINIRI) return { ok: false, message: `Eklerin toplamı ${EK_TOPLAM_SINIRI / 1024 / 1024} MB sınırını aşıyor; tarayıcıda tek dosyada toplanamaz. "Ekleri dahil et" seçeneğini kapatıp eksiz yedek alın (ekler sunucuda kalır).` }
        ekler[anahtar] = { tur: r.headers.get('x-ek-tur') || 'application/octet-stream', boyut: data.byteLength, guncelleme: r.headers.get('x-ek-guncelleme') || olusturma, veri: base64Yaz(data) }
      }
    }
    const yedek: YedekDosyasi = {
      tur: YEDEK_TURU, surum: YEDEK_SURUMU, olusturma, olusturan, eklerDahil: sec.ekler,
      ...(sec.ekler ? {} : { ekAnahtarlari }),
      sayilar: yedekSayilari(depolar, ekler), depolar, ekler,
    }
    ilerle('Yedek hazır.')
    return { ok: true, deger: yedek }
  } catch { return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı.' } }
}

export interface GeriYuklemeSonucu { eklenen: number; guncellenen: number; birlestirilen: number; atlanan: number; cakisanRaporNo: number; ekYazilan: number; ekAtlanan: number; silinen: number }

/** Doğrulanmış yedeği sunucuya yazar. */
export async function yedekGeriYukle(token: string, yedek: YedekDosyasi, kip: GeriYuklemeKipi, sec: { ilerleme?: (ileti: string) => void; getir?: Getir } = {}): Promise<YedekSonucu<GeriYuklemeSonucu>> {
  const getir = sec.getir ?? fetch
  const ilerle = sec.ilerleme ?? (() => {})
  const sonuc: GeriYuklemeSonucu = { eklenen: 0, guncellenen: 0, birlestirilen: 0, atlanan: 0, cakisanRaporNo: 0, ekYazilan: 0, ekAtlanan: 0, silinen: 0 }
  try {
    // Kullanıcı belgesi önce (hesaplar), sonra ayarlar, dosyalar, raporlar
    const ogeler = (['kullanicilar', 'ayarlar', 'dosyalar', 'raporlar'] as DepoAdi[]).flatMap((depo) => Object.entries(yedek.depolar[depo]).map(([anahtar, deger]) => ({ depo, anahtar, deger })))
    let i = 0
    while (i < ogeler.length) {
      ilerle(`Kayıtlar yazılıyor… ${i}/${ogeler.length}`)
      const parca: typeof ogeler = []
      let boy = 0
      while (i < ogeler.length) {
        const b = metinBoyu(ogeler[i])
        if (parca.length && boy + b > PARCA_BUTCESI) break
        parca.push(ogeler[i]); boy += b; i++
      }
      const r = await jsonYanit<Omit<GeriYuklemeSonucu, 'ekYazilan' | 'ekAtlanan' | 'silinen'>>(await getir(`${base}?islem=yaz`, { method: 'POST', headers: basliklar(token, { 'content-type': 'application/json' }), body: JSON.stringify({ kip, ogeler: parca }), cache: 'no-store' }))
      if (!r.ok) return { ...r, message: `Geri yükleme yarıda kaldı (${i - parca.length}/${ogeler.length} kayıt yazıldı): ${r.message}` }
      sonuc.eklenen += r.j.eklenen; sonuc.guncellenen += r.j.guncellenen; sonuc.birlestirilen += r.j.birlestirilen; sonuc.atlanan += r.j.atlanan; sonuc.cakisanRaporNo += r.j.cakisanRaporNo
    }
    const ekler = Object.entries(yedek.ekler)
    for (let j = 0; j < ekler.length; j++) {
      const [anahtar, e] = ekler[j]
      ilerle(`Ekler yükleniyor… ${j + 1}/${ekler.length}`)
      const r = await jsonYanit<{ yazildi: boolean }>(await getir(`${base}?islem=ek&anahtar=${encodeURIComponent(anahtar)}&kip=${kip}`, { method: 'PUT', headers: basliklar(token, { 'content-type': e.tur, 'x-ek-guncelleme': e.guncelleme }), body: base64Oku(e.veri) as BodyInit, cache: 'no-store' }))
      if (!r.ok) return { ...r, message: `Ek yüklenemedi (${j}/${ekler.length} ek yazıldı): ${r.message}` }
      if (r.j.yazildi) sonuc.ekYazilan++; else sonuc.ekAtlanan++
    }
    ilerle('Tamamlanıyor…')
    const anahtarlar = Object.fromEntries(DEPOLAR.map((d) => [d, Object.keys(yedek.depolar[d])]))
    const b = await jsonYanit<{ silinen: number }>(await getir(`${base}?islem=bitir`, { method: 'POST', headers: basliklar(token, { 'content-type': 'application/json' }), body: JSON.stringify({ kip, anahtarlar, ekler: yedek.eklerDahil ? Object.keys(yedek.ekler) : null }), cache: 'no-store' }))
    if (!b.ok) return b
    sonuc.silinen = b.j.silinen
    return { ok: true, deger: sonuc }
  } catch { return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı; geri yükleme yarıda kalmış olabilir. Aynı yedeği "eksikleri ekle" kipiyle yeniden yüklemek güvenlidir.' } }
}

/** Yedek dosya adı: seres-yedek-2026-12-07-1430.json */
export function yedekDosyaAdi(olusturma: string): string {
  const d = new Date(olusturma)
  const p = (n: number) => String(n).padStart(2, '0')
  return `seres-yedek-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`
}

/* ---------------- son yedek tarihi (bu tarayıcı) ---------------- */
export const SON_YEDEK_ANAHTARI = 'seres-son-yedek'
export const HATIRLATMA_GUN = 7
export function sonYedekOku(): string | null {
  try { const v = localStorage.getItem(SON_YEDEK_ANAHTARI); return v && !Number.isNaN(Date.parse(v)) ? v : null } catch { return null }
}
export function sonYedekYaz(tarih: string): void {
  try { localStorage.setItem(SON_YEDEK_ANAHTARI, tarih) } catch { /* özel pencere / engelli depolama: hatırlatma çalışmaz, yedek yine iner */ }
}
/** Son yedekten bu yana geçen gün; hiç yedek yoksa null. */
export function yedekYasi(son: string | null, simdi = Date.now()): number | null {
  return son ? Math.floor((simdi - Date.parse(son)) / 86_400_000) : null
}
/** Hatırlatma gerekli mi (hiç yedek yok ya da 7 günden eski)? */
export const yedekHatirlat = (son: string | null, simdi = Date.now()) => { const g = yedekYasi(son, simdi); return g === null || g >= HATIRLATMA_GUN }
