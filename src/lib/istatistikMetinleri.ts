/**
 * İstatistik sayfasındaki "Metin blokları (seçilebilir)": blok tanımı, yöneticinin değiştirebildiği başlık ve dosyadaki seçimler.
 *  - Bloklar content/core/knowledge/istatistik-metinleri.json'dadır; seçenekleri `ist-<kimlik>` listesindedir (Ayarlar › Listeler).
 *  - Başlık yönetici katmanında settings.textOverrides[`istatistik.baslik.<kimlik>`] ile değişir.
 *  - Dosyada seçimler istatistik.metinSecimleri[<kimlik>] altında durur. Eskiden anahtar başlığın kendisiydi; başlık artık
 *    değişebildiği için eski anahtarlar kimliğe taşınır (secimleriGoc; normalizeCase çağırır).
 * Bu dosya başka modül içe aktarmaz (model/case.ts kullanır).
 */

export interface IstatistikBlok { id: string; title: string; liste: string; kaynak?: string; agirlik?: Record<string, number> }

/** Paketteki bloklar; kimliği ve listesi olmayan (eski biçimli) kayıtlar atılır */
export function istatistikBloklari(veri: unknown): IstatistikBlok[] {
  const bs = (veri as { blocks?: unknown } | null)?.blocks
  if (!Array.isArray(bs)) return []
  return bs.filter((b): b is IstatistikBlok => !!b && typeof b === 'object' && typeof (b as IstatistikBlok).id === 'string' && typeof (b as IstatistikBlok).title === 'string' && typeof (b as IstatistikBlok).liste === 'string')
}

/* ── Başlık ── */
const BASLIK_ONEK = 'istatistik.baslik.'
export const baslikAnahtari = (id: string) => `${BASLIK_ONEK}${id}`
/** textOverrides anahtarı bir blok başlığıysa bloğun kimliği */
export const baslikKimligi = (anahtar: string): string | null => (anahtar.startsWith(BASLIK_ONEK) && anahtar.length > BASLIK_ONEK.length ? anahtar.slice(BASLIK_ONEK.length) : null)
export const blokBasligi = (b: Pick<IstatistikBlok, 'id' | 'title'>, textOverrides?: Record<string, string>): string => textOverrides?.[baslikAnahtari(b.id)]?.trim() || b.title
/** Yeni başlığı yazar; boş ya da varsayılanla aynıysa değişikliği kaldırır. Değişen bir şey yoksa aynı nesneyi döndürür. */
export function baslikYaz(textOverrides: Record<string, string>, b: Pick<IstatistikBlok, 'id' | 'title'>, deger: string): Record<string, string> {
  const k = baslikAnahtari(b.id), v = deger.trim()
  if (!v || v === b.title.trim()) { if (!(k in textOverrides)) return textOverrides; const o = { ...textOverrides }; delete o[k]; return o }
  return textOverrides[k] === v ? textOverrides : { ...textOverrides, [k]: v }
}

/* ── Dosyadaki seçimler ── */
export const BLOK_KIMLIKLERI = ['kaza-cesitleri', 'yol-ozelligi', 'yol-geometrisi', 'trafik-yogunlugu', 'yol-cevre-kullanim', 'yolun-etkisi', 'yol-eksiklikleri', 'arac-cinsleri', 'siklik-arac', 'siklik-yaya', 'acil-durum', 'kayiplar', 'cevre-zarari', 'cevre-egitimi', 'isg-sonuclari', 'isg-egitimi', 'egitim-sistemi', 'onleme-onerisi', 'onlenebilecek-kazalar', 'kazaya-yardim', 'kazaya-guvenlik', 'yardim-zamanlama', 'geregi-icin', 'bilgi-icin'] as const

/** Eski dosyalardaki anahtar (o günkü başlık) → blok kimliği. Aynı ada sahip ya da birleştirilen bloklar tek kimlikte toplanır. */
export const ESKI_BASLIKLAR: Record<string, string> = {
  'YOLDA OLUŞABİLECEK KAZA ÇEŞİTLERİ': 'kaza-cesitleri',
  'KAZA SONRASI ÇEVREYE VERİLEBİLECEK ZARARLAR': 'cevre-zarari',
  'ÇEVREYE VERİLEBİLECEK ZARARLAR': 'cevre-zarari',
  'KAZA ÖNCESİ, SONRASI ÇEVREYE VERİLEBİLECEK ZARARLAR EĞİTİMİ': 'cevre-egitimi',
  'YOLUN KAZAYA ETKİSİ': 'yolun-etkisi',
  'OLASI SIKLIK ARAÇ': 'siklik-arac',
  'OLASI SIKLIK YAYA': 'siklik-yaya',
  'YOLDAKİ EKSİKLİKLER': 'yol-eksiklikleri',
  'EĞİTİM SİSTEMİ': 'egitim-sistemi',
  'GEREĞİ İÇİN': 'geregi-icin',
  'BİLGİ İÇİN': 'bilgi-icin',
  'KAZA SONRASI İŞ SAĞLIĞI VE GÜVENLİĞİ SONUÇLARI': 'isg-sonuclari',
  'KAZA ÖNCESİ, SONRASI İSG NE ETKİ EĞİTİMİ': 'isg-egitimi',
  'OLABİLECEK KAZALARI ÖNLEME ÖNERİMİZ': 'onleme-onerisi',
  'YOLUN YOĞUN ARAÇ CİNSLERİ': 'arac-cinsleri',
  'KAZAYA YARDIM': 'kazaya-yardim',
  'KAZAYA GÜVENLİK': 'kazaya-guvenlik',
  'YARDIM ZAMANLAMA': 'yardim-zamanlama',
  'ÖNLENEBİLECEK KAZALAR': 'onlenebilecek-kazalar',
}
/** Eski sayfanın anahtar kuralı: başlıktan . [ ] atılırdı */
const eskiAnahtar = (baslik: string) => baslik.replace(/[.\[\]]/g, '').trim()
const ESKI = new Map(Object.entries(ESKI_BASLIKLAR).map(([b, id]) => [eskiAnahtar(b), id]))

/** Eski içerikte bulunup 26.12.2026'da yazımı düzeltilen seçenekler (eski → yeni); eski seçim işaretli görünsün diye taşınırken çevrilir */
export const DUZELTILEN_METINLER: Record<string, string> = {
  'Devrilme- Düşme': 'Devrilme-Düşme',
  'Yoldan-Baket Kaldırım Çıkma': 'Yoldan-Banket Kaldırım Çıkma',
  'Yoldaki mataryeli kaldırma': 'Yoldaki materyali kaldırma',
  'Afat - İtfaiye - Ambulans': 'AFAD - İtfaiye - Ambulans',
  'Emniyet Karayollar Bölge Müd.': 'Emniyet Karayolları Bölge Müd.',
  'Kamu Hizmeti Taşıtı:': 'Kamu Hizmeti Taşıtı',
  'diğerleri': 'Diğerleri',
  'e DEVLET': 'e-Devlet',
  'Bölge karayolları Müdürlüğü': 'Bölge Karayolları Müdürlüğü',
  'Çevre ve şehircilik bakanlığı': 'Çevre ve Şehircilik Bakanlığı',
  // mükerrer sayılıp listeden çıkarılan iki kayıt, listede kalan eşine gider
  'İç İşleri Bakanliği': 'İÇİŞLERİ BAKANLIĞI',
  'Emniyet Genel Müdürlüğü': 'EMNİYET GENEL MÜDÜRLÜĞÜ',
  'Polis Akadesi Trafik Ensitisü': 'Polis Akademisi Trafik Enstitüsü',
}
/** Eski içerikte İSG eğitimi bloğunun sonunda duran, yeni içerikte başka bloğa geçen seçenekler: eski blok → metin → yeni blok */
export const TASINAN_METINLER: Record<string, Record<string, string>> = {
  'isg-egitimi': { 'Uygun': 'acil-durum', 'Restoranlar veya kafe': 'acil-durum', 'Dinlenme tesisleri veya tesisler': 'acil-durum', 'İstasyonlar ve mola noktaları': 'acil-durum', 'Açık hava dinlenme alanları': 'acil-durum' },
}
const duzelt = (m: unknown): unknown => { if (typeof m !== 'string') return m; const t = m.trim(); return DUZELTILEN_METINLER[t] ?? t }

/**
 * Başlıkla tutulan eski seçimleri blok kimliğine taşır; taşırken yazımı düzeltilen metinleri yenisine çevirir. Aynı kimliğe düşenler birleşir (sıra korunur, yinelenen atılır).
 * Tanınmayan anahtarlara ve dizi olmayan değerlere dokunulmaz. Taşınacak bir şey yoksa verilen nesne aynen döner (yinelenebilir).
 */
export function secimleriGoc<T extends Record<string, unknown>>(secimler: T): T {
  const tasinacak = Object.keys(secimler).filter((k) => ESKI.has(k.trim()) && Array.isArray(secimler[k]))
  if (!tasinacak.length) return secimler
  const out: Record<string, unknown> = { ...secimler }
  const ekle = (id: string, m: unknown) => { const onceki = Array.isArray(out[id]) ? (out[id] as unknown[]) : []; if (!onceki.includes(m)) out[id] = [...onceki, m] }
  for (const k of tasinacak) {
    const id = ESKI.get(k.trim())!
    delete out[k]
    for (const ham of secimler[k] as unknown[]) { const m = duzelt(ham); ekle((typeof m === 'string' && TASINAN_METINLER[id]?.[m]) || id, m) }
  }
  return out as T
}

export const blokSecimi = (secimler: unknown, id: string): string[] => { const v = (secimler as Record<string, unknown> | null | undefined)?.[id]; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] }

export interface SecenekSatiri { metin: string; secili: boolean; /** seçili ama listede artık yok (silinmiş, adı ya da yazımı değişmiş) */ listedeYok: boolean; /** ":" ile biten grup başlığı */ grup: boolean }
/** Bloğun satırları: listedeki seçenekler, ardından dosyada seçili olup listede artık bulunmayan metinler */
export function secenekSatirlari(ogeler: string[], secili: string[]): SecenekSatiri[] {
  const liste = [...new Set(ogeler.map((x) => x.trim()).filter(Boolean))]
  const s = new Set(secili)
  const grup = (m: string) => /[:：]\s*$/.test(m)
  return [
    ...liste.map((metin) => ({ metin, secili: s.has(metin), listedeYok: false, grup: grup(metin) })),
    ...[...s].filter((m) => !liste.includes(m)).map((metin) => ({ metin, secili: true, listedeYok: true, grup: false })),
  ]
}
export const secimDegistir = (secili: string[], metin: string): string[] => (secili.includes(metin) ? secili.filter((t) => t !== metin) : [...secili, metin])
