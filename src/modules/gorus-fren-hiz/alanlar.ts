/**
 * Görüş – Fren izi – Hız modülünün sürücü alanları.
 *  - Girdiler (Veri Girişi › Sürücüler): Excel 'Sürücü Analizi' B–H sütunları → suruculer[i].gfh.<anahtar>
 *  - Detay inceleme (1. Kazanın Yeri, Zamanı ve İstatistik): Excel 'Açıklamalar' sayfasının istediği dayanak ve
 *    doğrulama kayıtları → suruculer[i].gfh.inceleme.<anahtar>. Her alan ilgili açıklama numarasına bağlıdır.
 * Veri şablonu (Excel) ve "Etkili olabilir" işareti bu listeleri kullanır.
 */
import content from '@content/modules/gorus-fren-hiz/content.json'

interface Sutun { key: string; label: string; birim: string | null; tur: string; sinir?: { min: number | null; max: number | null } }
const SUTUNLAR = (content as unknown as { sutunlar: Sutun[] }).sutunlar

export const GFH_MODUL_ID = 'gorus-fren-hiz'
export const GFH_KISA = 'Görüş – Fren İzi – Hız'

export interface GfhGirdiAlani { key: string; path: string; label: string; birim: string | null; tur: 'olcum' | 'parametre'; min: number | null; max: number | null }
/** μ (sürtünme katsayısı) burada yok: sistem araç cinsi × yol yüzeyi / hava durumundan belirler (mu.ts). */
export const GFH_GIRDI_ALANLARI: GfhGirdiAlani[] = SUTUNLAR.filter((s) => s.tur !== 'hesap' && s.key !== 'mu').map((s) => ({
  key: s.key, path: `suruculer[].gfh.${s.key}`, label: s.label, birim: s.birim, tur: s.tur as 'olcum' | 'parametre', min: s.sinir?.min ?? null, max: s.sinir?.max ?? null,
}))

export interface GfhIncelemeAlani { key: string; path: string; label: string; aciklama: number[]; tur: 'metin' | 'secim'; secenekler?: string[]; ipucu?: string }
/** Açıklamalar sayfasındaki maddelere göre doldurulacak dayanak / doğrulama kayıtları. */
export const GFH_INCELEME_ALANLARI: GfhIncelemeAlani[] = ([
  { key: 'muDayanak', label: 'Sürtünme katsayısı μ — değerlendirme', aciklama: [3, 5], tur: 'metin', ipucu: 'μ sistemce belirlenir (araç cinsi × yol yüzeyi / hava); yüzey, lastik, ABS gözlemleri' },
  { key: 'tepkiDayanak', label: 'Tepki süresi — dayanağı', aciklama: [3], tur: 'metin', ipucu: 'Kabul edilen süre ve gerekçesi' },
  { key: 'egimDayanak', label: 'Yol eğimi — dayanağı ve yönü', aciklama: [3, 7], tur: 'metin', ipucu: 'Ölçüm yöntemi; + yokuş yukarı, − yokuş aşağı' },
  { key: 'gorusOlcum', label: 'Görüş mesafesi — nasıl belirlendi', aciklama: [6], tur: 'secim', secenekler: ['Olay yerinde algılama mesafesi ölçüldü', 'Kamera / görüntüden belirlendi', 'Kroki ve ölçekli plandan', 'Keşif / deneme sürüşüyle', 'Meteorolojik görüş (algılama mesafesi değil)', 'Belirlenemedi'] },
  { key: 'kameraDogrulama', label: 'Kamera — kare hızı ve zaman damgası doğrulaması', aciklama: [4], tur: 'secim', secenekler: ['Doğrulandı', 'Kısmen doğrulandı', 'Doğrulanamadı', 'Kamera verisi yok'] },
  { key: 'kameraNot', label: 'Kamera ölçümü — iki konum ve zaman kaynağı', aciklama: [4], tur: 'metin', ipucu: 'Mesafe ve zaman aynı iki konuma ait olmalı' },
  { key: 'frenIziNitelik', label: 'Fren izi — niteliği', aciklama: [5, 9], tur: 'secim', secenekler: ['Etkin frenleme izi (tek evre)', 'Kesintili / kısmi iz', 'ABS — belirgin iz yok', 'Fren izi yok', 'Belirlenemedi'] },
  { key: 'frenIziNot', label: 'Fren izi — ABS, lastik, fren sistemi, yüzey değerlendirmesi', aciklama: [5, 9], tur: 'metin' },
  { key: 'hizKarsilastirma', label: 'Hızların karşılaştırılması (kamera / fren izi / görüş)', aciklama: [10], tur: 'metin', ipucu: 'Fark varsa veri kaynakları ve varsayımlar' },
  { key: 'degerlendirme', label: 'Bilirkişi değerlendirmesi', aciklama: [8, 11], tur: 'metin', ipucu: 'Algılama, tehlikenin belirginleşmesi, müdahale olanağı, çarpışma geometrisi, veri güvenilirliği' },
] as Omit<GfhIncelemeAlani, 'path'>[]).map((a) => ({ ...a, path: `suruculer[].gfh.inceleme.${a.key}` }))

/** Veri şablonu ve "Etkili olabilir" için düz liste (Sürücüler bölümü). */
export const GFH_SABLON_ALANLARI: { path: string; label: string; options: string[] | null; section: 'suruculer' }[] = [
  ...GFH_GIRDI_ALANLARI.map((a) => ({ path: a.path, label: `${GFH_KISA} · ${a.label}`, options: null, section: 'suruculer' as const })),
  ...GFH_INCELEME_ALANLARI.map((a) => ({ path: a.path, label: `${GFH_KISA} · İnceleme · ${a.label}`, options: a.secenekler ?? null, section: 'suruculer' as const })),
]
