/**
 * Sayfa üstündeki belge başlığı (firma, rapor türü, Dok.No, revizyon, klasör…; Excel rapor sayfalarının satır 2–6'sı).
 * Her raporda açılıp kapatılır (caseData.rapor.bolumler['belge-basligi']); seçilmemişse bağımsız düzende açık, mahkeme
 * şablonunda kapalıdır (mahkemelerin şablonunda bu tablo yok). Seçim bütün sayfalara uygulanır.
 */
import { REPORT_META } from '@/content'
import { formatDateTR } from '@/engine/excel-compat'
import type { CaseData } from '@/model/case'
import { mahkemeSablonuMu } from './mahkemeSablonu'
import { tutanakMi } from './raporTuru'

export const BELGE_BASLIGI = { id: 'belge-basligi', label: 'Sayfa üstü belge başlığı (Dok.No, revizyon…)' }
/** Kaza tutanağında hiç yoktur (firma ve Dok.No bilgisi bilirkişi raporuna aittir) */
export const belgeBasligiVar = (c: CaseData): boolean => !tutanakMi(c) && (c.rapor?.bolumler?.[BELGE_BASLIGI.id] ?? !mahkemeSablonuMu(c))

/** Başlık tablosunun hücreleri; `sayfa` verilen yere sayfa numarası yazılır */
export function belgeBasligiVerisi(c: CaseData, metaOv: Record<string, string>, tarih: Date) {
  const m = { ...(REPORT_META as unknown as Record<string, string>), ...metaOv }
  return {
    firma: String(c.dosya.firma ?? ''), raporTuru: String(c.dosya.raporTuru ?? ''),
    sag: [
      [['Dok.No:', m.dokNo], ['İso Belge', m.isoBelge]],
      [['Sayfa No:', null], ['Bağ.Ol.Ay-Gün', formatDateTR(tarih)]],
      [['Haz.Tarihi:', formatDateTR(m.hazTarihi)], ['Yıl', String(tarih.getFullYear())]],
      [['Revizyon No', m.revizyonNo], ['Klasör No :', m.klasorNo]],
      [['Rvzyn Tarihi', formatDateTR(m.revizyonTarihi)], ['Arşiv Yeri :', m.arsivYeri]],
    ] as [string, string | null][][],
    birim: m.birimRapor, konu: m.konu, yenileyen: m.yenileyenRapor,
  }
}
