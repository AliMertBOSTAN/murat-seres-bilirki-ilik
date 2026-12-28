# Aktörler ve dosya aşamaları

Kararların tarihi: 27.12.2026. "Var" bugün çalışır; "Planlandı" henüz yapılmadı.

## Aktörler

| Aktör | Ne yapar | Ne göremez / yapamaz | Durum |
|---|---|---|---|
| Yönetici | Kullanıcı, yetki, liste, metin ve katsayıları yönetir; kayıtları denetler | – | Var |
| Bilirkişi | Atanan dosyayı inceler, son kusur oranını verir, raporu tamamlar | Başka bilirkişinin dosyası, ayarlar | Var |
| Trafik memuru | Tutanağı, fotoğrafları ve krokiyi girer; tutanağı yazdırır; dosyayı bilirkişiye gönderir | Kusur oranı, bilirkişi raporu; gönderdiği dosyanın içeriği (yalnız aşamasını görür) | Var (28.12.2026; kayıtlı rol adı `veri-girisi`, eskiden "Veri Girişi") |
| Hakim / hakime | Kendi mahkemesinin dosyalarını izler; tamamlanan raporu ve eklerini okur, indirir; ek rapor ister | Raporu ve oranı değiştiremez; bitmemiş taslağı göremez | Planlandı |
| Vatandaş (sorgulayan) | Sorgu koduyla durumu ve kusur yüzdelerini görür; isterse bilgi, fotoğraf ve belge ekler | Raporun tamamı, mütalaa, öteki tarafların adı, plakası ve yükledikleri | Planlandı |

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
| 5 | Mahkemede | Elle | Bilirkişi, yönetici |
| Ek | Ek rapor bekleniyor | Elle; hakim ekranı gelince hakim / hakime ister | Bilirkişi, yönetici |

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

## Vatandaş sorgusunun kuralları (planlandı)

- Üyelik yoktur. Her tarafa ayrı, tahmin edilemeyecek uzunlukta sorgu kodu verilir. Yalnız plaka ya da T.C. kimlik no ile sorgu açılmaz.
- Bütün tarafların yüzdesi görünür. Kişi yalnız kendi adını tam görür; ötekiler adsızdır ("2. sürücü %60", "Kurum %15"). Adlar gizlenmekle kalmaz, sunucudan hiç gönderilmez.
- Yüzdeler rapor hazır olunca görünür; sistemin hesabı değil bilirkişinin son oranıdır. "Bilirkişi görüşüdür, kesin karar mahkemenindir" notu durur.
- Eklenenler dosyaya doğrudan karışmaz: "Taraftan gelen" başlığıyla bilirkişiye düşer, bilirkişi kabul ederse dosyaya alınır.
- Gönderilen sonradan değiştirilemez ya da silinemez, yenisi eklenebilir. Rapor hazır olunca ekleme kapanır.
- Yanlış kod denemeleri ile yüklenen dosyanın türü, boyutu ve sayısı sınırlanır; kod iptal edilebilir.
- Sayfa onaya kadar canlıda kapalı kalır; açılmadan önce KVKK yönünden bir hukukçuya gösterilir.

## Hakim / hakime ekranının kuralları (planlandı)

- Hesabı yönetici açar ve bir mahkemeye bağlar.
- Rapor, bilirkişi mahkemeye sunduktan sonra görünür.

## Yapım sırası

1. Trafik memuru rolü ve sunucuda denetlenen aşamalar (yapıldı, 28.12.2026)
2. Sorgu kodu ve vatandaş sayfası
3. Hakim / hakime ekranı
