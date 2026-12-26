/** Görüş – Fren izi – Hız rapor bölümünün ortak verisi: A4 (GfhReportSection / GfhTablo) ve DOCX aynı metinleri kullanır. */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { getPath } from '@/engine/path'
import { CIKTI_SUTUNLARI, GFH, GIRDI_SUTUNLARI, cozumleHepsi, sayi, type Hucre, type SurucuAnalizi } from './compute'
import { GFH_INCELEME_ALANLARI } from './alanlar'

export const surucuAdi = (c: CaseData, i: number) => String((c.suruculer[i] as Record<string, unknown> | undefined)?.adi ?? '').trim()
export const incelemeVar = (c: CaseData, i: number) => GFH_INCELEME_ALANLARI.some((f) => String(getPath(c, f.path.replace('[]', `[${i}]`)) ?? '').trim())

/** Sonuç tablosu girdi hücresi: değer + kaynak işareti (* varsayılan, † μ tablodan). */
export function gfhGirdiMetni(a: SurucuAnalizi, key: string): string {
  const v = a.girdi[key as keyof typeof a.girdi], k = a.kaynak[key as keyof typeof a.kaynak]
  return `${v === undefined ? '' : sayi(v)}${k === 'varsayilan' ? '*' : k === 'tablo' ? '†' : k === 'arac' ? '‡' : ''}`
}
/** Sonuç tablosu hesap hücresi. */
export function gfhCiktiMetni(a: SurucuAnalizi, key: string): string {
  const v = a.sonuc[key as keyof typeof a.sonuc]
  return key === 'onDegerlendirme' ? String(v) : sayi(v as Hucre)
}
export const GFH_TABLO_NOTU = `† μ sistemce belirlendi (araç cinsi × yol yüzeyi / hava durumu tablosu) · * varsayılan parametre (Ayarlar › Katsayılar). Hesaplar ${GFH.kaynak} › Sürücü Analizi formülleriyle birebir.`
export const gfhTabloNotu = (l: SurucuAnalizi[]) => `${GFH_TABLO_NOTU}${l.some((a) => a.kaynak.frenIzi === 'arac') ? ' ‡ Araç bilgilerindeki fren izi uzunluğu.' : ''}`
export const gfhBosMetni = () => `Henüz ölçüm girilmedi (Veri Girişi › Sürücüler › ${GFH.baslik.split('|').pop()?.trim()}).`

/** Araç bilgilerindeki hızla durma mesafesi: [etiket, değer]; hız yoksa boş */
export function gfhAracHizSatirlari(a: SurucuAnalizi | undefined): [string, string][] {
  const h = a?.aracHiz
  if (!a || !h) return []
  const g = a.girdi.gorusMesafesi
  return [['Araç bilgilerindeki hız', `${sayi(h.hiz, 1)} km/sa`], ['Bu hızla durma mesafesi', `${sayi(h.durmaMesafesi)} m (tepki ${sayi(h.tepkiMesafesi)} m + fren ${sayi(h.frenMesafesi)} m)${g === undefined ? '' : `; görüş mesafesi ${sayi(g)} m, fark ${sayi(h.marj)} m`}`]]
}
/** Sürücü başına araç hızı ve detay inceleme kayıtları (dolu olanlar): [etiket, değer]. */
export function gfhIncelemeSatirlari(c: CaseData, a: SurucuAnalizi): [string, string][] {
  const i = a.index
  return [...gfhAracHizSatirlari(a), ...GFH_INCELEME_ALANLARI.map((f): [string, string] => [f.label, String(getPath(c, f.path.replace('[]', `[${i}]`)) ?? '').trim()]).filter(([, v]) => v)]
}
export const gfhSurucuBasligi = (c: CaseData, a: SurucuAnalizi) => `${a.index + 1}. Sürücü${surucuAdi(c, a.index) ? ` — ${surucuAdi(c, a.index)}` : ''}${a.veriVar ? `: ${a.sonuc.onDegerlendirme}` : ''}`
export const GFH_RAPOR_BASLIK = 'GÖRÜŞ MESAFESİ – FREN İZİ – HIZ ANALİZİ'
export const GFH_RAPOR_BOS = 'Bu dosyada görüş mesafesi, fren izi veya kamera ölçümü girilmemiştir.'
export const gfhDipnot = () => GFH.aciklamalar.find((x) => x.no === 11)?.metin ?? ''

/** Rapor modeli (DOCX). */
export function gfhRaporModeli(c: CaseData, settings: Settings): RaporBlok[] {
  const analiz = cozumleHepsi(c as never, settings.gfh)
  const idx = analiz.filter((a) => a.veriVar || a.aracHiz || incelemeVar(c, a.index))
  const out: RaporBlok[] = [{ tur: 'baslik', metin: GFH_RAPOR_BASLIK }]
  if (!idx.length) out.push({ tur: 'paragraf', metin: GFH_RAPOR_BOS })
  else {
    const satir = analiz.filter((a) => a.veriVar)
    if (!satir.length) out.push({ tur: 'paragraf', metin: gfhBosMetni() })
    else {
      out.push({ tur: 'tablo', basliklar: ['Sürücü', ...[...GIRDI_SUTUNLARI, ...CIKTI_SUTUNLARI].map((s) => s.label)],
        satirlar: satir.map((a) => [`${a.index + 1}. Sürücü${surucuAdi(c, a.index) ? ` ${surucuAdi(c, a.index)}` : ''}`, ...GIRDI_SUTUNLARI.map((s) => gfhGirdiMetni(a, s.key)), ...CIKTI_SUTUNLARI.map((s) => gfhCiktiMetni(a, s.key))]) })
      out.push({ tur: 'paragraf', metin: gfhTabloNotu(satir), kucuk: true })
    }
    for (const a of idx) {
      out.push({ tur: 'altbaslik', metin: gfhSurucuBasligi(c, a) })
      const rows = gfhIncelemeSatirlari(c, a)
      if (rows.length) out.push({ tur: 'tablo', satirlar: rows, etiketSutunu: true })
      for (const u of a.uyarilar.filter((u) => u.tur === 'uyari')) out.push({ tur: 'paragraf', metin: `Not: ${u.metin}`, italik: true })
    }
  }
  out.push({ tur: 'paragraf', metin: gfhDipnot(), italik: true, kucuk: true })
  return out
}
