/** Güneş Etkenliği hesabı (harita / arayüz bağımlılığı yok; Veri Girişi, rapor ve testler buradan kullanır). */
import { aracinSurucusu } from '@/engine/aracSurucu'
import { solarPosition, glareForVehicle, raporCumlesi, type ThetaBand } from './solar'
import type { useCaseStore } from '@/store/caseStore'
import type { useSettingsStore } from '@/store/settingsStore'
import { parseNumberTR } from '@/engine/excel-compat'
import { aracHizi } from '@/engine/aracOlcu'
import { cozumleHepsi } from '@/modules/gorus-fren-hiz/compute'

type Dosya = ReturnType<typeof useCaseStore.getState>['caseData']
type Ayarlar = ReturnType<typeof useSettingsStore.getState>['settings']
/** Reaksiyon mesafesinin hızı ve süresi: önce araç / sürücü alanı, boşsa Görüş – Fren İzi – Hız girdileri, o da yoksa varsayılan */
export function gunesHizi(c: Dosya, i: number, settings: Ayarlar): { hiz: number; kaynak: 'arac' | 'kamera' | 'varsayilan'; reaksiyon: number } {
  const s = aracinSurucusu(c, i), surucu = c.suruculer[s ?? -1]
  const kamera = s === null ? '' : cozumleHepsi(c as never, settings.gfh)[s]?.sonuc.kameraHiz
  const hiz = aracHizi(c.araclar[i])
  return {
    ...(hiz !== undefined ? { hiz, kaynak: 'arac' as const } : typeof kamera === 'number' && kamera > 0 ? { hiz: kamera, kaynak: 'kamera' as const } : { hiz: 50, kaynak: 'varsayilan' as const }),
    reaksiyon: parseNumberTR(surucu?.reaksiyonSuresi) ?? parseNumberTR((surucu?.gfh as { tepkiSuresi?: unknown } | undefined)?.tepkiSuresi) ?? settings.gunes.varsayilanReaksiyon,
  }
}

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
    const h = gunesHizi(caseData, i, settings)
    const g = glareForVehicle(sun, { heading, pitch: parseNumberTR(s.bakisEgimi) ?? settings.gunes.varsayilanPitch, hizKmS: h.hiz, reaksiyonS: h.reaksiyon }, bands, { pitch: settings.gunes.varsayilanPitch, hiz: 50, reaksiyon: settings.gunes.varsayilanReaksiyon })
    return { index: i, heading, g, cumle: raporCumlesi(sun, g) }
  })
  return { ok: true, sun, araclar }
}

