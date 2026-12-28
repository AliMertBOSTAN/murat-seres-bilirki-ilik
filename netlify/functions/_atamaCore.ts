/**
 * Veri girişi → bilirkişiye dosya atama.
 *
 * "Veri girişi" rolündeki test kullanıcısı (rol 'veri-girisi') kendi sunucu alanında bir veri girişi kaydı (taslak dosya)
 * açar, yalnız veri girişi bölümlerini doldurur, ekleri yükler ve sonunda dosyayı bir bilirkişiye atar. Atama dosyayı ve
 * eklerini bilirkişinin alanına TAŞIR; veri girişi kullanıcısında yalnız bir iz ("Atadığım dosyalar") kalır, dosyayı artık
 * düzenleyemez. Bilirkişi dosyayı normal şekilde açar, analiz eder ve raporu kendi hakkından üretir.
 *
 * Anahtarlar ('cases' deposu; dosya / dizin düzeni _casesCore.ts ile aynı):
 *   u/<kullanıcı>/atamalar   → { [dosyaId]: Giden }   veri girişi kullanıcısının atadığı dosyalar (içerik yok)
 *   u/<kullanıcı>/gelenler   → { [dosyaId]: Gelen }   bilirkişiye atanan dosyalar (rozet "Yeni atanan — <atayan>")
 *   meta/atamalar            → { kayitlar: Kutuk[] }  yönetici özeti: kim, kime, ne zaman, durum (dosya adı / içerik yok)
 * Ekler ('cases' deposu, ikili): u/<kullanıcı>/f/<dosyaId>/<ekId> (bkz. _caseFilesCore.ts) — atamada hedefe kopyalanır, kaynaktan silinir.
 *
 * Uç nokta /api/atama:
 *   GET                         → { atadiklarim: Giden[], gelenler: Gelen[] }      (oturumdaki kullanıcının)
 *   GET  ?islem=bilirkisiler    → { bilirkisiler: { username, ad }[] }             (yalnız veri girişi / yönetici; başka alan yok)
 *   GET  ?islem=tumu            → { kayitlar: Kutuk[] }                              (yalnız yönetici)
 *   POST { caseId, hedef, not?, baseUpdatedAt? }                                   (yalnız dosyanın sahibi olan veri girişi kullanıcısı)
 *        → { ok, atama }  · 400 hedef uygun değil · 404 dosya yok · 409 sunucu sürümü farklı / hedefte aynı kimlik
 *   POST ?islem=goruldu { caseId } → bilirkişi dosyayı açtı: durum 'atandi' → 'inceleniyor' (iki tarafta da)
 *
 * Ayrıca /api/cases ve /api/case-files bu çekirdeğin sarmalayıcılarıyla çalışır (handleCasesAtamali / handleCaseFilesAtamali):
 * atanmış dosyaya eski sahibinin yazması (PUT) 423 ile reddedilir; bilirkişinin dosya listesinde atama bilgisi döner.
 *
 * Dosya aşaması (case.surec) her kayıtta denetlenir: geçmiş silinemez, trafik memuru "Rapor hazır" ve sonrasını yazamaz; atanan
 * dosyanın aşaması atayanın "Atadığım dosyalar" izine ve yönetici kütüğüne işlenir.
 *
 * Yetki kararları kullanıcı deposundaki GÜNCEL role göre verilir (token'daki rol giriş anındadır).
 * Atama "atomik-benzeri"dir: önce ekler ve dosya hedefe yazılır, izler kaydedilir, en son kaynak silinir. Yarıda kesilirse
 * dosya iki yerde kalabilir ama kaybolmaz; yeniden denemek hedefte aynı kimlik bulunduğu için 409 döner (yönetici bakar).
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, hesapEngeli, type KullaniciRolu, type Secrets, type TestUser } from './_usersCore.ts'
import { adAlani, casesAnahtar as k, gecerliId, handleCases, indexOku, kaldir, sayacGuncelle, yeniZaman, type CaseKayit, type CasesKV } from './_casesCore.ts'
import { handleCaseFiles, type FilesKV } from './_caseFilesCore.ts'
import { istatistigeYazSessiz } from './_istatistikCore.ts'
import { sunusuIsle } from './_mahkemeCore.ts'
import { sorguTemizle } from './_sorguCore.ts'
import { dosyaAsamasi, surecBirlestir, type Asama } from '../../src/lib/dosyaDurumu.ts'

export type AtamaDurumu = 'atandi' | 'inceleniyor'
/** Dosyanın içine de yazılan atama bilgisi (case.atama) */
export interface AtamaBilgisi { atayan: string; atanan: string; atanmaTarihi: string; durum: AtamaDurumu; not?: string; acilmaTarihi?: string }
/** Bilirkişinin seçtiği dosya aşaması (lib/dosyaDurumu); atayan, dosyanın içeriğini görmeden izler */
interface AsamaIzi { asama?: Asama; asamaTarihi?: string }
export interface Giden extends AsamaIzi { caseId: string; title: string; atanan: string; atanmaTarihi: string; durum: AtamaDurumu; not?: string; acilmaTarihi?: string }
export interface Gelen extends AsamaIzi { caseId: string; title: string; atayan: string; atanmaTarihi: string; durum: AtamaDurumu; not?: string; acilmaTarihi?: string }
export interface Kutuk extends AsamaIzi { caseId: string; atayan: string; atanan: string; atanmaTarihi: string; durum: AtamaDurumu; acilmaTarihi?: string }

export const NOT_SINIRI = 1000
const KUTUK_SINIRI = 500
const ka = {
  atamalar: (u: string) => `u/${u}/atamalar`,
  gelenler: (u: string) => `u/${u}/gelenler`,
  kutuk: 'meta/atamalar',
  ek: (u: string, caseId: string, id?: string) => `u/${u}/f/${caseId}/${id ?? ''}`,
}

type Oturum = { username: string; role: string; test?: boolean }
type Rol = KullaniciRolu | 'admin'

async function testKullanicilari(usersKv?: KV): Promise<TestUser[]> {
  if (!usersKv) return []
  const d = (await usersKv.get('doc')) as { users?: TestUser[] } | null
  return Array.isArray(d?.users) ? d!.users! : []
}
/** Oturumdaki kullanıcının GÜNCEL rolü (yönetici değiştirdiyse hemen geçerli). Yerleşik: admin → 'admin', bilirkisi → 'bilirkisi'. */
export async function guncelRol(o: Oturum, usersKv?: KV): Promise<Rol> {
  if (!o.test) return o.role === 'admin' ? 'admin' : 'bilirkisi'
  const u = (await testKullanicilari(usersKv)).find((x) => x.username === o.username)
  return u?.rol ?? 'bilirkisi'
}

/**
 * Atanabilir bilirkişiler: yerleşik `bilirkisi` (USER_PASSCODE tanımlıysa) ve yönetici (ADMIN_PASSCODE tanımlıysa; tam yetkili
 * bilirkişi olarak da çalışır) + rolü bilirkişi olan, aktif ve süresi dolmamış test kullanıcıları. Yalnız kullanıcı adı ve
 * görünen ad döner (not, sınırlar, giriş geçmişi vb. yok).
 */
export async function uygunBilirkisiler(s: Secrets, usersKv?: KV): Promise<{ username: string; ad: string }[]> {
  const out: { username: string; ad: string }[] = []
  if (s.user) out.push({ username: 'bilirkisi', ad: 'Bilirkişi (yerleşik hesap)' })
  if (s.admin) out.push({ username: 'admin', ad: 'Yönetici' })
  for (const u of await testKullanicilari(usersKv)) {
    if ((u.rol ?? 'bilirkisi') !== 'bilirkisi' || hesapEngeli(u)) continue
    out.push({ username: u.username, ad: u.username })
  }
  return out
}

async function oku<T>(kv: CasesKV, key: string): Promise<Record<string, T>> {
  const d = (await kv.get(key)) as Record<string, T> | null
  return d && typeof d === 'object' ? d : {}
}
async function kutugeYaz(kv: CasesKV, f: (l: Kutuk[]) => Kutuk[]) {
  const d = (await kv.get(ka.kutuk)) as { kayitlar?: Kutuk[] } | null
  await kv.set(ka.kutuk, { kayitlar: f(d?.kayitlar ?? []).slice(0, KUTUK_SINIRI) })
}
/** Veri girişi kullanıcısı bu dosyayı atadı mı? (atanmış dosyaya yazma reddedilir) */
export async function atandiMi(kv: CasesKV, username: string, caseId: string): Promise<Giden | null> {
  return (await oku<Giden>(kv, ka.atamalar(adAlani(username))))[caseId] ?? null
}
const atandiYaniti = (g: Giden) => json({ error: `Bu dosya ${g.atanan} bilirkişisine atandı; artık düzenlenemez.`, atandi: true, atanan: g.atanan, atanmaTarihi: g.atanmaTarihi }, 423)
const bayt = (s: string) => new TextEncoder().encode(s).length

export async function handleAtama(req: Request, kv: CasesKV, files: FilesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  const rol = await guncelRol(o, usersKv)
  const u = adAlani(o.username)
  const q = new URL(req.url).searchParams
  const islem = q.get('islem')

  if (req.method === 'GET' && islem === 'bilirkisiler') {
    if (rol !== 'veri-girisi' && rol !== 'admin') return json({ error: 'Bilirkişi listesi yalnız trafik memuru rolüne açıktır.' }, 403)
    return json({ bilirkisiler: (await uygunBilirkisiler(s, usersKv)).filter((b) => b.username !== o.username) })
  }
  if (req.method === 'GET' && islem === 'tumu') {
    if (rol !== 'admin') return json({ error: 'Yalnız yönetici' }, 403)
    return json({ kayitlar: ((await kv.get(ka.kutuk)) as { kayitlar?: Kutuk[] } | null)?.kayitlar ?? [] })
  }
  if (req.method === 'GET' && !islem) {
    const sirala = <T extends { atanmaTarihi: string }>(l: T[]) => l.sort((a, b) => b.atanmaTarihi.localeCompare(a.atanmaTarihi))
    return json({ atadiklarim: sirala(Object.values(await oku<Giden>(kv, ka.atamalar(u)))), gelenler: sirala(Object.values(await oku<Gelen>(kv, ka.gelenler(u)))) })
  }

  const b = (await req.json().catch(() => ({}))) as { caseId?: unknown; hedef?: unknown; not?: unknown; baseUpdatedAt?: unknown }
  if (!gecerliId(b.caseId)) return json({ error: 'Geçersiz dosya kimliği' }, 400)
  const caseId = b.caseId

  if (req.method === 'POST' && islem === 'goruldu') {
    const gelenler = await oku<Gelen>(kv, ka.gelenler(u))
    const g = gelenler[caseId]
    if (!g) return json({ error: 'Atama bulunamadı' }, 404)
    if (g.durum !== 'atandi') return json({ ok: true, durum: g.durum })
    const simdi = new Date().toISOString()
    gelenler[caseId] = { ...g, durum: 'inceleniyor', acilmaTarihi: simdi }
    await kv.set(ka.gelenler(u), gelenler)
    const kaynak = adAlani(g.atayan)
    const atamalar = await oku<Giden>(kv, ka.atamalar(kaynak))
    if (atamalar[caseId]?.atanan === o.username) { atamalar[caseId] = { ...atamalar[caseId], durum: 'inceleniyor', acilmaTarihi: simdi }; await kv.set(ka.atamalar(kaynak), atamalar) }
    await kutugeYaz(kv, (l) => l.map((x) => (x.caseId === caseId && x.atanan === o.username ? { ...x, durum: 'inceleniyor', acilmaTarihi: simdi } : x)))
    return json({ ok: true, durum: 'inceleniyor' })
  }

  if (req.method !== 'POST' || islem) return json({ error: 'Desteklenmeyen yöntem' }, 405)

  // ---- atama ----
  if (rol !== 'veri-girisi') return json({ error: 'Dosya atama yalnız trafik memuru rolüne açıktır.' }, 403)
  const hedef = typeof b.hedef === 'string' ? b.hedef.trim().toLowerCase() : ''
  if (!hedef || hedef === o.username) return json({ error: 'Bir bilirkişi seçin.' }, 400)
  if (!(await uygunBilirkisiler(s, usersKv)).some((x) => x.username === hedef)) return json({ error: 'Seçilen kullanıcı atanabilir bir bilirkişi değil (yok, pasif, süresi dolmuş ya da rolü bilirkişi değil).' }, 400)
  const not = typeof b.not === 'string' ? b.not.trim().slice(0, NOT_SINIRI) : ''

  const kayit = (await kv.get(k.dosya(u, caseId))) as CaseKayit | null
  if (!kayit || kayit.deletedAt) return json({ error: 'Dosya sunucuda bulunamadı. Önce dosyanın sunucuya yüklendiğinden emin olun.' }, 404)
  if (typeof b.baseUpdatedAt === 'string' && b.baseUpdatedAt !== kayit.updatedAt) return json({ error: 'Sunucudaki sürüm bu cihazdakinden farklı. Dosyayı eşitleyip yeniden deneyin.', conflict: true }, 409)
  const d = adAlani(hedef)
  if (d === u) return json({ error: 'Bir bilirkişi seçin.' }, 400)
  if (await kv.get(k.dosya(d, caseId))) return json({ error: 'Bilirkişide aynı kimlikli bir dosya zaten var. Yöneticiyle görüşün.', conflict: true }, 409)

  const simdi = new Date().toISOString()
  const title = String(kayit.case.title ?? '').slice(0, 200)
  const atama: AtamaBilgisi = { atayan: o.username, atanan: hedef, atanmaTarihi: simdi, durum: 'atandi', ...(not ? { not } : {}) }

  // 1) ekler hedefe kopyalanır
  const ekler = files.list ? await files.list(ka.ek(u, caseId)) : []
  for (const key of ekler) {
    const ekId = key.slice(ka.ek(u, caseId).length)
    if (!gecerliId(ekId)) continue
    const r = await files.getBinary(key)
    if (r) await files.setBinary(ka.ek(d, caseId, ekId), r.data, { type: r.metadata.type ?? 'application/octet-stream', size: r.metadata.size ?? r.data.byteLength, updatedAt: r.metadata.updatedAt ?? simdi })
  }
  // 2) dosya hedefe yazılır (atama bilgisi dosyanın içinde de durur)
  const yeniCase = { ...kayit.case, atama }
  const size = bayt(JSON.stringify(yeniCase))
  const updatedAt = yeniZaman()
  await kv.set(k.dosya(d, caseId), { case: yeniCase, updatedAt, size } satisfies CaseKayit)
  const hIdx = await indexOku(kv, d)
  hIdx.cases[caseId] = { id: caseId, title, updatedAt, size }
  await kv.set(k.index(d), hIdx)
  await sayacGuncelle(kv, d, hIdx)
  const gelenler = await oku<Gelen>(kv, ka.gelenler(d))
  gelenler[caseId] = { caseId, title, atayan: o.username, atanmaTarihi: simdi, durum: 'atandi', ...(not ? { not } : {}) }
  await kv.set(ka.gelenler(d), gelenler)
  // 3) veri girişi kullanıcısında iz
  const atamalar = await oku<Giden>(kv, ka.atamalar(u))
  atamalar[caseId] = { caseId, title, atanan: hedef, atanmaTarihi: simdi, durum: 'atandi', ...(not ? { not } : {}) }
  await kv.set(ka.atamalar(u), atamalar)
  await kutugeYaz(kv, (l) => [{ caseId, atayan: o.username, atanan: hedef, atanmaTarihi: simdi, durum: 'atandi' }, ...l])
  // 4) kaynaktan kaldırılır (dosya, dizin satırı, ekler)
  await kaldir(kv, k.dosya(u, caseId))
  const kIdx = await indexOku(kv, u)
  delete kIdx.cases[caseId]
  await kv.set(k.index(u), kIdx)
  await sayacGuncelle(kv, u, kIdx)
  for (const key of ekler) await files.delete(key)

  return json({ ok: true, atama, ekSayisi: ekler.length })
}

/** Kaydedilecek dosyanın aşama geçmişini sunucudaki kayıtla birleştirir; değişiklik gerekmiyorsa isteği olduğu gibi bırakır */
async function surecDenetle(req: Request, o: Oturum, usersKv: KV | undefined, govde: { case: Record<string, unknown> }, kayit: CaseKayit | null): Promise<Request> {
  if (!kayit?.case.surec && !govde.case.surec) return req
  const rol = await guncelRol(o, usersKv)
  const surec = surecBirlestir(kayit?.case.surec, govde.case.surec, { username: o.username, ...(rol === 'admin' ? { role: 'admin' as const } : { role: 'kullanici' as const, rol }) })
  if (JSON.stringify(surec) === JSON.stringify(govde.case.surec)) return req
  if (surec) govde.case.surec = surec; else delete govde.case.surec
  const headers = new Headers(req.headers); headers.delete('content-length')
  return new Request(req.url, { method: req.method, headers, body: JSON.stringify(govde) })
}
/** Atanan dosyanın aşaması değiştiyse atayanın izine ve kütüğe yazılır; bilirkişinin kendi izi en son yazılır ki yarıda kalan işlem sonraki kayıtta tamamlansın */
async function asamayiBildir(kv: CasesKV, username: string, dosya: Record<string, unknown>): Promise<void> {
  try {
    const u = adAlani(username), id = dosya.id as string, gelenler = await oku<Gelen>(kv, ka.gelenler(u)), g = gelenler[id]
    if (!g) return
    const { asama, tarih } = dosyaAsamasi(dosya as unknown as Parameters<typeof dosyaAsamasi>[0])
    if ((g.asama ?? 'inceleme') === asama && (!g.asama || g.asamaTarihi === tarih)) return
    const iz = { asama, asamaTarihi: tarih }, kaynak = adAlani(g.atayan), atamalar = await oku<Giden>(kv, ka.atamalar(kaynak))
    if (atamalar[id]?.atanan === username) { atamalar[id] = { ...atamalar[id], ...iz }; await kv.set(ka.atamalar(kaynak), atamalar) }
    await kutugeYaz(kv, (l) => l.map((x) => (x.caseId === id && x.atanan === username ? { ...x, ...iz } : x)))
    gelenler[id] = { ...g, ...iz }
    await kv.set(ka.gelenler(u), gelenler)
  } catch { /* dosya kaydedildi; iz sonraki kayıtta yeniden denenir */ }
}

/** /api/cases: kaydedilen dosya istatistiğe işlenir; atanmış dosyaya eski sahibin yazması 423; dosya listesinde atama bilgisi (bilirkişi: "Yeni atanan — <atayan>"). */
export async function handleCasesAtamali(req: Request, kv: CasesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  const q = new URL(req.url).searchParams
  type Govde = { case?: { id?: unknown } } | null
  let govde = null as Govde, yazan: string | null = null, onceki: CaseKayit | null = null, gelenSurec: string | undefined
  if (req.method === 'PUT') {
    const o = await aktifOturum(req, s, usersKv)
    if (o) {
      govde = (await req.clone().json().catch(() => null)) as Govde
      const id = govde?.case?.id
      if (gecerliId(id)) {
        const g = await atandiMi(kv, o.username, id)
        if (g) return atandiYaniti(g)
        yazan = o.username
        onceki = (await kv.get(k.dosya(adAlani(yazan), id))) as CaseKayit | null
        gelenSurec = JSON.stringify((govde!.case as { surec?: unknown }).surec)
        req = await surecDenetle(req, o, usersKv, govde as { case: Record<string, unknown> }, onceki)
      }
    }
  }
  if (req.method === 'POST' && q.get('islem') === 'geriYukle') {
    const o = await aktifOturum(req, s, usersKv)
    const id = q.get('id')
    if (o && gecerliId(id)) { const g = await atandiMi(kv, o.username, id); if (g) return atandiYaniti(g) }
  }
  let r = await handleCases(req, kv, s, usersKv)
  if (req.method === 'DELETE' && q.get('kalici') === '1' && r.status === 200) { const o = await aktifOturum(req, s, usersKv); if (o) await sorguTemizle(kv, adAlani(o.username), q.get('id')!) }
  // Kaydedilen her dosya sistem istatistiğine de (anonim) işlenir
  const kaydedilen = govde?.case
  if (req.method === 'PUT' && r.status === 200 && kaydedilen && gecerliId(kaydedilen.id)) {
    await istatistigeYazSessiz(kv, kaydedilen.id, kaydedilen)
    if (yazan) {
      await asamayiBildir(kv, yazan, kaydedilen as Record<string, unknown>)
      await sunusuIsle(kv, yazan, onceki?.case ?? null, kaydedilen as Record<string, unknown>)
      // Sunucu aşama geçmişini değiştirdiyse (ek rapor isteği, reddedilen aşama) istemci de aynısını tutsun
      const surec = (kaydedilen as { surec?: unknown }).surec
      if (JSON.stringify(surec) !== gelenSurec) r = json({ ...((await r.json()) as object), surec: surec ?? null })
    }
  }
  if (req.method !== 'GET' || q.get('id') !== null || q.get('ozet') === '1' || r.status !== 200) return r
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return r
  const gelenler = await oku<Gelen>(kv, ka.gelenler(adAlani(o.username)))
  if (!Object.keys(gelenler).length) return r
  const j = (await r.json()) as { cases: { id: string }[] } & Record<string, unknown>
  j.cases = j.cases.map((c) => { const g = gelenler[c.id]; return g ? { ...c, atama: { atayan: g.atayan, atanmaTarihi: g.atanmaTarihi, durum: g.durum, ...(g.not ? { not: g.not } : {}) } } : c })
  return json(j)
}

/** /api/case-files: atanmış dosyanın eklerine eski sahibin yazması / silmesi 423. */
export async function handleCaseFilesAtamali(req: Request, files: FilesKV, kv: CasesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  if (req.method === 'PUT' || req.method === 'DELETE') {
    const o = await aktifOturum(req, s, usersKv)
    const caseId = new URL(req.url).searchParams.get('caseId')
    if (o && gecerliId(caseId)) { const g = await atandiMi(kv, o.username, caseId); if (g) return atandiYaniti(g) }
  }
  return handleCaseFiles(req, files, s, usersKv)
}
