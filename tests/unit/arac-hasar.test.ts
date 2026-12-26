/** Araç Hasar Şeması: parça tabloları, çizimler, hesap, rapora isteğe bağlı giriş, istatistik */
import { describe, expect, it } from 'vitest'
import { normalizeCase, type CaseData } from '@/model/case'
import { evaluateAll } from '@/engine/selectors'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { raporPlani } from '@/lib/rapor'
import { tutanakPlani } from '@/lib/tutanak'
import { etiketleyici, istatistikKaydi, LISTE_DISI, ozetle } from '@/lib/sistemIstatistigi'
import { SOZLUK } from '@/lib/istatistikSozlugu'
import { AILE, AILELER, HASAR_TURLERI, SIDDET } from '@/modules/arac-hasar/veri'
import { aracHasari, aracSemalari, cinstenSema, hasarGrubu, hasarKodu, parcaBolgesi, parcaTurleri, semaHesapla, yuzdeMetni } from '@/modules/arac-hasar/compute'
import { cizilenParcalar, gorunusler } from '@/modules/arac-hasar/sema'
import { degerKarsiligi, hasarRaporModeli, tutar } from '@/modules/arac-hasar/rapor'

const S = DEFAULT_SETTINGS
const ON_SAG = { 'on-tampon': { t: ['kirik'] }, 'sag-far': { t: ['kirik'] }, 'motor-kaputu': { t: ['ezik'] }, 'sag-on-camurluk': { t: ['ezik'] }, 'on-panel-sogutma': { t: ['egilme'] }, 'hava-yastigi-emniyet': { t: ['acilma'] } }
const dosya = (arac: object, ek: object = {}): CaseData => normalizeCase({ id: 'd1', araclar: [arac], factorEntries: [], dosya: { il: 'Ankara', ...ek } } as never)
const kaza = dosya({ cinsi: 'Otomobil', hasar: { isaretler: { otomobil: ON_SAG } } })

describe('araç şemaları', () => {
  it('her türde paylar 100, kimlik ve adlar benzersiz, her parçada en az bir hasar türü ve bir bölge', () => {
    for (const a of AILELER) {
      expect(a.parcalar.reduce((t, p) => t + p.pay, 0), a.id).toBeCloseTo(100, 6)
      expect(new Set(a.parcalar.map((p) => p.id)).size, a.id).toBe(a.parcalar.length); expect(new Set(a.parcalar.map((p) => p.ad)).size, a.id).toBe(a.parcalar.length)
      for (const p of a.parcalar) { expect(parcaTurleri(p).length).toBeGreaterThan(3); expect(parcaBolgesi(p, a.id)).toBeTruthy(); if (p.id.startsWith('sag-')) expect(a.parcalar.some((x) => x.id === p.id.replace('sag-', 'sol-')) || p.id === 'sag-surgulu-kapi', `${a.id} ${p.id}`).toBe(true) }
    }
    for (const m of Object.values(SIDDET)) for (const v of Object.values(m)) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1) }
  })
  it('çizimdeki her şekil gerçek bir parçadır; cam, lamba, teker ve plastik dış parçaların hepsi çizilidir', () => {
    for (const a of AILELER) {
      const cizilen = cizilenParcalar(a.id), idler = new Set(a.parcalar.map((p) => p.id))
      expect([...cizilen].filter((p) => !idler.has(p)), a.id).toEqual([])
      expect(a.parcalar.filter((p) => ['cam', 'lamba', 'lastik-jant', 'plastik'].includes(p.malzeme) && !cizilen.has(p.id)), a.id).toEqual([])
      for (const g of gorunusler(a.id)) for (const s of g.sekiller) expect(s.d, `${a.id} ${g.id} ${s.p}`).not.toMatch(/NaN|undefined/)
    }
    // Sağ yanda sol parça, sol yanda sağ parça yoktur
    for (const a of AILELER) for (const g of gorunusler(a.id)) { if (g.id === 'sag') expect(g.sekiller.some((s) => s.p.startsWith('sol-'))).toBe(false); if (g.id === 'sol') expect(g.sekiller.some((s) => s.p.startsWith('sag-'))).toBe(false) }
  })
  it('araç cinsi listesinin her değeri doğru şemaya gider; belirsiz cinste şema seçilmez', () => {
    const e = Object.fromEntries(SOZLUK.aracCinsi.degerler.map((x) => [x, cinstenSema(x)]))
    expect(Object.entries(e).filter(([, v]) => !v.aile).map(([k]) => k)).toEqual(['Römorklu araç', 'Özel amaçlı araç', 'Kolluk/görev aracı', 'Tehlikeli madde taşıyan araç', 'Diğer', 'Belirlenemedi'])
    expect(e['Motorlu bisiklet'].aile).toBe('motosiklet'); expect(e.Bisiklet.aile).toBe('bisiklet'); expect(e.Kamyonet.aile).toBe('kamyonet'); expect(e['İş makinesi'].aile).toBe('is-makinesi')
    expect(aracSemalari({ cinsi: 'Çekici + yarı römork' })).toEqual(['cekici', 'romork']); expect(aracSemalari({ cinsi: 'Çekici + yarı römork', hasar: { romork: false } })).toEqual(['cekici'])
    expect(aracSemalari({ cinsi: 'Otomobil', hasar: { sema: 'minibus' } })).toEqual(['minibus']); expect(aracSemalari({})).toEqual([])
  })
})

describe('hasar payı', () => {
  it('pay × en ağır tür toplanır; derece yalnız kademeli türü etkiler, 1 aşılmaz', () => {
    expect(semaHesapla('otomobil', ON_SAG).oran).toBeCloseTo(9.1, 6)
    expect(semaHesapla('otomobil', { 'arka-tampon': { t: ['cizik', 'ezik'] } }).oran).toBeCloseTo(1.4 * 0.35, 6)
    expect(semaHesapla('otomobil', { 'arka-tampon': { t: ['ezik'], d: 'agir' } }).oran).toBeCloseTo(1.4 * 0.35 * 1.33, 6)
    expect(semaHesapla('otomobil', { 'arka-tampon': { t: ['kirik'], d: 'agir' } }).oran).toBeCloseTo(1.4 * 0.9, 6)
    // Aynı hasar, araç türüne göre farklı pay
    expect(semaHesapla('motosiklet', { 'on-teker': { t: ['kirik'] } }).oran).toBeCloseTo(4, 6)
  })
  it('bütün parçalar kopuksa 100’ü aşmaz; tanınmayan parça, tür ve o malzemede olmayan tür atılır', () => {
    for (const a of AILELER) expect(semaHesapla(a.id, Object.fromEntries(a.parcalar.map((p) => [p.id, { t: HASAR_TURLERI.map((t) => t.id), d: 'agir' }]))).oran, a.id).toBeCloseTo(100, 6)
    expect(semaHesapla('otomobil', { yok: { t: ['kirik'] }, 'on-cam': { t: ['ezik'] }, 'sag-far': { t: ['bilinmez'] }, 'motor-kaputu': 'x' }).satirlar).toEqual([])
    expect(aracHasari({ cinsi: 'Otomobil', hasar: 'bozuk' })[0].oran).toBe(0)
  })
  it('yönetici payı ve ağırlığı değiştirince hesap değişir; toplam 100 değilse oranlanır; geçersiz değer sayılmaz', () => {
    const h = (ayar: object) => semaHesapla('otomobil', { 'on-cam': { t: ['kirik'] } }, ayar as never).oran
    expect(h({ pay: { otomobil: { 'on-cam': 11.2 } } })).toBeCloseTo((11.2 / 110) * 100, 6)
    expect(h({ siddet: { cam: { kirik: 0.5 } } })).toBeCloseTo(0.6, 6)
    expect(h({ pay: { otomobil: { 'on-cam': -5 } }, siddet: { cam: { kirik: 9 } } })).toBeCloseTo(1.2, 6)
  })
  it('yazım ve araç değeri', () => {
    expect(['250.000', '250000', '1.250.000,50 TL', '12.5', 'bilinmiyor', ''].map(tutar)).toEqual([250000, 250000, 1250000.5, undefined, undefined, undefined])
    expect([0.49, 9.1, 0.01, 100].map(yuzdeMetni)).toEqual(['%0,5', '%9,1', '%0,1’den az', '%100'])
    const a = { cinsi: 'Otomobil', hasar: { isaretler: { otomobil: ON_SAG }, deger: '1.000.000' } }
    expect(degerKarsiligi(a, aracHasari(a))).toBe('91.000 TL')
    expect(degerKarsiligi({ ...a, hasar: { ...a.hasar, deger: '' } }, aracHasari(a))).toBeNull()
  })
})

describe('rapor ve tutanak', () => {
  const raporda = (c: CaseData, bolumler: Record<string, boolean>) => raporPlani(c, S, evaluateAll(c, S), { bolumler, haricKartlar: new Set() }).some((b) => b.tur === 'modul' && b.m.manifest.id === 'arac-hasar')
  it('yalnız seçilince girer; hasar yoksa seçilse de girmez', () => {
    expect(raporda(kaza, {})).toBe(false); expect(raporda(kaza, { 'modul-arac-hasar': true })).toBe(true)
    expect(raporda(dosya({ cinsi: 'Otomobil' }), { 'modul-arac-hasar': true })).toBe(false)
    const t = dosya(kaza.araclar[0], { raporTuru: 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI' })
    const tut = (b: Record<string, boolean>) => JSON.stringify(tutanakPlani(t, S, { bolumler: b, haricKartlar: new Set() }, new Date(0)))
    expect(tut({})).not.toContain('Hasarlı parça'); expect(tut({ 'tut-modul-arac-hasar': true })).toContain('Hasarlı parça')
  })
  it('metinde parça, tür, pay ve çekince var; ağır hasar kararı verilmez', () => {
    const m = JSON.stringify(hasarRaporModeli(kaza, S))
    for (const x of ['1. Araç — Otomobil', 'Ön tampon ve panjur — kırık', '%9,1', 'Eksperin onarım bedeli tespiti yerine geçmez', 'tek başına aracın ağır hasarlı olduğunu göstermez']) expect(m).toContain(x)
  })
})

describe('sistem istatistiği', () => {
  it('oran grubu, bölge, parça ve tür kaydedilir; oran yayındaki katsayılarla gruplanır', () => {
    const k = istatistikKaydi(kaza)!, o = ozetle([k], etiketleyici()).alanlar
    expect(o.hasarOrani.degerler).toEqual([['%5–10', 1]]); expect(o.hasarBolgesi.degerler.map(([x]) => x).sort()).toEqual(['Mekanik, iç aksam ve diğer', 'Sağ yan', 'Ön'].sort())
    expect(o.hasarParcasi.degerler).toContainEqual(['Ön tampon ve panjur', 1]); expect(o.hasarTuru.degerler.map(([x]) => x)).toContain('Açılmış')
    expect(ozetle([k], etiketleyici({ hasar: { siddet: { mekanik: { acilma: 0.01 }, lamba: { kirik: 0.01 } } } })).alanlar.hasarOrani.degerler).toEqual([['%1–5', 1]])
    expect(istatistikKaydi(dosya({ cinsi: 'Otomobil' }))!.d.hasarOrani).toBeUndefined()
  })
  it('araç değeri ve not kayda girmez; bozuk kod "Listede olmayan"', () => {
    const k = istatistikKaydi(dosya({ cinsi: 'Otomobil', hasar: { isaretler: { otomobil: ON_SAG }, deger: '777888', not: 'Ali Bey aracı' } }))
    expect(JSON.stringify(k)).not.toMatch(/777888|Ali Bey/)
    for (const x of ['', 'yok|a:b', 'otomobil|', 'otomobil|yok:kirik']) expect(etiketleyici()('hasarOrani', x), x).toBe(LISTE_DISI)
    for (const a of AILELER) { const s = semaHesapla(a.id, Object.fromEntries(AILE[a.id].parcalar.map((p) => [p.id, { t: ['kopma'], d: 'orta' }]))); expect(hasarGrubu(hasarKodu(s))).toBe('%50 üstü') }
  })
})
