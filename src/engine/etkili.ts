/**
 * Veri girişi sırasında "etkili olabilir" olarak işaretlenen maddeler.
 *
 * Veri girişini yapan kişi bir alanı (ör. 2.1 Gün Durumu) kazada etkili olabilecek madde olarak işaretler.
 * İşaret, alanın somut yoluyla (`yolCevre.gunDurumu`, `suruculer[1].alkolDerecesi`) `caseData.etkili` dizisinde
 * tutulur. O alana bağlı kartlarda (Veri Girişi alanından beslenen ya da alanın ST-02 karşılığı olan kart) ve ilgili
 * bölüm sayfasının üstünde uyarı gösterilir. Bu bir değerlendirme notudur; kartın durumunu (ETKEN vb.) değiştirmez.
 */
import { alanEtiketi } from '@/content/alanEtiketleri'
import { INPUT_FIELDS } from '@/content'
import type { CaseData, EntityKind } from '@/model/case'
import type { FactorDef } from './types'
import { GFH_SABLON_ALANLARI } from '@/modules/gorus-fren-hiz/alanlar'
import { AYNA_SABLON_ALANLARI } from '@/modules/ayna/alanlar'

export interface EtkiliAlan { path: string; section: string; label: string; st02FactorId?: string | null }

const ALANLAR: EtkiliAlan[] = [
  ...((INPUT_FIELDS as unknown as { grs1: EtkiliAlan[] }).grs1),
  ...((INPUT_FIELDS as unknown as { legacy: EtkiliAlan[] }).legacy),
  ...GFH_SABLON_ALANLARI.filter((f) => !f.path.includes('.inceleme.')),
  ...AYNA_SABLON_ALANLARI.filter((f) => !f.path.endsWith('.not')),
].filter((f) => f.path && f.section !== 'taraflar' && (f as { kind?: string }).kind !== 'header')
const ALAN_BY_PATH = new Map(ALANLAR.map((f) => [f.path, f]))

export const ETKILI_NOTU = 'Bu maddenin kazada etkili olabileceği, veri girişini yapan kişi tarafından değerlendirilmiştir.'

/** Veri Girişi'nde işaretlenebilir mi (taraf / görevlendirme bilgileri hariç). */
export const isaretlenebilir = (sablonYol: string) => ALAN_BY_PATH.has(sablonYol)

/** `suruculer[2].x` → `suruculer[].x` */
export const sablonYolu = (yol: string) => yol.replace(/\[\d+\]/, '[]')

export const etkiliMi = (c: CaseData, yol: string) => (c.etkili ?? []).includes(yol)

export function etiket(yol: string): string {
  const f = ALAN_BY_PATH.get(sablonYolu(yol))
  return f ? alanEtiketi(sablonYolu(yol), f.label) : yol
}
export function kodluEtiket(yol: string): string {
  return (ALAN_BY_PATH.get(sablonYolu(yol))?.label ?? yol).trim()
}

/** Kartın beslendiği Veri Girişi alanlarından işaretli olanlar (somut yollar). */
export function kartIsaretleri(c: CaseData, def: FactorDef, entityIndex: number | null | undefined): string[] {
  const isaret = c.etkili ?? []
  if (!isaret.length) return []
  return kartAlanlari(def, entityIndex).filter((p) => isaret.includes(p))
}

/** Kartın beslendiği Veri Girişi alanlarının somut yolları (valueSource.path ya da alanın ST-02 karşılığı). */
export function kartAlanlari(def: FactorDef, entityIndex: number | null | undefined): string[] {
  const vs = def.valueSource as { kind: string; path?: string }
  const sablon = new Set<string>()
  if (vs.kind === 'input' && vs.path) sablon.add(vs.path)
  for (const f of ALANLAR) if (f.st02FactorId === def.id) sablon.add(f.path)
  return [...sablon].map((p) => p.replace('[]', `[${entityIndex ?? 0}]`))
}

/** Bölüm sayfası için: o bölümün (ve varlığın) işaretli alanları. */
export function bolumIsaretleri(c: CaseData, bolumler: string[], entityIndex: number | null): string[] {
  return (c.etkili ?? []).filter((p) => {
    const f = ALAN_BY_PATH.get(sablonYolu(p))
    if (!f || !bolumler.includes(f.section)) return false
    const m = /\[(\d+)\]/.exec(p)
    return !m || Number(m[1]) === (entityIndex ?? 0)
  })
}

/** Kart grubu → Veri Girişi bölümleri */
export function grupBolumleri(group: string, kind: EntityKind | null): string[] {
  if (kind) return [kind]
  if (group === 'yol-elemanlari') return ['yol-cevre', 'yer-zaman']
  if (group === 'yer-zaman') return ['yer-zaman']
  return []
}

/** Varlık silinince işaretleri kaydır: silinen varlığınkiler gider, sonrakilerin sırası bir azalır. */
export function varlikSilindi(isaret: string[] | undefined, kind: EntityKind, index: number): string[] {
  const re = new RegExp(`^${kind}\\[(\\d+)\\]`)
  return (isaret ?? []).flatMap((p) => {
    const m = re.exec(p)
    if (!m) return [p]
    const i = Number(m[1])
    if (i === index) return []
    return [i > index ? p.replace(re, `${kind}[${i - 1}]`) : p]
  })
}
