/**
 * Önizlemede verilen yazı biçimi: kalın, italik, altı / üstü çizili, yazı tipi, boyut, renk.
 *
 * Biçim metinden ayrı saklanır (caseData.rapor.bicimler: yer → metin + parçalar); mütalaa, soru gibi kaynak metinler düz kalır.
 * Rapor planı kurulurken metnin içine görünmez işaretlerle konur (özel kullanım karakterleri); metin kartın satırında ya da tabloda
 * birleştirilse de işaretler yerinde kalır ve son çıktıda (A4, DOCX, UYAP) `parcala` ile biçime çevrilir.
 */
import type { CaseData } from '@/model/case'

export interface Bicim { /** kalın, italik, altı çizili, üstü çizili */ k?: boolean; i?: boolean; a?: boolean; u?: boolean; /** yazı tipi sırası (YAZI_TIPLERI) */ f?: number; /** punto */ p?: number; /** renk sırası (RENKLER) */ r?: number }
export interface Parca extends Bicim { metin: string }
export interface BicimKaydi { metin: string; parcalar: Parca[] }

/** Yeni öğe yalnız sona eklenir: kayıtta sıra numarası durur */
export const YAZI_TIPLERI = ['Times New Roman', 'Arial', 'Calibri', 'Cambria', 'Georgia', 'Verdana', 'Tahoma', 'Courier New'] as const
export const PUNTOLAR = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24] as const
export const RENKLER = [{ ad: 'Siyah', kod: '000000' }, { ad: 'Kırmızı', kod: 'C00000' }, { ad: 'Mavi', kod: '1F4E9E' }, { ad: 'Yeşil', kod: '2E7D32' }, { ad: 'Gri', kod: '595959' }] as const

const BAS = '\uE000', ARA = '\uE001', SON = '\uE002'
const kod = (b: Bicim) => `${b.k ? 'k' : ''}${b.i ? 'i' : ''}${b.a ? 'a' : ''}${b.u ? 'u' : ''}${b.f !== undefined ? `f${b.f}` : ''}${b.p !== undefined ? `p${b.p}` : ''}${b.r !== undefined ? `r${b.r}` : ''}`
export const ayniBicim = (x: Bicim, y: Bicim) => kod(x) === kod(y)
export const bicimli = (xs: Parca[]) => xs.some((x) => kod(x))

/** Parçalar → işaretli metin. İşaretler satır sonunu aşmaz (satırlar ayrı paragrafa bölünebilir). */
export const isaretle = (xs: Parca[]): string => xs.map((x) => { const b = kod(x); return b ? x.metin.split('\n').map((s) => (s ? `${BAS}${b}${ARA}${s}${SON}` : '')).join('\n') : x.metin }).join('')
/** İşaretli metin → parçalar */
export function parcala(s: string): Parca[] {
  if (!s.includes(BAS)) return s ? [{ metin: s }] : []
  const out: Parca[] = []
  for (const m of s.matchAll(/\uE000([a-z0-9]*)\uE001([^\uE000-\uE002]*)\uE002|([^\uE000-\uE002]+)/g)) {
    if (m[3] !== undefined) { out.push({ metin: m[3] }); continue }
    const sayi = (h: string) => { const n = new RegExp(`${h}(\\d+)`).exec(m[1]); return n ? { [h]: Number(n[1]) } : {} }
    out.push({ metin: m[2], ...(m[1].includes('k') ? { k: true } : {}), ...(m[1].includes('i') ? { i: true } : {}), ...(m[1].includes('a') ? { a: true } : {}), ...(m[1].includes('u') ? { u: true } : {}), ...sayi('f'), ...sayi('p'), ...sayi('r') })
  }
  return out
}
export const duzMetin = (s: string) => s.replace(/\uE000[a-z0-9]*\uE001|\uE002/g, '')

/** Aynı biçimli komşu parçalar birleşir, boş parçalar atılır */
export const sadelestir = (xs: Parca[]): Parca[] => xs.reduce<Parca[]>((o, x) => { const s = o.at(-1); if (!x.metin) return o; if (s && ayniBicim(s, x)) s.metin += x.metin; else o.push({ ...x }); return o }, [])
/** Metnin [bas, son) aralığındaki parçalar */
export function kes(xs: Parca[], bas: number, son: number): Parca[] {
  let n = 0
  return sadelestir(xs.map((x) => { const a = Math.max(0, bas - n), b = Math.min(x.metin.length, son - n); n += x.metin.length; return { ...x, metin: a < b ? x.metin.slice(a, b) : '' } }))
}
/** Metin başka ekranda değişmişse: baştan ve sondan değişmeyen kısımların biçimi korunur */
export function uyarla(k: BicimKaydi, yeni: string): Parca[] {
  if (k.metin === yeni) return k.parcalar
  const enAz = Math.min(k.metin.length, yeni.length)
  let b = 0; while (b < enAz && k.metin[b] === yeni[b]) b++
  let s = 0; while (s < enAz - b && k.metin[k.metin.length - 1 - s] === yeni[yeni.length - 1 - s]) s++
  return sadelestir([...kes(k.parcalar, 0, b), { metin: yeni.slice(b, yeni.length - s) }, ...kes(k.parcalar, k.metin.length - s, k.metin.length)])
}

/** Paragrafları numarayla anılan kaynaklar (metin|sonuc|2, soru|1, aciklama|0): paragraf araya girince numara kaydığından biçim
 *  metniyle bulunur; kayıt anahtarında numara yoktur. */
export const bicimAnahtari = (yer: string) => (/^(metin\|[^|]+|soru|aciklama)\|\d+$/.test(yer) ? yer.replace(/\|\d+$/, '') : yer)
const ekranda = (s: string) => s.replace(/\s+/g, ' ').trim()
const satirda = (s: string) => s.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim()

/** Yerin metnine kayıtlı biçimini uygular (biçim yoksa metin aynen döner) */
export function bicimle(c: Pick<CaseData, 'rapor'>, yer: string, metin: string): string {
  const b = c.rapor?.bicimler
  if (!b || !metin) return metin
  const anahtar = bicimAnahtari(yer), kayitlar = b[anahtar]
  if (!kayitlar?.length) return metin
  const k = kayitlar.find((x) => x.metin === satirda(metin) || x.metin === ekranda(metin))
  if (k) return isaretle(k.parcalar)
  if (anahtar !== yer) return metin
  return isaretle(uyarla(kayitlar[0], kayitlar[0].metin.includes('\n') || metin.includes('\n') ? satirda(metin) : ekranda(metin)))
}

/** Düzenleme sonucu: `onceki` metnin biçim kaydı yerine yenisi (çok satırlıysa kaynakta ayrı paragraf olan her satır için ayrı) */
export function bicimYaz(hepsi: Record<string, BicimKaydi[]> | undefined, yer: string, onceki: string, parcalar: Parca[]): Record<string, BicimKaydi[]> | undefined {
  const anahtar = bicimAnahtari(yer), o = { ...hepsi }
  const metin = parcalar.map((x) => x.metin).join('')
  let yeni: BicimKaydi[]
  if (anahtar === yer) yeni = [{ metin, parcalar }]
  else {
    let n = 0
    // Soruların ekrandaki "1. " numarası metnin parçası değildir
    const no = (s: string) => (anahtar === 'soru' ? (/^\s*\d+\s*[.)]\s*/.exec(s)?.[0].length ?? 0) : 0)
    yeni = metin.split('\n').map((s) => { const b = n + no(s), p = kes(parcalar, b, n + s.length); n += s.length + 1; return { metin: p.map((x) => x.metin).join(''), parcalar: p } })
    const eski = onceki.slice(no(onceki))
    yeni = [...(o[anahtar] ?? []).filter((k) => k.metin !== eski && !yeni.some((y) => y.metin === k.metin)), ...yeni]
  }
  yeni = yeni.filter((k) => k.metin && bicimli(k.parcalar))
  if (yeni.length) o[anahtar] = yeni; else delete o[anahtar]
  return Object.keys(o).length ? o : undefined
}

/** A4 (ekran / PDF) için satır içi stil */
export const cssBicimi = (b: Bicim): { fontWeight?: number; fontStyle?: string; textDecorationLine?: string; fontFamily?: string; fontSize?: string; color?: string } => ({
  ...(b.k ? { fontWeight: 700 } : {}), ...(b.i ? { fontStyle: 'italic' } : {}), ...(b.a || b.u ? { textDecorationLine: [b.a && 'underline', b.u && 'line-through'].filter(Boolean).join(' ') } : {}),
  ...(b.f !== undefined && YAZI_TIPLERI[b.f] ? { fontFamily: `"${YAZI_TIPLERI[b.f]}", serif` } : {}), ...(b.p ? { fontSize: `${b.p}pt` } : {}), ...(b.r !== undefined && RENKLER[b.r] ? { color: `#${RENKLER[b.r].kod}` } : {}),
})
