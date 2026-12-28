import { describe, it, expect } from 'vitest'
import { handleAtama, handleCaseFilesAtamali, handleCasesAtamali, uygunBilirkisiler } from '../../netlify/functions/_atamaCore'
import type { CasesKV } from '../../netlify/functions/_casesCore'
import type { EkMetaVeri, FilesKV } from '../../netlify/functions/_caseFilesCore'
import { handleLogin, handleMe, handleUsage, handleUsers } from '../../netlify/functions/_usersCore'
import type { KV } from '../../netlify/functions/_settingsCore'

/** Veri girişi rolü ve bilirkişiye dosya atama (_atamaCore + sarmalanmış /api/cases, /api/case-files, /api/usage). */
const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return { raw, get: async (k) => (raw.has(k) ? JSON.parse(JSON.stringify(raw.get(k))) : null), set: async (k, v) => { raw.set(k, JSON.parse(JSON.stringify(v))) }, delete: async (k) => { raw.delete(k) } }
}
const memFiles = (): FilesKV & { raw: Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }> } => {
  const raw = new Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }>()
  return {
    raw,
    getBinary: async (k) => raw.get(k) ?? null,
    setBinary: async (k, data, metadata) => { raw.set(k, { data, metadata }) },
    delete: async (k) => { raw.delete(k) },
    list: async (p) => [...raw.keys()].filter((k) => k.startsWith(p)),
  }
}
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const req = (method: string, url: string, body?: unknown, token?: string, headers: Record<string, string> = {}) =>
  new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : body instanceof Uint8Array ? (body as unknown as BodyInit) : JSON.stringify(body) })
const tokenAl = async (kv: KV, username: string, password: string) => ((await (await handleLogin(req('POST', 'auth-login', { username, password }), kv, S)).json()) as { token: string; rol?: string })
const dosya = (id: string, title = 'Kaza 1') => ({ id, title, dosya: { il: 'Ankara' }, factorEntries: [], ekler: [{ id: 'ek1', name: 'foto.jpg', type: 'image/jpeg', size: 3 }], updatedAt: '2026-11-01T10:00:00.000Z' })

async function kur() {
  const users = memKV(), cases = memKV(), files = memFiles()
  const admin = (await tokenAl(users, 'admin', S.admin)).token
  const ekle = async (username: string, ek: Record<string, unknown> = {}) => {
    const r = await handleUsers(req('POST', 'users', { username, password: 'gizli123', ...ek }, admin), users, S)
    expect(r.status).toBe(200)
  }
  await ekle('veri1', { rol: 'veri-girisi' })
  await ekle('veri2', { rol: 'veri-girisi' })
  await ekle('ayse', { rol: 'bilirkisi' })
  await ekle('eski') // rol alanı yok → bilirkişi
  await ekle('per', { rol: 'personel' })
  await ekle('kapali', { rol: 'bilirkisi', pasif: true })
  await ekle('dolmus', { rol: 'bilirkisi', bitis: '2020-01-01' })
  const veri1 = (await tokenAl(users, 'veri1', 'gizli123')).token
  const veri2 = (await tokenAl(users, 'veri2', 'gizli123')).token
  const ayse = (await tokenAl(users, 'ayse', 'gizli123')).token
  const bil = (await tokenAl(users, 'bilirkisi', S.user)).token
  const cases_ = async (method: string, q: string, body: unknown, token: string) => { const r = await handleCasesAtamali(req(method, `cases${q}`, body, token), cases, S, users); return { status: r.status, j: (await r.json()) as Record<string, any> } }
  const atama = async (method: string, q: string, body: unknown, token: string) => { const r = await handleAtama(req(method, `atama${q}`, body, token), cases, files, S, users); return { status: r.status, j: (await r.json()) as Record<string, any> } }
  const ekYukle = (caseId: string, id: string, token: string) => handleCaseFilesAtamali(req('PUT', `case-files?caseId=${caseId}&id=${id}`, new Uint8Array([1, 2, 3]), token, { 'content-type': 'image/jpeg' }), files, cases, S, users)
  return { users, cases, files, admin, veri1, veri2, ayse, bil, cases_, atama, ekYukle }
}

describe('Veri girişi rolü', () => {
  it('rol kaydedilir, girişte ve auth-me\'de döner; rapor çıktısı (usage) 403, sayaç artmaz', async () => {
    const { users, veri1 } = await kur()
    const giris = await tokenAl(users, 'veri1', 'gizli123')
    expect(giris.rol).toBe('veri-girisi')
    const me = (await (await handleMe(req('GET', 'auth-me', undefined, veri1), users, S)).json()) as { rol: string }
    expect(me.rol).toBe('veri-girisi')
    for (const olay of ['pdf', 'docx']) {
      const r = await handleUsage(req('POST', 'usage', { olay }, veri1), users, S)
      expect(r.status).toBe(403)
      expect(((await r.json()) as { kod: string }).kod).toBe('veri-girisi')
    }
    const doc = users.raw.get('doc') as { stats: Record<string, unknown> }
    expect(doc.stats.veri1).toBeUndefined()
  })
  it('geçersiz rol reddedilir; yönetici rolü veri girişi ↔ bilirkişi değiştirebilir (eski personel kayıtları bozulmaz)', async () => {
    const { users, admin } = await kur()
    expect((await handleUsers(req('PATCH', 'users', { username: 'ayse', rol: 'muhasebe' }, admin), users, S)).status).toBe(400)
    const r = await handleUsers(req('PATCH', 'users', { username: 'ayse', rol: 'veri-girisi' }, admin), users, S)
    const l = (await r.json()) as { users: { username: string; yetki: string }[] }
    expect(l.users.find((u) => u.username === 'ayse')!.yetki).toBe('veri-girisi')
    expect(l.users.find((u) => u.username === 'per')!.yetki).toBe('personel')
    expect(l.users.find((u) => u.username === 'eski')!.yetki).toBe('bilirkisi')
  })
})

describe('Bilirkişi listesi', () => {
  it('yalnız aktif bilirkişiler; yalnız kullanıcı adı ve görünen ad; yalnız veri girişi / yönetici', async () => {
    const { veri1, ayse, admin, atama } = await kur()
    const r = await atama('GET', '?islem=bilirkisiler', undefined, veri1)
    expect(r.status).toBe(200)
    const l = r.j.bilirkisiler as Record<string, unknown>[]
    expect(l.map((b) => b.username)).toEqual(['bilirkisi', 'admin', 'ayse', 'eski'])
    for (const b of l) expect(Object.keys(b).sort()).toEqual(['ad', 'username'])
    // not, sınır, giriş geçmişi, parola özeti hiçbir biçimde sızmaz
    expect(JSON.stringify(r.j)).not.toMatch(/hash|salt|note|pdf|girisler|bitis|veri2|per"|kapali|dolmus/)
    expect((await atama('GET', '?islem=bilirkisiler', undefined, ayse)).status).toBe(403)
    expect((await atama('GET', '?islem=bilirkisiler', undefined, admin)).status).toBe(200)
    expect(await uygunBilirkisiler({ admin: 'x' })).toEqual([{ username: 'admin', ad: 'Yönetici' }])
  })
})

describe('Bilirkişiye atama', () => {
  it('veri girişi kaydeder + ek yükler, atar → dosya ve ekler bilirkişiye taşınır; eski sahip yazamaz; bilirkişi açar ve çalışır', async () => {
    const { cases_, atama, ekYukle, veri1, ayse, files, cases, admin, users } = await kur()
    const put = await cases_('PUT', '', { case: dosya('d1') }, veri1)
    expect(put.status).toBe(200)
    expect((await ekYukle('d1', 'ek1', veri1)).status).toBe(200)

    const r = await atama('POST', '', { caseId: 'd1', hedef: 'ayse', not: 'Acil — 3 gün içinde', baseUpdatedAt: put.j.updatedAt }, veri1)
    expect(r.status).toBe(200)
    expect(r.j.atama).toMatchObject({ atayan: 'veri1', atanan: 'ayse', durum: 'atandi', not: 'Acil — 3 gün içinde' })
    expect(r.j.ekSayisi).toBe(1)

    // kaynak: dosya ve ek gitti, iz kaldı
    expect((await cases_('GET', '?id=d1', undefined, veri1)).status).toBe(404)
    expect((await cases_('GET', '', undefined, veri1)).j.cases).toEqual([])
    expect(files.raw.has('u/veri1/f/d1/ek1')).toBe(false)
    const benim = await atama('GET', '', undefined, veri1)
    expect(benim.j.atadiklarim).toEqual([expect.objectContaining({ caseId: 'd1', title: 'Kaza 1', atanan: 'ayse', durum: 'atandi' })])
    // eski sahip yazamaz: dosya (PUT, yeni base ile bile), ek yükleme / silme, çöp kutusundan geri alma
    const yaz = await cases_('PUT', '', { case: { ...dosya('d1'), title: 'değişti' }, baseUpdatedAt: null }, veri1)
    expect(yaz.status).toBe(423)
    expect(yaz.j.atandi).toBe(true)
    expect((await cases_('PUT', '', { case: dosya('d1'), force: true }, veri1)).status).toBe(423)
    expect((await ekYukle('d1', 'ek2', veri1)).status).toBe(423)
    expect((await handleCaseFilesAtamali(req('DELETE', 'case-files?caseId=d1&id=ek1', undefined, veri1), files, cases, S, users)).status).toBe(423)
    expect((await cases_('POST', '?id=d1&islem=geriYukle', undefined, veri1)).status).toBe(423)

    // hedef: dosya (atama bilgisiyle) ve ek geldi; listede "yeni atanan" bilgisi
    const liste = await cases_('GET', '', undefined, ayse)
    expect(liste.j.cases).toEqual([expect.objectContaining({ id: 'd1', title: 'Kaza 1', atama: expect.objectContaining({ atayan: 'veri1', durum: 'atandi', not: 'Acil — 3 gün içinde' }) })])
    const oku = await cases_('GET', '?id=d1', undefined, ayse)
    expect(oku.j.case).toMatchObject({ id: 'd1', title: 'Kaza 1', atama: { atayan: 'veri1', atanan: 'ayse', durum: 'atandi' } })
    expect(files.raw.has('u/ayse/f/d1/ek1')).toBe(true)
    expect(files.raw.get('u/ayse/f/d1/ek1')!.metadata.type).toBe('image/jpeg')
    // bilirkişi açtı → iki tarafta "inceleniyor"
    expect((await atama('POST', '?islem=goruldu', { caseId: 'd1' }, ayse)).j.durum).toBe('inceleniyor')
    expect((await atama('GET', '', undefined, veri1)).j.atadiklarim[0].durum).toBe('inceleniyor')
    expect((await cases_('GET', '', undefined, ayse)).j.cases[0].atama.durum).toBe('inceleniyor')
    // bilirkişi normal şekilde kaydeder
    const b2 = await cases_('PUT', '', { case: { ...oku.j.case, title: 'Kaza 1 (incelendi)' }, baseUpdatedAt: oku.j.updatedAt }, ayse)
    expect(b2.status).toBe(200)
    // yönetici kütüğü: kim / kime / durum; dosya adı ve not yok
    const k = await atama('GET', '?islem=tumu', undefined, admin)
    expect(k.j.kayitlar).toEqual([expect.objectContaining({ caseId: 'd1', atayan: 'veri1', atanan: 'ayse', durum: 'inceleniyor' })])
    expect(JSON.stringify(k.j)).not.toMatch(/Kaza 1|Acil/)
    expect((await atama('GET', '?islem=tumu', undefined, veri1)).status).toBe(403)
    // yönetici dosya sayacı iki tarafta güncel
    expect(cases.raw.get('meta/sayac')).toEqual({ veri1: 0, ayse: 1 })
  })

  it('yetki: yalnız dosyanın sahibi veri girişi atar; hedef uygun bilirkişi olmalı', async () => {
    const { cases_, atama, veri1, veri2, ayse, bil } = await kur()
    await cases_('PUT', '', { case: dosya('d2') }, veri1)
    await cases_('PUT', '', { case: dosya('b1') }, ayse)
    // başka veri girişi kullanıcısı bu dosyayı göremez / atayamaz
    expect((await atama('POST', '', { caseId: 'd2', hedef: 'ayse' }, veri2)).status).toBe(404)
    // bilirkişi (yerleşik / test) atama yapamaz
    expect((await atama('POST', '', { caseId: 'b1', hedef: 'eski' }, ayse)).status).toBe(403)
    expect((await atama('POST', '', { caseId: 'b1', hedef: 'ayse' }, bil)).status).toBe(403)
    // uygun olmayan hedefler
    for (const hedef of ['per', 'veri2', 'kapali', 'dolmus', 'yok.boyle', '', 'veri1']) expect((await atama('POST', '', { caseId: 'd2', hedef }, veri1)).status, hedef).toBe(400)
    expect((await atama('POST', '', { caseId: '../x', hedef: 'ayse' }, veri1)).status).toBe(400)
    // eski sürüme dayanan atama
    expect((await atama('POST', '', { caseId: 'd2', hedef: 'ayse', baseUpdatedAt: '2000-01-01T00:00:00.000Z' }, veri1)).status).toBe(409)
    // oturumsuz
    expect((await handleAtama(req('POST', 'atama', { caseId: 'd2', hedef: 'ayse' }), memKV(), memFiles(), S)).status).toBe(401)
    // hâlâ veri1'de, atanmadı
    expect((await cases_('GET', '?id=d2', undefined, veri1)).status).toBe(200)
    // yerleşik bilirkişiye ve yöneticiye atanabilir
    expect((await atama('POST', '', { caseId: 'd2', hedef: 'bilirkisi' }, veri1)).status).toBe(200)
    expect((await cases_('GET', '?id=d2', undefined, bil)).status).toBe(200)
  })

  it('rol düşürülürse (veri girişi → bilirkişi) atama yetkisi hemen kalkar; hedefte aynı kimlik varsa 409', async () => {
    const { cases_, atama, veri1, ayse, admin, users } = await kur()
    await cases_('PUT', '', { case: dosya('d3') }, veri1)
    await cases_('PUT', '', { case: dosya('d3', 'Ayşe\'nin aynı kimlikli dosyası') }, ayse)
    expect((await atama('POST', '', { caseId: 'd3', hedef: 'ayse' }, veri1)).status).toBe(409)
    await handleUsers(req('PATCH', 'users', { username: 'veri1', rol: 'bilirkisi' }, admin), users, S)
    // token hâlâ eski rolü taşır; karar depodaki güncel role göre
    expect((await atama('POST', '', { caseId: 'd3', hedef: 'eski' }, veri1)).status).toBe(403)
  })

  it('atanmamış dosyada eski sahip normal yazar; çöp kutusundaki dosya atanamaz', async () => {
    const { cases_, atama, veri1 } = await kur()
    const p = await cases_('PUT', '', { case: dosya('d4') }, veri1)
    expect((await cases_('PUT', '', { case: { ...dosya('d4'), title: 'güncel' }, baseUpdatedAt: p.j.updatedAt }, veri1)).status).toBe(200)
    expect((await cases_('DELETE', '?id=d4', undefined, veri1)).status).toBe(200)
    expect((await atama('POST', '', { caseId: 'd4', hedef: 'ayse' }, veri1)).status).toBe(404)
  })
})

describe('dosya aşaması sunucuda denetlenir', () => {
  const k = (asama: string, gun: number, kim: string) => ({ asama, tarih: `2026-11-0${gun}T10:00:00.000Z`, kim })
  it('trafik memuru "Rapor hazır" yazamaz, dosyanın geri kalanı kaydedilir', async () => {
    const { cases_, veri1 } = await kur()
    const r = await cases_('PUT', '', { case: { ...dosya('s1', 'Yeni ad'), surec: { gecmis: [k('tutanak', 1, 'veri1'), k('hazir', 2, 'veri1')] } }, baseUpdatedAt: null }, veri1)
    expect(r.status).toBe(200)
    expect((await cases_('GET', '?id=s1', undefined, veri1)).j.case).toMatchObject({ title: 'Yeni ad', surec: { gecmis: [k('tutanak', 1, 'veri1')] } })
  })
  it('bilirkişinin aşaması memurun izine ve yönetici kütüğüne yansır; geçmişi boş kopya onu silemez', async () => {
    const { cases_, atama, veri1, ayse, admin } = await kur()
    await cases_('PUT', '', { case: dosya('s2'), baseUpdatedAt: null }, veri1)
    expect((await atama('POST', '', { caseId: 's2', hedef: 'ayse' }, veri1)).status).toBe(200)
    const izler = async () => [((await atama('GET', '', undefined, veri1)).j.atadiklarim as { asama?: string }[])[0].asama, ((await atama('GET', '', undefined, ayse)).j.gelenler as { asama?: string }[])[0].asama, ((await atama('GET', '?islem=tumu', undefined, admin)).j.kayitlar as { asama?: string }[])[0].asama]
    const kaydet = async (degis: (c: Record<string, unknown>) => Record<string, unknown>) => { const g = (await cases_('GET', '?id=s2', undefined, ayse)).j; return cases_('PUT', '', { case: degis(g.case as Record<string, unknown>), baseUpdatedAt: g.updatedAt }, ayse) }
    await kaydet((c) => c); expect(await izler()).toEqual([undefined, undefined, undefined])
    const tarih = new Date().toISOString()
    expect((await kaydet((c) => ({ ...c, surec: { gecmis: [{ asama: 'hazir', tarih, kim: 'ayse' }] } }))).status).toBe(200); expect(await izler()).toEqual(['hazir', 'hazir', 'hazir'])
    await kaydet(({ surec: _, ...c }) => c); expect(await izler()).toEqual(['hazir', 'hazir', 'hazir'])
    expect(((await cases_('GET', '?id=s2', undefined, ayse)).j.case as { surec: { gecmis: unknown[] } }).surec.gecmis).toHaveLength(1)
    // memur içeriği göremez
    expect((await cases_('GET', '?id=s2', undefined, veri1)).status).toBe(404)
  })
})
