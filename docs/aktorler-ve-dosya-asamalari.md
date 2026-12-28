# Aktörler ve dosya aşamaları

Kararların tarihi: 27–28.12.2026. "Var" bugün çalışır.

## Aktörler

| Aktör | Ne yapar | Ne göremez / yapamaz | Durum |
|---|---|---|---|
| Yönetici | Kullanıcı, yetki, liste, metin ve katsayıları yönetir; kayıtları denetler | – | Var |
| Bilirkişi | Atanan dosyayı inceler, son kusur oranını verir, raporu tamamlar | Başka bilirkişinin dosyası, ayarlar | Var |
| Trafik memuru | Tutanağı, fotoğrafları ve krokiyi girer; tutanağı yazdırır; dosyayı bilirkişiye gönderir | Kusur oranı, bilirkişi raporu; gönderdiği dosyanın içeriği (yalnız aşamasını görür) | Var (28.12.2026; kayıtlı rol adı `veri-girisi`, eskiden "Veri Girişi") |
| Hakim / hakime | Kendi mahkemesinin dosyalarını izler; tamamlanan raporu ve eklerini okur, indirir; ek rapor ister | Raporu ve oranı değiştiremez; bitmemiş taslağı, sunulmamış raporu ve başka mahkemenin dosyasını göremez | Var (28.12.2026; kayıtlı rol adı `hakim`) |
| Vatandaş (sorgulayan) | Sorgu koduyla durumu ve kusur yüzdelerini görür; isterse bilgi, fotoğraf ve belge ekler | Raporun tamamı, mütalaa, öteki tarafların adı, plakası ve yükledikleri | Hazır, kapalı (28.12.2026); yönetici açıp yayınlayınca çalışır |

Bugünkü "Personel" rolü (analiz eder, yalnız tutanak çıktısı alır) mevcut hesaplar için kalır; yeni hesaplarda sunulmaz.

Dosyada adı geçen taraflar (sürücü, yolcu, yaya, kurum, kuruluş, ek bilirkişi) kullanıcı değildir.

## Dosya aşamaları

Sağ üstte görünür (`src/lib/dosyaDurumu.ts`, `src/components/DosyaDurumu.tsx`).

| Sıra | Aşama | Nasıl geçilir | Kim seçebilir |
|---|---|---|---|
| 1 | Veri girişi | Yeni dosyada kendiliğinden | Herkes |
| 2 | Tutanak hazırlandı (raporda: Veri girişi tamamlandı) | Elle | Herkes |
| 3 | Bilirkişi incelemesinde | Dosya atanınca ya da ilk inceleme kartı doldurulunca kendiliğinden | Bilirkişi, personel, yönetici |
| 4 | Rapor hazır | Elle; çıktı almak yetmez | Bilirkişi, yönetici |
| 5 | Mahkemede | Elle; rapor o mahkemenin hakim / hakimesine açılır | Bilirkişi, yönetici |
| Ek | Ek rapor bekleniyor | Hakim / hakime ekranından gerekçesiyle ister ya da bilirkişi elle seçer | Bilirkişi, yönetici |

Durum bilgi verir: dosyayı kilitlemez, rapora girmez. Sunucu her kayıtta denetler (`surecBirlestir`): geçmiş silinemez, trafik memuru "Rapor hazır" ve sonrasını yazamaz.
Atanan dosyanın aşaması memurun "Atadığım dosyalar" listesine ve yöneticinin atama kütüğüne yansır.

## Rapor hazırlamanın adımları

1. Dosya açma: rapor türü, mahkeme ve dosya no, kaza yeri
2. Veri girişi: yol, hava, araçlar, sürücüler, yolcular, yayalar
3. Kanıtlar: fotoğraflar, ekler, kaza krokisi
4. Atama: dosyayı veri girişi açtıysa
5. İnceleme kartları: nedensellik derecesi ve mütalaa
6. Teknik hesaplar (gerekirse): güneş, hız ve fren izi, ayna, kavşak, iz, kemer, hasar
7. Kurum ve kuruluş tespiti
8. Normatif Kurallar ve Kazadan Kaçınma Senaryoları
9. Suçun Nevi, ardından Tespit, Kanaat ve Kusur Oranları (son oranı bilirkişi verir)
10. Kontrol: ek bilirkişiler, Sonuç Özeti, eksik alanlar
11. Çıktı: PDF, DOCX ya da UYAP (UDF); kayıt no ve dondurulmuş suret
12. İstatistik: her kayıtta, kişisel bilgi olmadan

Kaza tutanağında 1, 2, 3, istenirse 6 ve çıktı vardır; kusur değerlendirmesi yoktur.

## Vatandaş sorgusunun kuralları

Kod: `netlify/functions/_sorguCore.ts`, `src/lib/sorguOrtak.ts`, `src/pages/SorguPage.tsx`, `src/components/TarafSorgu.tsx`.

- Üyelik yoktur. Bilirkişi, Fotoğraflar ve Ekler sayfasından sürücü, yaya ve yolculara ayrı ayrı 16 karakterlik kod verir. Kod yalnız verildiği an görünür; sistemde özeti durur. Dosyadaki ad değişirse kod çalışmaz, yenisi verilir. Yalnız plaka ya da T.C. kimlik no ile sorgu açılmaz.
- Bütün tarafların yüzdesi görünür. Kişi yalnız kendi adını tam görür; ötekiler adsızdır ("2. sürücü %60", "Kurum %15"). Adlar gizlenmekle kalmaz, sunucudan hiç gönderilmez.
- Yüzdeler "Rapor hazır" ve "Mahkemede" aşamalarında görünür; ek rapor istenince gizlenir. Sistemin hesabı değil bilirkişinin son oranıdır ve aşama seçildiği anda dondurulur; sonradan değişirse bilirkişi yeniden yayımlar. "Bilirkişi görüşüdür, kesin karar mahkemenindir" notu durur.
- Eklenenler dosyaya doğrudan karışmaz: "Taraftan gelen" başlığıyla bilirkişiye düşer, bilirkişi kabul ederse dosyanın eklerine alınır. Rapora kendiliğinden girmez.
- Gönderilen sonradan değiştirilemez ya da silinemez, yenisi eklenebilir. Rapor hazır olunca ekleme kapanır.
- Yanlış kod denemesi 15 dakikada 10 ile sınırlıdır. Kişi başına en çok 10 açıklama ve 10 dosya; dosya 4 MB'ı geçemez, yalnız fotoğraf (JPEG, PNG, WebP) ve PDF. Kod iptal edilebilir.
- Kaza tutanağı için kod verilmez.
- Sayfa Ayarlar › Genel › Vatandaş sorgu sayfası'ndan açılıp yayınlanana kadar kapalıdır; aydınlatma metni boşsa açılmaz. Açılmadan önce KVKK yönünden bir hukukçuya gösterilir. Kapatılınca verilmiş kodlar da çalışmaz.

## Hakim / hakime ekranının kuralları

Kod: `netlify/functions/_mahkemeCore.ts`, `src/pages/MahkemePage.tsx`, `src/pages/MahkemeRaporPage.tsx`.

- Hesabı yönetici açar (Ayarlar › Kullanıcılar) ve bir mahkemeye bağlar: il, no, ad. Dosyadaki mahkeme bununla aynı olmalıdır; dosyada mahkemenin ili boşsa kimse görmez.
- Rapor, bilirkişi dosyayı "Mahkemede" aşamasına alınca görünür. Görünen, canlı dosya değil sunuştan önceki son çıktının dondurulmuş kopyasıdır; bilirkişinin sonraki değişikliği dosya yeniden sunulmadıkça görünmez.
- Hiç çıktı alınmamışsa ya da çıktı başka mahkeme adıyla alınmışsa rapor görünmez; bilirkişi bunu dosya durumunda okur.
- "Mahkemede" yanlışlıkla seçilip geri alınırsa dosya listeden kalkar. Bilirkişi dosyayı silerse sunulmuş rapor mahkemede kalır.
- Yalnız rapora eklenen fotoğraf ve belgeler açılır. İndirme SURET olarak yapılır, bilirkişinin rapor hakkından düşmez.
- Ek rapor isteği gerekçesiyle yazılır; dosyanın aşaması "Ek rapor bekleniyor" olur, bilirkişi gerekçeyi dosya durumunda görür. Yeni rapor sunulana kadar önceki rapor açık kalır ve yeniden istenemez.
- Kaza tutanağı bu ekrana girmez.

## Yapım sırası

1. Trafik memuru rolü ve sunucuda denetlenen aşamalar (yapıldı, 28.12.2026)
2. Hakim / hakime ekranı (yapıldı, 28.12.2026)
3. Sorgu kodu ve vatandaş sayfası (yapıldı, 28.12.2026; kapalı)
