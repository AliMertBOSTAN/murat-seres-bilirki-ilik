/**
 * Rapor önizlemesinde yerinde düzenleme. Önizlemedeki bir yazıya tıklanıp değiştirilince değişiklik dosyada saklanır ve rapor
 * planına uygulanır; PDF, DOCX ve UYAP aynı planı kullandığından üçünde de aynı çıkar.
 *
 * Her yazının bir yeri (`yer`) vardır:
 *  - kaynağı bilirkişinin yazdığı metin olanlar asıl yerine yazılır: muteala|<kart>, metin|<id>|<n>, soru|<n>, aciklama|<n>,
 *    ekb|<satır>|<alan> ve ekb-giris (Ek Bilirkişiler)
 *  - hazır / veriden gelenler yalnız bu rapora yazılır (caseData.rapor.duzeltmeler): kart|<kart>|<alan>, satir|<tablo>|<etiket>
 *  - araya eklenen yazılar (caseData.rapor.ekYazilar): ek|<id>; nereye eklendiği: kart|<kart>, ana|<bölüm>, bolum|<bölüm>
 * Hesaplanan ve seçilen değerlerin (durum, derece, hız, kusur oranı, modül ve normatif tabloları) yeri yoktur: düzenlenemez.
 */
import { effectiveEvidenceCodes } from '@/content'
import { getPath, setPath } from '@/engine/path'
import { keyOf, type EvaluatedCard } from '@/engine/selectors'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBolumu } from './rapor'
import { tespitCumlesi } from './tespit'
import { bicimle } from './yaziBicimi'

export interface Duzeltme { asil: string; metin: string }
export interface EkYazi { id: string; yer: string; metin: string }

/** Ekranda göründüğü gibi: ardışık boşluklar tek boşluk */
export const gorunen = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim()
/** Yazılan metin: satırlar korunur */
export const temizYazi = (s: string) => s.replace(/\u00a0|\u200b/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim()

export const kartYeri = (k: EvaluatedCard, alan: string) => `kart|${keyOf(k.def.id, k.entityIndex)}|${alan}`
export const satirYeri = (tablo: string, etiket: string) => `satir|${tablo}|${etiket}`

const ALAN_ADI: Record<string, string> = {
  aciklama: 'Tanım / açıklama', nedensellik: 'Nedensellik tanımı', sorunAciklama: 'Sorun açıklama', kazadaDurumu: 'Kazada durumu', tespit: 'Tespit yöntemi',
  'st02.sinifAciklama': 'Sınıf açıklaması', 'st02.teknikTanim': 'Teknik tanım', 'st02.uygulama': 'Uygulama', 'st02.somutTespit': 'Somut tespit', 'st02.tedbir': 'Tedbir', 'st02.delilKodlari': 'Delil kodları', 'st02.egimNotu': 'Yaklaşık eğim notu', 'st02.uzmanlik': 'İlgili mühendislik alanı',
}
const TABLO_ADI: Record<string, string> = { taraflar: 'Taraflar ve görevlendirme', 'yer-zaman': 'Kazanın yeri ve zamanı', kapak: 'Kapak', konu: 'İncelemenin konusu', yontem: 'Yöntem ve dayanaklar', 'kaza-olusu': 'Kazanın oluşu', 'yol-donanimi': 'Yol ve çevreye ilişkin ek bilgiler' }
const alanAdi = (a: string) => ALAN_ADI[a] ?? (a.startsWith('st02.tamamlayici') ? 'Tamamlayıcı açıklama' : a)

export const tespitMetni = (k: EvaluatedCard, settings: Parameters<typeof effectiveEvidenceCodes>[0]) => k.tespitMetni ?? tespitCumlesi(k.entry?.tespit, effectiveEvidenceCodes(settings))

/** Kart düzeltmeleri kartın sonuç metinlerine uygulanır (hesaplanan durum ve puanlara dokunulmaz) */
export function kartlariDuzelt(plan: RaporBolumu[], c: CaseData, settings: Parameters<typeof effectiveEvidenceCodes>[0]): RaporBolumu[] {
  const d = c.rapor?.duzeltmeler
  const kart = new Map<string, [string, string][]>()
  for (const [yer, x] of Object.entries(d ?? {})) { const [tur, key, alan] = yer.split('|'); if (tur === 'kart') kart.set(key, [...(kart.get(key) ?? []), [alan, x.metin]]) }
  /** Biçim verilmiş alanlar (metni değişmemiş olabilir): kart → alanlar; mütalaa ayrı */
  const bicim = new Map<string, Set<string>>()
  for (const yer of Object.keys(c.rapor?.bicimler ?? {})) { const [tur, key, alan] = yer.split('|'); if (tur === 'kart' || tur === 'muteala') bicim.set(key, (bicim.get(key) ?? new Set()).add(tur === 'kart' ? alan : 'muteala')) }
  if (!kart.size && !bicim.size) return plan
  return plan.map((b) => b.tur !== 'kartlar' ? b : {
    ...b, list: b.list.map((k) => {
      const key = keyOf(k.def.id, k.entityIndex), ds = kart.get(key) ?? [], bs = bicim.get(key)
      if (!ds.length && !bs) return k
      const result = structuredClone(k.result)
      let tespit: string | undefined
      for (const [alan, m] of ds) if (alan === 'tespit') tespit = m; else if (getPath(result, alan) !== undefined) setPath(result as unknown as Record<string, unknown>, alan, m)
      let entry = k.entry
      for (const alan of bs ?? []) {
        if (alan === 'muteala') { if (entry?.muteala) entry = { ...entry, muteala: bicimle(c, `muteala|${key}`, entry.muteala) } }
        else if (alan === 'tespit') tespit = bicimle(c, kartYeri(k, alan), tespit ?? tespitMetni(k, settings))
        else { const t = getPath(result, alan); if (typeof t === 'string') setPath(result as unknown as Record<string, unknown>, alan, bicimle(c, kartYeri(k, alan), t)) }
      }
      return { ...k, entry, result, ...(tespit !== undefined ? { tespitMetni: tespit } : {}) }
    }),
  })
}
/** Etiket–değer tablosu satırlarına düzeltmeler */
export const satirlariDuzelt = (c: CaseData, tablo: string, rows: [string, string][]): [string, string][] => {
  const d = c.rapor?.duzeltmeler
  return d || c.rapor?.bicimler ? rows.map(([l, v]) => [l, bicimle(c, satirYeri(tablo, l), d?.[satirYeri(tablo, l)]?.metin ?? v)]) : rows
}

/** Bölümün kimliği (altına yazı eklenebilen bölümler); yoksa null */
export function bolumYeri(b: RaporBolumu): string | null {
  switch (b.tur) {
    case 'ana': return `ana|${b.id}`
    case 'modul': return `bolum|modul-${b.m.manifest.id}`
    case 'normatif': return `bolum|normatif-${b.g}-${b.idx ?? 0}`
    case 'taraflar': case 'aciklamalar': case 'yer-zaman': case 'veri': case 'kroki': case 'ekler': case 'aranmadi': case 'ek-bilirkisi': case 'sonuc': return `bolum|${b.tur}`
    default: return null
  }
}
/** Eklenen yazılar plandaki yerlerine bağlanır */
export function ekYazilariBagla(plan: RaporBolumu[], c: CaseData): RaporBolumu[] {
  const ek = c.rapor?.ekYazilar
  if (!ek?.length) return plan
  const yerdeki = (yer: string) => ek.filter((e) => e.yer === yer).map((e) => ({ ...e, metin: bicimle(c, `ek|${e.id}`, e.metin) }))
  return plan.map((b) => {
    if (b.tur === 'kartlar') {
      const kartEk = Object.fromEntries(b.list.map((k) => keyOf(k.def.id, k.entityIndex)).map((key) => [key, yerdeki(`kart|${key}`)]).filter(([, x]) => x.length))
      return Object.keys(kartEk).length ? { ...b, kartEk } : b
    }
    const yer = bolumYeri(b), x = yer ? yerdeki(yer) : []
    return x.length ? { ...b, ekYazi: x } : b
  })
}

/** Rapordaki düzenlenebilir hazır yazılar: yer → metin (aslı değişen düzeltmeleri bulmak için düzeltmesiz planla çağrılır) */
export function yaziHaritasi(plan: RaporBolumu[], tablolar: Record<string, [string, string][]>, settings: Settings): Map<string, string> {
  const m = new Map<string, string>()
  for (const [t, rows] of Object.entries(tablolar)) for (const [l, v] of rows) m.set(satirYeri(t, l), gorunen(v))
  for (const b of plan) {
    if (b.tur === 'blok') for (const x of b.bloklar) if (x.tur === 'tablo' && x.yer) for (const [l, v] of x.satirlar) m.set(satirYeri(x.yer, l), gorunen(v))
    if (b.tur === 'veri') for (const t of b.tablolar) for (const [l, v] of t.satirlar) m.set(satirYeri(t.yer, l), gorunen(v))
    if (b.tur === 'mahkeme-kapak') for (const [l, v] of b.satirlar) m.set(satirYeri('kapak', l), gorunen(v))
    if (b.tur === 'kartlar') for (const k of b.list) {
      m.set(kartYeri(k, 'tespit'), gorunen(tespitMetni(k, settings)))
      for (const a of Object.keys(ALAN_ADI)) if (a !== 'tespit') m.set(kartYeri(k, a), gorunen(getPath(k.result, a)))
      k.result.st02?.tamamlayici?.forEach((t, i) => { for (const a of ['aciklama', 'nedensellik', 'sorun', 'sonuc'] as const) m.set(kartYeri(k, `st02.tamamlayici[${i}].${a}`), gorunen(t[a])) })
    }
  }
  return m
}

/** Düzenleme listesindeki okunur ad */
export function yerAdi(yer: string, all: Map<string, EvaluatedCard>): string {
  const [tur, a, b] = yer.split('|')
  const kart = all.get(a)
  const kartAdi = kart ? `${kart.def.title}${kart.entityIndex !== null ? ` (#${kart.entityIndex + 1})` : ''}` : a
  if (tur === 'kart') return b ? `${kartAdi} — ${alanAdi(b)}` : `${kartAdi} altına`
  if (tur === 'satir') return `${TABLO_ADI[a] ?? a.replace(/^arac-(\d+)$/, '$1. araç bilgileri')} — ${b}`
  return tur === 'ana' ? 'Ana bölüm başlığı altına' : 'Bölüm sonuna'
}
