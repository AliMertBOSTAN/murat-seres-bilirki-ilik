import type { EgimTahmini } from '@/engine/egim'
import type { FactorEntry } from '@/engine/types'
import type { EkMeta } from './ek'
import { secimleriGoc } from '@/lib/istatistikMetinleri'

export type EntityKind = 'araclar' | 'suruculer' | 'yayalar' | 'yolcular'
export type DosyaTuru = 'ceza' | 'hukuk' | 'savcilik' | 'icra'
export type Entity = Record<string, unknown>

export interface CaseData {
  id: string
  title: string
  createdAt: string
  updatedAt?: string
  settingsVersionHash: string
  contentVersion: string
  dosya: { /** Kaza tutanağı düzeni (lib/raporTuru); mahkeme / bilirkişi alanlarından ayrıdır */ trafikBuro?: string; tutanakNo?: string; tutanakPersoneli?: string; tutanakSicilNo?: string; firma?: string; raporTuru?: string; personel?: string; il?: string; ilce?: string; mahalle?: string; mahkemeNo?: number | null; /** Mahkemenin ili: kaza ilinden bağımsız, isteğe bağlı */ mahkemeIli?: string; mahkemeAdi?: string; dosyaTuru?: DosyaTuru; dosyaNo?: string; suc?: string; [k: string]: unknown }
  taraflar: Record<string, unknown>
  bilirkisi: { ad?: string; uzmanlik?: string; sicilNo?: string | number; [k: string]: unknown }
  gorevlendirme: Record<string, unknown>
  kazaYeri: { tarih?: string; saat?: string; mahalle?: string; adres?: string; /** Yapısal adres parçaları (1.7 Adres bunlardan oluşur; eski dosyalarda yok) */ caddeSokak?: string; noKmMevki?: string | number; yerlesim?: string; azamiHiz?: number | string; azamiHizOnerisi?: number | string; konum?: { lat: number; lon: number } | null; /** Koordinattan yaklaşık boyuna eğim (engine/egim) */ egimTahmini?: EgimTahmini | null; [k: string]: unknown }
  yolCevre: Record<string, unknown>
  guzergah: Record<string, unknown>
  yolEkipman: Record<string, unknown>
  kaza: Record<string, unknown>
  araclar: Entity[]
  suruculer: Entity[]
  yayalar: Entity[]
  yolcular: Entity[]
  istatistik: Record<string, unknown>
  modules: Record<string, unknown>
  factorEntries: FactorEntry[]
  /** Dosya düzeyi ekler (olay yeri fotoğrafları, kroki, tutanak…) — Fotoğraflar / Ekler sayfası */
  ekler?: EkMeta[]
  /** Kaza krokisi: çizim ve / ya da yüklenen dosya (lib/kroki); yalnız krokiOku ile okunur */
  kroki?: unknown
  /** Ek bilirkişi ihtiyacı / heyet tablosu (lib/ekBilirkisi); kartlardaki istekler FactorEntry.ekBilirkisi'nde */
  ekBilirkisi?: { bicim?: 'ihtiyac' | 'heyet'; satirlar?: { id: string; uzmanlik?: string; bolum?: string; gerekce?: string; gorev?: string; ad?: string; cikarildi?: boolean }[]; giris?: { ihtiyac?: string; heyet?: string } }
  /** Rapor içeriği seçimi: bölüm bayrakları (anahtar yoksa dahil) ve hariç tutulan kart anahtarları (`${factorId}#${entityIndex ?? 0}`). */
  rapor?: RaporSecimi
  /** Veri girişinde "etkili olabilir" diye işaretlenen alanların somut yolları (ör. yolCevre.gunDurumu, suruculer[0].alkolDerecesi). */
  etkili?: string[]
  /** Veri girişinde "Aranmadı" yapılan alanların somut yolları: kutu devre dışı, eksik alan sayılmaz (src/engine/aranma.ts). */
  aranmadi?: string[]
  /** Aranmadı nedeni ve rapora açıklama eklensin mi (somut yol → kayıt; src/engine/aranma.ts) */
  aranmadiNeden?: Record<string, { neden?: string; rapor?: boolean }>
  /** Kaza Profili sihirbazının son cevapları (src/engine/kazaProfili.ts) */
  kazaProfili?: Record<string, unknown>
  [k: string]: unknown
}

export interface RaporSecimi { bolumler: Record<string, boolean>; haricKartlar: string[]; /** Dondurulmuş kopya: veri tabloları (lib/veriTablolari) bu raporda vardı; 2: "Sürücüsü" satırıyla */ veriTablolari?: boolean | 2; /** Dondurulmuş kopya: sürücü, yolcu, yaya, araç ek ve 2.2 kartlarında durumu ne belirliyordu? Yeni kopyada 'derece'; işaretsiz eski kopya 'inceleme' sayılır (engine/durumKurali) */ durumKurali?: 'derece' | 'inceleme'; /** Dondurulmuş kopya: bölüm numaraları rapordaki sıraya göre mi verildi? İşaretsiz eski kopya 'eski' sayılır (lib/raporNumara) */ numaralama?: 'sirali' | 'eski'; /** Dondurulmuş kopya: kurum / kuruluş tespiti kusur oranına katılıyor muydu? İşaretsiz eski kopya false sayılır (modules/kurum-tespit/kusur) */ tespitKusuru?: boolean; /** Dondurulmuş kopya: aynı kurumun kayıtları tek tarafta birleşiyor muydu? İşaretsiz eski kopya false sayılır (modules/kurum-tespit/kimlik) */ ayniKurum?: boolean; /** Dondurulmuş kopya: kurum / kuruluş katsayısı ve kusur değeri (modules/sorumluluk/ayar) */ kurumHesabi?: { tespitKatsayisi: number; kurulusKatsayisi?: number; kurumKd: number; kurulusKd?: number }; /** Dondurulmuş kopya: tutanak düzeniyle mi alındı? İşaretsiz eski kopyada false sayılır (lib/raporTuru) */ tutanak?: boolean; /** Rapor düzeni (lib/mahkemeSablonu): yoksa / 'serbest' ise mahkemeden bağımsız kendi düzeni */ sablon?: 'mahkeme' | 'serbest'; /** Mahkeme şablonunun ana bölümlerine yazılan metinler */ metinler?: Record<string, string>; /** Açıklamalar (giriş yazısı) seçimi ve bilirkişinin kendi metni (lib/aciklamaMetinleri) */ aciklama?: { secim?: 'kisa' | 'ayrintili' | 'itiraz' | 'ozel'; metin?: string; /** Hazır metnin bu raporda düzenlenmiş hâli: `<tür>-<seçim>` → metin */ duzen?: Record<string, string | undefined> }; /** Önizlemede yerinde düzeltilen yazılar ve araya eklenenler (lib/onizlemeDuzeni) */ duzeltmeler?: Record<string, { asil: string; metin: string }>; ekYazilar?: { id: string; yer: string; metin: string }[]; /** Önizlemede verilen yazı biçimleri: yer → metin ve biçimli parçaları (lib/yaziBicimi) */ bicimler?: Record<string, import('@/lib/yaziBicimi').BicimKaydi[]>; /** Durum filtresi: bu kategorilerdeki kartlar rapora girmez (ETKEN, İNCELENMELİ, ETKEN DEĞİL, diger, bos). */ haricDurumlar?: string[] }

export const ENTITY_KINDS: { kind: EntityKind; factorKind: 'arac' | 'surucu' | 'yaya' | 'yolcu'; title: string; singular: string }[] = [
  { kind: 'araclar', factorKind: 'arac', title: 'Araçlar', singular: 'Araç' },
  { kind: 'suruculer', factorKind: 'surucu', title: 'Sürücüler', singular: 'Sürücü' },
  { kind: 'yayalar', factorKind: 'yaya', title: 'Yayalar', singular: 'Yaya' },
  { kind: 'yolcular', factorKind: 'yolcu', title: 'Yolcular', singular: 'Yolcu' },
]
export const ENTITY_KIND_BY_FACTOR: Record<string, EntityKind> = { arac: 'araclar', surucu: 'suruculer', yaya: 'yayalar', yolcu: 'yolcular' }

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function newCase(contentVersion: string, settingsHash: string): CaseData {
  const now = new Date().toISOString()
  return {
    id: newId(), title: 'Yeni dosya', createdAt: now, updatedAt: now, settingsVersionHash: settingsHash, contentVersion,
    dosya: { firma: 'SERESLER BİLİRKİŞİLİK', raporTuru: 'BİLİRKİŞİ RAPORUDUR', dosyaTuru: 'ceza', mahkemeNo: null },
    taraflar: {}, bilirkisi: {}, gorevlendirme: {}, kazaYeri: {}, yolCevre: {}, guzergah: {}, yolEkipman: {}, kaza: {},
    araclar: [{}], suruculer: [{}], yayalar: [], yolcular: [], istatistik: { saatler: {}, metinSecimleri: {} }, modules: {}, factorEntries: [], ekler: [], rapor: { bolumler: {}, haricKartlar: [] },
  }
}

/** Eksik bölümleri varsayılanlarla tamamlar (eski dosyalar, içe aktarma, örnek dosya). */
export function normalizeCase(c: Partial<CaseData>): CaseData {
  const base = newCase(c.contentVersion ?? '1.0.0', c.settingsVersionHash ?? '')
  const out = { ...base, ...c } as CaseData
  for (const k of ['dosya', 'taraflar', 'bilirkisi', 'gorevlendirme', 'kazaYeri', 'yolCevre', 'guzergah', 'yolEkipman', 'kaza', 'istatistik', 'modules'] as const) {
    if (!out[k] || typeof out[k] !== 'object') (out as Record<string, unknown>)[k] = {}
  }
  for (const k of ['araclar', 'suruculer', 'yayalar', 'yolcular', 'factorEntries', 'ekler'] as const) {
    if (!Array.isArray(out[k])) (out as Record<string, unknown>)[k] = []
  }
  const ist = out.istatistik as Record<string, unknown>
  if (!ist.saatler || typeof ist.saatler !== 'object') ist.saatler = {}
  if (!ist.metinSecimleri || typeof ist.metinSecimleri !== 'object') ist.metinSecimleri = {}
  // Metin bloklarının seçimleri blok kimliğiyle tutulur (26.12.2026: başlıklar yöneticice değiştirilebilir oldu); eski başlık anahtarları taşınır.
  else { const goc = secimleriGoc(ist.metinSecimleri as Record<string, unknown>); if (goc !== ist.metinSecimleri) out.istatistik = { ...ist, metinSecimleri: goc } as CaseData['istatistik'] }
  if (!out.rapor || typeof out.rapor !== 'object') out.rapor = { bolumler: {}, haricKartlar: [] }
  if (!out.rapor.bolumler || typeof out.rapor.bolumler !== 'object') out.rapor.bolumler = {}
  if (!Array.isArray(out.rapor.haricKartlar)) out.rapor.haricKartlar = []
  // Görevlendirme dayanağı seçeneği yeniden adlandırıldı (ürün sahibi kararı 17.12.2026): eski kayıtlarda "Ara karar" → "Mahkeme ara kararı".
  // Kaldırılan "Vekil talebi" anlamı farklı olduğundan dönüştürülmez; eski dosyada olduğu gibi kalır.
  const gr = out.gorevlendirme as Record<string, unknown>
  if (typeof gr.dayanak === 'string' && gr.dayanak.trim() === 'Ara karar') out.gorevlendirme = { ...gr, dayanak: 'Mahkeme ara kararı' } as CaseData['gorevlendirme']
  // 1.8 Kaza yeri yerleşimi seçenekli oldu (17.12.2026): eski serbest metin "MESKUN MAHAL" (Excel örneğinde "MEKUN MAHAL") / "… DIŞI" → "Meskûn mahal içi" / "Meskûn mahal dışı"
  const yer = String(out.kazaYeri?.yerlesim ?? '').trim()
  if (yer && /me[sş]?k[uû]n/i.test(yer) && !/^Meskûn mahal (içi|dışı)$/.test(yer)) {
    out.kazaYeri = { ...out.kazaYeri, yerlesim: /d[ıi]ş/i.test(yer) ? 'Meskûn mahal dışı' : 'Meskûn mahal içi' }
  }
  yolSinifTipGoc(out)
  birlesenGoc(out)
  belgeDurumuGoc(out)
  // KGM kara nokta sorusunun seçenekleri veri durumu listesine geçti (17.12.2026): eski "Bilinmiyor" → "BELİRSİZ", "Sorulmadı" → boş.
  // Eski Evet / Hayır cevapları sonuç bildirdiği için korunur (raporda eski cümle kurulur).
  const risk = (out.istatistik as Record<string, unknown>).risk as Record<string, unknown> | undefined
  if (risk && (risk.kgmKaraNokta === 'Bilinmiyor' || risk.kgmKaraNokta === 'Sorulmadı')) {
    const yeni = { ...risk }
    if (risk.kgmKaraNokta === 'Bilinmiyor') yeni.kgmKaraNokta = 'BELİRSİZ'
    else delete yeni.kgmKaraNokta
    out.istatistik = { ...(out.istatistik as Record<string, unknown>), risk: yeni } as CaseData['istatistik']
  }
  for (const e of out.factorEntries) { if (!e.tespit) e.tespit = { yontemler: [], puanlar: [] }; if (!Array.isArray(e.tespit.puanlar)) e.tespit.puanlar = []; if (!Array.isArray(e.tespit.yontemler)) e.tespit.yontemler = [] }
  return out
}

/**
 * Sürücü belgesi durumu listeye bağlandı (19.12.2026, urun_sahibi_kararlari.py › SURUCU_BELGE_DURUMU).
 * Eski serbest metinler en yakın seçeneğe çevrilir; anlaşılmayan değer olduğu gibi kalır (listede ayrıca görünür).
 */
export const SURUCU_BELGE_DURUMU = ['Belgesi var', 'Belge yetersiz', 'Belgesi yok', 'Geçici alımda', 'Daimi iptal', 'Belirsiz']
export function belgeDurumuEsle(v: unknown): unknown {
  if (typeof v !== 'string' || !v.trim()) return v
  const t = v.replace(/^\s*\d+[.)]?\s*/, '').trim().toLocaleLowerCase('tr-TR')
  const tam = SURUCU_BELGE_DURUMU.find((x) => x.toLocaleLowerCase('tr-TR') === t)
  if (tam) return tam
  if (/yetersiz|uygun değil|uygunsuz|sınıfı uymuyor/.test(t)) return 'Belge yetersiz'
  if (/geçici|el kon|alınmış|askı/.test(t)) return 'Geçici alımda'
  if (/iptal/.test(t)) return 'Daimi iptal'
  if (/yok|belgesiz|ehliyetsiz/.test(t)) return 'Belgesi yok'
  if (/belirsiz|bilinmiyor|tespit edilemedi|belirlenemedi/.test(t)) return 'Belirsiz'
  if (/yeterli|var|geçerli|mevcut/.test(t)) return 'Belgesi var'
  return v
}
function belgeDurumuGoc(out: CaseData) {
  out.suruculer = out.suruculer.map((s) => {
    const r = s as Record<string, unknown>
    const yeni = belgeDurumuEsle(r.belgeDurumu)
    return yeni === r.belgeDurumu ? s : ({ ...r, belgeDurumu: yeni } as typeof s)
  })
}

/**
 * Aynı başlıklı kartlar / alanlar birleşti (19.12.2026, scripts/extract/urun_sahibi_kararlari.py › BIRLESEN_KARTLAR).
 * Kaldırılan kopyanın kart kaydı korunan karta taşınır (korunan kartta aynı varlık için kayıt varsa boş alanları
 * tamamlanır); "Yolun özelliği (yüzey durumu)" değeri boş "Yolun yüzeyi" alanına taşınır.
 */
export const BIRLESEN_KARTLAR: Record<string, string> = {
  'yol-elemanlari.saat-dakika': 'yol-cevre.saat-dakika',
  'yol-elemanlari.yolun-yuzeyi-2': 'yol-elemanlari.yolun-yuzeyi',
  'yolcu.yolcuda-inis-binis-anindaki-hareketler-oturma-esnasinda-yer-degistirme-2': 'yolcu.yolcuda-inis-binis-anindaki-hareketler-oturma-esnasinda-yer-degistirme',
  'iz.lastik-imal-2': 'iz.lastik-imal',
}
export const BIRLESEN_ALANLAR: Record<string, string> = { 'yolCevre.yolunOzelligi': 'yolCevre.yolYuzeyi' }

function birlesenGoc(out: CaseData) {
  const bos = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)
  const yeni: FactorEntry[] = []
  for (const e of out.factorEntries) {
    const hedef = BIRLESEN_KARTLAR[e.factorId]
    if (!hedef) { yeni.push(e); continue }
    const var_ = out.factorEntries.find((x) => x.factorId === hedef && (x.entityIndex ?? null) === (e.entityIndex ?? null))
    if (!var_) { yeni.push({ ...e, factorId: hedef }); continue }
    // Korunan kartta kayıt var: yalnız iki kart türünde ortak alanlar (mütalaa, sorumlu, tespit) boşsa tamamlanır
    const h = var_ as unknown as Record<string, unknown>, k = e as unknown as Record<string, unknown>
    for (const alan of ['muteala', 'excelMuteala', 'sorumlu', 'hakimSavciTespit']) if (bos(h[alan]) && !bos(k[alan])) h[alan] = k[alan]
    if ((!var_.tespit || !var_.tespit.yontemler?.length) && e.tespit?.yontemler?.length) var_.tespit = e.tespit
  }
  out.factorEntries = yeni
  for (const [eski, hedef] of Object.entries(BIRLESEN_ALANLAR)) {
    const [bolum, alan] = eski.split('.'), [hb, ha] = hedef.split('.')
    const kaynak = out[bolum as 'yolCevre'] as Record<string, unknown>
    if (!kaynak || bos(kaynak[alan])) continue
    const h = out[hb as 'yolCevre'] as Record<string, unknown>
    const yeniH = { ...h }
    if (bos(h[ha])) yeniH[ha] = kaynak[alan]
    if (hb === bolum) { delete yeniH[alan]; (out as Record<string, unknown>)[hb] = yeniH }
    else { (out as Record<string, unknown>)[hb] = yeniH; const k2 = { ...kaynak }; delete k2[alan]; (out as Record<string, unknown>)[bolum] = k2 }
    for (const liste of ['aranmadi', 'etkili'] as const) {
      const l = (out as Record<string, unknown>)[liste]
      if (Array.isArray(l) && l.includes(eski)) (out as Record<string, unknown>)[liste] = [...new Set(l.map((x: string) => (x === eski ? hedef : x)))]
    }
  }
}

/**
 * 3.1 Yolun sınıfı / 3.3 Yolun tipi ayrımı (17.12.2026, scripts/extract/urun_sahibi_kararlari.py).
 * Eski dosyada sınıf alanına yazılmış yol tipleri (Cadde, Sokak, Bulvar…) tip alanına taşınır (tip boşsa); sınıf
 * tahmin edilmez (yalnız "Belediye / şehir içi ana arter" açıkça belediye yoludur). Eski tip listesindeki
 * "Tek / Çift Yönlü Yol" 3.2 Akış yönü boşsa oraya taşınır. Kartta bu eski değerlerle yapılmış sınıf seçimi kaldırılır.
 */
const ESKI_SINIF_TIP: Record<string, { tip?: string; sinif?: string }> = {
  'belediye / şehir içi ana arter': { tip: 'Ana arter', sinif: 'Belediye yolu (şehir içi)' },
  bulvar: { tip: 'Bulvar' }, cadde: { tip: 'Cadde' }, sokak: { tip: 'Sokak' },
  'toplayıcı / dağıtıcı yol': { tip: 'Toplayıcı / dağıtıcı yol' }, 'servis yolu': { tip: 'Servis yolu' }, 'bağlantı yolu': { tip: 'Bağlantı yolu / kavşak kolu' },
  'köy / kırsal yerel yol': { sinif: 'Köy yolu' },
}
const ESKI_TIP_AKIS: Record<string, string> = { 'tek yönlü yol': 'Tek yönlü', 'çift yönlü yol': 'Çift yönlü' }
const yalinAd = (v: unknown) => String(v ?? '').replace(/^\s*\d+[.)]?\s*/, '').trim().toLocaleLowerCase('tr-TR')

function yolSinifTipGoc(out: CaseData) {
  const yc = { ...(out.yolCevre as Record<string, unknown>) }
  let degisti = false
  // Önce eski tip (tek / çift yönlü) 3.2'ye, sonra sınıfa yazılmış tip boşalan tip alanına
  const akis = ESKI_TIP_AKIS[yalinAd(yc.yolTipi)]
  if (akis) {
    if (!String(yc.akisYonu ?? '').trim()) yc.akisYonu = akis
    delete yc.yolTipi
    degisti = true
  }
  const eskiSinif = ESKI_SINIF_TIP[yalinAd(yc.yolSinifi)]
  if (eskiSinif) {
    if (eskiSinif.tip && !String(yc.yolTipi ?? '').trim()) yc.yolTipi = eskiSinif.tip
    yc.yolSinifi = eskiSinif.sinif ?? ''
    if (!yc.yolSinifi) delete yc.yolSinifi
    degisti = true
  }
  if (degisti) out.yolCevre = yc as CaseData['yolCevre']
  // Kart (2.4 / 2.5.1) üzerinde eski listeden yapılmış sınıf seçimleri: yeni listede yoksa kaldırılır (Veri Girişi değeri geçerli olur)
  const eskiKartSinif = (id: string, v: unknown) => (id === 'yol-elemanlari.yolun-sinifi' && !!ESKI_SINIF_TIP[yalinAd(v)]) || (id === 'yol-elemanlari.yolun-tipi' && /^\s*\d+[.)]?\s|^YOL-\d\d$|yüzey|aydınlatma|çalışması|parklanma|kaplama/i.test(String(v ?? '')))
  if (out.factorEntries.some((e) => e.st02?.sinif && eskiKartSinif(e.factorId, e.st02.sinif))) {
    out.factorEntries = out.factorEntries.map((e) => {
      if (!e.st02?.sinif || !eskiKartSinif(e.factorId, e.st02.sinif)) return e
      const { sinif: _s, ...st02 } = e.st02
      return { ...e, st02 }
    })
  }
}
