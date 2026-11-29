/**
 * İstatistik ve Risk modülünün Veri Girişi alanları (1. Kazanın Yeri ve Zamanı › "İstatistik ve Risk" bloğu).
 * Yol: istatistik.risk.<anahtar>. Veri şablonu (Excel, Dosya sayfası) aynı listeyi kullanır.
 */
export const IR_KISA = 'İstatistik ve Risk'

export interface IrAlan { key: string; path: string; label: string; tur: 'sayi' | 'metin' | 'tarih' | 'secim'; secenekler?: string[]; ipucu?: string }

export const IR_KARA_NOKTA = ['Sorulmadı', 'Bilinmiyor', 'Evet', 'Hayır']
export const IR_KAZA_KAYNAGI = ['EGM / JGK yazısı', 'KGM bölge müdürlüğü yazısı', 'Dosyadaki tutanaklar', 'Diğer']
export const IR_EVET_HAYIR = ['Evet', 'Hayır']

export const IR_ALANLARI: IrAlan[] = ([
  { key: 'kgmKaraNokta', label: 'KGM kara nokta listesinde mi?', tur: 'secim', secenekler: IR_KARA_NOKTA, ipucu: '"Kara nokta" ifadesi raporda yalnız resmî belgeye dayanılarak kullanılır' },
  { key: 'kgmKaraNoktaBelge', label: 'Dayanak belge (tarih / sayı)', tur: 'metin', ipucu: 'ör. KGM 4. Bölge Md. 12.03.2025 tarihli, 1234 sayılı yazı' },
  { key: 'donemBaslangic', label: 'Kaza verisi dönemi — başlangıç', tur: 'tarih' },
  { key: 'donemBitis', label: 'Kaza verisi dönemi — bitiş', tur: 'tarih' },
  { key: 'yilSayisi', label: 'Dönem uzunluğu Y (yıl)', tur: 'sayi', ipucu: 'Boşsa dönemden hesaplanır; o da yoksa ayar (3 yıl)' },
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

export const IR_SAYI_YOLLARI = new Set(IR_ALANLARI.filter((a) => a.tur === 'sayi').map((a) => a.path))
