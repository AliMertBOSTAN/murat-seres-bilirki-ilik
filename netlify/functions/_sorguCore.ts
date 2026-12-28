/**
 * Vatandaş sorgusu: kazanın tarafı, bilirkişinin verdiği kodla dosyanın aşamasını ve son kusur oranlarını görür; bilgi, fotoğraf ve belge gönderir.
 *
 * - Yönetici ayarı yayımlanmadan (settings.vatandasSorgu; aydınlatma metni dolu olmalı) hiçbir kod çalışmaz.
 * - Kod 80 bitlik rastgele değerdir; depoda yalnız özeti durur. Yanlış denemeler IP başına sınırlanır (IP'nin kendisi yazılmaz).
 * - Yanıt izin listesiyle kurulur: kişinin kendi adı dışında ad, plaka, mütalaa ya da başkasının gönderisi hiç yer almaz.
 * - Kod, verildiği andaki ada bağlıdır: dosyada o sıradaki kişi değişirse kod çalışmaz (başkasının adı görünmesin).
 * - Gönderilen dosya, sahibinin ek alanına yazılır (/api/case-files ile açılır) ama bilirkişi kabul edene kadar dosyaya girmez.
 * İçerik loglanmaz.
 *
 * Anahtarlar ('cases' deposu): sorgu/k/<özet> → {sahip, caseId, taraf} · sorgu/d/<kullanıcı>/<dosya> → kodlar ·
 *   sorgu/g/<kullanıcı>/<dosya>/<id> → Gonderi (her biri ayrı anahtar: aynı anda gönderenler birbirini ezmez) · sorgu/deneme
 *
 * Uç nokta /api/sorgu — kod `x-sorgu-kodu` başlığındadır (adres ve sunucu kayıtlarına düşmesin):
 *   GET                          → { acik, aydinlatma }                 herkes
 *   GET  + kod                   → SorguYaniti
 *   POST ?islem=not + kod        { metin }                              → SorguYaniti
 *   POST ?islem=dosya&ad= + kod  ham bayt (JPEG, PNG, WebP, PDF)         → SorguYaniti
 *   GET  ?islem=kodlar&caseId=   → TarafSorguDurumu                      dosyanın bilirkişisi
 *   GET  ?islem=bekleyen         → { [caseId]: bekleyen gönderi sayısı }
 *   POST ?islem=kod-ver | kod-iptal {caseId, taraf} · ?islem=karar {caseId, id, karar: 'alindi' | 'alinmadi'}
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, type Istemci, type Secrets } from './_usersCore.ts'
import { adAlani, casesAnahtar, gecerliId, kaldir, type CaseKayit, type CasesKV } from './_casesCore.ts'
import { ekYolu, type FilesKV } from './_caseFilesCore.ts'
import { asamaAdi, asamaTarihi, dosyaAsamasi } from '../../src/lib/dosyaDurumu.ts'
import { tutanakMi } from '../../src/lib/raporTuru.ts'
import { adEsi, DOSYA_SAYISI, KOD_HARFLERI, KOD_UZUNLUGU, kodDuzelt, kodGecerli, NOT_SAYISI, NOT_SINIRI, SORGU_DOSYA_SINIRI, sorguAcik, sorguAyarBirlestir, sorguKisileri, sorguOranlariOku, type Gonderi, type SorguAyar, type SorguYaniti, type TarafSorguDurumu } from '../../src/lib/sorguOrtak.ts'

export const DENEME_SINIRI = 10, DENEME_SURESI = 15 * 60_000
type Dosya = Record<string, unknown>
type DurumDosyasi = Parameters<typeof dosyaAsamasi>[0]
interface KodSahibi { sahip: string; caseId: string; taraf: string }
interface Kodlar { kodlar: Record<string, { ad: string; ozet: string; tarih: string }> }
/** `kisi`: gönderenin adı (adEsi); aynı sıraya başka biri yazılırsa öncekinin gönderdikleri ona görünmez */
type GonderiKaydi = Gonderi & { kisi: string }
interface Deneme { n: number; ilk: number }

const yol = { kod: (ozet: string) => `sorgu/k/${ozet}`, dosya: (u: string, id: string) => `sorgu/d/${u}/${id}`, gonderi: (u: string, id: string, g = '') => `sorgu/g/${u}/${id}/${g}`, deneme: 'sorgu/deneme' }
const ozetle = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, '0')).join('')
const kodUret = () => Array.from(crypto.getRandomValues(new Uint8Array(KOD_UZUNLUGU)), (b) => KOD_HARFLERI[b % KOD_HARFLERI.length]).join('')
const metinAl = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null)

async function ayarOku(kv: KV): Promise<SorguAyar> {
  const d = (await kv.get('current')) as { settings?: { vatandasSorgu?: unknown }; vatandasSorgu?: unknown } | null
  return sorguAyarBirlestir((d?.settings ?? d)?.vatandasSorgu)
}
async function gonderiler(kv: CasesKV, u: string, caseId: string): Promise<GonderiKaydi[]> {
  const l = kv.list ? await kv.list(yol.gonderi(u, caseId)) : []
  return ((await Promise.all(l.map((k) => kv.get(k)))) as (GonderiKaydi | null)[]).filter((g): g is GonderiKaydi => !!g).sort((a, b) => a.tarih.localeCompare(b.tarih))
}
async function dosyaOku(kv: CasesKV, u: string, caseId: string): Promise<Dosya | null> {
  const r = (await kv.get(casesAnahtar.dosya(u, caseId))) as CaseKayit | null
  return r && !r.deletedAt ? r.case : null
}
/** Kalıcı silinen dosyanın kodları ve gönderileri */
export async function sorguTemizle(kv: CasesKV, u: string, caseId: string, files?: FilesKV): Promise<void> {
  const d = (await kv.get(yol.dosya(u, caseId))) as Kodlar | null
  for (const k of Object.values(d?.kodlar ?? {})) await kaldir(kv, yol.kod(k.ozet))
  for (const g of await gonderiler(kv, u, caseId)) { if (files && g.tur === 'dosya') await files.delete(ekYolu(u, caseId, g.id)); await kaldir(kv, yol.gonderi(u, caseId, g.id)) }
  if (d) await kaldir(kv, yol.dosya(u, caseId))
}

/** Dosya türü adına ya da başlığa göre değil, içeriğin ilk baytlarına göre belirlenir */
export function icerikTuru(b: Uint8Array): string | null {
  const bas = (...x: number[]) => x.every((v, i) => b[i] === v), yazi = (i: number, s: string) => [...s].every((h, j) => b[i + j] === h.charCodeAt(0))
  if (bas(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (bas(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (yazi(0, 'RIFF') && yazi(8, 'WEBP')) return 'image/webp'
  return yazi(0, '%PDF-') ? 'application/pdf' : null
}

/* ---------------- yanlış kod denemeleri ---------------- */
const denemeler = async (kv: CasesKV) => ((await kv.get(yol.deneme)) as Record<string, Deneme> | null) ?? {}
const gecerliDeneme = (d: Deneme | undefined, simdi: number) => !!d && simdi - d.ilk < DENEME_SURESI
async function yanlisDeneme(kv: CasesKV, ip: string) {
  const simdi = Date.now(), d = Object.fromEntries(Object.entries(await denemeler(kv)).filter(([, x]) => gecerliDeneme(x, simdi)).slice(-2000))
  d[ip] = { n: (d[ip]?.n ?? 0) + 1, ilk: d[ip]?.ilk ?? simdi }
  await kv.set(yol.deneme, d)
}

const KAPALI = () => json({ error: 'Kaza sorgulama hizmeti şu anda kapalı.', kod: 'kapali' }, 403)

export async function handleSorgu(req: Request, kv: CasesKV, files: FilesKV, ayarKv: KV, s: Secrets, usersKv?: KV, ist: Istemci = {}): Promise<Response> {
  const q = new URL(req.url).searchParams, islem = q.get('islem'), ayar = await ayarOku(ayarKv), acik = sorguAcik(ayar)
  const kod = req.headers.get('x-sorgu-kodu')
  if (kod === null) {
    if (req.method === 'GET' && !islem) return json({ acik, aydinlatma: acik ? ayar.aydinlatma : '' })
    return bilirkisi(req, q, islem, acik, kv, files, s, usersKv)
  }
  if (!acik) return KAPALI()

  const ip = ist.ip ? (await ozetle(`${s.user ?? ''}|${ist.ip}`)).slice(0, 24) : null
  if (ip) { const d = (await denemeler(kv))[ip]; if (gecerliDeneme(d, Date.now()) && d.n >= DENEME_SINIRI) return json({ error: 'Çok sayıda yanlış kod denendi. 15 dakika sonra yeniden deneyin.', kod: 'deneme' }, 429) }
  const temiz = kodDuzelt(kod), sahibi = kodGecerli(temiz) ? ((await kv.get(yol.kod(await ozetle(temiz)))) as KodSahibi | null) : null
  const u = sahibi ? adAlani(sahibi.sahip) : '', c = sahibi ? await dosyaOku(kv, u, sahibi.caseId) : null
  if (!sahibi || !c || tutanakMi(c as unknown as DurumDosyasi)) {
    if (!sahibi && ip) await yanlisDeneme(kv, ip)
    return json({ error: 'Bu kodla kayıt bulunamadı. Kodu kontrol edin; sorun sürerse kodu veren bilirkişiye başvurun.', kod: 'yok' }, 404)
  }
  const { caseId, taraf } = sahibi, verilen = ((await kv.get(yol.dosya(u, caseId))) as Kodlar | null)?.kodlar[taraf]
  const kisi = sorguKisileri(c).find((k) => k.key === taraf)
  if (!verilen || !kisi?.ad || adEsi(kisi.ad) !== adEsi(verilen.ad)) return json({ error: 'Bu kodun yenilenmesi gerekiyor. Kodu veren bilirkişiden yeni kod isteyin.', kod: 'yenile' }, 409)

  const kim = adEsi(kisi.ad), asama = dosyaAsamasi(c as unknown as DurumDosyasi), raporHazir = asama.asama === 'hazir' || asama.asama === 'mahkemede'
  let kendi = (await gonderiler(kv, u, caseId)).filter((g) => g.taraf === taraf && g.kisi === kim)
  const kalan = () => ({ not: Math.max(0, NOT_SAYISI - kendi.filter((g) => g.tur === 'not').length), dosya: Math.max(0, DOSYA_SAYISI - kendi.filter((g) => g.tur === 'dosya').length) })
  const yanit = () => {
    const o = raporHazir ? sorguOranlariOku(c.sorguOranlari) : null, kaza = (c.kazaYeri ?? {}) as Dosya, d = (c.dosya ?? {}) as Dosya
    return json({
      kisi: { ad: kisi.ad, etiket: kisi.etiket }, kaza: { tarih: metinAl(kaza.tarih), il: metinAl(d.il), ilce: metinAl(d.ilce) },
      asama: { ad: asamaAdi(c as unknown as DurumDosyasi, asama.asama), tarih: asama.tarih ?? asamaTarihi(c as unknown as DurumDosyasi, asama.asama) ?? null },
      oranlar: o && { tarih: o.tarih, taraflar: o.taraflar.map((t) => ({ etiket: t.etiket, oran: t.oran, siz: t.key === taraf && adEsi(t.ad) === kim })) },
      raporHazir, eklemeAcik: !raporHazir, kalan: kalan(),
      gonderiler: kendi.map((g) => ({ tarih: g.tarih, tur: g.tur, ...(g.metin ? { metin: g.metin } : {}), ...(g.ad ? { ad: g.ad } : {}) })),
    } satisfies SorguYaniti)
  }
  if (req.method === 'GET' && !islem) return yanit()
  if (req.method !== 'POST' || (islem !== 'not' && islem !== 'dosya')) return json({ error: 'Desteklenmeyen yöntem' }, 405)
  if (raporHazir) return json({ error: 'Rapor tamamlandığı için artık bilgi ya da belge eklenemez.', kod: 'ekleme-kapali' }, 409)
  if (kalan()[islem] === 0) return json({ error: islem === 'not' ? `En çok ${NOT_SAYISI} açıklama gönderilebilir.` : `En çok ${DOSYA_SAYISI} dosya gönderilebilir.`, kod: 'sinir' }, 409)

  const simdi = Date.now(), id = `t${simdi.toString(36)}-${kodUret().slice(0, 8).toLowerCase()}`
  let g: GonderiKaydi = { id, taraf, etiket: kisi.etiket, kisi: kim, tarih: new Date(simdi).toISOString(), tur: islem, durum: 'bekliyor' }
  if (islem === 'not') {
    const b = (await req.json().catch(() => null)) as { metin?: unknown } | null, metin = typeof b?.metin === 'string' ? b.metin.trim() : ''
    if (!metin || metin.length > NOT_SINIRI) return json({ error: metin ? `Açıklama en çok ${NOT_SINIRI} karakter olabilir.` : 'Açıklama boş.' }, 400)
    g = { ...g, metin }
  } else {
    const buyuk = () => json({ error: `Dosya çok büyük (sınır ${SORGU_DOSYA_SINIRI / 1024 / 1024} MB).`, kod: 'buyuk' }, 413)
    if (Number(req.headers.get('content-length')) > SORGU_DOSYA_SINIRI) return buyuk()
    const veri = await req.arrayBuffer().catch(() => null)
    if (!veri?.byteLength) return json({ error: 'Dosya okunamadı.' }, 400)
    if (veri.byteLength > SORGU_DOSYA_SINIRI) return buyuk()
    const type = icerikTuru(new Uint8Array(veri))
    if (!type) return json({ error: 'Yalnız fotoğraf (JPEG, PNG, WebP) ve PDF gönderilebilir.', kod: 'tur' }, 415)
    // eslint-disable-next-line no-control-regex
    const ad = (q.get('ad') ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069/\\]/g, ' ').trim().slice(-100) || 'dosya'
    await files.setBinary(ekYolu(u, caseId, id), veri, { type, size: veri.byteLength, updatedAt: g.tarih })
    g = { ...g, ad, type, size: veri.byteLength }
  }
  await kv.set(yol.gonderi(u, caseId, id), g)
  kendi = [...kendi, g]
  return yanit()
}

/** Dosyanın bilirkişisi: kod verir, iptal eder, gelenleri dosyaya alır ya da almaz */
async function bilirkisi(req: Request, q: URLSearchParams, islem: string | null, acik: boolean, kv: CasesKV, files: FilesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  if (o.role !== 'admin' && (o.rol === 'veri-girisi' || o.rol === 'personel')) return json({ error: 'Sorgu kodunu dosyanın bilirkişisi verir.' }, 403)
  const u = adAlani(o.username)

  if (req.method === 'GET' && islem === 'bekleyen') {
    const say: Record<string, number> = {}, on = `sorgu/g/${u}/`
    const idler = new Set((kv.list ? await kv.list(on) : []).map((k) => k.slice(on.length).split('/')[0]))
    for (const id of idler) {
      // Çöp kutusu süresi dolup silinen dosyadan kalanlar
      if (!(await kv.get(casesAnahtar.dosya(u, id)))) { await sorguTemizle(kv, u, id, files); continue }
      const n = (await gonderiler(kv, u, id)).filter((g) => g.durum === 'bekliyor').length
      if (n) say[id] = n
    }
    return json(say)
  }
  const b = req.method === 'POST' ? ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown> : null
  const caseId = b ? b.caseId : q.get('caseId')
  if (!gecerliId(caseId)) return json({ error: 'Geçersiz dosya kimliği' }, 400)
  const c = await dosyaOku(kv, u, caseId)
  if (!c) return json({ error: 'Dosya henüz sunucuda değil. Eşitlenince yeniden deneyin.', kod: 'dosya-yok' }, 404)
  const kayit = ((await kv.get(yol.dosya(u, caseId))) as Kodlar | null) ?? { kodlar: {} }
  const durum = async (): Promise<TarafSorguDurumu> => ({
    acik,
    kisiler: sorguKisileri(c).map((k) => { const v = kayit.kodlar[k.key]; return { ...k, kod: v ? { tarih: v.tarih, degisti: adEsi(v.ad) !== adEsi(k.ad) } : null } }),
    gonderiler: (await gonderiler(kv, u, caseId)).map(({ kisi: _k, ...g }) => g),
  })
  if (req.method === 'GET' && islem === 'kodlar') return json(await durum())

  if (b && islem === 'karar') {
    const k = gecerliId(b.id) ? yol.gonderi(u, caseId, b.id) : null, g = k ? ((await kv.get(k)) as GonderiKaydi | null) : null
    if (!k || !g || (b.karar !== 'alindi' && b.karar !== 'alinmadi')) return json({ error: 'Gönderi bulunamadı' }, 404)
    await kv.set(k, { ...g, durum: b.karar })
    return json(await durum())
  }
  if (b && (islem === 'kod-ver' || islem === 'kod-iptal')) {
    const kisi = sorguKisileri(c).find((k) => k.key === b.taraf), eski = typeof b.taraf === 'string' && Object.hasOwn(kayit.kodlar, b.taraf) ? kayit.kodlar[b.taraf] : undefined
    let kod: string | null = null
    if (islem === 'kod-ver') {
      if (!acik) return KAPALI()
      if (tutanakMi(c as unknown as DurumDosyasi)) return json({ error: 'Kaza tutanağı için sorgu kodu verilmez.' }, 400)
      if (!kisi?.ad) return json({ error: 'Önce bu kişinin adını Veri Girişi sayfasında yazın.', kod: 'ad-yok' }, 400)
      kod = kodUret()
      const ozet = await ozetle(kod)
      kayit.kodlar[kisi.key] = { ad: kisi.ad, ozet, tarih: new Date().toISOString() }
      await kv.set(yol.kod(ozet), { sahip: o.username, caseId, taraf: kisi.key } satisfies KodSahibi)
    } else if (eski) delete kayit.kodlar[b.taraf as string]
    if (eski) await kaldir(kv, yol.kod(eski.ozet))
    await kv.set(yol.dosya(u, caseId), kayit)
    return json({ ...(await durum()), ...(kod ? { kod } : {}) })
  }
  return json({ error: 'Desteklenmeyen yöntem' }, 405)
}
