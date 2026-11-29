/**
 * Normatif kural maddelerine modül önerileri (öneri çipi). Modüller buraya kaynak ekler; NormatifPanel açık modüllerin
 * önerilerini ilgili maddenin yanında gösterir. Bilirkişi "Uygula" demeden cevaba yazılmaz.
 */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { NormatifKapsam } from '@/engine/normatif'
import { kavsakNormatifOnerileri, type NormatifOneri } from './kavsak/oneri'

export type { NormatifOneri }
export interface NormatifOneriKaynagi { moduleId: string; oner: (c: CaseData, settings: Settings, kapsam: NormatifKapsam, index: number | null) => NormatifOneri[] }

export const NORMATIF_ONERI_KAYNAKLARI: NormatifOneriKaynagi[] = [
  { moduleId: 'kavsak', oner: (c, s, kapsam, index) => (kapsam === 'surucu' && index !== null ? kavsakNormatifOnerileri(c, s, index) : []) },
]

/** Açık modüllerin bu kayıt için önerileri: liste → madde → öneri. */
export function normatifOnerileri(c: CaseData, settings: Settings, kapsam: NormatifKapsam, index: number | null): Record<string, Record<string, NormatifOneri>> {
  const out: Record<string, Record<string, NormatifOneri>> = {}
  for (const k of NORMATIF_ONERI_KAYNAKLARI) {
    if (!settings.enabledModules.includes(k.moduleId)) continue
    for (const o of k.oner(c, settings, kapsam, index)) (out[o.listeId] ??= {})[o.maddeKey] ??= o
  }
  return out
}
