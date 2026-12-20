/** Güneş Etkenliği hesabı (harita / arayüz bağımlılığı yok; Veri Girişi, rapor ve testler buradan kullanır). */
import { aracinSurucusu } from '@/engine/aracSurucu'
import { solarPosition, glareForVehicle, raporCumlesi, type ThetaBand } from './solar'
import type { useCaseStore } from '@/store/caseStore'
import type { useSettingsStore } from '@/store/settingsStore'
import { parseNumberTR } from '@/engine/excel-compat'

export interface GunesCompute { ok: boolean; reason?: string; sun?: ReturnType<typeof solarPosition>; araclar: { index: number; heading: number | undefined; g?: ReturnType<typeof glareForVehicle>; cumle?: string }[] }

export function computeGunes(caseData: ReturnType<typeof useCaseStore.getState>['caseData'], settings: ReturnType<typeof useSettingsStore.getState>['settings']): GunesCompute {
  const m = (caseData.modules['gunes-etkenligi'] ?? {}) as { utcOfset?: number; konum?: { lat?: number; lon?: number } }
  const date = String(caseData.kazaYeri.tarih ?? '').slice(0, 10)
  const time = String(caseData.kazaYeri.saat ?? '').slice(0, 5)
  // Konum Veri Girişi'nden (kazaYeri.konum); eski dosyalarda yalnız modülde girilmişse o kullanılır
  const konum = caseData.kazaYeri.konum?.lat !== undefined ? caseData.kazaYeri.konum : m.konum
  if (!date || !time) return { ok: false, reason: 'Kaza tarihi ve saati gerekli (Veri Girişi › Kaza Yer ve Zamanı).', araclar: [] }
  if (!konum || konum.lat === undefined || konum.lon === undefined) return { ok: false, reason: 'Kaza yeri konumu (enlem / boylam) gerekli — Veri Girişi › Kaza Yer ve Zamanı › Kaza yeri konumu.', araclar: [] }
  const sun = solarPosition({ date, time, utcOffset: m.utcOfset ?? settings.gunes.varsayilanUtcOfset, lat: Number(konum.lat), lon: Number(konum.lon) })
  const bands = settings.gunes.thetaBands as ThetaBand[]
  const araclar = caseData.araclar.map((a, i) => {
    const heading = parseNumberTR(a.seyirYonu)
    if (heading === undefined) return { index: i, heading }
    const s = caseData.suruculer[aracinSurucusu(caseData, i) ?? -1] ?? {}
    const g = glareForVehicle(sun, { heading, pitch: parseNumberTR(s.bakisEgimi) ?? settings.gunes.varsayilanPitch, hizKmS: parseNumberTR(a.hiz) ?? 50, reaksiyonS: parseNumberTR(s.reaksiyonSuresi) ?? settings.gunes.varsayilanReaksiyon }, bands, { pitch: settings.gunes.varsayilanPitch, hiz: 50, reaksiyon: settings.gunes.varsayilanReaksiyon })
    return { index: i, heading, g, cumle: raporCumlesi(sun, g) }
  })
  return { ok: true, sun, araclar }
}

