import expected from '../../tests/golden/expected.json'
import expectedV2 from '../../tests/golden/expected-v2.json'

export interface ExpectedCell { sheet: string; cell: string; formula: string; cached: unknown }
const cells = expected.cells as ExpectedCell[]
const index = new Map<string, ExpectedCell>()
for (const c of cells) index.set(`${c.sheet}!${c.cell}`, c)

export function cached(sheet: string, cell: string): unknown {
  return index.get(`${sheet}!${cell}`)?.cached
}
export function hasCell(sheet: string, cell: string): boolean { return index.has(`${sheet}!${cell}`) }
export function formula(sheet: string, cell: string): string | undefined { return index.get(`${sheet}!${cell}`)?.formula }
export const ALL_EXPECTED = cells

const cellsV2 = expectedV2.cells as ExpectedCell[]
const indexV2 = new Map<string, ExpectedCell>()
for (const c of cellsV2) indexV2.set(`${c.sheet}!${c.cell}`, c)
/** EĞİTİM 001.xlsx v2 (25.10.2026) kayıtlı değerleri. */
export function cachedV2(sheet: string, cell: string): unknown { return indexV2.get(`${sheet}!${cell}`)?.cached }
export function hasCellV2(sheet: string, cell: string): boolean { return indexV2.has(`${sheet}!${cell}`) }
export function formulaV2(sheet: string, cell: string): string | undefined { return indexV2.get(`${sheet}!${cell}`)?.formula }

/** Excel'in boş/0/FALSE değerlerini metin karşılaştırması için normalize eder. */
export function normText(v: unknown): string {
  if (v === null || v === undefined || v === 0 || v === false) return ''
  return String(v)
}
