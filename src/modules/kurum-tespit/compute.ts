/**
 * Kurum / kuruluş tespiti — saf hesap (React'siz).
 *  - Puan = olasılık × şiddet; yalnız eksik ya da uygunsuz kaydedilen, kapsamdaki kalemde. "Mevcut" kalem puan almaz, "Aranmadı" ya da
 *    boş kalem eksik sayılmaz, ayrıca bildirilir (Excel ikisini de eksik / puanlı sayıyordu).
 *  - Düzey ve kademe tek skaladan (veri.ts › BANTLAR, KADEMELER). 4. kademe yalnız girilen sayım / kaza sayısı eşiği aşarsa.
 * Mütalaa kusur oranı ya da hukuki sonuç bildirmez; kalem puanlarının toplamı kusur oranları hesabına girer (kusur.ts).
 */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { kusurMetni, kusurSozleri } from '@/lib/kusurMetinleri'
import { parseNumberTR } from '@/engine/excel-compat'
import { BANTLAR, DURUMLAR, ESIKLER, GEREKLILIKLER, KADEMELER, KALEMLER, TARAF_AYARI, TURLER, type Durum, type Esikler, type Gereklilik, type KalemTanimi, type TespitTarafi } from './veri'

export interface KalemKaydi { durum?: Durum; o?: number; s?: number; not?: string; /** bu dosyada gereklilik matristekinden farklıysa */ gereklilik?: Gereklilik; /** durumun geldiği öneri ("2.25 …: …") */ kaynak?: string }
export interface TespitKaydi { id: string; ad?: string; birim?: string; tur?: string; kalemler?: Record<string, KalemKaydi>; sayim?: { toplam?: string; tali?: string; yaya?: string; kaza?: string }; /** boşsa hazır metin kullanılır */ mutalaa?: string; /** puan hesabı cümlesi mütalaanın sonuna eklensin */ hesapMetni?: boolean }

export const kayitlari = (c: Pick<CaseData, 'modules'>, taraf: TespitTarafi): TespitKaydi[] => {
  const x = (c.modules?.[TARAF_AYARI[taraf].modul] as { kayitlar?: unknown } | undefined)?.kayitlar
  return Array.isArray(x) ? (x as TespitKaydi[]).filter((k) => k && typeof k === 'object') : []
}

type Ayar = Pick<Settings, 'kurumTespit' | 'listOverrides'>
/** Yöneticinin değişiklikleriyle kalemler; gizlenenler `gizli` ile işaretli */
export function kalemler(s: Pick<Settings, 'kurumTespit'>, taraf: TespitTarafi): (KalemTanimi & { gizli?: boolean; eklendi?: boolean })[] {
  const a = s.kurumTespit?.[taraf] ?? {}, gizli = new Set(a.gizli ?? [])
  const birles = (k: KalemTanimi) => { const d = a.kalem?.[k.id]; return d ? { ...k, ...d, id: k.id, gereklilik: { ...k.gereklilik, ...d.gereklilik } } : k }
  return [...KALEMLER[taraf].map((k) => ({ ...birles(k), ...(gizli.has(k.id) ? { gizli: true } : {}) })), ...(a.eklenen ?? []).map((k) => ({ ...k, eklendi: true }))]
}
export const esikler = (s: Pick<Settings, 'kurumTespit'>): Esikler => ({ ...ESIKLER, ...s.kurumTespit?.esik })

/* ── Yöneticinin düzenleyebildiği adlar (lib/kusurMetinleri) ── */
export const turler = (s: Ayar, t: TespitTarafi) => { const ad = kusurMetni(s.listOverrides, 'tespit-tur', t), not = kusurMetni(s.listOverrides, 'tespit-tur-not', t); return TURLER[t].map((x, i) => ({ id: x.id, ad: ad[i], not: not[i] })) }
export const durumAdlari = (s: Ayar): Record<Durum, string> => { const m = kusurMetni(s.listOverrides, 'tespit-durum'); return Object.fromEntries(DURUMLAR.map((d, i) => [d.id, m[i]])) as Record<Durum, string> }
export const gereklilikAdlari = (s: Ayar): Record<Gereklilik, string> => { const m = kusurMetni(s.listOverrides, 'tespit-gereklilik'); return Object.fromEntries(GEREKLILIKLER.map((d, i) => [d.id, m[i]])) as Record<Gereklilik, string> }
export const bantlar = (s: Ayar) => { const ad = kusurMetni(s.listOverrides, 'tespit-bant'), an = kusurMetni(s.listOverrides, 'tespit-bant-anlam'); return BANTLAR.map((b, i) => ({ ...b, ad: ad[i], anlam: an[i] })) }
export const kademeler = (s: Ayar) => { const ad = kusurMetni(s.listOverrides, 'tespit-kademe'), m = kusurMetni(s.listOverrides, 'tespit-kademe-metin'); return KADEMELER.map((k, i) => ({ ...k, ad: ad[i], metin: m[i] })) }

/* ── Hesap ── */
export const bantNo = (puan: number) => BANTLAR.findIndex((b) => puan >= b.min && puan <= b.max)
export const kademeNo = (puan: number) => KADEMELER.find((k) => k.no !== 4 && puan >= k.min && puan <= k.max)?.no ?? null
const derece = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null }

export interface TespitSatiri {
  k: ReturnType<typeof kalemler>[number]; kayit: KalemKaydi; gereklilik: Gereklilik
  kapsamda: boolean; uygun: boolean; uygunsuz: boolean
  /** zorunlu ya da önerilen, ama durumu girilmemiş / aranmamış */
  belirsiz: boolean
  /** eksik, ama yerine geçen kalem mevcut */
  karsilandi: boolean
  puan: number | null; bant: number
}
export interface TespitSonucu {
  satirlar: TespitSatiri[]; kapsam: number; incelenen: number; uygun: number; uygunsuz: number
  zorunlu: number; zorunluUygunsuz: number; zorunluBelirsiz: number; puansiz: number
  ort: number | null; enYuksek: number | null; bant: number; kademe: number | null; /** 4. kademeyi doğuran eşikler */ proje: string[]
}
const say = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length

/** Sayım ve kaza sayısının aştığı eşikler. Araç / yaya eşikleri yerleşim yeri içindir; kaza yeri yerleşim dışıysa uygulanmaz. */
export function projeGerekceleri(r: TespitKaydi, e: Esikler, yerlesimDisi = false): string[] {
  const n = (v: unknown) => parseNumberTR(v) ?? -1
  const toplam = n(r.sayim?.toplam), tali = n(r.sayim?.tali), yaya = n(r.sayim?.yaya), kaza = n(r.sayim?.kaza)
  return [
    !yerlesimDisi && toplam >= e.toplam && tali >= e.tali ? `toplam ${toplam} araç/saat ve tali yolda ${tali} araç/saat (eşik ${e.toplam} ve ${e.tali})` : '',
    !yerlesimDisi && yaya >= e.yaya && toplam >= e.yayaArac ? `${yaya} yaya/saat ve ${toplam} araç/saat (eşik ${e.yaya} ve ${e.yayaArac})` : '',
    kaza >= e.kaza ? `yılda ${kaza} kaza (eşik ${e.kaza})` : '',
  ].filter(Boolean)
}
/** 2.24 Hız sınırı ve hız rejimi kartının girdisinden */
export const yerlesimDisiMi = (c: Pick<CaseData, 'yolCevre'>) => /yerleşim yeri dışı/i.test(String((c.yolCevre as Record<string, unknown>)?.hizRejimi ?? ''))

export function tespitHesapla(r: TespitKaydi, s: Pick<Settings, 'kurumTespit'>, taraf: TespitTarafi, yerlesimDisi = false): TespitSonucu {
  const kayit = r.kalemler ?? {}, tur = TURLER[taraf].some((t) => t.id === r.tur) ? r.tur! : null
  const mevcut = (id?: string) => !!id && kayit[id]?.durum === 'mevcut'
  // Yöneticinin sonradan gizlediği kalem, durumu girilmiş dosyada kalır
  const satirlar = kalemler(s, taraf).filter((k) => !k.gizli || kayit[k.id]?.durum).map((k): TespitSatiri => {
    const x = kayit[k.id] ?? {}, gereklilik: Gereklilik = x.gereklilik ?? (tur ? k.gereklilik[tur] ?? 'O' : 'K')
    const kapsamda = !!tur && gereklilik !== 'K'
    const uygun = kapsamda && x.durum === 'mevcut', bos = !x.durum || x.durum === 'aranmadi'
    const karsilandi = kapsamda && (x.durum === 'eksik' || bos) && mevcut(k.secenek)
    const uygunsuz = kapsamda && !bos && !uygun && !karsilandi
    const o = derece(x.o), sd = derece(x.s), puan = uygunsuz && o && sd ? o * sd : null
    return { k, kayit: x, gereklilik, kapsamda, uygun, uygunsuz, karsilandi, belirsiz: kapsamda && bos && !karsilandi, puan, bant: puan ? bantNo(puan) : -1 }
  })
  const ic = satirlar.filter((x) => x.kapsamda), puanlar = ic.flatMap((x) => (x.puan ? [x.puan] : [])), enYuksek = puanlar.length ? Math.max(...puanlar) : null
  return {
    satirlar, kapsam: ic.length, incelenen: say(ic, (x) => x.uygun || x.uygunsuz || (x.karsilandi && x.kayit.durum === 'eksik')), uygun: say(ic, (x) => x.uygun), uygunsuz: say(ic, (x) => x.uygunsuz),
    zorunlu: say(ic, (x) => x.gereklilik === 'Z'), zorunluUygunsuz: say(ic, (x) => x.gereklilik === 'Z' && x.uygunsuz), zorunluBelirsiz: say(ic, (x) => x.gereklilik === 'Z' && x.belirsiz),
    puansiz: say(ic, (x) => x.uygunsuz && !x.puan),
    ort: puanlar.length ? puanlar.reduce((a, b) => a + b, 0) / puanlar.length : null, enYuksek, bant: enYuksek ? bantNo(enYuksek) : -1, kademe: enYuksek ? kademeNo(enYuksek) : null,
    proje: taraf === 'kurum' ? projeGerekceleri(r, esikler(s), yerlesimDisi) : [],
  }
}
/** Rapora yazılacak bir tespit var mı */
export const tespitVar = (r: TespitKaydi, x: TespitSonucu) => !!r.tur && (x.incelenen > 0 || x.proje.length > 0)

/* ── Hazır mütalaa: yalnız kayda geçeni söyler ── */
export const doldur = (kalip: string, v: Record<string, string | number>) => kalip.replace(/\{(\p{L}+)\}/gu, (m, k: string) => (v[k] === undefined ? m : String(v[k])))
export function hazirMutalaa(r: TespitKaydi, x: TespitSonucu, s: Ayar, taraf: TespitTarafi): string {
  const m = kusurSozleri(s.listOverrides, 'tespit-metin', taraf), durum = durumAdlari(s), ger = gereklilikAdlari(s), b = bantlar(s), kd = kademeler(s)
  const kucuk = (t: string) => t.toLocaleLowerCase('tr-TR')
  const tur = turler(s, taraf).find((t) => t.id === r.tur)?.ad ?? ''
  const sorumlu = [r.ad, r.birim].map((t) => String(t ?? '').trim()).filter(Boolean).join(' / ')
  const v = { ad: sorumlu, tür: tur, kapsam: x.kapsam, incelenen: x.incelenen, uygun: x.uygun, uygunsuz: x.uygunsuz, zorunlu: x.zorunlu, belirsiz: x.zorunluBelirsiz, puan: x.enYuksek ?? '', düzey: x.bant >= 0 ? b[x.bant].ad : '',
    liste: x.satirlar.filter((y) => y.uygunsuz).sort((p, q) => (q.puan ?? 0) - (p.puan ?? 0)).map((y) => `${y.k.kod} ${y.k.ad} (${[durum[y.kayit.durum!], ger[y.gereklilik]].map(kucuk).join(', ')}${y.puan ? `, ${y.puan} puan` : ''})`).join('; '), gerekçe: x.proje.join('; ') }
  if (!tur) return ''
  const kademe = x.kademe ? kd.find((k) => k.no === x.kademe) : undefined
  const tamam = x.incelenen > 0 && !x.uygunsuz && !x.zorunluBelirsiz && x.zorunlu > 0
  return [
    doldur(sorumlu ? m.giris : m.girisAdsiz, v),
    x.incelenen ? doldur(m.sayim, v) : '',
    x.uygunsuz ? doldur(m.liste, v) : tamam ? doldur(m.tamam, v) : '',
    x.zorunluBelirsiz ? doldur(m.belirsiz, v) : '',
    kademe ? `${doldur(m.puan, v)} ${kademe.metin}` : x.uygunsuz ? doldur(m.puansiz, v) : '',
    x.proje.length ? `${doldur(m.proje, v)} ${kd[3].metin}` : '',
    m.son,
  ].filter(Boolean).join(' ')
}
type HesapAyari = Ayar & Pick<Settings, 'sorumluluk'>
/** Kusur puanı = kalem puanlarının toplamı × katsayı */
export const tespitCarpani = (s: Pick<Settings, 'sorumluluk'>, taraf: TespitTarafi) => (taraf === 'kurulus' ? s.sorumluluk.kurulusKatsayisi ?? s.sorumluluk.tespitKatsayisi : s.sorumluluk.tespitKatsayisi)
export function puanHesabi(x: TespitSonucu, s: Pick<Settings, 'sorumluluk'>, taraf: TespitTarafi) {
  const toplam = x.satirlar.reduce((n, y) => n + (y.puan ?? 0), 0), katsayi = tespitCarpani(s, taraf)
  return { toplam, katsayi, kusur: toplam * katsayi }
}
export function hesapCumlesi(x: TespitSonucu, s: HesapAyari, taraf: TespitTarafi): string {
  const h = puanHesabi(x, s, taraf), f = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
  return h.toplam ? doldur(kusurSozleri(s.listOverrides, 'tespit-metin', taraf).hesap, { toplam: f(h.toplam), katsayı: f(h.katsayi), kusur: f(h.kusur) }) : ''
}
export const mutalaaMetni = (r: TespitKaydi, x: TespitSonucu, s: HesapAyari, taraf: TespitTarafi) =>
  [String(r.mutalaa ?? '').trim() || hazirMutalaa(r, x, s, taraf), r.hesapMetni ? hesapCumlesi(x, s, taraf) : ''].filter(Boolean).join(' ')
