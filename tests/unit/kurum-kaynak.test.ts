import { describe, expect, it } from 'vitest'
import ilIlce from '@data/reference/il-ilce.json'
import { SAMPLE_CASE } from '@/content'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { normalizeCase, type CaseData } from '@/model/case'
import { kusurKimligi, kusurMetni } from '@/lib/kusurMetinleri'
import { kurumAdaylari, yetkiliSatiri } from '@/modules/kurum-tespit/kaynak'
import { mutalaaMetni, tespitHesapla } from '@/modules/kurum-tespit/compute'
import { tespitKusurlari } from '@/modules/kurum-tespit/kusur'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'

// Kuralların kendisi: katsayı 1, KD yok (varsayılanlar: kurum-olcek.test)
const S = { ...DEFAULT_SETTINGS, sorumluluk: { ...DEFAULT_SETTINGS.sorumluluk, tespitKatsayisi: 1, kurumKd: 0 } }

const dosya = (il?: string, ilce?: string, modules = {}): CaseData => { const c = normalizeCase(structuredClone(SAMPLE_CASE) as never); c.dosya = { ...c.dosya, il, ilce }; c.modules = modules; (c as unknown as { normatif: unknown }).normatif = {}; return c }
const ad = (c: CaseData, t: 'kurum' | 'kurulus', s = S) => kurumAdaylari(c, s, t).map((x) => x.ad)
const R = { id: 'a', ad: 'X', tur: 't-kavsak', kalemler: { 'tt-2': { durum: 'eksik' as const, o: 4, s: 5 } } }

describe('hazır kurum ve kuruluşlar', () => {
  it('kaza yerine göre: büyükşehir, il merkezi, il yok', () => {
    expect(ad(dosya('Ankara', 'Ayaş'), 'kurum')).toEqual(['Karayolları Genel Müdürlüğü', 'Ankara Büyükşehir Belediyesi', 'Ayaş Belediyesi'])
    expect(ad(dosya('Bolu', 'Merkez'), 'kurum')).toEqual(['Karayolları Genel Müdürlüğü', 'Bolu Belediyesi', 'Bolu İl Özel İdaresi'])
    expect(ad(dosya('İstanbul', 'Kadıköy'), 'kurulus')).toEqual(['BEDAŞ', 'AYEDAŞ', 'PTT']); expect(ad(dosya(), 'kurum')).toEqual([])
    expect(ad(dosya('Ankara'), 'kurum')).toEqual(['Karayolları Genel Müdürlüğü', 'Ankara Büyükşehir Belediyesi'])
  })
  it('81 ilin her birinde tek dağıtım şirketi (İstanbul iki)', () => {
    const l = kusurMetni({}, 'tespit-yetkili', 'kurulus').filter((x) => !x.startsWith('PTT'))
    for (const il of Object.keys((ilIlce as unknown as { data: object }).data)) expect([il, l.filter((x) => yetkiliSatiri(x, il)).length]).toEqual([il, il === 'İstanbul' ? 2 : 1])
  })
  it('dosyada geçenler tarafına göre gelir; eklenmiş olan yeniden önerilmez; liste yöneticiden', () => {
    const c = dosya('Ankara', 'Ayaş', { 'kacinma-mutalaa': { kurumlar: [{ kurum: 'Yol İşleri AŞ', sube: 'Bakım' }, { tur: 'kurulus', kurum: 'Kazı AŞ' }] }, kurumlar: { kayitlar: [{ id: '1', ad: 'AYAŞ  belediyesi' }] } })
    ;(c as unknown as { normatif: unknown }).normatif = { kayit: { 'isrnk-levha': { sorumluKurum: 'Levha Kurumu' }, 'cvnk-ptt-panosu': { sorumluKurum: 'Pano Sahibi' } } }
    expect(kurumAdaylari(c, S, 'kurum')[0]).toMatchObject({ ad: 'Yol İşleri AŞ', birim: 'Bakım', yer: false })
    expect(ad(c, 'kurum')).toEqual(expect.arrayContaining(['Levha Kurumu'])); expect(ad(c, 'kurum')).not.toContain('Ayaş Belediyesi'); expect(ad(c, 'kurulus').slice(0, 2)).toEqual(['Kazı AŞ', 'Pano Sahibi'])
    const s = { ...S, listOverrides: { ...S.listOverrides, [kusurKimligi('tespit-yetkili', 'kurum')]: ['Karayolları 4. Bölge Müdürlüğü: Ankara', 'Öteki: Bolu'] } }
    expect(ad(dosya('Ankara', 'Ayaş'), 'kurum', s)).toEqual(['Karayolları 4. Bölge Müdürlüğü'])
  })
})
describe('katsayılar ve puan hesabı', () => {
  const s = (p: object) => ({ ...S, sorumluluk: { ...S.sorumluluk, ...p } })
  it('kuruluş katsayısı ayrı; boşsa kurumunki', () => {
    const c = dosya('Ankara', '', { kurumlar: { kayitlar: [R] }, kuruluslar: { kayitlar: [{ id: 'k', ad: 'Y', tur: 'pano-elektrik', kalemler: { 'kr-01': { durum: 'hatali', o: 5, s: 3 } } }] } })
    const p = (x: object) => tespitKusurlari(c, s(x)).map((t) => t.puan)
    expect(p({ tespitKatsayisi: 2 })).toEqual([40, 30]); expect(p({ tespitKatsayisi: 2, kurulusKatsayisi: 3 })).toEqual([40, 45]); expect(p({ kurulusKatsayisi: 0 })).toEqual([20, 0])
  })
  it('bilgi süresi çarpanı ayardan; değişmeyenler paketteki', () => {
    const c = dosya('Ankara', '', { 'kacinma-mutalaa': { kurumlar: [{ kurum: 'X', temelKusur: 100, bilgiSuresi: '12 Ay' }] } }), S0 = (x: object) => sorumlulukHesapla(c, s(x)).taraflar.find((t) => t.key === 'kurum-0')!.S
    expect(S0({})).toBeCloseTo(170); expect(S0({ bilgiSuresi: { '12 Ay': 3 } })).toBeCloseTo(300); expect(S0({ bilgiSuresi: { '1 Ay': 3 } })).toBeCloseTo(170)
  })
  it('hesap cümlesi yalnız istenince mütalaaya eklenir', () => {
    const x = tespitHesapla(R, S, 'kurum'), yok = mutalaaMetni(R, x, S, 'kurum'); expect(yok).not.toContain('kusur puanı')
    expect(mutalaaMetni({ ...R, hesapMetni: true }, x, s({ tespitKatsayisi: 1.5 }), 'kurum')).toBe(`${yok} Kalem puanlarının toplamı 20, katsayı 1,5 alınarak kusur puanı 30 olarak hesaplanmıştır.`)
  })
})
