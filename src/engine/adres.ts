/**
 * Kaza yeri adresi — saf yardımcılar (arayüzsüz, ağsız; birim testleri tests/unit/adres.test.ts).
 *
 * Veri modeli (tek kaynak):
 *  - il / ilçe: `dosya.il`, `dosya.ilce` (Excel Giriş!M8–M9 = Grş 1 1.4 / 1.5; yerleşim, nüfus, istatistik buradan okur)
 *  - mahalle / köy: `kazaYeri.mahalle` (Grş 1 1.6; boşsa Giriş'teki `dosya.mahalle` gösterilir)
 *  - cadde / sokak: `kazaYeri.caddeSokak` (yeni), no / km / mevki: `kazaYeri.noKmMevki` (yeni)
 *  - 1.7 Adres: `kazaYeri.adres` — parçalardan kendiliğinden oluşur, elle düzeltilebilir (eski dosyalarda yalnız bu alan vardır)
 *  - koordinat: `kazaYeri.konum` {lat, lon}
 */
import { trUpper } from './excel-compat'
import { resolveIlce } from './yerlesim'

export interface AdresParcalari { caddeSokak?: unknown; noKmMevki?: unknown }
const metin = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim())

/** Yalnız sayı (ör. "120", "12A", "5/1") yazılan kapı numarasına "No:" öneki eklenir; "km 12+300", "Mevki" vb. olduğu gibi kalır. */
export function noBicimle(v: unknown): string {
  const s = metin(v)
  return /^\d+[A-Za-zÇĞİÖŞÜçğıöşü]?(\s*\/\s*\d+[A-Za-z]?)?$/.test(s) ? `No: ${s}` : s
}

/** 1.7 Adres = cadde / sokak + no / km / mevki: ("Atatürk Bulvarı", "120") → "Atatürk Bulvarı No: 120". */
export function adresBirlestir(p: AdresParcalari): string {
  return [metin(p.caddeSokak), noBicimle(p.noKmMevki)].filter(Boolean).join(' ')
}

/**
 * Bir parça değişince 1.7 Adres'in yeni değeri. Adres boşsa ya da önceki parçalardan oluşmuş değere eşitse (elle
 * değiştirilmemişse) yeniden oluşturulur; elle yazılmış adres (eski dosyalar dahil) korunur → `undefined` (dokunma).
 */
export function adresGuncelle(adres: unknown, eski: AdresParcalari, yeni: AdresParcalari): string | undefined {
  const a = metin(adres)
  if (a && a !== adresBirlestir(eski)) return undefined
  const s = adresBirlestir(yeni)
  return s === a ? undefined : s
}

/** Adres elle değiştirilmiş mi (parçalardan oluşan değerden farklı ve parçalar dolu)? */
export const adresElleMi = (adres: unknown, p: AdresParcalari) => { const b = adresBirlestir(p); return !!b && metin(adres) !== '' && metin(adres) !== b }

/** 1.12 Tam adres önerisi: "Kızılay Mahallesi, Atatürk Bulvarı No: 120, Çankaya / Ankara". */
export function tamAdresBirlestir(x: { il?: unknown; ilce?: unknown; mahalle?: unknown; adres?: unknown }): string {
  const yer = [metin(x.ilce), metin(x.il)].filter(Boolean).join(' / ')
  return [metin(x.mahalle), metin(x.adres), yer].filter(Boolean).join(', ')
}

/* ---------------- arama / eşleme (il, ilçe, mahalle) ---------------- */

/** Türkçe büyük/küçük harf, noktalı/noktasız I ve aksan duyarsız anahtar: "istanbul" = "İSTANBUL" = "Istanbul". */
export const aramaAnahtari = (s: unknown): string =>
  trUpper(metin(s)).replace(/İ/g, 'I').normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Seçenekleri sorguya göre süzer: önce baştan eşleşenler, sonra kelime başı, sonra içerenler (sıra korunur). */
export function aramaFiltrele(secenekler: readonly string[], sorgu: string, sinir = 50): string[] {
  const q = aramaAnahtari(sorgu)
  if (!q) return secenekler.slice(0, sinir)
  const bas: string[] = [], kelime: string[] = [], icinde: string[] = []
  for (const s of secenekler) {
    const k = aramaAnahtari(s)
    if (k.startsWith(q)) bas.push(s)
    else if (k.split(/[\s/()-]+/).some((w) => w.startsWith(q))) kelime.push(s)
    else if (k.includes(q)) icinde.push(s)
  }
  return [...bas, ...kelime, ...icinde].slice(0, sinir)
}

/** Yazılan metni listedeki tam ada çevirir (harf / aksan duyarsız tam eşleşme); yoksa undefined. */
export function secenekEslestir(secenekler: readonly string[], v: unknown): string | undefined {
  const k = aramaAnahtari(v)
  return k ? secenekler.find((s) => aramaAnahtari(s) === k) : undefined
}

/** İlçe: eski Excel biçimleri ("06 Gölbaşı", "Kazan", "Ayaş Merkez") dahil güncel listedeki ada. */
export function ilceEslestir(il: string | undefined, ilceler: readonly string[], v: unknown): string | undefined {
  return secenekEslestir(ilceler, v) ?? resolveIlce(il, metin(v), ilceler)
}

/** Mahalle: "Kızılay", "KIZILAY MAH.", "Kızılay Mahallesi" → listedeki "Kızılay Mahallesi"; köy için "X Köyü". */
export function mahalleEslestir(mahalleler: readonly string[], v: unknown): string | undefined {
  const kok = (s: string) => aramaAnahtari(s).replace(/\s*\(.*\)$/, '').replace(/\s+(MAHALLESI|MAH\.?|KOYU|KOY|MEZRASI)$/, '').trim()
  const k = kok(metin(v))
  return k ? mahalleler.find((m) => kok(m) === k) : undefined
}

/* ---------------- koordinat ---------------- */

export type Koordinat = { lat: number; lon: number }
/** Türkiye'yi çevreleyen kutu (uyarı için; dışarıdaki koordinat da kaydedilebilir). */
export const TURKIYE_KUTUSU = { latMin: 35.8, latMax: 42.2, lonMin: 25.6, lonMax: 44.9 }

/** Tek bir ondalık derece: "40,0186", "40.0186", "40,0186°", "-3.5". Binlik ayracı kabul edilmez. */
export function dereceCoz(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  const s = metin(v).replace(/°/g, '').replace(/\s/g, '')
  if (!/^[+-]?\d{1,3}([.,]\d+)?$/.test(s)) return undefined
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}

/**
 * Yapıştırılan koordinat çifti: "40.018600, 32.340400", "40,0186 32,3404", "40,0186; 32,3404",
 * "40.0186 K 32.3404 D" (K/G/D/B ya da N/S/E/W). Enlem önce. Geçersizse null.
 */
export function koordinatCiftiCoz(v: unknown): Koordinat | null {
  const s = metin(v).replace(/°/g, ' ')
  // "40,1" tek bir enlemdir (çift değil): çift için boşluk / ";" ya da en az iki ayraç gerekir
  if (!/[\s;]/.test(s) && (s.match(/[.,]/g)?.length ?? 0) < 2) return null
  const m = /^\s*([+-]?\d{1,2}(?:[.,]\d+)?)\s*([KGNS])?\s*[,;\s]\s*([+-]?\d{1,3}(?:[.,]\d+)?)\s*([DBEW])?\s*$/i.exec(s)
  if (!m) return null
  let lat = Number(m[1].replace(',', '.')), lon = Number(m[3].replace(',', '.'))
  if (m[2] && /[GS]/i.test(m[2])) lat = -Math.abs(lat)
  if (m[4] && /[BW]/i.test(m[4])) lon = -Math.abs(lon)
  return koordinatGecerli({ lat, lon }) ? { lat: yuvarla6(lat), lon: yuvarla6(lon) } : null
}

export const yuvarla6 = (x: number) => Math.round(x * 1e6) / 1e6
export const koordinatGecerli = (k: { lat?: unknown; lon?: unknown } | null | undefined): k is Koordinat =>
  !!k && typeof k.lat === 'number' && typeof k.lon === 'number' && Number.isFinite(k.lat) && Number.isFinite(k.lon) && Math.abs(k.lat) <= 90 && Math.abs(k.lon) <= 180

/** Enlem / boylam denetimi: hata (kaydedilmez) ya da uyarı (Türkiye dışı; kaydedilir). */
export function koordinatDenetle(lat: number | undefined, lon: number | undefined): { hata?: string; uyari?: string } {
  if (lat === undefined || lon === undefined) return {}
  if (Math.abs(lat) > 90) return { hata: 'Enlem −90 ile 90 arasında olmalı.' }
  if (Math.abs(lon) > 180) return { hata: 'Boylam −180 ile 180 arasında olmalı.' }
  const t = TURKIYE_KUTUSU
  if (lat < t.latMin || lat > t.latMax || lon < t.lonMin || lon > t.lonMax) {
    const ters = lon >= t.latMin && lon <= t.latMax && lat >= t.lonMin && lat <= t.lonMax
    return { uyari: ters ? 'Koordinat Türkiye dışında — enlem ile boylam yer değiştirmiş olabilir.' : 'Koordinat Türkiye sınırları dışında görünüyor.' }
  }
  return {}
}

/** 6 ondalık (≈ 0,1 m) ile gösterim: 40.0186 → "40,018600". */
export const derece6 = (x: number | undefined | null) => (typeof x === 'number' && Number.isFinite(x) ? x.toFixed(6).replace('.', ',') : '')

/* ---------------- cihaz konumu ---------------- */

/** navigator.geolocation hata kodu → açıklama (1 izin yok, 2 konum yok, 3 zaman aşımı; 0 = desteklenmiyor, -1 = güvensiz bağlantı). */
export function cihazKonumuHatasi(kod: number): string {
  switch (kod) {
    case -1: return 'Cihaz konumu yalnız güvenli bağlantıda (https) alınabilir.'
    case 0: return 'Bu tarayıcı konum hizmetini desteklemiyor.'
    case 1: return 'Konum izni verilmedi. Tarayıcının adres çubuğundaki konum simgesinden ya da site ayarlarından bu siteye konum izni verin.'
    case 2: return 'Cihazın konumu belirlenemedi (GPS / ağ konumu yok). Konum hizmetlerinin açık olduğunu denetleyin.'
    case 3: return 'Konum zamanında alınamadı (zaman aşımı). Açık alanda yeniden deneyin ya da haritadan işaretleyin.'
    default: return 'Konum alınamadı.'
  }
}

/* ---------------- Nominatim (yalnız kullanıcı düğmeye basınca) ---------------- */

/** Nominatim `address` nesnesi (addressdetails=1). Türkiye'de il çoğunlukla `province`, ilçe `town` / `county`, mahalle `quarter` / `suburb`. */
export type NominatimAdres = Partial<Record<'province' | 'state' | 'city' | 'town' | 'county' | 'city_district' | 'district' | 'municipality' | 'suburb' | 'quarter' | 'neighbourhood' | 'village' | 'hamlet' | 'road' | 'pedestrian' | 'footway' | 'path' | 'house_number' | 'postcode' | 'country_code', string>>

export interface AdresOnerisi { il?: string; ilce?: string; mahalle?: string; caddeSokak?: string; noKmMevki?: string }

/**
 * Nominatim sonucunu uygulama alanlarına çevirir. İl / ilçe yalnız yerel listeyle eşleşirse yazılır
 * (yanlış eşleşme yerine boş); mahalle ham adıyla gelir (bileşen yerel mahalle listesiyle eşler).
 */
export function nominatimAdresCoz(a: NominatimAdres, iller: readonly string[], ilceleriGetir: (il: string) => readonly string[]): AdresOnerisi {
  const out: AdresOnerisi = {}
  for (const aday of [a.province, a.city, a.state]) { const il = secenekEslestir(iller, aday?.replace(/\s+(İli|ili|Province)$/, '')); if (il) { out.il = il; break } }
  if (out.il) {
    const ilceler = ilceleriGetir(out.il)
    for (const aday of [a.town, a.county, a.city_district, a.district, a.municipality, a.city]) {
      const ilce = aday ? ilceEslestir(out.il, ilceler, aday.replace(/\s+(İlçesi|ilçesi)$/, '')) : undefined
      if (ilce) { out.ilce = ilce; break }
    }
    // Merkez ilçeler: Nominatim il adını ilçe olarak döndürür ("Ankara" değil; ör. "Bolu" → "Merkez")
    if (!out.ilce && ilceler.includes('Merkez') && [a.town, a.county, a.city].some((x) => x && aramaAnahtari(x) === aramaAnahtari(out.il))) out.ilce = 'Merkez'
  }
  const mah = a.quarter ?? a.suburb ?? a.neighbourhood ?? a.village ?? a.hamlet
  if (mah) out.mahalle = metin(mah)
  const yol = a.road ?? a.pedestrian ?? a.footway ?? a.path
  if (yol) out.caddeSokak = metin(yol)
  if (a.house_number) out.noKmMevki = metin(a.house_number)
  return out
}

/** İleri arama sorgusu (yalnız dolu parçalar): "Atatürk Bulvarı 120, Kızılay Mahallesi, Çankaya, Ankara". */
export function aramaSorgusu(x: { caddeSokak?: unknown; noKmMevki?: unknown; mahalle?: unknown; ilce?: unknown; il?: unknown; serbest?: unknown }): string {
  const s = metin(x.serbest)
  if (s) return [s, metin(x.ilce), metin(x.il)].filter(Boolean).join(', ')
  const no = metin(x.noKmMevki)
  return [[metin(x.caddeSokak), /^\d/.test(no) ? no : ''].filter(Boolean).join(' '), metin(x.mahalle), metin(x.ilce), metin(x.il)].filter(Boolean).join(', ')
}

/* ---------------- yönetici ayarı ---------------- */

/** Ayarlar › Genel › Kaza yeri adresi ve konum */
export interface AdresAyar {
  /**
   * Çevrimiçi adres arama (OpenStreetMap Nominatim): "Koordinattan adresi doldur" ve "Adresi haritada bul".
   * Açıkken bile istek yalnız kullanıcı düğmeye bastığında ve bildirimle gönderilir. Varsayılan KAPALI: kaza
   * koordinatı / sokak adresi üçüncü tarafa (yurt dışı sunucu) gider; kurum kararıyla açılmalıdır.
   */
  cevrimiciArama: boolean
  /** Koordinattan yaklaşık eğim (engine/egim): yalnız düğmeyle; sunucular kesin koordinatı değil harita karesini görür. Varsayılan açık. */
  egimHesabi: boolean
}
export const ADRES_AYAR_VARSAYILAN: AdresAyar = { cevrimiciArama: false, egimHesabi: true }
export const adresAyarBirlestir = (p: Partial<AdresAyar> | null | undefined): AdresAyar => ({ ...ADRES_AYAR_VARSAYILAN, ...(p ?? {}), cevrimiciArama: p?.cevrimiciArama === true, egimHesabi: p?.egimHesabi !== false })
