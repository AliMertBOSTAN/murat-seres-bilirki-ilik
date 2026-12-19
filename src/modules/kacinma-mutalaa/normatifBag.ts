/**
 * Kazadan Kaçınma ↔ sürücü normatif kuralları (19.12.2026, ürün sahibi kararı: "senaryoya eşle").
 *
 * Her sürücü kural maddesi bir ya da birkaç kaçınma senaryosuna eşlenir (0 SOLA kaçarak, 1 SAĞA kaçarak,
 * 2 Durup – fren yolu, 3 İleri hızlanarak, 4 Normatif hızla). İlk eşleme madde metninden (yoksa bağlı olduğu
 * başlıktan) anahtar sözcüklerle üretilir; yönetici Ayarlar › Katsayılar › Kazadan Kaçınma'dan değiştirir
 * (`settings.kacinmaEslesme`). İhlal edilen maddenin puanı eşlendiği senaryolara eşit bölünür. Bir senaryonun
 * normatif payı (senaryo puanı / ihlal toplamı) kaçınma çarpanına çevrilip senaryo puanı (1–4) ÖNERİLİR;
 * bilirkişi "Uygula" demeden senaryo puanı değişmez. Hiçbir senaryoya eşlenmeyen maddeler (park, ekipman,
 * genel davranış) yalnız temel kusur puanında kalır.
 */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { hesaplaListe, normalizeVeri, seciliListeler, listelerOf, type NormatifListe, type NormatifMadde } from '@/engine/normatif'
import { SENARYO_CARPANLARI_EXCEL } from './compute'

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')

/** Anahtar sözcük kuralları (sıra önemsiz; bir madde birden çok kurala uyabilir) */
const KURALLAR: { senaryolar: number[]; rx: RegExp }[] = [
  // Hız, takip mesafesi, fren / durma, kaygan zemin → durup-fren ve normatif hız
  { senaryolar: [2, 4], rx: /hız|takip mesafe|fren|dur(a|du|ma|abil)|yavaşla|mesafe bırak|sabitleyici|akuaplan|güvenli mesafe|kaygan|ıslak|buzl|görüş mesafe/ },
  // Şerit, sollama / geçme, manevra, direksiyon, ayna / kör nokta, dönüş → sola / sağa kaçış
  { senaryolar: [0, 1], rx: /şeri[td]|sollama|geçme|sola |sağa |manevra|direksiyon|kör nokta|ayna|dönüş|dön(dü|er|me)|yön değiştir|kaçış|refüj|banket|arkadan gelen/ },
  // Işık, yol verme, öncelik → durup-fren
  { senaryolar: [2], rx: /yol ver|kırmızı|dur (levha|işaret)|ışıklı|geçiş üstünlüğü|öncelik/ },
  // Hızlanma, kavşağı boşaltma, trafiğe katılma → ileri hızlanarak
  { senaryolar: [3], rx: /hızlan|ivmelen|kavşağı (boşalt|terk)|trafiğe (katıl|karış)|birleş/ },
]

const anahtarOf = (liste: NormatifListe, m: NormatifMadde) => `${liste.id}:${m.key}`

/** Madde metninden (yoksa başlığından) otomatik senaryo eşlemesi */
export function varsayilanEslesme(metin: string, baslik = ''): number[] {
  const bul = (t: string) => [...new Set(KURALLAR.filter((k) => k.rx.test(kucuk(t))).flatMap((k) => k.senaryolar))].sort()
  const s = bul(metin)
  return s.length ? s : bul(baslik)
}

/** Bir listenin maddeleri için (madde → başlık metni) */
function basliklar(liste: NormatifListe): Map<string, string> {
  const out = new Map<string, string>()
  let bas = ''
  for (const m of liste.maddeler) { if (m.baslik) bas = m.metin; else out.set(m.key, bas) }
  return out
}

/** Maddenin geçerli eşlemesi (yönetici değişikliği varsa o) */
export function maddeEslesmesi(liste: NormatifListe, m: NormatifMadde, settings: Pick<Settings, 'kacinmaEslesme'>, baslik?: string): number[] {
  return settings.kacinmaEslesme?.[anahtarOf(liste, m)] ?? varsayilanEslesme(m.metin, baslik ?? basliklar(liste).get(m.key) ?? '')
}

/** Yönetici editörü için: sürücü listelerinin tüm maddeleri ve eşlemeleri */
export function eslesmeTablosu(settings: Settings) {
  return listelerOf('surucu', settings.normatifOverrides).map((liste) => {
    const b = basliklar(liste)
    return { liste, maddeler: liste.maddeler.filter((m) => !m.baslik).map((m) => ({ m, anahtar: anahtarOf(liste, m), varsayilan: varsayilanEslesme(m.metin, b.get(m.key) ?? ''), eslesme: maddeEslesmesi(liste, m, settings, b.get(m.key)), degisti: settings.kacinmaEslesme?.[anahtarOf(liste, m)] !== undefined })) }
  })
}

export interface IhlalMaddesi { listeAd: string; metin: string; puan: number; senaryolar: number[] }
export interface SenaryoNormatif { puan: number; pay: number; maddeler: IhlalMaddesi[]; oneri: number | null }
export interface SurucuNormatifBagi { toplam: number; ihlaller: IhlalMaddesi[]; senaryolar: SenaryoNormatif[]; eslesmeyen: IhlalMaddesi[] }

/** Payı (0–1) kaçınma çarpanına çevirip en yakın senaryo puanını (1–4) önerir */
export function senaryoOnerisi(pay: number, duzeltilmisCarpan: boolean): number | null {
  if (!(pay > 0)) return null
  const hedef = 5 * pay
  const carpan = (p: number) => (duzeltilmisCarpan ? p : SENARYO_CARPANLARI_EXCEL[p])
  return [1, 2, 3, 4].reduce((en, p) => (Math.abs(carpan(p) - hedef) < Math.abs(carpan(en) - hedef) ? p : en), 1)
}

/** Sürücünün ihlal ettiği normatif maddeler ve kaçınma senaryolarına dağılımı */
export function surucuNormatifBagi(c: CaseData, i: number, settings: Settings): SurucuNormatifBagi {
  const veri = normalizeVeri('surucu', (c.suruculer[i] as Record<string, unknown> | undefined)?.normatif)
  const ihlaller: IhlalMaddesi[] = []
  for (const liste of seciliListeler('surucu', veri, settings.normatifOverrides)) {
    const r = hesaplaListe(liste, veri.kayit?.[liste.id], c.kazaYeri.azamiHiz)
    const b = basliklar(liste)
    for (const m of liste.maddeler) {
      const puan = r.puanlar[m.key]
      if (puan === undefined) continue
      ihlaller.push({ listeAd: liste.ad, metin: m.metin, puan, senaryolar: maddeEslesmesi(liste, m, settings, b.get(m.key)) })
    }
  }
  const toplam = ihlaller.reduce((a, x) => a + x.puan, 0)
  const senaryolar: SenaryoNormatif[] = [0, 1, 2, 3, 4].map((k) => {
    const maddeler = ihlaller.filter((x) => x.senaryolar.includes(k))
    const puan = maddeler.reduce((a, x) => a + x.puan / x.senaryolar.length, 0)
    const pay = toplam > 0 ? puan / toplam : 0
    return { puan, pay, maddeler, oneri: senaryoOnerisi(pay, settings.duzeltmeler.kacinmaCarpan) }
  })
  return { toplam, ihlaller, senaryolar, eslesmeyen: ihlaller.filter((x) => !x.senaryolar.length) }
}

/** Rapor için kısa madde metni */
export const kisaMadde = (metin: string, n = 70) => { const t = metin.replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t }
