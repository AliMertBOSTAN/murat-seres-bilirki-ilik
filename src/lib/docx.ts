/** Word (DOCX) dışa aktarımı. `docx` kütüphanesi büyük olduğundan bu dosya yalnız DOCX düğmesine basılınca dinamik yüklenir. */
import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, HeadingLevel, WidthType, AlignmentType } from 'docx'
import type { CaseData } from '@/model/case'
import type { EvaluatedCard } from '@/engine/selectors'
import type { Settings } from '@/store/settingsStore'
import type { RaporMetin } from '@/modules/types'
import { download } from './io'
import { raporModeli, type DocxBlok, type RaporOzeti } from './raporModeli'
import type { RaporSecimi } from './rapor'

// Eski içe aktarımlar için (saf yardımcılar artık lib/rapor'da)
export { bolumDahil, DURUM_KATEGORILERI, durumKategori, durumDahil, type RaporSecimi } from './rapor'

const FONT = 'Times New Roman'
const run = (m: RaporMetin, size: number, italik?: boolean) => new TextRun({ text: m.metin, bold: m.kalin, italics: m.italik || italik, font: FONT, size })
const cell = (t: string, bold = false, width?: number) => new TableCell({ width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined, children: String(t).split('\n').map((satir) => new Paragraph({ children: [new TextRun({ text: satir, bold, font: FONT, size: 20 })] })) })

/** Model blokları → Word öğeleri. */
export function docxOgeleri(bloklar: DocxBlok[]): (Paragraph | Table)[] {
  return bloklar.map((b) => {
    switch (b.tur) {
      case 'kapak': return new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: b.metin, bold: b.boyut === 'buyuk', font: FONT, size: b.boyut === 'buyuk' ? 32 : b.boyut === 'orta' ? 26 : 22 })] })
      case 'bosluk': return new Paragraph({ children: [] })
      case 'baslik': return new Paragraph({ text: b.metin, heading: HeadingLevel.HEADING_1 })
      case 'altbaslik': return new Paragraph({ text: b.metin, heading: HeadingLevel.HEADING_2 })
      case 'paragraf': {
        const size = b.kucuk ? 16 : 22
        const parcalar = typeof b.metin === 'string' ? [{ metin: b.metin }] : b.metin
        return new Paragraph({ alignment: b.kucuk ? undefined : AlignmentType.JUSTIFIED, children: parcalar.map((m) => run(m, size, b.italik)) })
      }
      case 'tablo': {
        const sutun = Math.max(b.basliklar?.length ?? 0, ...b.satirlar.map((r) => r.length), 1)
        const ilk = b.etiketSutunu && sutun === 2 ? 30 : undefined
        const satir = (r: string[], kalin: boolean) => new TableRow({ tableHeader: kalin || undefined, children: Array.from({ length: sutun }, (_, i) => cell(r[i] ?? '', kalin || (!!b.etiketSutunu && i === 0), ilk ? (i === 0 ? ilk : 100 - ilk) : undefined)) })
        const rows = [...(b.basliklar ? [satir(b.basliklar, true)] : []), ...b.satirlar.map((r) => satir(r, false))]
        return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.length ? rows : [satir([''], false)] })
      }
    }
  })
}

/** Belge gövdesi (test edilebilir): model + Word öğeleri. */
export function buildDocxChildren(c: CaseData, summary: RaporOzeti, all: Map<string, EvaluatedCard>, settings: Settings, secim?: RaporSecimi) {
  return docxOgeleri(raporModeli(c, summary, all, settings, secim))
}

export async function exportDocx(c: CaseData, summary: RaporOzeti, all: Map<string, EvaluatedCard>, settings: Settings, secim: RaporSecimi = { bolumler: {}, haricKartlar: new Set() }) {
  const doc = new Document({ sections: [{ children: buildDocxChildren(c, summary, all, settings, secim) }] })
  download(`${(c.dosya.dosyaNo || 'rapor').toString().replace(/[^\w.-]+/g, '_')}.docx`, await Packer.toBlob(doc))
}
