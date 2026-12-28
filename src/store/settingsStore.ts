import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { EngineSettings, FactorDef } from '@/engine/types'
import type { NormatifOverride } from '@/engine/normatif'
import { CONTENT_VERSION } from '@/content'
import { stampBases, trimAll, trimNormatif } from '@/engine/overrides'
import { GFH_VARSAYILAN, type GfhAyar } from '@/modules/gorus-fren-hiz/compute'
import { SORUMLULUK_VARSAYILAN, type SorumlulukAyar } from '@/modules/sorumluluk/ayar'
import type { HasarAyar } from '@/modules/arac-hasar/compute'
import type { KurumTespitAyar } from '@/modules/kurum-tespit/veri'
import { AYNA_VARSAYILAN, aynaAyarBirlestir, type AynaAyar } from '@/modules/ayna/ayar'
import { KAVSAK_VARSAYILAN, mergeKavsakAyar, type KavsakAyar } from '@/modules/kavsak/ayar'
import { IZ_VARSAYILAN, izAyarBirlestir, type IzAyar } from '@/modules/iz-analizi/ayar'
import { IR_VARSAYILAN, mergeIrAyar, type IstatistikRiskAyar } from '@/modules/istatistik-risk/ayar'
import { ILETISIM_VARSAYILAN, iletisimBirlestir, type IletisimAyar } from '@/lib/iletisim'
import { SORGU_VARSAYILAN, sorguAyarBirlestir, type SorguAyar } from '@/lib/sorguOrtak'
import { ADRES_AYAR_VARSAYILAN, adresAyarBirlestir, type AdresAyar } from '@/engine/adres'

/** Bir yayın kaydı. `changes`: o yayında değişen alanlar ve yöneticinin her biri için yazdığı not. */
export interface SettingsVersion { version: string; note: string; at: string; hash: string; by?: string; changes?: { key: string; label: string; kind: string; not?: string }[] }

/** Yöneticinin eklediği bölüm (etken grubu). Paket gruplarının ardından menüde ve raporda yer alır. */
export interface CustomGroup { id: string; title: string; perEntity: 'arac' | 'surucu' | 'yolcu' | 'yaya' | null; note?: string }

/** Delil kodu geçersiz kılmaları: paket kodlarının üstüne eklenen / düzenlenen / gizlenen kodlar. */
export interface EvidenceOverrides {
  /** kartlar: kodun doğrudan görüneceği başlıklar (kart kimlikleri) */
  added: { kod: string; ad: string; not?: string; grup?: string; kartlar?: string[] }[]
  edited: Record<string, { ad?: string; not?: string; grup?: string; kartlar?: string[] }>
  removed: string[]
}

/** Kural profili geçersiz kılması: mapping anahtarları paket profilinin üstüne biner ('FALSE' → tanımsız). `copiedFrom` yeni (kopya) profil işaretidir. */
export interface ProfileOverride { mapping?: Record<string, string>; else?: string; copiedFrom?: string }

export interface Settings {
  engine: EngineSettings
  summaryScope: 'excel' | 'all'
  showDrafts: boolean
  /** Eski şablon (v1) kartlarını göster: birleşik "2. Yol ve Çevre Elemanları" bölümünde ST-02 karşılıklarının ardında eski Yol ve Çevre kartları, ST-02 karşılığı olan '4' sayfası araç kartları. */
  showLegacy: boolean
  showExcelRefs: boolean
  entityLimit: number
  enabledModules: string[]
  reportAranmadi: 'tam' | 'kisa' | 'gizle'
  reportShowDrafts: boolean
  numberingScheme: 'v1' | 'v2' | 'ozel'
  duzeltmeler: { siklikEslemesi: boolean; kacinmaCarpan: boolean; kurumAnlam: boolean; rkEtiket: boolean; ekDosyaIncelemeDurumu: boolean }
  gunes: { thetaBands: { max: number; sinif: string; K: number }[]; varsayilanReaksiyon: number; varsayilanPitch: number; varsayilanUtcOfset: number; oneriEslemesi: Record<string, string> }
  /** Görüş – Fren izi – Hız modülü varsayılanları (Excel sarı hücreleri ve Hız Kontrol Tablosu). */
  gfh: GfhAyar
  /** Sorumluluk Puanlaması (KNAT anahtarları AO7 / AP7 / AQ7 ve TKSR çarpan katsayısı) */
  sorumluluk: SorumlulukAyar
  /** Ayna Görüş Analizi (R46 alanları, kategori tablosu, eşikler, etiketler, öneri eşlemesi, rapor metinleri) */
  ayna: AynaAyar
  /** Kavşak Analizi (ITE / AASHTO parametreleri, kural metinleri, etiketler, rapor metinleri) */
  kavsak: KavsakAyar
  /**
   * Kazadan Kaçınma ↔ sürücü normatif kuralları: madde ("listeId:maddeKey") → kaçınma senaryoları (0–4) eşlemesi.
   * Yalnız yöneticinin değiştirdiği maddeler tutulur; diğerleri madde metninden otomatik (kacinma-mutalaa/normatifBag.ts).
   */
  kacinmaEslesme: Record<string, number[]>
  /** Araç Hasar Şeması: yöneticinin değiştirdiği parça payları ve hasar ağırlıkları (yalnız farklar) */
  hasar: HasarAyar
  /** Kurumlar / Kuruluşlar tespiti: yöneticinin değiştirdiği, eklediği, gizlediği kalemler ve eşikler (yalnız farklar) */
  kurumTespit: KurumTespitAyar
  /** Kartlarda elle eklenen tespit ve tedbirler: 'ortak' herkes görür; 'ozel' yalnız ekleyen. Sunucu yayımlı değeri uygular (_ortakListeCore.ts). */
  elleEklenenler: 'ortak' | 'ozel'
  /** İz Analizi modülü katsayıları, eşikleri, metinleri (μ tablosu ve g: gfh'den ortak) */
  iz: IzAyar
  /** İstatistik ve Risk modülü (referans oranlar, KGM kritik değer sabitleri, eşikler, zaman tabloları, rapor metinleri) */
  istatistikRisk: IstatistikRiskAyar
  /** Giriş ekranındaki WhatsApp iletişimi (telefon + hazır mesajlar); yayınlanınca oturumsuz giriş ekranına da yansır. */
  iletisim: IletisimAyar
  /** Vatandaş sorgu sayfası; yayımlanana kadar kapalı, sunucu yayımlı değeri uygular (_sorguCore.ts) */
  vatandasSorgu: SorguAyar
  /** Kaza yeri adresi ve konum: çevrimiçi adres arama (Nominatim) izni. Varsayılan kapalı (engine/adres.ts › AdresAyar). */
  adres: AdresAyar
  /** Kayıtlı ayarların gördüğü modüller: sonradan eklenen hazır modül, eski ayarlarda kendiliğinden açılır (yönetici kapatmışsa kapalı kalır). */
  knownModules: string[]
  contentOverrides: Record<string, Partial<FactorDef>>
  listOverrides: Record<string, string[]>
  textOverrides: Record<string, string>
  reportMetaOverrides: Record<string, string>
  evidenceOverrides: EvidenceOverrides
  profileOverrides: Record<string, ProfileOverride>
  /** Bilgi bankasına yönetici tarafından eklenen etkenler (tam tanım; düzenlemeleri contentOverrides üzerinden). */
  customFactors: FactorDef[]
  /** Bilgi bankasından kaldırılan paket etkenleri (geri getirilebilir; eski dosyalardaki girişler silinmez). */
  removedFactors: string[]
  customGroups: CustomGroup[]
  /** Yayınlanmamış değişikliklere yöneticinin yazdığı açıklamalar (anahtar: settingsDiff değişiklik anahtarı). Yayında geçmişe taşınır. */
  changeNotes: Record<string, string>
  /** Her düzenlenen alan için düzenleme anındaki paket değerinin özeti (engine/overrides). Paket sonradan değişirse Yayın sekmesinde çakışma olarak görünür. */
  overrideBase: Record<string, string>
  /** Normatif kural listelerine yönetici düzenlemeleri (liste adı, maddeler: metin, başlık, ağırlıklar). */
  normatifOverrides: Record<string, NormatifOverride>
  version: string
  history: SettingsVersion[]
  lastHash: string
}

/** Varsayılan açık modüller (registry'deki hazır modüller). */
/** knownModules alanından önceki sürümlerin bildiği modüller (kapatılmışlarsa yeniden açılmaz). */
const ESKI_MODULLER = ['gunes-etkenligi', 'kacinma-mutalaa']
export const VARSAYILAN_MODULLER = ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk', 'istatistik-risk', 'iz-analizi', 'kavsak', 'ayna', 'emniyet-kemeri', 'surucu-fizyo', 'arac-hasar', 'kurumlar', 'kuruluslar']

export const DEFAULT_SETTINGS: Settings = {
  engine: { renderMode: 'excel', statusProfileOverride: null, vlookupExactAlways: true },
  summaryScope: 'all', showDrafts: false, showLegacy: false, showExcelRefs: false, entityLimit: 6, enabledModules: [...VARSAYILAN_MODULLER], knownModules: [...VARSAYILAN_MODULLER], gfh: GFH_VARSAYILAN, sorumluluk: SORUMLULUK_VARSAYILAN, istatistikRisk: IR_VARSAYILAN, iz: IZ_VARSAYILAN, kavsak: KAVSAK_VARSAYILAN, kacinmaEslesme: {}, ayna: AYNA_VARSAYILAN, iletisim: ILETISIM_VARSAYILAN, adres: ADRES_AYAR_VARSAYILAN,
  reportAranmadi: 'tam', reportShowDrafts: false, numberingScheme: 'v1',
  hasar: {}, kurumTespit: {},
  elleEklenenler: 'ortak', vatandasSorgu: SORGU_VARSAYILAN,
  duzeltmeler: { siklikEslemesi: false, kacinmaCarpan: false, kurumAnlam: false, rkEtiket: false, ekDosyaIncelemeDurumu: false },
  gunes: { thetaBands: [{ max: 5, sinif: 'Tam körlük', K: 0.1 }, { max: 10, sinif: 'Çok yüksek', K: 0.4 }, { max: 20, sinif: 'Yüksek', K: 0.6 }, { max: 45, sinif: 'Orta', K: 0.8 }, { max: 180, sinif: 'Düşük/önemsiz', K: 1 }],
    varsayilanReaksiyon: 1.5, varsayilanPitch: 0, varsayilanUtcOfset: 3, oneriEslemesi: { 'Tam körlük': 'Yetersiz', 'Çok yüksek': 'Yetersiz', 'Yüksek': 'Belirsiz', 'Orta': 'Yeterli', 'Düşük/önemsiz': 'Yeterli' } },
  contentOverrides: {}, listOverrides: {}, textOverrides: {}, reportMetaOverrides: {},
  evidenceOverrides: { added: [], edited: {}, removed: [] },
  profileOverrides: {},
  customFactors: [], removedFactors: [], customGroups: [], changeNotes: {}, overrideBase: {}, normatifOverrides: {},
  version: `${CONTENT_VERSION}`, history: [{ version: CONTENT_VERSION, note: 'Paketle gelen varsayılan içerik', at: '2026-10-25T00:00:00Z', hash: 'paket' }], lastHash: 'paket',
}

/** Eski (persist edilmiş ya da dışa aktarılmış) ayarları DEFAULT_SETTINGS ile tamamlar; eksik alanlar varsayılandan gelir. */
export function mergeSettings(partial: Partial<Settings> | null | undefined): Settings {
  const p = partial ?? {}
  return normalizeOverrides({
    ...DEFAULT_SETTINGS, ...p,
    // Eski şablon (v1) kartları kaldırıldı (17.12.2026): kayıtlı / yayımlanmış ayarda açık kalmış olsa da kapalı
    showLegacy: false,
    // Excel kaynak izleri (hücre adresleri, sayfa adları) kullanıcıya gösterilmez (17.12.2026)
    showExcelRefs: false,
    engine: { ...DEFAULT_SETTINGS.engine, ...(p.engine ?? {}) },
    duzeltmeler: { ...DEFAULT_SETTINGS.duzeltmeler, ...(p.duzeltmeler ?? {}) },
    gunes: { ...DEFAULT_SETTINGS.gunes, ...(p.gunes ?? {}) },
    sorumluluk: { ...DEFAULT_SETTINGS.sorumluluk, ...(p.sorumluluk ?? {}) },
    ayna: aynaAyarBirlestir(p.ayna),
    iz: izAyarBirlestir(p.iz),
    hasar: p.hasar ?? {}, kurumTespit: p.kurumTespit ?? {},
    elleEklenenler: p.elleEklenenler === 'ozel' ? 'ozel' : 'ortak',
    istatistikRisk: mergeIrAyar(p.istatistikRisk),
    gfh: { ...DEFAULT_SETTINGS.gfh, ...(p.gfh ?? {}), muTablosu: p.gfh?.muTablosu ?? DEFAULT_SETTINGS.gfh.muTablosu },
    kavsak: mergeKavsakAyar(p.kavsak),
    kacinmaEslesme: p.kacinmaEslesme ?? {},
    iletisim: iletisimBirlestir(p.iletisim),
    adres: adresAyarBirlestir(p.adres),
    vatandasSorgu: sorguAyarBirlestir(p.vatandasSorgu),
    // Yeni eklenen modüller: kayıtlı ayar onları hiç görmediyse aç
    enabledModules: [...(p.enabledModules ?? DEFAULT_SETTINGS.enabledModules), ...VARSAYILAN_MODULLER.filter((m) => p.enabledModules && !(p.knownModules ?? ESKI_MODULLER).includes(m) && !p.enabledModules.includes(m))],
    knownModules: [...VARSAYILAN_MODULLER],
    contentOverrides: p.contentOverrides ?? {}, listOverrides: p.listOverrides ?? {}, textOverrides: p.textOverrides ?? {}, reportMetaOverrides: p.reportMetaOverrides ?? {},
    evidenceOverrides: { added: p.evidenceOverrides?.added ?? [], edited: p.evidenceOverrides?.edited ?? {}, removed: p.evidenceOverrides?.removed ?? [] },
    profileOverrides: p.profileOverrides ?? {},
    customFactors: p.customFactors ?? [], removedFactors: p.removedFactors ?? [], customGroups: p.customGroups ?? [], changeNotes: p.changeNotes ?? {},
    history: p.history ?? DEFAULT_SETTINGS.history,
    overrideBase: p.overrideBase ?? {},
    normatifOverrides: p.normatifOverrides ?? {},
  })
}

/** Düzenlemelerden pakete eşit kısımları ayıklar (eski sürümlerin tam ST-02 kopyaları dahil) ve eksik tabanları yazar. */
export function normalizeOverrides(s: Settings): Settings {
  const contentOverrides = trimAll(s.contentOverrides)
  const normatifOverrides = trimNormatif(s.normatifOverrides ?? {})
  return { ...s, contentOverrides, normatifOverrides, overrideBase: stampBases({ ...s, contentOverrides, normatifOverrides }) }
}

export async function hashSettings(s: Settings): Promise<string> {
  const { history: _h, lastHash: _l, changeNotes: _n, ...rest } = s
  const text = JSON.stringify(rest)
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  let h = 0; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(16)
}

/** Merkezle eşitleme durumu (hash'e girmez). `base`: en son alınan/yayınlanan merkezi ayar — taslak farkı buna göre hesaplanır. */
export interface SyncState {
  /** Merkezde yayımlı sürümün hash'i (taslağın dayandığı sürüm). null: merkez henüz hiç okunmadı / boş. */
  publishedHash: string | null
  publishedAt: string | null
  publishedBy: string | null
  /** Yayınlanmamış yerel değişiklik var mı (yalnız yönetici düzenleyebilir). */
  dirty: boolean
  /** Taslak varken merkezde başka bir yayın görüldü. */
  centralAhead: { version?: string; hash?: string; publishedAt?: string; publishedBy?: string } | null
  lastCheck: string | null
  base: Settings | null
}
const INITIAL_SYNC: SyncState = { publishedHash: null, publishedAt: null, publishedBy: null, dirty: false, centralAhead: null, lastCheck: null, base: null }

interface SettingsStore {
  settings: Settings
  adminToken: string | null
  sync: SyncState
  update: (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
  /** Yeni sürüm numarası + hash + geçmiş kaydı üretir (durumu değiştirmez); yayın başarılı olunca `applyPublished` ile yazılır. */
  prepareVersion: (note: string, by: string, changes: SettingsVersion['changes']) => Promise<Settings>
  applyPublished: (s: Settings, meta: { publishedAt?: string; publishedBy?: string }) => void
  /** Merkezden gelen ayarı uygular (taslak silinir). */
  applyCentral: (s: Settings, meta: { publishedAt?: string; publishedBy?: string }) => void
  setSync: (patch: Partial<SyncState>) => void
  reset: () => void
  setAdminToken: (t: string | null) => void
  importSettings: (s: Settings) => void
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,
      adminToken: null,
      sync: INITIAL_SYNC,
      update: (patch) => set((st) => {
        const next = { ...st.settings, ...(typeof patch === 'function' ? patch(st.settings) : patch) }
        const touched = next.contentOverrides !== st.settings.contentOverrides || next.listOverrides !== st.settings.listOverrides || next.normatifOverrides !== st.settings.normatifOverrides
        return { settings: touched ? normalizeOverrides(next) : next, sync: { ...st.sync, dirty: true } }
      }),
      prepareVersion: async (note, by, changes) => {
        const s = get().settings
        const [maj, min, pat] = s.version.split('.').map(Number)
        const version = `${maj}.${min}.${(pat || 0) + 1}`
        const next = { ...s, version, changeNotes: {} }
        const hash = await hashSettings(next)
        return { ...next, lastHash: hash, history: [...s.history, { version, note, at: new Date().toISOString(), hash, by, changes }] }
      },
      applyPublished: (s, meta) => set((st) => ({ settings: s, sync: { ...st.sync, publishedHash: s.lastHash, publishedAt: meta.publishedAt ?? new Date().toISOString(), publishedBy: meta.publishedBy ?? null, dirty: false, centralAhead: null, base: s } })),
      applyCentral: (s, meta) => {
        const merged = mergeSettings(s)
        set((st) => ({ settings: merged, sync: { ...st.sync, publishedHash: merged.lastHash, publishedAt: meta.publishedAt ?? null, publishedBy: meta.publishedBy ?? null, dirty: false, centralAhead: null, lastCheck: new Date().toISOString(), base: merged } }))
      },
      setSync: (patch) => set((st) => ({ sync: { ...st.sync, ...patch } })),
      reset: () => set((st) => ({ settings: { ...DEFAULT_SETTINGS, version: st.settings.version, history: st.settings.history, lastHash: st.settings.lastHash }, sync: { ...st.sync, dirty: true } })),
      setAdminToken: (t) => set({ adminToken: t }),
      importSettings: (s) => set((st) => ({ settings: { ...mergeSettings(s), version: st.settings.version, history: st.settings.history, lastHash: st.settings.lastHash }, sync: { ...st.sync, dirty: true } })),
    }),
    {
      name: 'seres-settings',
      partialize: (s) => ({ settings: s.settings, sync: s.sync }),
      // Eski sürümden kalan kayıtlarda eksik alanlar DEFAULT_SETTINGS'ten tamamlanır.
      merge: (persisted, current) => {
        const p = persisted as Partial<SettingsStore> | undefined
        return { ...current, settings: mergeSettings(p?.settings), sync: { ...INITIAL_SYNC, ...(p?.sync ?? {}), centralAhead: null } }
      },
    },
  ),
)

export const useSettings = () => useSettingsStore((s) => s.settings)
