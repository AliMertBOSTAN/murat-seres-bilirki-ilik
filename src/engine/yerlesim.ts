/**
 * İlçe adı çözümleme — Excel'in eski il→ilçe listesi (Tanım!AG:AI: "06 Gölbaşı", "Gölbaşı / Adıyaman",
 * "Adıyaman Merkez", "Kazan", "Eyüp", "Bahşili") ile güncel liste (data/reference/il-ilce.json: "Gölbaşı",
 * "Merkez", "Kahramankazan", "Eyüpsultan", "Bahşılı") ve Excel'in ilçe nüfusu tablosu (Tanım!DD:DF) arasında köprü.
 * Python eşleniği: scripts/extract/build_yerlesim.py › resolve_ilce (aynı sıra, aynı takma adlar).
 */
import { trUpper } from './excel-compat'

/** Eski ad → güncel ad (büyük harf). Eminönü 2009'da Fatih'e katıldı. */
export const ILCE_ALIAS: Record<string, string> = { KAZAN: 'KAHRAMANKAZAN', 'EYÜP': 'EYÜPSULTAN', 'EMİNÖNÜ': 'FATİH' }

/** Noktalı/noktasız I farkını yok sayan gevşek anahtar. */
export const foldTR = (s: string): string => trUpper(String(s ?? '').trim()).replace(/İ/g, 'I')

/** Verilen ilçe adını (eski veya güncel biçim) aday listesindeki ada çözümler; bulunamazsa undefined. */
export function resolveIlce(il: string | null | undefined, ilce: string | null | undefined, candidates: readonly string[]): string | undefined {
  const s = String(ilce ?? '').replace(/\s+/g, ' ').trim()
  if (!s) return undefined
  const byUp = new Map(candidates.map((c) => [trUpper(c.trim()), c]))
  const byFold = new Map(candidates.map((c) => [foldTR(c), c]))
  const forms = [s, s.replace(/\s*\/\s*.*$/, '')]
  const m = /^(.*?)\s+MERKEZ$/.exec(trUpper(s))
  if (m && m[1] === trUpper(String(il ?? '').trim())) forms.push('Merkez')
  forms.push(s.replace(/^\d+\s+/, ''))
  for (const f of forms) {
    const u = ILCE_ALIAS[trUpper(f)] ?? trUpper(f)
    const hit = byUp.get(u) ?? byFold.get(foldTR(u))
    if (hit) return hit
  }
  return undefined
}
