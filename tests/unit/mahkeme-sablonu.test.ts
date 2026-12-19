/** Mahkeme rapor şablonu: "Davalar-beklediği-rapor-tipi" klasöründeki dört Word şablonuyla uyum */
import { describe, it, expect } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import JSZip from 'jszip'
import { Packer } from 'docx'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { normalizeCase, type CaseData, type DosyaTuru } from '@/model/case'
import { raporModeli, type DocxBlok } from '@/lib/raporModeli'
import { buildDocxChildren, docxBelgesi } from '@/lib/docx'
import { udfIcerigi } from '@/lib/udf'
import { raporPlani, type RaporSecimi } from '@/lib/rapor'
import { kapakSatirlari, kurumSatiri, mahkemeRaporAdi, sablonluRaporPlani, sayfaBasi, soruListesi } from '@/lib/mahkemeSablonu'
import { useCaseStore } from '@/store/caseStore'

const ANA = ['1. İNCELEMENİN KONUSU, KAPSAM VE SINIRLARI', '2. BİLİRKİŞİNİN CEVAPLAMASI GEREKEN SORULAR', '3. BİLİRKİŞİDEN GÖZLEMLENMESİ VE İNCELENMESİ İSTENEN MADDİ UNSURLAR',
  '4. İNCELEME YÖNTEMİ, BİLİMSEL VE TEKNİK DAYANAKLAR', '5. ANALİZ, TESPİT VE DEĞERLENDİRME', '6. GEREKÇELİ SONUÇ', '7. EKLER']
const ORTAK = ['GÖREVLENDİRME TARİHİ', 'VERİLEN SÜRE', 'KEŞİF TARİHİ', 'RAPOR TARİHİ', 'Bilirkişi Adı Soyadı', 'Uzmanlık Alanı', 'Bilirkişi Sicil No']
const SABLON: Record<DosyaTuru, { ad: string; kurum: string; bas: string; kapak: string[] }> = {
  ceza: { ad: 'AĞIR CEZA MAHKEMESİ', kurum: 'İZMİR 3. AĞIR CEZA MAHKEMESİ', bas: 'ESAS NO: 2025/216', kapak: ['DOSYA NO', 'MÜŞTEKİ/MAĞDUR/KATILAN', 'VEKİLİ', 'SANIK', 'SANIK VEKİLİ', 'SUÇ TARİHİ', ...ORTAK] },
  hukuk: { ad: 'ASLİYE HUKUK MAHKEMESİ', kurum: 'İZMİR 3. ASLİYE HUKUK MAHKEMESİ', bas: 'ESAS NO: 2025/216', kapak: ['DOSYA NO', 'DAVACI', 'DAVACI VEKİLİ', 'DAVALI', 'DAVALI VEKİLİ', 'DAVA KONUSU', 'DAVA TARİHİ', ...ORTAK] },
  savcilik: { ad: 'CUMHURİYET BAŞSAVCILIĞI', kurum: 'İZMİR CUMHURİYET BAŞSAVCILIĞI', bas: 'SORUŞTURMA NO: 2025/216', kapak: ['SORUŞTURMA NO', 'MÜŞTEKİ/MAĞDUR', 'VEKİLİ', 'ŞÜPHELİ', 'ŞÜPHELİ VEKİLİ', 'SORUŞTURMA KONUSU', 'SUÇ TARİHİ', ...ORTAK] },
  icra: { ad: 'İCRA MAHKEMESİ-İCRA DAİRESİ', kurum: 'İZMİR 3. İCRA MAHKEMESİ-İCRA DAİRESİ', bas: 'ESAS NO: 2025/216', kapak: ['DOSYA NO', 'ALACAKLI', 'ALACAKLI VEKİLİ', 'BORÇLU', 'BORÇLU VEKİLİ', 'TAKİP KONUSU', 'TAKİP TARİHİ', ...ORTAK] },
}
const settings = DEFAULT_SETTINGS
const ozet = { rows: [], etken: 0, incelenmeli: 0 }
const secim = (b: Record<string, boolean> = {}, haric: string[] = []): RaporSecimi => ({ bolumler: b, haricKartlar: new Set(haric) })
function ornek(tur: DosyaTuru = 'ceza'): CaseData {
  const s = JSON.parse(readFileSync('content/core/sample-case.json', 'utf8'))
  const c = normalizeCase(s.case ?? s)
  c.dosya = { ...c.dosya, dosyaTuru: tur, mahkemeIli: 'İzmir', mahkemeNo: 3, mahkemeAdi: SABLON[tur].ad, dosyaNo: '2025/216 ESAS' }
  c.gorevlendirme = { ...c.gorevlendirme, konu: 'Kazanın oluş şekli', sorular: '1) Hız sınırı aşıldı mı?\n2- Görüş engeli var mı?' }
  c.rapor = { bolumler: {}, haricKartlar: [], sablon: 'mahkeme', metinler: { yontem: 'Fren izi yöntemi', sonuc: 'Teknik sonuç metni' } }
  return c
}
const metin = (b: DocxBlok): string => ('satirlar' in b ? b.satirlar.flat().join(' | ') : 'metin' in b ? (typeof b.metin === 'string' ? b.metin : b.metin.map((m) => m.metin).join('')) : '')

describe('Mahkeme rapor şablonu', () => {
  for (const tur of Object.keys(SABLON) as DosyaTuru[]) it(`${tur}: kapak, sayfa başı, içindekiler ve yedi ana bölüm şablondaki sırayla; DOCX ve UYAP aynı`, async () => {
    const c = ornek(tur), all = evaluateAll(c, settings)
    expect(kurumSatiri(c)).toBe(SABLON[tur].kurum)
    expect(sayfaBasi(c)).toBe(SABLON[tur].bas)
    expect(kapakSatirlari(c).map(([l]) => l)).toEqual(SABLON[tur].kapak)
    const m = raporModeli(c, ozet, all, settings)
    expect(m.slice(0, 4).map(metin)).toEqual(['T.C.', SABLON[tur].kurum, '', 'BİLİRKİŞİ RAPORU'])
    expect(m.filter((b) => b.tur === 'baslik').map(metin)).toEqual(ANA)
    expect(m.find((b) => b.tur === 'icindekiler')).toMatchObject({ basliklar: ANA })
    // Word: başlık 1 yalnız ana bölümler; sayfa başı ve sayfa numarası var
    const zip = await JSZip.loadAsync(await Packer.toBuffer(docxBelgesi(buildDocxChildren(c, ozet, all, settings), 'R-0001', sayfaBasi(c))))
    if (process.env.DOCX_CIKTI) writeFileSync(`${process.env.DOCX_CIKTI}/${tur}.docx`, await zip.generateAsync({ type: 'nodebuffer' }))
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/w:val="Heading1"/g) ?? []).length).toBe(7)
    expect(xml).toContain('TOC')
    const ek = (await Promise.all(Object.keys(zip.files).filter((n) => /word\/(header|footer)\d+\.xml$/.test(n)).map((n) => zip.file(n)!.async('string')))).join('')
    expect(ek).toContain(SABLON[tur].bas)
    expect(ek).toContain('NUMPAGES')
    expect(ek).toContain('R-0001')
    const udf = udfIcerigi(m)
    const sira = ANA.map((a) => udf.lastIndexOf(a))
    expect(sira).toEqual([...sira].sort((a, b) => a - b))
    expect(sira.every((i) => i > 0)).toBe(true)
  })

  it('içerik doğru ana bölümde: yer-zaman ve kartlar 3., normatif ve modüller 5. bölümde; uygulama numaraları kalkar', () => {
    const c = ornek(), all = evaluateAll(c, settings)
    const plan = sablonluRaporPlani(c, settings, all, secim())
    const nerede = (f: (b: (typeof plan)[number]) => boolean) => new Set(plan.flatMap((b, i) => (f(b) ? [(plan.slice(0, i).reverse().find((x) => x.tur === 'ana') as { id: string }).id] : [])))
    expect([...nerede((b) => b.tur === 'kartlar' || b.tur === 'yer-zaman')]).toEqual(['mb-maddi'])
    expect([...nerede((b) => b.tur === 'modul' || b.tur === 'normatif')]).toEqual(['mb-analiz'])
    for (const b of plan) if (b.tur === 'kartlar') for (const k of b.list) expect(k.def.title).not.toMatch(/^\d+\./)
    const yer = raporModeli(c, ozet, all, settings).find((b) => b.tur === 'tablo' && b.satirlar.some(([l]) => l === 'TARİH'))
    expect(yer).toBeTruthy()
    // Bağımsız düzende rapora giren hiçbir kart / modül kaybolmaz
    const say = (p: ReturnType<typeof raporPlani>) => p.flatMap((b) => (b.tur === 'kartlar' ? b.list.map((k) => keyOf(k.def.id, k.entityIndex)) : b.tur === 'modul' ? [b.m.manifest.id] : b.tur === 'normatif' ? [`n-${b.kapsam}-${b.idx}`] : [])).sort()
    expect(say(plan)).toEqual(say(raporPlani(c, settings, all, secim())))
  })

  it('hariç tutulanlar hiçbir yerde görünmez (sonuç tablosu dahil); kapatılan ana bölüm kalkar, numaralar kayar', () => {
    const c = ornek()
    const e = c.factorEntries.find((x) => evaluateAll(c, settings).get(keyOf(x.factorId, x.entityIndex ?? null))?.result.st02)!
    e.st02 = { ...e.st02, derece: 'Doğrudan etkili', incelemeDurumu: 'Tespit edildi' }
    e.muteala = 'ÖZGÜN MÜTALAA'
    const all = evaluateAll(c, settings), key = keyOf(e.factorId, e.entityIndex ?? null)
    expect(all.get(key)!.result.durum).toBe('ETKEN')
    const tum = (s: RaporSecimi) => raporModeli(c, ozet, all, settings, s).map(metin)
    expect(tum(secim()).filter((x) => x.includes('ÖZGÜN MÜTALAA'))).toHaveLength(2) // 3. bölümdeki kart + 6. bölüm tablosu
    expect(tum(secim({}, [key])).join()).not.toContain('ÖZGÜN MÜTALAA')
    expect(tum(secim({ 'mb-maddi': false })).join()).not.toContain('ÖZGÜN MÜTALAA')
    const m = raporModeli(c, ozet, all, settings, secim({ 'mb-sorular': false, icindekiler: false, kapak: false, taraflar: false }))
    expect(m.filter((b) => b.tur === 'baslik').map(metin)[1]).toBe('2. BİLİRKİŞİDEN GÖZLEMLENMESİ VE İNCELENMESİ İSTENEN MADDİ UNSURLAR')
    expect(m.some((b) => b.tur === 'icindekiler' || b.tur === 'kapak')).toBe(false)
  })

  it('giriş yazısı yalnız seçilirse girer; metinler ve sorular yerinde; uzman görüşü adı', () => {
    const c = ornek(), all = evaluateAll(c, settings)
    const m = raporModeli(c, ozet, all, settings).map(metin)
    expect(m.join('\n')).not.toContain('yapılan görevlendirme üzerine')
    expect(raporModeli(c, ozet, all, settings, secim({ 'giris-yazisi': true })).map(metin).join('\n')).toContain('yapılan görevlendirme üzerine')
    expect(soruListesi(c)).toEqual(['Hız sınırı aşıldı mı?', 'Görüş engeli var mı?'])
    expect(m.indexOf('Fren izi yöntemi')).toBe(m.indexOf(ANA[3]) + 1)
    expect(m.indexOf('Teknik sonuç metni')).toBe(m.indexOf(ANA[5]) + 1)
    expect(mahkemeRaporAdi({ ...c, dosya: { ...c.dosya, raporTuru: 'UZMAN GÖRÜŞÜDÜR' } })).toBe('UZMAN GÖRÜŞÜ')
  })

  it('düzen seçilmemiş (eski) dosya ve "bağımsız" seçimi eski planı aynen verir', () => {
    for (const sablon of [undefined, 'serbest'] as const) {
      const c = ornek(); c.rapor!.sablon = sablon
      const all = evaluateAll(c, settings)
      expect(sablonluRaporPlani(c, settings, all, secim())).toEqual(raporPlani(c, settings, all, secim()))
    }
  })

  it('mahkeme seçilince şablon gelir; bağımsız seçildiyse mahkeme değişse de kalır', () => {
    const st = useCaseStore.getState
    useCaseStore.setState({ caseData: normalizeCase({}) })
    expect(st().caseData.rapor?.sablon).toBeUndefined()
    st().setField('dosya.mahkemeAdi', 'İŞ MAHKEMESİ')
    expect(st().caseData.rapor?.sablon).toBe('mahkeme')
    st().setField('rapor.sablon', 'serbest')
    st().setField('dosya.mahkemeAdi', 'AĞIR CEZA MAHKEMESİ')
    expect(st().caseData.rapor?.sablon).toBe('serbest')
    expect(st().caseData.dosya.dosyaTuru).toBe('ceza')
  })
})
