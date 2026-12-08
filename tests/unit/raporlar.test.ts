import { describe, it, expect } from 'vitest'
import { handleLogin, handleMe, handleUsage, handleUsers } from '../../netlify/functions/_usersCore'
import { handleRaporlar, kanonikJson, KOPYA_SINIRI, metinTemizle, sha256Hex, type RaporKaydi } from '../../netlify/functions/_raporlarCore'
import type { CasesKV } from '../../netlify/functions/_casesCore'

/** Otomatik pasif (son rapor hakkı) ve üretilen raporlar kütüğü (POST /api/usage + GET /api/raporlar). */
const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return { raw, get: async (k) => raw.get(k) ?? null, set: async (k, v) => { raw.set(k, JSON.parse(JSON.stringify(v))) }, delete: async (k) => { raw.delete(k) } }
}
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const istek = (method: string, url: string, body?: unknown, token?: string) => new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
const ornekDosya = (ek: Record<string, unknown> = {}) => ({ id: 'case-1', title: 'Ayaş kazası', dosya: { dosyaNo: '2026/15', mahkemeNo: '3.', mahkemeAdi: 'Asliye Ceza Mahkemesi' }, factorEntries: [], ...ek })

type Satir = { username: string; pasif: boolean; pasifNedeni: string | null; pasifTarihi: string | null; kalanPdf: number | null }
async function kur() {
  const kv = memKV(), rk = memKV()
  const giris = (username: string, password: string) => handleLogin(istek('POST', 'auth-login', { username, password }), kv, S)
  const admin = ((await (await giris('admin', S.admin)).json()) as { token: string }).token
  const users = (method: string, body?: unknown, q = '') => handleUsers(istek(method, `users${q}`, body, admin), kv, S)
  const satir = async (u: string) => ((await (await users('GET')).json()) as { users: Satir[] }).users.find((x) => x.username === u)!
  const tok = async (u: string) => ((await (await giris(u, 'gizli123')).json()) as { token: string }).token
  const usage = (t: string, body: Record<string, unknown> = { olay: 'pdf' }) => handleUsage(istek('POST', 'usage', body, t), kv, S, rk)
  const me = (t: string) => handleMe(istek('GET', 'auth-me', undefined, t), kv, S)
  const raporlar = (t: string, q = '') => handleRaporlar(istek('GET', `raporlar${q}`, undefined, t), rk, S, kv)
  return { kv, rk, admin, giris, users, satir, tok, usage, me, raporlar }
}

describe('Otomatik pasif: son rapor hakkı', () => {
  it('UYAP (.udf) çıktısı da bir hak düşer, kütüğe "udf" olarak yazılır; son hak UDF ile kullanılınca hesap pasif olur', async () => {
    const { users, satir, tok, usage, raporlar } = await kur()
    await users('POST', { username: 'uyap', password: 'gizli123', pdfSiniri: 2 })
    const t = await tok('uyap')
    expect((await usage(t, { olay: 'udf' })).status).toBe(200)
    expect((await satir('uyap')).kalanPdf).toBe(1)
    const liste = (await (await raporlar(t)).json()) as { raporlar: { olay: string }[] }
    expect(liste.raporlar.map((r) => r.olay)).toEqual(['udf'])
    expect((await usage(t, { olay: 'odt' })).status).toBe(400)
    const son = await usage(t, { olay: 'udf' })
    expect(await son.json()).toMatchObject({ ok: true, kalanPdf: 0, hesapPasif: true })
    expect((await satir('uyap')).pasif).toBe(true)
  })
  it('son çıktı verilir, hesap pasif olur (neden + tarih); sonraki çıktı, auth-me ve giriş "Rapor hakkınız doldu (n/n)" ile 401', async () => {
    const { users, satir, tok, usage, me, giris, raporlar } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', pdfSiniri: 2 })
    const t = await tok('deneme')
    expect((await usage(t)).status).toBe(200)
    expect((await satir('deneme')).pasif).toBe(false)
    const son = await usage(t, { olay: 'docx' })
    expect(son.status).toBe(200)
    const j = (await son.json()) as { ok: boolean; kalanPdf: number; hesapPasif: boolean; mesaj: string }
    expect(j).toMatchObject({ ok: true, kalanPdf: 0, hesapPasif: true })
    const ileti = 'Rapor hakkınız doldu (2/2). Hesabınız pasif duruma alındı. Ek hak için yöneticiyle iletişime geçin.'
    expect(j.mesaj).toBe(ileti)
    const s = await satir('deneme')
    expect(s).toMatchObject({ pasif: true, pasifNedeni: 'pdf-siniri' })
    expect(Date.parse(s.pasifTarihi!)).toBeGreaterThan(Date.now() - 60_000)
    // sonraki çıktı: 401 (hesap pasif), sayaç artmaz
    const red = await usage(t)
    expect(red.status).toBe(401)
    expect(await red.json()).toMatchObject({ error: ileti, kod: 'pdf-siniri' })
    const m = await me(t)
    expect(m.status).toBe(401)
    expect(((await m.json()) as { error: string }).error).toBe(ileti)
    expect((await raporlar(t)).status).toBe(401)
    const g = await giris('deneme', 'gizli123')
    expect(g.status).toBe(401)
    expect(await g.json()).toMatchObject({ error: ileti, kod: 'pdf-siniri' })
  })
  it('yönetici sınırı artırınca / kaldırınca / sayacı sıfırlayınca otomatik pasif kalkar; elle pasif kalır', async () => {
    const { users, satir, tok, usage, me } = await kur()
    for (const u of ['artir', 'kaldir', 'sifirla', 'elle']) await users('POST', { username: u, password: 'gizli123', pdfSiniri: 1 })
    const tk: Record<string, string> = {}
    for (const u of ['artir', 'kaldir', 'sifirla']) { tk[u] = await tok(u); expect((await usage(tk[u])).status).toBe(200); expect((await satir(u)).pasifNedeni).toBe('pdf-siniri') }
    // Düzenleme formu "pasif: true"yu geri gönderse de sınır kullanımın üstüne çıkınca açılır
    await users('PATCH', { username: 'artir', pdfSiniri: 3, pasif: true })
    expect(await satir('artir')).toMatchObject({ pasif: false, pasifNedeni: null, kalanPdf: 2 })
    expect((await me(tk.artir)).status).toBe(200)
    expect((await usage(tk.artir)).status).toBe(200)
    await users('PATCH', { username: 'kaldir', pdfSiniri: null })
    expect(await satir('kaldir')).toMatchObject({ pasif: false, kalanPdf: null })
    await users('PATCH', { username: 'sifirla', pdfSifirla: true })
    expect(await satir('sifirla')).toMatchObject({ pasif: false, kalanPdf: 1 })
    // Sınırı kullanıma eşit bırakmak açmaz
    const t2 = await tok('sifirla'); await usage(t2)
    await users('PATCH', { username: 'sifirla', note: 'not' })
    expect((await satir('sifirla')).pasif).toBe(true)
    // Elle pasif: sınır artışı / sıfırlama açmaz
    await users('PATCH', { username: 'elle', pasif: true })
    expect(await satir('elle')).toMatchObject({ pasif: true, pasifNedeni: 'yonetici' })
    await users('PATCH', { username: 'elle', pdfSiniri: 10, pdfSifirla: true })
    expect((await satir('elle')).pasif).toBe(true)
    await users('PATCH', { username: 'elle', pasif: false })
    expect(await satir('elle')).toMatchObject({ pasif: false, pasifNedeni: null })
  })
  it('"Aktif et" (pasif:false) sınır doluyken açar ama çıktı 403 "sinir"; sınır baştan 0 ise çıktı 403, hesap pasif olmaz', async () => {
    const { users, satir, tok, usage } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', pdfSiniri: 1 })
    const t = await tok('deneme')
    await usage(t)
    await users('PATCH', { username: 'deneme', pasif: false })
    const r = await usage(t)
    expect(r.status).toBe(403)
    expect(await r.json()).toMatchObject({ kod: 'sinir' })
    await users('POST', { username: 'sifir', password: 'gizli123', pdfSiniri: 0 })
    expect((await usage(await tok('sifir'))).status).toBe(403)
    expect((await satir('sifir')).pasif).toBe(false)
  })
  it('yerleşik / sınırsız hesaplar pasif olmaz', async () => {
    const { users, satir, tok, usage, giris } = await kur()
    await users('POST', { username: 'sinirsiz', password: 'gizli123' })
    const t = await tok('sinirsiz')
    for (let i = 0; i < 4; i++) expect((await usage(t)).status).toBe(200)
    expect((await satir('sinirsiz')).pasif).toBe(false)
    const bil = ((await (await giris('bilirkisi', S.user)).json()) as { token: string }).token
    expect(await (await usage(bil)).json()).toMatchObject({ ok: true, kalanPdf: null })
  })
})

describe('Üretilen raporlar kütüğü', () => {
  it('her başarılı çıktı kayıt + dondurulmuş kopya üretir; özet sunucuda kanonik JSON üzerinden hesaplanır', async () => {
    const { users, tok, usage, raporlar, rk } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123' })
    const t = await tok('deneme')
    const dosya = ornekDosya()
    // İstemcinin gönderdiği sahte özet / kimlik alanları dikkate alınmaz; kimlik temizlenir
    const r = await usage(t, { olay: 'pdf', caseId: 'case-1', kimlik: { dosyaAdi: '  Ayaş\u0000 kazası\n ', dosyaNo: '2026/15', mahkeme: 'x'.repeat(500) }, snapshot: dosya, hash: 'sahte' })
    expect(r.status).toBe(200)
    const j = (await r.json()) as { kayit: { id: string; no: number; hash: string; kopya: boolean } }
    const beklenen = await sha256Hex(kanonikJson(dosya))
    expect(j.kayit).toMatchObject({ no: 1, hash: beklenen, kopya: true })
    expect(j.kayit.id).toMatch(/^R000001-[0-9a-f]{6}$/)
    // Anahtar sırası farklı aynı veri → aynı özet
    expect(await sha256Hex(kanonikJson({ factorEntries: [], dosya: { mahkemeAdi: 'Asliye Ceza Mahkemesi', dosyaNo: '2026/15', mahkemeNo: '3.' }, title: 'Ayaş kazası', id: 'case-1', yok: undefined }))).toBe(beklenen)

    // Eski istemci: kopya yok, yine sayılır ve kaydedilir
    const eski = await usage(t, { olay: 'docx' })
    expect(eski.status).toBe(200)
    expect(((await eski.json()) as { kayit: { kopya: boolean; hash: string | null } }).kayit).toMatchObject({ kopya: false, hash: null })

    const l = (await (await raporlar(t)).json()) as { raporlar: RaporKaydi[]; toplam: number }
    expect(l.toplam).toBe(2)
    expect(l.raporlar.map((x) => [x.no, x.olay])).toEqual([[2, 'docx'], [1, 'pdf']])
    const ilk = l.raporlar[1]
    expect(ilk).toMatchObject({ caseId: 'case-1', dosyaAdi: 'Ayaş kazası', dosyaNo: '2026/15', hash: beklenen, kopya: true })
    expect(ilk.mahkeme!.length).toBe(200)
    expect(Date.parse(ilk.tarih)).toBeGreaterThan(Date.now() - 60_000)

    const g = await raporlar(t, `?id=${ilk.id}`)
    expect(g.status).toBe(200)
    const kopya = (await g.json()) as { kayit: RaporKaydi; case: Record<string, unknown> }
    expect(kopya.kayit.id).toBe(ilk.id)
    expect(kopya.case).toEqual(dosya)
    expect(await sha256Hex(kanonikJson(kopya.case))).toBe(beklenen)
    // Kopya donmuştur: anahtarlar kullanıcı ad alanında
    expect([...rk.raw.keys()].every((k) => k.startsWith('u/deneme/'))).toBe(true)
  })
  it('kimlik verilmezse kopyadan çıkarılır', async () => {
    const { tok, usage, raporlar, users } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123' })
    const t = await tok('deneme')
    await usage(t, { olay: 'pdf', snapshot: ornekDosya() })
    const l = (await (await raporlar(t)).json()) as { raporlar: RaporKaydi[] }
    expect(l.raporlar[0]).toMatchObject({ caseId: 'case-1', dosyaAdi: 'Ayaş kazası', dosyaNo: '2026/15', mahkeme: '3. Asliye Ceza Mahkemesi' })
  })
  it('kopya sınırı (2 MB): kibarca 413, hak düşülmez, kayıt yok', async () => {
    const { users, satir, tok, usage, raporlar } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', pdfSiniri: 1 })
    const t = await tok('deneme')
    const r = await usage(t, { olay: 'pdf', snapshot: ornekDosya({ uzun: 'x'.repeat(KOPYA_SINIRI) }) })
    expect(r.status).toBe(413)
    const j = (await r.json()) as { error: string; kod: string }
    expect(j.kod).toBe('buyuk')
    expect(j.error).toContain('hakkınızdan düşülmedi')
    expect(await satir('deneme')).toMatchObject({ kalanPdf: 1, pasif: false })
    expect(((await (await raporlar(t)).json()) as { toplam: number }).toplam).toBe(0)
    // Gövde zarfı da sınırlı (ayrıştırmadan önce)
    const dev = await handleUsage(istek('POST', 'usage', JSON.stringify({ olay: 'pdf', snapshot: { a: 'y'.repeat(KOPYA_SINIRI + 100 * 1024) } }), t), (await kur()).kv, S, memKV())
    expect(dev.status).toBe(413)
    // geçersiz kopya
    expect((await usage(t, { olay: 'pdf', snapshot: 'metin' })).status).toBe(400)
    expect((await usage(t, { olay: 'pdf', snapshot: ornekDosya() })).status).toBe(200)
  })
  it('yalnız kendi raporları: başka kullanıcı listeyi göremez, kimliği bilse de kopyayı okuyamaz (404); oturumsuz 401', async () => {
    const { users, tok, usage, raporlar, admin } = await kur()
    await users('POST', { username: 'ayse', password: 'gizli123' })
    await users('POST', { username: 'mehmet', password: 'gizli123' })
    const ta = await tok('ayse'), tm = await tok('mehmet')
    const j = (await (await usage(ta, { olay: 'pdf', snapshot: ornekDosya() })).json()) as { kayit: { id: string } }
    expect(((await (await raporlar(tm)).json()) as { toplam: number }).toplam).toBe(0)
    expect((await raporlar(tm, `?id=${j.kayit.id}`)).status).toBe(404)
    // yönetici ?user= vermeden kendi kütüğüne bakar (denetim için ?user= gerekir; bkz. rapor-koruma.test.ts)
    expect((await raporlar(admin, `?id=${j.kayit.id}`)).status).toBe(404)
    expect((await raporlar(ta, `?id=${j.kayit.id}`)).status).toBe(200)
    expect((await raporlar(ta, '?id=../mehmet/index')).status).toBe(400)
    expect((await handleRaporlar(istek('GET', 'raporlar'), memKV(), S)).status).toBe(401)
    // POST yalnız ?id=&islem=suret (SURET izni; bkz. rapor-koruma.test.ts); başka yöntem 405
    expect((await handleRaporlar(istek('POST', 'raporlar', {}, ta), memKV(), S)).status).toBe(400)
    expect((await handleRaporlar(istek('PUT', 'raporlar', {}, ta), memKV(), S)).status).toBe(405)
  })
  it('kütük deposu verilmezse (eski kurulum) sayaç yine işler; yönetici çıktısı da kaydedilir', async () => {
    const { kv, admin, usage, raporlar } = await kur()
    const r = await handleUsage(istek('POST', 'usage', { olay: 'pdf', snapshot: ornekDosya() }, admin), kv, S)
    expect(await r.json()).toMatchObject({ ok: true, kayit: null })
    await usage(admin, { olay: 'docx', snapshot: ornekDosya() })
    expect(((await (await raporlar(admin)).json()) as { toplam: number }).toplam).toBe(1)
  })
  it('metinTemizle: kontrol karakteri, boşluk, uzunluk; boş → null', () => {
    expect(metinTemizle('  a\u0007b\r\nc  ')).toBe('a b c')
    expect(metinTemizle('')).toBeNull()
    expect(metinTemizle({})).toBeNull()
    expect(metinTemizle(12)).toBe('12')
  })
})
