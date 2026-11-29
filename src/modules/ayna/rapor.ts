/** Ayna Görüş Analizi rapor bölümü: A4 (AynaReportSection) ve DOCX aynı blok listesinden üretilir. */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { aynaAyarBirlestir, KATEGORI_AD, type AynaAyar } from './ayar'
import { aynaAnalizleri, araliklarMetni, aynaVerisi, fmt, sinifEtiketi, TARAF_AD, type AynaAnalizi, type SenaryoSonuc } from './compute'
import { TEKNIK_ETIKET } from './alanlar'

export const aynaAyari = (s: Pick<Settings, 'ayna'>): AynaAyar => aynaAyarBirlestir(s.ayna)
export const analizEt = (c: CaseData, s: Settings) => aynaAnalizleri(c, aynaAyari(s), s.gfh?.tepkiSuresi ?? 1.5)

/** {anahtar} yer tutucularını doldurur; bilinmeyenler olduğu gibi kalır. */
export const doldur = (t: string, d: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in d ? d[k] : m))

export const aracBasligi = (c: CaseData, i: number) => {
  const a = (c.araclar[i] ?? {}) as Record<string, unknown>
  const ek = [a.plaka, a.cinsi].map((x) => String(x ?? '').trim()).filter(Boolean).join(', ')
  return `${i + 1}. Araç${ek ? ` (${ek})` : ''}`
}

/** Değerlendirme paragrafı (esas senaryo) */
export function degerlendirmeMetni(c: CaseData, a: AynaAnalizi, ayar: AynaAyar): string {
  const v = aynaVerisi(c, a.index)
  const s = a.senaryolar[0]
  if (!s) return ayar.metinler.cumleler[a.etiket]
  const siniflar = s.fiili.siniflar.filter((k) => k.araliklar.length).map((k) => `${sinifEtiketi(k)} aynasının asgari görüş alanında ${araliklarMetni(k.araliklar)} s`)
  if (s.fiili.dogrudan.length) siniflar.push(`ön doğrudan görüş sektöründe ${araliklarMetni(s.fiili.dogrudan)} s`)
  return doldur(ayar.metinler.degerlendirme, {
    arac: aracBasligi(c, a.index), kategori: KATEGORI_AD(a.kategori), manevra: String(v.manevra ?? '—').toLocaleLowerCase('tr-TR'), hedef: String(v.hedef ?? '').trim() || String(v.hedefTur ?? 'hedef'),
    x0: fmt(Math.abs(s.x0)), konumX: s.x0 >= 0 ? 'önde' : 'geride', y0: fmt(Math.abs(s.y0)), konumY: s.y0 >= 0 ? 'solda' : 'sağda', P: fmt(s.P, 1),
    siniflar: siniflar.length ? `${siniflar.join(', ')} olmak üzere` : 'hiçbir asgari ayna alanında veya doğrudan görüş sektöründe bulunmamış;',
    gorunurSure: fmt(s.fiili.sureGorunur), disindaSure: fmt(s.fiili.sureDisinda), etiketCumlesi: ayar.metinler.cumleler[s.etiket],
  })
}

export function bayrakMetinleri(a: AynaAnalizi, ayar: AynaAyar): string[] {
  const b = ayar.metinler.bayraklar, out: string[] = []
  const s = a.senaryolar[0]
  if (a.bayraklar.omuzSure > 0) out.push(doldur(b.omuz, { sure: fmt(a.bayraklar.omuzSure) }))
  if (a.bayraklar.aSutunuSure > 0) out.push(doldur(b.aSutunu, { sure: fmt(a.bayraklar.aSutunuSure) }))
  if (a.pencereAlti) out.push(doldur(b.pencereAlti, { dg: fmt(a.pencereAlti.dg), hgerek: fmt(a.pencereAlti.hGerek, 3), hh: fmt(a.pencereAlti.hedefYukseklik) }))
  if (a.bayraklar.gozcu) out.push(b.gozcu)
  if (a.bayraklar.disbukey) out.push(b.disbukey)
  if (a.bayraklar.bsis || a.bayraklar.mois) out.push(doldur(b.bsis, { sure: [a.bayraklar.bsis && `R151: ${a.bayraklar.bsis}`, a.bayraklar.mois && `R159: ${a.bayraklar.mois}`].filter(Boolean).join('; ') }))
  if (s && s.fiili.ilkGorunme !== null) out.push(doldur(b.tepki, { ilk: fmt(s.fiili.ilkGorunme), tepki: fmt(a.tepki, 1) }))
  return out
}

const zamanSatirlari = (s: SenaryoSonuc): string[][] => [
  ...s.fiili.siniflar.map((k) => [sinifEtiketi(k), araliklarMetni(k.araliklar), fmt(k.araliklar.reduce((t, x) => t + x[1] - x[0], 0))]),
  ['Ön doğrudan görüş sektörü', araliklarMetni(s.fiili.dogrudan), fmt(s.fiili.dogrudan.reduce((t, x) => t + x[1] - x[0], 0))],
  ['Omuz kontrolü gerektiren bölge (varsayım açısı)', araliklarMetni(s.fiili.omuz), fmt(s.fiili.omuz.reduce((t, x) => t + x[1] - x[0], 0))],
  ['Görülebilir (birleşim)', araliklarMetni(s.fiili.gorunur), fmt(s.fiili.sureGorunur)],
  ['R46 asgari görüş alanı dışında geçen süre', '—', fmt(s.fiili.sureDisinda)],
]

export function aynaRaporModeli(c: CaseData, settings: Settings): RaporBlok[] {
  const ayar = aynaAyari(settings)
  const analiz = analizEt(c, settings).filter((a) => a.veriVar)
  const out: RaporBlok[] = [{ tur: 'baslik', metin: ayar.metinler.baslik }]
  if (!analiz.length) { out.push({ tur: 'paragraf', metin: 'Bu dosyada ayna görüş analizi için hedef ve manevra verisi girilmemiştir.' }); return out }
  const atif = analiz.find((a) => !a.kapsamDisi)?.seri.atif ?? ayar.seriTablosu[0]?.atif ?? 'UN R46'
  out.push({ tur: 'paragraf', metin: doldur(ayar.metinler.yontem, { atif }) })
  for (const a of analiz) {
    const v = aynaVerisi(c, a.index)
    const s = a.senaryolar[0]
    out.push({ tur: 'altbaslik', metin: `${aracBasligi(c, a.index)} — ${String(v.hedef ?? '').trim() || String(v.hedefTur ?? 'hedef')}: ${a.etiketMetni}` })
    out.push({ tur: 'tablo', etiketSutunu: true, satirlar: [
      ['Araç kategorisi', `${KATEGORI_AD(a.kategori)}${a.kategoriKaynak === 'cins' ? ' (araç cinsinden)' : ''}`],
      ['Uygulanan düzenleme', a.seri.atif],
      ['Manevra', String(v.manevra ?? '—')],
      ['Hedef', [v.hedef, v.hedefTur].map((x) => String(x ?? '').trim()).filter(Boolean).join(' — ') || '—'],
      ...(s ? [['Hedef konumu (t0)', `x = ${fmt(s.x0)} m, y = ${fmt(s.y0)} m (θ = ${fmt(s.theta0, 1)}°)`], ['Bağıl hız', `boyuna ${fmt(s.vx * 3.6, 1)} km/sa, yanal ${fmt(s.vy * 3.6, 1)} km/sa`], ['Kontrol aralığı', `${fmt(s.P, 1)} s`]] : []),
      ['Veri kaynağı', String(v.veriKaynagi ?? '—')],
    ] })
    if (a.kapsamDisi || !s) { out.push({ tur: 'paragraf', metin: ayar.metinler.cumleler[a.etiket] }); for (const u of a.uyarilar) out.push({ tur: 'paragraf', metin: `Not: ${u}`, italik: true }); continue }
    if (a.satirlar.length) out.push({ tur: 'tablo', basliklar: ['Ayna sınıfı', 'Taraf', 'Zorunlu', 'Teknik durum'], satirlar: a.satirlar.map((r) => [`Sınıf ${r.sinif}${r.ikameEdildi ? ` (Sınıf ${r.kullanilan} ile)` : ''}${r.cms ? ' (CMS)' : ''}`, TARAF_AD[r.fiziksel], r.zorunlu ? 'Evet' : 'Hayır', TEKNIK_ETIKET[r.durum]]) })
    out.push({ tur: 'tablo', basliklar: ['Alan', 'Aralık (t0 öncesi, s)', 'Süre (s)'], satirlar: zamanSatirlari(s) })
    out.push({ tur: 'paragraf', metin: degerlendirmeMetni(c, a, ayar) })
    if (s.azaldi) out.push({ tur: 'paragraf', metin: `Mevzuata uygun ve doğru ayarlı aynalarla görülebilir süre ${fmt(s.varsayimsal.sureGorunur)} s olacaktı; mevcut ayna durumuyla ${fmt(s.fiili.sureGorunur)} s'dir.` })
    if (a.senaryolar.length > 1) out.push({ tur: 'tablo', basliklar: ['Senaryo', 'x0 (m)', 'y0 (m)', 'Bağıl hız (km/sa)', 'Görülebilir (s)', 'R46 alanı dışında (s)', 'Sonuç'], satirlar: a.senaryolar.map((x) => [x.ad, fmt(x.x0), fmt(x.y0), fmt(x.vx * 3.6, 1), fmt(x.fiili.sureGorunur), fmt(x.fiili.sureDisinda), `${x.etiket} — ${ayar.etiketler[x.etiket]}`]) })
    for (const m of bayrakMetinleri(a, ayar)) out.push({ tur: 'paragraf', metin: m })
    for (const u of a.uyarilar) out.push({ tur: 'paragraf', metin: `Not: ${u}`, italik: true, kucuk: true })
    if (String(v.not ?? '').trim()) out.push({ tur: 'paragraf', metin: `Bilirkişi notu: ${String(v.not).trim()}` })
  }
  if (ayar.atiflar.length) out.push({ tur: 'tablo', basliklar: ['Mevzuat', 'Hüküm (özet)'], satirlar: ayar.atiflar.map((x) => [x.kod, x.metin]) })
  if (!ayar.kategoriTablosu.dogrulandi) out.push({ tur: 'paragraf', metin: ayar.metinler.dogrulanmadiNotu, italik: true, kucuk: true })
  out.push({ tur: 'paragraf', metin: ayar.metinler.dipnot, italik: true, kucuk: true })
  return out
}
