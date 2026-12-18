/**
 * 5.3 Aracın Marka – Renk – Tip Bilgileri (ST-02 kartı 4.4).
 * Excel'de (ST.02 vtbn1, "5. DURUM SINIFLANDIRMASI") üç yan yana tablodur:
 *   5.1 Marka / Model — kayıt alanları (Marka, Model, Model yılı, …)  → serbest metin
 *   5.2 Renk          — RNK kodlu renk durumu + "Ruhsat rengi: ....." gibi kayıt alanları
 *   5.3 Araç Tipi     — ATP kodlu gövde tipi
 * Veri Girişi'nde iki form: kayıt alanları (metin) ve seçimler (renk durumu, araç tipi). Ayrıntı
 * `araclar[i].markaRenkTipAyrinti` içinde tutulur; `araclar[i].markaRenkTip` (Grş 1!D118, kartın değeri) bunlardan oluşan özettir.
 */
import { FACTOR_BY_ID } from '@/content'

export const MRT_KART = 'arac-st02.aracin-marka-renk-tip-bilgileri'
export const MRT_AYRINTI = 'markaRenkTipAyrinti'

export interface MrtAlan { key: string; label: string }
export interface MrtSecim { key: string; grup: string; baslik: string; secenekler: { kod: string; ad: string }[] }
export interface MrtYapi { metinGruplari: { grup: string; baslik: string; alanlar: MrtAlan[] }[]; secimler: MrtSecim[] }

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }
/** "Model yılı" → "modelYili", "Araç Tipi / Gövde Tipi" → "aracTipiGovdeTipi" */
export function anahtar(metin: string): string {
  const w = metin.toLocaleLowerCase('tr-TR').replace(/[çğıiöşüâîû]/g, (ch) => TR[ch] ?? ch).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
  return w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x)).join('')
}
/** "5.2 — Renk" → "Renk" */
export const grupBasligi = (g: string) => g.replace(/^\s*\d+(\.\d+)*\s*[—–-]\s*/, '').trim()

let onbellek: MrtYapi | null = null
export function mrtYapisi(): MrtYapi {
  if (onbellek) return onbellek
  const st = FACTOR_BY_ID.get(MRT_KART)?.st02
  const metinGruplari = (st?.girdiAlanlari ?? []).map((g) => ({ grup: g.grup, baslik: grupBasligi(g.grup), alanlar: g.alanlar.map((label) => ({ key: anahtar(label), label })) }))
  const gruplar = [...new Set((st?.siniflar ?? []).map((s) => s.grup).filter(Boolean))]
  const secimler = gruplar.map((grup) => ({ key: anahtar(grupBasligi(grup)), grup, baslik: grupBasligi(grup), secenekler: st!.siniflar.filter((s) => s.grup === grup).map((s) => ({ kod: s.kod, ad: s.ad })) }))
  onbellek = { metinGruplari, secimler }
  return onbellek
}

type Ayrinti = Record<string, string | number | undefined>
/** Excel'den model yılı sayı gelebilir */
const dolu = (v: unknown): boolean => (typeof v === 'string' && v.trim() !== '') || (typeof v === 'number' && Number.isFinite(v))
const m = (v: unknown) => String(v).trim()

/** Özet (Grş 1!D118 değeri, raporda kartın değeri): "Renault Clio 1.5 (2018) · Renk: Beyaz (ruhsat: beyaz; fiilî: gri) · Tip: Hatchback" */
export function mrtOzeti(a: Ayrinti | undefined, yapi: MrtYapi = mrtYapisi()): string {
  if (!a) return ''
  const parca: string[] = []
  const [kimlik, ...digerMetin] = yapi.metinGruplari
  if (kimlik) {
    const v = (k: string) => (dolu(a[k]) ? m(a[k]) : '')
    // Ana kimlik: marka model versiyon (yıl); diğer kayıtlar (üretici, ticari tanım …) "etiket: değer" olarak
    const ANA = ['marka', 'model', 'versiyon']
    const yil = kimlik.alanlar.find((x) => x.key === 'modelYili')
    const ana = kimlik.alanlar.filter((x) => ANA.includes(x.key)).map((x) => v(x.key)).filter(Boolean)
    const diger = kimlik.alanlar.filter((x) => x !== yil && !ANA.includes(x.key) && v(x.key)).map((x) => `${x.label.toLocaleLowerCase('tr-TR')}: ${v(x.key)}`)
    const s = [ana.join(' '), yil && v(yil.key) ? `(${v(yil.key)})` : '', diger.length ? `— ${diger.join('; ')}` : ''].filter(Boolean).join(' ')
    if (s) parca.push(s)
  }
  for (const sec of yapi.secimler) {
    const ek = digerMetin.filter((g) => g.grup === sec.grup).flatMap((g) => g.alanlar).filter((x) => dolu(a[x.key])).map((x) => `${x.label.toLocaleLowerCase('tr-TR')}: ${m(a[x.key])}`)
    if (dolu(a[sec.key]) || ek.length) parca.push(`${sec.baslik}: ${dolu(a[sec.key]) ? m(a[sec.key]) : '—'}${ek.length ? ` (${ek.join('; ')})` : ''}`)
  }
  // Seçimi olmayan metin grupları
  for (const g of digerMetin.filter((g) => !yapi.secimler.some((s) => s.grup === g.grup))) {
    const ek = g.alanlar.filter((x) => dolu(a[x.key])).map((x) => `${x.label}: ${m(a[x.key])}`)
    if (ek.length) parca.push(ek.join('; '))
  }
  return parca.join(' · ')
}

/** Ayrıntı doluysa özeti yeniden yazar (içe aktarma ve düzenleme sonrası). Ayrıntı boşsa eski elle girilmiş değer korunur. */
export function mrtOzetiniGuncelle(arac: Record<string, unknown>): void {
  const a = arac[MRT_AYRINTI] as Ayrinti | undefined
  if (!a || !Object.values(a).some(dolu)) return
  arac.markaRenkTip = mrtOzeti(a)
}

/** Excel veri şablonu satırları (Araçlar sayfası, 5.3 özet satırından hemen sonra). */
export function mrtSablonAlanlari(): { path: string; label: string; options: string[] }[] {
  const y = mrtYapisi()
  const out: { path: string; label: string; options: string[] }[] = []
  for (const g of y.metinGruplari) for (const a of g.alanlar) out.push({ path: `araclar[].${MRT_AYRINTI}.${a.key}`, label: `Marka / renk / tip › ${g.baslik} — ${a.label}`, options: [] })
  for (const s of y.secimler) out.push({ path: `araclar[].${MRT_AYRINTI}.${s.key}`, label: `Marka / renk / tip › ${s.baslik}`, options: s.secenekler.map((x) => x.ad) })
  return out
}
