import { kartVerisi, type KisiBilgisi } from '@/lib/kisiVerisi'
import { EGIM_KARTI, egimNotu } from './egim'
import { mutalaaTaslagi, takdirCumlesi } from '@/lib/mutalaaTaslagi'
import { useMemo } from 'react'
import { ALL_FACTORS, GROUP_ORDER, GROUP_META, GROUP_TITLES, CONTENT_VERSION, effectiveProfiles, listItems } from '@/content'
import type { CaseData } from '@/model/case'
import { ENTITY_KIND_BY_FACTOR } from '@/model/case'
import type { FactorDef, FactorEntry, FactorResult } from './types'
import { evaluateFactor } from './factor'
import { applyOverride } from './overrides'
import { oncekiKuralla, oncekiKuralMi } from './durumKurali'
import { eqTR } from './excel-compat'
import { findEntry, useCaseStore } from '@/store/caseStore'
import { useSettingsStore, type Settings } from '@/store/settingsStore'
import { buildSummary } from './summary'

export const keyOf = (factorId: string, idx: number | null | undefined) => `${factorId}#${idx ?? 0}`

export interface EvaluatedCard { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined; result: FactorResult; /** Önizlemede düzeltilmiş tespit cümlesi (yoksa kayıttan kurulur) */ tespitMetni?: string; /** Karta bağlı Veri Girişi bilgileri (kişi kartları) */ veri?: KisiBilgisi[] }

/** Paket içindeki grup içi sıra (1'den başlar); `order` verilmemişse bu kullanılır. */
export const PACKAGE_ORDER: Map<string, number> = (() => {
  const m = new Map<string, number>()
  const counters: Record<string, number> = {}
  for (const f of ALL_FACTORS) { counters[f.group] = (counters[f.group] ?? 0) + 1; m.set(f.id, counters[f.group]) }
  return m
})()

/** Ayarlardaki içerik geçersiz kılmalarını uygular; grup sırası GROUP_ORDER (+ yönetici bölümleri), grup içi sıra `order` (yoksa paket sırası).
 *  Kaldırılan paket etkenleri atlanır; yöneticinin eklediği etkenler (customFactors) kendi grubunun sonuna eklenir. */
export function effectiveFactors(settings: Settings): FactorDef[] {
  const ov = settings.contentOverrides
  const removed = new Set(settings.removedFactors ?? [])
  const custom = settings.customFactors ?? []
  const base = [...ALL_FACTORS.filter((f) => !removed.has(f.id) && (settings.showLegacy || !f.legacy)), ...custom.filter((f) => !removed.has(f.id))]
  const list = base.map((f, i) => ({ def: applyOverride(f, ov[f.id]), i }))
  const order = groupOrder(settings)
  const gi = (g: string) => { const k = order.indexOf(g); return k < 0 ? order.length : k }
  const ord = (d: FactorDef) => (typeof d.order === 'number' && Number.isFinite(d.order) ? d.order : (PACKAGE_ORDER.get(d.id) ?? 1000))
  return list.sort((a, b) => gi(a.def.group) - gi(b.def.group) || ord(a.def) - ord(b.def) || a.i - b.i).map((x) => x.def)
}

/** Paket grupları + yöneticinin eklediği bölümler (sırayla). */
export function groupOrder(settings: Pick<Settings, 'customGroups'>): string[] {
  return [...GROUP_ORDER, ...(settings.customGroups ?? []).map((g) => g.id).filter((id) => !GROUP_ORDER.includes(id))]
}

export interface GroupInfo { group: string; title: string; perEntity: 'arac' | 'surucu' | 'yolcu' | 'yaya' | null; custom: boolean; template: 'v1' | 'st02'; legacy: boolean; sheet: string }
/** Menü, rapor ve Ayarlar için tüm bölümler. */
export function effectiveGroups(settings: Pick<Settings, 'customGroups'>): GroupInfo[] {
  return [
    ...GROUP_META.map((g) => ({ group: g.group, title: GROUP_TITLES[g.group] ?? g.group, perEntity: g.perEntity, custom: false, template: g.template, legacy: g.legacy, sheet: g.sheet })),
    ...(settings.customGroups ?? []).filter((g) => !GROUP_ORDER.includes(g.id)).map((g) => ({ group: g.id, title: g.title, perEntity: g.perEntity, custom: true, template: 'v1' as const, legacy: false, sheet: '' })),
  ]
}
export function groupTitle(settings: Pick<Settings, 'customGroups'>, g: string): string {
  return GROUP_TITLES[g] ?? settings.customGroups?.find((x) => x.id === g)?.title ?? g
}

/** Yönetici listesiyle birleşmiş liste öğeleri (bileşenler için). */
export function useListItems(listId: string | undefined): string[] {
  const ov = useSettingsStore((s) => s.settings.listOverrides)
  return useMemo(() => listItems(listId, ov), [listId, ov])
}

const yalin = (t: unknown) => String(t ?? '').replace(/^\s*[A-ZÇĞİÖŞÜ]{2,5}-\d+\s*/, '').replace(/[:.…\s]+$/, '').trim()
/** Üst kartın seçimi (sınıf adı) bu ayrıntı kartını açıyor mu? Üst kart yoksa/değerlendirilmediyse açık kabul edilir. */
export function kosulAcik(def: FactorDef, ebeveyn: EvaluatedCard | undefined): boolean {
  if (!def.kosul) return true
  if (!ebeveyn) return true
  return kosulSecimEslesir(def, ebeveyn.result.st02?.sinifAd || ebeveyn.result.valueText || ebeveyn.result.value)
}
/** Üst seçimin değeri (sınıf adı / kodlu metin) bu ayrıntı kartını açıyor mu? */
export function kosulSecimEslesir(def: FactorDef, deger: unknown): boolean {
  if (!def.kosul) return true
  const secim = yalin(deger)
  if (!secim) return false
  return [...def.kosul.siniflar, ...(def.kosul.hepsi ?? [])].some((s) => eqTR(secim, s) || eqTR(secim.split(':')[0], s))
}

export function evaluateAll(caseData: CaseData, settings: Settings): Map<string, EvaluatedCard> {
  const out = new Map<string, EvaluatedCard>()
  const ctx = { caseData: caseData as unknown as Record<string, unknown>, profiles: effectiveProfiles(settings), settings: settings.engine, contentVersion: CONTENT_VERSION }
  const onceki = oncekiKuralMi(caseData)
  for (const d of effectiveFactors(settings)) {
    const def = onceki ? oncekiKuralla(d) : d
    if (def.draft && !settings.showDrafts && !def.showInReport) continue
    // Birleşik bölüm: metni ST-02 kartına tamamlayıcı olarak taşınmış eski şablon kartı yalnız kendi kaydı varsa görünür
    if (def.birlesikHedef && !caseData.factorEntries.some((e) => e.factorId === def.id && (e.incelemeDurumu || e.muteala || e.selectedValue))) continue
    const kind = def.perEntity ? ENTITY_KIND_BY_FACTOR[def.perEntity] : null
    const count = kind ? Math.max(1, caseData[kind]?.length ?? 0) : 1
    for (let i = 0; i < count; i++) {
      const idx = kind ? i : null
      if (def.kosul && !kosulAcik(def, out.get(keyOf(def.kosul.ebeveyn, idx)))) continue // seçime bağlı ayrıntı kartı kapalı
      const entry = findEntry(caseData.factorEntries, def.id, idx)
      const k: EvaluatedCard = { def, entityIndex: idx, entry, result: evaluateFactor(def, entry, ctx) }
      if (def.veriAlanlari?.length) k.veri = kartVerisi(caseData, def, idx)
      if (def.id === EGIM_KARTI && k.result.st02) { const not = egimNotu(caseData); if (not) k.result = { ...k.result, st02: { ...k.result.st02, egimNotu: not } } }
      // Hazır mütalaa: metin kayıtta değil, güncel seçimlerden kurulur
      if (entry?.mutalaaTaslak) k.entry = { ...entry, muteala: mutalaaTaslagi(k, entry.mutalaaTaslak, takdirCumlesi(caseData.dosya, settings.textOverrides), caseData).metin }
      out.set(keyOf(def.id, idx), k)
    }
  }
  return out
}

export function useAllResults(): Map<string, EvaluatedCard> {
  const caseData = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  return useMemo(() => evaluateAll(caseData, settings), [caseData, settings])
}

/** Sonuç özeti (saf; depodan bağımsız — ör. geçmiş raporun dondurulmuş kopyası için). */
export function ozetHesapla(all: Map<string, EvaluatedCard>, summaryScope: Settings['summaryScope']) {
  const items = [...all.values()].map((c) => ({ def: c.def, result: c.result, muteala: String(c.entry?.muteala ?? '') }))
  const groups = summaryScope === 'excel' ? ['yol-elemanlari', 'yol-cevre'] : undefined
  const s = buildSummary(items, groups)
  const etken = s.rows.filter((r) => r.durum === 'ETKEN').length
  const incelenmeli = s.rows.filter((r) => r.durum === 'İNCELENMELİ').length
  const ozel = items.filter((i) => i.result.durum === 'ÖZEL İSTEMLİ' || i.result.durum === 'ÖZEL İNCELEMELİ' || i.result.durum === 'İNCELEMELİ').length
  const tanimsiz = items.filter((i) => !i.result.durumDefined).length
  return { ...s, etken, incelenmeli, ozel, tanimsiz, total: items.length }
}

export function useSummary() {
  const all = useAllResults()
  const settings = useSettingsStore((s) => s.settings)
  return useMemo(() => ozetHesapla(all, settings.summaryScope), [all, settings.summaryScope])
}
