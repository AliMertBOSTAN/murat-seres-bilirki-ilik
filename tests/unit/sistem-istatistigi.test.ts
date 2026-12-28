import { describe, expect, it } from 'vitest'
import { INPUT_FIELDS, LISTS } from '@/content'
import ilTabani from '@data/reference/il-tehlike-2025.json'
import { SOZLUK } from '@/lib/istatistikSozlugu'
import { eklenenSay, etiketleyici, istatistikKaydi, karsilastir, LISTE_DISI, ozetle, tabanSatirlari, type IstatistikYaniti } from '@/lib/sistemIstatistigi'
import { ILLER } from '@/data/reference'
import { tutanakMi } from '@/lib/raporTuru'
import { handleAtama, handleCasesAtamali } from '../../netlify/functions/_atamaCore'
import type { CasesKV } from '../../netlify/functions/_casesCore'
import type { FilesKV } from '../../netlify/functions/_caseFilesCore'
import { handleIstatistik, handleUsageIstatistikli, TARAMA_SINIRI, type YoneticiSatiri } from '../../netlify/functions/_istatistikCore'
import { handleLogin, handleUsers } from '../../netlify/functions/_usersCore'

const TUTANAK = 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI'
const kaza = (id: string, ek: Record<string, unknown> = {}, yer: Record<string, unknown> = {}) => ({
  id, title: 'GİZLİ BAŞLIK', dosya: { raporTuru: 'BİLİRKİŞİ RAPORUDUR', il: 'Ankara', ilce: 'AYAŞ', mahalle: 'ŞEYHMUHİTTİN MAHALLESİ', dosyaNo: '2026/99', ...yer },
  kazaYeri: { tarih: '2025-09-01T00:00:00', saat: '17:45:00', adres: 'GİZLİ SOKAK 5', azamiHiz: 50 }, yolCevre: { havaDurumu: 'Yağmur; Sis / Pus', yolYuzeyi: '1. Kuru ' }, kaza: { olusSekli: '2. Arkadan Çarpma' },
  araclar: [{ cinsi: 'Otomobil', plaka: '06 GZL 06', hiz: '70 km/sa' }, { cinsi: 'Kamyon' }],
  suruculer: [{ adi: 'GİZLİ KİŞİ', tckn: '12345678901', dogumTarihi: '1975-11-24', cinsiyet: 'ERKEK', alkol: '0.00', kazaSonucu: 'YARALI', belgeDurumu: 'Belgesi var' }],
  yayalar: [], yolcular: [], factorEntries: [], ...ek,
})

describe('istatistik kaydı', () => {
  it('kazanın özellikleri alınır, kişisel veri alınmaz', () => {
    const k = istatistikKaydi(kaza('a1'))!
    expect(k).toMatchObject({ tur: 'rapor', yil: 2025, il: 'Ankara', ilce: 'Ayaş', mahalle: 'Şeyhmuhittin' })
    expect(k.d).toMatchObject({ ay: ['Eylül'], gun: ['Pazartesi'], saatDilimi: ['15.00–17.59'], havaDurumu: ['Yağmur', 'Sis / Pus'], yolYuzeyi: ['Kuru'], olusSekli: ['Arkadan Çarpma'], azamiHiz: ['50 km/sa'], aracSayisi: ['2 araç'], aracCinsi: ['Otomobil', 'Kamyon'], aracHizi: ['51–70 km/sa'], yas: ['45–54'], alkol: ['Alkolsüz'], sonuc: ['Yaralanmalı'] })
    expect(JSON.stringify(k)).not.toMatch(/GİZLİ|Gizli|GZL|12345678901|2026\/99|2025-|\b0?1\.0?9|1975|a1/)
  })
  it('başlangıç verisi (2025: Iğdır 1424 kaza, 205071 nüfus, 38754 araç) sistem kayıtlarıyla büyür; 2025 kazası iki kez sayılmaz', () => {
    const k = (tarih: string | undefined, il: string) => istatistikKaydi(kaza('a', { kazaYeri: { tarih } }, { il }))!
    const [igdir, tr] = tabanSatirlari(ilTabani.data, eklenenSay([k('2026-01-05', 'IĞDIR'), k(undefined, 'Iğdır'), k('2025-05-05', 'Iğdır'), k('2024-05-05', 'Ankara')]), 'Iğdır')
    expect(igdir).toEqual({ yer: 'Iğdır', taban: 1424, eklenen: 2, toplam: 1426, nufusOrani: 1426 / 205071 * 100, aracOrani: 1426 / 38754 * 100 })
    expect(tr).toMatchObject({ yer: 'Türkiye', taban: 1549574, eklenen: 3, toplam: 1549577 })
    expect(tr.nufusOrani).toBeCloseTo(1549577 / 86092168 * 100, 9); expect(tabanSatirlari([], eklenenSay([]))).toEqual([])
    expect(tabanSatirlari(ilTabani.data, eklenenSay([]), 'Yok').map((x) => x.yer)).toEqual(['Türkiye'])
    // Her il listedeki adıyla başlangıç verisinde bulunur
    for (const il of ILLER) expect(tabanSatirlari(ilTabani.data, eklenenSay([]), istatistikKaydi(kaza('a', {}, { il }))!.il), il).toHaveLength(2)
  })
  it('örnek dosya ve boş dosya kayıt üretmez; bozuk veri hata vermez', () => {
    expect(istatistikKaydi(kaza('ornek-excel'))).toBeNull()
    expect(istatistikKaydi({ id: 'x', dosya: { raporTuru: 'BİLİRKİŞİ RAPORUDUR' }, araclar: [{}], suruculer: [{}] })).toBeNull()
    for (const v of [null, undefined, 5, 'a', { araclar: 'x', dosya: 3, suruculer: [null] }]) expect(istatistikKaydi(v)).toBeNull()
  })
  it('tutanak kararı lib/raporTuru ile aynı', () => {
    for (const c of [{ dosya: { raporTuru: TUTANAK, il: 'Ankara' } }, { dosya: { raporTuru: TUTANAK, il: 'Ankara' }, rapor: { tutanak: false } }, { dosya: { raporTuru: 'Kaza tutanağı', il: 'Ankara' } }, { dosya: { il: 'Ankara' } }]) {
      expect(istatistikKaydi(c)!.tur === 'tutanak').toBe(tutanakMi(c))
    }
  })
  it('sözlük Veri Girişi listeleriyle aynı', () => {
    const alanlar = [...INPUT_FIELDS.grs1, ...INPUT_FIELDS.legacy] as unknown as { path: string; listId?: string | null; st02FactorId?: string | null; options?: string[]; localOptions?: string[] }[]
    for (const [id, s] of Object.entries(SOZLUK)) {
      const f = alanlar.find((x) => x.path === s.yol)!
      expect(s.degerler, id).toEqual([...new Set((f.listId ? LISTS[f.listId].items : f.options ?? f.localOptions ?? []).map(String))])
      expect(s.liste, id).toBe(f.listId ?? undefined)
      if (!f.listId) expect(s.etken, id).toBe(f.st02FactorId ?? undefined)
    }
  })
  it('elle yazılmış değer adıyla gösterilmez; yöneticinin listeye eklediği gösterilir', () => {
    const k = istatistikKaydi(kaza('a', { kaza: { olusSekli: 'Ahmet Bey tarif etti' } }))!
    expect(ozetle([k], etiketleyici()).alanlar.olusSekli.degerler).toEqual([[LISTE_DISI, 1]])
    expect(ozetle([k], etiketleyici({ listOverrides: { 'tanim-c294-r294': ['Ahmet Bey tarif etti'] } })).alanlar.olusSekli.degerler).toEqual([['Ahmet Bey tarif etti', 1]])
  })
  it('sürücü dağılımları 3 kazadan az grupta gizli; pay o bilginin girildiği kayıtlar içindedir', () => {
    const e = etiketleyici(), k = istatistikKaydi(kaza('a'))!
    expect(ozetle([k, k], e).alanlar.yas).toBeUndefined()
    const { havaDurumu: _, ...havasiz } = k.d
    const o = ozetle([k, k, { ...k, d: havasiz }], e)
    expect(o.alanlar.yas).toEqual({ n: 3, degerler: [['45–54', 3]] })
    expect(o.alanlar.havaDurumu.n).toBe(2)
    expect(o.alanlar.aracCinsi.n).toBe(6)
    const s = karsilastir(k, o, null, e).find((x) => x.alan.id === 'aracCinsi')!
    expect(s.buKaza).toEqual([{ deger: 'Otomobil', genel: { sayi: 3, n: 6, yuzde: 50 }, secili: null }, { deger: 'Kamyon', genel: { sayi: 3, n: 6, yuzde: 50 }, secili: null }])
  })
})

/* ---------------- sunucu ---------------- */
const memKV = (): CasesKV & { raw: Map<string, unknown> } => {
  const raw = new Map<string, unknown>()
  return { raw, get: async (k) => (raw.has(k) ? structuredClone(raw.get(k)) : null), set: async (k, v) => { raw.set(k, structuredClone(v)) }, delete: async (k) => { raw.delete(k) }, list: async (p = '') => [...raw.keys()].filter((k) => k.startsWith(p)) }
}
const dosyasiz: FilesKV = { getBinary: async () => null, setBinary: async () => {}, delete: async () => {}, list: async () => [] }
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const req = (method: string, url: string, body?: unknown, token?: string) => new Request(`http://x/api/${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })

async function kur() {
  const users = memKV(), cases = memKV(), raporlar = memKV(), ayar = memKV()
  const gir = async (username: string, password: string) => ((await (await handleLogin(req('POST', 'auth-login', { username, password }), users, S)).json()) as { token: string }).token
  const admin = await gir('admin', S.admin)
  for (const [username, rol] of [['veri1', 'veri-girisi'], ['ayse', 'bilirkisi']]) await handleUsers(req('POST', 'users', { username, password: 'gizli123', rol }, admin), users, S)
  const veri1 = await gir('veri1', 'gizli123'), ayse = await gir('ayse', 'gizli123')
  const kaydet = async (c: { id: string }, token: string) => { const r = await handleCasesAtamali(req('PUT', 'cases', { case: c, force: true }, token), cases, S, users); expect(r.status).toBe(200) }
  const ist = (q = '', token: string | undefined = ayse, method = 'GET', body?: unknown) => handleIstatistik(req(method, `istatistik${q}`, body, token), cases, raporlar, ayar, S, users)
  const oku = async (q = '', token?: string) => (await (await ist(q, token)).json()) as IstatistikYaniti
  return { users, cases, raporlar, ayar, admin, veri1, ayse, kaydet, ist, oku }
}

describe('/api/istatistik', () => {
  it('kaydedilen her rapor ve tutanak işlenir; yeniden kaydetme ve atama çift saydırmaz', async () => {
    const o = await kur()
    await o.kaydet(kaza('a'), o.ayse)
    await o.kaydet(kaza('a', { kaza: { olusSekli: '3. Yandan Çarpma' } }), o.ayse)
    await o.kaydet(kaza('b', {}, { raporTuru: TUTANAK }), o.veri1)
    expect([...o.cases.raw.keys()].filter((k) => k.startsWith('ist/')).sort()).toEqual(['ist/a', 'ist/b'])
    expect((await handleAtama(req('POST', 'atama', { caseId: 'b', hedef: 'ayse' }, o.veri1), o.cases, dosyasiz, S, o.users)).status).toBe(200)
    await o.kaydet(kaza('b', {}, { raporTuru: TUTANAK }), o.ayse)
    const y = await o.oku()
    expect(y).toMatchObject({ toplam: 2, /* 2025 kazaları başlangıç sayısının içindedir */ eklenen: { toplam: 0, iller: {} }, genel: { kaza: 2, rapor: 1, tutanak: 1 }, kalan: 0 })
    expect(y.genel.alanlar.olusSekli.degerler).toEqual([['Arkadan Çarpma', 1], ['Yandan Çarpma', 1]])
  })
  it('açık dosya karşılaştırmadan çıkar; konum süzgeci büyük / küçük harfe bakmaz', async () => {
    const o = await kur()
    await o.kaydet(kaza('a'), o.ayse)
    await o.kaydet(kaza('b', {}, { ilce: 'Ayaş', mahalle: 'Şeyhmuhittin' }), o.veri1)
    await o.kaydet(kaza('c', {}, { ilce: 'Çankaya', mahalle: 'Kızılay' }), o.ayse)
    await o.kaydet(kaza('d', {}, { il: 'İzmir', ilce: 'Bornova', mahalle: '' }), o.ayse)
    const q = (f: Record<string, string>) => o.oku(`?${new URLSearchParams({ haric: 'a', ...f })}`)
    expect(await q({})).toMatchObject({ toplam: 4, genel: { kaza: 3 }, secili: null })
    expect((await q({ il: 'ANKARA' })).secili!.kaza).toBe(2)
    expect((await q({ il: 'Ankara', ilce: 'Ayaş' })).secili!.kaza).toBe(1)
    expect((await q({ il: 'Ankara', ilce: 'Ayaş', mahalle: 'Kızılay' })).secili!.kaza).toBe(0)
    expect((await q({})).konumlar).toContainEqual({ il: 'Ankara', ilce: 'Ayaş', mahalle: 'Şeyhmuhittin', n: 2 })
  })
  it('önceki dosyalar ve yalnız çıktısı bulunan raporlar taranır; tarama sınırlıdır ve sürer', async () => {
    const o = await kur()
    for (let i = 0; i < TARAMA_SINIRI + 5; i++) o.cases.raw.set(`u/ayse/c/e${i}`, { case: kaza(`e${i}`), updatedAt: 'x', size: 1 })
    o.raporlar.raw.set('u/ayse/index', { sira: 1, raporlar: [{ id: 'R1', no: 1, caseId: 'yalniz-cikti', kopya: true }] })
    o.raporlar.raw.set('u/ayse/r/R1', { kayit: { id: 'R1' }, case: kaza('yalniz-cikti') })
    expect(await o.oku()).toMatchObject({ toplam: TARAMA_SINIRI, kalan: 6 })
    expect(await o.oku()).toMatchObject({ toplam: TARAMA_SINIRI + 6, kalan: 0 })
  })
  it('çıktı alınınca dondurulmuş kopya işlenir', async () => {
    const o = await kur()
    const r = await handleUsageIstatistikli(req('POST', 'usage', { olay: 'pdf', caseId: 'p1', snapshot: kaza('p1') }, o.ayse), o.users, S, o.raporlar, o.cases)
    expect(r.status).toBe(200)
    expect(o.cases.raw.has('ist/p1')).toBe(true)
  })
  it('istatistik yazılamazsa dosya kaydı yine başarılı olur, tarama sonra tamamlar', async () => {
    const o = await kur()
    const set = o.cases.set
    o.cases.set = async (k, v) => { if (k.startsWith('ist/')) throw new Error('depo'); return set(k, v) }
    await o.kaydet(kaza('a'), o.ayse)
    o.cases.set = set
    expect((await o.oku()).toplam).toBe(1)
  })
  it('silinen dosyanın anonim kaydı kalır', async () => {
    const o = await kur()
    await o.kaydet(kaza('a'), o.ayse)
    expect((await handleCasesAtamali(req('DELETE', 'cases?id=a&kalici=1', undefined, o.ayse), o.cases, S, o.users)).status).toBe(200)
    expect((await o.oku()).toplam).toBe(1)
  })
  it('yönetici deneme kaydını çıkarır; dosya yeniden kaydedilse de dışarıda kalır, geri alınabilir', async () => {
    const o = await kur()
    await o.kaydet(kaza('a'), o.ayse)
    expect((await o.ist('?islem=haric', o.admin, 'POST', { id: 'a', haric: true })).status).toBe(200)
    await o.kaydet(kaza('a', { kaza: {} }), o.ayse)
    expect((await o.oku()).toplam).toBe(0)
    const { kayitlar } = (await (await o.ist('?islem=kayitlar', o.admin)).json()) as { kayitlar: YoneticiSatiri[] }
    expect(kayitlar).toHaveLength(1)
    expect(kayitlar[0]).toMatchObject({ id: 'a', haric: true, yer: 'Ankara / Ayaş / Şeyhmuhittin' })
    await o.ist('?islem=haric', o.admin, 'POST', { id: 'a', haric: false })
    expect((await o.oku()).toplam).toBe(1)
  })
  it('oturumsuz 401; kayıt listesi ve çıkarma yalnız yöneticiye; yanıtta kişisel veri yok', async () => {
    const o = await kur()
    for (const id of ['a', 'b', 'c']) await o.kaydet(kaza(id), o.ayse)
    expect((await handleIstatistik(req('GET', 'istatistik'), o.cases, o.raporlar, o.ayar, S, o.users)).status).toBe(401)
    for (const t of [o.ayse, o.veri1]) {
      expect((await o.ist('?islem=kayitlar', t)).status).toBe(403)
      expect((await o.ist('?islem=haric', t, 'POST', { id: 'a', haric: true })).status).toBe(403)
      const m = await (await o.ist('', t)).text()
      expect(m).toContain('45–54')
      expect(m).not.toMatch(/GİZLİ|"Gizli|Gizli Sokak|GZL|12345678901|2026\/99|ayse/)
    }
  })
})
