import { describe, it, expect } from 'vitest'
import { NORMATIF, hesaplaListe, hizBandi, normalizeVeri, effectiveListeler, type NormatifCevap } from '../../src/engine/normatif'

/** Trafik Kazası Bilirkişiliği 001.xlsb kayıtlı değerleri (SRNK, MTSKLT, PRKN, YLC 8, YYNK01, ÇVNK, İŞRNK). */
const L = (id: string) => NORMATIF.listeler.find((l) => l.id === id)!
const H = (keys: (string | number)[], c: NormatifCevap = 'Hayır') => Object.fromEntries(keys.map((k) => [String(k), c])) as Record<string, NormatifCevap>

describe('normatif listeleri', () => {
  it('15 liste, kapsamlar ve kusur değeri seçim listesi (Tanım!G28:G59)', () => {
    expect(NORMATIF.listeler.map((l) => l.id)).toEqual(['srnk-1', 'srnk-2', 'srnk-3', 'srnk-4', 'srnk-5', 'mtsklt-hareket', 'mtsklt-ekipman', 'prkn', 'ylc', 'yynk', 'cvnk-cop-konteyner', 'cvnk-elektrik-panosu', 'cvnk-ptt-panosu', 'isrnk-levha', 'isrnk-isaretleme'])
    expect(NORMATIF.kusurDegerleri).toHaveLength(32)
    expect(NORMATIF.kusurDegerleri[0]).toBe(0.8); expect(NORMATIF.kusurDegerleri.at(-1)).toBe(2.35)
    expect(hizBandi(90)).toBe(0); expect(hizBandi(51)).toBe(1); expect(hizBandi(30)).toBe(2)
  })
})

describe('Sürücü (SRNK)', () => {
  it('Otoyol seti, 50 km/s, KD=1: AS13=140, AS16=56, AS21=75, AS23=70, AS30=56; toplam Σ × (1+KD)', () => {
    const r = hesaplaListe(L('srnk-1'), { cevaplar: H([2, 5, 10, 12, 19]), kd: 1 }, 50)
    expect(r.puanlar).toEqual({ 2: 140, 5: 56, 10: 75, 12: 70, 19: 56 })
    // Excel AS47 = 1004 = 502 × 2; 105'i kural metni olmayan satır 43'teki "Hayır"dan (tutarsızlık NORMATIF-BOS-SATIR)
    expect(r.toplam).toBe((502 - 105) * 2)
  })
  it('sürüm 1 kaydı yeni biçime taşınır', () => {
    expect(normalizeVeri('surucu', { kuralSeti: 4, cevaplar: { 2: 'Hayır' }, kusurDegeri: 1.2 })).toEqual({ listeler: ['srnk-4'], kayit: { 'srnk-4': { cevaplar: { 2: 'Hayır' }, kd: 1.2, mutalaa: undefined } } })
  })
})

describe('Motosiklet (MTSKLT)', () => {
  it('hareketler: araç hızı 30, KD=1 → 100 + 70 + 70 + 105 + 70 = 415 (AC42)', () => {
    const r = hesaplaListe(L('mtsklt-hareket'), { cevaplar: H([13, 20, 23, 33, 34]), hiz: 30 }, 50)
    expect(r.puanlar).toEqual({ 13: 100, 20: 70, 23: 70, 33: 105, 34: 70 })
    expect(r.toplam).toBe(415)
  })
  it('koruyucu ekipman: Bot 49, Maske 25, Eldiven 49, Gözlük 49, Kask 225 → ortalama 79,4 (AS70)', () => {
    const r = hesaplaListe(L('mtsklt-ekipman'), { cevaplar: { ...H([64, 66, 67, 68, 69]), 65: 'Evet' }, hiz: 30 }, 50)
    expect(r.puanlar).toEqual({ 64: 49, 66: 25, 67: 49, 68: 49, 69: 225 })
    expect(r.toplam).toBeCloseTo(79.4)
  })
})

describe('Çevre koşulları (ÇVNK)', () => {
  it('çöp konteyneri: 220 + 100 + 70 + 56 + 70 = 516 (AC27)', () => {
    const r = hesaplaListe(L('cvnk-cop-konteyner'), { cevaplar: H([13, 14, 15, 18, 23]) }, 50)
    expect(r.puanlar[13]).toBe(220); expect(r.toplam).toBe(516)
  })
  it('PTT panosu: 8 işlem, 3 aykırı, 5 uyma (H98, N98, S98)', () => {
    const r = hesaplaListe(L('cvnk-ptt-panosu'), { cevaplar: { ...H([86, 89, 94]), ...H([84, 85, 87, 88, 90], 'Evet') } }, 50)
    expect([r.islem, r.aykiri, r.uyma]).toEqual([8, 3, 5])
    expect(r.toplam).toBe(70 + 56 + 70)
  })
})

describe('Trafik işaret levhası ve park (ölçekli)', () => {
  it('levha: seviye 5 × 6 = 30 (AS12), seviye 3 × 22 = 66 (AS19); tüm maddeler toplanır', () => {
    const sev = { 12: 5, 15: 5, 19: 3, 20: 3, 21: 3, 22: 3, 23: 3, 24: 3 }
    const r = hesaplaListe(L('isrnk-levha'), { cevaplar: H(Object.keys(sev)), seviyeler: sev }, 50)
    expect(r.puanlar[12]).toBe(30); expect(r.puanlar[19]).toBe(66)
    expect(r.toplam).toBe(426 + 30) // Excel AS25 AS12'yi dışarıda bırakır (NORMATIF-LEVHA-TOPLAM)
  })
  it('park: seviye × risk[bant] × levhanın kusuru (AM9=1,5)', () => {
    const r = hesaplaListe(L('prkn'), { cevaplar: H([12]), seviyeler: { 12: 4 }, hiz: 30 }, 50)
    expect(r.puanlar[12]).toBe(4 * 9); expect(r.toplam).toBe(36 * 1.5)
  })
})

describe('Yolcu ve yaya', () => {
  it('yolcu: "Evet" (yasak davranış yapıldı) → AM × AP; "Hayır" puansız ve uyma sayılır', () => {
    const r = hesaplaListe(L('ylc'), { cevaplar: { 60: 'Evet', 59: 'Hayır' } }, 50)
    expect(r.puanlar).toEqual({ 60: 23 * 21 }); expect([r.aykiri, r.uyma]).toEqual([1, 1])
  })
  it('yaya: toplam = KD × Σ kavşak + Σ çocuk (AS48), KD varsayılan 1,3', () => {
    const r = hesaplaListe(L('yynk'), { cevaplar: { 'kavsak.1': 'Hayır', 'kavsak.2': 'Evet', 'cocuk.1': 'Hayır' } }, 50)
    expect(r.kd).toBe(1.3); expect(r.toplam).toBeCloseTo(1.3 * 140 + 140)
  })
})

describe('yönetici düzenlemesi', () => {
  it('liste adı ve maddeler düzenlenebilir; diğer listeler paketten gelir', () => {
    const m = [...L('srnk-4').maddeler]; m[0] = { ...m[0], metin: 'Düzenlenmiş kural' }
    const eff = effectiveListeler({ 'srnk-4': { ad: 'Kavşak (düzenli)', maddeler: m } })
    expect(eff.find((l) => l.id === 'srnk-4')!.ad).toBe('Kavşak (düzenli)')
    expect(eff.find((l) => l.id === 'srnk-4')!.maddeler[0].metin).toBe('Düzenlenmiş kural')
    expect(eff.find((l) => l.id === 'srnk-1')).toBe(L('srnk-1'))
  })
})
