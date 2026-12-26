/**
 * Kavşak Analizi — saf hesaplar (React'siz). Yöntem: docs/moduller/kavsak-literatur.md §4.
 *  - Geçiş hakkı kural motoru: KTK md. 47 sırası (görevli > ışık > levha) → KTK md. 57 / Yönetmelik md. 109
 *  - Görüş ve kaçınma: durma mesafesi ve görüşe göre azami hız Görüş – Fren İzi – Hız modülünden (kopyalanmaz)
 *  - Görüş üçgeni: AASHTO (2018) §9.5, ISD = V/3,6 · t_g
 *  - Sinyal: ITE (2020) y = t + v/(2a + 2gG), r = (W + L)/v; Tip I / Tip II ikilem bölgesi
 * Sonuçlar kusur nitelendirmesi içermez.
 */
import { aracinSurucusu } from '@/engine/aracSurucu'
import { aracHizi } from '@/engine/aracOlcu'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { parseNumberTR } from '@/engine/excel-compat'
import { cozumleHepsi, hesapla, kontrolSatiri, type SurucuAnalizi } from '@/modules/gorus-fren-hiz/compute'
import type { KavsakAyar, KuralId, ManevraDurumu, TasarimTasiti } from './ayar'
import type { KavsakArac, KavsakKol, KavsakVeri, KavsakYaya } from './alanlar'

const G_VARSAYILAN = 9.81
const n = (v: unknown) => parseNumberTR(v)
const eq = (a: unknown, b: string) => String(a ?? '').trim().toLocaleLowerCase('tr-TR') === b.toLocaleLowerCase('tr-TR')
const evet = (v: unknown) => eq(v, 'Evet')
const norm360 = (x: number) => ((x % 360) + 360) % 360

/* ───────────── Sinyal (ITE) ───────────── */

/** ITE kinematik en az sarı süre (s). v m/s, a m/s², G ondalık eğim (+ yokuş yukarı). */
export function sariMin(v: number, p: { t: number; a: number; g?: number; G?: number }): number {
  return p.t + v / (2 * p.a + 2 * (p.g ?? G_VARSAYILAN) * (p.G ?? 0))
}
/** ITE tüm kırmızı (s): (W + L) / v */
export const tumKirmiziMin = (v: number, W: number, L: number) => (W + L) / v

export type IkilemSinif = 'durmaliydi' | 'gecebilirdi' | 'secenek' | 'ikilem'
export interface IkilemSonuc { x: number; v: number; xDur: number; xGec: number; sinif: IkilemSinif; tau: number; tipII: boolean }
/**
 * Tip I ikilem bölgesi (Gazis vd. 1960): x = sarı başladığında dur çizgisine mesafe (m), v (m/s), y = kurulu sarı (s).
 * xDur = v·t + v²/(2(a + gG)) konforlu durma; xGec = v·y sarı bitmeden dur çizgisine ulaşma (sabit hız).
 */
export function ikilem(x: number, v: number, y: number, p: { t: number; a: number; g?: number; G?: number; tipII: [number, number] }): IkilemSonuc {
  const xDur = v * p.t + (v * v) / (2 * (p.a + (p.g ?? G_VARSAYILAN) * (p.G ?? 0)))
  const xGec = v * y
  const durabilir = x >= xDur, girebilir = x <= xGec
  const sinif: IkilemSinif = durabilir && !girebilir ? 'durmaliydi' : !durabilir && girebilir ? 'gecebilirdi' : durabilir && girebilir ? 'secenek' : 'ikilem'
  const tau = x / v
  return { x, v, xDur, xGec, sinif, tau, tipII: tau >= p.tipII[0] && tau <= p.tipII[1] }
}

/* ───────────── Görüş üçgeni (AASHTO) ───────────── */

export interface UcgenSonuc { durum: ManevraDurumu; tasit: TasarimTasiti; tg: number; gerekli: number; olculen: number; yeterli: boolean; vIzin: number; V: number }
/** ISD = V/3,6 · t_g (m); t_g şerit ve eğim düzeltmeli. */
export function tgHesapla(durum: ManevraDurumu, tasit: TasarimTasiti, ayar: Pick<KavsakAyar, 'tg' | 'tgSeritEk' | 'tgEgimEk'>, opts: { anaYolSerit?: number; egim?: number } = {}): number {
  let tg = ayar.tg[durum][tasit]
  const serit = opts.anaYolSerit ?? 2
  const ek = tasit === 'binek' ? ayar.tgSeritEk.binek : ayar.tgSeritEk.kamyon
  // B1 / C2 sola dönüş: soldan, birden fazla olan her şerit; B3: ikiyi aşan her şerit
  if (durum === 'B1' || durum === 'C2') tg += Math.max(0, serit / 2 - 1) * ek
  if (durum === 'B3') tg += Math.max(0, serit - 2) * ek
  const egim = opts.egim ?? 0
  if (egim > ayar.tgEgimEk.esik && durum !== 'C2') tg += ayar.tgEgimEk[durum] * egim
  return tg
}
export function gorusUcgeni(V: number, olculen: number, durum: ManevraDurumu, tasit: TasarimTasiti, ayar: Pick<KavsakAyar, 'tg' | 'tgSeritEk' | 'tgEgimEk'>, opts: { anaYolSerit?: number; egim?: number } = {}): UcgenSonuc {
  const tg = tgHesapla(durum, tasit, ayar, opts)
  const gerekli = (V / 3.6) * tg
  return { durum, tasit, tg, gerekli, olculen, yeterli: olculen >= gerekli, vIzin: (olculen / tg) * 3.6, V }
}

/* ───────────── Görüş / kaçınma (GFH işlevleriyle) ───────────── */

export interface GorusSonuc { hiz: number; durma: number; gorus: number | null; durabilirdi: boolean | null; vMax: number | null }
/** Durma mesafesi GFH kontrolSatiri, görüşe göre azami hız GFH hesapla (Excel O sütunu) ile. v km/sa. */
export function gorusDegerlendir(p: { v: number; mu: number; t: number; egim?: number; gorus?: number; g?: number }): GorusSonuc {
  const g = p.g ?? G_VARSAYILAN
  const durma = kontrolSatiri(p.v, { mu: p.mu, tepkiSuresi: p.t, egim: p.egim, gorusMesafesi: p.gorus ?? 0, g }).durmaMesafesi
  if (p.gorus === undefined) return { hiz: p.v, durma, gorus: null, durabilirdi: null, vMax: null }
  const o = hesapla({ gorusMesafesi: p.gorus, mu: p.mu, tepkiSuresi: p.t, egim: p.egim ?? 0 }, g).gorusAzamiHiz
  return { hiz: p.v, durma, gorus: p.gorus, durabilirdi: p.gorus >= durma, vMax: o === '' ? null : o }
}

/* ───────────── Kural motoru ───────────── */

export type IsikDurum = 'izinli' | 'yasak' | 'sari-belirsiz' | 'bilinmiyor'
export type KontrolTuru = 'gorevli' | 'isik' | 'dur' | 'yolver' | 'yok'
export type Konum = 'sag' | 'sol' | 'karsi' | 'ayni' | null

/** Kural motorunun taraf girdisi (araç ya da yaya). */
export interface Taraf {
  ad: string
  tur: 'arac' | 'yaya'
  index: number
  kontrol: KontrolTuru
  /** Işıklı kolda ışık durumu (sarıda ikilem sonucu dahil) */
  isik?: IsikDurum
  isikNot?: string
  gorevli?: 'Geç' | 'Dur'
  hareket?: string
  anaYol?: boolean
  taliYol?: boolean
  bolunmus?: boolean
  gecisUstunlugu?: boolean
  rayli?: boolean
  motorsuz?: boolean
  traktor?: boolean
  donelIcinde?: boolean
  /** Yaya: kurala uygun geçiyor mu */
  yayaUygun?: boolean | null
}

export interface CiftSonuc { a: number; b: number; aAd: string; bAd: string; /** b tarafı yaya (a her zaman araç) */ yaya: boolean; hak: 'a' | 'b' | null; kural: KuralId | null; dayanak: string; etiket: string; notlar: string[] }

const donus = (h?: string) => !!h && /dönüş/i.test(h)
const duz = (h?: string) => eq(h, 'Düz')

/** Bir çift için ilk uygulanan kural. konumBA: B'nin A'ya göre konumu. */
export function gecisHakki(A: Taraf, B: Taraf, konumBA: Konum, ayar: Pick<KavsakAyar, 'kurallar' | 'etiketler'>): CiftSonuc {
  const out = (hak: 'a' | 'b' | null, kural: KuralId | null, notlar: string[] = []): CiftSonuc => ({
    a: A.index, b: B.index, aAd: A.ad, bAd: B.ad, yaya: A.tur === 'yaya' || B.tur === 'yaya', hak, kural, dayanak: kural ? ayar.kurallar[kural].dayanak : '', etiket: kural ? ayar.kurallar[kural].etiket : ayar.etiketler.belirlenemedi, notlar,
  })
  // Araç – yaya
  if (A.tur === 'yaya' || B.tur === 'yaya') {
    const [arac, yaya, yayaTaraf] = A.tur === 'yaya' ? [B, A, 'a' as const] : [A, B, 'b' as const]
    const aracTaraf = yayaTaraf === 'a' ? 'b' : 'a'
    if (yaya.yayaUygun === true) return out(yayaTaraf, 'yaya', arac.isik === 'yasak' ? ['Araç tarafı ışık beyanına göre kırmızıda.'] : [])
    if (yaya.yayaUygun === false) return out(aracTaraf, 'yaya-uymayan', ['Yaya kurala uygun geçmiyordu (yaya kırmızısı veya geçit dışı); yaya kuralları ayrıca değerlendirilmelidir (KTK md. 68).'])
    return out(null, null, ['Yayanın geçiş durumu (ışık / geçit) girilmedi.'])
  }
  // 1) Görevli
  if (A.gorevli && B.gorevli && A.gorevli !== B.gorevli) return out(A.gorevli === 'Geç' ? 'a' : 'b', 'gorevli')
  if (A.kontrol === 'gorevli' || B.kontrol === 'gorevli') return out(null, null, ['Görevli kontrollü kavşak: araçlara verilen işaretler (Geç / Dur) girilmedi.'])
  // 2) Işık
  if (A.kontrol === 'isik' || B.kontrol === 'isik') {
    if (A.kontrol !== B.kontrol) return out(null, null, ['Yalnız bir kol ışıklı: kontrol düzeni krokiden doğrulanmalı.'])
    const ia = A.isik ?? 'bilinmiyor', ib = B.isik ?? 'bilinmiyor'
    const notlar = [A.isikNot, B.isikNot].filter(Boolean) as string[]
    if (ia === 'izinli' && (ib === 'yasak')) return out('a', 'isik', notlar)
    if (ib === 'izinli' && (ia === 'yasak')) return out('b', 'isik', notlar)
    if (ia === 'sari-belirsiz' && ib === 'yasak') return out('a', 'isik', notlar)
    if (ib === 'sari-belirsiz' && ia === 'yasak') return out('b', 'isik', notlar)
    if (ia === 'izinli' && ib === 'izinli') {
      if (donus(A.hareket) && !donus(B.hareket)) return out('b', 'isik-donus', notlar)
      if (donus(B.hareket) && !donus(A.hareket)) return out('a', 'isik-donus', notlar)
      return out(null, null, [...notlar, 'Her iki tarafa da izin veren ışık beyanı: faz planı incelenmelidir.'])
    }
    if (ia === 'yasak' && ib === 'yasak') return out(null, null, [...notlar, 'Her iki taraf da kırmızı / durması gereken ışıkta: ayrıca değerlendirilmelidir.'])
    return out(null, null, [...notlar, 'Işık durumu (renk / sarıda durabilirlik) belirlenemedi.'])
  }
  // 3) Levha / yer işaretlemesi
  const yieldA = A.kontrol === 'dur' || A.kontrol === 'yolver', yieldB = B.kontrol === 'dur' || B.kontrol === 'yolver'
  if (yieldA !== yieldB) return out(yieldA ? 'b' : 'a', 'levha')
  const notlar = yieldA && yieldB ? ['Her iki kolda da yol verme levhası: genel kurallara göre değerlendirildi.'] : []
  // 4–10) KTK 57/1-b, Yönetmelik 109/b
  const ikili = (f: (t: Taraf) => boolean | undefined, kural: KuralId): CiftSonuc | null => {
    const fa = !!f(A), fb = !!f(B)
    return fa !== fb ? out(fa ? 'a' : 'b', kural, notlar) : null
  }
  const mulk = (t: Taraf) => eq(t.hareket, 'Mülkten / izden çıkış')
  const r = ikili((t) => t.gecisUstunlugu, 'b1-gecis-ustunlugu') ?? ikili((t) => t.rayli, 'b2-rayli') ?? ikili((t) => t.bolunmus, 'b4-bolunmus')
    ?? (A.anaYol && B.taliYol ? out('a', 'b5-tali', notlar) : B.anaYol && A.taliYol ? out('b', 'b5-tali', notlar) : null)
    ?? ikili((t) => t.donelIcinde, 'b6-donel')
    ?? (mulk(A) !== mulk(B) ? out(mulk(A) ? 'b' : 'a', 'b7-mulk', notlar) : null)
  if (r) return r
  if (donus(A.hareket) && duz(B.hareket)) return out('b', 'b8-donus', notlar)
  if (donus(B.hareket) && duz(A.hareket)) return out('a', 'b8-donus', notlar)
  // 11–12) KTK 57/1-c
  const c1 = ikili((t) => !t.motorsuz, 'c1-motorsuz'); if (c1) return c1
  const c2 = ikili((t) => !t.traktor, 'c2-traktor'); if (c2) return c2
  if (konumBA === 'sag') return out('b', 'c3-sagdan', notlar)
  if (konumBA === 'sol') return out('a', 'c3-sagdan', notlar)
  return out(null, null, [...notlar, konumBA === 'karsi' ? 'Taraflar karşılıklı kollardan geliyor; hareketler (dönüş / düz) girilmeli.' : konumBA === 'ayni' ? 'Taraflar aynı koldan geliyor: kavşak önceliği değil takip / geçme kuralları.' : 'Kol yönleri veya taraf konumu girilmedi.'])
}

/** B'nin A'ya göre konumu: kol açıları (kavşak merkezinden kola doğru azimut). */
export function konumHesapla(kolA: number, kolB: number, tolerans: number): Konum {
  const hA = norm360(kolA + 180)
  const rel = norm360(kolB - hA)
  if (rel <= tolerans || rel >= 360 - tolerans) return 'karsi'
  if (Math.abs(rel - 180) <= tolerans) return 'ayni'
  return rel < 180 ? 'sag' : 'sol'
}

/* ───────────── Dosya düzeyi analiz ───────────── */

export interface AracAnaliz {
  index: number; ad: string; kolNo: number | null; kol: KavsakKol | undefined; kontrol: KontrolTuru; hareket?: string
  hiz: number | null; hizKaynagi: 'kamera' | 'arac' | null; gorus: GorusSonuc | null; gfh: SurucuAnalizi | undefined
  ucgen: UcgenSonuc | null; ucgenOlculen: UcgenSonuc | null; ikilem: IkilemSonuc | null; ikilemSurucu: { xDur: number; durabilirdi: boolean } | null
  giris: 'kirmizi' | 'sari' | null; isik: IsikDurum | undefined; isikNot?: string
}
export interface SinyalAnaliz { v: number; vKmh: number; yMin: number; rMin: number | null; yKurulu: number; yVarsayilan: boolean; rKurulu: number | null; sariYeterli: boolean; kirmiziYeterli: boolean | null; W: number | null; G: number }
export interface KavsakSonuc {
  veriVar: boolean
  sinif: string[]
  celiskiler: string[]
  araclar: AracAnaliz[]
  ciftler: CiftSonuc[]
  sinyal: SinyalAnaliz | null
  uyarilar: string[]
}

export const kavsakVeri = (c: Pick<CaseData, 'modules'>): KavsakVeri => (c.modules?.kavsak ?? {}) as KavsakVeri
const aracKavsak = (a: Record<string, unknown> | undefined) => (a?.kavsak ?? {}) as KavsakArac
const yayaKavsak = (y: Record<string, unknown> | undefined) => (y?.kavsak ?? {}) as KavsakYaya

export function kolKontrolu(kol: KavsakKol | undefined, isikDurumu: string | undefined): KontrolTuru {
  const k = String(kol?.kontrol ?? '')
  if (eq(k, 'Görevli')) return 'gorevli'
  if (eq(k, 'Işık')) {
    if (eq(isikDurumu, 'Flaşör (yanıp sönen)')) return eq(kol?.flasor, 'Kırmızı') ? 'dur' : eq(kol?.flasor, 'Sarı') ? 'yolver' : 'yok'
    if (eq(isikDurumu, 'Çalışmıyor') || eq(isikDurumu, 'Işık yok')) return 'yok'
    return 'isik'
  }
  if (eq(k, 'DUR levhası')) return 'dur'
  if (eq(k, 'YOL VER levhası')) return 'yolver'
  return 'yok'
}

export function tasarimTasiti(cinsi: unknown, ayar: Pick<KavsakAyar, 'aracGrubu'>): TasarimTasiti {
  const c = String(cinsi ?? '')
  if (ayar.aracGrubu.kombine.includes(c)) return 'kombine'
  if (ayar.aracGrubu.tek.includes(c)) return 'tek'
  return 'binek'
}

/** Dosyanın kavşak analizi. */
export function kavsakHesapla(c: CaseData, settings: Pick<Settings, 'gfh' | 'kavsak'>): KavsakSonuc {
  const ayar = settings.kavsak
  const v = kavsakVeri(c)
  const kollar = v.kollar ?? []
  const uyarilar: string[] = []
  const g = settings.gfh.g ?? G_VARSAYILAN
  const gfh = cozumleHepsi(c as never, settings.gfh)
  const aracVeri = c.araclar.map((a) => aracKavsak(a))
  const veriVar = kollar.length > 0 || aracVeri.some((k) => Object.values(k).some((x) => x !== undefined && x !== ''))
  const isikli = kollar.some((k) => eq(k.kontrol, 'Işık'))

  // Sınıf (KVŞ etiketleri)
  const sinif: string[] = []
  if (kollar.length === 3) sinif.push('Üç kollu / T kavşak'); else if (kollar.length === 4) sinif.push('Dört kollu kavşak'); else if (kollar.length > 4) sinif.push('Çok kollu kavşak')
  if (evet(v.donel)) sinif.push('Dönel kavşak')
  const kontroller = kollar.map((k) => String(k.kontrol ?? ''))
  if (kontroller.some((k) => eq(k, 'Görevli'))) sinif.push('Trafik görevlisiyle kontrollü kavşak')
  else if (isikli) sinif.push('Işıklı kontrollü kavşak')
  else if (kontroller.some((k) => eq(k, 'DUR levhası') || eq(k, 'YOL VER levhası'))) sinif.push('Levhayla kontrollü kavşak')
  else if (kollar.length) sinif.push('Kontrolsüz kavşak')
  if (kollar.some((k) => /^Ana yol/i.test(String(k.yolTuru ?? '')))) sinif.push('Ana yol–tali yol düzeni')
  else if (kollar.length) sinif.push('Eşdeğer yol yaklaşımı')
  const celiskiler: string[] = []
  const kart = String((c.yolCevre as Record<string, unknown>).kavsak ?? '')
  if (kart && kollar.length) {
    if (/Kontrolsüz/i.test(kart) && sinif.some((s) => /kontrollü/i.test(s))) celiskiler.push(`2.27 kartında "${kart}" seçili; kollarda kontrol (levha / ışık / görevli) girilmiş.`)
    if (/Işıklı/i.test(kart) && !isikli) celiskiler.push(`2.27 kartında "${kart}" seçili; hiçbir kolda ışık yok.`)
  }

  // Sinyal
  const azami = n((c.kazaYeri as Record<string, unknown>).azamiHiz)
  const kavsakHizi = n((c.modules?.['kacinma-mutalaa'] as Record<string, unknown> | undefined)?.kavsakHizi)
  const vTasarimKmh = n(v.sinyal?.hiz) ?? (ayar.tasarimHizi === 'kavsak' ? kavsakHizi ?? azami : azami)
  const G = (n(v.sinyal?.egim) ?? 0) / 100
  const yGirilen = n(v.sinyal?.sari)
  const yKurulu = yGirilen ?? ayar.sariVarsayilan
  let sinyal: SinyalAnaliz | null = null
  if (isikli && vTasarimKmh && vTasarimKmh > 0) {
    const vs = vTasarimKmh / 3.6
    const W = n(v.sinyal?.W) ?? null
    const yMin = sariMin(vs, { t: ayar.ite.t, a: ayar.ite.a, g, G })
    const rMin = W !== null ? tumKirmiziMin(vs, W, ayar.ite.L) : null
    const rKurulu = n(v.sinyal?.tumKirmizi) ?? null
    sinyal = { v: vs, vKmh: vTasarimKmh, yMin, rMin, yKurulu, yVarsayilan: yGirilen === undefined, rKurulu, sariYeterli: yKurulu >= yMin, kirmiziYeterli: rMin !== null && rKurulu !== null ? rKurulu >= rMin : null, W, G }
    if (yMin > ayar.sariUst) uyarilar.push(`Hesaplanan en az sarı ${yMin.toFixed(2)} s, üst sınırı (${ayar.sariUst} s) aşıyor: fazlası tüm kırmızıya aktarılmalıdır (MUTCD / ITE uygulaması).`)
  } else if (isikli) uyarilar.push('Işıklı kavşak: sinyal hesabı için yaklaşım hızı (sinyal hızı ya da kaza yeri azami hızı) gerekli.')

  // Araç analizleri
  const araclar: AracAnaliz[] = c.araclar.map((a, i) => {
    const k = aracVeri[i]
    const kolNo = n(k.kol) ?? null
    const kol = kolNo !== null ? kollar[kolNo - 1] : undefined
    const kontrol = kolKontrolu(kol, v.isikDurumu)
    const s = gfh[aracinSurucusu(c, i) ?? -1]
    const kamera = s && typeof s.sonuc.kameraHiz === 'number' && s.sonuc.kameraHiz > 0 ? s.sonuc.kameraHiz : undefined
    const aracHiz = aracHizi(a)
    const hiz = kamera ?? aracHiz ?? null
    const mu = s?.girdi.mu ?? settings.gfh.mu, t = s?.girdi.tepkiSuresi ?? settings.gfh.tepkiSuresi, egim = s?.girdi.egim ?? 0
    const gorusM = n(k.gorusMesafesi) ?? s?.girdi.gorusMesafesi
    const gorus = hiz !== null ? gorusDegerlendir({ v: hiz, mu, t, egim, gorus: gorusM, g }) : null
    // İkilem ve kırmızıda giriş
    let ik: IkilemSonuc | null = null, ikS: AracAnaliz['ikilemSurucu'] = null
    const x = n(k.sariMesafe)
    if (sinyal && x !== undefined) {
      const vi = hiz !== null ? hiz / 3.6 : sinyal.v
      ik = ikilem(x, vi, sinyal.yKurulu, { t: ayar.ite.t, a: ayar.ite.a, g, G: sinyal.G, tipII: ayar.tipII })
      const dS = kontrolSatiri(vi * 3.6, { mu, tepkiSuresi: t, egim, gorusMesafesi: 0, g }).durmaMesafesi
      ikS = { xDur: dS, durabilirdi: x >= dS }
    }
    const giris = n(k.girisZamani)
    const girisSinif = sinyal && giris !== undefined ? (giris > sinyal.yKurulu ? 'kirmizi' : 'sari') : null
    // Işık durumu (kural motoru için)
    let isik: IsikDurum | undefined
    let isikNot: string | undefined
    if (kontrol === 'isik') {
      const renk = String(k.isik ?? '')
      if (girisSinif === 'kirmizi') { isik = 'yasak'; isikNot = `${i + 1}. araç dur çizgisini sarı başlangıcından ${giris} s sonra, kırmızıda geçti.` }
      else if (/^(Yeşil|Oklu yeşil)$/i.test(renk)) isik = 'izinli'
      else if (/^(Kırmızı|Oklu kırmızı)$/i.test(renk)) isik = 'yasak'
      else if (eq(renk, 'Sarı')) {
        if (ik) { isik = ik.sinif === 'durmaliydi' ? 'yasak' : 'izinli'; isikNot = `${i + 1}. araç sarıda: ${ayar.etiketler[ik.sinif]}.` }
        else isik = 'sari-belirsiz'
      } else isik = 'bilinmiyor'
    }
    // Görüş üçgeni: yol veren kol (DUR / YOL VER)
    let ucgen: UcgenSonuc | null = null, ucgenOlculen: UcgenSonuc | null = null
    const og = n(k.ucgenGorus)
    if ((kontrol === 'dur' || kontrol === 'yolver') && og !== undefined && azami) {
      const h = String(k.hareket ?? '')
      const durum: ManevraDurumu = kontrol === 'yolver' && donus(h) ? 'C2' : /Sola|Geri/i.test(h) ? 'B1' : /Sağa/i.test(h) ? 'B2' : 'B3'
      const tasit = tasarimTasiti(a.cinsi, ayar)
      const opts = { anaYolSerit: n(v.anaYolSerit) ?? 2, egim }
      ucgen = gorusUcgeni(azami, og, durum, tasit, ayar, opts)
    }
    return { index: i, ad: `${i + 1}. araç${a.plaka ? ` (${String(a.plaka)})` : ''}`, kolNo, kol, kontrol, hareket: k.hareket, hiz, hizKaynagi: kamera !== undefined ? 'kamera' : aracHiz !== undefined ? 'arac' : null, gorus, gfh: s, ucgen, ucgenOlculen, ikilem: ik, ikilemSurucu: ikS, giris: girisSinif, isik, isikNot }
  })
  // Görüş üçgeni ölçülen hızla: karşı taraftaki (hak sahibi) en yüksek ölçülen hız
  for (const a of araclar) if (a.ucgen) {
    const diger = araclar.filter((x) => x.index !== a.index && x.hiz !== null).map((x) => x.hiz as number)
    if (diger.length) a.ucgenOlculen = gorusUcgeni(Math.max(...diger), a.ucgen.olculen, a.ucgen.durum, a.ucgen.tasit, ayar, { anaYolSerit: n(v.anaYolSerit) ?? 2, egim: a.gfh?.girdi.egim ?? 0 })
  }

  // Taraflar ve çiftler
  const taraflar: (Taraf & { yon: number | null })[] = araclar.map((a) => {
    const k = aracVeri[a.index]
    const cinsi = String(c.araclar[a.index]?.cinsi ?? '')
    const kolYon = n(a.kol?.yon)
    const seyir = n(c.araclar[a.index]?.seyirYonu)
    return {
      ad: a.ad, tur: 'arac', index: a.index, kontrol: a.kontrol, isik: a.isik, isikNot: a.isikNot,
      gorevli: eq(k.gorevliIsareti, 'Geç') ? 'Geç' : eq(k.gorevliIsareti, 'Dur') ? 'Dur' : undefined,
      hareket: k.hareket, anaYol: /^Ana yol/i.test(String(a.kol?.yolTuru ?? '')), taliYol: eq(a.kol?.yolTuru, 'Tali yol'), bolunmus: evet(a.kol?.bolunmus),
      gecisUstunlugu: evet(k.gecisUstunlugu), rayli: evet(k.rayli), motorsuz: ayar.aracGrubu.motorsuz.includes(cinsi), traktor: ayar.aracGrubu.traktor.includes(cinsi),
      donelIcinde: eq(k.hareket, 'Dönel kavşak içinde'),
      yon: kolYon ?? (seyir !== undefined ? norm360(seyir + 180) : null),
    }
  })
  const yayaTaraflar: (Taraf & { yon: number | null })[] = c.yayalar.map((y, j) => {
    const k = yayaKavsak(y)
    const isik = String(k.isik ?? '')
    const yayaUygun = eq(isik, 'Yaya kırmızı') ? false : eq(isik, 'Yaya yeşil') ? true : evet(k.gecitte) ? true : eq(k.gecitte, 'Hayır') ? false : null
    return { ad: `${j + 1}. yaya`, tur: 'yaya', index: j, kontrol: 'yok', yayaUygun, yon: null }
  })
  const ciftler: CiftSonuc[] = []
  const katilan = taraflar.filter((t) => { const k = aracVeri[t.index]; return k.kol !== undefined && k.kol !== '' || !!k.hareket })
  for (let i = 0; i < katilan.length; i++) for (let j = i + 1; j < katilan.length; j++) {
    const A = katilan[i], B = katilan[j]
    let konum: Konum = null
    if (A.yon !== null && B.yon !== null) konum = konumHesapla(A.yon, B.yon, ayar.sagdanTolerans)
    else if (A.index === 0 && B.index === 1 && v.ciftKonum) konum = eq(v.ciftKonum, 'Sağdan') ? 'sag' : eq(v.ciftKonum, 'Soldan') ? 'sol' : eq(v.ciftKonum, 'Karşıdan') ? 'karsi' : null
    if (konum === 'ayni') continue
    ciftler.push(gecisHakki(A, B, konum, ayar))
  }
  for (const y of yayaTaraflar) {
    const k = yayaKavsak(c.yayalar[y.index])
    const kol = n(k.kol)
    if (kol === undefined && !k.isik && !k.gecitte) continue
    for (const A of katilan) {
      const r = gecisHakki(A, y, null, ayar)
      ciftler.push(r)
    }
  }
  if (isikli && sinyal?.yVarsayilan) uyarilar.push(`Kurulu sarı süre girilmedi: varsayılan ${ayar.sariVarsayilan} s (varsayım) kullanıldı.`)
  return { veriVar, sinif, celiskiler, araclar, ciftler, sinyal, uyarilar }
}
