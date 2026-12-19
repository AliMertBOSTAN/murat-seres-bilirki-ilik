/**
 * Rapor kart sayfalarının ölçüye göre doldurulması (PDF / yazdırma).
 *
 * Yazdırmada A4 (297 mm) − 2 × 10 mm @page kenarı = 277 mm yazdırılabilir yükseklik vardır; her rapor sayfası
 * üstte ISO başlık bloğu + sayfa başlığı satırı, altta (8 mm boşlukla) altbilgi taşır. Kartlar bu aralığa sığdığı
 * kadar aynı sayfaya konur; sığmayan kart sonraki sayfaya geçer (kart iki sayfaya bölünmez). Tek başına bir
 * sayfadan uzun kart kendi sayfasında kalır (yazdırmada devam sayfasına akar). Ölçüm yoksa 3'er kart.
 */
export const MM = 96 / 25.4 // CSS px / mm
/** Yazdırılabilir yükseklik (277 mm) ve güvenlik payı */
export const YAZDIRMA_YUKSEKLIGI_MM = 277
export const PAY_MM = 6
/** Altbilginin yazdırmadaki üst boşluğu (index.css: `.a4 > .absolute { margin-top: 8mm }`) */
export const ALTBILGI_BOSLUGU_MM = 8

export interface SayfaOlcumu {
  /** kart anahtarı → blok yüksekliği (px) */
  kart: Record<string, number>
  /** sayfa üst bloğu (ISO başlık + başlık satırı), altbilgi ve grup başlığı (ilk sayfa) yükseklikleri (px) */
  ust: number
  alt: number
  baslik: number
}

/** Kart anahtarlarını sayfalara böler: [başlangıç, bitiş) dizin aralıkları */
/** `ilkEk`: ilk sayfada blokların üstünde ayrılan yükseklik (px); verilmezse grup başlığı (olcum.baslik). */
export function kartSayfalari(anahtarlar: string[], olcum: SayfaOlcumu | null, varsayilan = 3, ilkEk?: number): [number, number][] {
  const out: [number, number][] = []
  const olculmus = olcum && anahtarlar.every((k) => olcum.kart[k] !== undefined)
  if (!olculmus) {
    for (let i = 0; i < anahtarlar.length; i += varsayilan) out.push([i, Math.min(anahtarlar.length, i + varsayilan)])
    return out
  }
  const kapasite = (YAZDIRMA_YUKSEKLIGI_MM - ALTBILGI_BOSLUGU_MM - PAY_MM) * MM - olcum.ust - olcum.alt
  let bas = 0
  let dolu = ilkEk ?? olcum.baslik // grubun ilk sayfasında başlık
  for (let i = 0; i < anahtarlar.length; i++) {
    const h = olcum.kart[anahtarlar[i]]
    if (i > bas && dolu + h > kapasite) { out.push([bas, i]); bas = i; dolu = 0 }
    dolu += h
  }
  if (anahtarlar.length) out.push([bas, anahtarlar.length])
  return out
}
