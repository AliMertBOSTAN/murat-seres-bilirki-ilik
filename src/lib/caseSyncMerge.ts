/**
 * Kaza dosyası eşitlemesinin saf mantığı (tarayıcı / ağ bağımlılığı yok; birim testli).
 * Yerel (IndexedDB) liste + sunucu listesi + dosya başına eşitleme durumu → rozetli tek liste.
 */

export const ORNEK_ID = 'ornek-excel'
export const ESKI_BEKLEYEN_MS = 24 * 60 * 60 * 1000

export interface YerelSatir { id: string; title: string; updatedAt: string; owner?: string }
/** `atama`: veri girişi kullanıcısının bu kullanıcıya (bilirkişi) atadığı dosya (sunucu: _atamaCore.ts) */
export interface SunucuSatir { id: string; title: string; updatedAt: string; size: number; deletedAt?: string; /** Mahkeme ek rapor istedi (tarih) */ ekRapor?: string; atama?: { atayan: string; atanmaTarihi: string; durum: 'atandi' | 'inceleniyor'; not?: string } }
/** Dosya başına eşitleme kaydı (localStorage, kullanıcıya göre). `base`: en son eşitlenen sunucu sürümü (sunucunun updatedAt'i). */
export interface DosyaEsitleme { base: string | null; hash?: string; dirty?: boolean; dirtySince?: string; conflict?: { serverUpdatedAt: string }; error?: string }

export type SyncDurum =
  | 'esit' // ☁ eşitlendi
  | 'bekliyor' // ⟳ yüklenmeyi bekliyor
  | 'cakisma' // ⚠ iki tarafta da değişmiş
  | 'hata' // sunucu reddetti (ör. boyut sınırı)
  | 'yerel' // yalnız bu cihazda
  | 'sunucu' // yalnız sunucuda → indir
  | 'sunucuYeni' // sunucu kopyası daha yeni (başka cihazdan)
  | 'baska' // bu tarayıcıda başka kullanıcının dosyası (eşitlenmez)
  | 'ornek' // örnek dosya (eşitlenmez)
  | 'cevrimdisi' // sunucu durumu bilinmiyor

export interface BirlesikSatir { id: string; title: string; updatedAt: string; durum: SyncDurum; yerel: boolean; owner?: string; sunucu?: SunucuSatir; dirtySince?: string; error?: string }

/** Bu kullanıcı adına sunucuya yüklenebilir mi? (örnek dosya ve başka kullanıcının dosyası hayır; sahipsiz eski dosya evet) */
export function esitlenebilir(id: string, owner: string | undefined, kullanici: string | null): boolean {
  return !!kullanici && id !== ORNEK_ID && (!owner || owner === kullanici)
}

/**
 * Yerel ve sunucu listelerini birleştirir. `sunucu === null`: sunucuya ulaşılamadı (ya da oturum yok) —
 * yalnız yerel satırlar, son bilinen eşitleme durumuyla. Çöp kutusundaki sunucu kayıtları listeye girmez (bkz. copKutusu).
 */
export function birlestir(yerel: YerelSatir[], sunucu: SunucuSatir[] | null, durum: Record<string, DosyaEsitleme>, kullanici: string | null): BirlesikSatir[] {
  const aktif = new Map((sunucu ?? []).filter((s) => !s.deletedAt).map((s) => [s.id, s]))
  const out: BirlesikSatir[] = []
  for (const r of yerel) {
    const st = durum[r.id]
    const srv = aktif.get(r.id)
    const satir: BirlesikSatir = { id: r.id, title: r.title, updatedAt: r.updatedAt, yerel: true, owner: r.owner, sunucu: srv, dirtySince: st?.dirtySince, error: st?.error, durum: 'cevrimdisi' }
    if (r.id === ORNEK_ID) satir.durum = 'ornek'
    else if (kullanici && r.owner && r.owner !== kullanici) satir.durum = 'baska'
    else if (!kullanici) satir.durum = 'cevrimdisi'
    else if (st?.conflict) satir.durum = 'cakisma'
    else if (st?.error) satir.durum = 'hata'
    else if (st?.dirty) satir.durum = 'bekliyor'
    else if (sunucu === null) satir.durum = st?.base ? 'esit' : 'cevrimdisi'
    else if (!srv) satir.durum = 'yerel'
    else if (!st?.base) satir.durum = 'bekliyor' // aynı kimlik sunucuda var ama bu cihaz hiç eşitlememiş: yükleme denemesi karar verir
    else if (srv.updatedAt === st.base) satir.durum = 'esit'
    else satir.durum = 'sunucuYeni'
    out.push(satir)
  }
  if (kullanici && sunucu) {
    const yerelIds = new Set(yerel.map((r) => r.id))
    for (const s of aktif.values()) if (!yerelIds.has(s.id)) out.push({ id: s.id, title: s.title || '(başlıksız)', updatedAt: s.updatedAt, durum: 'sunucu', yerel: false, sunucu: s })
  }
  return out.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
}

/** Sunucu çöp kutusu (en yeni silinen üstte). */
export function copKutusu(sunucu: SunucuSatir[] | null): SunucuSatir[] {
  return (sunucu ?? []).filter((s) => s.deletedAt).sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? ''))
}

/** Yedek uyarıları: yalnız bu cihazda olan dosyalar, 24 saatten eski yüklenmemiş değişiklikler, çakışmalar. */
export function uyarilar(satirlar: BirlesikSatir[], now = Date.now()): { yalnizYerel: number; eskiBekleyen: number; cakisma: number } {
  let yalnizYerel = 0, eskiBekleyen = 0, cakisma = 0
  for (const s of satirlar) {
    if (s.durum === 'yerel') yalnizYerel++
    if ((s.durum === 'bekliyor' || s.durum === 'hata' || s.durum === 'cakisma') && s.dirtySince && now - Date.parse(s.dirtySince) > ESKI_BEKLEYEN_MS) eskiBekleyen++
    if (s.durum === 'cakisma') cakisma++
  }
  return { yalnizYerel, eskiBekleyen, cakisma }
}

/** Son sunucu yedeği: sunucudaki en yeni kayıt zamanı (yoksa bu cihazın son başarılı yüklemesi). */
export function sonYedek(sunucu: SunucuSatir[] | null, yerelSon?: string | null): string | null {
  const t = (sunucu ?? []).filter((s) => !s.deletedAt).map((s) => s.updatedAt)
  if (yerelSon) t.push(yerelSon)
  return t.length ? t.reduce((a, b) => (a > b ? a : b)) : null
}

/** Kısa içerik özeti (FNV-1a 32 bit, iki tur) — "değişti mi?" denetimi için; güvenlik amaçlı değil. */
export function ozetHash(s: string): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ s.length
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = Math.imul(h2 ^ c, 0x5bd1e995)
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + s.length.toString(36)
}
