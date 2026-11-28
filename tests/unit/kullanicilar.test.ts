import { describe, it, expect } from 'vitest'
import { cihazAdi, handleLogin, handleMe, handleUsage, handleUsers } from '../../netlify/functions/_usersCore'
import type { KV } from '../../netlify/functions/_settingsCore'

/** Test kullanıcıları ve PDF sayacı (Netlify Functions / dev API ortak çekirdeği). */
const memKV = (): KV & { raw: Map<string, unknown> } => { const raw = new Map<string, unknown>(); return { raw, get: async (k) => raw.get(k) ?? null, set: async (k, v) => { raw.set(k, JSON.parse(JSON.stringify(v))) } } }
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const istek = (method: string, url: string, body?: unknown, token?: string) => new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
const giris = async (kv: KV, username: string, password: string) => handleLogin(istek('POST', 'auth-login', { username, password }), kv, S)

describe('Kullanıcılar (test kullanıcısı)', () => {
  it('yönetici ekler; test kullanıcısı girer; PDF sayılır; silinince giriş ve oturum kapanır', async () => {
    const kv = memKV()
    const admin = (await (await giris(kv, 'admin', S.admin)).json()) as { token: string }
    // bilirkişi yönetici uç noktasına giremez
    const bil = (await (await giris(kv, 'bilirkisi', S.user)).json()) as { token: string }
    expect((await handleUsers(istek('GET', 'users', undefined, bil.token), kv, S)).status).toBe(401)

    const ek = await handleUsers(istek('POST', 'users', { username: 'Deneme.1', password: 'gizli123', note: 'deneme' }, admin.token), kv, S)
    expect(ek.status).toBe(200)
    const liste = (await ek.json()) as { users: { username: string; yerlesik: boolean; createdAt: string | null; pdfCount: number }[] }
    expect(liste.users.map((u) => u.username)).toEqual(['admin', 'bilirkisi', 'deneme.1'])
    expect(liste.users[2].createdAt).toBeTruthy()
    // parola düz metin saklanmaz
    expect(JSON.stringify(kv.raw.get('doc'))).not.toContain('gizli123')

    expect((await giris(kv, 'deneme.1', 'yanlis')).status).toBe(401)
    const t = (await (await giris(kv, 'deneme.1', 'gizli123')).json()) as { token: string; role: string }
    expect(t.role).toBe('kullanici')
    for (let i = 0; i < 3; i++) expect((await handleUsage(istek('POST', 'usage', { olay: 'pdf' }, t.token), kv, S)).status).toBe(200)
    await handleUsage(istek('POST', 'usage', { olay: 'pdf' }, admin.token), kv, S)
    const l2 = (await (await handleUsers(istek('GET', 'users', undefined, admin.token), kv, S)).json()) as { users: { username: string; pdfCount: number; lastLoginAt: string | null }[] }
    expect(Object.fromEntries(l2.users.map((u) => [u.username, u.pdfCount]))).toEqual({ admin: 1, bilirkisi: 0, 'deneme.1': 3 })
    expect(l2.users[2].lastLoginAt).toBeTruthy()

    expect((await handleMe(istek('GET', 'auth-me', undefined, t.token), kv, S)).status).toBe(200)
    expect((await handleUsers(istek('DELETE', 'users?username=deneme.1', undefined, admin.token), kv, S)).status).toBe(200)
    expect((await giris(kv, 'deneme.1', 'gizli123')).status).toBe(401)
    expect((await handleMe(istek('GET', 'auth-me', undefined, t.token), kv, S)).status).toBe(401)
    expect((await handleUsage(istek('POST', 'usage', { olay: 'pdf' }, t.token), kv, S)).status).toBe(401)
  })
  it('doğrulama: geçersiz ad, kısa parola, yerleşik / tekrar eden ad, yerleşik silinemez', async () => {
    const kv = memKV()
    const admin = (await (await giris(kv, 'admin', S.admin)).json()) as { token: string }
    const ekle = (username: string, password: string) => handleUsers(istek('POST', 'users', { username, password }, admin.token), kv, S)
    expect((await ekle('ab', 'gizli123')).status).toBe(400)
    expect((await ekle('şule', 'gizli123')).status).toBe(400)
    expect((await ekle('deneme', '123')).status).toBe(400)
    expect((await ekle('bilirkisi', 'gizli123')).status).toBe(409)
    expect((await ekle('deneme', 'gizli123')).status).toBe(200)
    expect((await ekle('deneme', 'baska123')).status).toBe(409)
    expect((await handleUsers(istek('DELETE', 'users?username=admin', undefined, admin.token), kv, S)).status).toBe(400)
  })
  it('giriş geçmişi: IP, konum, cihaz / tarayıcı, cihaz kimliği; cihaz sayısı; silinince geçmiş gider', async () => {
    const kv = memKV()
    const admin = (await (await giris(kv, 'admin', S.admin)).json()) as { token: string }
    await handleUsers(istek('POST', 'users', { username: 'deneme', password: 'gizli123' }, admin.token), kv, S)
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
    const gir = (ua: string, cihazId: string, ip: string) => handleLogin(new Request('http://x/api/auth-login', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': ua }, body: JSON.stringify({ username: 'deneme', password: 'gizli123', cihazId }) }), kv, S, { ip, konum: 'Ankara, Türkiye' })
    await gir(mac, 'cihaz-aaaa-1111', '85.1.1.1'); await gir(mac, 'cihaz-aaaa-1111', '85.1.1.2'); await gir(iphone, 'cihaz-bbbb-2222', '31.2.2.2')
    await handleLogin(new Request('http://x/api/auth-login', { method: 'POST', body: JSON.stringify({ username: 'deneme', password: 'yanlis' }) }), kv, S, { ip: '9.9.9.9' })
    const l = (await (await handleUsers(istek('GET', 'users', undefined, admin.token), kv, S)).json()) as { users: { username: string; girisler: { ip: string; konum: string; cihaz: string; tarayici: string; cihazId: string }[]; cihazSayisi: number }[] }
    const d = l.users.find((u) => u.username === 'deneme')!
    expect(d.girisler.length).toBe(3) // hatalı giriş kaydedilmez
    expect(d.cihazSayisi).toBe(2)
    expect(d.girisler[0]).toMatchObject({ ip: '31.2.2.2', konum: 'Ankara, Türkiye', cihaz: 'iPhone', tarayici: 'Safari 17', cihazId: 'cihaz-bbbb-2222' })
    expect(d.girisler[2]).toMatchObject({ cihaz: 'macOS', tarayici: 'Chrome 131' })
    expect(l.users.find((u) => u.username === 'admin')!.girisler.length).toBe(1) // yerleşik hesap da kaydedilir
    expect(cihazAdi('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')).toEqual({ cihaz: 'Windows 10/11', tarayici: 'Edge 131' })
    await handleUsers(istek('DELETE', 'users?username=deneme', undefined, admin.token), kv, S)
    expect(JSON.stringify(kv.raw.get('doc'))).not.toContain('cihaz-bbbb-2222')
  })
})
