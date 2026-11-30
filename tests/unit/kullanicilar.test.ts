import { describe, it, expect } from 'vitest'
import { cihazAdi, handleLogin, handleMe, handleUsage, handleUsers, hesapEngeli, kalanGun } from '../../netlify/functions/_usersCore'
import { tokenPayload } from '../../netlify/functions/_auth'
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

describe('Test kullanıcısı sınırları: süre, PDF sınırı, pasif, rol', () => {
  type Satir = { username: string; yetki: string; bitis: string | null; kalanGun: number | null; pdfSiniri: number | null; kalanPdf: number | null; pasif: boolean; pdfCount: number; docxCount: number; note: string | null }
  const kur = async () => {
    const kv = memKV()
    const admin = ((await (await giris(kv, 'admin', S.admin)).json()) as { token: string }).token
    const users = (method: string, body?: unknown, q = '') => handleUsers(istek(method, `users${q}`, body, admin), kv, S)
    const liste = async () => ((await (await users('GET')).json()) as { users: Satir[] }).users
    const tok = async (u: string, p = 'gizli123') => ((await (await giris(kv, u, p)).json()) as { token: string }).token
    const usage = (t: string, olay = 'pdf') => handleUsage(istek('POST', 'usage', { olay }, t), kv, S)
    const me = (t: string) => handleMe(istek('GET', 'auth-me', undefined, t), kv, S)
    return { kv, admin, users, liste, tok, usage, me }
  }
  /** Türkiye takvimine göre bugünden `fark` gün sonrası (YYYY-MM-DD) */
  const gun = (fark: number) => new Date(Date.now() + fark * 86_400_000 + 3 * 3_600_000).toISOString().slice(0, 10)

  it('geçerlilik süresi: yönetici geçmişe çekince açık oturum (auth-me) ve usage 401; kaldırınca açılır', async () => {
    const { users, liste, tok, me, usage } = await kur()
    expect((await users('POST', { username: 'sureli', password: 'gizli123', bitis: gun(10) })).status).toBe(200)
    expect((await liste()).find((u) => u.username === 'sureli')!.kalanGun).toBeGreaterThanOrEqual(10)
    const t = await tok('sureli')
    expect(((await (await me(t)).json()) as { bitis: string }).bitis).toBe(gun(10))
    expect((await users('PATCH', { username: 'sureli', bitis: gun(-2) })).status).toBe(200)
    expect((await liste()).find((u) => u.username === 'sureli')!.kalanGun).toBe(0)
    const r = await me(t)
    expect(r.status).toBe(401)
    expect(((await r.json()) as { error: string }).error).toContain('Hesabın süresi doldu')
    expect((await usage(t)).status).toBe(401)
    expect((await users('PATCH', { username: 'sureli', bitis: null })).status).toBe(200)
    expect((await me(t)).status).toBe(200)
    expect((await users('POST', { username: 'hatali', password: 'gizli123', bitis: '31.12.2026' })).status).toBe(400)
  })
  it('süresi dolmuş kullanıcının girişi "Hesabın süresi doldu" ile reddedilir; parola yanlışsa durum sızmaz', async () => {
    const { kv, users } = await kur()
    await users('POST', { username: 'eski', password: 'gizli123', bitis: gun(-1) })
    const r = await giris(kv, 'eski', 'gizli123')
    expect(r.status).toBe(401)
    expect(await r.json()).toMatchObject({ kod: 'suresi-doldu' })
    expect(((await (await giris(kv, 'eski', 'yanlis')).json()) as { error: string }).error).toBe('Kullanıcı adı veya parola hatalı')
  })
  it('pasif: giriş reddedilir ("Hesap pasif"), oturum kapanır; aktif edilince açılır', async () => {
    const { kv, users, liste, tok, me } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123' })
    const t = await tok('deneme')
    expect((await users('PATCH', { username: 'deneme', pasif: true })).status).toBe(200)
    expect((await liste()).find((u) => u.username === 'deneme')!.pasif).toBe(true)
    expect((await me(t)).status).toBe(401)
    const g = await giris(kv, 'deneme', 'gizli123')
    expect(g.status).toBe(401)
    expect(((await g.json()) as { error: string }).error).toContain('Hesap pasif')
    await users('PATCH', { username: 'deneme', pasif: false })
    expect((await giris(kv, 'deneme', 'gizli123')).status).toBe(200)
    expect((await me(t)).status).toBe(200)
  })
  it('PDF sınırı: son hak verilir, hesap otomatik pasif (sonra 401); DOCX da sayılır; auth-me kalanPdf bildirir; sayaç sıfırlanır', async () => {
    const { users, liste, tok, usage, me } = await kur()
    await users('POST', { username: 'sinirli', password: 'gizli123', pdfSiniri: 3 })
    const t = await tok('sinirli')
    expect(((await (await me(t)).json()) as { kalanPdf: number }).kalanPdf).toBe(3)
    expect(((await (await usage(t)).json()) as { kalanPdf: number }).kalanPdf).toBe(2)
    expect((await usage(t, 'docx')).status).toBe(200)
    const son = await usage(t)
    expect(son.status).toBe(200)
    expect(await son.json()).toMatchObject({ kalanPdf: 0, hesapPasif: true })
    const red = await usage(t)
    expect(red.status).toBe(401)
    expect(await red.json()).toMatchObject({ kod: 'pdf-siniri' })
    expect((await usage(t, 'docx')).status).toBe(401)
    expect((await me(t)).status).toBe(401)
    expect((await liste()).find((u) => u.username === 'sinirli')).toMatchObject({ pdfCount: 2, docxCount: 1, pdfSiniri: 3, kalanPdf: 0, pasif: true })
    expect((await users('PATCH', { username: 'sinirli', pdfSifirla: true })).status).toBe(200)
    expect((await liste()).find((u) => u.username === 'sinirli')).toMatchObject({ pdfCount: 0, docxCount: 0, kalanPdf: 3, pasif: false })
    await users('PATCH', { username: 'sinirli', pdfSiniri: '' })
    expect((await liste()).find((u) => u.username === 'sinirli')!.kalanPdf).toBeNull()
    expect((await users('PATCH', { username: 'sinirli', pdfSiniri: -1 })).status).toBe(400)
    expect((await users('PATCH', { username: 'sinirli', pdfSiniri: 1.5 })).status).toBe(400)
  })
  it('rol personel: token rol taşır; usage (PDF / DOCX) 403; bilirkişiye çevrilince yazdırabilir', async () => {
    const { users, liste, tok, usage, me } = await kur()
    expect((await users('POST', { username: 'personel1', password: 'gizli123', rol: 'personel' })).status).toBe(200)
    expect((await liste()).find((u) => u.username === 'personel1')!.yetki).toBe('personel')
    const t = await tok('personel1')
    expect(tokenPayload(t)).toMatchObject({ rol: 'personel', test: true })
    expect(((await (await me(t)).json()) as { rol: string }).rol).toBe('personel')
    const r = await usage(t)
    expect(r.status).toBe(403)
    expect(await r.json()).toMatchObject({ kod: 'personel' })
    expect((await usage(t, 'docx')).status).toBe(403)
    await users('PATCH', { username: 'personel1', rol: 'bilirkisi' })
    expect((await usage(t)).status).toBe(200)
    expect((await users('PATCH', { username: 'personel1', rol: 'admin' })).status).toBe(400)
  })
  it('PATCH: not, yeni parola (yalnız özet); yerleşik / olmayan kullanıcı; yönetici olmayan', async () => {
    const { kv, users, liste, tok } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', note: 'ilk' })
    expect((await users('PATCH', { username: 'deneme', note: 'ikinci', yeniParola: 'yeniParola9' })).status).toBe(200)
    expect((await liste()).find((u) => u.username === 'deneme')!.note).toBe('ikinci')
    expect(JSON.stringify(kv.raw.get('doc'))).not.toContain('yeniParola9')
    expect((await giris(kv, 'deneme', 'gizli123')).status).toBe(401)
    expect((await giris(kv, 'deneme', 'yeniParola9')).status).toBe(200)
    expect((await users('PATCH', { username: 'deneme', yeniParola: '123' })).status).toBe(400)
    expect((await users('PATCH', { username: 'bilirkisi', pdfSiniri: 1 })).status).toBe(400)
    expect((await users('PATCH', { username: 'yok', pasif: true })).status).toBe(404)
    const t = await tok('deneme', 'yeniParola9')
    expect((await handleUsers(istek('PATCH', 'users', { username: 'deneme', pasif: false }, t), kv, S)).status).toBe(401)
  })
  it('geriye uyumluluk: alanları olmayan eski kayıt sınırsız, aktif, rol bilirkişi; yerleşikler sınırsız', async () => {
    const kv = memKV()
    const admin = ((await (await giris(kv, 'admin', S.admin)).json()) as { token: string }).token
    await handleUsers(istek('POST', 'users', { username: 'eski', password: 'gizli123' }, admin), kv, S)
    const doc = kv.raw.get('doc') as { users: Record<string, unknown>[]; stats: Record<string, unknown> }
    doc.users = doc.users.map((u) => ({ username: u.username, salt: u.salt, hash: u.hash, createdAt: u.createdAt, createdBy: u.createdBy }))
    doc.stats = { eski: { pdfCount: 7 } }
    await kv.set('doc', doc)
    const g = (await (await giris(kv, 'eski', 'gizli123')).json()) as { token: string; rol: string; kalanPdf: number | null }
    expect(g).toMatchObject({ rol: 'bilirkisi', kalanPdf: null })
    for (let i = 0; i < 5; i++) expect((await handleUsage(istek('POST', 'usage', { olay: 'pdf' }, g.token), kv, S)).status).toBe(200)
    expect(await (await handleMe(istek('GET', 'auth-me', undefined, g.token), kv, S)).json()).toMatchObject({ rol: 'bilirkisi', kalanPdf: null, kalanGun: null })
    const l = ((await (await handleUsers(istek('GET', 'users', undefined, admin), kv, S)).json()) as { users: Satir[] }).users
    expect(l.find((u) => u.username === 'eski')).toMatchObject({ yetki: 'bilirkisi', pasif: false, pdfSiniri: null, kalanPdf: null, bitis: null, pdfCount: 12, docxCount: 0 })
    expect(l.find((u) => u.username === 'admin')).toMatchObject({ yetki: 'yonetici', kalanPdf: null })
    const bil = ((await (await giris(kv, 'bilirkisi', S.user)).json()) as { token: string }).token
    expect(await (await handleMe(istek('GET', 'auth-me', undefined, bil), kv, S)).json()).toMatchObject({ kalanPdf: null, rol: 'bilirkisi' })
    expect((await handleUsage(istek('POST', 'usage', { olay: 'docx' }, bil), kv, S)).status).toBe(200)
  })
  it('kalanGun ve hesapEngeli yardımcıları (Türkiye saati, son gün dahil)', () => {
    const simdi = Date.parse('2026-06-10T12:00:00+03:00')
    expect(kalanGun({ bitis: '2026-06-10' }, simdi)).toBe(1)
    expect(kalanGun({ bitis: '2026-06-12' }, simdi)).toBe(3)
    expect(kalanGun({ bitis: '2026-06-09' }, simdi)).toBe(0)
    expect(kalanGun({}, simdi)).toBeNull()
    const u = { username: 'a', salt: '', hash: '', createdAt: '', createdBy: '' }
    expect(hesapEngeli({ ...u, bitis: '2026-06-10' }, simdi)).toBeNull()
    expect(hesapEngeli({ ...u, bitis: '2026-06-09' }, simdi)).toContain('süresi doldu')
    expect(hesapEngeli({ ...u, pasif: true }, simdi)).toContain('pasif')
  })
})
