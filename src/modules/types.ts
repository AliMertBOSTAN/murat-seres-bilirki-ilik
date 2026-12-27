import type { ComponentType, ReactNode } from 'react'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { FactorDef, FactorResult } from '@/engine/types'

export interface ModuleManifest {
  id: string
  name: string
  version: string
  kind: 'content' | 'compute'
  description: string
  icon?: string
  author?: string
  status?: 'hazir' | 'gelistiriliyor'
  dependsOn?: { id: string; version: string }[]
  inputs: { key: string; from: string; required: boolean; fallback?: 'manual' | 'setting' }[]
  outputs: { key: string; label: string; unit?: string }[]
  pages: { route: string; title: string; sheetName?: string }[]
  factors?: string[]
  hooks?: { targetFactorId: string; suggest: string }[]
  settingsSchema?: string
  /** numarali: raporda numaralı ana bölümdür; başlığını (raporBasligi) rapor yazar, modül yazmaz */
  reportSections?: { id: string; title: string; after: string; numarali?: boolean }[]
  goldenTests?: string
}

/** Rapor bölümünün biçimden bağımsız içeriği (DOCX vb. dışa aktarımlar için; A4 önizleme ReportSection ile aynı veriyi kullanır). */
export interface RaporMetin { metin: string; kalin?: boolean; italik?: boolean }
export type RaporBlok =
  | { tur: 'baslik'; metin: string }
  | { tur: 'altbaslik'; metin: string; /** 3: Başlık 3 (ana bölüm → alt bölüm → kart) */ duzey?: 3 }
  | { tur: 'paragraf'; metin: string | RaporMetin[]; italik?: boolean; kucuk?: boolean; hiza?: 'sag'; /** önizlemede düzenlenebilir yazının yeri (lib/onizlemeDuzeni) */ yer?: string }
  /** etiketSutunu: ilk sütun kalın (etiket–değer tablosu) */
  | { tur: 'tablo'; basliklar?: string[]; satirlar: string[][]; etiketSutunu?: boolean; /** değerleri önizlemede düzenlenebilen tablonun adı */ yer?: string; /** hücre hücre düzenlenebilen tabloda her hücrenin yeri */ yerler?: (string | null)[][] }

/**
 * ST-02 kartına öneri (isteğe bağlı; bilirkişi "Uygula" demeden karta yazılmaz). Kodlar kartın listelerinden
 * metne çevrilir (kod bulunamazsa yazıldığı gibi): sinif → 5. Durum sınıflandırması, incelemeKod → 7. İnceleme durumu,
 * somutKodlar / tedbirKodlar → 6. Somut tespitler / Tedbirler (mevcut seçimlere eklenir).
 */
export interface St02Oneri { derece?: string; sinif?: string; incelemeKod?: string; somutKodlar?: string[]; tedbirKodlar?: string[] }

export interface ModuleSuggestion {
  moduleId: string; moduleVersion: string; title: string
  /** v1 kartında İnceleme Durumu; ST-02 kartında (st02.incelemeKod yoksa) 7. İnceleme durumu */
  incelemeDurumu?: string; muteala?: string; summary: string
  details: { label: string; value: string }[]
  st02?: St02Oneri
}

export interface ModuleDefinition {
  manifest: ModuleManifest
  Page: ComponentType
  /** Hedef kart için öneri üretir (bilirkişi onayı olmadan karta yazılmaz). */
  suggest?: (ctx: { caseData: CaseData; settings: Settings; def: FactorDef; entityIndex: number | null; result: FactorResult }) => ModuleSuggestion | null
  /** Rapor bölümü (A4 belge modunda). */
  ReportSection?: ComponentType<{ caseData: CaseData; settings: Settings }>
  /**
   * Uzun rapor bölümleri için isteğe bağlı: bölümün sayfalara bölünebilir blokları (ReportSection ile aynı içerik,
   * sırayla). Varsa A4 önizleme / PDF blokları ölçer, bir sayfaya sığdığı kadarını koyar (lib/sayfalama).
   */
  reportBloklari?: (caseData: CaseData, settings: Settings) => ReactNode[]
  /** Aynı rapor bölümünün biçimden bağımsız modeli (DOCX). */
  raporModeli?: (caseData: CaseData, settings: Settings) => RaporBlok[]
  /** Bölümün yöneticinin düzenleyebildiği başlığı (yoksa reportSections title) */
  raporBasligi?: (settings: Settings) => string
  /** Bölüm bu dosyada rapora girer mi (yoksa her zaman). Ör. veri girilmemişse boş bölüm basılmaz. */
  rapordaMi?: (caseData: CaseData, settings: Settings) => boolean
}
