import { describe, it, expect } from 'vitest'
import { newCase } from '../../src/model/case'
import { DEFAULT_SETTINGS } from '../../src/store/settingsStore'
import { evaluateAll } from '../../src/engine/selectors'
import { coklaParcala } from '../../src/engine/st02'
import { kosulBul } from '../../src/modules/gorus-fren-hiz/mu'
import { MU_VARSAYILAN } from '../../src/modules/gorus-fren-hiz/mu'

/** 2.3 Hava durumu çoklu seçim: değer "A; B; C"; 2.3 kartı her parçayı ayrı sınıflar. */
describe('2.3 Hava durumu — çoklu seçim', () => {
  const kart = (hava: string) => {
    const c = newCase('2.0.0', 'paket'); c.yolCevre.havaDurumu = hava
    return [...evaluateAll(c, DEFAULT_SETTINGS).values()].find((k) => k.def.id === 'yol-elemanlari.hava-durumu')!.result
  }
  it('parçalama', () => {
    expect(coklaParcala('Yağmur; Kar yağışı;  Sis / Pus ')).toEqual(['Yağmur', 'Kar yağışı', 'Sis / Pus'])
    expect(coklaParcala('Yağmur')).toEqual(['Yağmur'])
    expect(coklaParcala('')).toEqual([])
  })
  it('kart: üç seçim → üç sınıf kodu, değer metni hepsini yazar', () => {
    const r = kart('Yağmur; Kar yağışı; Sis / Pus')
    expect(r.valueText).toBe('ÇEV-01.04 Yağmur; ÇEV-01.06 Kar yağışı; ÇEV-01.09 Sis / Pus')
    expect(r.st02!.sinifKod).toBe('ÇEV-01.04, ÇEV-01.06, ÇEV-01.09')
    expect(r.provenance.filter((p) => p.step === 'Durum sınıflandırması')).toHaveLength(3)
    expect(r.provenance.some((p) => /#N\/A/.test(p.detail))).toBe(false)
  })
  it('kartta elle seçilmiş tek sınıf varken Veri Girişi çoklu seçimi geçerli olur', () => {
    const c = newCase('2.0.0', 'paket'); c.yolCevre.havaDurumu = 'Yağmur; Sis / Pus'
    c.factorEntries.push({ factorId: 'yol-elemanlari.hava-durumu', entityIndex: null, incelemeDurumu: '', muteala: '', tespit: { yontemler: [], puanlar: [] }, st02: { sinif: 'ÇEV-01.01' } } as never)
    const r = [...evaluateAll(c, DEFAULT_SETTINGS).values()].find((k) => k.def.id === 'yol-elemanlari.hava-durumu')!.result
    expect(r.st02!.sinifKod).toBe('ÇEV-01.04, ÇEV-01.09')
    // tek değerde kart seçimi eskisi gibi önceliklidir
    c.yolCevre.havaDurumu = 'Yağmur'
    expect([...evaluateAll(c, DEFAULT_SETTINGS).values()].find((k) => k.def.id === 'yol-elemanlari.hava-durumu')!.result.st02!.sinifKod).toBe('ÇEV-01.01')
  })
  it('tek seçim eskisi gibi', () => {
    const r = kart('Yağmur')
    expect(r.valueText).toBe('ÇEV-01.04 Yağmur')
    expect(r.st02!.sinifKod).toBe('ÇEV-01.04')
  })
  it('μ (Görüş–Fren–Hız / İz): çoklu hava değerinde eşlenen ilk koşul bulunur', () => {
    const k = kosulBul(MU_VARSAYILAN, '', 'Bulutlu / Kapalı; Kar yağışı')
    expect(k).not.toBeNull()
  })
})
