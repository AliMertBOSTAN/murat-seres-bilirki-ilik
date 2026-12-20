import { describe, it, expect } from 'vitest'
import { ALL_FACTORS, FACTOR_BY_ID } from '@/content'
import { normalizeCase, type CaseData } from '@/model/case'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { caseToSheets, varlikAlanlari } from '@/lib/veriSablonu'
import { raporPlani } from '@/lib/rapor'
import { evaluateAll } from '@/engine/selectors'
import { oneriYamasi } from '@/engine/oneri'
import { varlikSil } from '@/engine/varlikSil'
import { BOLUMLER, BULGULAR, DURUM_BOLUMLERI, KANAATLER, KOLTUKLAR, type KemerVeri } from '@/modules/emniyet-kemeri/alanlar'
import { basamak, kemerHesapla, kemerKisileri } from '@/modules/emniyet-kemeri/compute'
import { kemerMetni, kemerRaporModeli } from '@/modules/emniyet-kemeri/rapor'
import { ARAC_KARTI, kemerOnerisi, SURUCU_KARTI, YOLCU_KARTI } from '@/modules/emniyet-kemeri'

const uygun = (...bolumler: (keyof typeof BOLUMLER)[]) => Object.fromEntries(bolumler.flatMap((b) => BOLUMLER[b].sorular.map((q) => [q.id, q.risk === 'Evet' ? 'Hayır' : 'Evet'])))
const dosya = (kemer: KemerVeri, tur: 'suruculer' | 'yolcular' = 'suruculer') => normalizeCase({ araclar: [{ plaka: 'P1' }], [tur]: [{ kemer }] } as never)
const hesap = (kemer: KemerVeri, tur: 'suruculer' | 'yolcular' = 'suruculer') => kemerHesapla(dosya(kemer, tur), tur, 0)
const puan = (k: ReturnType<typeof hesap>, id: string) => k.bolumler.find((b) => b.id === id)!.puan

describe('Emniyet Kemeri İncelemesi', () => {
  it('puan Excel gibi kusurlu cevapların ortalaması (kemer!AR:AR)', () => {
    // Örnek dosyadaki çocuk kullanım cevapları (S235:S241 hep Hayır; AR235:AR241 = 21, 22, 10, 8, 22, 19, 14) ve 11 nokta (yalnız 1. nokta Hayır → AR225 = 21)
    const c = hesap({ durum: 'cocuk', cevaplar: { ...uygun('cocukNokta'), c1: 'Hayır', ...Object.fromEntries(BOLUMLER.cocukKullanim.sorular.map((q) => [q.id, 'Hayır'])) } }, 'yolcular')
    expect(puan(c, 'cocukNokta')).toBe(21); expect(puan(c, 'cocukKullanim')).toBeCloseTo((21 + 22 + 10 + 8 + 22 + 19 + 14) / 7, 10)
    // Kilit bölümü (AR100 = 13, AR101 = 12; AR102 tutarsızlık #68 nedeniyle sayılmaz)
    expect(puan(hesap({ cevaplar: { ...uygun('mekanik'), m3: 'Hayır', m5: 'Evet' } }), 'mekanik')).toBe(12.5)
    expect([1, 5, 6, 12.5, 16, 21, 27].map(basamak)).toEqual(['çok düşük', 'çok düşük', 'düşük', 'orta', 'yüksek', 'çok yüksek', 'çok yüksek'])
  })
  it('kimlikler benzersiz; her durumun bölümleri tanımlı; puanlar 1–27', () => {
    const ids = [...Object.values(BOLUMLER).flatMap((b) => b.sorular.map((q) => q.id)), ...BULGULAR.map((b) => b.id)]
    expect(new Set(ids).size).toBe(ids.length)
    for (const bs of Object.values(DURUM_BOLUMLERI)) for (const b of bs) for (const q of BOLUMLER[b].sorular) { expect(q.puan).toBeGreaterThan(0); expect(q.puan).toBeLessThanOrEqual(27); expect(q.metin).toMatch(/\?$/) }
  })
  it('kilit kusuru "takılmadı" demek değildir; kanaat yalnız bilirkişiden gelir', () => {
    const k = hesap({ cevaplar: { m3: 'Hayır', m4: 'Hayır' } })
    expect(k.sistem).toBe('kusurlu'); expect(k.kanaat).toBeUndefined(); expect(k.bulgu).toBe('yok')
    const m = kemerMetni(k, '1. Sürücü')
    expect(m).toContain('kesin kanaat bildirilememiştir'); expect(m).not.toContain('kullanılmadığı değerlendirilmiştir')
    expect(kemerMetni(hesap({ cevaplar: { bIz: 'Evet' } }), '1. Sürücü')).toContain('kesin kanaat bildirilememiştir')
  })
  it('sistem: hepsi uygun → kusur yok; eksik ya da belirlenemeyen cevap → tamamlanmadı', () => {
    expect(hesap({ cevaplar: uygun('nokta', 'mekanik') }).sistem).toBe('saglam')
    expect(hesap({ cevaplar: uygun('nokta') }).sistem).toBe('eksik'); expect(hesap({ cevaplar: { ...uygun('nokta', 'mekanik'), m1: 'Belirlenemedi' } }).sistem).toBe('eksik')
    expect(hesap({}).sistem).toBe('bos'); expect(hesap({}).veriVar).toBe(false)
  })
  it('bulgular ve çelişki uyarıları', () => {
    const u = (v: KemerVeri) => hesap(v).uyarilar.join(' | ')
    expect(hesap({ cevaplar: { bIz: 'Evet', bFirlama: 'Evet' } }).bulgu).toBe('celiskili')
    expect(u({ kanaat: 'Kullanıldı', cevaplar: { bFirlama: 'Evet' } })).toContain('kullanılmadığını gösteriyor')
    expect(u({ kanaat: 'Kullanılmadı', cevaplar: { bAci: 'Evet' } })).toContain('kullanıldığını gösteriyor')
    expect(u({ kanaat: 'Kullanılmadı', not: 'x', cevaplar: { m3: 'Hayır', k1: 'Evet' } })).toMatch(/kullanım biçimi soruları.*Kemer sistemi kusurlu/)
    expect(u({ kanaat: 'Kullanıldı' })).toContain('gerekçesini yazın'); expect(u({ kanaat: 'Kullanıldı', cevaplar: { bIz: 'Evet' } })).toBe('')
    expect(u({ cevaplar: { bAci: 'Evet', m6: 'Hayır' } })).toContain('kazada kilitli kalmış')
  })
  it('koltuğa göre beklenen beden bulgusu; sürücüde her zaman sürücü koltuğu', () => {
    for (const k of KOLTUKLAR.filter((x) => x.id !== 'surucu')) expect(kemerMetni(hesap({ koltuk: k.id, cevaplar: { bIz: 'Evet' } }, 'yolcular'), '1. Yolcu')).toContain(k.iz)
    expect(hesap({ koltuk: 'sagOn' }).koltuk.id).toBe('surucu')
  })
  it('rapor metni bütün kanaat × sistem birleşimlerinde düzgün; kanun atfı ve kusur tayini yok', () => {
    for (const kanaat of [undefined, ...KANAATLER]) for (const cevaplar of [{}, uygun('nokta', 'mekanik'), { m1: 'Hayır', m2: 'Hayır', n1: 'Hayır' }, { bIz: 'Evet', bTemas: 'Evet', k1: 'Hayır' }]) {
      const c = dosya({ kanaat, cevaplar, not: 'n' }), hepsi = JSON.stringify(kemerRaporModeli(c))
      expect(hepsi).not.toMatch(/undefined|null|NaN|\{iz\}|\{temas\}|sayılı|kusurlu bulun|asli kusur|tali kusur/)
      expect(hepsi).toContain('kazanın oluşumunu değil')
    }
    expect(kemerRaporModeli(dosya({}))).toEqual([])
  })
  it('veri yoksa rapora girmez, varsa modül bölümü girer', () => {
    const var_ = (c: CaseData) => raporPlani(c, S, evaluateAll(c, S), { bolumler: {}, haricKartlar: new Set() }).some((b) => b.tur === 'modul' && b.m.manifest.id === 'emniyet-kemeri')
    expect(var_(dosya({}))).toBe(false); expect(var_(dosya({ kanaat: 'Kullanıldı' }))).toBe(true)
  })
  it('kart önerileri: kanaat seçilmeden kişi kartına öneri yok; kodlar kartta var; araç kartı aracın sürücüsünden', () => {
    expect(kemerOnerisi(dosya({ cevaplar: { bIz: 'Evet' } }), SURUCU_KARTI, 0)).toBeNull()
    expect(KANAATLER.map((kanaat) => kemerOnerisi(dosya({ kanaat }), SURUCU_KARTI, 0)!.incelemeDurumu)).toEqual(['Var', 'Yetersiz', 'Yok', 'Belirsiz'])
    expect(kemerOnerisi(dosya({ kanaat: 'Kullanılmadı' }, 'yolcular'), YOLCU_KARTI, 0)!.incelemeDurumu).toBe('Yok')
    const c = normalizeCase({ araclar: [{ surucu: 2 }, { surucu: 1 }], suruculer: [{}, { kemer: { kanaat: 'Kullanılmadı', cevaplar: { m3: 'Hayır' } } }] } as never)
    expect(kemerOnerisi(c, ARAC_KARTI, 1)).toBeNull()
    const y = oneriYamasi(FACTOR_BY_ID.get(ARAC_KARTI)!, undefined, kemerOnerisi(c, ARAC_KARTI, 0)!)
    expect(y.st02).toMatchObject({ sinif: 'Sistem mevcut ancak arızalı', incelemeDurumu: 'Sistem arızalı', somutTespitler: ['Kemer sistemi arızalı', 'Kemer kullanılmadığı tespit edildi'] }); expect(y.st02!.derece).toBeUndefined()
  })
  it('sürücü aracıyla anılır; kişi silinince veri kaymaz; Excel şablonunda sütunlar var', () => {
    const c = normalizeCase({ araclar: [{ plaka: 'P1', surucu: 2 }], suruculer: [{ adi: 'A' }, { adi: 'B', kemer: { kanaat: 'Kullanıldı' } }] } as never)
    expect(kemerKisileri(c).map((k) => k.ad)).toEqual(['1. Sürücü — A', '2. Sürücü — B (1. Araç — P1)'])
    varlikSil(c, 'suruculer', 0, () => undefined); expect(kemerHesapla(c, 'suruculer', 0).kanaat).toBe('Kullanıldı')
    const yollar = varlikAlanlari('yolcular').map((a) => a.path); expect(yollar).toContain('yolcular[].kemer.cevaplar.c11'); expect(new Set(yollar).size).toBe(yollar.length)
    expect(JSON.stringify(caseToSheets(c, ALL_FACTORS)['Sürücüler'])).toContain('Bilirkişi kanaati')
  })
})
