import { describe, it, expect } from 'vitest'
import { FACTOR_BY_ID, listItems } from '@/content'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { normalizeCase } from '@/model/case'
import { kartSatirlari } from '@/lib/raporModeli'
import { KART_ST02_BASLIK, kartSatirlari as sablonSatirlari } from '@/lib/veriSablonu'

describe('9. İlgili mühendislik alanı', () => {
  const id = 'yol-elemanlari.yolun-tipi'
  const c = normalizeCase({ factorEntries: [{ factorId: id, entityIndex: null, st02: { uzmanlik: ['İnşaat Mühendisliği', 'Adli Tıp'] } }] })
  it('sekiz alan, her biri kapsamıyla', () => {
    const l = listItems('uzmanlik-alani')
    expect(l).toHaveLength(8)
    for (const x of l) expect(x).toMatch(/^[^:]+ Mühendisliği: .{20,}\.$/)
  })
  it('seçilenler Word / UYAP satırına ve veri şablonuna girer; seçim yoksa satır yok; durum etkilenmez', () => {
    const k = evaluateAll(c, DEFAULT_SETTINGS).get(`${id}#0`)!, bos = evaluateAll(normalizeCase({}), DEFAULT_SETTINGS).get(`${id}#0`)!
    expect(kartSatirlari(k)).toContainEqual(['9. İlgili mühendislik alanı', 'İnşaat Mühendisliği, Adli Tıp'])
    expect(kartSatirlari(bos).map(([l]) => l)).not.toContain('9. İlgili mühendislik alanı')
    expect(k.result.durum).toBe(bos.result.durum)
    const r = sablonSatirlari(c, [FACTOR_BY_ID.get(id)!]).st02[0]
    expect(r).toHaveLength(KART_ST02_BASLIK.length)
    expect(r[KART_ST02_BASLIK.indexOf('İlgili Mühendislik Alanı')]).toBe('İnşaat Mühendisliği ; Adli Tıp')
  })
})
