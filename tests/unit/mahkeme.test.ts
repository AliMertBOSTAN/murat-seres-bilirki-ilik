import { describe, it, expect } from 'vitest'
import { listItems } from '@/content'
import { mahkemeTamAdi, mahkemeTuru, raporBasligi, taraflariTasi } from '@/lib/mahkeme'
import { dosyaAlanlari } from '@/lib/veriSablonu'
import type { CaseData } from '@/model/case'
import { kusurGirildi } from '@/modules/sorumluluk/compute'

describe('Mahkemenin ili', () => {
  const d = { il: 'Ankara', mahkemeNo: 3, mahkemeAdi: 'AĞIR CEZA MAHKEMESİ', raporTuru: 'BİLİRKİŞİ RAPORUDUR' }
  it('seçilince yazılır (Türkçe büyük harf), seçilmeyince kaza ili kullanılmaz', () => {
    expect(raporBasligi({ ...d, mahkemeIli: 'İzmir' })).toBe('İZMİR 3 AĞIR CEZA MAHKEMESİ BİLİRKİŞİ RAPORUDUR')
    for (const mahkemeIli of [undefined, '', ' ']) expect(mahkemeTamAdi({ ...d, mahkemeIli })).toBe('3 AĞIR CEZA MAHKEMESİ')
  })
  it('rapor türü seçenekleri: dört rapor türü ve kaza tutanağı; istem üzerine düzenlenenler mahkemeden çizgiyle ayrılır', () => {
    const turler = listItems('rapor-turu')
    expect(turler).toEqual(['BİLİRKİŞİ RAPORUDUR', 'UZMAN GÖRÜŞÜDÜR', 'MAHKEME İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR', 'KOLLUK İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR', 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI'])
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

describe('Mahkeme seçimi → dosya türü', () => {
  it('listedeki her mahkemenin türü bilinir', () => {
    const tur = Object.fromEntries(listItems('mahkeme').map((m) => [m, mahkemeTuru(m)]))
    expect(Object.entries(tur).filter(([, t]) => !t)).toEqual([])
    expect(tur).toMatchObject({ 'AĞIR CEZA MAHKEMESİ': 'ceza', 'SULH CEZA HAKİMLİĞİ': 'ceza', 'ÇOCUK MAHKEMESİ': 'ceza', 'İŞ MAHKEMESİ': 'hukuk', 'ASLİYE TİCARET MAHKEMESİ': 'hukuk', 'SINAYİ HAKLAR HUKUK MAHKEMESİ': 'hukuk', 'İCRA MAHKEMESİ-İCRA DAİRESİ': 'icra', 'CUMHURİYET BAŞSAVCILIĞI': 'savcilik' })
    for (const x of ['', undefined, 'TAHKİM KURULU']) expect(mahkemeTuru(x)).toBeNull()
  })
  it('taraflar aynı role taşınır; gidip dönünce hiçbir bilgi kaybolmaz', () => {
    const t = { slot2: 'Müşteki', slot3: 'Katılan', slot4: 'M. vekili', slot5: 'Sanık', slot5_ek: ['2. sanık'], slot6: 'S. vekili', slot7: '2025-01-01' }
    const c = { taraflar: { ...t }, aranmadi: ['taraflar.slot5', 'kazaYeri.saat'] } as unknown as CaseData
    taraflariTasi(c, 'ceza', 'hukuk')
    expect(c.taraflar).toEqual({ slot2: 'Müşteki', slot3: 'M. vekili', slot4: 'Sanık', slot4_ek: ['2. sanık'], slot5: 'S. vekili', slot7: '2025-01-01', sakli: { katilan: 'Katılan' } })
    expect(c.aranmadi).toEqual(['taraflar.slot4', 'kazaYeri.saat'])
    c.taraflar.slot6 = 'Tazminat'
    taraflariTasi(c, 'hukuk', 'icra')
    expect(c.taraflar.slot4).toBe('Sanık')
    taraflariTasi(c, 'icra', 'ceza')
    expect(c.taraflar).toEqual({ ...t, sakli: { konu: 'Tazminat' } })
    taraflariTasi(c, 'ceza', 'savcilik')
    expect(c.taraflar).toMatchObject({ slot6: 'Tazminat', sakli: { katilan: 'Katılan' } })
  })
})
