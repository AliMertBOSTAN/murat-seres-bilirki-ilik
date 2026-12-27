/**
 * Rapordaki bölüm ve kart numaraları. Sol menüde her bölümün numarası sabittir; raporda ise yalnız rapora giren bölümler
 * sırayla numaralanır. Böylece kapatılan bölüm (ya da dosyada yolcu olmaması gibi boş kalan bölüm) raporda numara atlatmaz.
 *  - Kart kodları bölümün rapordaki numarasını taşır; bölüm içinde çıkarılan kart da boşluk bırakmaz. Aynı kart her kişide aynı kodu alır.
 *  - Hiçbir şey çıkarılmamışsa numaralar menüdekiyle aynıdır.
 *  - Bu kuraldan önce alınmış raporun dondurulmuş kopyası (rapor.numaralama 'eski') alındığı günkü numaralarla kalır.
 *  - Mahkeme şablonu kendi 1–7 numarasını kullanır; buradaki numaralar orada başlıktan atılır.
 */
import { groupTitle } from '@/engine/selectors'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { bolumNumarali, type RaporBolumu } from './rapor'

/** Araç ek tespitleri ve dorse, Araçlar bölümünün devamıdır */
const ORTAK_BOLUM: Record<string, string> = { 'arac-st02': 'arac', dorse: 'arac', 'yol-cevre': 'yol-elemanlari' }
const BAS_NO = /^\s*\d+(?:\s*\.+\s*\d+)*\s*\.*\s*/
export const basliktanNoAt = (s: string) => s.replace(BAS_NO, '').trim() || s.trim()
export const eskiNumaralama = (c: Pick<CaseData, 'rapor'>) => c.rapor?.numaralama === 'eski'

type Kartlar = Extract<RaporBolumu, { tur: 'kartlar' }>
const anahtari = (b: RaporBolumu): string | null =>
  b.tur === 'yer-zaman' ? b.tur : b.tur === 'normatif' ? 'normatif' : b.tur === 'kartlar' ? ORTAK_BOLUM[b.g] ?? b.g : b.tur === 'modul' && bolumNumarali(b.m) ? `modul-${b.m.manifest.id}` : null

/** Bir bölümün kartları → rapordaki kodlar. Üst madde ve alt kırılım (2.11 → 2.11.1) korunur. */
function kartKodlari(no: number, bolumler: Kartlar[]): Map<string, string> {
  const kartlar = new Map<string, number[]>()
  for (const k of bolumler.flatMap((b) => b.list)) {
    const kod = String(k.def.displayCode ?? '').trim()
    if (/^\d+(\.\d+)+\.?$/.test(kod) && !kartlar.has(k.def.id)) kartlar.set(k.def.id, kod.split('.').filter(Boolean).map(Number))
  }
  const sirali = [...kartlar].sort(([, a], [, b]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const f = (a[i] ?? 0) - (b[i] ?? 0); if (f) return f } return 0 })
  const ustu = (p: number[]) => `${p[0]}.${p[1]}`
  const adet = new Map<string, number>()
  for (const [, p] of sirali) adet.set(ustu(p), (adet.get(ustu(p)) ?? 0) + 1)
  const out = new Map<string, string>()
  let ust = 0, alt = 0, son = ''
  for (const [id, p] of sirali) {
    const u = ustu(p)
    if (p.length >= 3 && adet.get(u)! > 1) { if (u !== son) { ust++; alt = 0 } alt++; out.set(id, `${no}.${ust}.${alt}`) } else { ust++; alt = 0; out.set(id, `${no}.${ust}`) }
    son = u
  }
  return out
}

/** Plandaki bölümleri ve kartları rapordaki sıraya göre numaralar */
export function numarala(plan: RaporBolumu[], c: CaseData, settings: Settings): RaporBolumu[] {
  if (eskiNumaralama(c)) return plan.map((b) => (b.tur === 'normatif' ? { ...b, no: 7 } : b))
  const nolar = new Map<string, number>()
  for (const b of plan) { const a = anahtari(b); if (a && !nolar.has(a)) nolar.set(a, nolar.size + 1) }
  const kodlar = new Map([...nolar].map(([a, no]) => [a, kartKodlari(no, plan.filter((b): b is Kartlar => b.tur === 'kartlar' && anahtari(b) === a))]))
  /** Araçlar rapordaysa Araç Ek Tespitleri numarasız sürer; tek başına kaldıysa numarayı kendi alır */
  const ilkGrup = new Map<string, string>()
  for (const b of plan) if (b.tur === 'kartlar') { const a = anahtari(b)!; if (!ilkGrup.has(a)) ilkGrup.set(a, b.g) }
  return plan.map((b) => {
    const a = anahtari(b)
    if (!a) return b
    const no = nolar.get(a)!
    if (b.tur === 'normatif') return { ...b, no }
    if (b.tur === 'modul') return { ...b, baslik: `${no}. ${basliktanNoAt(b.baslik)}` }
    if (b.tur !== 'kartlar') return b
    const ad = basliktanNoAt(groupTitle(settings, b.g)), kod = kodlar.get(a)!
    return { ...b, ad: ilkGrup.get(a) === b.g ? `${no}. ${ad}` : ad, list: b.list.map((k) => {
      const yeni = kod.get(k.def.id), eski = String(k.def.displayCode ?? '').trim().replace(/\.$/, '')
      if (!yeni || yeni === eski || !k.def.title.trim().startsWith(eski)) return k
      const ek = k.result.ekDosyaBayragi
      return { ...k, def: { ...k.def, displayCode: `${yeni}.`, title: `${yeni}${k.def.title.trim().slice(eski.length)}` }, ...(ek?.includes(eski) ? { result: { ...k.result, ekDosyaBayragi: ek.replace(eski, yeni) } } : {}) }
    }) }
  })
}

/** Sonuç tablosu: rapordaki kartın rapordaki adı; rapora alınmamış kart, başka bir kartın numarasıyla karışmasın diye numarasız */
export function raporKartAdi(plan: RaporBolumu[], c: CaseData): (r: { factorId?: string; title: string }) => string {
  if (eskiNumaralama(c)) return (r) => r.title
  const ad = new Map(plan.flatMap((b) => (b.tur === 'kartlar' ? b.list.map((k): [string, string] => [k.def.id, k.def.title]) : [])))
  return (r) => ad.get(r.factorId ?? '') ?? basliktanNoAt(r.title)
}
