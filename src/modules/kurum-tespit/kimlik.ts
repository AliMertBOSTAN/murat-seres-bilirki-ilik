/**
 * Aynı kurum hangi sayfada, nasıl yazılırsa yazılsın tek taraftır (Kazadan Kaçınma, Kurumlar, Kuruluşlar).
 *  - Büyük/küçük harf, boşluk, noktalama, "T.C.", "Büyük Şehir", "Belediye Başkanlığı", "KGM" farkları kendiliğinden aynı sayılır.
 *  - Benzer adlar yalnız sorulur; bilirkişinin kararı modules.sorumluluk içinde durur: ayniKurum (ad anahtarı → ana ad), farkliKurum (çift).
 * Sayfalardaki kayıtlar ve yazılan adlar değişmez.
 */
import { foldTR } from '@/engine/yerlesim'
import type { CaseData } from '@/model/case'
import { TARAF_AYARI } from './veri'
import { kayitlari } from './compute'

export interface KurumBaglari { ayniKurum?: Record<string, string>; farkliKurum?: string[] }
type Dosya = Pick<CaseData, 'modules' | 'rapor'>
const HARF: Record<string, string> = { Ü: 'U', Ş: 'S', Ğ: 'G', Ö: 'O', Ç: 'C', Â: 'A', Î: 'I', Û: 'U' }
export const kurumAnahtari = (ad: unknown): string => foldTR(String(ad ?? '')).replace(/[ÜŞĞÖÇÂÎÛ]/g, (h) => HARF[h]).replace(/^T\.?\s*C\.?\s+/, '').replace(/[^A-Z0-9]/g, '')
  .replace(/BELEDIYE(SI)?BASKANLIGI$/, 'BELEDIYESI').replace(/BUYUKSEHIRBELEDIYESI$/, 'BUYUKSEHIR').replace(/^KGM(?=$|\d)/, 'KARAYOLLARIGENELMUDURLUGU')

const baglar = (c: Pick<CaseData, 'modules'>): KurumBaglari => (c.modules?.sorumluluk ?? {}) as KurumBaglari
/** Bağlantı izlenerek geçerli ad; bağlantı yoksa kendisi */
export function anaAd(c: Dosya, ad: string): string {
  const b = baglar(c).ayniKurum ?? {}, gorulen = new Set<string>()
  let s = ad
  for (let k = kurumAnahtari(s); b[k] && !gorulen.has(k); k = kurumAnahtari(s)) { gorulen.add(k); s = b[k] }
  return s
}
/** Bu birleştirmeden önce alınmış suret eski kuralla kalır: yalnız aynı taraf ve birebir aynı ad */
export const eskiKural = (c: Dosya) => c.rapor?.ayniKurum === false
export const kimlik = (c: Dosya, taraf: string, ad: unknown): string => {
  const s = String(ad ?? '').replace(/\s+/g, ' ').trim()
  return !s ? '' : eskiKural(c) ? `${taraf}|${foldTR(s)}` : kurumAnahtari(anaAd(c, s)) || foldTR(s)
}

export interface KurumAdi { anahtar: string; /** geçerli ad */ ad: string; /** yazıldığı biçimler */ adlar: string[]; kaynaklar: string[] }
export function kurumAdlari(c: Dosya): KurumAdi[] {
  const out = new Map<string, KurumAdi>()
  const ekle = (ham: unknown, taraf: string, kaynak: string) => {
    const ad = String(ham ?? '').replace(/\s+/g, ' ').trim(), k = kimlik(c, taraf, ad)
    if (!k) return
    const x = out.get(k) ?? { anahtar: k, ad: anaAd(c, ad), adlar: [], kaynaklar: [] }
    if (!x.adlar.includes(ad)) x.adlar.push(ad)
    x.kaynaklar.push(kaynak); out.set(k, x)
  }
  const kac = (c.modules?.['kacinma-mutalaa'] as { kurumlar?: { tur?: string; kurum?: string }[] } | undefined)?.kurumlar ?? []
  kac.forEach((k) => ekle(k.kurum, k.tur ?? 'kurum', 'Kazadan Kaçınma'))
  for (const t of ['kurum', 'kurulus'] as const) kayitlari(c, t).forEach((r) => ekle(r.ad, t, TARAF_AYARI[t].menu))
  return [...out.values()]
}

const oz = (k: string) => k.replace(/(BELEDIYESI|BELEDIYE|GENELMUDURLUGU|BOLGEMUDURLUGU|MUDURLUGU|BASKANLIGI|LTDSTI|SANTICAS|TICAS|AS)$/, '')
const rakam = (k: string) => k.replace(/\D/g, '')
/** Tek harf fazla, eksik ya da farklı */
function tekHarf(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0; while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)
}
export function benzerMi(a: string, b: string): boolean {
  const x = oz(a), y = oz(b)
  if (rakam(a) !== rakam(b)) return false
  if (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))) return true
  return Math.min(a.length, b.length) >= 9 && tekHarf(a, b)
}
export const ciftAnahtari = (a: string, b: string) => [a, b].sort().join('|')
/** Aynı kurum olabilecek, henüz karar verilmemiş çiftler */
export function benzerler(c: Dosya): [KurumAdi, KurumAdi][] {
  const l = kurumAdlari(c), red = new Set(baglar(c).farkliKurum ?? []), out: [KurumAdi, KurumAdi][] = []
  l.forEach((a, i) => l.slice(i + 1).forEach((b) => { if (benzerMi(a.anahtar, b.anahtar) && !red.has(ciftAnahtari(a.anahtar, b.anahtar))) out.push([a, b]) }))
  return out
}
/** `ad`, `ana` ile aynı kurum sayılır */
export function bagla(b: KurumBaglari, ad: string, ana: string): Record<string, string> {
  const k = kurumAnahtari(ad), h = kurumAnahtari(ana), y = { ...b.ayniKurum }
  if (!k || !h || k === h) return y
  delete y[h]; y[k] = ana
  return y
}
