/**
 * 22.12.2026 ürün sahibi kararı: sürücü, yolcu, yaya, Araç Ek Tespitleri ve 2.2 Saat / Dakika kartlarında durumu nedensellik derecesi
 * belirler (ST-02 kartları gibi). Excel kuralı (İnceleme Durumu → durum) tests/golden/core-sample.test.ts'de oncekiKural ile sınanır.
 */
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { ALL_FACTORS, FACTOR_BY_ID, STATUS_PROFILE_BY_ID, effectiveProfiles } from '@/content'
import { DEFAULT_SETTINGS as S, type Settings } from '@/store/settingsStore'
import { effectiveFactors, evaluateAll, keyOf, ozetHesapla } from '@/engine/selectors'
import { evaluateFactor } from '@/engine/factor'
import { decideStatus } from '@/engine/status'
import { aranmadiKarti, dereceBekliyor, oncekiKuralla } from '@/engine/durumKurali'
import { runConsistencyChecks } from '@/engine/checks'
import { oneriYamasi } from '@/engine/oneri'
import { INCELEME_DURUMLARI, type FactorDef, type FactorEntry } from '@/engine/types'
import { normalizeCase, type CaseData } from '@/model/case'
import { raporIstegi } from '@/lib/raporKayitlari'
import { suretIcin } from '@/lib/veriTablolari'
import { kartSatirlari, raporModeli } from '@/lib/raporModeli'
import { raporPlani } from '@/lib/rapor'
import { caseToSheets, sheetsToCase } from '@/lib/veriSablonu'
import { blankFactor, copyFactor } from '@/lib/newFactor'
import { fizyoOnerisi } from '@/modules/surucu-fizyo'
import type { ModuleSuggestion } from '@/modules/types'

const KARSILIK = { 'Doğrudan etkili': 'ETKEN', 'Kritik / zorunlu bağ': 'İNCELENMELİ', 'Katkı sağlayıcı': 'İNCELENMELİ', 'Ortam belirleyici': 'İNCELENMELİ', 'Bağ yok': 'ETKEN DEĞİL', Belirlenemedi: 'ETKEN DEĞİL', '': '' }
const KARTLAR = ALL_FACTORS.filter((f) => !f.st02 && !f.legacy && !f.draft)
const TURLER = ['surucu.psikoteknik', 'yolcu.yolcunun-yasi', 'yaya.yayanin-boyu', 'arac.arac-ici-kamera', 'yol-cevre.saat-dakika']
const dosya = (factorEntries: Partial<FactorEntry>[], ek: Partial<CaseData> = {}) => normalizeCase({ araclar: [{}], suruculer: [{}], yolcular: [{}], yayalar: [{}], factorEntries, ...ek } as never)
const giris = (id: string, e: Partial<FactorEntry>): Partial<FactorEntry> => ({ factorId: id, entityIndex: FACTOR_BY_ID.get(id)?.perEntity ? 0 : null, ...e })
const sonuc = (id: string, e: Partial<FactorEntry>, s: Settings = S) => evaluateAll(dosya([giris(id, e)]), s).get(keyOf(id, 0))!.result
const secim = { bolumler: {}, haricKartlar: new Set<string>() }

describe('durumu nedensellik derecesi belirler', () => {
  it('kapsam: 22 sürücü, 8 yolcu, 21 yaya, 4 araç ek ve 2.2; hepsi st02 profilinde, Excel kuralı saklı', () => {
    const say = (g: string) => KARTLAR.filter((f) => f.id.startsWith(`${g}.`)).length
    expect([say('surucu'), say('yolcu'), say('yaya'), say('arac'), say('yol-cevre')]).toEqual([22, 8, 21, 4, 1]); expect(KARTLAR).toHaveLength(56)
    for (const f of KARTLAR) { expect(f.statusProfile, f.id).toBe('st02'); expect(['kisi', 'arac', 'yol-cevre'], f.id).toContain(f.oncekiKural?.statusProfile) }
    // Eski şablon kartları Excel kuralında
    for (const f of ALL_FACTORS.filter((x) => x.legacy && !x.st02)) { expect(f.oncekiKural, f.id).toBeUndefined(); expect(f.statusProfile, f.id).not.toBe('st02') }
  })
  it('her kart × her derece → ST-02 ile aynı durum; İnceleme Durumu sonucu değiştirmez', () => {
    const ctx = { caseData: dosya([]) as unknown as Record<string, unknown>, profiles: effectiveProfiles(S), settings: S.engine }
    for (const f of KARTLAR) for (const [derece, durum] of Object.entries(KARSILIK)) for (const incelemeDurumu of ['', ...INCELEME_DURUMLARI]) {
      const r = evaluateFactor(f, { factorId: f.id, entityIndex: 0, incelemeDurumu, st02: { derece } }, ctx), yer = `${f.id} | ${derece} | ${incelemeDurumu}`
      expect(r.durum, yer).toBe(durum); expect(r.durumDefined, yer).toBe(true); expect(r.incelemeDurumu, yer).toBe(incelemeDurumu); expect(r.durumSecimi, yer).toBe(derece)
      expect(dereceBekliyor(r), yer).toBe(!derece && !!incelemeDurumu)
    }
    for (const [derece, durum] of Object.entries(KARSILIK)) expect(sonuc('yol-elemanlari.yolun-tipi', { st02: { derece } }).durum).toBe(durum)
  })
  it('ek dosya işareti duruma bağlı (ST-02 gibi); metni kartın kendi metni', () => {
    for (const id of TURLER) {
      expect(sonuc(id, { incelemeDurumu: 'Yok' }).ekDosyaBayragi, id).toBe(''); expect(sonuc(id, { incelemeDurumu: 'Yok', st02: { derece: 'Bağ yok' } }).ekDosyaBayragi, id).toBe('')
      expect(sonuc(id, { incelemeDurumu: 'Aranmadı', st02: { derece: 'Doğrudan etkili' } }).ekDosyaBayragi, id).toContain('Ek dosya hazırla')
    }
    expect(sonuc('yaya.yayanin-saglik-durumu', { st02: { derece: 'Katkı sağlayıcı' } }).ekDosyaBayragi).toBe(FACTOR_BY_ID.get('yaya.yayanin-saglik-durumu')!.title)
  })
  it('mevcut dosya: yalnız İnceleme Durumu seçili kart boş, derece uydurulmaz, kayıt korunur; Kontroller ve özet söyler', () => {
    const e = giris('surucu.psikoteknik', { incelemeDurumu: 'Yok', muteala: 'Metnim', sorumlu: 'Sürücü' }), c = dosya([e])
    const all = evaluateAll(c, S), k = all.get(keyOf('surucu.psikoteknik', 0))!
    expect(k.result.durum).toBe(''); expect(k.entry).toMatchObject({ incelemeDurumu: 'Yok', muteala: 'Metnim', sorumlu: 'Sürücü' }); expect(k.entry!.st02?.derece).toBeFalsy()
    expect(runConsistencyChecks(c, all, S).filter((x) => /nedensellik derecesi seçilmemiş/.test(x.message)).map((x) => x.link)).toEqual(['/analiz/surucu/1#kart-surucu.psikoteknik-0'])
    expect(ozetHesapla(all, 'all').etken).toBe(0)
    expect(ozetHesapla(evaluateAll(dosya([{ ...e, st02: { derece: 'Doğrudan etkili' } }]), S), 'all').etken).toBe(1)
  })
  it('"Aranmadı" bulgusu ETKEN / İNCELENMELİ kartı raporda gizlemez', () => {
    const gizle = { ...S, reportAranmadi: 'gizle' as const }
    const var_ = (derece: string) => { const c = dosya([giris('surucu.psikoteknik', { incelemeDurumu: 'Aranmadı', st02: { derece } })]); return raporPlani(c, gizle, evaluateAll(c, gizle), secim).some((b) => b.tur === 'kartlar' && b.list.some((k) => k.def.id === 'surucu.psikoteknik')) }
    expect([var_('Doğrudan etkili'), var_('Bağ yok'), var_('')]).toEqual([true, false, false])
    expect(aranmadiKarti({ durumGirdisi: 'inceleme', incelemeDurumu: 'Aranmadı', durum: 'ETKEN' })).toBe(true)
  })
  it('rapor satırları: derece ve durum yan yana, İnceleme Durumu bulgu; derece iki kez yazılmaz', () => {
    for (const id of TURLER) {
      const k = evaluateAll(dosya([giris(id, { incelemeDurumu: 'Yetersiz', st02: { derece: 'Doğrudan etkili', somutTespitler: ['Tespit A'], tedbirler: ['Tedbir B'] } })]), S).get(keyOf(id, 0))!
      const s = kartSatirlari(k), ad = s.map(([l]) => l)
      expect(ad.filter((x) => x === 'Nedensellik derecesi'), id).toHaveLength(1); expect(ad.indexOf('Durum'), id).toBe(ad.indexOf('Nedensellik derecesi') + 1)
      expect(Object.fromEntries(s), id).toMatchObject({ 'Nedensellik derecesi': 'Doğrudan etkili', Durum: 'ETKEN', 'İnceleme Durumu': 'Yetersiz', 'Somut tespitler': 'Tespit A', 'Tedbir alma durumu': 'Tedbir B' })
    }
  })
})

describe('dondurulmuş rapor sureti', () => {
  const c = () => dosya([giris('surucu.psikoteknik', { incelemeDurumu: 'Yok' }), giris('yaya.yayanin-boyu', { incelemeDurumu: 'Davranış', st02: { derece: 'Bağ yok' } }), giris('arac.arac-ici-kamera', { incelemeDurumu: 'Yetersiz' }), giris('yol-cevre.saat-dakika', { incelemeDurumu: 'Yetersiz' }), giris('yol-elemanlari.yolun-tipi', { st02: { derece: 'Doğrudan etkili' } })])
  const durumlar = (x: CaseData) => { const all = evaluateAll(x, S); return [...TURLER.filter((id) => !id.startsWith('yolcu')), 'yol-elemanlari.yolun-tipi'].map((id) => all.get(keyOf(id, 0))!.result.durum) }
  const eskiDurumlar = ['ETKEN', 'ÖZEL İSTEMLİ', 'ÖZEL İSTEMLİ', 'İNCELENMELİ', 'ETKEN']
  it('karardan önceki kopya (işaretsiz) üretildiği durumları gösterir: durum, ek dosya işareti ve rapor satırları', () => {
    const eski = suretIcin(c()); expect(eski.rapor!.durumKurali).toBe('inceleme')
    expect(durumlar(eski)).toEqual(eskiDurumlar)
    const k = evaluateAll(eski, S).get(keyOf('surucu.psikoteknik', 0))!
    expect(k.result.ekDosyaBayragi).toContain('Ek dosya hazırla'); expect(k.result.durumGirdisi).toBe('inceleme')
    const ad = kartSatirlari(k).map(([l]) => l); expect(ad.indexOf('Durum')).toBe(ad.indexOf('İnceleme Durumu') + 1)
    const metin = JSON.stringify(raporModeli(eski, ozetHesapla(evaluateAll(eski, S), 'all'), evaluateAll(eski, S), S, { bolumler: {}, haricKartlar: new Set() }))
    expect(metin).toContain('ÖZEL İSTEMLİ')
  })
  it('yeni kopya yeni kuralla; aynı dosya canlıda derece ister; iki kez işlemek sonucu değiştirmez', () => {
    expect(durumlar(c())).toEqual(['', 'ETKEN DEĞİL', '', '', 'ETKEN'])
    const yeni = suretIcin(normalizeCase(raporIstegi(c()).snapshot as never)); expect(yeni.rapor!.durumKurali).toBe('derece')
    expect(durumlar(yeni)).toEqual(['', 'ETKEN DEĞİL', '', '', 'ETKEN']); const tek = suretIcin(c()); expect(suretIcin(tek)).toEqual(tek)
  })
  it('oncekiKuralla: her kart Excel profiliyle aynı sonucu verir', () => {
    for (const f of KARTLAR) { const o = oncekiKuralla(f); expect(o.statusProfile).toBe(f.oncekiKural!.statusProfile); expect(o.ekDosya.showWhen).toBeUndefined(); expect(o.ekDosya.on).not.toBe('durum') }
  })
})

describe('modül önerileri', () => {
  const oneri = (ek: Partial<ModuleSuggestion>): ModuleSuggestion => ({ moduleId: 'm', moduleVersion: '1', title: 'Öneri', summary: 's', muteala: 'Öneri metni', details: [], ...ek })
  const uygula = (def: FactorDef, e: FactorEntry, s: ModuleSuggestion) => ({ ...e, ...oneriYamasi(def, e, s) })
  it('İnceleme Durumu öneren modül derece yazmaz: durum boş, kart derece bekler; seçilmiş derece korunur', () => {
    for (const id of TURLER) {
      const def = FACTOR_BY_ID.get(id)!, bos = giris(id, {}) as FactorEntry
      const e = uygula(def, bos, oneri({ incelemeDurumu: 'Yetersiz' })), r = sonuc(id, e)
      expect(e.incelemeDurumu, id).toBe('Yetersiz'); expect(e.st02?.derece, id).toBeUndefined(); expect(r.durum, id).toBe(''); expect(dereceBekliyor(r), id).toBe(true)
      const d = uygula(def, { ...bos, st02: { derece: 'Katkı sağlayıcı', somutTespitler: ['x'] } }, oneri({ incelemeDurumu: 'Yok' }))
      expect(d.st02).toEqual({ derece: 'Katkı sağlayıcı', somutTespitler: ['x'] }); expect(sonuc(id, d).durum, id).toBe('İNCELENMELİ')
    }
  })
  it('sürücü yaşı modülü: bilirkişinin modülde seçtiği derece önerilir; bölümler farklıysa ya da seçilmemişse önerilmez', () => {
    const c = (yas?: string, cinsiyet?: string) => dosya([], { kazaYeri: { tarih: '2026-06-10' }, suruculer: [{ dogumTarihi: '1980-01-01', cinsiyet: 'ERKEK', fizyo: { yas: { acik: true, degerler: { olusum: yas } }, cinsiyet: { acik: true, degerler: { olusum: cinsiyet } } } }] } as never)
    const o = (x: CaseData) => fizyoOnerisi(x, 'surucu.surucunun-cinsiyeti-yasi', 0)
    expect(o(c())).toBeTruthy(); expect(o(c())!.st02).toBeUndefined()
    expect(o(c('Bağ yok', 'Bağ yok'))!.st02).toEqual({ derece: 'Bağ yok' }); expect(o(c('Katkı sağlayıcı', 'Bağ yok'))!.st02).toBeUndefined()
    const def = FACTOR_BY_ID.get('surucu.surucunun-cinsiyeti-yasi')!
    expect(sonuc(def.id, uygula(def, giris(def.id, {}) as FactorEntry, o(c('Bağ yok', 'Bağ yok'))!)).durum).toBe('ETKEN DEĞİL')
  })
})

describe('yönetici ayarları', () => {
  it('kisi / arac / yol-cevre düzenlemesi bu kartları değiştirmez, eski sureti değiştirir; st02 düzenlemesi değiştirir', () => {
    const s = { ...S, profileOverrides: { kisi: { mapping: { Yok: 'İNCELENMELİ' } }, st02: { mapping: { 'Bağ yok': 'İNCELENMELİ' } } } } as Settings
    expect(sonuc('surucu.psikoteknik', { incelemeDurumu: 'Yok', st02: { derece: 'Doğrudan etkili' } }, s).durum).toBe('ETKEN'); expect(sonuc('surucu.psikoteknik', { st02: { derece: 'Bağ yok' } }, s).durum).toBe('İNCELENMELİ')
    expect(evaluateAll(suretIcin(dosya([giris('surucu.psikoteknik', { incelemeDurumu: 'Yok' })])), s).get(keyOf('surucu.psikoteknik', 0))!.result.durum).toBe('İNCELENMELİ')
  })
  it('ortak profil (birleşik) yalnız İnceleme Durumu kartlarına uygulanır', () => {
    const s = { ...S, showLegacy: true, engine: { ...S.engine, statusProfileOverride: 'birlesik' } } as Settings
    expect(sonuc('surucu.psikoteknik', { incelemeDurumu: 'Yok', st02: { derece: 'Bağ yok' } }, s).durum).toBe('ETKEN DEĞİL'); expect(sonuc('arac.arac-cinsi', { incelemeDurumu: 'Yetersiz' }, s).durum).toBe('İNCELENMELİ')
  })
  it('st02 profilinin kopyası da dereceye bakar; kart kisi profiline alınırsa İnceleme Durumu belirler', () => {
    const profil = { ...S, profileOverrides: { 'st02-kopya': { copiedFrom: 'st02', mapping: { 'Kritik / zorunlu bağ': 'ETKEN' } } }, contentOverrides: { 'surucu.psikoteknik': { statusProfile: 'st02-kopya' }, 'yaya.yayanin-boyu': { statusProfile: 'kisi' } } } as unknown as Settings
    expect(effectiveProfiles(profil).get('st02-kopya')!.input).toBe('nedensellikDerecesi')
    expect(sonuc('surucu.psikoteknik', { st02: { derece: 'Kritik / zorunlu bağ' } }, profil).durum).toBe('ETKEN')
    expect(sonuc('yaya.yayanin-boyu', { incelemeDurumu: 'Yok', st02: { derece: 'Bağ yok' } }, profil)).toMatchObject({ durum: 'ETKEN', durumGirdisi: 'inceleme' })
  })
  it('yöneticinin kartı: eskisi kendi kuralında, bu bölümlerde yeni açılan ve kopyalanan kart derece kuralında', () => {
    const eski = { ...blankFactor({ group: 'surucu', title: 'Eski özel', perEntity: 'surucu' }), statusProfile: 'kisi' }
    const yeni = blankFactor({ group: 'surucu', title: 'Yeni özel', perEntity: 'surucu', template: FACTOR_BY_ID.get('surucu.psikoteknik') }), kopya = copyFactor(FACTOR_BY_ID.get('surucu.psikoteknik')!, { group: 'surucu', title: 'Kopya', perEntity: 'surucu' })
    const s = { ...S, customFactors: [eski, yeni, kopya] } as Settings, e = { incelemeDurumu: 'Yok', st02: { derece: 'Katkı sağlayıcı' } }
    const r = evaluateAll(dosya([eski, yeni, kopya].map((f) => ({ factorId: f.id, entityIndex: 0, ...e }))), s)
    expect([eski, yeni, kopya].map((f) => r.get(keyOf(f.id, 0))!.result.durum)).toEqual(['ETKEN', 'İNCELENMELİ', 'İNCELENMELİ']); expect(kopya.oncekiKural).toBeUndefined()
    expect(r.get(keyOf(yeni.id, 0))!.result.ekDosyaBayragi).toBe(effectiveFactors(s).find((f) => f.id === yeni.id)!.title)
  })
})

describe('veri şablonu (xlsx)', () => {
  const defs = effectiveFactors({ ...S, showLegacy: true })
  const cevir = (c: CaseData) => { const wb = XLSX.utils.book_new(); for (const [ad, aoa] of Object.entries(caseToSheets(c, defs.filter((d) => !d.draft)))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), ad); return sheetsToCase(XLSX, XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: true }), 'paket', defs) }
  it('derece, İnceleme Durumu, tespit ve tedbir gidip gelir; durum aynı kalır', () => {
    const c = dosya(TURLER.map((id, i) => giris(id, { incelemeDurumu: 'Yetersiz', st02: { derece: Object.keys(KARSILIK)[i], somutTespitler: ['T'], tedbirler: ['B'] } }))), r = cevir(c)
    const a = evaluateAll(c, S), b = evaluateAll(r.caseData, S)
    for (const id of TURLER) { const x = b.get(keyOf(id, 0))!; expect(x.result.durum, id).toBe(a.get(keyOf(id, 0))!.result.durum); expect(x.entry, id).toMatchObject({ incelemeDurumu: 'Yetersiz', st02: { somutTespitler: ['T'], tedbirler: ['B'] } }) }
    expect(r.report.warnings.join(' ')).not.toContain('nedensellik derecesi yok')
  })
  it('derecesiz satır alınır, uyarı verilir', () => {
    const r = cevir(dosya(TURLER.map((id) => giris(id, { incelemeDurumu: 'Yok' }))))
    expect(r.report.warnings.join(' ')).toContain('5 kartta İnceleme Durumu var, nedensellik derecesi yok'); expect(r.caseData.factorEntries.map((e) => e.incelemeDurumu)).toEqual(TURLER.map(() => 'Yok'))
  })
})

it('Excel kuralı profilleri paketten silinmedi', () => {
  expect(decideStatus(STATUS_PROFILE_BY_ID.get('kisi')!, 'Yok').durum).toBe('ETKEN'); expect(STATUS_PROFILE_BY_ID.get('kisi')!.excelFormula).toBeTruthy()
})

describe('kart metinleri (22.12.2026)', () => {
  it('2.2 Saat / Dakika kartının Tanım metni vardır; Boy-Kilo kartında #REF! görünmez, kartın değeri yazılır', () => {
    const r = evaluateAll(dosya([{ factorId: 'yol-cevre.saat-dakika', entityIndex: null }, { factorId: 'surucu.boyu-kilosu-ten-rengi', entityIndex: 0, incelemeDurumu: 'Yetersiz', selectedValue: 'Boyu' }] as never), S)
    expect(r.get(keyOf('yol-cevre.saat-dakika', null))!.result.aciklama).toMatch(/saat ve dakika/)
    const k = r.get(keyOf('surucu.boyu-kilosu-ten-rengi', 0))!.result.kazadaDurumu
    expect(k).not.toContain('#REF'); expect(k).toMatch(/^Boyu /)
  })
})
