import { describe, it, expect } from 'vitest'
import { ALL_FACTORS, FACTOR_BY_ID } from '@/content'
import { effectiveFactors } from '@/engine/selectors'
import { trimAll } from '@/engine/overrides'
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from '@/store/settingsStore'
import { KART_BOLUMLERI, kartListesi, kartListesiYaz, kartSecenekleri, topluMetin, topluOku } from '@/lib/kartListeleri'
import { listeAra, listeKatalogu } from '@/lib/listeKatalogu'
import { st02Delilleri } from '@/lib/delil'
import { diffSettings } from '@/lib/settingsDiff'

const S = DEFAULT_SETTINGS
const ST = ALL_FACTORS.filter((f) => f.st02 && !f.legacy && !f.draft)
const ARAC = ST.find((f) => f.group === 'arac-st02')!, V1 = ALL_FACTORS.find((f) => f.group === 'arac' && !f.st02 && !f.legacy && !f.draft)!
const uygula = (s: Settings, p: Partial<Settings>) => ({ ...s, ...p })
const kart = (s: Settings, id: string) => effectiveFactors(s).find((f) => f.id === id)!

describe('Kart listeleri', () => {
  it('toplu metin gidiş dönüşte hiçbir kartın listesini değiştirmez', () => {
    for (const f of ALL_FACTORS.filter((x) => !x.legacy && !x.draft)) for (const b of KART_BOLUMLERI) {
      const l = kartListesi(f, b).filter((x) => x.kod || x.metin || x.kaynak)
      const sade = (x: typeof l) => x.map((y) => [y.kod, y.metin, y.kaynak ?? ''].map((z) => z.replace(/\s+/g, ' ').trim()))
      expect(sade(topluOku(topluMetin(l, b), b, l)), `${f.id} ${b}`).toEqual(sade(l))
    }
  })
  it('Excel sütunları, kodsuz satır ve boş satır', () => {
    expect(topluOku('K-1\tBirinci\r\n\nYalnız metin\nK-2 | İkinci | devamı', 'tedbir')).toEqual([{ kod: 'K-1', metin: 'Birinci', row: 0 }, { kod: '', metin: 'Yalnız metin', row: 0 }, { kod: 'K-2', metin: 'İkinci | devamı', row: 0 }])
    expect(topluOku('D-9\tFren izi\tFotoğraf', 'delil')).toEqual([{ kod: 'D-9', metin: 'Fren izi', kaynak: 'Fotoğraf', row: 0 }])
  })
  it('araç kartı ve eski şablonlu kartta 7 ve 8 düzenlenir; birbirine ve öteki düzenlemeye dokunmaz, varsayılana döner', () => {
    for (const f of [ARAC, V1]) {
      let s: Settings = { ...S, contentOverrides: { [f.id]: { title: 'Başka ad' } } }
      s = uygula(s, kartListesiYaz(s, f, 'inceleme', [...kartListesi(f, 'inceleme'), { kod: '', metin: 'Serviste incelendi', row: 0 }]))
      s = uygula(s, kartListesiYaz(s, f, 'tedbir', [{ kod: '', metin: 'Bakım yapıldı', row: 0 }]))
      // Yayın / yeniden yükleme sonrası da durur
      const k = kart(mergeSettings(JSON.parse(JSON.stringify(s))), f.id)
      expect(kartSecenekleri(k, 'inceleme').at(-1)!.metin, f.id).toBe('Serviste incelendi'); expect(kartSecenekleri(k, 'tedbir').map((x) => x.metin)).toEqual(['Bakım yapıldı'])
      s = uygula(s, kartListesiYaz(s, f, 'inceleme', undefined)); s = uygula(s, kartListesiYaz(s, f, 'tedbir', undefined))
      expect(s.contentOverrides).toEqual({ [f.id]: { title: 'Başka ad' } })
    }
  })
  it('delil: kodsuz kaynaksız yeni madde ardındakileri gizlemez; sondaki açıklama satırları madde olmaz ve kaybolmaz', () => {
    const f = ST.find((x) => x.st02!.delilKodlama.length > kartListesi(x, 'delil').length && kartListesi(x, 'delil').length > 2) ?? ARAC
    const l = kartListesi(f, 'delil'), aciklama = f.st02!.delilKodlama.length - l.length
    const yeni = [{ ...l[0], kod: '', kaynak: '' }, { kod: '', metin: 'Yalnız alan', kaynak: '', row: 0 }, ...l.slice(1)]
    const s = uygula(S, kartListesiYaz(S, f, 'delil', yeni)), k = kart(s, f.id)
    expect(st02Delilleri(k).map((x) => x.ad)).toEqual(expect.arrayContaining(['Yalnız alan', l.at(-1)!.metin])); expect(kartListesi(k, 'delil')).toHaveLength(yeni.length)
    expect(k.st02!.delilKodlama).toHaveLength(yeni.length + aciklama)
    // Aynı listeyi geri yazmak düzenleme sayılmaz
    expect(trimAll(kartListesiYaz(S, f, 'delil', l).contentOverrides)).toEqual({})
  })
  it('her kart katalogda; aramada asıl listelerden sonra gelir', () => {
    const k = listeKatalogu(S)
    for (const f of [...ST, V1]) expect(k.find((x) => x.id === `kart:${f.id}`), f.id).toBeTruthy()
    const r = listeAra(k, 'yol tipi'); expect(r[0].kayit.tur).not.toBe('kartListesi'); expect(FACTOR_BY_ID.has(ARAC.id)).toBe(true)
  })
  it('paylaşım ayarı: varsayılan ortak, bozuk değer ortak sayılır, yayın farkında adıyla görünür', () => {
    expect(mergeSettings({}).elleEklenenler).toBe('ortak'); expect(mergeSettings({ elleEklenenler: 'x' as never }).elleEklenenler).toBe('ortak')
    expect(diffSettings(S, { ...S, elleEklenenler: 'ozel' }).map((x) => x.label)).toEqual(['Listeler › Elle eklenen tespit ve tedbirleri kim görür'])
  })
})
