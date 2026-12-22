/** Paketle gelen içerik (Faz 0 çıkarımı). Ayarlar katmanı bunun üstüne biner. */
import factorsIndex from '@content/core/factors/index.json'
import sections from '@content/core/factors/sections.json'
import statusProfiles from '@content/core/rules/status-profiles.json'
import constants from '@content/core/rules/constants.json'
import lists from '@content/core/lists/index.json'
import evidenceCodes from '@content/core/evidence-codes.json'
import legalTexts from '@content/core/legal-texts.json'
import reportMeta from '@content/core/report-meta.json'
import partyLabels from '@content/core/party-labels.json'
import excelMap from '@content/core/excel-map.json'
import excelMapV2 from '@content/core/excel-map-v2.json'
import sampleCase from '@content/core/sample-case.json'
import sampleCaseV1 from '@content/core/sample-case-v1.json'
import inputFields from '@content/core/input-fields.json'
import inputFieldsV1 from '@content/core/input-fields-v1.json'
import istatistikMetinleri from '@content/core/knowledge/istatistik-metinleri.json'
import { DELIL_KARTLARI } from './delilBasliklari'
import type { FactorDef, StatusProfile } from '@/engine/types'
import { BOLUM_BASLIKLARI, numaraUygula, yeniKodlar } from './numaralandirma'

/** Etken grubu dosyaları index.json'daki sırayla yüklenir (yeni grup = yeni dosya; kod değişikliği gerekmez). */
const groupModules = import.meta.glob('../../content/core/factors/*.json', { eager: true }) as Record<string, { default: { factors?: unknown[] } }>
const groupFiles: Record<string, { factors: unknown[] }> = {}
for (const g of factorsIndex.groups) {
  const key = Object.keys(groupModules).find((p) => p.endsWith(`/${g.file}`))
  if (key) groupFiles[g.group] = { factors: groupModules[key].default.factors ?? [] }
}
// Kart kodları menüdeki bölüm numaralarıyla (bkz. numaralandirma.ts)
const KODLAR = yeniKodlar(Object.fromEntries(Object.entries(groupFiles).map(([g, v]) => [g, v.factors as FactorDef[]])))
for (const v of Object.values(groupFiles)) v.factors = (v.factors as FactorDef[]).map((f) => numaraUygula(f, KODLAR.get(f.id)))

export interface GroupMeta { group: string; file: string; count: number; drafts: number; template: 'v1' | 'st02'; legacy: boolean; sheet: string; perEntity: 'arac' | 'surucu' | 'yolcu' | 'yaya' | null }
export const GROUP_META: GroupMeta[] = factorsIndex.groups as GroupMeta[]
export const GROUP_META_BY_ID: Map<string, GroupMeta> = new Map(GROUP_META.map((g) => [g.group, g]))
export const GROUP_ORDER = factorsIndex.groups.map((g) => g.group)
export const GROUP_TITLES: Record<string, string> = { ...(factorsIndex.groupTitles as Record<string, string>), ...BOLUM_BASLIKLARI }
/** Bir Excel sayfasına karşılık gelen (raporda yer alan) gruplar; taslak-yalnız gruplar ve v1 legacy ayrı. */
export const GROUP_PAGES: GroupMeta[] = GROUP_META.filter((g) => g.count > g.drafts)
export const SECTION_TITLES: Record<string, string> = (sections as { sections: Record<string, string> }).sections

export const ALL_FACTORS: FactorDef[] = GROUP_ORDER.flatMap((g) => (groupFiles[g]?.factors ?? []) as FactorDef[])
export const FACTOR_BY_ID: Map<string, FactorDef> = new Map(ALL_FACTORS.map((f) => [f.id, f]))
export const FACTORS_BY_GROUP: Record<string, FactorDef[]> = Object.fromEntries(GROUP_ORDER.map((g) => [g, (groupFiles[g]?.factors ?? []) as FactorDef[]]))

export const STATUS_PROFILES: StatusProfile[] = [...(statusProfiles.profiles as unknown as StatusProfile[]), statusProfiles.merged as unknown as StatusProfile]
export const STATUS_PROFILE_BY_ID: Map<string, StatusProfile> = new Map(STATUS_PROFILES.map((p) => [p.id, p]))
export const STATUS_INPUTS: string[] = statusProfiles.inputs

export const CONSTANTS = constants
export const LISTS = lists.lists as Record<string, { id: string; source: string; items: (string | number)[]; usedBy: { sheet: string; cells: string }[]; named?: boolean }>
export const LIST_USAGE = lists.usage as { sheet: string; cells: string; listId: string }[]
export const EVIDENCE_CODES = evidenceCodes
export const LEGAL_TEXTS = legalTexts
export const REPORT_META = reportMeta
export const PARTY_LABELS = partyLabels
export const EXCEL_MAP = excelMap
export const EXCEL_MAP_V2 = excelMapV2
export const SAMPLE_CASE = sampleCase
export const SAMPLE_CASE_V1 = sampleCaseV1
export const INPUT_FIELDS = inputFields
export const INPUT_FIELDS_V1 = inputFieldsV1
export const ISTATISTIK_METINLERI = istatistikMetinleri
export const CONTENT_VERSION: string = factorsIndex.version

/** Bir hücre için (ör. "Grş 1", "D43") liste kimliği bulur. */
export function listIdForCell(sheet: string, cell: string): string | undefined {
  const col = cell.replace(/\d+/g, '')
  const row = +cell.replace(/\D+/g, '')
  for (const u of LIST_USAGE) {
    if (u.sheet !== sheet) continue
    for (const ref of u.cells.split(' ')) {
      const [a, b] = ref.split(':')
      const ac = a.replace(/\d+/g, ''), ar = +a.replace(/\D+/g, '')
      if (!b) { if (ac === col && ar === row) return u.listId; continue }
      const bc = b.replace(/\d+/g, ''), br = +b.replace(/\D+/g, '')
      if (col.length === ac.length && col >= ac && col <= bc && row >= ar && row <= br) return u.listId
      if (col.length !== ac.length && colIndex(col) >= colIndex(ac) && colIndex(col) <= colIndex(bc) && row >= ar && row <= br) return u.listId
    }
  }
  return undefined
}

function colIndex(c: string): number { let n = 0; for (const ch of c) n = n * 26 + (ch.charCodeAt(0) - 64); return n }

export function listItems(listId: string | undefined, overrides?: Record<string, string[]>): string[] {
  if (!listId) return []
  const ov = overrides?.[listId]
  // Yönetici listesi: her satır bir öğe; boş satırlar ve baş/son boşluklar atılır.
  if (ov) return ov.map((x) => String(x).trim()).filter(Boolean)
  return (LISTS[listId]?.items ?? []).map(String)
}

const libraryFiles = import.meta.glob('../../content/core/factors/library-rows/*.json') as Record<string, () => Promise<{ default: Record<string, { row: number; cells: Record<string, unknown> }[]> }>>
/** Bir etkenin kütüphane satırlarını (ham Excel bloğu) gerektiğinde yükler. */
export async function loadLibraryRows(factor: FactorDef): Promise<{ row: number; cells: Record<string, unknown> }[]> {
  const path = Object.keys(libraryFiles).find((p) => p.endsWith(`/${factor.group}.json`))
  if (!path) return []
  const m = await libraryFiles[path]()
  return m.default[factor.id] ?? []
}

/* ───────────── Ayar katmanıyla birleşen saf yardımcılar ───────────── */

/** Delil kodu — paket + ayar katmanının birleşimi. */
export interface EvidenceCode { kod: string; ad: string; not: string; grup: string; kaynak: 'paket' | 'eklendi' | 'düzenlendi'; /** ilgili başlıklar: kod yalnız bu kartlarda doğrudan görünür */ kartlar: string[] }
type EvidenceOverridesLike = { added: { kod: string; ad: string; not?: string; grup?: string; kartlar?: string[] }[]; edited: Record<string, { ad?: string; not?: string; grup?: string; kartlar?: string[] }>; removed: string[] }

/** "ÇEV-02" → "ÇEV", "ZMN-KYN-02" → "ZMN-KYN" (son parça sayı ise atılır). */
export function evidenceGroupOf(kod: string): string {
  const parts = kod.split('-')
  if (parts.length > 1 && /^\d+$/.test(parts[parts.length - 1])) return parts.slice(0, -1).join('-')
  return parts.length > 1 ? parts[0] : ''
}

/** Excel'in kendi notu: "ÇAL-01 yerine YÇL-01 daha doğru" — eski ÇAL kodları YÇL'ye eşlenir (eski dosyalardaki seçim korunur). */
export const DELIL_KOD_ESLEME: Record<string, string> = { 'ÇAL-01': 'YÇL-01', 'ÇAL-İŞR-01': 'YÇL-İŞR-01' }
export const delilKoduNormal = (kod: string): string => DELIL_KOD_ESLEME[kod.trim()] ?? kod.trim()

/** Delil kodu grubu (kodun ilk parçası) → okunur ad; seçicide başlık olarak kullanılır. */
export const DELIL_GRUP_ADI: Record<string, string> = {
  'ÇEV': 'Çevre, hava ve aydınlık', 'ZMN': 'Zaman', 'YOL': 'Yol ve yol elemanları', 'YÜZ': 'Yol yüzeyindeki izler', 'TRF': 'Trafik akışı',
  'ÇRP': 'Çarpışma noktası', 'KON': 'Son konumlar', 'GRŞ': 'Görüş', 'SNY': 'Sinyalizasyon', 'BKM': 'Bakım kayıtları', 'YÇL': 'Yol çalışması',
  'GÇT': 'Geçit', 'RSK': 'Önceki kayıtlar', 'ETS': 'Elektronik kayıtlar', 'HIZ': 'Hız', 'GÖZ': 'Kolluk gözlemi', 'SIN': 'Sınırlılık', 'ST02': 'ST-02 referansları',
}
export const delilGrubu = (kod: string): string => kod.split('-')[0]

/** Paketten gelen delil kodları (tekilleştirilmiş; ad eşlemesi mapping'den).
 *  Excel listesindeki (Tanım!C2000:C2080) kod olmayan satırlar atılır: tek başına grup önekleri (ÇEV, ZMN…),
 *  not sütunundan kaçmış eski İngilizce kodlar (OBS-01, LIM-01…) ve tekrarlar. ÇAL → YÇL (adı ÇAL satırından). */
export function packageEvidenceCodes(): EvidenceCode[] {
  const ec = evidenceCodes as { codes: { kod: string; sira: number | null; not: string }[]; mapping: { eskiKod: string; turkceKod: string; ad: string }[] }
  const ad = (kod: string) => ec.mapping.find((m) => m.turkceKod === kod)?.ad ?? ''
  const turkce = new Set(ec.mapping.map((m) => m.turkceKod))
  const eskiIngilizce = new Set(ec.mapping.map((m) => m.eskiKod).filter((k) => !turkce.has(k)))
  const seen = new Set<string>()
  const out: EvidenceCode[] = []
  for (const c of ec.codes) {
    const ham = String(c.kod ?? '').trim()
    const kod = delilKoduNormal(ham)
    if (!kod || seen.has(kod) || !/\d/.test(kod) || eskiIngilizce.has(kod)) continue
    seen.add(kod)
    const eski = Object.keys(DELIL_KOD_ESLEME).find((k) => DELIL_KOD_ESLEME[k] === kod)
    // Not sütunu Excel'de eski kod / yazışma metni taşıyor; kullanıcıya anlamlı değil, alınmaz.
    out.push({ kod, ad: ad(kod) || (eski ? ad(eski) : ''), not: '', grup: evidenceGroupOf(kod), kaynak: 'paket', kartlar: DELIL_KARTLARI[kod] ?? [] })
  }
  return out
}

/** Paket kodları + ayar katmanı (eklenen / düzenlenen / gizlenen). Gizlenenler hariç, kod benzersiz. */
export function effectiveEvidenceCodes(settings: { evidenceOverrides?: EvidenceOverridesLike }): EvidenceCode[] {
  const ov: EvidenceOverridesLike = settings.evidenceOverrides ?? { added: [], edited: {}, removed: [] }
  const removed = new Set(ov.removed)
  const out: EvidenceCode[] = []
  for (const c of packageEvidenceCodes()) {
    if (removed.has(c.kod)) continue
    const e = ov.edited[c.kod]
    out.push(e ? { ...c, ad: e.ad ?? c.ad, not: e.not ?? c.not, grup: e.grup ?? c.grup, kartlar: e.kartlar ?? c.kartlar, kaynak: 'düzenlendi' } : c)
  }
  const seen = new Set(out.map((c) => c.kod))
  for (const a of ov.added) {
    const kod = String(a.kod ?? '').trim()
    if (!kod || seen.has(kod) || removed.has(kod)) continue
    seen.add(kod)
    out.push({ kod, ad: a.ad ?? '', not: a.not ?? '', grup: a.grup ?? evidenceGroupOf(kod), kaynak: 'eklendi', kartlar: a.kartlar ?? [] })
  }
  return out
}

type ProfileOverrideLike = { mapping?: Record<string, string>; else?: string; copiedFrom?: string }

/** Paket profilleri + ayar katmanı. Override mapping'inde 'FALSE' değeri anahtarı siler (⚠ tanımsız). Yeni (kopya) profiller de eklenir. */
export function effectiveProfileList(settings: { profileOverrides?: Record<string, ProfileOverrideLike> }): StatusProfile[] {
  const ov = settings.profileOverrides ?? {}
  const apply = (base: StatusProfile, o: ProfileOverrideLike | undefined): StatusProfile => {
    if (!o) return base
    const mapping: Record<string, string> = { ...base.mapping, ...(o.mapping ?? {}) }
    for (const k of Object.keys(mapping)) if (mapping[k] === 'FALSE') delete mapping[k]
    return { ...base, mapping, else: o.else ?? base.else }
  }
  const out = STATUS_PROFILES.map((p) => apply(p, ov[p.id]))
  for (const [id, o] of Object.entries(ov)) {
    if (STATUS_PROFILE_BY_ID.has(id)) continue
    const src = o.copiedFrom ? STATUS_PROFILE_BY_ID.get(o.copiedFrom) : undefined
    out.push(apply({ id, mapping: src?.mapping ?? {}, else: src?.else ?? 'FALSE', sheets: [], ...(src?.input ? { input: src.input } : {}) }, o))
  }
  return out
}

export function effectiveProfiles(settings: { profileOverrides?: Record<string, ProfileOverrideLike> }): Map<string, StatusProfile> {
  return new Map(effectiveProfileList(settings).map((p) => [p.id, p]))
}
