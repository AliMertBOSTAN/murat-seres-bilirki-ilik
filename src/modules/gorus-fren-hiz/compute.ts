/**
 * Görüş Mesafesi – Fren İzi – Hız Analizi (Gorus_Mesafesi_Fren_Izi_Hiz_Analiz_Sistemi.xlsx › 'Sürücü Analizi').
 *
 * `hesapla` Excel formüllerinin birebir karşılığıdır (boş hücre aritmetikte 0, IFERROR/IF("") davranışı dahil);
 * altın test tests/golden/gorus-fren-hiz.test.ts Excel'in önbellekteki sonuçlarıyla karşılaştırır.
 * `cozumle` uygulama katmanıdır: Veri Girişi'nde boş bırakılan sarı (parametre) hücreler Excel'deki gibi
 * varsayılanla dolar (varsayılanlar Ayarlar › Katsayılar), sınır dışı / Excel'e özgü durumlar uyarı olarak eklenir;
 * hiçbir uyarı sayıyı değiştirmez.
 */
import { surucununAraci } from '@/engine/aracSurucu'
import { aracFrenIzi, aracHizi, okunamayanHiz } from '@/engine/aracOlcu'
import content from '@content/modules/gorus-fren-hiz/content.json'
import { parseNumberTR } from '@/engine/excel-compat'
import { MU_VARSAYILAN, muBelirle, type MuSonuc, type MuTablosu } from './mu'

export const GFH = content as unknown as GfhContent
export interface GfhSutun { sutun: string; key: string; label: string; labelSatirli: string; birim: string | null; tur: 'olcum' | 'parametre' | 'hesap'; yorum: string | null; kaynak: string; sinir?: { min: number | null; max: number | null; operator: string | null; kaynak: string }; excelFormul?: string; varsayilan?: number }
export interface GfhContent {
  kaynak: string; baslik: string; not: string; aciklamaBaslik: string; sutunlar: GfhSutun[]
  kosulluBicim: { aralik: string; operator: string; deger: string; dolgu: string }[]
  onDegerlendirmeMetinleri: { kameraYok: string; gorusYok: string; gorusIcinde: string; gorusuAsiyor: string }
  excelSatirSayisi: number; g: number; minYavaslama: number
  ornekSatirlar: { satir: number; ad: string; girdi: Record<string, number | null> }[]
  aciklamalar: { no: number; baslik: string; metin: string; kaynak: string }[]
  kontrolTablosu: { baslik: string; not: string; basliklar: string[]; hizlar: number[]; gorusMesafesi: number; mu: number; tepkiSuresi: number; g: number; kaynak: string }
}

export type GirdiKey = 'gorusMesafesi' | 'frenIzi' | 'mu' | 'tepkiSuresi' | 'egim' | 'kameraMesafe' | 'kameraSure'
export type Girdi = Partial<Record<GirdiKey, number>>
export const SUTUN = new Map(GFH.sutunlar.map((s) => [s.key, s]))
export const GIRDI_SUTUNLARI = GFH.sutunlar.filter((s) => s.tur !== 'hesap')
export const CIKTI_SUTUNLARI = GFH.sutunlar.filter((s) => s.tur === 'hesap')

/** "" = Excel'deki boş metin sonucu */
export type Hucre = number | ''
export interface Sonuc {
  kameraHiz: Hucre; frenIziHiz: Hucre; etkinYavaslama: number; tepkiMesafesi: Hucre; frenMesafesi: Hucre; durmaMesafesi: Hucre
  gorusAzamiHiz: Hucre; gorusMarji: Hucre; onDegerlendirme: string
}

/** Excel'in birebir karşılığı. `g` ve en düşük yavaşlama varsayılanı Excel'den (9,81 / 0,01). */
export function hesapla(x: Girdi, g = GFH.g): Sonuc {
  const n = (v: number | undefined) => v ?? 0 // boş hücre aritmetikte 0
  const B = x.gorusMesafesi, C = x.frenIzi, D = n(x.mu), E = n(x.tepkiSuresi), F = n(x.egim), G = n(x.kameraMesafe), H = n(x.kameraSure)
  // I = IFERROR(G/H*3.6,"")
  const I: Hucre = H === 0 ? '' : (G / H) * 3.6
  // K = MAX(0.01, 9.81*(D+F/100))
  const K = Math.max(GFH.minYavaslama, g * (D + F / 100))
  // J = IF(OR(C="",K<=0),"",SQRT(2*K*C)*3.6)
  const J: Hucre = C === undefined || K <= 0 ? '' : Math.sqrt(2 * K * C) * 3.6
  // L = IF(I="","",I/3.6*E) · M = IF(I="","",(I/3.6)^2/(2*K)) · N = IF(I="","",L+M)
  const L: Hucre = I === '' ? '' : (I / 3.6) * E
  const M: Hucre = I === '' ? '' : (I / 3.6) ** 2 / (2 * K)
  const N: Hucre = I === '' ? '' : (L as number) + (M as number)
  // O = IF(OR(B="",B<=0,E<0),"",MAX(0,(-K*E+SQRT((K*E)^2+2*K*B))*3.6))
  const O: Hucre = B === undefined || B <= 0 || E < 0 ? '' : Math.max(0, (-K * E + Math.sqrt((K * E) ** 2 + 2 * K * B)) * 3.6)
  // P = IF(OR(B="",N=""),"",B-N)
  const P: Hucre = B === undefined || N === '' ? '' : B - N
  // Q = IF(I="",kameraYok,IF(B="",gorusYok,IF(N<=B,gorusIcinde,gorusuAsiyor)))
  const t = GFH.onDegerlendirmeMetinleri
  const Q = I === '' ? t.kameraYok : B === undefined ? t.gorusYok : (N as number) <= B ? t.gorusIcinde : t.gorusuAsiyor
  return { kameraHiz: I, frenIziHiz: J, etkinYavaslama: K, tepkiMesafesi: L, frenMesafesi: M, durmaMesafesi: N, gorusAzamiHiz: O, gorusMarji: P, onDegerlendirme: Q }
}

/** Hız Kontrol Tablosu satırı (Excel: B=A/3.6, D=B×C, E=9.81×μ, F=B²/(2E), G=D+F, H=görüş−G). */
export function kontrolSatiri(hiz: number, p: { mu: number; tepkiSuresi: number; gorusMesafesi: number; egim?: number; g?: number }) {
  const hizMs = hiz / 3.6
  const tepkiMesafesi = hizMs * p.tepkiSuresi
  // Excel tablosunda eğim yok (E = 9.81×0.6); sürücü parametreleri seçilirse eğim de Sürücü Analizi K formülüyle katılır
  const etkinYavaslama = p.egim ? Math.max(GFH.minYavaslama, (p.g ?? GFH.g) * (p.mu + p.egim / 100)) : (p.g ?? GFH.g) * p.mu
  const frenMesafesi = hizMs ** 2 / (2 * etkinYavaslama)
  const durmaMesafesi = tepkiMesafesi + frenMesafesi
  return { hiz, hizMs, tepkiSuresi: p.tepkiSuresi, tepkiMesafesi, etkinYavaslama, frenMesafesi, durmaMesafesi, marj: p.gorusMesafesi - durmaMesafesi }
}

/**
 * Hız Kontrol Tablosu'nun satırları, yolun azami hızına göre: `azamiMarj` = azami hızdaki durma mesafesi − bu hızdaki durma mesafesi
 * (+ sınırın altında, − sınırın üstünde). Azami hız ve tavsiye hız (Veri Girişi 1.10, azami hız önerisi) işaretlenir, listede yoksa kendi satırı eklenir. Görüş marjı (Excel H sütunu) aynen kalır.
 */
export function kontrolSatirlari(hizlar: number[], p: Parameters<typeof kontrolSatiri>[1], azamiHiz?: unknown, tavsiyeHiz?: unknown) {
  const oku = (x: unknown) => { const v = parseNumberTR(x); return v !== undefined && v > 0 ? kontrolSatiri(v, p) : undefined }
  const azami = oku(azamiHiz), tavsiye = oku(tavsiyeHiz)
  const ek = [azami, tavsiye].flatMap((r) => (r && !hizlar.includes(r.hiz) ? [r.hiz] : []))
  const liste = ek.length ? [...new Set([...hizlar, ...ek])].sort((a, b) => a - b) : hizlar
  return { azami, tavsiye, satirlar: liste.map((h) => { const r = kontrolSatiri(h, p); return { ...r, azamiMi: h === azami?.hiz, tavsiyeMi: h === tavsiye?.hiz, azamiMarj: azami ? azami.durmaMesafesi - r.durmaMesafesi : undefined } }) }
}

/** `mu`: tablo değeri belirlenemezse kullanılan yedek; asıl μ `muTablosu`ndan (araç grubu × yüzey koşulu). */
export interface GfhAyar { mu: number; tepkiSuresi: number; egim: number; g: number; kontrolGorus: number; kontrolHizlar: number[]; muTablosu: MuTablosu }
export const GFH_VARSAYILAN: GfhAyar = {
  mu: SUTUN.get('mu')!.varsayilan ?? 0.6, tepkiSuresi: SUTUN.get('tepkiSuresi')!.varsayilan ?? 1.5, egim: SUTUN.get('egim')!.varsayilan ?? 0,
  g: GFH.g, kontrolGorus: GFH.kontrolTablosu.gorusMesafesi, kontrolHizlar: GFH.kontrolTablosu.hizlar, muTablosu: MU_VARSAYILAN,
}

export interface Uyari { tur: 'uyari' | 'bilgi'; metin: string; aciklamaNo?: number }
export interface SurucuAnalizi {
  index: number; veriVar: boolean; girdi: Girdi
  kaynak: Partial<Record<GirdiKey, 'girildi' | 'varsayilan' | 'surucu' | 'tablo' | 'arac'>>
  sonuc: Sonuc; uyarilar: Uyari[]
  /** μ'nün nasıl belirlendiği (araç grubu × yüzey koşulu) */
  muBilgi: MuSonuc
  /** Veri Girişi › Araçlar'daki hızla durma mesafesi (kamera hızından ayrı gösterilir; Excel sütunlarına karışmaz) */
  aracHiz?: ReturnType<typeof kontrolSatiri>
}
/** Dosya düzeyindeki bağlam: azami hız, sürücünün aracı (sürücü i ↔ araç i), yol yüzeyi, hava durumu. */
export interface GfhOrtam { azamiHiz?: unknown; aracCinsi?: unknown; yolYuzeyi?: unknown; havaDurumu?: unknown; /** Veri Girişi › Araçlar: hız ve fren izi uzunluğu */ aracHiz?: number; aracFrenIzi?: number; okunamayanHiz?: string }

const fmt = (v: number, d = 2) => v.toLocaleString('tr-TR', { maximumFractionDigits: d })

/** Sürücü verisinden (suruculer[i].gfh) girdiyi çözümler, Excel hesabını yapar, uyarıları ekler. */
export function cozumle(surucu: Record<string, unknown> | undefined, index: number, ayar: GfhAyar, ortam: GfhOrtam = {}): SurucuAnalizi {
  const azamiHiz = ortam.azamiHiz
  // μ veri girişinde yazılmaz: araç grubu × yüzey koşulu tablosundan (Ayarlar › Katsayılar)
  const muBilgi = muBelirle(ayar.muTablosu ?? MU_VARSAYILAN, ortam)
  const raw = ((surucu?.gfh ?? {}) as Record<string, unknown>)
  const girdi: Girdi = {}
  const kaynak: SurucuAnalizi['kaynak'] = {}
  const uyarilar: Uyari[] = []
  for (const s of GIRDI_SUTUNLARI) {
    const k = s.key as GirdiKey
    if (k === 'mu') { girdi.mu = muBilgi.mu ?? ayar.mu; kaynak.mu = muBilgi.mu !== null ? 'tablo' : 'varsayilan'; continue }
    const v = parseNumberTR(raw[k])
    if (v !== undefined) { girdi[k] = v; kaynak[k] = 'girildi'; continue }
    if (k === 'frenIzi' && ortam.aracFrenIzi !== undefined) { girdi[k] = ortam.aracFrenIzi; kaynak[k] = 'arac'; continue }
    if (s.tur === 'parametre') {
      // Tepki süresi: Güneş modülüyle ortak sürücü reaksiyon süresi girilmişse o kullanılır
      const ortak = k === 'tepkiSuresi' ? parseNumberTR(surucu?.reaksiyonSuresi) : undefined
      if (ortak !== undefined) { girdi[k] = ortak; kaynak[k] = 'surucu' } else { girdi[k] = ayar[k as 'mu' | 'tepkiSuresi' | 'egim']; kaynak[k] = 'varsayilan' }
    }
  }
  const veriVar = GIRDI_SUTUNLARI.some((s) => s.tur === 'olcum' && girdi[s.key as GirdiKey] !== undefined)
  // Excel veri doğrulama sınırları (Excel girişi reddeder; uygulama uyarır)
  for (const s of GIRDI_SUTUNLARI) {
    const v = girdi[s.key as GirdiKey]
    if (v === undefined || !s.sinir) continue
    if ((s.sinir.min !== null && v < s.sinir.min) || (s.sinir.max !== null && v > s.sinir.max))
      uyarilar.push({ tur: 'uyari', metin: `${s.label}: ${fmt(v)} Excel'in izin verdiği aralığın dışında (${s.sinir.min ?? '−∞'} – ${s.sinir.max ?? '∞'}).` })
  }
  const sonuc = hesapla(girdi, ayar.g)
  const aracHiz = ortam.aracHiz ? kontrolSatiri(ortam.aracHiz, { mu: girdi.mu ?? ayar.mu, tepkiSuresi: girdi.tepkiSuresi ?? ayar.tepkiSuresi, egim: girdi.egim, gorusMesafesi: girdi.gorusMesafesi ?? 0, g: ayar.g }) : undefined
  if (ortam.okunamayanHiz) uyarilar.push({ tur: 'bilgi', metin: `Veri Girişi'ndeki araç hızı "${ortam.okunamayanHiz}" sayıya çevrilemedi, hesaba katılmadı; tek değer yazın (ör. 70).` })
  if (!veriVar) return { index, veriVar, girdi, kaynak, sonuc, uyarilar, muBilgi, aracHiz }
  if (kaynak.frenIzi === 'arac') uyarilar.push({ tur: 'bilgi', metin: `Fren izi uzunluğu Veri Girişi › Araçlar'dan alındı (${fmt(girdi.frenIzi!)} m).` })
  if (muBilgi.mu !== null) uyarilar.push({ tur: 'bilgi', aciklamaNo: 3, metin: `Sürtünme katsayısı μ = ${fmt(muBilgi.mu)} sistemce belirlendi: ${muBilgi.aciklama}${ayar.muTablosu?.taslak ? ' — tablo taslak (literatür), Ayarlar › Katsayılar\'dan doğrulanmalı' : ''}.` })
  else uyarilar.push({ tur: 'uyari', aciklamaNo: 3, metin: `Sürtünme katsayısı tablodan belirlenemedi (${muBilgi.eksik.join('; ')}); yedek değer μ = ${fmt(ayar.mu)} kullanıldı.` })
  if (kaynak.frenIzi === 'girildi' && ortam.aracFrenIzi !== undefined && ortam.aracFrenIzi !== girdi.frenIzi) uyarilar.push({ tur: 'bilgi', metin: `Fren izi iki yerde farklı: Araçlar'da ${fmt(ortam.aracFrenIzi)} m, bu modülde ${fmt(girdi.frenIzi!)} m. Hesapta modüldeki değer kullanıldı; Araçlar'daki değeri kullanmak için modüldekini boşaltın.` })
  const varsayilan = (['tepkiSuresi', 'egim'] as const).filter((k) => kaynak[k] === 'varsayilan')
  if (varsayilan.length) uyarilar.push({ tur: 'bilgi', aciklamaNo: 3, metin: `Varsayılan parametre kullanıldı: ${varsayilan.map((k) => `${SUTUN.get(k)!.label} = ${fmt(girdi[k]!)}`).join(', ')}. Dayanağı ayrıca kaydedilmelidir.` })
  if (kaynak.tepkiSuresi === 'surucu') uyarilar.push({ tur: 'bilgi', metin: `Tepki süresi sürücünün reaksiyon süresinden alındı (${fmt(girdi.tepkiSuresi!)} sn; Güneş modülüyle ortak).` })
  if (girdi.kameraMesafe === undefined && girdi.kameraSure !== undefined && girdi.kameraSure !== 0)
    uyarilar.push({ tur: 'uyari', metin: 'Kamera mesafesi boş, zaman aralığı dolu: Excel bu durumda kamera hızını 0 km/sa hesaplar ve ön değerlendirme yanıltıcı olur (tutarsızlık #50).' })
  const yavas = ayar.g * ((girdi.mu ?? 0) + (girdi.egim ?? 0) / 100)
  if (yavas < GFH.minYavaslama) uyarilar.push({ tur: 'uyari', aciklamaNo: 7, metin: `μ + eğim/100 ≤ 0: etkin yavaşlama ${fmt(GFH.minYavaslama)} m/sn²'ye sabitlendi (Excel MAX); fren ve durma mesafeleri gerçekçi değildir (tutarsızlık #52).` })
  if (girdi.frenIzi === undefined || girdi.frenIzi === 0) uyarilar.push({ tur: 'bilgi', aciklamaNo: 9, metin: GFH.aciklamalar.find((a) => a.no === 9)?.metin ?? '' })
  const hizlar = ([['kamera', sonuc.kameraHiz], ['fren izi', sonuc.frenIziHiz], ['görüşe göre azami', sonuc.gorusAzamiHiz], ['Veri Girişi\'ndeki araç hızı', aracHiz?.hiz ?? '']] as const).filter(([, v]) => v !== '' && v > 0)
  if (hizlar.length >= 2) {
    const vs = hizlar.map(([, v]) => v as number)
    uyarilar.push({ tur: 'bilgi', aciklamaNo: 10, metin: `Hızlar ayrı tutulur (ortalanmaz): ${hizlar.map(([a, v]) => `${a} ${fmt(v as number, 1)}`).join(' · ')} km/sa; en büyük fark ${fmt(Math.max(...vs) - Math.min(...vs), 1)} km/sa.` })
  }
  const limit = parseNumberTR(azamiHiz)
  if (limit !== undefined) {
    const asan = hizlar.filter(([a, v]) => a !== 'görüşe göre azami' && (v as number) > limit)
    if (asan.length) uyarilar.push({ tur: 'bilgi', metin: `Kaza yeri azami hızı ${fmt(limit, 0)} km/sa (Veri Girişi): ${asan.map(([a, v]) => `${a.endsWith('hızı') ? a : `${a} hızı`} ${fmt(v as number, 1)}`).join(', ')} km/sa bu sınırın üzerinde. (Ek bilgi; Excel ön değerlendirmesinde yoktur.)` })
  }
  return { index, veriVar, girdi, kaynak, sonuc, uyarilar, muBilgi, aracHiz }
}

/** Dosyadaki tüm sürücüler (aracı: engine/aracSurucu). */
export const cozumleHepsi = (c: { suruculer: Record<string, unknown>[]; araclar: Record<string, unknown>[]; kazaYeri: Record<string, unknown>; yolCevre: Record<string, unknown>; aranmadi?: string[] }, ayar: GfhAyar) =>
  c.suruculer.map((s, i) => {
    const no = surucununAraci(c, i) ?? -1, arac = c.araclar[no], aranir = (yol: string) => !c.aranmadi?.includes(yol)
    const hizAranir = aranir(`araclar[${no}].hiz`)
    return cozumle(s, i, ayar, {
      azamiHiz: c.kazaYeri.azamiHiz, aracCinsi: arac?.cinsi, yolYuzeyi: c.yolCevre.yolYuzeyi, havaDurumu: c.yolCevre.havaDurumu,
      aracHiz: hizAranir ? aracHizi(arac) : undefined, okunamayanHiz: hizAranir ? okunamayanHiz(arac) : undefined,
      aracFrenIzi: aranir(`araclar[${no}].frenUzunlugu`) && aranir(`suruculer[${i}].gfh.frenIzi`) ? aracFrenIzi(arac) : undefined,
    })
  })

export const sayi = (v: Hucre | number | undefined, d = 2) => (v === '' || v === undefined ? '—' : v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }))
