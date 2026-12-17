import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { effectiveFactors } from '@/engine/selectors'
import { caseToSheets, ekVeriSatirlari, excelSaati, excelTarihi, metinTarihi, sheetsToCase } from '@/lib/veriSablonu'
import { normalizeCase, type CaseData } from '@/model/case'
import { getPath, setPath } from '@/engine/path'

const defs = effectiveFactors({ ...DEFAULT_SETTINGS, showLegacy: true })
/** Dışa aktar → .xlsx → içe aktar */
const gidisDonus = (c: CaseData, duzenle?: (wb: XLSX.WorkBook) => void) => {
  const wb = XLSX.utils.book_new()
  for (const [n, aoa] of Object.entries(caseToSheets(c, defs, {}))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), n)
  duzenle?.(wb)
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: true })
  return sheetsToCase(XLSX, XLSX.read(buf, { type: 'buffer', cellDates: true }), 'x', defs, {})
}
const ornek = () => { const s = JSON.parse(readFileSync('content/core/sample-case.json', 'utf8')); return normalizeCase(s.case ?? s) }

describe("Excel'den içe aktarma", () => {
  it('tarih / saat hücresi yerel bileşenlerle okunur (UTC+3\'te bir gün geri kaymaz; 1899 saatinde LMT sapması yok)', () => {
    expect(excelTarihi(new Date(2026, 2, 15))).toBe('2026-03-15')
    expect(excelTarihi(new Date(1990, 0, 1))).toBe('1990-01-01')
    expect(excelSaati(new Date(1899, 11, 30, 14, 30))).toBe('14:30')
    expect(excelSaati(new Date(1899, 11, 30, 8, 59, 59))).toBe('09:00')
  })
  it('metin olarak yazılmış tarih ve saat', () => {
    expect(metinTarihi('15.03.2026')).toBe('2026-03-15'); expect(metinTarihi('5/3/2026')).toBe('2026-03-05'); expect(metinTarihi('2026-03-15')).toBe('2026-03-15')
    expect(metinTarihi('Belirsiz')).toBeNull(); expect(metinTarihi('32.01.2026')).toBeNull()
    const c = normalizeCase({ ...ornek(), kazaYeri: { tarih: '15.03.2026', saat: '14.30' } } as unknown as CaseData)
    const r = gidisDonus(c).caseData
    expect(r.kazaYeri.tarih).toBe('2026-03-15'); expect(r.kazaYeri.saat).toBe('14:30')
  })
  it('Excel tarih / saat hücresi (Dosya ve varlık sayfaları)', () => {
    const c = ornek()
    const r = gidisDonus(c, (wb) => {
      const yaz = (sayfa: string, kod: string, sutun: string, v: Date) => {
        const aoa = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sayfa], { header: 1 })
        const satir = aoa.findIndex((x) => x[0] === kod); const kol = (aoa[0] as unknown[]).findIndex((h) => String(h) === sutun)
        XLSX.utils.sheet_add_aoa(wb.Sheets[sayfa], [[v]], { origin: { r: satir, c: kol }, cellDates: true })
      }
      yaz('Dosya', 'kazaYeri.tarih', 'Değer', new Date(2026, 2, 15)); yaz('Dosya', 'kazaYeri.saat', 'Değer', new Date(1899, 11, 30, 14, 30))
      yaz('Sürücüler', 'suruculer[].dogumTarihi', '1', new Date(1990, 0, 1))
    }).caseData
    expect(r.kazaYeri.tarih).toBe('2026-03-15'); expect(r.kazaYeri.saat).toBe('14:30'); expect(r.suruculer[0].dogumTarihi).toBe('1990-01-01')
  })
  it('v1 alanları (plaka, model yılı, sigorta, yolcu adı, yerleşim) gidiş-dönüşte korunur', () => {
    const c = ornek()
    setPath(c as never, 'araclar[0].plaka', '06 ABC 123'); setPath(c as never, 'araclar[1].sigortaBitis', '2026-12-31'); setPath(c as never, 'yolcular[0].adi', 'Ayşe Yılmaz')
    setPath(c as never, 'kaza.ilkYardim', '112'); c.kazaYeri.yerlesim = 'Meskûn mahal dışı'
    const r = gidisDonus(c).caseData
    expect(getPath(r, 'araclar[0].plaka')).toBe('06 ABC 123'); expect(getPath(r, 'araclar[1].sigortaBitis')).toBe('2026-12-31')
    expect(getPath(r, 'yolcular[0].adi')).toBe('Ayşe Yılmaz'); expect(getPath(r, 'kaza.ilkYardim')).toBe('112'); expect(r.kazaYeri.yerlesim).toBe('Meskûn mahal dışı')
  })
  it('Ek Veriler: Kaza Yeri İstatistiği, Kaçınma modülü, rapor seçimi ve noktalı anahtarlar kayıpsız', () => {
    const c = ornek()
    c.modules.sorumluluk = { taraflar: { 'surucu-0': { kd: 1, kazaHareketi: { '1.1': 5, '2.2': 3 }, sucunNevi: [1, 2, 1] } }, cikarilanlar: ['kurum-1'] }
    c.rapor = { bolumler: { ekler: false }, haricKartlar: ['yol-elemanlari.gun-durumu#0'] }
    const satirlar = new Map(ekVeriSatirlari(c))
    expect(satirlar.get('istatistik.siklikArac')).toBe((c.istatistik as Record<string, unknown>).siklikArac)
    expect(String(satirlar.get('modules.sorumluluk.taraflar.surucu-0.kazaHareketi'))).toMatch(/^JSON:/) // "1.1" anahtarı yola açılamaz
    const r = gidisDonus(c).caseData
    expect(r.istatistik).toEqual(c.istatistik)
    expect(r.modules['kacinma-mutalaa']).toEqual(c.modules['kacinma-mutalaa'])
    expect(r.modules.sorumluluk).toEqual(c.modules.sorumluluk)
    expect(r.rapor).toMatchObject({ bolumler: { ekler: false }, haricKartlar: ['yol-elemanlari.gun-durumu#0'] })
  })
  it('Ek Veriler kendi sayfası olan verileri (kartlar, normatif, kimlik) taşımaz', () => {
    const yollar = ekVeriSatirlari(ornek()).map(([p]) => p)
    expect(yollar.some((p) => /^(factorEntries|id|createdAt|ekler)|normatif/.test(p))).toBe(false)
    expect(yollar).not.toContain('kazaYeri.tarih')
  })
})

describe('v1 alanları (Veri Girişi)', () => {
  it('araç v1 alanları kaymış v2 listelerine bağlı değil (plaka ≠ öğrenim düzeyi); kaza v1 listeleri korunur', async () => {
    const { INPUT_FIELDS } = await import('@/content')
    const legacy = (INPUT_FIELDS as unknown as { legacy: { path: string; listId: string | null }[] }).legacy
    expect(legacy.filter((f) => f.path.includes('[]') && f.listId)).toEqual([])
    expect(legacy.find((f) => f.path === 'kaza.olusSekli')!.listId).toBe('tanim-c294-r294')
  })
})
