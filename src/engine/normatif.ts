/**
 * Normatif kural puanlaması (Trafik Kazası Bilirkişiliği 001.xlsb › SRNK, MTSKLT, PRKN, YLC 8, YYNK01, ÇVNK, İŞRNK).
 * Tüm listeler tek modelle hesaplanır (scripts/extract/build_normatif.py):
 *
 *   madde puanı  ikili:   cevap = ihlal → tehlike[b] × risk[b]           (b: hız bandı ya da listenin sabit sütunu)
 *                ölçekli: cevap = ihlal ve seviye (1 Çok iyi … 5 Çok kötü) → seviye × risk[b]
 *                kd.uygulama = 'madde' ise her puan × KD (MTSKLT)
 *   ara toplam   Σ puan (toplam = 'ortalama' ise Σ / ihlal sayısı)
 *   toplam       kd.uygulama: toplam1 → ara × (1 + KD) (SRNK) · toplam → ara × KD (PRKN) · grup → KD × Σ grup + Σ diğer (YYNK01)
 *   hız bandı    ≥ 90 → 91>, 51–89 → 51–90, ≤ 50 → 0–50 (Excel'in 50 altı / tam 50 boşlukları kapatılmıştır; tutarsızlık NORMATIF-HIZ-BANDI)
 */
import normatif from '@content/core/knowledge/normatif.json'

export type NormatifCevap = '' | 'Evet' | 'Hayır' | 'Belirsiz' | 'Aranmadı'
export type NormatifKapsam = 'surucu' | 'yaya' | 'yolcu' | 'dosya'

export interface NormatifMadde { key: string; no?: string; metin: string; baslik: boolean; grup?: string; aciklama?: string; tehlike: number[]; risk: number[]; kaynak: string }
export interface NormatifListe {
  id: string; kapsam: NormatifKapsam; ad: string; baslik: string; kaynak: string; dayanak: { kod: string; metin: string }[]
  tur: 'ikili' | 'olcekli'; ihlal: 'Evet' | 'Hayır'; bant: { tur: 'hiz' | 'sabit'; indeks?: number }; hizKaynagi: 'yol' | 'arac'
  kd: { varsayilan: number; uygulama: 'madde' | 'toplam1' | 'toplam' | 'grup'; grup?: string; kaynak: string; etiket?: string } | null
  toplam: 'toplam' | 'ortalama'; gruplar?: { id: string; ad: string; kd: boolean }[]; maddeler: NormatifMadde[]
  formul: string; not?: string; sorumluKurum?: boolean
}
/** Bir listenin dosyadaki kaydı. */
export interface NormatifKayit { cevaplar?: Record<string, NormatifCevap>; seviyeler?: Record<string, number>; kd?: number; hiz?: number; mutalaa?: string; sorumluKurum?: string }
/** Varlık (sürücü/yaya/yolcu) ya da dosya düzeyindeki normatif verisi. */
export interface NormatifVeri { listeler?: string[]; kayit?: Record<string, NormatifKayit> }

export const NORMATIF = normatif as unknown as {
  version: string; kaynak: string; cevaplar: NormatifCevap[]; seviyeler: { deger: number; ad: string }[]
  kusurDegerleri: number[]; kusurDegerleriKaynak: string; meslekler: string[]; kapsamlar: Record<NormatifKapsam, string>; listeler: NormatifListe[]
}

export const HIZ_BANTLARI = ['91 ve üzeri', '51–90', '0–50'] as const
export function hizBandi(hiz: number | null | undefined): 0 | 1 | 2 {
  const h = Number(hiz)
  if (!Number.isFinite(h)) return 2
  if (h >= 90) return 0
  if (h > 50) return 1
  return 2
}
const num = (v: unknown): number | undefined => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? undefined : Number(v))

export interface ListeSonuc {
  liste: NormatifListe; band: 0 | 1 | 2; hiz: number | undefined; kd: number | null; puanlar: Record<string, number>
  islem: number; aykiri: number; uyma: number; araToplam: number; toplam: number; grupToplam: Record<string, number>
}

export function hesaplaListe(liste: NormatifListe, k: NormatifKayit | undefined, yolHizi: unknown): ListeSonuc {
  const hiz = num(k?.hiz) ?? num(yolHizi)
  const band = liste.bant.tur === 'sabit' ? ((liste.bant.indeks ?? 2) as 0 | 1 | 2) : hizBandi(hiz)
  const kd = liste.kd ? (num(k?.kd) ?? liste.kd.varsayilan) : null
  const cev = k?.cevaplar ?? {}
  const sev = k?.seviyeler ?? {}
  const puanlar: Record<string, number> = {}
  const grupToplam: Record<string, number> = {}
  let islem = 0, aykiri = 0, uyma = 0, ara = 0
  for (const m of liste.maddeler) {
    if (m.baslik) continue
    const c = cev[m.key] ?? ''
    if (!c) continue
    islem++
    if (c !== liste.ihlal) { if (c === 'Evet' || (liste.ihlal === 'Evet' && c === 'Hayır')) uyma++; continue }
    aykiri++
    let p = liste.tur === 'olcekli' ? (num(sev[m.key]) ?? 0) * (m.risk[band] ?? 0) : (m.tehlike[band] ?? 0) * (m.risk[band] ?? 0)
    if (kd !== null && liste.kd?.uygulama === 'madde') p *= kd
    puanlar[m.key] = p
    ara += p
    if (m.grup) grupToplam[m.grup] = (grupToplam[m.grup] ?? 0) + p
  }
  if (liste.toplam === 'ortalama') ara = aykiri ? ara / aykiri : 0
  let toplam = ara
  if (kd !== null && liste.kd) {
    if (liste.kd.uygulama === 'toplam1') toplam = ara * (1 + kd)
    else if (liste.kd.uygulama === 'toplam') toplam = ara * kd
    else if (liste.kd.uygulama === 'grup') { const g = grupToplam[liste.kd.grup ?? ''] ?? 0; toplam = kd * g + (ara - g) }
  }
  return { liste, band, hiz, kd, puanlar, islem, aykiri, uyma, araToplam: ara, toplam, grupToplam }
}

/** Sürüm 1 kayıtlarını (sürücü: kuralSeti/cevaplar/kusurDegeri, yaya: cevaplar/kd) yeni biçime çevirir. */
export function normalizeVeri(kapsam: NormatifKapsam, v: unknown): NormatifVeri {
  const o = (v ?? {}) as Record<string, unknown>
  if (o.kayit || o.listeler) return o as NormatifVeri
  if (kapsam === 'surucu' && o.kuralSeti) {
    const id = `srnk-${o.kuralSeti}`
    return { listeler: [id], kayit: { [id]: { cevaplar: o.cevaplar as Record<string, NormatifCevap>, kd: o.kusurDegeri as number | undefined, mutalaa: o.mutalaa as string | undefined } } }
  }
  if (kapsam === 'yaya' && (o.cevaplar || o.kd !== undefined || o.mutalaa)) {
    return { listeler: ['yynk'], kayit: { yynk: { cevaplar: o.cevaplar as Record<string, NormatifCevap>, kd: o.kd as number | undefined, mutalaa: o.mutalaa as string | undefined } } }
  }
  return {}
}

/** Paket listeleri + yönetici düzenlemeleri (Ayarlar › Bilgi Bankası › Normatif kurallar). */
export interface NormatifOverride { ad?: string; maddeler?: NormatifMadde[]; /** rapordaki üst başlık */ baslik?: string; dayanak?: NormatifListe['dayanak']; not?: string; /** yalnız adları değişir */ gruplar?: NormatifListe['gruplar'] }
/** Yöneticinin değiştirebildiği alanlar (ad dışında boş bırakılabilir) */
export const NORMATIF_ALANLARI = ['ad', 'baslik', 'dayanak', 'not', 'gruplar', 'maddeler'] as const
export function effectiveListeler(overrides?: Record<string, NormatifOverride>): NormatifListe[] {
  return NORMATIF.listeler.map((l) => { const o = overrides?.[l.id]; return o ? { ...l, ...(o.ad ? { ad: o.ad } : {}), ...(o.maddeler ? { maddeler: o.maddeler } : {}), ...(o.baslik !== undefined ? { baslik: o.baslik } : {}), ...(o.dayanak ? { dayanak: o.dayanak } : {}), ...(o.not !== undefined ? { not: o.not } : {}), ...(o.gruplar ? { gruplar: o.gruplar } : {}) } : l })
}
export function listelerOf(kapsam: NormatifKapsam, overrides?: Record<string, NormatifOverride>): NormatifListe[] {
  return effectiveListeler(overrides).filter((l) => l.kapsam === kapsam)
}
/** Tek listeli kapsamlarda (yaya, yolcu) liste otomatik seçilidir. */
export function seciliListeler(kapsam: NormatifKapsam, v: NormatifVeri, overrides?: Record<string, NormatifOverride>): NormatifListe[] {
  const all = listelerOf(kapsam, overrides)
  if (all.length === 1) return all
  const ids = v.listeler ?? []
  return ids.map((id) => all.find((l) => l.id === id)).filter((x): x is NormatifListe => !!x)
}
export function cevapVar(v: NormatifVeri): boolean {
  return Object.values(v.kayit ?? {}).some((k) => Object.values(k.cevaplar ?? {}).some(Boolean))
}
