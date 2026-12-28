/**
 * Kaza dosyalarının kullanıcıya özel sunucu eşitlemesi (/api/cases).
 *
 * - Yerel kayıt (IndexedDB, 400 ms) her zaman önce yapılır; oturum gerçek bir sunucu token'ıyla açıksa dosya
 *   ~3 sn sonra sunucuya da yüklenir. Bekleyen yüklemeler localStorage'daki eşitleme kaydında (`dirty`) tutulur;
 *   çevrimdışıyken artan aralıklarla yeniden denenir, sayfa yeniden açılınca da kaldığı yerden sürer.
 * - İyimser eşzamanlılık: her dosya için en son eşitlenen sunucu sürümü (`base`) gönderilir; sunucu kopyası o
 *   arada değiştiyse 409 → "çakışma" (kullanıcı: benimkini koru / sunucudakini al / ikisini de tut).
 * - Sunucu yoksa (statik önizleme, demo `local.` token'ı, ağ hatası) sessizce yalnız yerel çalışır.
 * - Örnek dosya ('ornek-excel') ve bu tarayıcıdaki başka kullanıcının dosyaları yüklenmez.
 * - Ek içerikleri (IndexedDB `blobs`) ayrı uç noktayla eşitlenir: lib/ekDepo (/api/case-files). Ek üst verisi dosyanın içindedir.
 * Dosya içeriği hiçbir yerde loglanmaz.
 */
import { create } from 'zustand'
import type { CaseData } from '@/model/case'
import { newId } from '@/model/case'
import { useAuthStore } from '@/store/authStore'
import { getCaseRow, listCases, saveCase } from '@/store/db'
import { download } from '@/lib/io'
import { ozetHash, esitlenebilir, type DosyaEsitleme, type SunucuSatir } from './caseSyncMerge'
import { sunucuEkleriniSil } from './ekDepo'
import { acikEkRapor } from './dosyaDurumu'

const API = '/api/cases'
/** Yerel dosya listesi toplu değişti (yedekten yükleme) — liste bileşeni yeniden okur. */
export const DOSYALAR_DEGISTI = 'seres-dosyalar-degisti'
/** Sunucu, kaydedilen dosyanın aşama geçmişini değiştirdi (ek rapor isteği eklendi, yetkisiz aşama atıldı); açık dosya da güncellensin */
export const SUREC_DEGISTI = 'seres-surec-degisti'
const ERTELEME_MS = 3000
const GERI_CEKILME = [5_000, 15_000, 30_000, 60_000, 120_000, 300_000]

interface SyncStore {
  /** Gerçek sunucu oturumu var mı (demo `local.` token'ı değil) */
  kullanici: string | null
  /** Sunucuya ulaşılamıyor (statik önizleme / ağ yok) */
  cevrimdisi: boolean
  /** Sunucu listesi (son başarılı okuma; çöp kutusundakiler deletedAt ile). null: hiç okunamadı */
  sunucu: SunucuSatir[] | null
  durum: Record<string, DosyaEsitleme>
  /** Bu cihazın son başarılı yüklemesi */
  sonBasari: string | null
  calisiyor: boolean
  /** Yetki hatası (oturum süresi dolmuş) */
  yetkiHatasi: boolean
}

export const useCaseSyncStore = create<SyncStore>()(() => ({ kullanici: null, cevrimdisi: false, sunucu: null, durum: {}, sonBasari: null, calisiyor: false, yetkiHatasi: false }))

/* ---------------- kalıcı eşitleme kaydı (kullanıcı başına) ---------------- */
const anahtar = (u: string) => `seres-esitleme:${u}`
function kaydiOku(u: string): Pick<SyncStore, 'durum' | 'sonBasari' | 'sunucu'> {
  try {
    const j = JSON.parse(localStorage.getItem(anahtar(u)) ?? 'null') as Partial<SyncStore> | null
    return { durum: j?.durum ?? {}, sonBasari: j?.sonBasari ?? null, sunucu: j?.sunucu ?? null }
  } catch { return { durum: {}, sonBasari: null, sunucu: null } }
}
function kaydiYaz() {
  const s = useCaseSyncStore.getState()
  if (!s.kullanici) return
  // Yalnız kimlik / zaman / başlık; dosya içeriği burada tutulmaz
  try { localStorage.setItem(anahtar(s.kullanici), JSON.stringify({ durum: s.durum, sonBasari: s.sonBasari, sunucu: s.sunucu })) } catch { /* dolu / kapalı */ }
}
function durumGuncelle(id: string, f: (d: DosyaEsitleme) => DosyaEsitleme | null) {
  useCaseSyncStore.setState((s) => {
    const d = { ...s.durum }
    const yeni = f(d[id] ?? { base: null })
    if (yeni) d[id] = yeni; else delete d[id]
    return { durum: d }
  })
  kaydiYaz()
}
function sunucuSatiri(satir: SunucuSatir | null, id: string) {
  useCaseSyncStore.setState((s) => {
    if (!s.sunucu) return {}
    const l = s.sunucu.filter((x) => x.id !== id)
    return { sunucu: satir ? [satir, ...l] : l }
  })
}

/* ---------------- ağ ---------------- */
function oturum(): { username: string; token: string } | null {
  const u = useAuthStore.getState().user
  return u && !u.token.startsWith('local.') ? { username: u.username, token: u.token } : null
}
/** Bu tarayıcıda yeni kaydedilen dosyanın sahibi (sunucu oturumu yoksa sahipsiz). */
export function esitlemeSahibi(): string | undefined { return oturum()?.username }

type Yanit = { status: number; j: Record<string, unknown> } | null
async function istek(method: string, query = '', body?: unknown): Promise<Yanit> {
  const o = oturum()
  if (!o) return null
  try {
    const r = await fetch(`${API}${query}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${o.token}` }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) { useCaseSyncStore.setState({ cevrimdisi: true }); return null }
    const j = (await r.json()) as Record<string, unknown>
    useCaseSyncStore.setState({ cevrimdisi: false, yetkiHatasi: r.status === 401 })
    return { status: r.status, j }
  } catch { useCaseSyncStore.setState({ cevrimdisi: true }); return null }
}

/* ---------------- yükleme kuyruğu ---------------- */
let zamanlayici: ReturnType<typeof setTimeout> | undefined
let deneme = 0
let calisiyor = false
function planla(ms = ERTELEME_MS) { clearTimeout(zamanlayici); zamanlayici = setTimeout(() => void kuyruguIsle(), ms) }

/** caseStore yerel kaydından sonra çağırır: içerik değiştiyse dosyayı yükleme kuyruğuna alır. */
export async function kaydedildi(c: CaseData): Promise<void> {
  const o = oturum()
  if (!o) return
  const row = await getCaseRow(c.id)
  if (!esitlenebilir(c.id, row?.owner, o.username)) return
  const h = ozetHash(JSON.stringify(c))
  const st = useCaseSyncStore.getState().durum[c.id]
  if (st && st.hash === h && !st.dirty) return
  durumGuncelle(c.id, (d) => ({ ...d, dirty: true, dirtySince: d.dirtySince ?? new Date().toISOString() }))
  planla()
}

/** Bekleyen dosyaları sırayla yükler (aynı anda tek istek: sunucu dizini yarışsız güncellenir). */
export async function kuyruguIsle(): Promise<void> {
  if (calisiyor) return
  const o = oturum()
  if (!o) return
  calisiyor = true
  useCaseSyncStore.setState({ calisiyor: true })
  let cevrimdisi = false
  try {
    const ids = Object.entries(useCaseSyncStore.getState().durum).filter(([, d]) => d.dirty && !d.conflict && !d.error).map(([id]) => id)
    for (const id of ids) {
      const row = await getCaseRow(id)
      if (!row || !esitlenebilir(id, row.owner, o.username)) { durumGuncelle(id, (d) => (d.base ? { ...d, dirty: false, dirtySince: undefined } : null)); continue }
      const json = JSON.stringify(row.data)
      const h = ozetHash(json)
      const st = useCaseSyncStore.getState().durum[id] ?? { base: null }
      const r = await istek('PUT', '', { case: row.data, baseUpdatedAt: st.base })
      if (!r) { cevrimdisi = true; break }
      if (r.status === 401) break
      if (r.status === 200) {
        const updatedAt = String(r.j.updatedAt)
        // Yükleme sürerken yeni bir değişiklik kaydedildiyse dosya kuyrukta kalır (yeni base ile)
        const simdi = await getCaseRow(id)
        const ayni = !simdi || ozetHash(JSON.stringify(simdi.data)) === h
        let hash = h, sonHal = simdi?.data ?? row.data
        if (simdi && r.j.surec !== undefined) {
          const surec = r.j.surec ?? undefined
          sonHal = { ...simdi.data, surec }
          await saveCase(sonHal, o.username)
          if (ayni) hash = ozetHash(JSON.stringify((await getCaseRow(id))?.data ?? simdi.data))
          try { window.dispatchEvent(new CustomEvent(SUREC_DEGISTI, { detail: { id, surec } })) } catch { /* tarayıcı dışı */ }
        }
        durumGuncelle(id, (d) => ({ base: updatedAt, hash, dirty: !ayni, dirtySince: ayni ? undefined : d.dirtySince }))
        if (!ayni) planla()
        // Rozetler liste yeniden okunana kadar kaybolmasın
        const atama = useCaseSyncStore.getState().sunucu?.find((x) => x.id === id)?.atama, ekRapor = acikEkRapor(sonHal)?.tarih
        sunucuSatiri({ id, title: row.title, updatedAt, size: Number(r.j.size ?? 0), ...(atama ? { atama } : {}), ...(ekRapor ? { ekRapor } : {}) }, id)
        useCaseSyncStore.setState({ sonBasari: new Date().toISOString() })
        kaydiYaz()
      } else if (r.status === 409) {
        const srv = r.j.server as { case: CaseData; updatedAt: string } | undefined
        if (srv && ozetHash(JSON.stringify(srv.case)) === h) durumGuncelle(id, () => ({ base: srv.updatedAt, hash: h }))
        else if (srv) { cakismaKopyalari.set(id, srv.case); durumGuncelle(id, (d) => ({ ...d, conflict: { serverUpdatedAt: srv.updatedAt } })) }
      } else {
        durumGuncelle(id, (d) => ({ ...d, error: String(r.j.error ?? `HTTP ${r.status}`) }))
      }
    }
  } finally {
    calisiyor = false
    useCaseSyncStore.setState({ calisiyor: false })
  }
  if (cevrimdisi) { planla(GERI_CEKILME[Math.min(deneme, GERI_CEKILME.length - 1)]); deneme++ }
  else deneme = 0
}

/* ---------------- sunucu listesi ---------------- */
/** Sunucu listesini okur; bu cihazın sahibi olduğu ama hiç yüklenmemiş dosyaları kuyruğa alır, başka cihazda
 *  güncellenmiş (bu cihazda değişmemiş) dosyaları sessizce indirir (açık dosya hariç: kullanıcı "güncelle" der). */
export async function listeyiYenile(acikId?: string): Promise<void> {
  const o = oturum()
  if (!o) return
  const r = await istek('GET')
  if (!r || r.status !== 200) return
  const sunucu = (r.j.cases as SunucuSatir[]) ?? []
  useCaseSyncStore.setState({ sunucu })
  kaydiYaz()
  const sm = new Map(sunucu.map((s) => [s.id, s]))
  let kuyruk = false
  for (const row of await listCases()) {
    if (!esitlenebilir(row.id, row.owner, o.username)) continue
    const st = useCaseSyncStore.getState().durum[row.id]
    const srv = sm.get(row.id)
    if (st?.dirty || st?.conflict) { kuyruk = kuyruk || !!st.dirty; continue }
    if (!srv && !st?.base && row.owner === o.username) { durumGuncelle(row.id, (d) => ({ ...d, dirty: true, dirtySince: d.dirtySince ?? new Date().toISOString() })); kuyruk = true }
    else if (srv && !srv.deletedAt && !st?.base) { durumGuncelle(row.id, (d) => ({ ...d, dirty: true, dirtySince: d.dirtySince ?? new Date().toISOString() })); kuyruk = true }
    else if (srv && !srv.deletedAt && st?.base && srv.updatedAt !== st.base && row.id !== acikId) await indir(row.id)
  }
  if (kuyruk) planla(500)
}

/* ---------------- kullanıcı işlemleri ---------------- */
const cakismaKopyalari = new Map<string, CaseData>()

/** Sunucu kopyasını indirip yerelde kaydeder (eşitlenmiş olarak). */
export async function indir(id: string): Promise<CaseData | null> {
  const o = oturum()
  const r = await istek('GET', `?id=${encodeURIComponent(id)}`)
  if (!o || !r || r.status !== 200) return null
  const c = r.j.case as CaseData
  await saveCase(c, o.username)
  const kayitli = await getCaseRow(id)
  durumGuncelle(id, () => ({ base: String(r.j.updatedAt), hash: ozetHash(JSON.stringify(kayitli?.data ?? c)) }))
  cakismaKopyalari.delete(id)
  return c
}

/** Sahipsiz (eski) ya da yalnız bu cihazdaki dosyayı bu kullanıcı adına sunucuya yükler. */
export async function yukle(id: string): Promise<void> {
  const o = oturum()
  const row = await getCaseRow(id)
  if (!o || !row || !esitlenebilir(id, row.owner, o.username)) return
  if (!row.owner) await saveCase(row.data, o.username)
  durumGuncelle(id, (d) => ({ ...d, dirty: true, error: undefined, dirtySince: d.dirtySince ?? new Date().toISOString() }))
  await kuyruguIsle()
}

/** Hata (ör. boyut sınırı) sonrası yeniden dene. */
export async function yenidenDene(id: string): Promise<void> {
  durumGuncelle(id, (d) => ({ ...d, error: undefined, dirty: true }))
  await kuyruguIsle()
}

export type CakismaSecimi = 'benim' | 'sunucu' | 'ikisi'
/**
 * Çakışmayı çözer. 'benim': bu cihazdaki sürüm sunucunun üstüne yazılır. 'sunucu': sunucu sürümü indirilir
 * (bu cihazdaki değişiklikler bırakılır). 'ikisi': bu cihazdaki sürüm yeni kimlikle kopya olur, asıl kimliğe
 * sunucu sürümü gelir. Dönüş: yerelde değişen dosyalar (açık dosyaysa çağıran yeniden yükler).
 */
export async function cakismaCoz(id: string, secim: CakismaSecimi): Promise<{ asil: CaseData | null; kopya?: CaseData }> {
  const o = oturum()
  const st = useCaseSyncStore.getState().durum[id]
  if (!o || !st?.conflict) return { asil: null }
  if (secim === 'benim') {
    durumGuncelle(id, (d) => ({ ...d, base: d.conflict!.serverUpdatedAt, conflict: undefined, dirty: true }))
    await kuyruguIsle()
    cakismaKopyalari.delete(id)
    return { asil: null }
  }
  let kopya: CaseData | undefined
  if (secim === 'ikisi') {
    const row = await getCaseRow(id)
    if (row) {
      kopya = { ...row.data, id: newId(), title: `${row.data.title || 'Dosya'} (bu cihazdaki kopya)`, updatedAt: new Date().toISOString() }
      await saveCase(kopya, o.username)
      durumGuncelle(kopya.id, () => ({ base: null, dirty: true, dirtySince: new Date().toISOString() }))
    }
  }
  durumGuncelle(id, (d) => ({ ...d, conflict: undefined, dirty: false, dirtySince: undefined }))
  const asil = await indir(id)
  if (!asil) durumGuncelle(id, (d) => ({ ...d, conflict: st.conflict })) // indirilemedi: çakışma sürer
  if (kopya) planla(500)
  return { asil, kopya }
}

/** Sunucudaki kopyayı çöp kutusuna taşır (30 gün). */
export async function sunucudanSil(id: string): Promise<boolean> {
  const r = await istek('DELETE', `?id=${encodeURIComponent(id)}`)
  if (!r || (r.status !== 200 && r.status !== 404)) return false
  durumGuncelle(id, () => null)
  await listeyiYenile()
  return true
}
/** Çöp kutusundan geri alır ve indirir. */
export async function geriYukle(id: string): Promise<CaseData | null> {
  const r = await istek('POST', `?id=${encodeURIComponent(id)}&islem=geriYukle`)
  if (!r || r.status !== 200) return null
  const c = await indir(id)
  await listeyiYenile()
  return c
}
/** Çöp kutusundan kalıcı siler. */
export async function kaliciSil(id: string): Promise<boolean> {
  const r = await istek('DELETE', `?id=${encodeURIComponent(id)}&kalici=1`)
  if (!r || r.status !== 200) return false
  sunucuEkleriniSil(id)
  await listeyiYenile()
  return true
}
/** Yerelden silinen dosyanın eşitleme kaydını unutur (sunucudaysa "yalnız sunucuda" olarak görünür). */
export function yereldenSilindi(id: string) { durumGuncelle(id, () => null) }

/* ---------------- yedek ---------------- */
/** Bu tarayıcıdaki tüm dosyalar tek JSON dizisi olarak (ekler hariç). */
export async function tumunuJsonIndir(): Promise<number> {
  const rows = await listCases()
  const tarih = new Date().toISOString().slice(0, 10)
  download(`seres-dosyalar-${tarih}.json`, new Blob([JSON.stringify(rows.map((r) => r.data), null, 1)], { type: 'application/json' }))
  return rows.length
}
/** "Tümünü JSON olarak indir" yedeğini geri yükler. Dizi değilse null (tek dosya içe aktarma yoluna düşer). Yerelde daha yeni olan dosya ezilmez. */
export async function jsonYedeginiYukle(file: File): Promise<{ eklenen: number; atlanan: number } | null> {
  let j: unknown
  try { j = JSON.parse(await file.text()) } catch { return null }
  if (!Array.isArray(j)) return null
  let eklenen = 0, atlanan = 0
  for (const c of j as CaseData[]) {
    if (!c || typeof c.id !== 'string' || !c.dosya || !Array.isArray(c.factorEntries)) { atlanan++; continue }
    const var_ = await getCaseRow(c.id)
    if (var_ && (var_.updatedAt ?? '') >= (c.updatedAt ?? '')) { atlanan++; continue }
    await saveCase(c, esitlemeSahibi())
    await kaydedildi(c)
    eklenen++
  }
  try { window.dispatchEvent(new Event(DOSYALAR_DEGISTI)) } catch { /* tarayıcı dışı */ }
  return { eklenen, atlanan }
}

/* ---------------- başlatma ---------------- */
let basladi = false
/** AppShell açılışında bir kez: oturum değişimini izler, çevrimiçi olunca / sekme gizlenirken kuyruğu işler. */
export function esitlemeyiBaslat(): () => void {
  if (basladi) return () => {}
  basladi = true
  const kullaniciDegisti = () => {
    const o = oturum()
    const onceki = useCaseSyncStore.getState().kullanici
    if ((o?.username ?? null) === onceki) return
    clearTimeout(zamanlayici)
    if (!o) { useCaseSyncStore.setState({ kullanici: null, sunucu: null, durum: {}, sonBasari: null, cevrimdisi: false, yetkiHatasi: false }); return }
    useCaseSyncStore.setState({ kullanici: o.username, cevrimdisi: false, yetkiHatasi: false, ...kaydiOku(o.username) })
    void listeyiYenile(localStorage.getItem('seres-last-case') ?? undefined).then(() => kuyruguIsle())
  }
  kullaniciDegisti()
  const unsub = useAuthStore.subscribe(kullaniciDegisti)
  const online = () => { deneme = 0; void kuyruguIsle() }
  const gizlendi = () => { if (document.visibilityState === 'hidden' && Object.values(useCaseSyncStore.getState().durum).some((d) => d.dirty)) void kuyruguIsle() }
  window.addEventListener('online', online)
  document.addEventListener('visibilitychange', gizlendi)
  return () => { basladi = false; unsub(); window.removeEventListener('online', online); document.removeEventListener('visibilitychange', gizlendi); clearTimeout(zamanlayici) }
}

/** Test / bileşen erişimi için: çakışmadaki sunucu kopyası (bellekte, varsa). */
export const cakismaKopyasi = (id: string) => cakismaKopyalari.get(id) ?? null
