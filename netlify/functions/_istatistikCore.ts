/**
 * Sistem istatistiği deposu: sisteme kaydedilen HER rapor ve tutanağın anonim kaydı ('cases' deposu, `ist/<dosyaId>`).
 *
 * Kayıt ne zaman yazılır:
 *   - dosya sunucuya her kaydedildiğinde (/api/cases PUT) ve çıktı alındığında (/api/usage, dondurulmuş kopyadan),
 *   - istatistik istendiğinde kaydı eksik ya da eski sürüm kalmış dosyalar ve çıktılar taranarak (bu özellikten önceki dosyalar,
 *     yedekten dönenler, yazılamamış kayıtlar).
 * Anahtar dosya kimliğidir: yeniden kaydetme ve bilirkişiye atama kazayı ikinci kez saydırmaz. Dosya silinse de anonim kayıt kalır;
 * deneme kayıtlarını yönetici istatistikten çıkarabilir (`haric`), dosya yeniden kaydedilse de dışarıda kalır.
 *
 * Kayıtta kişisel veri yoktur (lib/sistemIstatistigi). Kullanıcılara yalnız toplamlar döner; elle yazılmış değerler adıyla verilmez.
 * Bütün veriler 'cases' deposunda olduğundan yönetici yedeğine kendiliğinden girer.
 *
 * Uç nokta /api/istatistik (oturum açmış herkes):
 *   GET ?il=&ilce=&mahalle=&haric=<açık dosya> → IstatistikYaniti
 *   GET ?islem=kayitlar (yönetici)             → { kayitlar: YoneticiSatiri[] }
 *   POST ?islem=haric { id, haric } (yönetici) → kaydı istatistikten çıkarır / geri alır
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, handleUsage, type Secrets } from './_usersCore.ts'
import { gecerliId, type CasesKV } from './_casesCore.ts'
import { eklenenSay, etiketleyici, istatistikKaydi, KAYIT_SURUMU, konumda, konumSayilari, ORNEK_DOSYA_ID, ozetle, type IstatistikYaniti, type IstKaydi, type SozlukAyari } from '../../src/lib/sistemIstatistigi.ts'

/** `bos`: dosyada henüz kaza bilgisi yok (sayılmaz; yeniden taranmasın diye işaretlenir) */
type Saklanan = Partial<IstKaydi> & { v: number; bos?: true; haric?: true; guncelleme: string }
export interface YoneticiSatiri { id: string; tur: 'rapor' | 'tutanak'; yer: string; ozet: string; guncelleme: string; haric: boolean }

const ONEK = 'ist/'
/** Bir istekte en çok bu kadar eski dosya işlenir (işlev süresi); kalanı sonraki istekler tamamlar */
export const TARAMA_SINIRI = 60

async function sirala<T, R>(l: T[], ayni: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []
  for (let i = 0; i < l.length; i += ayni) out.push(...(await Promise.all(l.slice(i, i + ayni).map(f))))
  return out
}

/** Dosyanın istatistik kaydını yazar (değişmediyse dokunmaz). */
export async function istatistigeYaz(kv: CasesKV, id: string, dosya: unknown): Promise<Saklanan | null> {
  if (!gecerliId(id) || id === ORNEK_DOSYA_ID) return null
  const onceki = (await kv.get(ONEK + id)) as Saklanan | null
  const k = istatistikKaydi(dosya)
  const icerik = { ...(k ?? { v: KAYIT_SURUMU, bos: true as const }), ...(onceki?.haric ? { haric: true as const } : {}) }
  if (onceki) {
    const { guncelleme: _, ...eski } = onceki
    if (JSON.stringify(eski) === JSON.stringify(icerik)) return onceki
  }
  const yeni: Saklanan = { ...icerik, guncelleme: new Date().toISOString() }
  await kv.set(ONEK + id, yeni)
  return yeni
}
/** Kaydetme ve çıktı akışları istatistik yüzünden başarısız olmaz; yazılamayan kayıt sonraki taramada tamamlanır. */
export async function istatistigeYazSessiz(kv: CasesKV, id: string, dosya: unknown): Promise<void> {
  try { await istatistigeYaz(kv, id, dosya) } catch { /* tarama tamamlar */ }
}

/** /api/usage: çıktı verildiyse dondurulmuş kopya da istatistiğe işlenir (dosyası sunucuda olmayan kaza da sayılsın). */
export async function handleUsageIstatistikli(req: Request, usersKv: KV, s: Secrets, raporKv: CasesKV, casesKv: CasesKV): Promise<Response> {
  const kopya = req.clone()
  const r = await handleUsage(req, usersKv, s, raporKv)
  if (r.status !== 200) return r
  const b = (await kopya.json().catch(() => null)) as { caseId?: unknown; snapshot?: { id?: unknown } } | null
  const id = gecerliId(b?.caseId) ? b.caseId : b?.snapshot?.id
  if (b?.snapshot && gecerliId(id)) await istatistigeYazSessiz(casesKv, id, b.snapshot)
  return r
}

async function kayitlariOku(kv: CasesKV): Promise<Map<string, Saklanan>> {
  const anahtarlar = (await kv.list?.(ONEK)) ?? []
  const l = await sirala(anahtarlar, 40, async (a) => [a.slice(ONEK.length), (await kv.get(a)) as Saklanan | null] as const)
  return new Map(l.filter((x): x is [string, Saklanan] => !!x[1]))
}

/** Kaydı eksik ya da eski sürüm olan dosya ve rapor kopyalarını işler; işlenmeyen sayısını döner. */
async function eksikleriTamamla(kv: CasesKV, raporKv: CasesKV, kayitlar: Map<string, Saklanan>): Promise<number> {
  const guncel = (id: string) => id === ORNEK_DOSYA_ID || (kayitlar.get(id)?.v ?? 0) >= KAYIT_SURUMU
  const isler = new Map<string, () => Promise<unknown>>()
  for (const a of (await kv.list?.('u/')) ?? []) {
    const id = /^u\/[^/]+\/c\/([^/]+)$/.exec(a)?.[1]
    if (id && gecerliId(id) && !guncel(id)) isler.set(id, async () => ((await kv.get(a)) as { case?: unknown } | null)?.case)
  }
  for (const a of ((await raporKv.list?.('u/')) ?? []).filter((x) => /^u\/[^/]+\/index$/.test(x))) {
    const idx = (await raporKv.get(a)) as { raporlar?: { id: string; no: number; caseId: string | null; kopya: boolean }[] } | null
    // En yeni kopya geçerlidir
    for (const r of [...(idx?.raporlar ?? [])].sort((x, y) => y.no - x.no)) {
      if (r.kopya && gecerliId(r.caseId) && !guncel(r.caseId) && !isler.has(r.caseId)) isler.set(r.caseId, async () => ((await raporKv.get(a.replace(/index$/, `r/${r.id}`))) as { case?: unknown } | null)?.case)
    }
  }
  const sira = [...isler]
  await sirala(sira.slice(0, TARAMA_SINIRI), 6, async ([id, oku]) => { const s = await istatistigeYaz(kv, id, await oku()); if (s) kayitlar.set(id, s) })
  return Math.max(0, sira.length - TARAMA_SINIRI)
}

export async function handleIstatistik(req: Request, kv: CasesKV, raporKv: CasesKV, settingsKv: KV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  const q = new URL(req.url).searchParams
  const islem = q.get('islem')
  if (islem && o.role !== 'admin') return json({ error: 'Yalnız yönetici' }, 403)

  if (req.method === 'POST' && islem === 'haric') {
    const b = (await req.json().catch(() => null)) as { id?: unknown; haric?: unknown } | null
    if (!gecerliId(b?.id) || typeof b.haric !== 'boolean') return json({ error: 'id ve haric gerekli' }, 400)
    const r = (await kv.get(ONEK + b.id)) as Saklanan | null
    if (!r) return json({ error: 'Kayıt bulunamadı' }, 404)
    const { haric: _, ...kalan } = r
    await kv.set(ONEK + b.id, b.haric ? { ...kalan, haric: true } : kalan)
    return json({ ok: true })
  }
  if (req.method !== 'GET' || (islem && islem !== 'kayitlar')) return json({ error: 'Desteklenmeyen yöntem' }, 405)

  const hepsi = await kayitlariOku(kv)
  const kalan = await eksikleriTamamla(kv, raporKv, hepsi)
  const ham = (await settingsKv.get('current').catch(() => null)) as { settings?: SozlukAyari } & SozlukAyari | null
  const etiket = etiketleyici(ham?.settings ?? ham ?? undefined)
  const dolu = [...hepsi].filter((x): x is [string, Saklanan & IstKaydi] => !x[1].bos && !!x[1].d)

  if (islem === 'kayitlar') {
    const kayitlar: YoneticiSatiri[] = dolu.map(([id, k]) => ({
      id, tur: k.tur, yer: [k.il, k.ilce, k.mahalle].filter(Boolean).join(' / '), guncelleme: k.guncelleme, haric: !!k.haric,
      ozet: ['ay', 'gun', 'saatDilimi', 'olusSekli', 'aracSayisi'].flatMap((a) => (k.d[a] ?? []).map((x) => etiket(a, x))).join(' · '),
    }))
    return json({ kayitlar: kayitlar.sort((a, b) => b.guncelleme.localeCompare(a.guncelleme)) })
  }

  const sayilan = dolu.filter(([, k]) => !k.haric)
  const oteki = sayilan.filter(([id]) => id !== q.get('haric')).map(([, k]) => k)
  const f = { il: q.get('il') ?? '', ilce: q.get('ilce') ?? '', mahalle: q.get('mahalle') ?? '' }
  return json({
    toplam: sayilan.length, eklenen: eklenenSay(sayilan.map(([, k]) => k)), konumlar: konumSayilari(sayilan.map(([, k]) => k)), genel: ozetle(oteki, etiket),
    secili: f.il ? ozetle(oteki.filter((k) => konumda(k, f)), etiket) : null, kalan,
  } satisfies IstatistikYaniti)
}
