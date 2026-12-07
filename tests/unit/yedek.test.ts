import { describe, it, expect } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { dirCasesKV } from '../../scripts/devCasesKV'
import { dirFilesKV } from '../../scripts/devCaseFilesKV'
import { handleYedek, type YedekDepolari } from '../../netlify/functions/_yedekCore'
import { handleLogin, handleUsage, handleUsers } from '../../netlify/functions/_usersCore'
import { handleCases, type CasesKV } from '../../netlify/functions/_casesCore'
import { handleCaseFiles, type EkMetaVeri, type FilesKV } from '../../netlify/functions/_caseFilesCore'
import { handleRaporlar, type RaporIndex } from '../../netlify/functions/_raporlarCore'
import { handleSettingsPut } from '../../netlify/functions/_settingsCore'
import { yedekAl, yedekGeriYukle, yedekDogrula, yedekHatirlat, yedekYasi, type YedekDosyasi } from '../../src/lib/yedek'

/** Yönetici yedeği: yedek → geri yükleme gidiş-dönüşü, yetki, bozuk dosya reddi, birleştirme / değiştirme kipleri. */
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const kopyala = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return {
    raw,
    get: async (k) => (raw.has(k) ? kopyala(raw.get(k)) : null),
    set: async (k, v) => { if (v === null) raw.delete(k); else raw.set(k, kopyala(v)) },
    delete: async (k) => { raw.delete(k) },
    list: async (p = '') => [...raw.keys()].filter((k) => k.startsWith(p)),
  }
}
const memFiles = (): FilesKV & { raw: Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }> } => {
  const raw = new Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }>()
  return {
    raw,
    getBinary: async (k) => raw.get(k) ?? null,
    setBinary: async (k, data, metadata) => { raw.set(k, { data: data.slice(0), metadata: { ...metadata } }) },
    delete: async (k) => { raw.delete(k) },
    list: async (p) => [...raw.keys()].filter((k) => k.startsWith(p)),
  }
}

const istek = (method: string, url: string, body?: unknown, token?: string, headers: Record<string, string> = {}) =>
  new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : body instanceof Uint8Array ? (body as BodyInit) : typeof body === 'string' ? body : JSON.stringify(body) })

/** Bir sunucu ortamı (tüm depolar) + oturum yardımcıları */
async function ortam() {
  const d = { ayarlar: memKV(), kullanicilar: memKV(), dosyalar: memKV(), raporlar: memKV(), ekler: memFiles() } satisfies YedekDepolari
  const giris = async (username: string, password: string) => (await handleLogin(istek('POST', 'auth-login', { username, password }), d.kullanicilar, S)).json() as Promise<{ token?: string; error?: string }>
  const admin = (await giris('admin', S.admin)).token!
  const getir = (url: string, init?: RequestInit) => handleYedek(new Request(`http://x${url}`, init), d, S)
  const kullaniciEkle = (username: string, ek: Record<string, unknown> = {}) => handleUsers(istek('POST', 'users', { username, password: 'gizli123', ...ek }, admin), d.kullanicilar, S, { raporKv: d.raporlar, casesKv: d.dosyalar })
  const dosyaYaz = async (token: string, c: Record<string, unknown>) => {
    const mevcut = (await d.dosyalar.get(`u/${JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).username}/c/${c.id}`)) as { updatedAt: string } | null
    return handleCases(istek('PUT', 'cases', { case: c, baseUpdatedAt: mevcut?.updatedAt ?? null }, token), d.dosyalar, S, d.kullanicilar)
  }
  const ekYaz = (token: string, caseId: string, id: string, bytes: number[]) => handleCaseFiles(istek('PUT', `case-files?caseId=${caseId}&id=${id}`, new Uint8Array(bytes), token, { 'content-type': 'image/png' }), d.ekler, S, d.kullanicilar)
  const rapor = (token: string, c: Record<string, unknown>) => handleUsage(istek('POST', 'usage', { olay: 'pdf', caseId: c.id, snapshot: c }, token), d.kullanicilar, S, d.raporlar)
  return { d, admin, giris, getir, kullaniciEkle, dosyaYaz, ekYaz, rapor }
}

/** Örnek veri: ayar yayını, iki test kullanıcısı, dosyalar, ekler, raporlar, silinmiş kullanıcı */
async function doldur() {
  const o = await ortam()
  await handleSettingsPut(istek('PUT', 'settings-put', { settings: { version: '3', lastHash: 'h3', ornek: true } }, o.admin), o.d.ayarlar, S.admin)
  await o.kullaniciEkle('ayse', { pdfSiniri: 10, note: 'Ankara' })
  await o.kullaniciEkle('mehmet')
  await o.kullaniciEkle('eski')
  await handleUsers(istek('DELETE', 'users?username=eski', undefined, o.admin), o.d.kullanicilar, S)
  const ayse = (await o.giris('ayse', 'gizli123')).token!
  const mehmet = (await o.giris('mehmet', 'gizli123')).token!
  const c1 = { id: 'case-1', title: 'Ayaş kazası', dosya: { dosyaNo: '2026/15' }, factorEntries: [] }
  const c2 = { id: 'case-2', title: 'Polatlı kazası', dosya: { dosyaNo: '2026/16' }, factorEntries: [] }
  expect((await o.dosyaYaz(ayse, c1)).status).toBe(200)
  expect((await o.dosyaYaz(ayse, c2)).status).toBe(200)
  expect((await o.dosyaYaz(mehmet, { id: 'case-9', title: 'Mehmet dosyası', factorEntries: [] })).status).toBe(200)
  expect((await o.ekYaz(ayse, 'case-1', 'foto-1', [137, 80, 78, 71, 1, 2, 3, 255])).status).toBe(200)
  expect((await o.rapor(ayse, c1)).status).toBe(200)
  expect((await o.rapor(ayse, c2)).status).toBe(200)
  return { ...o, ayse, mehmet, c1, c2 }
}

const al = async (o: { admin: string; getir: (u: string, i?: RequestInit) => Promise<Response> }, ekler = true) => {
  const r = await yedekAl(o.admin, { ekler, getir: o.getir })
  if (!r.ok) throw new Error(r.message)
  // Dosyaya yazılıp okunmuş gibi
  return JSON.parse(JSON.stringify(r.deger)) as YedekDosyasi
}
const yukle = async (o: { admin: string; getir: (u: string, i?: RequestInit) => Promise<Response> }, y: YedekDosyasi, kip: 'birlestir' | 'degistir') => {
  const r = await yedekGeriYukle(o.admin, y, kip, { getir: o.getir })
  if (!r.ok) throw new Error(r.message)
  return r.deger
}

describe('yetki', () => {
  it('oturum yoksa / token bozuksa 401, yönetici değilse 403', async () => {
    const o = await doldur()
    expect((await handleYedek(istek('GET', 'yedek?islem=liste'), o.d, S)).status).toBe(401)
    expect((await handleYedek(istek('GET', 'yedek?islem=liste', undefined, 'bozuk.token'), o.d, S)).status).toBe(401)
    const bilirkisi = (await o.giris('bilirkisi', S.user)).token!
    for (const t of [bilirkisi, o.ayse]) {
      expect((await handleYedek(istek('GET', 'yedek?islem=liste', undefined, t), o.d, S)).status).toBe(403)
      expect((await handleYedek(istek('POST', 'yedek?islem=yaz', { kip: 'degistir', ogeler: [] }, t), o.d, S)).status).toBe(403)
      expect((await handleYedek(istek('POST', 'yedek?islem=bitir', { kip: 'degistir', anahtarlar: {} }, t), o.d, S)).status).toBe(403)
      expect((await handleYedek(istek('GET', 'yedek?islem=ek&anahtar=u/ayse/f/case-1/foto-1', undefined, t), o.d, S)).status).toBe(403)
    }
    expect((await handleYedek(istek('GET', 'yedek?islem=liste', undefined, o.admin), o.d, S)).status).toBe(200)
  })
  it('istemci 401 / 403 iletisini döndürür', async () => {
    const o = await doldur()
    const r = await yedekAl(o.ayse, { ekler: false, getir: o.getir })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toContain('yalnız yöneticiye')
  })
})

describe('yedek → geri yükleme gidiş-dönüşü', () => {
  it('yedek tüm bölümleri ve sayıları içerir', async () => {
    const o = await doldur()
    const y = await al(o)
    expect(y).toMatchObject({ tur: 'seres-yedek', surum: 1, olusturan: 'admin', eklerDahil: true })
    expect(Date.parse(y.olusturma)).toBeGreaterThan(Date.now() - 60_000)
    expect(y.sayilar).toMatchObject({ kazaDosyasi: 3, kullanici: 2, silinenKullanici: 1, rapor: 2, raporKopyasi: 2, ayar: 1, ayarGecmisi: 1, ek: 1, ekBoyutu: 8 })
    // Parola özetleri dahil (geri yükleme hesapları gerçekten getirsin)
    const doc = y.depolar.kullanicilar.doc as { users: { username: string; hash: string; salt: string }[] }
    expect(doc.users.find((u) => u.username === 'ayse')!.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(y.ekler['u/ayse/f/case-1/foto-1']).toMatchObject({ tur: 'image/png', boyut: 8 })
    expect(yedekDogrula(JSON.stringify(y)).ok).toBe(true)
    // Eksiz yedek: ek listesi var, içerik yok
    const eksiz = await al(o, false)
    expect(eksiz).toMatchObject({ eklerDahil: false, ekler: {}, ekAnahtarlari: ['u/ayse/f/case-1/foto-1'] })
    expect(yedekDogrula(eksiz).ok).toBe(true)
  })

  it('boş sunucuya geri yüklenen veri birebir aynıdır; hesaplar, dosyalar, ekler ve raporlar çalışır', async () => {
    const kaynak = await doldur()
    const y = await al(kaynak)
    const hedef = await ortam()
    const s = await yukle(hedef, y, 'birlestir')
    expect(s.ekYazilan).toBe(1)
    expect(s.cakisanRaporNo).toBe(0)
    const y2 = await al(hedef)
    // Hedefteki yöneticinin kendi giriş kaydı (geri yüklemeden önce) birleştirmede korunur; karşılaştırma dışı
    const girissiz = (x: YedekDosyasi) => { const k = kopyala(x.depolar); delete (k.kullanicilar.doc as { girisler: Record<string, unknown> }).girisler.admin; return k }
    expect(girissiz(y2)).toEqual(girissiz(y))
    expect(y2.ekler).toEqual(y.ekler)
    expect(y2.sayilar).toEqual(y.sayilar)
    // Test kullanıcısı eski parolasıyla girer, dosyasını ve raporlarını görür
    const t = (await hedef.giris('ayse', 'gizli123')).token!
    expect(t).toBeTruthy()
    const liste = (await (await handleCases(istek('GET', 'cases', undefined, t), hedef.d.dosyalar, S, hedef.d.kullanicilar)).json()) as { cases: { id: string }[] }
    expect(liste.cases.map((c) => c.id).sort()).toEqual(['case-1', 'case-2'])
    const ek = await handleCaseFiles(istek('GET', 'case-files?caseId=case-1&id=foto-1', undefined, t), hedef.d.ekler, S, hedef.d.kullanicilar)
    expect([...new Uint8Array(await ek.arrayBuffer())]).toEqual([137, 80, 78, 71, 1, 2, 3, 255])
    const rl = (await (await handleRaporlar(istek('GET', 'raporlar', undefined, t), hedef.d.raporlar, S, hedef.d.kullanicilar)).json()) as { raporlar: { no: number }[] }
    expect(rl.raporlar.map((r) => r.no)).toEqual([2, 1])
    // Silinmiş ad kilidi de geri geldi
    expect((await hedef.kullaniciEkle('eski')).status).toBe(409)
    // Dosya sayacı dizinlerden yeniden hesaplandı
    expect(await hedef.d.dosyalar.get('meta/sayac')).toEqual({ ayse: 2, mehmet: 1 })
  })

  it('büyük kayıtlar parçalara bölünür (birden çok oku / yaz isteği)', async () => {
    const kaynak = await ortam()
    const uzun = 'x'.repeat(1024 * 1024)
    for (let i = 0; i < 6; i++) await kaynak.d.dosyalar.set(`u/ayse/c/buyuk-${i}`, { case: { id: `buyuk-${i}`, metin: uzun }, updatedAt: '2026-12-01T00:00:00.000Z', size: uzun.length })
    let oku = 0, yaz = 0
    const say = (o: typeof kaynak) => async (u: string, i?: RequestInit) => { if (u.includes('islem=oku')) oku++; if (u.includes('islem=yaz')) yaz++; return o.getir(u, i) }
    const r = await yedekAl(kaynak.admin, { ekler: true, getir: say(kaynak) })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(oku).toBeGreaterThan(1)
    const hedef = await ortam()
    const g = await yedekGeriYukle(hedef.admin, r.deger, 'birlestir', { getir: say(hedef) })
    expect(g.ok).toBe(true)
    expect(yaz).toBeGreaterThan(1)
    expect(hedef.d.dosyalar.raw.size).toBe(kaynak.d.dosyalar.raw.size + 1) // + meta/sayac
  })
})

describe('bozuk ya da yanlış biçimli dosya reddi', () => {
  it('istemci doğrulaması', async () => {
    const o = await doldur()
    const y = await al(o)
    const bozuk = (f: (x: Record<string, any>) => void) => { const x = kopyala(y) as unknown as Record<string, any>; f(x); return yedekDogrula(JSON.stringify(x)) }
    expect(yedekDogrula('{ "tur": "seres-yedek", ').ok).toBe(false)
    expect(yedekDogrula('[]').ok).toBe(false)
    expect(bozuk((x) => { x.tur = 'seres-case' })).toMatchObject({ ok: false, hata: expect.stringContaining('SERES yedeği değil') })
    expect(bozuk((x) => { x.surum = 99 })).toMatchObject({ ok: false, hata: expect.stringContaining('daha yeni') })
    expect(bozuk((x) => { delete x.depolar.raporlar })).toMatchObject({ ok: false })
    expect(bozuk((x) => { x.depolar.dosyalar['../../etc/passwd'] = {} })).toMatchObject({ ok: false, hata: expect.stringContaining('geçersiz anahtar') })
    expect(bozuk((x) => { x.depolar.dosyalar['u/ayse/f/case-1/foto-9'] = {} })).toMatchObject({ ok: false }) // ek alanı JSON depoda olamaz
    expect(bozuk((x) => { delete x.depolar.dosyalar['u/ayse/c/case-2'] })).toMatchObject({ ok: false, hata: expect.stringContaining('sayılar') })
    expect(bozuk((x) => { x.depolar.kullanicilar.doc.users[0].hash = 5 })).toMatchObject({ ok: false, hata: expect.stringContaining('username / salt / hash') })
    expect(bozuk((x) => { x.ekler['u/ayse/f/case-1/foto-1'].veri = 'AAAA' })).toMatchObject({ ok: false, hata: expect.stringContaining('boyutu') })
    expect(bozuk((x) => { x.ekler['u/ayse/f/case-1/foto-1'].veri = '!!!!' })).toMatchObject({ ok: false, hata: expect.stringContaining('base64') })
  })
  it('sunucu tek geçersiz öğe varsa partinin hiçbirini yazmaz', async () => {
    const o = await ortam()
    const yaz = (ogeler: unknown[], kip = 'birlestir') => handleYedek(istek('POST', 'yedek?islem=yaz', { kip, ogeler }, o.admin), o.d, S)
    const iyi = { depo: 'dosyalar', anahtar: 'u/a/c/x1', deger: { case: { id: 'x1' }, updatedAt: '2026-01-01T00:00:00.000Z', size: 1 } }
    expect((await yaz([iyi, { depo: 'dosyalar', anahtar: 'u/../c', deger: {} }])).status).toBe(400)
    expect((await yaz([iyi, { depo: 'bilinmeyen', anahtar: 'a', deger: {} }])).status).toBe(400)
    expect((await yaz([iyi, { depo: 'kullanicilar', anahtar: 'doc', deger: { users: 'yok' } }])).status).toBe(400)
    expect((await yaz([iyi, { depo: 'raporlar', anahtar: 'u/a/index', deger: { raporlar: [] } }])).status).toBe(400)
    expect((await yaz([iyi], 'hepsini-sil')).status).toBe(400)
    expect(o.d.dosyalar.raw.size).toBe(0)
    expect((await handleYedek(istek('PUT', 'yedek?islem=ek&anahtar=u/a/x&kip=birlestir', new Uint8Array([1]), o.admin), o.d, S)).status).toBe(400)
    expect((await yaz([iyi])).status).toBe(200)
    expect(o.d.dosyalar.raw.has('u/a/c/x1')).toBe(true)
  })
})

describe('kipler', () => {
  /** Yedekten sonra değişen sunucu: dosya düzenlendi, yeni dosya, yeni kullanıcı, yeni rapor, yeni ek, bir kullanıcı silindi */
  async function sonradanDegisen() {
    const o = await doldur()
    const y = await al(o)
    await o.dosyaYaz(o.ayse, { ...o.c1, title: 'Ayaş kazası (düzeltildi)' })
    await o.dosyaYaz(o.ayse, { id: 'case-3', title: 'Yeni dosya', factorEntries: [] })
    await o.kullaniciEkle('zeynep')
    await o.rapor(o.ayse, o.c1) // rapor no 3
    await o.ekYaz(o.ayse, 'case-3', 'foto-3', [1, 2, 3])
    await handleUsers(istek('DELETE', 'users?username=mehmet', undefined, o.admin), o.d.kullanicilar, S)
    const kopyaAnahtarlari = [...o.d.raporlar.raw.keys()].filter((k) => k.includes('/r/'))
    const kopyalar = Object.fromEntries(kopyaAnahtarlari.map((k) => [k, kopyala(o.d.raporlar.raw.get(k))]))
    return { ...o, y, kopyalar }
  }
  const dosya = async (o: Awaited<ReturnType<typeof ortam>>, u: string, id: string) => (await o.d.dosyalar.get(`u/${u}/c/${id}`)) as { case: { title: string } } | null
  const doc = async (o: Awaited<ReturnType<typeof ortam>>) => (await o.d.kullanicilar.get('doc')) as { users: { username: string }[]; silinenler: { username: string }[]; stats: Record<string, { pdfCount: number }> }
  const dizin = async (o: Awaited<ReturnType<typeof ortam>>) => (await o.d.raporlar.get('u/ayse/index')) as RaporIndex

  it('birleştir: eksikler eklenir, mevcutlar ezilmez; silinmiş hesap geri gelmez; rapor kütüğü ve sayaçlar geri gitmez', async () => {
    const o = await sonradanDegisen()
    // Yedekte olan ama sunucudan kaybolmuş bir dosya
    o.d.dosyalar.raw.delete('u/ayse/c/case-2')
    const s = await yukle(o, o.y, 'birlestir')
    expect(s.silinen).toBe(0)
    expect((await dosya(o, 'ayse', 'case-1'))!.case.title).toBe('Ayaş kazası (düzeltildi)') // ezilmedi
    expect(await dosya(o, 'ayse', 'case-2')).not.toBeNull() // eksik eklendi
    expect(await dosya(o, 'ayse', 'case-3')).not.toBeNull() // sonradan eklenen kaldı
    const idx = (await o.d.dosyalar.get('u/ayse/index')) as { cases: Record<string, unknown> }
    expect(Object.keys(idx.cases).sort()).toEqual(['case-1', 'case-2', 'case-3'])
    const d = await doc(o)
    expect(d.users.map((u) => u.username).sort()).toEqual(['ayse', 'zeynep']) // mehmet silinmişti, geri gelmez
    expect(d.silinenler.map((x) => x.username).sort()).toEqual(['eski', 'mehmet'])
    expect(d.stats.ayse.pdfCount).toBe(3)
    const r = await dizin(o)
    expect(r.sira).toBe(3)
    expect(r.raporlar.map((x) => x.no)).toEqual([3, 2, 1])
    for (const [k, v] of Object.entries(o.kopyalar)) expect(o.d.raporlar.raw.get(k)).toEqual(v)
    expect(o.d.ekler.raw.has('u/ayse/f/case-3/foto-3')).toBe(true)
    expect(s.ekAtlanan).toBe(1) // foto-1 zaten vardı
  })

  it('değiştir: sunucu yedekteki hâline döner; ama rapor kopyaları, numaralar, sıra ve sayaçlar korunur', async () => {
    const o = await sonradanDegisen()
    const s = await yukle(o, o.y, 'degistir')
    expect(s.silinen).toBeGreaterThan(0)
    expect((await dosya(o, 'ayse', 'case-1'))!.case.title).toBe('Ayaş kazası') // yedekteki hâli
    expect(await dosya(o, 'ayse', 'case-3')).toBeNull() // yedekte yok → silindi
    expect(o.d.ekler.raw.has('u/ayse/f/case-3/foto-3')).toBe(false)
    expect(o.d.ekler.raw.has('u/ayse/f/case-1/foto-1')).toBe(true)
    const d = await doc(o)
    expect(d.users.map((u) => u.username).sort()).toEqual(['ayse', 'mehmet']) // zeynep yok, mehmet geri geldi
    expect(d.silinenler.map((x) => x.username)).toEqual(['eski']) // geri gelen hesabın ad kilidi kalktı
    expect(d.stats.ayse.pdfCount).toBe(3) // sayaç geri gitmez
    expect((await o.giris('mehmet', 'gizli123')).token).toBeTruthy()
    expect((await o.giris('zeynep', 'gizli123')).token).toBeUndefined()
    // Rapor kütüğü yalnız büyür: R-3 ve kopyası durur, sıra 3
    const r = await dizin(o)
    expect(r.sira).toBe(3)
    expect(r.raporlar.map((x) => x.no)).toEqual([3, 2, 1])
    for (const [k, v] of Object.entries(o.kopyalar)) expect(o.d.raporlar.raw.get(k)).toEqual(v)
    expect(await o.d.dosyalar.get('meta/sayac')).toEqual({ ayse: 2, mehmet: 1 })
  })

  it('değiştir + eksiz yedek: mevcut eklere dokunulmaz', async () => {
    const o = await doldur()
    const y = await al(o, false)
    await o.ekYaz(o.ayse, 'case-1', 'foto-2', [9, 9])
    await yukle(o, y, 'degistir')
    expect([...o.d.ekler.raw.keys()].sort()).toEqual(['u/ayse/f/case-1/foto-1', 'u/ayse/f/case-1/foto-2'])
  })

  it('sıra sayacı çakışmada büyük olanı tutar; aynı no farklı kimlikle bildirilir, numara değişmez', async () => {
    const o = await doldur()
    const y = await al(o)
    // Netlify verisi kaybolmuş, kullanıcı baştan bir rapor almış (no 1, başka kimlik)
    o.d.raporlar.raw.clear()
    await o.rapor(o.ayse, o.c2)
    const yeniKimlik = (await dizin(o)).raporlar[0].id
    const s = await yukle(o, y, 'birlestir')
    expect(s.cakisanRaporNo).toBe(1)
    const r = await dizin(o)
    expect(r.sira).toBe(2)
    expect(r.raporlar.map((x) => x.no).sort()).toEqual([1, 1, 2])
    expect(r.raporlar.some((x) => x.id === yeniKimlik)).toBe(true)
    // Mevcut sıra daha büyükse geri gitmez
    await o.d.raporlar.set('u/ayse/index', { ...r, sira: 40 })
    await yukle(o, y, 'degistir')
    expect((await dizin(o)).sira).toBe(40)
  })
})

describe('son yedek hatırlatması', () => {
  it('hiç yedek yoksa ya da 7 günden eskiyse hatırlatır', () => {
    const simdi = Date.parse('2026-12-07T12:00:00Z')
    expect(yedekHatirlat(null, simdi)).toBe(true)
    expect(yedekHatirlat('2026-12-06T12:00:00Z', simdi)).toBe(false)
    expect(yedekYasi('2026-11-29T12:00:00Z', simdi)).toBe(8)
    expect(yedekHatirlat('2026-11-29T12:00:00Z', simdi)).toBe(true)
  })
})

describe('yerel geliştirme depoları (npm run dev) listeleme', () => {
  it('dirCasesKV / dirFilesKV: tüm anahtarlar listelenir, ekler ayrı; yedek gidiş-dönüşü dosya deposunda da çalışır', async () => {
    const kok = await mkdtemp(path.join(tmpdir(), 'seres-yedek-'))
    try {
      const yap = (alt: string) => ({ ayarlar: dirCasesKV(path.join(kok, alt, 'settings')), kullanicilar: dirCasesKV(path.join(kok, alt, 'users')), dosyalar: dirCasesKV(path.join(kok, alt, 'cases')), raporlar: dirCasesKV(path.join(kok, alt, 'raporlar')), ekler: dirFilesKV(path.join(kok, alt, 'cases')) })
      const a = yap('a')
      await a.dosyalar.set('u/ayse/index', { cases: { 'case-1': { id: 'case-1', title: 'x', updatedAt: '2026-12-01T00:00:00.000Z', size: 2 } } })
      await a.dosyalar.set('u/ayse/c/case-1', { case: { id: 'case-1' }, updatedAt: '2026-12-01T00:00:00.000Z', size: 2 })
      await a.ekler.setBinary('u/ayse/f/case-1/foto-1', new Uint8Array([1, 2, 3]).buffer, { type: 'image/png', size: 3, updatedAt: '2026-12-01T00:00:00.000Z' })
      expect((await a.dosyalar.list!('')).sort()).toEqual(['u/ayse/c/case-1', 'u/ayse/f/case-1/foto-1.meta', 'u/ayse/index'])
      expect(await a.ekler.list!('')).toEqual(['u/ayse/f/case-1/foto-1'])
      expect(await a.ekler.list!('u/ayse/f/case-1/')).toEqual(['u/ayse/f/case-1/foto-1'])
      const admin = ((await (await handleLogin(istek('POST', 'auth-login', { username: 'admin', password: S.admin }), a.kullanicilar, S)).json()) as { token: string }).token
      const y = await yedekAl(admin, { ekler: true, getir: (u, i) => handleYedek(new Request(`http://x${u}`, i), a, S) })
      expect(y.ok).toBe(true)
      if (!y.ok) return
      expect(y.deger.sayilar).toMatchObject({ kazaDosyasi: 1, ek: 1, ekBoyutu: 3 })
      const b = yap('b')
      const g = await yedekGeriYukle(admin, kopyala(y.deger), 'degistir', { getir: (u, i) => handleYedek(new Request(`http://x${u}`, i), b, S) })
      expect(g.ok).toBe(true)
      expect(await b.dosyalar.get('u/ayse/c/case-1')).toEqual(await a.dosyalar.get('u/ayse/c/case-1'))
      expect([...new Uint8Array((await b.ekler.getBinary('u/ayse/f/case-1/foto-1'))!.data)]).toEqual([1, 2, 3])
    } finally { await rm(kok, { recursive: true, force: true }) }
  })
})
