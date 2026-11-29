# Ayna Görüş Analizi (`ayna`) — Literatür ve Tasarım

> Durum: **2. aşama uygulandı (v1.0.0)**. Onaylı tasarım ve aşağıdaki geçici kararlarla `src/modules/ayna/` altında.
> Modül kimliği: `ayna` (`src/modules/registry.ts` › `aynaModule`, durum: hazır).
> Tarih: 29.11.2026.

---

## 0. Geçici kararlar (ürün sahibi onayı, 29.11.2026) ve uygulama notları

**Zorunlu ifade düzeltmesi.** R46 alanları **asgari** alanlardır. Dikdörtgen birleşimi (ör. Sınıf III: 4 m'den itibaren 1 m şerit + 20 m'den itibaren 4 m genişlik) asgari şartın harfi harfine okunuşudur. Bu alanların dışında kalan süre hiçbir çıktıda "kör alan / görülemez" diye adlandırılmaz; adı **"R46 asgari görüş alanı dışında geçen süre"**dir. "Kör alan olasılığı" ifadesi yalnız G3 / G4 etiketinde ve "ölçüm/keşif gerekli" ibaresiyle birlikte geçer.

| # | Karar | Uygulama |
|---|---|---|
| 1 | Atıf metni yönetici ayarından düzenlenir; varsayılan "UN R46 (02 serisi) — AİTM Yönetmeliği kapsamında". Seri, ilk tescil tarihine göre bir ayar tablosundan seçilir (varsayılan tek satır: 02). AİTM madde numarası doğrulanamadığı için yazılmaz. | `settings.ayna.seriTablosu`, `araclar[i].ayna.ilkTescil` |
| 2 | Kategori × sınıf tablosu (T2) resmî UNECE metninden yeniden doğrulanmaya çalışıldı. unece.org PDF'lerine erişilemedi (HTTP 403). Tablo, EUR-Lex 42010X0710(06) yeniden yayımındaki §15.2.1.1.1 metniyle karşılaştırıldı ve paket değerleriyle uyumlu. Yine de `dogrulandi: false` ile gönderildi. Ayarlar'da "Resmî metinle doğrulandı" anahtarı vardır; anahtar kapalıyken modül sayfasında uyarı, raporda dipnot çıkar. | `settings.ayna.kategoriTablosu.dogrulandi` |
| 3 | BSIS (R151) ve MOIS (R159): yalnız "var / çalışıyor" kaydı tutulur. | `bsis`, `mois` alanları; rapor notu |
| 4 | Motosiklet (L) ve traktör (T) v1'de kapsam dışıdır. "R46 kapsamı dışında" açık etiketi (GX) verilir. | T3 eşlemesi; etiket GX |
| 5 | Omuz kontrolü sınırı 135° varsayım olarak kalır; ayarlanabilir ve "varsayım" etiketiyle gösterilir. | `thetaOmuz` |
| 6 | `ModuleSuggestion.st02?` alanı eklendi. İsteğe bağlı ve geriye uyumludur; yalnız öneridir, bilirkişi "Uygula" demeden karta yazılmaz. Alan geneldir: `derece`, `sinif`, `incelemeKod`, `somutKodlar`, `tedbirKodlar`; mütalaa üst düzeydedir. Kodlar kartın listelerinden metne çevrilir. Aynı değişiklikle mevcut bir hata da düzeltildi: "Uygula" ST-02 kartında üst düzey `incelemeDurumu`'na yazıyordu; artık `entry.st02.*` alanlarına yazar. v1 kartında davranış aynen korunur (Güneş önerisi için regresyon testi var). | `src/modules/types.ts`, `src/engine/oneri.ts`, `ModuleSuggestionStrip` |
| 7 | Rapor yeri `after: 'arac-st02'`. Modülün bağlı olduğu grup rapor planında yoksa bölüm Sonuç öncesine düşer. | `modulYeri()` (`src/lib/rapor.ts`); önizleme paneli de aynı yardımcıyı kullanır |
| 8 | Aynada güneş parlaması kapsam dışıdır; Güneş Etkenliği modülü kapsar. | — |
| 9 | Doğrulanmamış Yargıtay kararına asla atıf yapılmaz. | Rapor metninde içtihat yok |
| 10 | v1'de x0 / y0 elle girilir ve şematik SVG plan önizlemesi gösterilir; sürükle-bırak yok. | `AynaPlan` |
| 11 | Konum verisi zayıfsa x0, y0 ve bağıl hız için isteğe bağlı en az / en çok değerler girilebilir. İki uç senaryo (alt uç = en az değerler, üst uç = en çok değerler) hesaplanır. Etiketler farklıysa sonuç "Senaryoya bağlı (G_a / G_b)" olarak gösterilir. Esas değer boşsa aralığın ortası kullanılır. | `x0Min … vxMax` |

**Tasarımdan sapmalar (v1 sadeleştirmeleri):**
- Veri şablonu (Excel) araç başına düz alan kullanır. Bu yüzden her araç (gözlemci) için **tek hedef analizi** yapılır. Alanlar `araclar[i].ayna.<anahtar>` altındadır; birden çok hedef bir sonraki sürüme bırakıldı.
- Ayna envanteri sınıf × taraf başına tek bir seçim alanıdır (durum, ayar ve yüzey birleşik): Yok / işlevsel ve uygun ayarlı / kısmen işlevsel-kirli / ayarı yetersiz / kırık-görüntü bozuk / kaza kaynaklı hasar (olay öncesi işlevsel) / belirlenemedi. Ayrıntılı AYN kodları 4.29 kartında kalır.
- Zorunlu bir aynanın durumu girilmemiş ya da "Belirlenemedi" ise ayna işlevsel kabul edilir ve uyarı verilir.
- Ölçülmüş gerçek ayna alanı çokgeni v1'de yoktur.
- A sütunu: tek bir engel (yön θ ve açı genişliği) girilir. Açısal sektörler 5 ms adımla örneklenir; R46 dikdörtgenleri kapalı biçimde (slab yöntemiyle) çözülür.
- Öneri eşlemesinin varsayılanları: G1 → "Bağ yok" / AYN-38; G2 → "Ortam belirleyici" / AYN-39; G3 → "Belirlenemedi" / AYN-47; G4 → "Katkı sağlayıcı" / AYN-47 (tasarımdaki "Doğrudan etkili" yerine daha ihtiyatlı seçildi); G0 ve GX için öneri yoktur. 2.17 kartına G3 / G4 olduğunda GRŞ-14 önerilir. Hepsi Ayarlar'dan değiştirilebilir.
- Gözcü notu (KTY m.137/B) şu durumda çıkar: manevra geri hareket, parktan çıkış veya yol kenarından hareket; kategori M2, M3, N2 veya N3; sonuç G1 değil.

---

## 1. Bilirkişi için amaç ve sınırlar

### 1.1 Modül hangi soruyu cevaplar?

ST-02 kartı **4.29 Araç Aynaları ve Dolaylı Görüş Sistemleri** (`arac-st02.arac-aynalari-ve-dolayli-gorus-sistemleri`) bilirkişiden dört soruyu ayrı ayrı cevaplamasını ister (kartın `ekMetinler` bölümü):

- **A**: İlgili görüş sistemi mevcut ve işlevsel miydi?
- **B**: Doğru görüş alanını sağlayabilecek durumda mıydı?
- **C**: Tehlike, araç veya yaya bu görüş alanında görülebilir miydi?
- **D**: Sürücünün görme ve tepki verme imkânı var mıydı?

Modül bu soruları sayısal ve tekrarlanabilir biçimde yanıtlar. Bilirkişi belirli bir manevrayı ve anı seçer: şerit değiştirme, sağa/sola dönüş, geri gitme, parktan çıkış, geçme veya geçmeden sonra şeride dönüş. Bu anda diğer tarafın (araç, motosiklet, bisiklet veya yaya) sürücüye göre konumu ve hareketi bilinirse modül şunları hesaplar:

1. **Zorunlu dolaylı görüş alanı (UN R46).** Araç kategorisi için zorunlu olan her ayna sınıfının asgari görüş alanına hedef giriyor muydu? Başka bir deyişle, mevzuata uygun ve doğru ayarlı bir ayna hedefi göstermek zorunda mıydı?
2. **Doğrudan görüş.** Hedef sürücünün ön 180° doğrudan görüş sektöründe miydi? Sorulara şunlar da dahildir: A sütunu gölgesinde kalıyor muydu, ağır vasıtada pencere alt kenarı üzerinden görülebilir miydi, yoksa omuz kontrolü (baş çevirme) gerektiren bir bölgede miydi?
3. **Zaman boyutu.** Manevradan önceki kontrol penceresinde (varsayılan 3 s) hedef bu alanlardan birinde ne kadar süre kaldı? Hedefin ayna alanına giriş ve çıkış anları ile **R46 asgari görüş alanı dışında geçen süre** de hesaplanır (bu süre "kör alan" diye adlandırılmaz).
4. **Teknik durum.** Bilirkişinin girdiği ayna durumu (mevcut, kırık, eksik, ayar) ile zorunlu sınıf listesi karşılaştırılır.

Bu sonuçlar 4.29 kartına ve **2.17 Kör Nokta ve Görüş Engelleri** kartına öneri olarak gider. Rapora da ayrı bir bölüm olarak eklenir.

### 1.2 Hukuki ve teknik sınırlar: modül neyi iddia etmez?

- **Kusur belirlemez.** Hiçbir çıktı "asli kusur" veya "kusurlu" demez. KTK m.84 ve KTY m.157 değerlendirmesi bilirkişiye ve mahkemeye aittir. Modülün işi teknik görülebilirlik tespitidir. Sorumluluk modülüne otomatik veri aktarılmaz (bkz. §7).
- **Görülebilir olmak algılandığı anlamına gelmez.** 4.29 kartında yazdığı gibi: "Aynanın doğru ayarlanmış olması, sürücünün aynaya baktığının kanıtı değildir. Bir nesnenin aynada teorik olarak görülebilir olması, sürücünün onu fiilen algıladığının kanıtı değildir." Rapor metni bu ayrımı her zaman içerir.
- **R46 alanları asgaridir.** R46 tip onayında aynanın **en az** göstermesi gereken yer düzlemi alanını tanımlar. Gerçek bir ayna genellikle daha geniş alan gösterir. Bu yüzden:
  - Hedef zorunlu alandaysa sonuç "uygun ve doğru ayarlı ayna hedefi göstermeliydi" olur. Bu güçlü bir sonuçtur.
  - Hedef zorunlu alan dışındaysa sonuç **"görülemezdi" değildir**. Sonuç "zorunlu alanda değil; görülebilirlik ancak ölçüm, keşif veya rekonstrüksiyonla belirlenebilir" olur. Modül bu durumda kör alan olduğunu ispatlanmış saymaz. Bilirkişi ölçülmüş gerçek ayna alanı girerse (§3.3) o alan da hesaba katılır.
- **Yer düzlemi tanımı.** R46 alanları **yer seviyesinde** tanımlanır (R46 §15.2.4). Yüksek bir hedefin (motosikletli kaskı, kamyon kasası) üst kısmı daha geniş bir alanda görünebilir. Modül hedefin **yere temas izdüşümünü** değerlendirir, ki bu ihtiyatlı bir yaklaşımdır. Bu sınırlama raporda belirtilir.
- **Mevzuatın uygulanma tarihi.** Bir sınıfın zorunlu olup olmadığı aracın tip onayı ve ilk tescil tarihine göre değişir. Modül tabloyu yönetici ayarından okur ve sürüm etiketini (R46 hangi seri, hangi tarih) rapora yazar. Kesin hüküm vermez, tabloyu "o tarihte yürürlükte olduğu varsayılan" diye niteler.
- **Dışbükey aynada mesafe algısı.** Dışbükey (sınıf IV/V, yolcu tarafı sınıf III) aynalarda sürücüler arkadaki aracın mesafesini olduğundan fazla tahmin eder (Flannagan ve ark., UMTRI-97-32; SAE 980916). Modül hız ve mesafe tahmini yapmaz, yalnızca rapor metnine nitel bir uyarı ekler.
- **Görüş mesafesi ve durma hesabı yapmaz.** Bunlar Görüş Mesafesi – Fren İzi – Hız modülündedir (§7).

---

## 2. Literatür özeti

### 2.1 Türk mevzuatı (birincil kaynak, madde metinleri okundu)

| Kaynak | Hüküm | Modüldeki kullanımı |
|---|---|---|
| **2918 s. KTK m.46/b-c** ([mevzuat.gov.tr – 2918](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.2918.pdf)) | "Şerit değiştirmeden önce gireceği şeritte sürülen araçların emniyetle geçişini beklemek", "trafiği aksatacak veya tehlikeye sokacak şekilde şerit değiştirmemek" | Şerit değiştirme manevrası normu |
| **KTK m.53** | Sağa dönüşte sağ şeride girme, hızı azaltma, dar kavisle dönme | Sağa dönüş manevrası |
| **KTK m.54/a-1** | Geçmeden önce "kendisini takip eden sürücülerin kendisini geçmeye başlamamış olması" | Geçme manevrası (arkanın kontrolü) |
| **KTK m.67/a-c** | Park yerinden çıkarken, yanaşırken, dönerken tehlike yaratmama. Geriye gitmek yalnız yönetmelikteki şartlarla serbest. İşaret verme zorunlu | Parktan çıkış ve geri gitme |
| **KTK m.84 (f), (g), (j)** | Asli kusur halleri: doğrultu değiştirme manevralarını yanlış yapma, şeride tecavüz, manevraları düzenleyen genel şartlara uymama | Yalnız **atıf** olarak gösterilir, modül kusur yazmaz |
| **Karayolları Trafik Yönetmeliği (KTY) m.3/27** (Ek: RG 3/7/2026-33299) ([alomaliye – KTY tam metin .doc](https://www.alomaliye.com/wp-content/uploads/2000/07/karayollari-trafik-03-07-2026.doc)) | **"Sürücü Görüş Alanı":** sürücü koltuğu dikey ve en yüksek sürüş konumundayken sürücünün ön cam, ön yan camlar ve dış aynalar aracılığıyla yolu, trafiği ve çevresini doğrudan veya dolaylı olarak görebildiği alan | Modülün temel tanımı ("doğrudan" ve "dolaylı" ayrımı) |
| **KTY m.63 (ek fıkra RG 3/7/2026-33299)** | Sürücü görüş alanında görüşü engelleyen aksesuar ve eşya yasağı. İstisna: gösterge panelinden en fazla 5 cm yükselti, ön cama monte kamera ve telefon tutucu | Doğrudan görüş engeli notu |
| **KTY m.94/b-c, h, j** | Şerit değiştirme kuralları. Kavşağa yaklaşırken yerleşim yerinde 30 m, yerleşim yeri dışında 150 m içinde şerit değiştirme yasağı. İşaret vermeden şerit değiştirme yasağı | Şerit değiştirme |
| **KTY m.102/a-5** | Sağa dönüşte "karşıya geçen yayalara ve bisiklet yolundaki bisikletlilere geçiş hakkı vermeye" | Ağır vasıta sağa dönüş ile bisiklet/yaya senaryosu |
| **KTY m.103/b-4** | Geçen sürücü "Geçilen araç, geriyi görme aynasından görülünceye kadar geçiş şeridinde ilerlemeye" mecburdur | **Aynaya doğrudan atıf yapan kural.** Geçme sonrası şeride dönüş manevrası |
| **KTY m.137/A-3** | "İşaret verilmeden önce, iç ve dış aynalardan ve gerekli hallerde sürücünün başını çevirip bakması suretiyle ön, arka ve yanlarda trafik durumu kontrol edilir." | **Ana norm:** ayna kontrolü ve omuz kontrolü yükümlülüğü |
| **KTY m.137/B-1** | Kamyon, otobüs, çekici, römorklu aracın geri manevrası sürücünün görüşüne açık alanda emniyetle sağlanamıyorsa **gözcü** bulundurmak zorunludur | Geri manevra; ağır vasıtada kör alan varsa "gözcü gerekli" notu |
| **KTY m.137/B-2-d** | Duraklanan veya parkedilen yerden çıkarken "Görüş alanları dışında kalan yerler varsa veya araçları kamyon, çekici, otobüs veya römork takılı bir araç ise" gözcü bulundurmak | Parktan çıkış |
| **KTY m.157/a-6, a-10** | Asli kusur halleri (KTK m.84 ile aynı) | Yalnız atıf |
| **KTY 1 sayılı cetvel** ("Sağır ve dilsizlerin geriyi görme aynaları veya cihazları") | "En az içte bir, dışta sağda ve solda iki adet bulunacak ve sürücünün ön görüş sahası dışındaki, kendisini ilgilendiren bütün trafik hareketlerini açıkça görmesini sağlayacak … Ayna yerine kameralı sistemler de kullanılabilir." | Özel durum: işitme engelli sürücü |
| **Araçların İmal, Tadil ve Montajı Hakkında Yönetmelik (AİTM)** (RG 26.10.2016/29869) ([alomaliye](https://www.alomaliye.com/2016/10/26/araclarin-imal-tadil-ve-montaji-hakkinda-yonetmelik/)) ve tip onayı mevzuatı | Türkiye'de araç teknik şartları AB/UNECE tip onayı mevzuatına (dolaylı görüş: 2003/97/AT ve UN R46) bağlıdır. KTY m.63'e göre "Karayolu Uygunluk Belgesi" olmayan araç tescil edilmez | **Doğrulanmadı:** AİTM ekinde R46'ya hangi maddeyle atıf yapıldığını tam metinde bulamadım → Açık soru 1 |

### 2.2 UN ECE Regulation No. 46 (dolaylı görüş cihazları)

Kaynak: UN R46, 02 seri değişiklikleri, Ek 4'e kadar (EUR-Lex 42010X0710(06) yeniden yayımı, [lexaris.de](https://lexaris.de/book/version/documentflat/head/2049484)). Daha yeni seri: [EUR-Lex 2014/46](https://eur-lex.europa.eu/eli/reg/2014/46/oj/eng). 2003/97/AT direktifi aynı alanları içerir ([legislation.gov.uk 2003/97](https://www.legislation.gov.uk/eudr/2003/97/contents)). AB GSR 2019/2144 Ek II, B13 satırı R46'yı tüm yeni araçlar için 6.7.2022'den itibaren zorunlu tutar.

**Sürücünün göz noktaları (§12.1).** İki nokta, aralarında 65 mm, sürücü koltuğunun **R noktasının 635 mm üstünde**. Doğru parçası araç boyuna orta düzlemine diktir. Orta noktası sürücü oturma yerinden geçen düşey boyuna düzlemdedir.

**Asgari görüş alanları (§15.2.4).** Alanlar düz, yatay yol üzerindedir. Mesafeler göz noktalarından geçen dik düzleme göre ölçülür. "Yan sınır" aracın o taraftaki en dış noktasından geçen boyuna düzlemdir.

| Sınıf | Konum | Alan (yer seviyesi) |
|---|---|---|
| I | İç ayna | 20 m genişlik (orta düzleme simetrik), göz noktalarının **60 m** gerisinden ufka |
| II | Ana dış ayna (büyük), her iki yan | 5 m genişlik, **30 m** geriden ufka. Ayrıca göz düzleminin **4 m** gerisinden başlayan 1 m genişlikte şerit |
| III | Ana dış ayna (küçük), her iki yan | 4 m genişlik, **20 m** geriden ufka. Ayrıca **4 m** geriden başlayan 1 m şerit |
| IV | Geniş açılı, her iki yan | 15 m genişlik, **10 m ile 25 m** arası. Ayrıca **1,5 m** geriden başlayan 4,5 m şerit |
| V | Yakın alan, yolcu tarafı | Yan sınırdan itibaren 2 m genişlik, göz düzleminin 1,75 m gerisi ile 1 m önü arası (tampon daha yakınsa tampona kadar) |
| VI | Ön ayna | Aracın en ön noktasından 2000 mm ileriye. Sürücü tarafı dış düzleminden yolcu tarafında 2000 mm ötesine kadar. (§15.2.4.6.2: Sürücü önde 300 mm'lik çizgiyi 1200 mm yükseklikte doğrudan görebiliyorsa sınıf VI zorunlu değil) |
| VII | L kategorisi (gövdeli) | Sürücü tarafı 2,5 m genişlik, 10 m'den itibaren. Yolcu tarafı 4 m genişlik, 20 m'den itibaren |

**Kategoriye göre zorunlu sınıflar (§15.2.1.1.1).** Kaynak metindeki tablo düzgün okunamadı. Aşağıdaki eşleme okunabildiği kadarıyla verilmiştir. Uygulamadan önce **resmî metinle doğrulanacak** (Açık soru 2).

| Kategori | I | II | III | IV | V | VI |
|---|---|---|---|---|---|---|
| M1, N1 | zorunlu | isteğe bağlı (III yerine geçebilir) | zorunlu, sürücü ve yolcu tarafı | isteğe bağlı | isteğe bağlı | isteğe bağlı |
| M2, M3 | isteğe bağlı | zorunlu, iki taraf | — | isteğe bağlı | isteğe bağlı | isteğe bağlı |
| N2 ≤ 7,5 t | isteğe bağlı | zorunlu, iki taraf | — | zorunlu, iki taraf (V takılabiliyorsa) | zorunlu, yolcu tarafı (şartlı) | isteğe bağlı |
| N2 > 7,5 t, N3 | isteğe bağlı | zorunlu, iki taraf | — | zorunlu, iki taraf | zorunlu, yolcu tarafı | zorunlu (öne kumandalı araçlarda) |

- §15.2.1.1.2: Kamera-monitör sistemi aynı görüş alanını sağlıyorsa sınıf V veya VI aynanın yerine geçebilir.
- Küresel aynada asgari eğrilik yarıçapı (§6.1.2.2.4): I, II ve III için 1200 mm; IV ve V için 300 mm; VI için 200 mm. Modül bu bilgiyi yalnız rapor metnindeki "dışbükey ayna" notunda kullanır.
- İrlanda RSA: 7,5 t üstü ağır vasıtalarda sınıf VI ("cyclops") ayna 2012'den beri zorunlu. 2024 Temmuz'dan itibaren kör nokta ve hareket başlatma bilgi sistemleri de zorunlu ([rsa.ie](https://www.rsa.ie/road-safety/road-users/professional-drivers/vehicle-safety-legislation/heavy-commercial-vehicles/mirrors)).

### 2.3 Doğrudan görüş: UN R125 ve UN R167

- **UN R125 (M1 ön görüş alanı)** (ADR 93/00 Ek A'daki birebir kopya, [legislation.gov.au](https://www.legislation.gov.au/F2018L01521/asmade/2018-10-31/text/original/epub/OEBPS/document_1/document_1.html)):
  - Sürücünün 180° ön doğrudan görüş alanı (§1.1, §5.1.3).
  - Her A sütununun engel açısı **≤ 6°**, zırhlı araçta ≤ 10° (§5.1.2).
  - Ölçüm planda E2 ve E3/E4 göz noktalarından yapılır (§5.1.2.1). Kesitler Pm'den +2° ve −5° eğimli düzlemlerde alınır.
  - Ön camda 17° sol ve sağ yatay referans noktaları vardır (§5.1.1).
- **UN R167 (ağır vasıta doğrudan görüş).** AB 2019/2144 m.9(5): M2, M3, N2 ve N3 araçlar "sürücü koltuğundan savunmasız yol kullanıcılarının doğrudan görülebilirliğini … sürücünün önündeki ve yanındaki kör noktaları mümkün olan en büyük ölçüde azaltarak" artıracak şekilde tasarlanır ([legislation.gov.uk 2019/2144 m.9](https://legislation.gov.uk/eur/2019/2144/article/9/adopted)). Ek II B9 satırı: yeni tipler için 7.1.2026, tüm yeni araçlar için 7.1.2029 ([Ek II](https://legislation.gov.uk/eur/2019/2144/annex/II/2020-12-31)). R167 göz noktası E2 için 2023/2590 metnine bakılabilir ([EUR-Lex 2023/2590](https://eur-lex.europa.eu/eli/reg_del/2023/2590)). R167'nin hacim ve puan ölçütleri modülde **hesaplanmaz**, yalnız atıf olarak geçer.
- **A sütunu literatürü:**
  - Quigley, Cook ve Tait (Loughborough, 2001): A sütunu yakınına konan hedeflerin yaklaşık üçte biri fark edilmemiş, engel açısı 0–6° aralığında ([dspace.lboro.ac.uk/2134/519](https://dspace.lboro.ac.uk/2134/519)).
  - Binoküler engel geometrisi: sütun göz aralığından genişse gizlenen bölge mesafeyle büyür ([Cognitive Research 2021, Şekil 4](https://pmc.ncbi.nlm.nih.gov/articles/PMC7991007/figure/Fig4)).
  - Wade ve Hammond, Mn/DOT 2002-16 ([lrrb.org](https://www.lrrb.org/pdf/200216.pdf)).
  - SAE 2017-26-0012: J941 göz elipsi ile A ve B sütunu engel açısı ölçümü ([SAE](https://saemobilus.sae.org/papers/automotive-vision-obstruction-assessment-driver-2017-26-0012)).

### 2.4 Kör nokta bilgi sistemleri (GSR)

- AB 2019/2144 m.9(3): M2, M3, N2 ve N3 araçlar "aracın önüne veya yolcu tarafına çok yakın bulunan yayaları ve bisikletlileri tespit edebilen" ve uyaran sistemlerle donatılır.
- Ek II, B5 (yaya ve bisikletli çarpışma uyarısı) ve B6 (kör nokta bilgi sistemi, UN R151): yeni tipler için 6.7.2022, tüm yeni araçlar için 7.7.2024. B7 (geri hareket tespiti) aynı tarihlerde.
- UN R159 (hareket başlatma bilgi sistemi, MOIS) Ek I'e 2022 değişikliğiyle eklendi ([EUR-Lex 2022/1398](https://eur-lex.europa.eu/eli/reg_del/2022/1398/oj/eng/pdf)).
- UN R151 bisikletli için yolcu tarafında bilgi sinyali ve dönüşte uyarı sinyali ister ([VDA – Turn assist](https://www.vda.de/en/topics/innovations/safety/turn-assist)).
- TfL'ye göre R151 aracın hemen yanında yaklaşık 900 mm'lik bir şeridi kapsamaz ([TfL PSS BSIS](https://content.tfl.gov.uk/tfl-pss-technical-specification-bsis-acc.pdf)).
- **R151 algılama bölgesinin sayısal sınırları birincil metinden doğrulanamadı.** Modül BSIS bölgesini hesaplamaz. Yalnız "araçta BSIS/MOIS var mıydı, çalışıyor muydu" girdisini sorar ve rapora yazar (Açık soru 3).

### 2.5 Ağır vasıta kör alanı ve savunmasız yol kullanıcıları

- Volvo FH denemesi: doğru ayarlı IV, V ve VI sınıfı aynalar öngörülen alanları gösterir, ancak sınıf V ayna ile yan camlar arasında kör alan kalır ([core.ac.uk 288383557](https://core.ac.uk/download/288383557.pdf)).
- Loughborough sayısal insan modeli çalışması: sınıf V ve VI aynaların kapsadığı alanı ve kör hacimleri R46 asgari alanlarına göre gösterir ([repository.lboro.ac.uk](https://repository.lboro.ac.uk/articles/The_use_of_volumetric_projections_in_Digital_Human_Modelling_software_for_the_identification_of_large_goods_vehicle_blind_spots/9349388/files/16958474.pdf)).
- Transport & Environment (2016): aynadaki görüntü bozuktur ve bisikletli çoğu kez kısmen görünür. Sağa dönüş kazaları birçok ülkede bisikletli ölümlerinin büyük payını oluşturur ([T&E briefing](https://transportenvironment.org/uploads/files/2016_07_Trucks_direct_vision_briefing_FINAL_0.pdf)).
- NHTSA/SAE 951010: sağ taraf kör alanı şerit değiştirme ve birleşme kazalarıyla ilişkilidir ([nhtsa.gov](https://www.nhtsa.gov/sites/nhtsa.dot.gov/files/sae951010.pdf)).
- BTS/ROSAP: sürücü görüşünde en öncelikli iyileştirme alanı kabinin hemen sağıdır ([rosap 12299](https://rosap.ntl.bts.gov/view/dot/12299/dot_12299_DS1.pdf)).

### 2.6 Ayna kontrol davranışı (zaman parametreleri)

Lee, Olsen ve Wierwille (2004), *A Comprehensive Examination of Naturalistic Lane-Changes*, NHTSA DOT HS 809 702 ([rosap.ntl.bts.gov/view/dot/4191](https://rosap.ntl.bts.gov/view/dot/4191)). Rapor metni okundu:

- **Kontrol penceresi.** Göz hareketleri şerit değiştirmenin başlangıcından (t0) önceki **3 s** içinde incelenmiştir. Bu aralık Mourant ve Donohue (1974) tarafından şerit değiştirme kararı için kritik dönem olarak belirlenmiştir. → Modülde varsayılan **kontrol penceresi = 3,0 s** (yönetici ayarı).
- **Ayna bakma olasılıkları.** Sola şerit değiştirmede iç ayna 0,52 ve sol ayna 0,52. Sağa şerit değiştirmede iç ayna 0,55 ve sağ ayna yalnız 0,21. Yalnız rapor metninde bağlam olarak kullanılır, hesapta kullanılmaz.
- **Bakış süresi.** Aynaya bakış süresi literatürde 0,8–1,6 s arasındadır (ortalama 1,1 s). Sol aynada ortalama 1,10 s (SS 0,3), %5'lik değer 0,68 s, %95'lik değer 1,65 s (Rockwell 1988; Taoka 1990). Sağ aynada 1,21 s, iç aynada 0,75 s. Arkaya (kör nokta) bakış en az 0,8 s gerektirir. → Modülde "asgari anlamlı görünme süresi" eşiği varsayılan **0,68 s** (Taoka %5'lik değeri, yönetici ayarı). Bu eşik, hedefin pencere içinde zorunlu alanda kaldığı sürenin bir ayna bakışına yetip yetmediğini **nitel** olarak etiketler.
- Ortalama şerit değiştirme süresi 6,28 s (tek şerit), bütün şerit değiştirmelerde 9,07 s. Yalnız bilgi amaçlı.

### 2.7 Ayna ayarı ve geometri

- Platzer, SAE 950601 (1995), *The Geometry of Automotive Rearview Mirrors — Why Blind Zones Exist and Strategies to Overcome Them* ([SAE](https://saemobilus.sae.org/content/950601/)): dış aynalar dışa doğru ayarlanırsa yan kör bölge büyük ölçüde kapanabilir. Modül "doğru ayarlı" kavramını **R46 asgari alanını sağlayan ayar** olarak tanımlar. Platzer tipi ayar varsayılmaz.
- Dışbükey aynalarda mesafe algısı: Flannagan, Sivak ve ark., UMTRI-97-32 ([deepblue](https://deepblue.lib.umich.edu/items/f8c0ae89-893f-44f1-a5c5-e2ccdadddebf)); SAE 980916 ([SAE](https://papers.sae.org/publications/technical-papers/content/980916/)). Büyük yarıçapta bile yaklaşık %8 fazla tahmin bulunmuştur.

### 2.8 Yargıtay uygulaması

Bu aşamada içtihat taraması yapılmadı. Arama motoru sonuçları birincil karar metnine ulaşmadı. Yargıtay kararlarında "ayna kontrolü yapmadan şerit değiştirme" ve "ağır vasıtanın sağa dönüşte bisikletliyi görmemesi" olayları genellikle KTK m.84/f-j kapsamında değerlendirilir. Bu bilgi **doğrulanmadı** ve modülde kullanılmaz (Açık soru 9).

---

## 3. Girdiler

### 3.1 Mevcut alanlar (yeniden kullanılır, yeniden sorulmaz)

| Alan | Yol | Kullanım |
|---|---|---|
| Araç cinsi | `araclar[i].cinsi` (5.1) | UN kategorisi eşlemesi (§6, tablo T3) |
| Kaza öncesi hareket (v1) | `araclar[i].kazaOncesiHareket` | Manevra türü için ön öneri (yalnız doluysa) |
| Dikiz ayna durumu (v1) | `araclar[i].dikizAynaDurumu` | Teknik durum için ön öneri |
| Kör nokta ve görüş engelleri | `yolCevre.korNokta` (3.17) | "Araç ayna / görüş sistemi kapsamı dışındaki kör alan" ve "Araç A/B/C sütunu…" seçenekleri raporda çapraz kontrol |
| Cam filmi | `araclar[i].camFilmi` (5.37) | Doğrudan görüş notu (yan cam filmi varsa uyarı) |
| Sinyal lambaları | `araclar[i].sinyalLambalari` (5.36) | Bilgi amaçlı (işaret verme, KTY m.137/A-1) |
| Gabari ve yükleme | `araclar[i].gabariYukleme` (5.11) | "Yan taşma" seçiliyse yan sınır kayar → uyarı |
| Sürücü tepki süresi | `suruculer[i].gfh.tepkiSuresi`, yoksa `settings.gfh.tepkiSuresi` | Görünür hale geldikten sonra kalan süre ile karşılaştırma (yalnız bilgi) |
| Yaya ve yolcu listeleri | `yayalar[]`, `araclar[]` | Hedef seçimi (hedef = başka araç j veya yaya k) |
| 4.29 kart seçimleri | `factorEntries` (`arac-st02.arac-aynalari-ve-dolayli-gorus-sistemleri`) | Varsa ayna türü, durum ve ayar seçimleri modül girdisine **öneri** olarak okunur. İki yönlü yazma yapılmaz |

### 3.2 Yeni alanlar

Veri Girişi › 5. Araçlar altında katlanır "Ayna Görüş Analizi" alt bölümü açılır. Yol: `araclar[i].ayna.*`. Şablon (Excel) ve "Etkili olabilir" işareti GFH'deki `GFH_SABLON_ALANLARI` desenine göre bir `AYNA_SABLON_ALANLARI` listesinden üretilir.

**a) Araç ve sürücü geometrisi** (araç i, gözlemci):

| Anahtar | Etiket | Birim | Not |
|---|---|---|---|
| `kategori` | UN araç kategorisi | M1/M2/M3/N1/N2a(≤7,5 t)/N2b(>7,5 t)/N3/L/T/Diğer | Boşsa `cinsi`den tablo T3 ile önerilir. Kamyonda kütle ayrımı için elle seçim gerekir |
| `ilkTescilTarihi` | İlk tescil / tip onay tarihi | tarih | Mevzuat sürümü notu için |
| `direksiyonSolda` | Direksiyon solda | evet/hayır | Varsayılan evet. Sağdaysa sol ve sağ yer değiştirir (R125 §1.2 benzeri tersine çevirme) |
| `genislik` | Araç genişliği (aynalar hariç) | m | Ruhsat veya teknik belgeden |
| `uzunluk` | Araç (kombinasyon) uzunluğu | m | Geri manevra ve VI sınıfı için |
| `gozYanMesafe` | Göz orta noktası – sürücü tarafı yan düzlemi | m | Ölçüm veya üretici verisi |
| `gozOnMesafe` | Göz düzlemi – aracın en ön noktası | m | Sınıf VI ve ön doğrudan görüş için |
| `gozYukseklik` | Göz yüksekliği (yerden) | m | İsteğe bağlı. Yalnız pencere alt kenarı hesabında |
| `pencereAltYukseklik` | Yolcu tarafı yan cam alt kenarı yüksekliği | m | İsteğe bağlı (ağır vasıta) |
| `aSutunuAcisi` | Ölçülmüş A sütunu engel açısı (sol/sağ) ve yönü | ° | İsteğe bağlı. Boşsa hesaplanmaz, yalnız R125 sınırı (6°) not edilir |

**b) Ayna ve sistem envanteri** (her satır: sınıf × taraf). Satırlar 4.29 kartının AYN-01…AYN-37 kodlarıyla eşlenir.

| Alan | Seçenekler |
|---|---|
| `aynalar[].sinif` | I, II, III, IV, V, VI, Kamera-monitör (CMS), BSIS (R151), MOIS (R159), Diğer |
| `aynalar[].taraf` | sol / sağ / iç / ön |
| `aynalar[].durum` | Mevcut ve işlevsel (AYN-11) · Kısmen işlevsel (AYN-12) · Eksik (AYN-13) · Kırık/çatlak (AYN-14) · Görüntü bozuk (AYN-15) · … · Kaza kaynaklı hasar (AYN-21) · Kaza öncesi durum belirlenemedi (AYN-22) |
| `aynalar[].yuzey` | Görüş açık (AYN-23) … Belirlenemedi (AYN-31) |
| `aynalar[].ayar` | Uygun ayarlı (AYN-32) · Kısmen (AYN-33) · Yetersiz (AYN-34) · Görüş alanı dışına yönelmiş (AYN-35) · Kaza nedeniyle değişmiş (AYN-36) · Belirlenemedi (AYN-37) |
| `aynalar[].olculenAlan` | İsteğe bağlı: ölçülmüş gerçek görüş alanı çokgeni (araç koordinatlarında köşe listesi, m). Keşifte işaretlenip ölçüldüyse |

**c) Olay ve konum verisi** (her analiz satırı = gözlemci araç i × hedef):

| Anahtar | Etiket | Birim |
|---|---|---|
| `analizler[].hedef` | Hedef: `araclar[j]` / `yayalar[k]` / serbest ("bisikletli", "motosiklet"…) | — |
| `analizler[].hedefTur` | Araç / motosiklet / bisikletli / yaya / engel | — |
| `analizler[].manevra` | Düz seyir (AYN-48) · Sağ şerit değişimi (AYN-49) · Sol şerit değişimi (AYN-50) · Sağa dönüş (AYN-51) · Sola dönüş (AYN-52) · Geri hareket (AYN-53) · Parktan çıkış (AYN-54) · Yol kenarından hareket (AYN-55) · Sollama (AYN-56) · Sollama sonrası şeride dönüş (AYN-57) | — |
| `analizler[].x0`, `y0` | Hedefin manevra başlangıcında (t0) göz noktasına göre konumu. x ileri +, y sola + | m |
| `analizler[].vx`, `vy` | Hedefin gözlemci araca göre bağıl hızı (sabit kabul) | km/s (iç hesapta m/s) |
| `analizler[].hedefYukseklik` | Hedefin görülecek en üst noktası (ör. bisikletli başı) | m (isteğe bağlı) |
| `analizler[].veriKaynagi` | Kamera / kroki-ölçekli plan / keşif / tanık / EDR / varsayım | — |
| `analizler[].pencere` | Kontrol penceresi (boşsa ayar: 3,0 s) | s |

Konum ve hız girişini kolaylaştırmak için GFH ve kaçınma modüllerindeki "alınan yol / zaman" değerlerinden bağıl hız önerilebilir. Bu öneriler yalnız bilgi amaçlıdır ve kopyalanmaz (§7).

### 3.3 Koordinat sistemi (araç i'ye bağlı, plan görünüş)

- Orijin: sürücü göz noktalarının orta noktasının yere izdüşümü (R46 §12.1).
- x ekseni: araç boyuna ekseni, **ileri pozitif**. "Göz düzleminin d m gerisi" x = −d demektir.
- y ekseni: **sola pozitif**.
- Direksiyon solda olduğunda:
  - Sürücü (sol) yan düzlemi: `y_L = +gozYanMesafe`
  - Yolcu (sağ) yan düzlemi: `y_R = gozYanMesafe − genislik`
  - Ön düzlem: `x_F = +gozOnMesafe`
- Direksiyon sağda olduğunda y'nin işareti ters çevrilir ve "sürücü tarafı" ile "yolcu tarafı" etiketleri yer değiştirir.

---

## 4. Hesap yöntemi

Tüm fonksiyonlar `compute.ts` içinde saf (pure) olacak. Birimler: m, s, derece. Hızlar girişte km/s olarak alınır, hesapta `v/3,6` ile m/s'ye çevrilir.

### Adım 1: UN kategorisi ve zorunlu sınıflar

1. `kategori = araclar[i].ayna.kategori || T3[cinsi]`. Eşlenemezse sonuç "belirlenemedi" olur ve uyarı verilir.
2. `zorunlu = T2[kategori]`. T2, R46 §15.2.1.1.1'den gelir ve yönetici tarafından düzenlenebilir. Her satırda sınıf, taraf ve "zorunlu / isteğe bağlı / yerine geçebilir" bilgisi bulunur.
3. **Teknik uygunluk (soru A)**, zorunlu her (sınıf, taraf) için:
   - envanterde yoksa → `EKSİK`
   - durum ∈ {Eksik, Kırık/çatlak, Görüntü bozuk, Sabitlenemiyor, Kamera arızalı…} → `İŞLEVSİZ`
   - durum ∈ {Kısmen işlevsel} veya yüzey kirli/buğulu → `KISMEN`
   - durum = "Kaza kaynaklı hasar" → `KAZA SONRASI HASAR` (olay anı durumu ayrıca sorulur)
   - aksi halde → `UYGUN`

   CMS satırı V veya VI sınıfının yerine sayılır (R46 §15.2.1.1.2), ancak işlevsel olmalıdır.

### Adım 2: Zorunlu görüş alanı çokgenleri (soru B)

Her sınıf ve taraf için yer düzleminde bir veya iki dikdörtgen tanımlanır. `T1` tablosu bu dikdörtgenleri parametrik olarak tutar: `{genislik w, basla d1, bitis d2 | ∞}`. Taraf `s ∈ {sol, sağ}` için yan düzlem `y_s`, dışa doğru birim yön `n_s` (sol için +1, sağ için −1) olsun:

```
Dikdörtgen(w, d1, d2) = { (x, y) :  −d2 ≤ x ≤ −d1  ve  0 ≤ n_s·(y − y_s) ≤ w }
```

`d2 = ∞` için alt sınır yoktur ("ufka kadar"). Hesapta `−∞` alınır.

| Sınıf | Dikdörtgenler (R46 02 seri §15.2.4) |
|---|---|
| II | (w = 5, d1 = 30, d2 = ∞) ∪ (w = 1, d1 = 4, d2 = ∞) |
| III | (w = 4, d1 = 20, d2 = ∞) ∪ (w = 1, d1 = 4, d2 = ∞) |
| IV | (w = 15, d1 = 10, d2 = 25) ∪ (w = 4,5, d1 = 1,5, d2 = 10) |
| V (yolcu tarafı) | (w = 2, d1 = −1, d2 = 1,75). Yani x ∈ [−1,75, +1]; tampon daha yakınsa üst sınır `min(1, x_F)` |
| VI (ön) | x ∈ [x_F, x_F + 2]; y ∈ [y_R − 2, y_L] (direksiyon solda) |
| I (iç) | x ≤ −60; \|y − y_c\| ≤ 10, burada y_c araç orta düzlemi = (y_L + y_R)/2 |

Not: Sınıf II ve III'teki 1 m'lik şerit, ana alanın içinde kalan dar bir başlangıç şerididir. İki dikdörtgenin birleşimi kullanılır.

**Ölçülmüş alan.** `olculenAlan` girilmişse o çokgen R46 asgari alanından **ayrı** bir katman olarak eklenir. Etiketi "ölçülen" olur. "Zorunlu alan" sonucunu değiştirmez.

**Görüş katkısı.** (sınıf, taraf) satırı yalnız teknik durumu `UYGUN` veya `KISMEN` ise ve ayarı "Yetersiz", "Görüş alanı dışına yönelmiş" ya da "Kaza nedeniyle değişmiş" **değilse** "fiilen sağlanan" sayılır. Aksi halde iki ayrı sonuç üretilir:
- (i) **Varsayımsal sonuç:** uygun ve doğru ayarlı ayna olsaydı ne görülürdü (zorunlu alan).
- (ii) **Fiilî sonuç:** mevcut durumda ne görülebilirdi (o satır yok sayılır).

Bu ayrım "doğru ayarlı ayna hedefi gösterir miydi?" sorusunun doğrudan cevabıdır.

### Adım 3: Hedefin hareketi ve alan içinde kalma süreleri (soru C)

Manevra başlangıcından τ saniye önce hedefin konumu (bağıl hız sabit kabul edilir):

```
x(τ) = x0 − vx·τ ,   y(τ) = y0 − vy·τ ,     τ ∈ [0, P]   (P = kontrol penceresi, s)
```

Her dikdörtgen eksenlere hizalı olduğu için içinde kalınan τ aralığı kapalı biçimde çözülür (doğru–kutu kesişimi, "slab" yöntemi):

```
x için: τ ∈ [(x0 − xmax)/vx , (x0 − xmin)/vx]   (vx < 0 ise uçlar yer değiştirir; vx = 0 ise x0 ∈ [xmin, xmax] koşulu)
y için: aynı biçimde
aralık = x-aralığı ∩ y-aralığı ∩ [0, P]
```

Her sınıf için aralıkların birleşimi alınır, sonra bütün fiilen sağlanan sınıflar birleştirilir. Çıktılar:
- `T_zorunlu`: pencere içinde en az bir zorunlu ayna alanında geçen toplam süre (s)
- `T_dışında` (**R46 asgari görüş alanı dışında geçen süre**): P − (ayna alanları ∪ ön doğrudan görüş), alt sınır 0. Bu süre hiçbir yerde "kör alan / görülemez" diye adlandırılmaz.
- `τ_giriş`, `τ_çıkış`: alanlara giriş ve çıkış anları (t0'a göre, s)
- t0 anındaki durum: hedef hangi alanlarda?

### Adım 4: Doğrudan görüş

1. **Ön sektör.** Göz noktasından hedefe yön açısı `θ = atan2(y, x)` (derece). x ekseni 0°, sola pozitif.
   - |θ| ≤ θ_ön ise hedef ön doğrudan görüş sektöründedir. θ_ön varsayılanı 90°'dir (R125'teki 180° ön görüş alanı, yalnız M1 için tanımlı). Diğer kategorilerde aynı değer kullanılır, ancak "varsayım" etiketi alır.
   - θ_ön < |θ| ≤ θ_omuz ise "omuz kontrolü (baş çevirme) gerektiren bölge"dir. KTY m.137/A-3 bu durumda "gerekli hallerde başını çevirip bakmak" der. θ_omuz için **varsayım** olarak 135° önerilir (yönetici ayarı). Kaynak bulunamadı (Açık soru 5).
   - |θ| > θ_omuz ise yalnız iç ayna veya aynalarla görülebilir bölgedir.
2. **A sütunu.** `aSutunuAcisi` ölçülmüşse ve hedef yönü bu açısal aralıktaysa sonuç "A sütunu arkasında" olur. Hareketli hedefin bu aralıkta kaldığı süre Adım 3'teki yöntemle açısal olarak hesaplanır. Ölçülmemişse hesap yapılmaz. Rapor yalnız R125 §5.1.2'deki 6° sınırını ve Quigley ve ark. bulgusunu (yakın hedeflerin yaklaşık 1/3'ü fark edilmedi) not eder.
3. **Pencere alt kenarı (ağır vasıta, yakın alan).** Bu düz bir benzer üçgen geometrisidir; R46 §15.2.4.6.2'deki 1200 mm yükseklik ölçütü de aynı mantıkla kurulmuştur. `gozYukseklik = He`, `pencereAltYukseklik = Hs`, gözden yan cama yatay mesafe `ds = |y_R|` olsun.
   - Görüş çizgisinin yere değdiği yanal mesafe: `d_g = ds · He / (He − Hs)`
   - Yanal mesafesi `dt` olan hedefin görülmesi için gereken asgari yükseklik: `h_gerek(dt) = He − (He − Hs) · dt / ds`
   - `hedefYukseklik > h_gerek` ise hedefin üst kısmı yan camdan doğrudan görülebilir. Görünen yükseklik `hedefYukseklik − h_gerek` raporlanır.

### Adım 5: Sınıflandırma (soru D'nin teknik kısmı)

| Etiket (varsayılan) | Koşul |
|---|---|
| **G1 — Zorunlu ayna alanında görülebilir** | Pencerenin tamamında `T_zorunlu + T_doğrudan ≥ P − ε` (ε = 0,05 s) |
| **G2 — Kısmen görülebilir** | 0 < `T_zorunlu + T_doğrudan` < P. Alt etiket: süre ≥ `t_bakış_min` ise "bir ayna bakışı için yeterli süre", değilse "kısa süreli görünürlük" |
| **G3 — R46 asgari görüş alanı dışında — kör alan olasılığı (ölçüm/keşif gerekli)** | Pencere boyunca hiçbir zorunlu alanda değil ve ön doğrudan sektörde değil. Rapor metni "görülemezdi" **demez**: "R46 asgari alanı dışında; görülebilirlik ölçüm/keşif ile belirlenebilir" der |
| **G4 — Teknik eksiklik nedeniyle görülemez** | Varsayımsal sonuç G1 veya G2, fiilî sonuç G3 (zorunlu ayna eksik, kırık veya yanlış ayarlı) |
| **G0 — Belirlenemedi** | Konum, hız veya kategori eksik |

Ek bayraklar:
- `gozcuGerekli`: manevra = geri hareket veya parktan çıkış **ve** kategori ∈ {M2, M3, N2, N3, römorklu} **ve** hedef G3 bölgesinde → KTY m.137/B-1 ve B-2-d notu.
- `omuzKontrolu`: hedef pencerede omuz bölgesindeyse → KTY m.137/A-3 notu.
- `tepkiBilgisi`: hedef son kez zorunlu alana girdiği andan t0'a kadar geçen süre ile `tepkiSuresi` (GFH ayarı) karşılaştırması. Yalnız bilgi amaçlıdır, kaçınma hükmü verilmez.

### Adım 6: Çalışılmış sayısal örnekler (altın test olacak)

**Örnek 1: M1 otomobil, sola şerit değiştirme, arkadan gelen motosiklet**

Girdiler:
- Kategori M1, direksiyon solda, `genislik = 1,80 m`, `gozYanMesafe = 0,40 m` → y_L = +0,40, y_R = −1,40.
- Zorunlu sınıflar: I, III sol, III sağ. Hepsi mevcut, işlevsel ve uygun ayarlı.
- Hedef: motosiklet. Komşu şerit merkezi araç merkezinden 3,5 m solda: araç merkezi y = −0,50 → hedef y0 = 3,0 m. Konum x0 = −8,0 m.
- Bağıl hız: motosiklet 20 km/s daha hızlı ve yaklaşıyor → vx = +5,556 m/s, vy = 0.
- P = 3,0 s.

Hesap:
- Hedef yolu: x(τ) = −8,0 − 5,556·τ. τ = 3 s'de x = −24,67 m.
- Sınıf III sol, ana dikdörtgen: x ≤ −20, y ∈ [0,40; 4,40]. y = 3,0 bu aralıkta. x ≤ −20 koşulu τ ≥ (20 − 8)/5,556 = **2,16 s** verir.
- 1 m şerit: y ∈ [0,40; 1,40]. y = 3,0 bu şeritte değil.
- Sınıf I: x ≤ −60. Pencerede bu koşul sağlanmıyor.
- Doğrudan görüş: t0'da θ = atan2(3,0; −8,0) = **159,4°**. Bu θ_ön (90°) ve θ_omuz (135°) değerlerinin dışında, yani pencere boyunca hedef doğrudan sektörde değil.
- Sonuç: T_zorunlu = 3,0 − 2,16 = **0,84 s** (τ ∈ [2,16; 3,0]). R46 asgari görüş alanı dışında geçen süre = **2,16 s** (son 2,16 s).
- Etiket: **G2 — Kısmen görülebilir**, alt etiket "bir ayna bakışı için yeterli süre" (0,84 ≥ 0,68).
- Bayrak: son 2,16 s'de hedef R46 sınıf III asgari alanı dışında ve omuz kontrolü gerektiren bölgenin de arkasında (KTY m.137/A-3 notu).

Rapor cümlesi (şablon §5.3 ile): "… motosiklet şerit değiştirme başlangıcından 3,0 s önce ile 2,16 s önce arasında (0,84 s) sol dış aynanın (Sınıf III) asgari görüş alanında bulunmaktadır. Son 2,16 s'de ise UN R46 asgari alanı dışındaki yan bölgede kalmıştır …"

**Örnek 2: N3 çekici, sağa dönüş, sağ yanında bisikletli**

Girdiler:
- Kategori N3, direksiyon solda, `genislik = 2,55 m`, `gozYanMesafe = 0,60 m` → y_L = +0,60, y_R = −1,95.
- Zorunlu sınıflar: II (iki taraf), IV (iki taraf), V (sağ), VI. Hepsi uygun.
- Bisikletli: x0 = −1,0 m. Yan düzlemden 0,9 m dışarıda → y0 = −2,85 m.
- Bağıl hız: bisikletli 15 km/s, çekici 10 km/s → vx = +1,389 m/s, vy = 0.
- P = 3,0 s.
- `gozYukseklik = 2,40 m`, `pencereAltYukseklik = 1,90 m`, `hedefYukseklik = 1,70 m`. Bu değerler yalnız örnek içindir, varsayılan değildir.

Hesap (x(τ) = −1,0 − 1,389·τ):

| Alan | Koşul | τ aralığı |
|---|---|---|
| V sağ: x ∈ [−1,75; +1,0], y ∈ [−3,95; −1,95] | x ≥ −1,75 | τ ∈ **[0; 0,54] s** |
| IV sağ şerit: x ∈ [−10; −1,5], y ∈ [−6,45; −1,95] | −10 ≤ x ≤ −1,5 | τ ∈ **[0,36; 3,0] s** (pencere ile sınırlı; tam aralık 6,48 s'ye kadar) |
| II sağ 1 m şerit: x ≤ −4, y ∈ [−2,95; −1,95] | x ≤ −4 | τ ∈ **[2,16; 3,0] s** |
| II sağ ana alan: x ≤ −30 | — | pencere dışında (τ ≥ 20,88 s) |

- Birleşim [0; 3,0] → T_zorunlu = **3,0 s** → **G1 — Zorunlu ayna alanında görülebilir.**
- Doğrudan görüş, pencere alt kenarı:
  - ds = 1,95 m → d_g = 1,95 · 2,40 / 0,50 = **9,36 m**
  - dt = 2,85 m → h_gerek = 2,40 − 0,50 · 2,85 / 1,95 = **1,669 m**
  - hedefYukseklik 1,70 m > 1,669 m → yan camdan yalnız **yaklaşık 3 cm** görünebilir (pratikte görülemez). Bu sonuç ayna alanlarının önemini gösterir.
- Bayrak: KTY m.102/a-5 notu (bisiklet yolundaki bisikletliye geçiş hakkı).

**Örnek 3: Teknik eksiklik (G4).** Örnek 2'de sınıf V ayna "Kırık/çatlak" ve sınıf IV "Görüş alanı dışına yönelmiş" olsun.
- Fiilî birleşim yalnız II şeridini içerir: [2,16; 3,0] → 0,84 s → fiilî sonuç G2.
- Varsayımsal sonuç G1'dir.
- G4 etiketi, varsayımsal sonuç G1/G2 iken fiilî sonucun G3 olmasını gerektirir. Burada fiilî sonuç G2 olduğu için etiket "G2 (teknik eksiklikle azalmış)" olur ve iki sonuç birlikte raporlanır.
- Test bu ayrımı doğrular.

**Örnek 4: Kenar durumları.**
- vx = 0 iken hedef sabit, slab yönteminin dejenere durumu.
- Hedef tam sınırda (y = y_s + w): kapalı aralık kabul edilir.
- Direksiyon sağda: y aynalanır, sonuçlar simetrik olmalıdır.
- Kategori boş ve cins "Kamyon" ise N2 ve N3 ayrılamaz → G0 ve "kategori seçiniz" uyarısı.

---

## 5. Çıktılar

### 5.1 Hesaplanan değerler

Her analiz (araç i × hedef) için:
- `kategori`, `zorunluSiniflar[]`, `teknikUygunluk[] {sinif, taraf, durum}` (soru A)
- `alanlar[] {sinif, taraf, kaynak: 'R46' | 'olculen', fiili: boolean, araliklar: [τa, τb][]}` (sorular B ve C)
- `T_zorunlu`, `T_dogrudan`, `T_kor`, `tauGiris`, `tauCikis`, `t0Alanlari[]`
- `theta0`, `bolge0` ∈ {ön, omuz, arka}, `aSutunu?`, `pencereAlti? {d_g, h_gerek, gorunenYukseklik}`
- `etiketVarsayimsal`, `etiketFiili` ∈ {G0, G1, G2, G3, G4}, alt etiket
- `bayraklar[]`: gozcuGerekli, omuzKontrolu, tepkiBilgisi, disbukeyAynaNotu, bsisVar/yok
- `uyarilar[]`: eksik veri, varsayım kullanımı, kategori belirsizliği
- `provenance[]`: her adımın formülü ve kaynağı (GFH ve kaçınma modüllerindeki `provenance` deseni)

### 5.2 Öneri (`suggest`). Hiçbir değer karta kendiliğinden yazılmaz.

`manifest.hooks` aşağıdaki kartları hedefler:

| Hedef kart | Öneri |
|---|---|
| `arac-st02.arac-aynalari-ve-dolayli-gorus-sistemleri` (4.29, araç i) | **Nedensellik derecesi** önerisi (tablo T5, yönetici ayarı). Varsayılanlar: G1 + teknik uygun → "Bağ yok" veya "Ortam belirleyici" (bilirkişi seçer, öneri "Ortam belirleyici"); G4 → "Doğrudan etkili"; G2 (teknik eksiklikle azalmış) → "Katkı sağlayıcı"; G3 → "Belirlenemedi"; G0 → öneri yok. **Somut tespitler:** ST-AYN-18 (göz noktası), ST-AYN-19 (manevra), ST-AYN-20 (hedef), ST-AYN-22, ST-AYN-23 (kör alanda kalma süresi), ST-AYN-24, ST-AYN-25 (ilk görülebilirlik), ST-AYN-32 (ilgili teknik modüle aktarıldı). **İnceleme durumu:** İNC-AYN-13 (görüş alanı), İNC-AYN-14 (kör alan), İNC-AYN-15, İNC-AYN-16, İNC-AYN-26. **Sınıf önerisi:** AYN-38 / AYN-39 / AYN-40 / AYN-41 / AYN-45 (etikete göre). **Mütalaa** metni: §5.3 şablonundan |
| `yol-elemanlari.kor-nokta-ve-gorus-engelleri` (2.17) | Yalnız G3 veya G4 olduğunda değer önerisi: "Araç ayna / görüş sistemi kapsamı dışındaki kör alan". A sütunu sonucu varsa "Araç A/B/C sütunu veya gövde yapısı kaynaklı kör nokta" |
| `arac.arac-aynalari` (v1 4.31, eski şablon) | v1 kartları görünürse yalnız mütalaa metni ve inceleme durumu önerilir |

**Altyapı notu (2. aşamada küçük bir çekirdek değişikliği gerekir).** `ModuleSuggestion` şu an yalnız `incelemeDurumu` ve `muteala` alanlarını taşıyor. `ModuleSuggestionStrip` de "Uygula" denince yalnız bunları yazıyor. ST-02 kartlarında durumu **`derece`** belirler, `incelemeDurumu` ise İNC listesidir (`src/engine/st02.ts`). Bu yüzden öneri arayüzüne isteğe bağlı bir `st02?: { derece?, deger?, somutTespitler?: string[], incelemeDurumu? }` alanı eklenmesini ve "Uygula"nın bunları da yazmasını öneriyorum. Bu değişiklik geriye uyumludur ve Güneş modülünü etkilemez (Açık soru 6).

### 5.3 Rapor bölümü (PDF `ReportSection` ve DOCX `raporModeli`, aynı veri)

- Başlık (yönetici ayarı): **"Ayna ve Doğrudan Görüş Analizi"**
- Yerleşim: `after: 'arac-st02'` (araç ST-02 kart grubunun ardından; 4.29 kartı bu gruptadır). Grup id'si rapor planında yoksa `yol-elemanlari` yedek olarak kullanılır (Açık soru 7).
- Bölüm içeriği:
  1. Yöntem paragrafı (sabit metin, yönetici düzenler): KTY m.3/27 tanımı, R46 göz noktası tanımı, asgari alanların yer düzleminde olduğu ve gerçek alanın daha geniş olabileceği.
  2. Tablo: Araç i: kategori, zorunlu sınıflar ve teknik durum (A).
  3. Her analiz için:
     - Etiket–değer tablosu: manevra, hedef, t0 konumu, bağıl hız, pencere, görülebilir süre, R46 asgari görüş alanı dışında geçen süre, giriş/çıkış, θ0 ve bölge.
     - Zaman çizelgesi tablosu: sınıf × [τa–τb].
  4. Değerlendirme paragrafı (şablon, yer tutucular `{…}`):

> "{arac} ({kategori}) sürücüsünün {manevra} manevrasına başladığı anda {hedef}, sürücü göz noktasına göre {x0} m {önde/geride} ve {y0} m {solda/sağda} konumdadır. Manevradan önceki {P} s'lik kontrol aralığında hedef; {sınıf listesi} aynalarının UN R46'da tanımlı asgari görüş alanında toplam {T_zorunlu} s bulunmuş, {T_dışında} s süreyle (R46 asgari görüş alanı dışında geçen süre) bu alanların ve sürücünün ön doğrudan görüş sektörünün dışında kalmıştır. {etiket cümlesi}. KTY m.137/A-3 uyarınca sürücünün işaret vermeden önce iç ve dış aynalardan ve gerekli hallerde başını çevirerek trafik durumunu kontrol etmesi gerekir. Hedefin aynada teorik olarak görülebilir olması sürücünün onu fiilen algıladığını göstermez; bu tespit kusur değerlendirmesi değildir."

Her etiket için ayrı cümle şablonu tutulur (T6). G3 cümlesi: "Hedef bu aralıkta UN R46 asgari görüş alanlarının dışında kalmaktadır; aracın gerçek ayna görüş alanı ölçülmediğinden hedefin görülüp görülemeyeceği kesin olarak belirlenememiştir."

  5. Bayrak paragrafları: gözcü (KTY m.137/B), dışbükey ayna mesafe algısı notu, BSIS/MOIS notu, A sütunu notu.
  6. Kaynakça satırı: kullanılan R46 sürümü, kullanılan tablo sürümü ve ayar özeti (`settingsVersionHash`).

---

## 6. Yönetici paneli (Ayarlar › Katsayılar › "Ayna Görüş")

`settingsStore` içine `ayna: AynaAyar` eklenir. Desen `gfh` ve `MuTablosuEditor` ile aynıdır: tablo düzenleyici, "varsayılana dön", kaynak ve taslak bayrağı. Yayın akışı merkezi depo üzerinden yürür (taslak → Yayınla).

| Ayar | Varsayılan | Kaynak / durum |
|---|---|---|
| **T1 — Görüş alanı tablosu** `{sinif, taraf, dikdortgenler[{w, d1, d2}]}` + `surumEtiketi` | §4 Adım 2 tablosu, "UN R46 02 seri, Ek 4 (2009)" | R46 §15.2.4. Yeni seri gelirse yönetici günceller |
| **T2 — Kategori × zorunlu sınıf** | §2.2 tablosu | R46 §15.2.1.1.1. **Doğrulanacak** (Açık soru 2) |
| **T3 — Araç cinsi → UN kategorisi** | Otomobil→M1, Minibüs→M2, Otobüs→M3, Kamyonet→N1, Kamyon→(N2/N3, seçim gerekli), Çekici→N3, Çekici + yarı römork→N3, Römorklu araç→(seçim), Motosiklet ve Motorlu bisiklet→L (R46 dışı, R81 kapsamı: hesap yok), Bisiklet / EKÜA→yok, Traktör→T (R46 dışı) | Eşleme varsayımdır, yönetici değiştirebilir. Kategori tanımları AİTM Ek-1 |
| `pencereVarsayilan` | 3,0 s | Lee ve ark. 2004; Mourant ve Donohue 1974 |
| `bakisMin` | 0,68 s | Taoka 1990 (Lee ve ark. 2004 içinde), sol ayna bakışı %5'lik değeri |
| `thetaOn` | 90° | UN R125 180° ön görüş (M1). Diğer kategorilerde **varsayım** |
| `thetaOmuz` | 135° | **Varsayım, yönetici ayarından değiştirilebilir** (kaynak bulunamadı) |
| `aSutunuSinir` | 6° | UN R125 §5.1.2 (yalnız rapor notu) |
| `epsilon` | 0,05 s | Sayısal tolerans (varsayım) |
| **T4 — Etiketler** G0–G4 adları ve alt etiketler | §4 Adım 5 | Düzenlenebilir metin |
| **T5 — Öneri eşlemesi** etiket → {derece, AYN sınıf kodu, ST ve İNC kodları} | §5.2 | Güneş modülündeki `oneriEslemesi` deseni. Bilirkişi uygulamadan önce görür |
| **T6 — Rapor metinleri** yöntem paragrafı, etiket cümleleri, bayrak paragrafları, bölüm başlığı | §5.3 | Düzenlenebilir, yer tutucu doğrulaması yapılır |
| **T7 — Mevzuat atıf listesi** (KTK/KTY maddeleri ve kısa metin) | §2.1 | Mevzuat değişince güncellenir |
| `rapordaGoster` bayrakları (zaman çizelgesi tablosu, provenance) | açık | — |

---

## 7. Diğer modüllerle ilişki (yeniden kullan, çoğaltma)

- **Görüş Mesafesi – Fren İzi – Hız (`gorus-fren-hiz`)**: ileri görüş mesafesi, durma mesafesi, hız ve tepki süresi orada hesaplanır. Ayna modülü yalnız `tepkiSuresi` değerini **okur** (sürücü değeri, yoksa `settings.gfh.tepkiSuresi`). Görüş mesafesi veya durma mesafesi **hesaplamaz**. GFH "ileride ne kadar mesafeden görülürdü" sorusunu, ayna modülü "yanda ve arkada, zorunlu alanda mıydı" sorusunu yanıtlar.
- **Güneş Etkenliği**: göz kamaşması ayna modülünde yoktur. Güneş yönü aynaya yansıyorsa (arka güneş) bu ayrı bir konudur ve yalnız Açık soru 8'de geçer.
- **Kazadan Kaçınma (`kacinma-mutalaa`)**: ayna modülü kaçınma hükmü vermez. `tepkiBilgisi` bayrağı yalnız bilgi verir. Kaçınma modülüne veri **yazılmaz**. Aynı olay için kaçınma modülündeki "alınan yol / zaman" değerlerinden bağıl hız önerilebilir; bu salt okuma bir öneridir.
- **Sorumluluk Puanlaması**: girdi bağlantısı yoktur (döngü riski yok). Sorumluluk modülü normatif kural puanlarını bilirkişiden alır. Ayna raporundaki KTY m.137/A-3 atfı bilirkişiye yol gösterir, puan önermez.
- **4.29 ST-02 kartı**: modül kartın dört sorusunu (A–D) ve "Ayna–Hedef–Manevra Eşleştirmesi" (5.7) tablosunu sayısallaştırır. Manevra listesi ve AYN kodları kartla birebir aynı tutulur; içerik değişirse tek kaynak kart olur.
- **Kayıtlı dosyalar ve eşitleme**: veriler `araclar[i].ayna` altında, yani dosyanın içinde saklanır. Ayrı bir `modules.ayna` gerekmez. Rapora dahil olup olmayacağı `rapor.bolumler.ayna` ile belirlenir.

---

## 8. Doğrulama planı

1. **Birim / altın testler** (`tests/golden/ayna.test.ts`):
   - Örnek 1: görülebilir 0,84 s, R46 asgari görüş alanı dışında geçen süre 2,16 s, τ_giriş = 2,16 s, θ0 = 159,4°, etiket G2 ("yeterli").
   - Örnek 2: aralıklar V [0; 0,54], IV [0,36; 3,0], II [2,16; 3,0]; G1; d_g = 9,36 m; h_gerek = 1,669 m.
   - Örnek 3: varsayımsal G1, fiilî G2, T_fiili = 0,84 s.
   - Örnek 4: vx = 0, sınır noktası, direksiyon sağda (simetri), eksik kategori (G0).
   - Slab kesişimi için özellik tabanlı test: rastgele dikdörtgen ve doğru, örnekleme (0,01 s adım) sonucu ile kapalı çözümün ±0,01 s içinde eşleşmesi.
   - Tablo T1 ve T2 için şema doğrulaması (negatif genişlik yok, d1 < d2).
   - Öneri eşlemesi: G4 → "Doğrudan etkili" önerisi. Öneri karta yazılmamış olmalı, ancak "Uygula" denince yazılmalı.
2. **Rapor modeli testi** (`tests/unit/docx-rapor.test.ts` deseni): `aynaRaporModeli` çıktısı PDF bölümüyle aynı satırları üretmeli. Yer tutucuların hepsi dolmuş olmalı.
3. **E2E (Playwright)**: Veri Girişi › Araçlar'da ayna alt bölümünü doldur → modül sayfasında zaman çizelgesi ve etiket görünür → 4.29 kartında öneri şeridi → Uygula → rapor önizlemede bölüm araç grubundan sonra görünür → DOCX dışa aktarımında bölüm bulunur.
4. **Registry denetimi**: `validateRegistry` sahipsiz girdi vermemeli. Bütün girdiler `araclar[].ayna.*` veya `settings.ayna.*` altında olmalı.

---

## 9. Açık sorular (ürün sahibi için)

1. **Türk mevzuatında R46'nın yeri.** AİTM (RG 26.10.2016/29869) ekinde dolaylı görüş için hangi düzenlemeye (R46 hangi seri / 2003/97/AT) atıf yapıldığını doğrulayamadım. Rapor metninde "AİTM ve tip onayı mevzuatı kapsamında UN R46" demek yeterli mi, yoksa madde ve ek numarası şart mı?
2. **Kategori × sınıf tablosu (T2)** kaynak metinde bozuk okundu. Resmî R46 metniyle (tercihen yürürlükteki seri) doğrulanıp sabitlenmeli. Hangi seri esas alınacak: 02 seri mi, güncel seri mi? Eski araçlarda tescil tarihine göre seri seçimi istenir mi?
3. **BSIS (R151) ve MOIS (R159) algılama bölgeleri** sayısal olarak doğrulanamadı. Yalnız "sistem var / yok / çalışıyor" girdisi yeterli mi, yoksa bölge geometrisi de modellensin mi? (Birincil metin temin edilmeli.)
4. **Motosiklet ve L kategorisi** (R81 ve R46 sınıf VII) ile **traktör (T)** kapsam dışı bırakıldı. Bunlar da isteniyor mu?
5. **Omuz kontrolü açısı (θ_omuz = 135°)** için kaynak bulamadım. Varsayım olarak kalsın mı, yoksa bu bölge hiç hesaplanmasın mı (yalnız ön sektör ve aynalar)?
6. **Öneri altyapısı.** ST-02 kartlarına "derece, değer, somut tespit" önerisi yapabilmek için `ModuleSuggestion` arayüzüne isteğe bağlı `st02` alanı eklenmesi onaylanıyor mu? (Güneş modülü etkilenmez.)
7. **Rapor yerleşimi.** `after: 'arac-st02'` uygun mu, yoksa kaçınma modülünün yanında (`after: 'yaya'`) mı olsun?
8. Arka güneşin aynada yarattığı göz kamaşması kapsamda mı (Güneş modülüyle birlikte)?
9. **Yargıtay içtihadı.** Rapora örnek içtihat cümlesi konulsun mu? Konulacaksa ürün sahibi doğrulanmış karar listesini sağlayabilir mi?
10. **Konum girişi.** Bilirkişi x0/y0 ve bağıl hızı elle mi girecek, yoksa basit bir plan çizim aracı (sürükle-bırak hedef) istenir mi? İlk sürüm için elle giriş ve şematik önizleme öneriyorum.
11. **Konum ve hız kaynağı belirsizse** (yalnız tanık beyanı) modül G etiketi yerine yalnız "senaryo" mu üretsin? İki uç senaryo (en yakın / en uzak) hesabı istenir mi?
