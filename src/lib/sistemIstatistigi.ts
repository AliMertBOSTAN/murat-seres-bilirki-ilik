/**
 * Sistem istatistiği — ortak çekirdek (sunucu ve istemci).
 *
 * Sisteme kaydedilen her rapor ve tutanaktan ANONİM bir istatistik kaydı çıkarılır: yer (il / ilçe / mahalle), ay, gün, saat dilimi,
 * yol / hava koşulları, araç cinsi, sürücünün yaş grubu… Ad, T.C. kimlik no, plaka, adres, dosya no, tam tarih ve kullanıcı adı ALINMAZ (tarihten yıl, ay ve gün adı).
 * Kaydın ne zaman yazıldığı: netlify/functions/_istatistikCore.ts. Bu veri mevcut raporun ve tutanağın hiçbir yerine girmez.
 * Sunucu da kullandığı için `@/` yolu içermez.
 */
import { SOZLUK } from './istatistikSozlugu.ts'
import { aracHasari, BOLGELER, hasarGrubu, hasarKodu, parcaBolgesi, type HasarAyar } from '../modules/arac-hasar/compute.ts'
import { AILELER, HASAR_TURLERI } from '../modules/arac-hasar/veri.ts'

/** Çıkarma kuralı değişince artırılır: eski kayıtlar dosyadan yeniden çıkarılır */
export const KAYIT_SURUMU = 2
export const ORNEK_DOSYA_ID = 'ornek-excel'
/** Kişiye ait dağılımlar (yaş, alkol…) bundan az kazalık grupta gösterilmez */
export const KISI_ESIGI = 3
export const LISTE_DISI = 'Listede olmayan'

export type AlanGrubu = 'Zaman' | 'Yer ve yol' | 'Kaza' | 'Araç' | 'Sürücü'
export interface IstAlani { id: string; ad: string; grup: AlanGrubu; /** her araç / sürücü ayrı sayılır */ coklu?: boolean; kisi?: boolean }
export const IST_ALANLARI: IstAlani[] = [
  { id: 'ay', ad: 'Ay', grup: 'Zaman' },
  { id: 'gun', ad: 'Haftanın günü', grup: 'Zaman' },
  { id: 'saatDilimi', ad: 'Saat dilimi', grup: 'Zaman' },
  { id: 'gunDurumu', ad: 'Gün durumu', grup: 'Zaman' },
  { id: 'yerlesim', ad: 'Yerleşim', grup: 'Yer ve yol' },
  { id: 'yolSinifi', ad: 'Yolun sınıfı', grup: 'Yer ve yol' },
  { id: 'yolTipi', ad: 'Yolun tipi', grup: 'Yer ve yol' },
  { id: 'yerinKonumu', ad: 'Kaza yerinin konumu', grup: 'Yer ve yol' },
  { id: 'yolYuzeyi', ad: 'Yol yüzeyi', grup: 'Yer ve yol' },
  { id: 'havaDurumu', ad: 'Hava durumu', grup: 'Yer ve yol' },
  { id: 'aydinlatma', ad: 'Aydınlatma', grup: 'Yer ve yol' },
  { id: 'azamiHiz', ad: 'Azami hız sınırı', grup: 'Yer ve yol' },
  { id: 'olusSekli', ad: 'Oluş şekli', grup: 'Kaza' },
  { id: 'aracSayisi', ad: 'Karışan araç sayısı', grup: 'Kaza' },
  { id: 'sonuc', ad: 'Kazanın sonucu', grup: 'Kaza' },
  { id: 'aracCinsi', ad: 'Araç cinsi', grup: 'Araç', coklu: true },
  { id: 'kullanimAmaci', ad: 'Kullanım amacı', grup: 'Araç', coklu: true },
  { id: 'aracHizi', ad: 'Araç hızı', grup: 'Araç', coklu: true },
  { id: 'hasarOrani', ad: 'Araç hasar payı', grup: 'Araç', coklu: true },
  { id: 'hasarBolgesi', ad: 'Araçta hasarlı bölge', grup: 'Araç' },
  { id: 'hasarParcasi', ad: 'Hasarlı parça', grup: 'Araç' },
  { id: 'hasarTuru', ad: 'Hasar türü', grup: 'Araç' },
  { id: 'yas', ad: 'Sürücü yaş grubu', grup: 'Sürücü', coklu: true, kisi: true },
  { id: 'cinsiyet', ad: 'Sürücü cinsiyeti', grup: 'Sürücü', coklu: true, kisi: true },
  { id: 'belgeDurumu', ad: 'Sürücü belgesi', grup: 'Sürücü', coklu: true, kisi: true },
  { id: 'alkol', ad: 'Sürücünün alkol derecesi', grup: 'Sürücü', coklu: true, kisi: true },
]

export interface Konum { il?: string; ilce?: string; mahalle?: string }
export interface IstKaydi extends Konum { v: number; yil?: number; tur: 'rapor' | 'tutanak'; d: Record<string, string[]> }

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

type Nesne = Record<string, unknown>
const nesne = (v: unknown): Nesne => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Nesne) : {})
const dizi = (v: unknown): Nesne[] => (Array.isArray(v) ? v.map(nesne) : [])
const yazi = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : '')
/** "1. Kuru " → "Kuru" */
const numarasiz = (s: string) => s.replace(/^\d{1,2}\s*\.\s*(?=\D)/, '').trim()
/** Karşılaştırma anahtarı: büyük / küçük harf, baştaki numara ve boşluk farkı sayılmaz */
export const degerAnahtari = (s: unknown): string => numarasiz(yazi(s)).toLocaleLowerCase('tr-TR')
const bosSayilir = (s: string) => !s || degerAnahtari(s) === 'aranmadı'

function gunAyYil(v: unknown): [number, number, number] | null {
  const s = yazi(v)
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(s), b = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s)
  const t: [number, number, number] | null = a ? [+a[1], +a[2], +a[3]] : b ? [+b[3], +b[2], +b[1]] : null
  return t && t[0] > 1900 && t[1] >= 1 && t[1] <= 12 && t[2] >= 1 && t[2] <= 31 ? t : null
}
const iki = (n: number) => String(n).padStart(2, '0')
function saatDilimi(v: unknown): string {
  const m = /^(\d{1,2}):\d{2}/.exec(yazi(v))
  if (!m || +m[1] > 23) return ''
  const b = Math.floor(+m[1] / 3) * 3
  return `${iki(b)}.00–${iki(b + 2)}.59`
}
/** Tek bir hız değeri ("70", "70,5", "70 km/sa"); aralık ve açıklama okunmaz */
function hiz(v: unknown): number | null {
  const m = /^(\d{1,3})(?:[.,]\d+)?\s*(?:km\s*\/?\s*(?:sa(?:at)?|h|s)\.?)?$/i.exec(yazi(v))
  return m ? +m[1] : null
}
const hizGrubu = (h: number) => (h <= 30 ? '30 km/sa ve altı' : h <= 50 ? '31–50 km/sa' : h <= 70 ? '51–70 km/sa' : h <= 90 ? '71–90 km/sa' : h <= 110 ? '91–110 km/sa' : '110 km/sa üstü')
function yasGrubu(dogum: unknown, kaza: unknown): string {
  const d = gunAyYil(dogum), k = gunAyYil(kaza)
  if (!d || !k) return ''
  const y = k[0] - d[0] - (k[1] * 100 + k[2] < d[1] * 100 + d[2] ? 1 : 0)
  return y < 0 || y > 120 ? '' : y < 18 ? '18 yaş altı' : y < 25 ? '18–24' : y < 35 ? '25–34' : y < 45 ? '35–44' : y < 55 ? '45–54' : y < 65 ? '55–64' : '65 ve üstü'
}
function alkolGrubu(v: unknown): string {
  const s = yazi(v)
  if (/^sıfır/i.test(s)) return 'Alkolsüz'
  const m = /^(\d(?:[.,]\d+)?)(?:\s*promil)?$/i.exec(s)
  if (!m) return ''
  const p = Number(m[1].replace(',', '.'))
  return p === 0 ? 'Alkolsüz' : p <= 0.5 ? '0,50 promil ve altı' : '0,50 promil üstü'
}
function kazaSonucu(kisiler: Nesne[]): string {
  const l = kisiler.map((k) => yazi(k.kazaSonucu).toLocaleUpperCase('tr-TR')).filter(Boolean)
  if (l.some((s) => /EXS|EKS|EXİTUS|ÖLÜ|ÖLDÜ|VEFAT/.test(s))) return 'Ölümlü'
  if (l.some((s) => /YARALI|YARALAN(?!MA(DI|SIZ))/.test(s))) return 'Yaralanmalı'
  return l.some((s) => /SAĞLAM|YARASIZ|YARALANMA(DI|SIZ)|TEDBİR/.test(s)) ? 'Yaralanmasız' : ''
}

/** Yer adı: "  AYAŞ " → "Ayaş", "ŞEYHMUHİTTİN MAHALLESİ" → "Şeyhmuhittin" */
function yerAdi(v: unknown, mahalle = false): string | undefined {
  let s = yazi(v)
  if (mahalle) s = s.replace(/\s+(mahallesi|mah\.?|mh\.?|köyü)$/i, '').replace(/\s+MAHALLESİ$/, '')
  // Adres / telefon / kimlik gibi serbest metin yer adı sayılmaz
  if (bosSayilir(s) || s.length > 40 || /\d{4,}/.test(s)) return undefined
  return s.toLocaleLowerCase('tr-TR').replace(/(^|[\s\-/(.])(\p{L})/gu, (_, o: string, h: string) => o + h.toLocaleUpperCase('tr-TR'))
}

/** Dosyadan anonim istatistik kaydı. Örnek dosya ve henüz hiçbir kaza bilgisi girilmemiş dosya için null. */
export function istatistikKaydi(dosyaVerisi: unknown): IstKaydi | null {
  const c = nesne(dosyaVerisi)
  if (c.id === ORNEK_DOSYA_ID) return null
  const dosya = nesne(c.dosya), yer = nesne(c.kazaYeri), yol = nesne(c.yolCevre), kaza = nesne(c.kaza)
  const araclar = dizi(c.araclar), suruculer = dizi(c.suruculer)
  const d: Record<string, string[]> = {}
  const yaz = (id: string, degerler: string[]) => { const l = degerler.filter((x) => !bosSayilir(x)); if (l.length) d[id] = l }
  /** Listeden seçilen (elle de yazılabilen) değer; çoklu seçim "; " ile ayrılır */
  const secilen = (v: unknown) => [...new Set(yazi(v).split(/;\s*/).map((x) => numarasiz(x).slice(0, 80)))]

  const t = gunAyYil(yer.tarih)
  if (t) { yaz('ay', [AYLAR[t[1] - 1]]); yaz('gun', [GUNLER[new Date(Date.UTC(t[0], t[1] - 1, t[2])).getUTCDay()]]) }
  yaz('saatDilimi', [saatDilimi(yer.saat)])
  yaz('yerlesim', secilen(yer.yerlesim))
  for (const id of ['gunDurumu', 'yolSinifi', 'yolTipi', 'yerinKonumu', 'yolYuzeyi', 'havaDurumu', 'aydinlatma']) yaz(id, secilen(yol[id]))
  const sinir = hiz(yer.azamiHiz)
  if (sinir) yaz('azamiHiz', [`${sinir} km/sa`])
  yaz('olusSekli', secilen(kaza.olusSekli))
  yaz('sonuc', [kazaSonucu([...suruculer, ...dizi(c.yayalar), ...dizi(c.yolcular)])])
  const dolu = araclar.filter((a) => Object.values(a).some((v) => yazi(v))).length
  if (dolu) yaz('aracSayisi', [dolu >= 4 ? '4 ve üstü araç' : `${dolu} araç`])
  yaz('aracCinsi', araclar.flatMap((a) => secilen(a.cinsi)))
  yaz('kullanimAmaci', araclar.flatMap((a) => secilen(a.kullanimAmaci)))
  yaz('aracHizi', araclar.map((a) => { const h = hiz(a.hiz); return h === null ? '' : hizGrubu(h) }))
  // Oran ham işaretlerle yazılır, gösterilirken yayındaki katsayılarla gruplanır (etiketleyici)
  const hasar = araclar.flatMap((a) => aracHasari(a)).filter((s) => s.satirlar.length), hepsi = (f: (s: (typeof hasar)[number]) => string[]) => [...new Set(hasar.flatMap(f))]
  yaz('hasarOrani', hasar.map(hasarKodu))
  yaz('hasarBolgesi', hepsi((s) => s.satirlar.map((x) => parcaBolgesi(x.parca, s.aile))))
  yaz('hasarParcasi', hepsi((s) => s.satirlar.map((x) => x.parca.ad)))
  yaz('hasarTuru', hepsi((s) => s.satirlar.flatMap((x) => x.isaret.t.map((t) => HASAR_TURLERI.find((h) => h.id === t)!.ad))))
  yaz('yas', suruculer.map((s) => yasGrubu(s.dogumTarihi, yer.tarih)))
  yaz('cinsiyet', suruculer.flatMap((s) => secilen(s.cinsiyet)))
  yaz('belgeDurumu', suruculer.flatMap((s) => secilen(s.belgeDurumu)))
  yaz('alkol', suruculer.map((s) => alkolGrubu(s.alkol)))

  const il = yerAdi(dosya.il), ilce = yerAdi(dosya.ilce), mahalle = yerAdi(dosya.mahalle, true) ?? yerAdi(yer.mahalle, true)
  if (!Object.keys(d).length && !il) return null
  // lib/raporTuru › sistemDuzeni ile aynı kural (test eşitliği denetler)
  const tur = nesne(c.rapor).tutanak !== false && /TUTANA[KĞ]/.test(yazi(dosya.raporTuru).toLocaleUpperCase('tr-TR')) ? 'tutanak' : 'rapor'
  return { v: KAYIT_SURUMU, tur, ...(t ? { yil: t[0] } : {}), ...(il ? { il } : {}), ...(ilce ? { ilce } : {}), ...(mahalle ? { mahalle } : {}), d }
}

/* ---------------- toplama ---------------- */
export interface SozlukAyari { listOverrides?: Record<string, unknown>; contentOverrides?: Record<string, unknown>; hasar?: HasarAyar }
const HASAR_DEGERLERI: Record<string, string[]> = { hasarBolgesi: [...BOLGELER], hasarParcasi: [...new Set(AILELER.flatMap((a) => a.parcalar.map((p) => p.ad)))], hasarTuru: HASAR_TURLERI.map((t) => t.ad) }
export type Etiketleyici = (alan: string, deger: string) => string
/** Listede (yöneticinin yayınladığı değişiklikler dahil) olmayan elle yazılmış değer adıyla gösterilmez: kişisel bilgi içerebilir */
export function etiketleyici(ayar?: SozlukAyari): Etiketleyici {
  const harita = new Map<string, Map<string, string>>()
  for (const [alan, s] of Object.entries(SOZLUK)) {
    const ek = s.liste ? ayar?.listOverrides?.[s.liste] : s.etken ? dizi(nesne(nesne(ayar?.contentOverrides?.[s.etken]).st02).siniflar).map((x) => x.ad) : undefined
    const m = new Map<string, string>()
    for (const x of [...s.degerler, ...(Array.isArray(ek) ? ek : [])]) { const ad = numarasiz(yazi(x)); if (ad && !m.has(degerAnahtari(ad))) m.set(degerAnahtari(ad), ad) }
    harita.set(alan, m)
  }
  for (const [alan, l] of Object.entries(HASAR_DEGERLERI)) harita.set(alan, new Map(l.map((x) => [degerAnahtari(x), x])))
  return (alan, deger) => { if (alan === 'hasarOrani') return hasarGrubu(deger, ayar?.hasar) ?? LISTE_DISI; const m = harita.get(alan); return m ? m.get(degerAnahtari(deger)) ?? LISTE_DISI : deger }
}

export interface AlanOzeti { /** Bu bilgisi kayıtlı kaza (çoklu alanda araç / sürücü) sayısı */ n: number; degerler: [string, number][] }
export interface Ozet { kaza: number; rapor: number; tutanak: number; alanlar: Record<string, AlanOzeti>; /** az kazalı grupta kişi dağılımları gizlendi */ kisiGizli: boolean }
export function ozetle(kayitlar: IstKaydi[], etiket: Etiketleyici): Ozet {
  const alanlar: Record<string, AlanOzeti> = {}
  const kisiGizli = kayitlar.length < KISI_ESIGI
  for (const a of IST_ALANLARI) {
    if (a.kisi && kisiGizli) continue
    const say = new Map<string, number>()
    let n = 0
    for (const k of kayitlar) {
      const l = (k.d[a.id] ?? []).map((x) => etiket(a.id, x))
      if (!l.length) continue
      const sayilan = a.coklu ? l : [...new Set(l)]
      n += a.coklu ? l.length : 1
      for (const x of sayilan) say.set(x, (say.get(x) ?? 0) + 1)
    }
    if (n) alanlar[a.id] = { n, degerler: [...say].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'tr')) }
  }
  return { kaza: kayitlar.length, rapor: kayitlar.filter((k) => k.tur === 'rapor').length, tutanak: kayitlar.filter((k) => k.tur === 'tutanak').length, alanlar, kisiGizli }
}

const ayniYer = (a?: string, b?: string) => degerAnahtari(a) === degerAnahtari(b)
export const konumda = (k: Konum, f: Konum): boolean => (!f.il || ayniYer(k.il, f.il)) && (!f.ilce || ayniYer(k.ilce, f.ilce)) && (!f.mahalle || ayniYer(k.mahalle, f.mahalle))
export interface KonumSayisi extends Konum { n: number }
export function konumSayilari(kayitlar: Konum[]): KonumSayisi[] {
  const m = new Map<string, KonumSayisi>()
  for (const { il, ilce, mahalle } of kayitlar) {
    if (!il) continue
    const a = [il, ilce ?? '', mahalle ?? ''].join('|'), v = m.get(a)
    if (v) v.n++; else m.set(a, { il, ...(ilce ? { ilce } : {}), ...(mahalle ? { mahalle } : {}), n: 1 })
  }
  return [...m.values()].sort((a, b) => [a.il, a.ilce, a.mahalle].join('|').localeCompare([b.il, b.ilce, b.mahalle].join('|'), 'tr'))
}

/* ---------------- başlangıç verisi ---------------- */
/** Başlangıç verisinin yılı ('İllere göre kaza tehlikesi.xlsx' › giriş, data/reference/il-tehlike-2025): o yılın kazaları başlangıç sayısının içindedir, yeniden eklenmez */
export const TABAN_YILI = 2025
export interface Eklenen { toplam: number; iller: Record<string, number> }
export function eklenenSay(kayitlar: IstKaydi[]): Eklenen {
  const l = kayitlar.filter((k) => k.yil !== TABAN_YILI), iller: Record<string, number> = {}
  for (const k of l) if (k.il) iller[k.il] = (iller[k.il] ?? 0) + 1
  return { toplam: l.length, iller }
}
export interface IlTabani { il: string; nufus: number; arac: number; kaza: number }
export interface TabanSatiri { yer: string; taban: number; eklenen: number; toplam: number; nufusOrani: number; aracOrani: number }
/** Seçilen il ve Türkiye: başlangıç + sisteme girilen = güncel. Oranlar Rn / Rt ile aynı hesaptır. */
export function tabanSatirlari(taban: IlTabani[], eklenen: Eklenen, il?: string): TabanSatiri[] {
  const satir = (yer: string, r: IlTabani | undefined, ek: number): TabanSatiri[] => {
    if (!r) return []
    const toplam = r.kaza + ek
    return [{ yer, taban: r.kaza, eklenen: ek, toplam, nufusOrani: toplam / r.nufus * 100, aracOrani: toplam / r.arac * 100 }]
  }
  const bul = il ? taban.find((x) => degerAnahtari(x.il) === degerAnahtari(il)) : undefined
  const ek = Object.entries(eklenen.iller).find(([x]) => degerAnahtari(x) === degerAnahtari(il))?.[1] ?? 0
  return [...(bul ? satir(bul.il, bul, ek) : []), ...satir('Türkiye', taban.length ? taban.reduce((t, x) => ({ il: t.il, nufus: t.nufus + x.nufus, arac: t.arac + x.arac, kaza: t.kaza + x.kaza }), { il: 'Türkiye', nufus: 0, arac: 0, kaza: 0 }) : undefined, eklenen.toplam)]
}

export interface IstatistikYaniti { /** başlangıç verisine eklenecek kazalar (açık dosya dahil) */ eklenen: Eklenen; /** sistemdeki bütün kayıtlar (açık dosya dahil) */ toplam: number; konumlar: KonumSayisi[]; /** açık dosya hariç */ genel: Ozet; secili: Ozet | null; /** henüz işlenmemiş eski dosya sayısı */ kalan: number }

/* ---------------- bu kaza ile karşılaştırma ---------------- */
export interface Pay { sayi: number; n: number; yuzde: number }
export interface KarsilastirmaSatiri { alan: IstAlani; buKaza: { deger: string; genel: Pay | null; secili: Pay | null }[]; enSikGenel: { deger: string; pay: Pay } | null; enSikSecili: { deger: string; pay: Pay } | null }
const pay = (sayi: number, n: number): Pay => ({ sayi, n, yuzde: Math.round((sayi / n) * 100) })
export function karsilastir(kayit: IstKaydi | null, genel: Ozet, secili: Ozet | null, etiket: Etiketleyici): KarsilastirmaSatiri[] {
  const payi = (o: Ozet | null, alan: string, e: string) => { const a = o?.alanlar[alan]; return !a || e === LISTE_DISI ? null : pay(a.degerler.find(([x]) => x === e)?.[1] ?? 0, a.n) }
  const enSik = (o: Ozet | null, alan: string) => { const a = o?.alanlar[alan]; const ilk = a?.degerler.find(([x]) => x !== LISTE_DISI); return a && ilk ? { deger: ilk[0], pay: pay(ilk[1], a.n) } : null }
  return IST_ALANLARI.map((alan) => ({
    alan,
    buKaza: [...new Set(kayit?.d[alan.id] ?? [])].map((x) => { const e = etiket(alan.id, x); return { deger: e === LISTE_DISI ? x : e, genel: payi(genel, alan.id, e), secili: payi(secili, alan.id, e) } }),
    enSikGenel: enSik(genel, alan.id), enSikSecili: enSik(secili, alan.id),
  })).filter((s) => s.buKaza.length || s.enSikGenel)
}
