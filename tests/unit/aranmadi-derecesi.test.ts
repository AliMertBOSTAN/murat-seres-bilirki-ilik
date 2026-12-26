/** 26.12.2026 ürün sahibi kararı: nedensellik derecesi "Aranmadı" → ÖZEL İNCELEMELİ (gri), kendi rapor filtresi, hazır mütalaa */
import { describe, expect, it } from 'vitest'
import { ALL_FACTORS, STATUS_PROFILE_BY_ID, listItems } from '@/content'
import { DEFAULT_SETTINGS as S, type Settings } from '@/store/settingsStore'
import { evaluateAll, keyOf, ozetHesapla } from '@/engine/selectors'
import { dereceSecenekleri } from '@/engine/durumKurali'
import { normalizeCase } from '@/model/case'
import { mutalaaTaslagi, TAKDIR } from '@/lib/mutalaaTaslagi'
import { DURUM_KATEGORILERI, durumKategori, raporPlani } from '@/lib/rapor'
import { raporModeli } from '@/lib/raporModeli'
import type { FactorEntry } from '@/engine/types'
import { statusColor } from '@/ui/StatusChip'

const YOL = 'yol-elemanlari.yolun-tipi', KISI = 'surucu.psikoteknik'
const dosya = (factorEntries: Partial<FactorEntry>[]) => normalizeCase({ araclar: [{}], suruculer: [{}], yolcular: [{}], yayalar: [{}], factorEntries } as never)
const kart = (id: string, e: Partial<FactorEntry> = {}, derece = 'Aranmadı') => {
  const def = ALL_FACTORS.find((f) => f.id === id)!
  return evaluateAll(dosya([{ factorId: id, entityIndex: def.perEntity ? 0 : null, ...e, st02: { derece, ...e.st02 } }]), S).get(keyOf(id, def.perEntity ? 0 : null))!
}
// Seçime bağlı ayrıntı kartları üst seçim yapılmadan açılmaz
const KARTLAR = ALL_FACTORS.filter((f) => !f.legacy && !f.draft && !f.kosul && f.statusProfile === 'st02')

describe('Aranmadı derecesi', () => {
  it('bütün kartlarda ÖZEL İNCELEMELİ (gri); ek dosya istemez, ETKEN / İNCELENMELİ sayacına girmez', () => {
    expect(STATUS_PROFILE_BY_ID.get('st02')!.mapping['Aranmadı']).toBe('ÖZEL İNCELEMELİ'); expect(statusColor('ÖZEL İNCELEMELİ')).toBe('#8497B0')
    const c = dosya(KARTLAR.map((f) => ({ factorId: f.id, entityIndex: f.perEntity ? 0 : null, st02: { derece: 'Aranmadı' } }))), all = evaluateAll(c, S)
    for (const f of KARTLAR) { const r = all.get(keyOf(f.id, f.perEntity ? 0 : null))!.result; expect(r.durum, f.id).toBe('ÖZEL İNCELEMELİ'); expect(r.durumDefined, f.id).toBe(true); expect(r.ekDosyaBayragi, f.id).toBe('') }
    expect(ozetHesapla(all, 'all')).toMatchObject({ etken: 0, incelenmeli: 0, count: 0, ozel: KARTLAR.length })
  })
  it('seçenek her kartta bir kez, sonda; yöneticinin eski listesinde de vardır; öteki derecelerin sırası değişmez', () => {
    expect(listItems('st02-derece')).toEqual(['Bağ yok', 'Ortam belirleyici', 'Katkı sağlayıcı', 'Doğrudan etkili', 'Kritik / zorunlu bağ', 'Belirlenemedi', 'Aranmadı'])
    expect(dereceSecenekleri(['Bağ yok', 'Özel ad'])).toEqual(['Bağ yok', 'Özel ad', 'Aranmadı']); expect(dereceSecenekleri(listItems('st02-derece'))).toEqual(listItems('st02-derece'))
  })
  it('hazır mütalaa: ürün sahibinin cümlesi bütün başlıklarda; kesin kanaat bildirilmez', () => {
    const all = evaluateAll(dosya(KARTLAR.map((f) => ({ factorId: f.id, entityIndex: f.perEntity ? 0 : null, st02: { derece: 'Aranmadı' } }))), S)
    for (const f of KARTLAR) for (const t of ['kisa', 'ayrintili'] as const) {
      const m = mutalaaTaslagi(all.get(keyOf(f.id, f.perEntity ? 0 : null))!, t).metin
      expect(m, f.id).toMatch(/^[“A-ZÇĞİÖŞÜ0-9].* bu kazada etken olmadığı kanaatine varılmakla birlikte, mevcut verilerle olayla ilişkisi belirlenemediğinden kesin kanaat bildirilememiştir\.\s/)
      expect(m.endsWith(TAKDIR.ceza), f.id).toBe(true); expect(m, f.id).not.toMatch(/undefined|…|incelenmiştir|Nedensellik derecesi|  /)
    }
  })
  it('kişinin adı, aracın plakası ve başlık dosyadan gelir; ad yoksa sıra numarası, yolda hususun kendisi', () => {
    const c = normalizeCase({ araclar: [{ plaka: '06 ABC 123' }], suruculer: [{ adSoyad: 'Mehmet ÖNGÜL' }, {}], yayalar: [{ adSoyad: 'Ayşe KAYA' }], factorEntries: [] } as never)
    const bas = (id: string, sira: number | null) => { const def = ALL_FACTORS.find((f) => f.id === id)!, x = { ...c, factorEntries: [{ factorId: id, entityIndex: sira, st02: { derece: 'Aranmadı' } }] } as typeof c; return mutalaaTaslagi(evaluateAll(x, S).get(keyOf(def.id, sira))!, 'kisa', TAKDIR.ceza, x).metin.split(' kanaatine')[0] }
    expect(bas(KISI, 0)).toBe('Sürücü Mehmet ÖNGÜL’ün psikoteknik değerlendirmesi yönünden bu kazada etken olmadığı')
    expect(bas(KISI, 1)).toBe('2. sürücünün psikoteknik değerlendirmesi yönünden bu kazada etken olmadığı')
    expect(bas('yaya.yayanin-giysi-rengi', 0)).toBe('Yaya Ayşe KAYA’nın giysi rengi yönünden bu kazada etken olmadığı')
    expect(bas('arac-st02.arac-fren-sistemleri', 0)).toBe('06 ABC 123 plakalı aracın fren sistemi yönünden bu kazada etken olmadığı')
    expect(bas(YOL, null)).toBe('Yolun tipinin bu kazada etken olmadığı')
  })
  it('araştırıldığını gösteren seçimle çelişirse metin yazılmaz; İnceleme Durumu da Aranmadı ise yazılır', () => {
    for (const k of [kart(KISI, { incelemeDurumu: 'Yetersiz' }), kart(KISI, { incelemeDurumu: 'Belirsiz' }), kart(KISI, { st02: { somutTespitler: ['Tespit A'] } }), kart(YOL, { st02: { somutTespitler: ['Tespit A'] } }), kart(YOL, { st02: { incelemeDurumu: 'Teknik bağlantı mevcut' } })]) {
      const t = mutalaaTaslagi(k, 'kisa'); expect(t.metin).toBe(''); expect(t.uyari).toContain('çelişiyor')
    }
    expect(mutalaaTaslagi(kart(KISI, { incelemeDurumu: 'Aranmadı' }), 'kisa').metin).toContain('etken olmadığı kanaatine'); expect(mutalaaTaslagi(kart(YOL, { st02: { incelemeDurumu: 'Aranmadı / İncelenmedi' } }), 'kisa').metin).toContain('etken olmadığı kanaatine')
  })
  it('rapor filtresi: kendi kategorisi; yalnız bu kartları gizler / gösterir, "Aranmadı kartları" ayarı karışmaz', () => {
    expect(durumKategori('ÖZEL İNCELEMELİ')).toBe('ÖZEL İNCELEMELİ'); expect(durumKategori('ÖZEL İSTEMLİ')).toBe('diger'); expect(DURUM_KATEGORILERI.map((d) => d.id)).toContain('ÖZEL İNCELEMELİ')
    const c = dosya([{ factorId: YOL, entityIndex: null, st02: { derece: 'Aranmadı' } }, { factorId: KISI, entityIndex: 0, incelemeDurumu: 'Aranmadı', st02: { derece: 'Aranmadı' } }, { factorId: 'yaya.yayanin-boyu', entityIndex: 0, st02: { derece: 'Doğrudan etkili' } }])
    const kartlar = (haric: string[], s: Settings) => raporPlani(c, s, evaluateAll(c, s), { bolumler: {}, haricKartlar: new Set(), haricDurumlar: new Set(haric) }).flatMap((b) => (b.tur === 'kartlar' ? b.list.map((k) => k.def.id) : [])).filter((id) => [YOL, KISI, 'yaya.yayanin-boyu'].includes(id))
    for (const reportAranmadi of ['tam', 'kisa', 'gizle'] as const) {
      expect(kartlar([], { ...S, reportAranmadi }).sort()).toEqual([KISI, 'yaya.yayanin-boyu', YOL].sort())
      expect(kartlar(['ÖZEL İNCELEMELİ'], { ...S, reportAranmadi })).toEqual(['yaya.yayanin-boyu'])
    }
    const all = evaluateAll(c, S), metin = JSON.stringify(raporModeli(c, ozetHesapla(all, 'all'), all, S, { bolumler: {}, haricKartlar: new Set() }))
    expect(metin).toContain('ÖZEL İNCELEMELİ'); expect(metin).toContain('Olayla illiyet bağı bulunduğuna işaret eden')
  })
})
