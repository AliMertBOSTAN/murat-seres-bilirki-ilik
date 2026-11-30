/**
 * SERES veri şablonu (.xlsx): bir Dosyanın tamamını (Giriş + Veri Girişi alanları, araç/sürücü/yaya/yolcu, tüm etken
 * kartları, normatif kurallar) tek bir Excel çalışma kitabında taşır. Uygulama bu biçimi dışa aktarır ve içe aktarır.
 *
 * Sayfalar (sütunlar başlık adına göre okunur; sıra değişebilir):
 *   Bilgi           A1 = "SERES VERİ ŞABLONU" (tanıma işareti), sürüm, içerik sürümü, kullanım notları
 *   Dosya           Alan Kodu | Bölüm | Alan | Değer | Liste
 *   Araçlar, Sürücüler, Yayalar, Yolcular
 *                   Alan Kodu | Alan | Liste | 1 | 2 | 3 … (her sütun bir varlık)
 *   Kartlar         Kart Kimliği | Bölüm | No | Başlık | Varlık No | Şablon | Değer / Sınıf | Nedensellik Derecesi |
 *                   İnceleme Durumu | Somut Tespitler | Tedbirler | Delil Kodları | Mütalaa | Sorumlu | Hâkim / Savcı Tespiti |
 *                   Tespit Yöntemleri | Tespit Delil Kodu | Tespit Doğrulama
 *   Normatif        Kapsam | Varlık No | Liste Kimliği | Liste | Madde Anahtarı | Madde | Cevap | Seviye
 *   Normatif Ayar   Kapsam | Varlık No | Liste Kimliği | Liste | Kusur Değeri | Hız | Sorumlu Kurum | Mütalaa
 *   İzler           Kayıt Kimliği | Kayıt No | İz Türü | İzin sahibi | … (İz Analizi modülü; satır başına bir iz, uygulanmayan hücre "—")
 *   Listeler        her sütun bir seçenek listesi (başlık = Dosya/varlık sayfalarındaki "Liste" değeri)
 * Çoklu değerler " ; " ile ayrılır. Boş hücre "girilmedi" demektir.
 */
import { CONTENT_VERSION, INPUT_FIELDS, listItems } from '@/content'
import { getPath, setPath } from '@/engine/path'
import { mrtOzetiniGuncelle, mrtSablonAlanlari } from '@/lib/markaRenkTip'
import { kosulSecimEslesir } from '@/engine/selectors'
import { GFH_SABLON_ALANLARI } from '@/modules/gorus-fren-hiz/alanlar'
import { AYNA_SABLON_ALANLARI } from '@/modules/ayna/alanlar'
import { SABLON_KOL_SAYISI, kavsakDosyaSablonAlanlari, kavsakVarlikSablonAlanlari } from '@/modules/kavsak/alanlar'
import { IZ_MODUL_ID, IZ_TURLERI, IZ_VARSAYILAN } from '@/modules/iz-analizi/ayar'
import { IZ_ALANLARI, alanUygun, hucreOku, hucreYaz, secenekler, turOku } from '@/modules/iz-analizi/alanlar'
import { izVerisi, type IzKaydi } from '@/modules/iz-analizi/compute'
import { IR_ALANLARI, IR_KISA, IR_SAYI_YOLLARI } from '@/modules/istatistik-risk/alanlar'
import { ETKILI_NOTU, isaretlenebilir, kodluEtiket, sablonYolu } from '@/engine/etkili'
import { newCase, normalizeCase, type CaseData, type EntityKind } from '@/model/case'
import type { FactorDef, FactorEntry } from '@/engine/types'
import { effectiveListeler, normalizeVeri, type NormatifKapsam, type NormatifVeri, type NormatifListe } from '@/engine/normatif'

export const SABLON_ISARETI = 'SERES VERİ ŞABLONU'
export const SABLON_SURUM = 1
const AYIRAC = ' ; '

type Field = { path: string; kind: string; section: string; label: string; listId: string | null; options: string[] | null; st02FactorId: string | null }
const FIELDS = (INPUT_FIELDS as unknown as { grs1: Field[]; giris: { path: string; label: string; listId: string | null }[] })
export const VARLIK_SAYFALARI: { kind: EntityKind; factorKind: 'arac' | 'surucu' | 'yaya' | 'yolcu'; sayfa: string }[] = [
  { kind: 'araclar', factorKind: 'arac', sayfa: 'Araçlar' }, { kind: 'suruculer', factorKind: 'surucu', sayfa: 'Sürücüler' },
  { kind: 'yayalar', factorKind: 'yaya', sayfa: 'Yayalar' }, { kind: 'yolcular', factorKind: 'yolcu', sayfa: 'Yolcular' },
]
const KAPSAM_ADI: Record<NormatifKapsam, string> = { surucu: 'Sürücü', yaya: 'Yaya', yolcu: 'Yolcu', dosya: 'Yol ve çevre' }
const KAPSAM_KOD = Object.fromEntries(Object.entries(KAPSAM_ADI).map(([k, v]) => [v.toLocaleLowerCase('tr-TR'), k])) as Record<string, NormatifKapsam>
const KAPSAM_VARLIK: Record<NormatifKapsam, EntityKind | null> = { surucu: 'suruculer', yaya: 'yayalar', yolcu: 'yolcular', dosya: null }

/** Dosya sayfasındaki tekil alanlar: Giriş + Veri Girişi tekil alanları + şablonun ek alanları (tekilleştirilmiş). */
export function dosyaAlanlari(kolSayisi = SABLON_KOL_SAYISI): { path: string; bolum: string; label: string; listKey: string | null; options: string[] }[] {
  const seen = new Set<string>()
  const out: ReturnType<typeof dosyaAlanlari> = []
  const add = (path: string, bolum: string, label: string, listId: string | null, options: string[] | null) => {
    if (!path || seen.has(path)) return
    seen.add(path)
    const opts = options?.length ? options : listItems(listId ?? undefined)
    out.push({ path, bolum, label, listKey: opts.length ? (listId ?? `alan:${path}`) : null, options: opts })
  }
  add('title', 'Dosya', 'Dosya başlığı', null, null)
  for (const g of FIELDS.giris) add(g.path, 'Giriş', g.label, g.listId, g.path === 'dosya.dosyaTuru' ? ['ceza', 'hukuk', 'savcilik', 'icra'] : null)
  for (const f of FIELDS.grs1) if (f.kind === 'scalar') {
    add(f.path, f.section, f.label, f.listId, f.options)
    // yapısal adres parçaları (1.7 Adres bunlardan oluşur) ve konum Veri Girişi'nde 1.7 Adres'in yanında
    if (f.path === 'kazaYeri.adres') { add('kazaYeri.caddeSokak', 'yer-zaman', '1.7 Adres — CADDE / SOKAK / YOL', null, null); add('kazaYeri.noKmMevki', 'yer-zaman', '1.7 Adres — NO / KM / MEVKİ', null, null); add('kazaYeri.konum.lat', 'yer-zaman', '1.7a-KONUM — ENLEM (°)', null, null); add('kazaYeri.konum.lon', 'yer-zaman', '1.7a-KONUM — BOYLAM (°)', null, null) }
  }
  add('kazaYeri.azamiHiz', 'yer-zaman', 'Kaza yeri azami hızı (km/s)', null, null)
  add('kazaYeri.azamiHizOnerisi', 'yer-zaman', 'Kaza yeri azami hız önerisi (km/s)', null, null)
  add('kazaYeri.konum.lat', 'yer-zaman', 'Konum — enlem', null, null)
  add('kazaYeri.konum.lon', 'yer-zaman', 'Konum — boylam', null, null)
  // Kavşak Analizi: kollar (en az SABLON_KOL_SAYISI satır), kontrol, sinyal, inceleme kayıtları
  for (const f of kavsakDosyaSablonAlanlari(kolSayisi)) add(f.path, 'yol-cevre', f.label, f.listId, f.options)
  // İstatistik ve Risk modülü: KGM kesimi (1. Kazanın Yeri sayfası) ve kesim kaza verisi
  add('istatistik.yolKesimNo', 'yer-zaman', `${IR_KISA} · KGM yol / kesim no (ör. 400-19.1)`, null, null)
  for (const a of IR_ALANLARI) add(a.path, 'yer-zaman', `${IR_KISA} · ${a.label}`, null, a.secenekler ?? null)
  return out
}

export function varlikAlanlari(kind: EntityKind): { path: string; label: string; listKey: string | null; options: string[] }[] {
  const fk = VARLIK_SAYFALARI.find((v) => v.kind === kind)!.factorKind
  const temel = FIELDS.grs1.filter((f) => f.kind === fk).flatMap((f) => {
    // 5.3 Marka – Renk – Tip: özet satırı serbest metin; ayrıntı (kayıt alanları + renk / tip seçimi) hemen altında
    if (f.path === 'araclar[].markaRenkTip') return [{ path: f.path, label: `${f.label} (ÖZET — aşağıdaki alanlardan oluşur)`, listKey: null, options: [] as string[] },
      ...mrtSablonAlanlari().map((a) => ({ path: a.path, label: a.label, listKey: a.options.length ? `alan:${a.path}` : null, options: a.options }))]
    const opts = f.options?.length ? f.options : listItems(f.listId ?? undefined)
    return [{ path: f.path, label: f.label, listKey: opts.length ? (f.listId ?? `alan:${f.path}`) : null, options: opts }]
  })
  // Görüş – Fren izi – Hız modülü (ölçüm girdileri + detay inceleme kayıtları)
  const modul = kind === 'suruculer' ? GFH_SABLON_ALANLARI.map((f) => ({ path: f.path, label: f.label, listKey: f.options ? `alan:${f.path}` : null, options: f.options ?? [] }))
    // Güneş Etkenliği: aracın seyir yönü ve hızı
    : kind === 'araclar' ? ([{ path: 'araclar[].seyirYonu', label: 'Güneş Etkenliği · Seyir yönü (°; 0 = K, 90 = D)', listKey: null, options: [] }, { path: 'araclar[].hiz', label: 'Güneş Etkenliği · Aracın hızı (km/sa)', listKey: null, options: [] }] as { path: string; label: string; listKey: string | null; options: string[] }[]).filter((f) => !temel.some((t) => t.path === f.path))
      // Ayna Görüş Analizi: geometri, ayna envanteri, hedef / manevra / konum
      .concat(AYNA_SABLON_ALANLARI.map((f) => ({ path: f.path, label: f.label, listKey: f.options ? `alan:${f.path}` : null, options: f.options ?? [] })))
    : []
  // Kavşak Analizi: araç ve yaya alt alanları
  const kavsak = kind === 'araclar' || kind === 'yayalar' ? kavsakVarlikSablonAlanlari(kind).map((f) => ({ path: f.path, label: f.label, listKey: f.options ? (f.listId ?? `alan:${f.path}`) : null, options: f.options ?? [] })) : []
  return [...temel, ...modul, ...kavsak]
}

/** Sayılar Excel'e sayı olarak yazılır (Türkçe Excel'de 0,6 görünür ve hesaplanabilir); diğerleri metin. */
const hucre = (v: unknown): string | number => (typeof v === 'number' && Number.isFinite(v) ? v : str(v))
const str = (v: unknown) => (v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))
const split = (v: unknown) => str(v).split(/\s*;\s*/).map((x) => x.trim()).filter(Boolean)

/** Seçime bağlı kartın açılma koşulu (bilgi amaçlı; içe aktarmada okunmaz). */
function kosulMetni(d: FactorDef, defs: FactorDef[]): string {
  if (!d.kosul) return ''
  const ust = defs.find((x) => x.id === d.kosul!.ebeveyn)
  return `${ust ? `${ust.displayCode} ${ust.title.replace(/^\s*[\d.]+\s*/, '')}` : d.kosul.ebeveyn}: ${[...d.kosul.siniflar, ...(d.kosul.hepsi ?? [])].join(' / ')} seçilince`
}

export const UYGULANMAZ = '—'
export const IZ_SUTUN_TUR = 'İz Türü'
/** İzler sayfası sütun başlığı (birimli) */
export const izSutunu = (a: (typeof IZ_ALANLARI)[number]) => `${a.label}${a.birim ? ` (${a.birim})` : ''}`
/** "Liste" sütununda: alan seçenek listesine bağlı değil (serbest metin). */
const SERBEST = 'serbest metin'

/** Kart sayfalarının satırları: etkin kartlar × varlıklar (boş satırlar da yer alır, doldurulsun diye).
 *  ST-02 ve v1 kartları ayrı sayfalardadır; her sayfada yalnız o şablona ait sütunlar bulunur. */
export function kartSatirlari(c: CaseData, defs: FactorDef[]): { st02: (string | number)[][]; v1: (string | number)[][] } {
  const out = { st02: [] as (string | number)[][], v1: [] as (string | number)[][] }
  for (const d of defs) {
    const kind = d.perEntity ? VARLIK_SAYFALARI.find((v) => v.factorKind === d.perEntity)!.kind : null
    const n = kind ? Math.max(1, c[kind]?.length ?? 0) : 1
    for (let i = 0; i < n; i++) {
      const e = c.factorEntries.find((x) => x.factorId === d.id && (x.entityIndex ?? 0) === (kind ? i : 0))
      const vs = d.valueSource as { kind: string; path?: string }
      const girdi = vs.kind === 'input' && vs.path ? str(getPath(c, vs.path.replace('[]', `[${i}]`))) : ''
      const ortak = [d.id, d.group, str(d.displayCode) || 'numarasız', d.title, kind ? i + 1 : UYGULANMAZ]
      if (d.template === 'st02') {
        const st = e?.st02
        out.st02.push([...ortak, kosulMetni(d, defs) || 'Her zaman', str(st?.sinif ?? '') || girdi, str(st?.derece ?? ''), str(st?.incelemeDurumu ?? ''),
          (st?.somutTespitler ?? (st?.somutTespit ? [st.somutTespit] : [])).join(AYIRAC), (st?.tedbirler ?? (st?.tedbir ? [st.tedbir] : [])).join(AYIRAC),
          (st?.delilKodlari ?? []).join(AYIRAC), str(e?.muteala ?? ''), str(e?.sorumlu ?? ''), str(e?.hakimSavciTespit ?? '')])
      } else {
        out.v1.push([...ortak, str(e?.selectedValue ?? '') || girdi, str(e?.incelemeDurumu ?? ''), str(e?.muteala ?? ''), str(e?.sorumlu ?? ''), str(e?.hakimSavciTespit ?? ''),
          (e?.tespit?.yontemler ?? []).join(AYIRAC), str(e?.tespit?.delilKodu ?? ''), str(e?.tespit?.dogrulama ?? '')])
      }
    }
  }
  return out
}
const KART_ORTAK = ['Kart Kimliği', 'Bölüm', 'No', 'Başlık', 'Varlık No']
export const KART_ST02_BASLIK = [...KART_ORTAK, 'Açılma Koşulu', 'Değer / Sınıf', 'Nedensellik Derecesi', 'İnceleme Durumu', 'Somut Tespitler', 'Tedbirler', 'Delil Kodları', 'Mütalaa', 'Sorumlu', 'Hâkim / Savcı Tespiti']
export const KART_V1_BASLIK = [...KART_ORTAK, 'Değer / Sınıf', 'İnceleme Durumu', 'Mütalaa', 'Sorumlu', 'Hâkim / Savcı Tespiti', 'Tespit Yöntemleri', 'Tespit Delil Kodu', 'Tespit Doğrulama']

/** Çalışma kitabının sayfaları (dizi dizisi). Dışa aktarma ve örnek dosya üretimi bunu kullanır. */
export function caseToSheets(c: CaseData, defs: FactorDef[], normatifOverrides?: Record<string, unknown>): Record<string, (string | number)[][]> {
  const listeler = new Map<string, string[]>()
  const reg = (key: string | null, opts: string[]) => { if (key && opts.length && !listeler.has(key)) listeler.set(key, opts) }
  const sheets: Record<string, (string | number)[][]> = {}
  sheets['Bilgi'] = [[SABLON_ISARETI], ['Şablon sürümü', SABLON_SURUM], ['İçerik sürümü', CONTENT_VERSION], ['Dosya', c.title], ['Oluşturma', new Date().toLocaleString('tr-TR')], [],
    ['Kullanım'], ['Bu dosya SERESLER Bilirkişilik sistemine "Excel\'den içe aktar" ile yüklenir; mevcut Dosya yerine yeni bir Dosya oluşturur.'],
    ['Değerler "Değer" ve varlık numarası (1, 2, 3 …) sütunlarına yazılır. Listeli alanlarda geçerli seçenekler "Listeler" sayfasındadır.'],
    ['Birden çok değer (somut tespitler, tedbirler, delil kodları, tespit yöntemleri) " ; " ile ayrılır.'],
    ['Kartlar iki sayfadadır: "Kartlar ST-02" (yeni şablon) ve "Kartlar v1" (eski şablon); her sayfada yalnız o şablona ait sütunlar vardır.'],
    ['ST-02: "Değer / Sınıf" Veri Girişi alanındaki sınıfla başlar, burada değiştirilirse kartta geçerli olur; "Nedensellik Derecesi" durumu belirler.'],
    ['v1: Veri Girişi alanına bağlı kartlarda "Değer / Sınıf" bilgi amaçlıdır (değer Veri Girişi\'nden okunur); kart üstü seçimli kartlarda geçerlidir.'],
    ['Etkili Maddeler: veri girişini yapan kişinin kazada etkili olabileceğini düşündüğü maddeler (Alan Kodu = Dosya / varlık sayfalarındaki kod; varlık alanlarında Varlık No). İlgili kartta uyarı gösterilir.'],
    ['"—" o satırda uygulanmayan hücredir (ör. dosya düzeyindeki kartta Varlık No, Evet/Hayır listelerinde Seviye); içe aktarmada boş sayılır.'],
    ['Seçime bağlı kartlar ("Açılma Koşulu" dolu olanlar, ör. 2.23.3 Düz Yol) yalnız üst kartta ilgili seçim yapılınca rapora girer (2.23.1 Karakteristik yol yapısı: Düz yol / Eğimli yol / Viraj …).'],
    ['Normatif: bir sürücüye birden çok liste verilebilir; Cevap = Evet / Hayır / Belirsiz / Aranmadı; ölçekli listelerde Seviye 1 (Çok iyi) … 5 (Çok kötü).']]
  const kolSayisi = ((c.modules?.kavsak as { kollar?: unknown[] } | undefined)?.kollar ?? []).length
  sheets['Dosya'] = [['Alan Kodu', 'Bölüm', 'Alan', 'Değer', 'Liste'], ...dosyaAlanlari(kolSayisi).map((f) => { reg(f.listKey, f.options); return [f.path, f.bolum, f.label, hucre(getPath(c, f.path)), f.listKey ?? SERBEST] })]
  for (const v of VARLIK_SAYFALARI) {
    const n = Math.max(3, c[v.kind]?.length ?? 0)
    sheets[v.sayfa] = [['Alan Kodu', 'Alan', 'Liste', ...Array.from({ length: n }, (_, i) => i + 1)],
      ...varlikAlanlari(v.kind).map((f) => { reg(f.listKey, f.options); return [f.path, f.label, f.listKey ?? SERBEST, ...Array.from({ length: n }, (_, i) => hucre(getPath(c, f.path.replace('[]', `[${i}]`))))] })]
  }
  const kartlar = kartSatirlari(c, defs)
  sheets['Kartlar ST-02'] = [KART_ST02_BASLIK, ...kartlar.st02]
  sheets['Kartlar v1'] = [KART_V1_BASLIK, ...kartlar.v1]
  const nRows: (string | number)[][] = [['Kapsam', 'Varlık No', 'Liste Kimliği', 'Liste', 'Madde Anahtarı', 'Madde', 'Cevap', 'Seviye']]
  const aRows: (string | number)[][] = [['Kapsam', 'Varlık No', 'Liste Kimliği', 'Liste', 'Kusur Değeri', 'Hız', 'Sorumlu Kurum', 'Mütalaa']]
  const lists = effectiveListeler(normatifOverrides as never)
  const veriler: { kapsam: NormatifKapsam; no: number | ''; v: NormatifVeri }[] = [{ kapsam: 'dosya', no: '', v: normalizeVeri('dosya', c.normatif) }]
  for (const k of ['surucu', 'yaya', 'yolcu'] as NormatifKapsam[]) (c[KAPSAM_VARLIK[k]!] ?? []).forEach((ent, i) => veriler.push({ kapsam: k, no: i + 1, v: normalizeVeri(k, (ent as Record<string, unknown>).normatif) }))
  for (const { kapsam, no, v } of veriler) {
    for (const id of v.listeler ?? Object.keys(v.kayit ?? {})) {
      const l = lists.find((x) => x.id === id); const k = v.kayit?.[id] ?? {}
      if (!l) continue
      const noH = no === '' ? UYGULANMAZ : no
      aRows.push([KAPSAM_ADI[kapsam], noH, l.id, l.ad, l.kd ? (k.kd ?? '') : UYGULANMAZ, l.bant.tur === 'hiz' ? (k.hiz ?? '') : UYGULANMAZ, l.sorumluKurum ? (k.sorumluKurum ?? '') : UYGULANMAZ, k.mutalaa ?? ''])
      for (const m of l.maddeler) if (!m.baslik) nRows.push([KAPSAM_ADI[kapsam], noH, l.id, l.ad, m.key, m.metin, (k.cevaplar ?? {})[m.key] ?? '', l.tur === 'olcekli' ? ((k.seviyeler ?? {})[m.key] ?? '') : UYGULANMAZ])
    }
  }
  sheets['Normatif'] = nRows
  sheets['Normatif Ayar'] = aRows
  // Veri girişinde "etkili olabilir" işaretlenen maddeler
  sheets['Etkili Maddeler'] = [['Alan Kodu', 'Varlık No', 'Madde', 'Açıklama'], ...(c.etkili ?? []).map((p) => {
    const m = /\[(\d+)\]/.exec(p)
    return [sablonYolu(p), m ? Number(m[1]) + 1 : UYGULANMAZ, kodluEtiket(p), ETKILI_NOTU]
  })]
  // İz Analizi: satır başına bir iz kaydı
  const izAyar = IZ_VARSAYILAN
  reg(`iz:${IZ_SUTUN_TUR}`, IZ_TURLERI.map((t) => izAyar.etiketler.turler[t]))
  for (const a of IZ_ALANLARI) if (a.tip === 'secim') reg(`iz:${izSutunu(a)}`, secenekler(a, izAyar).map(([, l]) => l))
  sheets['İzler'] = [['Kayıt Kimliği', 'Kayıt No', IZ_SUTUN_TUR, ...IZ_ALANLARI.map(izSutunu)],
    ...izVerisi(c).izler.map((k, i) => [k.id, i + 1, izAyar.etiketler.turler[k.tur] ?? k.tur, ...IZ_ALANLARI.map((a) => (alanUygun(a, k.tur) ? hucreYaz(k, a, izAyar) : UYGULANMAZ))])]
  // Listeler: sütun başına bir liste
  const keys = [...listeler.keys()]
  const max = Math.max(0, ...keys.map((k) => listeler.get(k)!.length))
  sheets['Listeler'] = [keys, ...Array.from({ length: max }, (_, r) => keys.map((k) => listeler.get(k)![r] ?? ''))]
  return sheets
}

/* ───────────── İçe aktarma ───────────── */

type Cell = { v?: unknown }
type WS = Record<string, Cell> & { '!ref'?: string }

/** Sayfayı başlık satırına göre nesne dizisine çevirir (xlsx.utils.sheet_to_json eşdeğeri, bağımlılıksız). */
function rowsOf(XLSX: typeof import('xlsx'), ws: WS | undefined): Record<string, unknown>[] {
  if (!ws) return []
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws as never, { defval: '', raw: true })
  // "—" (uygulanmaz) boş hücre sayılır
  for (const r of rows) for (const k of Object.keys(r)) if (typeof r[k] === 'string' && (r[k] as string).trim() === UYGULANMAZ) r[k] = ''
  return rows
}

export function isVeriSablonu(wb: { Sheets: Record<string, unknown> }): boolean {
  const a1 = (wb.Sheets['Bilgi'] as WS | undefined)?.['A1']?.v
  return String(a1 ?? '').trim() === SABLON_ISARETI
}

const numOrStr = (path: string, v: unknown): unknown => {
  if (v === '' || v === undefined || v === null) return undefined
  if (v instanceof Date) return /saat/i.test(path) ? `${String(v.getUTCHours()).padStart(2, '0')}:${String(v.getUTCMinutes()).padStart(2, '0')}` : v.toISOString().slice(0, 10)
  if (/^(dosya\.mahkemeNo|kazaYeri\.azamiHiz|kazaYeri\.azamiHizOnerisi|kazaYeri\.konum\.(lat|lon))$/.test(path) || IR_SAYI_YOLLARI.has(path)) { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : v }
  return typeof v === 'number' ? v : String(v)
}

export interface SablonRapor { warnings: string[]; fields: number; entries: number; normatif: number }

export function sheetsToCase(XLSX: typeof import('xlsx'), wb: { Sheets: Record<string, unknown> }, settingsHash: string, defs: FactorDef[], normatifOverrides?: Record<string, unknown>): { caseData: CaseData; report: SablonRapor } {
  const warnings: string[] = ['SERES veri şablonu tanındı.']
  const c = newCase(CONTENT_VERSION, settingsHash)
  const obj = c as unknown as Record<string, unknown>
  let fields = 0
  for (const r of rowsOf(XLSX, wb.Sheets['Dosya'] as WS)) {
    const path = str(r['Alan Kodu']).trim(); const v = numOrStr(path, r['Değer'])
    if (!path || v === undefined) continue
    setPath(obj, path, v); fields++
  }
  for (const vs of VARLIK_SAYFALARI) {
    const rows = rowsOf(XLSX, wb.Sheets[vs.sayfa] as WS)
    const cols = rows.length ? Object.keys(rows[0]).filter((k) => /^\d+$/.test(k.trim())).map((k) => k) : []
    const list: Record<string, unknown>[] = []
    for (const r of rows) {
      const path = str(r['Alan Kodu']).trim()
      if (!path.includes('[]')) continue
      const prop = path.split('[].')[1]
      for (const col of cols) {
        const v = numOrStr(path, r[col]); if (v === undefined) continue
        const i = Number(col) - 1
        while (list.length <= i) list.push({})
        setPath(list[i], prop, v); fields++
      }
    }
    // Boş sondaki varlıklar atılır; aradaki boşlar korunur (numara kaymasın)
    while (list.length && Object.keys(list[list.length - 1]).length === 0) list.pop()
    if (vs.kind === 'araclar') for (const a of list) mrtOzetiniGuncelle(a)
    if (list.length) c[vs.kind] = list
  }
  // Kartlar
  const byId = new Map(defs.map((d) => [d.id, d]))
  const entries: FactorEntry[] = []
  const unknown = new Set<string>()
  const kartRows = ['Kartlar ST-02', 'Kartlar v1', 'Kartlar'].flatMap((n) => rowsOf(XLSX, wb.Sheets[n] as WS))
  for (const r of kartRows) {
    const id = str(r['Kart Kimliği']).trim(); if (!id) continue
    const d = byId.get(id); if (!d) { unknown.add(id); continue }
    const no = Number(r['Varlık No']) || 0
    const idx = d.perEntity ? Math.max(0, no - 1) : null
    const degerHam = str(r['Değer / Sınıf']).trim()
    // Veri Girişi alanına bağlı kartta değer alandan gelir: alanla aynıysa karta ayrıca yazılmaz (alan sonradan değişirse kart takılı kalmasın)
    const vs = d.valueSource as { kind: string; path?: string }
    const girdi = vs.kind === 'input' && vs.path ? str(getPath(c, vs.path.replace('[]', `[${idx ?? 0}]`))).trim() : ''
    const deger = vs.kind === 'input' && (d.template !== 'st02' || degerHam === girdi) ? '' : degerHam
    const ortak = { muteala: str(r['Mütalaa']), sorumlu: str(r['Sorumlu']) || null, hakimSavciTespit: str(r['Hâkim / Savcı Tespiti']) || null }
    let e: FactorEntry
    if (d.template === 'st02') {
      const st02 = { derece: str(r['Nedensellik Derecesi']).trim(), sinif: deger || undefined, incelemeDurumu: str(r['İnceleme Durumu']).trim(),
        somutTespitler: split(r['Somut Tespitler']), tedbirler: split(r['Tedbirler']), delilKodlari: split(r['Delil Kodları']) }
      if (!st02.derece && !st02.sinif && !st02.incelemeDurumu && !st02.somutTespitler.length && !st02.tedbirler.length && !st02.delilKodlari.length && !ortak.muteala && !ortak.sorumlu) continue
      e = { factorId: id, entityIndex: idx, incelemeDurumu: '', tespit: { yontemler: [], puanlar: [] }, ...ortak, st02: { ...st02, somutTespit: st02.somutTespitler.join('; '), tedbir: st02.tedbirler.join('; ') } }
    } else {
      const inc = str(r['İnceleme Durumu']).trim()
      const yont = split(r['Tespit Yöntemleri'])
      if (!inc && !deger && !ortak.muteala && !ortak.sorumlu && !yont.length) continue
      e = { factorId: id, entityIndex: idx, incelemeDurumu: inc, ...ortak, tespit: { yontemler: yont, delilKodu: str(r['Tespit Delil Kodu']) || null, puanlar: [], dogrulama: str(r['Tespit Doğrulama']) || null } }
      if (deger) e.selectedValue = deger
    }
    entries.push(e)
  }
  // Seçime bağlı ayrıntı kartları: üst seçim kapalıysa veri korunur ama rapora girmez — kullanıcıyı uyar
  const kapali: string[] = []
  for (const e of entries) {
    const d = byId.get(e.factorId)
    if (!d?.kosul) continue
    const ust = byId.get(d.kosul.ebeveyn)
    const ustYol = (ust?.valueSource as { path?: string } | undefined)?.path
    const ustEntry = entries.find((x) => x.factorId === d.kosul!.ebeveyn && (x.entityIndex ?? 0) === (e.entityIndex ?? 0))
    const secim = ustEntry?.st02?.sinif || (ustYol ? getPath(c, ustYol) : undefined)
    if (!kosulSecimEslesir(d, secim)) kapali.push(`${d.displayCode} ${d.title.replace(/^\s*[\d.]+\s*/, '')}`)
  }
  if (kapali.length) warnings.push(`Üst seçimi yapılmadığı için şu ayrıntı kartları raporda görünmez (veriler korundu): ${kapali.join(', ')}.`)
  if (unknown.size) warnings.push(`Bilgi bankasında olmayan ${unknown.size} kart atlandı: ${[...unknown].slice(0, 5).join(', ')}${unknown.size > 5 ? '…' : ''}`)
  c.factorEntries = entries
  // Normatif
  const lists = effectiveListeler(normatifOverrides as never)
  const veri = new Map<string, NormatifVeri>()
  const keyOf = (kapsam: NormatifKapsam, no: number) => `${kapsam}#${no}`
  const get = (kapsam: NormatifKapsam, no: number, listId: string) => {
    const k = keyOf(kapsam, no); const v = veri.get(k) ?? { listeler: [], kayit: {} }
    if (!v.listeler!.includes(listId)) v.listeler!.push(listId)
    v.kayit![listId] ??= {}
    veri.set(k, v); return v.kayit![listId]
  }
  const kapsamOf = (x: unknown): NormatifKapsam | undefined => KAPSAM_KOD[str(x).trim().toLocaleLowerCase('tr-TR')]
  let normatif = 0
  for (const r of rowsOf(XLSX, wb.Sheets['Normatif Ayar'] as WS)) {
    const kapsam = kapsamOf(r['Kapsam']); const id = str(r['Liste Kimliği']).trim()
    if (!kapsam || !lists.some((l) => l.id === id)) continue
    const k = get(kapsam, Number(r['Varlık No']) || 0, id)
    const kd = Number(String(r['Kusur Değeri']).replace(',', '.')); if (str(r['Kusur Değeri']) && Number.isFinite(kd)) k.kd = kd
    const hiz = Number(r['Hız']); if (str(r['Hız']) && Number.isFinite(hiz)) k.hiz = hiz
    if (str(r['Sorumlu Kurum'])) k.sorumluKurum = str(r['Sorumlu Kurum'])
    if (str(r['Mütalaa'])) k.mutalaa = str(r['Mütalaa'])
  }
  for (const r of rowsOf(XLSX, wb.Sheets['Normatif'] as WS)) {
    const kapsam = kapsamOf(r['Kapsam']); const id = str(r['Liste Kimliği']).trim(); const key = str(r['Madde Anahtarı']).trim()
    const cevap = str(r['Cevap']).trim(); const seviye = Number(r['Seviye'])
    if (!kapsam || !key || (!cevap && !str(r['Seviye']))) continue
    const l: NormatifListe | undefined = lists.find((x) => x.id === id)
    if (!l || !l.maddeler.some((m) => m.key === key)) continue
    const k = get(kapsam, Number(r['Varlık No']) || 0, id)
    if (['Evet', 'Hayır', 'Belirsiz', 'Aranmadı'].includes(cevap)) { k.cevaplar = { ...(k.cevaplar ?? {}), [key]: cevap as never }; normatif++ }
    if (Number.isFinite(seviye) && seviye >= 1 && seviye <= 5) k.seviyeler = { ...(k.seviyeler ?? {}), [key]: seviye }
  }
  for (const [k, v] of veri) {
    const [kapsam, noStr] = k.split('#') as [NormatifKapsam, string]
    if (kapsam === 'dosya') { obj.normatif = v; continue }
    const arr = c[KAPSAM_VARLIK[kapsam]!]
    const i = Math.max(0, Number(noStr) - 1)
    while (arr.length <= i) arr.push({})
    ;(arr[i] as Record<string, unknown>).normatif = v
  }
  // Etkili olabilir işaretleri
  const etkili: string[] = []
  for (const r of rowsOf(XLSX, wb.Sheets['Etkili Maddeler'] as WS)) {
    const kod = str(r['Alan Kodu']).trim()
    if (!kod) continue
    if (!isaretlenebilir(kod)) { warnings.push(`Etkili Maddeler: tanınmayan alan kodu ${kod}`); continue }
    const yol = kod.includes('[]') ? kod.replace('[]', `[${Math.max(0, (Number(r['Varlık No']) || 1) - 1)}]`) : kod
    if (!etkili.includes(yol)) etkili.push(yol)
  }
  if (etkili.length) c.etkili = etkili
  // İz Analizi kayıtları
  const izler: IzKaydi[] = []
  for (const r of rowsOf(XLSX, wb.Sheets['İzler'] as WS)) {
    const tur = turOku(r[IZ_SUTUN_TUR], IZ_VARSAYILAN)
    if (!tur) { if (str(r[IZ_SUTUN_TUR]).trim()) warnings.push(`İzler: tanınmayan iz türü "${str(r[IZ_SUTUN_TUR])}"`); continue }
    const k = { id: str(r['Kayıt Kimliği']).trim() || `iz-${izler.length + 1}`, tur, sahipTur: 'belirsiz' } as IzKaydi
    for (const a of IZ_ALANLARI) {
      if (!alanUygun(a, tur)) continue
      const v = hucreOku(r[izSutunu(a)], a, IZ_VARSAYILAN)
      if (v !== undefined) (k as unknown as Record<string, unknown>)[a.key] = v
    }
    izler.push(k)
  }
  if (izler.length) c.modules[IZ_MODUL_ID] = { izler }
  if (!c.title || c.title === 'Yeni dosya') c.title = 'Excel veri şablonu'
  return { caseData: normalizeCase(c), report: { warnings, fields, entries: entries.length, normatif } }
}

/** Uygulamadan dışa aktarma (SheetJS; açılır listeler örnek dosya üreticisinde eklenir). */
export async function exportVeriSablonu(c: CaseData, defs: FactorDef[], normatifOverrides?: Record<string, unknown>): Promise<Blob> {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  for (const [name, aoa] of Object.entries(caseToSheets(c, defs, normatifOverrides))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name)
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

