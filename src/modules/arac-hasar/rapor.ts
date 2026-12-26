/** Araç hasarı rapor bölümü: A4 önizleme, DOCX, UYAP ve tutanak aynı bloklardan. Yalnız önizlemede ya da formda "Rapora ekle" denirse girer. */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { aracHasari, hasarVerisi, yuzdeMetni, type SemaSonucu } from './compute'

export const HASAR_BASLIK = 'ARAÇ HASAR DURUMU'
export const HASAR_NOTU = 'Hasar payı; işaretlenen parça ve hasar türlerinden, araç türüne göre belirlenmiş yaklaşık (tahminî) parça payları ve hasar ağırlıklarıyla hesaplanan göreli bir değerdir. Eksperin onarım bedeli tespiti yerine geçmez; onarım bedelinin araç değerine oranı değildir ve ağır hasar sınırıyla karşılaştırılmaz.'
export const kritikMetni = (s: SemaSonucu) => `Hasarlı parçalar arasında eksperin ağır hasar yönünden ayrıca değerlendirdiği parçalar (SEDDK Genelgesi 2025/12) bulunmaktadır: ${s.kritik.map((p) => p.ad).join('; ')}. Bu husus tek başına aracın ağır hasarlı olduğunu göstermez.`
export const hasarCumlesi = (no: number, s: SemaSonucu, tek: boolean) => `${no}. araçta${tek ? '' : ` (${s.ad})`} şu hasarlar kaydedilmiştir: ${s.satirlar.map((x) => `${x.parca.ad} — ${x.turler}`).join('; ')}. Yaklaşık göreli hasar payı ${yuzdeMetni(s.oran)}’dir.`
/** "1.250.000", "1250000", "1.250.000,50 TL" → sayı; nokta binlik ayırıcıdır */
export function tutar(v: unknown): number | undefined {
  const s = String(v ?? '').replace(/\s|₺|TL/gi, '')
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(s)) return undefined
  return Number(s.replace(/\./g, '').replace(',', '.'))
}
/** Araç değeri girildiyse göreli payın karşılığı (tek gövdeli araçta) */
export function degerKarsiligi(arac: unknown, sonuclar: SemaSonucu[]): string | null {
  const v = tutar(hasarVerisi(arac).deger)
  if (!v || v <= 0 || sonuclar.length !== 1 || !sonuclar[0].satirlar.length) return null
  return `${Math.round((v * sonuclar[0].oran) / 100).toLocaleString('tr-TR')} TL`
}
/** Sayfaya bölünebilir gruplar */
export function hasarGruplari(c: CaseData, settings: Pick<Settings, 'hasar'>): RaporBlok[][] {
  const gruplar = c.araclar.flatMap((arac, i): RaporBlok[][] => {
    const hepsi = aracHasari(arac, settings.hasar), dolu = hepsi.filter((s) => s.satirlar.length)
    const karsilik = degerKarsiligi(arac, hepsi), v = hasarVerisi(arac), not = String(v.not ?? '').trim()
    return dolu.map((s, j) => [
      { tur: 'altbaslik', metin: `${i + 1}. Araç — ${s.ad}` },
      { tur: 'tablo', basliklar: ['Hasarlı parça', 'Hasar', 'Hasar payı'], satirlar: [...s.satirlar.map((x) => [x.parca.ad, x.turler, yuzdeMetni(x.yuzde)]), ['Toplam', '', yuzdeMetni(s.oran)]] },
      { tur: 'paragraf', metin: hasarCumlesi(i + 1, s, hepsi.length === 1) },
      ...(karsilik ? [{ tur: 'paragraf' as const, metin: `Bildirilen araç değeri ${tutar(v.deger)!.toLocaleString('tr-TR')} TL üzerinden göreli hasar payının karşılığı yaklaşık ${karsilik}’dir; onarım bedeli değildir.` }] : []),
      ...(s.kritik.length ? [{ tur: 'paragraf' as const, metin: kritikMetni(s) }] : []),
      ...(not && j === dolu.length - 1 ? [{ tur: 'paragraf' as const, metin: `Not: ${not}` }] : []),
    ])
  })
  return gruplar.length ? [[{ tur: 'baslik', metin: HASAR_BASLIK }], ...gruplar, [{ tur: 'paragraf', metin: HASAR_NOTU, italik: true, kucuk: true }]] : []
}
export const hasarRaporModeli = (c: CaseData, s: Settings): RaporBlok[] => hasarGruplari(c, s).flat()
