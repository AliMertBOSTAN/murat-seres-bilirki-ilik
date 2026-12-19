import { describe, expect, it } from 'vitest'
import { normalizeCase } from '@/model/case'

describe('aynı başlıklı kart / alan birleşmesi — eski dosya taşıması', () => {
  it('"Yolun özelliği (yüzey durumu)" değeri boş "Yolun yüzeyi"ne taşınır; aranmadı / etkili işaretleri de', () => {
    const c = normalizeCase({ yolCevre: { yolunOzelligi: 'Islak' }, aranmadi: ['yolCevre.yolunOzelligi'] } as never)
    expect(c.yolCevre.yolYuzeyi).toBe('Islak')
    expect((c.yolCevre as Record<string, unknown>).yolunOzelligi).toBeUndefined()
    expect(c.aranmadi).toEqual(['yolCevre.yolYuzeyi'])
  })
  it('"Yolun yüzeyi" doluysa korunur', () => {
    const c = normalizeCase({ yolCevre: { yolYuzeyi: 'Kuru', yolunOzelligi: 'Islak' } } as never)
    expect(c.yolCevre.yolYuzeyi).toBe('Kuru')
  })
  it('kopya kartın kaydı korunan karta taşınır; korunan kartta kayıt varsa ortak alanlar tamamlanır', () => {
    const c = normalizeCase({ factorEntries: [
      { factorId: 'yol-elemanlari.yolun-yuzeyi-2', entityIndex: null, st02: { derece: 'Bağ yok', sinif: 'Islak' }, muteala: 'M' },
      { factorId: 'yol-cevre.saat-dakika', entityIndex: null, incelemeDurumu: 'Belirsiz' },
      { factorId: 'yol-elemanlari.saat-dakika', entityIndex: null, st02: { sinif: 'x' }, selectedValue: 'x', muteala: 'Saat mütalaası' },
    ] } as never)
    const ids = c.factorEntries.map((e) => e.factorId)
    expect(ids).toEqual(['yol-elemanlari.yolun-yuzeyi', 'yol-cevre.saat-dakika'])
    expect(c.factorEntries[0].muteala).toBe('M')
    const saat = c.factorEntries[1] as unknown as Record<string, unknown>
    expect(saat.muteala).toBe('Saat mütalaası')
    expect(saat.st02).toBeUndefined() // kart türü farklı: ST-02 seçimi eski şablonlu karta taşınmaz
    expect(saat.selectedValue).toBeUndefined()
  })
})
