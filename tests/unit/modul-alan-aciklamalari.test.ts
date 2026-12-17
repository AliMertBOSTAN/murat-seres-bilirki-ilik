import { describe, it, expect } from 'vitest'
import { modulAlanAciklamasi, MODUL_ALAN_ACIKLAMALARI } from '../../src/content/modulAlanAciklamalari'
import { GFH_GIRDI_ALANLARI, GFH_INCELEME_ALANLARI } from '../../src/modules/gorus-fren-hiz/alanlar'
import { AYNA_ALANLARI } from '../../src/modules/ayna/alanlar'
import { KOL_ALANLARI, DOSYA_ALANLARI, ARAC_ALANLARI, YAYA_ALANLARI, INCELEME_ALANLARI } from '../../src/modules/kavsak/alanlar'
import { IR_ALANLARI } from '../../src/modules/istatistik-risk/alanlar'
import { IZ_ALANLARI } from '../../src/modules/iz-analizi/alanlar'

/** Veri Girişi'ndeki her modül giriş alanının açıklama balonu (ⓘ) metni var; haritada artık alan yok */
describe('Modül giriş alanı açıklamaları', () => {
  const alanlar: [string, string][] = [
    ...GFH_GIRDI_ALANLARI.map((a) => ['gfh', a.key] as [string, string]), ...GFH_INCELEME_ALANLARI.map((a) => ['gfh', a.key] as [string, string]),
    ...AYNA_ALANLARI.map((a) => ['ayna', a.key] as [string, string]),
    ...[...KOL_ALANLARI, ...DOSYA_ALANLARI, ...ARAC_ALANLARI, ...YAYA_ALANLARI, ...INCELEME_ALANLARI].map((a) => ['kavsak', a.key] as [string, string]),
    ...IR_ALANLARI.map((a) => ['ir', a.key] as [string, string]),
    ...IZ_ALANLARI.map((a) => ['iz', a.key] as [string, string]),
    ['gunes', 'seyirYonu'], ['gunes', 'hiz'],
  ]
  it('her alanın açıklaması var, Excel geçmiyor', () => {
    for (const [m, k] of alanlar) {
      const t = modulAlanAciklamasi(m, k)
      expect(t, `${m}:${k}`).toBeTruthy()
      expect(t!, `${m}:${k}`).not.toMatch(/excel/i)
    }
  })
  it('haritada karşılığı olmayan anahtar yok', () => {
    const var_ = new Set(alanlar.map(([m, k]) => `${m}:${k}`))
    expect(Object.keys(MODUL_ALAN_ACIKLAMALARI).filter((k) => !var_.has(k))).toEqual([])
  })
})
