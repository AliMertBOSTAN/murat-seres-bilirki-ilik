import { describe, it, expect } from 'vitest'
import { FACTOR_BY_ID } from '@/content'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { normalizeCase, type CaseData } from '@/model/case'
import { bilirkisiSatirlari, ekBilirkisiBloklari, satirYaz } from '@/lib/ekBilirkisi'
import { sablonluRaporPlani } from '@/lib/mahkemeSablonu'
import { raporModeli } from '@/lib/raporModeli'
import { udfIcerigi } from '@/lib/udf'
import { KART_ST02_BASLIK, KART_V1_BASLIK, kartSatirlari } from '@/lib/veriSablonu'

const TIP = 'yol-elemanlari.yolun-tipi', YUZEY = 'yol-elemanlari.yolun-yuzeyi', ALKOL = 'surucu.surucunun-alkol-kontrolu'
const secim = { bolumler: {} as Record<string, boolean>, haricKartlar: new Set<string>() }
const ornek = (sablon?: 'mahkeme'): CaseData => normalizeCase({
  suruculer: [{}], rapor: { bolumler: {}, haricKartlar: [], sablon },
  factorEntries: [
    { factorId: TIP, entityIndex: null, ekBilirkisi: ['İnşaat Mühendisliği'], ekBilirkisiGerekce: 'Kaplama numunesi incelenmeli' },
    { factorId: YUZEY, entityIndex: null, ekBilirkisi: ['İnşaat Mühendisliği'] },
    { factorId: ALKOL, entityIndex: 0, ekBilirkisi: ['Sağlık Bilirkişisi'] },
  ],
})
const metin = (c: CaseData) => udfIcerigi(raporModeli(c, { rows: [], etken: 0, incelenmeli: 0 }, evaluateAll(c, S), S))

describe('Ek bilirkişiler', () => {
  it('kartlardaki istekler uzmanlığa göre toplanır; hangi bölümlerden istendiği görünür', () => {
    const r = bilirkisiSatirlari(ornek(), evaluateAll(ornek(), S))
    expect(r.map((x) => x.uzmanlik)).toEqual(['İnşaat Mühendisliği', 'Sağlık Bilirkişisi'])
    expect(r[0].bolum).toMatch(/YOLUN TİPİ; .*YOLUN YÜZEYİ/i); expect(r[0].bolum).not.toMatch(/\d\.\d/)
    expect(r[0]).toMatchObject({ gerekce: 'Kaplama numunesi incelenmeli', gorev: 'Komisyon' })
    expect(r[1].bolum).toMatch(/\(sürücü 1\)$/)
  })
  it('satır düzenlenir, çıkarılır, elle eklenir; kartlar değişince dokunulmayan alanlar güncellenir', () => {
    const c = ornek(), id = 'oto:İnşaat Mühendisliği'
    c.ekBilirkisi = { satirlar: satirYaz(c, id, { gerekce: 'Elle yazılan gerekçe' }) }
    c.ekBilirkisi.satirlar = [...satirYaz(c, 'oto:Sağlık Bilirkişisi', { cikarildi: true }), { id: 'el:1', uzmanlik: 'Yol Bilirkişisi', bolum: 'Genel' }]
    c.factorEntries = c.factorEntries.filter((e) => e.factorId !== YUZEY)
    const r = bilirkisiSatirlari(c, evaluateAll(c, S))
    expect(r[0]).toMatchObject({ gerekce: 'Elle yazılan gerekçe' }); expect(r[0].bolum).not.toMatch(/YÜZEY/i)
    const b = JSON.stringify(ekBilirkisiBloklari(c, evaluateAll(c, S)))
    expect(b).toContain('Yol Bilirkişisi'); expect(b).not.toContain('Sağlık Bilirkişisi')
  })
  it('ihtiyaç bildirimi: takdir merciin, isim ve imza yok; heyet: ad ve imza sütunu', () => {
    const c = ornek()
    c.ekBilirkisi = { satirlar: [{ id: 'oto:İnşaat Mühendisliği', ad: 'Ayşe Yılmaz' }] }
    const i = JSON.stringify(ekBilirkisiBloklari(c, evaluateAll(c, S)))
    expect(i).toContain('takdir mahkemeye aittir'); expect(i).not.toMatch(/İmza|Ayşe Yılmaz|Kanun/)
    c.dosya.dosyaTuru = 'savcilik'; expect(JSON.stringify(ekBilirkisiBloklari(c, evaluateAll(c, S)))).toContain('Cumhuriyet Başsavcılığına aittir')
    c.ekBilirkisi.bicim = 'heyet'
    const h = JSON.stringify(ekBilirkisiBloklari(c, evaluateAll(c, S)))
    expect(h).toContain('Ayşe Yılmaz'); expect(h).toContain('İmza')
  })
  it('rapordaki yeri: bağımsız düzende sonuçtan önce; şablonda ihtiyaç 5., heyet 6. bölümde; kapatılabilir; istek yoksa bölüm yok', () => {
    const yer = (c: CaseData, bolumler = {}) => { const p = sablonluRaporPlani(c, S, evaluateAll(c, S), { ...secim, bolumler }); const i = p.findIndex((b) => b.tur === 'ek-bilirkisi'); return i < 0 ? null : { sonraki: p[i + 1]?.tur, ana: (p.slice(0, i).reverse().find((b) => b.tur === 'ana') as { id?: string })?.id } }
    expect(yer(ornek())).toEqual({ sonraki: 'sonuc', ana: undefined })
    const m = ornek('mahkeme'); expect(yer(m)?.ana).toBe('mb-analiz')
    m.ekBilirkisi = { bicim: 'heyet' }; expect(yer(m)?.ana).toBe('sonuc')
    expect(yer(m, { 'ek-bilirkisi': false })).toBeNull()
    expect(yer(normalizeCase({}))).toBeNull()
    for (const s of [undefined, 'mahkeme'] as const) { const x = metin(ornek(s)); expect(x).toContain('EK BİLİRKİŞİ GÖREVLENDİRİLMESİNE İLİŞKİN GÖRÜŞ'); expect(x).toContain('Kaplama numunesi incelenmeli') }
  })
  it('veri şablonu sütunları başlıklarla hizalı', () => {
    const r = kartSatirlari(ornek(), [FACTOR_BY_ID.get(TIP)!, FACTOR_BY_ID.get(ALKOL)!])
    expect(r.st02[0]).toHaveLength(KART_ST02_BASLIK.length); expect(r.v1[0]).toHaveLength(KART_V1_BASLIK.length)
    expect(r.st02[0][KART_ST02_BASLIK.indexOf('Ek Bilirkişi Gerekçesi')]).toBe('Kaplama numunesi incelenmeli')
    expect(r.v1[0][KART_V1_BASLIK.indexOf('Ek Bilirkişi İhtiyacı')]).toBe('Sağlık Bilirkişisi')
  })
})
