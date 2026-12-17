/**
 * İstatistik ve Risk modülünün Veri Girişi alanları (1. Kazanın Yeri ve Zamanı › "İstatistik ve Risk" bloğu).
 * Yol: istatistik.risk.<anahtar>. Veri şablonu (Excel, Dosya sayfası) aynı listeyi kullanır.
 */
export const IR_KISA = 'İstatistik ve Risk'

export interface IrAlan { key: string; path: string; label: string; tur: 'sayi' | 'metin' | 'tarih' | 'secim'; secenekler?: string[]; ipucu?: string }

/** "KGM kara nokta listesinde mi?" cevabı: kurumdan istenen verinin durumu (ürün sahibi listesi, 17.12.2026).
 *  Seçilen durumun açıklaması rapor cümlesine girer. Eski dosyalardaki Evet / Hayır değerleri raporda eski cümleyle korunur. */
export const IR_KARA_NOKTA_DURUMLARI: { ad: string; aciklama: string }[] = [
  { ad: 'VERİ SUNULDU', aciklama: 'Talep edilen istatistikler eksiksiz sunuldu.' },
  { ad: 'KISMEN SUNULDU', aciklama: 'Verilerin yalnızca bir bölümü sunuldu.' },
  { ad: 'VERİ BULUNMADIĞI BİLDİRİLDİ', aciklama: 'Kurum, talep edilen verinin kayıtlarında bulunmadığını bildirdi.' },
  { ad: 'VERİ PAYLAŞILMADI', aciklama: 'Veri bulunmasına rağmen paylaşım yapılmadı.' },
  { ad: 'TALEP CEVAPSIZ BIRAKILDI', aciklama: 'Kuruma yapılan talebe cevap verilmedi.' },
  { ad: 'VERİYE ERİŞİLEMEDİ', aciklama: 'Teknik veya idari nedenlerle veriye erişim sağlanamadı.' },
  { ad: 'VERİ MEVCUT DEĞİL', aciklama: 'İlgili istatistiğin oluşturulmadığı veya tutulmadığı bildirildi.' },
  { ad: 'BELİRSİZ', aciklama: 'Verinin bulunup bulunmadığı veya neden sunulmadığı belirlenemedi.' },
  { ad: 'DEĞERLENDİRME DIŞI', aciklama: 'Talep edilen veri inceleme konusu bakımından uygulanabilir değil.' },
]
export const IR_KARA_NOKTA = IR_KARA_NOKTA_DURUMLARI.map((d) => d.ad)
export const karaNoktaAciklamasi = (ad: unknown) => IR_KARA_NOKTA_DURUMLARI.find((d) => d.ad === String(ad ?? '').trim())?.aciklama
export const IR_KAZA_KAYNAGI = ['EGM / JGK yazısı', 'KGM bölge müdürlüğü yazısı', 'Dosyadaki tutanaklar', 'Diğer']
export const IR_EVET_HAYIR = ['Evet', 'Hayır']

export const IR_ALANLARI: IrAlan[] = ([
  { key: 'kgmKaraNokta', label: 'KGM kara nokta listesinde mi?', tur: 'secim', secenekler: IR_KARA_NOKTA, ipucu: 'Kurumdan istenen kara nokta verisinin durumu; seçilen durumun açıklaması rapora girer' },
  { key: 'kgmKaraNoktaBelge', label: 'Dayanak belge (tarih / sayı)', tur: 'metin', ipucu: 'ör. KGM 4. Bölge Md. 12.03.2025 tarihli, 1234 sayılı yazı' },
  { key: 'donemBaslangic', label: 'Kaza verisi dönemi — başlangıç', tur: 'tarih' },
  { key: 'donemBitis', label: 'Kaza verisi dönemi — bitiş', tur: 'tarih', ipucu: 'Başlangıçtan önce olamaz' },
  /** Elle girilmez: başlangıç–bitişten hesaplanır (eski dosyalarda elle girilmiş değer tarih yoksa kullanılır) */
  { key: 'yilSayisi', label: 'Dönem uzunluğu Y', tur: 'sayi', ipucu: 'Başlangıç ve bitiş tarihlerinden hesaplanır (iki gün de dahil); tarih yoksa ayar (3 yıl)' },
  { key: 'analizUzunlukKm', label: 'İncelenen kesim uzunluğu L (km)', tur: 'sayi', ipucu: 'Boşsa ayar (1 km — KGM kesim tanımı)' },
  { key: 'kazaOlumlu', label: 'Kesimdeki ölümlü kaza sayısı', tur: 'sayi', ipucu: 'Dönem boyunca; boşsa yalnız referans beklenti hesaplanır' },
  { key: 'kazaYaralanmali', label: 'Kesimdeki yaralanmalı kaza sayısı', tur: 'sayi' },
  { key: 'kazaMaddi', label: 'Kesimdeki maddi hasarlı kaza sayısı', tur: 'sayi', ipucu: 'Varsa; yalnız EPDO\'ya girer' },
  { key: 'kazaVeriKaynagi', label: 'Kaza verisinin kaynağı', tur: 'secim', secenekler: IR_KAZA_KAYNAGI },
  { key: 'buKazaDahil', label: 'İncelenen kaza bu sayılara dahil edilsin mi?', tur: 'secim', secenekler: IR_EVET_HAYIR, ipucu: 'Varsayılan Hayır (geçmiş dönem verisi)' },
  { key: 'yogtElle', label: 'YOGT (taşıt/gün) — elle', tur: 'sayi', ipucu: 'Boşsa seçilen KGM kesiminin sayımından' },
  { key: 'yogtKaynagi', label: 'YOGT kaynağı ve yılı', tur: 'metin' },
  { key: 'ebKullan', label: 'Ampirik Bayes düzeltmesi', tur: 'secim', secenekler: IR_EVET_HAYIR, ipucu: 'Boşsa ayar (kapalı)' },
  { key: 'siddetElle', label: 'Bu kazanın şiddet düzeyi (1–5) — elle', tur: 'sayi', ipucu: 'Boşsa kişilerin kaza sonucundan (EXS = 5 … SAĞLAM = 1)' },
  { key: 'degerlendirme', label: 'Bilirkişi notu (istatistik)', tur: 'metin' },
] as Omit<IrAlan, 'path'>[]).map((a) => ({ ...a, path: `istatistik.risk.${a.key}` }))

/** KGM kara nokta sorusu ve dayanak belgesi: modülden bağımsız, Veri Girişi › 1. Kaza Yer ve Zamanı ana alanlarında gösterilir. */
export const IR_KARA_NOKTA_KEYS = new Set(['kgmKaraNokta', 'kgmKaraNoktaBelge'])
export const IR_KARA_NOKTA_ALANLARI = IR_ALANLARI.filter((a) => IR_KARA_NOKTA_KEYS.has(a.key))
export const IR_SAYI_YOLLARI = new Set(IR_ALANLARI.filter((a) => a.tur === 'sayi').map((a) => a.path))
