/** İstatistik ve Risk modülü: ayar birleştirme, rapor modeli / planı, kart önerileri, veri şablonu gidiş-dönüş. */
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import * as XLSX from 'xlsx'
import { FACTOR_BY_ID, effectiveProfiles } from '@/content'
import { newCase, normalizeCase, type CaseData } from '@/model/case'
import { DEFAULT_SETTINGS, mergeSettings, VARSAYILAN_MODULLER, type Settings } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { decideStatus } from '@/engine/status'
import { raporPlani } from '@/lib/rapor'
import { diffSettings } from '@/lib/settingsDiff'
import { caseToSheets, dosyaAlanlari, sheetsToCase } from '@/lib/veriSablonu'
import { MODULE_BY_ID } from '@/modules/registry'
import { IR_VARSAYILAN } from '@/modules/istatistik-risk/ayar'
import { irRefAyarla } from '@/modules/istatistik-risk/veri'
import { irParagraflar, irRaporModeli, irRaporVar } from '@/modules/istatistik-risk/rapor'
import { IR_ALANLARI, IR_KARA_NOKTA } from '@/modules/istatistik-risk/alanlar'
import { donemSuresiMetni, type IrReferans } from '@/modules/istatistik-risk/compute'
import type { RaporBlok } from '@/modules/types'

const REF: IrReferans = {
  kgm: [{ key: '400-19.1', uzunlukKm: 7, toplam: 21848, agirTasitPct: 14, sayimTuru: 'OTSS3', siniflar: [{ yogt: 15568, ortHiz: 89, p85: 105 }, { yogt: 2957, ortHiz: 80, p85: 95 }] }],
  ilIstatistik: [{ il: 'Toplam-Total', by: { nufus: 85372377, olumluYaralanmali: 235071 } }, { il: 'Adana', by: { nufus: 2270298, olumluYaralanmali: 6059 } }],
  meta: { kgm: 'KGM (yıl belirtilmemiş)' },
}
irRefAyarla(REF)

function vaka(risk: Record<string, unknown> = {}): CaseData {
  const c = newCase('2.0.0', 'paket')
  c.dosya.il = 'Adana'; c.dosya.ilce = 'Seyhan'
  c.kazaYeri.tarih = '2025-08-10'; c.kazaYeri.azamiHiz = 90
  c.yolCevre.gunDurumu = 'Gece – yapay aydınlatma yok'; c.yolCevre.yolSinifi = 'Devlet yolu'
  c.suruculer = [{ kazaSonucu: 'SAĞLAM' }, { kazaSonucu: 'EXS' }]
  c.istatistik = { ...c.istatistik, yolKesimNo: '400-19.1', risk: { yilSayisi: 3, analizUzunlukKm: 1, kazaOlumlu: 2, kazaYaralanmali: 10, kazaMaddi: 20, kazaVeriKaynagi: 'EGM / JGK yazısı', ...risk } }
  return c
}
const metin = (b: RaporBlok) => b.tur === 'tablo' ? b.satirlar.flat().join(' | ') : typeof b.metin === 'string' ? b.metin : b.metin.map((m) => m.metin).join('')
const S: Settings = DEFAULT_SETTINGS

describe('Ayarlar: settings.istatistikRisk', () => {
  it('varsayılanlar ve eski ayar birleştirme', () => {
    expect(DEFAULT_SETTINGS.istatistikRisk.k).toBe(1.645)
    const eski = mergeSettings({ sorumluluk: DEFAULT_SETTINGS.sorumluluk } as never)
    expect(eski.istatistikRisk).toEqual(IR_VARSAYILAN)
    const kismi = mergeSettings({ istatistikRisk: { k: 1.282, metinler: { baslik: 'ÖZEL' } } } as never)
    expect(kismi.istatistikRisk.k).toBe(1.282)
    expect(kismi.istatistikRisk.metinler.baslik).toBe('ÖZEL')
    expect(kismi.istatistikRisk.metinler.sinirlama).toBe(IR_VARSAYILAN.metinler.sinirlama)
    expect(kismi.istatistikRisk.referansOranlar[0].oran).toBe(32.39)
  })
  it('yeni modül: kayıtlı ayar görmediyse açılır, yönetici kapattıysa kapalı kalır', () => {
    expect(VARSAYILAN_MODULLER).toContain('istatistik-risk')
    expect(mergeSettings({ enabledModules: ['sorumluluk'], knownModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk'] } as never).enabledModules).toContain('istatistik-risk')
    expect(mergeSettings({ enabledModules: ['sorumluluk'], knownModules: [...VARSAYILAN_MODULLER] } as never).enabledModules).not.toContain('istatistik-risk')
  })
  it('yayın farkı okunur etiketle listelenir', () => {
    const next = { ...S, istatistikRisk: { ...S.istatistikRisk, k: 1.282 } }
    expect(diffSettings(S, next).map((x) => x.label).join(' ')).toMatch(/İstatistik ve Risk/)
  })
  it('kayıt defteri: hazır modül, rapor bölümü yer-zaman sonrası, DOCX modeli var', () => {
    const m = MODULE_BY_ID.get('istatistik-risk')!
    expect(m.manifest.status ?? 'hazir').toBe('hazir')
    expect(m.manifest.reportSections![0].after).toBe('yer-zaman')
    expect(typeof m.raporModeli).toBe('function')
  })
})

describe('Rapor modeli (DOCX) ve plan', () => {
  it('tablo, paragraflar ve sınırlama; "kara nokta" ifadesi KGM kaydı yokken geçmez; matris varsayılan kapalı', () => {
    const b = irRaporModeli(vaka(), S)
    const t = b.map(metin).join('\n')
    expect(b[0]).toEqual({ tur: 'baslik', metin: 'KAZA YERİ İSTATİSTİĞİ VE RİSK DEĞERLENDİRMESİ' })
    expect(b.some((x) => x.tur === 'tablo')).toBe(true)
    expect(t).toMatch(/100 milyon taşıt-km başına 50,16 ölümlü-yaralanmalı/)
    expect(t).toMatch(/üç ölçüt de aşılmaktadır/)
    expect(t).toMatch(/P = 0,095/)
    expect(t).toMatch(/rastlantısal dalgalanma/)
    expect(t).toMatch(/Ağustos ayında, Pazar günü/)
    expect(t).toMatch(/Sınırlama:/)
    expect(t).not.toMatch(/kara nokta/i)
    expect(t).not.toMatch(/risk matrisinde/)
    expect(t).not.toMatch(/kusurludur|kusurlu olduğu/)
  })
  it('bilirkişi açarsa matris ve KGM kaydı paragrafı girer', () => {
    const t = irParagraflar(vaka({ matrisRapora: 'Evet', kgmKaraNokta: 'Evet', kgmKaraNoktaBelge: 'KGM 5. Bölge yazısı' }), S).join('\n')
    expect(t).toMatch(/risk matrisinde olasılık düzeyi 4, şiddet düzeyi 5 olup risk puanı 20 \(Çok yüksek\)/)
    expect(t).toMatch(/KGM kara nokta listesinde yer aldığı KGM 5. Bölge yazısı ile/)
  })
  it('KGM kara nokta verisi durumu: 9 seçenek; seçilenin açıklaması rapora girer (belge yoksa "ilgili kurum yazısı")', () => {
    expect(IR_KARA_NOKTA).toEqual(['VERİ SUNULDU', 'KISMEN SUNULDU', 'VERİ BULUNMADIĞI BİLDİRİLDİ', 'VERİ PAYLAŞILMADI', 'TALEP CEVAPSIZ BIRAKILDI', 'VERİYE ERİŞİLEMEDİ', 'VERİ MEVCUT DEĞİL', 'BELİRSİZ', 'DEĞERLENDİRME DIŞI'])
    expect(IR_ALANLARI.find((a) => a.key === 'kgmKaraNokta')!.secenekler).toEqual(IR_KARA_NOKTA)
    const t = irParagraflar(vaka({ kgmKaraNokta: 'KISMEN SUNULDU', kgmKaraNoktaBelge: 'KGM 5. Bölge yazısı' }), S).join('\n')
    expect(t).toContain('KGM kara nokta listesinde yer alıp almadığına ilişkin veri talebi (KGM 5. Bölge yazısı): Verilerin yalnızca bir bölümü sunuldu.')
    expect(irParagraflar(vaka({ kgmKaraNokta: 'BELİRSİZ' }), S).join('\n')).toContain('ilişkin veri talebi (ilgili kurum yazısı): Verinin bulunup bulunmadığı veya neden sunulmadığı belirlenemedi.')
    // Tek başına seçilmiş durum da bölümü rapora sokar
    const c = newCase('2.0.0', 'paket'); c.istatistik = { ...c.istatistik, risk: { kgmKaraNokta: 'VERİ MEVCUT DEĞİL' } }
    expect(irRaporVar(c)).toBe(true)
  })
  it('dönem uzunluğu tarihlerden: yıl / ay / gün, iki uç dahil; bitiş başlangıçtan önceyse hesaplanmaz', () => {
    expect(donemSuresiMetni('2024-01-15', '2025-03-18')).toBe('1 yıl 2 ay 4 gün')
    expect(donemSuresiMetni('2025-03-10', '2025-03-10')).toBe('1 gün')
    expect(donemSuresiMetni('2025-01-01', '2025-02-14')).toBe('1 ay 14 gün')
    expect(donemSuresiMetni('2022-01-01', '2024-12-31')).toBe('3 yıl')
    expect(donemSuresiMetni('2025-03-18', '2024-01-15')).toBeNull()
    // Rapor cümlesi süreyi yazar; tarihler elle Y'nin önüne geçer
    const t = irParagraflar(vaka({ donemBaslangic: '2024-01-15', donemBitis: '2025-03-18', yilSayisi: 3 }), S).join('\n')
    expect(t).toContain('15.01.2024 – 18.03.2025 döneminde (1 yıl 2 ay 4 gün)')
    expect(irParagraflar(vaka(), S).join('\n')).toContain('(3 yıl)')
  })
  it('eski dosya: Bilinmiyor → BELİRSİZ, Sorulmadı → boş; Evet / Hayır korunur', () => {
    const n = (v: string) => (normalizeCase(vaka({ kgmKaraNokta: v })).istatistik as { risk: { kgmKaraNokta?: string } }).risk.kgmKaraNokta
    expect(n('Bilinmiyor')).toBe('BELİRSİZ'); expect(n('Sorulmadı')).toBeUndefined(); expect(n('Evet')).toBe('Evet'); expect(n('Hayır')).toBe('Hayır')
  })
  it('kaza sayısı yokken yalnız referans beklenti; oran paragrafı yok', () => {
    const t = irParagraflar(vaka({ kazaOlumlu: '', kazaYaralanmali: '' }), S).join('\n')
    expect(t).toMatch(/kaza sayıları girilmediğinden/)
    expect(t).not.toMatch(/kaza oranı/)
  })
  it('veri yoksa bölüm rapor planına girmez; varsa 1. Kazanın Yeri\'nden sonra (GFH ile birlikte)', () => {
    const bos = newCase('2.0.0', 'paket')
    expect(irRaporVar(bos)).toBe(false)
    const plan = (c: CaseData) => raporPlani(c, S, evaluateAll(c, S), { bolumler: {}, haricKartlar: new Set() }).map((b) => (b.tur === 'modul' ? `modul:${b.m.manifest.id}` : b.tur))
    expect(plan(bos)).not.toContain('modul:istatistik-risk')
    const p = plan(vaka())
    expect(p.indexOf('modul:istatistik-risk')).toBeGreaterThan(p.indexOf('yer-zaman'))
    expect(p.indexOf('modul:istatistik-risk')).toBeLessThan(p.indexOf('kartlar'))
  })
})

describe('Kart önerileri: en fazla İNCELENMELİ, asla ETKEN, hiçbir zaman kendiliğinden yazılmaz', () => {
  const m = MODULE_BY_ID.get('istatistik-risk')!
  const all = evaluateAll(vaka(), S)
  it('her hedef kart için öneri durumu ETKEN değildir', () => {
    const c = vaka({ kgmKaraNokta: 'Evet' })
    for (const h of m.manifest.hooks!) {
      const def = FACTOR_BY_ID.get(h.targetFactorId)
      if (!def) continue
      const result = [...all.values()].find((k) => k.def.id === def.id)?.result ?? ({} as never)
      for (const oneriV1Durum of ['Belirsiz', 'Yok', 'Yetersiz', 'Var']) {
        const s = m.suggest!({ caseData: c, settings: { ...S, istatistikRisk: { ...S.istatistikRisk, oneriV1Durum } }, def, entityIndex: null, result })
        if (!s?.incelemeDurumu) continue
        const prof = effectiveProfiles(S).get(def.statusProfile)!
        expect(decideStatus(prof, s.incelemeDurumu).durum, `${def.id} ← ${oneriV1Durum}`).not.toBe('ETKEN')
        expect(def.template).not.toBe('st02')
      }
    }
  })
  it('yol elemanları kartına koşullu öneri; hız rejimi V85 105 − 90 = +15 > 10', () => {
    const def = FACTOR_BY_ID.get('yol-cevre.yol-elemanlari')!
    const s = m.suggest!({ caseData: vaka(), settings: S, def, entityIndex: null, result: {} as never })!
    expect(s.incelemeDurumu).toBe('Belirsiz')
    expect(s.summary).toMatch(/nedensellik kurmaz/)
    const h = m.suggest!({ caseData: vaka(), settings: S, def: FACTOR_BY_ID.get('yol-elemanlari.hiz-siniri-ve-hiz-rejimi')!, entityIndex: null, result: {} as never })!
    expect(h.summary).toMatch(/%85'lik hız 105/)
    expect(h.incelemeDurumu).toBeUndefined() // ST-02 kartı
    // ölçüt aşılmıyorsa öneri yok
    expect(m.suggest!({ caseData: vaka({ kazaOlumlu: 0, kazaYaralanmali: 1 }), settings: S, def, entityIndex: null, result: {} as never })).toBeNull()
  })
})

describe('Veri şablonu (Excel) gidiş-dönüş', () => {
  it('istatistik.risk alanları Dosya sayfasında yazılır ve okunur', () => {
    const yollar = dosyaAlanlari().map((f) => f.path)
    for (const a of IR_ALANLARI) expect(yollar).toContain(a.path)
    expect(yollar).toContain('istatistik.yolKesimNo')
    const c = normalizeCase(vaka({ donemBaslangic: '2022-01-01', donemBitis: '2024-12-31', kgmKaraNokta: 'Hayır', kgmKaraNoktaBelge: 'yazı', buKazaDahil: 'Hayır', yogtElle: 21000, yogtKaynagi: 'sayım 2024', ebKullan: 'Evet', siddetElle: 5, degerlendirme: 'not' }))
    const wb = XLSX.utils.book_new()
    for (const [name, aoa] of Object.entries(caseToSheets(c, []))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name)
    const back = sheetsToCase(XLSX, XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: true }), 'paket', []).caseData
    expect(back.istatistik.yolKesimNo).toBe('400-19.1')
    expect(back.istatistik.risk).toEqual(c.istatistik.risk)
  })
})
