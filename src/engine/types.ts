/** Faz 0 çıkarımının ürettiği içerik tipleri ve motor çıktıları. */
import type { EkMeta } from '@/model/ek'

export type IncelemeDurumu = '' | 'Yeterli' | 'Yetersiz' | 'Var' | 'Yok' | 'Yapıldı' | 'Aranmadı' | 'Belirsiz' | 'Davranış'
export const INCELEME_DURUMLARI: IncelemeDurumu[] = ['Yeterli', 'Yetersiz', 'Var', 'Yok', 'Yapıldı', 'Aranmadı', 'Belirsiz', 'Davranış']

export type Durum = 'ETKEN' | 'ETKEN DEĞİL' | 'İNCELENMELİ' | 'ÖZEL İSTEMLİ' | 'ÖZEL İNCELEMELİ' | 'İNCELEMELİ' | '' | '⚠ Kural tanımsız' | string

export interface Part {
  kind: 'value' | 'text' | 'literal' | 'blank' | 'hourOf' | 'incelemeDurumu' | 'subTitle' | 'error' | 'durum' | string
  text?: string
  path?: string
  source?: string
  of?: Part[]
  value?: string
  cell?: string
}

export interface LookupTableRow { key: string; text: string; row?: number }

export type Source =
  | { kind: 'option'; keyFrom: ValueSource; table: LookupTableRow[]; range?: string; column?: number; exact?: boolean; excelCell?: string }
  | { kind: 'text'; text: string; source?: string; excelCell?: string; table?: LookupTableRow[] }
  | { kind: 'conditional'; on: string; branches: { when: string; then: Source }[]; else: Source; excelCell?: string }
  | { kind: 'parts'; parts: Part[]; excelCell?: string }
  | { kind: 'literal'; text: string; excelCell?: string }
  | { kind: 'empty'; excelCell?: string }
  | { kind: 'value'; excelCell?: string }
  | { kind: 'incelemeDurumu'; excelCell?: string }
  | { kind: 'durum'; excelCell?: string }
  | { kind: string; [k: string]: unknown }

export type ValueSource =
  | { kind: 'input'; path: string; entityKind?: string; entityIndex?: number | null; cell?: string }
  | { kind: 'cardSelect'; listId?: string }
  | { kind: 'card'; field: string }
  | { kind: 'formula'; formula: string }
  | { kind: string; [k: string]: unknown }

export interface KazadaRule {
  kind: 'rule' | 'none'
  branches?: { when: string; on?: string; onCell?: string; parts: Part[] }[]
  else?: Part[]
  formula?: string
}

export interface EkDosyaRule {
  kind: 'rule' | 'manual'
  hideWhen?: string[]
  /** on 'durum' ve ST-02: yalnız bu durumlarda göster (V{t} = IF(V{t+2}="etken",B{t},IF(…"İNCELENMELİ",B{t},""))). */
  showWhen?: string[]
  on?: 'incelemeDurumu' | 'durum' | 'value' | 'sorumlu' | 'other' | string
  onCell?: string
  parts?: Part[]
  kod?: string
  metin?: string
  value?: unknown
  formula?: string
}

export interface FactorOption { label: string; nedensellik?: string; aciklama?: string; sorun?: string; sonuc?: string; row?: number }

export interface LibraryRow { row: number; cells: Record<string, unknown> }

/* ───────────── ST-02 şablonu (EĞİTİM 001 v2: Tanım 40 satırlık bloklar + '3.' sayfası) ───────────── */
export interface St02Sinif { kod: string; ad: string; aciklama: string; grup: string; row: number }
export interface St02Kodlu { kod: string; metin: string; row: number }
export interface St02Content {
  tanim: string; tanimEk: string[]; aranan: string
  secenekler: { ad: string; aciklama: string; nedensellik: string; row: number }[]
  nedensellikAdedi: { metin: string; maddeler: { kod?: string; ad?: string; metin?: string; row: number }[]; altBaslik?: Record<string, string> | null }
  nedensellikTanimi: string; nedensellikBagi: string
  dereceler: { ad: string; teknikTanim: string; uygulama: string; row: number }[]; uygulamaBasligi: string
  siniflar: St02Sinif[]
  somutTespitler: St02Kodlu[]; incelemeDurumlari: St02Kodlu[]; tedbirler: St02Kodlu[]
  delilKodlama: { alan: string; kod: string; kaynak: string; row: number }[]; ornekUygulama: { alan: string; kayit: string; row: number }[]
  sonuc: string; sorumlular: string; tespitYontemi: string; ekDosyaMetinleri: Record<string, string>; headers: Record<string, string>; tamlik: Record<string, boolean>
  /** ST.02 kitabındaki kontrol tabloları (ör. "Sağ–Sol Karşılaştırma", "Kaza Öncesi–Olay–Kaza Sonrası Ayrımı"); bilirkişiye rehber, '........' doldurulacak alan. */
  ekTablolar?: { bolum: string; baslik: string; sutunlar: string[]; satirlar: string[][] }[]
  /** Kademeli sınıf seçimi: önce grup (bu etiketle, ör. "Eğim yönü"), sonra o gruptaki sınıf. */
  kademeli?: string
  /** Durum sınıflandırmasındaki kayıt (serbest metin) alanları; ör. 4.4'te 5.1 Marka / Model ve renk kayıtları. Veri Girişi'nde ayrı form. */
  girdiAlanlari?: { grup: string; alanlar: string[] }[]
  /** Bölümlere ait açıklama paragrafları (ör. "Kritik soru", nedensellik zincirleri). */
  ekMetinler?: { bolum: string; metin: string }[]
}
/** Bilirkişinin ST-02 kartındaki seçimleri (Excel '3.' sayfası: V{t+5}, B{t+15}, F{t+16}, F{t+18}, F{t+20}). */
/** somutTespitler: birden çok tespit (liste öğeleri + elle eklenenler); somutTespit eski tek değer (Excel F{t+16}) — geriye uyumluluk için "; " ile birleştirilmiş kopyası tutulur. */
/** tedbirler / delilKodlari: çoklu seçim (liste + elle); tedbir eski tek değer (Excel F{t+20}) birleştirilmiş kopya. */
export interface St02Entry { derece?: string; sinif?: string; somutTespit?: string; somutTespitler?: string[]; incelemeDurumu?: string; tedbir?: string; tedbirler?: string[]; delilKodlari?: string[]; /** eski "9. İlgili mühendislik alanı" seçimi: kartta artık seçilmez, metne ve canlı rapora girmez; eski dosyada ve dondurulmuş surette durur */ uzmanlik?: string[]; /** artık kullanılmıyor (eski dosyalarda bulunabilir) */ ornekGizli?: boolean }
export interface St02Result { derece: string; teknikTanim: string; uygulama: string; sinifKod: string; sinifAd: string; sinifAciklama: string; somutTespit: string; somutKod: string; incelemeDurumu: string; incelemeKod: string; tedbir: string; tedbirKod: string; delilKodlari: string; uzmanlik?: string; /** 2.14.2: koordinattan yaklaşık eğim notu (bilirkişi rapora eklediyse; engine/egim) */ egimNotu?: string; tamamlayici?: TamamlayiciEslesme[] }

/** Birleşik bölümde (2. Yol ve Çevre Elemanları) eski şablon (v1 Yol ve Çevre) kartının ST-02 kartına eklenen metinleri. */
export interface Tamamlayici {
  id: string; baslik: string; kaynak: string; aranan: string
  secenekler: { ad: string; aciklama?: string; nedensellik?: string; sorun?: string; sonuc?: string }[]
  genel: Record<string, string>
  kosullu: { alan: string; kosul: string; metin: string }[]
}
/** Seçilen sınıfa karşılık gelen tamamlayıcı metin (kart ve rapor). */
export interface TamamlayiciEslesme { baslik: string; kaynak: string; ad: string; aciklama?: string; nedensellik?: string; sorun?: string; sonuc?: string }

export interface FactorDef {
  id: string
  group: string
  /** Kart şablonu: v1 (sayfa 3/4/5/6/9Y düzeni) ya da st02 (Tanım 40 satırlık blok + '3.' sayfası). */
  template?: 'v1' | 'st02'
  /** Yeni Excel'de yerini ST-02 kartlarına bırakan v1 kartı (Ayarlar › "v1 şablonu kartlarını göster"). */
  legacy?: boolean
  st02?: St02Content
  /** ST-02 olmayan kartlarda yöneticinin düzenlediği listeler (ST-02 kartında st02 içindedir; lib/kartListeleri) */
  kartListeleri?: Partial<Record<'tespit' | 'inceleme' | 'tedbir', St02Kodlu[]>>
  /** Birleşik bölüm: eski şablon kartlarının tamamlayıcı metinleri (yalnız ST-02 kartlarında). */
  tamamlayicilar?: Tamamlayici[]
  /** Eski şablon kartı: birleşik bölümdeki ST-02 karşılığı. */
  birlesikHedef?: string
  /** Seçime bağlı ayrıntı kartı: üst kartta bu sınıflardan biri (ya da `hepsi`) seçilince açılır (ör. 2.23.1 → Düz yol → 2.23.3). */
  kosul?: { ebeveyn: string; siniflar: string[]; hepsi?: string[] }
  displayCode: string
  title: string
  subTitle: string
  aranan: string
  perEntity: 'arac' | 'surucu' | 'yolcu' | 'yaya' | null
  sourceRef: { sheet: string | null; titleRow?: number; statusRow?: number; library: { sheet?: string; cell?: string; literal?: boolean }; layout?: string; block?: number; bilList?: string | null }
  valueSource: ValueSource
  degerDurum?: Part[] | { literal: string } | null
  statusProfile: string
  /** 22.12.2026'dan önceki Excel kuralı: durumu İnceleme Durumu belirlerdi. Yalnız o karardan önce alınmış raporların suretinde kullanılır (engine/durumKurali) */
  oncekiKural?: { statusProfile: string; ekDosya?: Pick<EkDosyaRule, 'on' | 'hideWhen'> }
  ekDosya: EkDosyaRule
  kazadaDurumu: KazadaRule
  textLevel: 'option' | 'factor' | 'mixed'
  fields: Partial<Record<'aciklama' | 'nedensellik' | 'sorun' | 'sonuc' | 'sorumlular' | 'tespitYontemi', Source>>
  options: FactorOption[]
  extraBlocks: { label: string; row?: number; source?: Source | null; sampleValue?: unknown }[]
  texts?: Record<string, string>
  showInReport: boolean
  /** Rapora yalnız kartta bir şey girilmişse alınır (boş yaya / yolcu başlıkları raporu uzatmasın) */
  doluysaRaporda?: boolean
  /** Kişi kartının başında gösterilen Veri Girişi alanları (ör. "suruculer[].boy") */
  veriAlanlari?: string[]
  /** Grup içi sıra (Ayarlar); yoksa paket sırası kullanılır. */
  order?: number
  draft: boolean
  libraryRows?: LibraryRow[]
  libraryRowCount?: number
  excelSample?: {
    value?: unknown; scale?: unknown; incelemeDurumu?: unknown; muteala?: unknown
    tespit?: { yontemler: unknown[]; delilKodu?: unknown; puanlar: unknown[]; dogrulama?: unknown } | null
    sorumlu?: { sorumlu?: unknown; hakimSavci?: unknown } | null
  } | null
}

export interface StatusProfile {
  id: string
  mapping: Record<string, string>
  else: string
  rawKeys?: Record<string, string>
  excelFormula?: string
  firstSeen?: string
  sheets?: string[]
  /** Kuralın girdisi: v1'de İnceleme Durumu, ST-02'de nedensellik derecesi. */
  input?: 'incelemeDurumu' | 'nedensellikDerecesi' | string
  template?: 'v1' | 'st02'
}

export interface Tespit {
  yontemler: string[]
  delilKodu?: string | null
  puanlar: (number | null | undefined)[]
  dogrulama?: string | null
}

export interface FactorEntry {
  factorId: string
  entityIndex?: number | null
  selectedValue?: string | number | null
  incelemeDurumu?: IncelemeDurumu | string
  muteala?: string
  /** Mütalaa seçimlerden kurulan hazır metinse türü (metin kayıtta durmaz); null: bilirkişi kendi yazdı ya da boşalttı (lib/mutalaaTaslagi) */
  mutalaaTaslak?: 'kisa' | 'ayrintili' | null
  /** Hazır metne geçilirken bilirkişinin kendi yazdığı metin: silinmez, geri alınabilir */
  mutalaaYedek?: string
  tespit?: Tespit
  sorumlu?: string | null
  hakimSavciTespit?: string | null
  altSecim?: string | null
  /** Bu konu için istenen ek bilirkişi uzmanlıkları ve gerekçesi (lib/ekBilirkisi) */
  ekBilirkisi?: string[]
  ekBilirkisiGerekce?: string
  ekler?: EkMeta[]
  moduleSuggestions?: { moduleId: string; version: string; appliedAt?: string; incelemeDurumu?: string; note?: string }[]
  excelMuteala?: string | null
  st02?: St02Entry
}

export interface ProvenanceStep {
  step: string
  detail: string
  source?: string
}

export interface FactorResult {
  factorId: string
  entityIndex: number | null
  value: unknown
  valueText: string
  incelemeDurumu: string
  /** Durumu belirleyen seçim: nedensellik derecesi ya da İnceleme Durumu (kartın kural profiline göre) */
  durumGirdisi: 'derece' | 'inceleme'
  /** Durumu belirleyen seçimin değeri; boşsa kartın durumu da boştur */
  durumSecimi: string
  durum: Durum
  durumDefined: boolean
  ekDosyaBayragi: string
  degerDurumMetni: string
  kazadaDurumu: string
  aciklama: string
  nedensellik: string
  sorunAciklama: string
  extra: { label: string; text: string }[]
  provenance: ProvenanceStep[]
  st02?: St02Result
}

export type RenderMode = 'excel' | 'okunur'

export interface EngineSettings {
  renderMode: RenderMode
  statusProfileOverride?: string | null // 'birlesik' → tüm kartlarda birleşik profil
  vlookupExactAlways: boolean
}

export const DEFAULT_ENGINE_SETTINGS: EngineSettings = { renderMode: 'excel', statusProfileOverride: null, vlookupExactAlways: true }
