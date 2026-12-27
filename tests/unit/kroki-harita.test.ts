/** Krokiye haritadan yol getirme: kırpma, birleştirme, Veri Girişi eşlemesi, düzenlenebilir öğeler, kavşak çizimi */
import { describe, expect, it } from 'vitest'
import type { YolParcasi } from '@/engine/egim'
import { birlestir, haritaOgeleri, kirp, sadelestir, yolBilgisi } from '@/lib/kroki/harita'
import { krokiSvg, yolAgi } from '@/lib/kroki/cizim'
import { cizgiParcalari, dunyaya, dugumler, komsular, koseler, yerele } from '@/lib/kroki/yolAgi'
import { HARITA_NOTU, krokiNotlari, krokiOku, noktaEkle, noktaSil, noktaTasi, yeniOge, type Oge } from '@/lib/kroki/model'

const y = (ad: string, hat: [number, number][], ek: Partial<YolParcasi> = {}): YolParcasi => ({ ad, sinif: 'secondary', hat, ...ek })
const c = (yolCevre: object = {}, kazaYeri: object = {}) => ({ yolCevre, kazaYeri }) as never
const DOGU = y('Ana Cadde', [[-200, 0], [200, 0]])
const yollar = (o: Oge[]) => o.filter((x) => x.tur === 'hat')
const uclari = (o: Oge) => o.noktalar!.map((p) => dunyaya(o, p))

describe('harita hattı', () => {
  it('dikdörtgene kırpar; dışarı çıkıp giren hat iki parça olur', () => {
    expect(kirp([[-200, 0], [200, 0]], [-10, -5, 10, 5])).toEqual([[[-10, 0], [10, 0]]])
    expect(kirp([[-5, 0], [0, 20], [5, 0]], [-10, -5, 10, 5])).toHaveLength(2)
    expect(kirp([[-5, 9], [5, 9]], [-10, -5, 10, 5])).toEqual([])
  })
  it('gereksiz noktaları atar, kapalı halkayı bozmaz', () => {
    expect(sadelestir([[0, 0], [5, 0.1], [10, 0]])).toEqual([[0, 0], [10, 0]])
    const halka = Array.from({ length: 25 }, (_, i): [number, number] => [15 * Math.cos((i * Math.PI) / 12), 15 * Math.sin((i * Math.PI) / 12)])
    expect(sadelestir(halka).length).toBeGreaterThan(6)
  })
  it('aynı yolun parçaları birleşir; tek yönlü yol tersine çevrilmez, farklı adlar birleşmez', () => {
    expect(birlestir([y('A', [[0, 0], [50, 0]]), y('A', [[0, 0], [-50, 0]])])).toHaveLength(1)
    expect(birlestir([y('A', [[0, 0], [50, 0]], { tekYon: true }), y('A', [[0, 0], [-50, 0]], { tekYon: true })])).toHaveLength(2)
    expect(birlestir([y('A', [[0, 0], [50, 0]]), y('B', [[0, 0], [-50, 0]])])).toHaveLength(2)
  })
})

describe('Veri Girişi eşlemesi', () => {
  it('şerit, refüj, kaldırım, geçit, ışık ve levha okunur; belirsiz alan bir şey söylemez', () => {
    expect(yolBilgisi(c())).toEqual({})
    expect(yolBilgisi(c({ seritSayisi: 'Belirlenemedi', yolElemanlari: 'Yol elemanı bulunmuyor', gecitOzellikleri: 'Geçit bulunmuyor' }))).toEqual({})
    for (const [ad, n] of [['Tek şerit', 1], ['İki şerit', 2], ['Üç şerit', 3], ['Dört şerit', 4], ['Beş ve üzeri şerit', 5], ['Gidiş–geliş tek şeritli', 2], ['Gidiş–geliş çok şeritli', 4], ['Şerit birleşme alanı; Üç şerit', 3]] as const) expect(yolBilgisi(c({ seritSayisi: ad })).serit).toBe(n)
    expect(yolBilgisi(c({ platform: 'Taşıt yolu + orta refüj', yolElemanlari: 'Kaldırım / yaya yolu; Bordür', gecitOzellikleri: 'Sinyal kontrollü yaya geçidi', kavsak: 'Işıklı kontrollü kavşak', hizRejimi: 'Levhayla belirlenmiş özel hız sınırı' }, { azamiHiz: '50' }))).toEqual({ bolunmus: true, kaldirim: true, yayaGecidi: true, isik: true, hiz: '50' })
    expect(yolBilgisi(c({ kesitselDuzen: 'Karşı yönler fiziksel olarak ayrılmamış' })).bolunmus).toBe(false)
    // Levha bilgisi yoksa azami hız levha olarak çizilmez
    expect(yolBilgisi(c({ hizRejimi: 'Yerleşim yeri hız rejimi' }, { azamiHiz: '50' })).hiz).toBeUndefined()
  })
  it('bölünmüş yol: tek hat refüjlü, iki ayrı tek yönlü hat ise şerit ikiye bölünür', () => {
    const v = c({ seritSayisi: 'Dört şerit', yolunYapiOzelligi: 'Bölünmüş yol' })
    expect(yollar(haritaOgeleri([DOGU], v, 60)!.ogeler)[0]).toMatchObject({ serit: 4, refuj: true })
    const iki = yollar(haritaOgeleri([y('D', [[-90, 0], [90, 0]], { tekYon: true }), y('D', [[90, 10], [-90, 10]], { tekYon: true })], v, 60)!.ogeler)
    expect(iki.map((o) => [o.serit, !!o.refuj])).toEqual([[2, false], [2, false]])
  })
})

describe('krokiye gelen öğeler', () => {
  it('yalnız seçili alan genişliği kadar gelir', () => {
    for (const alan of [15, 30, 60]) {
      const [o] = yollar(haritaOgeleri([DOGU], c(), alan)!.ogeler), x = uclari(o).map((p) => p[0])
      expect(Math.max(...x) - Math.min(...x)).toBeCloseTo(alan + 16, 0)
    }
  })
  it('kuzey yukarıdadır; öğeler kayıttan değişmeden okunur ve harita işaretlidir', () => {
    const r = haritaOgeleri([y('K', [[0, 0], [0, 200]])], c({ seritSayisi: 'Üç şerit', yolElemanlari: 'Kaldırım / yaya yolu', gecitOzellikleri: 'Yaya geçidi' }), 60)!
    expect(Math.min(...uclari(yollar(r.ogeler)[0]).map((p) => p[1]))).toBeLessThan(-20)
    expect(yollar(r.ogeler)[0]).toMatchObject({ serit: 3, kaldirim: true, ad: 'K' })
    expect(r.ogeler.every((o) => o.harita)).toBe(true); expect(r.ogeler.map((o) => o.tur)).toEqual(expect.arrayContaining(['gecit', 'yazi', 'kuzey']))
    expect(krokiOku(JSON.parse(JSON.stringify({ kroki: { alan: 60, ogeler: r.ogeler } }))).ogeler).toEqual(JSON.parse(JSON.stringify(r.ogeler)))
    expect(haritaOgeleri([DOGU], c(), 60, true)!.ogeler.some((o) => o.tur === 'kuzey')).toBe(false)
  })
  it('koordinat yolun az dışındaysa yola ortalanır, uzaksa ortalanmaz; yol yoksa null', () => {
    const r = haritaOgeleri([y('A', [[-99, 12], [99, 12]])], c(), 15)!
    expect(uclari(yollar(r.ogeler)[0])[0][1]).toBeCloseTo(0, 1); expect(r.notlar.join()).toContain('12 m uzakta')
    expect(haritaOgeleri([y('A', [[-99, 40], [99, 40]])], c(), 15)).toBeNull(); expect(haritaOgeleri([], c(), 60)).toBeNull()
  })
  it('kaynak notu yalnız haritadan gelen yol varken yazılır', () => {
    const k = (ogeler: Oge[]) => krokiNotlari(krokiOku({ kroki: { alan: 60, ogeler } } as never))
    const r = haritaOgeleri([DOGU], c(), 60)!.ogeler
    expect(k(r)).toContain(HARITA_NOTU); expect(k(r.filter((o) => o.tur !== 'hat'))).not.toContain(HARITA_NOTU); expect(k([yeniOge('hat', 60, [])])).not.toContain(HARITA_NOTU)
  })
})

describe('noktalı yol', () => {
  it('nokta taşınır, eklenir, silinir; bozuk kayıt atılır', () => {
    const o = yeniOge('hat', 60, []), n = o.noktalar!.length
    expect(noktaTasi(o, 1, [1, 2]).noktalar![1]).toEqual([1, 2]); expect(noktaEkle(o, 1, [1, 2]).noktalar).toHaveLength(n + 1); expect(noktaSil(o, 1).noktalar).toHaveLength(n - 1)
    expect(noktaSil({ ...o, noktalar: [[0, 0], [1, 1]] }, 0).noktalar).toHaveLength(2)
    for (const noktalar of [undefined, 'x', [], [[0, 0]], [[0, 'a'], [NaN, 1], null]]) expect(krokiOku({ kroki: { ogeler: [{ tur: 'hat', x: 0, y: 0, noktalar }] } } as never).ogeler).toEqual([])
    const p = { x: 3, y: -4, aci: 37 }, q = yerele(p, dunyaya(p, [5, 6])); expect(q[0]).toBeCloseTo(5); expect(q[1]).toBeCloseTo(6)
  })
  it('kavşak: çizgi içeride kesilir, köşeler yuvarlanır; adı değişen kollarda da', () => {
    const o = (id: string, noktalar: [number, number][]): Oge => ({ ...yeniOge('hat', 60, []), id, noktalar })
    const cok = [o('a', [[-30, 0], [30, 0]]), o('b', [[0, -30], [0, 30]])], ag = yolAgi(cok)
    expect(dugumler(ag)).toEqual([[0, 0]]); expect(koseler(ag)).toHaveLength(4); expect(cizgiParcalari(cok[0], 0, komsular('a', ag))).toHaveLength(2)
    const dort = [o('a', [[-30, 0], [0, 0]]), o('b', [[0, 0], [30, 0]]), o('c', [[0, -30], [0, 0]]), o('d', [[0, 0], [0, 30]])], ag4 = yolAgi(dort)
    expect(koseler(ag4)).toHaveLength(4); expect(cizgiParcalari(dort[0], 0, komsular('a', ag4))[0].at(-1)![0]).toBeLessThan(-3)
    // T: düz yolun karşı kenar çizgisi sürer, kol tarafındaki kesilir
    const t = [o('a', [[-30, 0], [30, 0]]), o('b', [[0, 0], [0, 30]])], agT = yolAgi(t)
    expect(koseler(agT)).toHaveLength(2); expect(cizgiParcalari(t[0], -3.2, komsular('a', agT))).toHaveLength(1); expect(cizgiParcalari(t[0], 3.2, komsular('a', agT))).toHaveLength(2)
    expect(krokiSvg({ alan: 60, ogeler: cok })).not.toMatch(/NaN|undefined|Infinity/)
  })
})
