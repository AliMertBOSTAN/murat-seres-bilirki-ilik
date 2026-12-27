/**
 * Ortak tespit / tedbir listesi istemcisi (/api/ortak-liste; sunucu: netlify/functions/_ortakListeCore.ts).
 * Liste bu tarayıcıda da tutulur: sunucuya ulaşılamazsa eklenen kayıt bekler, bağlantı gelince gönderilir. Liste
 * kullanıcı başına saklanır: aynı bilgisayarda oturum açan başka biri, ötekinin özel kayıtlarını görmez. Çevrimdışı demo oturumunda
 * liste yalnız bu tarayıcıdadır.
 */
import { create } from 'zustand'
import type { CaseData } from '@/model/case'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { METIN_SINIRI, kisiselBicim, metinAnahtari, metinDuzelt, siralama, type OrtakKayit, type OrtakListeler, type OrtakOge, type OrtakTur } from '../../netlify/functions/_ortakListeBicim'

export type { OrtakKayit, OrtakOge, OrtakTur }
export { metinAnahtari, metinDuzelt }
interface Islem { kart: string; tur: OrtakTur; metin: string; ozel?: true }
/** ozel: sunucudaki yayımlı ayar (elle eklenenler yalnız ekleyene mi görünüyor); sunucuya hiç ulaşılmadıysa yok */
interface Durum { listeler: OrtakListeler; bekleyen: Islem[]; ozel?: boolean }
const ANAHTAR = 'seres-ortak-liste'
/** Oturum başına kayıt; demo oturumu eski ortak anahtarı kullanır */
const anahtar = () => { const u = useAuthStore.getState().user; return u && !u.token.startsWith('local.') ? `${ANAHTAR}:${u.username}` : ANAHTAR }
/** Kullanıcı başına saklamadan önceki kayıt, oturum açan ilk kullanıcıya bir kez aktarılır (o listede yalnız paylaşılanlar vardı) */
function kayitliMetin(): string | null {
  const a = anahtar(), v = localStorage.getItem(a)
  if (v !== null || a === ANAHTAR) return v
  const eski = localStorage.getItem(ANAHTAR)
  if (eski !== null) { localStorage.setItem(a, eski); localStorage.removeItem(ANAHTAR) }
  return eski
}
const oku = (): Durum => {
  try { const d = JSON.parse(kayitliMetin() ?? '{}') as Partial<Durum>; return { listeler: d.listeler ?? {}, bekleyen: Array.isArray(d.bekleyen) ? d.bekleyen : [], ozel: d.ozel } } catch { return { listeler: {}, bekleyen: [] } }
}
export const useOrtakListe = create<Durum>(() => oku())
useOrtakListe.subscribe((d) => { try { localStorage.setItem(anahtar(), JSON.stringify(d)) } catch { /* depolama kapalı: liste oturum boyunca yaşar */ } })

/** Aynı dosyada aynı kaydı işaretleyip kaldırmak kullanım sayısını şişirmesin */
const sayilan = new Set<string>()
let sahip = anahtar()
useAuthStore.subscribe(() => { if (anahtar() !== sahip) { sahip = anahtar(); sayilan.clear(); useOrtakListe.setState(oku(), true) } })

const BOS: OrtakOge[] = []
export const ortakOgeler = (l: OrtakListeler, kart: string, tur: OrtakTur): OrtakOge[] => l[kart]?.[tur] ?? BOS
/** Kaydı listeye işler: yoksa ekler, varsa kullanım sayısını artırır */
export function isle(l: OrtakListeler, i: Islem, simdi = new Date().toISOString()): OrtakListeler {
  const eski = ortakOgeler(l, i.kart, i.tur), a = metinAnahtari(i.metin), var_ = eski.some((x) => metinAnahtari(x.m) === a)
  const yeni = var_ ? eski.map((x) => (metinAnahtari(x.m) === a ? { ...x, n: x.n + 1, s: simdi } : x)) : [...eski, { m: i.metin, n: 1, s: simdi, benim: true, ...(i.ozel ? { ozel: true } : {}) }]
  return { ...l, [i.kart]: { ...l[i.kart], [i.tur]: [...yeni].sort(siralama) } }
}

const token = () => { const u = useAuthStore.getState().user; return u && !u.token.startsWith('local.') ? u.token : null }
async function istek(method: 'GET' | 'POST' | 'DELETE', govde?: unknown, sorgu = ''): Promise<{ listeler: OrtakListeler; ozel?: boolean; kayitlar?: OrtakKayit[] } | { red: string } | null> {
  const t = token()
  if (!t) return null
  try {
    const r = await fetch(`/api/ortak-liste${sorgu}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` }, body: govde === undefined ? undefined : JSON.stringify(govde), cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return null
    const j = (await r.json()) as { listeler?: OrtakListeler; ozel?: boolean; kayitlar?: OrtakKayit[]; error?: string }
    if (r.ok && j.listeler) return { listeler: j.listeler, ozel: j.ozel, kayitlar: j.kayitlar }
    return r.status === 400 || r.status === 403 ? { red: j.error ?? 'İstek kabul edilmedi.' } : null
  } catch { return null }
}

let suren: Promise<void> | null = null
/** Bekleyen kayıtları gönderir, güncel listeyi alır (açılışta, pencereye dönüşte ve kayıt eklenince) */
export function ortakListeyiEsitle(): Promise<void> {
  const kim = sahip
  suren ??= (async () => {
    for (let tur = 0; tur < 10; tur++) {
      const giden = useOrtakListe.getState().bekleyen.slice(0, 50)
      const r = await (giden.length ? istek('POST', { islemler: giden }) : istek('GET'))
      // Yanıt beklenirken kullanıcı değiştiyse eskisinin listesi yenisine yazılmaz
      if (!r || kim !== sahip) return
      // Yanıt beklenirken eklenenler yerinde kalır
      const kalan = useOrtakListe.getState().bekleyen.slice(giden.length)
      const temel = 'listeler' in r ? r.listeler : useOrtakListe.getState().listeler
      useOrtakListe.setState({ bekleyen: kalan, listeler: 'listeler' in r ? kalan.reduce((l, i) => isle(l, i), temel) : temel, ...('listeler' in r ? { ozel: r.ozel } : {}) })
      if (!kalan.length) return
    }
  })().finally(() => { suren = null; if (kim !== sahip) void ortakListeyiEsitle() })
  return suren
}

/** Elle eklenenler yalnız ekleyene mi görünüyor? Sunucunun yayımlı ayarı; ona hiç ulaşılmadıysa bu tarayıcıdaki ayar */
export const ozelMi = (d: Pick<Durum, 'ozel'>): boolean => d.ozel ?? useSettingsStore.getState().settings.elleEklenenler === 'ozel'

export function ortakListeyeIsle(caseId: string, kart: string, tur: OrtakTur, metin: string) {
  const m = metinDuzelt(metin), iz = `${caseId}|${kart}|${tur}|${metinAnahtari(m)}`
  if (!m || m.length > METIN_SINIRI || sayilan.has(iz)) return
  sayilan.add(iz)
  const i: Islem = { kart, tur, metin: m, ...(ozelMi(useOrtakListe.getState()) ? { ozel: true as const } : {}) }
  useOrtakListe.setState((d) => ({ listeler: isle(d.listeler, i), bekleyen: token() ? [...d.bekleyen, i].slice(-500) : d.bekleyen }))
  void ortakListeyiEsitle()
}
/** Kaydı ortak listeden siler (yalnız ekleyen ya da yönetici; hepsi: yönetici, herkesin aynı kaydını); dosyalardaki seçimlere dokunmaz. Olmadıysa gerekçesi döner. */
export async function ortakListedenSil(kart: string, tur: OrtakTur, metin: string, hepsi = false): Promise<string | null> {
  const a = metinAnahtari(metin), i: Islem = { kart, tur, metin }
  const cikar = (d: Durum): Durum => ({
    bekleyen: d.bekleyen.filter((x) => !(x.kart === kart && x.tur === tur && metinAnahtari(x.metin) === a)),
    listeler: { ...d.listeler, [kart]: { ...d.listeler[kart], [tur]: ortakOgeler(d.listeler, kart, tur).filter((x) => metinAnahtari(x.m) !== a) } },
  })
  for (const iz of sayilan) if (iz.endsWith(`|${kart}|${tur}|${a}`)) sayilan.delete(iz)
  if (!token()) { useOrtakListe.setState(cikar); return null }
  await suren
  const r = await istek('DELETE', hepsi ? { ...i, hepsi } : i)
  if (!r) return 'Sunucuya ulaşılamadı; kayıt silinmedi.'
  if ('red' in r) return r.red
  useOrtakListe.setState((d) => ({ ...cikar(d), listeler: r.listeler }))
  return null
}

/** Yönetici: herkesin elle ekledikleri (özel kayıtlar dahil). Çevrimdışı demoda yalnız bu tarayıcıdakiler; hata olursa gerekçesi. */
export async function tumKayitlar(): Promise<OrtakKayit[] | string> {
  if (!token()) return Object.entries(useOrtakListe.getState().listeler).flatMap(([kart, l]) => (Object.keys(l) as OrtakTur[]).flatMap((tur) => (l[tur] ?? []).map((x) => ({ kart, tur, m: x.m, n: x.n, s: x.s, kisi: 1, ozel: !!x.ozel })))).sort(siralama)
  await ortakListeyiEsitle()
  const r = await istek('GET', undefined, '?hepsi=1')
  return !r ? 'Sunucuya ulaşılamadı.' : 'red' in r ? r.red : r.kayitlar ?? []
}

/** Metinde kişisel bilgi var mı? Biçiminden belli olanlar + bu dosyadaki kişi adları ve plakalar. Varsa ortak listeye girmez. */
export function kisiselBilgiVar(metin: string, c: Pick<CaseData, 'araclar' | 'suruculer' | 'yolcular' | 'yayalar'>): boolean {
  if (kisiselBicim(metin)) return true
  const kucuk = metin.toLocaleLowerCase('tr-TR'), sikisik = kucuk.replace(/[^\p{L}\d]/gu, '')
  const kayit = (l: unknown) => (Array.isArray(l) ? l : []) as Record<string, unknown>[]
  if (kayit(c.araclar).some((a) => { const p = String(a.plaka ?? '').toLocaleLowerCase('tr-TR').replace(/[^\p{L}\d]/gu, ''); return p.length >= 5 && sikisik.includes(p) })) return true
  // Ad ya da soyadın tek başına geçmesi: yalnız büyük harfle başlıyorsa ("KAYA", "Kaya"); cümle başındaki sözcük sayılmaz
  const buyukler = (metin.match(/[\p{L}]+/gu) ?? []).filter((x, i) => i > 0 && /^\p{Lu}/u.test(x)).map((x) => x.toLocaleLowerCase('tr-TR'))
  return [...kayit(c.suruculer), ...kayit(c.yolcular), ...kayit(c.yayalar)].some((k) => {
    const ad = metinDuzelt(k.adSoyad || k.adi).toLocaleLowerCase('tr-TR')
    return ad.length >= 3 && ((ad.includes(' ') && kucuk.includes(ad)) || ad.split(' ').some((p) => p.length >= 3 && buyukler.includes(p)))
  })
}
