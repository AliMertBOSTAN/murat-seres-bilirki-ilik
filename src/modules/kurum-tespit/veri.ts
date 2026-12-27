/**
 * Kurumlar ve Kuruluşlar tespit sisteminin içeriği. Mantığı ST02.04.33.02 "Kavşak Proje Güvenlik İstem Şiddeti (1–25)" Excel'inden gelir:
 * kesim türü seçilir → her işaretin gerekliliği (Zorunlu / Önerilen / Kapsam dışı) belli olur → saha durumu, olasılık ve şiddet girilir →
 * O × Ş puanı, düzey ve müdahale kademesi.
 *  - KURUM: Excel'in 26 kalemi ve 9 kesim türü olduğu gibi. Excel'in kesim rehberinde istenen ama matriste bulunmayan dört levha eklendi (REHBERDEN).
 *  - KURULUS: aynı mantık, pano / kazı / kapak / direk gibi tesisler için. Kalemlerin bir kısmı 9. Normatif Kurallar'ın pano maddelerinden,
 *    bir kısmı 2. bölüm kartlarından; gereklilik değerleri başlangıç önerisidir.
 *  - Yönetici kalem ekler, gizler, metnini ve gerekliliğini değiştirir (settings.kurumTespit); adlar ve cümleler lib/kusurMetinleri'nde.
 * Kimlikler dosyadaki kayda bağlıdır, değişmez. Bu dosya hiçbir şeyi içe aktarmaz (lib/kusurMetinleri de kullanır).
 */
export type TespitTarafi = 'kurum' | 'kurulus'
/** Zorunlu, Önerilen, Kapsam dışı */
export type Gereklilik = 'Z' | 'O' | 'K'
export interface KalemTanimi {
  id: string; kod: string; tur: string; konum: string; ad: string
  /** birlikte aranması gereken karşılığı (dikey ↔ yatay) */
  es: string
  /** kesim / tesis türü → gereklilik */
  gereklilik: Record<string, Gereklilik>
  /** eksik olmasının olası etkisi (ipucu; rapora yazılmaz) */
  risk: string
  /** birbirinin yerine geçen kalem: biri mevcutsa öteki eksik sayılmaz (Dur ↔ Yol Ver) */
  secenek?: string
}
export const TARAF_AYARI = {
  kurum: { modul: 'kurumlar', yol: '/modul/kurumlar', menu: 'Kurumlar', kisi: 'Kurum', secim: 'Kesim türü' },
  kurulus: { modul: 'kuruluslar', yol: '/modul/kuruluslar', menu: 'Kuruluşlar', kisi: 'Kuruluş', secim: 'Tesis / çalışma türü' },
} as const

export const TURLER: Record<TespitTarafi, { id: string; ad: string; not: string }[]> = {
 kurum: [
  { id: 'kontrolsuz', ad: 'Dört Yönlü Kontrolsüz Kavşak', not: 'Eşit düzeyde dört koldan çakışma; görüş üçgeni kritik.' },
  { id: 't-kavsak', ad: 'Üç Yönlü / T-Kavşak', not: 'Katılım kolundan ana yola dik/açılı giriş; kör nokta riski.' },
  { id: 'donel', ad: 'Dönel Kavşak (Ada)', not: 'Giriş hızı yüksekse ada bindirmesi ve ters yön riski.' },
  { id: 'sinyalize', ad: 'Sinyalize Kavşak (T-16)', not: 'Kırmızı ışıkta geçme, arkadan çarpma ve kavşak blokajı.' },
  { id: 'viraj', ad: 'Viraj (Tek / Devamlı Kurp)', not: 'Merkezkaç etkisi, görüş kaybı ve şeritten taşma riski.' },
  { id: 'virajli-kavsak', ad: 'Virajlı Kavşak (Kurp İçi Kesişim)', not: 'Çifte risk: Viraj hızıyla görüşsüz kavşak çakışması.' },
  { id: 'tepe', ad: 'Tepe Üstü (Düşey Kurp / Kör Nokta)', not: 'Karşıdan gelen araç ve kavşak/yaya görünmez.' },
  { id: 'tepe-kavsak', ad: 'Tepe Üstü Kavşağı', not: 'Düşey kurp zirvesinde gizli katılım ve arkadan çarpma riski.' },
  { id: 'gecit', ad: 'Yaya / Okul Geçidi Kesimi', not: 'Savunmasız yol kullanıcısı çakışması ve ani fren.' },
 ],
 kurulus: [
  { id: 'pano-elektrik', ad: 'Elektrik Panosu', not: 'Kaldırım ve kavşak ağzında görüşü ve yaya geçişini daraltma riski.' },
  { id: 'pano-haberlesme', ad: 'Haberleşme / Posta Panosu', not: 'Kaldırım ve kavşak ağzında görüşü ve yaya geçişini daraltma riski.' },
  { id: 'kazi', ad: 'Altyapı Kazısı / Yol Çalışması', not: 'Şerit daralması, yüzey değişikliği ve geç fark edilme riski.' },
  { id: 'kapak', ad: 'Rögar, Kapak ve Kaplama Onarımı', not: 'Seviye farkı ve yüzey bozukluğu nedeniyle ani manevra riski.' },
  { id: 'direk', ad: 'Aydınlatma / Enerji Direği', not: 'Sabit cisme çarpma ve aydınlatma yetersizliği riski.' },
  { id: 'sabit-unsur', ad: 'Reklam Panosu ve Benzeri Sabit Unsur', not: 'Görüşü kapatma ve dikkat dağıtma riski.' },
 ],
}

const kur = (taraf: TespitTarafi) => (id: string, kod: string, tur: string, konum: string, ad: string, es: string, ger: string, risk: string, secenek?: string): KalemTanimi =>
  ({ id, kod, tur, konum, ad, es, risk, ...(secenek ? { secenek } : {}), gereklilik: Object.fromEntries(TURLER[taraf].map((t, i) => [t.id, ger[i] as Gereklilik])) })
let k = kur('kurum')
/** Excel › ST02_Guvenlik_Matrisi ve Gereklilik_Matrisi (gereklilik harfleri TURLER sırasıyla) */
const EXCEL: KalemTanimi[] = [
  k('t-25a-b-c', 'T-25a/b/c', 'Dikey', 'Ana Yol Yaklaşım', 'Anayol-Tali Yol / Kontrolsüz Kavşak', 'Yavaşlama / Kesikli Çizgi', 'ZZOOKZKZK', 'Kavşak ön uyarısı yok; hız düşürme gecikir'),
  k('b-38', 'B-38', 'Dikey', 'Ana Yol Yaklaşım', 'Anayol Levhası', 'Tali Yolda TT-1 / TT-2', 'ZZKOKZKZK', 'Öncelik statüsü teyit edilmiyor'),
  k('tt-29a', 'TT-29a', 'Dikey', 'Ana Yol Yaklaşım', 'Azami Hız Sınırlaması', 'Hız / Yavaşlama Çizgisi', 'OOOZZZZZZ', 'Durma mesafesine uygun hız sağlanmıyor'),
  k('tt-27', 'TT-27', 'Dikey', 'Ana Yol Yaklaşım', 'Öndeki Taşıtı Geçmek Yasaktır', 'Kesintisiz Şerit Çizgisi', 'ZZOOZZZZO', 'Kavşak ve kurp yaklaşımında sollama riski'),
  k('b-14a-b', 'B-14a/b', 'Dikey', 'Ana Yol Yaklaşım', 'Yaya Geçidi Bilgi Levhası', 'Yaya Geçidi Çizgisi', 'OOOZKOKOZ', 'Yaya geçidinin geç fark edilmesi'),
  k('t-27', 'T-27', 'Dikey', 'Ana Yol Yaklaşım', 'Işıklı İşaret Cihazı Ön Uyarı', 'Dur Çizgisi (Sinyalize)', 'KKKZKKKKK', 'Sinyal öncesi fark edilebilirlik düşük'),
  k('tt-1', 'TT-1', 'Dikey', 'Tali Yol Katılım', 'Yol Ver Levhası', 'Yol Ver Çizgisi (Üçgen)', 'ZZZOKOKOK', 'Ana yol önceliği belirsizliği', 'tt-2'),
  k('tt-2', 'TT-2', 'Dikey', 'Tali Yol Katılım', 'Dur Levhası', 'Dur Çizgisi + DUR Yazısı', 'ZZKKKZKZK', 'Görüş kısıtlıysa mutlak duruş zorunluluğu', 'tt-1'),
  k('pl-1-5', 'PL-1..5', 'Dikey', 'Tali Yol Katılım', 'Mesafe / Açıklayıcı Paneller', 'Yatay Mesafe / Oklar', 'OOOOOZZZO', 'Ön uyarı mesafesi belirtilmemiş'),
  k('tt-35a-h', 'TT-35a-h', 'Dikey', 'Tali Yol Katılım', 'Mecburi Yön Levhaları', 'Yön Okları (Zemin)', 'OZOZKOKOK', 'Yanlış yönelim / ters giriş riski'),
  k('tt-26a-b', 'TT-26a/b', 'Dikey', 'Tali Yol Katılım', 'Sağa / Sola Dönülmez', 'Yön Okları / Kesintisiz Çizgi', 'OOOZKOKOK', 'Yasak dönüş çatışması'),
  k('tt-36a-b', 'TT-36a/b', 'Dikey', 'Kavşak İçi / Ada', 'Sağdan / Soldan Gidiniz', 'Refüj / Ada Kenar Çizgisi', 'OOZZKOKOK', 'Gece refüj/ada çarpma riski'),
  k('tt-37', 'TT-37', 'Dikey', 'Dönel Kavşak', 'Ada Etrafında Dönünüz', 'Dönel Yörünge Çizgisi', 'KKZKKKKKK', 'Ada etrafındaki dönüş yönünün anlaşılamaması'),
  k('t-26', 'T-26', 'Dikey', 'Dönel Kavşak', 'Dönel Kavşak Yaklaşımı', 'Yavaşlama / Yön Okları', 'KKZKKKKKK', 'Giriş hızının düşmemesi'),
  k('tt-4', 'TT-4', 'Dikey', 'Çıkış Kolu', 'Girişi Olmayan Yol', 'Ters Yön / Taralı Alan', 'OOZZKOKOK', 'Tek yönlü çıkışa ters giriş'),
  k('p-1-p-2', 'P-1/P-2', 'Dikey', 'Kavşak Ağzı', 'Park / Duraklama Yasaktır', 'Sarı Kutu / Kenar Çizgisi', 'ZZOZOZOZZ', 'Görüş üçgenini kapatan parklanma'),
  k('yat-01', 'YAT-01', 'Yatay', 'Tali / Sinyalize', 'Dur Çizgisi (Kalın Enine)', 'TT-2 Dur Levhası / Sinyal', 'ZZKZKZKZO', 'Duruş sınırı belirsiz; kavşak içine taşma', 'yat-02'),
  k('yat-02', 'YAT-02', 'Yatay', 'Tali Yol Katılım', 'Yol Ver Çizgisi (Üçgen Dişli)', 'TT-1 Yol Ver Levhası', 'ZZZKKOKOK', 'Bekleme hattı seçilemiyor', 'yat-01'),
  k('yat-03', 'YAT-03', 'Yatay', 'Yaya Aksı', 'Yaya Geçidi Çizgileri (Zebra)', 'B-14 / T-11 Yaya Levhası', 'OOOZKOKOZ', 'Gece ve yağışta görünürlük düşük'),
  k('yat-04', 'YAT-04', 'Yatay', 'Yaklaşım Şeritleri', 'Yön Okları (Düz/Sağ/Sol)', 'TT-35 / TT-26 Levhaları', 'OZZZKOKOK', 'Ani şerit değiştirme ve yan sürtme'),
  k('yat-05', 'YAT-05', 'Yatay', 'Yaklaşım (20-50 m)', 'Kesintisiz Şerit Çizgisi', 'TT-27 Sollama Yasağı', 'ZZOZZZZZO', 'Kavşak ağzında sollama riski'),
  k('yat-06', 'YAT-06', 'Yatay', 'Kavşak İçi', 'Kılavuz Şerit Çizgileri', 'Dönüş Yönlendirmesi', 'OOZZKOKOK', 'Dönüş yörüngesi kaybı'),
  k('yat-07', 'YAT-07', 'Yatay', 'Refüj / Ada Başı', 'Refüj / Ada Kenar Çizgisi', 'TT-36a/b Levhası', 'OOZZZZZZK', 'Gece refüj burun çarpması'),
  k('yat-08', 'YAT-08', 'Yatay', 'Ölü Alanlar', 'Taralı Alanlar (V-Tarama)', 'Fiziksel Ada / Bölme', 'OOZZKOKOK', 'Trafiğe kapalı alana giriş'),
  k('yat-09', 'YAT-09', 'Yatay', 'Kavşak Göbeği', 'Sarı Kutu (Blokaj Önleme)', 'Sinyalizasyon / Yoğun Akım', 'KKOZKKKKK', 'Kavşak içi kilitlenme ve gecikme'),
  k('yat-10', 'YAT-10', 'Yatay', 'Yaklaşım Kesimi', 'Yavaşlama Bantları / DUR-YAVAŞ', 'TT-29a / T-25 Levhası', 'ZZZOZZZZZ', 'Yüksek hızla kavşağa giriş'),
]
/** Excel › Kavsak_Geometri_Turleri'nde istenen, matriste satırı olmayan levhalar */
const REHBERDEN: KalemTanimi[] = [
  k('t-1-t-2', 'T-1a/b, T-2a/b', 'Dikey', 'Kurp Yaklaşımı', 'Tehlikeli Viraj / Devamlı Viraj Levhaları', 'Dış Kenar Çizgisi', 'KKKKZZKKK', 'Kurbun geç fark edilmesi, hızın düşürülmemesi'),
  k('t-3a-b', 'T-3a/b', 'Dikey', 'Eğim Başlangıcı', 'Tehlikeli Eğim Levhaları', 'Yavaşlama Bantları', 'KKKKKKOKK', 'Eğimin ve görüş kaybının önceden bilinememesi'),
  k('t-20', 'T-20', 'Dikey', 'Tepe Yaklaşımı', 'Dikkat Levhası ve Açıklayıcı Panel', 'Kesintisiz Şerit Çizgisi', 'KKKKKKZKK', 'Tepe ardındaki trafiğin önceden bilinememesi'),
  k('t-11-t-12', 'T-11 / T-12', 'Dikey', 'Geçit Yaklaşımı', 'Yaya / Okul Geçidi Ön Uyarı Levhaları', 'Yaya Geçidi Çizgisi', 'KKKKKKKKZ', 'Geçidin ve yayanın geç fark edilmesi'),
]
k = kur('kurulus')
const KURULUS: KalemTanimi[] = [
  k('kr-01', 'KR-01', 'Tesis', 'Kaldırım', 'Tesisin yola en uzak noktada bulunması', 'Kaldırım / bordür', 'ZZKKZZ', 'Tesisin araç ya da yaya hareketiyle çakışması'),
  k('kr-02', 'KR-02', 'Tesis', 'Kaldırım', 'Yaya geçişini daraltmayan yerleşim', 'Yaya geçiş genişliği', 'ZZOKZZ', 'Yayanın taşıt yoluna inmek zorunda kalması'),
  k('kr-03', 'KR-03', 'Tesis', 'Kavşak ağzı', 'Kavşağa uzaklık (en az 15 m)', 'Kavşak görüş alanı', 'ZZKKOZ', 'Kavşak ağzında görüşün daralması'),
  k('kr-04', 'KR-04', 'Tesis', 'Görüş alanı', 'Görüşü engellemeyen yükseklik ve boyut', 'Kavşak görüş alanı', 'ZZOKOZ', 'Yaya ya da aracın geç görülmesi'),
  k('kr-05', 'KR-05', 'Tesis', 'Tesis üzeri', 'Gece ve gündüz görünürlük (renk, yansıtıcı)', 'Yol aydınlatması', 'ZZZOZO', 'Tesisin geç fark edilmesi'),
  k('kr-06', 'KR-06', 'Tesis', 'Tesis üzeri', 'Kapak ve kilit güvenliği', 'Uyarı bilgisi', 'ZZKZOK', 'Açık kapağın yola ya da kaldırıma taşması'),
  k('kr-07', 'KR-07', 'Tesis', 'Tesis üzeri', 'Tehlike uyarı bilgisi', 'Kapak ve kilit güvenliği', 'ZOOKOK', 'Tehlikenin önceden bilinememesi'),
  k('kr-08', 'KR-08', 'Çalışma alanı', 'Çalışma yaklaşımı', 'Çalışma alanı ön uyarı işaretleri', 'Hız düzenlemesi', 'KKZZKK', 'Çalışma alanının geç fark edilmesi'),
  k('kr-09', 'KR-09', 'Çalışma alanı', 'Çalışma sınırı', 'Yönlendirme ve ayırıcı elemanlar (koni, bariyer)', 'Geçici şerit düzeni', 'KKZZKK', 'Aracın çalışma alanına girmesi'),
  k('kr-10', 'KR-10', 'Çalışma alanı', 'Çalışma sınırı', 'Gece ışıklı / flaşörlü uyarı', 'Yansıtıcı elemanlar', 'KKZOKK', 'Gece çalışma alanının seçilememesi'),
  k('kr-11', 'KR-11', 'Çalışma alanı', 'Çalışma yaklaşımı', 'Geçici şerit düzeni ve hız düzenlemesi', 'Ön uyarı işaretleri', 'KKZOKK', 'Ani şerit değiştirme ve fren'),
  k('kr-12', 'KR-12', 'Yol yüzeyi', 'Çalışma sonrası', 'Kaplamanın ve kalıcı işaretlemenin eski hâline getirilmesi', 'Yüzey sürekliliği', 'KKZZKK', 'Yüzey bozukluğu nedeniyle kontrol kaybı'),
  k('kr-13', 'KR-13', 'Yol yüzeyi', 'Taşıt yolu', 'Rögar ve kapakların kaplamayla aynı seviyede olması', 'Yüzey sürekliliği', 'KKOZKK', 'Seviye farkı nedeniyle ani manevra ya da devrilme'),
  k('kr-14', 'KR-14', 'Tesis', 'Yol boyu', 'Aydınlatma tesisinin çalışır durumda olması', 'Yol aydınlatması', 'KKKKZK', 'Gece görünürlüğünün azalması'),
  k('kr-15', 'KR-15', 'Tesis', 'Yol kenarı', 'Sabit tesisin yol kenarı güvenlik alanı dışında ya da korunmuş olması', 'Otokorkuluk / koruyucu sistem', 'OOKKZZ', 'Yoldan çıkan aracın sabit cisme çarpması'),
]
export const KALEMLER: Record<TespitTarafi, KalemTanimi[]> = { kurum: [...REHBERDEN, ...EXCEL], kurulus: KURULUS }

export type Durum = 'mevcut' | 'eksik' | 'silik' | 'asinmis' | 'hasarli' | 'gorunmez' | 'hatali' | 'aranmadi'
export const DURUMLAR: { id: Durum; ad: string }[] = [
  { id: 'mevcut', ad: 'Mevcut / Uygun' }, { id: 'eksik', ad: 'Eksik' }, { id: 'silik', ad: 'Silik' }, { id: 'asinmis', ad: 'Aşınmış' },
  { id: 'hasarli', ad: 'Hasarlı' }, { id: 'gorunmez', ad: 'Görünmez' }, { id: 'hatali', ad: 'Hatalı Konumlu' }, { id: 'aranmadi', ad: 'Aranmadı' },
]
export const GEREKLILIKLER: { id: Gereklilik; ad: string }[] = [{ id: 'Z', ad: 'Zorunlu' }, { id: 'O', ad: 'Önerilen' }, { id: 'K', ad: 'Kapsam Dışı' }]

/** Excel › ST02_Skala_Referans. Matris sayfasındaki formül başka eşikler (20 / 15 / 10 / 5) kullanıyordu; burada tek skala geçerlidir. */
export const BANTLAR = [
  { id: 'dusuk', min: 1, max: 4, ad: 'Düşük', anlam: 'Standart büyük ölçüde sağlanmış; kabul edilebilir artık risk.' },
  { id: 'orta', min: 5, max: 10, ad: 'Orta', anlam: 'Sınırlı eksiklik veya görünürlük zafiyeti.' },
  { id: 'yuksek', min: 11, max: 16, ad: 'Yüksek', anlam: 'Geçiş önceliğini veya hız kontrolünü zayıflatan önemli eksiklik.' },
  { id: 'cok-yuksek', min: 17, max: 20, ad: 'Çok Yüksek', anlam: 'Kazaya elverişli, yüksek çarpışma olasılıklı durum.' },
  { id: 'cok-kritik', min: 21, max: 25, ad: 'Çok Kritik', anlam: 'Kazaya elverişli, yüksek çarpışma olasılıklı durum.' },
] as const
/** Müdahale kademeleri. 4. kademe puandan değil, sayım ya da kaza sayısı eşiğinden doğar. */
export const KADEMELER = [
  { no: 1, min: 17, max: 25, ad: '1. Kademe: Çok Acil Düzenleme (17–25 puan, 24–72 saat)', metin: 'Geçici fiziksel önlem alınması ve işaretlemenin 24–72 saat içinde tamamlanması teknik olarak gereklidir.' },
  { no: 2, min: 11, max: 16, ad: '2. Kademe: Acil Düzenleme (11–16 puan, 7–15 gün)', metin: 'Eksik ya da bozulmuş unsurların 7–15 gün içinde yenilenmesi ve eşzamanlı mühendislik etüdü yapılması teknik olarak gereklidir.' },
  { no: 3, min: 5, max: 10, ad: '3. Kademe: Gün Belirlenerek Düzenleme (5–10 puan, 30–60 gün)', metin: 'Eksikliklerin 30–60 gün içinde, tarihi belirlenmiş bir bakım ve onarım programına alınması uygundur.' },
  { no: 4, min: 0, max: 0, ad: '4. Kademe: Proje Kapsamına Alma', metin: 'Sinyalizasyon ya da geometrik düzenleme projesine alınması ve proje onayına kadar geçici hız ve uyarı tedbirlerinin sürdürülmesi uygundur.' },
  { no: 5, min: 1, max: 4, ad: '5. Kademe: Rutin Takip (1–4 puan)', metin: 'Kaydedilen eksiklikler düşük düzeydedir; periyodik bakım ve denetim içinde giderilmesi yeterlidir.' },
] as const

/** 4. kademe eşikleri: KGM Trafik İşaretleri El Kitabı (T-16), Excel'deki şehir içi değerler ve yılda 5 kaza */
export const ESIKLER = { toplam: 750, tali: 175, yaya: 250, yayaArac: 600, kaza: 5 }
export type Esikler = typeof ESIKLER

/** Yöneticinin değişiklikleri: yalnız paketten farklı olanlar */
export interface TarafAyari { kalem?: Record<string, Partial<Omit<KalemTanimi, 'id'>>>; eklenen?: KalemTanimi[]; gizli?: string[] }
export interface KurumTespitAyar { kurum?: TarafAyari; kurulus?: TarafAyari; esik?: Partial<Esikler> }
