import type { FactorEntry } from '@/engine/types'
import type { EkMeta } from './ek'

export type EntityKind = 'araclar' | 'suruculer' | 'yayalar' | 'yolcular'
export type DosyaTuru = 'ceza' | 'hukuk' | 'savcilik' | 'icra'
export type Entity = Record<string, unknown>

export interface CaseData {
  id: string
  title: string
  createdAt: string
  updatedAt?: string
  settingsVersionHash: string
  contentVersion: string
  dosya: { firma?: string; raporTuru?: string; personel?: string; il?: string; ilce?: string; mahalle?: string; mahkemeNo?: number | null; mahkemeAdi?: string; dosyaTuru?: DosyaTuru; dosyaNo?: string; suc?: string; [k: string]: unknown }
  taraflar: Record<string, unknown>
  bilirkisi: { ad?: string; uzmanlik?: string; sicilNo?: string | number; [k: string]: unknown }
  gorevlendirme: Record<string, unknown>
  kazaYeri: { tarih?: string; saat?: string; mahalle?: string; adres?: string; /** Yapısal adres parçaları (1.7 Adres bunlardan oluşur; eski dosyalarda yok) */ caddeSokak?: string; noKmMevki?: string | number; yerlesim?: string; azamiHiz?: number | string; azamiHizOnerisi?: number | string; konum?: { lat: number; lon: number } | null; [k: string]: unknown }
  yolCevre: Record<string, unknown>
  guzergah: Record<string, unknown>
  yolEkipman: Record<string, unknown>
  kaza: Record<string, unknown>
  araclar: Entity[]
  suruculer: Entity[]
  yayalar: Entity[]
  yolcular: Entity[]
  istatistik: Record<string, unknown>
  modules: Record<string, unknown>
  factorEntries: FactorEntry[]
  /** Dosya düzeyi ekler (olay yeri fotoğrafları, kroki, tutanak…) — Fotoğraflar / Ekler sayfası */
  ekler?: EkMeta[]
  /** Rapor içeriği seçimi: bölüm bayrakları (anahtar yoksa dahil) ve hariç tutulan kart anahtarları (`${factorId}#${entityIndex ?? 0}`). */
  rapor?: RaporSecimi
  /** Veri girişinde "etkili olabilir" diye işaretlenen alanların somut yolları (ör. yolCevre.gunDurumu, suruculer[0].alkolDerecesi). */
  etkili?: string[]
  /** Veri girişinde "Aranmadı" yapılan alanların somut yolları: kutu devre dışı, eksik alan sayılmaz (src/engine/aranma.ts). */
  aranmadi?: string[]
  [k: string]: unknown
}

export interface RaporSecimi { bolumler: Record<string, boolean>; haricKartlar: string[]; /** Durum filtresi: bu kategorilerdeki kartlar rapora girmez (ETKEN, İNCELENMELİ, ETKEN DEĞİL, diger, bos). */ haricDurumlar?: string[] }

export const ENTITY_KINDS: { kind: EntityKind; factorKind: 'arac' | 'surucu' | 'yaya' | 'yolcu'; title: string; singular: string }[] = [
  { kind: 'araclar', factorKind: 'arac', title: 'Araçlar', singular: 'Araç' },
  { kind: 'suruculer', factorKind: 'surucu', title: 'Sürücüler', singular: 'Sürücü' },
  { kind: 'yayalar', factorKind: 'yaya', title: 'Yayalar', singular: 'Yaya' },
  { kind: 'yolcular', factorKind: 'yolcu', title: 'Yolcular', singular: 'Yolcu' },
]
export const ENTITY_KIND_BY_FACTOR: Record<string, EntityKind> = { arac: 'araclar', surucu: 'suruculer', yaya: 'yayalar', yolcu: 'yolcular' }

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function newCase(contentVersion: string, settingsHash: string): CaseData {
  const now = new Date().toISOString()
  return {
    id: newId(), title: 'Yeni dosya', createdAt: now, updatedAt: now, settingsVersionHash: settingsHash, contentVersion,
    dosya: { firma: 'SERESLER BİLİRKİŞİLİK', raporTuru: 'BİLİRKİŞİ RAPORUDUR', dosyaTuru: 'ceza', mahkemeNo: null },
    taraflar: {}, bilirkisi: {}, gorevlendirme: {}, kazaYeri: {}, yolCevre: {}, guzergah: {}, yolEkipman: {}, kaza: {},
    araclar: [{}], suruculer: [{}], yayalar: [], yolcular: [], istatistik: { saatler: {}, metinSecimleri: {} }, modules: {}, factorEntries: [], ekler: [], rapor: { bolumler: {}, haricKartlar: [] },
  }
}

/** Eksik bölümleri varsayılanlarla tamamlar (eski dosyalar, içe aktarma, örnek dosya). */
export function normalizeCase(c: Partial<CaseData>): CaseData {
  const base = newCase(c.contentVersion ?? '1.0.0', c.settingsVersionHash ?? '')
  const out = { ...base, ...c } as CaseData
  for (const k of ['dosya', 'taraflar', 'bilirkisi', 'gorevlendirme', 'kazaYeri', 'yolCevre', 'guzergah', 'yolEkipman', 'kaza', 'istatistik', 'modules'] as const) {
    if (!out[k] || typeof out[k] !== 'object') (out as Record<string, unknown>)[k] = {}
  }
  for (const k of ['araclar', 'suruculer', 'yayalar', 'yolcular', 'factorEntries', 'ekler'] as const) {
    if (!Array.isArray(out[k])) (out as Record<string, unknown>)[k] = []
  }
  const ist = out.istatistik as Record<string, unknown>
  if (!ist.saatler || typeof ist.saatler !== 'object') ist.saatler = {}
  if (!ist.metinSecimleri || typeof ist.metinSecimleri !== 'object') ist.metinSecimleri = {}
  if (!out.rapor || typeof out.rapor !== 'object') out.rapor = { bolumler: {}, haricKartlar: [] }
  if (!out.rapor.bolumler || typeof out.rapor.bolumler !== 'object') out.rapor.bolumler = {}
  if (!Array.isArray(out.rapor.haricKartlar)) out.rapor.haricKartlar = []
  // Görevlendirme dayanağı seçeneği yeniden adlandırıldı (ürün sahibi kararı 17.12.2026): eski kayıtlarda "Ara karar" → "Mahkeme ara kararı".
  // Kaldırılan "Vekil talebi" anlamı farklı olduğundan dönüştürülmez; eski dosyada olduğu gibi kalır.
  const gr = out.gorevlendirme as Record<string, unknown>
  if (typeof gr.dayanak === 'string' && gr.dayanak.trim() === 'Ara karar') out.gorevlendirme = { ...gr, dayanak: 'Mahkeme ara kararı' } as CaseData['gorevlendirme']
  // 1.8 Kaza yeri yerleşimi seçenekli oldu (17.12.2026): eski serbest metin "MESKUN MAHAL" (Excel örneğinde "MEKUN MAHAL") / "… DIŞI" → "Meskûn mahal içi" / "Meskûn mahal dışı"
  const yer = String(out.kazaYeri?.yerlesim ?? '').trim()
  if (yer && /me[sş]?k[uû]n/i.test(yer) && !/^Meskûn mahal (içi|dışı)$/.test(yer)) {
    out.kazaYeri = { ...out.kazaYeri, yerlesim: /d[ıi]ş/i.test(yer) ? 'Meskûn mahal dışı' : 'Meskûn mahal içi' }
  }
  // KGM kara nokta sorusunun seçenekleri veri durumu listesine geçti (17.12.2026): eski "Bilinmiyor" → "BELİRSİZ", "Sorulmadı" → boş.
  // Eski Evet / Hayır cevapları sonuç bildirdiği için korunur (raporda eski cümle kurulur).
  const risk = (out.istatistik as Record<string, unknown>).risk as Record<string, unknown> | undefined
  if (risk && (risk.kgmKaraNokta === 'Bilinmiyor' || risk.kgmKaraNokta === 'Sorulmadı')) {
    const yeni = { ...risk }
    if (risk.kgmKaraNokta === 'Bilinmiyor') yeni.kgmKaraNokta = 'BELİRSİZ'
    else delete yeni.kgmKaraNokta
    out.istatistik = { ...(out.istatistik as Record<string, unknown>), risk: yeni } as CaseData['istatistik']
  }
  for (const e of out.factorEntries) { if (!e.tespit) e.tespit = { yontemler: [], puanlar: [] }; if (!Array.isArray(e.tespit.puanlar)) e.tespit.puanlar = []; if (!Array.isArray(e.tespit.yontemler)) e.tespit.yontemler = [] }
  return out
}
