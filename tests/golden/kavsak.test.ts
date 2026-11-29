import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS, mergeSettings } from '@/store/settingsStore'
import { KAVSAK_VARSAYILAN, mergeKavsakAyar } from '@/modules/kavsak/ayar'
import { gecisHakki, gorusDegerlendir, gorusUcgeni, ikilem, kavsakHesapla, konumHesapla, sariMin, tumKirmiziMin, type Taraf } from '@/modules/kavsak/compute'
import { cozumleHepsi } from '@/modules/gorus-fren-hiz/compute'
import { newCase, type CaseData } from '@/model/case'

/** Altın değerler: docs/moduller/kavsak-literatur.md §4.6 (Ö-1 … Ö-5). v = 50 km/sa = 13,8889 m/s. */
const v50 = 50 / 3.6
const ite = { t: 1.0, a: 3.05, g: 9.81 }

describe('Ö-1 Sinyal süresi (ITE kinematik)', () => {
  it('y_min = 3,2769 s; −%4 eğimde 3,6131 s; r_min = 1,872 s (W = 20, L = 6)', () => {
    expect(sariMin(v50, ite)).toBeCloseTo(3.2769, 4)
    expect(sariMin(v50, { ...ite, G: -0.04 })).toBeCloseTo(3.6131, 4)
    expect(tumKirmiziMin(v50, 20, 6)).toBeCloseTo(1.872, 4)
  })
})

describe('Ö-2 İkilem bölgesi (sarı 3 s)', () => {
  const p = { ...ite, tipII: [2.5, 5.5] as [number, number] }
  it('x = 35 m: duramazdı, sarıda girebilirdi; τ = 2,52 s', () => {
    const r = ikilem(35, v50, 3, p)
    expect(r.xDur).toBeCloseTo(45.512, 3); expect(r.xGec).toBeCloseTo(41.667, 3)
    expect(r.sinif).toBe('gecebilirdi'); expect(r.tau).toBeCloseTo(2.52, 3); expect(r.tipII).toBe(true)
  })
  it('x = 44 m: Tip I ikilem; τ = 3,168 s', () => {
    const r = ikilem(44, v50, 3, p)
    expect(r.sinif).toBe('ikilem'); expect(r.tau).toBeCloseTo(3.168, 3)
  })
  it('sürücü merceği (t 1,5 s, μ 0,7): durma 34,879 m → tam frenle durabilirdi', () => {
    const g = gorusDegerlendir({ v: 50, mu: 0.7, t: 1.5 })
    expect(g.durma).toBeCloseTo(34.879, 3)
    expect(44 >= g.durma).toBe(true)
  })
  it('seçenek ve durmalıydı sınıfları', () => {
    expect(ikilem(41, v50, 6, p).sinif).toBe('gecebilirdi')
    expect(ikilem(46, v50, 3.5, p).sinif).toBe('secenek') // 46 ≥ 45,51 ve 46 ≤ 48,61
    expect(ikilem(60, v50, 3, p).sinif).toBe('durmaliydi')
  })
})

describe('Ö-3 Görüş üçgeni (AASHTO Case B1)', () => {
  it('V 50, binek sola dönüş: ISD 104,17 m; 60 m → yetersiz, V_izin 28,8 km/sa', () => {
    const r = gorusUcgeni(50, 60, 'B1', 'binek', KAVSAK_VARSAYILAN)
    expect(r.tg).toBe(7.5); expect(r.gerekli).toBeCloseTo(104.17, 2); expect(r.yeterli).toBe(false); expect(r.vIzin).toBeCloseTo(28.8, 6)
  })
  it('t_g düzeltmeleri: 4 şeritte B1 +0,5 s; kombine B1 11,5 s; %5 yokuşta B2 +0,5 s', () => {
    expect(gorusUcgeni(50, 0, 'B1', 'binek', KAVSAK_VARSAYILAN, { anaYolSerit: 4 }).tg).toBeCloseTo(8.0, 9)
    expect(gorusUcgeni(50, 0, 'B1', 'kombine', KAVSAK_VARSAYILAN).tg).toBe(11.5)
    expect(gorusUcgeni(50, 0, 'B2', 'binek', KAVSAK_VARSAYILAN, { egim: 5 }).tg).toBeCloseTo(7.0, 9)
  })
})

describe('Ö-4 Kontrolsüz kavşak, karşılıklı durabilirlik (GFH işlevleriyle)', () => {
  it('A 50 km/sa: durma 34,879 m; 25 m görüşte duramazdı; v_max 39,24 km/sa · B 30 km/sa: 17,556 m', () => {
    const a = gorusDegerlendir({ v: 50, mu: 0.7, t: 1.5, gorus: 25 })
    expect(a.durma).toBeCloseTo(34.879, 3); expect(a.durabilirdi).toBe(false); expect(a.vMax!).toBeCloseTo(39.239, 3)
    expect(gorusDegerlendir({ v: 30, mu: 0.7, t: 1.5 }).durma).toBeCloseTo(17.556, 3)
  })
  it('sağdan gelen: A güney kolu (180°), B doğu kolu (90°) → B sağda; batı (270°) solda; kuzey karşıda', () => {
    expect(konumHesapla(180, 90, 20)).toBe('sag')
    expect(konumHesapla(180, 270, 20)).toBe('sol')
    expect(konumHesapla(180, 0, 20)).toBe('karsi')
    expect(konumHesapla(180, 185, 20)).toBe('ayni')
    expect(konumHesapla(0, 270, 20)).toBe('sag') // kuzeyden gelen (güneye giden) için batı kolu sağdadır
  })
})

const T = (p: Partial<Taraf>): Taraf => ({ ad: 'A', tur: 'arac', index: 0, kontrol: 'yok', hareket: 'Düz', ...p })
const A0 = (p: Partial<Taraf> = {}) => T({ ad: 'A', index: 0, ...p })
const B1 = (p: Partial<Taraf> = {}) => T({ ad: 'B', index: 1, ...p })

describe('Ö-5 Kural motoru (KTK 47 → 57 / Yönetmelik 109)', () => {
  const t = (A: Taraf, B: Taraf, konum: Parameters<typeof gecisHakki>[2] = 'sag') => gecisHakki(A, B, konum, KAVSAK_VARSAYILAN)
  const satirlar: [string, Taraf, Taraf, Parameters<typeof gecisHakki>[2], 'a' | 'b' | null, string | null][] = [
    ['1 görevli A\'ya "geç"', A0({ kontrol: 'gorevli', gorevli: 'Geç' }), B1({ kontrol: 'gorevli', gorevli: 'Dur' }), 'sag', 'a', 'gorevli'],
    ['2 A yeşil, B kırmızı', A0({ kontrol: 'isik', isik: 'izinli' }), B1({ kontrol: 'isik', isik: 'yasak' }), 'sag', 'a', 'isik'],
    ['3 A yeşilde sola dönüş, B karşıdan düz', A0({ kontrol: 'isik', isik: 'izinli', hareket: 'Sola dönüş' }), B1({ kontrol: 'isik', isik: 'izinli' }), 'karsi', 'b', 'isik-donus'],
    ['4 flaşör sarı A (yol ver), B ana yol', A0({ kontrol: 'yolver' }), B1({ kontrol: 'yok', anaYol: true }), 'sag', 'b', 'levha'],
    ['5 A DUR levhalı, B levhasız', A0({ kontrol: 'dur' }), B1(), 'sol', 'b', 'levha'],
    ['6 ikisi de DUR; B sağda', A0({ kontrol: 'dur' }), B1({ kontrol: 'dur' }), 'sag', 'b', 'c3-sagdan'],
    ['7 B ambulans (md. 71)', A0(), B1({ gecisUstunlugu: true }), 'sol', 'b', 'b1-gecis-ustunlugu'],
    ['8 dönel kavşak; B içeride', A0(), B1({ donelIcinde: true, hareket: 'Dönel kavşak içinde' }), 'sol', 'b', 'b6-donel'],
    ['9 A tali, B ana yol', A0({ taliYol: true }), B1({ anaYol: true }), 'sol', 'b', 'b5-tali'],
    ['10 A otopark çıkışı', A0({ hareket: 'Mülkten / izden çıkış' }), B1(), 'sol', 'b', 'b7-mulk'],
    ['11 A bisiklet, B otomobil', A0({ motorsuz: true }), B1(), 'sol', 'b', 'c1-motorsuz'],
    ['12 kollar tanımsız', A0(), B1(), null, null, null],
  ]
  for (const [ad, A, B, konum, hak, kural] of satirlar) it(ad, () => { const r = t(A, B, konum); expect(r.hak).toBe(hak); expect(r.kural).toBe(kural) })
  it('dayanak metni ayardan gelir', () => {
    expect(t(A0({ taliYol: true }), B1({ anaYol: true })).dayanak).toBe('KTK md. 57/1-b-5')
    const ozel = mergeKavsakAyar({ kurallar: { 'b5-tali': { etiket: 'X', dayanak: 'Özel dayanak' } } as never })
    expect(gecisHakki(A0({ taliYol: true }), B1({ anaYol: true }), 'sag', ozel).dayanak).toBe('Özel dayanak')
    expect(ozel.kurallar['c3-sagdan'].dayanak).toBe('KTK md. 57/1-c-2')
  })
  it('dönüş – doğru geçen (Yön. 109/b-8) ve yaya', () => {
    expect(t(A0({ hareket: 'Sağa dönüş' }), B1(), 'sol').kural).toBe('b8-donus')
    expect(gecisHakki(A0(), { ad: 'Y', tur: 'yaya', index: 0, kontrol: 'yok', yayaUygun: true }, null, KAVSAK_VARSAYILAN).hak).toBe('b')
    // kurala uymayan yaya: hak araçta, kural etiketi bunu açıkça söyler ("Kurala uygun geçen yaya" yazmaz)
    const u = gecisHakki(A0(), { ad: 'Y', tur: 'yaya', index: 0, kontrol: 'yok', yayaUygun: false }, null, KAVSAK_VARSAYILAN)
    expect([u.hak, u.kural]).toEqual(['a', 'yaya-uymayan']); expect(u.etiket).toMatch(/uymayan/)
  })
})

describe('Ayar birleştirme', () => {
  it('eski kayıtlı ayarda kavsak yok → varsayılan; kısmi değer korunur', () => {
    const s = mergeSettings({ enabledModules: ['gunes-etkenligi'], knownModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk'] } as never)
    expect(s.kavsak).toEqual(KAVSAK_VARSAYILAN)
    expect(s.enabledModules).toContain('kavsak')
    const k = mergeSettings({ kavsak: { ite: { t: 1.2 } } } as never).kavsak
    expect(k.ite).toEqual({ t: 1.2, a: 3.05, L: 6 })
    expect(k.tg.B1.kombine).toBe(11.5)
    expect(k.kusurAtfi).toBe(false)
  })
  it('kapatılmış modül yeniden açılmaz', () => {
    const s = mergeSettings({ enabledModules: ['gunes-etkenligi'], knownModules: [...DEFAULT_SETTINGS.knownModules] } as never)
    expect(s.enabledModules).not.toContain('kavsak')
  })
})

describe('Dosya analizi (kavsakHesapla)', () => {
  const dosya = (): CaseData => {
    const c = newCase('2.0.0', 'paket')
    c.kazaYeri.azamiHiz = 50
    c.modules.kavsak = { kollar: [{ ad: 'Güney', yon: 180, kontrol: 'Kontrol yok' }, { ad: 'Doğu', yon: 90, kontrol: 'Kontrol yok' }, { ad: 'Kuzey', yon: 0, kontrol: 'Kontrol yok' }, { ad: 'Batı', yon: 270, kontrol: 'Kontrol yok' }] }
    c.araclar = [{ cinsi: 'Otomobil', hiz: 50, kavsak: { kol: 1, hareket: 'Düz', gorusMesafesi: 25 } }, { cinsi: 'Otomobil', hiz: 30, kavsak: { kol: 2, hareket: 'Düz' } }]
    c.suruculer = [{ gfh: { tepkiSuresi: 1.5 } }, { gfh: { tepkiSuresi: 1.5 } }]
    return c
  }
  it('kontrolsüz dört kollu: 2. araç sağdan → 1. araç yol verir (57/1-c-2); görüş GFH μ ile', () => {
    const c = dosya()
    const r = kavsakHesapla(c, DEFAULT_SETTINGS)
    expect(r.sinif).toEqual(['Dört kollu kavşak', 'Kontrolsüz kavşak', 'Eşdeğer yol yaklaşımı'])
    expect(r.ciftler).toHaveLength(1)
    expect(r.ciftler[0].hak).toBe('b'); expect(r.ciftler[0].kural).toBe('c3-sagdan')
    const gfh = cozumleHepsi(c as never, DEFAULT_SETTINGS.gfh)[0]
    const beklenen = gorusDegerlendir({ v: 50, mu: gfh.girdi.mu!, t: 1.5, gorus: 25 })
    expect(r.araclar[0].gorus!.durma).toBeCloseTo(beklenen.durma, 9)
    expect(r.araclar[0].gorus!.vMax!).toBeCloseTo(beklenen.vMax!, 9)
    expect(r.sinyal).toBeNull()
  })
  it('ışıklı kavşak: sarı girilmezse varsayılan 3 s; 2. araç sarıda x = 44 m → ikilem; giriş 3,4 s → kırmızıda', () => {
    const c = dosya()
    const v = c.modules.kavsak as { kollar: Record<string, unknown>[]; sinyal?: Record<string, unknown> }
    v.kollar.forEach((k) => { k.kontrol = 'Işık' })
    v.sinyal = { W: 20 }
    c.araclar[0].kavsak = { kol: 1, hareket: 'Düz', isik: 'Yeşil' }
    c.araclar[1] = { cinsi: 'Otomobil', kavsak: { kol: 2, hareket: 'Düz', isik: 'Sarı', sariMesafe: 44 } }
    let r = kavsakHesapla(c, DEFAULT_SETTINGS)
    expect(r.sinyal!.yVarsayilan).toBe(true); expect(r.sinyal!.yMin).toBeCloseTo(3.2769, 4); expect(r.sinyal!.sariYeterli).toBe(false)
    expect(r.sinyal!.rMin).toBeCloseTo(1.872, 4)
    expect(r.araclar[1].ikilem!.sinif).toBe('ikilem')
    expect(r.ciftler[0].hak).toBeNull() // A yeşil, B sarıda ikilem (izinli) → faz çelişkisi
    ;(c.araclar[1].kavsak as Record<string, unknown>).girisZamani = 3.4
    r = kavsakHesapla(c, DEFAULT_SETTINGS)
    expect(r.araclar[1].giris).toBe('kirmizi')
    expect(r.ciftler[0].hak).toBe('a'); expect(r.ciftler[0].kural).toBe('isik')
  })
})
