/**
 * Kaza tutanağının içeriği (rapor türü tutanak ise; lib/raporTuru). Ortak rapor planını (RaporBolumu) kurar; A4 önizleme,
 * Word ve UYAP aynı planı çizer. Veri Girişi'ndeki tespitler ve istenirse hesap modüllerinin sonuçları yazılır: etken, kusur, mütalaa, mahkeme ve bilirkişi yoktur.
 */
import { FACTOR_BY_ID, INPUT_FIELDS } from '@/content'
import { alanEtiketi, cumleDuzeni } from '@/content/alanEtiketleri'
import { ARANMADI_BOLUMU, aranmadiMi, raporaGirenAranmadilar } from '@/engine/aranma'
import { formatDateTR } from '@/engine/excel-compat'
import { getPath, setPath } from '@/engine/path'
import { kosulSecimEslesir } from '@/engine/selectors'
import { BIRLESEN_ALANLAR, ENTITY_KINDS, type CaseData } from '@/model/case'
import type { RaporBlok } from '@/modules/types'
import type { Settings } from '@/store/settingsStore'
import { ekYazilariBagla, satirlariDuzelt } from './onizlemeDuzeni'
import { KROKI_BOLUMU } from './kroki/model'
import { bolumDahil, EKLER_BOLUMU, krokiBolumu, raporEkleri, raporModulleri, yerZamanSatirlari, type RaporBolumu, type RaporSecimi } from './rapor'
import { dolduranMetni, tutanakModuluMu } from './raporTuru'
import { veriTablolari } from './veriTablolari'

/** Önizlemede açılıp kapanan bölümler. Kimlikler rapor düzenininkinden ayrıdır: tür değişince öteki seçim bozulmaz. */
export const TUTANAK_BOLUMLERI = [
  { id: 'tut-yer', baslik: 'KAZANIN YERİ VE ZAMANI' }, { id: 'tut-yol', baslik: 'YOL, HAVA VE ÇEVRE DURUMU' }, { id: 'tut-araclar', baslik: 'ARAÇLAR' },
  { id: 'tut-suruculer', baslik: 'SÜRÜCÜLER' }, { id: 'tut-yolcular', baslik: 'YOLCULAR' }, { id: 'tut-yayalar', baslik: 'YAYALAR' }, { id: 'tut-olus', baslik: 'KAZANIN OLUŞU' },
] as const
type BolumId = (typeof TUTANAK_BOLUMLERI)[number]['id']

/** Kusur değerlendirmesi tutanağın işi değildir: bu alanlar tutanakta ne sorulur ne yazılır */
export const tutanakDisiAlan = (yol: string) => /kusur|sorumlulukKuran/i.test(yol)

interface Alan { path: string; section: string; label: string; kind: string; st02FactorId?: string | null }
const ALANLAR = (INPUT_FIELDS.grs1 as Alan[]).filter((f) => f.path && !['header', 'mirror', 'derived'].includes(f.kind) && !BIRLESEN_ALANLAR[f.path] && !tutanakDisiAlan(f.path))
const metin = (v: unknown) => {
  const s = v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim()
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? formatDateTR(s) || s : s
}
/** Seçime bağlı alan (ör. Virajlı yol), üst seçim gerektirmiyorsa Veri Girişi'nde kapalıdır; tutanağa da girmez */
function kapali(c: CaseData, f: Alan): boolean {
  const d = f.st02FactorId ? FACTOR_BY_ID.get(f.st02FactorId) : undefined
  if (!d?.kosul) return false
  const ust = (FACTOR_BY_ID.get(d.kosul.ebeveyn)?.valueSource as { path?: string } | undefined)?.path
  return !!ust && !kosulSecimEslesir(d, getPath(c, ust))
}
function satirlar(c: CaseData, bolum: string, i = 0, haric: string[] = []): [string, string][] {
  return ALANLAR.filter((f) => f.section === bolum && !haric.includes(f.path)).flatMap((f): [string, string][] => {
    const yol = f.path.replace('[]', `[${i}]`), v = aranmadiMi(c, yol) || kapali(c, f) ? '' : metin(getPath(c, yol))
    return v ? [[alanEtiketi(f.path, f.label), v]] : []
  })
}

/** Kişinin adının bulunduğu alan (Excel düzeninde kişi türüne göre farklı) */
const AD_ALANI: Record<string, string> = { suruculer: 'adi', yolcular: 'adSoyad', yayalar: 'adSoyad' }
const kisiler = (c: CaseData, kind: 'suruculer' | 'yolcular' | 'yayalar'): RaporBlok[] => c[kind].flatMap((k, i) => {
  const rows = satirlar(c, kind, i)
  const ad = metin((k as Record<string, unknown>)[AD_ALANI[kind]])
  return rows.length ? tablo(c, `${kind}-${i + 1}`, `${i + 1}. ${ENTITY_KINDS.find((e) => e.kind === kind)!.singular}${ad ? ` — ${ad}` : ''}`, rows) : []
})
const tablo = (c: CaseData, ad: string, baslik: string | null, rows: [string, string][]): RaporBlok[] => {
  const yer = `tutanak-${ad}`
  return [...(baslik ? [{ tur: 'altbaslik' as const, metin: baslik }] : []), { tur: 'tablo', satirlar: satirlariDuzelt(c, yer, rows), etiketSutunu: true, yer }]
}

const ICERIK: Record<BolumId, (c: CaseData) => RaporBlok[]> = {
  'tut-yer': (c) => tablo(c, 'yer', null, yerZamanSatirlari(c).map(([l, v]): [string, string] => [cumleDuzeni(l.replace(/^\s*\d+(\.\d+)+\s*[-.]?\s*/, '')), v])),
  'tut-yol': (c) => {
    const ek = veriTablolari(c).find((t) => t.yer === 'yol-donanimi')?.satirlar ?? []
    const rows = [...satirlar(c, 'yol-cevre'), ...ek]
    return rows.length ? tablo(c, 'yol', null, rows) : []
  },
  'tut-araclar': (c) => c.araclar.flatMap((_, i) => {
    const t = veriTablolari(c).find((x) => x.yer === `arac-${i + 1}`)
    const rows = [...(t?.satirlar ?? []), ...satirlar(c, 'araclar', i, ['araclar[].cinsi', 'araclar[].markaRenkTip'])]
    return rows.length ? tablo(c, `arac-${i + 1}`, t?.baslik ?? `${i + 1}. Araç`, rows) : []
  }),
  'tut-suruculer': (c) => kisiler(c, 'suruculer'), 'tut-yolcular': (c) => kisiler(c, 'yolcular'), 'tut-yayalar': (c) => kisiler(c, 'yayalar'),
  'tut-olus': (c) => { const t = veriTablolari(c).find((x) => x.yer === 'kaza-olusu'); return t ? tablo(c, 'olus', null, t.satirlar) : [] },
}

/** Başlıktaki kimlik tablosu */
const kimlik = (c: CaseData): [string, string][] => ([
  ['Tutanak no', metin(c.dosya.tutanakNo)], ['Suçun konusu', metin(c.dosya.suc).replace(/^\s*(\d+\.)+\s*/, '')], ['Tutanağı dolduran personel', metin(c.dosya.tutanakPersoneli)], ['Sicil no', metin(c.dosya.tutanakSicilNo)],
] as [string, string][]).filter(([, v]) => v)
export const tutanakBasligi = (c: CaseData): string[] => ['T.C.', metin(c.dosya.trafikBuro), metin(c.dosya.raporTuru)].filter(Boolean)
export const tutanakSayfaBasi = (c: CaseData) => `TUTANAK NO: ${metin(c.dosya.tutanakNo) || '……………'}`

/** "Aranmadı" yapılan alanların kayıtlı eski değeri tutanağın hiçbir yerinde (kişi başlığı, aracın sürücüsü…) yazılmaz */
function aranmayanlarsiz(c: CaseData): CaseData {
  if (!c.aranmadi?.length) return c
  const k = structuredClone(c)
  for (const yol of c.aranmadi) if (getPath(k, yol) !== undefined) setPath(k as unknown as Record<string, unknown>, yol, undefined)
  return k
}

/** Uzun tablo A4 sayfasını taşırmasın diye bölünür */
const TABLO_SATIRI = 18
const tablolariBol = (b: RaporBlok): RaporBlok[] => (b.tur !== 'tablo' || b.satirlar.length <= TABLO_SATIRI ? [b]
  : Array.from({ length: Math.ceil(b.satirlar.length / TABLO_SATIRI) }, (_, i) => ({ ...b, satirlar: b.satirlar.slice(i * TABLO_SATIRI, (i + 1) * TABLO_SATIRI) })))
const metinleriCevir = <T,>(x: T): T => (typeof x === 'string' ? dolduranMetni(x) : Array.isArray(x) ? x.map(metinleriCevir) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, metinleriCevir(v)])) : x) as T
/**
 * Verisi girilmiş hesap modülleri. Tutanağa yalnız önizlemede işaretlenirse yazılır (`bolumler[id] === true`): hesap sonucu resmî
 * tutanağa kendiliğinden girmez. Kaçınma ve kusur yoktur; sürücü yaşı / cinsiyeti / boyu modülünün metni mütalaa olduğundan yazılmaz.
 */
export function tutanakModulleri(c: CaseData, settings: Settings): { id: string; baslik: string; bloklar: RaporBlok[] }[] {
  const s = { ...settings, kavsak: { ...settings.kavsak, kusurAtfi: false } }
  return raporModulleri(settings).filter((m) => tutanakModuluMu(m.manifest.id) && m.manifest.id !== 'surucu-fizyo' && m.raporModeli && (m.rapordaMi?.(c, s) ?? true)).flatMap((m) => {
    const bloklar = metinleriCevir(m.raporModeli!(c, s)).filter((b) => b.tur !== 'baslik').flatMap(tablolariBol)
    // Verisi olmayan modül yalnız "girilmemiştir" açıklaması üretir; tablo yoktur
    return bloklar.some((b) => b.tur === 'tablo') ? [{ id: `tut-modul-${m.manifest.id}`, baslik: m.manifest.reportSections![0].title, bloklar }] : []
  })
}

/** Tutanağın bölüm planı: boş bölüm yazılmaz; "Kazanın oluşu" başlığı önizlemede elle yazılabilsin diye hep durur */
export function tutanakPlani(c: CaseData, settings: Settings, secim: RaporSecimi, uretim: Date): RaporBolumu[] {
  const out: RaporBolumu[] = [{ tur: 'tutanak-baslik', satirlar: tutanakBasligi(c) }]
  const k = kimlik(c), veri = aranmayanlarsiz(c)
  if (k.length) out.push({ tur: 'blok', bloklar: tablo(c, 'kimlik', null, k) })
  let no = 0
  for (const b of TUTANAK_BOLUMLERI) {
    if (!bolumDahil(secim.bolumler, b.id)) continue
    const bloklar = ICERIK[b.id](veri)
    if (!bloklar.length && b.id !== 'tut-olus') continue
    out.push({ tur: 'ana', id: b.id, baslik: `${++no}. ${b.baslik}` })
    if (bloklar.length) out.push({ tur: 'blok', bloklar })
  }
  for (const x of tutanakModulleri(veri, settings)) {
    if (secim.bolumler[x.id] !== true) continue
    out.push({ tur: 'ana', id: x.id, baslik: `${++no}. ${x.baslik.toLocaleUpperCase('tr-TR')}` }, { tur: 'blok', bloklar: x.bloklar })
  }
  const kroki = krokiBolumu(c, secim.bolumler, true)
  if (kroki.length) out.push({ tur: 'ana', id: KROKI_BOLUMU.id, baslik: `${++no}. ${KROKI_BOLUMU.baslik}` }, ...kroki)
  if (bolumDahil(secim.bolumler, ARANMADI_BOLUMU.id)) {
    const x = raporaGirenAranmadilar(c).filter((s) => !/^(taraflar|bilirkisi|gorevlendirme)\./.test(s.yol) && !tutanakDisiAlan(s.yol))
    if (x.length) out.push({ tur: 'aranmadi', satirlar: x })
  }
  if (bolumDahil(secim.bolumler, EKLER_BOLUMU.id)) {
    const ek = raporEkleri(c, [])
    if (ek.ogeler.length) out.push({ tur: 'ekler', ...ek })
  }
  out.push({ tur: 'blok', bloklar: [
    { tur: 'paragraf', metin: `Düzenleme tarihi: ${uretim.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Istanbul' })}`, hiza: 'sag' },
    { tur: 'tablo', satirlar: [[metin(c.dosya.tutanakPersoneli) || 'Tutanağı dolduran personel', 'İmza'], [`Tutanağı dolduran personel · Sicil no: ${metin(c.dosya.tutanakSicilNo) || '……'}`, '']] },
  ] })
  return ekYazilariBagla(out, c)
}

/** Tutanakta doldurulması beklenen alanlar (önizleme › Eksikler) */
export function tutanakEksikleri(c: CaseData): { id: string; level: 'hata' | 'uyari'; label: string; to: string }[] {
  const g = '/dosya/giris', v = '/dosya/veri#'
  return ([
    ['dosya.trafikBuro', 'hata', 'Trafik büro müdürlüğü', g], ['dosya.tutanakPersoneli', 'hata', 'Tutanağı dolduran personel', g], ['dosya.tutanakSicilNo', 'uyari', 'Personel sicil no', g], ['dosya.tutanakNo', 'uyari', 'Tutanak no', g],
    ['dosya.il', 'hata', 'İl', g], ['dosya.ilce', 'uyari', 'İlçe', g], ['kazaYeri.tarih', 'hata', 'Kaza tarihi', `${v}kazaYeri.tarih`], ['kazaYeri.saat', 'hata', 'Kaza saati', `${v}kazaYeri.saat`], ['kazaYeri.adres', 'uyari', 'Kaza adresi', `${v}kazaYeri.adres`],
    ...c.araclar.map((_, i) => [`araclar[${i}].plaka`, 'uyari', `Araç ${i + 1}: plaka`, `${v}araclar[${i}].plaka`]), ...c.suruculer.map((_, i) => [`suruculer[${i}].adi`, 'uyari', `Sürücü ${i + 1}: adı soyadı`, `${v}suruculer[${i}].adi`]),
  ] as [string, 'hata' | 'uyari', string, string][]).filter(([yol]) => !metin(getPath(c, yol)) && !aranmadiMi(c, yol)).map(([id, level, label, to]) => ({ id, level, label, to }))
}
