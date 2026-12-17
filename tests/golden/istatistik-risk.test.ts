/** İstatistik ve Risk modülü — altın testler (docs/moduller/istatistik-risk-literatur.md §4.1, G1–G4). */
import { describe, expect, it } from 'vitest'
import { IR_VARSAYILAN, mergeIrAyar, type IstatistikRiskAyar } from '@/modules/istatistik-risk/ayar'
import { donemYili, irHesapla, poissonUstKuyruk, siklikEtiketi, type IrGirdi } from '@/modules/istatistik-risk/compute'

const g0: IrGirdi = {
  yogt: 21848, yogtKaynagi: 'KGM trafik sayımı, kesim 400-19.1', kesimKey: '400-19.1', kesimUzunlukKm: 7, agirTasitPct: 14, sayimTuru: 'OTSS3',
  L: 1, Y: 3, donem: 'Son 3 yıllık', sure: '3 yıl', nF: 2, nI: 10, nP: 20, kazaKaynagi: 'EGM / JGK yazısı',
  buKazaDahil: false, buKazaSiddet: 5, buKazaSiddetKaynagi: 'kisiler', ebKullan: false, yolSinifi: 'Devlet yolu',
  tarih: '2025-08-10', gunDurumu: 'Gece – yapay aydınlatma yok', azamiHiz: 90, v85: [{ sinif: 1, v85: 105 }, { sinif: 5, v85: 85 }],
  il: { ad: 'Adana', nufus: 2270298, oy: 6059 }, tr: { nufus: 85372377, oy: 235071 },
}

describe('G1 — KGM kesimi 400-19.1, L = 1 km, Y = 3 yıl, 2 ölümlü + 10 yaralanmalı (k = 1,645)', () => {
  const r = irHesapla(g0, IR_VARSAYILAN)
  it('etkilenim ve kaza oranı', () => {
    expect(r.etkilenim!.E).toBe(23923560)
    expect(r.etkilenim!.m).toBeCloseTo(23.92356, 6)
    expect(r.oran!.R).toBeCloseTo(50.1598, 3)
    expect(r.oran!.endeks).toBeCloseTo(1.5486, 3)
  })
  it('KGM Oran–Kalite–Kontrol kritik değerleri (süreklilik "−")', () => {
    expect(r.rqc!.Rc).toBeCloseTo(49.4407, 3)
    expect(r.rqc!.oranAsildi).toBe(true)
    expect(r.rqc!.Fbar).toBeCloseTo(0.80847, 4)
    expect(r.rqc!.Ac).toBeCloseTo(4.4873, 3)
    expect(r.rqc!.Qbar).toBeCloseTo(3.28444, 4)
    expect(r.rqc!.Qj).toBe(4)
    expect(r.rqc!.Qc).toBeCloseTo(3.84824, 4)
    expect(r.rqc!.qcYontem).toBe('uyarlama')
    expect(r.rqc!.ucuBirden).toBe(true)
  })
  it('Poisson: λ = 7,749, P(N ≥ 12) = 0,0947 → %5 düzeyinde anlamlı değil', () => {
    expect(r.poisson!.lambda).toBeCloseTo(7.74884, 4)
    expect(r.poisson!.p).toBeCloseTo(0.094651, 5)
    expect(r.poisson!.anlamli).toBe(false)
  })
  it('EPDO = 68 (22,67 / yıl)', () => {
    expect(r.epdo!.toplam).toBe(68)
    expect(r.epdo!.yillik).toBeCloseTo(22.6667, 3)
  })
  it('T kaynağı: gözlenen n / Y (EB kapalı) → T = 0,25 yıl, 3 Aylık; matris 4 × 5 = 20 Çok yüksek', () => {
    expect(r.siklik!.kaynak).toBe('gozlem')
    expect(r.siklik!.T).toBeCloseTo(0.25, 10)
    expect(r.siklik!.etiket).toBe('3 Aylık')
    expect(r.matris).toMatchObject({ olasilik: 4, siddet: 5, puan: 20, bant: 'Çok yüksek' })
  })
  it('T kaynağı: ampirik Bayes N_EB / Y (EB açık) → w = 0,2536, N_EB = 10,92, T = 0,2747, 6 Aylık', () => {
    const e = irHesapla({ ...g0, ebKullan: true }, IR_VARSAYILAN)
    expect(e.eb!.kod).toBeCloseTo(0.379805, 5)
    expect(e.eb!.w).toBeCloseTo(0.253611, 5)
    expect(e.eb!.N).toBeCloseTo(10.92186, 4)
    expect(e.siklik!.kaynak).toBe('eb')
    expect(e.siklik!.T).toBeCloseTo(0.274678, 5)
    expect(e.siklik!.etiket).toBe('6 Aylık')
  })
  it('zaman, gün ışığı, hız ve il bağlamı', () => {
    expect(r.zaman.ay).toMatchObject({ ad: 'Ağustos', pay: 11.4 }); expect(r.zaman.ay!.endeks).toBeCloseTo(1.368, 3)
    expect(r.zaman.gun).toMatchObject({ ad: 'Pazar', pay: 15.55 }); expect(r.zaman.gun!.endeks).toBeCloseTo(1.0885, 4)
    expect(r.zaman.gunIsigi!.ad).toBe('Gece'); expect(r.zaman.gunIsigi!.oluOran).toBeCloseTo(0.067564, 5); expect(r.zaman.gunIsigi!.gunduzOluOran).toBeCloseTo(0.050536, 5)
    expect(r.hiz).toEqual({ v85: 105, sinif: 1, azami: 90, fark: 15 })
    expect(r.il!.deger).toBeCloseTo(266.881, 2); expect(r.il!.tr).toBeCloseTo(275.348, 2); expect(r.il!.endeks).toBeCloseTo(0.96925, 4)
  })
  it('k = 1,282 (SweRoad önerisi): R_c = 45,22, A_c = 3,922', () => {
    const r2 = irHesapla(g0, { ...IR_VARSAYILAN, k: 1.282, alfa: 0.1 })
    expect(r2.rqc!.Rc).toBeCloseTo(45.217, 2)
    expect(r2.rqc!.Ac).toBeCloseTo(3.92197, 4)
  })
  it('incelenen kaza anahtarla dahil edilir (varsayılan dahil değil)', () => {
    expect(r.sayilar).toMatchObject({ nF: 2, nI: 10, n: 12, buKazaEklendi: false })
    expect(irHesapla({ ...g0, buKazaDahil: true }, IR_VARSAYILAN).sayilar).toMatchObject({ nF: 3, n: 13, buKazaEklendi: true })
  })
})

describe('G2 — SweRoad/KGM Black Spot Manual 2001 belge örnekleri (§2.13)', () => {
  // r̄ = 2,0 kaza / 10⁶ taşıt-km (= 200 / 10⁸), k = 1,282; F̄ = 3,17 kaza/km; Q̄ = 7,0 (p = 2/3 ile 9:3), σ̂ = 6,4
  const ayar: IstatistikRiskAyar = { ...IR_VARSAYILAN, referansOranlar: [{ yolSinifi: 'Yol 100', oran: 200, olu: 0, yil: 1999, kaynak: 'SweRoad' }], k: 1.282, alfa: 0.1, agOYKaza: 3, agOlumluKaza: 2, agUzunlukKm: 3 / 3.17, sigmaQ: 6.4 }
  const g = (m: number): IrGirdi => ({ ...g0, yogt: m * 1e6 / 365, L: 1, Y: 1 })
  it('R_c: m = 1 → 3,3; m = 2 → 3,0 (10⁶ taşıt-km başına)', () => {
    expect(irHesapla(g(1), ayar).rqc!.Rc / 100).toBeCloseTo(3.31302, 4)
    expect(irHesapla(g(2), ayar).rqc!.Rc / 100).toBeCloseTo(3.032, 4)
  })
  it('A_c = 3,17 + 1,282·√3,17 − 0,5 = 4,95', () => expect(irHesapla(g(1), ayar).rqc!.Ac).toBeCloseTo(4.95254, 4))
  it('Q_c = 7,0 + 1,282 × 6,4 − 0,5 = 14,7 (özgün σ̂ ile)', () => {
    const r = irHesapla(g(1), ayar).rqc!
    expect(r.Qbar).toBeCloseTo(7, 10)
    expect(r.Qc).toBeCloseTo(14.7048, 4)
    expect(r.qcYontem).toBe('sweroad')
  })
  it('KGM formu (süreklilik "+") seçilebilir', () => expect(irHesapla(g(1), { ...ayar, sureklilikIsareti: '+' }).rqc!.Rc / 100).toBeCloseTo(4.31302, 4))
})

describe('G3 — kesim kaza sayısı yok: yalnız referans beklenti, hiçbir şey uydurulmaz', () => {
  const r = irHesapla({ ...g0, nF: null, nI: null, nP: null }, IR_VARSAYILAN)
  it('oran / kritik değer / Poisson P "veri yok"', () => {
    expect(r.oran).toBeNull(); expect(r.rqc).toBeNull(); expect(r.epdo).toBeNull(); expect(r.sayilar).toBeNull()
    expect(r.poisson!.p).toBeNull()
  })
  it('T kaynağı: referans λ = R̄ × YOGT × 365 × L / 10⁸ → 2,583/yıl, T = 0,387 yıl, 6 Aylık', () => {
    expect(r.siklik!.kaynak).toBe('referans')
    expect(r.siklik!.lambdaY).toBeCloseTo(2.582947, 5)
    expect(r.siklik!.T).toBeCloseTo(0.387155, 5)
    expect(r.siklik!.etiket).toBe('6 Aylık')
  })
})

describe('G4 — kenar durumları', () => {
  it('YOGT yok: etkilenim ve oran yok, uyarı var', () => {
    const r = irHesapla({ ...g0, yogt: null }, IR_VARSAYILAN)
    expect(r.etkilenim).toBeNull(); expect(r.oran).toBeNull(); expect(r.poisson).toBeNull()
    expect(r.uyarilar.join(' ')).toMatch(/YOGT yok/)
    expect(r.siklik!.kaynak).toBe('gozlem') // gözlenen sayıdan T hâlâ hesaplanır
  })
  it('n = 0: R = 0, P(N ≥ 0) = 1, Q_j yok, T sonsuz → seyrek', () => {
    const r = irHesapla({ ...g0, nF: 0, nI: 0 }, IR_VARSAYILAN)
    expect(r.oran!.R).toBe(0); expect(r.poisson!.p).toBe(1); expect(r.rqc!.Qj).toBeNull(); expect(r.rqc!.siddetAsildi).toBeNull()
    expect(r.siklik!.T).toBe(Infinity); expect(r.siklik!.etiket).toBe('10 yıldan seyrek'); expect(r.matris!.olasilik).toBe(1)
  })
  it('Poisson kuyruğu ve sıklık etiketi sınırları', () => {
    expect(poissonUstKuyruk(1, 2)).toBeCloseTo(1 - Math.exp(-2), 12)
    expect(poissonUstKuyruk(3, 0)).toBe(0)
    expect(poissonUstKuyruk(2000, 1500)).toBeGreaterThanOrEqual(0)
    expect(siklikEtiketi(1 / 365, IR_VARSAYILAN)).toBe('Günlük')
    expect(siklikEtiketi(1, IR_VARSAYILAN)).toBe('1 Yıllık')
    expect(siklikEtiketi(1.0001, IR_VARSAYILAN)).toBe('5 Yıllık')
  })
  it('Q_c kapatılabilir; dönem uzunluğu tarihten', () => {
    expect(irHesapla(g0, { ...IR_VARSAYILAN, qcKullan: false }).rqc).toMatchObject({ Qc: null, qcYontem: 'kapali', ucuBirden: false })
    expect(donemYili('2022-01-01', '2024-12-31')).toBe(3)
    expect(donemYili('2024-12-31', '2022-01-01')).toBeNull()
  })
  it('mergeIrAyar: eksik alanlar varsayılandan, metin düzenlemesi korunur', () => {
    const m = mergeIrAyar({ k: 1.282, metinler: { baslik: 'X' } as never })
    expect(m.k).toBe(1.282); expect(m.metinler.baslik).toBe('X'); expect(m.metinler.sinirlama).toBe(IR_VARSAYILAN.metinler.sinirlama)
    expect(m.zaman.ay).toHaveLength(12)
  })
})
