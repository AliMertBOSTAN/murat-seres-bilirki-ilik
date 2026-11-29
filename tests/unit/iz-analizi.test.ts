import { describe, expect, it, vi } from 'vitest'
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { DEFAULT_SETTINGS, type Settings } from '@/store/settingsStore'
import { effectiveFactors, evaluateAll } from '@/engine/selectors'
import { newCase, normalizeCase, type CaseData } from '@/model/case'
import { caseToSheets, sheetsToCase } from '@/lib/veriSablonu'
import { raporPlani, modulYeri, raporSirasi } from '@/lib/rapor'
import { raporModeli } from '@/lib/raporModeli'
import { MODULE_BY_ID } from '@/modules/registry'
import { izRaporModeli } from '@/modules/iz-analizi/rapor'
import { izVerisi, type IzKaydi } from '@/modules/iz-analizi/compute'
import { bolumlerOku, bolumlerYaz } from '@/modules/iz-analizi/alanlar'
import { IZ_VARSAYILAN } from '@/modules/iz-analizi/ayar'

const defs = effectiveFactors({ ...DEFAULT_SETTINGS, showLegacy: true })
const izModul = MODULE_BY_ID.get('iz-analizi')!
const dosya = (izler: Partial<IzKaydi>[] = []): CaseData => {
  const c = normalizeCase({ ...newCase('2.0.0', 'paket'), araclar: [{ cinsi: 'Otomobil' }], suruculer: [{}], yayalar: [{ dogumTarihi: '1980-01-01' }], yolCevre: { yolYuzeyi: 'Kuru' }, kazaYeri: { tarih: '2025-06-14', azamiHiz: 50 } } as CaseData)
  c.modules['iz-analizi'] = { izler: izler.map((k, i) => ({ id: `z${i}`, sahipTur: 'arac', sahipNo: 1, kaynakBelge: 'Kroki', ...k })) }
  return c
}

describe('İz Analizi — veri şablonu (İzler sayfası)', () => {
  const wb = XLSX.read(readFileSync('ornek-dosyalar/SERES_ornek_dolu.xlsx'), { type: 'buffer', cellDates: true })
  const c = sheetsToCase(XLSX, wb, 'paket', defs).caseData
  it('örnek dolu dosyada her iz türünden kayıt var ve okunur', () => {
    expect(wb.SheetNames).toContain('İzler')
    const izler = izVerisi(c).izler
    expect(izler.length).toBe(10)
    expect(izler[0]).toMatchObject({ id: 'iz-ornek-1', tur: 'savrulma', sahipTur: 'arac', sahipNo: 1, kiris: { min: 19.9, max: 20.1 }, izTarafi: 'dis', kirisBastan: 'evet', kaynakBelge: 'Kroki', ekIds: ['ek-ornek-1'] })
    expect(izler[1].bolumler).toEqual([{ uzunluk: { deger: 12 }, kosulId: 'islak' }, { uzunluk: { deger: 8 }, mu: { deger: 0.4 } }])
    expect(izler[2].bolumler![1].frenVar).toBe(false)
    expect(izler[6]).toMatchObject({ tur: 'yaya-firlatma', sahipTur: 'yaya', firlatma: { min: 19, max: 21 }, yayaZemin: 'asfalt', carpismaTipi: 'sarma' })
  })
  it('dışa aktar → içe aktar: iz kayıtları korunur', () => {
    const wb2 = XLSX.utils.book_new()
    for (const [name, aoa] of Object.entries(caseToSheets(c, defs.filter((x) => !x.draft)))) XLSX.utils.book_append_sheet(wb2, XLSX.utils.aoa_to_sheet(aoa), name)
    const back = sheetsToCase(XLSX, XLSX.read(XLSX.write(wb2, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: true }), 'paket', defs).caseData
    expect(izVerisi(back).izler).toEqual(izVerisi(c).izler)
  })
  it('bölüm metni: "12 | Kuru ; 8 | 0,4 ; 3 | boşluk"', () => {
    const b = bolumlerOku('12 | Kuru ; 8 | 0,4 ; 3 | boşluk ; 2,9-3,1')
    expect(b).toEqual([{ uzunluk: { deger: 12 }, kosulId: 'kuru' }, { uzunluk: { deger: 8 }, mu: { deger: 0.4 } }, { uzunluk: { deger: 3 }, frenVar: false }, { uzunluk: { min: 2.9, max: 3.1 } }])
    expect(bolumlerYaz(b)).toBe('12 | Kuru ; 8 | 0,4 ; 3 | boşluk ; 2,9 – 3,1')
  })
})

describe('İz Analizi — rapor', () => {
  const s: Settings = DEFAULT_SETTINGS
  it('rapor modeli: başlık, taslak uyarısı, kayıt tablosu, sonuç, ÇN tablosu, sınırlar ve kaynakça', () => {
    const c = dosya([{ tur: 'abs', uzunluk: { deger: 18 }, poiMesafe: 2, referans: 'ÇN' }, { tur: 'kazima', poiMesafe: 0.4, referans: 'ÇN' }])
    const m = izRaporModeli(c, s)
    const t = JSON.stringify(m)
    expect(m[0]).toEqual({ tur: 'baslik', metin: IZ_VARSAYILAN.metinler.baslik })
    expect(t).toContain(IZ_VARSAYILAN.metinler.taslakUyari)
    expect(t).toContain('İz kayıtları'); expect(t).toContain('ABS izi (gölge iz)')
    expect(t).toMatch(/asgari hız/); expect(t).toContain('üzerindedir')
    expect(t).toContain('Çarpma noktası kanıtları'); expect(t).toContain('6754 sayılı')
    expect(t).toContain('Lambourn')
    expect(JSON.stringify(izRaporModeli(c, { ...s, iz: { ...s.iz, taslak: false } }))).not.toContain(IZ_VARSAYILAN.metinler.taslakUyari)
  })
  it('plan: kayıt varsa bölüm "iz" grubunun yerinde (grup taslak olsa da), kayıt yoksa yok; DOCX modeli aynı blokları basar', () => {
    const order = raporSirasi(s)
    expect(modulYeri(izModul, order)).toBe('iz')
    const bos = dosya()
    expect(raporPlani(bos, s, evaluateAll(bos, s), { bolumler: {}, haricKartlar: new Set() }).some((b) => b.tur === 'modul' && b.m.manifest.id === 'iz-analizi')).toBe(false)
    const c = dosya([{ tur: 'abs', uzunluk: { deger: 18 } }])
    const plan = raporPlani(c, s, evaluateAll(c, s), { bolumler: {}, haricKartlar: new Set() })
    const i = plan.findIndex((b) => b.tur === 'modul' && b.m.manifest.id === 'iz-analizi')
    expect(i).toBeGreaterThan(0)
    expect(plan.findIndex((b) => b.tur === 'sonuc')).toBeGreaterThan(i)
    const docx = raporModeli(c, { rows: [], etken: 0, incelenmeli: 0 }, evaluateAll(c, s), s)
    expect(docx.some((b) => b.tur === 'baslik' && b.metin === IZ_VARSAYILAN.metinler.baslik)).toBe(true)
    // bölüm seçimden çıkarılırsa yok
    expect(raporPlani(c, s, evaluateAll(c, s), { bolumler: { 'modul-iz-analizi': false }, haricKartlar: new Set() }).some((b) => b.tur === 'modul' && b.m.manifest.id === 'iz-analizi')).toBe(false)
  })
  it('bilinmeyen yerleşim "sonuc-oncesi"ne düşer', () => {
    const m = { ...izModul, manifest: { ...izModul.manifest, reportSections: [{ id: 'x', title: 'x', after: 'olmayan-grup' }] } }
    expect(modulYeri(m, raporSirasi(s))).toBe('sonuc-oncesi')
  })
})

describe('İz Analizi — kart önerisi', () => {
  const s = DEFAULT_SETTINGS
  const def = (id: string) => defs.find((d) => d.id === id)!
  const oner = (c: CaseData, id: string, idx: number | null, st = s) => izModul.suggest!({ caseData: c, settings: st, def: def(id), entityIndex: idx, result: {} as never })
  it('taslak kartta (taslaklar gizliyken) öneri yok; taslaklar açıkken öneri ve durum eşlemesi', () => {
    const c = dosya([{ tur: 'savrulma', kiris: { deger: 20 }, ortaOrdinat: { deger: 1 }, kirisBastan: 'evet', frenUygulaniyor: 'hayir', guven: 'Yüksek' }])
    expect(def('iz.savrulma-izi').draft).toBe(true)
    expect(oner(c, 'iz.savrulma-izi', null)).toBeNull()
    const o = oner(c, 'iz.savrulma-izi', null, { ...s, showDrafts: true })!
    expect(o.incelemeDurumu).toBe('Yeterli')
    expect(o.muteala).toMatch(/1\. Araç.*Savrulma.*km\/sa/)
    expect(oner(dosya([{ tur: 'savrulma', kiris: { deger: 20 } }]), 'iz.savrulma-izi', null, { ...s, showDrafts: true })!.incelemeDurumu).toBe('Yetersiz')
  })
  it('varlık kartında yalnız o yayanın kaydı', () => {
    const c = dosya([{ tur: 'yaya-firlatma', sahipTur: 'yaya', sahipNo: 1, firlatma: { deger: 20 } }])
    const d = def('yaya.yayanin-carpilma-noktasi')
    const st = { ...s, showDrafts: true }
    expect(izModul.suggest!({ caseData: c, settings: st, def: d, entityIndex: 0, result: {} as never })).not.toBeNull()
    expect(izModul.suggest!({ caseData: c, settings: st, def: d, entityIndex: 1, result: {} as never })).toBeNull()
  })
})
