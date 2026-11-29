# İstatistik ve Risk Modülü (`istatistik-risk`) — literatür ve tasarım

Durum: **AŞAMA 2 — uygulandı** (modül 1.0.0). Tasarım onaylandı; açık sorular için verilen geçici kararlar §9'da işaretlidir, hepsi yönetici ayarıdır.
Hazırlayan: modül ajanı · 29.11.2026

Kısaltmalar: **ÖY** ölümlü-yaralanmalı kaza (fatal + injury, FI) · **MH** maddi hasarlı kaza (PDO) · **YOGT** yıllık ortalama günlük trafik (AADT) · **RQC** Oran–Kalite–Kontrol (Rate–Quality–Control) yöntemi · **EB** ampirik Bayes · **SPF** güvenlik performans fonksiyonu · **EPDO** eşdeğer maddi hasarlı kaza sayısı.

---

## 0. Mevcut durum (tekrar edilmeyecek olanlar)

`src/pages/YerIstatistikPage.tsx` ("1. Kazanın Yeri, Zamanı, İstatistik ve Risk", Excel sayfası `2.`) ve `src/engine/istatistik.ts` şunları **Excel ile birebir** hesaplıyor:

| Mevcut çıktı | Formül (Excel) | Not |
|---|---|---|
| İl nüfusu, il araç sayısı, il kazası (tüm kazalar, MH dahil) | `data/reference/il-istatistik-2023.json › by` | TÜİK 2023 |
| İlçe nüfusu | `ilce-nufus-2023.json` | |
| KGM kesimi: yolu kullanan araç (Taşıt/Gün = YOGT), kesim uzunluğu (km), kamyon ort./%85 hızı, "yol kazası" | `kgm-trafik-sayim.json` (4097 dilim; **sayım yılı belirtilmemiş**) | `yolKazaSayisi` sütunu güvenilmez (tutarsızlık #18, #36) |
| **Rn** = il kazası / il nüfusu × 100 · **Rt** = il kazası / il araç sayısı × 100 | `2.!B24`, `2.!J24` | Etkilenimle (taşıt-km) ilişkisi yok |
| **Rk** = yol km / yolu kullanan araç × 100 | `2.!R24` | **Etiket "Rk = D×100×10 000 000 / S×M×365" ile formül uyuşmuyor** (tutarsızlık #6). Mevcut formül bir kaza oranı değil. |
| Risk zinciri AC13…AD15 = yön × hareket × 0,0035 × yaya/araç katsayısı × "olası sıklık" katsayısı | `constants.json › riskKatsayisi_AC12, siklikTablosu` | Olası sıklığı bilirkişi **elle seçiyor**. Eşleme hatası var (tutarsızlık #5). |
| Seçilebilir metin blokları | `istatistik-metinleri.json` | |

**Bu modül Excel sayfa 2'yi değiştirmez.** Excel uyumu için o sayfa olduğu gibi kalır. Modül, sayfa 2'nin yapamadığı şeyleri ekler:

1. Kaza yeri kesimi için **etkilenime dayalı kaza oranı** (100 milyon taşıt-km başına ÖY kaza). Bu, Rk etiketinin aslında anlatmak istediği büyüklüktür. Referans: KGM ağ ortalaması.
2. **KGM kara nokta (RQC) ölçütleri**: oran, sıklık ve şiddet için kritik değerler. Sonuç "istatistiksel gösterge" olarak etiketlenir. Resmî kara nokta listesinde olup olmadığı ayrı bir girdidir.
3. **Poisson** ile beklenen kaza sayısı ve "en az n kaza görülme olasılığı". İsteğe bağlı olarak **ampirik Bayes** düzeltmesi (ortalamaya dönüş).
4. **Ağırlıklı kaza şiddeti (EPDO, KGM 9:3:1)**.
5. Veriden türetilen **olası sıklık** (tekrarlanma süresi). Bu, sayfa 2'de elle seçilen "olası sıklık" ile aynı etiket ölçeğini kullanır. Bunun üzerine bir **olasılık × şiddet risk matrisi** kurulur.
6. **Zaman bağlamı**: kazanın ayı, haftanın günü ve gün ışığı durumu, KGM ağı dağılımlarıyla karşılaştırılır (endeks).
7. **Hız rejimi bağlamı**: KGM sayımındaki %85'lik hız ile kaza yerindeki azami hız karşılaştırılır.
8. **İl bağlamı**: il ÖY kaza / 100 000 nüfus değeri Türkiye ortalamasıyla karşılaştırılır (endeks; Rn'nin ÖY tabanlı ve normlanmış hâli).

---

## 1. Bilirkişi için amaç ve sınırlar

### 1.1 Modülün cevapladığı soru

> "Kazanın meydana geldiği yol kesimi, trafik hacmine göre beklenenden daha fazla veya daha ağır kaza üreten bir kesim midir? Bu kesimde bu türden bir kazanın ne sıklıkla beklenebileceği nedir? Kazanın zamanı (ay, gün, gün ışığı) ülke genelindeki kaza örüntüsünde nereye düşer?"

Bu bilgiler bir trafik kazası raporunda şu amaçlarla kullanılabilir:
- **Yol / kurum kusuru** incelemesinde yol kesiminin bilinen bir risk kesimi olup olmadığı. Örnek: ST-02 2.13 "Yol elemanları" kartında bariyer yükümlülüğü ölçütlerinden biri "kaza geçmişi"dir (`yol-elemanlari.yol-elemanlari`). Karayolu idaresinin öngörebilirliği de bu kapsamdadır.
- Hız sınırı ile fiilî hız rejimi arasındaki uyumsuzluk (ST-02 2.24).
- Kaza mahallinin raporda "bağlam" olarak tanıtılması.

### 1.2 Hukuki ve teknik sınırlar (modül bunları ASLA iddia etmez)

- **İstatistik nedensellik kurmaz.** Bir kesimin ortalamanın üstünde kaza oranına sahip olması, *bu* kazanın yol nedeniyle olduğu anlamına gelmez. Ortalamanın altında olması da yolun kusursuz olduğunu göstermez. Modülün çıktısı **bağlam bilgisidir**. Kusur ve nedensellik değerlendirmesi olay yerine özgü delillere (kroki, iz, görüş, hız, normatif kurallar) dayanır. Bu ilke rapor metnine sabit bir uyarı paragrafı olarak girer (§5.4).
- **Hukuki nitelendirme yasağı.** 6754 sayılı Bilirkişilik Kanunu m. 3/2'ye göre bilirkişi raporunda uzmanlık, özel veya teknik bilgi gerektiren hususlar dışında açıklama yapamaz, hukuki nitelendirme ve değerlendirmede bulunamaz. Aynı ilke HMK m. 266 ve CMK m. 63'te de vardır ([Bilirkişilik Kanunu, Adalet Bak.](https://bilirkisilik.adalet.gov.tr/Resimler/SayfaDokuman/16112023141252bilirkişilik%20kanunu.pdf); [Bilirkişilik Yönetmeliği](https://bilirkisilik.adalet.gov.tr/Resimler/SayfaDokuman/272020153902Bilirkişilik%20Yönetmeliği.pdf)). Bu nedenle modül "kurum kusurludur" veya "idare sorumludur" gibi bir cümle **üretmez**. Yalnız "kesim, KGM yönteminin kritik oranını aşan bir kaza oranı göstermektedir" gibi teknik tespitler üretir.
- **"Kara nokta" sıfatı yalnız resmî belgeye dayanır.** KGM bir kesimi kendi verisi ve yöntemiyle kara nokta ilan eder. Modülün hesabı, bilirkişinin elle girdiği kaza sayılarına dayanan bir **"kara nokta ölçütü göstergesi"**dir. Rapor metni iki durumu ayırır: (a) "KGM kara nokta listesinde yer aldığı [belge] ile tespit edilmiştir", (b) "girilen verilerle KGM yönteminin ölçütleri aşılmaktadır / aşılmamaktadır".
- **Ekolojik yanılgı.** İl veya ülke düzeyindeki oranlar (Rn, Rt, ay/gün dağılımı) tek bir kazadaki kişilerin davranışı hakkında çıkarım için kullanılamaz.
- **Ortalamaya dönüş (regression to the mean).** Kaza sayısı yüksek olduğu için dikkat çeken bir kesimde gözlenen sayı, gerçek beklenen değeri sistematik olarak abartır ([SweRoad/KGM Black Spot Manual 2001, §2.9](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Eng/Traffic/BlackSpotManual.pdf); HSM Part C Appendix A.2.4). EB düzeltmesi bu nedenle sunulur.
- **Küçük sayılar.** Yalnız ÖY kazası bulunan 1 km'lik kesimlerde sayılar genellikle tek hanelidir. Normal yaklaşımlı kritik değerler ile kesin Poisson olasılığı farklı sonuç verebilir (§4 örneğinde de veriyor). Modül ikisini birlikte gösterir.
- **Risk matrisi sınırlı çözünürlüklüdür.** Sıralı (ordinal) ölçekli 5×5 matrisler, risk çiftlerinin yalnız küçük bir kısmını doğru sıralayabilir ([Cox 2008, *Risk Analysis* 28(2):497–512](https://ideas.repec.org/a/wly/riskan/v28y2008i2p497-512.html)). Matris yalnız **özet/görselleştirme** içindir. Rapor metni sayısal değerleri esas alır.

---

## 2. Literatür özeti

### 2.1 Türkiye — KGM kara nokta yöntemi (Oran–Kalite–Kontrol)

**Kaynak:** KGM / SweRoad, *Black Spot Manual*, Karayolu İyileştirme ve Trafik Güvenliği Projesi, Aralık 2001, bölüm 2 ([PDF](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Eng/Traffic/BlackSpotManual.pdf)). Türkçe karşılığı: [Kara Nokta El Kitabı](https://www.kgm.gov.tr:443/SiteCollectionDocuments/KGMdocuments/Trafik/UzmanRaporlari/Karanoktaelkitabi.pdf) (bağlantı şu an 404 veriyor; içerik İngilizce sürümden alındı).

- Türkiye'de kesim **1 km** olarak tanımlanır. Her kesim için üç parametre hesaplanır: **kaza oranı, kaza sıklığı, şiddet endeksi**. Her biri kendi kritik değeriyle karşılaştırılır. KGM uygulamasında **üçü birden** aşılırsa kesim kara noktadır (§2.2). SweRoad, en az birinin aşıldığı kesimlerin ayrı listelerde tutulmasını önerir (§2.8).
- **Oran** (§2.5.1): Rⱼ = Aⱼ / mⱼ. Burada mⱼ milyon taşıt-km'dir. Kritik değer: **R_c = R̂ + k·√(R̂/mⱼ) − 0,5/mⱼ**. Belgedeki örnek: R̂ = 2,0, k = 1,282 için mⱼ = 1 → R_c = 3,3 ve mⱼ = 2 → R_c = 3,0 (§2.13.1). Bu, golden testlerde doğrulama noktası olarak kullanılacak.
- **k sabiti** (§2.5.1): α = %0,1 → 2,576 (belgede böyle yazılı; standart normal tabloda 2,576 tek yönlü %0,5'e karşılık gelir; bkz. açık soru S7). α = %5 → 1,645. α = %10 → 1,282. KGM %5 kullanır. SweRoad %10'u (1,282) önerir (§2.10).
- **Sıklık** (§2.6.1): **A_c = F_ave + k·√(F_ave/Lⱼ) − 0,5/Lⱼ**, Lⱼ = 1 km. Örnek: F_ave = 3,17 kaza/km → A_c = 4,96 ≈ 5 (§2.13.2).
- **Şiddet** (§2.7): KGM'nin uyguladığı ağırlıklar ölü × 9 + yaralı × 3 + hasarlı araç × 1 şeklindedir. SweRoad bunun yerine **kaza başına** ağırlığı önerir: **ölümlü kaza 9, yaralanmalı kaza 3, MH kaza 1** (§2.7.3). Şiddet kaza başına ölçülür: Qⱼ = Sⱼ/Aⱼ. Kritik değer Q_c = Q_ave + k·σ̂ − 0,5. Belgedeki örnek: Q_ave = 7,0, σ̂ = 6,4, k = 1,282 → Q_c = 14,7 (§2.13.3). Ağırlıkların sosyo-ekonomik maliyete dayalı alternatifi (kırsal: ölümlü 300, yaralanmalı 20, MH 1) rastgele değişkenliği büyüttüğü için önerilmez (§2.7.3).
- **Veri dönemi:** genellikle **3 yıl** önerilir. Fiziksel değişiklik öncesi ve sonrası kazalar toplanmaz (§2.11). Yalnız ÖY kazası mevcutsa oran ve sıklık hesabı aynen yapılır, 9:3 ağırlıkları değişmez (§2.12).

### 2.2 Türkiye — referans istatistikler (KGM / TÜİK)

**Kaynak:** KGM Trafik Güvenliği Dairesi, *2025 Yılı Trafik Kazalarına Ait Özet Bilgiler*, Haziran 2026 ([PDF](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Trafik/Trafik-kaza-ozetbilgi.pdf); I. bölüm TÜİK, II. bölüm EGM/JGK verisi, KGM sorumluluğundaki ağ).

| Büyüklük (2025) | Değer | Tablo |
|---|---|---|
| KGM ağı, **100 milyon taşıt-km başına ÖY kaza** | **32,39** | Tablo 2.17 |
| " ölü (kaza yeri / toplam) · yaralı | 0,98 / **1,85** · 58,03 | Tablo 2.17 |
| KGM ağı ÖY kaza: ölümlü / yaralanmalı / toplam | 2 626 / 52 768 / **55 394** | Tablo 2.2 |
| Türkiye toplam kaza; ÖY; MH; ölü; yaralı | 1 549 574; 288 321; 1 261 253; 6 035; 403 937 | Tablo 1.1 |
| Aylara göre ÖY kaza payı (%) — Oca…Ara | 6,91 · 5,44 · 7,12 · 7,50 · 8,28 · 9,07 · 10,68 · 11,40 · 9,68 · 8,45 · 8,03 · 7,44 | Tablo 2.6 |
| Günlere göre ÖY kaza payı (%) — Pzt…Paz | 15,02 · 13,91 · 13,09 · 13,54 · 13,65 · 15,24 · 15,55 | Tablo 2.7 |
| Gün ışığı: kaza % / ölü % (gündüz, gece, alacakaranlık) | 64,84/57,31 · 32,60/38,52 · 2,56/4,17 (kaza sayıları 35 915 / 18 057 / 1 422; ölü 1 815 / 1 220 / 132) | Tablo 2.8 |
| Yol geometrisi (düz/viraj/tehlikeli viraj; kavşak türleri; eğim) | sayılar | Tablo 2.5 |
| 1 milyar taşıt-km başına ölü / yaralı (Türkiye, TÜİK) | 2024: 16,6 / 1 005,9 | Tablo 1.5 |

**KGM ağ uzunluğu:** 2025 yıl sonu itibarıyla otoyol 3 796 km, devlet yolu 30 789 km, il yolu 33 932 km; **toplam 68 517 km** ([KGM Karayolu Ulaşım İstatistikleri 2025](https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Yayinlar/YayinPdf/KarayoluUlasimIstatistikleri2025.pdf)). Bu değerden ağ ortalaması sıklık türetilir: F_ave = 55 394 / 68 517 = **0,8085 ÖY kaza/km·yıl**. Not: KGM kaza sayısı "bağlantı yolları"nı (1 930 kaza) da içerir. Ağ uzunluğu tablosunda bağlantı yolları yoktur, bu yüzden değer küçük bir fazlalık taşır. Bkz. açık soru S4.

**Saat dağılımı:** KGM özetinde saat aralığı tablosu yoktur. TÜİK bülteni de kamuya açık özetinde yalnız gün ışığı ayrımını veriyor. Saat dağılımı tablosu, yönetici bir kaynak girene kadar **boş** kalır (açık soru S5).

**Uygulamada zaten bulunan TÜİK 2023 il verisi** (`il-istatistik-2023.json › by`): il başına toplam kaza, ÖY kaza, ölü, yaralı, nüfus. Türkiye 2023: ÖY 235 071, nüfus 85 372 377 → 275,35 ÖY kaza / 100 000 kişi.

### 2.3 Uluslararası — HSM (AASHTO Highway Safety Manual, 1. baskı, 2010)

- **Kaza oranı (etkilenime göre):** R = N × 10⁸ / (YOGT × 365 × Y × L). Burada N kaza sayısı, Y yıl, L km'dir (mil ile 10⁸ taşıt-mil). Bu, FHWA yerel yol el kitabındaki standart formülün km'ye uyarlanmış hâlidir ([FHWA, Roadway Departure Safety Manual, App. C "Crash Rate"](https://highways.dot.gov/safety/local-rural/roadway-departure-safety-manual-local-rural-road-owners/appendix-c-crash-rate)). Kritik oran yöntemi aynı aileden gelir: A_c = A_a + K·√(A_a/M) + 1/(2M). Kentucky ve Wisconsin DOT da bunu uygular ([WisDOT crash rate tables](https://www.wisconsindot.gov/dtsdManuals/traffic-ops/manuals-and-standards/safety/crashrates/rates21.pdf)). ABD formunda süreklilik düzeltmesi **+**, SweRoad'da **−** işaretlidir. SweRoad, KGM'nin "+" kullanmasını hatalı bulur (§2.5.2). Modül SweRoad formunu (−) kullanır. İşaret ayardan değiştirilebilir (açık soru S7).
- **EB yöntemi** (HSM Part C, Appendix A.2.4, Denklem A-4/A-5; [HSM Part C Appendix taslağı, NHDOT arşivi](https://ftp.granit.unh.edu/submissions/NHDOTOUT/craig/HSM/Appendix_HSM_Part_C.pdf)):
  - **N_expected = w × N_predicted + (1 − w) × N_observed** (A-4)
  - **w = 1 / (1 + k × Σ_yıllar N_predicted)** (A-5). k, SPF'nin negatif binom aşırı yayılım parametresidir.
  - k büyüdükçe gözleme, küçüldükçe modele daha çok güvenilir.
- **SPF örneği** (HSM Bölüm 10, iki şeritli iki yönlü kırsal yol kesimi; [Ch. 10 taslağı](https://ftp.granit.unh.edu/submissions/NHDOTOUT/craig/HSM/Chapter%2010_Rural_Two-Lane_Roads.pdf)): N_spf = YOGT × L × 365 × 10⁻⁶ × e^(−0,312) (Denk. 10-6, L mil). Geçerlilik aralığı YOGT 0–17 800. Aşırı yayılım **k = 0,236 / L** (Denk. 10-7, L mil). Varsayılan şiddet dağılımı: ÖY %32,1, MH %67,9 (Ex. 10-6, Washington 2002–2006). **Bu SPF Türkiye için kalibre edilmemiştir.** Modülde SPF yerine "KGM ağ ortalaması × etkilenim" kullanılır. HSM'den yalnız k biçimi ödünç alınır ve **varsayım** olarak işaretlenir.
- **Poisson / negatif binom:** Kaza sayıları Poisson dağılımına uyar varsayılır. Ortalama ile varyans eşittir (SweRoad §2.9). Ağırlıklı şiddet Poisson değildir (SweRoad §2.7.2).

### 2.4 Uluslararası — sistem ve standartlar

- **ISO 39001:2012 (+A1:2024)**, Yol trafik güvenliği yönetim sistemleri. Madde 6'da performans faktörleri üç grupta toplanır: **risk maruziyeti** (trafik hacmi, taşıt-km), **nihai sonuç** (ölü ve ağır yaralı) ve **ara sonuç** faktörleri ([ISO 39001 özeti](https://en.wikipedia.org/wiki/ISO_39001); [iTeh önizleme](https://standards.iteh.ai/catalog/standards/iso/a1e3ad26-1ffc-4ee5-9cdf-392eeead09bb/iso-39001-2012)). Modülün "etkilenim → oran → şiddet" yapısı bu ayrıma karşılık gelir.
- **ISO 31000:2018 / IEC 31010:2019**, Risk yönetimi ve risk değerlendirme teknikleri. Sonuç–olasılık matrisi Ek B'deki teknikler arasındadır ([IEC 31010](https://en.wikipedia.org/wiki/ISO/IEC_31010)). UK MoD rehberine göre matrisler "kaba" bir tekniktir: nicel hedeflerin karşılanıp karşılanmadığını göstermek ya da yüksek sonuçlu konuları tek başına incelemek için kullanılmamalıdır ([ASEMS Safety Risk Matrices](https://www.asems.mod.uk/toolkit/safety-risk-matrices)). Cox (2008) aynı sınırlamayı matematiksel olarak gösterir.
- **PIARC Road Safety Manual** ve **WHO Global Status Report on Road Safety 2023** bağlam olarak kullanılır: Güvenli Sistem yaklaşımı, kaza sayısı yerine ölü ve ağır yaralının esas alınması, kara nokta çalışmalarında ortalamaya dönüş uyarısı. Bu iki kaynaktan **sayısal katsayı alınmaz.**
- **Ortalamaya dönüş ve kara nokta etkinliği**: Elvik (1997) meta-analizi, karıştırıcı etkenler (RTM, kaza göçü) kontrol edildikçe kara nokta iyileştirmelerine atfedilen etkinin küçüldüğünü gösterir ([Elvik 1997](https://www.gwern.net/doc/sociology/1997-elvik.pdf)). Flaman bölgesi çalışması RTM'yi yaralanmalı kazalarda yaklaşık %9, en ağır kazalarda %37 bulmuştur ([UHasselt](https://documentserver.uhasselt.be/bitstream/1942/14618/1/depauwmag.pdf)). Bu bulgular EB seçeneğinin gerekçesidir.

### 2.5 Yargı uygulaması

Yargıtay kararlarında kaza istatistiklerinin bilirkişi raporunda nasıl ele alındığına dair doğrulanmış bir karar künyesi **bulunamadı**. Uydurma künye verilmemiştir. Genel ilke Bilirkişilik Kanunu m. 3/2'dir: teknik tespit yapılır, hukuki nitelendirme yapılmaz. Ürün sahibinden emsal karar istenecek (açık soru S9).

---

## 3. Girdiler

### 3.1 Uygulamada zaten var olanlar (yeniden girilmez)

| Girdi | Yol (case model) | Kullanım |
|---|---|---|
| Kaza tarihi, saati | `kazaYeri.tarih`, `kazaYeri.saat` | ay, gün, (saat) endeksi |
| Gün durumu | `yolCevre.gunDurumu` (liste `gun-durumu-v2`) | gün ışığı endeksi (Gündüz / Gece* / Alacakaranlık eşlemesi) |
| İl, ilçe | `dosya.il`, `dosya.ilce` | il bağlamı |
| KGM kesimi | `istatistik.yolKesimNo` → `kgm-trafik-sayim.json` (`toplam` = YOGT, `uzunlukKm`, `siniflar[].p85`, `agirTasitPct`) | etkilenim, hız rejimi |
| Yol sınıfı | `yolCevre.yolSinifi` | referans oran seçimi (otoyol/devlet/il) |
| Kaza yerinin konumu | `yolCevre.yerinKonumu` (Kavşak içi vb.) | kavşaksa uyarı (kesim yöntemi kavşak için zayıf; SweRoad §2.3) |
| Azami hız | `kazaYeri.azamiHiz` | %85'lik hız karşılaştırması |
| Kişi sonuçları | `suruculer[].kazaSonucu`, `yolcular[].kazaSonucu`, `yayalar[].kazaSonucu` (liste `kaza-sonucu`: SAĞLAM, YARALI, EXS, HAFİF YARALI, TEDBİR AMAÇLI) | **bu kazanın** şiddet sınıfı (risk matrisi şiddet ekseni) |
| İl / Türkiye nüfus ve ÖY kaza | `il-istatistik-2023.json › by` | il endeksi |

### 3.2 Yeni alanlar

Konum: **Veri Girişi › 1. Kazanın Yeri ve Zamanı** bölümünde (`section: 'yer-zaman'`), "İstatistik ve Risk" alt başlığı altında açılır-kapanır bir grup. GFH'deki `alanlar.ts` deseni izlenir. Veri yolu: `istatistik.risk.*`. `istatistik` zaten kazaya özgü olduğundan `modules['istatistik-risk']` kullanılmaz. Bu sayede veri şablonu ve "etkili olabilir" işareti doğrudan çalışır.

| Anahtar (`istatistik.risk.`) | Etiket | Tür / birim | Varsayılan |
|---|---|---|---|
| `kgmKaraNokta` | KGM kara nokta listesinde mi? | seçim: Evet / Hayır / Bilinmiyor / Sorulmadı | Sorulmadı |
| `kgmKaraNoktaBelge` | Dayanak belge (yazı tarihi/sayısı) | metin | — |
| `donemBaslangic`, `donemBitis` | Kaza verisi dönemi | tarih | — |
| `yilSayisi` | Dönem uzunluğu Y | yıl (ondalık) | dönemden hesaplanır; yoksa ayar (3) |
| `analizUzunlukKm` | İncelenen kesim uzunluğu L | km | ayar (1,0 km; KGM tanımı) |
| `kazaOlumlu` | Kesimdeki ölümlü kaza sayısı (dönem) | adet | — |
| `kazaYaralanmali` | Kesimdeki yaralanmalı kaza sayısı | adet | — |
| `kazaMaddi` | Kesimdeki MH kaza sayısı (varsa) | adet | — |
| `kazaVeriKaynagi` | Kaza verisi kaynağı | seçim: EGM/JGK yazısı · KGM yazısı · Mahkeme dosyası · Diğer | — |
| `yogtElle` | YOGT (elle; KGM kesimi yoksa veya güncel sayım varsa) | taşıt/gün | KGM kesiminden |
| `yogtKaynagi` | YOGT kaynağı ve yılı | metin | "KGM trafik sayımı (yıl: …)" |
| `buKazaDahil` | Bu kaza sayılara dahil mi? | evet/hayır | **Hayır** (geçici karar S3) |
| `ebKullan` | EB düzeltmesi uygulansın mı? | evet/hayır | ayar (Hayır) |
| `degerlendirme` | Bilirkişi notu | metin | — |

Bu kazanın şiddet sınıfı kişi sonuçlarından **otomatik türetilir**. Bilirkişi isterse modül sayfasında değiştirebilir (`istatistik.risk.siddetElle`).

---

## 4. Hesap yöntemi

Notasyon: n_F ölümlü, n_I yaralanmalı, n_P MH kaza sayısı. **n = n_F + n_I** (ÖY). Karşılaştırmalar ÖY ile yapılır, çünkü KGM referansı (Tablo 2.17) ÖY kazaları kapsar. MH yalnız EPDO'ya girer.

**Adım 1 — Etkilenim.**
E = YOGT × 365 × L × Y [taşıt-km]. m = E / 10⁶ [milyon taşıt-km]. E₈ = E / 10⁸.

**Adım 2 — Kaza oranı.** R = n / E₈ [ÖY kaza / 10⁸ taşıt-km]. Oran endeksi: Rᵢ = R / R̄. R̄ yol sınıfına göre ayar tablosundan gelir. Varsayılan tek satır: KGM ağı 2025 = 32,39.

**Adım 3 — Kritik oran (KGM/SweRoad RQC).** Birimler 10⁶ taşıt-km'ye çevrilir: r̄ = R̄/100.
R_c = [ r̄ + k·√(r̄/m) − 0,5/m ] × 100 [10⁸ taşıt-km başına]. **Gösterge:** R > R_c.

**Adım 4 — Kritik sıklık.** F̄_Y = F̄ × Y (F̄ = 0,8085 ÖY/km·yıl).
A_c = F̄_Y·L + k·√(F̄_Y·L) − 0,5. Bu, SweRoad formülünün L km × Y yıl için genelleştirilmiş hâlidir: Poisson ortalaması F̄·Y·L, süreklilik düzeltmesi sayıma uygulanır. L = 1 km ve Y = 1 yılda SweRoad §2.6.1 ile birebir aynıdır. **Gösterge:** n > A_c.

**Adım 5 — Şiddet (kaza başına, 9:3:1).** Qⱼ = (9n_F + 3n_I)/n. Referans: Q̄ = (9 × 2 626 + 3 × 52 768)/55 394 = **3,2844**.
Kritik değer: Q_c = Q̄ + k·σₓ/√n − 0,5/n. Burada σₓ, ağ genelinde **tek bir kazanın** şiddet puanının standart sapmasıdır. İki değerli (9 veya 3) dağılım için σₓ² = (9−3)²·p(1−p), p = 2 626/55 394 = 0,04741 → **σₓ = 1,2750**.
> **Varsayım / türetme:** SweRoad §2.7.1, σ̂'yi kesimler arası dağılımdan tahmin eder. Bu veri (km bazında Qⱼ listesi) elimizde yok. Bu yüzden ortalamanın standart hatası σₓ/√n kullanıldı. Bu bir uyarlamadır ve "türetilmiş" olarak işaretlenir. Yönetici σ̂'yi doğrudan girerse SweRoad'un özgün formu (Q̄ + k·σ̂ − 0,5) kullanılır.

**Adım 6 — Poisson.** Referans beklenen: λ = R̄ × E₈. Gözlenen/beklenen = n/λ. Tek yönlü olasılık: **P(N ≥ n | λ) = 1 − Σ_{i=0}^{n−1} e^{−λ} λ^i / i!**. Bu değer ayardaki α ile karşılaştırılır (varsayılan 0,05).

**Adım 7 — EB (isteğe bağlı).** N_pred = λ. k_od = k₀ / L_mil, k₀ = 0,236 (HSM Denk. 10-7, **varsayım: Türkiye'ye kalibre değil**), L_mil = L/1,609344.
w = 1/(1 + k_od·N_pred). N_EB = w·N_pred + (1−w)·n.

**Adım 8 — EPDO.** EPDO = 9n_F + 3n_I + 1·n_P. Yıllık: EPDO/Y. km-yıl başına: EPDO/(Y·L). Ağırlıklar ayardan gelir.

**Adım 9 — Olası sıklık (tekrarlanma süresi).** Yıllık beklenen ÖY kaza:
- EB açıksa λ_y = N_EB / Y;
- değilse ve n girilmişse λ_y = n / Y;
- n yoksa λ_y = R̄ × YOGT × 365 × L / 10⁸ (yalnız referans).

T = 1/λ_y yıl. T, sayfa 2'nin sıklık etiketlerine eşlenir. Etiketler `constants.json › siklikTablosu`'dan gelir. Eşikler ayardan değiştirilebilir (varsayım):

| T ≤ | 1/365 | 7/365 | 1/12 | 0,25 | 0,5 | 1 | 5 | 10 | > 10 |
|---|---|---|---|---|---|---|---|---|---|
| Etiket | Günlük | 1 Haftalık | 1 Aylık | 3 Aylık | 6 Aylık | 1 Yıllık | 5 Yıllık | 10 Yıllık | 10 yıldan seyrek |

Sayfa 2'deki "Olası sıklık (araç)" seçimine **öneri** olarak gösterilir: "Veriye göre: 3 Aylık — uygula". Kendiliğinden yazılmaz.

**Adım 10 — Risk matrisi (5×5, varsayım).**
- Olasılık düzeyi: T ≤ 1 ay → 5 · ≤ 1 yıl → 4 · ≤ 5 yıl → 3 · ≤ 10 yıl → 2 · > 10 yıl → 1.
- Şiddet düzeyi (bu kazanın sonucu): herhangi bir kişi "EXS" → 5 (ölümlü) · "YARALI" → 4 · "HAFİF YARALI" → 3 · yalnız "TEDBİR AMAÇLI" → 2 · hepsi "SAĞLAM" → 1 (MH).
- Risk puanı = olasılık × şiddet. Bantlar sayfa 2'deki renk ölçeğiyle aynıdır: ≤ 5 Düşük (yeşil), ≤ 10 Orta (mavi), ≤ 15 Yüksek (amber), > 15 Çok yüksek (kırmızı). Kaynak: mevcut `YerIstatistikPage.risk()` renk eşikleri, Excel kökenli. Tutarlılık için korunur.

**Adım 11 — Zaman bağlamı.** Ay endeksi = pay_ay / (100/12). Gün endeksi = pay_gün / (100/7). Gün ışığı için iki değer verilir: kaza payı ve **ölü/kaza oranı** (gece 1 220/18 057 = 0,0676; gündüz 1 815/35 915 = 0,0505).

**Adım 12 — Hız rejimi.** Kesimdeki V85 (KGM sayımı, sınıf bazında) − azami hız → fark (km/s) ve oran. Sınıf adları açık soru S6'ya bağlıdır.

**Adım 13 — İl bağlamı.** İl ÖY kaza / 100 000 nüfus ÷ Türkiye değeri → endeks.

### 4.1 Çözümlü örnek (golden test G1)

Girdiler: YOGT = 21 848 taşıt/gün (KGM kesimi `400-19.1`), L = 1,0 km, Y = 3 yıl, n_F = 2, n_I = 10 (n = 12), n_P = 20. Kaza: Ağustos, Pazar, gece; kişilerden biri EXS. Ayarlar: R̄ = 32,39, F̄ = 0,8085, k = 1,645.

| Adım | Hesap | Sonuç |
|---|---|---|
| 1 | E = 21 848 × 365 × 1 × 3 | 23 923 560 taşıt-km; m = 23,92356; E₈ = 0,2392356 |
| 2 | R = 12 / 0,2392356 | **50,16** ÖY/10⁸ taşıt-km; Rᵢ = 1,549 |
| 3 | R_c = [0,3239 + 1,645·√(0,3239/23,92356) − 0,5/23,92356] × 100 | **49,44** → R > R_c ✔ (k = 1,282 ile 45,22) |
| 4 | A_c = 2,4254 + 1,645·√2,4254 − 0,5 | **4,487** → 12 > 4,49 ✔ (k = 1,282: 3,922) |
| 5 | Qⱼ = (18 + 30)/12 = 4,000; Q_c = 3,2844 + 1,645·1,2750/√12 − 0,5/12 | **3,848** → 4,000 > 3,848 ✔ |
| 6 | λ = 32,39 × 0,2392356; P(N ≥ 12 \| 7,749) | λ = **7,749**; n/λ = 1,549; **P = 0,0947** > 0,05 → kesin Poisson testinde **anlamlı değil** |
| 7 | k_od = 0,236/0,621371 = 0,37981; w = 1/(1 + 0,37981·7,749) | w = **0,2536**; N_EB = **10,92** |
| 8 | EPDO = 18 + 30 + 20 | **68**; 22,67/yıl |
| 9 | λ_y = 12/3 = 4 → T = 0,25 yıl (EB açık: 3,641 → T = 0,2747) | **3 Aylık** (EB: **6 Aylık**) |
| 10 | olasılık 4 (T ≤ 1 yıl) × şiddet 5 | **20 → Çok yüksek** |
| 11 | Ağustos 11,40/8,333 · Pazar 15,55/14,286 | endeks **1,368** · **1,089**; gece ölü/kaza 0,0676 (gündüz 0,0505) |
| 13 | Adana (2023): 6 059/2 270 298×10⁵ = 266,88; TR 275,35 | endeks **0,969** |

**Örneğin öğrettiği şey:** Normal yaklaşımlı RQC ölçütleri üçü de aşılmış görünür. Buna karşın kesin Poisson olasılığı %9,5 çıkar, yani %5 düzeyinde anlamlı değildir. Rapor metni bu durumda "ölçütler sınırda aşılmaktadır; kesin olasılık hesabı ise rastlantısal dalgalanma ile açıklanabilir düzeydedir" der. Yorum tek bir sayıya dayandırılmaz.

**G2 (SweRoad belgesinin kendi örneği):** r̄ = 2,0, k = 1,282, m = 1 → R_c = 3,313; m = 2 → 3,032. Sıklık: F̄ = 3,17, L = 1, k = 1,282 → A_c = 4,9525. Şiddet (özgün form, σ̂ girilmiş): Q̄ = 7,0, σ̂ = 6,4, k = 1,282 → Q_c = 14,70.

**G3 (eksik veri):** n girilmemiş → yalnız λ_y = 32,39 × 21 848 × 365 / 10⁸ = 2,583/yıl/km → T = 0,387 yıl → "6 Aylık". Oran, RQC ve EB "veri yok" döner. Rapor bölümü yalnız referans beklentisini yazar.

**G4 (kenar durumları):** YOGT = 0 veya boş, L ≤ 0, Y ≤ 0, n = 0 (R = 0; P(N ≥ 0) = 1), KGM kesimi "YOL İNŞASI NEDENİYLE TRAFİĞE KAPALI" (toplam = null → YOGT elle istenir).

---

## 5. Çıktılar

### 5.1 Sonuç nesnesi (`compute.ts`, saf)

`{ etkilenim{E,m,E8}, oran{R, Rbar, endeks}, rqc{Rc, oranAsildi, Ac, siklikAsildi, Qj, Qc, siddetAsildi, ucuBirden, enAzBiri, k, alfa}, poisson{lambda, oe, p, anlamli}, eb{w, kod, N} | null, epdo{toplam, yillik, kmYillik}, siklik{lambdaY, T, etiket, kaynak:'eb'|'gozlem'|'referans'}, matris{olasilik, siddet, puan, bant}, zaman{ay{pay, endeks}, gun{…}, gunIsigi{…}}, hiz{v85, azami, fark}[], il{deger, tr, endeks}, uyarilar[], provenance[] }`

GFH'deki gibi her adım `provenance` ile "Neden?" çekmecesinde formül ve kaynak olarak gösterilir.

### 5.2 Etiketler (ayardan değiştirilebilir)

- RQC: **"KGM kara nokta ölçütleri: üçü de aşılıyor / en az biri aşılıyor / aşılmıyor"**. "Kara noktadır" ifadesi **yalnız** `kgmKaraNokta = Evet` ve belge girilmişse kullanılır.
- Poisson: "Gözlenen kaza sayısı, ağ ortalamasına göre beklenenden istatistiksel olarak anlamlı biçimde yüksektir (p = …)" ya da "…rastlantısal dalgalanma ile açıklanabilir düzeydedir".
- Matris bandı: Düşük / Orta / Yüksek / Çok yüksek.

### 5.3 ST-02 kart önerileri (`suggest`, hiçbir zaman otomatik yazılmaz)

| Hedef kart | Koşul | Önerilen İnceleme Durumu | Öneri özeti |
|---|---|---|---|
| `yol-elemanlari.yol-elemanlari` (2.13), `yol-cevre.yol-elemanlari` | RQC'de en az biri aşılıyor **veya** `kgmKaraNokta = Evet` | **İNCELENMELİ** (ETKEN asla önerilmez) | "Kesimin kaza geçmişi, bariyer / yol elemanı yükümlülüğü ölçütlerinden 'kaza geçmişi' bakımından incelenmelidir: R = …, R_c = …" |
| `yol-elemanlari.hiz-siniri-ve-hiz-rejimi` (2.24) | V85 − azami hız > eşik (varsayılan 10 km/s, varsayım) | İNCELENMELİ | "KGM sayımında %85'lik hız … km/s, azami hız … km/s" |
| `yol-elemanlari.yolun-sinifi` (2.4), `yol-cevre.yolun-sinifi` | her zaman (bilgi) | — (durum önermez) | "YOGT …, ağır taşıt %…, oran endeksi …" |
| `yol-elemanlari.gun-durumu`, `yol-cevre.gun-durumu`, `*.saat-dakika` | gün ışığı / zaman verisi varsa | — (durum önermez) | "Gece ÖY kazalarında ölü/kaza oranı 0,068 (gündüz 0,051) — KGM 2025 Tablo 2.8" |

Güneş modülü de `gun-durumu` ve `saat-dakika` kartlarına öneri veriyor. Şerit (`ModuleSuggestionStrip`) her modülü ayrı gösterdiği için çakışma olmaz.

### 5.4 Rapor bölümü (PDF + DOCX)

- `reportSections: [{ id: 'istatistik-risk', title: 'Kaza Yeri İstatistiği ve Risk Değerlendirmesi', after: 'yer-zaman' }]`. GFH de `after: 'yer-zaman'` kullanıyor. Sıra kayıt defteri sırasına göre olur ve GFH'den sonra gelmesi önerilir (açık soru S8).
- Varsayılan şablon (yer tutucular `{…}`; metinler ayardan değiştirilebilir):

> **{baslik}**
> Kaza, {il}/{ilce} sınırlarında KGM {yolKesimNo} kesiminde (YOGT {yogt} taşıt/gün, kaynak: {yogtKaynagi}) meydana gelmiştir. {donem} döneminde incelenen {L} km'lik kesimde {nF} ölümlü ve {nI} yaralanmalı kaza bildirilmiştir (kaynak: {kazaVeriKaynagi}).
> Bu verilerle kesimin kaza oranı 100 milyon taşıt-km başına {R} ölümlü-yaralanmalı kazadır. Bu değer KGM ağ ortalamasının ({Rbar}; KGM 2025 Özet Bilgiler, Tablo 2.17) {endeks} katıdır. KGM Oran–Kalite–Kontrol yönteminin kritik değerleri (k = {k}) oran için {Rc}, sıklık için {Ac}, şiddet için {Qc} olup {rqcCumle}. Ağ ortalamasına göre beklenen kaza sayısı {lambda}'dır. Gözlenen sayının bu beklentiye göre rastlantısal olarak ortaya çıkma olasılığı {p}'dir ({poissonCumle}).
> {kgmKaraNoktaCumle}
> Veriye göre bu kesimde ölümlü-yaralanmalı bir kazanın ortalama tekrarlanma süresi {T} ({siklikEtiketi}) olup, kazanın sonucu ({siddetEtiketi}) ile birlikte risk matrisinde {bant} düzeyine karşılık gelmektedir.
> Kaza {ay} ayında, {gun} günü, {gunIsigi} koşullarında meydana gelmiştir. KGM ağında 2025 yılında ölümlü-yaralanmalı kazaların %{ayPay}'i bu ayda, %{gunPay}'i bu günde gerçekleşmiştir.
> **Sınırlama:** Yukarıdaki değerler yol kesiminin genel kaza örüntüsüne ilişkin bağlam bilgisidir. Tek başına incelenen kazanın oluşumu, nedeni veya tarafların kusuru hakkında bir sonuç doğurmaz. Kusur değerlendirmesi olay yerine özgü delillere dayanılarak ilgili bölümlerde yapılmıştır.

- Tablo: girdi/çıktı tablosu (YOGT, L, Y, n, R, R̄, R_c, A_c, Q_c, λ, p, EB, EPDO, T, matris). DOCX'te aynı tablo `raporModeli` ile üretilir. GFH'deki `GfhReportSection` ile DOCX dışa aktarım deseni izlenir.
- Rapor seçimi: `rapor.bolumler['istatistik-risk']` ile dahil/hariç tutulur.

---

## 6. Yönetici paneli (Ayarlar › Katsayılar ve Sabitler › "İstatistik ve Risk")

`settingsStore.ts` içine `istatistikRisk: IstatistikRiskAyar` eklenir. Desen: `gfh` / `sorumluluk`. Varsayılanlar `src/modules/istatistik-risk/ayar.ts` dosyasında tutulur. Taslak → Yayınla akışı mevcut olanla aynıdır.

| Ayar | Varsayılan | Kaynak / durum |
|---|---|---|
| `referansOranlar[]` {yolSinifi, R̄ (ÖY/10⁸ taşıt-km), ölü/10⁸, yıl, kaynak} | {"KGM ağı (tümü)", 32,39, 1,85, 2025, "KGM Özet Bilgiler 2025 T.2.17"} | Kaynaklı. Sınıf bazlı satırlar yönetici ekler (S4). |
| `agUzunlukKm`, `agOYKaza` → F̄ | 68 517 km; 55 394 | KGM Ulaşım İst. 2025; KGM Özet 2025 T.2.2 |
| `siddetAgirlik` {olumlu, yaralanmali, maddi} | 9 / 3 / 1 | SweRoad/KGM 2001 §2.7.3 |
| `agOlumluKaza` (p için) | 2 626 | KGM Özet 2025 T.2.2 |
| `sigmaQ` (SweRoad özgün σ̂) | boş → türetilmiş σₓ/√n kullanılır | varsayım |
| `alfa` ve `k` | α = 0,05 → k = 1,645 (seçenekler 0,10/1,282; 0,005/2,576) | SweRoad §2.5.1; KGM %5 |
| `sureklilikIsareti` | "−" | SweRoad §2.5.2 (ABD formu "+") |
| `kesimUzunlukKm` | 1,0 | KGM tanımı (SweRoad §2.2) |
| `varsayilanYil` | 3 | SweRoad §2.11 |
| `ebKullan`, `ebK0` | Hayır, 0,236 (k = k₀/L_mil) | HSM Denk. 10-7 — **varsayım, kalibre değil** |
| `siklikEsikleri[]` (T → etiket) | §4 Adım 9 tablosu | varsayım (etiketler `siklikTablosu`) |
| `matris.olasilikEsikleri`, `matris.siddetEslemesi` (kaza-sonucu → 1..5), `matris.bantlar` | §4 Adım 10 | varsayım; bantlar mevcut renk ölçeğiyle aynı |
| `zamanDagilimi.ay[12]`, `gun[7]`, `gunIsigi[3]` {kaza, ölü} + yıl + kaynak | KGM 2025 T.2.6/2.7/2.8 | Kaynaklı |
| `zamanDagilimi.saat[]` | boş | kaynak bekleniyor (S5) |
| `hizFarkEsigi` | 10 km/s | varsayım |
| `gunDurumuEslemesi` (gun-durumu-v2 → Gündüz/Gece/Alacakaranlık) | "Gündüz"→Gündüz; "Gün doğumu/batımı / alacakaranlık"→Alacakaranlık; "Gece – …"→Gece | varsayım |
| `metinler` (başlık, şablon paragrafları, sınırlama paragrafı, etiketler) | §5.4 | düzenlenebilir |
| `oneriEslemesi` (koşul → İnceleme Durumu) | §5.3 | düzenlenebilir; ETKEN seçeneği sunulmaz |

**Referans Veriler sekmesi:** KGM sayım tablosunun **yılı** girilebilir olmalıdır. Şu an "yıl belirtilmemiş" yazıyor ve rapora "YOGT kaynağı" olarak bu bilgi düşmelidir.

---

## 7. Mevcut modüllerle örtüşme ve tutarlılık

- **Sayfa 2 (`engine/istatistik.ts`):** Modül `computeIstatistik`'i **çağırır** ve KGM kesim aramasını yeniden kullanır (`ref.kgm.find(key)`). Rn/Rt/Rk ve AC/AD risk zinciri değişmez. Modülün türettiği sıklık etiketi, sayfa 2'nin "Olası sıklık" seçimine yalnız öneri olarak sunulur. Tutarsızlık #6 (Rk) için modülün R'si "etiketteki formülün doğru biçimi" olarak Tutarsızlık Raporu'nda atıf alır. Mevcut `duzeltmeler.rkEtiket` anahtarı değiştirilmez (açık soru S2).
- **Veri yükleme:** `loadIstatistikRef()` yeniden kullanılır. Yeni JSON gerekmez. Zaman dağılımı ve referans oranlar ayarlarda tutulur, çünkü küçük ve yıllık güncellenen verilerdir.
- **GFH:** Azami hız (`kazaYeri.azamiHiz`) ortak girdidir. V85 karşılaştırması GFH'nin "azami teorik hız"ına dokunmaz. GFH sürücü hızını, bu modül kesimin hız rejimini konu alır.
- **Güneş Etkenliği:** Gün durumu ve saat kartlarına ikisi de öneri verir, içerikleri farklıdır (göz kamaşması ile istatistiksel bağlam).
- **Sorumluluk / Kaçınma:** **Bağımlılık yok, girdi vermez.** İstatistiksel risk, kusur puanına veya kaçınma hesabına **otomatik olarak girmez**. Bu bilinçli bir tasarım kararıdır (§1.2). Sorumluluk modülünde kurum tarafının "işaret levhası / bariyer" normatif sorularını yanıtlarken bilirkişi bu modülün çıktısını okuyabilir. Ekranda yalnız bir bağlantı ("Kesim istatistiği → İstatistik ve Risk") gösterilir.
- **Kavşak modülü (iskelet):** Kavşaklarda kesim (km) yöntemi yerine giren araç başına oran (milyon giren taşıt) gerekir. Bu modül `yerinKonumu` kavşak ise uyarı verir. Kavşak oranı ileride `kavsak` modülüne bırakılır.

---

## 8. Doğrulama planı

- **Birim testleri (`tests/unit/istatistik-risk.test.ts`):** Poisson kuyruk olasılığı (λ = 7,7488, n = 12 → 0,09465; λ küçük/büyük, n = 0). Etkilenim birim dönüşümleri. T → etiket eşlemesi sınırları (tam eşik değerleri). kaza-sonucu → şiddet düzeyi. gun-durumu → gün ışığı eşlemesi. Tarih → ay/gün (yerel saat, `weekdayTR` ile aynı sonuç).
- **Golden testler (`tests/golden/istatistik-risk.test.ts`):** G1 (§4.1 tablosu, 4 ondalık), G2 (SweRoad belge örnekleri: 3,313 / 3,032 / 4,9525 / 14,70), G3 (eksik veri), G4 (kenar durumları). Beklenen değerler `tests/golden/expected-istatistik-risk.json` dosyasında tutulur.
- **Ayar testleri:** k/α değişimi, süreklilik işareti, ağırlık değişimi, EB aç/kapa sonuçları değiştirir. Eski ayar dosyası (alan yok) varsayılanlarla birleşir (`mergeSettings`).
- **Rapor:** `ReportSection` anlık görüntüsü. DOCX çıktısında başlık, tablo ve sınırlama paragrafı bulunur. "kara nokta" kelimesi `kgmKaraNokta ≠ Evet` iken **geçmez** (negatif test).
- **Öneri:** `suggest` hiçbir zaman `ETKEN` döndürmez (özellik testi: rastgele girdilerle).
- **E2E (Playwright, `tests/e2e/istatistik-risk.spec.ts`):** Örnek dosyayla Veri Girişi'ne kesim ve kaza sayıları girilir → modül sayfasında R, R_c ve matris görünür → kart 2.13'te öneri şeridi görünür, "uygula" ile karta yazılır, uygulanmadan yazılmaz → Rapor önizlemede bölüm "1. Kazanın Yeri"nden sonra yer alır → Ayarlar'da k değiştirilip yayınlanınca değer güncellenir.

---

## 9. Açık sorular (ürün sahibine) ve geçici kararlar

Her madde için ürün sahibinin onay mesajındaki **geçici karar** uygulanmıştır; kesin karar verilince ayardan değiştirilebilir.

1. **S1 — Kaza verisinin kaynağı:** Bilirkişi kesim kaza sayılarını pratikte nereden alıyor (EGM/JGK müzekkeresi, KGM bölge yazısı, dosyadaki tutanaklar)? — *Geçici karar:* Sayılar girilmemişse modül yalnız referans beklentiyle çalışır; oran, kritik değer ve Poisson "veri yok" gösterir. Hiçbir değer varsayılmaz (G3).
2. **S2 — Rk:** Sayfa 2'deki Rk'nin etiketi ile formülü uyuşmuyor. — *Geçici karar:* Sayfa 2 Excel'e sadık kalır. Düzeltilmiş oran yalnız modülde verilir (tutarsızlık #6'ya atıfla).
3. **S3 — Bu kaza dahil mi?** — *Geçici karar:* Varsayılan **dahil değil** (geçmiş dönem verisi). `istatistik.risk.buKazaDahil = Evet` ile eklenir; şiddete göre ölümlü, yaralanmalı veya maddi hasarlı sayısına bir eklenir.
4. **S4 — Yol sınıfına göre referans oran.** — *Geçici karar:* Varsayılan tek satır (KGM ağ ortalaması 32,39). Tablo Ayarlar'dan düzenlenir; 3.1 Yolun sınıfı ile eşleşen satır kullanılır.
5. **S5 — Saat dağılımı.** — *Geçici karar:* Tablo boş; arayüzde "kaynak yok" yazar. Yönetici satır ekleyebilir.
6. **S6 — KGM sayım sınıfları:** `siniflar[0..4]` hangi taşıt sınıflarıdır, "HIZ %" ne anlama gelir, sayım hangi yıla ait? — *Açık.* Modül en yüksek V85'i "sınıf n" olarak gösterir.
7. **S7 — Kritik değer formu.** — *Geçici karar:* Süreklilik işareti ayardan seçilir; varsayılan "−" (Stokes & Mutabazi 1996 / SweRoad). k = 1,645 (KGM uygulaması); seçenekler arasında %0,5 → 2,576 da var. Q_c "uyarlama — varsayım" etiketi taşır ve ayrı anahtarla (`qcKullan`) kapatılabilir.
8. **S8 — Rapor yeri.** — *Geçici karar:* `after: 'yer-zaman'`; bölüm GFH'den sonra gelir. Kesim verisi girilmemişse bölüm rapora hiç girmez (`ModuleDefinition.rapordaMi`).
9. **S9 — Yargıtay emsali.** — *Açık.*
10. **S10 — Risk matrisi.** — *Geçici karar:* Matris modül sayfasında Cox (2008) uyarısıyla gösterilir. Rapora girmesi **varsayılan kapalı**; bilirkişi açarsa girer (`istatistik.risk.matrisRapora`).
11. **S11 — EB.** — *Geçici karar:* Varsayılan kapalı. Tekrarlanma süresi T'nin dayanağı ekranda ve raporda açıkça yazılır: EB açıksa N_EB / Y, kesim sayısı varsa gözlenen n / Y, yoksa referans λ.

### Uygulama notları (aşama 2)

- Kod: `src/modules/istatistik-risk/` (`ayar.ts`, `compute.ts` saf hesaplar, `alanlar.ts`, `rapor.ts`, `ui.tsx`, `veri.ts`, `index.tsx`). Ayar editörü: `src/pages/ayarlar/IstatistikRiskEditor.tsx` (Ayarlar › Katsayılar ve Sabitler).
- Ayarlar: `settings.istatistikRisk` (`mergeSettings` → `mergeIrAyar`). Modül `VARSAYILAN_MODULLER`'e eklendi: eski ayarlarda kendiliğinden açılır, yönetici kapattıysa kapalı kalır.
- Referans veri (KGM sayımı 2,9 MB) dinamik yüklenir. Rapor modeli ve öneriler önbellekten okur; önbellek boşsa yalnız elle girilen YOGT kullanılır.
- Öneriler: ST-02 kartlarında durum önerilmez (nedensellik derecesini bilirkişi seçer). v1 kartlarına ayardaki durum (varsayılan "Belirsiz" → İNCELENMELİ) önerilir. Profilde ETKEN'e eşlenen bir değer hiçbir zaman önerilmez.
- Testler: `tests/golden/istatistik-risk.test.ts` (G1–G4), `tests/unit/istatistik-risk.test.ts` (ayar, rapor modeli ve planı, öneri, şablon gidiş-dönüş), `tests/e2e/smoke.spec.ts` › "İstatistik ve Risk Modülü".

## Kaynakça

- KGM / SweRoad (2001). *Black Spot Manual*, Road Improvement and Traffic Safety Project. https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Eng/Traffic/BlackSpotManual.pdf
- KGM Trafik Güvenliği Dairesi (2026). *2025 Yılı Trafik Kazalarına Ait Özet Bilgiler*. https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Trafik/Trafik-kaza-ozetbilgi.pdf
- KGM (2026). *Karayolu Ulaşım İstatistikleri 2025*. https://www.kgm.gov.tr/SiteCollectionDocuments/KGMdocuments/Yayinlar/YayinPdf/KarayoluUlasimIstatistikleri2025.pdf
- TÜİK. *Karayolu Trafik Kaza İstatistikleri* (yıllık bülten; 2023 il verisi uygulamada `il-istatistik-2023.json`).
- AASHTO (2010). *Highway Safety Manual*, 1st ed., Part C Ch. 10 ve Appendix A (taslak kopyalar: https://ftp.granit.unh.edu/submissions/NHDOTOUT/craig/HSM/).
- FHWA. *Roadway Departure Safety: A Manual for Local Rural Road Owners*, Appendix C. https://highways.dot.gov/safety/local-rural/roadway-departure-safety-manual-local-rural-road-owners/appendix-c-crash-rate
- Wisconsin DOT. *Crash rate tables*. https://wisconsindot.gov/dtsdManuals/traffic-ops/manuals-and-standards/safety/crashrates/rates21.pdf
- ISO 39001:2012+A1:2024; ISO 31000:2018; IEC 31010:2019.
- UK MoD ASEMS. *Safety Risk Matrices*. https://www.asems.mod.uk/toolkit/safety-risk-matrices
- Cox, L. A. (2008). What's wrong with risk matrices? *Risk Analysis* 28(2), 497–512. doi:10.1111/j.1539-6924.2008.01030.x
- Elvik, R. (1997). Evaluations of road accident blackspot treatment: a case of the iron law of evaluation studies? *Accident Analysis & Prevention* 29(2). https://www.gwern.net/doc/sociology/1997-elvik.pdf
- 6754 sayılı Bilirkişilik Kanunu m. 3; Bilirkişilik Yönetmeliği; 6100 sayılı HMK m. 266; 5271 sayılı CMK m. 63.
