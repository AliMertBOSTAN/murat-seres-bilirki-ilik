/**
 * Veri Girişi'ndeki eski şablon alanlarının (plaka, hız, oluş şekli…) grupları — Veri Girişi ekranı ve rapor aynı tanımı kullanır —
 * ve bunların rapor tabloları: "Kazanın Oluşu" ve araç başına "Araç Bilgileri". Tabloya yalnız doldurulmuş, "Aranmadı" yapılmamış alan girer.
 */
import { ESKI_KURUM_HESABI } from '@/modules/sorumluluk/ayar'
import { INPUT_FIELDS } from '@/content'
import { alanEtiketi } from '@/content/alanEtiketleri'
import { formatDateTR } from '@/engine/excel-compat'
import { aracinSurucusu, siradanMi, surucuAdi, surucusuzMu } from '@/engine/aracSurucu'
import { getPath } from '@/engine/path'
import { MRT_AYRINTI } from './markaRenkTip'
import type { CaseData } from '@/model/case'

const arac = (...xs: string[]) => xs.map((x) => `araclar[].${x}`)
/** basta: Veri Girişi sekmesinin ilk grubu. Gruplanmayan alan ekranda "Ek bilgiler"de görünür (kaybolmaz). */
export const EK_GRUPLAR: { sekme: string; id: string; baslik: string; basta?: boolean; alanlar: string[] }[] = [
  { sekme: 'araclar', id: 'arac-kimlik', baslik: 'Tescil ülkesi ve işleten', basta: true, alanlar: arac('tescilUlkesi', 'firmaIsletme') },
  { sekme: 'araclar', id: 'arac-kaza', baslik: 'Kaza anı ve sonrası', basta: true, alanlar: arac('kullanimSekli', 'kazaOncesiHareket', 'hiz', 'frenUzunlugu', 'ilkDarbeBolumu', 'kazaSonrasiKonum', 'hasarDerecesi', 'etkenAksamlar', 'kameraKaydi') },
  { sekme: 'araclar', id: 'arac-teknik', baslik: 'Aracın teknik durumu', alanlar: arac('yakitCinsi', 'lastikDurumu', 'lastikDisDerinligi', 'camDurumu', 'dikizAynaDurumu') },
  { sekme: 'araclar', id: 'arac-sigorta', baslik: 'Sigorta poliçesi', alanlar: arac('sigortaTuru', 'sigortaSirketi', 'policeNo', 'sigortaBitis') },
  { sekme: 'yol-cevre', id: 'kaza-olusu', baslik: 'Kazanın oluşu', basta: true, alanlar: ['olusSekli', 'aracSayisinaGore', 'ilkCarpismaYeri', 'ilkYardim', 'fotoKameraKayitlari', 'digerOzellik'].map((x) => `kaza.${x}`) },
  { sekme: 'yol-cevre', id: 'yol-donanimi', baslik: 'Yol donanımı ve yol sorunu', alanlar: ['yolEkipman.otoKorkuluk', 'yolEkipman.yayaYolu', 'yolEkipman.emniyetSeridi', 'yolEkipman.trafikGorevlisi', 'yolEkipman.yolSorunu', 'yolEkipman.yolSorunuIsaretleme', 'kaza.yayaGecidiOzellikleri', 'kaza.gecitDurumu'] },
]

/** Rapor İçeriği'nde ayrı ayrı açılıp kapanır */
export const VERI_BOLUMLERI = [{ id: 'kaza-olusu', label: 'Kazanın oluşu ve yol ek bilgileri' }, { id: 'arac-bilgileri', label: 'Araç bilgileri' }] as const
export type VeriBolumu = (typeof VERI_BOLUMLERI)[number]['id']
export interface VeriTablosu { bolum: VeriBolumu; /** önizleme düzeltmelerinin tablo adı */ yer: string; baslik: string; satirlar: [string, string][] }

type Alan = { path: string; label: string }
const HAM: Record<string, string> = Object.fromEntries([...(INPUT_FIELDS.grs1 as Alan[]), ...(INPUT_FIELDS.legacy as Alan[])].map((f) => [f.path, f.label]))
const degeri = (yol: string, v: unknown): string => {
  if (v === null || v === undefined || typeof v === 'object') return ''
  if (typeof v === 'number') return Number.isFinite(v) ? v.toLocaleString('tr-TR', { useGrouping: false, maximumFractionDigits: 3 }) : ''
  const s = String(v).trim()
  return /Bitis$/.test(yol) ? formatDateTR(s) || s : s
}
function satirlar(c: CaseData, alanlar: string[], i?: number): [string, string][] {
  const kapali = new Set(c.aranmadi ?? [])
  return alanlar.flatMap((sablon): [string, string][] => {
    const yol = sablon.replace('[]', `[${i ?? 0}]`), v = kapali.has(yol) ? '' : degeri(sablon, getPath(c, yol))
    return v ? [[alanEtiketi(sablon, HAM[sablon] ?? sablon), v]] : []
  })
}
/** Marka / renk / tip formunun kayıt bilgilerinde girilen eski alanlar (gruplarda yer almaz) */
export const KAYIT_BILGISI_ALANLARI = arac('plaka', 'modelYili')
const grup = (id: string) => EK_GRUPLAR.find((g) => g.id === id)!.alanlar

/** "Sürücüsü" satırı plakanın ardına; adı girilmemiş sürücü yalnız açıkça seçildiyse yazılır. Bu satırdan önce dondurulmuş kopyada (veriTablolari: true) yazılmaz. */
function surucuyle(c: CaseData, i: number, rows: [string, string][]): [string, string][] {
  const s = aracinSurucusu(c, i), v = s !== null ? (siradanMi(c, i) && !String(c.suruculer[s].adi ?? '').trim() ? '' : surucuAdi(c, s)) : surucusuzMu(c, i) ? 'Sürücüsüz' : ''
  if (!rows.length || !v || c.rapor?.veriTablolari === true) return rows
  const n = rows[0][0] === 'Plaka' ? 1 : 0
  return [...rows.slice(0, n), ['Sürücüsü', v], ...rows.slice(n)]
}

export function veriTablolari(c: CaseData): VeriTablosu[] {
  const out: VeriTablosu[] = [
    { bolum: 'kaza-olusu', yer: 'kaza-olusu', baslik: 'Kazanın Oluşu', satirlar: satirlar(c, grup('kaza-olusu')) },
    { bolum: 'kaza-olusu', yer: 'yol-donanimi', baslik: 'Yol ve Çevreye İlişkin Ek Bilgiler', satirlar: satirlar(c, ['kazaYeri.yerlesim', 'kazaYeri.azamiHiz', ...grup('yol-donanimi')]) },
    ...c.araclar.map((a, i): VeriTablosu => {
      // Model yılı marka özetinde yazılıysa ayrıca yazılmaz
      const yil = String((a[MRT_AYRINTI] as Record<string, unknown> | undefined)?.modelYili ?? '').trim() ? [] : arac('modelYili')
      const plaka = satirlar(c, arac('plaka'), i)[0]?.[1]
      return { bolum: 'arac-bilgileri', yer: `arac-${i + 1}`, baslik: `${i + 1}. Araç${plaka ? ` — ${plaka}` : ''}`,
        satirlar: surucuyle(c, i, satirlar(c, [...arac('plaka', 'cinsi', 'markaRenkTip'), ...yil, ...['arac-kimlik', 'arac-kaza', 'arac-teknik', 'arac-sigorta'].flatMap(grup)], i)) }
    }),
  ]
  return out.filter((t) => t.satirlar.length)
}
/** Dondurulmuş kopyada bu tablolar yalnız kopya alınırken raporda varsa gösterilir: eski suretler üretildikleri gibi kalır */
const tabloSureti = (c: CaseData): CaseData => (c.rapor?.veriTablolari ? c
  : { ...c, rapor: { ...(c.rapor ?? { haricKartlar: [] }), bolumler: { ...(c.rapor?.bolumler ?? {}), ...Object.fromEntries(VERI_BOLUMLERI.map((b) => [b.id, false])) } } })
/** Dondurulmuş kopyanın gösterileceği hâli: tablolar ve kart durumları raporun alındığı günkü kurallarla (işaretsiz kopyada durumu İnceleme Durumu belirliyordu) */
export const suretIcin = (c: CaseData): CaseData => {
  const t = tabloSureti(c)
  // Tutanak düzeninden önce alınmış kopya, rapor türünün adı ne olursa olsun rapor düzeniyle kalır
  let s: CaseData = t.rapor?.tutanak !== undefined ? t : { ...t, rapor: { ...(t.rapor ?? { bolumler: {}, haricKartlar: [] }), tutanak: false } }
  // Bölüm numaraları rapordaki sıraya göre verilmeden önce alınmış kopya o günkü numaralarla kalır
  if (!s.rapor?.numaralama) s = { ...s, rapor: { ...(s.rapor ?? { bolumler: {}, haricKartlar: [] }), numaralama: 'eski' } }
  if (s.rapor?.tespitKusuru === undefined) s = { ...s, rapor: { ...s.rapor!, tespitKusuru: false } }
  if (s.rapor?.ayniKurum === undefined) s = { ...s, rapor: { ...s.rapor!, ayniKurum: false } }
  if (!s.rapor?.kurumHesabi) s = { ...s, rapor: { ...s.rapor!, kurumHesabi: ESKI_KURUM_HESABI } }
  return s.rapor?.durumKurali ? s : { ...s, rapor: { ...(s.rapor ?? { bolumler: {}, haricKartlar: [] }), durumKurali: 'inceleme' } }
}
