/**
 * Ek içerikleri: yerel depo (IndexedDB `blobs`) + kullanıcıya özel sunucu yedeği (/api/case-files).
 *
 * - Ek eklenince içerik önce yerelde saklanır; dosya eşitlenebiliyorsa (caseSync ile aynı kural: gerçek sunucu
 *   oturumu, örnek dosya değil, dosyanın sahibi bu kullanıcı ya da sahipsiz) ~2 sn sonra sunucuya yüklenir.
 *   Yüklenen satır `yedek = kullanıcı` ile işaretlenir; kuyruk = işaretsiz satırlar (sayfa yenilense de sürer).
 *   Ağ hatasında artan aralıklarla yeniden denenir. Sunucu sınırını (5 MB) aşan ek yalnız bu cihazda kalır.
 * - Silinen ekler sunucudan da silinir (bekleyen silmeler localStorage'da, yalnız kimlikler).
 * - Başka cihazdan gelen dosyada yerelde olmayan ek, gösterileceği / rapora gireceği an sunucudan indirilir.
 * İçerik ve dosya adları loglanmaz.
 */
import type { EkMeta } from '@/model/ek'
import { db, getCaseRow } from '@/store/db'
import { useAuthStore } from '@/store/authStore'
import { esitlenebilir } from './caseSyncMerge'
import { ekIdleri, SUNUCU_EK_SINIRI } from './ekler'

const API = '/api/case-files'
const ERTELEME_MS = 2000
const GERI_CEKILME = [5_000, 15_000, 30_000, 60_000, 120_000, 300_000]

function oturum(): { username: string; token: string } | null {
  const u = useAuthStore.getState().user
  return u && !u.token.startsWith('local.') ? { username: u.username, token: u.token } : null
}
const yol = (caseId: string, id?: string) => `${API}?caseId=${encodeURIComponent(caseId)}${id ? `&id=${encodeURIComponent(id)}` : ''}`
const yetki = (token: string) => ({ authorization: `Bearer ${token}` })

/* ---------------- bekleyen silmeler (kullanıcı başına, yalnız kimlik) ---------------- */
const silAnahtari = (u: string) => `seres-ek-silinecek:${u}`
type Silme = { caseId: string; id?: string }
function silinecekler(u: string): Silme[] { try { return JSON.parse(localStorage.getItem(silAnahtari(u)) ?? '[]') as Silme[] } catch { return [] } }
function silinecekYaz(u: string, l: Silme[]) { try { localStorage.setItem(silAnahtari(u), JSON.stringify(l)) } catch { /* dolu */ } }

async function dosyaEsitlenebilir(caseId: string, u: string): Promise<boolean> {
  const row = await getCaseRow(caseId)
  return !!row && esitlenebilir(caseId, row.owner, u)
}

/* ---------------- yerel işlemler ---------------- */
/** Yeni eki yerelde saklar ve sunucu yüklemesini planlar. */
export async function ekKaydet(caseId: string, meta: EkMeta, blob: Blob): Promise<void> {
  await db.blobs.put({ id: meta.id, caseId, name: meta.name, type: meta.type, size: meta.size, blob })
  planla()
}

/** Eki yerelden siler; dosya eşitlenebiliyorsa sunucudan da silinmek üzere sıraya alır. */
export async function ekSil(caseId: string, id: string): Promise<void> {
  try { await db.blobs.delete(id) } catch { /* yok say */ }
  const o = oturum()
  if (o && (await dosyaEsitlenebilir(caseId, o.username))) {
    silinecekYaz(o.username, [...silinecekler(o.username).filter((s) => s.id !== id), { caseId, id }])
    planla()
  }
}

/** Kalıcı silinen dosyanın tüm sunucu ekleri. */
export function sunucuEkleriniSil(caseId: string) {
  const o = oturum()
  if (!o) return
  silinecekYaz(o.username, [...silinecekler(o.username).filter((s) => s.caseId !== caseId), { caseId }])
  planla(500)
}

/** Bu dosyanın ekleri kullanıcının deposundan değil başka yerden okunur (hakim: sunulan raporun ekleri); içerik bu bilgisayarda saklanmaz */
interface EkKaynagi { caseId: string; getir: (id: string) => Promise<Blob | null> }
let kaynak: (EkKaynagi & { bellek: Map<string, Promise<Blob | null>> }) | null = null
export function ekKaynagiAyarla(k: EkKaynagi | null) { kaynak = k && { ...k, bellek: new Map() } }

const indirmeler = new Map<string, Promise<Blob | null>>()
/** Sunucudaki eki indirip yerelde saklar (aynı ek için tek istek). */
function ekIndir(caseId: string, id: string): Promise<Blob | null> {
  const o = oturum()
  if (!o) return Promise.resolve(null)
  const var_ = indirmeler.get(id)
  if (var_) return var_
  const p = (async () => {
    try {
      const r = await fetch(yol(caseId, id), { headers: yetki(o.token), cache: 'no-store' })
      if (r.status !== 200) return null
      const blob = await r.blob()
      const type = (r.headers.get('content-type') ?? blob.type ?? '').split(';')[0]
      const typed = blob.type === type ? blob : new Blob([blob], { type })
      try { await db.blobs.put({ id, caseId, name: id, type, size: typed.size, blob: typed, yedek: o.username }) } catch { /* yok say */ }
      return typed
    } catch { return null } finally { indirmeler.delete(id) }
  })()
  indirmeler.set(id, p)
  return p
}

/** Ekin içeriği: yerelde yoksa (başka cihazdan gelen dosya) sunucudan indirilir. Bulunamazsa null. */
export async function ekBlobu(caseId: string, meta: Pick<EkMeta, 'id' | 'name' | 'type'>): Promise<Blob | null> {
  if (kaynak?.caseId === caseId) {
    const { bellek, getir } = kaynak
    if (!bellek.has(meta.id)) bellek.set(meta.id, getir(meta.id))
    return bellek.get(meta.id)!
  }
  let row
  try { row = await db.blobs.get(meta.id) } catch { /* IndexedDB yok */ }
  if (row) return row.blob
  const b = await ekIndir(caseId, meta.id)
  if (b) try { await db.blobs.update(meta.id, { name: meta.name }) } catch { /* yok say */ }
  return b
}

/** Sunucu yedeği durumu (rozet için). */
export async function ekYedekDurumu(id: string): Promise<'yedekli' | 'bekliyor' | 'buyuk' | 'yerel' | null> {
  const o = oturum()
  try {
    const row = await db.blobs.get(id)
    if (!row) return null
    if (!o) return 'yerel'
    if (row.yedekHata === 'buyuk' || row.size > SUNUCU_EK_SINIRI) return 'buyuk'
    if (row.yedek === o.username) return 'yedekli'
    return (await dosyaEsitlenebilir(row.caseId, o.username)) ? 'bekliyor' : 'yerel'
  } catch { return null }
}

/** DOCX için: rapordaki görsellerin baytları (id → ArrayBuffer). Bulunamayanlar haritada yer almaz. */
export async function raporGorselleri(caseId: string, ogeler: Pick<EkMeta, 'id' | 'name' | 'type'>[]): Promise<Map<string, ArrayBuffer>> {
  const out = new Map<string, ArrayBuffer>()
  for (const o of ogeler) {
    const b = await ekBlobu(caseId, o)
    if (b) out.set(o.id, await b.arrayBuffer())
  }
  return out
}

/** Bir ekin yedek durumu değişince (yüklendi / büyük / geçersiz) rozetler yenilensin diye yayımlanan olay. */
export const EK_YEDEK_OLAYI = 'seres-ek-yedek'
function yedekDurumuDegisti(id: string) { try { window.dispatchEvent(new CustomEvent(EK_YEDEK_OLAYI, { detail: id })) } catch { /* tarayıcı dışı */ } }

/* ---------------- sunucu kuyruğu ---------------- */
let zamanlayici: ReturnType<typeof setTimeout> | undefined
let deneme = 0
let calisiyor = false
function planla(ms = ERTELEME_MS) { clearTimeout(zamanlayici); zamanlayici = setTimeout(() => void ekKuyrugunuIsle(), ms) }

/** Bekleyen silme ve yüklemeleri sırayla işler (aynı anda tek istek). */
export async function ekKuyrugunuIsle(): Promise<void> {
  const o = oturum()
  if (!o || calisiyor) return
  calisiyor = true
  let cevrimdisi = false
  try {
    // 1) silmeler
    for (const s of silinecekler(o.username)) {
      let r: Response
      try { r = await fetch(yol(s.caseId, s.id), { method: 'DELETE', headers: yetki(o.token) }) } catch { cevrimdisi = true; break }
      if (r.status === 401) return
      if (!(r.headers.get('content-type') ?? '').includes('application/json')) { cevrimdisi = true; break } // statik önizleme: API yok
      silinecekYaz(o.username, silinecekler(o.username).filter((x) => !(x.caseId === s.caseId && x.id === s.id)))
    }
    // 2) yüklemeler: bu kullanıcı için yedeklenmemiş, dosyada hâlâ kayıtlı ekler
    if (!cevrimdisi) {
      const bekleyen = await db.blobs.filter((b) => b.yedek !== o.username && !b.yedekHata).toArray().catch(() => [])
      const kayitli = new Map<string, Set<string> | null>()
      for (const b of bekleyen) {
        if (!kayitli.has(b.caseId)) {
          const row = await getCaseRow(b.caseId)
          kayitli.set(b.caseId, row && esitlenebilir(b.caseId, row.owner, o.username) ? ekIdleri(row.data) : null)
        }
        if (!kayitli.get(b.caseId)?.has(b.id)) continue
        if (b.size > SUNUCU_EK_SINIRI) { await db.blobs.update(b.id, { yedekHata: 'buyuk' }); continue }
        let r: Response
        try { r = await fetch(yol(b.caseId, b.id), { method: 'PUT', headers: { ...yetki(o.token), 'content-type': b.type || 'application/octet-stream' }, body: b.blob }) } catch { cevrimdisi = true; break }
        if (r.status === 401) return
        if (!(r.headers.get('content-type') ?? '').includes('application/json')) { cevrimdisi = true; break }
        if (r.status === 200) await db.blobs.update(b.id, { yedek: o.username })
        else if (r.status === 413) await db.blobs.update(b.id, { yedekHata: 'buyuk' })
        else if (r.status === 400) await db.blobs.update(b.id, { yedekHata: 'gecersiz' })
        yedekDurumuDegisti(b.id)
      }
    }
  } finally { calisiyor = false }
  if (cevrimdisi) { planla(GERI_CEKILME[Math.min(deneme, GERI_CEKILME.length - 1)]); deneme++ } else deneme = 0
}

let basladi = false
/** AppShell açılışında bir kez: oturum açılınca / çevrimiçi olunca bekleyenleri işler. */
export function ekEsitlemesiniBaslat(): () => void {
  if (basladi) return () => {}
  basladi = true
  let onceki: string | null = null
  const degisti = () => {
    const u = oturum()?.username ?? null
    if (u === onceki) return
    onceki = u
    if (u) planla(1500)
  }
  degisti()
  const unsub = useAuthStore.subscribe(degisti)
  const online = () => { deneme = 0; planla(500) }
  window.addEventListener('online', online)
  return () => { basladi = false; unsub(); window.removeEventListener('online', online); clearTimeout(zamanlayici) }
}
