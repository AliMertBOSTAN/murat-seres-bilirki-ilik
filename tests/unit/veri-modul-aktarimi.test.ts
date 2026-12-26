import { describe, it, expect, vi } from 'vitest'
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import { aracFrenIzi, aracHizi, okunamayanHiz } from '@/engine/aracOlcu'
import { normalizeCase, type CaseData } from '@/model/case'
import { bagilHizOnerisi, aynaAnalizi } from '@/modules/ayna/compute'
import { aynaAyari } from '@/modules/ayna/rapor'
import { kemerHesapla, koltukOku } from '@/modules/emniyet-kemeri/compute'
import { cozumleHepsi } from '@/modules/gorus-fren-hiz/compute'
import { gfhRaporModeli } from '@/modules/gorus-fren-hiz/rapor'
import { computeGunes, gunesHizi } from '@/modules/gunes-etkenligi/compute'
import { izAnalizi } from '@/modules/iz-analizi/compute'
import { IZ_VARSAYILAN } from '@/modules/iz-analizi/ayar'
import { kacinmaOlcusu } from '@/modules/kacinma-mutalaa/compute'
import { kacinmaRaporVerisi } from '@/modules/kacinma-mutalaa/ReportSection'
import { kavsakHesapla } from '@/modules/kavsak/compute'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'

const dosya = (x: Record<string, unknown>): CaseData => normalizeCase({ kazaYeri: { tarih: '2025-06-14', saat: '18:00', azamiHiz: 50, konum: { lat: 40, lon: 32 } }, yolCevre: { yolYuzeyi: 'Kuru' }, ...x } as never)
const tek = (arac: Record<string, unknown>, surucu: Record<string, unknown> = {}) => dosya({ araclar: [{ cinsi: 'Otomobil', seyirYonu: 90, ...arac }], suruculer: [surucu] })
const gfh = (c: CaseData) => cozumleHepsi(c as never, S.gfh)

describe('Araç hızı ve fren izi: yazılış biçimleri', () => {
  it.each([[70, 70], ['70', 70], ['70,5', 70.5], ['70 km/sa', 70], ['70 km/s', 70], ['70km/h', 70], ['1.070,5 km/saat', 1070.5], ['70-80', undefined], ['20 m/s', undefined], ['', undefined], [undefined, undefined]])('%s → %s', (v, n) => expect(aracHizi({ hiz: v })).toBe(n))
  it('fren izi birimiyle okunur; cm tahmin edilmez', () => {
    expect(aracFrenIzi({ frenUzunlugu: '20,5 m' })).toBe(20.5); expect(aracFrenIzi({ frenUzunlugu: '20 metre' })).toBe(20); expect(aracFrenIzi({ frenUzunlugu: '20 cm' })).toBeUndefined()
    expect(okunamayanHiz({ hiz: '70-80' })).toBe('70-80'); expect(okunamayanHiz({ hiz: '70 km/sa' })).toBeUndefined()
  })
})

describe('Veri Girişi → modüller', () => {
  it('birimli yazılan hız kavşak ve güneş modülüne ulaşır', () => {
    const c = tek({ hiz: '72 km/sa' })
    expect(kavsakHesapla(c, S).araclar[0].hiz).toBe(72)
    expect(computeGunes(c, S).araclar[0].g!.reaksiyonMesafesiNormal).toBeCloseTo(20 * S.gunes.varsayilanReaksiyon)
  })
  it('güneş: araç hızı yoksa kamera hızı ve sürücünün tepki süresi; hiçbiri yoksa varsayılan', () => {
    expect(gunesHizi(tek({}, { gfh: { kameraMesafe: 20, kameraSure: 1, tepkiSuresi: '2' } }), 0, S)).toEqual({ hiz: 72, kaynak: 'kamera', reaksiyon: 2 })
    expect(gunesHizi(tek({ hiz: 60 }, { gfh: { kameraMesafe: 20, kameraSure: 1 } }), 0, S)).toMatchObject({ hiz: 60, kaynak: 'arac' })
    expect(gunesHizi(tek({}), 0, S)).toEqual({ hiz: 50, kaynak: 'varsayilan', reaksiyon: S.gunes.varsayilanReaksiyon })
  })
  it('görüş / fren izi / hız: araçtaki fren uzunluğu hesaba girer, modüldeki değer önceliklidir; iz analizi de görür', () => {
    const c = tek({ frenUzunlugu: '20 m' }), a = gfh(c)[0]
    expect(a.kaynak.frenIzi).toBe('arac'); expect(a.sonuc).toEqual(gfh(tek({}, { gfh: { frenIzi: 20 } }))[0].sonuc)
    expect(izAnalizi(c, S.gfh, IZ_VARSAYILAN).gfh).toHaveLength(1)
    expect(gfh(tek({ frenUzunlugu: 20 }, { gfh: { frenIzi: 12 } }))[0]).toMatchObject({ girdi: { frenIzi: 12 }, kaynak: { frenIzi: 'girildi' } })
    const metin = (iz: number) => gfh(tek({ frenUzunlugu: 20 }, { gfh: { frenIzi: iz } }))[0].uyarilar.map((u) => u.metin).join()
    expect(metin(12)).toContain('iki yerde farklı'); expect(metin(20)).not.toContain('iki yerde farklı')
  })
  it('araç hızıyla durma mesafesi raporda ayrı satırdır; kamera hızı sütununa karışmaz', () => {
    const c = tek({ hiz: '72' }, { gfh: { gorusMesafesi: 50 } }), a = gfh(c)[0]
    expect(a.sonuc.kameraHiz).toBe(''); expect(a.aracHiz!.tepkiMesafesi).toBeCloseTo(20 * S.gfh.tepkiSuresi)
    expect(JSON.stringify(gfhRaporModeli(c, S))).toContain('Araç bilgilerindeki hız')
    expect(JSON.stringify(gfhRaporModeli(tek({}, { gfh: { gorusMesafesi: 50 } }), S))).not.toMatch(/Araç bilgilerindeki/)
  })
  it('sürücü başka araçtaysa o aracın değerleri alınır; Aranmadı alan aktarılmaz', () => {
    const c = dosya({ araclar: [{ surucu: 2, hiz: 40, frenUzunlugu: 5 }, { surucu: 1, hiz: 90, frenUzunlugu: 30 }], suruculer: [{}, {}] })
    expect(gfh(c).map((a) => [a.aracHiz!.hiz, a.girdi.frenIzi])).toEqual([[90, 30], [40, 5]])
    c.aranmadi = ['araclar[1].hiz', 'araclar[1].frenUzunlugu']
    expect(gfh(c)[0].aracHiz).toBeUndefined(); expect(gfh(c)[0].girdi.frenIzi).toBeUndefined()
  })
  it('okunamayan hız sessizce atlanmaz', () => expect(gfh(tek({ hiz: '70-80' }))[0].uyarilar.map((u) => u.metin).join()).toContain('"70-80" sayıya çevrilemedi'))
  it('kaçınma: y ve t boşsa kamera ölçümü; biri bile yazıldıysa modüldeki kalır', () => {
    const s = { gfh: { kameraMesafe: '7,5', kameraSure: '0,5' } }
    expect(kacinmaOlcusu({}, s)).toEqual({ y: 7.5, t: 0.5, kamera: true })
    expect(kacinmaOlcusu({ aldigiYol: 9 }, s)).toEqual({ y: 9, t: undefined, kamera: false })
    const c = tek({}, s); c.modules['kacinma-mutalaa'] = { suruculer: [{}] }
    expect(kacinmaRaporVerisi(c, S).kisiler[0].r.hizKmS).toBeCloseTo(54)
  })
  it('ayna: bağıl hız araç hızlarından önerilir, kendiliğinden yazılmaz; tepki süresi sürücüden gelir', () => {
    const c = dosya({ araclar: [{ hiz: 50 }, { hiz: '70 km/sa' }], suruculer: [{ reaksiyonSuresi: '1,8' }] })
    expect(bagilHizOnerisi(c, 0)).toEqual({ vx: 20, vy: 0, hedef: 1, yonlu: false })
    c.araclar[0].seyirYonu = 0; c.araclar[1].seyirYonu = 90
    expect(bagilHizOnerisi(c, 0)).toEqual({ vx: -50, vy: -70, hedef: 1, yonlu: true })
    c.araclar[0].ayna = { hedef: '1. Yaya' }
    expect(bagilHizOnerisi(c, 0)).toBeNull()
    expect(aynaAnalizi(c, 0, aynaAyari(S), 1).tepki).toBe(1.8)
  })
  it('kemer: yolcunun oturduğu yer koltuğa çevrilir; açık değilse seçilmemiş kalır', () => {
    expect(['Sağ ön', 'ARKA SAĞ', 'sol arka koltuk', 'arka orta', 'arka', 'otobüs sağ arka', 'Sürücü yanı', ''].map(koltukOku)).toEqual(['sagOn', 'sagArka', 'solArka', 'ortaArka', undefined, undefined, undefined, undefined])
    const c = dosya({ yolcular: [{ aractaYer: 'Sol arka' }, { aractaYer: 'Sol arka', kemer: { koltuk: 'sagOn' } }, {}] })
    expect([0, 1, 2].map((i) => { const k = kemerHesapla(c, 'yolcular', i); return [k.koltuk.id, k.koltukBelli] })).toEqual([['solArka', true], ['sagOn', true], ['sagOn', false]])
  })
})
