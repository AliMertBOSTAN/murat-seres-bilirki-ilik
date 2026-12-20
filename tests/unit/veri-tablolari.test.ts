import { describe, it, expect } from 'vitest'
import { INPUT_FIELDS } from '@/content'
import { normalizeCase, type CaseData } from '@/model/case'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { raporModeli } from '@/lib/raporModeli'
import { raporIstegi } from '@/lib/raporKayitlari'
import { EK_GRUPLAR, KAYIT_BILGISI_ALANLARI, suretIcin, veriTablolari } from '@/lib/veriTablolari'

const dosya = (ek: object = {}) => normalizeCase({ kaza: { olusSekli: 'Yandan çarpma' }, kazaYeri: { azamiHiz: 50 }, araclar: [{ plaka: '06 ABC 123', hiz: 62.5, modelYili: 2018, sigortaBitis: '2026-03-01' }, { cinsi: 'Kamyon', hasarDerecesi: 'Ağır' }, {}], ...ek } as never)
const model = (c: CaseData, bolumler: Record<string, boolean> = {}) => JSON.stringify(raporModeli(c, { rows: [], etken: 0, incelenmeli: 0 }, evaluateAll(c, S), S, { bolumler, haricKartlar: new Set() }))

describe('Veri Girişi tabloları raporda', () => {
  it('yalnız dolu alanlar; araç başına ayrı tablo; boş araç ve boş dosyada tablo yok', () => {
    const t = veriTablolari(dosya())
    expect(t.map((x) => x.baslik)).toEqual(['Kazanın Oluşu', 'Yol ve Çevreye İlişkin Ek Bilgiler', '1. Araç — 06 ABC 123', '2. Araç'])
    expect(t[2].satirlar).toEqual([['Plaka', '06 ABC 123'], ['Model yılı', '2018'], ['Aracın hızı (km/sa)', '62,5'], ['Sigorta bitiş tarihi', '01.03.2026']])
    expect(veriTablolari(normalizeCase({}))).toEqual([])
  })
  it('model yılı marka formunda yazılıysa eski kutudaki değer ikinci kez yazılmaz', () => {
    const t = (a: object) => veriTablolari(normalizeCase({ araclar: [a] } as never))[0].satirlar.filter(([l]) => l === 'Model yılı')
    expect(t({ modelYili: 2018 })).toEqual([['Model yılı', '2018']])
    expect(t({ modelYili: 2018, markaRenkTip: 'Renault (2019)', markaRenkTipAyrinti: { marka: 'Renault', modelYili: 2019 } })).toEqual([])
  })
  it('"Aranmadı" yapılan alan girmez', () => {
    const t = veriTablolari(dosya({ aranmadi: ['araclar[0].hiz', 'kaza.olusSekli'] }))
    expect(JSON.stringify(t)).not.toMatch(/62,5|Yandan/); expect(JSON.stringify(t)).toContain('06 ABC 123')
  })
  it('her eski alan bir gruptadır ve doluysa rapora ulaşır', () => {
    const gizli = /yatayDikeyEgim|isikliSesliIsaret|yolAydinlatmasi|goruseEngelCisim|yoldaCalisma|aracNo|yolcular|azamiHizOnerisi/
    for (const { path } of INPUT_FIELDS.legacy as { path: string }[]) {
      if (gizli.test(path)) continue
      expect(/^kazaYeri/.test(path) || KAYIT_BILGISI_ALANLARI.includes(path) || EK_GRUPLAR.some((g) => g.alanlar.includes(path)), path).toBe(true)
      const [a, b] = path.replace('[]', '').split('.')
      const c = normalizeCase({ [a]: a === 'araclar' ? [{ [b]: 'DENEME' }] : { [b]: 'DENEME' } } as never)
      if (path !== 'kazaYeri.yerlesim') expect(JSON.stringify(veriTablolari(c)), path).toContain('DENEME')
    }
  })
  it('Word / UYAP modelinde iki düzende de yer alır; bölüm kapatılınca çıkar; önizleme düzeltmesi uygulanır', () => {
    for (const sablon of ['serbest', 'mahkeme'] as const) {
      const c = dosya({ rapor: { bolumler: {}, haricKartlar: [], sablon } })
      expect(model(c)).toContain('06 ABC 123'); expect(model(c)).toContain('Yandan çarpma')
      expect(model(c, { 'arac-bilgileri': false })).not.toContain('06 ABC 123'); expect(model(c, { 'arac-bilgileri': false })).toContain('Yandan çarpma')
      expect(model({ ...c, rapor: { ...c.rapor!, duzeltmeler: { 'satir|arac-1|Aracın hızı (km/sa)': { asil: '62,5', metin: 'yaklaşık 60' } } } })).toContain('yaklaşık 60')
    }
  })
  it('eski dondurulmuş kopya değişmez; yeni kopyada tablolar kalır', () => {
    const eski = suretIcin(dosya()); expect(model(eski, eski.rapor!.bolumler)).not.toContain('06 ABC 123')
    const yeni = suretIcin(normalizeCase(raporIstegi(dosya()).snapshot as never)); expect(model(yeni, yeni.rapor!.bolumler)).toContain('06 ABC 123')
  })
})
