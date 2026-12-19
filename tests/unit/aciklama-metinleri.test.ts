import { describe, it, expect } from 'vitest'
import { normalizeCase, type CaseData, type DosyaTuru } from '@/model/case'
import { aciklamaParagraflari, aciklamaSecimi, duzenlendiMi, duzenlenecekMetin, hazirHam, kayitMetni, METIN_TURLERI } from '@/lib/aciklamaMetinleri'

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
      expect(x).not.toMatch(/[{}]|undefined|itiraz|talep et|sayılı .*Kanun|madde/i)
      expect(x).toContain('2025/216')
    }
    for (const t of METIN_TURLERI) expect(hazirHam(t.id, 'ayrintili').length).toBeGreaterThan(hazirHam(t.id, 'kisa').length)
  })
  it('görevlendirme cümlesi mahkemeye göre', () => {
    const ceza = metin(dosya('ceza', 'AĞIR CEZA MAHKEMESİ'), 'ayrintili')
    expect(ceza).toContain('Bu rapor, İzmir 1. Ağır Ceza Mahkemesi tarafından 2025/216 esas sayılı dava dosyası kapsamında yapılan görevlendirme üzerine düzenlenmiştir. Görevlendirmede istenen incelemeler yapılmış')
    expect(metin(dosya('savcilik', 'CUMHURİYET BAŞSAVCILIĞI'), 'kisa')).toContain('İzmir Cumhuriyet Başsavcılığı tarafından 2025/216 sayılı soruşturma dosyası')
    expect(metin(dosya('ceza', 'AĞIR CEZA MAHKEMESİ', { raporTuru: 'KOLLUK İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR' }), 'kisa')).toContain('kolluk biriminin istemi üzerine')
    const uzman = metin(dosya('hukuk', 'İŞ MAHKEMESİ', { raporTuru: 'UZMAN GÖRÜŞÜDÜR' }), 'ayrintili')
    expect(uzman).toContain('bilirkişinin raporu değildir'); expect(uzman).not.toContain('görevlendirme üzerine')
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
  it('düzenlenen hazır metin: dokunulmayan dosya cümleleri güncellenmeye devam eder; tür değişince o türün metni gelir', () => {
    const c = dosya('ceza', 'AĞIR CEZA MAHKEMESİ', { il: 'Ankara', ilce: 'Ayaş' }, { aciklama: { secim: 'kisa' } })
    const kutu = duzenlenecekMetin(c, {}, 'kisa')
    expect(kutu).not.toMatch(/[{}]/)
    const yeni = `${kutu.replace('Raporda yalnızca', 'Bu raporda yalnızca')}\n\nEk paragraf. `
    c.rapor!.aciklama!.duzen = { 'ceza-kisa': kayitMetni(c, yeni) }
    // Kutuda yazılan harfi harfine geri gelir (imleç sıçramaz)
    expect(duzenlenecekMetin(c, {}, 'kisa')).toBe(yeni)
    expect(duzenlendiMi(c, 'kisa')).toBe(true); expect(duzenlendiMi(c, 'ayrintili')).toBe(false)
    c.dosya.dosyaNo = '2026/9'; c.dosya.ilce = 'Çankaya'
    expect(metin(c)).toContain('2026/9 esas sayılı'); expect(metin(c)).toContain('Çankaya ilçesi'); expect(metin(c)).toContain('Bu raporda yalnızca'); expect(metin(c)).toContain('Ek paragraf.')
    c.dosya = { ...c.dosya, dosyaTuru: 'icra', mahkemeAdi: 'İCRA MAHKEMESİ-İCRA DAİRESİ' }
    expect(metin(c)).not.toContain('Ek paragraf.')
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
