/**
 * Okunan bilgilerin dosyaya yazılması. Önce plan çıkar (hangi alan boş, hangisi dolu, hangi araç / kişi hangisine denk), kullanıcı
 * seçer, yalnız seçilenler yazılır. Dolu alan kendiliğinden değişmez.
 */
import { getPath, setPath } from '@/engine/path'
import { adresGuncelle } from '@/engine/adres'
import { SURUCU_ALANI, SURUCUSUZ } from '@/engine/aracSurucu'
import { MRT_AYRINTI, mrtOzetiniGuncelle } from '@/lib/markaRenkTip'
import { tutanakMi } from '@/lib/raporTuru'
import type { CaseData } from '@/model/case'
import { yalin } from './hizala'
import type { Cozum, Oneri, Varlik } from './coz'

export const VARLIKLAR: Varlik[] = ['araclar', 'suruculer', 'yayalar', 'yolcular']
export interface Satir {
  o: Oneri
  /** Dosyadaki değer (boşsa '') */
  eski: string
  durum: 'yeni' | 'ayni' | 'degisir' | 'sigmaz'
  /** Pencere açıldığında işaretli mi: yalnız boş alana giden, şüphesiz bilgi */
  secili: boolean
}
export interface Plan { satirlar: Satir[]; /** belgedeki sıra → dosyadaki kayıt; null: yeni kayıt */ hedef: Record<Varlik, (number | null)[]>; /** dosyadaki hiç doldurulmamış kayıtlar */ bos: Record<Varlik, number[]>; sigmayan: string[] }

const metin = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim())
export function degerMetni(v: unknown): string {
  if (v && typeof v === 'object') { const k = v as { lat?: number; lon?: number }; return k.lat !== undefined && k.lon !== undefined ? `${k.lat}, ${k.lon}` : '' }
  const s = metin(v)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('.') : s
}
const ANAHTAR: Record<Varlik, string[]> = { araclar: ['plaka'], suruculer: ['tckn', 'adi'], yayalar: ['tckn', 'adSoyad'], yolcular: ['tckn', 'adSoyad', 'adi'] }

export function planla(c: CaseData, z: Cozum, sinir: number): Plan {
  const hedef = {} as Plan['hedef'], bos = {} as Plan['bos'], sigmayan: string[] = [], tutanak = tutanakMi(c)
  for (const v of VARLIKLAR) {
    const kayitlar = c[v] as Record<string, unknown>[], alinan = new Set<number>(), h: (number | null)[] = Array(z.sayi[v]).fill(null)
    const okunan = (i: number, k: string) => yalin(metin(z.oneriler.find((o) => o.varlik === v && o.sira === i && o.yol === `${v}[].${k}`)?.deger))
    // 1) Aynı plaka / kimlik / ad; 2) henüz adı, plakası girilmemiş boş kayıt (sırayla)
    for (const k of ANAHTAR[v]) h.forEach((x, i) => { const a = okunan(i, k); if (x !== null || !a) return; const j = kayitlar.findIndex((r, n) => !alinan.has(n) && yalin(metin(r[k])) === a); if (j >= 0) { h[i] = j; alinan.add(j) } })
    h.forEach((x, i) => { if (x !== null) return; const j = kayitlar.findIndex((r, n) => !alinan.has(n) && ANAHTAR[v].every((k) => !metin(r[k]))); if (j >= 0) { h[i] = j; alinan.add(j) } })
    hedef[v] = h
    bos[v] = kayitlar.flatMap((r, i) => (Object.values(r).some((x) => (x && typeof x === 'object' ? Object.keys(x).length : metin(x))) ? [] : [i]))
  }
  const yeniSira: Record<string, number> = {}
  const sigar = (v: Varlik, i: number) => {
    if (hedef[v][i] !== null) return true
    const a = `${v}${i}`
    yeniSira[a] ??= Object.keys(yeniSira).filter((k) => k.startsWith(v)).length
    return c[v].length + yeniSira[a] < sinir
  }
  const satirlar = z.oneriler.filter((o) => tutanak || !o.tutanakta).map((o): Satir => {
    if (o.varlik && !sigar(o.varlik, o.sira!)) { if (!sigmayan.includes(o.grup)) sigmayan.push(o.grup); return { o, eski: '', durum: 'sigmaz', secili: false } }
    const i = o.varlik ? hedef[o.varlik][o.sira!] : 0, eski = i === null ? '' : degerMetni(getPath(c, o.yol.replace('[]', `[${i}]`)))
    const durum = !eski ? 'yeni' : yalin(eski) === yalin(degerMetni(o.deger)) ? 'ayni' : 'degisir'
    return { o, eski, durum, secili: durum === 'yeni' && !o.suphe }
  })
  return { satirlar, hedef, bos, sigmayan }
}

/** Seçilen satırlar yazılmış yeni dosya bölümleri (setFields'e verilir). Dosyanın kendisi değişmez. */
export function aktarim(c: CaseData, z: Cozum, p: Plan, secilen: Oneri[]): Record<string, unknown> {
  const y = structuredClone({ title: c.title, dosya: c.dosya, kazaYeri: c.kazaYeri, yolCevre: c.yolCevre, guzergah: c.guzergah, yolEkipman: c.yolEkipman, kaza: c.kaza, araclar: c.araclar, suruculer: c.suruculer, yayalar: c.yayalar, yolcular: c.yolcular, aranmadi: c.aranmadi ?? [] }) as unknown as CaseData
  const hedef = {} as Record<Varlik, (number | null)[]>, yollar = new Set<string>()
  for (const v of VARLIKLAR) {
    // Hiçbir bilgisi seçilmeyen araç / kişi kayıt kaplamaz: önce dosyadaki boş kayıtlar, sonra yeniler sırayla dolar
    let n = c[v].length
    const bos = [...p.bos[v]]
    hedef[v] = p.hedef[v].map((h, i) => (h !== null && !p.bos[v].includes(h) ? h : secilen.some((o) => o.varlik === v && o.sira === i) ? bos.shift() ?? n++ : null))
    while (y[v].length < n) y[v].push({})
  }
  const yaz = (yol: string, deger: unknown) => { setPath(y as unknown as Record<string, unknown>, yol, deger); yollar.add(yol) }
  const il = secilen.find((o) => o.yol === 'dosya.il'), ilce = secilen.find((o) => o.yol === 'dosya.ilce')
  // İl / ilçe değişince ona bağlı seçimler boşalır (Giriş sayfasındaki kural)
  if (il && il.deger !== c.dosya.il) { y.dosya.ilce = ''; y.dosya.mahalle = ''; y.dosya.trafikBuro = undefined }
  else if (ilce && ilce.deger !== c.dosya.ilce) { y.dosya.mahalle = ''; y.dosya.trafikBuro = undefined }
  for (const o of secilen) { const i = o.varlik ? hedef[o.varlik][o.sira!] : 0; if (i !== null) yaz(o.yol.replace('[]', `[${i}]`), o.deger) }
  const adres = adresGuncelle(c.kazaYeri.adres, c.kazaYeri as never, y.kazaYeri as never)
  if (adres !== undefined) y.kazaYeri.adres = adres
  hedef.araclar.forEach((a, i) => {
    if (a === null) return
    const arac = y.araclar[a] as Record<string, unknown>
    if (secilen.some((o) => o.varlik === 'araclar' && o.sira === i && o.yol.includes(MRT_AYRINTI))) mrtOzetiniGuncelle(arac)
    // Aracı kimin kullandığı: elle seçilmişse dokunulmaz
    if (metin(arac[SURUCU_ALANI]) || !(i in z.surucusu)) return
    const s = z.surucusu[i], h = s === null ? null : hedef.suruculer[s]
    if (s === null) arac[SURUCU_ALANI] = SURUCUSUZ; else if (h !== null && h !== undefined) arac[SURUCU_ALANI] = h + 1
  })
  if (/^(yeni (dosya|kaza( tutanağı)?)|adsız.*)?$/i.test(metin(c.title)) && (il || ilce)) y.title = [[y.dosya.il, y.dosya.ilce].filter(Boolean).join(' / ').toLocaleUpperCase('tr-TR'), degerMetni(y.kazaYeri.tarih)].filter(Boolean).join(' – ')
  // Doldurulan alan artık "Aranmadı" değildir
  y.aranmadi = (y.aranmadi ?? []).filter((a) => !yollar.has(a) && !(a.endsWith('markaRenkTip') && yollar.has(a.replace('markaRenkTip', `${MRT_AYRINTI}.marka`))))
  return y as unknown as Record<string, unknown>
}
