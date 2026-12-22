import { describe, it, expect } from 'vitest'
import { handleOrtakListe, ORTAK_ANAHTAR } from '../../netlify/functions/_ortakListeCore'
import { kisiselBicim, type OrtakListeler } from '../../netlify/functions/_ortakListeBicim'
import { handleLogin, handleUsers } from '../../netlify/functions/_usersCore'
import { depoAnahtari } from '../../netlify/functions/_yedekBicim'
import { isle, kisiselBilgiVar } from '../../src/lib/ortakListe'

const memKV = () => { const raw = new Map<string, unknown>(); return { raw, get: async (k: string) => raw.get(k) ?? null, set: async (k: string, v: unknown) => { raw.set(k, JSON.parse(JSON.stringify(v))) }, delete: async (k: string) => { raw.delete(k) } } }
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const istek = (method: string, url: string, body?: unknown, token?: string) => new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
async function kur() {
  const kv = memKV(), ukv = memKV()
  const tok = async (u: string, p: string) => ((await (await handleLogin(istek('POST', 'auth-login', { username: u, password: p }), ukv, S)).json()) as { token: string }).token
  const admin = await tok('admin', S.admin)
  for (const u of ['ayse', 'veli']) await handleUsers(istek('POST', 'users', { username: u, password: 'gizli123' }, admin), ukv, S)
  const iste = async (t: string | undefined, method: string, body?: unknown) => { const r = await handleOrtakListe(istek(method, 'ortak-liste', body, t), kv, S, ukv); return { status: r.status, l: ((await r.json()) as { listeler?: OrtakListeler }).listeler } }
  return { kv, iste, admin, ayse: await tok('ayse', 'gizli123'), veli: await tok('veli', 'gizli123') }
}
const K = 'yaya.yayanin-giysi-rengi'
const i = (metin: string, tur = 'tespit', kart = K) => ({ kart, tur, metin })

describe('ortak liste — sunucu', () => {
  it('birinin eklediği kayıt herkeste çıkar; aynı kayıt yinelenmez, sayısı artar; çok kullanılan önce; tespit ve tedbir ayrı', async () => {
    const { iste, ayse, veli, kv } = await kur()
    await iste(ayse, 'POST', { islemler: [i('Koyu renk giysi'), i('Reflektif yelek', 'tedbir')] })
    const { l } = await iste(veli, 'POST', { islemler: [i('Açık renk giysi'), i('  koyu   RENK giysi. ')] })
    expect(l![K].tespit!.map((x) => [x.m, x.n, !!x.benim])).toEqual([['Koyu renk giysi', 2, false], ['Açık renk giysi', 1, true]])
    expect(l![K].tedbir!.map((x) => x.m)).toEqual(['Reflektif yelek'])
    expect(JSON.stringify((await iste(veli, 'GET')).l)).not.toContain('ayse') // ekleyenin adı verilmez
    expect(depoAnahtari('ayarlar', ORTAK_ANAHTAR)).toBe(true); expect([...kv.raw.keys()]).toEqual([ORTAK_ANAHTAR])
  })
  it('oturumsuz istek reddedilir; kişisel bilgi, bozuk kart ve tür listeye girmez', async () => {
    const { iste, ayse } = await kur()
    expect((await iste(undefined, 'GET')).status).toBe(401)
    const { l } = await iste(ayse, 'POST', { islemler: [i('06 ABC 123 plakalı araçta hasar'), i('12345678901 kimlikli'), i('x'), i('Geçerli', 'baska'), i('Geçerli', 'tespit', '__proto__'), i('Geçerli', 'tespit', 'a/b')] })
    expect(l).toEqual({}); expect((await iste(ayse, 'POST', { islemler: 'x' })).status).toBe(400)
  })
  it('kaydı yalnız ekleyen ya da yönetici siler', async () => {
    const { iste, ayse, veli, admin } = await kur()
    await iste(ayse, 'POST', { islemler: [i('Bir kayıt'), i('İki kayıt')] })
    expect((await iste(veli, 'DELETE', i('Bir kayıt'))).status).toBe(403)
    expect((await iste(ayse, 'DELETE', i('Bir kayıt'))).l![K].tespit!.map((x) => x.m)).toEqual(['İki kayıt'])
    expect((await iste(admin, 'DELETE', i('İki kayıt'))).l![K]?.tespit ?? []).toEqual([])
  })
  it('aynı anda yazan istek kaydı ezerse eksik kayıt yeniden eklenir', async () => {
    const { kv, iste, ayse } = await kur()
    const set = kv.set; let ilk = true
    kv.set = async (k, v) => { await set(k, v); if (ilk) { ilk = false; await set(k, { kartlar: { [K]: { tespit: [{ m: 'Öteki', n: 1, s: '2026-12-23', k: 'veli' }] } } }) } }
    expect((await iste(ayse, 'POST', { islemler: [i('Benimki')] })).l![K].tespit!.map((x) => x.m).sort()).toEqual(['Benimki', 'Öteki'])
  })
})

describe('ortak liste — kişisel bilgi', () => {
  it('biçiminden belli olanlar; ölçüler kişisel bilgi sayılmaz', () => {
    for (const m of ['34 XY 4567 plakalı', 'Tel 0532 123 45 67', 'a@b.com', '12345678901']) expect(kisiselBicim(m), m).toBe(true)
    for (const m of ['Fren izi 40 metre ölçüldü', 'Hız 50 km/s, eğim 5', 'TS 12345 standardı', 'Saat 14.30', '1,20 promil']) expect(kisiselBicim(m), m).toBe(false)
  })
  it('dosyadaki kişi adı ve plaka; sıradan sözcük sayılmaz', () => {
    const c = { araclar: [{ plaka: '34 xy 4567' }], suruculer: [{ adi: 'Ahmet YILMAZ' }], yolcular: [], yayalar: [{ adSoyad: 'Mehmet Kaya' }] } as never
    for (const m of ['Sürücü Yılmaz fren yapmış', 'ahmet yılmaz fren yapmış', '34XY4567 nolu araç', 'Yolda KAYA görülmüş']) expect(kisiselBilgiVar(m, c), m).toBe(true)
    for (const m of ['Yola kaya düşmüş', 'Kaya parçası var', 'Fren izi görülmüş']) expect(kisiselBilgiVar(m, c), m).toBe(false)
  })
  it('istemci işlemi: ekler, sayar, sıralar', () => {
    let l: OrtakListeler = {}
    for (const m of ['A kaydı', 'B kaydı', 'b KAYDI']) l = isle(l, { kart: K, tur: 'tespit', metin: m })
    expect(l[K].tespit!.map((x) => [x.m, x.n])).toEqual([['B kaydı', 2], ['A kaydı', 1]])
  })
})
