import { describe, it, expect } from 'vitest'
import { INPUT_FIELDS, FACTOR_BY_ID } from '../../src/content'
import { newCase, normalizeCase } from '../../src/model/case'
import { DEFAULT_SETTINGS } from '../../src/store/settingsStore'
import { evaluateAll } from '../../src/engine/selectors'

/** 3.1 Yolun sınıfı (idari) / 3.3 Yolun tipi ayrımı — scripts/extract/urun_sahibi_kararlari.py */
const secenek = (p: string) => (INPUT_FIELDS as unknown as { grs1: { path: string; options: string[] }[] }).grs1.find((f) => f.path === p)!.options
const SINIF = ['Otoyol', 'Devlet yolu', 'İl yolu', 'Köy yolu', 'Belediye yolu (şehir içi)', 'Orman yolu', 'Özel kullanım / tesis içi yol', 'Diğer', 'Belirlenemedi']
const TIP = ['Ana arter', 'Bulvar', 'Cadde', 'Sokak', 'Toplayıcı / dağıtıcı yol', 'Servis yolu', 'Bağlantı yolu / kavşak kolu', 'Şehirlerarası / kırsal yol kesimi', 'Diğer', 'Belirlenemedi']

describe('3.1 Yolun sınıfı / 3.3 Yolun tipi', () => {
  it('Veri Girişi seçenekleri ve kart sınıf listeleri aynı; ortak madde yalnız Diğer / Belirlenemedi', () => {
    expect(secenek('yolCevre.yolSinifi')).toEqual(SINIF)
    expect(secenek('yolCevre.yolTipi')).toEqual(TIP)
    expect(FACTOR_BY_ID.get('yol-elemanlari.yolun-sinifi')!.st02!.siniflar.map((s) => s.ad)).toEqual(SINIF)
    expect(FACTOR_BY_ID.get('yol-elemanlari.yolun-tipi')!.st02!.siniflar.map((s) => s.ad)).toEqual(TIP)
    expect(SINIF.filter((x) => TIP.includes(x))).toEqual(['Diğer', 'Belirlenemedi'])
  })
  it('kart: seçilen tip kodlu sınıflanır', () => {
    const c = newCase('2.0.0', 'paket'); c.yolCevre.yolSinifi = 'Devlet yolu'; c.yolCevre.yolTipi = 'Cadde'
    const r = (id: string) => [...evaluateAll(c, DEFAULT_SETTINGS).values()].find((k) => k.def.id === id)!.result
    expect(r('yol-elemanlari.yolun-sinifi').valueText).toBe('YOL-01.02 Devlet yolu')
    expect(r('yol-elemanlari.yolun-tipi').valueText).toBe('YOL-02.03 Cadde')
    expect(r('yol-elemanlari.yolun-tipi').st02!.sinifAciklama).toMatch(/şehir içinde/)
  })
  it('eski dosya: sınıfa yazılmış Cadde tipe taşınır; Tek yönlü yol 3.2\'ye; eski kart seçimleri kalkar', () => {
    const n = normalizeCase({ yolCevre: { yolSinifi: '1. Cadde', yolTipi: '1. Tek Yönlü Yol' }, factorEntries: [
      { factorId: 'yol-elemanlari.yolun-sinifi', entityIndex: null, st02: { sinif: '1 Cadde', derece: 'Bağ yok' } },
      { factorId: 'yol-elemanlari.yolun-tipi', entityIndex: null, st02: { sinif: '1. Tek Yönlü Yol' } },
    ] } as never)
    expect(n.yolCevre.yolSinifi).toBeUndefined()
    expect(n.yolCevre.yolTipi).toBe('Cadde')
    expect(n.yolCevre.akisYonu).toBe('Tek yönlü')
    expect(n.factorEntries[0].st02).toEqual({ derece: 'Bağ yok' })
    expect(n.factorEntries[1].st02).toEqual({})
    expect(normalizeCase({ yolCevre: { yolSinifi: 'Belediye / şehir içi ana arter' } } as never).yolCevre).toMatchObject({ yolSinifi: 'Belediye yolu (şehir içi)', yolTipi: 'Ana arter' })
    expect(normalizeCase({ yolCevre: { yolSinifi: 'Köy / kırsal yerel yol' } } as never).yolCevre.yolSinifi).toBe('Köy yolu')
    // Yeni değerler değişmez; tip doluysa üzerine yazılmaz
    expect(normalizeCase({ yolCevre: { yolSinifi: 'Devlet yolu', yolTipi: 'Bulvar' } } as never).yolCevre).toMatchObject({ yolSinifi: 'Devlet yolu', yolTipi: 'Bulvar' })
    expect(normalizeCase({ yolCevre: { yolSinifi: 'Sokak', yolTipi: 'Cadde' } } as never).yolCevre.yolTipi).toBe('Cadde')
  })
})
