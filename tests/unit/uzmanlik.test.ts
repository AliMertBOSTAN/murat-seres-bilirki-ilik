import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { ALL_FACTORS, FACTOR_BY_ID, listItems } from '@/content'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { normalizeCase } from '@/model/case'
import { kartSatirlari } from '@/lib/raporModeli'
import { mutalaaTaslagi } from '@/lib/mutalaaTaslagi'
import { caseToSheets, KART_ST02_BASLIK, KART_V1_BASLIK, kartSatirlari as sablonSatirlari, sheetsToCase } from '@/lib/veriSablonu'

/** "9. İlgili mühendislik alanı" kartlardan kaldırıldı. Liste, "Ek bilirkişi gerekli" seçeneklerini beslemeye devam eder. */
describe('Mühendislik alanı: kartlardan kaldırılan seçim', () => {
  const id = 'yol-elemanlari.yolun-tipi', ALAN = ['İnşaat Mühendisliği', 'Adli Tıp']
  const eski = () => normalizeCase({ factorEntries: [{ factorId: id, entityIndex: null, st02: { derece: 'Bağ yok', uzmanlik: ALAN } }] })
  it('liste durur: sekiz alan, her biri kapsamıyla', () => {
    const l = listItems('uzmanlik-alani')
    expect(l).toHaveLength(8)
    for (const x of l) expect(x).toMatch(/^[^:]+ Mühendisliği: .{20,}\.$/)
  })
  it('eski dosyadaki değer silinmez ama canlı rapora, hazır mütalaaya ve duruma etki etmez', () => {
    const c = eski(), yeni = normalizeCase({ factorEntries: [{ factorId: id, entityIndex: null, st02: { derece: 'Bağ yok' } }] })
    expect(c.factorEntries[0].st02!.uzmanlik).toEqual(ALAN)
    const k = evaluateAll(c, DEFAULT_SETTINGS).get(`${id}#0`)!, k2 = evaluateAll(yeni, DEFAULT_SETTINGS).get(`${id}#0`)!
    expect(JSON.stringify(kartSatirlari(k))).not.toMatch(/mühendislik alanı|İnşaat Mühendisliği|Adli Tıp/i)
    expect(kartSatirlari(k)).toEqual(kartSatirlari(k2))
    expect(k.result.durum).toBe(k2.result.durum)
    for (const t of ['kisa', 'ayrintili'] as const) { const m = mutalaaTaslagi(k, t).metin; expect(m).toBeTruthy(); expect(m).toBe(mutalaaTaslagi(k2, t).metin); expect(m).not.toMatch(/Mühendisliği|Adli Tıp/) }
    // Dondurulmuş suretin önizlemesi bu değeri gösterebilsin diye sonuçta taşınır
    expect(k.result.st02!.uzmanlik).toBe(ALAN.join(', '))
  })
  it('kişi kartında böyle bir alan yoktur: eski kayıttaki değer sonuca ve metne girmez', () => {
    const kid = 'surucu.emniyet-kemeri', c = (ek: object) => normalizeCase({ suruculer: [{}], factorEntries: [{ factorId: kid, entityIndex: 0, incelemeDurumu: 'Var', ...ek }] } as never)
    const a = evaluateAll(c({ uzmanlik: ALAN }), DEFAULT_SETTINGS).get(`${kid}#0`)!, b = evaluateAll(c({}), DEFAULT_SETTINGS).get(`${kid}#0`)!
    expect('uzmanlik' in a.result).toBe(false)
    expect(mutalaaTaslagi(a, 'ayrintili').metin).toBe(mutalaaTaslagi(b, 'ayrintili').metin)
    expect(kartSatirlari(a)).toEqual(kartSatirlari(b))
  })
  it('veri şablonunda sütunu yoktur; sütunu olan eski Excel dosyası sorunsuz içe aktarılır', () => {
    expect([...KART_ST02_BASLIK, ...KART_V1_BASLIK]).not.toContain('İlgili Mühendislik Alanı')
    const c = eski(), r = sablonSatirlari(c, [FACTOR_BY_ID.get(id)!]).st02[0]
    expect(r).toHaveLength(KART_ST02_BASLIK.length); expect(r.join('|')).not.toContain('Mühendisliği')
    // Eski şablon: kart sayfalarında "İlgili Mühendislik Alanı" sütunu dolu
    const sayfalar = caseToSheets(c, ALL_FACTORS), wb = XLSX.utils.book_new()
    let eklendi = 0
    for (const [ad, satirlar] of Object.entries(sayfalar)) {
      const bas = satirlar.findIndex((x) => x[0] === 'Kart Kimliği')
      const yeni = bas < 0 ? satirlar : satirlar.map((x, i) => (i < bas ? x : i === bas ? [...x, 'İlgili Mühendislik Alanı'] : [...x, ...Array(Math.max(0, satirlar[bas].length - x.length)).fill(''), (eklendi++, 'Makine Mühendisliği ; Adli Tıp')]))
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(yeni), ad)
    }
    expect(eklendi).toBeGreaterThan(10)
    const geri = sheetsToCase(XLSX, wb, 'paket', ALL_FACTORS).caseData
    const e = geri.factorEntries.find((x) => x.factorId === id)!
    expect(e.st02).toMatchObject({ derece: 'Bağ yok', uzmanlik: ['Makine Mühendisliği', 'Adli Tıp'] })
    // Yalnız eski sütunu dolu olan satır kart kaydı açmaz; kişi kartına alan yazılmaz
    expect(geri.factorEntries.filter((x) => x.st02 || x.incelemeDurumu).map((x) => x.factorId)).toEqual([id])
    expect(geri.factorEntries.some((x) => 'uzmanlik' in x)).toBe(false)
  })
})
