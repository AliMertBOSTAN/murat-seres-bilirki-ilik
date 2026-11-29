import { describe, it, expect, vi, afterEach } from 'vitest'
import { handleCases, adAlani, DOSYA_SINIRI, type CasesKV } from '../../netlify/functions/_casesCore'
import { handleLogin, handleUsers } from '../../netlify/functions/_usersCore'
import type { KV } from '../../netlify/functions/_settingsCore'
import { birlestir, copKutusu, uyarilar, sonYedek, ozetHash, esitlenebilir, type DosyaEsitleme, type SunucuSatir, type YerelSatir } from '../../src/lib/caseSyncMerge'

/** Kaza dosyalarının sunucu deposu (_casesCore) ve istemci birleştirme mantığı (caseSyncMerge). */
const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return { raw, get: async (k) => raw.get(k) ?? null, set: async (k, v) => { raw.set(k, JSON.parse(JSON.stringify(v))) }, delete: async (k) => { raw.delete(k) } }
}
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const istek = (method: string, q = '', body?: unknown, token?: string) =>
  new Request(`http://x/api/cases${q}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
const giris = async (kv: KV, username: string, password: string) => ((await (await handleLogin(new Request('http://x/api/auth-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) }), kv, S)).json()) as { token: string }).token
const dosya = (id: string, title = 'Kaza 1', ek: Record<string, unknown> = {}) => ({ id, title, dosya: { il: 'Ankara' }, factorEntries: [], updatedAt: '2026-11-01T10:00:00.000Z', ...ek })

async function kur() {
  const users = memKV(), cases = memKV()
  const admin = await giris(users, 'admin', S.admin)
  await handleUsers(new Request('http://x/api/users', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${admin}` }, body: JSON.stringify({ username: 'ayse', password: 'gizli123' }) }), users, S)
  const ayse = await giris(users, 'ayse', 'gizli123')
  const bil = await giris(users, 'bilirkisi', S.user)
  const api = async (method: string, q: string, body: unknown, token: string | undefined) => {
    const r = await handleCases(istek(method, q, body, token), cases, S, users)
    return { status: r.status, j: (await r.json()) as Record<string, any> }
  }
  return { users, cases, admin, ayse, bil, api }
}

describe('Kaza dosyaları sunucu deposu (_casesCore)', () => {
  it('oturum zorunlu; sahte / imzasız token reddedilir', async () => {
    const { api } = await kur()
    expect((await api('GET', '', undefined, undefined)).status).toBe(401)
    expect((await api('GET', '', undefined, 'local.kullanici.123')).status).toBe(401)
    expect((await api('PUT', '', { case: dosya('a1') }, 'xx.yy')).status).toBe(401)
  })

  it('kaydet, listele, oku; kullanıcılar birbirinin dosyasını göremez', async () => {
    const { api, ayse, bil, cases } = await kur()
    const p = await api('PUT', '', { case: dosya('k-1', 'Ayşe kazası'), baseUpdatedAt: null }, ayse)
    expect(p.status).toBe(200)
    expect(p.j.updatedAt).toBeTruthy()
    const l = await api('GET', '', undefined, ayse)
    expect(l.j.cases).toEqual([expect.objectContaining({ id: 'k-1', title: 'Ayşe kazası', updatedAt: p.j.updatedAt })])
    expect((await api('GET', '?id=k-1', undefined, ayse)).j.case.title).toBe('Ayşe kazası')
    // B (bilirkisi) aynı kimliği okuyamaz ve listesinde görmez
    expect((await api('GET', '?id=k-1', undefined, bil)).status).toBe(404)
    expect((await api('GET', '', undefined, bil)).j.cases).toEqual([])
    // B aynı kimlikle yazarsa kendi ad alanına yazar, A'nınkine dokunmaz
    expect((await api('PUT', '', { case: dosya('k-1', 'Başkası'), baseUpdatedAt: null }, bil)).status).toBe(200)
    expect((await api('GET', '?id=k-1', undefined, ayse)).j.case.title).toBe('Ayşe kazası')
    // anahtarlar kullanıcı adıyla ad alanında
    expect([...cases.raw.keys()].filter((k) => k.startsWith('u/')).sort()).toEqual(['u/ayse/c/k-1', 'u/ayse/index', 'u/bilirkisi/c/k-1', 'u/bilirkisi/index'])
  })

  it('geçersiz kimlik ve yol geçişi reddedilir; ad alanı temizlenir', async () => {
    const { api, ayse } = await kur()
    expect((await api('GET', '?id=../bilirkisi/index', undefined, ayse)).status).toBe(400)
    expect((await api('PUT', '', { case: dosya('../x') }, ayse)).status).toBe(400)
    expect((await api('PUT', '', { case: { title: 'id yok' } }, ayse)).status).toBe(400)
    expect(adAlani('Ali/../Veli')).toBe('ali_.._veli')
    expect(adAlani('../x')).toBe('x')
  })

  it('iyimser eşzamanlılık: eski base ile yazma 409 + sunucu kopyası; force ve doğru base kabul', async () => {
    const { api, ayse } = await kur()
    const v1 = (await api('PUT', '', { case: dosya('k-2', 'v1'), baseUpdatedAt: null }, ayse)).j.updatedAt
    const v2 = (await api('PUT', '', { case: dosya('k-2', 'v2 (cihaz A)'), baseUpdatedAt: v1 }, ayse)).j.updatedAt
    expect(v2 > v1).toBe(true)
    // cihaz B hâlâ v1'e dayanıyor
    const c = await api('PUT', '', { case: dosya('k-2', 'v2 (cihaz B)'), baseUpdatedAt: v1 }, ayse)
    expect(c.status).toBe(409)
    expect(c.j.conflict).toBe(true)
    expect(c.j.server).toMatchObject({ updatedAt: v2, case: { title: 'v2 (cihaz A)' } })
    // hiç eşitlememiş cihaz (base yok) da üstüne yazamaz
    expect((await api('PUT', '', { case: dosya('k-2', 'x') }, ayse)).status).toBe(409)
    // "benimkini koru": sunucu sürümünü base alarak yaz
    expect((await api('PUT', '', { case: dosya('k-2', 'v3 (B kazandı)'), baseUpdatedAt: v2 }, ayse)).status).toBe(200)
    expect((await api('PUT', '', { case: dosya('k-2', 'zorla'), baseUpdatedAt: 'eski', force: true }, ayse)).status).toBe(200)
    expect((await api('GET', '?id=k-2', undefined, ayse)).j.case.title).toBe('zorla')
  })

  it('silme çöp kutusuna taşır, geri alınır; 30 gün sonra temizlenir; kalıcı silme', async () => {
    const { api, ayse, cases, users } = await kur()
    await api('PUT', '', { case: dosya('k-3', 'Silinecek') }, ayse)
    expect((await api('DELETE', '?id=k-3', undefined, ayse)).status).toBe(200)
    expect((await api('GET', '?id=k-3', undefined, ayse)).status).toBe(404)
    const l = (await api('GET', '', undefined, ayse)).j.cases
    expect(l[0]).toMatchObject({ id: 'k-3', deletedAt: expect.any(String) })
    const g = await api('POST', '?id=k-3&islem=geriYukle', undefined, ayse)
    expect(g.status).toBe(200)
    expect((await api('GET', '?id=k-3', undefined, ayse)).j.case.title).toBe('Silinecek')
    expect((await api('GET', '', undefined, ayse)).j.cases[0].deletedAt).toBeUndefined()

    // 31 gün sonra çöp kutusu temizlenir
    await api('DELETE', '?id=k-3', undefined, ayse)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60 * 1000)
    const yeniOturum = await giris(users, 'ayse', 'gizli123') // eski token'ın süresi doldu
    expect((await api('GET', '', undefined, ayse)).status).toBe(401)
    expect((await api('GET', '', undefined, yeniOturum)).j.cases).toEqual([])
    expect(cases.raw.has('u/ayse/c/k-3')).toBe(false)
    vi.useRealTimers()

    await api('PUT', '', { case: dosya('k-4') }, ayse)
    await api('DELETE', '?id=k-4&kalici=1', undefined, ayse)
    expect(cases.raw.has('u/ayse/c/k-4')).toBe(false)
    expect((await api('POST', '?id=k-4&islem=geriYukle', undefined, ayse)).status).toBe(404)
  })

  it('boyut sınırı: 5 MB üstü 413 ve açık hata', async () => {
    const { api, ayse } = await kur()
    const buyuk = dosya('k-5', 'Büyük', { notlar: 'x'.repeat(DOSYA_SINIRI + 10) })
    const r = await api('PUT', '', { case: buyuk }, ayse)
    expect(r.status).toBe(413)
    expect(r.j.error).toMatch(/çok büyük/)
    expect((await api('GET', '', undefined, ayse)).j.cases).toEqual([])
  })

  it('silinen test kullanıcısının oturumu dosyalara erişemez; dosyalar kalır. Yönetici yalnız sayıları görür', async () => {
    const { api, ayse, admin, users, cases } = await kur()
    await api('PUT', '', { case: dosya('k-6') }, ayse)
    await api('PUT', '', { case: dosya('k-7') }, ayse)
    expect((await api('GET', '?ozet=1', undefined, ayse)).status).toBe(403)
    expect((await api('GET', '?ozet=1', undefined, admin)).j.sayac).toEqual({ ayse: 2 })
    await handleUsers(new Request('http://x/api/users?username=ayse', { method: 'DELETE', headers: { authorization: `Bearer ${admin}` } }), users, S)
    expect((await api('GET', '', undefined, ayse)).status).toBe(401)
    expect(cases.raw.has('u/ayse/c/k-6')).toBe(true)
  })
  it('pasif ya da süresi dolmuş test kullanıcısı dosyalara erişemez; aktif edilince erişir', async () => {
    const { api, ayse, admin, users } = await kur()
    const patch = (b: Record<string, unknown>) => handleUsers(new Request('http://x/api/users', { method: 'PATCH', headers: { 'content-type': 'application/json', authorization: `Bearer ${admin}` }, body: JSON.stringify({ username: 'ayse', ...b }) }), users, S)
    expect((await api('GET', '', undefined, ayse)).status).toBe(200)
    await patch({ pasif: true })
    expect((await api('GET', '', undefined, ayse)).status).toBe(401)
    await patch({ pasif: false, bitis: '2020-01-01' })
    expect((await api('GET', '', undefined, ayse)).status).toBe(401)
    await patch({ bitis: null })
    expect((await api('GET', '', undefined, ayse)).status).toBe(200)
  })
})

describe('İstemci birleştirme (caseSyncMerge)', () => {
  const Y = (id: string, owner?: string, updatedAt = '2026-11-02T00:00:00.000Z'): YerelSatir => ({ id, title: id, updatedAt, owner })
  const SV = (id: string, updatedAt: string, deletedAt?: string): SunucuSatir => ({ id, title: id, updatedAt, size: 10, deletedAt })
  afterEach(() => vi.useRealTimers())

  it('rozetler: eşit, bekliyor, çakışma, yerel, sunucu, sunucuda daha yeni, başka kullanıcı, örnek', () => {
    const yerel = [Y('esit', 'ali'), Y('bekl', 'ali'), Y('cak', 'ali'), Y('yeni', 'ali'), Y('yalniz'), Y('baska', 'veli'), Y('ornek-excel', 'ali'), Y('hic', 'ali')]
    const sunucu = [SV('esit', 's1'), SV('bekl', 's1'), SV('cak', 's2'), SV('yeni', 's9'), SV('uzak', 's5'), SV('cop', 's3', '2026-11-01T00:00:00Z'), SV('hic', 's1')]
    const durum: Record<string, DosyaEsitleme> = { esit: { base: 's1' }, bekl: { base: 's1', dirty: true, dirtySince: '2026-11-02T00:00:00Z' }, cak: { base: 's1', conflict: { serverUpdatedAt: 's2' } }, yeni: { base: 's1' } }
    const m = Object.fromEntries(birlestir(yerel, sunucu, durum, 'ali').map((r) => [r.id, r.durum]))
    expect(m).toEqual({ esit: 'esit', bekl: 'bekliyor', cak: 'cakisma', yeni: 'sunucuYeni', yalniz: 'yerel', baska: 'baska', 'ornek-excel': 'ornek', hic: 'bekliyor', uzak: 'sunucu' })
    expect(copKutusu(sunucu).map((s) => s.id)).toEqual(['cop'])
  })

  it('sunucuya ulaşılamazken yalnız yerel; oturum yoksa rozet yok', () => {
    const yerel = [Y('a', 'ali'), Y('b', 'ali')]
    const durum = { a: { base: 's1' }, b: { base: null, dirty: true } }
    expect(birlestir(yerel, null, durum, 'ali').map((r) => [r.id, r.durum])).toEqual([['a', 'esit'], ['b', 'bekliyor']])
    expect(birlestir(yerel, [SV('x', 's')], {}, null).map((r) => r.durum)).toEqual(['cevrimdisi', 'cevrimdisi'])
  })

  it('uyarılar ve son yedek; eşitlenebilirlik', () => {
    const now = Date.parse('2026-11-05T00:00:00Z')
    const satirlar = birlestir([Y('eski', 'ali'), Y('taze', 'ali'), Y('yerel1')], [SV('eski', 's1'), SV('taze', '2026-11-04T10:00:00.000Z')], { eski: { base: 's1', dirty: true, dirtySince: '2026-11-03T00:00:00Z' }, taze: { base: '2026-11-04T10:00:00.000Z', dirty: true, dirtySince: '2026-11-04T23:00:00Z' } }, 'ali')
    expect(uyarilar(satirlar, now)).toEqual({ yalnizYerel: 1, eskiBekleyen: 1, cakisma: 0 })
    expect(sonYedek([SV('a', '2026-11-01T00:00:00Z'), SV('b', '2026-11-03T00:00:00Z'), SV('c', '2026-11-09T00:00:00Z', 'x')], '2026-11-02T00:00:00Z')).toBe('2026-11-03T00:00:00Z')
    expect(sonYedek(null, null)).toBeNull()
    expect(esitlenebilir('ornek-excel', 'ali', 'ali')).toBe(false)
    expect(esitlenebilir('a', 'veli', 'ali')).toBe(false)
    expect(esitlenebilir('a', undefined, 'ali')).toBe(true)
    expect(esitlenebilir('a', 'ali', null)).toBe(false)
    expect(ozetHash('{"a":1}')).toBe(ozetHash('{"a":1}'))
    expect(ozetHash('{"a":1}')).not.toBe(ozetHash('{"a":2}'))
  })
})
