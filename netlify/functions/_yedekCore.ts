/**
 * Yönetici yedeği: tüm kalıcı veriyi tek JSON yedeğe toplama ve yedekten geri yükleme (yalnız yönetici).
 * Dosya biçimi ve doğrulama: _yedekBicim.ts. İstemci: src/lib/yedek.ts (parça parça indirir / yükler).
 *
 * Neden parça parça? Netlify Functions istek / yanıt gövdesi ~6 MB ile sınırlı; tek bir kaza dosyası 5 MB, tek bir ek 5 MB
 * olabilir. Bu yüzden istemci önce anahtar listesini alır, değerleri ~4 MB'lık parçalar hâlinde okur, ekleri tek tek (ham
 * bayt) indirir ve yedek dosyasını tarayıcıda birleştirir. Geri yükleme de aynı şekilde parça parça yazar.
 *
 * Depolar (Netlify Blobs; yerelde .local-data/):
 *   ayarlar      'settings'  current, history/…            (_settingsCore.ts), ortak-liste (_ortakListeCore.ts)
 *   kullanicilar 'users'     doc                            (_usersCore.ts — PBKDF2 parola özetleri dahil)
 *   dosyalar     'cases'     u/<k>/index, u/<k>/c/<id>, u/<k>/atamalar, u/<k>/gelenler, meta/sayac, meta/atamalar
 *                            sorgu/…                        (_sorguCore.ts), mahkeme/…, ist/…
 *   raporlar     'raporlar'  u/<k>/index, u/<k>/r/<id>      (_raporlarCore.ts)
 *   ekler        'cases'     u/<k>/f/<dosya>/<ek> (ikili)   (_caseFilesCore.ts)
 *
 * Uç nokta /api/yedek (oturum yok 401 · yönetici değil 403):
 *   GET  ?islem=liste                         → { olusturma, olusturan, anahtarlar: { [depo]: string[] }, ekler: string[] }
 *   POST ?islem=oku   { ogeler: {depo, anahtar}[] }
 *                                             → { degerler: {depo, anahtar, deger}[], okunan }  (~4 MB bütçe; en az 1 öğe)
 *   GET  ?islem=ek&anahtar=                   → ham bayt; başlıklar x-ek-tur, x-ek-guncelleme  (yoksa 404)
 *   POST ?islem=yaz   { kip, ogeler: {depo, anahtar, deger}[] }
 *                                             → { eklenen, guncellenen, birlestirilen, atlanan, cakisanRaporNo }  (tek geçersiz öğe → 400, hiçbiri yazılmaz)
 *   PUT  ?islem=ek&anahtar=&kip=  gövde ham bayt, content-type ekin türü, x-ek-guncelleme
 *                                             → { yazildi: boolean }
 *   POST ?islem=bitir { kip, anahtarlar: { [depo]: string[] }, ekler: string[] | null }
 *                                             → { silinen, sayac }  ('degistir': yedekte olmayanları siler; her iki kipte meta/sayac yeniden hesaplanır)
 *
 * Kipler:
 *   'birlestir' (varsayılan) — eksikleri ekler, mevcutları EZMEZ. Dizinler / kütükler birleştirilir (mevcut kayıt kazanır).
 *   'degistir'               — yedekteki her şeyi yazar; `bitir` yedekte olmayan anahtarları siler (yedek ekleri içermiyorsa
 *                              mevcut eklere dokunulmaz).
 * Her iki kipte DEĞİŞMEZ kurallar:
 *   - Rapor kütüğü yalnız büyür: dondurulmuş kopya (u/<k>/r/<id>) varsa asla üzerine yazılmaz ve silinmez; rapor dizini
 *     kayıt kimliğiyle birleştirilir, `sira` sayacı max(mevcut, yedek, en büyük no) olur — geri gitmez. Aynı no farklı kimlikle
 *     iki tarafta varsa ikisi de tutulur ve `cakisanRaporNo` ile bildirilir (numara değiştirilmez).
 *   - Kullanım sayaçları (pdfCount / docxCount) geri gitmez: büyük olan tutulur (geri yükleme rapor hakkı iade etmesin).
 *   - Silinmiş kullanıcı adları (mezar taşı) korunur; birleştirme kipinde mevcut veride silinmiş bir hesap geri getirilmez.
 *   - meta/sayac yedekten yazılmaz, dizinlerden yeniden hesaplanır.
 * İçerik loglanmaz.
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import type { CasesKV } from './_casesCore.ts'
import { EK_DOSYA_SINIRI, type FilesKV } from './_caseFilesCore.ts'
import { DIZIN_SINIRI, type RaporIndex, type RaporKaydi } from './_raporlarCore.ts'
import { oturum, yonetici, type Secrets, type Stat, type TestUser, type Silinen, type Giris } from './_usersCore.ts'
import { DEPOLAR, PARCA_BUTCESI, degerSorunu, depoAnahtari, ekAnahtari, type DepoAdi, type GeriYuklemeKipi } from './_yedekBicim.ts'

export interface YedekDepolari {
  ayarlar: KV
  kullanicilar: KV
  dosyalar: CasesKV
  raporlar: CasesKV
  ekler: FilesKV
}

const enc = new TextEncoder()
const bayt = (s: string) => enc.encode(s).length
const kipOku = (v: unknown): GeriYuklemeKipi | null => (v === 'birlestir' || v === 'degistir' ? v : null)
const depoMu = (d: unknown): d is DepoAdi => typeof d === 'string' && (DEPOLAR as readonly string[]).includes(d)
const nesne = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

async function listele(kv: KV): Promise<string[] | null> {
  if (!kv.list) return null
  return (await kv.list('')).sort()
}
/** Depodaki JSON anahtarları (cases deposunda ikili ek anahtarları ayıklanır). */
async function depoAnahtarlari(d: YedekDepolari, depo: DepoAdi): Promise<string[] | null> {
  const l = await listele(d[depo])
  if (!l) return null
  return l.filter((k) => depoAnahtari(depo, k))
}
async function sil(kv: KV, k: string) { if (kv.delete) await kv.delete(k); else await kv.set(k, null) }

/* ---------------- birleştirme kuralları ---------------- */
interface KullaniciDoc { users: TestUser[]; stats: Record<string, Stat>; girisler: Record<string, Giris[]>; silinenler: Silinen[] }
const docOku = (v: unknown): KullaniciDoc => {
  const d = (nesne(v) ? v : {}) as Partial<KullaniciDoc>
  return { users: Array.isArray(d.users) ? d.users : [], stats: nesne(d.stats) ? d.stats : {}, girisler: nesne(d.girisler) ? d.girisler : {}, silinenler: Array.isArray(d.silinenler) ? d.silinenler : [] }
}
const sonTarih = (a?: string, b?: string) => (!a ? b : !b ? a : a > b ? a : b)
/** Sayaçlar geri gitmez: alan alan büyük olan. */
function statBirlestir(a?: Stat, b?: Stat): Stat | undefined {
  if (!a) return b
  if (!b) return a
  const out: Stat = { pdfCount: Math.max(a.pdfCount ?? 0, b.pdfCount ?? 0) }
  const l = sonTarih(a.lastPdfAt, b.lastPdfAt); if (l) out.lastPdfAt = l
  if (a.docxCount !== undefined || b.docxCount !== undefined) out.docxCount = Math.max(a.docxCount ?? 0, b.docxCount ?? 0)
  return out
}
export function kullaniciBirlestir(mevcutHam: unknown, yedekHam: unknown, kip: GeriYuklemeKipi): KullaniciDoc {
  const m = docOku(mevcutHam), y = docOku(yedekHam)
  let users: TestUser[], girisler: Record<string, Giris[]>
  if (kip === 'degistir') {
    users = y.users
    girisler = { ...y.girisler }
  } else {
    const silinmis = new Set(m.silinenler.map((s) => s.username))
    const var_ = new Set(m.users.map((u) => u.username))
    users = [...m.users, ...y.users.filter((u) => !var_.has(u.username) && !silinmis.has(u.username))]
    girisler = { ...y.girisler, ...m.girisler }
  }
  const stats: Record<string, Stat> = {}
  for (const ad of new Set([...Object.keys(m.stats), ...Object.keys(y.stats)])) { const s = statBirlestir(m.stats[ad], y.stats[ad]); if (s) stats[ad] = s }
  const adlar = new Set(users.map((u) => u.username))
  const silinenler: Silinen[] = []
  for (const s of [...m.silinenler, ...y.silinenler]) if (!adlar.has(s.username) && !silinenler.some((x) => x.username === s.username)) silinenler.push(s)
  for (const ad of Object.keys(girisler)) if (!adlar.has(ad) && !['admin', 'bilirkisi'].includes(ad)) delete girisler[ad]
  return { users, stats, girisler, silinenler }
}

/** Rapor dizini: kimlikle birleşir, sıra sayacı geri gitmez. Aynı no farklı kimlikle → çakışma sayısı. */
export function raporDiziniBirlestir(mevcutHam: unknown, yedekHam: unknown): { dizin: RaporIndex; cakisan: number } {
  const oku = (v: unknown): RaporIndex => { const d = (nesne(v) ? v : {}) as Partial<RaporIndex>; return { sira: typeof d.sira === 'number' ? d.sira : 0, raporlar: Array.isArray(d.raporlar) ? d.raporlar : [] } }
  const m = oku(mevcutHam), y = oku(yedekHam)
  const byId = new Map<string, RaporKaydi>()
  for (const r of m.raporlar) byId.set(r.id, r)
  for (const r of y.raporlar) {
    const v = byId.get(r.id)
    // Aynı kayıt: mevcut kazanır; yalnız suret sayısı büyük olan alınır (sayaç geri gitmez)
    if (!v) byId.set(r.id, r)
    else if ((r.suretSayisi ?? 0) > (v.suretSayisi ?? 0)) byId.set(r.id, { ...v, suretSayisi: r.suretSayisi, sonSuret: r.sonSuret })
  }
  const raporlar = [...byId.values()].sort((a, b) => b.no - a.no || b.tarih.localeCompare(a.tarih))
  const noSay = new Map<number, number>()
  for (const r of raporlar) noSay.set(r.no, (noSay.get(r.no) ?? 0) + 1)
  const cakisan = [...noSay.values()].filter((n) => n > 1).length
  const enBuyuk = raporlar.reduce((t, r) => Math.max(t, r.no), 0)
  return { dizin: { sira: Math.max(m.sira, y.sira, enBuyuk), raporlar: raporlar.slice(0, DIZIN_SINIRI) }, cakisan }
}

/** Nesne haritası birleşimi: mevcut kazanır. */
const haritaBirlestir = (m: unknown, y: unknown) => ({ ...(nesne(y) ? y : {}), ...(nesne(m) ? m : {}) })
function atamaKutuguBirlestir(m: unknown, y: unknown) {
  type K = { caseId: string; atayan: string; atanan: string; atanmaTarihi: string }
  const liste = (v: unknown) => ((nesne(v) && Array.isArray(v.kayitlar) ? v.kayitlar : []) as K[])
  const anahtar = (x: K) => `${x.caseId}|${x.atayan}|${x.atanan}|${x.atanmaTarihi}`
  const gorulen = new Set<string>(), out: K[] = []
  for (const x of [...liste(m), ...liste(y)]) { const a = anahtar(x); if (!gorulen.has(a)) { gorulen.add(a); out.push(x) } }
  return { kayitlar: out.sort((a, b) => String(b.atanmaTarihi).localeCompare(String(a.atanmaTarihi))).slice(0, 500) }
}

type YazSonucu = 'eklendi' | 'guncellendi' | 'birlestirildi' | 'atlandi'
/** Tek öğeyi kipe göre yazar. */
async function ogeYaz(d: YedekDepolari, kip: GeriYuklemeKipi, depo: DepoAdi, k: string, deger: unknown, say: { cakisanRaporNo: number }): Promise<YazSonucu> {
  const kv = d[depo]
  const mevcut = await kv.get(k)
  const var_ = mevcut !== null && mevcut !== undefined
  const yaz = async (v: unknown, s: YazSonucu) => { await kv.set(k, v); return s }

  if (depo === 'kullanicilar' && k === 'doc') return yaz(kullaniciBirlestir(mevcut, deger, kip), var_ ? 'birlestirildi' : 'eklendi')
  if (depo === 'raporlar') {
    if (/^u\/[^/]+\/index$/.test(k)) {
      const { dizin, cakisan } = raporDiziniBirlestir(mevcut, deger)
      say.cakisanRaporNo += cakisan
      return yaz(dizin, var_ ? 'birlestirildi' : 'eklendi')
    }
    // Dondurulmuş kopyalar değişmez: varsa her iki kipte de dokunulmaz
    if (/^u\/[^/]+\/r\/[^/]+$/.test(k)) return var_ ? 'atlandi' : yaz(deger, 'eklendi')
  }
  if (depo === 'dosyalar') {
    if (k === 'meta/sayac') return 'atlandi' // bitir'de dizinlerden yeniden hesaplanır
    if (kip === 'birlestir' && var_) {
      if (/^u\/[^/]+\/index$/.test(k)) {
        const m = mevcut as { cases?: unknown }, y = deger as { cases?: unknown }
        return yaz({ ...m, cases: haritaBirlestir(m.cases, y.cases) }, 'birlestirildi')
      }
      if (/^u\/[^/]+\/(atamalar|gelenler)$/.test(k)) return yaz(haritaBirlestir(mevcut, deger), 'birlestirildi')
      if (k === 'meta/atamalar') return yaz(atamaKutuguBirlestir(mevcut, deger), 'birlestirildi')
    }
  }
  if (!var_) return yaz(deger, 'eklendi')
  if (kip === 'birlestir') return 'atlandi'
  return yaz(deger, 'guncellendi')
}

/** meta/sayac: her kullanıcının (çöpte olmayan) dosya sayısı, dizinlerden. */
async function sayaciYenidenHesapla(kv: CasesKV, anahtarlar: string[]): Promise<Record<string, number>> {
  const sayac: Record<string, number> = {}
  for (const k of anahtarlar) {
    const m = /^u\/([^/]+)\/index$/.exec(k)
    if (!m) continue
    const idx = (await kv.get(k)) as { cases?: Record<string, { deletedAt?: string }> } | null
    sayac[m[1]] = Object.values(idx?.cases ?? {}).filter((c) => !c?.deletedAt).length
  }
  await kv.set('meta/sayac', sayac)
  return sayac
}

/* ---------------- uç nokta ---------------- */
export async function handleYedek(req: Request, d: YedekDepolari, s: Secrets): Promise<Response> {
  const o = await oturum(req, s).catch(() => null)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  const by = await yonetici(req, s).catch(() => null)
  if (!by) return json({ error: 'Yedekleme yalnız yöneticiye açıktır.' }, 403)
  const q = new URL(req.url).searchParams
  const islem = q.get('islem')

  if (req.method === 'GET' && islem === 'liste') {
    const anahtarlar = {} as Record<DepoAdi, string[]>
    for (const depo of DEPOLAR) {
      const l = await depoAnahtarlari(d, depo)
      if (!l) return json({ error: `"${depo}" deposu listelemeyi desteklemiyor; yedek alınamaz.` }, 501)
      anahtarlar[depo] = l
    }
    if (!d.ekler.list) return json({ error: 'Ek deposu listelemeyi desteklemiyor; yedek alınamaz.' }, 501)
    const ekler = (await d.ekler.list('')).filter(ekAnahtari).sort()
    return json({ olusturma: new Date().toISOString(), olusturan: by, anahtarlar, ekler })
  }

  if (req.method === 'POST' && islem === 'oku') {
    const b = (await req.json().catch(() => null)) as { ogeler?: unknown } | null
    if (!b || !Array.isArray(b.ogeler)) return json({ error: 'ogeler[] gerekli' }, 400)
    const degerler: { depo: DepoAdi; anahtar: string; deger: unknown }[] = []
    let toplam = 0
    for (const og of b.ogeler as { depo?: unknown; anahtar?: unknown }[]) {
      if (!depoMu(og?.depo) || !depoAnahtari(og.depo, og.anahtar)) return json({ error: 'Geçersiz depo / anahtar' }, 400)
      const deger = await d[og.depo].get(og.anahtar)
      const boy = bayt(JSON.stringify(deger ?? null))
      if (degerler.length && toplam + boy > PARCA_BUTCESI) break
      toplam += boy
      degerler.push({ depo: og.depo, anahtar: og.anahtar, deger: deger ?? null })
    }
    return json({ degerler, okunan: degerler.length })
  }

  if (islem === 'ek' && (req.method === 'GET' || req.method === 'PUT')) {
    const anahtar = q.get('anahtar')
    if (!ekAnahtari(anahtar)) return json({ error: 'Geçersiz ek anahtarı' }, 400)
    if (req.method === 'GET') {
      const r = await d.ekler.getBinary(anahtar)
      if (!r) return json({ error: 'Ek bulunamadı' }, 404)
      return new Response(r.data, { status: 200, headers: { 'content-type': 'application/octet-stream', 'content-length': String(r.data.byteLength), 'x-ek-tur': r.metadata.type ?? 'application/octet-stream', 'x-ek-guncelleme': r.metadata.updatedAt ?? '', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } })
    }
    const kip = kipOku(q.get('kip'))
    if (!kip) return json({ error: 'kip "birlestir" ya da "degistir" olmalı' }, 400)
    const data = await req.arrayBuffer().catch(() => null)
    if (!data || data.byteLength === 0) return json({ error: 'Ek gövdesi boş' }, 400)
    if (data.byteLength > EK_DOSYA_SINIRI) return json({ error: `Ek çok büyük (sınır ${EK_DOSYA_SINIRI / 1024 / 1024} MB).` }, 413)
    if (kip === 'birlestir' && (await d.ekler.getBinary(anahtar))) return json({ yazildi: false })
    const tur = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    const guncelleme = req.headers.get('x-ek-guncelleme') ?? ''
    await d.ekler.setBinary(anahtar, data, { type: /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(tur) ? tur.slice(0, 100) : 'application/octet-stream', size: data.byteLength, updatedAt: Number.isNaN(Date.parse(guncelleme)) ? new Date().toISOString() : guncelleme })
    return json({ yazildi: true })
  }

  if (req.method === 'POST' && islem === 'yaz') {
    const b = (await req.json().catch(() => null)) as { kip?: unknown; ogeler?: unknown } | null
    const kip = kipOku(b?.kip)
    if (!kip) return json({ error: 'kip "birlestir" ya da "degistir" olmalı' }, 400)
    if (!Array.isArray(b?.ogeler)) return json({ error: 'ogeler[] gerekli' }, 400)
    const ogeler = b.ogeler as { depo?: unknown; anahtar?: unknown; deger?: unknown }[]
    // Önce tümü denetlenir: tek bozuk öğe varsa hiçbiri yazılmaz
    for (const og of ogeler) {
      if (!depoMu(og?.depo) || !depoAnahtari(og.depo, og.anahtar)) return json({ error: `Geçersiz depo / anahtar: ${String(og?.depo)} › ${String(og?.anahtar).slice(0, 80)}` }, 400)
      const sorun = degerSorunu(og.depo, og.anahtar, og.deger)
      if (sorun || og.deger === null) return json({ error: `${og.depo} › ${og.anahtar}: ${sorun ?? 'boş değer'}` }, 400)
    }
    const sonuc = { eklenen: 0, guncellenen: 0, birlestirilen: 0, atlanan: 0, cakisanRaporNo: 0 }
    for (const og of ogeler) {
      const r = await ogeYaz(d, kip, og.depo as DepoAdi, og.anahtar as string, og.deger, sonuc)
      if (r === 'eklendi') sonuc.eklenen++; else if (r === 'guncellendi') sonuc.guncellenen++; else if (r === 'birlestirildi') sonuc.birlestirilen++; else sonuc.atlanan++
    }
    return json(sonuc)
  }

  if (req.method === 'POST' && islem === 'bitir') {
    const b = (await req.json().catch(() => null)) as { kip?: unknown; anahtarlar?: unknown; ekler?: unknown } | null
    const kip = kipOku(b?.kip)
    if (!kip) return json({ error: 'kip "birlestir" ya da "degistir" olmalı' }, 400)
    let silinen = 0
    if (kip === 'degistir') {
      if (!nesne(b?.anahtarlar)) return json({ error: 'anahtarlar gerekli' }, 400)
      const yedekte = b.anahtarlar as Record<string, unknown>
      for (const depo of DEPOLAR) if (!Array.isArray(yedekte[depo])) return json({ error: `anahtarlar.${depo}[] gerekli` }, 400)
      for (const depo of DEPOLAR) {
        // Rapor kütüğü yalnız büyür: değiştirme kipinde de rapor deposundan silinmez
        if (depo === 'raporlar') continue
        const tut = new Set(yedekte[depo] as string[])
        const l = await depoAnahtarlari(d, depo)
        if (!l) return json({ error: `"${depo}" deposu listelemeyi desteklemiyor; tamamen değiştirme yapılamaz.` }, 501)
        for (const k of l) {
          // meta/sayac aşağıda yeniden hesaplanır; kullanıcı belgesi silinmez (yerleşik hesap girişleri)
          if (tut.has(k) || (depo === 'dosyalar' && k === 'meta/sayac') || (depo === 'kullanicilar' && k === 'doc')) continue
          await sil(d[depo], k); silinen++
        }
      }
      // Yedek ekleri içermiyorsa (ekler: null) mevcut eklere dokunulmaz
      if (Array.isArray(b.ekler) && d.ekler.list) {
        const tut = new Set(b.ekler as string[])
        for (const k of await d.ekler.list('')) if (ekAnahtari(k) && !tut.has(k)) { await d.ekler.delete(k); silinen++ }
      }
    }
    const l = (await depoAnahtarlari(d, 'dosyalar')) ?? []
    const sayac = await sayaciYenidenHesapla(d.dosyalar, l)
    return json({ ok: true, silinen, sayac })
  }

  return json({ error: 'Desteklenmeyen işlem' }, 405)
}

