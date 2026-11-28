/** Etken grubu → analiz sayfası rotası. Sabit rotalar v1 sayfaları için korunur; yeni gruplar genel rotayı kullanır. */
import { GROUP_META_BY_ID } from '@/content'
import { useSettingsStore } from '@/store/settingsStore'

const FIXED: Record<string, string> = { 'yol-cevre': '/analiz/yol-elemanlari', arac: '/analiz/arac', surucu: '/analiz/surucu', yolcu: '/analiz/yolcu', yaya: '/analiz/yaya', 'yol-elemanlari': '/analiz/yol-elemanlari' }

export function groupBase(group: string): string {
  return FIXED[group] ?? `/analiz/grup/${group}`
}

/** Varlıklı gruplarda `/n` (1'den başlar) eklenir. */
export function groupRoute(group: string, entityIndex?: number | null): string {
  const perEntity = GROUP_META_BY_ID.get(group)?.perEntity ?? useSettingsStore.getState().settings.customGroups.find((g) => g.id === group)?.perEntity
  const base = groupBase(group)
  return perEntity ? `${base}/${(entityIndex ?? 0) + 1}` : base
}

export function cardRoute(group: string, factorId: string, entityIndex?: number | null): string {
  return `${groupRoute(group, entityIndex)}#kart-${factorId}-${entityIndex ?? 0}`
}
