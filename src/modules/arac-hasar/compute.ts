/** Araç Hasar Şeması hesabı. Sunucu da kullanır (sistem istatistiği): `@/` yolu içermez. */
import { AILE, AILELER, DERECELER, HASAR_TURLERI, HAVA_YASTIGI, SIDDET, type AileId, type Derece, type HasarTuru, type Malzeme, type Parca } from './veri.ts'

export const HASAR_MODUL_ID = 'arac-hasar'
/** Bir parçanın işaretleri: t = hasar türleri, d = derece (yalnız kademeli türlerde) */
export interface Isaret { t: HasarTuru[]; d?: Derece }
/** araclar[i].hasar. İşaretler şema başına tutulur: şema değişince öncekiler silinmez. */
export interface HasarVeri { /** elle seçilen şema; yoksa araç cinsinden */ sema?: AileId; /** römork şeması da gösterilsin; yoksa araç cinsinden */ romork?: boolean; isaretler?: Partial<Record<AileId, Record<string, Isaret>>>; deger?: string; not?: string }
/** Yöneticinin değiştirdiği değerler (yalnız farklar) */
export interface HasarAyar { pay?: Record<string, Record<string, number>>; siddet?: Record<string, Record<string, number>> }

const nesne = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const sayi = (v: unknown, en: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= en ? v : undefined)

/** Araç cinsi → şema. Belirsiz cinslerde (Diğer, Özel amaçlı araç…) null: şemayı kullanıcı seçer. */
export function cinstenSema(cinsi: unknown): { aile: AileId | null; romork: boolean } {
  const s = String(cinsi ?? '').toLocaleLowerCase('tr-TR')
  const romork = /römork|dorse/.test(s)
  const kurallar: [RegExp, AileId][] = [
    [/çekici/, 'cekici'], [/iş makine/, 'is-makinesi'], [/traktör|tarım/, 'traktor'], [/elektrikli kişisel|skuter|scooter/, 'e-scooter'], [/motosiklet|motorlu bisiklet|moped/, 'motosiklet'],
    [/bisiklet/, 'bisiklet'], [/minibüs|servis aracı|ambulans|panelvan/, 'minibus'], [/otobüs|midibüs|toplu taşıma/, 'otobus'], [/kamyonet/, 'kamyonet'], [/kamyon|yük taşıma|itfaiye/, 'kamyon'], [/otomobil|taksi/, 'otomobil'],
  ]
  return { aile: kurallar.find(([r]) => r.test(s))?.[1] ?? null, romork }
}
export const hasarVerisi = (arac: unknown): HasarVeri => nesne(nesne(arac).hasar) as HasarVeri
/** Araçta gösterilecek şemalar: aracın kendisi ve varsa römorku */
export function aracSemalari(arac: unknown): AileId[] {
  const v = hasarVerisi(arac), c = cinstenSema(nesne(arac).cinsi)
  const ana = v.sema && AILE[v.sema] ? v.sema : c.aile
  return [...new Set([...(ana ? [ana] : []), ...(v.romork ?? c.romork ? ['romork' as const] : [])])]
}

export const payi = (aile: AileId, p: Parca, ayar?: HasarAyar) => sayi(ayar?.pay?.[aile]?.[p.id], 100) ?? p.pay
export const siddeti = (m: Malzeme, t: HasarTuru, ayar?: HasarAyar) => (SIDDET[m][t] === undefined ? undefined : sayi(ayar?.siddet?.[m]?.[t], 1) ?? SIDDET[m][t])
export const parcaTurleri = (p: Parca) => HASAR_TURLERI.filter((t) => SIDDET[p.malzeme][t.id] !== undefined && (t.id !== 'acilma' || p.id === HAVA_YASTIGI))
const kademeli = new Set(HASAR_TURLERI.filter((t) => t.kademeli).map((t) => t.id))
export const kademeliMi = (t: HasarTuru[]) => t.some((x) => kademeli.has(x))
/** Parçanın hasar ağırlığı: en ağır tür sayılır, türler toplanmaz (tek işlem hepsini giderir) */
export function agirlik(p: Parca, i: Isaret, ayar?: HasarAyar): number {
  const carpan = DERECELER.find((x) => x.id === i.d)?.carpan ?? 1
  return Math.max(0, ...i.t.map((t) => Math.min(1, (siddeti(p.malzeme, t, ayar) ?? 0) * (kademeli.has(t) ? carpan : 1))))
}

export interface HasarSatiri { parca: Parca; isaret: Isaret; agirlik: number; /** araca göre hasar payı (%) */ yuzde: number; turler: string }
export interface SemaSonucu { aile: AileId; ad: string; satirlar: HasarSatiri[]; oran: number; kritik: Parca[] }
export const turMetni = (i: Isaret) => { const d = i.d && kademeliMi(i.t) ? DERECELER.find((x) => x.id === i.d)?.ad.toLocaleLowerCase('tr-TR') : ''; return i.t.map((t) => HASAR_TURLERI.find((x) => x.id === t)!.ad.toLocaleLowerCase('tr-TR')).join(', ') + (d ? ` (${d})` : '') }

/** Tanınmayan parça / tür (elle değiştirilmiş dosya) atılır */
function gecerliIsaret(p: Parca, v: unknown): Isaret | null {
  const n = nesne(v), olur = new Set(parcaTurleri(p).map((t) => t.id))
  const t = HASAR_TURLERI.map((x) => x.id).filter((x) => Array.isArray(n.t) && n.t.includes(x) && olur.has(x))
  const d = DERECELER.find((x) => x.id === n.d)?.id
  return t.length ? { t, ...(d && kademeliMi(t) ? { d } : {}) } : null
}
export function semaHesapla(aile: AileId, isaretler: unknown, ayar?: HasarAyar): SemaSonucu {
  const a = AILE[aile], n = nesne(isaretler)
  // Yönetici payları değiştirince toplam 100 olmayabilir: oran toplama göre alınır
  const toplam = a.parcalar.reduce((t, p) => t + payi(aile, p, ayar), 0) || 100
  const satirlar = a.parcalar.flatMap((parca): HasarSatiri[] => {
    const isaret = gecerliIsaret(parca, n[parca.id])
    if (!isaret) return []
    const g = agirlik(parca, isaret, ayar)
    return [{ parca, isaret, agirlik: g, yuzde: (payi(aile, parca, ayar) * g * 100) / toplam, turler: turMetni(isaret) }]
  })
  return { aile, ad: a.ad, satirlar, oran: Math.min(100, satirlar.reduce((t, x) => t + x.yuzde, 0)), kritik: satirlar.filter((x) => x.parca.kritik).map((x) => x.parca) }
}
export const aracHasari = (arac: unknown, ayar?: HasarAyar): SemaSonucu[] => { const v = hasarVerisi(arac); return aracSemalari(arac).map((a) => semaHesapla(a, nesne(v.isaretler)[a], ayar)) }

export const yuzdeMetni = (x: number) => (x > 0 && x < 0.05 ? '%0,1’den az' : `%${x.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`)

/* ---- sistem istatistiği ---- */
/** Anonim kayda yazılan ham işaretler: oran, gösterildiği anda yayındaki katsayılarla hesaplanır */
export const hasarKodu = (s: SemaSonucu) => `${s.aile}|${s.satirlar.map((x) => `${x.parca.id}:${x.isaret.t.join('+')}${x.isaret.d ? `:${x.isaret.d}` : ''}`).join(',')}`
export function hasarGrubu(kod: string, ayar?: HasarAyar): string | null {
  const [aile, l = ''] = kod.split('|')
  if (!AILELER.some((a) => a.id === aile)) return null
  const s = semaHesapla(aile as AileId, Object.fromEntries(l.split(',').map((x) => { const [p, t = '', d] = x.split(':'); return [p, { t: t.split('+'), d }] })), ayar)
  const o = s.oran
  return !s.satirlar.length ? null : o <= 1 ? '%1 ve altı' : o <= 5 ? '%1–5' : o <= 10 ? '%5–10' : o <= 25 ? '%10–25' : o <= 50 ? '%25–50' : '%50 üstü'
}
export const BOLGELER = ['Ön', 'Arka', 'Sağ yan', 'Sol yan', 'Üst', 'Mekanik, iç aksam ve diğer'] as const
type Bolge = (typeof BOLGELER)[number]
/** Yanı belli olmayan parçaların bölgesi (şemalar arasında ortak kimlikler); sag- / sol- ile başlayanlar kendi yanındadır, farlar ön, stoplar arka */
const BOLGE_LISTESI: Partial<Record<Bolge, string>> = {
  Ön: 'on-tampon motor-kaputu on-cam on-panel on-panjur-kaput on-duvar on-teker on-camurluk on-furs on-catal on-agirlik-tampon on-iskelet on-panel-sogutma sogutma-on-panel gogus-on-panel farlar far-on-grenaj kafa-demiri-gidon gidon-bogaz gidon-direk kumanda-kollari-gosterge gosterge-kumanda fren-vites-kollari kepce-atasman kingpin-ceki kabin',
  Arka: 'arka-cam bagaj-kapagi arka-kapi arka-tampon arka-kasa-kapagi arka-kapak arka-tampon-koruma arka-tampon-stop arka-iskelet-panel arka-camurluk-stop arka-sasi-havuz arka-teker stop-lambalari motor-kapagi sele-kuyruk-stop karsi-agirlik-arka-tampon hidrolik-uc-nokta kabin-sirt motor-kaputu@is-makinesi sag-arka-kapi@romork sol-arka-kapi@romork',
  Üst: 'tavan-saci tavan tavan-branda kabin-tavan kabin-tavan-ruzgarlik klima-unitesi bom-kol kasa-taban kasa-taban-on-duvar taban ayak-platformu yakit-deposu@motosiklet sele kabin@traktor kabin@is-makinesi',
  'Sağ yan': 'on-yolcu-kapisi orta-arka-yolcu-kapisi', 'Sol yan': 'surucu-cami',
}
const BOLGE = new Map(Object.entries(BOLGE_LISTESI).flatMap(([b, l]) => l.split(' ').map((id) => [id, b as Bolge] as const)))
export function parcaBolgesi({ id }: Pick<Parca, 'id'>, aile: AileId): Bolge {
  const b = BOLGE.get(`${id}@${aile}`) ?? BOLGE.get(id)
  if (b) return b
  if (/^(sag|sol)-far$/.test(id)) return 'Ön'
  if (/^(sag|sol)-stop/.test(id)) return 'Arka'
  return id.startsWith('sag-') ? 'Sağ yan' : id.startsWith('sol-') ? 'Sol yan' : 'Mekanik, iç aksam ve diğer'
}
