import { describe, it, expect } from 'vitest'
import { normalizeCase, type CaseData, type DosyaTuru } from '@/model/case'
import { aciklamaParagraflari, aciklamaSecimi, hazirHam, METIN_TURLERI } from '@/lib/aciklamaMetinleri'

const dosya = (tur: DosyaTuru, mahkemeAdi: string, ek: Partial<CaseData['dosya']> = {}, rapor: Partial<NonNullable<CaseData['rapor']>> = {}) => {
  const c = normalizeCase({})
  c.dosya = { ...c.dosya, dosyaTuru: tur, mahkemeIli: 'İzmir', mahkemeNo: 1, mahkemeAdi, dosyaNo: '2025/216 ESAS', ...ek }
  c.rapor = { bolumler: {}, haricKartlar: [], sablon: 'mahkeme', ...rapor }
  return c
}
const metin = (c: CaseData, s?: 'kisa' | 'ayrintili', ov = {}) => aciklamaParagraflari(c, ov, s).join('\n')

describe('Açıklamalar metinleri', () => {
  it('her türün iki hazır metni var: tarafsız, talep / itiraz dili yok, yer tutucu kalmaz', () => {
    const turler: [DosyaTuru, string][] = [['ceza', 'AĞIR CEZA MAHKEMESİ'], ['hukuk', 'İŞ MAHKEMESİ'], ['savcilik', 'CUMHURİYET BAŞSAVCILIĞI'], ['icra', 'İCRA MAHKEMESİ-İCRA DAİRESİ']]
    for (const [t, m] of turler) for (const raporTuru of ['BİLİRKİŞİ RAPORUDUR', 'UZMAN GÖRÜŞÜDÜR']) for (const s of ['kisa', 'ayrintili'] as const) {
      const x = metin(dosya(t, m, { raporTuru }), s)
      expect(x).not.toMatch(/[{}]|undefined|itiraz|talep et/i)
      expect(x).toContain('2025/216')
    }
    for (const t of METIN_TURLERI) expect(hazirHam(t.id, 'ayrintili').length).toBeGreaterThan(hazirHam(t.id, 'kisa').length)
  })
  it('görevlendirme cümlesi ve kanun dayanağı mahkemeye göre', () => {
    const ceza = metin(dosya('ceza', 'AĞIR CEZA MAHKEMESİ'), 'ayrintili')
    expect(ceza).toContain('Bu rapor, İzmir 1. Ağır Ceza Mahkemesi tarafından 2025/216 esas sayılı dava dosyası kapsamında yapılan görevlendirme üzerine düzenlenmiştir. Görevlendirmede istenen incelemeler yapılmış')
    expect(ceza).toContain('5271'); expect(ceza).not.toContain('6100')
    const hukuk = metin(dosya('hukuk', 'İŞ MAHKEMESİ'), 'ayrintili')
    expect(hukuk).toContain('6100'); expect(hukuk).not.toContain('5271')
    expect(metin(dosya('savcilik', 'CUMHURİYET BAŞSAVCILIĞI'), 'kisa')).toContain('İzmir Cumhuriyet Başsavcılığı tarafından 2025/216 sayılı soruşturma dosyası')
    expect(metin(dosya('ceza', 'AĞIR CEZA MAHKEMESİ', { raporTuru: 'KOLLUK İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR' }), 'kisa')).toContain('kolluk biriminin istemi üzerine')
    const uzman = metin(dosya('hukuk', 'İŞ MAHKEMESİ', { raporTuru: 'UZMAN GÖRÜŞÜDÜR' }), 'ayrintili')
    expect(uzman).toContain('293. maddesinde'); expect(uzman).not.toContain('görevlendirme üzerine')
    expect(metin(dosya('ceza', '', { dosyaNo: '' }), 'kisa')).toContain('Bu rapor, görevlendiren merci tarafından dosya kapsamında yapılan görevlendirme üzerine')
  })
  it("Veri Girişi'nden beslenir; girilmemiş bilginin cümlesi yazılmaz; kendi metnindeki alanlar da dolar", () => {
    const c = dosya('ceza', 'AĞIR CEZA MAHKEMESİ', { il: 'Ankara', ilce: 'Ayaş' })
    const bos = metin(c, 'ayrintili')
    for (const x of ['İnceleme konusu', 'keşif', 'Cevaplanması istenen', 'dayanağı:', 'aracın karıştığı', 'niteliğindedir']) expect(bos).not.toContain(x)
    c.kazaYeri = { ...c.kazaYeri, tarih: '2025-09-01', saat: '17:45' }
    c.araclar = [{ plaka: '06 A 1' }, { plaka: '06 B 2' }] as unknown as CaseData['araclar']
    c.gorevlendirme = { konu: 'Kazanın oluş şekli', sorular: 'Hız?\nGörüş?', dayanak: 'Mahkeme ara kararı', incelemeTuru: 'Ek Rapor' }
    c.taraflar = { slot9: '2025-10-02', slot11: '2025-10-20' }
    const x = metin(c, 'ayrintili')
    for (const y of ['tarafından 02.10.2025 tarihinde 2025/216', '01.09.2025 tarihinde saat 17:45 sıralarında Ankara ili, Ayaş ilçesi sınırlarında meydana gelen ve 2 aracın karıştığı trafik kazasıdır.', 'İnceleme konusu: Kazanın oluş şekli.', 'istenen 2 soru', '20.10.2025 tarihinde keşif', 'Mahkeme ara kararı.', 'Rapor, ek rapor niteliğindedir.']) expect(x).toContain(y)
    c.rapor!.aciklama = { secim: 'ozel', metin: 'Not. {konu} {bilinmeyen}' }
    expect(aciklamaParagraflari(c, {})).toEqual(['Not. İnceleme konusu: Kazanın oluş şekli. {bilinmeyen}'])
  })
  it('seçim yoksa: mahkeme şablonunda kısa metin, eski dosyada eski itiraz metni', () => {
    expect(aciklamaSecimi(dosya('ceza', 'AĞIR CEZA MAHKEMESİ'))).toBe('kisa')
    const eski = normalizeCase({})
    expect(aciklamaSecimi(eski)).toBe('itiraz')
    expect(metin(eski)).toContain('Yargıtay 15. Hukuk Dairesi')
  })
  it('bilirkişinin kendi metni ve yöneticinin düzenlediği hazır metin', () => {
    expect(aciklamaParagraflari(dosya('ceza', 'X', {}, { aciklama: { secim: 'ozel', metin: 'Bir.\n\n İki. ' } }), {})).toEqual(['Bir.', 'İki.'])
    expect(metin(dosya('ceza', 'AĞIR CEZA MAHKEMESİ'), 'kisa', { 'aciklama.ceza.kisa': '{giris} Yönetici metni, takdir {merci}.' })).toMatch(/düzenlenmiştir\. Yönetici metni, takdir mahkemeye\.$/)
  })
})
