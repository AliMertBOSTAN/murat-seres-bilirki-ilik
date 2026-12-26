/**
 * Mahkeme rapor şablonu — "Davalar-beklediği-rapor-tipi" klasöründeki dört Word şablonu (Ceza Mahkemeleri, Hukuk – İdare/Vergi
 * Mahkemeleri, Cumhuriyet Başsavcılığı, İcra Müdürlüğü). Dördü de aynı yedi ana bölümü aynı sırayla ister; kapaktaki kurum satırı,
 * taraf başlıkları ve sayfa başındaki "ESAS NO / SORUŞTURMA NO" dosya türüne göre değişir.
 *
 * Seçim dosyada saklanır (caseData.rapor.sablon). 'mahkeme' değilse rapor eskisi gibi, kendi düzeniyle çıkar; geçmiş raporların
 * dondurulmuş kopyaları da bu yüzden değişmez. Bölüm / kart seçimleri iki düzende de aynıdır: raporPlani neyi rapora alıyorsa
 * burada yalnız ana bölümlere dağıtılır, hariç tutulan hiçbir şey geri gelmez.
 */
import { bicimi, ekBilirkisiBloklari, EK_BILIRKISI_BOLUMU, RAPOR_BASLIGI } from './ekBilirkisi'
import { PARTY_LABELS } from '@/content'
import { formatDateTR, formatTimeTR } from '@/engine/excel-compat'
import { groupTitle } from '@/engine/selectors'
import type { EvaluatedCard } from '@/engine/selectors'
import type { CaseData, DosyaTuru } from '@/model/case'
import type { RaporBlok } from '@/modules/types'
import type { Settings } from '@/store/settingsStore'
import { EKLER_BOLUMU, bolumDahil, krokiBolumu, raporEkleri, raporPlani, yerZamanSatirlari, type RaporBolumu, type RaporSecimi } from './rapor'
import { ekYazilariBagla, kartlariDuzelt, satirlariDuzelt } from './onizlemeDuzeni'
import { bicimle } from './yaziBicimi'
import { tutanakMi } from './raporTuru'
import { tutanakPlani } from './tutanak'
import { TESPIT_EDILEMEDI, YONTEM_BELIRSIZ, yontemleriOku } from './tespit'

export const ANA_BOLUMLER = [
  { id: 'mb-konu', baslik: 'İNCELEMENİN KONUSU, KAPSAM VE SINIRLARI' },
  { id: 'mb-sorular', baslik: 'BİLİRKİŞİNİN CEVAPLAMASI GEREKEN SORULAR' },
  { id: 'mb-maddi', baslik: 'BİLİRKİŞİDEN GÖZLEMLENMESİ VE İNCELENMESİ İSTENEN MADDİ UNSURLAR' },
  { id: 'mb-yontem', baslik: 'İNCELEME YÖNTEMİ, BİLİMSEL VE TEKNİK DAYANAKLAR' },
  { id: 'mb-analiz', baslik: 'ANALİZ, TESPİT VE DEĞERLENDİRME' },
  { id: 'sonuc', baslik: 'GEREKÇELİ SONUÇ' },
  { id: EKLER_BOLUMU.id, baslik: 'EKLER' },
] as const
export const ICINDEKILER_BOLUMU = { id: 'icindekiler', label: 'İçindekiler' }
/** Şablonda olmayan isteğe bağlı giriş yazısı (Açıklamalar metni): yalnız açıkça seçilirse girer */
export const GIRIS_YAZISI = { id: 'giris-yazisi', label: 'Giriş yazısı (Açıklamalar metni)' }
export const girisYazisiVar = (bolumler: Record<string, boolean>) => bolumler[GIRIS_YAZISI.id] === true

/** Bilirkişinin ana bölümlere yazdığı metinler (caseData.rapor.metinler) */
export const MAHKEME_METINLERI = [
  { id: 'kapsam', bolum: 1, label: 'Kapsam ve sınırlar', ipucu: 'İnceleme neleri kapsıyor, sınırları neler?' },
  { id: 'maddi', bolum: 3, label: 'Gözlem / keşif tespitleri', ipucu: 'Keşifte ya da dosya üzerinden gözlemlenen maddi durum' },
  { id: 'yontem', bolum: 4, label: 'Yöntem ve dayanaklar', ipucu: 'Kullanılan bilimsel yöntem, standart, kaynak ve teknik veriler' },
  { id: 'analiz', bolum: 5, label: 'Değerlendirme', ipucu: 'Teknik veriler ışığında analiz ve değerlendirme' },
  { id: 'sonuc', bolum: 6, label: 'Gerekçeli sonuç', ipucu: 'Soruları karşılayan nihai teknik sonuç. Tarafları ya da mercii yönlendiren ifadelerden ve hukuki yorumdan kaçının.' },
] as const
export type MahkemeMetni = (typeof MAHKEME_METINLERI)[number]['id']

export const RAPOR_DUZENI = { mahkeme: 'Mahkeme şablonu', serbest: 'Mahkemeden bağımsız' } as const
export const mahkemeSablonuMu = (c: Pick<CaseData, 'rapor' | 'dosya'>): boolean => c.rapor?.sablon === 'mahkeme' && !tutanakMi(c)

const metin = (v: unknown) => String(v ?? '').trim()
/** "../../...." gibi doldurulmamış tarih kalıbı boş sayılır */
const dolu = (v: unknown) => { const s = metin(v); return /[\p{L}\d]/u.test(s) ? s : '' }
const numarasiz = (t: string) => t.replace(/^\s*(?:\d+(?:[.–-]\d+)+\.?|\d+\.)\s*/, '').trim()
/** Satırları paragraf olan metin (önizlemede n. paragraf düzenlenince aynı bölünüş kullanılır) */
export const satirlar = (v: unknown): string[] => metin(v).split(/\n+/).map((p) => p.trim()).filter(Boolean)
const ozelMetin = (c: CaseData, id: MahkemeMetni): RaporBlok[] => satirlar(c.rapor?.metinler?.[id]).map((p, i) => ({ tur: 'paragraf', metin: bicimle(c, `metin|${id}|${i}`, p), yer: `metin|${id}|${i}` }))
const belirtilmemis = (yer: string): RaporBlok => ({ tur: 'paragraf', metin: 'Belirtilmemiştir.', italik: true, yer })

/** Kapaktaki kurum satırı: "ANKARA 1. AĞIR CEZA MAHKEMESİ"; Başsavcılıkta numara yoktur */
export function kurumSatiri(c: CaseData): string {
  const d = c.dosya
  const no = d.mahkemeNo && !/SAVCI/.test(metin(d.mahkemeAdi).toLocaleUpperCase('tr-TR')) ? `${d.mahkemeNo}.` : ''
  return [metin(d.mahkemeIli).toLocaleUpperCase('tr-TR'), no, metin(d.mahkemeAdi)].filter(Boolean).join(' ')
}
export const mahkemeRaporAdi = (c: CaseData) => (/UZMAN/.test(metin(c.dosya.raporTuru)) ? 'UZMAN GÖRÜŞÜ' : 'BİLİRKİŞİ RAPORU')
const dosyaNo = (c: CaseData) => metin(c.dosya.dosyaNo) || metin(c.taraflar.slot1)
/** Sayfa başı: "ESAS NO: 2025/216" / Başsavcılıkta "SORUŞTURMA NO: …" */
export const sayfaBasi = (c: CaseData) => `${c.dosya.dosyaTuru === 'savcilik' ? 'SORUŞTURMA NO' : 'ESAS NO'}: ${dosyaNo(c).replace(/\s*(ESAS|SORUŞTURMA|SOR\.?|E\.?)\s*$/i, '') || '…../……'}`

/** Kapak tablosu: şablondaki satırlar, sırasıyla; doldurulmayan satır boş kalır (şablonda her satır vardır) */
export function kapakSatirlari(c: CaseData): [string, string][] {
  const tur: DosyaTuru = c.dosya.dosyaTuru ?? 'ceza'
  const sets = (PARTY_LABELS as { sets: { id: string; labels: string[] }[] }).sets
  const L = (sets.find((s) => s.id === tur) ?? sets[0]).labels.map((l) => l.trim())
  const slot = (n: number) => [c.taraflar[`slot${n}`], ...((c.taraflar[`slot${n}_ek`] as unknown[] | undefined) ?? [])].map(dolu).filter(Boolean).join('\n')
  const tarih = (n: number) => { const s = slot(n); return formatDateTR(s) || s }
  const sure = slot(10)
  const gorev = [slot(8), tarih(9)].filter(Boolean)
  return [
    [L[0], dosyaNo(c)],
    ...(tur === 'ceza' ? [[`${L[1]}${L[2]}`, [slot(2), slot(3)].filter(Boolean).join('\n')], [L[3], slot(4)]] : [[L[1], slot(2)], [L[2], slot(3)], [L[3], slot(4)]]) as [string, string][],
    [L[4], slot(5)], [L[5], slot(6)], [L[6], tarih(7)],
    ['GÖREVLENDİRME TARİHİ', gorev.length === 2 ? `${gorev[1]} (${gorev[0]})` : gorev[0] ?? ''],
    ['VERİLEN SÜRE', /^\d+$/.test(sure) ? `${sure} GÜN` : sure],
    ['KEŞİF TARİHİ', tarih(11)], ['RAPOR TARİHİ', tarih(12)],
    ['Bilirkişi Adı Soyadı', metin(c.bilirkisi.ad)], ['Uzmanlık Alanı', metin(c.bilirkisi.uzmanlik)], ['Bilirkişi Sicil No', metin(c.bilirkisi.sicilNo)],
  ]
}

/** Kazanın yeri ve zamanı satırları, uygulamanın "1.1-" numaraları olmadan */
export const mahkemeYerZaman = (c: CaseData) => yerZamanSatirlari(c).map(([l, v]): [string, string] => [l.replace(/^\s*\d+(\.\d+)+\s*[-.]?\s*/, ''), v])

/** Yöneltilen sorular: her satır bir soru; kullanıcının yazdığı numara atılıp yeniden numaralanır */
export const soruListesi = (c: CaseData): string[] => metin(c.gorevlendirme.sorular).split(/\n+/).map((s) => s.replace(/^\s*(\d+\s*[.)-]|[-•*])\s*/, '').trim()).filter(Boolean)

function konuBloklari(c: CaseData, aranmadi: Extract<RaporBolumu, { tur: 'aranmadi' }> | undefined): RaporBlok[] {
  const yer = [c.dosya.il, c.dosya.ilce, c.dosya.mahalle].map(metin).filter(Boolean).join(' / ')
  const rows = ([
    ['İnceleme konusu', c.gorevlendirme.konu], ['Suçun / davanın konusu', numarasiz(metin(c.dosya.suc))], ['İnceleme türü', c.gorevlendirme.incelemeTuru],
    ['Görevlendirme dayanağı', c.gorevlendirme.dayanak], ['İncelenen olay', [[formatDateTR(c.kazaYeri.tarih), formatTimeTR(c.kazaYeri.saat)].filter(Boolean).join(' '), yer].filter(Boolean).join(' — ')],
  ] as [string, unknown][]).map(([l, v]): [string, string] => [l, metin(v)]).filter(([, v]) => v)
  const out: RaporBlok[] = [...(rows.length ? [{ tur: 'tablo' as const, satirlar: satirlariDuzelt(c, 'konu', rows), etiketSutunu: true, yer: 'konu' }] : []), ...ozelMetin(c, 'kapsam')]
  if (aranmadi) out.push({ tur: 'altbaslik', metin: 'İncelemenin sınırları' }, { tur: 'paragraf', metin: 'Aşağıdaki hususlar dosya kapsamında araştırılamamış, tespit veya belirlenememiş ya da inceleme konusu dışında kalmıştır:' }, ...aranmadi.satirlar.map((s, i): RaporBlok => ({ tur: 'paragraf', metin: `${i + 1}. ${s.cumle}` })))
  return out.length ? out : [belirtilmemis('metin|kapsam|0')]
}

function yontemBloklari(c: CaseData, kartlar: EvaluatedCard[], analiz: RaporBolumu[]): RaporBlok[] {
  const out = ozelMetin(c, 'yontem')
  const yontemler = [...new Set(kartlar.flatMap((k) => yontemleriOku(k.entry?.tespit?.yontemler)))].filter((y) => y !== TESPIT_EDILEMEDI && y !== YONTEM_BELIRSIZ)
  const rows: [string, string][] = []
  if (yontemler.length) rows.push(['Tespitlerin dayandığı kaynaklar', yontemler.join(', ')])
  const moduller = analiz.flatMap((b) => (b.tur === 'modul' ? [b.baslik] : []))
  if (moduller.length) rows.push(['Uygulanan teknik analizler', moduller.join(', ')])
  const normatif = analiz.flatMap((b) => (b.tur === 'normatif' ? [b.kapsam === 'dosya' ? 'Yol ve çevre' : `${b.ek?.singular ?? ''} ${b.idx! + 1}`] : []))
  if (normatif.length) rows.push(['Normatif kural değerlendirmesi', normatif.join(', ')])
  if (rows.length) out.push({ tur: 'tablo', satirlar: satirlariDuzelt(c, 'yontem', rows), etiketSutunu: true, yer: 'yontem' })
  return out.length ? out : [belirtilmemis('metin|yontem|0')]
}

/** Gerekçeli sonuç: bilirkişinin metni + rapora alınan kartlardan ETKEN / İNCELENMELİ olanlar + tarih ve imza */
function sonucBloklari(c: CaseData, kartlar: EvaluatedCard[], tarih: string): RaporBlok[] {
  const rows = kartlar.filter((k) => k.result.durumDefined && (k.result.durum === 'ETKEN' || k.result.durum === 'İNCELENMELİ'))
    .map((k) => [`${k.def.title}${k.entityIndex !== null ? ` (#${k.entityIndex + 1})` : ''}`, k.result.durum, metin(k.entry?.muteala)])
  const out = ozelMetin(c, 'sonuc')
  if (rows.length) out.push({ tur: 'paragraf', metin: 'İncelemede etken olduğu veya ayrıca incelenmesi gerektiği tespit edilen hususlar:' }, { tur: 'tablo', basliklar: ['Husus', 'Durum', 'Mütalaa'], satirlar: rows })
  if (!out.length) out.push(belirtilmemis('metin|sonuc|0'))
  return [...out, { tur: 'paragraf', metin: tarih, hiza: 'sag' },
    { tur: 'tablo', satirlar: [[metin(c.bilirkisi.ad) || 'Bilirkişi Adı Soyadı', 'İmza'], [[metin(c.bilirkisi.uzmanlik), `Bilirkişi Sicil No: ${metin(c.bilirkisi.sicilNo) || '……'}`].filter(Boolean).join('\n'), '']] }]
}

/** Raporun bölüm planı, dosyada seçili düzene göre (önizleme / PDF, DOCX ve UYAP aynı planı kullanır). */
export function sablonluRaporPlani(c: CaseData, settings: Settings, all: Map<string, EvaluatedCard>, secim: RaporSecimi, uretim = new Date()): RaporBolumu[] {
  if (tutanakMi(c)) return tutanakPlani(c, settings, secim, uretim)
  const plan = kartlariDuzelt(raporPlani(c, settings, all, secim), c, settings)
  const dahil = (id: string) => bolumDahil(secim.bolumler, id)
  const ekb = dahil(EK_BILIRKISI_BOLUMU.id) ? ekBilirkisiBloklari(c, all) : []
  const ekBilirkisi: RaporBolumu[] = ekb.length ? [{ tur: 'ek-bilirkisi', baslik: RAPOR_BASLIGI[bicimi(c)], bloklar: ekb }] : []
  if (!mahkemeSablonuMu(c)) {
    // Eklerden ve imzalı sonuçtan önce
    const son = plan.findIndex((b) => b.tur === 'kroki' || b.tur === 'ekler' || b.tur === 'sonuc')
    return ekYazilariBagla(ekBilirkisi.length ? [...plan.slice(0, son < 0 ? undefined : son), ...ekBilirkisi, ...(son < 0 ? [] : plan.slice(son))] : plan, c)
  }
  // Şablonda: ihtiyaç bildirimi değerlendirmenin (5) sonunda, imzalı heyet tablosu sonucun (6) sonunda
  const heyet = bicimi(c) === 'heyet'
  // Başlıklardaki uygulama numaraları (2.1, 3.4 …) şablonun 1–7 numaralarıyla karışmasın
  const kartAd = (k: EvaluatedCard): EvaluatedCard => ({ ...k, def: { ...k.def, title: numarasiz(k.def.title) } })
  const grupAd = (g: string) => numarasiz(groupTitle(settings, g))
  const maddi: RaporBolumu[] = [], analiz: RaporBolumu[] = []
  for (const b of plan) {
    if (b.tur === 'yer-zaman') maddi.push({ ...b, baslik: 'Kazanın Yeri ve Zamanı' })
    else if (b.tur === 'veri') maddi.push(b)
    else if (b.tur === 'kartlar') maddi.push({ ...b, list: b.list.map(kartAd), baslik: `${grupAd(b.g)}${b.idx !== null ? ` — ${b.ek?.singular ?? ''} ${b.idx + 1}` : ''}` })
    else if (b.tur === 'normatif') analiz.push({ ...b, baslik: b.kapsam === 'dosya' ? 'Yol ve çevre normatif kuralları' : `${b.ek?.singular ?? ''} ${b.idx! + 1} — Normatif kurallar` })
    else if (b.tur === 'modul') analiz.push({ ...b, baslik: numarasiz(b.baslik) })
  }
  const maddiVar = dahil('mb-maddi')
  const kartlar = maddiVar ? maddi.flatMap((b) => (b.tur === 'kartlar' ? b.list : [])) : []
  const analizIci = dahil('mb-analiz') ? analiz : []
  const aranmadi = plan.find((b): b is Extract<RaporBolumu, { tur: 'aranmadi' }> => b.tur === 'aranmadi')
  const raporTarihi = kapakSatirlari(c).find(([l]) => l === 'RAPOR TARİHİ')![1] || formatDateTR(uretim)
  const blok = (bloklar: RaporBlok[]): RaporBolumu[] => (bloklar.length ? [{ tur: 'blok', bloklar }] : [])
  const icerik: Record<(typeof ANA_BOLUMLER)[number]['id'], () => RaporBolumu[]> = {
    'mb-konu': () => blok(konuBloklari(c, aranmadi)),
    'mb-sorular': () => { const s = soruListesi(c); return blok(s.length ? s.map((x, i) => ({ tur: 'paragraf', metin: `${i + 1}. ${bicimle(c, `soru|${i}`, x)}`, yer: `soru|${i}` })) : [belirtilmemis('soru|0')]) },
    'mb-maddi': () => { const m = ozelMetin(c, 'maddi'); return [...blok(m.length || maddi.length ? m : [belirtilmemis('metin|maddi|0')]), ...maddi] },
    'mb-yontem': () => blok(yontemBloklari(c, kartlar, analizIci)),
    'mb-analiz': () => { const m = ozelMetin(c, 'analiz'); return [...blok(m.length || analiz.length || (ekBilirkisi.length && !heyet) ? m : [belirtilmemis('metin|analiz|0')]), ...analiz, ...(heyet ? [] : ekBilirkisi)] },
    sonuc: () => [...blok(sonucBloklari(c, kartlar, raporTarihi)), ...(heyet ? ekBilirkisi : [])],
    ekler: () => { const ek = raporEkleri(c, kartlar), kroki = krokiBolumu(c, secim.bolumler); return ek.ogeler.length || kroki.length ? [...kroki, ...(ek.ogeler.length ? [{ tur: 'ekler' as const, ...ek }] : [])] : blok([{ tur: 'paragraf', metin: 'Rapora eklenen belge bulunmamaktadır.' }]) },
  }
  const ana = ANA_BOLUMLER.filter((b) => dahil(b.id)).map((b, i) => ({ id: b.id, baslik: `${i + 1}. ${b.baslik}` }))
  const out: RaporBolumu[] = []
  if (dahil('kapak') || dahil('taraflar')) out.push({ tur: 'mahkeme-kapak', kapak: dahil('kapak'), satirlar: dahil('taraflar') ? satirlariDuzelt(c, 'kapak', kapakSatirlari(c)) : [] })
  if (dahil(ICINDEKILER_BOLUMU.id) && ana.length) out.push({ tur: 'icindekiler', basliklar: ana })
  if (girisYazisiVar(secim.bolumler)) out.push({ tur: 'aciklamalar' })
  for (const b of ana) out.push({ tur: 'ana', ...b }, ...icerik[b.id]())
  return ekYazilariBagla(out, c)
}
