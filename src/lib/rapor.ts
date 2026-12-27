/**
 * Rapor planı: hangi bölüm, hangi sırada, hangi koşulla raporda yer alır. A4 önizleme / PDF (RaporOnizlemePage) ve
 * DOCX (lib/docx) aynı planı kullanır; böylece iki çıktı bölüm sırası ve seçimler açısından birebir aynıdır.
 * Bu dosya `docx` kütüphanesini içe aktarmaz (DOCX dışa aktarımı tıklanınca dinamik yüklenir).
 */
import { KROKI_BOLUMU, krokiOku, krokiVar, type Kroki } from './kroki/model'
import { veriTablolari, type VeriTablosu } from './veriTablolari'
import { ARANMADI_BOLUMU, raporaGirenAranmadilar } from '@/engine/aranma'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { EvaluatedCard } from '@/engine/selectors'
import type { ModuleDefinition, RaporBlok } from '@/modules/types'
import { keyOf } from '@/engine/selectors'
import { GROUP_META, INPUT_FIELDS, PARTY_LABELS } from '@/content'
import { ENTITY_KIND_BY_FACTOR, ENTITY_KINDS } from '@/model/case'
import { MODULE_DEFS } from '@/modules/registry'
import { konumMetni } from '@/engine/konum'
import { aranmadiKarti } from '@/engine/durumKurali'
import { formatDateTR, formatTimeTR, weekdayTR } from '@/engine/excel-compat'
import { normatifRaporVar } from '@/components/NormatifPanel'
import type { EkMeta } from '@/model/ek'
import { gorselMi, rapordaMi } from './ekler'
import type { EkYazi } from './onizlemeDuzeni'
import { numarala } from './raporNumara'

/** Rapor içeriği seçimi: bölüm bayrakları (anahtar yoksa dahil), hariç tutulan kart anahtarları ve hariç tutulan durumlar. */
export interface RaporSecimi { bolumler: Record<string, boolean>; haricKartlar: Set<string>; haricDurumlar?: Set<string> }
/** Önizlemede ya da modülde açıkça seçilmedikçe rapora girmeyen bölümler */
export const SECILINCE_GIREN = new Set(['modul-arac-hasar', 'modul-kurumlar', 'modul-kuruluslar', KROKI_BOLUMU.id])
export const bolumDahil = (bolumler: Record<string, boolean>, id: string) => (SECILINCE_GIREN.has(id) ? bolumler[id] === true : bolumler[id] !== false)

/** Rapor durum filtresi kategorileri (kartın hesaplanan durumu → kategori). */
export const DURUM_KATEGORILERI = [
  { id: 'ETKEN', label: 'ETKEN' }, { id: 'İNCELENMELİ', label: 'İNCELENMELİ' }, { id: 'ETKEN DEĞİL', label: 'ETKEN DEĞİL' },
  { id: 'ÖZEL İNCELEMELİ', label: 'ÖZEL İNCELEMELİ (Aranmadı)' },
  { id: 'diger', label: 'Diğer (özel istemli vb.)' }, { id: 'bos', label: 'Durumu boş / tanımsız' },
] as const
export function durumKategori(durum: string | undefined, defined = true): string {
  const d = String(durum ?? '').trim().toLocaleUpperCase('tr-TR')
  if (!d || !defined) return 'bos'
  if (d === 'ETKEN' || d === 'İNCELENMELİ' || d === 'ETKEN DEĞİL' || d === 'ÖZEL İNCELEMELİ') return d
  return 'diger'
}
export const durumDahil = (haric: Set<string> | undefined, durum: string | undefined, defined = true) => !haric?.has(durumKategori(durum, defined))

/** Rapor bölüm sırası = Excel sayfa sırası ('3.' ST-02 → v1 3 → 4 → ST-02 araç → 5 → 6 → 9Y → taslak gruplar). */
export const RAPOR_SIRASI = ['yol-elemanlari', 'yol-cevre', 'arac-st02', 'arac', 'surucu', 'yolcu', 'yaya', ...GROUP_META.map((g) => g.group).filter((g) => !['yer-zaman', 'yol-elemanlari', 'yol-cevre', 'arac', 'arac-st02', 'surucu', 'yolcu', 'yaya'].includes(g))]
export const raporSirasi = (settings: Pick<Settings, 'customGroups'>) => [...RAPOR_SIRASI, ...settings.customGroups.map((g) => g.id).filter((g) => !RAPOR_SIRASI.includes(g))]

/** Sabit rapor bölümleri (etken grupları ve modül bölümleri dinamik eklenir). */
export const SABIT_BOLUMLER: { id: string; label: string }[] = [
  { id: 'kapak', label: 'Kapak' }, { id: 'taraflar', label: 'Taraflar ve Görevlendirme' }, { id: 'aciklamalar', label: 'Açıklamalar' }, { id: 'yer-zaman', label: '1. Kazanın Yeri ve Zamanı' },
]
/** Raporda numaralı ana bölüm olan modül (Kurumlar, Kuruluşlar): başlığını rapor yazar */
export const bolumNumarali = (m: ModuleDefinition) => !!m.manifest.reportSections?.[0]?.numarali
export const modulBolumId = (m: ModuleDefinition) => `modul-${m.manifest.id}`
/** Sorumluluk bölümü yalnız bilirkişi modülde "Rapora ekle" dediyse girer */
export const modulRapordaMi = (c: CaseData, m: ModuleDefinition) => m.manifest.id !== 'sorumluluk' || !!(c.modules.sorumluluk as { raporaEkle?: boolean } | undefined)?.raporaEkle
/**
 * Modül bölümünün yerleştiği yer: 'yer-zaman', bir grup kimliği ya da 'sonuc-oncesi'. Bildirilen grup rapor sırasında
 * yoksa (ör. kaldırılmış bölüm) bölüm kaybolmasın diye 'sonuc-oncesi'ne düşer. Grup taslak / boş olsa da sırada olduğu için yeri korunur.
 */
export function modulYeri(m: ModuleDefinition, order: string[]): string {
  const after = m.manifest.reportSections?.[0]?.after ?? 'sonuc-oncesi'
  return after === 'yer-zaman' || after === 'sonuc-oncesi' || order.includes(after) ? after : 'sonuc-oncesi'
}
/** Ayarlarda açık ve rapor bölümü olan modüller (kayıt defteri sırası). */
export const raporModulleri = (settings: Pick<Settings, 'enabledModules'>) => MODULE_DEFS.filter((m) => settings.enabledModules.includes(m.manifest.id) && m.ReportSection && m.manifest.reportSections?.length)

/** Kartta bilirkişinin girdiği bir şey var mı (boş başlıklar rapora alınmaz: FactorDef.doluysaRaporda) */
const kartDolu = (k: EvaluatedCard) => {
  const e = k.entry, s = e?.st02
  return !!(e && (e.incelemeDurumu || e.muteala || !bos(e.selectedValue) || e.ekler?.length || s?.derece || s?.somutTespitler?.length || s?.tedbirler?.length || e.tespit?.yontemler?.some(Boolean)))
}
/** Rapora girebilecek kartlar, grup başına (raporSirasi sırasıyla; boş gruplar yok). */
export function raporGruplari(all: Map<string, EvaluatedCard>, settings: Settings, order = raporSirasi(settings)) {
  return order.map((g) => ({ g, cards: [...all.values()].filter((k) => k.def.group === g && (!k.def.doluysaRaporda || kartDolu(k))).filter((k) => k.def.group === g && (settings.reportShowDrafts || !k.def.draft) && k.def.showInReport !== false || (k.def.group === g && settings.reportShowDrafts && k.def.draft)) })).filter((x) => x.cards.length)
}

const YER_ZAMAN_LABEL: Record<string, string> = Object.fromEntries((INPUT_FIELDS.grs1 as { path: string; label: string; section: string }[]).filter((f) => f.section === 'yer-zaman').map((f) => [f.path, f.label]))
const bos = (v: unknown) => v === null || v === undefined || String(v).trim() === ''
/** 1. Kazanın Yeri ve Zamanı tablosu: [etiket, değer] (ilk 7 satır boş da olsa yazılır; konum ve sonrakiler doluysa). */
export function yerZamanSatirlari(c: CaseData): [string, string][] {
  return ([['kazaYeri.tarih', formatDateTR(c.kazaYeri.tarih)], ['kazaYeri.haftaninGunu', weekdayTR(c.kazaYeri.tarih)], ['kazaYeri.saat', formatTimeTR(c.kazaYeri.saat)], ['dosya.il', c.dosya.il], ['dosya.ilce', c.dosya.ilce], ['kazaYeri.mahalle', c.dosya.mahalle || c.kazaYeri.mahalle], ['kazaYeri.adres', c.kazaYeri.adres], ['kazaYeri.konum', konumMetni(c.kazaYeri.konum)], ['kazaYeri.daireNo', c.kazaYeri.daireNo], ['kazaYeri.istikametinden', c.kazaYeri.istikametinden], ['kazaYeri.istikametine', c.kazaYeri.istikametine], ['kazaYeri.onunde', c.kazaYeri.onunde]] as [string, unknown][])
    .filter(([p, v], i) => (i < 7 && p !== 'kazaYeri.konum') || !bos(v))
    .map(([p, v]): [string, string] => [p === 'kazaYeri.konum' ? 'KONUM (ENLEM / BOYLAM)' : (YER_ZAMAN_LABEL[p] ?? p), String(v ?? '')])
}

/** Taraflar ve Görevlendirme tablosu: [etiket, değer] (dosya türüne göre taraf etiketleri; ek taraflar numaralı). */
export function tarafSatirlari(c: CaseData): [string, string][] {
  const sets = (PARTY_LABELS as { sets: { id: string; labels: string[] }[] }).sets
  const labels = (sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza')) ?? sets[0]).labels
  const out: [string, string][] = labels.slice(0, 12).flatMap((l, i) => {
    const vals = [c.taraflar[`slot${i + 1}`], ...((c.taraflar[`slot${i + 1}_ek`] as string[] | undefined) ?? [])].filter((x) => x !== undefined && x !== null && String(x).trim() !== '')
    return vals.map((x, j): [string, string] => [vals.length > 1 ? `${l} ${j + 1}` : l, /TARİH/i.test(l) ? formatDateTR(String(x)) || String(x) : String(x)])
  })
  for (const [l, v] of [['Bilirkişi Ad Soyadı', c.bilirkisi.ad], ['Uzmanlık Alanı', c.bilirkisi.uzmanlik], ['Bilirkişi Sicil No', c.bilirkisi.sicilNo], ['İnceleme Türü', c.gorevlendirme.incelemeTuru], ['Görevlendirme / Talep Dayanağı', c.gorevlendirme.dayanak], ['İnceleme Konusu', c.gorevlendirme.konu], ['Bilirkişiye Yöneltilen Sorular', c.gorevlendirme.sorular]] as [string, unknown][]) if (v) out.push([l, String(v)])
  return out
}

export type EntityTanim = (typeof ENTITY_KINDS)[number]
export type RaporBolumu = { /** önizlemede eklenen yazılar: bölümün / kartın altına */ ekYazi?: EkYazi[]; kartEk?: Record<string, EkYazi[]> } & (
  | { tur: 'kapak' } | { tur: 'taraflar' } | { tur: 'aciklamalar' } | { tur: 'yer-zaman'; baslik?: string }
  /** Veri Girişi tabloları: kazanın oluşu, araç bilgileri (lib/veriTablolari) */
  | { tur: 'veri'; tablolar: VeriTablosu[] }
  | { tur: 'modul'; m: ModuleDefinition; baslik: string }
  /** Bir grubun (varlık başına) rapora alınan kartları; list boş değildir */
  | { tur: 'kartlar'; g: string; idx: number | null; ek: EntityTanim | undefined; list: EvaluatedCard[]; baslik?: string; /** rapordaki numarasıyla bölüm adı (lib/raporNumara) */ ad?: string }
  | { tur: 'normatif'; g: string; idx: number | null; ek: EntityTanim | undefined; kapsam: 'surucu' | 'yaya' | 'yolcu' | 'dosya'; veri: unknown; baslik?: string; /** rapordaki bölüm numarası */ no?: number }
  /** EKLER — FOTOĞRAFLAR (Sonuç'tan hemen önce). kartFoto: kart anahtarı → o kartın fotoğraf numaraları ("Ek: Fotoğraf n") */
  | { tur: 'ekler'; ogeler: RaporEkOgesi[]; kartFoto: Record<string, number[]> }
  /** Kaza krokisi (lib/kroki): eklerden hemen önce, yalnız seçilince. basliksiz: üstünde ana bölüm başlığı var (tutanak) */
  | { tur: 'kroki'; kroki: Kroki; basliksiz?: boolean }
  | { tur: 'aranmadi'; satirlar: { yol: string; neden: string; cumle: string }[] }
  | { tur: 'sonuc' }
  // Yalnız mahkeme şablonunda (lib/mahkemeSablonu): kapak + taraf tablosu, içindekiler, numaralı ana bölüm, metin blokları
  | { tur: 'mahkeme-kapak'; kapak: boolean; satirlar: [string, string][] } | { tur: 'icindekiler'; basliklar: { id: string; baslik: string }[] }
  | { tur: 'ana'; id: string; baslik: string } | { tur: 'blok'; bloklar: RaporBlok[] }
  // Yalnız kaza tutanağında (lib/tutanak): ortalı başlık satırları
  | { tur: 'tutanak-baslik'; satirlar: string[] }
  // Ek bilirkişi ihtiyacı / heyet (lib/ekBilirkisi)
  | { tur: 'ek-bilirkisi'; baslik: string; bloklar: RaporBlok[] })

/** Rapora giren ek: görsellerde `no` (Fotoğraf n) vardır; diğer dosyalar yalnız adıyla listelenir. */
export interface RaporEkOgesi { meta: EkMeta; grup: string; no?: number; kart?: string }
export const EKLER_BOLUMU = { id: 'ekler', label: 'Ekler — Fotoğraflar' }
export const GENEL_EK_GRUBU = 'Genel'
export const kartEkBasligi = (k: EvaluatedCard) => `${k.def.title}${k.entityIndex !== null ? ` (#${k.entityIndex + 1})` : ''}`
/** "Fotoğraf n — <kart başlığı / Genel> — açıklama" */
export const fotoEtiketi = (o: RaporEkOgesi) => [`Fotoğraf ${o.no}`, o.grup, o.meta.aciklama?.trim()].filter(Boolean).join(' — ')
export const fotoNoMetni = (nolar: number[]) => `Ek: Fotoğraf ${nolar.join(', ')}`

/**
 * Rapora eklenecek ekler: önce dosya düzeyi (Genel: olay yeri, kroki, tutanak), sonra rapordaki kartların ekleri
 * (kart sırasıyla). Yalnız "rapora ekle" işaretli olanlar (görsellerde varsayılan açık). Görseller 1'den numaralanır.
 */
export function raporEkleri(c: CaseData, kartlar: EvaluatedCard[]): { ogeler: RaporEkOgesi[]; kartFoto: Record<string, number[]> } {
  const ham: RaporEkOgesi[] = [
    ...(c.ekler ?? []).filter(rapordaMi).map((meta) => ({ meta, grup: GENEL_EK_GRUBU })),
    ...kartlar.flatMap((k) => (k.entry?.ekler ?? []).filter(rapordaMi).map((meta) => ({ meta, grup: kartEkBasligi(k), kart: keyOf(k.def.id, k.entityIndex) }))),
  ]
  let n = 0
  const kartFoto: Record<string, number[]> = {}
  const ogeler = ham.map((o) => {
    if (!gorselMi(o.meta.type, o.meta.name)) return o
    const no = ++n
    if (o.kart) (kartFoto[o.kart] ??= []).push(no)
    return { ...o, no }
  })
  return { ogeler, kartFoto }
}
/** Rapor seçim panelinde Ekler kutusu gösterilsin mi (rapora eklenecek en az bir ek var mı) */
export const rapordaEkVar = (c: CaseData, kartlar: EvaluatedCard[]) => raporEkleri(c, kartlar).ogeler.length > 0

/** Krokinin rapor / tutanak bölümü; seçilmediyse ya da boşsa yok */
export function krokiBolumu(c: CaseData, bolumler: Record<string, boolean>, basliksiz?: boolean): Extract<RaporBolumu, { tur: 'kroki' }>[] {
  const kroki = krokiOku(c)
  return bolumDahil(bolumler, KROKI_BOLUMU.id) && krokiVar(kroki) ? [{ tur: 'kroki', kroki, ...(basliksiz ? { basliksiz } : {}) }] : []
}

/** Normatif Kurallar bölümleri; bölümü (sürücüler, yayalar, yol…) rapordan çıkarılan kapsam alınmaz */
function normatifBolumleri(c: CaseData, dahil: (id: string) => boolean): RaporBolumu[] {
  const out: RaporBolumu[] = []
  for (const [g, liste] of [['surucu', c.suruculer], ['yaya', c.yayalar], ['yolcu', c.yolcular]] as const) {
    if (!dahil(g)) continue
    const ek = ENTITY_KINDS.find((e) => e.kind === ENTITY_KIND_BY_FACTOR[g])
    ;(liste as Record<string, unknown>[]).forEach((ent, idx) => { if (normatifRaporVar(g, ent.normatif)) out.push({ tur: 'normatif', g, idx, ek, kapsam: g, veri: ent.normatif }) })
  }
  if (dahil('yol-elemanlari') && normatifRaporVar('dosya', c.normatif)) out.push({ tur: 'normatif', g: 'yol-elemanlari', idx: null, ek: undefined, kapsam: 'dosya', veri: c.normatif })
  return out
}
/** Normatif bölümünün başlığı (A4 ve DOCX) */
export const normatifBasligi = (b: Extract<RaporBolumu, { tur: 'normatif' }>) => `${b.no ? `${b.no}. ` : ''}Normatif Kurallar — ${b.kapsam === 'dosya' ? 'Kurum / Kuruluş (yol ve çevre)' : `${b.ek?.singular ?? ''} ${b.idx! + 1}`}`

/** Raporun bölüm planı (sıra ve dahil olma koşulları). */
export function raporPlani(c: CaseData, settings: Settings, all: Map<string, EvaluatedCard>, secim: RaporSecimi): RaporBolumu[] {
  const dahil = (id: string) => bolumDahil(secim.bolumler, id)
  const order = raporSirasi(settings)
  const groups = raporGruplari(all, settings, order)
  const visible = (k: EvaluatedCard) => settings.reportAranmadi === 'gizle' ? !aranmadiKarti(k.result) : true
  const kartDahil = (k: EvaluatedCard) => !secim.haricKartlar.has(keyOf(k.def.id, k.entityIndex)) && durumDahil(secim.haricDurumlar, k.result.durum, k.result.durumDefined)
  const moduller = raporModulleri(settings)
  const modul = (m: ModuleDefinition): RaporBolumu => ({ tur: 'modul', m, baslik: m.raporBasligi?.(settings) ?? m.manifest.reportSections![0].title })
  const modulSonra = (after: string) => moduller.filter((m) => modulYeri(m, order) === after && dahil(modulBolumId(m)) && (m.rapordaMi?.(c, settings) ?? true))
  let out: RaporBolumu[] = []
  if (dahil('kapak')) out.push({ tur: 'kapak' })
  if (dahil('taraflar')) out.push({ tur: 'taraflar' })
  if (dahil('aciklamalar')) out.push({ tur: 'aciklamalar' })
  if (dahil('yer-zaman')) out.push({ tur: 'yer-zaman' })
  const tablolar = veriTablolari(c).filter((t) => dahil(t.bolum))
  if (tablolar.length) out.push({ tur: 'veri', tablolar })
  // 1. bölüme bağlı modüller (ör. Görüş – Fren izi – Hız)
  out.push(...modulSonra('yer-zaman').map(modul))
  // Kart grupları (grup sırası; modül bölümleri ilgili grubun ardına gelir)
  for (const g of order) {
    const grp = groups.find((x) => x.g === g)
    if (grp && dahil(g)) {
      const cards = grp.cards
      const perEntity = cards[0]?.def.perEntity
      const kind = perEntity ? ENTITY_KIND_BY_FACTOR[perEntity] : null
      const ek = ENTITY_KINDS.find((e) => e.kind === kind)
      const idxs = kind ? Array.from(new Set(cards.map((k) => k.entityIndex ?? 0))) : [null]
      for (const idx of idxs) {
        const list = cards.filter((k) => (k.entityIndex ?? 0) === (idx ?? 0) && visible(k) && kartDahil(k))
        if (list.length) out.push({ tur: 'kartlar', g, idx, ek, list })
      }
    }
    // Yayalar'ın ardından menüdeki sıra: Kurumlar, Kuruluşlar, Normatif Kurallar (sürücü, yaya, yolcu, kurum / kuruluş), öteki modüller
    const sonra = modulSonra(g)
    out.push(...sonra.filter(bolumNumarali).map(modul))
    if (g === 'yaya') out.push(...normatifBolumleri(c, dahil))
    out.push(...sonra.filter((m) => !bolumNumarali(m)).map(modul))
  }
  // Sonuçtan önce gelen modül bölümleri (ör. Kusur Oranları ve Mütalaa — yalnız modülde "Rapora ekle" açıksa)
  out.push(...modulSonra('sonuc-oncesi').filter((m) => modulRapordaMi(c, m)).map(modul))
  // Araştırılamayan / tespit edilemeyen hususlar: Veri Girişi'nde "Rapora açıklama ekle" işaretli Aranmadı alanları
  if (dahil(ARANMADI_BOLUMU.id)) {
    const satirlar = raporaGirenAranmadilar(c)
    if (satirlar.length) out.push({ tur: 'aranmadi', satirlar })
  }
  out = numarala(out, c, settings)
  out.push(...krokiBolumu(c, secim.bolumler))
  // Ekler — Fotoğraflar: imzalı Sonuç'tan önce (imza tüm ekleri kapsar); rapora eklenecek ek yoksa bölüm yok
  if (dahil(EKLER_BOLUMU.id)) {
    const ek = raporEkleri(c, out.flatMap((b) => (b.tur === 'kartlar' ? b.list : [])))
    if (ek.ogeler.length) out.push({ tur: 'ekler', ...ek })
  }
  if (dahil('sonuc')) out.push({ tur: 'sonuc' })
  return out
}
