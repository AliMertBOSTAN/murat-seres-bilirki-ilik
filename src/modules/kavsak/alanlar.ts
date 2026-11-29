/**
 * Kavşak Analizi alanları (tek kaynak): Veri Girişi blokları ve SERES veri şablonu (.xlsx) bu listeleri kullanır.
 *  - Dosya düzeyi  → modules.kavsak.*            (Veri Girişi › 2–3. Gün, Hava ve Yol Elemanları › Kavşak ayrıntısı)
 *  - Araç başına   → araclar[i].kavsak.*         (Veri Girişi › 5. Araçlar › Kavşak)
 *  - Yaya başına   → yayalar[i].kavsak.*         (Veri Girişi › 6. Yayalar › Kavşak)
 * Seçimli alanlar metin olarak saklanır (Evet / Hayır …) — şablonda açılır liste olur.
 */
export const KAVSAK_MODUL_ID = 'kavsak'
export const KAVSAK_KISA = 'Kavşak Analizi'

export const KOL_KONTROL = ['Kontrol yok', 'DUR levhası', 'YOL VER levhası', 'Işık', 'Görevli'] as const
export const YOL_TURU = ['Ana yol (işaretle belirlenmiş)', 'Tali yol', 'Belirtilmemiş / eşdeğer'] as const
export const EVET_HAYIR = ['Evet', 'Hayır'] as const
export const FLASOR = ['Sarı', 'Kırmızı', 'Flaşör yok'] as const
export const ISIK_DURUMU = ['Normal çalışıyor', 'Flaşör (yanıp sönen)', 'Çalışmıyor', 'Işık yok', 'Belirlenemedi'] as const
export const HAREKET = ['Düz', 'Sağa dönüş', 'Sola dönüş', 'Geri dönüş', 'Dönel kavşak içinde', 'Mülkten / izden çıkış'] as const
export const ARAC_ISIK = ['Yeşil', 'Sarı', 'Kırmızı', 'Oklu yeşil', 'Oklu kırmızı', 'Flaşör', 'Işık yok', 'Belirlenemedi'] as const
export const GOREVLI = ['Görevli yok', 'Geç', 'Dur'] as const
export const YAYA_ISIK = ['Yaya yeşil', 'Yaya kırmızı', 'Işık yok', 'Belirlenemedi'] as const
export const CIFT_KONUM = ['Sağdan', 'Soldan', 'Karşıdan', 'Belirlenemedi'] as const
export const SINYAL_KAYNAK = ['Belediye faz planı', 'Video ölçümü', 'Keşif ölçümü', 'Belirlenemedi'] as const
export const TIKANIKLIK = ['Evet', 'Hayır', 'Belirlenemedi'] as const

export interface KavsakKol { ad?: string; yon?: number | string; yolTuru?: string; bolunmus?: string; kontrol?: string; flasor?: string }
export interface KavsakSinyal { sari?: number | string; tumKirmizi?: number | string; W?: number | string; egim?: number | string; hiz?: number | string; kaynak?: string }
export interface KavsakVeri {
  kollar?: KavsakKol[]; donel?: string; isikDurumu?: string; tikaniklik?: string; anaYolSerit?: number | string
  /** Kol yönleri yoksa: 2. araç, 1. araca göre nereden geliyor */
  ciftKonum?: string
  sinyal?: KavsakSinyal
  inceleme?: Record<string, string>
}
export interface KavsakArac { kol?: number | string; hareket?: string; isik?: string; gorevliIsareti?: string; sariMesafe?: number | string; girisZamani?: number | string; gorusMesafesi?: number | string; ucgenGorus?: number | string; gecisUstunlugu?: string; rayli?: string }
export interface KavsakYaya { kol?: number | string; isik?: string; gecitte?: string }

export interface KavsakAlan { key: string; label: string; secenekler?: readonly string[]; listId?: string; sayi?: boolean; ipucu?: string }

/** Kol alanları (her kol için kollar[k].<key>) */
export const KOL_ALANLARI: KavsakAlan[] = [
  { key: 'ad', label: 'Kol adı / cadde', ipucu: 'ör. Atatürk Bulvarı (kuzey)' },
  { key: 'yon', label: 'Kol yönü (°)', sayi: true, ipucu: 'Kavşak merkezinden kola doğru azimut: 0 = K, 90 = D, 180 = G, 270 = B' },
  { key: 'yolTuru', label: 'Yol türü', secenekler: YOL_TURU, listId: 'kavsak-yol-turu', ipucu: 'Ana yol yalnız işaretle belirlenmişse (KTK md. 3)' },
  { key: 'bolunmus', label: 'Bölünmüş yol', secenekler: EVET_HAYIR, listId: 'kavsak-evet-hayir' },
  { key: 'kontrol', label: 'Kontrol', secenekler: KOL_KONTROL, listId: 'kavsak-kol-kontrol' },
  { key: 'flasor', label: 'Flaşör rengi (ışık yanıp sönerken)', secenekler: FLASOR, listId: 'kavsak-flasor' },
]

/** Dosya düzeyi tekil alanlar (modules.kavsak.<path>) */
export const DOSYA_ALANLARI: (KavsakAlan & { path: string })[] = [
  { key: 'donel', path: 'donel', label: 'Dönel kavşak', secenekler: EVET_HAYIR, listId: 'kavsak-evet-hayir' },
  { key: 'isikDurumu', path: 'isikDurumu', label: 'Işık sistemi durumu', secenekler: ISIK_DURUMU, listId: 'kavsak-isik-durumu' },
  { key: 'tikaniklik', path: 'tikaniklik', label: 'Kavşak tıkanık mıydı (KTK 57/d)', secenekler: TIKANIKLIK, listId: 'kavsak-tikaniklik' },
  { key: 'anaYolSerit', path: 'anaYolSerit', label: 'Ana yol toplam şerit sayısı', sayi: true, ipucu: 'Görüş üçgeni şerit düzeltmesi için (iki yönlü toplam)' },
  { key: 'ciftKonum', path: 'ciftKonum', label: 'Kol yönleri yoksa: 2. araç 1. araca göre', secenekler: CIFT_KONUM, listId: 'kavsak-cift-konum' },
  { key: 'sari', path: 'sinyal.sari', label: 'Sinyal: kurulu sarı süre (s)', sayi: true, ipucu: 'Boşsa varsayılan (Ayarlar) kullanılır ve raporda belirtilir' },
  { key: 'tumKirmizi', path: 'sinyal.tumKirmizi', label: 'Sinyal: tüm kırmızı süre (s)', sayi: true },
  { key: 'W', path: 'sinyal.W', label: 'Sinyal: çatışma alanı genişliği W (m)', sayi: true, ipucu: 'Dur çizgisinden çatışma alanının uzak kenarına' },
  { key: 'egim', path: 'sinyal.egim', label: 'Sinyal: yaklaşım eğimi (%)', sayi: true, ipucu: '+ yokuş yukarı, − yokuş aşağı' },
  { key: 'hiz', path: 'sinyal.hiz', label: 'Sinyal: yaklaşım hızı (km/sa)', sayi: true, ipucu: 'Boşsa azami hız (veya Ayarlar\'a göre kavşak hızı)' },
  { key: 'kaynak', path: 'sinyal.kaynak', label: 'Sinyal süreleri kaynağı', secenekler: SINYAL_KAYNAK, listId: 'kavsak-sinyal-kaynak' },
]

export const ARAC_ALANLARI: KavsakAlan[] = [
  { key: 'kol', label: 'Geldiği kol (no)', sayi: true, ipucu: 'Kavşak ayrıntısındaki kol numarası' },
  { key: 'hareket', label: 'Hareket', secenekler: HAREKET, listId: 'kavsak-hareket' },
  { key: 'isik', label: 'Girişteki ışık rengi', secenekler: ARAC_ISIK, listId: 'kavsak-arac-isik' },
  { key: 'gorevliIsareti', label: 'Görevlinin bu araca işareti', secenekler: GOREVLI, listId: 'kavsak-gorevli' },
  { key: 'sariMesafe', label: 'Sarı başladığında dur çizgisine mesafe (m)', sayi: true },
  { key: 'girisZamani', label: 'Dur çizgisini geçtiği an, sarı başlangıcından (s)', sayi: true },
  { key: 'gorusMesafesi', label: 'Diğer tarafı ilk görebildiği anda çatışma noktasına mesafe (m)', sayi: true, ipucu: 'Boşsa Görüş – Fren İzi – Hız görüş mesafesi' },
  { key: 'ucgenGorus', label: 'Karar noktasından ana yol boyunca açık görüş (m)', sayi: true, ipucu: 'DUR / YOL VER kolundaki araç için (karar noktası kenar çizgisinden 4,4 m geri)' },
  { key: 'gecisUstunlugu', label: 'Geçiş üstünlüğü kullanıyordu (md. 71, ışıklı-sesli)', secenekler: EVET_HAYIR, listId: 'kavsak-evet-hayir' },
  { key: 'rayli', label: 'Raylı taşıt / tramvay', secenekler: EVET_HAYIR, listId: 'kavsak-evet-hayir' },
]

export const YAYA_ALANLARI: KavsakAlan[] = [
  { key: 'kol', label: 'Geçtiği kol (no)', sayi: true },
  { key: 'isik', label: 'Yaya ışığı', secenekler: YAYA_ISIK, listId: 'kavsak-yaya-isik' },
  { key: 'gecitte', label: 'Kavşak geçidinde / çizgilerinde', secenekler: EVET_HAYIR, listId: 'kavsak-evet-hayir' },
]

export const INCELEME_ALANLARI: KavsakAlan[] = [
  { key: 'olcumYontemi', label: 'Kavşak ölçümleri — nasıl yapıldı', ipucu: 'Kroki, keşif, kamera, ölçekli plan' },
  { key: 'gorusEngeli', label: 'Görüş engelleri ve görüş üçgeni', ipucu: 'Engelin türü, konumu, karar noktası' },
  { key: 'sinyalKaynakNotu', label: 'Sinyal süreleri ve faz planı', ipucu: 'Kaynak, ölçüm, faz sırası' },
  { key: 'degerlendirme', label: 'Bilirkişi değerlendirmesi', ipucu: 'Geçiş hakkı, kaçınma imkânı, sinyal süreleri birlikte' },
]

/** Şablonda dosya düzeyinde en az bu kadar kol satırı yer alır. */
export const SABLON_KOL_SAYISI = 4

/** SERES veri şablonu: dosya düzeyi alanlar (Dosya sayfası). kolSayisi: dosyadaki kol sayısı (en az SABLON_KOL_SAYISI). */
export function kavsakDosyaSablonAlanlari(kolSayisi = SABLON_KOL_SAYISI): { path: string; label: string; listId: string | null; options: string[] | null }[] {
  const out: { path: string; label: string; listId: string | null; options: string[] | null }[] = []
  for (let k = 0; k < Math.max(SABLON_KOL_SAYISI, kolSayisi); k++)
    for (const a of KOL_ALANLARI) out.push({ path: `modules.kavsak.kollar[${k}].${a.key}`, label: `${KAVSAK_KISA} · ${k + 1}. kol · ${a.label}`, listId: a.listId ?? null, options: a.secenekler ? [...a.secenekler] : null })
  for (const a of DOSYA_ALANLARI) out.push({ path: `modules.kavsak.${a.path}`, label: `${KAVSAK_KISA} · ${a.label}`, listId: a.listId ?? null, options: a.secenekler ? [...a.secenekler] : null })
  for (const a of INCELEME_ALANLARI) out.push({ path: `modules.kavsak.inceleme.${a.key}`, label: `${KAVSAK_KISA} · İnceleme · ${a.label}`, listId: null, options: null })
  return out
}
/** SERES veri şablonu: araç / yaya sayfası alanları. */
export const kavsakVarlikSablonAlanlari = (kind: 'araclar' | 'yayalar') =>
  (kind === 'araclar' ? ARAC_ALANLARI : YAYA_ALANLARI).map((a) => ({ path: `${kind}[].kavsak.${a.key}`, label: `${KAVSAK_KISA} · ${a.label}`, listId: a.listId ?? null, options: a.secenekler ? [...a.secenekler] : null }))
