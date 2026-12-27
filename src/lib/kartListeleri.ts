/**
 * Kartın yöneticice düzenlenen listeleri: 6. Somut tespitler, 7. İnceleme durumu, 8. Tedbir alma durumu, 9. Delil kodlaması.
 * Bütün kartlarda aynı biçimde okunur ve yazılır; değişiklik contentOverrides katmanındadır (taslak → Yayınla):
 *  - ST-02 kartı: st02.somutTespitler / incelemeDurumlari / tedbirler / delilKodlama
 *  - öteki kartlar (sürücü, yolcu, yaya, araç ek tespitleri): kartListeleri.tespit / inceleme / tedbir. Delil kodları genel
 *    listeden gelir (Ayarlar › Delil Kodları)
 */
import { INCELEME_DURUMLARI, type FactorDef, type St02Content } from '@/engine/types'
import type { Settings } from '@/store/settingsStore'
import { duzenliKart } from './listeKatalogu'

export const KART_BOLUMLERI = ['tespit', 'inceleme', 'tedbir', 'delil'] as const
export type KartBolumu = (typeof KART_BOLUMLERI)[number]
export const BOLUM_ADI: Record<KartBolumu, string> = { tespit: '6. Somut tespitler', inceleme: '7. İnceleme durumu', tedbir: '8. Tedbir alma durumu', delil: '9. Delil kodlaması' }
const ST02_ALANI = { tespit: 'somutTespitler', inceleme: 'incelemeDurumlari', tedbir: 'tedbirler', delil: 'delilKodlama' } as const

/** Bir satır. Delilde `metin` inceleme alanı, `kaynak` delilin kaynağıdır. */
export interface KartSatiri { kod: string; metin: string; kaynak?: string; row: number }

/** Paketteki delil listesinin sonundaki kodsuz ve kaynaksız satırlar açıklamadır, madde değildir (row: Excel satırı; yönetici satırında 0) */
export const delilMaddeSayisi = (l: St02Content['delilKodlama']): number => { const i = l.findIndex((d) => !d.kod && !d.kaynak && d.row > 0); return i < 0 ? l.length : i }

export function kartListesi(def: FactorDef, bolum: KartBolumu): KartSatiri[] {
  if (bolum === 'delil') { const l = def.st02?.delilKodlama ?? []; return l.slice(0, delilMaddeSayisi(l)).map((d) => ({ kod: d.kod, metin: d.alan, kaynak: d.kaynak, row: d.row })) }
  if (def.st02) return def.st02[ST02_ALANI[bolum]]
  return def.kartListeleri?.[bolum] ?? (bolum === 'inceleme' ? INCELEME_DURUMLARI.map((metin) => ({ kod: '', metin, row: 0 })) : [])
}
/** Karttaki seçim için dolu satırlar */
export const kartSecenekleri = (def: FactorDef, bolum: KartBolumu): KartSatiri[] => kartListesi(def, bolum).filter((x) => x.metin.trim())

export function kartListesiDegisti(settings: Pick<Settings, 'contentOverrides'>, id: string, bolum: KartBolumu): boolean {
  const ov = settings.contentOverrides[id]
  return !!ov?.st02?.[ST02_ALANI[bolum]] || (bolum !== 'delil' && !!ov?.kartListeleri?.[bolum])
}

/** Listeyi yönetici katmanına yazar; satirlar undefined → varsayılana döner. Karttaki öteki düzenlemelere dokunmaz. */
export function kartListesiYaz(settings: Settings, kart: FactorDef, bolum: KartBolumu, satirlar: KartSatiri[] | undefined): Pick<Settings, 'contentOverrides'> {
  const hepsi = { ...settings.contentOverrides }, ov: Partial<FactorDef> = { ...hepsi[kart.id] }
  if (kart.st02) {
    const st = { ...ov.st02 } as Partial<St02Content>
    if (!satirlar) delete st[ST02_ALANI[bolum]]
    else if (bolum === 'delil') {
      const l = duzenliKart(settings, kart).st02!.delilKodlama
      // Kodu ve kaynağı silinen paket satırı açıklama satırı sanılıp ardındakileri gizlemesin
      st.delilKodlama = [...satirlar.map((x) => ({ alan: x.metin, kod: x.kod, kaynak: x.kaynak ?? '', row: x.kod || x.kaynak ? x.row : 0 })), ...l.slice(delilMaddeSayisi(l))]
    } else st[ST02_ALANI[bolum]] = satirlar.map(({ kod, metin, row }) => ({ kod, metin, row }))
    if (Object.keys(st).length) ov.st02 = st as St02Content; else delete ov.st02
  } else if (bolum !== 'delil') {
    const l = { ...ov.kartListeleri }
    if (satirlar) l[bolum] = satirlar.map(({ kod, metin, row }) => ({ kod, metin, row })); else delete l[bolum]
    if (Object.keys(l).length) ov.kartListeleri = l; else delete ov.kartListeleri
  }
  if (Object.keys(ov).length) hepsi[kart.id] = ov; else delete hepsi[kart.id]
  return { contentOverrides: hepsi }
}

/** Toplu düzenleme: her satır bir madde, sütunlar " | " ile ayrılır (kod | metin; delilde kod | inceleme alanı | kaynak). Kodsuz madde yalnız metindir. */
export function topluMetin(l: KartSatiri[], bolum: KartBolumu): string {
  return l.map((x) => (bolum === 'delil' ? [x.kod, x.metin, x.kaynak ?? ''].join(' | ') : x.kod || x.metin.includes('|') ? `${x.kod} | ${x.metin}` : x.metin).trim()).join('\n')
}
/** Excel'den yapıştırılan sekmeli satırlar da okunur. Değişmeyen satır paketteki yerini (row) korur. */
export function topluOku(t: string, bolum: KartBolumu, eski: KartSatiri[] = []): KartSatiri[] {
  return t.split('\n').map((s) => s.replace(/\r$/, '')).filter((s) => s.replace(/[|\s]/g, '')).map((s) => {
    const p = s.split(s.includes('\t') ? '\t' : '|').map((x) => x.trim())
    const x = p.length === 1 ? { kod: '', metin: p[0] } : bolum === 'delil' ? { kod: p[0], metin: p[1], kaynak: p.slice(2).join(' | ') } : { kod: p[0], metin: p.slice(1).join(' | ') }
    const v = eski.find((e) => e.kod === x.kod && e.metin === x.metin && (e.kaynak ?? '') === (('kaynak' in x ? x.kaynak : '') ?? ''))
    return { ...x, row: v?.row ?? 0 }
  })
}
