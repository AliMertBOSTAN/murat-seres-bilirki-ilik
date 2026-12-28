import { describe, it, expect } from 'vitest'
import { handleAtama, handleCaseFilesAtamali, handleCasesAtamali } from '../../netlify/functions/_atamaCore'
import type { CasesKV } from '../../netlify/functions/_casesCore'
import type { EkMetaVeri, FilesKV } from '../../netlify/functions/_caseFilesCore'
import { handleIstatistik } from '../../netlify/functions/_istatistikCore'
import { handleMahkeme, type MahkemeDosyasi, type SunusDurumu } from '../../netlify/functions/_mahkemeCore'
import { handleOrtakListe } from '../../netlify/functions/_ortakListeCore'
import { handleRaporlar } from '../../netlify/functions/_raporlarCore'
import { handleLogin, handleMe, handleUsage, handleUsers } from '../../netlify/functions/_usersCore'
import type { KV } from '../../netlify/functions/_settingsCore'
import { asamaSecebilir, asamayaAl, istekleriEkle, sonSunus, type Asama, type Surec } from '@/lib/dosyaDurumu'
import { yolIzinli } from '@/lib/yetki'

const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return { raw, get: async (k) => (raw.has(k) ? JSON.parse(JSON.stringify(raw.get(k))) : null), set: async (k, v) => { raw.set(k, JSON.parse(JSON.stringify(v))) }, delete: async (k) => { raw.delete(k) }, list: async (p = '') => [...raw.keys()].filter((k) => k.startsWith(p)) }
}
const memFiles = (): FilesKV => {
  const raw = new Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }>()
  return { getBinary: async (k) => raw.get(k) ?? null, setBinary: async (k, data, metadata) => { raw.set(k, { data, metadata }) }, delete: async (k) => { raw.delete(k) }, list: async (p) => [...raw.keys()].filter((k) => k.startsWith(p)) }
}
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const req = (method: string, url: string, body?: unknown, token?: string, headers: Record<string, string> = {}) =>
  new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body) })

const ANKARA1 = { il: 'Ankara', no: 1, ad: 'AĞIR CEZA MAHKEMESİ' }, ANKARA2 = { ...ANKARA1, no: 2 }
type Dosya = Record<string, unknown> & { id: string; dosya: Record<string, unknown>; surec?: Surec }
const dosya = (id = 'k1'): Dosya => ({
  id, title: 'Kızılay kazası', dosya: { raporTuru: 'BİLİRKİŞİ RAPORUDUR', dosyaNo: '2026/12', mahkemeIli: 'Ankara', mahkemeNo: 1, mahkemeAdi: 'AĞIR CEZA MAHKEMESİ' },
  atama: { atayan: 'veri1', not: 'gizli not' }, rapor: { bolumler: {}, haricKartlar: ['x#0'] }, kroki: { dosya: { id: 'kr1', name: 'kroki.png', type: 'image/png', size: 3 } },
  ekler: [{ id: 'foto1', name: 'yol.jpg', type: 'image/jpeg', size: 3 }, { id: 'belge1', name: 'ifade.pdf', type: 'application/pdf', size: 3 }],
  factorEntries: [{ factorId: 'x', entityIndex: null, ekler: [{ id: 'haric1', name: 'a.jpg', type: 'image/jpeg', size: 3 }] }],
})

async function kur() {
  const users = memKV(), cases = memKV(), raporlar = memKV(), files = memFiles(), ayar = memKV()
  const tokenAl = async (username: string, password: string) => ((await (await handleLogin(req('POST', 'auth-login', { username, password }), users as KV, S)).json()) as { token: string }).token
  const admin = await tokenAl('admin', S.admin)
  const kullanici = (method: string, b: unknown) => handleUsers(req(method, 'users', b, admin), users, S)
  for (const [username, ek] of [['ayse', {}], ['ankara1', { rol: 'hakim', mahkeme: ANKARA1 }], ['ankara2', { rol: 'hakim', mahkeme: ANKARA2 }]] as const) expect((await kullanici('POST', { username, password: 'gizli123', ...ek })).status).toBe(200)
  const ayse = await tokenAl('ayse', 'gizli123'), h1 = await tokenAl('ankara1', 'gizli123'), h2 = await tokenAl('ankara2', 'gizli123')
  const mahkeme = (method: string, q: string, token: string, b?: unknown) => handleMahkeme(req(method, `mahkeme${q}`, b, token), cases, files, raporlar, S, users)
  const liste = async (token = h1) => ((await (await mahkeme('GET', '', token)).json()) as { dosyalar: MahkemeDosyasi[] }).dosyalar
  let base: string | null = null
  const kaydet = async (c: Dosya) => {
    const r = await handleCasesAtamali(req('PUT', 'cases', { case: c, baseUpdatedAt: base }, ayse), cases, S, users), j = (await r.json()) as { updatedAt: string; surec?: Surec }
    if (r.status === 200) base = j.updatedAt
    return { status: r.status, ...j }
  }
  const cikti = async (c: Dosya) => expect((await handleUsage(req('POST', 'usage', { olay: 'pdf', caseId: c.id, snapshot: c }, ayse), users, S, raporlar)).status).toBe(200)
  const durum = async (id = 'k1') => (await (await mahkeme('GET', `?islem=durum&caseId=${id}`, ayse)).json()) as SunusDurumu
  const asama = (c: Dosya, a: Asama) => { c.surec = asamayaAl(c as never, a, undefined, new Date(Date.now() - 60_000).toISOString()); return c }
  return { users, cases, raporlar, files, ayar, admin, ayse, h1, h2, kullanici, mahkeme, liste, kaydet, cikti, durum, asama, tokenAl }
}
const K1 = '?sahip=ayse&caseId=k1'

describe('Hakim / hakime hesabı', () => {
  it('mahkemesiz açılamaz; mahkeme girişte ve auth-me\'de döner; başka role geçince silinir', async () => {
    const { kullanici, users, h1 } = await kur()
    for (const mahkeme of [undefined, { il: '', ad: 'X' }, { il: 'Ankara', ad: '' }, { ...ANKARA1, no: -1 }]) expect((await kullanici('POST', { username: 'yeni', password: 'gizli123', rol: 'hakim', mahkeme })).status).toBe(400)
    expect((await kullanici('PATCH', { username: 'ayse', rol: 'hakim' })).status).toBe(400)
    expect(await (await handleMe(req('GET', 'auth-me', undefined, h1), users, S)).json()).toMatchObject({ rol: 'hakim', mahkeme: 'ANKARA 1 AĞIR CEZA MAHKEMESİ' })
    const l = (await (await kullanici('PATCH', { username: 'ankara1', rol: 'bilirkisi' })).json()) as { users: { username: string; mahkeme?: unknown }[] }
    expect(l.users.find((u) => u.username === 'ankara1')).not.toHaveProperty('mahkeme')
  })
  it('dosya, ek, atama, rapor kütüğü, istatistik ve çıktı uçları kapalıdır', async () => {
    const { h1, users, cases, files, raporlar, ayar } = await kur()
    const r = await Promise.all([
      handleCasesAtamali(req('GET', 'cases', undefined, h1), cases, S, users), handleCasesAtamali(req('PUT', 'cases', { case: dosya() }, h1), cases, S, users),
      handleCaseFilesAtamali(req('GET', 'case-files?caseId=k1&id=foto1', undefined, h1), files, cases, S, users), handleAtama(req('GET', 'atama', undefined, h1), cases, files, S, users),
      handleRaporlar(req('GET', 'raporlar', undefined, h1), raporlar, S, users), handleIstatistik(req('GET', 'istatistik', undefined, h1), cases, raporlar, ayar, S, users), handleOrtakListe(req('GET', 'ortak-liste', undefined, h1), ayar, S, users),
    ])
    expect(r.map((x) => x.status)).toEqual(Array(7).fill(401))
    expect((await handleUsage(req('POST', 'usage', { olay: 'pdf', snapshot: dosya() }, h1), users, S, raporlar)).status).toBe(403)
    expect([...cases.raw.keys()].some((k) => k.startsWith('u/ankara1'))).toBe(false)
  })
  it('istemcide yalnız Mahkeme Dosyaları ve Hesabım açıktır, aşama seçemez', () => {
    const h = { role: 'kullanici', rol: 'hakim' } as const
    expect(['/mahkeme', '/mahkeme/rapor/a/b', '/hesabim', '/dosya/giris', '/rapor/onizleme', '/istatistik', '/ayarlar', '/mahkemeler'].map((y) => yolIzinli(h, y))).toEqual([true, true, true, false, false, false, false, false])
    expect(asamaSecebilir(h, 'veri')).toBe(false)
  })
})

describe('Mahkemeye sunulan rapor', () => {
  it('taslak ve hazır rapor görünmez; sunulunca yalnız o mahkemenin hesabı görür', async () => {
    const { kaydet, cikti, asama, liste, mahkeme, h1, h2, ayse } = await kur(), c = dosya()
    await kaydet(c); await cikti(c)
    for (const a of ['inceleme', 'hazir'] as const) { await kaydet(asama(c, a)); expect(await liste()).toEqual([]); expect((await mahkeme('GET', K1, h1)).status).toBe(404) }
    await kaydet(asama(c, 'mahkemede'))
    expect(await liste()).toMatchObject([{ sahip: 'ayse', caseId: 'k1', dosyaNo: '2026/12', asama: 'mahkemede', rapor: { no: 1 }, ekRapor: null }])
    expect((await mahkeme('GET', K1, h1)).status).toBe(200)
    expect(await liste(h2)).toEqual([])
    for (const [m, q, b] of [['GET', K1], ['GET', `${K1}&ek=foto1`], ['POST', `?islem=suret&sahip=ayse&caseId=k1`], ['POST', '?islem=ek-rapor', { sahip: 'ayse', caseId: 'k1', gerekce: 'x' }]] as const) expect((await mahkeme(m, q, h2, b)).status).toBe(404)
    expect((await mahkeme('GET', '', ayse)).status).toBe(403)
    expect((await mahkeme('GET', '', 'bozuk')).status).toBe(401)
  })
  it('hakim canlı dosyayı değil sunulan kopyayı görür; atama notu, aşama geçmişi ve rapora girmeyen ekler gönderilmez', async () => {
    const { kaydet, cikti, asama, mahkeme, h1, files, liste } = await kur(), c = dosya()
    for (const id of ['foto1', 'belge1', 'haric1', 'kr1']) await files.setBinary(`u/ayse/f/k1/${id}`, new Uint8Array([1, 2, 3]).buffer, { type: 'image/jpeg', size: 3, updatedAt: '' })
    await cikti(c); await kaydet(asama(c, 'mahkemede'))
    await new Promise((x) => setTimeout(x, 5)) // sunuş ile yeni çıktı aynı milisaniyeye düşmesin
    c.title = 'Sonradan değişti'; await kaydet(c); await cikti(c)
    const j = (await (await mahkeme('GET', K1, h1)).json()) as { case: Dosya; kayit: { no: number } }
    expect(j.kayit.no).toBe(1); expect(j.case.title).toBe('Kızılay kazası')
    expect(j.case).not.toHaveProperty('atama'); expect(j.case).not.toHaveProperty('surec'); expect(j.case).not.toHaveProperty('kroki')
    expect((j.case.ekler as { id: string }[]).map((e) => e.id)).toEqual(['foto1'])
    expect(await Promise.all(['foto1', 'belge1', 'haric1', 'kr1', '../x'].map(async (e) => (await mahkeme('GET', `${K1}&ek=${e}`, h1)).status))).toEqual([200, 404, 404, 404, 404])
    // Suret: hak düşmez, sayılır
    expect(await (await mahkeme('POST', '?islem=suret&sahip=ayse&caseId=k1', h1)).json()).toMatchObject({ ok: true, suret: { sira: 1 } })
    expect((await liste())[0].rapor).toMatchObject({ no: 1, suretSayisi: 1 })
  })
  it('sunuş geri alınınca ya da mahkeme değişince listeden kalkar; dosya silinince kalır', async () => {
    const { kaydet, cikti, asama, liste, cases, ayse, users, h2 } = await kur(), c = dosya()
    await cikti(c); await kaydet(asama(c, 'mahkemede')); expect(await liste()).toHaveLength(1)
    await kaydet(asama(c, 'hazir')); expect(await liste()).toEqual([])
    await kaydet(asama(c, 'mahkemede')); expect(await liste()).toHaveLength(1)
    c.dosya.mahkemeNo = 2; await kaydet(c)
    expect(await liste()).toEqual([])
    expect(await liste(h2)).toMatchObject([{ rapor: null }]) // 1. mahkeme adıyla alınan çıktı 2. mahkemeye gösterilmez
    expect([...cases.raw.keys()].filter((k) => k.startsWith('mahkeme/'))).toEqual(['mahkeme/ankara-2-agir-ceza-mahkemesi/ayse/k1'])
    await cikti(c); expect((await liste(h2))[0].rapor).toMatchObject({ no: 2 })
    await handleCasesAtamali(req('DELETE', 'cases?id=k1&kalici=1', undefined, ayse), cases, S, users)
    expect(await liste(h2)).toHaveLength(1)
  })
  it('hesabın mahkemesi ya da rolü değişince açık oturumda da hemen geçerli olur', async () => {
    const { kaydet, cikti, asama, liste, kullanici, mahkeme, h1 } = await kur(), c = dosya()
    await cikti(c); await kaydet(asama(c, 'mahkemede'))
    await kullanici('PATCH', { username: 'ankara1', mahkeme: ANKARA2 }); expect(await liste()).toEqual([])
    await kullanici('PATCH', { username: 'ankara1', mahkeme: ANKARA1 }); expect(await liste()).toHaveLength(1)
    await kullanici('PATCH', { username: 'ankara1', pasif: true }); expect((await mahkeme('GET', '', h1)).status).toBe(401)
  })
  it('kaza tutanağı ve ili seçilmemiş dosya sunulmaz', async () => {
    const { kaydet, asama, liste, durum } = await kur()
    const c = dosya(); delete c.dosya.mahkemeIli; await kaydet(asama(c, 'mahkemede'))
    expect(await liste()).toEqual([]); expect(await durum()).toMatchObject({ sunuldu: true, eksik: 'mahkeme' })
    expect(sonSunus({ dosya: { raporTuru: 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI' }, surec: { gecmis: [{ asama: 'mahkemede', tarih: '2026-12-01T00:00:00Z' }] } } as never)).toBeNull()
  })
  it('bilirkişi hakimin raporu görüp görmediğini öğrenir', async () => {
    const { kaydet, cikti, asama, durum, kullanici, mahkeme, h1 } = await kur(), c = dosya()
    await kaydet(c); expect(await durum()).toMatchObject({ sunuldu: false, eksik: null })
    await kaydet(asama(c, 'mahkemede')); expect(await durum()).toMatchObject({ sunuldu: true, eksik: 'rapor' })
    await cikti(c); expect(await durum()).toMatchObject({ eksik: null, rapor: { no: 1 }, mahkeme: 'ANKARA 1 AĞIR CEZA MAHKEMESİ' })
    await kullanici('PATCH', { username: 'ankara1', pasif: true }); expect(await durum()).toMatchObject({ eksik: 'hesap' })
    expect((await mahkeme('GET', '?islem=durum&caseId=k1', h1)).status).toBe(401)
  })
})

describe('Ek rapor isteği', () => {
  it('gerekçe zorunlu; istek dosyaya işlenir, önceki rapor görünmeye devam eder, yeni rapor sunulunca değişir', async () => {
    const { kaydet, cikti, asama, liste, mahkeme, h1, cases, ayse, users } = await kur(), c = dosya()
    await cikti(c); const kayitli = await kaydet(asama(c, 'mahkemede')); expect(kayitli.surec).toBeUndefined()
    const iste = (gerekce: string) => mahkeme('POST', '?islem=ek-rapor', h1, { sahip: 'ayse', caseId: 'k1', gerekce })
    expect((await iste('  ')).status).toBe(400)
    expect(await (await iste('Takograf kaydı da incelensin.')).json()).toMatchObject({ ok: true, dosya: { asama: 'ek-rapor', ekRapor: { gerekce: 'Takograf kaydı da incelensin.' }, rapor: { no: 1 } } })
    expect((await iste('tekrar')).status).toBe(409)
    const satirlar = async () => ((await (await handleCasesAtamali(req('GET', 'cases', undefined, ayse), cases, S, users)).json()) as { cases: { ekRapor?: string }[] }).cases
    expect((await satirlar())[0].ekRapor).toBeTruthy()
    // Bilirkişi isteği görmeden düzenlemeye devam etti: çakışma olmaz, istek silinmez, yanıtta geri gelir
    c.title = 'Düzenlendi'; const r = await kaydet(c)
    expect(r.status).toBe(200); expect(r.surec!.gecmis.at(-1)).toMatchObject({ asama: 'ek-rapor', kim: 'ankara1', not: 'Takograf kaydı da incelensin.' })
    c.surec = r.surec
    await kaydet(asama(c, 'inceleme')); expect((await liste())[0]).toMatchObject({ asama: 'hazirlaniyor', rapor: { no: 1 } })
    await cikti(c); await kaydet(asama(c, 'hazir')); expect((await liste())[0].rapor).toMatchObject({ no: 1 })
    await new Promise((x) => setTimeout(x, 3))
    c.surec!.gecmis.push({ asama: 'mahkemede', tarih: new Date().toISOString() }); await kaydet(c)
    expect((await liste())[0]).toMatchObject({ asama: 'mahkemede', ekRapor: null, rapor: { no: 2 } })
    expect((await satirlar())[0].ekRapor).toBeUndefined()
  })
  it('başka cihazdaki gerçek değişiklik yine çakışmadır; istemci ek rapor gerekçesi uyduramaz', async () => {
    const { kaydet, cikti, asama, mahkeme, h1, cases, ayse, users } = await kur(), c = dosya()
    await cikti(c); await kaydet(asama(c, 'mahkemede'))
    const eskiBase = (cases.raw.get('u/ayse/c/k1') as { updatedAt: string }).updatedAt
    await mahkeme('POST', '?islem=ek-rapor', h1, { sahip: 'ayse', caseId: 'k1', gerekce: 'x' })
    const put = (b: unknown) => handleCasesAtamali(req('PUT', 'cases', b, ayse), cases, S, users)
    expect((await put({ case: { ...c, title: 'A' }, baseUpdatedAt: eskiBase })).status).toBe(200)
    expect((await put({ case: { ...c, title: 'B' }, baseUpdatedAt: eskiBase })).status).toBe(409)
    await put({ case: { ...c, surec: { gecmis: [{ asama: 'ek-rapor', tarih: new Date().toISOString(), not: 'uydurma' }] } }, force: true })
    expect(JSON.stringify(cases.raw.get('u/ayse/c/k1'))).not.toContain('uydurma')
  })
  it('istekleriEkle yalnız eksik ek rapor isteklerini alır', () => {
    const y = { dosya: {}, surec: { gecmis: [{ asama: 'mahkemede', tarih: '2026-12-01T00:00:00.000Z' }] } } as never
    const s = { gecmis: [{ asama: 'veri', tarih: '2026-11-01T00:00:00.000Z' }, { asama: 'ek-rapor', tarih: '2026-12-02T00:00:00.000Z', not: 'n' }] }
    const r = istekleriEkle(y, s)!
    expect(r.gecmis.map((k) => k.asama)).toEqual(['mahkemede', 'ek-rapor']); expect(istekleriEkle({ dosya: {}, surec: r } as never, s)).toBeNull()
  })
})
