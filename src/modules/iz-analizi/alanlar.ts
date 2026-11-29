/**
 * İz kaydının alanları: Veri Girişi › İzler formu ve Excel veri şablonu ("İzler" sayfası) aynı listeyi kullanır.
 * Her alan yalnız ilgili iz türlerinde görünür; şablonda uygulanmayan hücre "—" yazılır.
 */
import type { CaseData } from '@/model/case'
import { parseNumberTR } from '@/engine/excel-compat'
import { MU_VARSAYILAN, sade, type MuTablosu } from '@/modules/gorus-fren-hiz/mu'
import { HESAPLI_TURLER, IZ_TURLERI, type IzAyar, type IzTur } from './ayar'
import { aralikOku, aralikYaz, type Aralik, type IzBolumu, type IzKaydi } from './compute'

export type AlanTip = 'aralik' | 'sayi' | 'secim' | 'metin' | 'bolumler' | 'ekler'
export interface IzAlani {
  key: keyof IzKaydi
  label: string
  tip: AlanTip
  birim?: string
  /** Seçim: [değer, etiket] çiftleri ya da ayardan gelen liste */
  secenekler?: [string, string][] | ((a: IzAyar) => [string, string][])
  /** Hangi türlerde (boş = hepsi) */
  turler?: IzTur[]
  ipucu?: string
}

const FREN: IzTur[] = ['fren-bilesik', 'fren-kesintili', 'abs']
const NITEL_UZUNLUK: IzTur[] = ['kazima', 'surtunme', 'jant', 'agirlik-transfer', 'yuk', 'suruklenme-kisi']
const EH: [string, string][] = [['evet', 'Evet'], ['hayir', 'Hayır']]
const liste = (xs: string[]): [string, string][] => xs.map((x) => [x, x])

export const IZ_ALANLARI: IzAlani[] = [
  { key: 'sahipTur', label: 'İzin sahibi', tip: 'secim', secenekler: [['arac', 'Araç'], ['yaya', 'Yaya'], ['belirsiz', 'Belirsiz']] },
  { key: 'sahipNo', label: 'Sahip no (araç / yaya)', tip: 'sayi', ipucu: 'Veri Girişi\'ndeki sıra (1, 2, 3…)' },
  { key: 'kaynakBelge', label: 'Kaynak belge', tip: 'secim', secenekler: (a) => liste(a.etiketler.kaynakBelgeleri), ipucu: 'Ölçünün alındığı belge (EGM Yönergesi md. 51)' },
  { key: 'kaynakRef', label: 'Belge referansı', tip: 'metin', ipucu: 'Tutanak sayfa / kroki no / fotoğraf no' },
  { key: 'olcumYontemi', label: 'Ölçüm yöntemi', tip: 'secim', secenekler: (a) => liste(a.etiketler.olcumYontemleri) },
  { key: 'guven', label: 'Kaynak güveni', tip: 'secim', secenekler: (a) => liste(a.etiketler.guvenDuzeyleri) },
  { key: 'uzunluk', label: 'İz uzunluğu', tip: 'aralik', birim: 'm', turler: ['abs', 'carpma-sonrasi', 'motosiklet-kayma', ...NITEL_UZUNLUK], ipucu: 'Tek değer ya da "19,8 – 20,2"' },
  { key: 'bolumler', label: 'İz bölümleri', tip: 'bolumler', turler: ['fren-bilesik', 'fren-kesintili'], ipucu: 'Her bölüm: uzunluk + yüzey koşulu ya da μ; kesintili izde boşluklar "boşluk"' },
  { key: 'egim', label: 'Eğim', tip: 'sayi', birim: '%', turler: FREN, ipucu: '+ yokuş yukarı, − yokuş aşağı; boşsa sürücünün GFH eğimi' },
  { key: 'vSon', label: 'İz sonundaki hız', tip: 'aralik', birim: 'km/sa', turler: FREN, ipucu: '0 = araç durdu' },
  { key: 'vSonKaynak', label: 'İz sonu hızının kaynağı', tip: 'metin', turler: FREN },
  { key: 'mu', label: 'μ (elle; boşsa tablodan)', tip: 'aralik', turler: ['savrulma', ...FREN], ipucu: 'Boş bırakılırsa araç grubu × yol yüzeyi tablosu (± bant)' },
  { key: 'kiris', label: 'Kiriş C', tip: 'aralik', birim: 'm', turler: ['savrulma'] },
  { key: 'ortaOrdinat', label: 'Orta ordinat M', tip: 'aralik', birim: 'm', turler: ['savrulma'] },
  { key: 'izGenisligi', label: 'Araç iz genişliği t', tip: 'sayi', birim: 'm', turler: ['savrulma'], ipucu: 'Boşsa ayardaki varsayılan' },
  { key: 'izTarafi', label: 'Ölçülen iz', tip: 'secim', turler: ['savrulma'], secenekler: [['dis', 'Dış tekerlek'], ['ic', 'İç tekerlek'], ['merkez', 'Ağırlık merkezi']] },
  { key: 'dever', label: 'Dever (enine eğim)', tip: 'sayi', birim: '%', turler: ['savrulma'], ipucu: 'Boşsa ayardaki varsayılan' },
  { key: 'kirisBastan', label: 'Kiriş iz başından alındı', tip: 'secim', turler: ['savrulma'], secenekler: EH },
  { key: 'frenUygulaniyor', label: 'İz oluşurken frenleme', tip: 'secim', turler: ['savrulma'], secenekler: [['evet', 'Evet'], ['hayir', 'Hayır'], ['bilinmiyor', 'Bilinmiyor']] },
  { key: 'izBaslangiciBelirsiz', label: 'İz başlangıcı belirsiz', tip: 'secim', turler: ['abs'], secenekler: EH },
  { key: 'fElle', label: 'Sürükleme katsayısı f (elle)', tip: 'aralik', turler: ['carpma-sonrasi', 'motosiklet-kayma'], ipucu: 'Boşsa ayardaki aralık' },
  { key: 'fGerekce', label: 'f gerekçesi', tip: 'metin', turler: ['carpma-sonrasi', 'motosiklet-kayma'] },
  { key: 'motosikletTipi', label: 'Motosiklet tipi', tip: 'secim', turler: ['motosiklet-kayma'], secenekler: [['genel', 'Genel'], ['spor', 'Spor (kaportalı)']] },
  { key: 'firlatma', label: 'Fırlatma mesafesi S', tip: 'aralik', birim: 'm', turler: ['yaya-firlatma'], ipucu: 'Çarpma noktasından yayanın durduğu yere' },
  { key: 'yayaZemin', label: 'Yayanın durduğu zemin', tip: 'secim', turler: ['yaya-firlatma'], secenekler: (a) => a.yayaZeminleri.map((z) => [z.id, z.ad]) },
  { key: 'yayaMu', label: 'Yaya μ (elle)', tip: 'aralik', turler: ['yaya-firlatma'], ipucu: 'Boşsa zemin tablosu' },
  { key: 'carpismaTipi', label: 'Çarpışma tipi', tip: 'secim', turler: ['yaya-firlatma'], secenekler: [['sarma', 'Sarma / ileri fırlatma'], ['yuvarlanma', 'Yuvarlanmalı']] },
  { key: 'yayaGrubu', label: 'Yaş grubu (boşsa doğum tarihinden)', tip: 'secim', turler: ['yaya-firlatma'], secenekler: [['yetiskin', 'Yetişkin'], ['cocuk', 'Çocuk']] },
  { key: 'poiMesafe', label: 'Çarpma noktasına uzaklık', tip: 'sayi', birim: 'm' },
  { key: 'referans', label: 'Ölçüm referansı', tip: 'metin', ipucu: 'ÇN, kenar çizgisi, sabit yapı… (Yönerge md. 51/a)' },
  { key: 'ekIds', label: 'Bağlı ekler', tip: 'ekler' },
  { key: 'not', label: 'Not', tip: 'metin' },
]

export const alanUygun = (a: IzAlani, t: IzTur) => !a.turler || a.turler.includes(t)
export const turAlanlari = (t: IzTur) => IZ_ALANLARI.filter((a) => alanUygun(a, t))
export const secenekler = (a: IzAlani, ayar: IzAyar): [string, string][] => (typeof a.secenekler === 'function' ? a.secenekler(ayar) : a.secenekler ?? [])
export const turAdi = (t: IzTur, ayar: IzAyar) => ayar.etiketler.turler[t] ?? t
export const hesapliMi = (t: IzTur) => HESAPLI_TURLER.includes(t)

/** Sahip etiketi: "1. Araç (06 ABC 123)" / "2. Yaya (Ad Soyad)" / "Belirsiz" */
export function sahipEtiketi(c: Pick<CaseData, 'araclar' | 'yayalar'>, k: Pick<IzKaydi, 'sahipTur' | 'sahipNo'>): string {
  if (k.sahipTur === 'belirsiz' || !k.sahipNo) return k.sahipTur === 'yaya' ? 'Yaya' : k.sahipTur === 'arac' ? 'Araç' : 'Sahibi belirsiz'
  if (k.sahipTur === 'arac') { const a = c.araclar[k.sahipNo - 1] as Record<string, unknown> | undefined; const ek = [a?.plaka, a?.cinsi].filter(Boolean).join(', '); return `${k.sahipNo}. Araç${ek ? ` (${ek})` : ''}` }
  const y = c.yayalar[k.sahipNo - 1] as Record<string, unknown> | undefined
  return `${k.sahipNo}. Yaya${y?.adSoyad ? ` (${String(y.adSoyad)})` : ''}`
}

/* ───────────── Bölüm metni: "12 | Kuru ; 8 | 0,4 ; 3 | boşluk" ───────────── */

export function bolumlerYaz(bs: IzBolumu[] | undefined, t: MuTablosu = MU_VARSAYILAN): string {
  return (bs ?? []).map((b) => {
    const ikinci = b.frenVar === false ? 'boşluk' : b.kosulId ? (t.kosullar.find((k) => k.id === b.kosulId)?.ad ?? b.kosulId) : b.mu ? aralikYaz(b.mu) : ''
    return [aralikYaz(b.uzunluk), ikinci].filter(Boolean).join(' | ')
  }).join(' ; ')
}
export function bolumlerOku(v: unknown, t: MuTablosu = MU_VARSAYILAN): IzBolumu[] | undefined {
  const s = String(v ?? '').trim()
  if (!s || s === '—') return undefined
  const out: IzBolumu[] = []
  for (const parca of s.split(/\s*;\s*/)) {
    const [u, ikinci] = parca.split(/\s*\|\s*/)
    const uzunluk = aralikOku(u)
    if (!uzunluk) continue
    const b: IzBolumu = { uzunluk }
    const x = (ikinci ?? '').trim()
    if (/^boşluk$/i.test(x)) b.frenVar = false
    else if (x) {
      const mu = /^[\d.,\s–—-]+$/.test(x) ? aralikOku(x) : undefined
      if (mu) b.mu = mu
      else { const k = t.kosullar.find((kk) => kk.id === sade(x) || sade(kk.ad) === sade(x)); if (k) b.kosulId = k.id }
    }
    out.push(b)
  }
  return out.length ? out : undefined
}

/* ───────────── Hücre ↔ alan dönüşümü (Excel ve metin) ───────────── */

export function hucreYaz(k: IzKaydi, a: IzAlani, ayar: IzAyar, t?: MuTablosu): string | number {
  const v = k[a.key]
  if (v === undefined || v === null || v === '') return ''
  switch (a.tip) {
    case 'aralik': { const r = v as Aralik; return r.min === undefined && r.max === undefined && r.deger !== undefined ? r.deger : aralikYaz(r) }
    case 'sayi': return typeof v === 'number' ? v : String(v)
    case 'secim': return secenekler(a, ayar).find(([d]) => d === v)?.[1] ?? String(v)
    case 'bolumler': return bolumlerYaz(v as IzBolumu[], t)
    case 'ekler': return (v as string[]).join(' ; ')
    default: return String(v)
  }
}
export function hucreOku(raw: unknown, a: IzAlani, ayar: IzAyar, t?: MuTablosu): unknown {
  if (raw === undefined || raw === null) return undefined
  const s = typeof raw === 'string' ? raw.trim() : raw
  if (s === '' || s === '—') return undefined
  switch (a.tip) {
    case 'aralik': return aralikOku(s)
    case 'sayi': return parseNumberTR(s)
    case 'secim': { const x = String(s); const opt = secenekler(a, ayar); return opt.find(([d, l]) => sade(l) === sade(x) || d === x)?.[0] ?? x }
    case 'bolumler': return bolumlerOku(s, t)
    case 'ekler': { const xs = String(s).split(/\s*;\s*/).filter(Boolean); return xs.length ? xs : undefined }
    default: return String(s)
  }
}
export function turOku(v: unknown, ayar: IzAyar): IzTur | undefined {
  const x = sade(v)
  return IZ_TURLERI.find((t) => t === String(v ?? '').trim() || sade(ayar.etiketler.turler[t]) === x)
}
