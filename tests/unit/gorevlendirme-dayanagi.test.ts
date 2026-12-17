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

describe('1.8 Kaza yeri yerleşimi seçenekleri', () => {
  it('iki seçenek: Meskûn mahal içi / dışı; eski serbest metin dönüştürülür', async () => {
    const { INPUT_FIELDS } = await import('../../src/content')
    const f = (INPUT_FIELDS as unknown as { legacy: { path: string; localOptions: string[] | null }[] }).legacy.find((x) => x.path === 'kazaYeri.yerlesim')!
    expect(f.localOptions).toEqual(['Meskûn mahal içi', 'Meskûn mahal dışı'])
    const n = (v: string) => normalizeCase({ kazaYeri: { yerlesim: v } } as never).kazaYeri.yerlesim
    expect(n('MESKUN MAHAL')).toBe('Meskûn mahal içi')
    expect(n('MEKUN MAHAL')).toBe('Meskûn mahal içi') // Excel örneğindeki yazım
    expect(n('MESKUN MAHAL DIŞI')).toBe('Meskûn mahal dışı')
    expect(n('meskûn mahal dışında')).toBe('Meskûn mahal dışı')
    expect(n('Meskûn mahal içi')).toBe('Meskûn mahal içi')
    expect(n('Köy yolu')).toBe('Köy yolu')
  })
})
