/**
 * Ek bilirkişi ihtiyacı / bilirkişi heyeti (Excel: "23. Bu kazanın bilirkişileri").
 * Kartta "Ek bilirkişi gerekli" denen her uzmanlık burada bir satır olur ve hangi bölümlerden istendiğini taşır; bilirkişi satırları
 * düzenler, çıkarır, elle satır ekler. Rapora iki biçimde girer:
 *  - ihtiyac: uzmanlık alanı dışında kalan hususların bildirilmesi. Bilirkişiyi merci görevlendirir; rapor yalnız ihtiyacı bildirir.
 *  - heyet: merciin zaten görevlendirdiği bilirkişilerin, inceledikleri bölümlerle birlikte imza tablosu.
 */
import type { EvaluatedCard } from '@/engine/selectors'
import { keyOf } from '@/engine/selectors'
import type { CaseData } from '@/model/case'
import type { RaporBlok } from '@/modules/types'
import { numarasiz } from './etiket'
import { bicimle } from './yaziBicimi'

export const EK_BILIRKISI_BOLUMU = { id: 'ek-bilirkisi', label: 'Ek bilirkişi ihtiyacı / heyet' }
export const EK_BILIRKISI_YOLU = '/rapor/bilirkisiler'
export const BICIMLER = { ihtiyac: 'İhtiyaç bildirimi', heyet: 'Bilirkişi heyeti (imzalı)' } as const
export type Bicim = keyof typeof BICIMLER
export const RAPOR_BASLIGI: Record<Bicim, string> = { ihtiyac: 'EK BİLİRKİŞİ GÖREVLENDİRİLMESİNE İLİŞKİN GÖRÜŞ', heyet: 'BİLİRKİŞİ HEYETİ' }
export const bicimi = (c: CaseData): Bicim => c.ekBilirkisi?.bicim ?? 'ihtiyac'

/** Kaydedilen satır: kartlardan gelen satırda (id `oto:<uzmanlık>`) yalnız değiştirilen alanlar durur */
export interface BilirkisiKaydi { id: string; uzmanlik?: string; bolum?: string; gerekce?: string; gorev?: string; ad?: string; cikarildi?: boolean }
export const SATIR_ALANLARI = ['uzmanlik', 'bolum', 'gerekce', 'gorev', 'ad'] as const
export type SatirAlani = (typeof SATIR_ALANLARI)[number]
export interface BilirkisiSatiri extends Record<SatirAlani, string> { id: string; cikarildi: boolean; /** istendiği kartlar (elle eklenen satırda boş) */ kaynaklar: EvaluatedCard[]; duzenlendi: boolean }

/** Excel tablosundaki üç satır */
export const TEMEL_SATIRLAR: { uzmanlik: string; gorev: string }[] = [{ uzmanlik: 'Trafik Bilirkişisi', gorev: 'Sekreterya' }, { uzmanlik: 'Sağlık Bilirkişisi', gorev: 'Komisyon' }, { uzmanlik: 'Yol Bilirkişisi', gorev: 'Komisyon' }]
const varsayilanGorev = (uzmanlik: string) => TEMEL_SATIRLAR.find((x) => x.uzmanlik === uzmanlik)?.gorev ?? 'Komisyon'
export const bolumAdi = (k: EvaluatedCard) => `${numarasiz(k.def.title).trim()}${k.entityIndex !== null ? ` (${({ arac: 'araç', surucu: 'sürücü', yolcu: 'yolcu', yaya: 'yaya' } as Record<string, string>)[k.def.perEntity ?? ''] ?? 'kayıt'} ${k.entityIndex + 1})` : ''}`

/** Bütün satırlar (çıkarılanlar dahil): önce kartlardan gelenler, sonra elle eklenenler */
export function bilirkisiSatirlari(c: CaseData, all: Map<string, EvaluatedCard>): BilirkisiSatiri[] {
  const kayit = new Map((c.ekBilirkisi?.satirlar ?? []).map((s) => [s.id, s]))
  const istek = new Map<string, { k: EvaluatedCard; gerekce: string }[]>()
  for (const e of c.factorEntries) {
    const k = all.get(keyOf(e.factorId, e.entityIndex))
    if (k) for (const u of e.ekBilirkisi ?? []) istek.set(u, [...(istek.get(u) ?? []), { k, gerekce: (e.ekBilirkisiGerekce ?? '').trim() }])
  }
  const satir = (id: string, temel: Record<SatirAlani, string>, kaynaklar: EvaluatedCard[]): BilirkisiSatiri => {
    const s = kayit.get(id)
    const degerler = Object.fromEntries(SATIR_ALANLARI.map((a) => [a, s?.[a] ?? temel[a]])) as Record<SatirAlani, string>
    return { ...degerler, id, kaynaklar, cikarildi: !!s?.cikarildi, duzenlendi: !!s && SATIR_ALANLARI.some((a) => s[a] !== undefined && a !== 'ad') }
  }
  return [
    ...[...istek].map(([u, xs]) => {
      const gerekceli = xs.filter((x) => x.gerekce)
      return satir(`oto:${u}`, { uzmanlik: u, bolum: xs.map((x) => bolumAdi(x.k)).join('; '), gerekce: gerekceli.length === 1 ? gerekceli[0].gerekce : gerekceli.map((x) => `${bolumAdi(x.k)}: ${x.gerekce}`).join('; '), gorev: varsayilanGorev(u), ad: '' }, xs.map((x) => x.k))
    }),
    ...(c.ekBilirkisi?.satirlar ?? []).filter((s) => s.id.startsWith('el:')).map((s) => satir(s.id, { uzmanlik: '', bolum: '', gerekce: '', gorev: '', ad: '' }, [])),
  ]
}
/** Bir satırın alanlarını değiştirilmiş hâliyle kayıt listesi */
export function satirYaz(c: CaseData, id: string, p: Partial<BilirkisiKaydi>): BilirkisiKaydi[] {
  const xs = c.ekBilirkisi?.satirlar ?? []
  return xs.some((s) => s.id === id) ? xs.map((s) => (s.id === id ? { ...s, ...p } : s)) : [...xs, { id, ...p }]
}
/** Kartın kendi istekleri */
export const kartIstekleri = (c: CaseData, k: EvaluatedCard) => c.factorEntries.find((e) => keyOf(e.factorId, e.entityIndex) === keyOf(k.def.id, k.entityIndex))?.ekBilirkisi ?? []

const MERCI = { ceza: 'mahkemeye', hukuk: 'mahkemeye', savcilik: 'Cumhuriyet Başsavcılığına', icra: 'icra merciine' } as const
export function girisMetni(c: CaseData): string {
  const yazilan = c.ekBilirkisi?.giris?.[bicimi(c)]
  if (yazilan !== undefined) return yazilan
  return bicimi(c) === 'ihtiyac'
    ? `Aşağıda belirtilen hususların, raporu düzenleyen bilirkişinin uzmanlık alanı dışında kalan özel veya teknik bilgiyi gerektirdiği değerlendirilmiş; bu hususlarda kesin kanaat bildirilmemiştir. İlgili alanda bilirkişi görevlendirilmesi ve kapsamının belirlenmesi hususundaki takdir ${MERCI[c.dosya.dosyaTuru ?? 'ceza']} aittir.`
    : 'Bu rapor, görevlendirme kapsamında, aşağıda uzmanlık alanları ve inceledikleri bölümler belirtilen bilirkişiler tarafından düzenlenmiştir. Her bilirkişi kendi uzmanlık alanına giren tespit ve değerlendirmelerden sorumludur.'
}

/** Rapor içeriği (PDF, DOCX ve UYAP ortak); gösterilecek satır yoksa boş */
export function ekBilirkisiBloklari(c: CaseData, all: Map<string, EvaluatedCard>): RaporBlok[] {
  const rows = bilirkisiSatirlari(c, all).filter((r) => !r.cikarildi && r.uzmanlik.trim())
  if (!rows.length) return []
  const alanlar: [SatirAlani, string][] = bicimi(c) === 'ihtiyac'
    ? [['uzmanlik', 'Uzmanlık alanı'], ['bolum', 'İlgili bölüm / husus'], ['gerekce', 'Gerekçe'], ['gorev', 'Öngörülen görev']]
    : [['uzmanlik', 'Uzmanlık alanı'], ['bolum', 'İncelediği bölüm'], ['gorev', 'Görevi'], ['ad', 'Bilirkişi Adı Soyadı']]
  const imza = bicimi(c) === 'heyet'
  return [
    { tur: 'paragraf', metin: bicimle(c, 'ekb-giris', girisMetni(c)), yer: 'ekb-giris' },
    { tur: 'tablo', basliklar: [...alanlar.map(([, b]) => b), ...(imza ? ['İmza'] : [])], satirlar: rows.map((r) => [...alanlar.map(([a]) => bicimle(c, `ekb|${r.id}|${a}`, r[a])), ...(imza ? [''] : [])]), yerler: rows.map((r) => [...alanlar.map(([a]) => `ekb|${r.id}|${a}`), ...(imza ? [null] : [])]) },
  ]
}
