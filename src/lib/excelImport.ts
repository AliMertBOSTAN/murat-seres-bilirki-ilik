/** "Excel'den içe aktar": EĞİTİM 001.xlsx benzeri bir dosyanın Giriş, Grş 1 ve kart girişlerini Dosya'ya çevirir (content/core/excel-map.json). */
import { EXCEL_MAP, EXCEL_MAP_V2, CONTENT_VERSION } from '@/content'
import { newCase, normalizeCase, type CaseData } from '@/model/case'
import { setPath } from '@/engine/path'
import type { FactorEntry } from '@/engine/types'
import { derecesizUyarisi, excelSaati, excelTarihi, isVeriSablonu, sheetsToCase } from '@/lib/veriSablonu'
import { effectiveFactors } from '@/engine/selectors'
import { useSettingsStore } from '@/store/settingsStore'

type Sheet = Record<string, { v?: unknown; w?: string }>
const cellVal = (ws: Sheet | undefined, addr: string): unknown => ws?.[addr]?.v
/** Tarih / saat hücresi (SheetJS yerel saatle kurar): saat alanında SS:DD, diğerlerinde YYYY-AA-GG — UTC'ye çevrilmez (Türkiye'de bir gün geri kayardı). */
const deger = (path: string, v: unknown): unknown => (v instanceof Date ? (/saat/i.test(path) && !/tarih/i.test(path) ? excelSaati(v) : excelTarihi(v)) : v)
const colShift = (col: string, by: number) => { let n = 0; for (const ch of col) n = n * 26 + (ch.charCodeAt(0) - 64); n += by; let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26) } return s }

export interface ImportReport { warnings: string[]; fields: number; entries: number; normatif?: number }

export async function importFromExcel(file: File, settingsHash: string): Promise<{ caseData: CaseData; report: ImportReport }> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true })
  // SERES veri şablonu (Bilgi!A1 işareti): dosyanın tamamı (alanlar, varlıklar, tüm kartlar, normatif)
  if (isVeriSablonu(wb)) {
    const settings = useSettingsStore.getState().settings
    const defs = effectiveFactors({ ...settings, showLegacy: true })
    const r = sheetsToCase(XLSX, wb, settingsHash, defs, settings.normatifOverrides)
    r.caseData.title = r.caseData.title === 'Excel veri şablonu' ? `Excel içe aktarma: ${file.name}` : r.caseData.title
    return r
  }
  const probe = String(cellVal(wb.Sheets['Grş 1'] as Sheet | undefined, 'B27') ?? '')
  if (/^\s*1\.1[-\s]/.test(probe)) return importV2(wb, file, settingsHash)
  return importV1(wb, file, settingsHash)
}

/** v2 düzeni (Bil List etiketleri, sürücü D/H/K, araç D/G/K, '3.' ST-02 kartları). */
async function importV2(wb: { Sheets: Record<string, unknown> }, file: File, settingsHash: string): Promise<{ caseData: CaseData; report: ImportReport }> {
  const warnings: string[] = ['Grş 1 v2 düzeni (Bil List) tanındı.']
  const c = newCase(CONTENT_VERSION, settingsHash) as unknown as Record<string, unknown>
  const map = EXCEL_MAP_V2 as { giris: Record<string, string>; dosyaTuruMap: Record<string, string>; grs1: Record<string, { path: string; kind: string }>; entityCols: Record<string, string[]>; st02Cards: { factorId: string; titleRow: number; cells: Record<string, string> }[]; v1Cards: { factorId: string; sheet: string; statusRow: number }[]; st02?: unknown }
  let fields = 0
  const giris = wb.Sheets['Giriş'] as Sheet | undefined
  if (!giris) warnings.push('"Giriş" sayfası bulunamadı.')
  for (const [cell, path] of Object.entries(map.giris)) { const v = cellVal(giris, cell); if (v !== undefined && v !== '') { setPath(c, path, path === 'dosya.mahkemeNo' ? Number(v) : deger(path, v)); fields++ } }
  const g = wb.Sheets['Grş 1'] as Sheet | undefined
  const b1 = Number(cellVal(g, 'B1'))
  setPath(c, 'dosya.dosyaTuru', map.dosyaTuruMap[String(b1)] ?? 'ceza')
  for (const [row, spec] of Object.entries(map.grs1)) {
    if (spec.kind === 'derived' || spec.kind === 'mirror' || spec.kind === 'header' || !spec.path) continue
    const cols = spec.kind === 'scalar' ? ['D'] : (map.entityCols[spec.kind] ?? ['D', 'H', 'K'])
    cols.forEach((col, i) => { const v = cellVal(g, `${col}${row}`); if (v !== undefined && v !== '') { setPath(c, spec.path.replace('[]', `[${i}]`), deger(spec.path, v)); fields++ } })
  }
  const cd = c as unknown as CaseData
  for (const k of ['araclar', 'suruculer', 'yayalar', 'yolcular'] as const) cd[k] = (cd[k] ?? []).filter((e) => e && Object.keys(e).length > 0)
  if (cd.kazaYeri.tarih) cd.kazaYeri.tarih = String(cd.kazaYeri.tarih).slice(0, 10)
  if (typeof cd.kazaYeri.saat === 'object' || /T\d\d:/.test(String(cd.kazaYeri.saat))) { const d = new Date(String(cd.kazaYeri.saat)); cd.kazaYeri.saat = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}` }
  const entries: FactorEntry[] = []
  const s3 = wb.Sheets['3.'] as Sheet | undefined
  if (!s3) warnings.push("'3.' sayfası yok; ST-02 kart girişleri alınamadı.")
  for (const card of map.st02Cards) {
    if (!s3) break
    const v = (k: string) => { const x = cellVal(s3, card.cells[k]); return x === undefined || x === null ? '' : String(x).trim() }
    const e: FactorEntry = { factorId: card.factorId, entityIndex: null, incelemeDurumu: '', muteala: v('muteala'), tespit: { yontemler: [], puanlar: [] },
      st02: { derece: v('derece'), sinif: v('sinif'), somutTespit: v('somutTespit'), incelemeDurumu: v('incelemeDurumu'), tedbir: v('tedbir') }, sorumlu: v('sorumlu') || null, hakimSavciTespit: v('hakimSavci') || null }
    if (e.st02?.derece || e.st02?.sinif || e.muteala) entries.push(e)
  }
  // v1 sayfaları (4/5/6/9Y) yeni Excel'de #REF! olsa da E sütunu kullanıcı değerleri okunabilir
  for (const card of map.v1Cards) {
    const ws = wb.Sheets[card.sheet] as Sheet | undefined
    if (!ws) continue
    const inc = String(cellVal(ws, `E${card.statusRow}`) ?? '').trim()
    if (inc && !inc.startsWith('#')) entries.push({ factorId: card.factorId, entityIndex: 0, incelemeDurumu: inc, muteala: '', tespit: { yontemler: [], puanlar: [] } })
  }
  cd.factorEntries = entries
  const derecesiz = derecesizUyarisi(entries, effectiveFactors({ ...useSettingsStore.getState().settings, showLegacy: true }))
  if (derecesiz) warnings.push(derecesiz)
  cd.title = `Excel içe aktarma: ${file.name}`
  warnings.push("Yalnız '3.' sayfasındaki hizalı 8 ST-02 kartı okunur (kart 9+ Tanım bloklarıyla hizasız).")
  return { caseData: normalizeCase(cd), report: { warnings, fields, entries: entries.length } }
}

/** v1 düzeni (10 Ekim 2026 arşivi). */
async function importV1(wb: { Sheets: Record<string, unknown> }, file: File, settingsHash: string): Promise<{ caseData: CaseData; report: ImportReport }> {
  const warnings: string[] = ['Grş 1 v1 düzeni tanındı.']
  const c = newCase(CONTENT_VERSION, settingsHash) as unknown as Record<string, unknown>
  const map = EXCEL_MAP as { giris: Record<string, string>; grs1: Record<string, { path: string; kind: string }>; cards: { factorId: string; sheet: string; titleRow: number; statusRow: number }[]; sheet4EntityOffset: number }
  let fields = 0
  // Giriş
  const giris = wb.Sheets['Giriş'] as Sheet | undefined
  if (!giris) warnings.push('"Giriş" sayfası bulunamadı.')
  for (const [cell, path] of Object.entries(map.giris)) { const v = cellVal(giris, cell); if (v !== undefined && v !== '') { setPath(c, path, deger(path, v)); fields++ } }
  const m11 = Number(cellVal(giris, 'M11'))
  if (m11) { setPath(c, 'dosya.mahkemeNo', m11); setPath(c, 'dosya.dosyaTuru', ({ 1: 'ceza', 2: 'hukuk', 3: 'savcilik', 4: 'icra' } as Record<number, string>)[m11] ?? 'ceza'); warnings.push(`Giriş!M11=${m11} hem mahkeme no hem dosya türü olarak alındı (tutarsızlık #4); dosya türünü kontrol edin.`) }
  // Grş 1
  const g = wb.Sheets['Grş 1'] as Sheet | undefined
  if (!g) warnings.push('"Grş 1" sayfası bulunamadı.')
  for (const [row, spec] of Object.entries(map.grs1)) {
    if (spec.kind === 'derived') continue
    const cols = spec.kind === 'scalar' ? ['D'] : ['D', 'E', 'F']
    cols.forEach((col, i) => { const v = cellVal(g, `${col}${row}`); if (v !== undefined && v !== '') { setPath(c, spec.path.replace('[]', `[${i}]`), deger(spec.path, v)), fields++ } })
  }
  const cd = c as unknown as CaseData
  for (const k of ['araclar', 'suruculer', 'yayalar', 'yolcular'] as const) cd[k] = (cd[k] ?? []).filter((e) => e && Object.keys(e).length > 0)
  if (cd.kazaYeri.tarih) cd.kazaYeri.tarih = String(cd.kazaYeri.tarih).slice(0, 10)
  if (typeof cd.kazaYeri.saat === "object" || /T\d\d:/.test(String(cd.kazaYeri.saat))) { const d = new Date(String(cd.kazaYeri.saat)); cd.kazaYeri.saat = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}` }
  // Kartlar
  const entries: FactorEntry[] = []
  const readCard = (ws: Sheet, sr: number, off: number, factorId: string, entityIndex: number | null) => {
    const E = colShift('E', off), B = colShift('B', off)
    const e: FactorEntry = { factorId, entityIndex, incelemeDurumu: String(cellVal(ws, `${E}${sr}`) ?? ''), muteala: '', tespit: { yontemler: [], puanlar: [] } }
    const val = cellVal(ws, `${E}${sr - 1}`)
    if (val !== undefined) e.selectedValue = val as string
    for (let r = sr + 1; r <= sr + 9; r++) {
      const label = String(cellVal(ws, `${B}${r}`) ?? '').trim()
      if (label === 'Müteala') e.muteala = String(cellVal(ws, `${E}${r}`) ?? '')
      else if (label === 'Tespit Yöntemi') e.tespit = { yontemler: ['E', 'H', 'K'].map((col) => String(cellVal(ws, `${colShift(col, off)}${r}`) ?? '').trim()).filter(Boolean), delilKodu: (cellVal(ws, `${colShift('P', off)}${r}`) as string) ?? null, puanlar: ['Q', 'R', 'S', 'T'].map((col) => { const v = cellVal(ws, `${colShift(col, off)}${r}`); return v === undefined ? null : Number(v) }), dogrulama: (cellVal(ws, `${colShift('X', off)}${r}`) as string) ?? null }
      else if (label === 'Sorumlu Tespiti') { e.sorumlu = (cellVal(ws, `${E}${r}`) as string) ?? null; e.hakimSavciTespit = (cellVal(ws, `${colShift('S', off)}${r}`) as string) ?? null; break }
      else if (label === 'İnceleme Durumu') break
    }
    if (e.incelemeDurumu || e.muteala || e.sorumlu) entries.push(e)
  }
  for (const card of map.cards) {
    const ws = wb.Sheets[card.sheet] as Sheet | undefined
    if (!ws) { warnings.push(`"${card.sheet}" sayfası yok.`); continue }
    readCard(ws, card.statusRow, 0, card.factorId, card.sheet === '3' ? null : 0)
    if (card.sheet === '4' && (cd.araclar.length > 1)) readCard(ws, card.statusRow, map.sheet4EntityOffset, card.factorId, 1)
  }
  cd.factorEntries = entries
  const derecesiz = derecesizUyarisi(entries, effectiveFactors({ ...useSettingsStore.getState().settings, showLegacy: true }))
  if (derecesiz) warnings.push(derecesiz)
  cd.title = `Excel içe aktarma: ${file.name}`
  if (wb.Sheets['4']) warnings.push('Sayfa 4 Araç 2 sütunu Excel\'de kırık referans içerir; Araç 2 kart girişleri (E/S) alındı, değerler Grş 1\'den gelir.')
  return { caseData: normalizeCase(cd), report: { warnings, fields, entries: entries.length } }
}
