/**
 * Kaza krokisi: CaseData.kroki. Kroki ya sistemde çizilir (ogeler) ya dosya olarak yüklenir (dosya); ikisi birlikte saklanır,
 * çıktıya `kaynak` ile seçilen girer. Konum ve ölçüler metredir: x sağa, y aşağı, (0,0) çizim alanının ortası; açı 0 iken öğenin
 * önü yukarı bakar, açı saat yönünde artar. Çıktıya yalnız `rapor.bolumler.kroki === true` ise girer (lib/rapor › SECILINCE_GIREN).
 */
import type { EkMeta } from '@/model/ek'
import type { CaseData } from '@/model/case'
import { AILE, type AileId } from '@/modules/arac-hasar/veri'
import { aracSemalari } from '@/modules/arac-hasar/compute'

export type OgeTuru = 'yol' | 'hat' | 'viraj' | 'kavsak-t' | 'kavsak-4' | 'donel' | 'gecit'
  | 'arac' | 'yaya' | 'carpisma' | 'ok' | 'iz'
  | 'isik' | 'levha' | 'agac' | 'direk' | 'bariyer' | 'bina' | 'olcu' | 'yazi' | 'kuzey'
export type Cizgi = 'kesik' | 'duz' | 'cift' | 'yok'
export type Levha = 'dur' | 'yolver' | 'girilmez' | 'hiz' | 'yaya' | 'tehlike'
export interface Oge {
  id: string; tur: OgeTuru; x: number; y: number; aci: number
  /** Uzunluk; virajda yarıçap, kavşakta merkezden kol ucuna uzaklık, yazıda harf yüksekliği */
  boy: number
  en?: number; serit?: number; seritEn?: number; refuj?: boolean; kaldirim?: boolean; gecit?: boolean; cizgi?: Cizgi
  /** Virajın dönüş açısı (derece) */ donus?: number
  /** Ok ve izde eğrilik: ortasının yana kayması (m) */ egri?: number
  /** Noktalı yolun noktaları (öğenin kendi ekseninde, m) */ noktalar?: [number, number][]
  /** Haritadan getirildi: yeniden getirince yenilenir, çıktıya kaynak notu düşer */ harita?: boolean
  aile?: AileId; levha?: Levha; renk?: string; yazi?: string
  /** Gösterimdeki tam ad: "1. Araç — Otomobil" */ ad?: string
  /** Soluk: aracın ya da yayanın başka andaki konumu */ soluk?: boolean
  /** Sabit: sürüklenmez */ kilit?: boolean
}
export interface Kroki { kaynak: 'cizim' | 'dosya'; /** çizim alanının genişliği (m) */ alan: number; ogeler: Oge[]; dosya?: EkMeta; aciklama?: string }

export const KROKI_BOLUMU = { id: 'kroki', label: 'Kaza Krokisi', baslik: 'KAZA KROKİSİ' }
export const KROKI_YOLU = '/dosya/kroki'
/** Çizimin çıktıdaki görsel kimliği (ek değildir; Word / UYAP için o an PNG'ye çevrilir) */
export const KROKI_GORSEL_ID = 'kroki-cizim'
export const OLCEKSIZ = 'Kroki ölçeksizdir, temsilîdir.'
export const ALANLAR = [15, 30, 45, 60, 100, 150]
export const ORAN = 0.75
export const OGE_SINIRI = 300
export const NOKTA_SINIRI = 60
export const HARITA_NOTU = 'Yol şekli OpenStreetMap verisinden yaklaşık olarak alınmıştır (© OpenStreetMap katkıda bulunanlar).'

export const ARAC_RENKLERI = ['#2563EB', '#D97706', '#059669', '#9333EA', '#DB2777', '#475569', '#DC2626', '#F8FAFC']
/** Üstten görünüş boyutları [boy, en] (m); yaklaşık, sık görülen ölçüler */
export const ARAC_BOYUTU: Record<AileId, [number, number]> = {
  otomobil: [4.5, 1.8], minibus: [5.8, 2], kamyonet: [5.3, 1.9], otobus: [12, 2.55], kamyon: [8.5, 2.5], cekici: [6, 2.5], romork: [13.6, 2.55],
  motosiklet: [2.2, 0.9], bisiklet: [1.8, 0.7], 'e-scooter': [1.3, 0.6], traktor: [4.2, 2.1], 'is-makinesi': [7, 2.5],
}
export const LEVHALAR: Record<Levha, string> = { dur: 'Dur', yolver: 'Yol ver', girilmez: 'Girişi olmayan yol', hiz: 'Azami hız', yaya: 'Yaya geçidi', tehlike: 'Dikkat' }
export const CIZGILER: Record<Cizgi, string> = { kesik: 'Kesik çizgi', duz: 'Düz çizgi', cift: 'Çift düz çizgi', yok: 'Çizgi yok' }

export type OgeAlani = 'boy' | 'en' | 'serit' | 'seritEn' | 'refuj' | 'kaldirim' | 'gecit' | 'cizgi' | 'donus' | 'egri' | 'levha' | 'renk' | 'yazi' | 'soluk'
export interface OgeTanimi {
  ad: string; grup: 'Yol' | 'Kaza' | 'İşaret' | 'Çevre'
  /** Çizim sırası: yollar her zaman en altta */ katman: 0 | 1 | 2
  /** uc: iki ucundan çekilir (boy + yön); boyut: köşesinden büyür, ayrıca döndürülür; nokta: her noktasından çekilir */ tutamac: 'uc' | 'boyut' | 'nokta'
  ilk: Partial<Oge> & { boy: number }; alanlar: OgeAlani[]; boyAdi?: string; enAz: number; enCok: number
}
const YOL = { serit: 2, seritEn: 3.5, cizgi: 'kesik' as Cizgi, kaldirim: true }
export const TANIM: Record<OgeTuru, OgeTanimi> = {
  yol: { ad: 'Düz yol', grup: 'Yol', katman: 0, tutamac: 'uc', ilk: { ...YOL, boy: 60, aci: 90 }, alanlar: ['boy', 'serit', 'seritEn', 'cizgi', 'refuj', 'kaldirim'], enAz: 4, enCok: 400 },
  hat: { ad: 'Eğri yol (noktalı)', grup: 'Yol', katman: 0, tutamac: 'nokta', ilk: { ...YOL, boy: 60, noktalar: [[-32, 8], [-12, 5], [8, -3], [32, -5]] }, alanlar: ['serit', 'seritEn', 'cizgi', 'refuj', 'kaldirim'], enAz: 1, enCok: 1000 },
  viraj: { ad: 'Viraj', grup: 'Yol', katman: 0, tutamac: 'boyut', ilk: { ...YOL, boy: 25, donus: 90 }, alanlar: ['boy', 'donus', 'serit', 'seritEn', 'cizgi', 'refuj', 'kaldirim'], boyAdi: 'Yarıçap (m)', enAz: 8, enCok: 300 },
  'kavsak-t': { ad: 'T kavşak', grup: 'Yol', katman: 0, tutamac: 'boyut', ilk: { ...YOL, boy: 32, gecit: false }, alanlar: ['boy', 'serit', 'seritEn', 'cizgi', 'refuj', 'kaldirim', 'gecit'], boyAdi: 'Kol uzunluğu (m)', enAz: 12, enCok: 200 },
  'kavsak-4': { ad: 'Dört kollu kavşak', grup: 'Yol', katman: 0, tutamac: 'boyut', ilk: { ...YOL, boy: 32, gecit: false }, alanlar: ['boy', 'serit', 'seritEn', 'cizgi', 'refuj', 'kaldirim', 'gecit'], boyAdi: 'Kol uzunluğu (m)', enAz: 12, enCok: 200 },
  donel: { ad: 'Dönel kavşak', grup: 'Yol', katman: 0, tutamac: 'boyut', ilk: { ...YOL, boy: 32, en: 16, gecit: false }, alanlar: ['boy', 'en', 'serit', 'seritEn', 'cizgi', 'refuj', 'kaldirim', 'gecit'], boyAdi: 'Kol uzunluğu (m)', enAz: 16, enCok: 200 },
  gecit: { ad: 'Yaya geçidi', grup: 'Yol', katman: 1, tutamac: 'boyut', ilk: { boy: 3, en: 7 }, alanlar: ['en', 'boy'], enAz: 1, enCok: 60 },
  arac: { ad: 'Araç', grup: 'Kaza', katman: 2, tutamac: 'boyut', ilk: { boy: 4.5, en: 1.8, aile: 'otomobil' }, alanlar: ['yazi', 'renk', 'boy', 'en', 'soluk'], enAz: 0.5, enCok: 40 },
  yaya: { ad: 'Yaya', grup: 'Kaza', katman: 2, tutamac: 'boyut', ilk: { boy: 1.8 }, alanlar: ['yazi', 'boy', 'soluk'], enAz: 0.5, enCok: 15 },
  carpisma: { ad: 'Çarpışma noktası', grup: 'Kaza', katman: 2, tutamac: 'boyut', ilk: { boy: 3 }, alanlar: ['yazi', 'boy'], enAz: 0.5, enCok: 30 },
  ok: { ad: 'Seyir yönü oku', grup: 'Kaza', katman: 2, tutamac: 'uc', ilk: { boy: 8, renk: '#DC2626' }, alanlar: ['boy', 'egri', 'renk'], enAz: 1, enCok: 200 },
  iz: { ad: 'Fren izi', grup: 'Kaza', katman: 1, tutamac: 'uc', ilk: { boy: 10, en: 1.5 }, alanlar: ['boy', 'egri', 'en'], enAz: 0.5, enCok: 200 },
  isik: { ad: 'Trafik ışığı', grup: 'İşaret', katman: 2, tutamac: 'boyut', ilk: { boy: 3.6 }, alanlar: ['boy'], enAz: 1, enCok: 30 },
  levha: { ad: 'Trafik levhası', grup: 'İşaret', katman: 2, tutamac: 'boyut', ilk: { boy: 3, levha: 'dur', yazi: '50' }, alanlar: ['levha', 'yazi', 'boy'], enAz: 1, enCok: 30 },
  olcu: { ad: 'Ölçü çizgisi', grup: 'İşaret', katman: 2, tutamac: 'uc', ilk: { boy: 10, aci: 90 }, alanlar: ['boy', 'yazi'], enAz: 0.5, enCok: 400 },
  yazi: { ad: 'Yazı', grup: 'İşaret', katman: 2, tutamac: 'boyut', ilk: { boy: 1.8, yazi: 'Yazı' }, alanlar: ['yazi', 'boy', 'renk'], boyAdi: 'Harf yüksekliği (m)', enAz: 0.5, enCok: 20 },
  kuzey: { ad: 'Kuzey oku', grup: 'İşaret', katman: 2, tutamac: 'boyut', ilk: { boy: 5 }, alanlar: ['boy'], enAz: 2, enCok: 30 },
  agac: { ad: 'Ağaç', grup: 'Çevre', katman: 2, tutamac: 'boyut', ilk: { boy: 4 }, alanlar: ['boy'], enAz: 1, enCok: 30 },
  direk: { ad: 'Direk', grup: 'Çevre', katman: 2, tutamac: 'boyut', ilk: { boy: 1 }, alanlar: ['boy'], enAz: 0.4, enCok: 10 },
  bariyer: { ad: 'Bariyer / korkuluk', grup: 'Çevre', katman: 2, tutamac: 'uc', ilk: { boy: 14, aci: 90 }, alanlar: ['boy'], enAz: 1, enCok: 400 },
  bina: { ad: 'Bina', grup: 'Çevre', katman: 1, tutamac: 'boyut', ilk: { boy: 9, en: 12, yazi: 'Bina' }, alanlar: ['yazi', 'en', 'boy'], enAz: 1, enCok: 150 },
}

const kisit = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const yuvarla = (v: number) => Math.round(v * 100) / 100
export const aciDuzelt = (a: number) => yuvarla(((a % 360) + 360) % 360)
const sayi = (v: unknown, a: number, b: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? kisit(yuvarla(v), a, b) : undefined)
const yazi = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : undefined)
const icinde = <T extends string>(t: Record<T, unknown>, v: unknown): T | undefined => (typeof v === 'string' && Object.hasOwn(t, v) ? (v as T) : undefined)

const noktaOku = (v: unknown): [number, number][] | undefined => {
  const l = (Array.isArray(v) ? v.slice(0, NOKTA_SINIRI) : []).map((p) => (Array.isArray(p) ? [sayi(p[0], -500, 500), sayi(p[1], -500, 500)] : [])).filter((p): p is [number, number] => p[0] !== undefined && p[1] !== undefined)
  return l.length > 1 ? l : undefined
}
/** Kayıttan (içe aktarma, atama, eski kopya) gelen öğe: tanınmayan tür atılır, sayılar sınırlanır; çizici yalnız bunu görür */
function ogeOku(x: unknown, i: number): Oge | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>, tur = icinde(TANIM, o.tur)
  const px = sayi(o.x, -500, 500), py = sayi(o.y, -500, 500)
  if (!tur || px === undefined || py === undefined) return null
  const t = TANIM[tur], noktalar = tur === 'hat' ? noktaOku(o.noktalar) : undefined
  if (tur === 'hat' && !noktalar) return null
  const ham: Oge = {
    id: yazi(o.id, 40) || `o${i}`, tur, x: px, y: py, aci: aciDuzelt(sayi(o.aci, -3600, 3600) ?? 0), boy: sayi(o.boy, t.enAz, t.enCok) ?? t.ilk.boy,
    en: sayi(o.en, 0.3, 150) ?? t.ilk.en, serit: sayi(o.serit, 1, 8) ?? t.ilk.serit, seritEn: sayi(o.seritEn, 2, 6) ?? t.ilk.seritEn, donus: sayi(o.donus, 10, 180) ?? t.ilk.donus, egri: sayi(o.egri, -60, 60),
    cizgi: icinde(CIZGILER, o.cizgi) ?? t.ilk.cizgi, aile: icinde(AILE, o.aile) ?? t.ilk.aile, levha: icinde(LEVHALAR, o.levha) ?? t.ilk.levha,
    renk: typeof o.renk === 'string' && /^#[0-9a-f]{6}$/i.test(o.renk) ? o.renk : undefined, yazi: yazi(o.yazi, 80), ad: yazi(o.ad, 120), noktalar,
  }
  if (ham.serit) ham.serit = Math.round(ham.serit)
  for (const k of ['refuj', 'kaldirim', 'gecit', 'soluk', 'kilit', 'harita'] as const) if (o[k] === true) ham[k] = true
  return Object.fromEntries(Object.entries(ham).filter(([, v]) => v !== undefined)) as unknown as Oge
}
export function krokiOku(c: Pick<CaseData, 'kroki'>): Kroki {
  const k = (c.kroki && typeof c.kroki === 'object' ? c.kroki : {}) as Partial<Kroki>
  const d = k.dosya as Partial<EkMeta> | undefined
  return {
    kaynak: k.kaynak === 'dosya' ? 'dosya' : 'cizim', alan: sayi(k.alan, 15, 300) ?? 60,
    ogeler: (Array.isArray(k.ogeler) ? k.ogeler : []).slice(0, OGE_SINIRI).map(ogeOku).filter((x): x is Oge => !!x),
    ...(d && typeof d.id === 'string' && typeof d.name === 'string' ? { dosya: d as EkMeta } : {}), aciklama: yazi(k.aciklama, 500) ?? '',
  }
}
/** Seçili kaynakta basılacak bir kroki var mı */
export const krokiVar = (k: Kroki) => (k.kaynak === 'dosya' ? !!k.dosya : k.ogeler.length > 0)

let sira = 0
export const ogeId = () => `k${Date.now().toString(36)}${(sira++).toString(36)}`
/** Yeni öğe: yolun ortası alanın ortasına, öteki öğeler ortaya ama üst üste binmeyecek biçimde kayarak gelir */
export function yeniOge(tur: OgeTuru, alan: number, ogeler: Oge[], ek: Partial<Oge> = {}): Oge {
  const t = TANIM[tur], kat = Math.max(1, alan / 60)
  const buyuyen = t.grup === 'İşaret' && t.tutamac === 'boyut'
  const o: Oge = { id: ogeId(), tur, x: 0, y: 0, aci: 0, ...t.ilk, ...(buyuyen ? { boy: yuvarla(t.ilk.boy * kat) } : {}), ...(tur === 'yol' ? { boy: Math.max(t.ilk.boy, alan) } : {}), ...(tur === 'hat' ? { noktalar: t.ilk.noktalar!.map(([x, y]): [number, number] => [yuvarla((x * alan) / 60), yuvarla((y * alan) / 60)]) } : {}), ...ek }
  if (t.katman === 0) return o
  const adim = 3 * kat
  while (ogeler.some((x) => TANIM[x.tur].katman > 0 && Math.hypot(x.x - o.x, x.y - o.y) < adim / 2) && o.x < alan / 2 - adim) o.x = yuvarla(o.x + adim)
  return o
}

export interface HazirArac { ad: string; no: number; parcalar: { aile: AileId; belirsiz: boolean }[] }
/** Veri Girişi'ndeki araçlar; çekici + yarı römorkta iki parça. Şeması belirsiz cins otomobil olarak gelir ve kullanıcıya söylenir */
export function dosyaAraclari(c: Pick<CaseData, 'araclar'>): HazirArac[] {
  return c.araclar.map((a, i) => {
    const s = aracSemalari(a), cinsi = String((a as Record<string, unknown>).cinsi ?? '').trim()
    return { no: i + 1, ad: `${i + 1}. Araç${cinsi ? ` — ${cinsi}` : ''}`, parcalar: s.length ? s.map((aile) => ({ aile, belirsiz: false })) : [{ aile: 'otomobil', belirsiz: true }] }
  })
}
export function aracOgeleri(h: HazirArac, alan: number, ogeler: Oge[]): Oge[] {
  const renk = ARAC_RENKLERI[(h.no - 1) % 6]
  const on = yeniOge('arac', alan, ogeler, { aile: h.parcalar[0].aile, boy: ARAC_BOYUTU[h.parcalar[0].aile][0], en: ARAC_BOYUTU[h.parcalar[0].aile][1], renk, yazi: String(h.no), ad: h.ad })
  const r = h.parcalar[1]
  // Römork çekicinin arkasına, dorse beşinci tekere binecek kadar yaklaştırılarak konur
  return r ? [on, { ...on, id: ogeId(), aile: r.aile, boy: ARAC_BOYUTU[r.aile][0], en: ARAC_BOYUTU[r.aile][1], y: yuvarla(on.y + on.boy / 2 + ARAC_BOYUTU[r.aile][0] / 2 - 2.2), yazi: undefined, ad: undefined } as Oge].map((o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as unknown as Oge) : [on]
}

/** Krokinin altındaki açıklama satırı: numaralı araç ve yayaların adları (aynı ad bir kez) */
export function gosterim(k: Kroki): string {
  const l = [...new Set(k.ogeler.filter((o) => o.yazi && o.ad && (o.tur === 'arac' || o.tur === 'yaya')).map((o) => `(${o.yazi}) ${o.ad}`))]
  return l.length ? `Gösterim: ${l.join('; ')}.` : ''
}
/** Çıktıda krokinin altındaki satırlar */
export const krokiNotlari = (k: Kroki): string[] => [k.aciklama?.trim() ?? '', ...(k.kaynak === 'cizim' ? [gosterim(k), k.ogeler.some((o) => o.harita && o.tur === 'hat') ? HARITA_NOTU : '', OLCEKSIZ] : [])].filter(Boolean)

/* ---- düzenleme hesapları ---- */
/** Dik ve 45° yönlere 3° kala oturur */
export const aciOturt = (a: number) => { const y = Math.round(a / 45) * 45; return aciDuzelt(Math.abs(a - y) <= 3 ? y : Math.round(a)) }
export const yon = (dx: number, dy: number) => (Math.atan2(dx, -dy) * 180) / Math.PI
/** İki uçlu öğenin uçları: [ön, arka] */
export function uclar(o: Oge): [[number, number], [number, number]] {
  const r = (o.aci * Math.PI) / 180, dx = (Math.sin(r) * o.boy) / 2, dy = (-Math.cos(r) * o.boy) / 2
  return [[o.x + dx, o.y + dy], [o.x - dx, o.y - dy]]
}
/** Ucu çekme: öteki uç yerinde kalır */
export function ucCek(o: Oge, uc: 0 | 1, x: number, y: number): Oge {
  const t = TANIM[o.tur], [sx, sy] = uclar(o)[uc === 0 ? 1 : 0]
  const aci = aciOturt(yon(x - sx, y - sy)), boy = kisit(Math.hypot(x - sx, y - sy), t.enAz, t.enCok), r = (aci * Math.PI) / 180
  return { ...o, aci: aciDuzelt(uc === 0 ? aci : aci + 180), boy: yuvarla(boy), x: yuvarla(sx + (Math.sin(r) * boy) / 2), y: yuvarla(sy - (Math.cos(r) * boy) / 2) }
}
/** Köşeden büyütme: oran korunur; bina ve yaya geçidinde en ile boy ayrı değişir. (bas → simdi: öğenin merkezine göre) */
export function boyutla(o: Oge, bas: [number, number], simdi: [number, number]): Oge {
  const t = TANIM[o.tur]
  if (o.tur === 'bina' || o.tur === 'gecit') {
    const r = (-o.aci * Math.PI) / 180, lx = simdi[0] * Math.cos(r) - simdi[1] * Math.sin(r), ly = simdi[0] * Math.sin(r) + simdi[1] * Math.cos(r)
    return { ...o, en: yuvarla(kisit(Math.abs(lx) * 2, 1, 150)), boy: yuvarla(kisit(Math.abs(ly) * 2, t.enAz, t.enCok)) }
  }
  const f = Math.hypot(...simdi) / Math.max(0.1, Math.hypot(...bas)), boy = kisit(o.boy * f, t.enAz, t.enCok)
  return { ...o, boy: yuvarla(boy), ...(o.tur === 'arac' && o.en ? { en: yuvarla(kisit((o.en * boy) / o.boy, 0.3, 150)) } : {}) }
}
/** Noktalı yol: noktayı taşı / araya nokta koy / nokta sil (en az iki nokta kalır) */
export const noktaTasi = (o: Oge, i: number, p: [number, number]): Oge => ({ ...o, noktalar: o.noktalar!.map((q, k) => (k === i ? [yuvarla(p[0]), yuvarla(p[1])] : q)) })
export const noktaEkle = (o: Oge, i: number, p: [number, number]): Oge => ({ ...o, noktalar: [...o.noktalar!.slice(0, i), [yuvarla(p[0]), yuvarla(p[1])], ...o.noktalar!.slice(i)] })
export const noktaSil = (o: Oge, i: number): Oge => (o.noktalar!.length > 2 ? { ...o, noktalar: o.noktalar!.filter((_, k) => k !== i) } : o)
