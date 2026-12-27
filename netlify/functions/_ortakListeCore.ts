/**
 * Ortak tespit / tedbir listesi: bir bilirkişinin karta elle eklediği somut tespit ya da tedbir. Yayımlı ayara göre
 * (settings.elleEklenenler) aynı kartta herkesin ya da ('ozel') yalnız ekleyenin listesine girer. Özelken eklenen kayıt `g`
 * işaretlidir: ayar sonradan 'ortak' yapılsa da başkasına açılmaz. Yönetici hepsini Ayarlar › Listeler'de görür ve sisteme ekleyebilir.
 * 'settings' deposunda tek belge (`ortak-liste`); yönetici yedeğine kendiliğinden girer. Dosya verisi ve dosya kimliği tutulmaz.
 *
 *   GET                                            → { listeler, ozel }
 *   GET ?hepsi=1 (yalnız yönetici)                 → + { kayitlar }   özel kayıtlar dahil döküm; ekleyenin adı verilmez
 *   POST { islemler: { kart, tur, metin, ozel? }[] } → { listeler, ozel }   yoksa eklenir, varsa kullanım sayısı artar (en çok 50 işlem)
 *   DELETE { kart, tur, metin }                    → { listeler, ozel }   yalnız ekleyen ya da yönetici (hepsi: true → yönetici, herkesin aynı kaydını)
 */
import { json } from './_auth.ts'
import type { KV } from './_settingsCore.ts'
import { aktifOturum, yonetici, type Secrets } from './_usersCore.ts'
import { LISTE_SINIRI, METIN_SINIRI, TURLER, kisiselBicim, metinAnahtari, metinDuzelt, siralama, type OrtakKayit, type OrtakListeler, type OrtakOge, type OrtakTur } from './_ortakListeBicim.ts'

export const ORTAK_ANAHTAR = 'ortak-liste'
/** k: ekleyen kullanıcı (yalnız silme yetkisi için; yanıtta adı verilmez) · g: yalnız ekleyeni görür */
interface Kayit { m: string; n: number; s: string; k: string; g?: 1 }
type Belge = Record<string, Partial<Record<OrtakTur, Kayit[]>>>
const KART = /^[\p{L}\d][\p{L}\d._-]{0,159}$/u

const nesne = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
async function oku(kv: KV): Promise<Belge> {
  const d = await kv.get(ORTAK_ANAHTAR)
  return nesne(d) && nesne(d.kartlar) ? (d.kartlar as Belge) : {}
}
/** Yayımlı ayar: elle eklenenler yalnız ekleyene mi görünüyor? (kayıt zarflı ya da eski düz biçimde olabilir) */
async function ozelMi(kv: KV): Promise<boolean> {
  const d = await kv.get('current')
  const ayar = nesne(d) && nesne(d.settings) ? d.settings : d
  return nesne(ayar) && ayar.elleEklenenler === 'ozel'
}
/** Kullanıcının göreceği liste: kendi kayıtları + (ayar ortaksa) paylaşılanlar; aynı metin bir kez */
function kisininListesi(l: Kayit[], kullanici: string, ozel: boolean): OrtakOge[] {
  const out = new Map<string, OrtakOge>()
  // Paylaşılan kayıt önce: aynı metnin özel kopyası varsa onun üstüne işlenir
  for (const x of [...l].sort((a, b) => (a.g ?? 0) - (b.g ?? 0))) {
    const benim = x.k === kullanici
    if (!benim && (ozel || x.g)) continue
    const a = metinAnahtari(x.m), v = out.get(a)
    if (v) { if (benim) v.benim = true; v.n = Math.max(v.n, x.n); continue }
    out.set(a, { m: x.m, n: x.n, s: x.s, ...(benim ? { benim: true } : {}), ...(ozel || x.g ? { ozel: true } : {}) })
  }
  return [...out.values()].sort(siralama)
}
const gorunum = (b: Belge, kullanici: string, ozel: boolean): OrtakListeler => Object.fromEntries(Object.entries(b).map(([kart, l]) => [kart, Object.fromEntries(
  TURLER.map((t) => [t, kisininListesi(l[t] ?? [], kullanici, ozel)] as const).filter(([, x]) => x.length))] as const).filter(([, l]) => Object.keys(l).length))
/** Yönetici dökümü: bütün kayıtlar, aynı metin tek satır */
function dokum(b: Belge): OrtakKayit[] {
  const out: OrtakKayit[] = []
  for (const [kart, l] of Object.entries(b)) for (const tur of TURLER) {
    const gruplar = new Map<string, Kayit[]>()
    for (const x of l[tur] ?? []) { const a = metinAnahtari(x.m); gruplar.set(a, [...(gruplar.get(a) ?? []), x]) }
    for (const g of gruplar.values()) out.push({ kart, tur, m: g[0].m, n: g.reduce((t, x) => t + x.n, 0), s: g.map((x) => x.s).sort().at(-1)!, kisi: new Set(g.map((x) => x.k)).size, ozel: g.every((x) => !!x.g) })
  }
  return out.sort(siralama)
}

type Islem = { kart: string; tur: OrtakTur; metin: string; /** bilirkişi özel kayıt olarak yazdı (gönderim gecikip ayar değişse de özel kalır) */ ozel?: true }
function islemOku(v: unknown): Islem | null {
  if (!nesne(v) || typeof v.kart !== 'string' || !KART.test(v.kart) || v.kart === '__proto__' || !(TURLER as readonly unknown[]).includes(v.tur)) return null
  const metin = metinDuzelt(v.metin)
  return metinAnahtari(metin).length >= 2 && metin.length <= METIN_SINIRI ? { kart: v.kart, tur: v.tur as OrtakTur, metin, ...(v.ozel === true ? { ozel: true as const } : {}) } : null
}
const liste = (b: Belge, i: Islem) => ((b[i.kart] ??= {})[i.tur] ??= [])
const ayniKayitlar = (b: Belge, i: Islem) => ((Object.hasOwn(b, i.kart) ? b[i.kart][i.tur] : undefined) ?? []).filter((x) => metinAnahtari(x.m) === metinAnahtari(i.metin))
/** Sayısı artacak kayıt. Özelde yalnız kişinin kendi kaydı; ortakta paylaşılan, yoksa kişinin özel kaydı. */
const bul = (b: Belge, i: Islem, kullanici: string, ozel: boolean) => {
  const l = ayniKayitlar(b, i), kendi = l.find((x) => x.k === kullanici)
  return ozel || i.ozel ? kendi : l.find((x) => !x.g) ?? kendi
}

export async function handleOrtakListe(req: Request, kv: KV, s: Secrets, usersKv?: KV): Promise<Response> {
  const o = await aktifOturum(req, s, usersKv)
  if (!o) return json({ error: 'Yetkisiz — yeniden giriş yapın.' }, 401)
  const ozel = await ozelMi(kv)
  if (req.method === 'GET') {
    const b = await oku(kv), hepsi = new URL(req.url).searchParams.get('hepsi') === '1'
    if (hepsi && !(await yonetici(req, s))) return json({ error: 'Bu dökümü yalnız yönetici görür.' }, 403)
    return json({ listeler: gorunum(b, o.username, ozel), ozel, ...(hepsi ? { kayitlar: dokum(b) } : {}) })
  }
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
          const x = bul(hedef, i, o.username, ozel)
          if (x) { x.n += 1; x.s = simdi; continue }
          const dizi = liste(hedef, i), yeni: Kayit = { m: i.metin, n: 1, s: simdi, k: o.username, ...(ozel || i.ozel ? { g: 1 as const } : {}) }
          // Sınır paylaşılanlar için ortak, özel kayıtlar için kişi başınadır: kimsenin özel kaydı başkasınınki yüzünden düşmez
          const kume = dizi.filter((y) => (yeni.g ? !!y.g && y.k === yeni.k : !y.g)).sort(siralama)
          if (kume.length >= LISTE_SINIRI) for (const y of kume.slice(LISTE_SINIRI - 1)) dizi.splice(dizi.indexOf(y), 1)
          dizi.push(yeni)
        }
      }
      uygula(b, islemler)
      await kv.set(ORTAK_ANAHTAR, { kartlar: b })
      // Aynı anda yazan ikinci bir istek kaydı ezmişse eksik kalan yeniden eklenir
      const son = await oku(kv), eksik = islemler.filter((i) => !bul(son, i, o.username, ozel))
      if (eksik.length) { uygula(son, eksik); await kv.set(ORTAK_ANAHTAR, { kartlar: son }) }
      b = son
    }
    return json({ listeler: gorunum(b, o.username, ozel), ozel })
  }
  if (req.method === 'DELETE') {
    const i = islemOku(g)
    if (!i) return json({ error: 'kart, tur ve metin bekleniyor' }, 400)
    const b = await oku(kv), admin = !!(await yonetici(req, s)), ayni = ayniKayitlar(b, i)
    if (nesne(g) && g.hepsi === true && !admin) return json({ error: 'Herkesin kaydını yalnız yönetici silebilir.' }, 403)
    const kendi = ayni.filter((x) => x.k === o.username), paylasilan = ozel ? [] : ayni.filter((x) => !x.g)
    // Başkasının özel kaydı yok sayılır: varlığı da bildirilmez
    const silinecek = nesne(g) && g.hepsi === true ? ayni : kendi.length ? kendi : paylasilan
    if (silinecek.length) {
      if (!admin && !kendi.length) return json({ error: 'Bu kaydı yalnız ekleyen kişi ya da yönetici silebilir.' }, 403)
      b[i.kart][i.tur] = b[i.kart][i.tur]!.filter((y) => !silinecek.includes(y))
      await kv.set(ORTAK_ANAHTAR, { kartlar: b })
    }
    return json({ listeler: gorunum(b, o.username, ozel), ozel })
  }
  return json({ error: 'GET, POST ya da DELETE bekleniyor' }, 405)
}
