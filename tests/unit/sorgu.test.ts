import { describe, it, expect } from 'vitest'
import { handleCasesAtamali } from '../../netlify/functions/_atamaCore'
import type { CasesKV } from '../../netlify/functions/_casesCore'
import type { EkMetaVeri, FilesKV } from '../../netlify/functions/_caseFilesCore'
import { DENEME_SINIRI, handleSorgu, icerikTuru } from '../../netlify/functions/_sorguCore'
import { handleLogin, handleUsers } from '../../netlify/functions/_usersCore'
import { kodBicimle, kodDuzelt, kodGecerli, sorguAcik, sorguOranlariOku, type SorguYaniti, type TarafSorguDurumu } from '@/lib/sorguOrtak'
import { ayniOranlar, sonOranlar } from '@/lib/sorguIstemci'
import { DEFAULT_SETTINGS, mergeSettings } from '@/store/settingsStore'
import { newCase } from '@/model/case'
import { diffSettings } from '@/lib/settingsDiff'

const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return { raw, get: async (k) => (raw.has(k) ? JSON.parse(JSON.stringify(raw.get(k))) : null), set: async (k, v) => { raw.set(k, JSON.parse(JSON.stringify(v))) }, delete: async (k) => { raw.delete(k) }, list: async (p = '') => [...raw.keys()].filter((k) => k.startsWith(p)) }
}
const memFiles = (): FilesKV & { raw: Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }> } => {
  const raw = new Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }>()
  return { raw, getBinary: async (k) => raw.get(k) ?? null, setBinary: async (k, data, metadata) => { raw.set(k, { data, metadata }) }, delete: async (k) => { raw.delete(k) } }
}
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }, ACIK = { settings: { vatandasSorgu: { acik: true, aydinlatma: 'Aydınlatma metni.' } } }
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]), PDF = new TextEncoder().encode('%PDF-1.7 deneme')
const ORANLAR = { tarih: '2026-12-28T10:00:00.000Z', taraflar: [{ key: 'surucu-0', etiket: '1. sürücü', oran: 25, ad: 'Ayşe Yılmaz' }, { key: 'surucu-1', etiket: '2. sürücü', oran: 60, ad: 'Mehmet Gizli' }, { key: 'kurum-0', etiket: 'kurum', oran: 15, ad: 'Gizli Belediyesi' }] }
const dosya = (ek: object = {}): Record<string, unknown> & { id: string } => ({
  id: 'k1', title: 'Gizli başlık', dosya: { raporTuru: 'BİLİRKİŞİ RAPORUDUR', il: 'Ankara', ilce: 'Çankaya', dosyaNo: '2026/gizli' }, kazaYeri: { tarih: '2026-12-01', adres: 'gizli sokak' },
  suruculer: [{ adi: 'Ayşe Yılmaz', tckn: '11111111110' }, { adi: 'Mehmet Gizli', tckn: '22222222220' }], yayalar: [{ adSoyad: 'Can Gizli' }], yolcular: [{}], araclar: [{ plaka: '06 GZL 06' }], ...ek,
})

async function kur(ayar: unknown = ACIK) {
  const users = memKV(), cases = memKV(), files = memFiles(), ayarKv = memKV()
  await ayarKv.set('current', ayar)
  const J = (method: string, url: string, body?: unknown, h: Record<string, string> = {}) => new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...h }, body: body === undefined ? undefined : JSON.stringify(body) })
  const token = async (username: string, password: string) => ({ authorization: `Bearer ${((await (await handleLogin(J('POST', 'auth-login', { username, password }), users, S)).json()) as { token: string }).token}` })
  const admin = await token('admin', S.admin)
  for (const [username, rol] of [['ayse', 'bilirkisi'], ['baska', 'bilirkisi'], ['memur', 'veri-girisi']]) expect((await handleUsers(J('POST', 'users', { username, password: 'gizli123', rol }, admin), users, S)).status).toBe(200)
  const [ayse, baska, memur] = [await token('ayse', 'gizli123'), await token('baska', 'gizli123'), await token('memur', 'gizli123')]
  const cagir = async (r: Request, ip = '1.1.1.1') => { const y = await handleSorgu(r, cases, files, ayarKv, S, users, { ip }); return { status: y.status, j: (await y.json()) as Record<string, unknown> } }
  const kaydet = async (c: object) => expect((await handleCasesAtamali(J('PUT', 'cases', { case: c, force: true }, ayse), cases, S, users)).status).toBe(200)
  const b = (method: string, q: string, body?: unknown, kim = ayse) => cagir(J(method, `sorgu${q}`, body, kim))
  const kodVer = async (taraf = 'surucu-0') => { const r = await b('POST', '?islem=kod-ver', { caseId: 'k1', taraf }); expect(r.status).toBe(200); return r.j.kod as string }
  const bak = (kod: string, ip?: string) => cagir(J('GET', 'sorgu', undefined, { 'x-sorgu-kodu': kod }), ip)
  const not = (kod: string, metin: string) => cagir(J('POST', 'sorgu?islem=not', { metin }, { 'x-sorgu-kodu': kod }))
  const yukle = (kod: string, veri: Uint8Array, ad = 'yol.jpg') => cagir(new Request(`http://x/api/sorgu?islem=dosya&ad=${encodeURIComponent(ad)}`, { method: 'POST', headers: { 'x-sorgu-kodu': kod, 'content-type': 'image/jpeg' }, body: veri as unknown as BodyInit }))
  await kaydet(dosya())
  return { users, cases, files, ayarKv, ayse, baska, memur, b, kodVer, bak, not, yukle, kaydet, sil: (q: string) => handleCasesAtamali(J('DELETE', `cases?id=k1${q}`, undefined, ayse), cases, S, users) }
}
const surec = (...a: string[]) => ({ surec: { gecmis: a.map((asama, i) => ({ asama, tarih: `2026-12-2${i}T10:00:00.000Z` })) } })

describe('Vatandaş sorgusu — hizmetin açılması', () => {
  it('varsayılan kapalı; aydınlatma metni yoksa da kapalı; kapanınca verilmiş kod çalışmaz', async () => {
    expect(DEFAULT_SETTINGS.vatandasSorgu.acik).toBe(false); expect(mergeSettings({}).vatandasSorgu).toEqual({ acik: false, aydinlatma: '' })
    expect(sorguAcik({ acik: true, aydinlatma: '  ' })).toBe(false)
    expect(diffSettings(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, vatandasSorgu: { acik: true, aydinlatma: 'x' } }).map((x) => x.label)).toEqual(['Genel › Vatandaş sorgu sayfası: açık / kapalı', 'Genel › Vatandaş sorgu sayfası: aydınlatma metni'])
    const t = await kur(), kod = await t.kodVer()
    expect((await t.bak(kod)).status).toBe(200)
    for (const a of [null, { settings: {} }, { settings: { vatandasSorgu: { acik: true, aydinlatma: '' } } }, { settings: { vatandasSorgu: { acik: false, aydinlatma: 'x' } } }]) {
      await t.ayarKv.set('current', a)
      expect(await t.bak(kod)).toMatchObject({ status: 403, j: { kod: 'kapali' } }); expect((await t.not(kod, 'x')).status).toBe(403)
      expect((await t.b('POST', '?islem=kod-ver', { caseId: 'k1', taraf: 'surucu-0' })).status).toBe(403); expect((await t.b('GET', '')).j).toEqual({ acik: false, aydinlatma: '' })
    }
  })
})

describe('Vatandaş sorgusu — kod', () => {
  it('uzun ve rastgele; depoda kendisi yok; küçük harf ve boşlukla da çalışır', async () => {
    const t = await kur(), kod = await t.kodVer()
    expect(kodGecerli(kod)).toBe(true); expect(await t.kodVer('surucu-1')).not.toBe(kod)
    expect(JSON.stringify([...t.cases.raw])).not.toContain(kod)
    expect((await t.bak(kodBicimle(kod).toLowerCase().replace(/-/g, ' '))).status).toBe(200); expect(kodDuzelt(kodBicimle(kod))).toBe(kod)
  })
  it('yenilenen ve iptal edilen kod çalışmaz; adı olmayana ve tutanağa verilmez', async () => {
    const t = await kur(), ilk = await t.kodVer(), ikinci = await t.kodVer()
    expect((await t.bak(ilk)).status).toBe(404); expect((await t.bak(ikinci)).status).toBe(200)
    expect((await t.b('POST', '?islem=kod-iptal', { caseId: 'k1', taraf: 'surucu-0' })).status).toBe(200); expect((await t.bak(ikinci)).status).toBe(404)
    for (const taraf of ['yolcu-0', 'surucu-9', '__proto__', 5]) expect((await t.b('POST', '?islem=kod-ver', { caseId: 'k1', taraf })).status).toBe(400)
    const kod = await t.kodVer()
    await t.kaydet(dosya({ dosya: { raporTuru: 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI' } }))
    expect((await t.b('POST', '?islem=kod-ver', { caseId: 'k1', taraf: 'surucu-0' })).status).toBe(400); expect((await t.bak(kod)).status).toBe(404)
  })
  it('o sıradaki kişi değişirse kod yeni kişinin adını göstermez', async () => {
    const t = await kur(), kod = await t.kodVer()
    await t.kaydet(dosya({ suruculer: [{ adi: 'Mehmet Gizli' }] }))
    const r = await t.bak(kod)
    expect(r).toMatchObject({ status: 409, j: { kod: 'yenile' } }); expect(JSON.stringify(r.j)).not.toContain('Gizli')
    expect(((await t.b('GET', '?islem=kodlar&caseId=k1')).j as unknown as TarafSorguDurumu).kisiler[0].kod?.degisti).toBe(true)
  })
  it('kodu yalnız dosyanın bilirkişisi verir', async () => {
    const t = await kur(), g = { caseId: 'k1', taraf: 'surucu-0' }
    expect((await t.b('POST', '?islem=kod-ver', g, t.memur)).status).toBe(403); expect((await t.b('POST', '?islem=kod-ver', g, t.baska)).status).toBe(404)
    expect((await t.b('GET', '?islem=kodlar&caseId=k1', undefined, {} as never)).status).toBe(401)
  })
  it('yanlış denemeler IP başına sınırlanır; IP yazılmaz', async () => {
    const t = await kur(), kod = await t.kodVer()
    for (let i = 0; i < DENEME_SINIRI; i++) expect((await t.bak('ABCDEFGHJKLMNPQR', '9.9.9.9')).status).toBe(404)
    expect((await t.bak(kod, '9.9.9.9')).status).toBe(429); expect((await t.bak(kod, '8.8.8.8')).status).toBe(200)
    expect(JSON.stringify([...t.cases.raw])).not.toContain('9.9.9.9')
  })
  it('silinen dosyanın kodu çalışmaz; kalıcı silinince kod ve gönderiler de gider', async () => {
    const t = await kur(), kod = await t.kodVer(); await t.not(kod, 'x')
    await t.sil(''); expect((await t.bak(kod)).status).toBe(404)
    await t.sil('&kalici=1'); expect([...t.cases.raw.keys()].filter((k) => /^sorgu\/[kdg]\//.test(k))).toEqual([])
  })
})

describe('Vatandaş sorgusu — görünen bilgi', () => {
  it('yalnız kendi adı; öteki ad, plaka, kimlik no, adres hiçbir yanıtta yok', async () => {
    const t = await kur(), kod = await t.kodVer(), digeri = await t.kodVer('surucu-1')
    await t.not(digeri, 'gizli beyan'); await t.kaydet(dosya({ ...surec('hazir'), sorguOranlari: ORANLAR }))
    const r = await t.bak(kod), y = r.j as unknown as SorguYaniti, ham = JSON.stringify(r.j)
    expect(y.kisi).toEqual({ ad: 'Ayşe Yılmaz', etiket: '1. sürücü' }); expect(y.kaza).toEqual({ tarih: '2026-12-01', il: 'Ankara', ilce: 'Çankaya' })
    expect(y.oranlar?.taraflar).toEqual([{ etiket: '1. sürücü', oran: 25, siz: true }, { etiket: '2. sürücü', oran: 60, siz: false }, { etiket: 'kurum', oran: 15, siz: false }])
    expect(ham).not.toMatch(/gizli|GZL|1111|2222|surucu-/i); expect(y.gonderiler).toEqual([])
  })
  it('oranlar yalnız rapor hazırken; ek raporda yeniden gizlenir', async () => {
    const t = await kur(), kod = await t.kodVer()
    for (const [a, var_] of [[['inceleme'], false], [['hazir'], true], [['hazir', 'mahkemede'], true], [['hazir', 'mahkemede', 'ek-rapor'], false], [['hazir', 'inceleme'], false]] as const) {
      await t.kaydet(dosya({ ...surec(...a), sorguOranlari: ORANLAR }))
      const y = (await t.bak(kod)).j as unknown as SorguYaniti
      expect([a.join(), !!y.oranlar, y.raporHazir, y.eklemeAcik]).toEqual([a.join(), var_, var_, !var_])
    }
  })
  it('bozuk, toplamı 100 olmayan ya da etiketinde ad geçen oran gösterilmez', () => {
    expect(sorguOranlariOku(ORANLAR)).not.toBeNull()
    const deg = (i: number, p: object) => ({ ...ORANLAR, taraflar: ORANLAR.taraflar.map((t, j) => (i === j ? { ...t, ...p } : t)) })
    for (const x of [null, {}, deg(0, { oran: 30 }), deg(0, { oran: '25' }), deg(0, { oran: -25 }), deg(1, { etiket: 'Mehmet Gizli' }), { ...ORANLAR, taraflar: [] }]) expect(sorguOranlariOku(x)).toBeNull()
  })
  it('oranlar bilirkişinin son oranlarıdır; tamamlanmadan yayımlanmaz', () => {
    const c = { ...newCase('1', ''), suruculer: [{ adi: 'A' }, { adi: 'B' }], modules: { sorumluluk: { ekTaraflar: [{ id: 'x', tur: 'kurum', ad: 'Gizli Kurum' }], taraflar: { 'surucu-0': { oran: 25 }, 'surucu-1': { oran: 60 } } as Record<string, object> } } }
    expect(sonOranlar(c as never, DEFAULT_SETTINGS)).toBeNull()
    c.modules.sorumluluk.taraflar['ek-x'] = { oran: 15 }
    const o = sonOranlar(c as never, DEFAULT_SETTINGS)!
    expect(o.taraflar.map((t) => [t.etiket, t.oran])).toEqual([['1. sürücü', 25], ['2. sürücü', 60], ['kurum', 15]]); expect(JSON.stringify(o)).not.toContain('Gizli')
    expect(ayniOranlar(o, { ...o, tarih: 'x' })).toBe(true); expect(ayniOranlar(o, null)).toBe(false)
  })
})

describe('Vatandaş sorgusu — gönderme', () => {
  it('bilirkişiye düşer, dosya değişmez; karar verilince işaretlenir; başkasınınkini göremez', async () => {
    const t = await kur(), kod = await t.kodVer(), digeri = await t.kodVer('surucu-1'), once = JSON.stringify(t.cases.raw.get('u/ayse/c/k1'))
    expect((await t.not(kod, '  Işık yeşildi.  ')).status).toBe(200); const y = (await t.yukle(kod, JPEG, '../kaza\u202e.jpg')).j as unknown as SorguYaniti
    expect(y.gonderiler.map((g) => g.metin ?? g.ad)).toEqual(['Işık yeşildi.', '.. kaza .jpg']); expect(y.kalan).toEqual({ not: 9, dosya: 9 })
    expect(JSON.stringify(t.cases.raw.get('u/ayse/c/k1'))).toBe(once); expect(((await t.bak(digeri)).j as unknown as SorguYaniti).gonderiler).toEqual([])
    expect((await t.b('GET', '?islem=bekleyen')).j).toEqual({ k1: 2 }); expect((await t.b('GET', '?islem=bekleyen', undefined, t.baska)).j).toEqual({})
    const d = (await t.b('GET', '?islem=kodlar&caseId=k1')).j as unknown as TarafSorguDurumu, g = d.gonderiler[1]
    expect(t.files.raw.get(`u/ayse/f/k1/${g.id}`)?.metadata.type).toBe('image/jpeg')
    expect((await t.b('POST', '?islem=karar', { caseId: 'k1', id: g.id, karar: 'alindi' })).status).toBe(200); expect((await t.b('POST', '?islem=karar', { caseId: 'k1', id: g.id, karar: 'x' })).status).toBe(404)
    expect((await t.b('GET', '?islem=bekleyen')).j).toEqual({ k1: 1 })
  })
  it('tür içerikten anlaşılır; tür, boyut, sayı sınırlı; rapor hazırken kapalı', async () => {
    expect(icerikTuru(PDF)).toBe('application/pdf'); const html = new TextEncoder().encode('<html><script>'); expect(icerikTuru(html)).toBeNull()
    const t = await kur(), kod = await t.kodVer()
    expect((await t.yukle(kod, html)).status).toBe(415); expect((await t.yukle(kod, new Uint8Array(0))).status).toBe(400)
    const buyuk = new Uint8Array(4 * 1024 * 1024 + 1); buyuk.set(JPEG); expect((await t.yukle(kod, buyuk)).status).toBe(413)
    expect((await t.not(kod, '   ')).status).toBe(400); expect((await t.not(kod, 'x'.repeat(2001))).status).toBe(400)
    for (let i = 0; i < 10; i++) expect((await t.yukle(kod, PDF, `${i}.pdf`)).status).toBe(200)
    expect(await t.yukle(kod, PDF)).toMatchObject({ status: 409, j: { kod: 'sinir' } }); expect((await t.not(kod, 'yine yazabilir')).status).toBe(200)
    await t.kaydet(dosya(surec('hazir'))); expect(await t.not(kod, 'geç')).toMatchObject({ status: 409, j: { kod: 'ekleme-kapali' } })
  })
  it('kod yenilense de gönderilenler kalır; aynı sıraya geçen başkası göremez', async () => {
    const t = await kur(), kod = await t.kodVer(); await t.not(kod, 'benim notum')
    expect(((await t.bak(await t.kodVer())).j as unknown as SorguYaniti).gonderiler).toHaveLength(1)
    await t.kaydet(dosya({ suruculer: [{ adi: 'Yeni Kişi' }] })); expect(((await t.bak(await t.kodVer())).j as unknown as SorguYaniti).gonderiler).toEqual([])
  })
})
