/**
 * Sorumluluk Puanlaması — Trafik Kazası Bilirkişiliği 001.xlsb (SRNK → SKKİ → TKSR → KŞDZ → KNAT).
 *
 *   N   normatif toplam            = (1 + KD)·ΣP                      (SRNK!AS47; uygulamada normatif listeler)
 *   S   kaçınma puanı              = Σ f(senaryo)·N / kurum: taban × bilgi süresi çarpanı   (SKKİ!AM20 / AR90)
 *   Kurum / kuruluş tabanı boşsa Kurumlar / Kuruluşlar sayfasındaki tespitin kusur puanıdır (ΣO×Ş; modules/kurum-tespit/kusur)
 *   SN  suçun nevi                 = Σ 7 cevap (Evet 5 … Hayır 1)       (TKSR!AP20)
 *   KH  kaza hareketleri           = Σ 5 madde (1–5)                     (TKSR!AP87)
 *   Ç   çarpan                     = ORTALAMA(SN, KH) × 0,05             (TKSR!AR148 — Excel'de başvurular karışık, #57)
 *   AA  kanaat puanı               = KD>0 ? S·(1 + KD·Ç) − S·W/100 : S·(1 − W/100)   (KNAT!AA9)
 *   X   şiddet ağırlıklı (seçmeli) = AA × şiddet                         (KNAT!AA56, KŞDZ!AQ)
 *   %   hesaplanan oran            = X / ΣX                              (KNAT!AL56)
 *   etiket: X'e göre büyükten küçüğe sıra → ASLİ KUSUR, 1. TALİ, 2. TALİ …; X = 0 → KUSURSUZ   (KNAT!AL9)
 *
 * Bilirkişi her taraf için son oranı (%) girer; girilmişse etiketler son orana göre verilir. Hesap bilgi amaçlıdır.
 */
import { surucununAraci } from '@/engine/aracSurucu'
import content from '@content/modules/sorumluluk/content.json'
import { kusurMetni, type TarafCinsi } from '@/lib/kusurMetinleri'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { hesaplaListe, normalizeVeri, seciliListeler, type NormatifKapsam } from '@/engine/normatif'
import { computeKurumKacinma, kurumCarpanlari, computeSurucuKacinma, kacinmaOlcusu } from '@/modules/kacinma-mutalaa/compute'
import type { KacinmaData } from '@/modules/kacinma-mutalaa'
import { kacinmaTespitleri, tespitKusurlari, type TespitKusuru } from '@/modules/kurum-tespit/kusur'
import { anaAd, eskiKural, kimlik, type KurumBaglari } from '@/modules/kurum-tespit/kimlik'
import { TARAF_AYARI } from '@/modules/kurum-tespit/veri'

export const SR = content as unknown as SorumlulukIcerik
export interface SorumlulukIcerik {
  kaynak: string
  sucunNevi: { baslik: string; olcek: { puan: number; ad: string }[]; aciklama: string; surucuSorulari: string[]; zilyetSorulari: string[]; bilincliTaksirTanimi: string; not: string; kaynakHucre: string }
  kazaHareketi: { baslik: string; talimat: string; surucuOlcek: string[]; kurumOlcek: string[]; gruplar: { baslik: string; maddeler: { kod: string; metin: string }[] }[]; kurumGruplari: { baslik: string; maddeler: { kod: string; metin: string }[] }[]; delilSecenekleri: string[]; delilBaslik: string; kaynakHucre: string }
  carpan: { baslik: string; katsayi: number; aciklama: string; siniflar: { ad: string; min: number; max: number }[]; notlar: string[]; kaynakHucre: string }
  kacinma: { baslik: string; not: string }
  siddet: { baslik: string; etiketler: string[]; ulkeBaslik: string; olusumBaslik: string; karsilastirma: string[]; kaynakHucre: string }
  kanaat: { baslik: string; kusurEtiketleri: string[]; kusursuz: string; hakimNotu: string; riskNotu: string; kaynakHucre: string }
  hukuk: { tck22: string[]; tck137: string[]; tck137Baslik: string }
}

export { SORUMLULUK_VARSAYILAN, type SorumlulukAyar } from './ayar'
import { SORUMLULUK_VARSAYILAN, suretAyari } from './ayar'

export type TarafTuru = 'surucu' | 'kurum' | 'yaya' | 'ek'
export interface TarafGirdi {
  sucunNevi?: (number | null)[]; kazaHareketi?: Record<string, number | null>; delil?: string[]
  kd?: number | null; W?: number | null; siddet?: number | null; oran?: number | null
  S?: number | null; muteala?: string; dahil?: boolean
}
export interface EkTaraf { id: string; ad: string; tur: 'kurum' | 'yaya' | 'yolcu' | 'diger' }
/** cikarilanlar: değerlendirmeden kaldırılan otomatik tarafların anahtarları (sürücü / kurum / yaya dosyadan silinmez). */
export interface SorumlulukVeri extends KurumBaglari { taraflar?: Record<string, TarafGirdi>; ekTaraflar?: EkTaraf[]; cikarilanlar?: string[]; ulkeSiddet?: number | null; olusumSiddet?: number | null; genelMuteala?: string; raporaEkle?: boolean }

const num = (v: unknown): number | null => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null }
const topla = (a: (number | null | undefined)[]) => a.reduce<number>((t, x) => t + (num(x) ?? 0), 0)
const doluMu = (a: (number | null | undefined)[]) => a.some((x) => num(x) !== null)

/** Bilirkişi bu dosyada oran ya da mütalaa yazdı mı? ("Rapora ekle" kapalıysa uyarı için) */
export const kusurGirildi = (v: SorumlulukVeri | undefined): boolean =>
  !!v?.genelMuteala?.trim() || Object.values(v?.taraflar ?? {}).some((t) => (t.oran !== null && t.oran !== undefined) || !!t.muteala?.trim())

/* ---------- Excel formüllerinin karşılıkları (altın test: tests/golden/sorumluluk.test.ts) ---------- */

/** TKSR!AR148 (amaçlanan): ORTALAMA(dolu toplamlar) × katsayı; ikisi de boşsa 0. */
export function carpanHesapla(sn: number | null, kh: number | null, katsayi = SR.carpan.katsayi): number {
  const d = [sn, kh].filter((x): x is number => x !== null)
  return d.length ? (d.reduce((a, b) => a + b, 0) / d.length) * katsayi : 0
}
/** KNAT!AA9: KD>0 ise S·(1+KD·Ç) − S·W/100; değilse S·(1 − W/100). W pozitifse puanı azaltır, negatifse artırır. */
export function kanaatPuani(S: number, kd: number | null, carpan: number, W: number | null): number {
  const w = W ?? 0
  return kd !== null && kd > 0 ? S * (1 + kd * carpan) - (S * w) / 100 : S * (1 - w / 100)
}
/** TKSR!AA148:AJ148 bantları (Taksir 0-8 / Yükseltici 9-17 / Takdir Bilinçli 18-26 / Bilinçli taksir 27-35) */
export const sinifBul = (sn: number | null, adlar?: string[]) => (sn === null ? null : siniflar(adlar).find((b) => sn >= b.min && sn <= b.max) ?? null)
export const siniflar = (adlar?: string[]) => SR.carpan.siniflar.map((b, i) => ({ ...b, ad: adlar?.[i] ?? b.ad }))
/** KNAT!AL9: büyükten küçüğe sıra (RANK.EQ — eşitler aynı sırayı alır); 0 → KUSURSUZ */
export function etiketle(degerler: number[]): string[] {
  return degerler.map((x) => {
    if (!(x > 0)) return SR.kanaat.kusursuz
    const sira = 1 + degerler.filter((y) => y > x).length
    return SR.kanaat.kusurEtiketleri[sira - 1] ?? `${sira - 1}. TALİ KUSUR`
  })
}
/** Yüzdeleri tam sayıya yuvarlar, toplam 100 kalır (en büyük kalan yöntemi). */
export function yuzdeYuvarla(oranlar: number[]): number[] {
  const t = oranlar.reduce((a, b) => a + b, 0)
  if (!(t > 0)) return oranlar.map(() => 0)
  const ham = oranlar.map((o) => (o / t) * 100)
  const taban = ham.map(Math.floor)
  let kalan = 100 - taban.reduce((a, b) => a + b, 0)
  ham.map((h, i) => [h - taban[i], i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (kalan > 0) { taban[i]++; kalan-- } })
  return taban
}

/* ---------- Uygulamadaki verilerden taraflar ---------- */

/** Taraf için normatif toplam (seçili listelerin toplamı) ve ilk KD'li listenin KD'si. */
export function normatifOzeti(c: CaseData, kapsam: NormatifKapsam, index: number, settings: Settings) {
  const ent = (kapsam === 'surucu' ? c.suruculer : kapsam === 'yaya' ? c.yayalar : c.yolcular)[index] as Record<string, unknown> | undefined
  const veri = normalizeVeri(kapsam, ent?.normatif)
  const listeler = seciliListeler(kapsam, veri, settings.normatifOverrides)
  const sonuclar = listeler.map((l) => hesaplaListe(l, veri.kayit?.[l.id], c.kazaYeri.azamiHiz)).filter((r) => r.islem > 0)
  const toplam = sonuclar.reduce((a, r) => a + r.toplam, 0)
  const kdList = sonuclar.find((r) => r.kd !== null)
  return { toplam: sonuclar.length ? toplam : null, kd: kdList?.kd ?? null, listeler: sonuclar.map((r) => `${r.liste.ad.slice(0, 40)}: ${r.toplam.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`) }
}

/** Kaçınma temel kusur puanı (19!AR12): elle girilmişse o, değilse sürücünün normatif kural toplamı (SRNK!AS47). */
export function kacinmaTemel(c: CaseData, i: number, settings: Settings, tur: KacinmaKisi = 'surucu'): number | null {
  const ks = ((c.modules['kacinma-mutalaa'] ?? {}) as KacinmaData)[KACINMA_ANAHTAR[tur]]?.[i]
  return num(ks?.temelKusurPuani) ?? normatifOzeti(c, tur, i, settings).toplam
}
export type KacinmaKisi = 'surucu' | 'yaya' | 'yolcu'
export const KACINMA_ANAHTAR = { surucu: 'suruculer', yaya: 'yayalar', yolcu: 'yolcular' } as const

export interface Taraf {
  key: string; tur: TarafTuru; /** metin listelerinin tarafı: soru, hareket, delil, örnek */ cins: TarafCinsi; ad: string; altBilgi: string
  N: number | null; S: number; Skaynak: string; kd: number | null; kdKaynak: string
  sn: number | null; kh: number | null; carpan: number; sinif: string | null
  W: number; siddet: number | null; AA: number; X: number
  hesaplananOran: number; etiket: string; sonOran: number | null; sonEtiket: string
  dahil: boolean; uyarilar: string[]; girdi: TarafGirdi
  /** Kurumlar / Kuruluşlar sayfasındaki tespit */ tespit?: TespitKusuru
  /** tespitten geldi, Suçun Nevi ve Kaza Hareketleri'nde henüz cevap girilmedi: kusur tablosuna alınmaz */ bekliyor?: boolean
}
export interface SorumlulukSonuc { taraflar: Taraf[]; /** Suçun Nevi'de doldurulunca tabloya geçecek kurum / kuruluşlar */ bekleyenler: Taraf[]; cikarilanlar: { key: string; ad: string; altBilgi: string }[]; agirlikli: boolean; sonOranToplam: number | null; sonOranTamam: boolean; uyarilar: string[]; ulkeEtiket: string; olusumEtiket: string; karsilastirma: string; /** iki düzey aynı mı */ siddetEsit: boolean }

export function sorumlulukHesapla(c: CaseData, ayarlar: Settings): SorumlulukSonuc {
  const settings = suretAyari(c, ayarlar)
  const ayar = settings.sorumluluk ?? SORUMLULUK_VARSAYILAN
  const veri = (c.modules.sorumluluk ?? {}) as SorumlulukVeri
  const kac = (c.modules['kacinma-mutalaa'] ?? {}) as KacinmaData
  const g = (key: string): TarafGirdi => veri.taraflar?.[key] ?? {}
  /** Kurum / kuruluşun kusur değeri: elle, değilse Ayarlar'daki varsayılan (0 ya da boş: KD yok) */
  const kurumKd = (girdi: TarafGirdi, kurulus: boolean): { kd: number | null; kdKaynak: string } => {
    const elle = num(girdi.kd), v = (kurulus ? ayar.kurulusKd : undefined) ?? ayar.kurumKd
    return elle !== null ? { kd: elle, kdKaynak: 'elle' } : v > 0 ? { kd: v, kdKaynak: 'varsayılan (Ayarlar › Kusur Oranları)' } : { kd: null, kdKaynak: 'yok (Ayarlar\'da 0)' }
  }
  /** Aynı kurumun kayıtlarına ayrı ayrı girilenler: önce ilk anahtarınki geçerli */
  const birlesikGirdi = (keys: string[]): TarafGirdi => keys.reduceRight<TarafGirdi>((a, k) => ({ ...a, ...g(k) }), {})
  const ham: Omit<Taraf, 'AA' | 'X' | 'hesaplananOran' | 'etiket' | 'sonOran' | 'sonEtiket' | 'carpan' | 'sinif' | 'sn' | 'kh' | 'W' | 'siddet'>[] = []

  // Sürücüler: S = kaçınma puanı (temel puan boşsa sürücünün normatif toplamı)
  c.suruculer.forEach((s, i) => {
    const key = `surucu-${i}`, girdi = g(key), uy: string[] = []
    const no = normatifOzeti(c, 'surucu', i, settings)
    const ks = kac.suruculer?.[i] ?? {}
    const temel = num(ks.temelKusurPuani) ?? no.toplam
    const o = kacinmaOlcusu(ks, s)
    const r = computeSurucuKacinma({ aldigiYol: o.y, yolunZamani: o.t, temelKusurPuani: temel, senaryoPuanlari: ks.senaryoPuanlari ?? [] }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })
    if (no.toplam === null && num(ks.temelKusurPuani) === null) uy.push('Normatif kurallar doldurulmamış (Normatif Kurallar › Sürücü).')
    if (!doluMu(ks.senaryoPuanlari ?? [])) uy.push('Kazadan kaçınma senaryoları puanlanmamış: kaçınma puanı 0 (Excel SKKİ ile aynı).')
    const kd = num(girdi.kd) ?? no.kd
    ham.push({ key, tur: 'surucu', cins: 'surucu', ad: String(s.adi ?? '').trim() || `${i + 1}. Sürücü`, altBilgi: [`${i + 1}. sürücü`, c.araclar[surucununAraci(c, i) ?? -1]?.plaka].filter(Boolean).join(' · '),
      N: no.toplam, S: r.toplamKusur, Skaynak: `Kaçınma: ${r.senaryolar.filter((x) => x.durum === 'KAZADAN KAÇINABİLİRDİ').length} senaryoda kaçınabilirdi · temel puan ${temel ?? '—'}${num(ks.temelKusurPuani) === null && no.toplam !== null ? ' (normatif toplamdan)' : ''}`,
      kd, kdKaynak: num(girdi.kd) !== null ? 'elle' : no.kd !== null ? 'normatif listeden (1.SRC81 KD)' : '—', dahil: girdi.dahil ?? true, uyarilar: uy, girdi })
  })
  // Kurum / zilyet: S = taban × bilgi süresi çarpanı (SKKİ!AR90)
  const tespitler = tespitKusurlari(c, settings), eslesen = kacinmaTespitleri(kac.kurumlar ?? [], tespitler, c)
  const tespitMetni = (t: TespitKusuru) => `${[...new Set(t.kayitlar.map((k) => TARAF_AYARI[k.taraf].menu))].join(' ve ')} sayfasındaki tespit (${t.kalem} kalem)`
  const puansizUyarisi = (t: TespitKusuru) => (t.puansiz ? [`${t.puansiz} uygunsuz kalemde olasılık ve şiddet girilmemiş; puana katılmadı (${TARAF_AYARI[t.taraf].menu}).`] : [])
  ;(kac.kurumlar ?? []).forEach((k, i) => {
    const key = `kurum-${i}`, tespit = eslesen[i], elle = num(k.temelKusur), temel = elle ?? (tespit?.puan || null), uy: string[] = tespit && elle === null ? puansizUyarisi(tespit) : []
    // Tespit tarafına girilenler, aynı ad sonradan kaçınma sayfasına da eklenince kaybolmaz
    const girdi: TarafGirdi = birlesikGirdi(tespit ? [key, ...tespit.ids.map((id) => `tespit-${id}`)] : [key])
    const r = computeKurumKacinma({ temelKusur: temel, bilgiSuresi: k.bilgiSuresi, senaryoPuani: k.senaryoPuani ?? null, carpanlar: kurumCarpanlari(settings) }, { duzeltilmisAnlam: settings.duzeltmeler.kurumAnlam })
    if (temel === null) uy.push('Kurumun temel kusur puanı yok: Kurumlar / Kuruluşlar sayfasında aynı adla tespit yapın ya da Kazadan Kaçınma › Sorumlu kurum bölümünde elle yazın.')
    if (elle !== null && tespit?.puan) uy.push(`Kazadan Kaçınma'da elle yazılan temel kusur (${elle.toLocaleString('tr-TR')}) geçerli; tespitten gelen ${tespit.puan.toLocaleString('tr-TR')} puan için oradaki kutuyu boşaltın.`)
    ham.push({ key, tur: 'kurum', cins: k.tur === 'kurulus' ? 'kurulus' : 'kurum', ad: (eskiKural(c) ? String(k.kurum ?? '').trim() : anaAd(c, String(k.kurum ?? '').trim())) || `${i + 1}. ${k.tur === 'kurulus' ? 'Kuruluş' : 'Kurum'}`, altBilgi: [k.sube, k.zilyetlik].filter(Boolean).join(' · ') || (k.tur === 'kurulus' ? 'Sorumlu kuruluş' : 'Sorumlu kurum / zilyet'),
      N: temel, S: r.AR, Skaynak: `Taban ${temel?.toLocaleString('tr-TR') ?? '—'}${tespit?.puan && elle === null ? ` (${tespitMetni(tespit)})` : ''} × bilgi süresi (${k.bilgiSuresi || 'Belirsiz'})`,
      ...kurumKd(girdi, k.tur === 'kurulus'), dahil: girdi.dahil ?? true, uyarilar: uy, girdi, ...(tespit ? { tespit } : {}) })
  })
  // Kaçınma sayfasında olmayan kurum / kuruluş: tespit puanı doğrudan S olur; Suçun Nevi'de doldurulana kadar tabloya girmez
  tespitler.filter((t) => !eslesen.includes(t)).forEach((t) => {
    const girdi = birlesikGirdi(t.ids.map((id) => `tespit-${id}`)), dolu = doluMu(girdi.sucunNevi ?? []) || doluMu(Object.values(girdi.kazaHareketi ?? {}))
    ham.push({ key: t.key, tur: 'kurum', cins: t.taraf, ad: t.ad, altBilgi: t.birim || (t.taraf === 'kurulus' ? 'Sorumlu kuruluş' : 'Sorumlu kurum'), N: t.puan, S: t.puan, Skaynak: tespitMetni(t),
      ...kurumKd(girdi, t.taraf === 'kurulus'), dahil: girdi.dahil ?? true, uyarilar: t.puan ? puansizUyarisi(t) : [`Tespitte puan yok: ${TARAF_AYARI[t.taraf].menu} sayfasında uygunsuz kalemlere olasılık ve şiddet girin.`], girdi, tespit: t, bekliyor: !dolu })
  })
  // Kaçınma sayfasına birden çok yazılmış aynı kurum: tek taraf, en yüksek puan (toplanmaz)
  if (!eskiKural(c)) {
    const ilk = new Map<string, number>(), kaldirilan = new Set(veri.cikarilanlar ?? []), sil = new Set<string>()
    ;(kac.kurumlar ?? []).forEach((k, i) => {
      const id = kimlik(c, k.tur ?? 'kurum', k.kurum), key = `kurum-${i}`
      if (!id || kaldirilan.has(key)) return
      const ana = ilk.get(id)
      if (ana === undefined) { ilk.set(id, i); return }
      const a = ham.find((t) => t.key === `kurum-${ana}`)!, b = ham.find((t) => t.key === key)!, girdi = { ...b.girdi, ...a.girdi }
      const y = b.S > a.S ? b : a, d = y === b ? a : b
      Object.assign(a, { N: y.N, Skaynak: y.Skaynak, uyarilar: [...y.uyarilar, ...(d.S > 0 && d.S !== y.S ? [`Bu kurum Kazadan Kaçınma'da birden çok yazılmış; en yüksek puan (${y.S.toLocaleString('tr-TR')}) alındı, ${d.S.toLocaleString('tr-TR')} ayrıca eklenmedi.`] : [])],
        S: y.S, girdi, dahil: girdi.dahil ?? true, ...kurumKd(girdi, a.cins === 'kurulus'), tespit: a.tespit ?? b.tespit })
      sil.add(key)
    })
    for (let i = ham.length - 1; i >= 0; i--) if (sil.has(ham[i].key)) ham.splice(i, 1)
  }
  // Yayalar: Excel KNAT'ta yaya satırı yok — kaçınma senaryoları puanlandıysa kaçınma puanı, yoksa normatif (YYNK) toplamı S olur
  c.yayalar.forEach((y, i) => {
    const key = `yaya-${i}`, girdi = g(key)
    const no = normatifOzeti(c, 'yaya', i, settings)
    const ky = kac.yayalar?.[i]
    const kacinma = doluMu(ky?.senaryoPuanlari ?? []) ? computeSurucuKacinma({ aldigiYol: num(ky?.aldigiYol), yolunZamani: num(ky?.yolunZamani), temelKusurPuani: kacinmaTemel(c, i, settings, 'yaya'), senaryoPuanlari: ky?.senaryoPuanlari ?? [] }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan }).toplamKusur : null
    if (no.toplam === null && num(girdi.S) === null && kacinma === null) return
    ham.push({ key, tur: 'yaya', cins: 'yaya', ad: String((y as Record<string, unknown>).adSoyad ?? '').trim() || `${i + 1}. Yaya`, altBilgi: `${i + 1}. yaya`,
      N: no.toplam, S: num(girdi.S) ?? kacinma ?? no.toplam ?? 0, Skaynak: num(girdi.S) !== null ? 'elle' : kacinma !== null ? 'Kazadan kaçınma senaryoları' : 'Yaya normatif toplamı (Excel KNAT\'ta yaya satırı yok)',
      kd: num(girdi.kd), kdKaynak: num(girdi.kd) !== null ? 'elle' : '—', dahil: girdi.dahil ?? true, uyarilar: [], girdi })
  })
  // Ek taraflar (yolcu, kurum, diğer): S elle
  ;(veri.ekTaraflar ?? []).forEach((e) => {
    const key = `ek-${e.id}`, girdi = g(key)
    ham.push({ key, tur: 'ek', cins: e.tur === 'diger' ? 'surucu' : e.tur, ad: e.ad || 'Ek taraf', altBilgi: { kurum: 'Kurum / kuruluş', yaya: 'Yaya', yolcu: 'Yolcu', diger: 'Diğer' }[e.tur],
      N: null, S: num(girdi.S) ?? 0, Skaynak: 'elle', ...(e.tur === 'kurum' ? kurumKd(girdi, false) : { kd: num(girdi.kd), kdKaynak: num(girdi.kd) !== null ? 'elle' : '—' }), dahil: girdi.dahil ?? true,
      uyarilar: [...(num(girdi.S) === null ? ['Puan (S) girilmemiş.'] : []), ...(e.tur === 'kurum' && !eskiKural(c) && ham.some((t) => t.tur === 'kurum' && kimlik(c, 'kurum', t.ad) === kimlik(c, 'kurum', e.ad)) ? ['Aynı kurum tabloda zaten var; iki kez sayılmaması için elle eklenen bu tarafı kaldırın.'] : [])], girdi })
  })

  // Değerlendirmeden kaldırılan otomatik taraflar (geri eklenebilir)
  const cikSet = new Set(veri.cikarilanlar ?? [])
  const cikarilanlar = ham.filter((t) => cikSet.has(t.key)).map((t) => ({ key: t.key, ad: t.ad, altBilgi: t.altBilgi }))
  const sinifAdlari = kusurMetni(settings.listOverrides, 'nevi-sinif')
  const hepsi = ham.filter((t) => !cikSet.has(t.key)).map((t) => {
    const sn = doluMu(t.girdi.sucunNevi ?? []) ? topla(t.girdi.sucunNevi ?? []) : null
    const kh = doluMu(Object.values(t.girdi.kazaHareketi ?? {})) ? topla(Object.values(t.girdi.kazaHareketi ?? {})) : null
    const carpan = ayar.carpanKullan ? carpanHesapla(sn, kh, ayar.carpanKatsayisi) : 0
    const W = Math.max(-20, Math.min(20, num(t.girdi.W) ?? 0))
    const AA = t.dahil ? kanaatPuani(t.S, ayar.kdKullan ? t.kd : null, carpan, W) : 0
    return { ...t, sn, kh, carpan, sinif: sinifBul(sn, sinifAdlari)?.ad ?? null, W, siddet: num(t.girdi.siddet), AA }
  })
  const tam = hepsi.filter((t) => !t.bekliyor)
  const bekleyenler: Taraf[] = hepsi.filter((t) => t.bekliyor).map((t) => ({ ...t, X: 0, hesaplananOran: 0, etiket: '', sonOran: null, sonEtiket: '' }))
  const uyarilar: string[] = []
  const aktif = tam.filter((t) => t.dahil && t.AA > 0)
  const agirlikli = ayar.siddetAgirlikli && aktif.length > 0 && aktif.every((t) => t.siddet !== null && t.siddet > 0)
  if (ayar.siddetAgirlikli && aktif.length && !agirlikli) uyarilar.push('Şiddet düzeyi (KŞDZ) her taraf için girilmediğinden oran şiddet ağırlıksız hesaplandı (KNAT tablo 2).')
  const X = tam.map((t) => (t.dahil ? (agirlikli ? t.AA * (t.siddet ?? 0) : t.AA) : 0))
  const toplamX = X.reduce((a, b) => a + Math.max(0, b), 0)
  const hesaplanan = X.map((x) => (toplamX > 0 ? (Math.max(0, x) / toplamX) * 100 : 0))
  const etiketler = etiketle(X)
  const son = tam.map((t) => (t.dahil ? num(t.girdi.oran) : null))
  const girilen = son.filter((x, i) => x !== null && tam[i].dahil)
  const sonOranToplam = girilen.length ? girilen.reduce<number>((a, b) => a + (b ?? 0), 0) : null
  const sonOranTamam = girilen.length > 0 && girilen.length === tam.filter((t) => t.dahil).length && Math.abs((sonOranToplam ?? 0) - 100) < 0.01
  if (girilen.length && !sonOranTamam) uyarilar.push(`Bilirkişi oranları ${girilen.length < tam.filter((t) => t.dahil).length ? 'her taraf için girilmeli' : `toplamı %100 olmalı (şu an %${(sonOranToplam ?? 0).toLocaleString('tr-TR')})`}.`)
  const sonEtiketler = sonOranTamam ? etiketle(son.map((x) => x ?? 0)) : etiketler
  const taraflar: Taraf[] = tam.map((t, i) => ({ ...t, X: X[i], hesaplananOran: hesaplanan[i], etiket: t.dahil ? etiketler[i] : 'Değerlendirme dışı', sonOran: son[i], sonEtiket: t.dahil ? sonEtiketler[i] : 'Değerlendirme dışı' }))
  const siddetAdlari = kusurMetni(settings.listOverrides, 'siddet'), sonuclar = kusurMetni(settings.listOverrides, 'siddet-sonuc')
  const sE = (v: unknown) => { const n = num(v); return n !== null && n >= 1 && n <= 5 ? siddetAdlari[n - 1] : '' }
  const u = num(veri.ulkeSiddet), o = num(veri.olusumSiddet)
  const karsilastirma = u === null || o === null ? '' : u === o ? sonuclar[0] : u > o ? sonuclar[1] : sonuclar[2]
  return { taraflar, bekleyenler, cikarilanlar, agirlikli, sonOranToplam, sonOranTamam, uyarilar, ulkeEtiket: sE(u), olusumEtiket: sE(o), karsilastirma, siddetEsit: u !== null && u === o }
}
