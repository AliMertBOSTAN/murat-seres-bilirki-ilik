import { describe, expect, it } from 'vitest'
import { SAMPLE_CASE } from '@/content'
import { DEFAULT_SETTINGS, mergeSettings } from '@/store/settingsStore'
import { normalizeCase, type CaseData } from '@/model/case'
import { sorumlulukHesapla, type SorumlulukVeri } from '@/modules/sorumluluk/compute'
import { suretIcin } from '@/lib/veriTablolari'
import { raporIstegi } from '@/lib/raporKayitlari'

// Kuralların kendisi: katsayı 1, KD yok (varsayılanlar: kurum-olcek.test)
const S = { ...DEFAULT_SETTINGS, sorumluluk: { ...DEFAULT_SETTINGS.sorumluluk, tespitKatsayisi: 1, kurumKd: 0 } }

/** Kurum / kuruluş tespitinin kusur puanı → Tespit, Kanaat ve Kusur Oranları */
const EKSIK = { 'tt-2': { durum: 'eksik', o: 4, s: 5 }, 'yat-10': { durum: 'silik', o: 3, s: 4 }, 'b-38': { durum: 'mevcut', o: 5, s: 5 } }
const kur = (kayitlar: object[], kurumlar: object[] = [], kuruluslar: object[] = []): CaseData => {
  const c = normalizeCase(structuredClone(SAMPLE_CASE) as never)
  c.modules = { ...c.modules, sorumluluk: { taraflar: { 'tespit-a': { sucunNevi: [3] }, 'tespit-k': { kazaHareketi: { '1.1': 2 } } } }, 'kacinma-mutalaa': { ...(c.modules['kacinma-mutalaa'] as object), kurumlar }, kurumlar: { kayitlar }, kuruluslar: { kayitlar: kuruluslar } }
  return c
}
const B = { id: 'a', ad: 'Örnek Belediyesi', tur: 't-kavsak', kalemler: EKSIK }
const taraf = (c: CaseData, key: string, s = S) => sorumlulukHesapla(c, s).taraflar.find((t) => t.key === key)

describe('tespit → kusur oranı', () => {
  it('uygunsuz kalemlerin puan toplamı kurumun puanı olur, hesaplanan oranı etkiler, toplam %100 kalır', () => {
    const c = kur([B]), once = sorumlulukHesapla(kur([]), S), r = sorumlulukHesapla(c, S), t = taraf(c, 'tespit-a')!
    expect(t).toMatchObject({ ad: 'Örnek Belediyesi', cins: 'kurum', S: 32, AA: 32 }); expect(t.hesaplananOran).toBeGreaterThan(0)
    expect(r.taraflar.reduce((a, x) => a + x.hesaplananOran, 0)).toBeCloseTo(100); expect(r.taraflar[0].hesaplananOran).toBeLessThan(once.taraflar[0].hesaplananOran)
  })
  it('kuruluş ayrı taraf olur ve kuruluş metinlerini kullanır; puanı olmayan tespit 0 puanla, uyarıyla girer', () => {
    const c = kur([{ ...B, kalemler: { 'b-38': { durum: 'mevcut' } } }], [], [{ id: 'k', ad: 'Dağıtım AŞ', tur: 'pano-elektrik', kalemler: { 'kr-01': { durum: 'hatali', o: 5, s: 3 } } }])
    expect(taraf(c, 'tespit-a')).toMatchObject({ S: 0, etiket: 'KUSURSUZ' }); expect(taraf(c, 'tespit-a')!.uyarilar).toHaveLength(1); expect(taraf(c, 'tespit-k')).toMatchObject({ S: 15, cins: 'kurulus' })
  })
  it('kaçınma sayfasındaki aynı kurumla birleşir: temel boşsa tespit × bilgi süresi, elle yazılmışsa o; iki kez sayılmaz', () => {
    const bos = kur([B], [{ kurum: ' örnek  belediyesi', bilgiSuresi: '12 Ay' }]); expect(taraf(bos, 'kurum-0')!.S).toBeCloseTo(54.4); expect(taraf(bos, 'tespit-a')).toBeUndefined()
    const elle = kur([B], [{ kurum: 'Örnek Belediyesi', temelKusur: 426, bilgiSuresi: 'Belirsiz' }]); expect(taraf(elle, 'kurum-0')).toMatchObject({ S: 426 }); expect(taraf(elle, 'kurum-0')!.uyarilar.join()).toContain('32')
    // Kaçınmada kuruluş diye yazılmış olsa da aynı kurumdur
    const oteki = kur([B], [{ tur: 'kurulus', kurum: 'Örnek Belediyesi', temelKusur: 5 }]); expect(taraf(oteki, 'tespit-a')).toBeUndefined(); expect(taraf(oteki, 'kurum-0')!.S).toBe(5)
  })
  it('aynı adlı iki tespit tek taraf; tarafa girilen oran ad kaçınmaya eklenince kaybolmaz', () => {
    expect(taraf(kur([B, { ...B, id: 'b', ad: 'ÖRNEK BELEDİYESİ' }]), 'tespit-a')!.S).toBe(64)
    const c = kur([B], [{ kurum: 'Örnek Belediyesi' }]); (c.modules.sorumluluk as SorumlulukVeri).taraflar = { 'tespit-a': { oran: 20 } }; expect(taraf(c, 'kurum-0')!.sonOran).toBe(20)
  })
  it('katsayı çarpar, 0 etkisizleştirir; modül kapalıysa katılmaz; eski ayarda varsayılan katsayı', () => {
    const k = (n: number) => ({ ...S, sorumluluk: { ...S.sorumluluk, tespitKatsayisi: n } })
    expect(taraf(kur([B]), 'tespit-a', k(2))!.S).toBe(64); expect(taraf(kur([B]), 'tespit-a', k(0))!.S).toBe(0)
    expect(taraf(kur([B]), 'tespit-a', { ...S, enabledModules: S.enabledModules.filter((m) => m !== 'kurumlar') })).toBeUndefined()
    expect(mergeSettings({ sorumluluk: { carpanKullan: false } } as never).sorumluluk).toMatchObject({ carpanKullan: false, tespitKatsayisi: 5.6 })
  })
  it('Suçun Nevi doldurulmadan tabloya girmez, bekleyenlerde adı ve bilgisiyle durur; doldurulunca geçer', () => {
    const c = kur([B, { id: 'bos' }]); c.modules.sorumluluk = {}
    const r = sorumlulukHesapla(c, S); expect(r.taraflar.some((t) => t.key.startsWith('tespit'))).toBe(false); expect(r.bekleyenler).toHaveLength(1)
    expect(r.bekleyenler[0]).toMatchObject({ ad: 'Örnek Belediyesi', tespit: { puan: 32, turler: ['Üç Yönlü / T-Kavşak'] } }); expect(r.bekleyenler[0].tespit!.kalemler[0]).toMatch(/^TT-2 Dur Levhası \(eksik, 20 puan\)|^YAT-10|^TT-2/)
    c.modules.sorumluluk = { taraflar: { 'tespit-a': { kazaHareketi: { '1.1': 3 } } } }; const d = sorumlulukHesapla(c, S); expect(d.bekleyenler).toEqual([]); expect(d.taraflar.find((t) => t.key === 'tespit-a')!.ad).toBe('Örnek Belediyesi')
  })
  it('önceden alınmış suret eski oranlarla kalır, yeni suret tespiti içerir', () => {
    expect(taraf(suretIcin(kur([B])), 'tespit-a')).toBeUndefined()
    const yeni = JSON.parse(JSON.stringify((raporIstegi(kur([B])) as unknown as { snapshot: CaseData }).snapshot)) as CaseData; expect(taraf(suretIcin(yeni), 'tespit-a')).toBeDefined()
  })
})
