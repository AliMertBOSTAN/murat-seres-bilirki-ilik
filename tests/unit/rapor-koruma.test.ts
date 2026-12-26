import { describe, it, expect } from 'vitest'
import { handleLogin, handleUsage, handleUsers } from '../../netlify/functions/_usersCore'
import { handleRaporlar, type RaporKaydi } from '../../netlify/functions/_raporlarCore'
import { handleCases, type CasesKV } from '../../netlify/functions/_casesCore'
import { damgaMetni, suretMetni } from '@/lib/raporKayitlari'

/**
 * Kötüye kullanım kuralları (sahibi: "eski raporu düzenleyip bedavaya yeni rapor almasın"):
 *  A. Her canlı çıktı bir hak düşer ve yeni numara alır — aynı dosya (caseId) başka kazaya çevrilse de, içerik aynı olsa da.
 *  B. Ücretsiz yeniden baskı yalnız SURET: kayıt id'si → sunucudaki dondurulmuş kopya (özet), caseId ile değil; hak düşmez.
 *  F. Silinen kullanıcının adı yeniden kullanılamaz (yeni hesap eski kayıtları göremez).
 *  G. Yönetici denetimi: GET /api/raporlar?user= (yalnız yönetici).
 */
const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return { raw, get: async (k) => raw.get(k) ?? null, set: async (k, v) => { raw.set(k, JSON.parse(JSON.stringify(v))) }, delete: async (k) => { raw.delete(k) } }
}
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const istek = (method: string, url: string, body?: unknown, token?: string) => new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
const dosya = (ek: Record<string, unknown> = {}) => ({ id: 'case-1', title: 'Ayaş kazası', dosya: { dosyaNo: '2026/15', mahkemeAdi: 'Asliye Ceza' }, taraflar: ['Ali'], ...ek })

async function kur() {
  const kv = memKV(), rk = memKV(), ck = memKV()
  const giris = (username: string, password: string) => handleLogin(istek('POST', 'auth-login', { username, password }), kv, S)
  const admin = ((await (await giris('admin', S.admin)).json()) as { token: string }).token
  const users = (method: string, body?: unknown, q = '') => handleUsers(istek(method, `users${q}`, body, admin), kv, S, { raporKv: rk, casesKv: ck })
  const tok = async (u: string) => ((await (await giris(u, 'gizli123')).json()) as { token: string }).token
  const usage = async (t: string, body: Record<string, unknown>) => { const r = await handleUsage(istek('POST', 'usage', body, t), kv, S, rk); return { status: r.status, j: (await r.json()) as { kalanPdf: number | null; pdfCount: number; docxCount: number; kayit: RaporKaydi } } }
  const raporlar = async (t: string, q = '', method = 'GET') => { const r = await handleRaporlar(istek(method, `raporlar${q}`, undefined, t), rk, S, kv); return { status: r.status, j: (await r.json()) as Record<string, unknown> } }
  const satir = async (u: string) => ((await (await users('GET')).json()) as { users: { username: string; pdfCount: number; docxCount: number; kalanPdf: number | null }[] }).users.find((x) => x.username === u)!
  return { kv, rk, ck, admin, users, tok, usage, raporlar, satir }
}

describe('A. Bir dosyayı birçok kazaya kullanma: her canlı çıktı ayrı, ücretli rapor', () => {
  it('aynı caseId, içerik değiştirilerek (başka taraflar) yeniden basılınca hak düşer, yeni numara ve farklı özet alır', async () => {
    const { users, tok, usage, raporlar } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', pdfSiniri: 5 })
    const t = await tok('deneme')
    const r1 = await usage(t, { olay: 'pdf', caseId: 'case-1', snapshot: dosya() })
    const r2 = await usage(t, { olay: 'pdf', caseId: 'case-1', snapshot: dosya({ title: 'Polatlı kazası', taraflar: ['Veli'] }) })
    const r3 = await usage(t, { olay: 'docx', caseId: 'case-1', snapshot: dosya({ title: 'Etimesgut kazası' }) })
    expect([r1.j.kalanPdf, r2.j.kalanPdf, r3.j.kalanPdf]).toEqual([4, 3, 2])
    expect(new Set([r1.j.kayit.no, r2.j.kayit.no, r3.j.kayit.no])).toEqual(new Set([1, 2, 3]))
    expect(r1.j.kayit.hash).not.toBe(r2.j.kayit.hash)
    // Kütükte her birinin kendi dondurulmuş kopyası: eski rapor, sonradan yapılan düzenlemeden etkilenmez
    const eski = await raporlar(t, `?id=${r1.j.kayit.id}`)
    expect((eski.j.case as { title: string }).title).toBe('Ayaş kazası')
  })
  it('içerik birebir aynı olsa da canlı çıktı yine sayılır (ücretsiz yeniden baskı yalnız SURET); kopyasız eski istemci de sayılır', async () => {
    const { users, tok, usage } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', pdfSiniri: 4 })
    const t = await tok('deneme')
    const a = await usage(t, { olay: 'pdf', caseId: 'case-1', snapshot: dosya() })
    const b = await usage(t, { olay: 'pdf', caseId: 'case-1', snapshot: dosya() })
    expect(a.j.kayit.hash).toBe(b.j.kayit.hash)
    expect(b.j.kayit.no).toBe(2)
    expect(b.j.kalanPdf).toBe(2)
    const c = await usage(t, { olay: 'pdf' })
    expect(c.status).toBe(200)
    expect(c.j.kalanPdf).toBe(1)
  })
})

describe('B. SURET: dondurulmuş kopyadan ücretsiz, salt okunur yeniden baskı', () => {
  it('hak düşmez, sayısı kayda işlenir; dosya sonradan düzenlense de suret eski özeti / içeriği verir', async () => {
    const { users, tok, usage, raporlar, satir } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', pdfSiniri: 3 })
    const t = await tok('deneme')
    const ilk = await usage(t, { olay: 'pdf', caseId: 'case-1', snapshot: dosya() })
    await usage(t, { olay: 'pdf', caseId: 'case-1', snapshot: dosya({ title: 'Başka kaza' }) }) // düzeltme = yeni ücretli rapor
    const once = await satir('deneme')
    const s1 = await raporlar(t, `?id=${ilk.j.kayit.id}&islem=suret`, 'POST')
    const s2 = await raporlar(t, `?id=${ilk.j.kayit.id}&islem=suret`, 'POST')
    expect(s1.status).toBe(200)
    expect(s2.j).toMatchObject({ ok: true, suret: { sira: 2 }, kayit: { id: ilk.j.kayit.id, no: 1, hash: ilk.j.kayit.hash, suretSayisi: 2 } })
    // Sayaç değişmedi
    const sonra = await satir('deneme')
    expect([sonra.pdfCount, sonra.docxCount, sonra.kalanPdf]).toEqual([once.pdfCount, once.docxCount, once.kalanPdf])
    // İçerik sunucudaki dondurulmuş kopyadır (düzenlenen dosya değil)
    const g = await raporlar(t, `?id=${ilk.j.kayit.id}`)
    expect(g.j.case).toMatchObject({ title: 'Ayaş kazası' })
    expect(g.j.kayit).toMatchObject({ suretSayisi: 2, hash: ilk.j.kayit.hash })
    const liste = (await raporlar(t)).j.raporlar as RaporKaydi[]
    expect(liste.find((x) => x.id === ilk.j.kayit.id)?.suretSayisi).toBe(2)
  })
  it('suret caseId ile alınamaz; başkasının / olmayan / kopyasız kayıt 404; geçersiz kimlik 400; personel 403', async () => {
    const { users, tok, usage, raporlar } = await kur()
    await users('POST', { username: 'ayse', password: 'gizli123' })
    await users('POST', { username: 'mehmet', password: 'gizli123' })
    await users('POST', { username: 'per', password: 'gizli123', rol: 'personel' })
    const ta = await tok('ayse'), tm = await tok('mehmet'), tp = await tok('per')
    const r = await usage(ta, { olay: 'pdf', caseId: 'case-1', snapshot: dosya() })
    const kopyasiz = await usage(ta, { olay: 'pdf', caseId: 'case-1' })
    expect((await raporlar(ta, '?caseId=case-1&islem=suret', 'POST')).status).toBe(400)
    expect((await raporlar(ta, '?id=case-1&islem=suret', 'POST')).status).toBe(400)
    expect((await raporlar(tm, `?id=${r.j.kayit.id}&islem=suret`, 'POST')).status).toBe(404)
    expect((await raporlar(ta, `?id=${kopyasiz.j.kayit.id}&islem=suret`, 'POST')).status).toBe(404)
    expect((await raporlar(ta, `?id=${r.j.kayit.id}`, 'POST')).status).toBe(400) // islem yok
    expect((await raporlar(tp, `?id=${r.j.kayit.id}&islem=suret`, 'POST')).status).toBe(403)
  })
  it.each(['personel', 'veri-girisi'])('%s: yalnız kaza tutanağının çıktısını ve suretini alır; hak düşer, kopya saklanır', async (rol) => {
    const { users, tok, usage, raporlar } = await kur()
    await users('POST', { username: 'kolluk', password: 'gizli123', rol, pdfSiniri: 3 })
    const t = await tok('kolluk'), ad = 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI'
    const kopya = (raporTuru: string, tutanak?: boolean) => ({ ...dosya(), dosya: { raporTuru }, rapor: { tutanak } })
    // rapor, kopyasız istek, işaretsiz ya da yalnız işaretli kopya: çıktı yok
    for (const snapshot of [undefined, dosya(), kopya(ad), kopya(ad, false), kopya('BİLİRKİŞİ RAPORUDUR', true), 'tutanak', { rapor: { tutanak: true } }]) expect((await usage(t, { olay: 'pdf', snapshot })).status, JSON.stringify(snapshot)).toBe(403)
    const r = await usage(t, { olay: 'pdf', snapshot: kopya(ad, true) })
    expect(r.status).toBe(200); expect(r.j.kalanPdf).toBe(2); expect(r.j.kayit.kopya).toBe(true)
    expect((await raporlar(t, `?id=${r.j.kayit.id}&islem=suret`, 'POST')).status).toBe(200)
    // Bilirkişiyken üretilmiş raporun sureti, rol değişince alınamaz
    await users('PATCH', { username: 'kolluk', rol: 'bilirkisi' })
    const rapor = await usage(t, { olay: 'pdf', snapshot: dosya() })
    await users('PATCH', { username: 'kolluk', rol })
    expect((await raporlar(t, `?id=${rapor.j.kayit.id}&islem=suret`, 'POST')).status).toBe(403)
  })
  it('hakkı biten (otomatik pasif) kullanıcı suret de alamaz (401); yönetici denetim için alabilir', async () => {
    const { users, tok, usage, raporlar, admin } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123', pdfSiniri: 1 })
    const t = await tok('deneme')
    const r = await usage(t, { olay: 'pdf', snapshot: dosya() })
    expect((await raporlar(t, `?id=${r.j.kayit.id}&islem=suret`, 'POST')).status).toBe(401)
    const s = await raporlar(admin, `?user=deneme&id=${r.j.kayit.id}&islem=suret`, 'POST')
    expect(s.status).toBe(200)
    expect(s.j).toMatchObject({ kayit: { suretSayisi: 1 } })
  })
  it('istemci damga / SURET metinleri: rapor no, kayıt kimliği, kullanıcı, özet başı; SURET — no — ilk tarih (TR saati)', () => {
    expect(damgaMetni({ id: 'R000007-3f9a1c', no: 7, hash: 'ab'.repeat(32) }, 'deneme')).toBe('Rapor kayıt no: R-0007 · R000007-3f9a1c · deneme · SHA-256 abababababab')
    expect(damgaMetni({ id: 'R000001-000000', no: 1, hash: null })).toBe('Rapor kayıt no: R-0001 · R000001-000000')
    expect(suretMetni({ no: 7, tarih: '2026-11-20T09:30:00.000Z' })).toMatch(/^SURET — R-0007 — 20\.11\.2026 12:30$/)
  })
})

describe('F. Silinen kullanıcının adı yeniden kullanılamaz', () => {
  it('silinip aynı adla yeniden eklenemez (409); eski oturum kayıtlara erişemez; kayıtlar yönetici için durur', async () => {
    const { users, tok, usage, raporlar, admin, rk } = await kur()
    await users('POST', { username: 'deneme', password: 'gizli123' })
    const eski = await tok('deneme')
    const r = await usage(eski, { olay: 'pdf', snapshot: dosya() })
    expect((await users('DELETE', undefined, '?username=deneme')).status).toBe(200)
    const yeniden = await users('POST', { username: 'deneme', password: 'baska123' })
    expect(yeniden.status).toBe(409)
    expect(await yeniden.json()).toMatchObject({ kod: 'silinmis-ad' })
    expect((await raporlar(eski)).status).toBe(401)
    expect((await raporlar(eski, `?id=${r.j.kayit.id}`)).status).toBe(401)
    // Liste mezar taşını gösterir; kayıtlar silinmedi, yönetici görür
    const l = (await (await users('GET')).json()) as { silinenler: { username: string; by: string }[] }
    expect(l.silinenler).toEqual([expect.objectContaining({ username: 'deneme', by: 'admin' })])
    expect(rk.raw.has(`u/deneme/r/${r.j.kayit.id}`)).toBe(true)
    expect((await raporlar(admin, '?user=deneme')).j).toMatchObject({ toplam: 1 })
    // Başka ad sorunsuz
    expect((await users('POST', { username: 'deneme2', password: 'gizli123' })).status).toBe(200)
  })
  it('mezar taşı öncesi silinmiş hesap: raporlar ya da dosyalar deposunda o ada ait dizin varsa ad reddedilir', async () => {
    const { users, rk, ck, kv } = await kur()
    await rk.set('u/eski.kullanici/index', { sira: 1, raporlar: [] })
    expect((await users('POST', { username: 'eski.kullanici', password: 'gizli123' })).status).toBe(409)
    await ck.set('u/eski2/index', { cases: {} })
    expect((await users('POST', { username: 'eski2', password: 'gizli123' })).status).toBe(409)
    // Depolar verilmezse (eski kurulum) yalnız mezar taşı denetlenir
    const adminT = ((await (await handleLogin(istek('POST', 'auth-login', { username: 'admin', password: S.admin }), kv, S)).json()) as { token: string }).token
    expect((await handleUsers(istek('POST', 'users', { username: 'eski2', password: 'gizli123' }, adminT), kv, S)).status).toBe(200)
  })
  it('kaza dosyaları: yeni hesap aynı adı alamadığından eski dosyalar başkasına açılmaz', async () => {
    const { users, tok, ck, kv } = await kur()
    await users('POST', { username: 'ayse', password: 'gizli123' })
    const t = await tok('ayse')
    const put = await handleCases(istek('PUT', 'cases', { case: { id: 'k-1', title: 'gizli' }, baseUpdatedAt: null }, t), ck, S, kv)
    expect(put.status).toBe(200)
    await users('DELETE', undefined, '?username=ayse')
    expect((await users('POST', { username: 'ayse', password: 'gizli123' })).status).toBe(409)
    expect((await handleCases(istek('GET', 'cases?id=k-1', undefined, t), ck, S, kv)).status).toBe(401)
  })
})

describe('G. Yönetici denetimi: GET /api/raporlar?user=', () => {
  it('yönetici kullanıcının listesini ve dondurulmuş kopyayı görür; test kullanıcısı ?user= ile (kendi adı dahil) 403', async () => {
    const { users, tok, usage, raporlar, admin } = await kur()
    await users('POST', { username: 'ayse', password: 'gizli123' })
    await users('POST', { username: 'mehmet', password: 'gizli123' })
    const ta = await tok('ayse'), tm = await tok('mehmet')
    const r = await usage(ta, { olay: 'pdf', caseId: 'case-1', snapshot: dosya(), kimlik: { dosyaAdi: 'Ayaş kazası', dosyaNo: '2026/15' } })
    const l = await raporlar(admin, '?user=ayse')
    expect(l.status).toBe(200)
    expect(l.j).toMatchObject({ toplam: 1, raporlar: [{ id: r.j.kayit.id, no: 1, dosyaAdi: 'Ayaş kazası', hash: r.j.kayit.hash }] })
    const k = await raporlar(admin, `?user=ayse&id=${r.j.kayit.id}`)
    expect(k.j).toMatchObject({ kayit: { id: r.j.kayit.id }, case: { title: 'Ayaş kazası' } })
    expect((await raporlar(admin, '?user=mehmet')).j).toMatchObject({ toplam: 0 })
    expect((await raporlar(tm, '?user=ayse')).status).toBe(403)
    expect((await raporlar(ta, '?user=ayse')).status).toBe(403)
    expect((await raporlar(tm, `?user=ayse&id=${r.j.kayit.id}&islem=suret`, 'POST')).status).toBe(403)
    expect((await raporlar(admin, '?user=../x')).status).toBe(400)
    expect((await handleRaporlar(istek('GET', 'raporlar?user=ayse'), memKV(), S)).status).toBe(403)
  })
})
