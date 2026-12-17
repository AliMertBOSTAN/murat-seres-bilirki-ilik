/**
 * Veri Girişi "Arandı / Aranmadı" işareti (src/components/AranmaDurumu.tsx).
 *
 * "Aranmadı" yapılan alan (somut yol, ör. `suruculer[1].alkolDerecesi`) `caseData.aranmadi` dizisinde tutulur.
 * Böyle bir alan Rapor Önizleme'de eksik sayılmaz; yalnız aranmamış alanlardan beslenen kartın eksikleri de
 * (inceleme durumu, tespit, sorumlu…) listeye girmez. Değer silinmez, kartın durumu değişmez.
 */
import type { CaseData } from '@/model/case'
import type { FactorDef } from './types'
import { kartAlanlari, etiket } from './etkili'

export const ARANMADI_NOTU = 'Bu bilgi dosyada aranmadı / bulunmadı (veri girişinde "Aranmadı" işaretli).'

export const aranmadiMi = (c: CaseData, yol: string) => (c.aranmadi ?? []).includes(yol)

/** Kartın beslendiği Veri Girişi alanlarının hepsi "Aranmadı" mı (kartın alanı yoksa false). */
export function kartAranmadi(c: CaseData, def: FactorDef, entityIndex: number | null | undefined): boolean {
  if (!c.aranmadi?.length) return false
  const yollar = kartAlanlari(def, entityIndex)
  return yollar.length > 0 && yollar.every((p) => c.aranmadi!.includes(p))
}

/**
 * "Aranmadı" nedeni ve rapordaki hukuki açıklama (17.12.2026). Bilirkişi Aranmadı yaptığı alan için nedeni seçer;
 * "Rapora açıklama ekle" işaretliyse alan, Sonuç'tan önceki "Araştırılamayan / tespit edilemeyen hususlar"
 * bölümünde aşağıdaki cümleyle yer alır. Neden seçilmemişse "aranmadi" sayılır.
 */
export interface AranmadiNedenKaydi { neden?: string; rapor?: boolean }
export const ARANMADI_NEDENLERI: { id: string; ad: string; cumle: (alan: string) => string }[] = [
  { id: 'aranmadi', ad: 'Aranmadı', cumle: (a) => `${a} hususu dosya kapsamında araştırılmamış olup değerlendirme dışında bırakılmıştır.` },
  { id: 'tespitEdilemedi', ad: 'Tespit edilemedi', cumle: (a) => `${a} hususu dosya kapsamındaki deliller ile tespit edilememiştir.` },
  { id: 'belirlenemedi', ad: 'Belirlenemedi', cumle: (a) => `${a} hususu mevcut veriler ile kesin olarak belirlenememiştir.` },
  { id: 'bilgiYok', ad: 'Dosyada bilgi yok', cumle: (a) => `Dosya kapsamında ${a} hususuna ilişkin bilgi veya belge bulunmamaktadır.` },
  { id: 'konuDisi', ad: 'İnceleme konusu dışında', cumle: (a) => `${a} hususu inceleme konusu bakımından değerlendirme gerektirmemektedir.` },
]
export const ARANMADI_BOLUMU = { id: 'aranmadi-aciklama', label: 'Araştırılamayan / tespit edilemeyen hususlar' }

const VARLIK_ADI: Record<string, string> = { araclar: 'Araç', suruculer: 'Sürücü', yayalar: 'Yaya', yolcular: 'Yolcu' }
/** Rapordaki alan adı: “Alkol derecesi (promil)” (Sürücü 1) */
export function raporAlanAdi(yol: string): string {
  const m = /^(araclar|suruculer|yayalar|yolcular)\[(\d+)\]/.exec(yol)
  return `“${etiket(yol)}”${m ? ` (${VARLIK_ADI[m[1]]} ${+m[2] + 1})` : ''}`
}
export const aranmadiNedeni = (c: CaseData, yol: string) => ARANMADI_NEDENLERI.find((n) => n.id === c.aranmadiNeden?.[yol]?.neden) ?? ARANMADI_NEDENLERI[0]

/** Rapora açıklaması eklenecek alanlar (yalnız hâlâ Aranmadı olanlar), Veri Girişi sırasıyla */
export function raporaGirenAranmadilar(c: CaseData): { yol: string; neden: string; cumle: string }[] {
  const kayit = c.aranmadiNeden ?? {}
  return (c.aranmadi ?? []).filter((y) => kayit[y]?.rapor).map((yol) => { const n = aranmadiNedeni(c, yol); return { yol, neden: n.ad, cumle: n.cumle(raporAlanAdi(yol)) } })
}

/** Varlık silinince neden kayıtlarının anahtarları yeniden numaralanır */
export function nedenAnahtarlariniKaydir(kayit: Record<string, AranmadiNedenKaydi> | undefined, kind: string, index: number) {
  if (!kayit) return kayit
  const re = new RegExp(`^${kind}\\[(\\d+)\\]`)
  const out: Record<string, AranmadiNedenKaydi> = {}
  for (const [k, v] of Object.entries(kayit)) {
    const m = re.exec(k)
    if (!m) { out[k] = v; continue }
    const i = Number(m[1])
    if (i === index) continue
    out[i > index ? k.replace(re, `${kind}[${i - 1}]`) : k] = v
  }
  return out
}
