import { describe, it, expect } from 'vitest'
import { LISTS, listItems } from '@/content'
import ESKI_ICERIK from '../fixtures/istatistik-metinleri-v2.json'
import KAYNAK from '@data/source/istatistik-metinleri/2026-12-26-kitap1.json'
import { DEFAULT_SETTINGS, type Settings } from '@/store/settingsStore'
import { normalizeCase } from '@/model/case'
import { diffSettings } from '@/lib/settingsDiff'
import { ISTATISTIK_BLOKLARI, ISTATISTIK_BOLUMU, etkisizDegisiklikler, listeAra, listeKatalogu } from '@/lib/listeKatalogu'
import { BLOK_KIMLIKLERI, DUZELTILEN_METINLER, ESKI_BASLIKLAR, TASINAN_METINLER, baslikAnahtari, baslikKimligi, baslikYaz, blokBasligi, blokSecimi, istatistikBloklari, secenekSatirlari, secimDegistir, secimleriGoc } from '@/lib/istatistikMetinleri'

const S = DEFAULT_SETTINGS
const blok = (id: string) => ISTATISTIK_BLOKLARI.find((b) => b.id === id)!

describe('İstatistik metin blokları: içerik sözleşmesi', () => {
  it('24 blok; kimlik ve başlık tekil, liste ist-<kimlik> ve dolu', () => {
    expect(ISTATISTIK_BLOKLARI.map((b) => b.id).sort()).toEqual([...BLOK_KIMLIKLERI].sort())
    expect(new Set(ISTATISTIK_BLOKLARI.map((b) => b.title)).size).toBe(ISTATISTIK_BLOKLARI.length)
    for (const b of ISTATISTIK_BLOKLARI) { expect(b.liste).toBe(`ist-${b.id}`); expect(LISTS[b.liste]?.items.length, b.id).toBeGreaterThan(0) }
  })
  it('eski biçimli (kimliksiz) kayıtlar blok sayılmaz', () => {
    expect(istatistikBloklari({ blocks: [{ title: 'X', cell: 'B34', items: [] }, { id: 'a', title: 'A', liste: 'ist-a' }] })).toEqual([{ id: 'a', title: 'A', liste: 'ist-a' }])
    expect(istatistikBloklari(null)).toEqual([])
  })
  it('seçenekler kırpılmış ve tekil; düzeltilen eski yazımlar listelerde yok; liste kaynak JSON ile aynı', () => {
    expect(KAYNAK.duzeltmeler.length).toBeGreaterThan(0)
    for (const b of KAYNAK.blocks) {
      const xs = (LISTS[`ist-${b.id}`].items as string[])
      expect(xs, b.id).toEqual(b.items)
      expect(xs.filter((x) => x !== x.trim() || !x), b.id).toEqual([])
      expect(new Set(xs.map((x) => x.toLocaleLowerCase('tr-TR'))).size, b.id).toBe(xs.length)
      expect(xs.filter((x) => /Baket|mataryel|Siyalize|Parketmek|Akadesi|Satında|^Afat/.test(x)), b.id).toEqual([])
    }
    expect(listItems('ist-yol-eksiklikleri')).toContain('Belirli Miktardan Fazla Su Kirletici Madde Taşıyan Taşıt Giremez')
  })
  it('ağırlıklar listedeki bir seçeneğe aittir', () => {
    for (const b of ISTATISTIK_BLOKLARI) for (const m of Object.keys(b.agirlik ?? {})) expect(listItems(b.liste), `${b.id}: ${m}`).toContain(m)
  })
})

describe('Seçimlerin blok kimliğine taşınması', () => {
  it('eski başlık anahtarları kimliğe taşınır; birleşen bloklar tek listede toplanır', () => {
    const eski = {
      'YOLDA OLUŞABİLECEK KAZA ÇEŞİTLERİ': ['Yandan Çarpma'],
      'KAZA SONRASI ÇEVREYE VERİLEBİLECEK ZARARLAR': ['Hava Kirliliği', 'Su Kirliliği'],
      'ÇEVREYE VERİLEBİLECEK ZARARLAR': ['Su Kirliliği', 'Gürültü'],
      'KAZA ÖNCESİ, SONRASI İSG NE ETKİ EĞİTİMİ': ['İlk yardım'],
      'BİLGİ İÇİN': ['Valilik'],
    }
    expect(secimleriGoc(eski)).toEqual({ 'kaza-cesitleri': ['Yandan Çarpma'], 'cevre-zarari': ['Hava Kirliliği', 'Su Kirliliği', 'Gürültü'], 'isg-egitimi': ['İlk yardım'], 'bilgi-icin': ['Valilik'] })
  })
  it('yeni seçimle birleşir, tanınmayan anahtar ve dizi olmayan değer olduğu gibi kalır', () => {
    const v = { 'kaza-cesitleri': ['A'], 'YOLDA OLUŞABİLECEK KAZA ÇEŞİTLERİ': ['B', 'A'], 'BAŞKA BİR BAŞLIK': ['x'], 'GEREĞİ İÇİN': 'metin' }
    expect(secimleriGoc(v)).toEqual({ 'kaza-cesitleri': ['A', 'B'], 'BAŞKA BİR BAŞLIK': ['x'], 'GEREĞİ İÇİN': 'metin' })
  })
  it('yinelenebilir: taşınmış kayıt aynen döner', () => {
    const bir = secimleriGoc({ 'EĞİTİM SİSTEMİ': ['A'] })
    expect(secimleriGoc(bir)).toBe(bir)
    const bos = {}
    expect(secimleriGoc(bos)).toBe(bos)
  })
  it('yazımı düzeltilen eski seçim yeni metne çevrilir ve listede işaretli görünür', () => {
    const g = secimleriGoc({ 'YOLDA OLUŞABİLECEK KAZA ÇEŞİTLERİ': ['Yoldan-Baket Kaldırım Çıkma', 'Yandan Çarpma'], 'YOLUN KAZAYA ETKİSİ': ['Düşük Banket '], 'KAZAYA YARDIM': ['Afat - İtfaiye - Ambulans'] })
    expect(g).toEqual({ 'kaza-cesitleri': ['Yoldan-Banket Kaldırım Çıkma', 'Yandan Çarpma'], 'yolun-etkisi': ['Düşük Banket'], 'kazaya-yardim': ['AFAD - İtfaiye - Ambulans'] })
    const satir = secenekSatirlari(listItems('ist-kaza-cesitleri'), blokSecimi(g, 'kaza-cesitleri')).filter((x) => x.secili)
    expect(satir.map((x) => [x.metin, x.listedeYok])).toEqual([['Yandan Çarpma', false], ['Yoldan-Banket Kaldırım Çıkma', false]])
    // düzeltme tablosunun bütün karşılıkları bugünkü listelerde var
    const hepsi = new Set(ISTATISTIK_BLOKLARI.flatMap((b) => listItems(b.liste)))
    for (const [eski, yeni] of Object.entries(DUZELTILEN_METINLER)) { expect(hepsi.has(yeni), `${eski} → ${yeni}`).toBe(true); expect(hepsi.has(eski), eski).toBe(false) }
  })
  it('başka bloğa geçen seçenek yeni bloğuna taşınır', () => {
    expect(secimleriGoc({ 'KAZA ÖNCESİ, SONRASI İSG NE ETKİ EĞİTİMİ': ['Uygun', 'İlk yardım'] })).toEqual({ 'acil-durum': ['Uygun'], 'isg-egitimi': ['İlk yardım'] })
    for (const [eskiBlok, ms] of Object.entries(TASINAN_METINLER)) for (const [m, yeniBlok] of Object.entries(ms)) { expect(listItems(`ist-${yeniBlok}`), m).toContain(m); expect(listItems(`ist-${eskiBlok}`), m).not.toContain(m) }
  })
  it('26.12.2026 öncesi içeriğin bütün başlıkları bir bloğa gider; eski seçeneklerin hepsi bugünkü listede karşılığını bulur', () => {
    for (const id of Object.values(ESKI_BASLIKLAR)) expect(BLOK_KIMLIKLERI as readonly string[], id).toContain(id)
    const yok: string[] = []
    for (const b of ESKI_ICERIK.blocks) {
      const anahtar = b.title.replace(/[.\[\]]/g, '')
      expect(ESKI_BASLIKLAR[anahtar], b.title).toBeTruthy()
      const g = secimleriGoc({ [anahtar]: b.items })
      for (const [id, ms] of Object.entries(g)) for (const m of ms as string[]) if (!listItems(`ist-${id}`).includes(m)) yok.push(m)
    }
    expect([...new Set(yok)]).toEqual([])
  })
  it('normalizeCase eski dosyayı taşır, başka alanlara dokunmaz', () => {
    const c = normalizeCase({ istatistik: { yon: 2, saatler: { olay: '10:00' }, metinSecimleri: { 'YOLUN KAZAYA ETKİSİ': ['Eğim'], 'ÖZEL': ['k'] } } } as never)
    const ist = c.istatistik as Record<string, unknown>
    expect(ist.metinSecimleri).toEqual({ 'yolun-etkisi': ['Eğim'], 'ÖZEL': ['k'] })
    expect(ist.yon).toBe(2); expect(ist.saatler).toEqual({ olay: '10:00' })
    expect((normalizeCase(c).istatistik as Record<string, unknown>).metinSecimleri).toEqual(ist.metinSecimleri)
    expect((normalizeCase({}).istatistik as Record<string, unknown>).metinSecimleri).toEqual({})
  })
})

describe('Blok satırları', () => {
  it('listede olmayan seçili metin "listede yok" olarak sonda görünür ve işareti kaldırılabilir', () => {
    const s = secenekSatirlari(['Sürücü Eğitimi:', 'A', 'B', 'A', ' '], ['B', 'Eski yazım'])
    expect(s).toEqual([
      { metin: 'Sürücü Eğitimi:', secili: false, listedeYok: false, grup: true },
      { metin: 'A', secili: false, listedeYok: false, grup: false },
      { metin: 'B', secili: true, listedeYok: false, grup: false },
      { metin: 'Eski yazım', secili: true, listedeYok: true, grup: false },
    ])
    expect(secimDegistir(['B', 'Eski yazım'], 'Eski yazım')).toEqual(['B'])
    expect(secimDegistir(['B'], 'A')).toEqual(['B', 'A'])
  })
  it('blokSecimi bozuk veride boş döner', () => {
    expect(blokSecimi({ a: ['x', 3] }, 'a')).toEqual(['x']); expect(blokSecimi({ a: 'x' }, 'a')).toEqual([]); expect(blokSecimi(undefined, 'a')).toEqual([])
  })
})

describe('Blok başlığı (yönetici)', () => {
  const b = { id: 'kaza-cesitleri', title: 'YOLDA OLUŞABİLECEK KAZA ÇEŞİTLERİ' }
  it('yazılır, okunur; boş ya da varsayılanla aynı olunca değişiklik kalkar', () => {
    const o = baslikYaz({ 'legal.0.1': 'x' }, b, '  Kaza türleri ')
    expect(o).toEqual({ 'legal.0.1': 'x', 'istatistik.baslik.kaza-cesitleri': 'Kaza türleri' })
    expect(blokBasligi(b, o)).toBe('Kaza türleri'); expect(blokBasligi(b, {})).toBe(b.title); expect(blokBasligi(b)).toBe(b.title)
    expect(baslikYaz(o, b, '')).toEqual({ 'legal.0.1': 'x' })
    expect(baslikYaz(o, b, b.title)).toEqual({ 'legal.0.1': 'x' })
    const ayni = {}
    expect(baslikYaz(ayni, b, ' ')).toBe(ayni)
    expect(baslikKimligi(baslikAnahtari('bilgi-icin'))).toBe('bilgi-icin'); expect(baslikKimligi('legal.0.1')).toBeNull()
  })
})

describe('Listeler kataloğunda istatistik blokları', () => {
  it('her blok kendi listesiyle katalogda; adı başlık, yeri istatistik sayfası', () => {
    const k = listeKatalogu(S).filter((x) => x.bolum === ISTATISTIK_BOLUMU)
    expect(k.map((x) => x.id)).toEqual(ISTATISTIK_BLOKLARI.map((b) => b.liste))
    for (const x of k) { expect(x.tur).toBe('liste'); expect(x.ad).toBe(x.blok!.title); expect(x.degisti).toBe(false); expect(x.yerler[0].to).toBe(`/analiz/yer-istatistik#blok-${x.blok!.id}`); expect(x.ogeler).toEqual(listItems(x.id)) }
  })
  it('başlık ya da seçenek değişince "değişti"; ad yeni başlık olur, yeni adla ve seçenekle bulunur', () => {
    const b = blok('kazaya-yardim')
    const s: Settings = { ...S, textOverrides: baslikYaz({}, b, 'Kaza anında yardım'), listOverrides: { [blok('siklik-arac').liste]: ['Zxqw seçeneği'] } }
    const k = listeKatalogu(s)
    const y = k.find((x) => x.id === b.liste)!
    expect(y.ad).toBe('Kaza anında yardım'); expect(y.degisti).toBe(true)
    expect(k.find((x) => x.id === 'ist-siklik-arac')!.degisti).toBe(true)
    expect(k.find((x) => x.id === 'ist-siklik-yaya')!.degisti).toBe(false)
    expect(listeAra(k, 'kaza aninda yardim')[0].kayit.id).toBe(b.liste)
    expect(listeAra(k, 'zxqw')[0]).toMatchObject({ kayit: { id: 'ist-siklik-arac' }, oge: 'Zxqw seçeneği' })
    expect(etkisizDegisiklikler(s, k)).toEqual([])
  })
  it('yayın farkı başlık ve seçenek değişikliğini okunur adla gösterir', () => {
    const b = blok('kazaya-yardim')
    const d = diffSettings(S, { ...S, textOverrides: { [baslikAnahtari(b.id)]: 'Yeni ad', 'legal.0.0': 'x' }, listOverrides: { [b.liste]: ['a'], mahkeme: ['m'] } })
    expect(d).toContainEqual({ key: `textOverrides.${baslikAnahtari(b.id)}`, label: `İstatistik › Metin bloğu başlığı: ${b.title}`, kind: 'değişti' })
    expect(d).toContainEqual({ key: `listOverrides.${b.liste}`, label: `İstatistik › Metin bloğu seçenekleri: ${b.title}`, kind: 'değişti' })
    expect(d).toContainEqual({ key: 'textOverrides.legal.0.0', label: 'Hukuki metin: legal.0.0', kind: 'değişti' })
    expect(d).toContainEqual({ key: 'listOverrides.mahkeme', label: 'Liste: mahkeme', kind: 'değişti' })
  })
})
