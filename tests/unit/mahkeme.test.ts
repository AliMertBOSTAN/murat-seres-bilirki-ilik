import { describe, it, expect } from 'vitest'
import { listItems } from '@/content'
import { mahkemeTamAdi, raporBasligi } from '@/lib/mahkeme'
import { dosyaAlanlari } from '@/lib/veriSablonu'
import { kusurGirildi } from '@/modules/sorumluluk/compute'

describe('Mahkemenin ili', () => {
  const d = { il: 'Ankara', mahkemeNo: 3, mahkemeAdi: 'AĞIR CEZA MAHKEMESİ', raporTuru: 'BİLİRKİŞİ RAPORUDUR' }
  it('seçilince yazılır (Türkçe büyük harf), seçilmeyince kaza ili kullanılmaz', () => {
    expect(raporBasligi({ ...d, mahkemeIli: 'İzmir' })).toBe('İZMİR 3 AĞIR CEZA MAHKEMESİ BİLİRKİŞİ RAPORUDUR')
    for (const mahkemeIli of [undefined, '', ' ']) expect(mahkemeTamAdi({ ...d, mahkemeIli })).toBe('3 AĞIR CEZA MAHKEMESİ')
  })
  it('rapor türü seçenekleri: dört tür; istem üzerine düzenlenenler mahkemeden çizgiyle ayrılır', () => {
    const turler = listItems('rapor-turu')
    expect(turler).toEqual(['BİLİRKİŞİ RAPORUDUR', 'UZMAN GÖRÜŞÜDÜR', 'MAHKEME İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR', 'KOLLUK İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR'])
    expect(raporBasligi({ ...d, raporTuru: turler[1] })).toBe('3 AĞIR CEZA MAHKEMESİ UZMAN GÖRÜŞÜDÜR')
    expect(raporBasligi({ ...d, raporTuru: turler[2] })).toBe('3 AĞIR CEZA MAHKEMESİ – MAHKEME İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR')
    expect(raporBasligi({ raporTuru: turler[3] })).toBe('KOLLUK İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR')
  })
  it('veri şablonunda il listesiyle yer alır', () => {
    expect(dosyaAlanlari().find((f) => f.path === 'dosya.mahkemeIli')?.options).toHaveLength(81)
  })
})

it('kusur girildi mi: oran (0 dahil) ya da mütalaa', () => {
  for (const v of [undefined, {}, { taraflar: { a: { oran: null, muteala: ' ' } }, genelMuteala: '' }]) expect(kusurGirildi(v)).toBe(false)
  for (const v of [{ genelMuteala: 'x' }, { taraflar: { a: { oran: 0 } } }, { taraflar: { a: { muteala: 'x' } } }]) expect(kusurGirildi(v)).toBe(true)
})
