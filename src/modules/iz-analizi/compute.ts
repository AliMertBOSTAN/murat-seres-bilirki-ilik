/**
 * İz Analizi — saf hesaplar (React'tan bağımsız). Formüller ve sayısal örnekler: docs/moduller/iz-analizi-literatur.md §4.
 * Tüm formüller girdilerine göre tekdüze (artan) olduğundan belirsizlik aralık aritmetiğiyle verilir:
 * v_min alt sınırlarla, v_max üst sınırlarla hesaplanır. Ortalama alınmaz, tek sayı verilmez.
 * μ tablosu, g ve eğim Görüş – Fren İzi – Hız modülünden gelir (kopyalanmaz).
 */
import { aracinSurucusu } from '@/engine/aracSurucu'
import { parseNumberTR } from '@/engine/excel-compat'
import { grupBul, muBelirle, MU_VARSAYILAN, type MuTablosu } from '@/modules/gorus-fren-hiz/mu'
import { cozumleHepsi, type GfhAyar } from '@/modules/gorus-fren-hiz/compute'
import { HESAPLI_TURLER, IZ_MODUL_ID, type IzAyar, type IzTur, type YayaGrubu } from './ayar'

/* ───────────── Veri modeli: caseData.modules['iz-analizi'] ───────────── */

/** Ölçülen değer: tek değer (tolerans ayardan) ya da en az / en çok */
export interface Aralik { deger?: number; min?: number; max?: number }
export interface IzBolumu { uzunluk: Aralik; /** μ ya da yüzey koşulu (μ tablosu sütunu) */ mu?: Aralik; kosulId?: string; /** false: boşluk (frenleme izi yok) */ frenVar?: boolean }
export type SahipTur = 'arac' | 'yaya' | 'belirsiz'
export interface IzKaydi {
  id: string
  tur: IzTur
  sahipTur: SahipTur
  /** 1'den başlayan varlık numarası (araç / yaya) */
  sahipNo?: number
  // ölçümler (türe göre)
  uzunluk?: Aralik
  bolumler?: IzBolumu[]
  egim?: number
  vSon?: Aralik
  vSonKaynak?: string
  mu?: Aralik
  kiris?: Aralik
  ortaOrdinat?: Aralik
  izGenisligi?: number
  izTarafi?: 'dis' | 'ic' | 'merkez'
  dever?: number
  kirisBastan?: 'evet' | 'hayir'
  frenUygulaniyor?: 'evet' | 'hayir' | 'bilinmiyor'
  izBaslangiciBelirsiz?: 'evet' | 'hayir'
  fElle?: Aralik
  fGerekce?: string
  motosikletTipi?: 'genel' | 'spor'
  firlatma?: Aralik
  yayaZemin?: string
  yayaMu?: Aralik
  carpismaTipi?: 'sarma' | 'yuvarlanma'
  yayaGrubu?: 'yetiskin' | 'cocuk'
  poiMesafe?: number
  referans?: string
  // kaynak
  kaynakBelge?: string
  kaynakRef?: string
  olcumYontemi?: string
  guven?: string
  /** Ek dosya kimlikleri (Fotoğraflar / Ekler sayfası ya da kart ekleri) */
  ekIds?: string[]
  not?: string
}
export interface IzAnaliziVeri { izler: IzKaydi[] }

export const izVerisi = (c: { modules: Record<string, unknown> }): IzAnaliziVeri => {
  const v = (c.modules?.[IZ_MODUL_ID] ?? {}) as Partial<IzAnaliziVeri>
  return { izler: Array.isArray(v.izler) ? v.izler : [] }
}

/* ───────────── Aralık yardımcıları ───────────── */

export interface Sinir { min: number; nom: number; max: number }
export interface Hiz { min: number; max: number | null }

/** Aralığı çözer: min/max girilmişse onlar, yalnız değer girilmişse ± tolerans. Hiçbiri yoksa null. */
export function aralikCoz(a: Aralik | undefined, tol: (v: number) => number): Sinir | null {
  if (!a) return null
  const d = a.deger, mn = a.min, mx = a.max
  if (mn !== undefined && mx !== undefined) return { min: Math.min(mn, mx), max: Math.max(mn, mx), nom: d ?? (mn + mx) / 2 }
  if (d === undefined) return null
  const t = Math.abs(tol(d))
  return { min: mn ?? d - t, nom: d, max: mx ?? d + t }
}
export const uzunlukTol = (ayar: IzAyar) => (v: number) => Math.max(ayar.uzunlukToleransOrani * Math.abs(v), ayar.uzunlukToleransMin)
const bant = (b: number) => (v: number) => v * b
const KMS = 3.6

/** "20" · "19,8 – 20,2" · "19.8-20.2" → Aralik (Excel ve metin girişi) */
export function aralikOku(v: unknown): Aralik | undefined {
  if (v === null || v === undefined) return undefined
  if (typeof v === 'number') return Number.isFinite(v) ? { deger: v } : undefined
  if (typeof v === 'object') { const o = v as Aralik; return o.deger !== undefined || o.min !== undefined || o.max !== undefined ? o : undefined }
  const s = String(v).trim()
  if (!s || s === '—') return undefined
  const m = /^(-?[\d.,]+)\s*[–—-]\s*(-?[\d.,]+)$/.exec(s)
  if (m) { const a = parseNumberTR(m[1]), b = parseNumberTR(m[2]); if (a !== undefined && b !== undefined) return { min: Math.min(a, b), max: Math.max(a, b) } }
  const n = parseNumberTR(s)
  return n === undefined ? undefined : { deger: n }
}
const fmt = (v: number, d = 2) => v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d })
export function aralikYaz(a: Aralik | undefined, d = 2): string {
  if (!a) return ''
  if (a.min !== undefined && a.max !== undefined) return a.min === a.max ? fmt(a.min, d).replace(/,?0+$/, '') : `${fmt(a.min, d).replace(/,?0+$/, '')} – ${fmt(a.max, d).replace(/,?0+$/, '')}`
  return a.deger === undefined ? '' : String(a.deger).replace('.', ',')
}
export const hizYaz = (h: Hiz | null | undefined) => (!h ? '—' : h.max === null ? `en az ${fmt(h.min)} km/sa` : `${fmt(h.min)} – ${fmt(h.max)} km/sa`)

/* ───────────── Ortam (dosyadan okunan bağlam) ───────────── */

export interface IzOrtam {
  g: number
  muTablosu: MuTablosu
  muYedek: number
  araclar: Record<string, unknown>[]
  suruculer: Record<string, unknown>[]
  yayalar: Record<string, unknown>[]
  yolYuzeyi?: unknown
  havaDurumu?: unknown
  egimVarsayilan: number
  azamiHiz?: unknown
  kazaTarihi?: string
}
export function ortamOlustur(c: { araclar: Record<string, unknown>[]; suruculer: Record<string, unknown>[]; yayalar: Record<string, unknown>[]; yolCevre: Record<string, unknown>; kazaYeri: Record<string, unknown> }, gfh: GfhAyar): IzOrtam {
  return { g: gfh.g, muTablosu: gfh.muTablosu ?? MU_VARSAYILAN, muYedek: gfh.mu, araclar: c.araclar ?? [], suruculer: c.suruculer ?? [], yayalar: c.yayalar ?? [], yolYuzeyi: c.yolCevre?.yolYuzeyi, havaDurumu: c.yolCevre?.havaDurumu, egimVarsayilan: gfh.egim, azamiHiz: c.kazaYeri?.azamiHiz, kazaTarihi: c.kazaYeri?.tarih as string | undefined }
}

export interface Adim { step: string; detail: string; source?: string }
export interface Uyari { tur: 'uyari' | 'bilgi'; metin: string }
export type IzDurum = 'hesaplandi' | 'eksik-veri' | 'kosul-saglanmadi' | 'nitel'
export type IzEtiket = 'asgari-hiz' | 'yaklasik-hiz' | 'carpma-sonrasi-hiz' | 'nitel'
export interface ModelSonuc { id: string; ad: string; min: number | null; max: number | null; durum: 'ok' | 'devre-disi' | 'girdi-eksik'; not?: string }
export interface IzSonuc {
  izId: string; tur: IzTur; no: number
  aralik: Hiz | null
  yontemBandi?: Hiz | null
  kapsayici: Hiz | null
  ortak?: Hiz | null
  nominal: number | null
  etiket: IzEtiket
  modeller?: ModelSonuc[]
  senaryolar?: { ad: string; hiz: Hiz | null }[]
  adimlar: Adim[]
  uyarilar: Uyari[]
  durum: IzDurum
  azami?: 'alti' | 'kapsar' | 'ustu'
}

/** Kayda ait aracın μ değeri ve açıklaması (GFH μ tablosu: araç grubu × yüzey koşulu). */
export function aracMu(o: IzOntamLike, sahipNo: number | undefined, kosulId?: string): { mu: number | null; aciklama: string } {
  const arac = sahipNo ? o.araclar[sahipNo - 1] : undefined
  if (kosulId) {
    const grup = grupBul(o.muTablosu, arac?.cinsi), kosul = o.muTablosu.kosullar.find((k) => k.id === kosulId)
    const v = grup && kosul ? grup.degerler[kosul.id] : null
    if (typeof v === 'number' && Number.isFinite(v)) return { mu: v, aciklama: `${grup!.ad} × ${kosul!.ad} (bölüm yüzeyi)` }
    return { mu: null, aciklama: !grup ? 'araç cinsi bir araç grubuna eşlenmemiş' : !kosul ? `yüzey koşulu "${kosulId}" tabloda yok` : `tabloda "${grup.ad} × ${kosul.ad}" değeri boş` }
  }
  const r = muBelirle(o.muTablosu, { aracCinsi: arac?.cinsi, yolYuzeyi: o.yolYuzeyi, havaDurumu: o.havaDurumu })
  return { mu: r.mu, aciklama: r.mu !== null ? r.aciklama : r.eksik.join('; ') }
}
type IzOntamLike = Pick<IzOrtam, 'araclar' | 'muTablosu' | 'yolYuzeyi' | 'havaDurumu'>

/** Kaydın μ aralığı: kayıtta girilmişse o (yalnız değer → ±bant), yoksa tablo ± bant, tablo boşsa yedek μ + uyarı. */
function muAraligi(k: IzKaydi, o: IzOrtam, ayar: IzAyar, adim: Adim[], uyari: Uyari[], kosulId?: string, ozel?: Aralik): Sinir {
  const girilen = aralikCoz(ozel ?? k.mu, bant(ayar.muBandi))
  if (girilen) { adim.push({ step: 'μ', detail: `girildi: ${fmt(girilen.min)} – ${fmt(girilen.max)} (nominal ${fmt(girilen.nom)})` }); return girilen }
  const t = aracMu(o, k.sahipTur === 'arac' ? k.sahipNo : undefined, kosulId)
  let mu = t.mu
  if (mu === null) { mu = o.muYedek; uyari.push({ tur: 'uyari', metin: `μ tablodan belirlenemedi (${t.aciklama}); yedek μ = ${fmt(mu)} kullanıldı.` }) }
  const s = { min: mu * (1 - ayar.muBandi), nom: mu, max: mu * (1 + ayar.muBandi) }
  adim.push({ step: 'μ', detail: `${t.mu !== null ? `μ tablosu: ${t.aciklama}` : 'yedek μ'} = ${fmt(mu)}; ±%${fmt(ayar.muBandi * 100, 0)} bant → ${fmt(s.min)} – ${fmt(s.max)}`, source: 'Ayarlar › Katsayılar › μ tablosu (Görüş – Fren İzi – Hız)' })
  return s
}

const egimOf = (k: IzKaydi, o: IzOrtam): number => {
  if (k.egim !== undefined && Number.isFinite(k.egim)) return k.egim
  const s = k.sahipTur === 'arac' && k.sahipNo ? o.suruculer[aracinSurucusu(o, k.sahipNo - 1) ?? -1] : undefined
  return parseNumberTR((s?.gfh as Record<string, unknown> | undefined)?.egim) ?? o.egimVarsayilan
}

/* ───────────── 4.1 Kritik hız (savrulma) ───────────── */

export function yaricap(C: number, M: number) { return (C * C) / (8 * M) + M / 2 }
export function kritikHiz(mu: number, R: number, g: number, e = 0): number | null {
  const pay = mu + e, payda = 1 - mu * e
  if (R <= 0 || pay <= 0 || payda <= 0) return null
  return Math.sqrt((g * R * pay) / payda) * KMS
}

function savrulma(k: IzKaydi, o: IzOrtam, ayar: IzAyar, adim: Adim[], uyari: Uyari[]): Partial<IzSonuc> {
  const C = aralikCoz(k.kiris, uzunlukTol(ayar)), M = aralikCoz(k.ortaOrdinat, () => ayar.ordinatTolerans)
  if (!C || !M || M.min <= 0 || C.min <= 0) return { durum: 'eksik-veri' }
  const t = k.izGenisligi ?? ayar.izGenisligi
  const taraf = k.izTarafi ?? 'dis'
  const duz = taraf === 'dis' ? -t / 2 : taraf === 'ic' ? t / 2 : 0
  const e = (k.dever ?? ayar.dever) / 100
  const mu = muAraligi(k, o, ayar, adim, uyari)
  const R = yaricap(C.nom, M.nom), Rak = R + duz
  const Rmin = yaricap(C.min, M.max) + duz, Rmax = yaricap(C.max, M.min) + duz
  adim.push({ step: 'Yarıçap', detail: `R = C²/(8M) + M/2 = ${fmt(C.nom)}²/(8·${fmt(M.nom)}) + ${fmt(M.nom)}/2 = ${fmt(R, 3)} m`, source: 'Lambourn 1989' })
  adim.push({ step: 'Ağırlık merkezi yarıçapı', detail: `R_ak = R ${duz < 0 ? '−' : '+'} t/2 = ${fmt(R, 3)} ${duz < 0 ? '−' : '+'} ${fmt(Math.abs(duz), 3)} = ${fmt(Rak, 3)} m (iz: ${taraf === 'dis' ? 'dış tekerlek' : taraf === 'ic' ? 'iç tekerlek' : 'ağırlık merkezi'}; ölçüm aralığı ${fmt(Rmin, 3)} – ${fmt(Rmax, 3)} m)` })
  const vNom = kritikHiz(mu.nom, Rak, o.g, e), vMin = kritikHiz(mu.min, Rmin, o.g, e), vMax = kritikHiz(mu.max, Rmax, o.g, e)
  if (vNom === null || vMin === null || vMax === null) { uyari.push({ tur: 'uyari', metin: 'Yarıçap ya da (μ + e) geçersiz; kritik hız hesaplanamadı.' }); return { durum: 'eksik-veri' } }
  adim.push({ step: 'Kritik hız', detail: `v = √(g·R·(μ+e)/(1−μ·e)) = √(${fmt(o.g)}·${fmt(Rak, 3)}·(${fmt(mu.nom)}+${fmt(e, 3)})/(1−${fmt(mu.nom)}·${fmt(e, 3)})) = ${fmt(vNom)} km/sa; ölçüm ve μ aralığı ${fmt(vMin)} – ${fmt(vMax)} km/sa` })
  const lb = { min: vNom * (1 - ayar.lambournBandi), max: vNom * (1 + ayar.lambournBandi) }
  adim.push({ step: 'Yöntem bandı', detail: `Lambourn ±%${fmt(ayar.lambournBandi * 100, 0)}: ${fmt(lb.min)} – ${fmt(lb.max)} km/sa`, source: 'Lambourn 1989; Wach SAE 2013-01-0779' })
  let durum: IzDurum = 'hesaplandi'
  if (k.kirisBastan === 'hayir') { durum = 'kosul-saglanmadi'; uyari.push({ tur: 'uyari', metin: 'Kiriş iz başından alınmamış: kritik hız iz başındaki hızı temsil etmeyebilir (Lambourn 1989).' }) }
  if (C.nom < ayar.kirisMin || C.nom > ayar.kirisMax) uyari.push({ tur: 'uyari', metin: `Kiriş ${fmt(C.nom)} m, önerilen ${fmt(ayar.kirisMin, 0)}–${fmt(ayar.kirisMax, 0)} m aralığının dışında.` })
  const mc = M.nom / C.nom
  if (mc < ayar.mcMin || mc > ayar.mcMax) uyari.push({ tur: 'uyari', metin: `M/C = ${fmt(mc, 3)}; önerilen ${fmt(ayar.mcMin, 2)}–${fmt(ayar.mcMax, 2)} aralığının dışında (ölçüm duyarlılığı).` })
  if (k.frenUygulaniyor === 'evet') { durum = 'kosul-saglanmadi'; uyari.push({ tur: 'uyari', metin: 'İz oluşurken frenleme uygulanıyordu: kritik hız formülü hızı fazla tahmin edebilir (SAE 2003-01-0888; Brach SAE 970957).' }) }
  else if (k.frenUygulaniyor !== 'hayir') uyari.push({ tur: 'bilgi', metin: 'Frenleme durumu bilinmiyor: frenleme varsa kritik hız fazla tahmin edebilir.' })
  return { durum, nominal: vNom, aralik: { min: vMin, max: vMax }, yontemBandi: lb, kapsayici: { min: Math.min(vMin, lb.min), max: Math.max(vMax, lb.max) }, etiket: 'yaklasik-hiz' }
}

/* ───────────── 4.2–4.4 Fren izleri ───────────── */

interface BolumHesap { d: Sinir; mu: Sinir; frenVar: boolean; ad: string }
function bolumleriCoz(k: IzKaydi, o: IzOrtam, ayar: IzAyar, adim: Adim[], uyari: Uyari[]): BolumHesap[] | null {
  const ham: IzBolumu[] = k.bolumler?.length ? k.bolumler : k.uzunluk ? [{ uzunluk: k.uzunluk }] : []
  const out: BolumHesap[] = []
  ham.forEach((b, i) => {
    const d = aralikCoz(b.uzunluk, uzunlukTol(ayar))
    if (!d) return
    const a: Adim[] = []
    const mu = muAraligi(k, o, ayar, a, uyari, b.kosulId, b.mu)
    out.push({ d, mu, frenVar: b.frenVar !== false, ad: `${i + 1}. bölüm` })
    adim.push({ step: `${i + 1}. bölüm`, detail: `d = ${fmt(d.nom)} m (${fmt(d.min)} – ${fmt(d.max)})${b.frenVar === false ? ', boşluk (iz yok)' : ''}; ${a.map((x) => x.detail).join('; ')}` })
  })
  return out.length ? out : null
}
/** v₀ = √(v_son² + Σ 2·g·(μᵢ + eğim/100)·dᵢ) — m/s → km/sa; uç: 'min' | 'nom' | 'max' */
export function birlesikHiz(bolumler: { d: number; mu: number }[], g: number, egim: number, vSonKmS = 0): { v: number; atlanan: number[] } {
  let s = (vSonKmS / KMS) ** 2
  const atlanan: number[] = []
  bolumler.forEach((b, i) => { const a = g * (b.mu + egim / 100); if (a <= 0) { atlanan.push(i); return } s += 2 * a * b.d })
  return { v: Math.sqrt(s) * KMS, atlanan }
}
function frenHesap(bs: BolumHesap[], g: number, egim: number, vSon: Sinir | null, uc: 'min' | 'nom' | 'max', hepsi: boolean) {
  const sec = bs.filter((b) => hepsi || b.frenVar)
  return birlesikHiz(sec.map((b) => ({ d: b.d[uc], mu: b.mu[uc] })), g, egim, vSon ? vSon[uc] : 0)
}

function fren(k: IzKaydi, o: IzOrtam, ayar: IzAyar, adim: Adim[], uyari: Uyari[]): Partial<IzSonuc> {
  const bs = bolumleriCoz(k, o, ayar, adim, uyari)
  if (!bs) return { durum: 'eksik-veri' }
  const egim = egimOf(k, o)
  const vSon = aralikCoz(k.vSon, () => 0)
  if (vSon) adim.push({ step: 'İz sonundaki hız', detail: `v_son = ${fmt(vSon.min)} – ${fmt(vSon.max)} km/sa${k.vSonKaynak ? ` (kaynak: ${k.vSonKaynak})` : ''}` })
  adim.push({ step: 'Eğim', detail: `%${fmt(egim, 1)} (+ yokuş yukarı, − yokuş aşağı)` })
  const asgari = k.tur === 'abs' || k.tur === 'fren-bilesik' || k.tur === 'fren-kesintili'
  if (k.tur === 'fren-kesintili') {
    const alt = { min: frenHesap(bs, o.g, egim, vSon, 'min', false), nom: frenHesap(bs, o.g, egim, vSon, 'nom', false) }
    const ust = { nom: frenHesap(bs, o.g, egim, vSon, 'nom', true), max: frenHesap(bs, o.g, egim, vSon, 'max', true) }
    if ([...alt.min.atlanan, ...ust.max.atlanan].length) uyari.push({ tur: 'uyari', metin: 'μ + eğim/100 ≤ 0 olan bölüm hesap dışı bırakıldı.' })
    adim.push({ step: 'Formül', detail: 'v₀ = √(v_son² + Σ 2·g·(μᵢ + eğim/100)·dᵢ)', source: 'FM 19-25 Bl. 12; TRID 903166' })
    adim.push({ step: 'Alt sınır (boşlukta frenleme yok)', detail: `${fmt(alt.min.v)} km/sa (nominal ${fmt(alt.nom.v)})` })
    adim.push({ step: 'Üst sınır (boşlukta da frenleme)', detail: `${fmt(ust.max.v)} km/sa (nominal ${fmt(ust.nom.v)})` })
    const h = { min: alt.min.v, max: ust.max.v }
    return { durum: 'hesaplandi', nominal: alt.nom.v, aralik: h, kapsayici: h, etiket: 'asgari-hiz', senaryolar: [{ ad: 'Boşlukta frenleme yok', hiz: { min: alt.min.v, max: frenHesap(bs, o.g, egim, vSon, 'max', false).v } }, { ad: 'Boşlukta da frenleme', hiz: { min: frenHesap(bs, o.g, egim, vSon, 'min', true).v, max: ust.max.v } }] }
  }
  const mn = frenHesap(bs, o.g, egim, vSon, 'min', false), nm = frenHesap(bs, o.g, egim, vSon, 'nom', false), mx = frenHesap(bs, o.g, egim, vSon, 'max', false)
  if (mn.atlanan.length || mx.atlanan.length) uyari.push({ tur: 'uyari', metin: 'μ + eğim/100 ≤ 0 olan bölüm hesap dışı bırakıldı (yavaşlama sabitlenmez).' })
  adim.push({ step: 'Formül', detail: `v₀ = √(v_son² + Σ 2·g·(μᵢ + eğim/100)·dᵢ) = ${fmt(nm.v)} km/sa; aralık ${fmt(mn.v)} – ${fmt(mx.v)} km/sa`, source: 'FM 19-25 Bl. 12; TRID 903166' })
  let h: Hiz = { min: mn.v, max: mx.v }
  if (k.tur === 'abs') {
    uyari.push({ tur: 'bilgi', metin: 'ABS izi: sonuç asgari hızdır; ABS çoğu zaman görünür iz bırakmaz (SAE 900106, 2007-01-0723).' })
    if (k.izBaslangiciBelirsiz === 'evet') { h = { min: mn.v, max: null }; uyari.push({ tur: 'uyari', metin: 'İzin başlangıcı belirsiz: yalnız alt sınır raporlanır.' }) }
  }
  return { durum: 'hesaplandi', nominal: nm.v, aralik: h, kapsayici: h, etiket: asgari ? 'asgari-hiz' : 'yaklasik-hiz' }
}

/* ───────────── 4.5–4.6 Sürüklenme / motosiklet ───────────── */

export const surukleme = (f: number, d: number, g: number) => Math.sqrt(2 * f * g * d) * KMS

function carpmaSonrasi(k: IzKaydi, o: IzOrtam, ayar: IzAyar, adim: Adim[], uyari: Uyari[]): Partial<IzSonuc> {
  const d = aralikCoz(k.uzunluk, uzunlukTol(ayar))
  if (!d) return { durum: 'eksik-veri' }
  let f = aralikCoz(k.fElle, () => 0)
  if (f) adim.push({ step: 'f', detail: `bilirkişi girdi: ${fmt(f.min)} – ${fmt(f.max)}${k.fGerekce ? ` (gerekçe: ${k.fGerekce})` : ''}` })
  else {
    const a: Adim[] = []
    const t = aracMu(o, k.sahipTur === 'arac' ? k.sahipNo : undefined)
    let mu = t.mu
    if (mu === null) { mu = o.muYedek; uyari.push({ tur: 'uyari', metin: `μ tablodan belirlenemedi; yedek μ = ${fmt(mu)}.` }) }
    f = { min: ayar.carpmaSonrasiK[0] * mu, nom: (ayar.carpmaSonrasiK[0] + ayar.carpmaSonrasiK[1]) / 2 * mu, max: ayar.carpmaSonrasiK[1] * mu }
    adim.push(...a, { step: 'f', detail: `f = [${fmt(ayar.carpmaSonrasiK[0])} ; ${fmt(ayar.carpmaSonrasiK[1])}]·μ, μ = ${fmt(mu)} (${t.aciklama || 'yedek'}) → ${fmt(f.min)} – ${fmt(f.max)}`, source: 'varsayım — Erickson ve Hayes 2008 (dönmede f düşer)' })
    if (k.fGerekce === undefined) uyari.push({ tur: 'bilgi', metin: 'Sürükleme katsayısı çarpanı varsayımdır (Ayarlar); dönme, hasarlı tekerlek, jant üzerinde kayma gibi durumlar için f elle girilebilir.' })
  }
  const vMin = surukleme(f.min, d.min, o.g), vMax = surukleme(f.max, d.max, o.g), vNom = surukleme(f.nom, d.nom, o.g)
  adim.push({ step: 'Formül', detail: `v = √(2·f·g·d): ${fmt(vMin)} – ${fmt(vMax)} km/sa (d = ${fmt(d.min)} – ${fmt(d.max)} m)` })
  uyari.push({ tur: 'bilgi', metin: 'Çarpma sonrası hız çarpışma öncesi hıza dönüşmez; momentum analizi bu modülün kapsamı dışındadır.' })
  const h = { min: vMin, max: vMax }
  return { durum: 'hesaplandi', nominal: vNom, aralik: h, kapsayici: h, etiket: 'carpma-sonrasi-hiz' }
}

function motosiklet(k: IzKaydi, o: IzOrtam, ayar: IzAyar, adim: Adim[], uyari: Uyari[]): Partial<IzSonuc> {
  const d = aralikCoz(k.uzunluk, uzunlukTol(ayar))
  if (!d) return { durum: 'eksik-veri' }
  const tip = k.motosikletTipi ?? 'genel'
  const f = aralikCoz(k.fElle, () => 0) ?? { min: ayar.motosiklet[tip][0], max: ayar.motosiklet[tip][1], nom: (ayar.motosiklet[tip][0] + ayar.motosiklet[tip][1]) / 2 }
  adim.push({ step: 'f', detail: `${k.fElle ? 'girildi' : `motosiklet (${tip === 'spor' ? 'spor' : 'genel'}) tablosu`}: ${fmt(f.min)} – ${fmt(f.max)}`, source: 'Bartlett 2007 / Peck vd. (ort. ±1 SS)' })
  const h = { min: surukleme(f.min, d.min, o.g), max: surukleme(f.max, d.max, o.g) }
  adim.push({ step: 'Formül', detail: `v = √(2·f·g·d), d = ${fmt(d.nom)} m → ${fmt(h.min)} – ${fmt(h.max)} km/sa` })
  uyari.push({ tur: 'bilgi', metin: 'Asfalt dışı yüzeylerde (çakıl, toprak, çim) değer farklıdır; f elle girilmelidir.' })
  return { durum: 'hesaplandi', nominal: surukleme(f.nom, d.nom, o.g), aralik: h, kapsayici: h, etiket: 'asgari-hiz' }
}

/* ───────────── 4.7 Yaya fırlatma ───────────── */

/** Searle: v_min = √(2μg S'/(1+μ²)), v_max = √(2μg S'); S' = S (ya da S − μH). km/sa. */
export function searle(mu: number, S: number, g: number, H = 0): { min: number; max: number } | null {
  const Sp = S - mu * H
  if (mu <= 0 || Sp <= 0) return null
  return { min: Math.sqrt((2 * mu * g * Sp) / (1 + mu * mu)) * KMS, max: Math.sqrt(2 * mu * g * Sp) * KMS }
}

function yasHesapla(dogum: unknown, tarih: string | undefined): number | null {
  const d = new Date(String(dogum ?? '')), t = new Date(String(tarih ?? ''))
  if (!dogum || Number.isNaN(d.getTime()) || Number.isNaN(t.getTime())) return null
  let y = t.getFullYear() - d.getFullYear()
  if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) y--
  return y
}

function yayaFirlatma(k: IzKaydi, o: IzOrtam, ayar: IzAyar, adim: Adim[], uyari: Uyari[]): Partial<IzSonuc> {
  const S = aralikCoz(k.firlatma, uzunlukTol(ayar))
  if (!S) return { durum: 'eksik-veri' }
  adim.push({ step: 'Fırlatma mesafesi', detail: `S = ${fmt(S.nom)} m (${fmt(S.min)} – ${fmt(S.max)}), çarpma noktasından yayanın durduğu yere` })
  // yaş grubu
  let grup: 'yetiskin' | 'cocuk' = k.yayaGrubu ?? 'yetiskin'
  if (!k.yayaGrubu) {
    const yaya = k.sahipTur === 'yaya' && k.sahipNo ? o.yayalar[k.sahipNo - 1] : undefined
    const yas = yasHesapla(yaya?.dogumTarihi, o.kazaTarihi)
    if (yas === null) uyari.push({ tur: 'bilgi', metin: 'Yayanın yaşı belirlenemedi (doğum tarihi / kaza tarihi); yetişkin katsayıları kullanıldı.' })
    else { grup = yas < ayar.cocukYasi ? 'cocuk' : 'yetiskin'; adim.push({ step: 'Yaş grubu', detail: `${yas} yaş → ${grup === 'cocuk' ? 'çocuk' : 'yetişkin'} (eşik ${ayar.cocukYasi})` }) }
  }
  const zemin = ayar.yayaZeminleri.find((z) => z.id === (k.yayaZemin ?? 'asfalt'))
  const muY = aralikCoz(k.yayaMu, bant(ayar.yayaMuBandi)) ?? (zemin?.mu != null ? { min: zemin.mu * (1 - ayar.yayaMuBandi), nom: zemin.mu, max: zemin.mu * (1 + ayar.yayaMuBandi) } : null)
  const modeller: ModelSonuc[] = []
  for (const m of ayar.firlatmaModelleri) {
    if (m.id === 'searle') {
      if (!m.aktif) { modeller.push({ id: m.id, ad: m.ad, min: null, max: null, durum: 'devre-disi' }); continue }
      if (!muY) { modeller.push({ id: m.id, ad: m.ad, min: null, max: null, durum: 'girdi-eksik', not: `${zemin?.ad ?? 'zemin'} için μ girilmemiş` }); continue }
      const H = ayar.searleYukseklik ? ayar.yayaH : 0
      const a = searle(muY.min, S.min, o.g, H), b = searle(muY.max, S.max, o.g, H), c2 = searle(muY.max, S.min, o.g, H), d2 = searle(muY.min, S.max, o.g, H)
      if (!a || !b) { modeller.push({ id: m.id, ad: m.ad, min: null, max: null, durum: 'girdi-eksik', not: 'S − μH ≤ 0' }); continue }
      const mn = Math.min(a.min, c2?.min ?? Infinity), mx = Math.max(b.max, d2?.max ?? 0)
      modeller.push({ id: m.id, ad: m.ad, min: mn, max: mx, durum: 'ok', not: `μ = ${fmt(muY.min)} – ${fmt(muY.max)}${H ? `, H = ${fmt(H)} m` : ''}` })
      adim.push({ step: 'Searle', detail: `v_min = √(2μgS/(1+μ²)), v_max = √(2μgS)${H ? ' (S → S − μH)' : ''}: ${fmt(mn)} – ${fmt(mx)} km/sa`, source: m.kaynak })
      continue
    }
    const g2: YayaGrubu = k.carpismaTipi === 'yuvarlanma' && m.katsayilar.yuvarlanma ? 'yuvarlanma' : grup
    const kat = m.katsayilar[g2]
    if (!m.aktif || !m.us || !kat) { modeller.push({ id: m.id, ad: m.ad, min: null, max: null, durum: m.aktif && m.us ? 'girdi-eksik' : 'devre-disi', not: !m.aktif || !m.us ? 'katsayı girilmemiş' : `${g2 === 'cocuk' ? 'çocuk' : g2 === 'yuvarlanma' ? 'yuvarlanmalı' : 'yetişkin'} için katsayı yok` }); continue }
    const mn = kat[0] * S.min ** m.us, mx = kat[1] * S.max ** m.us
    modeller.push({ id: m.id, ad: m.ad, min: mn, max: mx, durum: 'ok', not: `a = ${fmt(kat[0], 3)} – ${fmt(kat[1], 3)} (${g2 === 'cocuk' ? 'çocuk' : g2 === 'yuvarlanma' ? 'yuvarlanmalı' : 'yetişkin'})` })
    adim.push({ step: m.ad, detail: `v = a·S^${String(m.us).replace('.', ',')}: ${fmt(mn)} – ${fmt(mx)} km/sa`, source: m.kaynak })
  }
  const ok = modeller.filter((m) => m.durum === 'ok') as (ModelSonuc & { min: number; max: number })[]
  if (!ok.length) return { durum: 'eksik-veri', modeller }
  const kapsayici = { min: Math.min(...ok.map((m) => m.min)), max: Math.max(...ok.map((m) => m.max)) }
  const lo = Math.max(...ok.map((m) => m.min)), hi = Math.min(...ok.map((m) => m.max))
  const ortak = lo <= hi + 1e-9 ? { min: lo, max: hi } : null
  adim.push({ step: 'Sonuç', detail: `Kapsayıcı aralık ${fmt(kapsayici.min)} – ${fmt(kapsayici.max)} km/sa; ortak aralık ${ortak ? `${fmt(ortak.min)} – ${fmt(ortak.max)} km/sa` : 'yok (modeller örtüşmüyor)'}. Modeller ortalanmaz.` })
  uyari.push({ tur: 'bilgi', metin: 'Yaya fırlatma modelleri yüksek belirsizlik taşır (Bhalla vd. 2002); sonuç tek başına hız tespiti değildir.' })
  return { durum: 'hesaplandi', nominal: null, aralik: kapsayici, kapsayici, ortak, modeller, etiket: 'yaklasik-hiz' }
}

/* ───────────── Ana çözümleyici ───────────── */

export function izHesapla(k: IzKaydi, no: number, o: IzOrtam, ayar: IzAyar): IzSonuc {
  const adimlar: Adim[] = [], uyarilar: Uyari[] = []
  let r: Partial<IzSonuc>
  switch (k.tur) {
    case 'savrulma': r = savrulma(k, o, ayar, adimlar, uyarilar); break
    case 'fren-bilesik': case 'fren-kesintili': case 'abs': r = fren(k, o, ayar, adimlar, uyarilar); break
    case 'carpma-sonrasi': r = carpmaSonrasi(k, o, ayar, adimlar, uyarilar); break
    case 'motosiklet-kayma': r = motosiklet(k, o, ayar, adimlar, uyarilar); break
    case 'yaya-firlatma': r = yayaFirlatma(k, o, ayar, adimlar, uyarilar); break
    default: r = { durum: 'nitel', etiket: 'nitel' }
  }
  if (!k.kaynakBelge) uyarilar.push({ tur: 'uyari', metin: 'Kaynak belge belirtilmemiş (tutanak, kroki, fotoğraf…).' })
  if (r.durum === 'eksik-veri') uyarilar.push({ tur: 'uyari', metin: 'Hesap için gerekli ölçüm eksik.' })
  const out: IzSonuc = { izId: k.id, tur: k.tur, no, aralik: r.aralik ?? null, yontemBandi: r.yontemBandi, kapsayici: r.kapsayici ?? null, ortak: r.ortak, nominal: r.nominal ?? null, etiket: r.etiket ?? (HESAPLI_TURLER.includes(k.tur) ? 'yaklasik-hiz' : 'nitel'), modeller: r.modeller, senaryolar: r.senaryolar, adimlar, uyarilar, durum: r.durum ?? 'eksik-veri' }
  const limit = parseNumberTR(o.azamiHiz)
  const h = out.kapsayici
  if (h && limit !== undefined && out.etiket !== 'carpma-sonrasi-hiz') out.azami = h.max !== null && h.max < limit ? 'alti' : h.min > limit ? 'ustu' : 'kapsar'
  return out
}

export interface IzAnaliz {
  sonuclar: IzSonuc[]
  /** Çarpma noktası kanıt sıralaması (güvenilirlik sırasıyla) */
  poi: { kayit: IzKaydi; no: number; sira: number }[]
  genelUyarilar: Uyari[]
  /** GFH'de hesaplanan düz fren izi hızları (salt okunur; tekrar hesaplanmaz) */
  gfh: { surucu: number; hiz: number }[]
}

export function izAnalizi(c: Parameters<typeof ortamOlustur>[0] & { modules: Record<string, unknown> }, gfh: GfhAyar, ayar: IzAyar): IzAnaliz {
  const o = ortamOlustur(c, gfh)
  const { izler } = izVerisi(c)
  const sonuclar = izler.map((k, i) => izHesapla(k, i + 1, o, ayar))
  const sira = (t: IzTur) => { const i = ayar.poiSirasi.indexOf(t); return i < 0 ? 99 : i }
  const poi = izler.map((kayit, i) => ({ kayit, no: i + 1, sira: sira(kayit.tur) })).filter((p) => p.kayit.poiMesafe !== undefined).sort((a, b) => a.sira - b.sira || a.no - b.no)
  const genelUyarilar: Uyari[] = []
  for (const p of poi) if (p.kayit.tur === 'dokuntu' && (p.kayit.poiMesafe ?? 0) > ayar.dokuntuEsigi) genelUyarilar.push({ tur: 'bilgi', metin: `${p.no}. kayıt: döküntü alanı ÇN'ye ${fmt(p.kayit.poiMesafe!)} m (eşik ${fmt(ayar.dokuntuEsigi, 0)} m); döküntü genellikle ÇN'nin ilerisinde toplanır, ÇN tespitinde tek başına kullanılmamalıdır.` })
  // Lastik diş derinliği (araç alanı; Yönerge md. 50/b-2.6)
  o.araclar.forEach((a, i) => {
    const v = parseNumberTR(String(a?.lastikDisDerinligi ?? '').replace(/mm/i, '').trim())
    if (v === undefined) return
    const iki = /motosiklet|bisiklet|motorlu/i.test(String(a?.cinsi ?? ''))
    const sinir = iki ? ayar.disDerinligi.dorttenAz : ayar.disDerinligi.dortVeFazla
    if (v < sinir) genelUyarilar.push({ tur: 'uyari', metin: `${i + 1}. araç: lastik diş derinliği ${fmt(v, 1)} mm, alt sınır ${fmt(sinir, 1)} mm'nin altında (μ değeri düşebilir).` })
  })
  // Yük: yük izi kaydı olan araçlarda hesaplanan μ yük etkisini içermez
  const yukluAraclar = new Set(izler.filter((k) => k.tur === 'yuk' && k.sahipTur === 'arac' && k.sahipNo).map((k) => k.sahipNo!))
  izler.forEach((k, i) => { if (k.sahipTur === 'arac' && k.sahipNo && yukluAraclar.has(k.sahipNo) && HESAPLI_TURLER.includes(k.tur)) sonuclar[i].uyarilar.push({ tur: 'uyari', metin: 'Bu araçta yük izi kayıtlı: hesapta kullanılan μ yük etkisini içermez.' }) })
  // Düşük güvenli kaynak
  izler.forEach((k, i) => { if (/düşük/i.test(k.guven ?? '')) sonuclar[i].uyarilar.push({ tur: 'bilgi', metin: 'Ölçümün kaynak güveni düşük.' }) })
  const gfhHiz = cozumleHepsi(c as never, gfh).filter((a) => a.veriVar && typeof a.sonuc.frenIziHiz === 'number' && a.sonuc.frenIziHiz > 0).map((a) => ({ surucu: a.index + 1, hiz: a.sonuc.frenIziHiz as number }))
  return { sonuclar, poi, genelUyarilar, gfh: gfhHiz }
}

/** Öneri durumu (kart için): en kötü durum kazanır. */
export function oneriDurumu(kayitlar: IzKaydi[], sonuclar: IzSonuc[]): 'hesaplandi' | 'eksik-veri' | 'kosul-saglanmadi' | 'dusuk-guven' | null {
  const hes = sonuclar.filter((s) => s.durum !== 'nitel')
  if (!hes.length) return null
  if (hes.some((s) => s.durum === 'eksik-veri')) return 'eksik-veri'
  if (hes.some((s) => s.durum === 'kosul-saglanmadi')) return 'kosul-saglanmadi'
  if (kayitlar.some((k) => /düşük/i.test(k.guven ?? ''))) return 'dusuk-guven'
  return 'hesaplandi'
}
