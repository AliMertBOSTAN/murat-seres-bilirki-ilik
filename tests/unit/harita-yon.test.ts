import { describe, expect, it } from 'vitest'
import { okUzakliklari, yonAdi } from '@/engine/konum'

describe('haritada araç seyir yönü', () => {
  it('derecenin yön adı; 360 aşımı ve eksi değer', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315, 360, 350, -90, 22, 23].map(yonAdi)).toEqual(['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı', 'Kuzey', 'Kuzey', 'Batı', 'Kuzey', 'Kuzeydoğu'])
  })
  it('yakın yöndeki araçların okları farklı uzaklıkta, ayrı yöndekiler aynı uzaklıkta', () => {
    expect(okUzakliklari([90, 270, undefined])).toEqual([120, 120, 120])
    expect(okUzakliklari([355, 5, 180, 0])).toEqual([120, 190, 120, 260])
  })
})
