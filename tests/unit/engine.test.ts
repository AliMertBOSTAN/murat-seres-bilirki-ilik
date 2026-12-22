import { describe, it, expect } from 'vitest'
import ilIlce from '../../data/reference/il-ilce.json'
import bursa from '../../data/reference/mahalle/bursa.json'
import ilceNufus from '../../data/reference/ilce-nufus-2023.json'
import ilIstatistik from '../../data/reference/il-istatistik-2023.json'
import { resolveIlce } from '../../src/engine/yerlesim'
import { computeIstatistik } from '../../src/engine/istatistik'
import { PARTY_LABELS, ALL_FACTORS, STATUS_PROFILE_BY_ID, STATUS_PROFILES } from '../../src/content'
import { evaluateFactor } from '../../src/engine/factor'
import { decideStatus } from '../../src/engine/status'
import { buildGraph, validateGraph } from '../../src/engine/graph'
import { trUpper } from '../../src/engine/excel-compat'
import { normalizeCase } from '../../src/model/case'
import type { FactorEntry } from '../../src/engine/types'

describe('Bağımlı listeler (il → ilçe → mahalle/köy; güncel yerleşim verisi)', () => {
  it('Bursa → İnegöl → Cerrah Mahallesi', () => {
    const ilceler = (ilIlce.data as Record<string, string[]>)['Bursa']
    expect(ilceler).toContain('İnegöl')
    const names = (bursa.ilceler as Record<string, string[]>)[Object.keys(bursa.ilceler).find((k) => trUpper(k) === trUpper('İnegöl'))!]
    expect(names.length).toBeGreaterThan(100)
    expect(names).toContain('Cerrah Mahallesi')
    // Excel örneğindeki "CEBECİ" İnegöl listesinde yok (Tanım!AF listesi boş kaydedilmiş; değer elle yazılmış) — tutarsızlık #31
    expect(names.some((n) => trUpper(n).startsWith('CEBECİ'))).toBe(false)
  })
  it('81 il, 973 ilçe; adlar Türkçe büyük/küçük harfe göre düzeltilmiş', () => {
    expect(Object.keys(ilIlce.data).length).toBe(81)
    expect(Object.values(ilIlce.data as Record<string, string[]>).reduce((n, v) => n + v.length, 0)).toBe(973)
    expect(Object.keys(ilIlce.data)).toEqual(expect.arrayContaining(['Adıyaman', 'Afyonkarahisar', 'Iğdır', 'İstanbul', 'Şırnak', 'Kırıkkale']))
    expect((ilIlce.data as Record<string, string[]>)['Kırıkkale']).toContain('Bahşılı')
    expect((ilIlce.data as Record<string, string[]>)['Samsun']).toContain('19 Mayıs')
    expect(JSON.stringify(ilIlce.data)).not.toMatch(/i\u0307/)
  })
  it('her ilçenin Excel ilçe nüfusu tablosunda satırı var (il+ilçe eşlemesi)', () => {
    const rows = new Set((ilceNufus.data as { il: string; ilce: string }[]).map((r) => `${trUpper(r.il.trim())}|${trUpper(r.ilce.trim())}`))
    const missing = Object.entries(ilIlce.data as Record<string, string[]>).flatMap(([il, v]) => v.filter((ic) => !rows.has(`${trUpper(il)}|${trUpper(ic)}`)).map((ic) => `${il}/${ic}`))
    expect(missing).toEqual([])
  })
  it('eski Excel ilçe adları güncel ada çözümlenir', () => {
    const adana = (ilIlce.data as Record<string, string[]>)['Adana']
    const ankara = (ilIlce.data as Record<string, string[]>)['Ankara']
    expect(resolveIlce('Adıyaman', 'Gölbaşı / Adıyaman', (ilIlce.data as Record<string, string[]>)['Adıyaman'])).toBe('Gölbaşı')
    expect(resolveIlce('Adıyaman', 'Adıyaman Merkez', (ilIlce.data as Record<string, string[]>)['Adıyaman'])).toBe('Merkez')
    expect(resolveIlce('Ankara', '06 Gölbaşı', ankara)).toBe('Gölbaşı')
    expect(resolveIlce('Ankara', 'Kazan', ankara)).toBe('Kahramankazan')
    expect(resolveIlce('Ankara', 'AYAŞ ', ankara)).toBe('Ayaş')
    expect(resolveIlce('İstanbul', 'Eyüp', (ilIlce.data as Record<string, string[]>)['İstanbul'])).toBe('Eyüpsultan')
    expect(resolveIlce('Kırıkkale', 'Bahşili', (ilIlce.data as Record<string, string[]>)['Kırıkkale'])).toBe('Bahşılı')
    expect(resolveIlce('Samsun', '19 Mayıs', (ilIlce.data as Record<string, string[]>)['Samsun'])).toBe('19 Mayıs')
    expect(resolveIlce('Antalya', 'Antalya Merkez', (ilIlce.data as Record<string, string[]>)['Antalya'])).toBeUndefined() // 2012'de kaldırıldı
    expect(resolveIlce('Adana', 'Seyhan', adana)).toBe('Seyhan')
  })
  it('ilçe nüfusu: "Merkez" ilin kendi satırından, eski ad biçimi çözümlenerek', () => {
    const ref = { ilIstatistik: ilIstatistik.data as never, ilceNufus: ilceNufus.data as never, kgm: [], alRows: ilIstatistik.ilceKazaLookupAL as never }
    const c = { sabit1: 1, sabit2: 1, sabit3: 1, sabit4: 1, riskKatsayisi: 1, siklikTablosu: [], siklikEslemesi: {} }
    expect(computeIstatistik({ il: 'Bolu', ilce: 'Merkez' }, ref, c).ilceNufus).toBe((ilceNufus.data as { il: string; ilce: string; nufus2023: number }[]).find((r) => r.il === 'BOLU' && r.ilce === 'MERKEZ')!.nufus2023)
    expect(computeIstatistik({ il: 'Bolu', ilce: 'Bolu Merkez' }, ref, c).ilceNufus).toBe(computeIstatistik({ il: 'Bolu', ilce: 'Merkez' }, ref, c).ilceNufus)
    expect(computeIstatistik({ il: 'Ankara', ilce: 'Kazan' }, ref, c).ilceNufus).toBe(60804)
    expect(computeIstatistik({ il: 'Bursa', ilce: 'İnegöl' }, ref, c).ilceNufus).toBe(299203)
  })
})

describe('Taraf etiket setleri (Tanım!A64:D79)', () => {
  it('dört set, ilk etiketler', () => {
    const sets = (PARTY_LABELS as { sets: { id: string; labels: string[] }[] }).sets
    expect(sets.map((s) => s.id)).toEqual(['ceza', 'hukuk', 'savcilik', 'icra'])
    expect(sets[0].labels[0]).toBe('DOSYA NO'); expect(sets[0].labels[1]).toBe('MÜŞTEKİ/MAĞDUR'); expect(sets[0].labels[4]).toBe('SANIK')
    expect(sets[1].labels[1]).toBe('DAVACI'); expect(sets[2].labels[0]).toBe('SORUŞTURMA NO'); expect(sets[2].labels[3]).toBe('ŞÜPHELİ'); expect(sets[3].labels[1]).toBe('ALACAKLI')
  })
})

describe('Araç 2 doğru veriyi gösterir (tutarsızlık #1)', () => {
  it('4.2 Araç Cinsi, entityIndex 1', () => {
    const def = ALL_FACTORS.find((f) => f.id === 'arac.arac-cinsi')!
    const c = normalizeCase({ araclar: [{ cinsi: '1- Otomobil' }, { cinsi: '5) Kamyon' }], factorEntries: [] })
    const entry: FactorEntry = { factorId: def.id, entityIndex: 1, incelemeDurumu: 'Yok' }
    const r = evaluateFactor(def, entry, { caseData: c as unknown as Record<string, unknown>, profiles: STATUS_PROFILE_BY_ID })
    expect(r.valueText).toBe('5) Kamyon')
    expect(r.durum).toBe('ETKEN')
    expect(r.provenance[0].detail).toContain('araclar[1].cinsi')
  })
})

describe('Durum kural profilleri', () => {
  it('Excel varyantları ve tanımsız dallar', () => {
    const yol = STATUS_PROFILE_BY_ID.get('yol-cevre')!, arac = STATUS_PROFILE_BY_ID.get('arac')!, kisi = STATUS_PROFILE_BY_ID.get('kisi')!
    expect(decideStatus(yol, 'yetersiz').durum).toBe('İNCELENMELİ')
    expect(decideStatus(arac, 'Yetersiz').durum).toBe('ÖZEL İSTEMLİ')
    expect(decideStatus(kisi, 'Belirsiz').durum).toBe('İNCELENMELİ') // 22.12.2026 kararı
    // Araç profilindeki Excel yazım hatası ("İNCELEMELİ") düzeltildi; yöneticinin eski düzenlemesinde kalmışsa da
    expect(decideStatus(arac, 'Belirsiz').durum).toBe('İNCELENMELİ')
    expect(decideStatus({ ...arac, mapping: { ...arac.mapping, Belirsiz: 'İNCELEMELİ' } }, 'Belirsiz').durum).toBe('İNCELENMELİ')
    expect(decideStatus(kisi, 'Davranış').durum).toBe('ÖZEL İSTEMLİ')
    expect(decideStatus(yol, 'Yapıldı').defined).toBe(false)
    expect(decideStatus(arac, 'Davranış').defined).toBe(false)
    expect(decideStatus(yol, 'Davranış').durum).toBe('İNCELENMELİ')
    const merged = STATUS_PROFILES.find((p) => p.id === 'birlesik')!
    expect(decideStatus(merged, 'Yapıldı').durum).toBe('ETKEN DEĞİL')
  })
  it('birleşik profil geçersiz kılması', () => {
    const def = ALL_FACTORS.find((f) => f.id === 'arac.arac-cinsi')!
    const c = normalizeCase({ araclar: [{ cinsi: 'x' }] })
    const r = evaluateFactor(def, { factorId: def.id, entityIndex: 0, incelemeDurumu: 'Yetersiz' }, { caseData: c as unknown as Record<string, unknown>, profiles: STATUS_PROFILE_BY_ID, settings: { renderMode: 'excel', statusProfileOverride: 'birlesik', vlookupExactAlways: true } })
    expect(r.durum).toBe('İNCELENMELİ')
  })
})

describe('Bağımlılık grafiği', () => {
  it('döngü yok, her kart özete bağlı', () => {
    const g = buildGraph(ALL_FACTORS.filter((f) => !f.draft))
    const v = validateGraph(g)
    expect(v.cycles.length).toBe(0)
    const factors = g.nodes.filter((n) => n.kind === 'factor')
    for (const f of factors) expect(g.edges.some((e) => e.source === f.id && e.target === 'summary')).toBe(true)
  })
})

describe('Kütüphane bütünlüğü', () => {
  it('v1: 178 etken (122 canlı; 22.12.2026: yaya ve yolcu taslakları açıldı) + ST-02: 94 etken (93 canlı; v2 84 + ST.02 kitabından 10 yeni); kimlikler benzersiz', () => {
    expect(ALL_FACTORS.length).toBeGreaterThanOrEqual(170 + 84)
    expect(new Set(ALL_FACTORS.map((f) => f.id)).size).toBe(ALL_FACTORS.length)
    const v1 = ALL_FACTORS.filter((f) => f.template !== 'st02')
    const live = v1.filter((f) => !f.draft)
    expect(live.length).toBe(122)
    for (const f of live) expect(f.libraryRowCount ?? 0).toBeGreaterThan(0)
    const st02 = ALL_FACTORS.filter((f) => f.template === 'st02')
    expect(st02.length).toBe(94)
    expect(st02.filter((f) => !f.draft).length).toBe(93) // 2.23.3 Düz Yol seçime bağlı kart olarak etkin
    expect(v1.filter((f) => f.group === 'yol-cevre').every((f) => f.legacy)).toBe(true)
  })
})
