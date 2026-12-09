import { describe, it, expect } from 'vitest'
import { packageEvidenceCodes } from '@/content'
import { delilKodlariOku, tespitCumlesi, yontemleriOku } from '@/lib/tespit'

describe('Tespit: delil kodu listesi ve rapor cümlesi', () => {
  const kodlar = packageEvidenceCodes()
  it('liste temiz: grup önekleri, eski İngilizce kodlar ve tekrarlar yok; ÇAL → YÇL, açıklamalı', () => {
    const k = kodlar.map((c) => c.kod)
    expect(new Set(k).size).toBe(k.length)
    for (const kotu of ['ÇEV', 'ZMN', 'YOL', 'ÖZL', 'OBS-01', 'LIM-01', 'ROAD-FEATURES-01', 'ÇAL-01', 'ÇAL-İŞR-01']) expect(k).not.toContain(kotu)
    expect(kodlar.find((c) => c.kod === 'YÇL-01')?.ad).toMatch(/Yol çalışması/)
    expect(kodlar.find((c) => c.kod === 'YÇL-İŞR-01')?.ad).toMatch(/işaretleme/)
    expect(kodlar.filter((c) => !c.ad)).toEqual([])
    expect(kodlar.every((c) => !c.not)).toBe(true)
  })
  it('eski kayıtlar: virgüllü yöntemler temizlenir, ÇAL kodları YÇL okunur', () => {
    expect(yontemleriOku([' Olay tutanakları, ', 'Kamera kayıtları,', '', 'Kamera kayıtları'])).toEqual(['Olay tutanakları', 'Kamera kayıtları'])
    expect(delilKodlariOku('ÇAL-01; GRŞ-01, GRŞ-01')).toEqual(['YÇL-01', 'GRŞ-01'])
  })
  it('okunur cümle', () => {
    expect(tespitCumlesi({ yontemler: [' Olay tutanakları, ', 'Kamera kayıtları,', 'Tanık ifadeleri'], delilKodu: 'GRŞ-01, XYZ-9', puanlar: [3, 3, null, 2], dogrulama: 'Doğrulandı' }, kodlar))
      .toBe('Olay tutanakları, kamera kayıtları ve tanık ifadeleri ile tespit edilmiştir. Delil: GRŞ-01 (Görüşü kesen unsurun türü, yeri, boyutu ve tarafı), XYZ-9. Puan 3/3/–/2. Doğrulama: Doğrulandı.')
    expect(tespitCumlesi({ yontemler: ['Tespit edilemedi'], puanlar: [] }, kodlar)).toBe('Tespit edilemedi.')
    expect(tespitCumlesi({ yontemler: ['Belirsiz'], puanlar: [] }, kodlar)).toBe('Tespit yöntemi belirsiz.')
    expect(tespitCumlesi({ yontemler: [], puanlar: [] }, kodlar)).toBe('')
  })
})
