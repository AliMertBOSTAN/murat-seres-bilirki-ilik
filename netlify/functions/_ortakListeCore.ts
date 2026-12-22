/**
 * Ortak tespit / tedbir listesi: bir bilirkişinin karta elle eklediği somut tespit ya da tedbir, aynı kartta herkesin listesine girer.
 * 'settings' deposunda tek belge (`ortak-liste`); yönetici yedeğine kendiliğinden girer. Dosya verisi ve dosya kimliği tutulmaz.
 *
 *   GET                                            → { listeler }
 *   POST { islemler: { kart, tur, metin }[] }      → { listeler }   yoksa eklenir, varsa kullanım sayısı artar (en çok 50 işlem)
 *   DELETE { kart, tur, metin }                    → { listeler }   yalnız ekleyen ya da yönetici
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, yonetici, type Secrets } from './_usersCore.ts'
import { LISTE_SINIRI, METIN_SINIRI, TURLER, kisiselBicim, metinAnahtari, metinDuzelt, siralama, type OrtakListeler, type OrtakTur } from './_ortakListeBicim.ts'

export const ORTAK_ANAHTAR = 'ortak-liste'
/** k: ekleyen kullanıcı (yalnız silme yetkisi için; yanıtta adı verilmez) */
interface Kayit { m: string; n: number; s: string; k: string }
type Belge = Record<string, Partial<Record<OrtakTur, Kayit[]>>>
const KART = /^[\p{L}\d][\p{L}\d._-]{0,159}$/u

const nesne = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
async function oku(kv: KV): Promise<Belge> {
  const d = await kv.get(ORTAK_ANAHTAR)
  return nesne(d) && nesne(d.kartlar) ? (d.kartlar as Belge) : {}
}
const gorunum = (b: Belge, kullanici: string): OrtakListeler => Object.fromEntries(Object.entries(b).map(([kart, l]) => [kart, Object.fromEntries(
  TURLER.filter((t) => l[t]?.length).map((t) => [t, l[t]!.map(({ m, n, s, k }) => ({ m, n, s, ...(k === kullanici ? { benim: true } : {}) })).sort(siralama)]))]))

type Islem = { kart: string; tur: OrtakTur; metin: string }
function islemOku(v: unknown): Islem | null {
  if (!nesne(v) || typeof v.kart !== 'string' || !KART.test(v.kart) || v.kart === '__proto__' || !(TURLER as readonly unknown[]).includes(v.tur)) return null
  const metin = metinDuzelt(v.metin)
  return metinAnahtari(metin).length >= 2 && metin.length <= METIN_SINIRI ? { kart: v.kart, tur: v.tur as OrtakTur, metin } : null
}
const liste = (b: Belge, i: Islem) => ((b[i.kart] ??= {})[i.tur] ??= [])
const bul = (b: Belge, i: Islem) => (Object.hasOwn(b, i.kart) ? b[i.kart][i.tur] : undefined)?.find((x) => metinAnahtari(x.m) === metinAnahtari(i.metin))

export async function handleOrtakListe(req: Request, kv: KV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  if (req.method === 'GET') return json({ listeler: gorunum(await oku(kv), o.username) })
  const g = (await req.json().catch(() => null)) as unknown

  if (req.method === 'POST') {
    const ham = nesne(g) && Array.isArray(g.islemler) ? g.islemler : null
    if (!ham || ham.length > 50) return json({ error: 'islemler[] bekleniyor (en çok 50)' }, 400)
    // Geçersiz ya da kişisel bilgi içeren kayıt sessizce atlanır: bilirkişinin dosyasında zaten durur, ortak listeye girmez
    const islemler = ham.map(islemOku).filter((i): i is Islem => !!i && !kisiselBicim(i.metin))
    let b = await oku(kv)
    if (islemler.length) {
      const simdi = new Date().toISOString()
      const uygula = (hedef: Belge, l: Islem[]) => {
        for (const i of l) {
          const x = bul(hedef, i)
          if (x) { x.n += 1; x.s = simdi; continue }
          const dizi = liste(hedef, i)
          dizi.push({ m: i.metin, n: 1, s: simdi, k: o.username })
          if (dizi.length > LISTE_SINIRI) { const yeni = dizi.pop()!; dizi.sort(siralama); dizi.length = LISTE_SINIRI - 1; dizi.push(yeni) }
        }
      }
      uygula(b, islemler)
      await kv.set(ORTAK_ANAHTAR, { kartlar: b })
      // Aynı anda yazan ikinci bir istek kaydı ezmişse eksik kalan yeniden eklenir
      const son = await oku(kv), eksik = islemler.filter((i) => !bul(son, i))
      if (eksik.length) { uygula(son, eksik); await kv.set(ORTAK_ANAHTAR, { kartlar: son }) }
      b = son
    }
    return json({ listeler: gorunum(b, o.username) })
  }
  if (req.method === 'DELETE') {
    const i = islemOku(g)
    if (!i) return json({ error: 'kart, tur ve metin bekleniyor' }, 400)
    const b = await oku(kv), x = bul(b, i)
    if (x) {
      if (x.k !== o.username && !(await yonetici(req, s))) return json({ error: 'Bu kaydı yalnız ekleyen kişi ya da yönetici silebilir.' }, 403)
      b[i.kart][i.tur] = b[i.kart][i.tur]!.filter((y) => y !== x)
      await kv.set(ORTAK_ANAHTAR, { kartlar: b })
    }
    return json({ listeler: gorunum(b, o.username) })
  }
  return json({ error: 'GET, POST ya da DELETE bekleniyor' }, 405)
}
