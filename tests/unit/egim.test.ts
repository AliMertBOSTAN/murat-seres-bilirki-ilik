import { describe, it, expect } from 'vitest'
import { aracaGore, azimut, duzlem, egimCumlesi, egimHesapla, egimNotu, EGIM_KARTI, karoXY, kotOku, ornekle, terrariumKot, yolAdaylari, yolKesimi, yonAdi, yonKesimi, type Nokta, type YolParcasi } from '@/engine/egim'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { normalizeCase } from '@/model/case'
import { kartSatirlari } from '@/lib/raporModeli'

const K = { lat: 39.9, lon: 32.8 }
const yol = (ad: string, hat: Nokta[], ek: Partial<YolParcasi> = {}): YolParcasi => ({ ad, sinif: 'primary', hat, ...ek })
/** Kotu düzlemdeki konuma göre veren arazi */
const hesap = (yollar: YolParcasi[], kot: (p: Nokta) => number, secilen = yolAdaylari(yollar)[0].parca) => { const k = yolKesimi(yollar, secilen); return egimHesapla(K, k, ornekle(k.noktalar).map((o) => ({ s: o.s, kot: kot(o.nokta) }))) }

describe('Koordinattan yaklaşık eğim', () => {
  it('bilinen eğimli arazide doğru yüzde ve yön', () => {
    const e = hesap([yol('A', [[-400, 10], [400, 10]])], ([x]) => 1000 + 0.05 * x)
    expect(e).toMatchObject({ yuzde: 5, yon: 90, uzunluk: 300, yol: 'A', yontem: 'yol', uyarilar: [] })
    expect(egimCumlesi(e)).toBe('yaklaşık %5 — doğu yönünde gidişte çıkış, batı yönünde gidişte iniş')
    // Hat ters çizilmişse işaret ve yön birlikte döner: cümle aynı kalır
    expect(egimCumlesi(hesap([yol('A', [[400, 10], [-400, 10]])], ([x]) => 1000 + 0.05 * x))).toBe(egimCumlesi(e))
    // Arazi yola dik eğimliyse boyuna eğim yok
    const d = hesap([yol('A', [[-400, 0], [400, 0]])], ([, y]) => 1000 + 0.2 * y)
    expect(d.yuzde).toBe(0); expect(egimCumlesi(d)).toContain('belirgin bir boyuna eğim görünmüyor')
  })
  it('virajlı yolda mesafe yol boyunca ölçülür', () => {
    // L biçimli yol: 150 m doğu, 150 m kuzey; kot yol boyunca %4 artar
    const e = hesap([yol('V', [[-300, 0], [0, 0], [0, 300]])], ([x, y]) => 500 + 0.04 * (x + y))
    expect(e.uzunluk).toBe(300); expect(e.yuzde).toBe(4)
  })
  it('parçalı yol birleşir; kavşakta yan yola sapmaz; aday listesi yakından uzağa ve tekrarsız', () => {
    const ys = [yol('A', [[-60, 0], [40, 0]]), yol('A', [[40, 0], [400, 5]]), yol('A', [[-400, 0], [-60, 0]]), yol('Yan', [[40, 0], [40, 300]]), yol('Uzak', [[-100, 500], [100, 500]])]
    const k = yolKesimi(ys, yolAdaylari(ys)[0].parca)
    expect(Math.max(...k.noktalar.map((p) => p[1]))).toBeLessThan(6)
    expect(k.noktalar[0][0]).toBeCloseTo(-150, 0); expect(k.noktalar.at(-1)![0]).toBeGreaterThan(149)
    expect(yolAdaylari(ys).map((a) => a.ad)).toEqual(['A', 'Yan'])
    const servis = (y: number) => yolAdaylari([yol('', [[-100, y], [100, y]], { sinif: 'service' }), yol('Bulvar', [[-100, -45], [100, -45]])])[0].ad
    expect(servis(24)).toBe('Bulvar'); expect(servis(3)).toBe('Servis yolu')
  })
  it('köprü / tünel kesimin içindeyse, kısa kesimde, düzensiz kotta ve aşırı eğimde uyarır', () => {
    const duz = (p: Nokta) => 100 + p[0] * 0.01
    expect(hesap([yol('A', [[-400, 0], [50, 0]]), yol('A', [[50, 0], [90, 0]], { yapi: 'kopru' }), yol('A', [[90, 0], [400, 0]])], duz).uyarilar.join()).toContain('köprü / viyadük')
    expect(hesap([yol('A', [[-400, 0], [200, 0]]), yol('A', [[200, 0], [400, 0]], { yapi: 'kopru' })], duz).uyarilar).toEqual([])
    expect(hesap([yol('A', [[-400, 0], [400, 0]], { yapi: 'tunel' })], duz).uyarilar.join()).toContain('tünel')
    expect(hesap([yol('A', [[-50, 0], [50, 0]])], duz).uyarilar.join()).toContain('Kesim kısa')
    expect(hesap([yol('A', [[-400, 0], [400, 0]])], ([x]) => 100 + Math.abs(x) * 0.1).uyarilar.join()).toContain('düzgün değişmiyor')
    expect(hesap([yol('A', [[-400, 0], [400, 0]])], ([x]) => 100 + x * 0.2).uyarilar.join()).toContain('olağandışı')
  })
  it('yön yedeği: 60 derecede 300 m düz kesim', () => {
    const k = yonKesimi(60); expect(azimut(k.noktalar[0], k.noktalar[2])).toBeCloseTo(60, 6)
    expect(egimHesapla(K, k, ornekle(k.noktalar).map((o) => ({ s: o.s, kot: o.s * 0.03 })))).toMatchObject({ yuzde: 3, yon: 60, yontem: 'yon' })
    expect([0, 44, 90, 200, 359].map(yonAdi)).toEqual(['kuzey', 'kuzeydoğu', 'doğu', 'güney', 'kuzey'])
  })
  it('aracın seyir yönüne göre çıkış / iniş; dik yönde söylenmez', () => {
    const e = hesap([yol('A', [[-400, 0], [400, 0]])], ([x]) => x * 0.05)
    expect([80, 280, 0, undefined].map((y) => aracaGore(e, y))).toEqual(['çıkış', 'iniş', null, null])
  })
  it('karo: Terrarium kotu ve ara değer', () => {
    expect(terrariumKot(131, 132, 128)).toBe(900.5)
    const [tx] = karoXY(K, 13), kot = (x: number) => x * 0.5
    expect(kotOku(K, 13, kot)).toBeCloseTo((tx * 256 - 0.5) * 0.5, 4)
    expect(kotOku(K, 13, () => undefined)).toBeUndefined()
    const [x, y] = duzlem(K).xy(K.lon + 0.001, K.lat + 0.001), g = duzlem(K).konum([x, y]); expect(g.lat).toBeCloseTo(K.lat + 0.001, 9); expect(g.lon).toBeCloseTo(K.lon + 0.001, 9)
  })
  it('rapora yalnız işaretlenince, açıklamasıyla girer; koordinat değişince girmez; seçimleri değiştirmez', () => {
    const e = hesap([yol('Atatürk Bulvarı', [[-400, 0], [400, 0]])], ([x]) => 900 + x * 0.05)
    const dosya = (ek: object, konum = K) => normalizeCase({ kazaYeri: { konum, egimTahmini: { ...e, ...ek } } } as never)
    const kart = (c: ReturnType<typeof dosya>) => evaluateAll(c, S).get(keyOf(EGIM_KARTI, null))!
    const satir = (c: ReturnType<typeof dosya>) => kartSatirlari(kart(c)).find(([l]) => l === 'Yaklaşık eğim (not)')?.[1]
    expect(satir(dosya({}))).toBeUndefined()
    expect(satir(dosya({ rapora: true }, { lat: 40, lon: 33 }))).toBeUndefined()
    const m = satir(dosya({ rapora: true }))!
    for (const x of ['Yaklaşık %5', '“Atatürk Bulvarı” hattı', 'doğal arazinin yaklaşık eğimidir', 'Köprü, viyadük, tünel', 'yerinde ölçüm değildir']) expect(m).toContain(x)
    expect(kart(dosya({ rapora: true })).result.durum).toBe(kart(normalizeCase({})).result.durum)
    expect(egimNotu(normalizeCase({}))).toBe('')
  })
})
