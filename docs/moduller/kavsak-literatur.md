# Kavşak Analizi — literatür ve modül tasarımı (1. aşama)

Modül kimliği: `kavsak` (şu an `registry.ts` içinde `skeleton('kavsak', …)`).
Durum: **tasarım önerisi; kod yazılmadı.** Ürün sahibi onayından sonra 2. aşamada uygulanacak.
Hazırlanma: 29.11.2026. Kaynak metinler bu tarihte erişilen sürümlerdir (KTK, 12.02.2026 tarihli 7574 sayılı Kanun değişiklikleri dahil).

İşaretler: **[K]** kaynaklı değer · **[V]** varsayım — yönetici ayarından değiştirilebilir · **[D]** kaynak var ama birincil metinden ayrıca doğrulanmalı.

---

## 1. Bilirkişi için amaç

### 1.1 Modülün yanıtladığı sorular

Kavşakta meydana gelen bir kazada bilirkişi raporunun teknik bölümünde şu sorular yanıtlanır:

1. **Kavşak tipi ve kontrol türü nedir?** Örnekler: dört kollu, T, dönel; kontrolsüz, levhayla, ışıkla veya görevliyle kontrollü; ana yol–tali yol düzeni.
2. **Olay anında geçiş hakkı (öncelik) hangi taraftaydı, dayanağı nedir?** KTK md. 47 sırası uygulanır: görevli > ışık > levha/işaretleme > kurallar. Ardından KTK md. 57 ve Yönetmelik md. 109 bentleri gelir.
3. **Kavşak görüş üçgeni yeterli miydi?** Her sürücü, diğerini ilk görebildiği anda durabilir veya güvenle kavşağı geçebilir miydi? Durma mesafesi yeniden hesaplanmaz, Görüş – Fren İzi – Hız (GFH) modülünden alınır.
4. **Sinyalize kavşakta sarı ve tüm kırmızı süreleri yeterli miydi?** Sarı ışık yandığında sürücü durabilir miydi, sarıda kavşağa girebilir miydi, yoksa ikilem bölgesinde miydi?
5. Bu bulgular ilgili ST-02 kartlarına (2.27, 2.23.5, 2.17, 2.25, 2.26) ve sürücü normatif kural maddelerine (SRNK-4/5) **öneri** olarak gider. Hiçbir öneri bilirkişi onayı olmadan karta yazılmaz.

### 1.2 Terim uyarısı: "geçiş hakkı" ile "geçiş üstünlüğü" farklı şeylerdir

KTK md. 3'teki tanımlar şunlardır:

- **Geçiş hakkı:** "Yayaların ve araç kullananların diğer yaya ve araç kullananlara göre, yolu kullanmak sırasındaki öncelik hakkıdır."
- **Geçiş üstünlüğü:** "Görev sırasında, belirli araç sürücülerinin can ve mal güvenliğini tehlikeye sokmamak şartı ile trafik kısıtlama veya yasaklarına bağlı olmamalarıdır." Bu araçlar KTK md. 71'de sayılır (ambulans, itfaiye vb.).

Bu nedenle modül arayüzü ve raporu, kavşaktaki sıra için **"geçiş hakkı / geçiş önceliği"** terimini kullanır. KTK md. 84/h'nin ifadesi de "kavşaklarda geçiş önceliğine uymama"dır. "Geçiş üstünlüğü" yalnız md. 71 araçları için kullanılır. Görev tanımındaki "geçiş üstünlüğü" ifadesi bu anlamda düzeltilmiştir.

### 1.3 Sınırlar: modülün iddia etmemesi gerekenler

- **Kusur oranı veya asli/tali nitelendirmesi üretmez.** 6754 sayılı Bilirkişilik Kanunu md. 3 gereği bilirkişi hukuki nitelendirme yapamaz. Yönetmelik md. 156/a-3 kaza tespit tutanağı için de "kusur oranı belirtmeksizin … kimin hangi kuralı ihlal ettiğini" ilkesini koyar. Modül yalnız şunları söyler:
  - "Kural sırasına göre ilk geçiş hakkı X'tedir."
  - "Y'nin ilk geçişi sağlama yükümlülüğü vardır (dayanak: …)."
  - "Bu durum KTK md. 84/h kapsamında değerlendirilebilecek bir haldir."

  Kusur takdiri Sorumluluk Puanlaması modülünde bilirkişiye, nihai karar mahkemeye aittir.
- **Geçiş hakkı mutlak değildir.** KTK md. 57/a ve md. 52/a, hakkı olan sürücüye de kavşağa yaklaşırken yavaşlama ve dikkat yükümlülüğü yükler. Yönetmelik md. 157/a son fıkrası da zorunluluk halinde asli kusurun kalkabileceğini söyler. Modül bu nedenle "hakkı olan taraf kaçınabilir miydi?" sorusunu ayrıca hesaplar. Sonucu kendiliğinden kusura çevirmez.
- **Sinyal süresi hesabı bir tasarım ölçütüdür (ITE kinematik), mevzuat zorunluluğu değildir.** Türkiye'de sarı süreyi bağlayıcı biçimde belirleyen bir mevzuat hükmü bulunamadı (§2.3). Sonuç yalnız "ITE ölçütüne göre kısa/yeterli" olarak ifade edilir. Bu ifade kurum sorumluluğu için bir göstergedir, hüküm değildir.
- **Görüş üçgeni ölçümü bilirkişiden gelir.** Modül harita veya krokiden geometri çıkarmaz. Ölçülen veya krokiden okunan mesafelerle çalışır.
- **Sinyalizasyon gerekliliği (warrant) analizi kapsam dışıdır.** Örnek soru: "bu kavşak sinyalize edilmeli miydi?" Bu analiz İŞRNK sayfasında taslak olarak vardır. Bir yol mühendisliği sorusudur ve ayrı faz olarak önerilir (§9, S-8).

---

## 2. Literatür özeti

### 2.1 Türk mevzuatı (birincil)

| Kaynak | İçerik (modüle etkisi) |
|---|---|
| **2918 s. KTK md. 3** — tanımlar ([mevzuat.gov.tr](https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatTur=1&MevzuatNo=2918&MevzuatTertip=5)) | Kavşak, anayol ("ilk geçiş hakkını vermesi gerektiği işaretlerle belirlenmiş karayolu"), tali yol, geçiş hakkı, geçiş üstünlüğü. |
| **KTK md. 47** | Uyma sırası: a) trafik zabıtası/yetkili kişinin işaretleri, b) trafik ışıkları, c) levha, cihaz ve yer işaretlemeleri, d) yönetmelikteki diğer kurallar. **Kural motorunun üst sırası budur.** |
| **KTK md. 52/a-b** | Sürücü kavşaklara yaklaşırken hızını azaltmak ve hızını görüş, yol ve trafik durumuna uydurmak zorundadır. Geçiş hakkı olan tarafın kaçınma incelemesinin dayanağıdır. |
| **KTK md. 53** | Sağa dönüşte dar kavis ve hız azaltma, sola dönüşte yolun soluna yaklaşma ve hız azaltma. |
| **KTK md. 57** (4199 ve 4262 s. Kanunlarla değişik) | a) Yaklaşan sürücüler yavaşlar, dikkatli olur, geçiş hakkı olanların önce geçmesine imkân verir. b) Görevli, levha veya ışık **bulunmayan** kavşaklarda yol verme sırası 1–7 bentleriyle belirlenir: geçiş üstünlüğü olan araç, doğru geçen tramvay, tramvay hatlı yol, bölünmüş yol, tali→ana, dönel kavşak içi, iz/mülkten çıkış. c) Kollar işaretle ayrılmamışsa motorsuz araç motorluya, **soldaki sağdan gelene** yol verir. d) Işık izin verse bile kavşak içinde kalacaksa girilmez. e) Işıklı veya görevli kavşağı en kısa sürede geçme. f) Raylı taşıta ilk geçiş. |
| **KTK md. 71** | Geçiş üstünlüğüne sahip araçlar ve öncelik sırası. |
| **KTK md. 84** | Asli kusur sayılan haller. Kavşakla ilgili olanlar: **a)** kırmızı ışıkta veya yetkili memurun dur işaretinde geçme, **f)** doğrultu değiştirme manevrasını yanlış yapma, **h)** kavşaklarda geçiş önceliğine uymama, **j)** manevraları düzenleyen genel şartlara uymama. Son fıkra: birden fazla sürücü bu hareketleri yapmışsa kusur oranı yönetmelik esaslarına göre belirlenir. |
| **Karayolları Trafik Yönetmeliği md. 96** ([orgtr.org konsolide metin](https://orgtr.org/karayollari-trafik-yonetmeligi/); RG 18.07.1997/23053 m.) | Görevli kişinin işaretleri: kol yukarı = DUR, yanlara = kesen yönlere DUR. "Kavşağa yeni girmiş olan ve kavşak içinde bulunan sürücüler" istisnadır. |
| **Yönetmelik md. 102** | Dönüş kuralları. b-5: sola dönüşte "dönüşe başlamadan sağdan gelen taşıtlara ilk geçiş hakkını vermeye". b-7: "karşı yönden gelen ve emniyetle duramayacak kadar yaklaşmış olan araçların geçmesini beklemeye". c: dönel kavşak şerit kuralları. |
| **Yönetmelik md. 109** | KTK md. 57'yi tekrarlar ve genişletir. **b-8: dönüş yapan sürücüler doğru geçmekte olan araçlara**; c-2: lastik tekerlekli traktör/iş makinesi diğer motorlu araçlara; c-4 ve d: yayalara geçiş hakkı. |
| **Yönetmelik md. 156/a-3, md. 157** | Tutanakta kusur oranı yazılmaz. md. 157/a: KTK 84 ile aynı asli kusur listesi ("8) Kavşaklarda geçiş önceliğine uymama") ve zorunluluk hali istisnası. md. 157/b: kusur, kurallar, iz-deliller ve ifadelerle belirlenir. |
| **Trafik İşaretleri Hakkında Yönetmelik md. 9** ([KGM PDF](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Trafik/KanunYonetmelik/TrafikIsaretYonetmelik.pdf)) | Işıkların anlamı. Sarı (yeşilden sonra): "**emniyetle durulamayacak kadar yaklaşılmış ise normal geçiş yapılır, aksi halde yaya geçidi işgal edilmeden durulur**". Kırmızı: mutlak duruş. **Yanıp sönen sarı = YOL VER levhası; yanıp sönen kırmızı = DUR levhası.** Işıklı ok: ok yönüne dönecek sürücü okun yeşilini bekler. → İkilem analizinin hukuki dayanağı ve flaşörün levha gibi işlenmesi buradan gelir. |
| **6754 s. Bilirkişilik Kanunu md. 3** | Bilirkişi hukuki nitelendirme yapamaz (§1.3). |

### 2.2 Yargı uygulaması (ikincil kaynaklar; karar tam metinleri ayrıca doğrulanmalı)

- **Kontrolsüz kavşakta "cadde sokağa üstündür" kuralı yoktur.** Kollar işaretle ayrılmamışsa soldaki sağdan gelene yol verir (KTK 57/c-2). Yargıtay 4. HD, 04.02.2025 kararı haber olarak aktarılmıştır: [memurlar.net](https://www.memurlar.net/haber/1175095/kavsaklarda-soldaki-arac-sagdan-gelene-yol-vermek-zorunda.html). **[D]**
- **Geçiş hakkı olan sürücü de KTK 52/a-b'ye aykırı hızla yaklaşmışsa** uygulamada tali kusur verilir. Bu aykırılık karşı tarafın intikal ve durma imkânını ortadan kaldıracak düzeydeyse kusur dağılımı değişebilir. Kaynaklar: [hukukihaber.net](https://www.hukukihaber.net/trafikte-gecis-ustunlugu-dokunulmaz-degildir-tali-yol-surucusunun-kusur-oranini-degistiren-ihlaller) ve örnek bilirkişi raporu [tkgm.gov.tr](https://www.tkgm.gov.tr/sites/default/files/2020-10/trafik_kazasi.doc). **[D]** → Modül bu nedenle iki ayrı çıktı verir: (i) kural sırası, (ii) hakkı olan tarafın kaçınma imkânı. İkisini birleştirmez.
- Excel (xlsb İŞRNK) "Kavşak Mütalaası" metinleri kurumun levha/işaretleme eksikliğini ayrı bir sorumluluk konusu olarak ele alır. Örnek: "ilk geçiş haklarını belirleyen yatay veya dikey levha" eksikliği.

### 2.3 Sinyal değişim aralıkları (sarı, tüm kırmızı) ve ikilem bölgesi

- **ITE (2020), *Guidelines for Determining Traffic Signal Change and Clearance Intervals*** (RP-040B; [TRID kaydı](https://trid.trb.org/view/1692694)). Kinematik sarı süre:
  `y = t + v / (2a + 2gG)`
  Değişkenler: `t` = algılama-tepki süresi (önerilen 1,0 s); `a` = konforlu yavaşlama (10 ft/s² = 3,048 m/s²); `G` = eğim (ondalık, yokuş +); `v` = yaklaşım hızı (düz akımda 85. yüzdelik veya hız sınırı).
  Tüm kırmızı: `r = (W + L) / v`. `W` = dur çizgisinden çatışma alanının uzak kenarına mesafe; `L` = taşıt boyu (≈ 20 ft ≈ 6 m).
  Formül ve varsayılanların ikincil doğrulamaları: FHWA *Signal Timing on a Shoestring*, §IV ([ops.fhwa.dot.gov](https://ops-dr.fhwa.dot.gov/Publications/signal_timing/04.htm)): "Yellow Time = t + S/(2a ± 64.4g)", t ≈ 1,0 s, a ≈ 10 ft/s², "Red Time = (W+L)/S", L ≈ 20 ft, kırmızı temizleme olağan olarak 1–2 s. Idaho NIATT ders notu ([uidaho.edu](https://www.webpages.uidaho.edu/niatt_labmanual/Chapters/signaltimingdesign/professionalpractice/IntergreenTime.htm)).
- **MUTCD 2009, §4D.26** ([mutcd.fhwa.dot.gov](https://mutcd.fhwa.dot.gov/htm/2009/part4/part4d.htm)): sarı en az 3 s, en çok 6 s; kırmızı temizleme en çok 6 s. **[D]**
- **Türkiye uygulaması:** Öztürk, Çubuk, Hatipoğlu (2008), "Ankara İçin Bir Sinyal Zamanlaması Modeli: Beşevler Kavşağı Örneği", *SDÜ Fen Bilimleri Enstitüsü Dergisi* 12-1, 49–57 ([dergipark](https://dergipark.org.tr/tr/download/article-file/193602)). Sarının amacı aynı biçimde tanımlanır (uzaktaki durur, duramayacak kadar yakın olan güvenle geçer). Kırmızı+sarı "genellikle 2–3 saniye" alınır. Örnek kavşakta sarı = 3 s. → Türkiye için **varsayılan kurulu sarı = 3 s [V]**. Bağlayıcı bir KGM/TSE değeri bulunamadı (açık soru S-3).
- **İkilem bölgesi (dilemma zone):**
  - **Tip I** (Gazis, Herman, Maradudin 1960, "The Problem of the Amber Signal Light in Traffic Flow", *Operations Research* 8(1):112–132, doi:10.1287/opre.8.1.112): sarı başladığında ne konforlu durabilen ne de sarı bitmeden dur çizgisine ulaşabilen sürücünün bulunduğu bölge. Sinyal süresi yetersizliğinin göstergesidir.
  - **Tip II** (Zegeer & Deen 1978, "Green-Extension Systems at High-Speed Intersections", *ITE Journal* 48(11):19–24): sürücülerin %10–%90'ının durduğu kararsızlık bölgesi, dur çizgisine **2,5–5,5 s** seyir süresi. **[D]** Davranışsal bir göstergedir. Kusur göstergesi değildir, yalnız bilgi olarak raporlanır.

### 2.4 Kavşak görüş mesafesi (görüş üçgeni)

**AASHTO, *A Policy on Geometric Design of Highways and Streets* ("Green Book"), 7. baskı 2018, §9.5 (ISD) ve §3.2 (SSD).** Değerler TxDOT *Roadway Design Manual* §13.5 üzerinden doğrulandı ([Case B](https://www.txdot.gov/manuals/des/rdw/chapter-13--intersections/13-5-intersection-sight-distance/13-5-2-case-b-intersections-with-stop-control-on-t.html), [Case C](https://www.txdot.gov/manuals/des/rdw/chapter-13--intersections/13-5-intersection-sight-distance/13-5-3-case-c-intersections-with-yield-control-on-.html), [genel](https://www.txdot.gov/manuals/des/rdw/chapter-13--intersections/13-5-intersection-sight-distance.html)).

- **Çıkış (departure) üçgeni, Case B — tali yolda DUR:** `ISD = 0,278 · V_ana · t_g` (m; V km/sa). TxDOT'ta imperial biçimi `b = 1,47 V t_g` (ft; V mph).

  | Durum | Binek | Tek gövdeli kamyon | Çekici/kombine |
  |---|---|---|---|
  | B1 sola dönüş t_g (s) **[K]** | 7,5 | 9,5 | 11,5 |
  | B2 sağa dönüş t_g (s) **[K]** | 6,5 | 8,5 | 10,5 |
  | B3 düz geçiş t_g (s) **[K]** | 6,5 | 8,5 | 10,5 |
  | C2 YOL VER kontrollü dönüş t_g (s) **[K]** | 8,0 | 10,0 | 12,0 |
  | F ana yoldan sola dönüş t_g (s) **[D]** | 5,5 | 6,5 | 7,5 |

  Düzeltmeler **[K]**:
  - B1: soldan, birden fazla olan her ek şerit için binekte +0,5 s, kamyonda +0,7 s.
  - B3: ikiyi aşan her şerit için aynı ek süre.
  - Yaklaşım yokuşu %3'ü aşıyorsa eğimin her %1'i için B1/B3'te +0,2 s, B2'de +0,1 s.

  Kaynaklar arası çelişki: NCHRP *Human Factors Guidelines for Road Systems* (3. baskı, 2025) kombine taşıt B1 için 9,5 s verir. Green Book/TxDOT değeri 11,5 s'dir. Varsayılan 11,5 s alınır, ayardan değiştirilebilir.
- **Karar noktası:** kenar çizgisinden 4,4 m (14,5 ft) geri; 5,4 m (18 ft) tercih edilir. Göz yüksekliği 1,08 m, nesne yüksekliği 1,08 m (Green Book §9.5.2). **[D]** Modülde yalnız rapor metninde ölçüm talimatı olarak kullanılır.
- **Yaklaşım üçgeni, Case A (kontrolsüz):** Green Book Tablo 9-4, hıza göre üçgen kenar uzunlukları (~2 s algılama + 1 s fren/hız ayarı). Metrik değerler (km/sa → m): 20→20, 30→25, 40→35, 50→45, 60→55, 70→65, 80→75, 90→90, 100→105, 110→120, 120→135, 130→150. **[D]** (birincil tablodan doğrulanmalı.) Modülde **asıl ölçüt olarak kullanılmaz** (aşağıya bakın). Yalnız "tasarım açısından beklenen üçgen" bilgisi olarak raporlanır.
- **Durma görüş mesafesi (SSD):** Green Book tasarım varsayımları t = 2,5 s ve a = 3,4 m/s². **Bu modülde SSD yeniden hesaplanmaz.** Olay sürücüsünün durma mesafesi GFH modülünden gelir (Excel formülleri; μ sistem tablosu; sürücü tepki süresi). Adli değerlendirmede tasarım varsayımı değil olay koşulları esastır.

### 2.5 Kaza rekonstrüksiyonu literatürü (yöntem)

- Fricke, L.B. (1990), *Traffic Accident Reconstruction*, Northwestern University Traffic Institute. Kavşak kazalarında zaman–mesafe analizi: ilk algılama noktası, kaçınma noktası, çatışma noktası; her taraf için ayrı ayrı.
- Brach, R.M. & Brach, R.M. (2011), *Vehicle Accident Analysis and Reconstruction Methods*, 2. baskı, SAE International. Kinematik ve kaçınma analizi.
- Green, M. (2000), "How long does it take to stop? Methodological analysis of driver perception-brake times", *Transportation Human Factors* 2(3):195–216, doi:10.1207/STHF0203_1. Beklenmedik olayda ≈1,5 s tepki süresi; GFH varsayılanı 1,5 s ile tutarlıdır.
- Olson, P.L. & Farber, E. (2003), *Forensic Aspects of Driver Perception and Response*, 2. baskı, Lawyers & Judges.
- ST-02 kartı 2.27'nin kendi "Teknik değerlendirme" metni de aynı yöntemi ister: "Her aracın kavşak yaklaşımına giriş zamanı, diğer yol kullanıcısını ilk görebileceği nokta, karar alanı, kontrol çizgisi, çatışma alanına giriş zamanı ve çatışma noktasına ulaşma süresi ayrı ayrı belirlenmelidir."

### 2.6 Kavşak tasarımı / kurum tarafı (bilgi)

- KGM, *Modern Dönel Kavşaklar* ([PDF](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Trafik/moderndonelkavsak.pdf)): girişlerde YOL VER; içerideki araca yol verilir.
- KGM/SweRoad (2000), *Kavşak Tipi Seçimi ile İlgili Olarak Önerilen Esaslar* ve *Seçim Diyagramları* ([Lövkvist seçim diyagramları](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Trafik/UzmanRaporlari/lovkvistsecimdia.pdf)). MUTCD 2009 Bölüm 4C sinyalizasyon gereklilikleri. Bunlar xlsb İŞRNK sayfasında taslak olarak vardır; bu fazın kapsamı dışındadır (S-8).
- KGM *Karayolu Trafik İşaretleme Standartları* ([PDF](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Trafik/IsaretlerElKitabi/KarayoluTrafikIsaretlemeStandartlari1.pdf)): DUR/YOL VER levha ve çizgileri. Modül yalnız levhanın varlığını ve görünürlüğünü girdi olarak kullanır.

---

## 3. Girdiler

### 3.1 Uygulamada zaten var olanlar (yeniden sorulmaz)

| Girdi | Yol (case model) | Nerede | Kullanım |
|---|---|---|---|
| Kavşak yapısı ve kontrolü (KVŞ-01…19) | `yolCevre.kavsak` | Veri Girişi › 2. Yol ve Çevre (kart 2.27) | Tip ve kontrol türünün ön değeri. Seçimler "KVŞ-02 + KVŞ-09 …" gibi birden çok olabilir. |
| Karakteristik yol yapısı | `guzergah.yatayDikey` | kart 2.23.1 | "Işıklı kontrol" veya "Birleşik" seçiliyse sinyal bölümü açılır. |
| Işıklı kontrollü yol/alan (IKY-01…17) | `yolCevre.isikliKontrolluAlan` | kart 2.23.5 | Sistem çalışıyor / flaşör / çalışmıyor bilgisinin ön değeri. |
| Trafik işaret levhaları (İŞL) | `yolEkipman.trafikIsaretLevhasi` | kart 2.25 | DUR / YOL VER / öncelik levhası **dosya düzeyinde**. Hangi kolda olduğu bilgisi yoktur → yeni alan gerekir. |
| Dur/yol ver çizgisi (YİŞ) | `yolEkipman.yatayIsaretleme` | kart 2.26 | Aynı şekilde kol bilgisi yoktur. |
| Kör nokta ve görüş engelleri (GRŞ) | `yolCevre.korNokta` | kart 2.17 | Görüş engelinin türü; öneri hedefi. |
| Araç cinsi | `araclar[i].cinsi` | Veri Girişi › Araçlar | t_g tasarım taşıtı (binek / tek gövdeli / kombine) ve motorsuz/motorlu, traktör/iş makinesi ayrımı (57/c). |
| Araç hızı | `araclar[i].hiz` | Araçlar | GFH kamera hızı yoksa yedek hız. |
| Seyir yönü (°) | `araclar[i].seyirYonu` | Araçlar (Güneş modülü alanı; haritada okla seçilir) | Kol yönü yoksa "sağdan gelen" belirlemesinin yedeği. |
| Sürücü tepki süresi | `suruculer[i].reaksiyonSuresi` → GFH `tepkiSuresi` | Sürücüler | GFH çözümlemesinden olduğu gibi alınır. |
| GFH girdileri ve sonuçları | `suruculer[i].gfh.*` → `cozumleHepsi()` | Sürücüler / 1. Kazanın Yeri | Kamera hızı, durma mesafesi, etkin yavaşlama, görüşe göre azami hız, μ (sistem tablosu). **Yeniden hesaplanmaz.** |
| Yol yüzeyi, hava | `yolCevre.yolYuzeyi`, `yolCevre.havaDurumu` | Yol ve Çevre | Yalnız GFH μ tablosu üzerinden. |
| Azami hız | `kazaYeri.azamiHiz` | 1. Kaza Yer ve Zamanı | Sinyal hesabında hız sınırı yedeği; rapor karşılaştırması. |
| Kavşak hızı | `modules['kacinma-mutalaa'].kavsakHizi` | Kazadan Kaçınma modülü | Varsa sinyal hesabında yaklaşım hızı önerisi. |
| Oluş şekli | `kaza.olusSekli` | v1 alanı | Bilgi (yandan çarpma vb.). |
| Yayalar | `yayalar[i]` | Yayalar | Yaya geçiş hakkı (109/c-4, d). Yalnız taraf listesine katılır. |

**Tespit edilen sorun (2. fazda düzeltilecek, ayrı tutarsızlık maddesi):** `araclar[].kazaOncesiHareket` ("KAZA ÖNCESİ ARAÇ HAREKETLERİ") alanının liste kaynağı `bil-list-aa14-aa33` meslek listesidir (İŞÇİ, ESNAF…). Kavşak modülü bu alanı **kullanmaz**. Hareket (düz/sağ/sol/geri) yeni alanla sorulur.

### 3.2 Yeni alanlar

Yer seçimi GFH desenine uyar. Varlık başına veri varlığın altında tutulur (`araclar[i].kavsak.*`, `yayalar[i].kavsak.*`), dosya düzeyindeki veri `modules.kavsak` altında tutulur. Alan listesi `src/modules/kavsak/alanlar.ts` içinde yer alır. Veri şablonu (.xlsx) ve "Etkili olabilir" işareti bu listeyi kullanır.

**A. Veri Girişi › 2. Yol ve Çevre › "Kavşak ayrıntısı"** (2.27 alanının hemen altında). 2.27 doluysa veya 2.23.1 = Işıklı kontrol ise açılır.

| Alan | Yol | Tür | Not |
|---|---|---|---|
| Kollar | `modules.kavsak.kollar[]` | liste: `{id, ad, yonDerece, anaYol: bool, bolunmus: bool, kontrol}` | `kontrol`: Yok · DUR levhası · YOL VER levhası · Ana yol levhası · Işık · Flaşör sarı · Flaşör kırmızı · Görevli. `yonDerece`: kavşak merkezinden kola doğru azimut (0 = K). Harita/kroki üzerinden ok seçimi 2. fazda istenirse eklenir. |
| Dönel kavşak mı | `modules.kavsak.donel` | evet/hayır | 2.27 = KVŞ-05 ise ön değer "evet". |
| Görevli yönetiyor muydu, hangi kollara "geç" verdi | `modules.kavsak.gorevli {var, gecKollari[]}` | | KTK 47/a. |
| Işık sistemi durumu | `modules.kavsak.isikDurumu` | Normal · Flaşör · Çalışmıyor · Belirlenemedi | 2.23.5 IKY-11/12/13'ten ön değer. |
| Kavşak tıkanık mıydı (57/d) | `modules.kavsak.tikaniklik` | evet/hayır/bilinmiyor | |
| Sinyal: kurulu sarı süre (s) | `modules.kavsak.sinyal.sari` | sayı | Boşsa ayar varsayılanı (3 s [V]); raporda "varsayılan" işaretiyle gösterilir. |
| Sinyal: tüm kırmızı süre (s) | `modules.kavsak.sinyal.tumKirmizi` | sayı | Boşsa "bilinmiyor"; hesap yapılır, karşılaştırma yapılmaz. |
| Sinyal: kaynak | `modules.kavsak.sinyal.kaynak` | Belediye faz planı · Video ölçümü · Keşif ölçümü · Belirlenemedi | |
| Çatışma alanı genişliği W (m) | `modules.kavsak.sinyal.W` | sayı | Dur çizgisinden çatışma alanının uzak kenarına. |

**B. Veri Girişi › Araçlar › "Kavşak"** (her araç; GFH ve Güneş alanlarının yanında)

| Alan | Yol | Not |
|---|---|---|
| Geldiği kol | `araclar[i].kavsak.kol` | `kollar[].id` |
| Hareket | `araclar[i].kavsak.hareket` | Düz · Sağa · Sola · Geri dönüş · Kavşak içinde (dönel) · Mülkten/izden çıkış |
| Girişteki ışık rengi | `araclar[i].kavsak.isik` | Yeşil · Sarı · Kırmızı · Oklu yeşil · Oklu kırmızı · Flaşör · Belirlenemedi. Yalnız ışıklı kolda sorulur. |
| Sarı başladığında dur çizgisine mesafe x (m) | `araclar[i].kavsak.sariMesafe` | İkilem analizi; videodan. |
| Dur çizgisini geçtiği an, sarı başlangıcından (s) | `araclar[i].kavsak.girisZamani` | Varsa kırmızıda giriş doğrudan belirlenir. |
| Diğer tarafı ilk görebildiği anda çatışma noktasına mesafe (m) | `araclar[i].kavsak.gorusMesafesi[j]` | Taraf çifti başına (j = diğer taraf). Boşsa GFH `gorusMesafesi` kullanılır. |
| Görüş üçgeni ölçümü: karar noktasından ana yol boyunca açık görüş (m) | `araclar[i].kavsak.ucgenGorus` | Yalnız yol veren (DUR/YOL VER) taraf için; Case B/C karşılaştırması. |
| Geçiş üstünlüğü kullanıyordu (md. 71, ışıklı-sesli) | `araclar[i].kavsak.gecisUstunlugu` | evet/hayır |
| Raylı taşıt / tramvay | `araclar[i].kavsak.rayli` | evet/hayır (araç cinsi listesinde yok) |
| Çarpışma anında kavşağa önce girmiş miydi | `araclar[i].kavsak.kavsagaOnceGirdi` | evet/hayır/belirlenemedi. 109/b'deki sıralamada değil, görevli istisnasında (md. 96) ve raporda bilgi olarak kullanılır. |

**C. Veri Girişi › Yayalar › "Kavşak"**: `yayalar[i].kavsak.{kol, isik (yaya figürlü), gecitte}`.

**D. Modül sayfası (`/modul/kavsak`) › İnceleme kayıtları** (GFH `inceleme` deseni): `modules.kavsak.inceleme.{olcumYontemi, gorusEngeli, sinyalKaynakNotu, degerlendirme}`. Bunlar serbest metin veya seçim alanlarıdır ve raporda dolu olanlar yazdırılır.

Kollar tanımlı değilse yedek yol uygulanır: taraf çiftinde "B, A'nın sağından mı geliyor?" seçimi `modules.kavsak.ciftler[i-j].sagdanGelen` elle girilir.

---

## 4. Hesap yöntemi

Bütün işlevler `src/modules/kavsak/compute.ts` içinde **saf** (React'siz) olur; ayarlar parametre olarak verilir.

### 4.1 Adım 0 — Taraflar ve çiftler

- Taraflar: sürücü i ↔ araç i (uygulama sözleşmesi) ve yayalar.
- Çiftler: araç–araç ve araç–yaya. Aynı koldan gelen aynı yönlü çiftler atlanır, çünkü kavşak önceliği değil takip veya geçme konusudur.

### 4.2 Adım 1 — Kontrol türünün ve tipin sınıflandırılması

```
kontrolTuru(A) =
  gorevli.var                        → 'görevli'
  kol.kontrol=Işık ∧ isikDurumu=Normal → 'ışık'
  kol.kontrol=Işık ∧ isikDurumu=Flaşör → kolun flaşör rengine göre 'levha-yolver' (sarı) / 'levha-dur' (kırmızı)   [İşaret Yön. md. 9]
  kol.kontrol=Işık ∧ isikDurumu=Çalışmıyor → kolun levhasına düş; levha yoksa 'kural'
  kol.kontrol ∈ {DUR, YOL VER}       → 'levha-dur' / 'levha-yolver'
  kol.anaYol veya kontrol=Ana yol levhası → 'anayol'
  değilse                             → 'kural'
```

Kavşak sınıflandırma etiketi KVŞ kodlarıyla eşleşir:

- KVŞ-08 kontrolsüz: tüm kollar 'kural'.
- KVŞ-09 levhayla: en az bir kolda levha.
- KVŞ-10 ışıklı.
- KVŞ-11 görevli.
- KVŞ-13 ana yol–tali yol.
- KVŞ-14 eşdeğer yol.
- KVŞ-05 dönel.

Modülün bulduğu sınıf 2.27'de seçili sınıfla çelişirse uyarı verilir. Örnek: 2.27 "Kontrolsüz" ama bir kolda DUR levhası var.

### 4.3 Adım 2 — Geçiş hakkı kural motoru (KTK 47 sırası → KTK 57 / Yön. 109)

Her çift (A, B) için kurallar sırayla denenir. **İlk uygulanan kural sonucu belirler.** Sonraki kurallar "ayrıca" notu olarak saklanır; örnek: hakkı olan taraf için 57/a yavaşlama yükümlülüğü.

| Sıra | Kural (dayanak) | Koşul | Sonuç |
|---|---|---|---|
| 1 | KTK 47/a, Yön. 96 — görevli | görevli var | "geç" verilen kolun aracı hak sahibidir; diğeri DUR emrine tabidir. Kavşağa önceden girmiş araç istisnası (md. 96/a-1) notlanır. |
| 2 | KTK 47/b, İşaret Yön. md. 9 — ışık | ikisi de 'ışık' | Kırmızıda giren → ihlal (84/a ile ilgili). Sarıda giren → Adım 4 ikilem analizi sonucuna göre. İkisi de yeşil ve biri sola dönüyorsa: Yön. 102/b-7 ("emniyetle duramayacak kadar yaklaşmış" karşı akıma) → dönen yol verir. Oklu kırmızıda dönen → ihlal. |
| 3 | KTK 47/c — levha | yalnız biri 'levha-dur'/'levha-yolver' **veya** diğeri 'anayol' | Levhalı kol yol verir. İkisi de aynı düzeyde levhalıysa → kural (sıra 4+). |
| 4 | 57/b-1 | biri `gecisUstunlugu` | Öteki yol verir. |
| 5 | 57/b-2, b-3, 57/f, Yön. 109/g | biri raylı taşıt | Öteki yol verir. |
| 6 | 57/b-4 | biri bölünmüş yolda, öteki o yola çıkıyor | Çıkan yol verir. |
| 7 | 57/b-5 | biri tali, öteki ana yol (`anaYol`; KTK md. 3 tanımı gereği işaretle belirlenmiş) | Tali yol verir. |
| 8 | 57/b-6 | dönel kavşak: biri içeride | Gelen, içerideki araca yol verir. |
| 9 | 57/b-7 | biri iz/mülkten çıkış | Çıkan yol verir. |
| 10 | Yön. 109/b-8, 102/b-5 | biri dönüyor, öteki doğru geçiyor | Dönen yol verir. |
| 11 | 57/c-1; Yön. 109/c-2 | motorsuz – motorlu; traktör/iş makinesi – diğer motorlu | Motorsuz / traktör yol verir. |
| 12 | 57/c-2 | kollar ayrılmamış | **Soldaki, sağdan gelene yol verir.** |
| 13 | Yön. 109/c-4, d | araç – yaya, yaya kurala uygun geçiyor | Araç yol verir. Yaya kırmızıda ise not edilir. |
| — | Hiçbiri | veri eksik | "Belirlenemedi" ve eksik alan listesi. |

Uygulama sırası notu: KTK 57/b'nin bentleri birbirine göre sıralı değildir, aynı anda uygulanır. Tablodaki sıra yalnız çakışan durumlarda deterministik sonuç vermek içindir. Örnek: tali yoldan çıkan araç aynı zamanda dönüyor. Çakışma olursa rapor **hepsini** dayanak olarak yazar.

**"Sağdan gelen" geometrisi:** A'nın geldiği kolun yönü θ_A, A'nın gidiş başı h_A = θ_A + 180°, B'nin kolu θ_B.

```
rel = (θ_B − h_A) mod 360
0° < rel < 180°   → B, A'nın sağındadır
180° < rel < 360° → B, A'nın solundadır
rel ≈ 0° (± tolerans) → B karşıdan gelir
```

Tolerans ayarı varsayılan ±20° **[V]**.

Örnek: A güney kolundan (θ_A = 180°) kuzeye gidiyor, h_A = 0°. B doğu kolunda (θ_B = 90°). rel = 90° → B sağdadır → A yol verir (57/c-2).

**Ek yükümlülük notu (her durumda):** hak sahibi taraf için "KTK 57/a ve 52/a: kavşağa yaklaşırken yavaşlama ve dikkat yükümlülüğü" notu yazılır. Somut olarak yerine getirilip getirilmediği Adım 3'te sayısal olarak değerlendirilir.

### 4.4 Adım 3 — Görüş ve kaçınma (GFH sonuçlarıyla)

Her sürücü i ve çift j için hesap sırası:

1. **Hız** `v_i`: GFH kamera hızı varsa o, yoksa `araclar[i].hiz`. İkisi de yoksa hesap yapılmaz.
2. **Durma mesafesi:**
   - GFH'nin hız kamera hızıysa `d_dur,i` = GFH `durmaMesafesi`.
   - Hız `araclar[i].hiz`'den geliyorsa GFH'nin **aynı** işlevi kullanılır: `kontrolSatiri(v, {mu, tepkiSuresi, egim})`. μ, t ve eğim sürücünün GFH çözümlemesinden (`girdi`) alınır. Formül tekrar yazılmaz.

   ```
   d_dur = v·t + v² / (2·K),   K = max(0,01; g·(μ + eğim/100))
   ```
3. **Görüş mesafesi** `d_gör,ij`: `araclar[i].kavsak.gorusMesafesi[j]`, yoksa GFH `gorusMesafesi`.
4. **Görüşe göre azami hız:** GFH formülü (`hesapla().gorusAzamiHiz`, Excel O sütunu):

   ```
   v_max = (−K·t + √((K·t)² + 2·K·d_gör)) · 3,6
   ```

   Bu işlev GFH'den dışa aktarılır, kopyalanmaz.
5. **Sınıflandırma:**
   - `d_gör ≥ d_dur` → "ilk görüldüğü anda durabilirdi (kaçınma imkânı vardı)".
   - Değilse → "ilk görüldüğü anda duramazdı". Ek bilgi olarak `v_max` ile `v_i` ve azami hız karşılaştırılır.
6. **Görüş üçgeni (tasarım):** Yalnız yol veren taraf DUR/YOL VER kontrollü kolda ise uygulanır.

   ```
   ISD_gerekli = (V_ana / 3,6) · t_g
   ```

   - `V_ana`: hak sahibi kolun hızı. Önce azami hız (tasarım yaklaşımı), raporda ayrıca ölçülen hız.
   - `t_g`: Adım 2'deki manevraya (B1/B2/B3/C2/F) ve yol veren aracın tasarım taşıtı grubuna göre. Şerit ve eğim düzeltmeleri §2.4'teki gibi uygulanır.
   - `araclar[i].kavsak.ucgenGorus ≥ ISD_gerekli` → "görüş üçgeni yeterli", değilse "yetersiz".
   - `V_izin = ucgenGorus / t_g · 3,6` yazılır: üçgenin karşıladığı en yüksek ana yol hızı.
7. **Kontrolsüz kavşak (Case A):** tasarım ölçütü yerine 5. adımdaki karşılıklı durabilirlik kullanılır. Bu, Fricke'nin zaman–mesafe yöntemiyle aynıdır. Green Book Tablo 9-4 değeri yalnız "tasarımda beklenen üçgen kenarı" olarak bilgi amaçlı yazılır.

İsteğe bağlı bilgi (çatışma zamanı): `T_i = d_çatışma,i / v_i`. Çatışma alanını terk süresi `(d_çatışma + W_geçiş + L_i) / v_i`. "Kim çatışma alanına önce girdi?" sorusu sabit hız varsayımıyla raporlanır **[V]**. Bu hesap öneri üretmez.

### 4.5 Adım 4 — Sinyal değişim aralıkları ve ikilem bölgesi

Hesap iki ayrı mercekle yapılır.

**(a) Tasarım merceği** — kurum tarafı; sinyal süresi uygun muydu? (ITE 2020)

```
v      = yaklaşım hızı (m/s): hız sınırı (kazaYeri.azamiHiz) veya kaçınma modülündeki kavşak hızı (ayar: hangisi esas)
y_min  = t_ITE + v / (2·a_ITE + 2·g·G)      t_ITE = 1,0 s [K], a_ITE = 3,05 m/s² (10 ft/s²) [K], g = 9,81, G = eğim/100
r_min  = (W + L) / v                         L = 6,0 m [K ≈ 20 ft]
y_kurulu < y_min  → "sarı süre ITE kinematik ölçütünün altında (fark = y_min − y_kurulu)"
r_kurulu < r_min  → aynı biçimde (kurulu değer biliniyorsa)
y_min > y_üst (6 s [D]) → "fazlası tüm kırmızıya aktarılmalıdır" notu (MUTCD/ITE uygulaması)
```

Tip I ikilem bölgesi, sarı başladığında dur çizgisine mesafe x için:

```
x_dur   = v·t_ITE + v²/(2·a_ITE)     (konforlu durma mesafesi)
x_geç   = v·y_kurulu                  (sarı bitmeden dur çizgisine ulaşma, sabit hız)

x ≥ x_dur ∧ x > x_geç   → "durabilirdi; sarı bitmeden giremezdi"   (durması gerekirdi)
x < x_dur ∧ x ≤ x_geç   → "duramazdı; sarıda girebilirdi"         (İşaret Yön. md. 9'a uygun geçiş)
x ≥ x_dur ∧ x ≤ x_geç   → "seçenek bölgesi: ikisi de mümkün"
x < x_dur ∧ x > x_geç   → "TİP I İKİLEM BÖLGESİ: ne konforlu durabilir ne sarıda girebilirdi"
                           (sinyal süresi yetersizliği göstergesi → kurum)
```

Tip II göstergesi: `τ = x / v ∈ [2,5; 5,5] s` → "davranışsal kararsızlık bölgesi (bilgi)".

**(b) Olay sürücüsü merceği** — sürücü fiziksel olarak durabilir miydi?

- Aynı `x` için `x_dur,sürücü` = GFH durma mesafesi: sürücünün tepki süresi ve μ'den etkin yavaşlama.
- `x ≥ x_dur,sürücü` → "tam frenle durabilirdi".
- Raporda iki mercek yan yana yazılır. Sürücü davranışı için yasal ölçüt "emniyetle durulamayacak kadar yaklaşılmış"tır (İşaret Yön. md. 9). Hangi merceğin esas alınacağı **bilirkişi kararıdır** (açık soru S-4). Modül yalnız iki sonucu gösterir.

**Kırmızıda giriş:** `girisZamani` biliniyorsa doğrudan karşılaştırılır.

```
girisZamani > y_kurulu → "dur çizgisini kırmızıda geçti (KTK 47/b; 84/a ile ilgili hal)"
```

`girisZamani` yoksa ve `araclar[i].kavsak.isik = Kırmızı` ise yalnız beyan/delil olarak raporlanır.

### 4.6 Çalışılmış örnekler (altın test değerleri)

Ortak değerler: v = 50 km/sa = 13,8889 m/s; g = 9,81.

**Ö-1 Sinyal süresi (tasarım merceği).** t = 1,0 s; a = 3,05 m/s²; G = 0; W = 20 m; L = 6 m; kurulu sarı = 3,0 s.

- y_min = 1,0 + 13,8889 / 6,10 = **3,2769 s** → kurulu 3,0 s, 0,28 s kısa → "ITE ölçütünün altında".
- r_min = 26 / 13,8889 = **1,8720 s**.
- Eğim −%4 (yokuş aşağı) ile: y_min = 1 + 13,8889 / (6,10 − 0,7848) = **3,6131 s**.

**Ö-2 İkilem bölgesi** (Ö-1'in kavşağı, sarı = 3,0 s):

- x_dur = 13,8889 + 192,901 / 6,10 = **45,512 m**; x_geç = 13,8889 × 3 = **41,667 m**.
- x = 35 m: 35 < 45,51 ve 35 ≤ 41,67 → "duramazdı; sarıda girebilirdi". τ = **2,52 s** (Tip II içinde).
- x = 44 m: 44 < 45,51 ve 44 > 41,67 → **"Tip I ikilem bölgesi"**. τ = **3,168 s**.
- Sürücü merceği (t = 1,5 s, μ = 0,7, K = 6,867 m/s²): x_dur,sürücü = 20,833 + 14,046 = **34,879 m**. 44 ≥ 34,88 → "tam frenle durabilirdi". Bu örnek iki merceğin farklı sonuç verebildiğini gösterir.

**Ö-3 Görüş üçgeni (Case B1).** Tali yolda DUR; binek araç sola dönüyor; iki şeritli ana yol; V_ana = 50 km/sa; t_g = 7,5 s.

- ISD_gerekli = 13,8889 × 7,5 = **104,17 m**.
- Ölçülen üçgen kenarı 60 m → "yetersiz". V_izin = 60 / 7,5 × 3,6 = **28,8 km/sa**.

**Ö-4 Kontrolsüz kavşak, karşılıklı durabilirlik (GFH değerleriyle).** A: 50 km/sa, t = 1,5 s, μ = 0,7, eğim 0. B: 30 km/sa, aynı parametreler.

- d_dur,A = 20,833 + 13,8889² / (2 × 6,867) = **34,879 m**.
- d_dur,B = 12,5 + 8,3333² / 13,734 = **17,556 m**.
- A'nın B'yi ilk gördüğü anda çatışma noktasına mesafesi 25 m → 25 < 34,88 → "duramazdı". v_max,A = (−10,3005 + √(106,100 + 343,35)) × 3,6 = **39,24 km/sa**.
- Kural: A güneyden kuzeye, B doğu kolundan → rel = 90° → B sağda → **A yol vermekle yükümlü (KTK 57/c-2)**. Ayrıca A'nın görüşe göre azami hızı 39,2 km/sa'dir ve gerçek hızı 50 km/sa'dir (KTK 52/b notu). B için ek yükümlülük notu da yazılır (57/a).

**Ö-5 Kural motoru tablo testleri** (her satır bir test):

| # | Girdi | Beklenen |
|---|---|---|
| 1 | Görevli A'ya "geç" | A hak sahibi. Dayanak 47/a. |
| 2 | Işık normal; A yeşil düz, B kırmızı | B ihlal, 47/b, "84/a ile ilgili". |
| 3 | Işık normal; A yeşil sola dönüş, B karşıdan yeşil düz | A yol verir, Yön. 102/b-7. |
| 4 | Flaşör sarı A kolunda, B kolu ana yol | A yol verir, İşaret Yön. md. 9 + 47/c. |
| 5 | A DUR levhalı, B levhasız | A yol verir, 47/c. |
| 6 | A ve B ikisi de DUR levhalı; B sağda | A yol verir, 57/c-2 (levha eşitliği → kural). |
| 7 | B ambulans (md. 71, ışıklı-sesli) | A yol verir, 57/b-1. |
| 8 | Dönel kavşak; B içeride | A yol verir, 57/b-6. |
| 9 | A tali, B ana yol | A yol verir, 57/b-5. |
| 10 | A otopark çıkışı | A yol verir, 57/b-7. |
| 11 | A bisiklet, B otomobil, kollar eşit | A yol verir, 57/c-1. |
| 12 | Kollar tanımsız, `sagdanGelen` boş | "Belirlenemedi" + eksik alan. |

---

## 5. Çıktılar

### 5.1 Sonuç nesnesi (`kavsakHesapla(case, ayar)`)

```
{
  sinif: { kvsKodlari[], etiket, celiskiler[] },
  ciftler: [{ a, b, hakSahibi: 'a'|'b'|null, yolVeren, dayanak: [{madde, bent, metin}], kuralSirasi, notlar[] }],
  gorus: [{ surucu, karsi, hiz, hizKaynagi, durma, gorus, durabilirdi, vMax, ucgen?: { durum, tg, gerekli, olculen, vIzin } }],
  sinyal?: { yMin, rMin, yKurulu, rKurulu, kaynak, yeterli, ikilem: [{ surucu, x, xDur, xGec, sinif, tau, tipII, xDurSurucu, durabilirdiSurucu, kirmizidaGiris? }] },
  uyarilar[], eksikler[]
}
```

### 5.2 Etiketler

| Grup | Etiketler (yönetici panelinden değiştirilebilir) |
|---|---|
| Geçiş hakkı | "Geçiş hakkı X'tedir" · "Belirlenemedi" |
| Görüş | "Durabilirdi" · "Duramazdı" · "Görüş üçgeni yeterli" · "Görüş üçgeni yetersiz" |
| Sinyal | "Sarı süre ITE ölçütünü karşılıyor" · "Sarı süre ITE ölçütünün altında" · "Tüm kırmızı yetersiz" · "Süre bilgisi yok" |
| İkilem | "Durması gerekirdi" · "Sarıda geçebilirdi" · "Seçenek bölgesi" · "Tip I ikilem bölgesi" · "Kırmızıda giriş" |

### 5.3 Öneriler (`suggest` → ST-02 kartları; bilirkişi onayı olmadan yazılmaz)

`manifest.hooks` hedefleri:

| Kart | Ne zaman | Önerilen içerik |
|---|---|---|
| **2.27 Kavşak Yapısı ve Kavşak Kontrolü** (`yol-elemanlari.kavsak-yapisi-ve-kavsak-kontrolu`) | Her zaman (çift varsa) | Durum sınıfı: KVŞ kodları. İnceleme durumu: İNC-KVŞ-09 "Geçiş önceliği belirlendi" (veya İNC-KVŞ-13 "Belirsiz"), İNC-KVŞ-06 veya 07 (görüş). Somut tespit: ST-KVŞ-09/11/12/14/17/18. Mütalaa: kural sırası cümlesi. |
| **2.23.5 Işıklı Kontrollü Yol / Alan** (`yol-elemanlari.isikli-kontrollu-yol-alan`) | Sinyal bölümü hesaplandıysa | Sınıf IKY-04 (+ IKY-11/12/13). Mütalaa: y_min / r_min karşılaştırması ve ikilem sonucu. |
| **2.17 Kör Nokta ve Görüş Engelleri** (`yol-elemanlari.kor-nokta-ve-gorus-engelleri`) | Görüş "duramazdı" veya üçgen "yetersiz" | İnceleme notu: üçgen kenarı, gereken ISD, V_izin. |
| **2.25 Trafik İşaret Levhaları** / **2.26 Dur–Yol Ver Çizgisi** | Kollar arasında levha/çizgi eksikliği veya çelişki | İŞL-17 / YİŞ-17 "Gerekli işaretleme bulunmuyor" veya İŞL-16 "çelişkili". Yalnız bilirkişi kolu "gerekli ama yok" diye işaretlediyse önerilir; modül gerekliliği kendisi çıkarmaz. |

**Uygulama önkoşulu (2. faz):** `ModuleSuggestionStrip` "Uygula"da şu an üst düzey `entry.incelemeDurumu` alanına yazar. ST-02 kartları ise inceleme durumunu `entry.st02.incelemeDurumu`, somut tespitleri `entry.st02.somutTespitler` alanında tutar (`St02Card.tsx` 152. satır, `engine/st02.ts`). `ModuleSuggestion` arayüzüne isteğe bağlı `st02?: { sinif?, incelemeDurumu?, somutTespitler?[] }` eklenmeli ve Uygula bu alanlara yazmalıdır. Güneş modülünün ST-02 kartı 2.1'e verdiği öneri de aynı sorundan etkilenir.

**Normatif kural (SRNK) önerileri:** SRNK maddeleri `FactorDef` kartı değildir, bu yüzden `hooks` ile ulaşılamaz. Önerilen yeni uzatma noktası:

```
ModuleDefinition.normatifOneri?(ctx) → { listeId, maddeKey, kapsam:'surucu', entityIndex, cevap:'Hayır'|'Evet', gerekce }[]
```

`NormatifPanel` bunları madde yanında "öneri" çipi olarak gösterir; Uygula ile yazılır.

| Madde | Öneri koşulu |
|---|---|
| srnk-4 #8 "Tali yoldan … ana yoldan gelen araçlara yol vermişmi?" | yolVeren = sürücü ∧ kural 57/b-5 → "Hayır" önerisi |
| srnk-4 #10 "Dönel kavşaklarda … içindeki trafiğe yol vermişmi?" | 57/b-6 |
| srnk-4 #11 "Trafik ışıkları olmayan kavşaklarda geçiş hakkı önceliğine uymuşmu?" | kural sırası 4–12 |
| srnk-4 #29 "Kırmızı ışıkta geçmişmi?" | kırmızıda giriş (dikkat: soru olumsuz kurgulu; ihlal = "Evet" olmalı. Mevcut liste `ihlal: 'Hayır'`. Tutarsızlık olarak raporlanacak.) |
| srnk-4 #4 / srnk-5 #5 "Kavşağa yaklaşırken hızını düşürmüş mü" | hak sahibi dahil, v > v_max (görüşe göre) |
| srnk-5 #19 (levhalar), #20 (yanıp sönen sarı), #21 (ışık çalışmıyor → sağdan gelen) | ilgili kontrol türü ve kural |

### 5.4 Rapor bölümü (A4 `ReportSection` + DOCX `raporModeli`)

**Yerleşim:** `reportSections: [{ id: 'kavsak', title: 'Kavşak Analizi', after: 'yol-elemanlari' }]`. "2. Yol ve Çevre Elemanları" kartlarından sonra, Güneş bölümünün ardından gelir (registry sırası). Ortak metinler `src/modules/kavsak/rapor.ts` içinde tutulur; A4 ve DOCX aynı işlevleri kullanır (GFH `rapor.ts` deseni).

**Şablon** (metinler `settings.kavsak.metinler` içinde, `{…}` yer tutucuları):

> **KAVŞAK ANALİZİ**
>
> **Kavşak:** {kavşakEtiketi} ({kvsKodlari}). Kollar: {kolListesi}. Kontrol: {kontrolÖzeti}.
>
> **Geçiş hakkı:** {A} ile {B} arasında, {kuralBasamağı} uyarınca ({dayanak}) ilk geçiş hakkı {hakSahibi}'ndedir; {yolVeren} sürücüsünün {hakSahibi}'ne ilk geçişi sağlama yükümlülüğü bulunmaktadır. *Bu tespit 2918 s. KTK md. 84/h'de sayılan "kavşaklarda geçiş önceliğine uymama" hâliyle ilgili olabilir; kusur takdiri Sayın Mahkemeye aittir.* {hakSahibi} sürücüsü de KTK md. 57/a ve 52/a gereği kavşağa yaklaşırken yavaşlama ve dikkat yükümlülüğü altındadır.
>
> **Görüş:** {sürücü} için ilk görüş anında çatışma noktasına mesafe {gorus} m, durma mesafesi {durma} m (GFH: tepki {t} s, μ {mu}) → {durabilirdi/duramazdı}; görüşe göre azami hız {vMax} km/sa (ölçülen {v} km/sa). [Varsa] Görüş üçgeni: gerekli {ISD} m (AASHTO Case {case}, t_g = {tg} s), ölçülen {olculen} m → {yeterli/yetersiz}.
>
> **Sinyalizasyon:** Kurulu sarı {yKurulu} s{varsayılan işareti}, ITE kinematik en az sarı {yMin} s (t = {t} s, a = {a} m/s², eğim %{G}, v = {v} km/sa); tüm kırmızı {rKurulu} s / gereken {rMin} s → {sonuç}. {sürücü}: sarı başladığında dur çizgisine {x} m → {ikilemEtiketi} (konforlu durma {xDur} m, sarıda ulaşılabilecek {xGec} m; tam frenle durma {xDurSurucu} m).
>
> *Dipnot:* Sarı/tüm kırmızı değerlendirmesi ITE (2020) tasarım ölçütüne göredir; Türk mevzuatında bağlayıcı süre bulunmamaktadır. Hesaplar bilgi amaçlıdır.

Tablolar: (1) Kollar ve kontrol, (2) Taraf çiftleri – hak sahibi – dayanak, (3) Görüş/durma, (4) Sinyal/ikilem. DOCX için `RaporBlok` tablo ve paragraf blokları kullanılır.

---

## 6. Yönetici paneli (Ayarlar › Katsayılar › "Kavşak")

`settings.kavsak` (yeni; `mergeSettings` ve `diffSettings` SECTION etiketi güncellenecek; `knownModules` deseni geçerli).

| Ayar | Varsayılan | Kaynak |
|---|---|---|
| `itE.t` algılama-tepki (s) | 1,0 | ITE 2020 / FHWA [K] |
| `itE.a` konforlu yavaşlama (m/s²) | 3,05 | ITE 10 ft/s² [K] |
| `g` (m/s²) | 9,81 | GFH ile ortak (GFH ayarından okunur) |
| `L` taşıt boyu (m) | 6,0 | ITE ≈ 20 ft [K] |
| `sariVarsayilan` (s) | 3,0 | Öztürk vd. 2008 (Ankara uygulaması) [V] |
| `sariUst` / `sariAlt` (s) | 6,0 / 3,0 | MUTCD 2009 §4D.26 [D] |
| `tipII` aralığı (s) | 2,5 – 5,5 | Zegeer & Deen 1978 [D] |
| `tasarimHizi` kaynağı | "azami hız" / "kavşak hızı (kaçınma modülü)" / "ölçülen hız" | [V] |
| `tg` tablosu (B1, B2, B3, C2, F × binek/tek/kombine) | §2.4 tablosu | AASHTO 2018 / TxDOT [K]; F [D] |
| `tgSeritEk` (binek/kamyon) | 0,5 / 0,7 | [K] |
| `tgEgimEk` (B1, B2, B3) ve eşik | 0,2 / 0,1 / 0,2; %3 | [K] |
| `caseA` tablosu (km/sa → m) | §2.4 | AASHTO Tablo 9-4 [D] — yalnız bilgi |
| `aracGrubu` eşlemesi (araç cinsi → binek/tek/kombine/motorsuz/traktör) | Otomobil, Minibüs, Kamyonet → binek; Otobüs, Kamyon → tek; Çekici, Çekici + yarı römork, Römorklu → kombine; Bisiklet, EKÜA → motorsuz | [V] (GFH μ grup tablosu ile aynı editör deseni) |
| `sagdanTolerans` (°) | 20 | [V] |
| `kuralSirasi` | §4.3 sırası, her satırın etiketi ve madde metni | KTK / Yönetmelik [K]. Sıra değiştirilebilir. Metinler mevzuat değişikliğinde güncellenir. |
| `etiketler` | §5.2 | [V] |
| `oneriEslemesi` | sonuç → kart sınıf / İNC / ST kodları (§5.3) | [V] |
| `metinler` | §5.4 rapor şablonları, başlık "KAVŞAK ANALİZİ", dipnot | [V] |

Editör: `src/pages/ayarlar/KavsakAyarEditor.tsx`. Tablolar, GFH'deki `MuTablosuEditor` gibi satır düzenlemeli olur; "paket değerlerine dön" düğmesi ve değişen hücre vurgusu (`bg-altin-100`) bulunur.

---

## 7. Mevcut modüllerle örtüşme ve tutarlılık

| Modül | İlişki |
|---|---|
| **Görüş – Fren İzi – Hız** | **Tek kaynak.** Durma mesafesi, μ (sistem tablosu), tepki süresi, eğim, görüşe göre azami hız GFH'den alınır (`cozumleHepsi`, `kontrolSatiri`, `hesapla`). Kavşak modülü yalnız "kavşak bağlamındaki görüş mesafesi"ni ekler; bu da boşsa GFH görüş mesafesine düşer. GFH'ye dokunulmaz, yalnız gerekli işlevler dışa aktarılır. `manifest.dependsOn: [{ id: 'gorus-fren-hiz', version: '1' }]`. |
| **Güneş Etkenliği** | `araclar[].seyirYonu` kol yönü yedeği olarak kullanılır. Güneşte kamaşma "Yüksek/Tam körlük" ise kavşak raporunda "görüş, güneş kamaşması nedeniyle ayrıca kısıtlanmış olabilir" notu yazılır; sayıya etki etmez. |
| **Kazadan Kaçınma (Sayfa 19)** | `kavsakHizi` okunur, yazılmaz. Kaçınma senaryoları puanlaması kavşak modülünde tekrarlanmaz; kavşak "durabilirdi/duramazdı" sonucunu senaryo puanı için **bilgi** olarak kaçınma sayfasında gösterebilir (2. fazda isteğe bağlı). |
| **Sorumluluk Puanlaması** | Doğrudan yazma yoktur. Sinyal süresi yetersizse veya Tip I ikilem varsa Sorumluluk sayfasında "yoldan sorumlu kurum tarafı eklenmesi değerlendirilebilir" bilgi notu gösterilir (taraf otomatik eklenmez). Normatif öneriler (§5.3) bilirkişi uygularsa normatif toplamı, o da kaçınma/sorumluluk temel puanını dolaylı olarak etkiler. Bu zincir bilinçli olarak bilirkişi onayına bağlıdır. |
| **Normatif (SRNK-4, SRNK-5, İŞRNK)** | §5.3 öneri çipleri. İŞRNK'deki kavşak sayım/sinyalizasyon gerekliliği bloğu (kavşak tipi, 1 dk araç sayısı, hareket sayısı, ×12 saat, MUTCD/SweRoad gereklilik maddeleri) bu fazda alınmaz. Excel formüllerinde `#REF!` var (`AS31`, `AS33` hatalı karşılaştırmalar) → ayrı tutarsızlık maddesi ve S-8. |
| **ST-02 kartları 2.27 / 2.23.5 / 2.17 / 2.25 / 2.26** | Alanları okunur (ön değer); modül kart değerini değiştirmez, yalnız öneri verir. |

---

## 8. Doğrulama planı

1. **Birim / altın testler** (`tests/golden/kavsak.test.ts`):
   - Ö-1…Ö-4 sayısal değerleri (tolerans 1e-3).
   - Ö-5 kural motoru tablosunun 12 satırı.
   - "Sağdan gelen" açı hesabı: 0°, 90°, 180°, 270°, sınır ±tolerans.
   - GFH ile tutarlılık: aynı sürücüde kavşak `durma` = GFH `durmaMesafesi` (kamera hızı varken), `vMax` = GFH `gorusAzamiHiz`.
   - Ayar değişince sonuç değişir. Örnek: a = 3,05 → 3,048 ile y_min değişimi.
2. **Rapor testleri:**
   - `tests/unit/docx-rapor.test.ts` desenine göre `kavsakRaporModeli` blokları: başlık, 4 tablo, dipnot, boş dosyada tek paragraf.
   - Yasak ifade denetimi: rapor metninde "asli kusurlu", "kusur oranı" dizgisi **geçmemeli**. Yalnız "84/h ile ilgili olabilir" kalıbı geçebilir.
3. **Öneri testi:**
   - 2.27 hedefinde öneri üretimi.
   - ST-02 alanlarına (`st02.incelemeDurumu`, `somutTespitler`) yazılması.
   - Onaysız yazılmaması.
4. **Veri şablonu:** yeni alanlar `veriSablonu` dışa/içe aktarımında gidip gelir; `npm run sablon` ile örnek dosyalar yeniden üretilir.
5. **E2E (Playwright):**
   - Örnek dosyada 2 araç.
   - 2.27 = "Dört kollu" + "Kontrolsüz".
   - Kollar (G 180°, D 90°) girilir ve araç kolları atanır.
   - Modül sayfasında "Geçiş hakkı 2. araçta (57/c-2)" görülür.
   - 2.27 kartında öneri → Uygula → kartta inceleme durumu "Geçiş önceliği belirlendi".
   - Rapor önizlemede "KAVŞAK ANALİZİ" bölümü görülür.
   - Sinyal senaryosu: Ö-2'nin x = 44 m girdisiyle "Tip I ikilem bölgesi" görülür.
   - Uygulama içi gezinme kullanılır (bellek notu: `page.goto` kaydı kaçırabilir).
6. `npm test && npm run build && npx playwright test`.

---

## 9. Açık sorular (ürün sahibi)

| # | Soru | Önerilen geçici davranış |
|---|---|---|
| S-1 | Arayüzde "geçiş üstünlüğü" yerine "geçiş hakkı / önceliği" terimi kullanılsın mı? (§1.2) | Evet; "geçiş üstünlüğü" yalnız md. 71 araçları için. |
| S-2 | Rapor cümlesinde KTK 84/h'ye atıf ("ilgili olabilir") yapılsın mı, yoksa yalnız kural ve dayanak mı yazılsın? | Atıf yapılsın, kusur ifadesi kullanılmasın. |
| S-3 | Türkiye'de kurulu sarı süre için bağlayıcı bir KGM, belediye veya TSE değeri var mı? Varsayılan 3 s uygun mu? | 3 s [V]; raporda "varsayılan" işareti. |
| S-4 | İkilem değerlendirmesinde sürücü davranışı için esas mercek: ITE konforlu yavaşlama mı, sürücünün tam fren durma mesafesi (GFH) mi? | İkisi yan yana; esas seçimi bilirkişide (sayfada seçim, raporda belirtilir). |
| S-5 | Kol yönleri (azimut) haritadan seçilsin mi (Güneş `KonumSecici` gibi), yoksa sayı/seçim yeterli mi? | 1. sürüm sayı + "sağdan gelen" elle yedek; harita sonra. |
| S-6 | SRNK öneri çipleri için `NormatifPanel`'e uzatma noktası eklenmesi onaylanıyor mu? (srnk-4 #29 olumsuz kurgu tutarsızlığı dahil.) | Evet, ayrı tutarsızlık maddesi. |
| S-7 | `ModuleSuggestionStrip`'in ST-02 kartlarında `st02.incelemeDurumu`/`somutTespitler` alanlarına yazacak şekilde genişletilmesi (Güneş önerisini de düzeltir) onaylanıyor mu? | Evet. |
| S-8 | İŞRNK "kavşak sayımı + sinyalizasyon gerekliliği" (MUTCD 4C / SweRoad) bu modülün 2. alt fazı mı olsun, ayrı modül mü? Excel formüllerindeki `#REF!` nasıl yorumlanmalı? | Bu fazda yok; ayrı tasarım. |
| S-9 | `araclar[].kazaOncesiHareket` alanının liste kaynağı yanlış (meslek listesi). Düzeltilsin mi, yoksa kavşak "hareket" alanı onun yerine mi geçsin? | Kavşak alanı ayrı; v1 alanı tutarsızlık raporuna eklenir. |
| S-10 | Green Book Case A tablosu ve Case F t_g değerleri birincil kaynaktan (Green Book 2018 basılı) doğrulanabilir mi? Kombine taşıt B1 için 11,5 s (AASHTO) mı, 9,5 s (NCHRP HFG 2025) mı? | 11,5 s; Case A yalnız bilgi. |
| S-11 | Yargıtay karar tam metinleri (4. HD 04.02.2025 ve kavşak + 52/a tali kusur içtihadı) bilgi bankasına eklenecek mi? Rapor dipnotunda kullanılacak mı? | Doğrulanana kadar raporda içtihat atfı yok. |

---

## 10. Geçici kararlar (ürün sahibi / koordinatör, 29.11.2026) ve uygulama notları

| # | Karar | Uygulama |
|---|---|---|
| S-1 | "Geçiş hakkı / önceliği" terimi; "geçiş üstünlüğü" yalnız md. 71 araçları | Arayüz, rapor ve kural etiketleri |
| S-2 | KTK 84/h atfı rapor cümlesinde **varsayılan kapalı**; varsayılan cümle yalnız kural ve dayanağı söyler | `settings.kavsak.kusurAtfi` (Ayarlar › Katsayılar › Kavşak Analizi) |
| S-3 | Sarı 3 s "varsayım" etiketiyle, ayarlanabilir | `sariVarsayilan`; girilmezse raporda "(girilmedi; varsayım)" |
| S-4 | İki mercek (ITE konforlu yavaşlama / sürücünün tam fren durma mesafesi) yan yana; hiçbiri esas ilan edilmez | Modül sayfası ve rapor ikilem tablosu |
| S-5 | Kol yönleri sayı (°) girişi + basit SVG kavşak önizlemesi; harita yok | `KavsakSvg` (Veri Girişi ve modül sayfası) |
| S-6 | `normatifOneri` uzatma noktası: yalnız öneri çipi, bilirkişi "Uygula" demeden cevaba yazılmaz | `src/modules/normatifOneri.ts` (kaynak listesi) + `NormatifPanel` öneri çipi |
| S-7 | Genel `ModuleSuggestion.st02` alanını Ayna modülü çalışması ekliyor | Kavşak önerileri yerel `KavsakSt02Oneri` tipiyle `st02Ekle` yardımcısı üzerinden taşınır (`oneri.ts`); `types.ts` ve `ModuleSuggestionStrip` değiştirilmedi. Öneri `incelemeDurumu` vermez (kart durumunu değiştirmez). |
| S-8 | İŞRNK sinyalizasyon gerekliliği kapsam dışı (gelecek modül) | Tutarsızlık #65, açık soru #33 |
| S-9 / srnk-4 #29 | Çekirdek / Excel içeriği düzeltilmez | Tutarsızlık #63, #64; açık sorular #30, #31 |
| S-10 | B1 kombine taşıt t_g = 11,5 s (AASHTO 2018 Tablo 9-6) | `tg` tablosu ayardan düzenlenir |
| S-11 | Doğrulanmamış Yargıtay atıfları rapora **asla** girmez (bu belgede kalır) | Rapor metinlerinde içtihat atfı yok; test bunu denetler |
| Rapor yeri | `after: 'yol-elemanlari'`; bağlı olduğu bölüm bulunamayan modül bölümü sonuçtan önceye düşer | `src/lib/rapor.ts › raporPlani` |

Uygulama notları:
- Görüş: hız önce GFH kamera hızı, yoksa `araclar[].hiz`; durma mesafesi GFH `kontrolSatiri`, görüşe göre azami hız GFH `hesapla` ile (μ sistem tablosu, sürücü tepki süresi, eğim GFH girdisinden). Kavşak görüş mesafesi girilmezse GFH görüş mesafesi.
- Taraf görüş mesafesi araç başına tek değerdir (iki taraflı kazalar için); çift başına görüş sonraki sürüme bırakıldı.
- 2.25 / 2.26 kartlarına öneri bu sürümde yok ("gerekli ama yok" girdisi tanımlanmadı).
- Sağdan gelen: kol yönü yoksa aracın Güneş modülü seyir yönü (`araclar[].seyirYonu`) kullanılır; ikisi de yoksa 1.–2. araç için `ciftKonum`.
