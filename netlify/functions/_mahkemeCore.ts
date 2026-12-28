/**
 * Hakim / hakime ekranı: bir mahkemeye bağlı hesap (rol 'hakim'), yalnız o mahkemeye sunulan raporları okur.
 *
 * - Dosya, bilirkişi aşamayı "Mahkemede" yapınca görünür (lib/dosyaDurumu › sonSunus). Sunuş geri alınırsa listeden kalkar; ek rapor
 *   hazırlanırken önceki rapor görünmeye devam eder.
 * - Görünen, canlı dosya değil raporlar kütüğündeki DONDURULMUŞ kopyadır (_raporlarCore.ts): sunuştan önce alınan son çıktı. Sunuştan
 *   sonraki değişiklikler ve yeni çıktılar, dosya yeniden sunulmadıkça görünmez. Çıktının mahkemesi hesabınkiyle aynı olmalıdır.
 * - Kopyadan atama notu, aşama geçmişi ve rapora girmeyen ekler çıkarılır. Yalnız rapordaki ekler indirilebilir.
 * - Yetki her istekte kullanıcı deposundaki güncel rol ve mahkemeye göre verilir.
 *
 * Anahtar ('cases' deposu): mahkeme/<mahkeme>/<kullanıcı>/<dosyaId> → Sunus. Dizin yalnız ipucudur: dosya duruyorsa mahkeme ve aşama
 * her okumada dosyanın kendisinden doğrulanır; dosya silinmişse dizindeki son durum geçerlidir (mahkeme raporu teslim almıştır).
 *
 * Uç nokta /api/mahkeme:
 *   GET                                     → { mahkeme, dosyalar: MahkemeDosyasi[] }      hakim
 *   GET  ?sahip=&caseId=                    → { dosya, kayit, case }                       hakim
 *   GET  ?sahip=&caseId=&ek=                → ek içeriği (ikili)                           hakim
 *   POST ?islem=suret&sahip=&caseId=        → SURET izni (hak düşmez, sayılır)             hakim
 *   POST ?islem=ek-rapor {sahip, caseId, gerekce} → dosyanın aşaması "Ek rapor bekleniyor"  hakim
 *   GET  ?islem=durum&caseId=               → SunusDurumu (hakim bu raporu görüyor mu)     dosyanın sahibi
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, hesapEngeli, type Secrets, type TestUser } from './_usersCore.ts'
import { adAlani, casesAnahtar, gecerliId, indexOku, kaldir, ozetYap, sayacGuncelle, yeniZaman, type CaseKayit, type CasesKV } from './_casesCore.ts'
import { ekYaniti, type FilesKV } from './_caseFilesCore.ts'
import { metinTemizle, raporAnahtar, raporIndexOku, suretVer, type RaporKaydi, type RaporKopyasi } from './_raporlarCore.ts'
import { sonSunus, type Asama, type Surec, type SurecKaydi } from '../../src/lib/dosyaDurumu.ts'
import { bagAdi, mahkemeBelli, mahkemeEsi, mahkemeTamAdi } from '../../src/lib/mahkemeAdi.ts'
import { rapordaMi } from '../../src/lib/ekTuru.ts'

export const GEREKCE_SINIRI = 2000
type Dosya = Record<string, unknown>
/** Dizin kaydı. `alindi`: sunuşun sunucuya ulaştığı an (cihaz saati yanlış olsa da hangi çıktının önce alındığı bilinsin) */
interface Sunus { sahip: string; caseId: string; mahkeme: string; baslik: string | null; dosyaNo: string | null; tarih: string; alindi: string; asama: Asama; ekRapor?: SurecKaydi }
export interface MahkemeDosyasi {
  sahip: string; caseId: string; baslik: string | null; dosyaNo: string | null; sunulma: string
  /** 'hazirlaniyor': ek rapor istendi, bilirkişi çalışıyor */
  asama: 'mahkemede' | 'ek-rapor' | 'hazirlaniyor'
  ekRapor: { tarih: string; gerekce: string | null } | null
  /** Sunulan raporun kütük kaydı; null: bu sunuş için uygun çıktı yok */
  rapor: Pick<RaporKaydi, 'id' | 'no' | 'tarih' | 'suretSayisi'> | null
}
export interface SunusDurumu {
  sunuldu: boolean; mahkeme: string | null; rapor: { no: number; tarih: string } | null
  /** Hakimin görmesine engel: mahkemenin ili / adı boş · bu mahkeme adıyla alınmış çıktı yok · bu mahkemeye bağlı etkin hesap yok */
  eksik: 'mahkeme' | 'rapor' | 'hesap' | null
  surec: Surec | null
}

const asciiAd = (ad: string) => mahkemeEsi(ad).toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90)
const onEk = (mahkeme: string) => `mahkeme/${asciiAd(mahkeme)}/`
const anahtar = (s: Pick<Sunus, 'mahkeme' | 'sahip' | 'caseId'>) => `${onEk(s.mahkeme)}${adAlani(s.sahip)}/${s.caseId}`

function sunusOku(sahip: string, c: Dosya | null): Omit<Sunus, 'alindi'> | null {
  const s = c && mahkemeBelli(c.dosya as object) ? sonSunus(c as unknown as Parameters<typeof sonSunus>[0]) : null
  if (!c || !s) return null
  return { sahip, caseId: c.id as string, mahkeme: mahkemeEsi(mahkemeTamAdi(c.dosya as object)), baslik: metinTemizle(c.title), dosyaNo: metinTemizle((c.dosya as Dosya).dosyaNo), ...s }
}

/** Dosya kaydedilince (/api/cases PUT) mahkeme dizinini günceller; hata kaydı engellemez, sonraki kayıtta yeniden denenir */
export async function sunusuIsle(kv: CasesKV, username: string, onceki: Dosya | null, c: Dosya): Promise<void> {
  try {
    const eski = sunusOku(username, onceki), yeni = sunusOku(username, c)
    if (eski && (!yeni || anahtar(eski) !== anahtar(yeni))) await kaldir(kv, anahtar(eski))
    if (!yeni) return
    const var_ = (await kv.get(anahtar(yeni))) as Sunus | null
    const kayit: Sunus = { ...yeni, alindi: var_?.tarih === yeni.tarih ? var_.alindi : new Date().toISOString() }
    if (JSON.stringify(var_) !== JSON.stringify(kayit)) await kv.set(anahtar(yeni), kayit)
  } catch { /* yukarıda */ }
}

/** Dizin kaydını dosyanın bugünkü hâliyle doğrular; dosya başka mahkemeye geçmiş ya da sunuş geri alınmışsa null */
async function dogrula(kv: CasesKV, kayit: Sunus | null, mahkeme: string): Promise<Sunus | null> {
  if (!kayit || kayit.mahkeme !== mahkeme) return null
  const d = (await kv.get(casesAnahtar.dosya(adAlani(kayit.sahip), kayit.caseId))) as CaseKayit | null
  if (!d || d.deletedAt) return kayit
  const s = sunusOku(kayit.sahip, d.case)
  return s && s.mahkeme === mahkeme ? { ...s, alindi: s.tarih === kayit.tarih ? kayit.alindi : s.tarih } : null
}

/** Sunulan rapor: sunuştan önceki son çıktı, yoksa sonraki ilk çıktı (önce "Mahkemede" deyip sonra yazdıranlar için) */
export function sunulanRapor(raporlar: RaporKaydi[], s: Pick<Sunus, 'caseId' | 'mahkeme' | 'alindi'>): RaporKaydi | null {
  const uygun = raporlar.filter((r) => r.kopya && r.caseId === s.caseId && mahkemeEsi(r.mahkeme) === s.mahkeme).sort((a, b) => a.tarih.localeCompare(b.tarih))
  return uygun.findLast((r) => r.tarih <= s.alindi) ?? uygun[0] ?? null
}
const raporBul = async (raporKv: CasesKV, s: Sunus) => sunulanRapor((await raporIndexOku(raporKv, adAlani(s.sahip))).raporlar, s)

function satir(s: Sunus, r: RaporKaydi | null): MahkemeDosyasi {
  return {
    sahip: s.sahip, caseId: s.caseId, baslik: r?.dosyaAdi ?? s.baslik, dosyaNo: r?.dosyaNo ?? s.dosyaNo, sunulma: s.tarih,
    asama: s.asama === 'mahkemede' || s.asama === 'ek-rapor' ? s.asama : 'hazirlaniyor',
    ekRapor: s.ekRapor ? { tarih: s.ekRapor.tarih, gerekce: s.ekRapor.not ?? null } : null,
    rapor: r ? { id: r.id, no: r.no, tarih: r.tarih, ...(r.suretSayisi ? { suretSayisi: r.suretSayisi } : {}) } : null,
  }
}

type Ek = { id: string; name: string; type: string; raporaEkle?: boolean }
/** Hakime giden kopya: rapora girmeyen ekler, atama notu ve aşama geçmişi çıkarılır (dizgiyi etkilemezler) */
export function hakimKopyasi(ham: unknown): Dosya {
  const c = JSON.parse(JSON.stringify(ham)) as Dosya
  delete c.atama; delete c.surec; delete c.sorguOranlari
  const bolumler = (c.rapor as { bolumler?: Record<string, boolean> } | undefined)?.bolumler ?? {}
  const suz = (l: unknown) => (Array.isArray(l) && bolumler.ekler !== false ? (l as Ek[]).filter((e) => e && rapordaMi(e)) : [])
  if (c.ekler) c.ekler = suz(c.ekler)
  const haric = new Set((c.rapor as { haricKartlar?: string[] } | undefined)?.haricKartlar ?? [])
  if (Array.isArray(c.factorEntries)) for (const e of c.factorEntries as { factorId?: string; entityIndex?: number | null; ekler?: unknown }[]) {
    if (e?.ekler) e.ekler = haric.has(`${e.factorId}#${e.entityIndex ?? 0}`) ? [] : suz(e.ekler)
  }
  if (bolumler.kroki !== true) delete c.kroki
  return c
}
function kopyaEkleri(c: Dosya): Set<string> {
  const kroki = (c.kroki as { dosya?: Ek } | undefined)?.dosya
  return new Set([...((c.ekler as Ek[] | undefined) ?? []), ...(kroki ? [kroki] : []), ...((c.factorEntries as { ekler?: Ek[] }[] | undefined) ?? []).flatMap((e) => e.ekler ?? [])].map((e) => e.id))
}

const bulunamadi = () => json({ error: 'Dosya bulunamadı ya da mahkemenize sunulmamış.' }, 404)

export async function handleMahkeme(req: Request, kv: CasesKV, files: FilesKV, raporKv: CasesKV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv, { hakim: true })
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  const q = new URL(req.url).searchParams, islem = q.get('islem')

  if (req.method === 'GET' && islem === 'durum' && o.rol !== 'hakim') return durum(q.get('caseId'), o.username, kv, raporKv, usersKv)
  if (o.rol !== 'hakim' || !o.mahkeme) return json({ error: 'Bu sayfa yalnız hakim / hakime hesabına açıktır.' }, 403)
  const mahkeme = mahkemeEsi(o.mahkeme)

  if (req.method === 'GET' && !islem && !q.has('caseId')) {
    const anahtarlar = kv.list ? await kv.list(onEk(mahkeme)) : []
    const sunuslar = (await Promise.all(anahtarlar.map(async (a) => dogrula(kv, (await kv.get(a)) as Sunus | null, mahkeme)))).filter((x): x is Sunus => !!x)
    const dizinler = new Map(await Promise.all([...new Set(sunuslar.map((x) => x.sahip))].map(async (u) => [u, (await raporIndexOku(raporKv, adAlani(u))).raporlar] as const)))
    const dosyalar = sunuslar.map((x) => satir(x, sunulanRapor(dizinler.get(x.sahip) ?? [], x))).sort((a, b) => b.sunulma.localeCompare(a.sunulma))
    return json({ mahkeme: o.mahkeme, dosyalar })
  }

  const govde = req.method === 'POST' && islem === 'ek-rapor' ? ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown> : null
  const sahip = govde ? govde.sahip : q.get('sahip'), caseId = govde ? govde.caseId : q.get('caseId')
  if (typeof sahip !== 'string' || !sahip || sahip.length > 64 || !gecerliId(caseId)) return json({ error: 'Geçersiz dosya kimliği' }, 400)
  const sunus = await dogrula(kv, (await kv.get(anahtar({ mahkeme, sahip, caseId }))) as Sunus | null, mahkeme)
  if (!sunus) return bulunamadi()

  if (govde) {
    const gerekce = typeof govde.gerekce === 'string' ? govde.gerekce.trim().slice(0, GEREKCE_SINIRI) : ''
    if (!gerekce) return json({ error: 'Ek raporda neyin incelenmesini istediğinizi yazın.' }, 400)
    if (sunus.asama !== 'mahkemede') return json({ error: 'Bu dosya için ek rapor zaten istendi; bilirkişi yeni raporu sununca yeniden isteyebilirsiniz.' }, 409)
    const u = adAlani(sahip), yol = casesAnahtar.dosya(u, caseId), kayit = (await kv.get(yol)) as CaseKayit | null
    if (!kayit || kayit.deletedAt) return json({ error: 'Bilirkişi bu dosyayı sistemden silmiş; ek rapor isteği iletilemez.' }, 409)
    const gecmis = (kayit.case.surec as Surec).gecmis
    // Geçmiş tarihe göre sıralanır: cihaz saati ileri olan bir kayıt isteğin önüne geçmesin
    const tarih = new Date(Math.max(Date.now(), Date.parse(gecmis.at(-1)!.tarih) + 1)).toISOString()
    const yeni = { ...kayit.case, surec: { gecmis: [...gecmis, { asama: 'ek-rapor', tarih, kim: o.username, not: gerekce }] } satisfies Surec }
    const size = new TextEncoder().encode(JSON.stringify(yeni)).length, updatedAt = yeniZaman(kayit.updatedAt)
    await kv.set(yol, { case: yeni, updatedAt, size, asamaOncesi: kayit.asamaOncesi ?? kayit.updatedAt } satisfies CaseKayit)
    const idx = await indexOku(kv, u)
    idx.cases[caseId] = ozetYap(yeni, updatedAt, size)
    await kv.set(casesAnahtar.index(u), idx)
    await sayacGuncelle(kv, u, idx)
    await sunusuIsle(kv, sahip, kayit.case, yeni)
    const son = await dogrula(kv, { ...sunus, ...sunusOku(sahip, yeni)! }, mahkeme)
    return json({ ok: true, dosya: satir(son!, await raporBul(raporKv, son!)) })
  }

  const rapor = await raporBul(raporKv, sunus)
  if (!rapor) return json({ error: 'Bu dosya için sunulmuş rapor çıktısı yok.', kod: 'rapor-yok' }, 404)
  if (req.method === 'POST' && islem === 'suret') return suretVer(raporKv, adAlani(sahip), rapor.id)
  if (req.method !== 'GET' || islem) return json({ error: 'Desteklenmeyen yöntem' }, 405)
  const kopya = (await raporKv.get(raporAnahtar.kopya(adAlani(sahip), rapor.id))) as RaporKopyasi | null
  if (!kopya) return json({ error: 'Bu dosya için sunulmuş rapor çıktısı yok.', kod: 'rapor-yok' }, 404)
  const c = hakimKopyasi(kopya.case)
  const ek = q.get('ek')
  if (ek === null) return json({ dosya: satir(sunus, rapor), kayit: kopya.kayit, case: c })
  if (!gecerliId(ek) || !kopyaEkleri(c).has(ek)) return json({ error: 'Ek bulunamadı' }, 404)
  return ekYaniti(files, adAlani(sahip), caseId, ek)
}

/** Dosyanın sahibine: sunulan rapor hakime görünüyor mu, ek rapor istendi mi */
async function durum(caseId: string | null, username: string, kv: CasesKV, raporKv: CasesKV, usersKv?: KV): Promise<Response> {
  if (!gecerliId(caseId)) return json({ error: 'Geçersiz dosya kimliği' }, 400)
  const kayit = (await kv.get(casesAnahtar.dosya(adAlani(username), caseId))) as CaseKayit | null
  if (!kayit || kayit.deletedAt) return json({ error: 'Dosya bulunamadı' }, 404)
  const c = kayit.case, surec = (c.surec as Surec | undefined) ?? null
  const mahkeme = mahkemeEsi(mahkemeTamAdi(c.dosya as object)) || null
  if (!c.dosya || !sonSunus(c as unknown as Parameters<typeof sonSunus>[0])) return json({ sunuldu: false, mahkeme, rapor: null, eksik: null, surec } satisfies SunusDurumu)
  const s = sunusOku(username, c)
  if (!s) return json({ sunuldu: true, mahkeme, rapor: null, eksik: 'mahkeme', surec } satisfies SunusDurumu)
  const dizin = (await kv.get(anahtar(s))) as Sunus | null
  const r = await raporBul(raporKv, { ...s, alindi: dizin?.tarih === s.tarih ? dizin.alindi : new Date().toISOString() })
  const users = ((await usersKv?.get('doc')) as { users?: TestUser[] } | null)?.users ?? []
  const hesap = users.some((u) => u.rol === 'hakim' && !hesapEngeli(u) && mahkemeEsi(bagAdi(u.mahkeme)) === s.mahkeme)
  return json({ sunuldu: true, mahkeme, rapor: r ? { no: r.no, tarih: r.tarih } : null, eksik: !r ? 'rapor' : hesap ? null : 'hesap', surec } satisfies SunusDurumu)
}
