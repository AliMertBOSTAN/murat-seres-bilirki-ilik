import { describe, expect, it } from 'vitest'
import { SAMPLE_CASE } from '@/content'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { normalizeCase, type CaseData } from '@/model/case'
import { suretIcin } from '@/lib/veriTablolari'
import { bagla, benzerler, benzerMi, kurumAdlari, kurumAnahtari as k } from '@/modules/kurum-tespit/kimlik'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'

// Kuralların kendisi: katsayı 1, KD yok (varsayılanlar: kurum-olcek.test)
const S = { ...DEFAULT_SETTINGS, sorumluluk: { ...DEFAULT_SETTINGS.sorumluluk, tespitKatsayisi: 1, kurumKd: 0 } }

const T = { tur: 't-kavsak', kalemler: { 'tt-2': { durum: 'eksik', o: 4, s: 5 } } }, P = { tur: 'pano-elektrik', kalemler: { 'kr-01': { durum: 'hatali', o: 5, s: 3 } } }
const kur = (kac: object[], kurumlar: object[] = [], kuruluslar: object[] = [], sorumluluk: object = {}): CaseData => { const c = normalizeCase(structuredClone(SAMPLE_CASE) as never); c.modules = { 'kacinma-mutalaa': { kurumlar: kac }, kurumlar: { kayitlar: kurumlar }, kuruluslar: { kayitlar: kuruluslar }, sorumluluk } as never; return c }
const kurumlar = (c: CaseData) => { const r = sorumlulukHesapla(c, S); return [...r.taraflar, ...r.bekleyenler].filter((t) => t.tur === 'kurum') }

describe('aynı kurum tek taraf', () => {
  it('yazım farkı kendiliğinden aynı; farklı kurumlar karışmaz', () => {
    expect(new Set(['KAYSERİ BÜYÜK ŞEHİR', 'Kayseri Büyükşehir Belediyesi', 'T.C. Kayseri Büyükşehir Belediye Başkanlığı'].map(k)).size).toBe(1); expect(k('KGM')).toBe(k('Karayolları Genel Müdürlüğü'))
    expect(k('Ayaş Belediyesi')).not.toBe(k('Ankara Büyükşehir Belediyesi')); expect(k('TCDD')).toBe('TCDD')
    expect(benzerMi(k('Kayseri'), k('Kayseri Büyükşehir Belediyesi'))).toBe(true); expect(benzerMi(k('Karayolları 4. Bölge Müdürlüğü'), k('Karayolları 5. Bölge Müdürlüğü'))).toBe(false)
    expect(benzerMi(k('Ankara Büyükşehir Belediyesi'), k('Ankara İl Özel İdaresi'))).toBe(false); expect(benzerMi(k('Örnek Belediyesi'), k('Örnk Belediyesi'))).toBe(true)
  })
  it('kaçınma, Kurumlar ve Kuruluşlar’daki aynı kurum tek satır; puanlar bir kez', () => {
    const c = kur([{ kurum: 'KAYSERİ BÜYÜK ŞEHİR' }], [{ id: 'a', ad: 'Kayseri Büyükşehir Belediyesi', ...T }], [{ id: 'b', ad: 'kayseri büyükşehir', ...P }])
    expect(kurumlar(c)).toHaveLength(1); expect(kurumlar(c)[0]).toMatchObject({ key: 'kurum-0', S: 35, tespit: { ids: ['a', 'b'] } }); expect(kurumAdlari(c)).toHaveLength(1)
  })
  it('kaçınmaya iki kez yazılmış kurum: en yüksek puan, toplanmaz; girilen oran korunur', () => {
    const c = kur([{ kurum: 'X Belediyesi', temelKusur: 100 }, { tur: 'kurulus', kurum: 'x belediyesi', temelKusur: 300 }], [], [], { taraflar: { 'kurum-1': { oran: 30 } } })
    expect(kurumlar(c)).toHaveLength(1); expect(kurumlar(c)[0]).toMatchObject({ key: 'kurum-0', S: 300, sonOran: 30 }); expect(kurumlar(c)[0].uyarilar.join()).toContain('100')
  })
  it('benzer ad sorulur; birleştirince tek taraf, ayırınca iki; "farklı" denince sorulmaz', () => {
    const kac = [{ kurum: 'Kayseri', temelKusur: 50 }], t = [{ id: 'a', ad: 'Kayseri Büyükşehir Belediyesi', ...T }], c = kur(kac, t)
    expect(kurumlar(c)).toHaveLength(2); expect(benzerler(c)).toHaveLength(1)
    const ayniKurum = bagla({}, 'Kayseri', 'Kayseri Büyükşehir Belediyesi'), d = kur(kac, t, [], { ayniKurum })
    expect(kurumlar(d)).toHaveLength(1); expect(kurumlar(d)[0]).toMatchObject({ ad: 'Kayseri Büyükşehir Belediyesi', S: 50 }); expect(benzerler(d)).toEqual([])
    expect(benzerler(kur(kac, t, [], { farkliKurum: [[k('Kayseri'), k('Kayseri Büyükşehir Belediyesi')].sort().join('|')] }))).toEqual([])
    // Ters yönde bağlamak döngü kurmaz
    expect(kurumlar(kur(kac, t, [], { ayniKurum: bagla({ ayniKurum }, 'Kayseri Büyükşehir Belediyesi', 'Kayseri') }))).toMatchObject([{ ad: 'Kayseri' }])
  })
  it('adı yazılmamış kayıtlar birleşmez; önceden alınmış suret eski kuralla kalır', () => {
    expect(kurumlar(kur([{ temelKusur: 1 }, { temelKusur: 2 }]))).toHaveLength(2)
    const c = kur([{ kurum: 'X', temelKusur: 1 }, { kurum: 'x', temelKusur: 2 }]); expect(kurumlar(c)).toHaveLength(1); expect(kurumlar(suretIcin(c))).toHaveLength(2)
  })
})
