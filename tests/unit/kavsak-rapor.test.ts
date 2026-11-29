import { describe, it, expect, vi } from 'vitest'
// Harita bileşeni (leaflet) tarayıcı ister; rapor planı onu kullanmaz
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { effectiveFactors, evaluateAll } from '@/engine/selectors'
import { caseToSheets, sheetsToCase } from '@/lib/veriSablonu'
import { kavsakHesapla } from '@/modules/kavsak/compute'
import { kavsakRaporModeli } from '@/modules/kavsak/rapor'
import { KART_GORUS, KART_ISIKLI, KART_KAVSAK, kavsakNormatifOnerileri, kavsakOnerisi } from '@/modules/kavsak/oneri'
import { normatifOnerileri } from '@/modules/normatifOneri'
import { oneriYamasi } from '@/engine/oneri'
import { raporPlani } from '@/lib/rapor'
import { FACTOR_BY_ID } from '@/content'
import type { RaporBlok } from '@/modules/types'

const defs = effectiveFactors({ ...DEFAULT_SETTINGS, showLegacy: true })
const oku = (p: string) => XLSX.read(readFileSync(p), { type: 'buffer', cellDates: true })
const { caseData: c } = sheetsToCase(XLSX, oku('ornek-dosyalar/SERES_ornek_dolu.xlsx'), 'paket', defs)
const metin = (b: RaporBlok[]) => b.map((x) => (x.tur === 'tablo' ? x.satirlar.flat().join(' ') + (x.basliklar ?? []).join(' ') : typeof x.metin === 'string' ? x.metin : x.metin.map((m) => m.metin).join(''))).join('\n')

describe('Kavşak Analizi — örnek dosya (veri şablonu)', () => {
  it('şablondan kavşak verisi okunur (kollar, sinyal, araç ve yaya alanları)', () => {
    const v = c.modules.kavsak as { kollar: { yon: number; kontrol: string }[]; sinyal: { sari: number }; inceleme: Record<string, string> }
    expect(v.kollar.map((k) => k.yon)).toEqual([180, 90, 0, 270])
    expect(v.kollar.every((k) => k.kontrol === 'Işık')).toBe(true)
    expect(v.sinyal.sari).toBe(3)
    expect((c.araclar[1].kavsak as Record<string, unknown>).sariMesafe).toBe(44)
    expect((c.yayalar[0].kavsak as Record<string, unknown>).isik).toBe('Yaya yeşil')
  })
  it('dışa aktar → içe aktar: modül verisi aynen döner', () => {
    const wb = XLSX.utils.book_new()
    for (const [name, aoa] of Object.entries(caseToSheets(c, defs.filter((x) => !x.draft)))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name)
    const back = sheetsToCase(XLSX, XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: true }), 'paket', defs).caseData
    expect(back.modules.kavsak).toEqual(c.modules.kavsak)
    expect(back.araclar.map((a) => a.kavsak)).toEqual(c.araclar.map((a) => a.kavsak))
    expect(back.yayalar.map((a) => a.kavsak)).toEqual(c.yayalar.map((a) => a.kavsak))
  })
  it('5 kollu kavşak şablonda 5 kol satırıyla yazılır', () => {
    const k = structuredClone(c)
    ;(k.modules.kavsak as { kollar: unknown[] }).kollar.push({ ad: 'Beşinci kol', yon: 135, kontrol: 'Kontrol yok' })
    const rows = caseToSheets(k, []).Dosya.map((r) => String(r[0]))
    expect(rows).toContain('modules.kavsak.kollar[4].ad')
    expect(caseToSheets(c, []).Dosya.map((r) => String(r[0]))).not.toContain('modules.kavsak.kollar[4].ad')
  })
  it('analiz: ışıklı kavşak; 2. araç (GFH kamera hızı 7,4 km/sa) sarıda durabilirdi, kırmızıda giriş → 1. araç hak sahibi', () => {
    const r = kavsakHesapla(c, DEFAULT_SETTINGS)
    expect(r.sinif).toContain('Işıklı kontrollü kavşak')
    expect(r.sinyal!.sariYeterli).toBe(false)
    expect(r.araclar[1].hizKaynagi).toBe('kamera')
    expect(r.araclar[1].ikilem!.sinif).toBe('durmaliydi')
    expect(r.araclar[1].giris).toBe('kirmizi')
    const c12 = r.ciftler.find((x) => !x.yaya && x.a === 0 && x.b === 1)!
    expect(c12.hak).toBe('a'); expect(c12.kural).toBe('isik')
  })
})

describe('Kavşak Analizi — rapor modeli', () => {
  it('başlık, tablolar ve dipnot; varsayılan metinde kusur nitelendirmesi ve 84/h atfı yok', () => {
    const b = kavsakRaporModeli(c, DEFAULT_SETTINGS)
    expect(b[0]).toEqual({ tur: 'baslik', metin: 'KAVŞAK ANALİZİ' })
    expect(b.filter((x) => x.tur === 'tablo').length).toBeGreaterThanOrEqual(4)
    const t = metin(b)
    expect(t).toMatch(/ilk geçiş hakkı 1\. araç/)
    expect(t).toMatch(/KTK md\. 47\/1-b/)
    expect(t).not.toMatch(/asli|kusur oranı|84\/h|Yargıtay/i)
  })
  it('84/h atfı ayarla açılır', () => {
    const t = metin(kavsakRaporModeli(c, { ...DEFAULT_SETTINGS, kavsak: { ...DEFAULT_SETTINGS.kavsak, kusurAtfi: true } }))
    expect(t).toMatch(/84\/h/)
  })
  it('veri yoksa tek paragraf', () => {
    const b = kavsakRaporModeli({ ...c, modules: {}, araclar: [{}], yayalar: [] }, DEFAULT_SETTINGS)
    expect(b).toEqual([{ tur: 'baslik', metin: 'KAVŞAK ANALİZİ' }, { tur: 'paragraf', metin: DEFAULT_SETTINGS.kavsak.metinler.bos }])
  })
  it('rapor planında 2. Yol ve Çevre Elemanları grubunun ardından', () => {
    const all = evaluateAll(c, DEFAULT_SETTINGS)
    const plan = raporPlani(c, DEFAULT_SETTINGS, all, { bolumler: {}, haricKartlar: new Set() })
    const i = plan.findIndex((p) => p.tur === 'modul' && p.m.manifest.id === 'kavsak')
    expect(i).toBeGreaterThan(0)
    const onceki = plan.slice(0, i).filter((p) => p.tur === 'kartlar').map((p) => (p as { g: string }).g)
    expect(onceki).toContain('yol-elemanlari')
    // kavşak verisi yoksa bölüm rapora girmez (rapordaMi)
    const bos = { ...c, modules: {}, araclar: c.araclar.map(({ kavsak: _k, ...a }) => a) }
    const plan2 = raporPlani(bos, DEFAULT_SETTINGS, evaluateAll(bos, DEFAULT_SETTINGS), { bolumler: {}, haricKartlar: new Set() })
    expect(plan2.some((p) => p.tur === 'modul' && p.m.manifest.id === 'kavsak')).toBe(false)
  })
})

describe('Kavşak Analizi — öneriler', () => {
  it('2.27 kartına öneri: hak belirlendi, kodlar kartın listelerinden', () => {
    const def = FACTOR_BY_ID.get(KART_KAVSAK)!
    const o = kavsakOnerisi(c, DEFAULT_SETTINGS, def)!
    expect(o.kavsakSt02!.incelemeKodu).toBe('İNC-KVŞ-09')
    expect(o.kavsakSt02!.sinifKodlari).toEqual(expect.arrayContaining(['KVŞ-02', 'KVŞ-10']))
    expect(o.kavsakSt02!.somutKodlari).toEqual(expect.arrayContaining(['ST-KVŞ-09', 'ST-KVŞ-12']))
    // genel ModuleSuggestion.st02 alanı: "Uygula" kodları kartın metinlerine çevirip entry.st02'ye yazar
    expect(o.st02).toMatchObject({ sinif: o.kavsakSt02!.sinifKodlari![0], incelemeKod: 'İNC-KVŞ-09' })
    const yama = oneriYamasi(def, undefined, o)
    expect(yama.st02?.incelemeDurumu).toBe(def.st02!.incelemeDurumlari.find((x) => x.kod === 'İNC-KVŞ-09')!.metin)
    expect(yama.st02?.sinif).toBe(def.st02!.siniflar.find((x) => x.kod === o.kavsakSt02!.sinifKodlari![0])!.ad)
    expect(yama.st02?.somutTespitler).toEqual(expect.arrayContaining([def.st02!.somutTespitler.find((x) => x.kod === 'ST-KVŞ-09')!.metin]))
    expect(yama).not.toHaveProperty('incelemeDurumu') // üst düzey v1 alanına yazılmaz
    expect(o.incelemeDurumu).toBeUndefined() // kartın durumunu değiştirmez
  })
  it('2.23.5 ve 2.17 kartlarına öneri', () => {
    expect(kavsakOnerisi(c, DEFAULT_SETTINGS, FACTOR_BY_ID.get(KART_ISIKLI)!)!.summary).toMatch(/ITE en az sarı 3,28 s/)
    expect(kavsakOnerisi(c, DEFAULT_SETTINGS, FACTOR_BY_ID.get(KART_GORUS)!)).not.toBeNull()
  })
  it('normatif öneri: 2. sürücü kırmızıda → srnk-4 #29 Evet; modül kapalıysa öneri yok', () => {
    const o = kavsakNormatifOnerileri(c, DEFAULT_SETTINGS, 1)
    expect(o.find((x) => x.listeId === 'srnk-4' && x.maddeKey === '29')?.cevap).toBe('Evet')
    expect(normatifOnerileri(c, DEFAULT_SETTINGS, 'surucu', 1)['srnk-4']['29'].cevap).toBe('Evet')
    expect(normatifOnerileri(c, { ...DEFAULT_SETTINGS, enabledModules: [] }, 'surucu', 1)).toEqual({})
  })
})
