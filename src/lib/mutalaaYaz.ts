/**
 * Hazır mütalaanın dosyadaki yaşamı. Kart kaydında yalnız işaret durur (FactorEntry.mutalaaTaslak: 'kisa' | 'ayrintili'); metin
 * her değerlendirmede seçimlerden yeniden kurulur (engine/selectors › evaluateAll), böylece seçim değişince eski metin kalmaz.
 * Bilirkişi metne dokununca kendi metni olur (işaret null) ve bir daha kendiliğinden değişmez.
 */
import { evaluateAll, keyOf, type EvaluatedCard } from '@/engine/selectors'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { mutalaaTaslagi } from './mutalaaTaslagi'

/** İşaretli hazır metinleri düz metin olarak yazar: sunucudaki dondurulmuş kopya ve Excel çıktısı kurallar değişse de aynı kalır */
export function taslaklariYaz(c: CaseData, settings: Settings): CaseData {
  if (!c.factorEntries.some((e) => e.mutalaaTaslak)) return c
  const all = evaluateAll(c, settings)
  return { ...c, factorEntries: c.factorEntries.map((e) => {
    if (!e.mutalaaTaslak) return e
    const { mutalaaTaslak: _isaret, ...kalan } = e
    return { ...kalan, muteala: all.get(keyOf(e.factorId, e.entityIndex))?.entry?.muteala ?? e.muteala ?? '' }
  }) }
}
/** Mütalaası boş olup seçimleri hazır metne yeten kartlar (bilirkişinin bilerek boşalttıkları hariç) */
export const doldurulabilir = (kartlar: Iterable<EvaluatedCard>, c: CaseData): EvaluatedCard[] =>
  [...kartlar].filter((k) => k.entry && !k.entry.muteala && k.entry.mutalaaTaslak === undefined && !!mutalaaTaslagi(k, 'kisa', c.dosya.dosyaTuru).metin)
