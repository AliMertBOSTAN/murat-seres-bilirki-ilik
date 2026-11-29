# İz Analizi modülü (`iz-analizi`): literatür ve tasarım

> **Durum:** 1. aşama. Bu belge literatür taramasını ve tasarımı içerir, uygulama kodu yoktur.
> Kayıttaki iskelet: `skeleton('iz-analizi', 'İz Analizi', 'Araç yükü, lastik, kayma, sürüklenme ve fren izleri ile ölü/yaralıya ait izlerin değerlendirilmesi.')` (`src/modules/registry.ts`).
> **Kural:** Her katsayı ve eşik için ya bir kaynak verilir ya da **"varsayım — yönetici ayarından değiştirilebilir"** etiketi konur.

---

## 1. Bilirkişi için amaç ve sınırlar

### 1.1 Modülün cevapladığı sorular
Rapordaki "6. Araç yüküne ait izler", "7. Lastik, kayma, sürüklenme, fren izleri" ve "10. Ölü-yaralıya ait izler" bölümleri için şu teknik sorulara **kaynağı belli ve aralık olarak verilen** cevaplar üretir:

1. **İz kaydı:** Kaza yerindeki her iz nedir (tür), hangi araca ya da kişiye aittir, uzunluğu ve geometrisi nedir, **hangi belgeden alınmıştır** (tutanak, kroki, fotoğraf, keşif, kamera, bilirkişinin kendi ölçümü) ve ölçüm ne kadar güvenilirdir?
2. **İzden hız aralığı:** İz türüne göre izin başındaki asgari ya da yaklaşık hız, **en az ile en çok arasında bir aralık** olarak verilir:
   - savrulma (yaw / yanal kayma) izinden kritik hız,
   - farklı yüzeylerden geçen ya da kesintili fren izinden birleşik hız,
   - ABS'li araçta görülen gölge izden asgari hız,
   - çarpma sonrası sürüklenmeden çarpma sonrası hız,
   - motosikletin yana yatıp kaymasından hız,
   - yayanın fırlatılma mesafesinden çarpma hızı (Searle, Wood ve diğer modeller).
3. **Çarpma noktası (ÇN):** Kazıma, oyuk, sürtünme izleri, izdeki yön değişimi ve döküntü alanından çarpma noktasının nerede olduğu ve bunun güvenilirlik sırası.
4. **Yük:** Yükün izleri (dökülme, kayma) ile yükün frenleme ve savrulma üzerindeki olası etkisi. Bu bölüm nitel bir değerlendirmedir ve uyarı üretir.

### 1.2 Hukuki ve teknik sınırlar (modülün söylememesi gerekenler)
- **6754 sayılı Bilirkişilik Kanunu md. 3/2:** "Bilirkişi, raporunda çözümü uzmanlığı, özel veya teknik bilgiyi gerektiren hususlar dışında açıklama yapamaz; hukuki nitelendirme ve değerlendirmelerde bulunamaz." ([mevzuat.gov.tr, 6754](https://www.mevzuat.gov.tr/mevzuatmetin/1.5.6754.pdf)) Bu nedenle modül **kusur, asli/tali, illiyet** ya da "hız sınırını ihlal etmiştir" türünden bir **hukuki sonuç** yazmaz. Yalnızca "hesaplanan aralık, kaza yeri azami hızının üzerindedir/altındadır/bu sınırı kapsar" biçiminde **teknik bir karşılaştırma** yapar. Hukuki değerlendirme Sorumluluk modülünde ve bilirkişinin kendi mütalaasında kalır.
- **Tek sayı verilmez.** Tüm hızlar `[en az – en çok]` aralığıyla ve dayandığı varsayımlarla birlikte verilir. Bir "nominal" değer gösterilebilir, ancak raporda **aralığın yerine geçmez**.
- **İzden çıkan hız çoğu zaman bir alt sınırdır.** İz başlamadan önce de hız kaybedilmiş olabilir: fren tepki ve devreye girme süresi ya da ABS'nin görünmez evresi. Bu yüzden modül "fren izinden hesaplanan hız, izin başladığı andaki **asgari** hızdır" uyarısını **her zaman** yazar ([SAE 950354](https://saemobilus.sae.org/content/950354), [SAE 2007-01-0723](https://saemobilus.sae.org/content/2007-01-0723)).
- **Kritik hız formülünün geçerlilik koşulları vardır.** İz gerçekten yanal kayma (savrulma) izi olmalıdır, iz başından ölçülmelidir ve frenleme sırasında oluşan izlerde hız fazla hesaplanabilir (bkz. §2.2). Koşullar sağlanmazsa modül hesabı yapar, ancak **"ön değerlendirme — koşullar sağlanmadı"** etiketiyle gösterir.
- **Yaya fırlatma modelleri yüksek belirsizlik taşır** (Bhalla vd. 2002, IRCOBI; Batista: ampirik modeller yaklaşık ±10 km/sa). Model sonuçları **ortalanmaz**. Her model ayrı gösterilir, ardından kapsayıcı aralık ve ortak aralık verilir.
- **Çarpma noktası bölümü nitel bir sıralamadır.** Modül koordinat üretmez ve "ÇN şuradadır" diye kesin hüküm vermez. "Kanıtlar en güçlüden zayıfa şunlardır, ÇN bu bölgeyle tutarlıdır" der.
- Modül **ST-02 kartlarına kendiliğinden yazmaz.** `suggest` yalnızca öneri üretir, bilirkişi "Uygula" demeden karta hiçbir şey geçmez (mevcut desen, `ModuleDefinition.suggest`).

---

## 2. Literatür özeti

### 2.1 Türk mevzuatı: izlerin toplanması ve kaydı
- **2918 sayılı KTK md. 83:** Trafik zabıtası kazanın nedenlerini, **izlerini ve delillerini** belirleyerek kaza tespit tutanağı düzenler (metin [Uyuşmazlık Mahkemesi kararında](https://kararlar.uyusmazlik.gov.tr/Uploads/2021-248.pdf) aktarılmıştır).
- **EGM "Trafik Denetimlerinde ve Trafik Kazalarında Alınacak Önlemlere İlişkin Yönerge"** (İçişleri Bakanı onayı 31.10.2011, 14.10.2018 değişiklikleriyle) ([trafik.gov.tr](https://www.trafik.gov.tr/kurumlar/trafik.gov.tr/03-Mevzuat/Trf_Kaza_Yonerge.pdf)):
  - **md. 49/f:** İz ve deliller tespit edilir, ölçülür ve fotoğraflanır. İnceleme, çabuk kaybolabilecek delillerden başlanarak dıştan merkeze doğru yapılır.
  - **md. 50:** Araştırılacak izlerin listesi. **Bu liste uygulamadaki kartlarla birebir örtüşür:** a-1 kan, vücut sıvısı, doku ve organ izleri (→ 10.1, 10.2); a-2 eşya ve giysi ile yerleri (→ 10.4); b-1.1 frenlemeye ait izler "(bloke, zıplama veya ABS)" (→ 7.8, 7.9); 1.2 jant izleri (→ 7.6); 1.3 ve 1.5 kırık parça, boya ve döküntü (→ 6.1, 6.2); 1.7 virajlarda ağırlık transfer izleri (→ 7.7); 1.8 yuvarlanma, kayma ve sürüklenmeye bağlı tekerlek izleri (→ 7.10, 7.11); 2.6 lastik diş derinliği (4'ten az tekerlekli araçta 1 mm, 4 ve daha fazla tekerlekli araçta 1,6 mm) (→ 7.4); b-3 yükün izleri (→ 6.3, 6.5).
  - **md. 51/a:** İzler işaretlenir, numaralanır ve **birbirine, araçlara, çarpışma (kilitlenme) noktasına, yol kenar çizgilerine ve sabit bir yapıya** olan uzaklıkları ölçülür. **md. 51/b:** Fotoğraflar araçların geliş yönünden başlanarak 5–10 m aralıklarla dört yönden çekilir. Fren, sürtünme ve kazınma izleri ile yük durumu fotoğraflanır.
  - **md. 55/c–ç:** Krokide KUZEY yönü gösterilir. Yer yetmezse ek kroki ya da ek A4 kâğıdı kullanılır.
  - **Tasarıma etkisi:** Her iz kaydında **kaynak belge** (tutanak, kroki, fotoğraf, ek kroki), **referans noktası** (ÇN, kenar çizgisi, sabit yapı) ve **ölçüm yöntemi** alanları zorunlu tutulur. Bunlar Yönerge md. 51'deki ölçüm mantığının karşılığıdır.
- **Tutanağın ispat değeri:** Yargıtay, kaza tespit tutanağını aksi ispat edilene kadar geçerli bir belge sayar ve aksinin tanıkla da ispatlanabileceğini kabul eder (Yargıtay HGK E. 2012/1476, K. 2013/564; [hukukihaber.net özeti](https://www.hukukihaber.net/kaza-tespit-tutanagindaki-ikrarin-ispat-degeri)). Modül bu nedenle "ölçüm tutanaktan alınmıştır" ile "fotoğraftan bilirkişice ölçeklenmiştir" ayrımını raporda açıkça yazar.

### 2.2 Savrulma (yaw) izi ve kritik hız
- **Formül:** Yarıçap, kiriş (C) ve orta ordinattan (M) hesaplanır: `R = C²/(8M) + M/2`. Hız `v = √(μ·g·R)` olur (ABD birimleriyle `S ≈ √(15·f·R)`, mph ve ft). Sürücü eğitim belgelerindeki bu iki formül ve "ağırlık merkezi yarıçapı için iz genişliğinin yarısını çıkar" düzeltmesi ([CriticalSpeedYaw eğitim notu, Scribd](https://www.scribd.com/document/414382579/CriticalSpeedYaw-pdf); [J.S. Held, tread detachment yaw analizi](https://jsheld.com/uploads/Speed-Analysis-of-Yawing-Passenger-Vehicles-Following-a-Tire-Tread-Detachment.pdf)). Dever (enine eğim, e) varsa yatay kurp denklemi kullanılır: `v = √(g·R·(μ+e)/(1−μ·e))`. Bu, AASHTO Green Book'taki yatay kurp formülünün tersine çevrilmiş halidir. AASHTO metni bu çalışmada açılamadı, bu yüzden formül uygulamada **"doğrulanmalı"** notuyla girer.
- **Lambourn (1989),** *J. Forensic Sci. Soc.* 29:371–386, "The calculation of motor car speeds from curved tyre marks" ([TRID 313551](https://trid.trb.org/view/313551)). Koşullar: iz açıkça yanal kayma ve yaw göstermelidir, yarıçap doğrudan yol yüzeyinden ölçülmelidir, yalnızca **izin ilk kısmı (genellikle yaklaşık 15 m)** ölçülür. Hız, **izin başındaki hız ±%10** olarak kabul edilir ([SAE 2013-01-0779 özeti](https://saemobilus.sae.org/content/2013-01-0779) ve [SWOV kaydı](https://swov.nl/en/publicatie/evaluation-vehicle-velocity-predictions-using-critical-speed-formula)).
- **Wach (SAE 2013-01-0779):** Lambourn yönergelerine uyulduğunda ±%10'luk iddiayı destekler. Frenleme yavaşlaması bilinmiyorsa ve iz çok kıvrıksa kirişin kısaltılmasını ve M/C oranının ayarlanmasını önerir.
- **Amirault ve MacInnis (SAE 2009-01-0103):** Saha testinde **ayrılma noktasından itibaren 20 m kiriş** en tutarlı sonucu vermiştir. Ortalama fren sürtünmesiyle hesaplanan hız, ölçülen hızı **%4,1 ± %6,3** fazla tahmin etmiştir ([SAE 2009-01-0103](https://saemobilus.sae.org/content/2009-01-0103)).
- **Brach (SAE 970957):** Doğruluk araç ivmelenirken en yüksek, **frenlemede en düşüktür**. **SAE 2003-01-0888:** Etkin frenleme varken kritik hız formülü, izin başındaki hızı **fazla** tahmin eder ([SAE 2003-01-0888](https://saemobilus.sae.org/content/2003-01-0888)).
- **Eleştiriler:** Dickerson vd. (SAE 950137) formülü çoğu koşulda isabetsiz bulur ([SAE 950137](https://saemobilus.sae.org/content/950137)). Richardson vd. (SAE 2012-01-0600) ilkeleri geçerli sayar, ancak uygulama hatalarını belgeler ([SAE 2012-01-0600](https://saemobilus.sae.org/papers/a-critique-critical-speed-yaw-mark-research-2012-01-0600)). Kiriş uzunluğu seçimi: [TRID 663116](https://trid.trb.org/View/663116). Çok noktalı eğri uydurmanın belirsizliği: [SAE 2019-01-0428](https://saemobilus.sae.org/content/2019-01-0428).
- **Tasarıma etkisi:** (i) Lambourn'un ±%10'luk yöntem bandı ile μ ve ölçüm belirsizliği **ayrı ayrı** gösterilir, ardından birleştirilir. (ii) "Fren uygulanıyor muydu?" sorusu **zorunludur**. Cevap "evet" ise sonuç "üst sınıra yakın/fazla tahmin olabilir" uyarısıyla işaretlenir. (iii) Kiriş izin başından alınmadıysa ya da C, yönetici aralığının (varsayılan 15–20 m) dışındaysa uyarı verilir.

### 2.3 Fren izleri: düz, birleşik (çok yüzeyli), kesintili ve ABS
- **Temel bağıntı** mevcut GFH modülünde zaten var: `v = √(2·g·(μ + eğim/100)·d)` (`src/modules/gorus-fren-hiz/compute.ts`, `hesapla()` içindeki J sütunu, Excel ile birebir). **Bu modül düz ve tek yüzeyli izi yeniden hesaplamaz** (bkz. §7).
- **Birleşik hız:** İz farklı yüzeylerden geçiyorsa her bölümün enerji kaybı toplanır: `v₀ = √(v_son² + Σ 2·g·(μᵢ ± eğimᵢ)·dᵢ)`. Bu, kök içinde karelerin toplanmasına eşdeğerdir (ABD Ordusu FM 19-25 Bölüm 12, [globalsecurity.org](https://www.globalsecurity.org/military/library/policy/army/fm/19-25/CH12.htm); çok yüzeyli hesaplayıcı: [Atlanta Engineering](https://atlantaeng.com/calculatormultiple.html)). İzler eşit değilse en uzun izi ya da ortalamayı almak yerine **adım adım** hesap önerilir ([TRID 903166](https://trid.trb.org/View/903166)).
- **Kesintili (zıplama veya kesik) iz:** Boşlukların yavaşlamaya katkısı belirsizdir. Modül iki uç durum hesaplar: boşlukta frenleme yok (yalnızca görünen izler toplanır, **alt sınır**) ve boşlukta da tam frenleme var (toplam uzunluk, **üst sınır**). Boşlukta "frenleme var mıydı" sorusu bilirkişiye bırakılır. Bu uç durum yaklaşımı yöntem gereği seçilmiştir; boşluk katkısını sayısal olarak veren bir kaynak bulunamadı.
- **ABS:** ABS'li otomobiller kuru zeminde ani frenlemede çoğu zaman görünür iz bırakmaz ([SAE 900106](https://saemobilus.sae.org/content/900106)). Silik izler yalnızca çok az özel durumda görülür ve sürtünme değerleri hız ve ABS durumuna göre yalnızca biraz değişir (Metz ve Meyers, [SAE 2010-01-0100](https://saemobilus.sae.org/papers/controlled-braking-experiments-without-abs-2010-01-0100)). ABS yaklaşık %5–25 kayma tutar ve silik ya da kesintili iz bırakır (Brown vd., [SAE 2007-01-0723](https://saemobilus.sae.org/content/2007-01-0723)). İzler seyrektir, bozuk yüzeyde daha olasıdır ve bazen belirginleştirilebilir (Lambourn, [SAE 940723](https://saemobilus.sae.org/papers/braking-cornering-effects-without-anti-lock-brakes-940723)). Çekicide "gölge iz" örneği: [J.S. Held](https://www.jsheld.com/uploads/Full-Scale-Testing-and-Analysis-of-Tractor-Trailer-Braking-Performance-With-and-Without-Trailer-Anti-Lock-Brakes.pdf). **Tasarıma etkisi:** ABS izinde aynı formül kullanılır, ancak sonuç her zaman **asgari hız** olarak etiketlenir. İzin başlangıcı belirsizse bu bir girdi olarak işaretlenir ve rapora yazılır. "İz yok" durumu hesap üretmez. Yalnızca "ABS nedeniyle iz yokluğu frenleme yapılmadığı anlamına gelmez" notu önerilir.
- **Ağır vasıta:** Kamyon fren izlerinden hız hesabının ayrıntısı için Reed ve Keskin, [SAE 920606](https://saemobilus.sae.org/content/920606). Ağır vasıta μ değerleri GFH μ tablosundaki "Kamyon / çekici" grubundan gelir.

### 2.4 Çarpma sonrası sürüklenme ve dönme
- Çarpma sonrası aracın durma noktasına kadar aldığı yol için `v_ç = √(2·f·g·d)` kullanılır. Araç dönüyorsa **etkin sürükleme katsayısı düz frenlemedeki değerin oldukça altına iner**, tekerlekler kilitli olsa bile (Erickson ve Hayes 2008, "Drag Factor Attenuation for Rotating Vehicles", [TRID 864126](https://trid.trb.org/view.aspx?id=864126)). Yüksek yaw hızındaki dinamik: Rose, Carter ve Beauchamp 2016 ([J.S. Held](https://www.jsheld.com/uploads/Post-Impact-Dynamics-for-Vehicles-with-a-High-Yaw-Velocity.pdf)). Dönme sürtünmesi: Keifer vd. [SAE 2005-01-1203](https://saemobilus.sae.org/content/2005-01-1203). Tarihçe: Fonda ve Metz, [SAE 930653](https://saemobilus.sae.org/papers/post-impact-spin-1968-1993-930653). Lastik ile yol arasındaki sürükleme katsayısının en etkili parametre olduğu: Brach ve Casper, [SAE 2018-01-0526](https://saemobilus.sae.org/content/2018-01-0526).
- **Tasarıma etkisi:** `f`, μ tablosundaki değerin bir **çarpanı** olarak bir aralıkla verilir: `f ∈ [k_min·μ, k_max·μ]`. Varsayılan değerler `k_min = 0,5` ve `k_max = 1,0`'dır. Literatür yalnızca "belirgin düşüş" diyor, sayısal bir alt sınır bulunamadı. Bu nedenle **bu iki değer "varsayım — yönetici ayarından değiştirilebilir"**. Hasarlı ya da kilitli tekerlek, jant üzerinde kayma ve devrilme gibi durumlar için bilirkişi `f` değerini kendisi girebilir. Bunun için gerekçe alanı zorunludur.

### 2.5 Motosikletin yatarak kayması
- Peck, Focha ve Gloekler, "Motorcycle Sliding Friction for Accident Investigation": 15 pist kazasında ortalama sürükleme katsayısı **0,45 g (SS 0,09)**, 14 kontrollü testte **0,48 g (SS 0,08)**. Bartlett vd. (2007) derlemesinde tüm veri ortalaması **0,48 g (SS 0,13)**, spor motosikletlerde **0,37 g (SS 0,08)** ([PDF](https://static1.squarespace.com/static/52181f6ce4b00b7f8bab1355/t/55e0c60ae4b08ff871f20da9/1440794122806/Sliding+Motorcycle+Friction+for+Accident+Investigation.pdf)). Daha eski çalışmalar: Day ve Smith, [SAE 840250](https://saemobilus.sae.org/content/840250); Lambourn, [SAE 910125](https://papers.sae.org/publications/technical-papers/content/910125/); Carter vd., [SAE 961017](https://saemobilus.sae.org/content/961017); Medwell vd., [SAE 970963](https://saemobilus.sae.org/content/970963). Güven sınırları: Wood vd. 2008, *Proc. IMechE D*, "Confidence limits for motorcycle speed from slide distance" ([Sage](https://journals.sagepub.com/doi/10.1243/09544070JAUTO731)).
- **Tasarıma etkisi:** Varsayılan aralık **ortalama ±1 SS**'dir: genel 0,35–0,61, spor motosiklet 0,29–0,45. Bu aralıklar yönetici tablosundadır. Asfalt dışındaki yüzeyler (çakıl, toprak, çim) için değer yoktur. Bu hücreler boş bırakılır ve "değer girilmemiş — hesap yapılmaz" uyarısı verilir.

### 2.6 Yaya fırlatma mesafesi
- **Searle ve Searle (1983), SAE 831622; Searle (1993), SAE 930659:** Fırlatma açısı θ ve yayanın yerle sürtünmesi μ olmak üzere toplam fırlatma mesafesi `D = v²·(cosθ + μ·sinθ)²/(2·g·μ)`, buradan `v = √(2·g·μ·D)/(cosθ + μ·sinθ)`. Açı bilinmediği için uç değerler alınır. tanθ = μ iken `v_min = √(2·μ·g·D/(1+μ²))`, θ = 0 iken `v_max = √(2·μ·g·D)` (türetim: Becker, Reade ve Scurlock, Virtual CRASH ile IPTM testleri, [arXiv:1512.00790](https://arxiv.org/pdf/1512.00790), denklem 33–42). Searle'ün kullandığı sürtünme değerleri yaş ya da kuru fark etmeksizin **asfaltta 0,66, çimde 0,79**'dur ([TARO, L. Martinez](http://www.tarorigin.com/art/Lmartinez/Ped/)). Searle formülü yayanın fırlatıldığı **asgari** hızı verir, yani araç hızının doğrudan kendisini vermez ([SAE 930659](https://saemobilus.sae.org/content/930659/)). Bu bağıntıda yayanın kütle merkezinin ilk yüksekliği (H) ihmal edilmiştir. H terimli biçim orijinal makaleden doğrulanmadan **uygulanmayacak** (açık soru).
- **Wood:** Kaput açısı, araç yavaşlaması ve benzeri etkileri bir katsayıda toplayan bağıntı `v [km/sa] = C_W·√S [m]`'dir. Yuvarlanmasız önden çarpmada **çocuk için C_W = 7,308–14,04, yetişkin için 7,02–13,57**. Yuvarlanmalı çarpmada yetişkin için **9–16,2 (ortalama 12)**. **Hill/Dettinger** gerçek kaza verisinde `v = 3,58·√S` (m/s), yani `12,89·√S` (km/sa) (Andraș, Kertesz ve Popescu 2019, Annals Univ. Petroşani Mech. Eng. 21:5–14, [PDF](https://www.upet.ro/annals/mechanical/pdf/2019/02_Andras_Kertesz_Popescu.pdf), Wood'a atıfla). Wood, Simms ve Walsh 2005, *Proc. IMechE D* 219 ([Sage](https://journals.sagepub.com/doi/10.1243/095440705X6703)). Simms, Wood ve Walsh 2004, "Confidence limits for impact speed estimation from pedestrian projection distance", *IJCrash* 9(2):219–228 ([Springer](https://link.springer.com/article/10.1533/ijcr.2004.0283)): yaya/araç kütle oranı ve yaya ile yol arasındaki yavaşlama katsayısı biliniyorsa belirsizlik belirgin biçimde azalır. Güven düzeylerine göre tablolar verilir.
- **Toor ve Araszewski (2003),** SAE 2003-01-0883, "Theoretical vs. Empirical Solutions for Vehicle/Pedestrian Collisions": kuvvet yasası biçiminde bir ampirik model (v km/sa, S m) ve üst/alt bantlar ([SAE](https://saemobilus.sae.org/papers/theoretical-vs-empirical-solutions-vehicle-pedestrian-collisions-2003-01-0883)). **Katsayılar açık kaynakta doğrulanamadı.** Model tabloya katsayısı **boş** olarak girer ve yönetici orijinal makaleden doldurana kadar **devre dışı** kalır.
- **Appleby:** Açık kaynakta bu adla bir fırlatma modeli bulunamadı. Tabloda boş ve devre dışı bir satır olarak yer alır (açık soru 9).
- **Genel belirsizlik:** Fırlatma mesafesi çarpışma geometrisine, yayanın duruşuna ve zeminin sürtünmesine çok duyarlıdır. Yalnızca mesafeye dayanan formüllerin belirsizliği büyüktür (Bhalla vd. 2002, IRCOBI, [PDF](https://www.ircobi.org/wordpress/downloads/irc0111/2002/Session4/4.1.pdf)). Ampirik modellerin doğruluğu yaklaşık ±10 km/sa'dir (Batista 2008, arXiv:0803.2402v1, sonradan geri çekilmiş bir ön baskı, yalnızca bağlam için). Happer vd. (SAE 2000-01-0846) meta-analizi %85 tahmin aralığı verir. Searle sınırlarının simülasyonların çoğunu kapsadığı Bhalla 2002'de bildirilmiştir. Çarpma noktası bilinmiyorsa: [SAE 2015-01-1419](https://saemobilus.sae.org/papers/reconstruction-vehicle-pedestrian-collisions-including-unknown-point-impact-2015-01-1419). Hasar şiddetinden fırlatma mesafesi tahmini: Saulić, Papić ve Ovcin 2020, *Promet* 32(3):371–382 ([hrcak](https://hrcak.srce.hr/file/349227)).
- **Tasarıma etkisi:** Her model ayrı bir satırda gösterilir. **Kapsayıcı aralık** (bütün modellerin birleşimi) ile **ortak aralık** (kesişim, boş olabilir) verilir. Ortalama **alınmaz**. S'nin kendi belirsizliği de girdi olarak alınır: ÇN ile durma noktası arasındaki mesafenin en az ve en çok değeri.

### 2.7 Kazıma, sürtünme, döküntü ve çarpma noktası
- Fricke (1990), *Traffic Accident Reconstruction*, Northwestern University Traffic Institute, Traffic Investigation Manual cilt 2 ([katalog](https://libmast.utm.my/Record/KOHA-OAI-TEST:512840); [TRID 306334](https://trid.trb.org/View/306334)): çarpma noktasının kanıtları, yani oyuklar (gouge), sürtünme ve kazıma izleri, izdeki ani yön değişimi ve döküntü. Olay yeri kanıt listesindeki oyuk ve sürtünme izleri: [AAFS 2020](https://www.aafs.org/sites/default/files/media/documents/AAFS-2020-BS3.pdf). Yönerge md. 51 de tüm izlerin "çarpışma (kilitlenme) noktasına" olan uzaklığının ölçülmesini ister.
- **Güvenilirlik sırası** (Fricke'ye dayanan uygulama sıralaması, yönetici düzenleyebilir): (1) oyuk ve kazıma izi (çarpışma anında araç yere bastırıldığı için ÇN'ye en yakın kanıttır) > (2) lastik izinde ani yön değişimi ya da sapma > (3) yerdeki sıvı ve alt gövde toprağı > (4) cam ve plastik döküntü alanı (ileriye savrulur, ÇN'nin **ilerisinde** toplanır) > (5) araçların ve yayanın son konumu. Bu sıralama **nitel**dir. Modül her kanıtın ÇN'ye ölçülen mesafesini ve kaynağını gösterir, ancak sayısal bir "ÇN koordinatı" hesaplamaz.

### 2.8 Yükün etkisi
- KTK md. 65 (araçların yüklenmesi) ile Yönerge md. 50/b-3 (yük, gabari, bağlama ve yükün yolda bıraktığı izler). Yükün dengesiz konması ya da kayması frenleme ve savrulma davranışını değiştirir. Boş ve yüklü ağır vasıtanın fren davranışı farklıdır ([SAE 920606](https://saemobilus.sae.org/content/920606)).
- **Tasarıma etkisi:** Sayısal bir "yük düzeltme çarpanı" **varsayılan olarak yoktur**, çünkü kaynaklı bir değer bulunamadı. Modül şunları okur: `araclar[i].gabariYukleme`, `yukCinsi`, `yukSonHali`, `istihapAsimi`. Yük izi kaydı varsa ya da aşım/dengesizlik işaretlenmişse "hesapta kullanılan μ değeri yük etkisini içermez" uyarısını yazar. Yönetici isterse araç grubu başına yüklü ve boş için ayrı bir μ aralığı tanımlayabilir (varsayılan: tanım yok).

### 2.9 Belirsizlik yöntemi
- Bu modüldeki tüm formüller girdilerine göre **tekdüzedir** (monoton): μ, d, R ve S arttıkça v artar. Bu yüzden **aralık aritmetiği** (en kötü durum) tam sonuç verir: v_min tüm alt sınırlarla, v_max tüm üst sınırlarla hesaplanır. Brach'ın kaza rekonstrüksiyonunda belirsizlik çalışmaları (ör. "Uncertainty in Accident Reconstruction Calculations", SAE 940722) bu yaklaşımı ve varyans yaklaşımını tartışır. **Not:** SAE 940722'nin künyesi bu çalışmada açılarak doğrulanmadı. Uygulamada yalnızca aralık aritmetiği kullanılacaktır ve Monte Carlo yapılmayacaktır. Böylece sonuç mahkemede tekrarlanabilir olur.
- Kritik hızda Lambourn'un ±%10'u ölçüm belirsizliğinden **ayrı** bir **yöntem bandıdır**. Rapor iki aralığı da gösterir ve "kapsayıcı aralık"ı ikisinin birleşimi olarak verir.

---

## 3. Girdiler

### 3.1 Mevcut alanlar (yeniden kullanılır, kopyalanmaz)
| Alan | Yol | Kullanım |
|---|---|---|
| Araç cinsi | `araclar[i].cinsi` | GFH μ tablosunda araç grubunu belirler (`muBelirle`) |
| Yol yüzeyi / hava | `yolCevre.yolYuzeyi`, `yolCevre.havaDurumu` | μ tablosunda yüzey koşulunu belirler |
| Eğim | `suruculer[i].gfh.egim` (%) | Birleşik fren izinde, iz kaydında eğim boşsa sürücünün GFH eğimi kullanılır (sürücü i ↔ araç i) |
| Düz fren izi | `suruculer[i].gfh.frenIzi` (m) | **GFH'nin hesabı gösterilir, yeniden hesaplanmaz** (§7) |
| Fren izi niteliği | `suruculer[i].gfh.inceleme.frenIziNitelik` | ABS ya da kesintili seçilmişse İz Analizi'ne yönlendirme ve tutarlılık kontrolü yapılır |
| Azami hız | `kazaYeri.azamiHiz` | Yalnızca teknik karşılaştırma için |
| Yük | `araclar[i].gabariYukleme`, `yukCinsi`, `yukSonHali`, `istihapAsimi` | Yük uyarısı (§2.8) |
| Lastik | `araclar[i].lastikDurumu`, `lastikDisDerinligi` (v1 alanı) | Uyarı (diş derinliği < 1,6 mm ya da < 1 mm, Yönerge md. 50/b-2.6) |
| Fren sistemi | `araclar[i].frenSistemleri` | ABS bilgisi metinden okunamazsa iz kaydındaki "ABS var mı" sorusu esas alınır |
| Yaya | `yayalar[j].dogumTarihi`, `kazaTarihi` (`kazaYeri.tarih`) | Wood katsayısında çocuk/yetişkin seçimi (yaş eşiği yönetici ayarıdır, açık soru) |
| v1 alanları (eski) | `araclar[i].frenUzunlugu`, `araclar[i].hiz`, `araclar[i].kazaSonrasiKonum`, `kaza.ilkCarpismaYeri` | Salt okunur tutarlılık uyarısı. Örnek: "v1 fren uzunluğu 18 m, İz kaydı 20 m" |
| Ekler | `factorEntries[].ekler`, `caseData.ekler[].factorId` | Kart başına fotoğraf ve kroki. İz kaydı bu eklere **kimlikle bağlanır** |
| Tespit | `factorEntries[].tespit.{yontemler, delilKodu, dogrulama}` | Öneri uygulanınca kartın tespit yöntemi önerilir |

### 3.2 Yeni alanlar: `caseData.modules['iz-analizi']`
Veri, kaçınma modülündeki gibi `modules.<id>` altında tutulur. Bir araçta birden çok iz olabildiği için düz entity alanı yerine **liste** kullanılır. Veri Girişi'nde **"İzler (6 · 7 · 10)"** adlı yeni bir bölüm (sekme) açılır. Bu bölüm Araçlar ve Yayalar bölümlerinden sonra gelir ve aynı liste modül sayfasında da düzenlenebilir.

```ts
interface IzAnaliziVeri { izler: IzKaydi[]; poi?: PoiKaydi[]; not?: string }
interface IzKaydi {
  id: string
  tur: 'savrulma' | 'fren-bilesik' | 'fren-kesintili' | 'abs' | 'carpma-sonrasi' | 'motosiklet-kayma' | 'yaya-firlatma'
      | 'kazima' | 'surtunme' | 'jant' | 'agirlik-transfer' | 'dokuntu' | 'yuk' | 'kan-doku' | 'suruklenme-kisi' | 'esya'
  sahip: { tur: 'arac' | 'yaya' | 'yolcu' | 'surucu' | 'belirsiz'; index: number | null }
  // ölçüm: türe göre ilgili alanlar dolar; her sayı {deger, min?, max?} (tolerans) olarak alınır
  olcum: {
    uzunluk?: Aralik                                // m (fren, ABS, sürüklenme, kayma)
    bolumler?: { uzunluk: Aralik; kosulId?: string; mu?: Aralik; egim?: number; frenVar?: boolean }[] // birleşik veya kesintili
    kiris?: Aralik; ortaOrdinat?: Aralik; izGenisligi?: Aralik; dever?: number; kirisBastan?: boolean; frenUygulaniyor?: 'evet'|'hayir'|'bilinmiyor'
    vSon?: Aralik                                   // km/sa: izin sonundaki hız (0 = durdu; çarpma hızı ise kaynağı yazılır)
    fCarpan?: Aralik; fElle?: Aralik; fGerekce?: string   // çarpma sonrası
    motosikletTipi?: 'genel' | 'spor'
    firlatma?: Aralik; yayaZemin?: 'asfalt' | 'cim' | 'diger'; yayaMu?: Aralik; carpismaTipi?: 'sarma' | 'ileri' | 'yuvarlanma'
    absVar?: 'evet' | 'hayir' | 'bilinmiyor'; izBaslangiciBelirsiz?: boolean
    poiMesafe?: Aralik; referans?: 'cn' | 'kenar-cizgisi' | 'sabit-yapi' | 'arac' | 'diger'; referansAciklama?: string
  }
  kaynak: { belge: 'tutanak' | 'kroki' | 'ek-kroki' | 'fotograf' | 'kesif' | 'kamera' | 'bilirkisi-olcum' | 'tanik' | 'diger'
            belgeRef?: string; olcumYontemi?: 'serit-metre' | 'tekerlek-metre' | 'total-station' | 'fotogrametri' | 'olcekli-kroki' | 'tahmin'
            guven: 'yuksek' | 'orta' | 'dusuk'; ekIds?: string[] }
  not?: string
}
type Aralik = { deger?: number; min?: number; max?: number }
interface PoiKaydi { kanit: string /* izler[].id */; sira: number; aciklama?: string }
```
Kurallar:
- `Aralik`: Yalnızca `deger` girilmişse min ve max, yönetici ayarındaki **ölçüm toleransıyla** türetilir (§6). Bilirkişi isterse min ve max'ı kendisi girer.
- `kaynak.belge` ve `kaynak.guven` **zorunludur**. Bu ikisi boşken hesap yapılır, ancak sonuç "kaynak belirtilmemiş" uyarısıyla işaretlenir ve raporda görünür.
- `ekIds` uygulamadaki ek dosyalara bağlanır. Ekler kartta tutulur. İz kaydı yalnızca bağlantıyı (kimliği) saklar, dosyanın kopyası alınmaz.
- Veri şablonu (Excel) ve "Etkili olabilir" işareti için bölüm adı `iz-analizi` olur. Liste alanları şablona özet satır olarak girer. Bu alanlar GFH'deki `GFH_SABLON_ALANLARI` desenini izleyen bir `IZ_SABLON_ALANLARI` listesinde tutulur.

---

## 4. Hesap yöntemi (adım adım ve sayısal örnekler)

Ortak sabitler: `g = settings.gfh.g` (varsayılan 9,81 m/s², GFH ile ortak). km/sa = m/s × 3,6. μ değeri **GFH μ tablosundan** alınır (`muBelirle`, araç grubu × yüzey koşulu). μ aralığı `[μ·(1−b), μ·(1+b)]` olarak hesaplanır. Burada `b` = yönetici ayarındaki μ bandıdır. Varsayılan **±%10 (varsayım — yönetici ayarından değiştirilebilir)**. Bilirkişi kayıtta μ aralığını kendisi girerse o değer kullanılır ve kaynak "girildi" olur.

Aralık aritmetiği: Her formül μ, d, R ve S'ye göre artan olduğu için `v_min = F(alt sınırlar)` ve `v_max = F(üst sınırlar)` olur.

### 4.1 Savrulma izi: kritik hız
1. `R = C²/(8M) + M/2` (m)
2. `R_ak = R − t/2`. Burada t, araç iz genişliğidir (dış ön tekerlek izi kullanıldığında ağırlık merkezi yolu). t girilmemişse varsayılan 1,5 m'dir (**varsayım — yönetici ayarından değiştirilebilir**; ideal olan aracın teknik verisidir). Düzeltme yönü kayıtta seçilir: iz dış tekerleğe aitse −t/2, iç tekerleğe aitse +t/2.
3. `v = √(g·R_ak·(μ+e)/(1−μ·e))`. e = 0 iken `v = √(μ·g·R_ak)`.
4. Ölçüm aralığı: R_min, C_min ile M_max'tan; R_max, C_max ile M_min'den hesaplanır. Ardından μ_min ve R_min ile v_min, μ_max ve R_max ile v_max bulunur.
5. Yöntem bandı (Lambourn): `[v_nom·(1−0,10), v_nom·(1+0,10)]`.
6. Kapsayıcı aralık = 4. ve 5. adımlardaki aralıkların birleşimi.
7. Uyarılar: kiriş izin başından alınmamışsa; C yönetici aralığının (varsayılan 15–20 m) dışındaysa; frenleme "evet" ya da "bilinmiyor" ise ("frenlemede kritik hız fazla tahmin edebilir", SAE 2003-01-0888 ve Brach 970957); M/C < 0,02 ya da > 0,15 ise (eşikler **varsayım — yönetici ayarından değiştirilebilir**).

**Örnek (altın test S1):** C = 20 m (±0,1), M = 1,00 m (±0,02), t = 1,5 m (dış iz), e = 0, μ_tablo = 0,70 (otomobil × kuru), b = %10.
- R = 400/8 + 0,5 = **50,50 m**, R_ak = **49,75 m**
- v_nom = √(0,70·9,81·49,75) = 18,483 m/s = **66,54 km/sa**
- R_ak aralığı [48,291 ; 51,272] m. μ aralığı [0,63 ; 0,77]. Ölçüm ve μ aralığı **[62,19 ; 70,85] km/sa**
- Lambourn bandı **[59,89 ; 73,19] km/sa**. Kapsayıcı aralık **[59,89 ; 73,19] km/sa**
- e = 0,03 ile v_nom = **68,68 km/sa**

### 4.2 Birleşik (çok yüzeyli) fren izi
1. Her bölüm i için μᵢ, ya bölümde seçilen yüzey koşulundan ve aracın grubundan tablo ile ya da elle girilir. `aᵢ = g·(μᵢ + eğimᵢ/100)`. Eğim, GFH'deki gibi % cinsindendir: + yokuş yukarı, − yokuş aşağı.
2. `v₀ = √(v_son² + Σ 2·aᵢ·dᵢ)`. `v_son` m/s'dir (0 = araç durdu). `v_son` başka bir hesaptan geliyorsa, örneğin çarpma sonrası sürüklenmeden, kaynağı rapora yazılır.
3. `aᵢ ≤ 0` ise o bölüm hesap dışı bırakılır ve uyarı verilir. Bu, GFH'nin `MAX(0,01; …)` davranışından bilinçli olarak farklıdır, çünkü aralık hesabında sabitlenmiş bir değer yanıltıcı olur.
4. Aralık: μ ve d alt sınırlarıyla v_min, üst sınırlarıyla v_max.

**Örnek (S2):** Bölüm 1: 12 m asfalt, μ = 0,70. Bölüm 2: 8 m gevşek malzeme, μ = 0,40. Eğim 0.
- v_son = 0 ise v₀ = √(2·9,81·(0,7·12 + 0,4·8)) = **54,31 km/sa**. μ ±%10 ile **[51,52 ; 56,96] km/sa**
- v_son = 30 km/sa ise v₀ = **62,05 km/sa**

### 4.3 Kesintili (zıplama) fren izi
- **Alt sınır:** yalnızca görünen bölümler (`frenVar: true`) toplanır. **Üst sınır:** boşluklar da frenli sayılır. Her iki durum 4.2 ile hesaplanır, sonra μ bandı uygulanır. Rapor iki uç durumu ayrı ayrı adlandırır.

### 4.4 ABS'li araçta görülen iz
- 4.2 ile aynı hesaptır. Sonuç **"asgari hız"** etiketi alır. `izBaslangiciBelirsiz = true` ise yalnızca alt sınır raporlanır ve üst sınır "belirlenemez" olarak gösterilir.
- **Örnek (S3):** 18 m görünür iz, μ = 0,70 ±%10: **asgari [53,70 ; 59,37] km/sa** (nominal 56,60).

### 4.5 Çarpma sonrası sürüklenme
- `f ∈ [k_min·μ ; k_max·μ]`. Varsayılan k = [0,5 ; 1,0] (**varsayım — yönetici ayarından değiştirilebilir**, §2.4). Bilirkişi `fElle` girmişse o değer ve gerekçesi kullanılır.
- `v_ç = √(2·f·g·d)`.
- **Örnek (S4):** d = 15 m, μ = 0,70 olduğundan f = [0,35 ; 0,70], sonuç **[36,54 ; 51,67] km/sa**.
- Bu sonuç bir çarpışma öncesi hıza dönüşmez. Momentum ya da enerji analizi bu modülün kapsamı dışındadır (açık soru 5). Ancak 4.2'deki `v_son` girdisine aktarılabilir. Bilirkişi bunu kendisi seçer, aktarım otomatik yapılmaz.

### 4.6 Motosikletin yatarak kayması
- `v = √(2·f·g·d)`. f aralığı yönetici tablosundan gelir: genel [0,35 ; 0,61], spor [0,29 ; 0,45].
- **Örnek (S5):** d = 25 m, genel tip: **[47,17 ; 62,27] km/sa** (ortalama 0,48 ile 55,24 km/sa).
- Motosiklet yerde kaymadan önce frenle yavaşlamışsa, önceki fren izi 4.2'ye bir bölüm olarak eklenir. Kayma bölümü `μ = f` olan özel bir bölüm türü olur.

### 4.7 Yaya fırlatma
- Girdi: S, yani çarpma noktasından yayanın durduğu yere kadar olan toplam mesafe, `[S_min ; S_max]` olarak alınır. μ_y aralığı yayanın durduğu zemine göre seçilir (asfalt 0,66, çim 0,79, Searle; ±b bandı). Çarpışma tipi ve yayanın yaşı da girilir.
- **Searle:** `v_min = √(2·μ·g·S/(1+μ²))`, `v_max = √(2·μ·g·S)`. Aralık uçları: alt uç μ_min ile S_min'den v_min; üst uç μ_max ile S_max'tan v_max. (Formülde 0 < μ < 1 aralığında v_min, μ arttıkça artar.)
- **Wood:** `v = C_W·√S`. C_W aralığı yaş ve çarpışma tipine göre tablodan gelir.
- **Hill/Dettinger:** `v = 12,89·√S`. Tek eğri olduğu için S aralığından türeyen aralık verilir.
- **Toor ve Appleby:** katsayılar dolana kadar "devre dışı — katsayı girilmemiş" olarak gösterilir.
- **Sonuç:** her model bir satırdır. Kapsayıcı aralık = min(alt uçlar) ile max(üst uçlar). Ortak aralık = max(alt uçlar) ile min(üst uçlar). Ortak aralık boşsa bu açıkça yazılır.
- **Örnek (S6):** S = 20 m (tolerans 0), yetişkin, sarma tipi, asfalt μ = 0,66 (bant kapalı):
  - Searle **[48,35 ; 57,93]** km/sa
  - Wood (yetişkin, yuvarlanmasız) **[31,39 ; 60,69]**
  - Hill/Dettinger **57,65**
  - Kapsayıcı aralık **[31,39 ; 60,69]**. Ortak aralık: Hill/Dettinger noktası dahil edilirse **57,65**, Searle ile Wood kesişimi **[48,35 ; 57,93]**.
  - Kontrol (S6b): μ 0,60 ile 0,79 arasında Searle **[47,37 ; 63,38]**.

### 4.8 Çarpma noktası, döküntü, yük, kan ve eşya (nitel)
- Hesap yapılmaz. Kayıtlar yönetici sırasındaki güvenilirliğe göre dizilir. Her satırda ÇN'ye uzaklık, referans noktası, kaynak belge ve ekler yer alır.
- **Tutarlılık kontrolleri** (uyarı verir, sayıyı değiştirmez):
  - Döküntü alanı ÇN'nin **gerisinde** ölçülmüşse "döküntü genellikle ileriye savrulur" uyarısı.
  - Kazıma izi ile döküntü merkezi arasındaki mesafe yönetici eşiğini aşarsa uyarı (varsayılan 10 m, **varsayım**).
  - Yayanın fırlatma mesafesi ile `olu-yarali` ve `esya` kayıtlarının konumları uyuşmuyorsa uyarı.

---

## 5. Çıktılar

### 5.1 Sonuç nesnesi (saf `compute.ts`)
```ts
interface IzSonuc { izId: string; tur: IzKaydi['tur']; sahipEtiketi: string
  aralik?: { min: number; max: number } | null      // km/sa, ölçüm ve μ aralığı
  yontemBandi?: { min: number; max: number } | null  // kritik hızda Lambourn ±%10
  kapsayici?: { min: number; max: number } | null
  nominal?: number | null; etiket: 'asgari-hiz' | 'yaklasik-hiz' | 'carpma-sonrasi-hiz' | 'nitel'
  modeller?: { id: string; ad: string; min: number | null; max: number | null; durum: 'ok' | 'devre-disi' | 'girdi-eksik' }[]
  adimlar: { step: string; detail: string; source?: string }[]   // mevcut ProvenanceStep deseni
  uyarilar: { tur: 'uyari' | 'bilgi'; metin: string }[]
  durum: 'hesaplandi' | 'eksik-veri' | 'kosul-saglanmadi' | 'nitel' }
```
Karşılaştırma etiketi: `kazaYeri.azamiHiz` doluysa "aralığın tamamı sınırın altında / sınırı kapsıyor / tamamı sınırın üzerinde" yazılır. Bu üç etiketin metni yönetici ayarındadır ve **hukuki nitelik taşımaz**.

### 5.2 Öneri (`suggest`) hedef kartları
Öneri kartın `muteala` alanına bir metin, `incelemeDurumu` alanına ise yönetici eşlemesinden gelen bir durum önerir. Öneri hiçbir zaman kendiliğinden yazılmaz.

| İz türü | Hedef kart(lar) |
|---|---|
| savrulma | `iz.savrulma-izi` (7.11) |
| fren-bilesik | `iz.arac-lastik-izleri` (7.2); GFH ile ilişki notu |
| fren-kesintili | `iz.kesik-fren-izi` (7.9) |
| abs | `iz.fren-izi-ans-abs-vb-sistemler` (7.8) |
| carpma-sonrasi, motosiklet-kayma | `iz.suruklenme-kayma` (7.10) |
| kazima, surtunme | `iz.cizme-cizilme-izleri` (7.5) |
| jant | `iz.jant-izleri` (7.6) |
| agirlik-transfer | `iz.virajda-agirlik-transfer-izleri` (7.7) |
| dokuntu | `iz.dokuntu-izleri` (6.1), `iz.enkaz-izleri` (6.2) |
| yuk | `iz.yuk-izleri` (6.3), `iz.kazaya-etken-arac-ve-baska-yuk-izleri` (6.5); ilgili araç kartları `arac-st02.gabari-ve-yukleme`, `arac-st02.yukun-son-hali` (yalnızca not) |
| yaya-firlatma | `yaya.yayanin-carpilma-noktasi` (9.8), `yaya.yayanin-kazadaki-izleri` (9.11), `yaya.carpmadan-sonra-yayalarin-durumu` (9.10) |
| suruklenme-kisi, kan-doku, esya | `olu-yarali.suruklenme-izleri` (10.3), `olu-yarali.kan-veya-vucut-sivisi` (10.2), `olu-yarali.doku-ve-organ-izleri` (10.1), `olu-yarali.esya-giysi-izleri-ve-bulunduklari-yerler` (10.4) |
| lastik uyarısı | `iz.lastik-dis-derinlikleri` (7.4) |

**Önemli:** `iz` (17 kart) ve `olu-yarali` (4 kart) gruplarının **tamamı taslak** (`draft: true`, `showInReport: false`). Ayrıca durum profilleri bu kartlarda "Var" değerini ETKEN DEĞİL, "Yok" değerini ETKEN olarak eşliyor. Bu eşleme iz kartlarının anlamına uymuyor (açık soru 1–2).

Varsayılan öneri eşlemesi (**varsayım — yönetici ayarından değiştirilebilir**):
- `hesaplandi` ve kaynak güveni yüksek ya da orta → 'Yeterli'
- `eksik-veri` → 'Yetersiz'
- `kosul-saglanmadi` ya da kaynak güveni düşük → 'Belirsiz'
- `nitel` → durum önerilmez, yalnızca mütalaa önerilir

Öneri metni şablonu (yönetici düzenleyebilir):
> "{sahip} aracına ait {izTuru} izi {kaynakBelge} kaynağına göre {uzunluk} m'dir ({olcumYontemi}). {yontem} ile hesaplanan hız aralığı {min}–{max} km/sa'dir ({etiket}). Varsayımlar: {varsayimlar}. {uyarilar}"

### 5.3 Rapor bölümü (PDF ve DOCX)
- **Başlık:** "İz Analizi ve İzlerden Hız Değerlendirmesi" (yönetici düzenleyebilir).
- **Yer:** `after: 'iz'`, yani "6–7 İzler" kart grubundan sonra. Yaya fırlatma alt bölümü aynı modül bölümünde kalır, ayrı bir yere taşınmaz.
- **İçerik:**
  1. Yöntem paragrafı (yönetici metni).
  2. **İz kayıtları tablosu:** iz, sahip, ölçü, kaynak belge, ölçüm yöntemi, güven, ek no.
  3. Her hesaplanan iz için: girdiler, formül, adımlar (provenance), aralık ve etiket.
  4. Yaya fırlatma için model tablosu ile kapsayıcı ve ortak aralık.
  5. ÇN kanıt sıralaması.
  6. Sınırlar paragrafı (sabit, yönetici düzenleyebilir): "Hesaplanan değerler izin başladığı andaki asgari hızı gösterir; fren devreye girmeden önceki hız kaybı dahil değildir; …; bu bölüm hukuki nitelendirme içermez (6754 s. K. md. 3/2)."
  7. Kaynakça (yönetici listesi).
- **Tek model, iki çıktı:** `raporModeli(caseData, settings) → { baslik, paragraflar[], tablolar[] }` saf bir fonksiyondur. `ReportSection` (A4 önizleme ve PDF) ile DOCX dışa aktarımı aynı modeli kullanır. **Not:** `src/lib/docx.ts` şu anda modül bölümlerini dışa aktarmıyor ve `ModuleDefinition` içinde `raporModeli` alanı yok. Bu alan 2. aşamada eklenir: ortak bir `raporModeli?` alanı ve docx.ts'nin onu `after` yerleşimine göre basması (açık soru 10).

---

## 6. Yönetici paneli (Ayarlar › Katsayılar › "İz Analizi")
`settings.iz: IzAyar`. Yayın, taslak ve sürüm akışı `gfh` ile aynıdır. `normalize` içinde birleştirme `{ ...DEFAULT, ...(p.iz ?? {}) }` biçiminde yapılır.

| Ayar | Varsayılan | Kaynak |
|---|---|---|
| g | `gfh.g` (ortak; ayrı bir ayar yok) | GFH ile aynı |
| μ tablosu | `gfh.muTablosu` (**ortak**; ayrı bir tablo yok) | GFH, MuTablosuEditor |
| μ bandı b | ±%10 | **varsayım — yönetici ayarından değiştirilebilir** |
| Ölçüm toleransı (uzunluk) | ±%2, en az ±0,10 m | **varsayım** |
| Ölçüm toleransı (orta ordinat) | ±0,02 m | **varsayım** |
| Kritik hız yöntem bandı | ±%10 | Lambourn 1989; Wach SAE 2013-01-0779 |
| Önerilen kiriş aralığı | 15–20 m | Lambourn (~15 m); Amirault ve MacInnis 2009 (20 m) |
| M/C uyarı eşikleri | 0,02 / 0,15 | **varsayım** |
| Varsayılan iz genişliği t | 1,50 m | **varsayım** (aracın teknik verisi tercih edilir) |
| Çarpma sonrası f çarpanı | [0,5 ; 1,0]·μ | **varsayım** (Erickson ve Hayes 2008 yalnızca nitel) |
| Motosiklet kayma f | genel [0,35 ; 0,61], spor [0,29 ; 0,45]; asfalt dışı boş | Bartlett 2007, Peck vd. (ort. ±1 SS) |
| Yaya kayma μ (zemin tablosu) | asfalt 0,66, çim 0,79; diğer boş | Searle ve Searle 1983 |
| Fırlatma modelleri tablosu | Searle (açık), Wood C_W (çocuk 7,308–14,04 / yetişkin 7,02–13,57 / yuvarlanmalı 9–16,2), Hill/Dettinger 12,89, Toor (boş, kapalı), Appleby (boş, kapalı) | Andraș vd. 2019 (Wood'a atıfla); SAE 2003-01-0883 |
| Çocuk yaşı eşiği (Wood) | 15 | **varsayım** (açık soru 8) |
| ÇN kanıt sırası | §2.7'deki 5 madde | Fricke 1990 (uygulama sıralaması) |
| Döküntü ile kazıma uyuşmazlık eşiği | 10 m | **varsayım** |
| Lastik diş derinliği eşikleri | 1,6 mm (4+ tekerlek), 1 mm (<4 tekerlek) | EGM Yönergesi md. 50/b-2.6 |
| Öneri eşlemesi | §5.2 | **varsayım** |
| Etiketler | iz türü adları, kaynak belge adları, ölçüm yöntemleri, güven düzeyleri, sonuç etiketleri ("asgari hız"…) | — |
| Rapor metinleri | başlık, yöntem paragrafı, sınırlar paragrafı, öneri şablonu, azami hız karşılaştırma cümleleri, kaynakça | — |
| `taslak` bayrağı | true | Doğrulanmamış katsayılar varken modül sayfasında ve raporda "katsayılar taslak" bilgisi gösterilir (GFH `muTablosu.taslak` deseni) |

Arayüz: `MuTablosuEditor` yeniden kullanılır ve "İz Analizi" alt başlığında yalnızca bağlantı olarak gösterilir. Fırlatma modelleri ve motosiklet/yaya katsayıları için küçük tablo düzenleyiciler eklenir. Değişiklikler `settingsDiff` ile sürüm notuna yansır.

---

## 7. Mevcut modüllerle örtüşme ve tutarlılık
- **GFH (Görüş – Fren İzi – Hız):**
  - Düz ve tek yüzeyli fren izi **yalnızca GFH'de** hesaplanır (Excel ile birebir altın test). İz Analizi bu sonucu `cozumleHepsi()` ile **okur** ve "GFH'de hesaplandı: x km/sa" diye bağlantıyla gösterir.
  - **μ tablosu, `muBelirle`, `g` ve eğim tek kaynaktır.** İz Analizi bunları `@/modules/gorus-fren-hiz/mu` ve `compute`'tan içe aktarır, kopyalamaz.
  - GFH'de `frenIziNitelik` "Kesintili" ya da "ABS" seçilmişse GFH'nin tek sayısının yanında "İz Analizi'nde aralıkla değerlendirin" bağlantısı gösterilir. GFH'nin kendi hesabı değişmez (Excel uyumu korunur).
  - GFH'ye bir μ bandı ekleyerek düz izde de aralık vermek ayrı bir karardır (açık soru 3).
- **Kaçınma:** Kaçınma modülü hızı `aldigiYol/yolunZamani`'dan hesaplar. İz Analizi oraya otomatik veri aktarmaz. Kaçınma sayfasında "izden hız aralığı: …" bilgisi gösterilebilir (2. aşamada isteğe bağlı).
- **Sorumluluk:** İz Analizi kusur puanı üretmez. Sorumluluk modülü İz Analizi'ni girdi olarak almaz. Bilirkişi isterse mütalaasında atıf yapar.
- **Güneş ve görüş:** Örtüşme yok.
- **Kartlar:** Bütün öneriler mevcut `suggest` ile `moduleSuggestions` akışından geçer.

---

## 8. Doğrulama planı
- **Birim ve altın testler** (`tests/golden/iz-analizi.test.ts`): §4'teki S1–S6 örnekleri, 0,01 km/sa toleransla.
  - S1 (savrulma; R, R_ak, v_nom, aralık, Lambourn bandı, dever)
  - S2 (birleşik; v_son = 0 ve 30)
  - S3 (ABS, asgari hız)
  - S4 (çarpma sonrası)
  - S5 (motosiklet)
  - S6 ve S6b (yaya; Searle, Wood, Hill/Dettinger, kapsayıcı ve ortak aralık)
  - Tutarlılık testi: tek bölümlü, μ bandı kapalı birleşik iz = GFH `hesapla().frenIziHiz` (20 m, μ 0,7 ile 59,66 km/sa).
- **Özellik testleri:** Aralık tekdüzeliği (min ≤ nominal ≤ max). Eksik girdi → `eksik-veri` ve sayı yok. `aᵢ ≤ 0` bölümü dışarıda kalır. Devre dışı model aralığa girmez. Ortak aralık boşsa doğru metin üretilir.
- **Öneri testleri:** Durum eşlemesi ve şablon doldurma. "Uygula" denmeden `factorEntries` değişmez.
- **Ayar testleri:** `normalize` eski ayarı bozmaz. `gfh.muTablosu` değişince İz sonuçları da değişir (ortak kaynak).
- **E2E (Playwright):** Modülü etkinleştir. Veri Girişi › İzler'de bir savrulma kaydı ekle (kaynak: kroki, ek bağla). Modül sayfasında aralığı gör. 7.11 kartında öneriyi uygula. Rapor önizlemesinde bölümü `iz` grubundan sonra gör. DOCX'te bölümün çıktığını doğrula (raporModeli eklendikten sonra).

---

## 9. Ürün sahibi için açık sorular
1. `iz` ve `olu-yarali` kartlarının hepsi **taslak** ve raporda görünmüyor. Bu modülle birlikte bu kartlar taslaktan çıkarılsın mı, yoksa modül bölümü kartlardan bağımsız mı basılsın?
2. Bu kartlardaki `kisi` profili "Var" değerini ETKEN DEĞİL, "Yok" değerini ETKEN olarak eşliyor, oysa iz kartlarında "iz yok" etken anlamına gelmez. İz kartları için ayrı bir durum profili tanımlansın mı?
3. GFH'deki düz fren izi hızına da μ bandıyla bir aralık eklensin mi? Bu Excel çıktısını değiştirmez, ek bir sütun olur.
4. μ bandı (±%10), ölçüm toleransları ve çarpma sonrası f çarpanı (0,5–1,0) **kaynaksız varsayımlardır**. Bunlar yerine bir Karayolları veya kurum tablosu var mı?
5. Momentum korunumu (iki araçlı çarpışmada çarpma öncesi hız) bu modülün kapsamında mı, yoksa ayrı bir modül mü olsun? (Önerim: ayrı modül.)
6. Kritik hız formülündeki dever (e) ve iz genişliği (t) değerleri araç ve yol verisinden mi alınsın? Bunun için Veri Girişi'ne yeni alanlar eklenmesi gerekir.
7. Searle formülünün yükseklik (H) terimli biçimi kullanılsın mı? Orijinal SAE 831622 makalesinden doğrulanmalı.
8. Wood katsayısında çocuk/yetişkin yaş eşiği ne olsun? (Varsayılan 15.)
9. "Appleby" modelinin künyesi nedir? Toor ve Araszewski (SAE 2003-01-0883) katsayılarını makaleden siz mi gireceksiniz? Girilene kadar her iki model de devre dışı kalır.
10. DOCX çıktısında şu anda modül bölümleri yok. Ortak bir `raporModeli` altyapısı bu modülle mi eklensin (bütün modüllere yararı olur), yoksa ayrı bir iş mi olsun?
11. İz kayıtları Veri Girişi'nde ayrı bir "İzler" sekmesinde mi dursun, yoksa yalnızca modül sayfasında mı?
12. Fotoğraftan ölçekleyerek ölçüm (fotogrametri) için ayrı bir araç isteniyor mu? Şimdilik yalnızca yöntem etiketi olarak kaydediliyor.

---

## 10. Geçici kararlar (2. aşama, koordinatör onayı) ve uygulama

Aşağıdaki maddeler ürün sahibi kararına kadar **geçici karar**dır; ilgili değerler yönetici ayarıdır (`settings.iz`).

| Açık soru | Geçici karar |
|---|---|
| 1–2 Kart taslak durumu ve `kisi` profili | **Değişmez** (Excel-sadık; `docs/acik-sorular.md` #30). Rapor bölümü kartlardan bağımsız basılır; taslak / gizli kartta öneri gösterilmez (öneri yalnız görünen kartlarda: `def.draft && !settings.showDrafts` → öneri yok). |
| 3 GFH'ye μ bandı | **Eklenmez** (Excel paritesi). Bant yalnız İz Analizi'nde. |
| 5, 12 Momentum, fotogrametri | **Kapsam dışı** — gelecek modül notu. Çarpma sonrası hız `v_son` olarak elle aktarılabilir. |
| 6 Dever ve iz genişliği | İz kaydının alanı (`dever`, `izGenisligi`); boşsa ayardaki varsayılan (0 %, 1,5 m). Genel Veri Girişi alanı açılmadı. |
| 7–9 Searle H, çocuk yaşı, Toor / Appleby | Searle yükseklik terimi ayar, **varsayılan kapalı**; çocuk yaşı 15 ayar; Toor / Appleby pasif satır, katsayı ve üs girilene kadar hesaba girmez (`docs/acik-sorular.md` #31). |
| 10 DOCX | Mevcut `ModuleDefinition.raporModeli` altyapısı kullanıldı (yeniden kurulmadı). |
| 11 Girdi yeri | İz kayıtları **Veri Girişi › İzler** sekmesinde; sonuçlar modül sayfasında (`/modul/iz-analizi`). Ekler kimlikle bağlanır (`src/model/ek.ts`: dosya ve kart ekleri). |
| Taslak katsayı uyarısı | `settings.iz.taslak` açıkken modül sayfasında ve rapor dipnotunda "katsayılar doğrulanmamıştır" uyarısı. |
| Rapor yeri | `after: 'iz'`; grup raporda yoksa / taslaksa da yeri korunur (rapor sırasında var). Bildirilen grup sırada hiç yoksa `sonuc-oncesi`ne düşer (`modulYeri`, `src/lib/rapor.ts`). Bölüm yalnız iz kaydı varsa girer (`ModuleDefinition.rapordaMi`). |

**Dosyalar:** `src/modules/iz-analizi/` (`ayar.ts` ayarlar ve varsayılanlar, `compute.ts` saf hesaplar, `alanlar.ts` alan listesi / Excel hücre dönüşümü, `rapor.ts` rapor modeli ve öneri metni, `ui.tsx`, `index.tsx`), `src/pages/ayarlar/IzAyarEditor.tsx`, Excel şablonunda "İzler" sayfası (`src/lib/veriSablonu.ts`, `scripts/sablon/`).
**Testler:** `tests/golden/iz-analizi.test.ts` (S1–S6, GFH çapraz kontrol, ayar birleştirme), `tests/unit/iz-analizi.test.ts` (şablon gidiş-dönüş, rapor modeli ve yerleşim, öneri), `tests/e2e/smoke.spec.ts` › "İz Analizi".
