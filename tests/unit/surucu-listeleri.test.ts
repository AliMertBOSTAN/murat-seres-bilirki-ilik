import { describe, expect, it } from 'vitest'
import { belgeDurumuEsle, normalizeCase, SURUCU_BELGE_DURUMU } from '@/model/case'
import { INPUT_FIELDS, listItems } from '@/content'

const alan = (path: string) => (INPUT_FIELDS.grs1 as { path: string; listId: string | null }[]).find((f) => f.path === path)!

describe('sürücü belgesi durumu ve cinsiyet listeleri', () => {
  it('belge durumu adlandırılmış listeye bağlı; seçenekler ürün sahibinin listesi; yönetici listesi uygulanır', () => {
    expect(alan('suruculer[].belgeDurumu').listId).toBe('surucu-belge-durumu')
    expect(listItems('surucu-belge-durumu')).toEqual(SURUCU_BELGE_DURUMU)
    expect(listItems('surucu-belge-durumu', { 'surucu-belge-durumu': ['A', 'B'] })).toEqual(['A', 'B'])
  })
  it('cinsiyet alanları (sürücü, yaya) mevcut cinsiyet listesine bağlı', () => {
    expect(alan('suruculer[].cinsiyet').listId).toBe('grs-1-i137-m137')
    expect(alan('yayalar[].cinsiyet').listId).toBe('grs-1-i137-m137')
    expect(listItems('grs-1-i137-m137')).toEqual(expect.arrayContaining(['ERKEK', 'KADIN']))
  })
  it('eski serbest belge durumu değerleri en yakın seçeneğe çevrilir', () => {
    expect(belgeDurumuEsle('1. Yeterli Belge')).toBe('Belgesi var')
    expect(belgeDurumuEsle('Var — B sınıfı')).toBe('Belgesi var')
    expect(belgeDurumuEsle('Belge yetersiz (sınıfı uymuyor)')).toBe('Belge yetersiz')
    expect(belgeDurumuEsle('ehliyetsiz')).toBe('Belgesi yok')
    expect(belgeDurumuEsle('geçici olarak alınmış')).toBe('Geçici alımda')
    expect(belgeDurumuEsle('Daimi iptal')).toBe('Daimi iptal')
    expect(belgeDurumuEsle('tespit edilemedi')).toBe('Belirsiz')
    expect(belgeDurumuEsle('xyz')).toBe('xyz')
    const c = normalizeCase({ suruculer: [{ belgeDurumu: '2. Yeterli Belge' }] } as never)
    expect((c.suruculer[0] as Record<string, unknown>).belgeDurumu).toBe('Belgesi var')
  })
})
