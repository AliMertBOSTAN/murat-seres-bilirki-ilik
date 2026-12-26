/** Word (DOCX) dışa aktarımı. `docx` kütüphanesi büyük olduğundan bu dosya yalnız DOCX düğmesine basılınca dinamik yüklenir. */
import { Document, Footer, Packer, Paragraph, Table, TableRow, TableCell, TextRun, HeadingLevel, WidthType, AlignmentType, ImageRun, BorderStyle, Header, PageBreak, PageNumber, TableOfContents, UnderlineType } from 'docx'
import type { CaseData } from '@/model/case'
import type { EvaluatedCard } from '@/engine/selectors'
import type { Settings } from '@/store/settingsStore'
import type { RaporMetin } from '@/modules/types'
import { download } from './io'
import { raporModeli, type DocxBlok, type RaporOzeti } from './raporModeli'
import type { RaporSecimi } from './rapor'
import { belgeBasligiVar, belgeBasligiVerisi } from './belgeBasligi'
import { mahkemeSablonuMu, sayfaBasi } from './mahkemeSablonu'
import { ciktiAdi, tutanakMi } from './raporTuru'
import { tutanakSayfaBasi } from './tutanak'
import { parcala, RENKLER, YAZI_TIPLERI, type Parca } from './yaziBicimi'
import { gorselBilgisi, sigdir } from './ekler'

// Eski içe aktarımlar için (saf yardımcılar artık lib/rapor'da)
export { bolumDahil, DURUM_KATEGORILERI, durumKategori, durumDahil, type RaporSecimi } from './rapor'

const FONT = 'Times New Roman'
/** Metin → Word parçaları; önizlemede verilen biçim (lib/yaziBicimi) varsa uygulanır */
const runlar = (m: RaporMetin, size: number, italik?: boolean): TextRun[] => {
  const ps = parcala(m.metin)
  return (ps.length ? ps : [{ metin: '' } as Parca]).map((p) => new TextRun({
    text: p.metin, bold: m.kalin || p.k, italics: m.italik || italik || p.i, font: p.f !== undefined ? YAZI_TIPLERI[p.f] ?? FONT : FONT, size: p.p ? p.p * 2 : size,
    ...(p.a ? { underline: { type: UnderlineType.SINGLE } } : {}), ...(p.u ? { strike: true } : {}), ...(p.r !== undefined && RENKLER[p.r] ? { color: RENKLER[p.r].kod } : {}),
  }))
}
const cell = (t: string, bold = false, width?: number) => new TableCell({ width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined, children: String(t).split('\n').map((satir) => new Paragraph({ children: runlar({ metin: satir, kalin: bold }, 20) })) })

/** Ek görselleri: id → bayt (Dexie / sunucudan önceden getirilir; oluşturucu eşzamanlı ve test edilebilir kalır). */
export type GorselHaritasi = Map<string, ArrayBuffer | Uint8Array>
/** A4 (Word varsayılan 2,54 cm kenar boşluğu) içerik genişliği ≈ 602 px; iki sütunlu ızgarada hücre başına kutu */
const FOTO_KUTU_W = 280, FOTO_KUTU_H = 260
const KENARSIZ = { top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } }

function fotoHucresi(o: { id: string; etiket: string; w?: number; h?: number } | undefined, gorseller: GorselHaritasi | undefined, tek?: boolean): TableCell {
  const govde: Paragraph[] = []
  if (o) {
    const ham = gorseller?.get(o.id)
    const bytes = ham ? (ham instanceof Uint8Array ? ham : new Uint8Array(ham)) : undefined
    const bilgi = bytes ? gorselBilgisi(bytes) : null
    if (bytes && bilgi) {
      const { w, h } = sigdir(bilgi.w || o.w, bilgi.h || o.h, tek ? 590 : FOTO_KUTU_W, tek ? 700 : FOTO_KUTU_H)
      govde.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: bilgi.tur, data: bytes, transformation: { width: w, height: h }, altText: { name: o.etiket, description: o.etiket, title: o.etiket } })] }))
    } else govde.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: bytes ? '(görsel biçimi Word\'e gömülemedi)' : '(görsel bu cihazda bulunamadı)', italics: true, font: FONT, size: 18 })] }))
    govde.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: o.etiket, font: FONT, size: 18 })] }))
  } else govde.push(new Paragraph({ children: [] }))
  return new TableCell({ width: { size: tek ? 100 : 50, type: WidthType.PERCENTAGE }, borders: KENARSIZ, children: govde })
}

/** Model blokları → Word öğeleri. `gorseller`: ek görsellerinin baytları (yoksa yer tutucu metin yazılır). */
export function docxOgeleri(bloklar: DocxBlok[], gorseller?: GorselHaritasi): (Paragraph | Table | TableOfContents)[] {
  return bloklar.flatMap((b): (Paragraph | Table | TableOfContents)[] | Paragraph | Table => {
    switch (b.tur) {
      // Sayfa numaralarını Word açılışta doldurur (updateFields); o zamana kadar başlıklar görünür
      case 'icindekiler': return [
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: 'İÇİNDEKİLER', bold: true, font: FONT, size: 26 })] }),
        new TableOfContents('İçindekiler', { hyperlink: true, headingStyleRange: '1-1', cachedEntries: b.basliklar.map((title) => ({ title, level: 1 })) })]
      case 'sayfa-sonu': return new Paragraph({ children: [new PageBreak()] })
      case 'gorseller': {
        const rows: TableRow[] = []
        if (b.tek) rows.push(new TableRow({ cantSplit: true, children: [fotoHucresi(b.ogeler[0], gorseller, true)] }))
        else for (let i = 0; i < b.ogeler.length; i += 2) rows.push(new TableRow({ cantSplit: true, children: [fotoHucresi(b.ogeler[i], gorseller), fotoHucresi(b.ogeler[i + 1], gorseller)] }))
        return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { ...KENARSIZ, insideHorizontal: KENARSIZ.top, insideVertical: KENARSIZ.top }, rows })
      }
      case 'kapak': return new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: b.metin, bold: b.boyut === 'buyuk', font: FONT, size: b.boyut === 'buyuk' ? 32 : b.boyut === 'orta' ? 26 : 22 })] })
      case 'bosluk': return new Paragraph({ children: [] })
      case 'baslik': return new Paragraph({ text: b.metin, heading: HeadingLevel.HEADING_1 })
      case 'altbaslik': return new Paragraph({ text: b.metin, heading: b.duzey === 3 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2 })
      case 'paragraf': {
        const size = b.kucuk ? 16 : 22
        const parcalar = typeof b.metin === 'string' ? [{ metin: b.metin }] : b.metin
        return new Paragraph({ alignment: b.hiza === 'sag' ? AlignmentType.RIGHT : b.kucuk ? undefined : AlignmentType.JUSTIFIED, children: parcalar.flatMap((m) => runlar(m, size, b.italik)) })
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
export function buildDocxChildren(c: CaseData, summary: RaporOzeti, all: Map<string, EvaluatedCard>, settings: Settings, secim?: RaporSecimi, gorseller?: GorselHaritasi) {
  return docxOgeleri(raporModeli(c, summary, all, settings, secim), gorseller)
}

/**
 * DOCX belgesi. `damga` (sunucunun verdiği rapor kayıt no; bkz. lib/raporKayitlari › damgaMetni) her sayfanın altbilgisine
 * ve belge özelliklerine (Açıklama) yazılır: her meşru çıktı doğrulanabilir bir numara taşır.
 */
export function docxBelgesi(children: ReturnType<typeof buildDocxChildren>, damga?: string, mahkemeBasi?: string, baslik?: Table): Document {
  if (mahkemeBasi) return mahkemeBelgesi(children, mahkemeBasi, damga, baslik)
  const ust = baslik ? { headers: { default: new Header({ children: [baslik, new Paragraph({ children: [] })] }) } } : {}
  const altbilgi = damga ? { footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: damga, size: 14, font: 'Courier New' })] })] }) } } : {}
  return new Document({ ...(damga ? { description: damga } : {}), sections: [{ children, ...ust, ...altbilgi }] })
}

/** Belge başlığı tablosu (her sayfanın üstbilgisinde): önizlemedeki tabloyla aynı hücreler */
export function docxBelgeBasligi(c: CaseData, metaOv: Record<string, string>, tarih = new Date(), logo?: ArrayBuffer): Table {
  const v = belgeBasligiVerisi(c, metaOv, tarih)
  const h = (icerik: (TextRun | ImageRun)[][], w: number, o: { rowSpan?: number; columnSpan?: number; orta?: boolean } = {}) =>
    new TableCell({ width: { size: w, type: WidthType.PERCENTAGE }, rowSpan: o.rowSpan, columnSpan: o.columnSpan, children: icerik.map((r) => new Paragraph({ alignment: o.orta ? AlignmentType.CENTER : undefined, children: r })) })
  const t = (text: string, bold = false, size = 14) => new TextRun({ text, bold, size, font: FONT })
  const sag = (i: number) => v.sag[i].flatMap(([l, d]) => [h([[t(l, true)]], 10), h([[d === null ? new TextRun({ size: 14, font: FONT, children: [PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES] }) : t(d ?? '')]], 10)])
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
    new TableRow({ children: [h([logo ? [new ImageRun({ type: 'jpg', data: logo, transformation: { width: 84, height: 56 } })] : []], 16, { rowSpan: 4, orta: true }), h([[t(v.firma, true, 20)], [t(v.raporTuru, false, 16)]], 44, { rowSpan: 2, columnSpan: 2, orta: true }), ...sag(0)] }),
    new TableRow({ children: sag(1) }),
    new TableRow({ children: [h([[t('Birim :', true)]], 10), h([[t(v.birim ?? '')]], 34), ...sag(2)] }),
    new TableRow({ children: [h([[t('Konu', true)]], 10), h([[t(v.konu ?? '')]], 34), ...sag(3)] }),
    new TableRow({ children: [h([[t('Yenileyen', true)]], 16), h([[t(v.yenileyen ?? '')]], 44, { columnSpan: 2 }), ...sag(4)] }),
  ] })
}

/** Mahkeme şablonu: sayfa başında ESAS NO / SORUŞTURMA NO, altta "Sayfa n / N"; başlıklar siyah Times New Roman. */
function mahkemeBelgesi(children: ReturnType<typeof buildDocxChildren>, basi: string, damga?: string, ustTablo?: Table): Document {
  const baslik = (size: number, before: number) => ({ run: { font: FONT, size, bold: true, color: '000000' }, paragraph: { spacing: { before, after: 120 }, keepNext: true } })
  return new Document({
    ...(damga ? { description: damga } : {}), features: { updateFields: true },
    styles: { default: { document: { run: { font: FONT, size: 22 } }, heading1: baslik(24, 360), heading2: baslik(22, 240), heading3: baslik(21, 160) } },
    sections: [{
      children,
      headers: { default: new Header({ children: [...(ustTablo ? [ustTablo] : []), new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: basi, bold: true, font: FONT, size: 20 })] })] }) },
      footers: { default: new Footer({ children: [
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ font: FONT, size: 20, children: ['Sayfa ', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES] })] }),
        ...(damga ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: damga, size: 14, font: 'Courier New' })] })] : []),
      ] }) },
    }],
  })
}

export async function exportDocx(c: CaseData, summary: RaporOzeti, all: Map<string, EvaluatedCard>, settings: Settings, secim: RaporSecimi = { bolumler: {}, haricKartlar: new Set() }, gorseller?: GorselHaritasi, damga?: string) {
  // Logo alınamazsa (çevrimdışı) başlık logosuz yazılır
  const baslik = belgeBasligiVar(c) ? docxBelgeBasligi(c, settings.reportMetaOverrides, new Date(), await fetch('/brand/logo.jpg').then((r) => (r.ok ? r.arrayBuffer() : undefined)).catch(() => undefined)) : undefined
  const doc = docxBelgesi(buildDocxChildren(c, summary, all, settings, secim, gorseller), damga, tutanakMi(c) ? tutanakSayfaBasi(c) : mahkemeSablonuMu(c) ? sayfaBasi(c) : undefined, baslik)
  download(`${ciktiAdi(c)}.docx`, await Packer.toBlob(doc))
}
