import { describe, it, expect } from 'vitest'
import { ALL_FACTORS, STATUS_PROFILE_BY_ID, SAMPLE_CASE, EXCEL_MAP_V2, INPUT_FIELDS, LISTS, CONTENT_VERSION, GROUP_META } from '../../src/content'
import { evaluateFactor } from '../../src/engine/factor'
import { decideStatus } from '../../src/engine/status'
import { evaluateAll } from '../../src/engine/selectors'
import { DEFAULT_SETTINGS } from '../../src/store/settingsStore'
import { normalizeCase } from '../../src/model/case'
import type { FactorEntry } from '../../src/engine/types'
import { cachedV2, hasCellV2, normText } from './helpers'
import { findSinif } from '../../src/engine/st02'
import ilIlce from '../../data/reference/il-ilce.json'
import ankara from '../../data/reference/mahalle/ankara.json'

/** EĞİTİM 001.xlsx v2 (25.10.2026): ST-02 kartları, Bil List giriş alanları, v2 örnek dosya. */
const caseData = SAMPLE_CASE as unknown as Record<string, unknown>
const entries = (SAMPLE_CASE as { factorEntries: FactorEntry[] }).factorEntries
const ctx = { caseData, profiles: STATUS_PROFILE_BY_ID, contentVersion: CONTENT_VERSION }
const defById = new Map(ALL_FACTORS.map((f) => [f.id, f]))
const entryById = new Map(entries.map((e) => [e.factorId, e]))
const cards = (EXCEL_MAP_V2 as { st02Cards: { factorId: string; titleRow: number; cells: Record<string, string> }[] }).st02Cards

describe("ST-02 durum kuralı ('3.'!V10 IF zinciri)", () => {
  const p = STATUS_PROFILE_BY_ID.get('st02')!
  it('derece → durum eşlemesi Excel ile aynı', () => {
    expect(p.input).toBe('nedensellikDerecesi')
    expect(decideStatus(p, 'Bağ yok').durum).toBe('ETKEN DEĞİL')
    expect(decideStatus(p, 'BAĞ YOK').durum).toBe('ETKEN DEĞİL') // Excel büyük/küçük harf duyarsız
    expect(decideStatus(p, 'Ortam belirleyici').durum).toBe('İNCELENMELİ')
    expect(decideStatus(p, 'Katkı sağlayıcı').durum).toBe('İNCELENMELİ')
    expect(decideStatus(p, 'Doğrudan etkili').durum).toBe('ETKEN')
    expect(decideStatus(p, 'Kritik / zorunlu bağ').durum).toBe('İNCELENMELİ') // tutarsızlık #34: Excel böyle
    expect(decideStatus(p, 'Belirlenemedi').durum).toBe('ETKEN DEĞİL')
    expect(decideStatus(p, '').durum).toBe('')
    expect(decideStatus(p, 'Yeterli').defined).toBe(false)
  })
})

describe("ST-02 kartları — '3.' sayfası kayıtlı değerleri (hizalı 8 kart)", () => {
  expect(cards.length).toBe(8)
  for (const card of cards) {
    const def = defById.get(card.factorId)!
    const entry = entryById.get(card.factorId)
    it(`'3.'!B${card.titleRow} ${def.title}`, () => {
      expect(def.template).toBe('st02')
      const r = evaluateFactor(def, entry, ctx)
      // Durum (V{t+2})
      expect(normText(r.durum)).toBe(normText(cachedV2('3.', card.cells.durum)))
      // Ek dosya bayrağı (V{t})
      const expF = normText(cachedV2('3.', card.cells.ekDosya))
      if (hasCellV2('3.', card.cells.ekDosya)) expect(r.ekDosyaBayragi).toBe(expF)
      // Sınıf açıklaması (F{t+13} VLOOKUP) — #N/A olmayanlar. ST.02 kitabında sınıf listesi değişen kartlarda
      // (2.4–2.7: "1 Cadde" → "YOL-01.01 Otoyol" …) Excel örnek değeri artık listede yoktur; o kartlarda yalnız durum/derece karşılaştırılır.
      const expS = normText(cachedV2('3.', card.cells.sinifAciklama))
      const sinifHala = findSinif(def.st02!, entry?.st02?.sinif ?? entry?.selectedValue)
      if (sinifHala && hasCellV2('3.', card.cells.sinifAciklama) && expS && !expS.startsWith('#')) expect(r.st02!.sinifAciklama).toBe(expS)
      // Derece örnekteki V{t+5} ile aynı
      expect(r.st02!.derece).toBe(normText(entry?.st02?.derece))
    })
  }
  it("kart 2.1: 'Gündüz ' (sondaki boşlukla) sınıf listesinde eşleşir; derece seçilmezse durum boş", () => {
    const def = defById.get('yol-elemanlari.gun-durumu')!
    const r = evaluateFactor(def, { factorId: def.id, entityIndex: null, st02: { sinif: 'Gündüz ' } }, ctx)
    expect(r.st02!.sinifKod).toBe('ÇEV-02.01'); expect(r.durum).toBe(''); expect(r.ekDosyaBayragi).toBe('')
    const r2 = evaluateFactor(def, { factorId: def.id, entityIndex: null, st02: { sinif: 'ÇEV-02.04', derece: 'Doğrudan etkili' } }, ctx)
    expect(r2.durum).toBe('ETKEN'); expect(r2.ekDosyaBayragi).toBe(def.title); expect(r2.st02!.sinifAd).toBe('Gece – yapay aydınlatma mevcut')
  })
  it('Grş 1 değeri sınıf için varsayılandır (2.3 Hava: yolCevre.havaDurumu)', () => {
    const def = defById.get('yol-elemanlari.hava-durumu')!
    const c = normalizeCase({ yolCevre: { havaDurumu: 'Yağmur' } })
    const r = evaluateFactor(def, { factorId: def.id, entityIndex: null, st02: { derece: 'Katkı sağlayıcı' } }, { ...ctx, caseData: c as unknown as Record<string, unknown> })
    expect(r.st02!.sinifKod).toBe('ÇEV-01.04'); expect(r.durum).toBe('İNCELENMELİ')
  })
})

describe('ST-02 içerik bütünlüğü (Tanım 40 satırlık bloklar)', () => {
  const st02 = ALL_FACTORS.filter((f) => f.template === 'st02')
  it('94 etken: 45 yol elemanı (2.1–2.34) + 49 araç (4.2–4.33); 92 tam (ST.02 SERESLER BİLİRKİŞİLİK.xlsx numaraları)', () => {
    expect(st02.filter((f) => f.group === 'yol-elemanlari').length).toBe(45)
    expect(st02.filter((f) => f.group === 'arac-st02').length).toBe(49)
    // 2.2 Saat/Dakika: ST.02'de karşılığı yok, v2 içeriği (eksik blok) korundu. 2.23.3 Düz Yol ("7. İnceleme durumu" bölümü yok)
    // artık 2.23.1 seçimine bağlı ayrıntı kartı olarak kullanılır (taslak değil). Taslak kartlar görünenlerden sonra numara alır.
    expect(st02.filter((f) => f.draft && !f.legacy).map((f) => f.title)).toEqual([])
    // Aynı başlıklı kopyalar birleşti (19.12.2026): ST-02 Saat/Dakika taslağı → görünen 2.2 kartı; ikinci Yolun yüzeyi → 2.7
    expect((defById.get('yol-elemanlari.saat-dakika') as unknown as { legacy: boolean; birlestigiKart: string })).toMatchObject({ legacy: true, birlestigiKart: 'yol-cevre.saat-dakika' })
    expect((defById.get('yol-elemanlari.yolun-yuzeyi-2') as unknown as { legacy: boolean; birlestigiKart: string })).toMatchObject({ legacy: true, birlestigiKart: 'yol-elemanlari.yolun-yuzeyi' })
    expect(defById.get('yol-elemanlari.yolun-yuzeyi')!.st02!.siniflar.map((x) => x.ad)).toEqual(expect.arrayContaining(['Kuru', 'Kırağılı / donmuş', 'Kirlenmiş / yabancı madde bulunan']))
    for (const f of st02.filter((f) => !f.draft)) {
      expect(f.st02!.tanim.length).toBeGreaterThan(40)
      expect(f.st02!.dereceler.length).toBeGreaterThanOrEqual(4)
      expect(f.st02!.siniflar.length).toBeGreaterThanOrEqual(2)
      expect(f.statusProfile).toBe('st02')
    }
  })
  it('blok başlıkları Bil List ile Grş 1 alanlarına bağlı (2.1 → yolCevre.gunDurumu, 5.1 → araclar[].cinsi)', () => {
    expect((defById.get('yol-elemanlari.gun-durumu')!.valueSource as { path: string }).path).toBe('yolCevre.gunDurumu')
    expect((defById.get('arac-st02.arac-cinsi')!.valueSource as { path: string }).path).toBe('araclar[].cinsi')
    expect(defById.get('arac-st02.arac-cinsi')!.perEntity).toBe('arac')
    expect(defById.get('arac-st02.arac-cinsi')!.st02!.siniflar[0]).toMatchObject({ kod: 'ARC-01', ad: 'Otomobil' })
  })
  it('Yol Elemanları + Yol ve Çevre tek bölüm: v1 kartlar tamamlayıcı, yalnız Saat/Dakika görünür kart; anahtarla v1 kartlar gelir', () => {
    const c = normalizeCase(JSON.parse(JSON.stringify(SAMPLE_CASE)))
    const a = evaluateAll(c, DEFAULT_SETTINGS)
    const ye = [...a.values()].filter((k) => k.def.group === 'yol-elemanlari')
    // 44 tam ST-02 − birleşen 2. Yolun yüzeyi + v1 2.2 Saat/Dakika − 5 seçime bağlı ayrıntı kartı (örnekte 2.23.1 seçilmemiş)
    expect(ye.length).toBe(39)
    // Birleşen kopyaların kaydı korunan karta taşınır; aynı başlık iki kez görünmez
    expect(c.factorEntries.some((e) => e.factorId === 'yol-elemanlari.saat-dakika')).toBe(false)
    const basliklar = ye.map((k) => k.def.title.replace(/^[\d.]+\s*/, ''))
    expect(basliklar.filter((t) => t === 'YOLUN YÜZEYİ')).toHaveLength(1)
    expect(basliklar.filter((t) => /SAAT\/DAK/.test(t))).toHaveLength(1)
    expect(ye.filter((k) => k.def.template !== 'st02').map((k) => k.def.id)).toEqual(['yol-cevre.saat-dakika'])
    expect(GROUP_META.some((g) => g.group === 'yol-cevre')).toBe(false)
    const b = evaluateAll(c, { ...DEFAULT_SETTINGS, showLegacy: true })
    // tamamlayıcıya taşınan v1 kartları anahtar açıkken de yalnız kendi kaydı varsa görünür (tekrar eden "Düz Yol" yok)
    expect([...b.values()].filter((k) => k.def.id.startsWith('yol-cevre.') && k.def.birlesikHedef && !c.factorEntries.some((e) => e.factorId === k.def.id)).length).toBe(0)
    // tamamlayıcı: 2.1 Gün durumu "Gündüz" → eski şablonun seçenek metni
    const gun = defById.get('yol-elemanlari.gun-durumu')!
    expect(gun.tamamlayicilar?.[0].id).toBe('yol-cevre.gun-durumu')
    const r = evaluateFactor(gun, { factorId: gun.id, entityIndex: null, st02: { sinif: 'Gündüz', derece: 'Bağ yok' } }, ctx)
    expect(r.st02!.tamamlayici?.[0].aciklama).toMatch(/^Gündüzleri görüş mesafesi/)
    expect(defById.get('yol-elemanlari.yolun-tipi')!.displayCode).toBe('2.5.1.')
  })
})

describe('Seçime bağlı ayrıntı kartları (2.23.1 Karakteristik yol yapısı)', () => {
  const yap = (sinif: string) => {
    const c = normalizeCase(JSON.parse(JSON.stringify(SAMPLE_CASE)))
    c.factorEntries = c.factorEntries.filter((e) => e.factorId !== 'yol-elemanlari.karakteristik-yol-yapisi')
    if (sinif) c.factorEntries.push({ factorId: 'yol-elemanlari.karakteristik-yol-yapisi', entityIndex: null, st02: { sinif, derece: 'Bağ yok' } })
    return [...evaluateAll(c, DEFAULT_SETTINGS).keys()].map((k) => k.split('#')[0]).filter((id) => /duz-yol|egimli-yol|virajli-yol|isikli-kontrollu|diger-karakteristik/.test(id))
  }
  it('seçim yoksa ayrıntı kartı açılmaz; Düz yol → yalnız 2.23.3; Eğimli yol → yalnız 2.23.4; Birleşik → hepsi', () => {
    expect(yap('')).toEqual([])
    expect(yap('Düz yol')).toEqual(['yol-elemanlari.duz-yol'])
    expect(yap('Eğimli yol')).toEqual(['yol-elemanlari.egimli-yol'])
    expect(yap('Viraj')).toEqual(['yol-elemanlari.virajli-yol'])
    expect(yap('Birleşik karakteristik yapı').length).toBe(5)
  })
  it('Eğimli yol kademeli: önce eğim yönü (Çıkış / İniş / …), sonra sınıf', () => {
    const st = defById.get('yol-elemanlari.egimli-yol')!.st02!
    expect(st.kademeli).toBe('Eğim yönü')
    expect(st.siniflar.filter((s) => s.grup === 'İniş').map((s) => s.ad)).toEqual(['Hafif iniş', 'İniş', 'Dik iniş'])
    expect(st.siniflar.some((s) => s.ad.length > 60)).toBe(false) // not satırı sınıf değil
  })
})

describe('Grş 1 v2 giriş alanları (Bil List) ve listeler', () => {
  const fields = INPUT_FIELDS.grs1 as { row: number; path: string; label: string; section: string; kind: string; listId: string | null; options: string[] | null }[]
  it('bölümler Excel sırasında; yollar benzersiz; etiketler Bil List numaralı', () => {
    expect((INPUT_FIELDS.sections as { id: string }[]).map((s) => s.id)).toEqual(['taraflar', 'yer-zaman', 'yol-cevre', 'suruculer', 'araclar', 'yayalar', 'yolcular'])
    const paths = fields.filter((f) => f.path && f.kind !== 'mirror').map((f) => f.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(fields.find((f) => f.row === 27)!.label).toBe('1.1-TARİH')
    expect(fields.find((f) => f.row === 44)).toMatchObject({ path: 'yolCevre.gunDurumu', label: '2.1-GÜN DURUMU' })
    expect(fields.find((f) => f.row === 90)).toMatchObject({ path: 'suruculer[].adi', label: '4.1-ADI SOYADI' })
    expect(fields.find((f) => f.row === 116)).toMatchObject({ path: 'araclar[].cinsi', label: '5.1-ARAÇ CİNSİ' })
    expect(fields.find((f) => f.row === 116)!.options).toContain('Otomobil') // Excel DV yanlış bloğa işaret ediyordu (tutarsızlık #37)
    expect((INPUT_FIELDS.entityCols as Record<string, string[]>).surucu).toEqual(['D', 'H', 'K'])
  })
  it('Bil List listeleri', () => {
    expect(LISTS['ogrenim'].items).toEqual(['İlk Okul', 'Orta Okul', 'Lise', 'Lisans', 'Yüksek Okul', 'BELİRSİZ'])
    expect(LISTS['adaylik'].items).toEqual(['ASİL', 'ADAY'])
    expect(LISTS['kaza-sonucu'].items).toContain('HAFİF YARALI')
    expect(LISTS['suc-turu'].items[0]).toBe('1. Kişilere karşı suçlar')
    expect(LISTS['personel'].items).toEqual(['Murat Rasim SERES', 'Mehmet ÖNEL', 'Mustafa NAZLIGÜL'])
    expect(LISTS['gun-durumu-v2'].items.length).toBe(7)
    expect(LISTS['st02-derece'].items).toEqual(['Bağ yok', 'Ortam belirleyici', 'Katkı sağlayıcı', 'Doğrudan etkili', 'Kritik / zorunlu bağ', 'Belirlenemedi', 'Aranmadı']) // ilk altısı Excel; Aranmadı 26.12.2026 ürün sahibi kararı
    expect(LISTS['il'].items.length).toBe(81) // v2 DS4:DS85 eksikti → v1 arşivi
  })
  it('v2 örnek dosya: Ankara / Ayaş / ŞEYHMUHİTTİN, dosya türü Grş 1!B1=1 → ceza, mahkeme no 1', () => {
    const d = (SAMPLE_CASE as { dosya: Record<string, unknown> }).dosya
    expect(d.il).toBe('Ankara'); expect(d.ilce).toBe('Ayaş'); expect(d.mahalle).toBe('ŞEYHMUHİTTİN'); expect(d.dosyaTuru).toBe('ceza'); expect(d.mahkemeNo).toBe(1)
    expect(d.suc).toBe('4. Trafik güvenliğiyle ilgili suçlar')
    expect((ilIlce.data as Record<string, string[]>)['Ankara']).toContain('Ayaş')
    // Mahalle listesi güncel yerleşim verisinden ("Şeyhmuhittin Mahallesi"); Excel'deki büyük harfli değer serbest metin olarak korunur
    const mah = (ankara.ilceler as Record<string, string[]>)['Ayaş']
    expect(mah).toContain('Şeyhmuhittin Mahallesi')
  })
  it('grup meta: yol-elemanlari sayfa 3., arac-st02 henüz Tanım', () => {
    expect(GROUP_META.find((g) => g.group === 'yol-elemanlari')).toMatchObject({ template: 'st02', sheet: '3.', legacy: false })
    expect(GROUP_META.find((g) => g.group === 'arac-st02')).toMatchObject({ template: 'st02', perEntity: 'arac' })
  })
})

describe('ST-02 çoklu seçimler (6. somut tespit, 8. tedbir, delil kodları)', () => {
  it('liste + elle eklenen tespitler ve tedbirler birleşir; delil kodları rapora açıklamalı girer', async () => {
    const { evaluateSt02 } = await import('../../src/engine/st02')
    const { ALL_FACTORS, STATUS_PROFILE_BY_ID } = await import('../../src/content')
    const def = ALL_FACTORS.find((f) => f.id === 'yol-elemanlari.gun-durumu')!
    const ctx = { profiles: STATUS_PROFILE_BY_ID, settings: {} as never, contentVersion: '2.0.0' } as never
    const entry = { factorId: def.id, entityIndex: null, st02: { derece: 'Bağ yok', somutTespitler: ['Olay anındaki gün durumu tespit edildi', 'Sokak lambası arızalı'], tedbirler: ['Güneş gözlüğü', 'Özel tertibat', 'Far ayarı'], delilKodlari: ['TUT-01', 'KMR-02', 'D-099 — ek kamera'] } } as never
    const r = evaluateSt02(def, entry, ctx).st02!
    expect(r.somutTespit).toBe('Olay anındaki gün durumu tespit edildi; Sokak lambası arızalı'); expect(r.somutKod).toBe('ST-GÜN')
    // ST.02 kitabında 2.1 tedbir listesi: ST.TBR01 Güneş gözlüğü, ST.TBR02 Araç siperliği ("Özel tertibat" ve "Aranmadı" kaldırıldı → elle girilen sayılır)
    expect(r.tedbir).toBe('Güneş gözlüğü; Özel tertibat; Far ayarı'); expect(r.tedbirKod).toBe('ST.TBR01')
    expect(r.delilKodlari).toBe('TUT-01 (Olay tarihi ve saati · Olay tutanağı); KMR-02 (Yapay aydınlatma durumu · Kamera görüntüsü); D-099 (ek kamera)')
    // eski tek değerli kayıt: liste yoksa string tek öğe
    const r2 = evaluateSt02(def, { factorId: def.id, entityIndex: null, st02: { derece: 'Bağ yok', somutTespit: 'ST-GÜN', tedbir: 'Aranmadı' } } as never, ctx).st02!
    expect(r2.somutTespit).toBe('Olay anındaki gün durumu tespit edildi'); expect(r2.tedbir).toBe('Aranmadı'); expect(r2.tedbirKod).toBe(''); expect(r2.delilKodlari).toBe('')
  })
})
