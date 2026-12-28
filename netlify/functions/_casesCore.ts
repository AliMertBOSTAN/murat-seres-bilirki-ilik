/**
 * Kaza dosyalarının sunucu deposu (Netlify Blobs 'cases', güçlü tutarlılık; yerelde .local-data/cases).
 *
 * Gizlilik: dosyalar kişisel veri içerir. Her kayıt yalnız sahibinin oturumuyla okunur / yazılır; anahtarlar
 * kullanıcı adıyla ad alanına ayrılır (`u/<kullanıcı>/…`). Yönetici dahil başka kimse içeriği okuyamaz
 * (yönetici yalnız kullanıcı başına dosya SAYISINI görebilir). Dosya içeriği hiçbir yerde loglanmaz.
 *
 * Anahtarlar:
 *   u/<kullanıcı>/index          → { cases: { [id]: Ozet } }  (liste; çöp kutusundakiler deletedAt ile)
 *   u/<kullanıcı>/c/<id>         → { case, updatedAt, size, deletedAt? }
 *   u/<kullanıcı>/f/<id>/<ek>    → ikili ekler (/api/case-files; bkz. _caseFilesCore.ts)
 *   ist/<id>                     → dosyanın ANONİM istatistik kaydı (_istatistikCore.ts; ad, kimlik, plaka, adres, dosya no yok)
 *   meta/sayac                   → { [kullanıcı]: dosya sayısı } (yalnız yönetici özeti; içerik yok)
 *
 * Uç nokta /api/cases:
 *   GET                       → { cases: Ozet[], serverTime }        (çöp kutusundakiler deletedAt ile)
 *   GET ?id=                  → { case, updatedAt, size }            (çöpteki dosya 404)
 *   PUT { case, baseUpdatedAt, force? } → { ok, updatedAt, size }   (iyimser eşzamanlılık: 409 + sunucu kopyası)
 *   DELETE ?id=               → çöp kutusuna taşır (30 gün)          · DELETE ?id=&kalici=1 → kalıcı siler
 *   POST ?id=&islem=geriYukle → çöp kutusundan geri alır
 *   GET ?ozet=1 (yönetici)    → { sayac: { [kullanıcı]: n } }
 *
 * `updatedAt` sunucunun verdiği kayıt zamanıdır (cihaz saatlerinden bağımsız, tekdüze artar) ve eşzamanlılık
 * belirteci olarak kullanılır; dosyanın kendi `case.updatedAt` alanı olduğu gibi saklanır.
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, type Secrets } from './_usersCore.ts'
import { acikEkRapor } from '../../src/lib/dosyaDurumu.ts'

export interface CasesKV extends KV { delete?: (key: string) => Promise<void> }

export const DOSYA_SINIRI = 5 * 1024 * 1024 // 5 MB (JSON, UTF-8). Netlify Functions istek gövdesi sınırı ~6 MB.
export const COP_SURESI_GUN = 30
const COP_MS = COP_SURESI_GUN * 24 * 60 * 60 * 1000

export interface Ozet { id: string; title: string; updatedAt: string; size: number; deletedAt?: string; /** Mahkeme ek rapor istedi (tarih); dosya yeniden sunulunca kalkar */ ekRapor?: string }
interface Index { cases: Record<string, Ozet> }
interface Kayit { case: Record<string, unknown>; updatedAt: string; size: number; deletedAt?: string; /** Son değişiklik yalnız sunucunun eklediği aşamaysa (hakimin ek rapor isteği) önceki sürüm: ona dayanan kayıt çakışma sayılmaz, aşama birleştirilir */ asamaOncesi?: string }

const ID = /^[A-Za-z0-9][\w.-]{0,79}$/
/** Kullanıcı adı anahtar güvenli biçime (zaten [a-z0-9._-] ama yerleşik / eski adlar için de güvenli). */
export function adAlani(username: string): string {
  const s = username.toLowerCase().replace(/[^a-z0-9._-]+/g, '_').replace(/^[^a-z0-9]+/, '').slice(0, 64)
  return s || '_'
}
export const gecerliId = (id: unknown): id is string => typeof id === 'string' && ID.test(id)
const k = { index: (u: string) => `u/${u}/index`, dosya: (u: string, id: string) => `u/${u}/c/${id}`, sayac: 'meta/sayac' }
const bayt = (s: string) => new TextEncoder().encode(s).length

async function indexOku(kv: CasesKV, u: string): Promise<Index> {
  const d = (await kv.get(k.index(u))) as Partial<Index> | null
  return { cases: d?.cases && typeof d.cases === 'object' ? d.cases : {} }
}
function ozetYap(c: Record<string, unknown>, updatedAt: string, size: number): Ozet {
  const ek = acikEkRapor(c as unknown as Parameters<typeof acikEkRapor>[0])
  return { id: c.id as string, title: String(c.title ?? '').slice(0, 200), updatedAt, size, ...(ek ? { ekRapor: ek.tarih } : {}) }
}
async function kaldir(kv: CasesKV, key: string) { if (kv.delete) await kv.delete(key); else await kv.set(key, null) }

/** Yönetici özeti: kullanıcı başına (çöpte olmayan) dosya sayısı — yalnız sayı değişince yazılır. */
async function sayacGuncelle(kv: CasesKV, u: string, idx: Index) {
  const n = Object.values(idx.cases).filter((c) => !c.deletedAt).length
  const s = ((await kv.get(k.sayac)) as Record<string, number> | null) ?? {}
  if (s[u] === n) return
  s[u] = n
  await kv.set(k.sayac, s)
}

/** Süresi dolan çöp kutusu kayıtlarını siler; değişiklik olduysa true. */
async function copuTemizle(kv: CasesKV, u: string, idx: Index, now: number): Promise<boolean> {
  let degisti = false
  for (const o of Object.values(idx.cases)) {
    if (o.deletedAt && now - Date.parse(o.deletedAt) > COP_MS) { await kaldir(kv, k.dosya(u, o.id)); delete idx.cases[o.id]; degisti = true }
  }
  return degisti
}

/** Önceki belirteçten kesin büyük sunucu zamanı (aynı milisaniyede iki kayıt çakışmasın). */
function yeniZaman(onceki?: string): string {
  const now = Date.now()
  const p = onceki ? Date.parse(onceki) : 0
  return new Date(Math.max(now, (Number.isFinite(p) ? p : 0) + 1)).toISOString()
}

export async function handleCases(req: Request, kv: CasesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  const u = adAlani(o.username)
  const q = new URL(req.url).searchParams
  const id = q.get('id')

  if (req.method === 'GET' && q.get('ozet') === '1') {
    if (o.role !== 'admin') return json({ error: 'Yalnız yönetici' }, 403)
    return json({ sayac: ((await kv.get(k.sayac)) as Record<string, number> | null) ?? {} })
  }

  if (req.method === 'GET' && !id) {
    const idx = await indexOku(kv, u)
    if (await copuTemizle(kv, u, idx, Date.now())) await kv.set(k.index(u), idx)
    return json({ cases: Object.values(idx.cases).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), serverTime: new Date().toISOString(), copSuresiGun: COP_SURESI_GUN })
  }

  if (id !== null && !gecerliId(id)) return json({ error: 'Geçersiz dosya kimliği' }, 400)

  if (req.method === 'GET') {
    const r = (await kv.get(k.dosya(u, id!))) as Kayit | null
    if (!r || r.deletedAt) return json({ error: 'Dosya bulunamadı' }, 404)
    return json({ case: r.case, updatedAt: r.updatedAt, size: r.size })
  }

  if (req.method === 'PUT') {
    const metin = await req.text().catch(() => '')
    // Gövde: dosya + küçük zarf; sınırı biraz aşan zarfı da kesin olarak reddet (ayrıntılı ölçüm aşağıda)
    if (bayt(metin) > DOSYA_SINIRI + 64 * 1024) return json({ error: `Dosya çok büyük (sınır ${DOSYA_SINIRI / 1024 / 1024} MB).`, tooLarge: true }, 413)
    let body: { case?: Record<string, unknown>; baseUpdatedAt?: string | null; force?: boolean } | null = null
    try { body = JSON.parse(metin) } catch { /* aşağıda */ }
    const c = body?.case
    if (!c || typeof c !== 'object' || !gecerliId(c.id)) return json({ error: 'case (geçerli id ile) gerekli' }, 400)
    const caseJson = JSON.stringify(c)
    const size = bayt(caseJson)
    if (size > DOSYA_SINIRI) return json({ error: `Dosya çok büyük: ${(size / 1024 / 1024).toFixed(1)} MB (sınır ${DOSYA_SINIRI / 1024 / 1024} MB). Büyük ekleri dosyadan çıkarın.`, tooLarge: true, size }, 413)
    const cid = c.id as string
    const mevcut = (await kv.get(k.dosya(u, cid))) as Kayit | null
    const base = body?.baseUpdatedAt ?? null
    if (mevcut && !body?.force && mevcut.updatedAt !== base && !(base && mevcut.asamaOncesi === base)) {
      // İstemcinin dayandığı sürümden sonra sunucu kopyası değişmiş (ya da istemci hiç eşitlememiş): kullanıcı seçsin
      return json({ error: 'Sunucuda bu dosyanın başka bir sürümü var', conflict: true, server: { case: mevcut.case, updatedAt: mevcut.updatedAt, size: mevcut.size, deletedAt: mevcut.deletedAt ?? null } }, 409)
    }
    const updatedAt = yeniZaman(mevcut?.updatedAt)
    // Çöpteki dosyaya (doğru belirteçle) yazmak onu geri getirir: başka cihazda süren düzenleme kaybolmaz
    await kv.set(k.dosya(u, cid), { case: c, updatedAt, size } satisfies Kayit)
    const idx = await indexOku(kv, u)
    idx.cases[cid] = ozetYap(c, updatedAt, size)
    await kv.set(k.index(u), idx)
    await sayacGuncelle(kv, u, idx)
    return json({ ok: true, id: cid, updatedAt, size })
  }

  if (req.method === 'DELETE') {
    if (!id) return json({ error: 'id gerekli' }, 400)
    const idx = await indexOku(kv, u)
    const r = (await kv.get(k.dosya(u, id))) as Kayit | null
    if (!r && !idx.cases[id]) return json({ error: 'Dosya bulunamadı' }, 404)
    if (q.get('kalici') === '1') {
      await kaldir(kv, k.dosya(u, id))
      delete idx.cases[id]
    } else {
      const deletedAt = new Date().toISOString()
      if (r) await kv.set(k.dosya(u, id), { ...r, deletedAt })
      if (idx.cases[id]) idx.cases[id] = { ...idx.cases[id], deletedAt }
    }
    await kv.set(k.index(u), idx)
    await sayacGuncelle(kv, u, idx)
    return json({ ok: true })
  }

  if (req.method === 'POST' && q.get('islem') === 'geriYukle') {
    if (!id) return json({ error: 'id gerekli' }, 400)
    const r = (await kv.get(k.dosya(u, id))) as Kayit | null
    if (!r) return json({ error: 'Dosya bulunamadı (çöp kutusu süresi dolmuş olabilir)' }, 404)
    const updatedAt = yeniZaman(r.updatedAt)
    await kv.set(k.dosya(u, id), { case: r.case, updatedAt, size: r.size } satisfies Kayit)
    const idx = await indexOku(kv, u)
    idx.cases[id] = ozetYap(r.case, updatedAt, r.size)
    await kv.set(k.index(u), idx)
    await sayacGuncelle(kv, u, idx)
    return json({ ok: true, updatedAt })
  }

  return json({ error: 'Desteklenmeyen yöntem' }, 405)
}

/* Dosya atama (_atamaCore.ts) için ortak yardımcılar: anahtar düzeni ve dizin / sayaç mantığı tek yerde kalsın. */
export { indexOku, sayacGuncelle, yeniZaman, kaldir, ozetYap, k as casesAnahtar }
export type { Index as CasesIndex, Kayit as CaseKayit }
