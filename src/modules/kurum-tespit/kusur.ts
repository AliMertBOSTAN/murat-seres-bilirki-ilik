/**
 * Kurumlar / Kuruluşlar'a eklenenler → Suçun Nevi ve Kaza Hareketleri → (orada cevap girilince) Tespit, Kanaat ve Kusur Oranları.
 *  - Adı ya da türü girilmiş her kayıt taraf olur; tespit bilgisi (tür, kalemler, puan) Suçun Nevi sayfasında görünür.
 *  - Puan = eksik ya da uygunsuz kalemlerin O × Ş toplamı × katsayı (Ayarlar › Katsayılar › Kusur Oranları). Sürücünün normatif toplamı da
 *    madde madde tehlike × risk toplamıdır; taraflar aynı yapıdaki puanla karşılaştırılır.
 *  - Aynı kurumun kayıtları (kimlik.ts) tek taraftır. Ad, Kazadan Kaçınma'daki kurumla aynıysa o tarafın temel puanı olur (iki kez sayılmaz);
 *    orada elle temel kusur yazılmışsa o geçerlidir.
 */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { durumAdlari, kayitlari, puanHesabi, tespitHesapla, turler } from './compute'
import { anaAd, eskiKural, kimlik } from './kimlik'
import { suretAyari } from '@/modules/sorumluluk/ayar'
import { TARAF_AYARI, type TespitTarafi } from './veri'

export interface TespitKusuru { key: string; /** birleşen kayıtların kimlikleri */ ids: string[]; /** aynı kayıtlar, sayfalarıyla */ kayitlar: { taraf: TespitTarafi; id: string }[]; taraf: TespitTarafi; ad: string; birim: string; puan: number; kalem: number; puansiz: number; /** kesim / tesis türleri */ turler: string[]; /** eksik ya da uygunsuz kalemler */ kalemler: string[] }
type Ayar = Pick<Settings, 'kurumTespit' | 'enabledModules' | 'sorumluluk' | 'listOverrides'>

export function tespitKusurlari(c: CaseData, ayar: Ayar): TespitKusuru[] {
  const s = suretAyari(c, ayar)
  // Bu bağlantıdan önce alınmış rapor sureti o günkü oranlarla kalır
  if (c.rapor?.tespitKusuru === false) return []
  const out = new Map<string, TespitKusuru>()
  for (const taraf of ['kurum', 'kurulus'] as const) {
    if (!s.enabledModules.includes(TARAF_AYARI[taraf].modul)) continue
    const adlar = turler(s, taraf), durum = durumAdlari(s)
    kayitlari(c, taraf).forEach((r, i) => {
      const x = tespitHesapla(r, s, taraf), puanli = x.satirlar.filter((y) => y.puan), puan = puanHesabi(x, s, taraf).kusur
      const ad = String(r.ad ?? '').trim(), tur = adlar.find((y) => y.id === r.tur)?.ad
      if (!ad && !tur) return
      const uygunsuz = x.satirlar.filter((y) => y.uygunsuz).map((y) => `${y.k.kod} ${y.k.ad} (${durum[y.kayit.durum!].toLocaleLowerCase('tr-TR')}${y.puan ? `, ${y.puan} puan` : ''})`)
      const g = ad ? kimlik(c, taraf, ad) : `kayit|${r.id}`, onceki = out.get(g)
      if (onceki) { onceki.ids.push(r.id); onceki.kayitlar.push({ taraf, id: r.id }); if (!onceki.birim) onceki.birim = String(r.birim ?? '').trim(); onceki.puan += puan; onceki.kalem += puanli.length; onceki.puansiz += x.puansiz; onceki.kalemler.push(...uygunsuz); if (tur && !onceki.turler.includes(tur)) onceki.turler.push(tur) } else out.set(g, { key: `tespit-${r.id}`, ids: [r.id], kayitlar: [{ taraf, id: r.id }], taraf, ad: (ad && !eskiKural(c) ? anaAd(c, ad) : ad) || `${i + 1}. ${TARAF_AYARI[taraf].kisi}`, birim: String(r.birim ?? '').trim(), puan, kalem: puanli.length, puansiz: x.puansiz, turler: tur ? [tur] : [], kalemler: uygunsuz })
    })
  }
  return [...out.values()]
}
/** Kaçınma sayfasındaki kurumların sırasıyla eşleşen tespit (her tespit en çok bir kuruma) */
export function kacinmaTespitleri(kurumlar: { tur?: string; kurum?: string }[], tespitler: TespitKusuru[], c: CaseData): (TespitKusuru | undefined)[] {
  const bos = new Set(tespitler)
  return kurumlar.map((k) => { const t = [...bos].find((x) => !!String(k.kurum ?? '').trim() && kimlik(c, x.taraf, x.ad) === kimlik(c, k.tur ?? 'kurum', k.kurum)); if (t) bos.delete(t); return t })
}
/** Kurumun temel kusuru: elle yazılan, yoksa eşleşen tespitin puanı */
export const kurumTemeli = (k: { temelKusur?: number | string | null }, t: TespitKusuru | undefined): number =>
  (k.temelKusur === undefined || k.temelKusur === null || k.temelKusur === '' ? t?.puan ?? 0 : Number(k.temelKusur))
