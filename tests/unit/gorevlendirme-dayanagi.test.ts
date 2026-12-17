import { describe, it, expect } from 'vitest'
import { listItems } from '../../src/content'
import { normalizeCase } from '../../src/model/case'

/** Ürün sahibi kararı (17.12.2026): "Vekil talebi" yerine "Mahkeme talebi", "Ara karar" yerine "Mahkeme ara kararı". */
describe('Görevlendirme / talep dayanağı seçenekleri', () => {
  it.each(['gorevlendirme-dayanagi', 'tanim-c90-c96'])('%s: yeni seçenekler var, eskiler yok, sıra korunur', (id) => {
    expect(listItems(id)).toEqual(['Mahkeme ara kararı', 'Savcılık görevlendirmesi', 'Taraf talebi', 'Mahkeme talebi', 'Kurumsal talep', 'Tespit edilemedi'])
  })
  it('eski dosyadaki "Ara karar" açılınca "Mahkeme ara kararı" olur; "Vekil talebi" olduğu gibi kalır', () => {
    expect(normalizeCase({ gorevlendirme: { dayanak: 'Ara karar' } } as never).gorevlendirme.dayanak).toBe('Mahkeme ara kararı')
    expect(normalizeCase({ gorevlendirme: { dayanak: 'Vekil talebi' } } as never).gorevlendirme.dayanak).toBe('Vekil talebi')
    expect(normalizeCase({ gorevlendirme: { dayanak: 'Kurumsal talep' } } as never).gorevlendirme.dayanak).toBe('Kurumsal talep')
  })
})
