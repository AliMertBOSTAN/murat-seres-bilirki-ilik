/** Ayna Görüş Analizi: ayar birleştirme, öneri (ST-02 / v1 uygulama, Güneş regresyonu), rapor modeli ve yeri, veri şablonu. */
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { FACTOR_BY_ID } from '@/content'
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from '@/store/settingsStore'
import { AYNA_VARSAYILAN } from '@/modules/ayna/ayar'
import { AYNA_KART_ID, KOR_NOKTA_KART_ID } from '@/modules/ayna/alanlar'
import { aynaModule, aynaOnerisi } from '@/modules/ayna'
import { aynaRaporModeli } from '@/modules/ayna/rapor'
import { oneriYamasi } from '@/engine/oneri'
import type { ModuleSuggestion, ModuleDefinition } from '@/modules/types'
import { modulYeri, raporPlani, raporSirasi } from '@/lib/rapor'
import { effectiveFactors, evaluateAll } from '@/engine/selectors'
import { caseToSheets, sheetsToCase, varlikAlanlari } from '@/lib/veriSablonu'
import { raporModeli } from '@/lib/raporModeli'
import { buildSummary } from '@/engine/summary'
import { newCase, type CaseData } from '@/model/case'
import type { FactorDef } from '@/engine/types'

const I = 'Mevcut — işlevsel, uygun ayarlı'
const settings: Settings = { ...DEFAULT_SETTINGS }
function vaka(): CaseData {
  const c = newCase('2.0.0', 'paket')
  c.araclar = [
    { cinsi: 'Otomobil', ayna: { genislik: 1.8, gozYan: 0.4, s1: I, s3Sol: I, s3Sag: I, manevra: 'Sol şerit değişimi', hedef: 'Motosiklet', x0: -8, y0: 3, vx: 20 } },
    { cinsi: 'Kamyon', ayna: { kategori: 'N3 — yük (> 12 t)', genislik: 2.55, gozYan: 0.6, gozOn: 1.2, s2Sol: I, s2Sag: 'Yok', s4Sol: I, s4Sag: 'Yok', s5Sag: 'Kırık / çatlak / görüntü bozuk', s6: I, manevra: 'Sağa dönüş', hedef: 'Bisikletli', x0: -1, y0: -2.85, vx: 5 } },
  ]
  c.suruculer = [{}, {}]
  return c
}
const def = (id: string) => FACTOR_BY_ID.get(id) as FactorDef

describe('ayarlar', () => {
  it('varsayılanlar ve eski kayıtlı ayar birleştirme', () => {
    expect(DEFAULT_SETTINGS.ayna).toEqual(AYNA_VARSAYILAN)
    expect(DEFAULT_SETTINGS.enabledModules).toContain('ayna')
    const m = mergeSettings({ ayna: { pencere: 2.5, metinler: { baslik: 'X' }, kategoriTablosu: { dogrulandi: true } } } as never)
    expect(m.ayna.pencere).toBe(2.5)
    expect(m.ayna.metinler.baslik).toBe('X')
    expect(m.ayna.metinler.cumleler.G1).toBe(AYNA_VARSAYILAN.metinler.cumleler.G1)
    expect(m.ayna.kategoriTablosu.dogrulandi).toBe(true)
    expect(m.ayna.kategoriTablosu.hucreler.M1.III).toBe('zorunlu-iki')
    expect(mergeSettings({}).ayna).toEqual(AYNA_VARSAYILAN)
    expect(AYNA_VARSAYILAN.kategoriTablosu.dogrulandi).toBe(false)
  })
})

describe('öneri (ST-02 alanı) ve "Uygula"', () => {
  it('4.29 kartı: derece / sınıf / inceleme / somut tespit önerisi; kodlar kart metnine çevrilir', () => {
    const c = vaka()
    const s = aynaOnerisi(c, settings, AYNA_KART_ID, 0)!
    expect(s.st02).toMatchObject({ derece: 'Ortam belirleyici', sinif: 'AYN-39', incelemeKod: 'İNC-AYN-15' })
    const y = oneriYamasi(def(AYNA_KART_ID), undefined, s, new Date('2026-11-29T10:00:00Z'))
    expect(y.st02).toMatchObject({ derece: 'Ortam belirleyici', sinif: 'Hedef kısmen görülebilir', incelemeDurumu: 'Hedefin görülebilirliği incelendi' })
    expect(y.st02!.somutTespitler).toContain('İlgili manevra belirlendi')
    expect(y.incelemeDurumu).toBeUndefined()
    expect(y.muteala).toMatch(/R46 asgari görüş alanı ve ön doğrudan görüş sektörü dışında kalmıştır/)
    expect(y.moduleSuggestions![0]).toMatchObject({ moduleId: 'ayna', version: '1.0.0' })
  })
  it('kör nokta kartı yalnız G3 / G4 iken önerilir; 2. araç (V kırık, IV/II sağ yok) → G4', () => {
    const c = vaka()
    expect(aynaOnerisi(c, settings, AYNA_KART_ID, 1)!.st02!.derece).toBe('Katkı sağlayıcı')
    const k = aynaOnerisi(c, settings, KOR_NOKTA_KART_ID, null)!
    expect(k.st02).toEqual({ sinif: 'GRŞ-14' })
    expect(oneriYamasi(def(KOR_NOKTA_KART_ID), undefined, k).st02!.sinif).toBe('Araç ayna / görüş sistemi kapsamı dışındaki kör alan')
    c.araclar = [c.araclar[0]]
    expect(aynaOnerisi(c, settings, KOR_NOKTA_KART_ID, null)).toBeNull()
  })
  it('mevcut seçimler korunur, somut tespitler birleştirilir; mütalaa eklenir', () => {
    const s: ModuleSuggestion = { moduleId: 'm', moduleVersion: '1', title: 't', summary: 'ö', muteala: 'yeni', details: [], st02: { somutKodlar: ['ST-AYN-19', 'ST-AYN-20'] } }
    const y = oneriYamasi(def(AYNA_KART_ID), { factorId: AYNA_KART_ID, muteala: 'eski', st02: { derece: 'Bağ yok', somutTespitler: ['İlgili manevra belirlendi', 'Elle tespit'] } }, s)
    expect(y.st02!.derece).toBe('Bağ yok')
    expect(y.st02!.somutTespitler).toEqual(['İlgili manevra belirlendi', 'Elle tespit', 'Hedef unsur belirlendi'])
    expect(y.st02!.somutTespit).toBe('İlgili manevra belirlendi; Elle tespit; Hedef unsur belirlendi')
    expect(y.muteala).toBe('eski\nyeni')
  })
  it('Güneş önerisi regresyonu: ST-02 kartında st02.incelemeDurumu\'na, v1 kartında üst düzeye yazılır', () => {
    const g: ModuleSuggestion = { moduleId: 'gunes-etkenligi', moduleVersion: '1.0.0', title: 'Güneş modülü önerisi', incelemeDurumu: 'Yetersiz', muteala: 'Güneş cümlesi', summary: 'Güneş cümlesi', details: [] }
    const st = def('yol-elemanlari.gun-durumu')
    expect(st.template).toBe('st02')
    const y = oneriYamasi(st, { factorId: st.id, incelemeDurumu: '', st02: { derece: 'Katkı sağlayıcı' } }, g)
    expect(y.st02).toEqual({ derece: 'Katkı sağlayıcı', incelemeDurumu: 'Yetersiz' })
    expect('incelemeDurumu' in y).toBe(false)
    const v1 = def('yol-cevre.saat-dakika')
    expect(v1.template).not.toBe('st02')
    const y1 = oneriYamasi(v1, { factorId: v1.id, muteala: 'önce' }, g, new Date('2026-11-29T10:00:00Z'))
    expect(y1).toEqual({ incelemeDurumu: 'Yetersiz', muteala: 'önce\nGüneş cümlesi', moduleSuggestions: [{ moduleId: 'gunes-etkenligi', version: '1.0.0', appliedAt: '2026-11-29T10:00:00.000Z', incelemeDurumu: 'Yetersiz', note: 'Güneş cümlesi' }] })
    expect(y1.st02).toBeUndefined()
  })
})

describe('rapor', () => {
  const metin = (c: CaseData, s = settings) => aynaRaporModeli(c, s).map((b) => (b.tur === 'tablo' ? [...(b.basliklar ?? []), ...b.satirlar.flat()].join(' | ') : typeof b.metin === 'string' ? b.metin : '')).join('\n')
  it('rapor modeli: başlık, atıf, tablolar, değerlendirme, doğrulanmamış tablo notu, dipnot', () => {
    const t = metin(vaka())
    expect(t).toMatch(/^AYNA VE DOĞRUDAN GÖRÜŞ ANALİZİ/)
    expect(t).toContain('UN R46 (02 serisi) — AİTM Yönetmeliği kapsamında')
    expect(t).toContain('R46 asgari görüş alanı dışında geçen süre')
    expect(t).toContain('Sınıf III sol aynasının asgari görüş alanında 2,16–3,00 s')
    expect(t).toContain(AYNA_VARSAYILAN.metinler.dogrulanmadiNotu)
    expect(t).toContain('KTY m.137/A-3')
    expect(t).not.toMatch(/görülemezdi/)
    const d = metin(vaka(), { ...settings, ayna: { ...AYNA_VARSAYILAN, kategoriTablosu: { ...AYNA_VARSAYILAN.kategoriTablosu, dogrulandi: true } } })
    expect(d).not.toContain(AYNA_VARSAYILAN.metinler.dogrulanmadiNotu)
  })
  it('DOCX modeli (lib/raporModeli) ayna bölümünü içerir', () => {
    const c = vaka()
    const all = evaluateAll(c, settings)
    const sm = buildSummary([...all.values()].map((k) => ({ def: k.def, result: k.result, muteala: String(k.entry?.muteala ?? '') })))
    const bloklar = raporModeli(c, { ...sm, etken: 0, incelenmeli: 0 } as never, all, settings)
    const t = JSON.stringify(bloklar)
    expect(t).toContain('AYNA VE DOĞRUDAN GÖRÜŞ ANALİZİ')
    expect(t).toContain('R46 asgari görüş alanı dışında geçen süre')
  })
  it('rapordaMi: yalnız en az bir araçta hedef / manevra verisi varsa', () => {
    expect(aynaModule.rapordaMi!(newCase('2.0.0', 'paket'), settings)).toBe(false)
    expect(aynaModule.rapordaMi!(vaka(), settings)).toBe(true)
  })
  it('veri yoksa kısa paragraf', () => {
    expect(metin(newCase('2.0.0', 'paket'))).toMatch(/girilmemiştir/)
  })
  it('rapor yeri: araç ST-02 grubunun ardı; bilinmeyen grup → Sonuç öncesi', () => {
    const order = raporSirasi(settings)
    expect(modulYeri(aynaModule, order)).toBe('arac-st02')
    const yabanci: ModuleDefinition = { ...aynaModule, manifest: { ...aynaModule.manifest, reportSections: [{ id: 'x', title: 'X', after: 'olmayan-grup' }] } }
    expect(modulYeri(yabanci, order)).toBe('sonuc-oncesi')
    const c = vaka()
    const plan = raporPlani(c, settings, evaluateAll(c, settings), { bolumler: {}, haricKartlar: new Set() })
    const i = plan.findIndex((b) => b.tur === 'modul' && b.m.manifest.id === 'ayna')
    expect(i).toBeGreaterThan(0)
    const onceki = plan.slice(0, i).filter((b) => b.tur === 'kartlar').map((b) => (b as { g: string }).g)
    expect(onceki).not.toContain('surucu')
  })
})

describe('veri şablonu', () => {
  const defs = effectiveFactors({ ...DEFAULT_SETTINGS, showLegacy: true })
  it('Araçlar sayfasında ayna alanları; dışa aktar → içe aktar ayna verisini korur', () => {
    expect(varlikAlanlari('araclar').map((f) => f.path)).toContain('araclar[].ayna.x0')
    const c = vaka()
    const wb = XLSX.utils.book_new()
    for (const [name, aoa] of Object.entries(caseToSheets(c, defs.filter((x) => !x.draft)))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name)
    const back = sheetsToCase(XLSX, XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: true }), 'paket', defs).caseData
    expect(back.araclar.map((a) => a.ayna)).toEqual(c.araclar.map((a) => a.ayna))
  })
  it('örnek dolu dosyada üç aracın ayna verisi ve sonuçları', async () => {
    const { caseData: c } = sheetsToCase(XLSX, XLSX.read(readFileSync('ornek-dosyalar/SERES_ornek_dolu.xlsx'), { type: 'buffer', cellDates: true }), 'paket', defs)
    const { analizEt } = await import('@/modules/ayna/rapor')
    const a = analizEt(c, DEFAULT_SETTINGS)
    expect(a.map((x) => x.veriVar)).toEqual([true, true, true])
    expect(a.map((x) => x.etiket)).toEqual(['G2', 'G2', 'GX'])
    expect(a[0].senaryolar).toHaveLength(3)
  })
})
