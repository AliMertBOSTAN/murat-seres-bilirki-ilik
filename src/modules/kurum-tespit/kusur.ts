/**
 * Kurumlar / Kuruluşlar'a eklenenler → Suçun Nevi ve Kaza Hareketleri → (orada cevap girilince) Tespit, Kanaat ve Kusur Oranları.
 *  - Adı ya da türü girilmiş her kayıt taraf olur; tespit bilgisi (tür, kalemler, puan) Suçun Nevi sayfasında görünür.
 *  - Puan = eksik ya da uygunsuz kalemlerin O × Ş toplamı × katsayı (Ayarlar › Katsayılar › Kusur Oranları). Sürücünün normatif toplamı da
 *    madde madde tehlike × risk toplamıdır; taraflar aynı yapıdaki puanla karşılaştırılır.
 *  - Aynı adı taşıyan kayıtlar tek taraftır. Ad, Kazadan Kaçınma'daki kurumla aynıysa o tarafın temel puanı olur (iki kez sayılmaz);
 *    orada elle temel kusur yazılmışsa o geçerlidir.
 */
import { foldTR } from '@/engine/yerlesim'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { durumAdlari, kayitlari, tespitHesapla, turler } from './compute'
import { TARAF_AYARI, type TespitTarafi } from './veri'

export interface TespitKusuru { key: string; /** birleşen kayıtların kimlikleri */ ids: string[]; taraf: TespitTarafi; ad: string; birim: string; puan: number; kalem: number; puansiz: number; /** kesim / tesis türleri */ turler: string[]; /** eksik ya da uygunsuz kalemler */ kalemler: string[] }
type Ayar = Pick<Settings, 'kurumTespit' | 'enabledModules' | 'sorumluluk' | 'listOverrides'>
const adKey = (s: unknown) => foldTR(String(s ?? '').replace(/\s+/g, ' '))

export function tespitKusurlari(c: CaseData, s: Ayar): TespitKusuru[] {
  // Bu bağlantıdan önce alınmış rapor sureti o günkü oranlarla kalır
  if (c.rapor?.tespitKusuru === false) return []
  const katsayi = s.sorumluluk.tespitKatsayisi, out = new Map<string, TespitKusuru>()
  for (const taraf of ['kurum', 'kurulus'] as const) {
    if (!s.enabledModules.includes(TARAF_AYARI[taraf].modul)) continue
    const adlar = turler(s, taraf), durum = durumAdlari(s)
    kayitlari(c, taraf).forEach((r, i) => {
      const x = tespitHesapla(r, s, taraf), puanli = x.satirlar.filter((y) => y.puan), puan = puanli.reduce((t, y) => t + y.puan!, 0) * katsayi
      const ad = String(r.ad ?? '').trim(), tur = adlar.find((y) => y.id === r.tur)?.ad
      if (!ad && !tur) return
      const uygunsuz = x.satirlar.filter((y) => y.uygunsuz).map((y) => `${y.k.kod} ${y.k.ad} (${durum[y.kayit.durum!].toLocaleLowerCase('tr-TR')}${y.puan ? `, ${y.puan} puan` : ''})`)
      const g = `${taraf}|${ad ? adKey(ad) : r.id}`, onceki = out.get(g)
      if (onceki) { onceki.ids.push(r.id); onceki.puan += puan; onceki.kalem += puanli.length; onceki.puansiz += x.puansiz; onceki.kalemler.push(...uygunsuz); if (tur && !onceki.turler.includes(tur)) onceki.turler.push(tur) } else out.set(g, { key: `tespit-${r.id}`, ids: [r.id], taraf, ad: ad || `${i + 1}. ${TARAF_AYARI[taraf].kisi}`, birim: String(r.birim ?? '').trim(), puan, kalem: puanli.length, puansiz: x.puansiz, turler: tur ? [tur] : [], kalemler: uygunsuz })
    })
  }
  return [...out.values()]
}
/** Kaçınma sayfasındaki kurumların sırasıyla eşleşen tespit (her tespit en çok bir kuruma) */
export function kacinmaTespitleri(kurumlar: { tur?: string; kurum?: string }[], tespitler: TespitKusuru[]): (TespitKusuru | undefined)[] {
  const bos = new Set(tespitler)
  return kurumlar.map((k) => { const t = [...bos].find((x) => adKey(k.kurum) && x.taraf === (k.tur ?? 'kurum') && adKey(x.ad) === adKey(k.kurum)); if (t) bos.delete(t); return t })
}
/** Kurumun temel kusuru: elle yazılan, yoksa eşleşen tespitin puanı */
export const kurumTemeli = (k: { temelKusur?: number | string | null }, t: TespitKusuru | undefined): number =>
  (k.temelKusur === undefined || k.temelKusur === null || k.temelKusur === '' ? t?.puan ?? 0 : Number(k.temelKusur))
