import { describe, expect, it, vi } from 'vitest'
// Harita bileşeni (leaflet) tarayıcı ister; rapor modeli onu kullanmaz
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import { Packer, Document } from 'docx'
import JSZip from 'jszip'
import { SAMPLE_CASE } from '@/content'
import { normalizeCase, type CaseData } from '@/model/case'
import { DEFAULT_SETTINGS, type Settings } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { buildSummary } from '@/engine/summary'
import { raporModeli, type DocxBlok } from '@/lib/raporModeli'
import { buildDocxChildren, docxBelgesi } from '@/lib/docx'
import { cozumleHepsi, GFH, sayi } from '@/modules/gorus-fren-hiz/compute'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'
import { kacinmaCumlesi } from '@/modules/sorumluluk/ReportSection'

/** Örnek dosya (caseStore.sampleCase ile aynı ek veriler: konum, seyir yönü, GFH örnek satırları) + sorumluluk "Rapora ekle". */
function ornek(): CaseData {
  const c = normalizeCase(JSON.parse(JSON.stringify(SAMPLE_CASE)) as Partial<CaseData>)
  c.kazaYeri.tarih = String(c.kazaYeri.tarih ?? '').slice(0, 10)
  c.kazaYeri.saat = String(c.kazaYeri.saat ?? '').slice(0, 5)
  c.kazaYeri.konum = { lat: 40.0147, lon: 32.3329 }
  c.araclar = c.araclar.map((a, i) => ({ ...a, seyirYonu: i === 0 ? 270 : 90, hiz: a.hiz ?? 50 }))
  GFH.ornekSatirlar.forEach((r, i) => {
    while (c.suruculer.length <= i) c.suruculer.push({})
    const g = Object.fromEntries(Object.entries(r.girdi).filter(([k, v]) => k !== 'mu' && v !== null && v !== undefined))
    ;(c.suruculer[i] as Record<string, unknown>).gfh = g
  })
  c.modules.sorumluluk = { raporaEkle: true }
  return c
}

const settings: Settings = { ...DEFAULT_SETTINGS, enabledModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk'] }

function ozet(c: CaseData, s: Settings) {
  const all = evaluateAll(c, s)
  const sm = buildSummary([...all.values()].map((k) => ({ def: k.def, result: k.result, muteala: String(k.entry?.muteala ?? '') })))
  return { all, summary: { ...sm, etken: sm.rows.filter((r) => r.durum === 'ETKEN').length, incelenmeli: sm.rows.filter((r) => r.durum === 'İNCELENMELİ').length } }
}
const metin = (b: DocxBlok): string => b.tur === 'bosluk' || b.tur === 'sayfa-sonu' ? '' : b.tur === 'icindekiler' ? b.basliklar.join(' | ') : b.tur === 'gorseller' ? b.ogeler.map((o) => o.etiket).join(' | ') : b.tur === 'tablo' ? [...(b.basliklar ?? []), ...b.satirlar.flat()].join(' | ') : typeof b.metin === 'string' ? b.metin : b.metin.map((m) => m.metin).join('')
const basliklar = (m: DocxBlok[]) => m.filter((b) => b.tur === 'baslik').map(metin)

describe('DOCX raporu: A4 önizlemedeki bölümler', () => {
  const c = ornek()
  const { all, summary } = ozet(c, settings)
  const model = raporModeli(c, summary, all, settings)
  const tum = model.map(metin).join('\n')

  it('bölüm başlıkları önizleme sırasıyla', () => {
    const h = basliklar(model)
    const sira = ['TARAFLAR VE GÖREVLENDİRME', 'AÇIKLAMALAR', '1. KAZANIN YERİ VE ZAMANI', 'KAZAYA VE ARAÇLARA İLİŞKİN BİLGİLER', 'GÖRÜŞ MESAFESİ – FREN İZİ – HIZ ANALİZİ', 'SÜRÜCÜ KAZADAN KAÇINMA HESAPLAMASI (MÜTALAA)', 'GÜNEŞ ETKENLİĞİ DEĞERLENDİRMESİ', 'KUSUR ORANLARI VE MÜTALAA', 'SONUÇ']
    for (const x of sira) expect(h, x).toContain(x)
    const konum = sira.map((x) => h.indexOf(x))
    // Veri tabloları 1. bölümün, Görüş–Fren–Hız onların hemen ardından; Sorumluluk sonuçtan hemen önce; Sonuç en sonda
    expect(konum[3]).toBe(konum[2] + 1)
    expect(konum[4]).toBe(konum[3] + 1)
    expect(konum[7]).toBe(konum[8] - 1)
    expect(konum[8]).toBe(h.length - 1)
    expect([...konum].sort((a, b) => a - b).slice(0, 5)).toEqual(konum.slice(0, 5))
  })

  it('1. Kazanın Yeri ve Zamanı tablosunda KONUM satırı', () => {
    const i = model.findIndex((b) => b.tur === 'baslik' && b.metin === '1. KAZANIN YERİ VE ZAMANI')
    const t = model[i + 1]
    expect(t.tur).toBe('tablo')
    const rows = (t as Extract<DocxBlok, { tur: 'tablo' }>).satirlar
    expect(rows).toContainEqual(['KONUM (ENLEM / BOYLAM)', '40,0147° K · 32,3329° D'])
    expect(rows.find((r) => r[1] === '01.09.2025')).toBeTruthy()
  })

  it('Görüş – Fren İzi – Hız sonuç değerleri', () => {
    const a = cozumleHepsi(c as never, settings.gfh).find((x) => x.veriVar)!
    expect(a).toBeTruthy()
    expect(tum).toContain(sayi(a.sonuc.frenIziHiz))
    expect(tum).toContain(String(a.sonuc.onDegerlendirme))
  })

  it('Sorumluluk ve Kusur Oranları: oranlar, şiddet, kaçınma cümlesi', () => {
    const r = sorumlulukHesapla(c, settings)
    const t = r.taraflar.filter((x) => x.dahil)
    expect(t.length).toBeGreaterThan(0)
    for (const x of t) expect(tum).toContain(`%${x.hesaplananOran.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`)
    const kac = kacinmaCumlesi(c, 0, settings)
    expect(kac).toBeTruthy()
    expect(tum).toContain(kac!)
    expect(tum).toContain('kusur oranının takdiri mahkemeye aittir')
  })

  it('seçimler: kapatılan bölüm ve "Rapora ekle" kapalı sorumluluk DOCX\'e girmez', () => {
    const c2 = ornek(); c2.modules.sorumluluk = { raporaEkle: false }
    const m2 = raporModeli(c2, summary, all, settings, { bolumler: { 'yer-zaman': false, 'modul-gorus-fren-hiz': false }, haricKartlar: new Set() })
    const h = basliklar(m2)
    expect(h).not.toContain('1. KAZANIN YERİ VE ZAMANI')
    expect(h).not.toContain('GÖRÜŞ MESAFESİ – FREN İZİ – HIZ ANALİZİ')
    expect(h).not.toContain('KUSUR ORANLARI VE MÜTALAA')
    expect(h).toContain('SONUÇ')
    // modül ayarlarda kapalıysa da girmez
    const m3 = raporModeli(c, summary, all, { ...settings, enabledModules: ['sorumluluk'] })
    expect(basliklar(m3)).not.toContain('GÜNEŞ ETKENLİĞİ DEĞERLENDİRMESİ')
    expect(basliklar(m3)).toContain('KUSUR ORANLARI VE MÜTALAA')
  })

  it('Word belgesi üretilir ve metinleri içerir', async () => {
    const doc = new Document({ sections: [{ children: buildDocxChildren(c, summary, all, settings) }] })
    const zip = await JSZip.loadAsync(await Packer.toBuffer(doc))
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('KONUM (ENLEM / BOYLAM)')
    expect(xml).toContain('KUSUR ORANLARI VE MÜTALAA')
    expect(xml).toContain('GÜNEŞ ETKENLİĞİ DEĞERLENDİRMESİ')
  })

  it('onaylı DOCX çıktısı rapor kayıt no damgasını altbilgide ve belge özelliklerinde taşır; damgasız belgede altbilgi yok', async () => {
    const damga = 'Rapor kayıt no: R-0007 · R000007-3f9a1c · deneme · SHA-256 abababababab'
    const zip = await JSZip.loadAsync(await Packer.toBuffer(docxBelgesi(buildDocxChildren(c, summary, all, settings), damga)))
    const altbilgiler = Object.keys(zip.files).filter((f) => /^word\/footer\d*\.xml$/.test(f))
    expect(altbilgiler.length).toBeGreaterThan(0)
    expect(await zip.file(altbilgiler[0])!.async('string')).toContain('R000007-3f9a1c')
    expect(await zip.file('docProps/core.xml')!.async('string')).toContain('R-0007')
    const yalin = await JSZip.loadAsync(await Packer.toBuffer(docxBelgesi(buildDocxChildren(c, summary, all, settings))))
    expect(Object.keys(yalin.files).some((f) => /^word\/footer\d*\.xml$/.test(f))).toBe(false)
  })
})
