import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, HeadingLevel, WidthType, AlignmentType } from 'docx'
import type { CaseData } from '@/model/case'
import type { EvaluatedCard } from '@/engine/selectors'
import type { Settings } from '@/store/settingsStore'
import { download } from './io'
import { CONTENT_VERSION, PARTY_LABELS } from '@/content'
import { keyOf, groupTitle } from '@/engine/selectors'
import { formatDateTR } from '@/engine/excel-compat'

/** Rapor içeriği seçimi: bölüm bayrakları (anahtar yoksa dahil), hariç tutulan kart anahtarları ve hariç tutulan durumlar. */
export interface RaporSecimi { bolumler: Record<string, boolean>; haricKartlar: Set<string>; haricDurumlar?: Set<string> }
export const bolumDahil = (bolumler: Record<string, boolean>, id: string) => bolumler[id] !== false

/** Rapor durum filtresi kategorileri (kartın hesaplanan durumu → kategori). */
export const DURUM_KATEGORILERI = [
  { id: 'ETKEN', label: 'ETKEN' }, { id: 'İNCELENMELİ', label: 'İNCELENMELİ' }, { id: 'ETKEN DEĞİL', label: 'ETKEN DEĞİL' },
  { id: 'diger', label: 'Diğer (özel istemli vb.)' }, { id: 'bos', label: 'Durumu boş / tanımsız' },
] as const
export function durumKategori(durum: string | undefined, defined = true): string {
  const d = String(durum ?? '').trim().toLocaleUpperCase('tr-TR')
  if (!d || !defined) return 'bos'
  if (d === 'ETKEN' || d === 'İNCELENMELİ' || d === 'ETKEN DEĞİL') return d
  return 'diger'
}
export const durumDahil = (haric: Set<string> | undefined, durum: string | undefined, defined = true) => !haric?.has(durumKategori(durum, defined))

const cell = (t: string, bold = false, width?: number) => new TableCell({ width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined, children: [new Paragraph({ children: [new TextRun({ text: t, bold, font: 'Times New Roman', size: 20 })] })] })
const p = (t: string, opts: { bold?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; size?: number } = {}) => new Paragraph({ alignment: opts.align, children: [new TextRun({ text: t, bold: opts.bold, font: 'Times New Roman', size: opts.size ?? 22 })] })

export async function exportDocx(c: CaseData, _titles: string[], summary: { rows: { title: string; durum: string; muteala: string }[]; etken: number; incelenmeli: number }, all: Map<string, EvaluatedCard>, settings: Settings, secim: RaporSecimi = { bolumler: {}, haricKartlar: new Set() }) {
  const title = [c.dosya.mahkemeNo, c.dosya.mahkemeAdi, c.dosya.raporTuru].filter(Boolean).join(' ')
  const dahil = (id: string) => bolumDahil(secim.bolumler, id)
  const children: (Paragraph | Table)[] = dahil('kapak') ? [
    p(String(c.dosya.firma ?? ''), { bold: true, align: AlignmentType.CENTER, size: 32 }), p(String(c.dosya.raporTuru ?? ''), { align: AlignmentType.CENTER, size: 26 }), p(title, { align: AlignmentType.CENTER }), p(`Dosya No: ${c.dosya.dosyaNo ?? ''} · ${[c.dosya.il, c.dosya.ilce, c.dosya.mahalle].filter(Boolean).join(' / ')} · ${formatDateTR(c.kazaYeri.tarih)}`, { align: AlignmentType.CENTER }), p(''),
  ] : []
  // Taraflar ve görevlendirme (ek taraflar dâhil)
  if (bolumDahil(secim.bolumler, 'taraflar')) {
    const labels = ((PARTY_LABELS as { sets: { id: string; labels: string[] }[] }).sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza')) ?? (PARTY_LABELS as { sets: { labels: string[] }[] }).sets[0]).labels
    const rows: TableRow[] = []
    labels.slice(0, 12).forEach((l, i) => {
      const vals = [c.taraflar[`slot${i + 1}`], ...(((c.taraflar[`slot${i + 1}_ek`] as string[] | undefined) ?? []))].filter((x) => x !== undefined && x !== null && String(x).trim() !== '')
      vals.forEach((x, j) => rows.push(new TableRow({ children: [cell(vals.length > 1 ? `${l} ${j + 1}` : l, true, 30), cell(/TARİH/i.test(l) ? formatDateTR(String(x)) || String(x) : String(x), false, 70)] })))
    })
    for (const [l, v] of [['Bilirkişi Ad Soyadı', c.bilirkisi.ad], ['Uzmanlık Alanı', c.bilirkisi.uzmanlik], ['Bilirkişi Sicil No', c.bilirkisi.sicilNo]] as const) if (v) rows.push(new TableRow({ children: [cell(l, true, 30), cell(String(v), false, 70)] }))
    if (rows.length) children.push(new Paragraph({ text: 'TARAFLAR VE GÖREVLENDİRME', heading: HeadingLevel.HEADING_1 }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }))
  }
  let lastGroup = ''
  for (const k of all.values()) {
    if (k.def.draft && !settings.reportShowDrafts) continue
    // Rapor içeriği seçimi: bölüm kapalıysa veya kart hariç tutulduysa atla
    if (!dahil(k.def.group) || secim.haricKartlar.has(keyOf(k.def.id, k.entityIndex)) || !durumDahil(secim.haricDurumlar, k.result.durum, k.result.durumDefined)) continue
    if (k.def.group !== lastGroup) { children.push(new Paragraph({ text: groupTitle(settings, k.def.group), heading: HeadingLevel.HEADING_1 })); lastGroup = k.def.group }
    const r = k.result, e = k.entry
    children.push(new Paragraph({ text: `${k.def.title}${k.entityIndex !== null ? ` (#${k.entityIndex + 1})` : ''}`, heading: HeadingLevel.HEADING_2 }))
    const rows: [string, string][] = r.st02 ? [
      ['1. Tanım', r.aciklama], ['3. Nedensellik tanımı', r.nedensellik],
      ['5. Durum sınıflandırması', [r.valueText, r.st02.sinifAciklama].filter(Boolean).join(' — ')],
      ['4. Nedensellik derecesi', [r.st02.derece, r.st02.teknikTanim, r.st02.uygulama].filter(Boolean).join(' · ')], ['Durum', r.durumDefined ? r.durum : 'Kural tanımsız'],
      ['6. Somut tespit', [r.st02.somutKod, r.st02.somutTespit].filter(Boolean).join(' — ')], ['7. İnceleme durumu', [r.st02.incelemeKod, r.st02.incelemeDurumu].filter(Boolean).join(' — ')], ['8. Tedbir alma durumu', [r.st02.tedbirKod, r.st02.tedbir].filter(Boolean).join(' — ')], ['Delil kodları', r.st02.delilKodlari],
      ...(r.st02.tamamlayici ?? []).map((t): [string, string] => [`Tamamlayıcı (${t.baslik}${t.ad ? ` — ${t.ad}` : ''})`, [t.aciklama, t.nedensellik, t.sorun, t.sonuc].filter(Boolean).join(' ')]),
      ['Mütalaa', e?.muteala ?? ''], ['Sorumlu', [e?.sorumlu, e?.hakimSavciTespit].filter(Boolean).join(' · ')], ['Ek dosya', r.ekDosyaBayragi],
    ] : [[k.def.subTitle || 'Değer', r.valueText], ['İnceleme Durumu', r.incelemeDurumu], ['Durum', r.durumDefined ? r.durum : 'Kural tanımsız'], ['Kazada Durumu', r.kazadaDurumu], ['Açıklama', r.aciklama], ['Nedensellik', r.nedensellik], ['Müteala', e?.muteala ?? ''], ['Sorun açıklama', r.sorunAciklama],
      ['Tespit Yöntemi', [(e?.tespit?.yontemler ?? []).filter(Boolean).join(', '), e?.tespit?.delilKodu ? `Delil Kodu ${e.tespit.delilKodu}` : '', e?.tespit?.dogrulama ?? ''].filter(Boolean).join(' · ')], ['Sorumlu', [e?.sorumlu, e?.hakimSavciTespit].filter(Boolean).join(' · ')]]
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.filter(([, v]) => v).map(([l, v]) => new TableRow({ children: [cell(l, true, 25), cell(v, false, 75)] })) }))
  }
  if (dahil('sonuc')) {
    children.push(new Paragraph({ text: 'SONUÇ', heading: HeadingLevel.HEADING_1 }), p(`${summary.etken} etken, ${summary.incelenmeli} incelenmeli başlık tespit edilmiştir.`))
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [cell('Başlık', true), cell('Durum', true), cell('Müteala', true)] }), ...summary.rows.map((r) => new TableRow({ children: [cell(r.title), cell(r.durum), cell(r.muteala)] }))] }))
  }
  children.push(p(''), p(`İçerik v${CONTENT_VERSION} · Ayar sürümü ${settings.version} (#${c.settingsVersionHash || settings.lastHash}) · ${new Date().toLocaleString('tr-TR')}`, { size: 16 }))
  const doc = new Document({ sections: [{ children }] })
  download(`${(c.dosya.dosyaNo || 'rapor').toString().replace(/[^\w.-]+/g, '_')}.docx`, await Packer.toBlob(doc))
}
