/** Referans veri erişimi (il/ilçe/mahalle, istatistik). Büyük setler gerektiğinde yüklenir.
 *  İl → ilçe → mahalle/köy: data/source/turkiye-il-ilce-mahalle-koy.json'dan üretilir (scripts/extract/build_yerlesim.py);
 *  nüfus / taşıt / kaza / KGM tabloları Excel'den (v1 arşivi) gelmeye devam eder. */
import ilIlce from '@data/reference/il-ilce.json'
import mahalleIndex from '@data/reference/mahalle/index.json'
import { trUpper } from '@/engine/excel-compat'
import { resolveIlce } from '@/engine/yerlesim'

type MahalleFile = { default: { il: string; ilceler: Record<string, (string | { mahalle: string; belde: string })[]> } }
const mahalleFiles = import.meta.glob(['../../data/reference/mahalle/*.json', '!**/index.json']) as Record<string, () => Promise<MahalleFile>>

export const ILLER: string[] = Object.keys(ilIlce.data)
export const IL_ILCE_VERSION: string = ilIlce.version
export const MAHALLE_ROW_COUNT: number = mahalleIndex.rowCount

export function findIl(il: string | undefined | null): string | undefined {
  if (!il) return undefined
  return ILLER.find((k) => trUpper(k) === trUpper(il.trim()))
}
export function getIlceler(il: string | undefined | null): string[] {
  const key = findIl(il)
  return key ? (ilIlce.data as Record<string, string[]>)[key] : []
}
/** Eski biçimli ilçe adını ("Gölbaşı / Adıyaman", "Kazan") güncel listedeki ada çevirir; yoksa undefined. */
export function findIlce(il: string | undefined | null, ilce: string | undefined | null): string | undefined {
  return resolveIlce(il, ilce, getIlceler(il))
}

const cache = new Map<string, Promise<Record<string, (string | { mahalle: string; belde: string })[]>>>()
export function getMahalleler(il: string | undefined | null, ilce: string | undefined | null): Promise<string[]> {
  if (!il || !ilce) return Promise.resolve([])
  const files = mahalleIndex.files as Record<string, string>
  const key = Object.keys(files).find((k) => trUpper(k) === trUpper(il.trim()))
  if (!key) return Promise.resolve([])
  const file = files[key]
  if (!cache.has(file)) {
    const path = Object.keys(mahalleFiles).find((p) => p.endsWith('/' + file))
    cache.set(file, path ? mahalleFiles[path]().then((m) => m.default.ilceler) : Promise.resolve({}))
  }
  return cache.get(file)!.then((ilceler) => {
    const ik = resolveIlce(il, ilce, Object.keys(ilceler))
    if (!ik) return []
    return ilceler[ik].map((m) => (typeof m === 'string' ? m : `${m.mahalle} (${m.belde})`))
  })
}

/** İl nüfus / araç / kaza toplamları (TÜİK 2023) — sistem istatistiğinin başlangıç verisi */
export const loadIlTabani = () => import('@data/reference/il-istatistik-2023.json').then((m) => m.default.data)

/** İl çarpanının girdileri (2025, scripts/extract/build_il_tehlike.py) */
export const loadIlTehlikesi = () => import('@data/reference/il-tehlike-2025.json').then((m) => m.default.data)

export async function loadIstatistikRef() {
  const [ilIst, ilceNufus, kgm] = await Promise.all([
    import('@data/reference/il-istatistik-2023.json'), import('@data/reference/ilce-nufus-2023.json'), import('@data/reference/kgm-trafik-sayim.json'),
  ])
  return { ilIstatistik: ilIst.default.data, ilceNufus: ilceNufus.default.data, kgm: kgm.default.data, alRows: ilIst.default.ilceKazaLookupAL, meta: { il: ilIst.default.version, ilce: ilceNufus.default.version, kgm: kgm.default.version } }
}
