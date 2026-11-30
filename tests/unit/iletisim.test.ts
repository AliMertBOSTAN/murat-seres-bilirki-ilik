import { describe, expect, it } from 'vitest'
import { ILETISIM_VARSAYILAN, hesapEngeliMi, iletisimBirlestir, waNumara, whatsappBaglanti } from '@/lib/iletisim'
import { DEFAULT_SETTINGS, mergeSettings } from '@/store/settingsStore'
import { diffSettings } from '@/lib/settingsDiff'

describe('WhatsApp iletişimi', () => {
  it('telefon wa.me rakamlarına çevrilir', () => {
    expect(waNumara('0505 489 63 97')).toBe('905054896397')
    expect(waNumara('+90 (505) 489-63-97')).toBe('905054896397')
    expect(waNumara('0090 505 489 63 97')).toBe('905054896397')
    expect(waNumara('505 489 63 97')).toBe('905054896397')
    expect(waNumara('905054896397')).toBe('905054896397')
  })
  it('bağlantı mesajı url-kodlu taşır; boş mesajda text yok', () => {
    const u = whatsappBaglanti('0505 489 63 97', ILETISIM_VARSAYILAN.mesaj)
    expect(u.startsWith('https://wa.me/905054896397?text=')).toBe(true)
    expect(decodeURIComponent(u.split('?text=')[1])).toBe(ILETISIM_VARSAYILAN.mesaj)
    expect(u).not.toMatch(/[ ğışçöüİ]/)
    expect(whatsappBaglanti('0505 489 63 97', '  ')).toBe('https://wa.me/905054896397')
  })
  it('eksik / boş ayar varsayılandan tamamlanır; eski yayın iletisim alanı olmadan da birleşir', () => {
    expect(iletisimBirlestir({ telefon: ' ', mesaj: 'X' })).toEqual({ ...ILETISIM_VARSAYILAN, mesaj: 'X' })
    expect(mergeSettings({}).iletisim).toEqual(ILETISIM_VARSAYILAN)
    const eski = { ...DEFAULT_SETTINGS } as Partial<typeof DEFAULT_SETTINGS>; delete eski.iletisim
    expect(diffSettings(mergeSettings(eski), mergeSettings(DEFAULT_SETTINGS))).toEqual([])
  })
  it('yönetici değişikliği yayın farkında görünür', () => {
    const next = { ...DEFAULT_SETTINGS, iletisim: { ...ILETISIM_VARSAYILAN, telefon: '0532 000 00 00' } }
    expect(diffSettings(DEFAULT_SETTINGS, next).map((c) => c.label)).toEqual(['Genel › İletişim (giriş ekranı): telefon'])
  })
  it('hesap engeli mesajları tanınır, parola hatası tanınmaz', () => {
    expect(hesapEngeliMi('Hesap pasif. Yöneticiyle görüşün.')).toBe(true)
    expect(hesapEngeliMi('Hesabın süresi doldu. Yöneticiyle görüşün.')).toBe(true)
    expect(hesapEngeliMi('PDF sınırına ulaşıldı (5 rapor). Yöneticiyle görüşün.')).toBe(true)
    expect(hesapEngeliMi('Kullanıcı adı veya parola hatalı')).toBe(false)
    expect(hesapEngeliMi(null)).toBe(false)
  })
})
