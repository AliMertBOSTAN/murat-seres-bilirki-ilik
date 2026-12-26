import { describe, it, expect } from 'vitest'
import { INPUT_FIELDS, LISTS, FACTOR_BY_ID } from '@/content'
import { DEFAULT_SETTINGS, type Settings } from '@/store/settingsStore'
import { alanListesi, etkisizDegisiklikler, girdiSecenekleri, listeAra, listeKatalogu, siniflariYaz } from '@/lib/listeKatalogu'

const S = DEFAULT_SETTINGS
const katalog = listeKatalogu(S)
const ilk = (q: string, k = katalog) => listeAra(k, q)[0]
type Alan = Parameters<typeof girdiSecenekleri>[0] & { path: string; kind: string }
const ALANLAR = INPUT_FIELDS.grs1 as unknown as Alan[]
const alan = (path: string) => ALANLAR.find((f) => f.path === path)!

describe('Listeler kataloğu', () => {
  it('yalnız ekrana gelen listeler: tekil, adı ve yeri belli, Excel kalıntısı yok', () => {
    expect(new Set(katalog.map((k) => k.id)).size).toBe(katalog.length)
    // İstatistik metin bloklarının listeleri (ist-…) ekranda görünür; Excel kalıntısı ölçüsüne iki yanda da katılmaz
    expect(katalog.filter((k) => k.tur === 'liste' && !k.id.startsWith('ist-')).length).toBeLessThan(Object.keys(LISTS).filter((id) => !id.startsWith('ist-')).length / 4)
    for (const k of katalog) { expect(k.ad, k.id).toBeTruthy(); expect(k.yerler.length, k.id).toBeGreaterThan(0) }
    // Seçeneği olmayan yalnız, listesi henüz doldurulmamış birkaç kart
    expect(katalog.filter((k) => k.tur !== 'sekme' && !k.ogeler.length && !k.bolum.startsWith('Kartlar ›')).map((k) => k.id)).toEqual([])
    // Formun okumadığı kopyalar yok
    for (const kopya of ['meslek', 'ogrenim', 'kaza-sonucu', 'inceleme-durumu', 'il']) expect(katalog.map((k) => k.id)).not.toContain(kopya)
  })
  it('Veri Girişi\'ndeki her seçenekli alan katalogda; formdaki seçenekler katalogdakiyle aynı', () => {
    for (const f of ALANLAR) {
      const id = alanListesi(f)
      if (!id || f.kind === 'mirror' || f.path === 'yolCevre.yolunOzelligi') continue
      const k = katalog.find((x) => x.id === id)
      expect(k, f.path).toBeTruthy()
      expect([...new Set(girdiSecenekleri(f, S))], f.path).toEqual([...new Set(k!.ogeler)])
    }
  })
  it('alan adıyla, yazım farkıyla ve içindeki seçenekle bulunur', () => {
    expect(ilk('meslek').kayit.id).toBe('bil-list-aa14-aa33')
    expect(ilk('yol tipi').kayit.id).toBe('yol-elemanlari.yolun-tipi')
    expect(ilk('MAHKEME').kayit.id).toBe('mahkeme')
    expect(listeAra(katalog, 'orta okul').some((x) => x.oge === 'Orta Okul')).toBe(true)
    expect(ilk('insaat muhendisligi').kayit.id).toBe('uzmanlik-alani')
    expect(ilk('delil kodu').kayit.id).toBe('delil')
    expect(listeAra(katalog, 'zzqq')).toEqual([])
  })
  it('kart sınıfına eklenen seçenek Veri Girişi alanına da gelir; varsayılana dönünce kalkar, öteki düzenlemeler durur', () => {
    const id = 'yol-elemanlari.yolun-tipi', f = alan('yolCevre.yolTipi')
    const siniflar = [...FACTOR_BY_ID.get(id)!.st02!.siniflar, { kod: '', ad: 'Meydan', aciklama: 'Yeni', grup: '', row: 0 }]
    const s = { ...S, contentOverrides: { [id]: { title: 'Başka ad' } } } as Settings
    const t = { ...s, ...siniflariYaz(s, id, siniflar) }
    expect(girdiSecenekleri(f, t)).toContain('Meydan')
    expect(listeKatalogu(t).find((k) => k.id === id)).toMatchObject({ degisti: true })
    const geri = { ...t, ...siniflariYaz(t, id, undefined) }
    expect(geri.contentOverrides).toEqual(s.contentOverrides)
    expect(girdiSecenekleri(f, geri)).toEqual(girdiSecenekleri(f, S))
  })
  it('kullanılmayan kopyada yapılmış eski değişiklik bulunur ve asıl listesi gösterilir', () => {
    const s = { ...S, listOverrides: { meslek: ['İŞÇİ', 'MÜHENDİS'], mahkeme: ['A'] } }
    const e = etkisizDegisiklikler(s, listeKatalogu(s))
    expect(e).toHaveLength(1)
    expect(e[0]).toMatchObject({ id: 'meslek', ikiz: { id: 'bil-list-aa14-aa33' } })
  })
})
