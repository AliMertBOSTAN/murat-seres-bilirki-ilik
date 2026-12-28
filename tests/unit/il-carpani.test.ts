import { describe, expect, it } from 'vitest'
import tehlike from '../../data/reference/il-tehlike-2025.json'
import { ILLER } from '@/data/reference'
import { ilCarpanlari, ilinCarpani } from '@/lib/ilCarpani'

const l = ilCarpanlari(tehlike.data), ort = (f: (x: (typeof l)[number]) => number) => l.reduce((t, x) => t + f(x), 0) / l.length
describe('il çarpanı', () => {
  it('Excel ile aynı (km!AH10, AN10, Adana, Ankara)', () => {
    expect(ort((x) => x.olumDegeri)).toBeCloseTo(3.207170164422254, 9); expect(ort((x) => x.yaralanmaDegeri)).toBeCloseTo(227.49327760096253, 7)
    expect(ilinCarpani(l, 'Adana')!.olumDegeri).toBeCloseTo(7.0535, 3); expect(ilinCarpani(l, 'Ankara')!.olum).toBeCloseTo(5.368, 3)
  })
  it('81 ilin hepsi il listesindeki adıyla bulunur; ortalama çarpan 1', () => {
    expect(l).toHaveLength(81); for (const il of ILLER) expect(ilinCarpani(l, il), il).toBeDefined()
    expect(ort((x) => x.olum)).toBeCloseTo(1, 9); expect(ort((x) => x.yaralanma)).toBeCloseTo(1, 9)
  })
  it('büyük harfli yazım bulunur, bilinmeyen ya da boş il bulunmaz', () => { expect(ilinCarpani(l, 'IĞDIR')?.il).toBe('Iğdır'); expect(ilinCarpani(l, 'Yok')).toBeUndefined(); expect(ilinCarpani(l)).toBeUndefined() })
})
