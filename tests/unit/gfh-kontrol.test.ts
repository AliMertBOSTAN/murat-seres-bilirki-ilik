/** Hız Kontrol Tablosu: yolun azami hızına göre marj; görüş marjı değişmez */
import { describe, expect, it } from 'vitest'
import { kontrolSatiri, kontrolSatirlari } from '@/modules/gorus-fren-hiz/compute'

const p = { mu: 0.6, tepkiSuresi: 1.5, gorusMesafesi: 50 }
describe('kontrol tablosu — azami hız', () => {
  it('sınırda 0, altında artı, üstünde eksi; görüş marjı aynı kalır', () => {
    const { azami, satirlar } = kontrolSatirlari([30, 50, 70], p, '50')
    expect(azami!.hiz).toBe(50); expect(satirlar.map((r) => [r.hiz, r.azamiMi, Math.sign(r.azamiMarj!)])).toEqual([[30, false, 1], [50, true, 0], [70, false, -1]])
    expect(satirlar[2].azamiMarj).toBeCloseTo(kontrolSatiri(50, p).durmaMesafesi - kontrolSatiri(70, p).durmaMesafesi)
    expect(satirlar.map((r) => r.marj)).toEqual([30, 50, 70].map((h) => kontrolSatiri(h, p).marj))
  })
  it('azami hız listede yoksa sırasına eklenir; boş ya da geçersizse tablo eskisi gibidir', () => {
    expect(kontrolSatirlari([30, 50, 70], p, 82).satirlar.map((r) => r.hiz)).toEqual([30, 50, 70, 82]); expect(kontrolSatirlari([80, 90], p, 82).satirlar[1].azamiMi).toBe(true)
    const t = kontrolSatirlari([30, 50, 70], p, 82, '65').satirlar
    expect(t.map((r) => [r.hiz, r.azamiMi, r.tavsiyeMi])).toEqual([[30, false, false], [50, false, false], [65, false, true], [70, false, false], [82, true, false]])
    const ayni = kontrolSatirlari([30, 50], p, 82, 82).satirlar; expect(ayni).toHaveLength(3); expect(ayni[2]).toMatchObject({ azamiMi: true, tavsiyeMi: true })
    // Azami hız olmadan da işaretlenir, marj sütunu çıkmaz
    expect(kontrolSatirlari([30, 50], p, '', 50).satirlar[1]).toMatchObject({ tavsiyeMi: true, azamiMarj: undefined })
    for (const x of [undefined, '', 0, 'yok']) { const r = kontrolSatirlari([30, 50], p, x); expect(r.azami).toBeUndefined(); expect(r.satirlar.map((s) => [s.hiz, s.azamiMarj])).toEqual([[30, undefined], [50, undefined]]) }
  })
})
