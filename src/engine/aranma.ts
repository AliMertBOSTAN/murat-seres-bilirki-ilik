/**
 * Veri Girişi "Arandı / Aranmadı" işareti (src/components/AranmaDurumu.tsx).
 *
 * "Aranmadı" yapılan alan (somut yol, ör. `suruculer[1].alkolDerecesi`) `caseData.aranmadi` dizisinde tutulur.
 * Böyle bir alan Rapor Önizleme'de eksik sayılmaz; yalnız aranmamış alanlardan beslenen kartın eksikleri de
 * (inceleme durumu, tespit, sorumlu…) listeye girmez. Değer silinmez, kartın durumu değişmez.
 */
import type { CaseData } from '@/model/case'
import type { FactorDef } from './types'
import { kartAlanlari } from './etkili'

export const ARANMADI_NOTU = 'Bu bilgi dosyada aranmadı / bulunmadı (veri girişinde "Aranmadı" işaretli).'

export const aranmadiMi = (c: CaseData, yol: string) => (c.aranmadi ?? []).includes(yol)

/** Kartın beslendiği Veri Girişi alanlarının hepsi "Aranmadı" mı (kartın alanı yoksa false). */
export function kartAranmadi(c: CaseData, def: FactorDef, entityIndex: number | null | undefined): boolean {
  if (!c.aranmadi?.length) return false
  const yollar = kartAlanlari(def, entityIndex)
  return yollar.length > 0 && yollar.every((p) => c.aranmadi!.includes(p))
}
