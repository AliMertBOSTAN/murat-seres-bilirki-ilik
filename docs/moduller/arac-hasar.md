> **Modülde yapılan değişiklikler (26.12.2026).** Aşağıdaki metin araştırma notudur; uygulanan değerler `src/modules/arac-hasar/veri.ts` dosyasındadır. Araştırma tablosunda motosikletin arka tekeri eksikti: %4 payla eklendi, motor-şanzıman 30 → 27, salıncak 6 → 5 yapıldı. Hava yastığına "Açılmış" türü eklendi (ağırlık 1). Otomobil ve minibüste motor satırının adına elektrikli araç bataryası yazıldı. Bütün paylar ve ağırlıklar **tahmindir**.

# Araç hasar şeması: kaynaklı araştırma ve önerilen katsayılar

Tarih: 26.12.2026. İşaretler: **KAYNAKLI** = açılıp okunan kaynakta yazıyor. **ARAMA ÖZETİ** = yalnız arama sonucunun özetinde görüldü, sayfa açılmadı. **TAHMİN** = bu çalışmanın önerisi, hiçbir kaynak bu sayıyı vermiyor.

## 0. Önce bilinmesi gerekenler

1. Parça payları ve şiddet katsayılarının **tamamı TAHMİN**. Araç ailesi başına parça-parça "araç değerinin yüzdesi" veren bir kaynak bulunamadı. Kaynaklar yalnız üst grup oranlarını veriyor (bölüm 4.3).
2. Parça bazlı resmî katsayı listesi vardı: Trafik Sigortası Genel Şartları Ek-1 (RG 4/12/2021-31679). **1/7/2026'da yürürlükten kalktı.** Kıyas ve parça adı kaynağı olarak kullanılabilir, güncel hukuki hesap olarak kullanılamaz.
3. Çıkan yüzde **göreli hasar payıdır**; onarım bedeli / rayiç değer oranı değildir. Paylar 100'e bölüştürüldüğü için işçilik, boya ve yedek parça fiyat farkını yansıtmaz. Bu yüzden **%60 ağır hasar eşiğiyle karşılaştırılmamalı**, raporda "onarım bedeli" diye yazılmamalı.
4. Önerilen rapor ibaresi: "Seçilen parça ve hasar türlerine göre hesaplanan yaklaşık göreli hasar payıdır; eksper onarım bedeli tespiti yerine geçmez."

## 1. Hasar uygulamada nasıl kaydediliyor

### Türkiye
- **Maddi Hasarlı Trafik Kazası Tespit Tutanağı** (KAYNAKLI, [SBM örneği](https://www.sbm.org.tr/upload/sbm/dokumanlar/ktt-ornek.pdf)): 9 no.lu alan "Aracın ilk darbe aldığı yeri bir ok ile gösteriniz". Üstten görünüş üç siluet var: motosiklet, otomobil, kamyon/büyük araç; ön ve arka yazılı. Bölge kodu yok, parça listesi yok.
- **Kolluk incelemesi** (KAYNAKLI, [Trafik kazası yönergesi](https://www.trafik.gov.tr/kurumlar/trafik.gov.tr/03-Mevzuat/Trf_Kaza_Yonerge.pdf)): hasarın "nerelerde olduğu ve boyutu, çökme, kopma, çizilme vb."; lastik diş derinliği, fren, rot, aks, dingil, şaftta "çıkma, kırılma, kopma"; lastikte "kesik, delik veya yarılmalar"; hasarlı kısımların dar ve geniş açıdan fotoğrafı.
- **Eksper raporu** (KAYNAKLI, [SEDDK Genelgesi 2026/11](https://www.alomaliye.com/wp-content/uploads/2026/05/seddk-genelge-2026-11.pdf), yürürlük 1/7/2026, 2011/16'yı kaldırdı): parça tablosunda kod, marka, ad, orijinal / eşdeğer / yeniden kullanılabilir; işlem olarak **değişim, onarım, mobil onarım**. Değer kaybı tablosunda **onarım+boya, değişim+boya, boya, değişim, boyasız onarım, eski hasar**. Karar: onarım / ağır hasar / tam hasar; "Onarım Tutarı/Rayiç Bedel (%)" ve "Hasar Gören Güvenlik Parçaları" alanları var. Şablon parça adlarını hazır listelemiyor.
- **Oto ekspertiz merkezi örneği**: durumlar orijinal, boyalı, lokal boyalı, değişmiş, sök-tak, işlemli, göçük, çizik, çatlak, yırtık, deforme, taş izi. Parçalar: ön panel, kaput, panjur, tampon, çamurluk, iç direk, kule, podye sacı, şasi, marşpiyel, frangart (üst direk), arka iç panel, arka havuz, tavan sacı.

### Uluslararası
- **MMUCC V19** (KAYNAKLI, [NHTSA, 5. baskı](https://crashstats.nhtsa.dot.gov/Api/Public/ViewPublication/812433)): ilk temas noktası ve hasarlı bölgeler 01-12 saat yönü, 13 üst, 14 alt. Hasar derecesi: yok, hafif, işlevsel, hareketi engelleyen; derece onarım maliyetini değil çalışabilirliği ölçer. Ek H'de otomobil, motosiklet, römorklu araç, minibüs/otobüs biçimli araç ve çekici-römork için saat şemaları var. 12 ön, 3 sağ, 6 arka, 9 sol.
- **CDC, SAE J224** (KAYNAKLI, [SAE özeti](https://saemobilus.sae.org/content/j224_202205), [Washington Üniversitesi](https://depts.washington.edu/vehfire/collision/collision3.html)): yedi karakter; ilk iki hane kuvvetin saat yönü; sonrası bölge (F ön, U alt gibi), özgül yatay ve düşey alan, dağılım türü, ezilme derecesi. Ağır taşıtta karşılığı [SAE J1301](https://doi.org/10.4271/J1301_200308). Tam bölge tabloları ücretli standartta, **okunamadı**.
- **TAD** (KAYNAKLI, [Kuzey Carolina DMV-349 sözlüğü, V37](https://www.sog.unc.edu/sites/default/files/course_materials/VIII-Vuotto-DMV%20349%20Crash%20Report%20Dictionary.pdf)): FC, FD, FL, FR, BC, BD, BL, BR, LP, RP, LFQ, RFQ, LBQ, RBQ, LD, RD, sol/sağ+üst (devrilme), TOP, UND; şiddet 0 (yok) - 7 (en ağır).

Öneri: tıklanan parçalardan ayrı, tek bir "ilk darbe saat yönü (1-12)" alanı. Tutanaktaki okla ve MMUCC ile uyumludur.

## 2. Parça listeleri ve paylar

Pay sütunu **TAHMİN**, her aile 100. "Ek-1 (2021) kodu" sütunu parçanın mülga resmî listedeki en yakın karşılığıdır (KAYNAKLI, eşleme bize ait). Kodu olmayan satırların adları genel servis kullanımıdır; dorse, iş makinesi, bisiklet ve e-scooter için tek bir Türkçe eksper listesi bulunamadı, alan uzmanı onayı gerekir. "Şemada görünmez (liste)" olanlar resim üstünde değil, yanında seçilmelidir.

Otomobil 36, kamyonet ve otobüs 33 parça: istenen 20-32 aralığını biraz aşar, çünkü sağ/sol ayrı tutuldu. Otomobilde A/B direkleri ile marşpiyel bir satırda birleşik; 2025/12 kritik listesinde yalnız orta direk ve taban ile birlikte marşpiyel var, **A direği yok**.

### Binek otomobil (`binek-otomobil`): 36 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-tampon | Ön tampon ve panjur | ön, sağ yan, sol yan, üst | plastik | 1.8 | - | - |
| motor-kaputu | Motor kaputu | ön, üst | sac | 1.6 | A.10 | - |
| on-cam | Ön cam | ön, üst | cam | 1.2 | - | - |
| tavan-saci | Tavan sacı | üst | sac | 2.4 | A.1 | evet |
| arka-cam | Arka cam | arka, üst | cam | 0.7 | - | - |
| bagaj-kapagi | Bagaj kapağı | arka, üst | sac | 1.5 | A.21 | - |
| arka-tampon | Arka tampon | arka, sağ yan, sol yan, üst | plastik | 1.4 | - | - |
| sag-far | Sağ far | ön, sağ yan | lamba | 1.2 | - | - |
| sol-far | Sol far | ön, sol yan | lamba | 1.2 | - | - |
| sag-on-camurluk | Sağ ön çamurluk | sağ yan, ön, üst | sac | 0.8 | A.3 | - |
| sol-on-camurluk | Sol ön çamurluk | sol yan, ön, üst | sac | 0.8 | A.4 | - |
| sag-on-kapi | Sağ ön kapı | sağ yan | sac | 1.5 | A.11 | - |
| sol-on-kapi | Sol ön kapı | sol yan | sac | 1.5 | A.12 | - |
| sag-arka-kapi | Sağ arka kapı | sağ yan | sac | 1.4 | A.13 | - |
| sol-arka-kapi | Sol arka kapı | sol yan | sac | 1.4 | A.14 | - |
| sag-yan-camlar | Sağ yan camlar | sağ yan | cam | 0.5 | - | - |
| sol-yan-camlar | Sol yan camlar | sol yan | cam | 0.5 | - | - |
| sag-direk-marspiyel | Sağ direkler (A/B) ve marşpiyel | sağ yan | yapisal | 1.8 | A.15-A.20 | evet |
| sol-direk-marspiyel | Sol direkler (A/B) ve marşpiyel | sol yan | yapisal | 1.8 | A.15-A.20 | evet |
| sag-arka-camurluk | Sağ arka çamurluk | sağ yan, arka, üst | sac | 1.4 | A.23 | - |
| sol-arka-camurluk | Sol arka çamurluk | sol yan, arka, üst | sac | 1.4 | A.24 | - |
| sag-dis-ayna | Sağ dış dikiz aynası | sağ yan, ön, üst | plastik | 0.4 | - | - |
| sol-dis-ayna | Sol dış dikiz aynası | sol yan, ön, üst | plastik | 0.4 | - | - |
| sag-stop-lambasi | Sağ stop lambası | arka, sağ yan | lamba | 0.5 | - | - |
| sol-stop-lambasi | Sol stop lambası | arka, sol yan | lamba | 0.5 | - | - |
| sag-on-teker | Sağ ön teker (jant-lastik) | sağ yan, ön | lastik-jant | 0.8 | - | - |
| sol-on-teker | Sol ön teker (jant-lastik) | sol yan, ön | lastik-jant | 0.8 | - | - |
| sag-arka-teker | Sağ arka teker (jant-lastik) | sağ yan, arka | lastik-jant | 0.8 | - | - |
| sol-arka-teker | Sol arka teker (jant-lastik) | sol yan, arka | lastik-jant | 0.8 | - | - |
| on-panel-sogutma | Ön panel, radyatör ve soğutma grubu | ön | mekanik | 2.4 | A.2 | - |
| on-sasi-podye | Ön şasi kolları, podye ve göğüs sacı | şemada görünmez (liste) | yapisal | 3.6 | A.5-A.9 | evet |
| arka-sasi-havuz | Arka şasi kolları, arka panel ve bagaj havuzu | arka | yapisal | 2.8 | A.22/A.25-A.27 | evet |
| takim-aks | Ön/arka takım, travers, dingil ve akslar | şemada görünmez (liste) | mekanik | 8 | A.28 | - |
| motor-sanziman | Motor ve şanzıman | üst | mekanik | 28 | - | - |
| hava-yastigi-emniyet | Hava yastıkları ve emniyet kemerleri | şemada görünmez (liste) | mekanik | 4 | A.29-A.32 | evet |
| ic-donanim-elektrik | İç döşeme, göğüslük ve elektrik-elektronik tesisat | şemada görünmez (liste) | mekanik | 18.4 | - | evet |

### Minibüs / panelvan (`minibus-panelvan`): 32 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-tampon | Ön tampon ve panjur | ön, sağ yan, sol yan, üst | plastik | 1.8 | - | - |
| motor-kaputu | Motor kaputu | ön, üst | sac | 1.4 | B.1 | - |
| on-cam | Ön cam | ön, üst | cam | 1.2 | - | - |
| tavan-saci | Tavan sacı | üst | sac | 3.2 | B.12 | evet |
| arka-kapi | Arka kapılar / bagaj kapağı | arka | sac | 2.4 | - | - |
| arka-tampon | Arka tampon | arka, sağ yan, sol yan | plastik | 1 | - | - |
| sag-far | Sağ far | ön, sağ yan | lamba | 1 | - | - |
| sol-far | Sol far | ön, sol yan | lamba | 1 | - | - |
| sag-on-camurluk | Sağ ön çamurluk | sağ yan, ön | sac | 0.8 | B.10 | - |
| sol-on-camurluk | Sol ön çamurluk | sol yan, ön | sac | 0.8 | B.10 | - |
| sag-on-kapi | Sağ ön kapı | sağ yan | sac | 1.6 | B.7 | - |
| sol-on-kapi | Sol ön kapı | sol yan | sac | 1.6 | B.7 | - |
| sag-surgulu-kapi | Sağ sürgülü yan kapı | sağ yan | sac | 2 | B.8 | - |
| sag-yan-panel | Sağ yan panel ve arka çamurluk | sağ yan, arka | sac | 2.6 | B.5 | - |
| sol-yan-panel | Sol yan panel ve arka çamurluk | sol yan, arka | sac | 2.6 | B.6 | - |
| sag-yan-camlar | Sağ yan camlar | sağ yan | cam | 0.9 | - | - |
| sol-yan-camlar | Sol yan camlar | sol yan | cam | 0.9 | - | - |
| sag-direk-marspiyel | Sağ direkler ve marşpiyel | sağ yan | yapisal | 1.6 | B.15 | evet |
| sol-direk-marspiyel | Sol direkler ve marşpiyel | sol yan | yapisal | 1.6 | B.15 | evet |
| sag-dis-ayna | Sağ dış dikiz aynası | sağ yan, ön, üst | plastik | 0.4 | - | - |
| sol-dis-ayna | Sol dış dikiz aynası | sol yan, ön, üst | plastik | 0.4 | - | - |
| sag-on-teker | Sağ ön teker (jant-lastik) | sağ yan, ön | lastik-jant | 0.7 | - | - |
| sol-on-teker | Sol ön teker (jant-lastik) | sol yan, ön | lastik-jant | 0.7 | - | - |
| sag-arka-teker | Sağ arka teker (jant-lastik) | sağ yan, arka | lastik-jant | 0.7 | - | - |
| sol-arka-teker | Sol arka teker (jant-lastik) | sol yan, arka | lastik-jant | 0.7 | - | - |
| stop-lambalari | Stop lambaları | arka | lamba | 0.6 | - | - |
| sasi-taban | Ana şasi, göğüs ve taban sacı | şemada görünmez (liste) | yapisal | 9 | B.3/B.4/B.11 | evet |
| sogutma-on-panel | Ön panel, radyatör ve soğutma grubu | ön | mekanik | 2.2 | - | - |
| takim-aks | Ön/arka takım, dingil ve akslar | şemada görünmez (liste) | mekanik | 8 | - | - |
| motor-sanziman | Motor ve şanzıman | üst | mekanik | 28 | - | - |
| hava-yastigi-emniyet | Hava yastıkları ve emniyet kemerleri | şemada görünmez (liste) | mekanik | 2.6 | - | evet |
| ic-donanim-elektrik | Koltuklar, iç donanım ve elektrik tesisatı | şemada görünmez (liste) | mekanik | 16 | - | evet |

### Kamyonet (pickup) (`kamyonet-pickup`): 33 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-tampon | Ön tampon ve panjur | ön, sağ yan, sol yan, üst | plastik | 1.8 | - | - |
| motor-kaputu | Motor kaputu | ön, üst | sac | 1.6 | C.2 | - |
| on-cam | Ön cam | ön, üst | cam | 1.1 | - | - |
| kabin-tavan | Kabin tavan sacı | üst | sac | 2 | C.6 | evet |
| kabin-sirt | Kabin sırt sacı ve arka camı | arka, üst | sac | 1.4 | C.11 | - |
| arka-kasa-kapagi | Kasa arka kapağı | arka, üst | sac | 1.4 | - | - |
| arka-tampon | Arka tampon | arka, sağ yan, sol yan | sac | 1 | - | - |
| kasa-taban | Kasa tabanı ve ön duvarı | üst | sac | 2.4 | - | - |
| sag-far | Sağ far | ön, sağ yan | lamba | 1.2 | - | - |
| sol-far | Sol far | ön, sol yan | lamba | 1.2 | - | - |
| sag-on-camurluk | Sağ ön çamurluk | sağ yan, ön, üst | sac | 0.8 | - | - |
| sol-on-camurluk | Sol ön çamurluk | sol yan, ön, üst | sac | 0.8 | - | - |
| sag-on-kapi | Sağ ön kapı (camı dahil) | sağ yan | sac | 1.7 | C.9 | - |
| sol-on-kapi | Sol ön kapı (camı dahil) | sol yan | sac | 1.7 | C.10 | - |
| sag-arka-kapi | Sağ arka kapı (camı dahil, çift kabin) | sağ yan | sac | 1.5 | - | - |
| sol-arka-kapi | Sol arka kapı (camı dahil, çift kabin) | sol yan | sac | 1.5 | - | - |
| sag-direk-marspiyel | Sağ direkler ve marşpiyel | sağ yan | yapisal | 1.4 | C.5 | evet |
| sol-direk-marspiyel | Sol direkler ve marşpiyel | sol yan | yapisal | 1.4 | C.4 | evet |
| sag-kasa-yan-panel | Sağ kasa yan paneli ve arka çamurluk | sağ yan, arka, üst | sac | 1.7 | C.7 | - |
| sol-kasa-yan-panel | Sol kasa yan paneli ve arka çamurluk | sol yan, arka, üst | sac | 1.7 | C.8 | - |
| sag-dis-ayna | Sağ dış dikiz aynası | sağ yan, ön, üst | plastik | 0.4 | - | - |
| sol-dis-ayna | Sol dış dikiz aynası | sol yan, ön, üst | plastik | 0.4 | - | - |
| sag-on-teker | Sağ ön teker (jant-lastik) | sağ yan, ön | lastik-jant | 0.9 | - | - |
| sol-on-teker | Sol ön teker (jant-lastik) | sol yan, ön | lastik-jant | 0.9 | - | - |
| sag-arka-teker | Sağ arka teker (jant-lastik) | sağ yan, arka | lastik-jant | 0.9 | - | - |
| sol-arka-teker | Sol arka teker (jant-lastik) | sol yan, arka | lastik-jant | 0.9 | - | - |
| stop-lambalari | Stop lambaları | arka | lamba | 0.7 | - | - |
| sasi | Merdiven tipi ana şasi | şemada görünmez (liste) | yapisal | 7 | C.1 | evet |
| gogus-on-panel | Göğüs sacı, ön panel ve soğutma grubu | ön | mekanik | 2.6 | C.3 | evet |
| takim-aks | Ön/arka takım, dingil, diferansiyel ve akslar | şemada görünmez (liste) | mekanik | 11 | - | - |
| motor-sanziman | Motor ve şanzıman | üst | mekanik | 29 | - | - |
| hava-yastigi-emniyet | Hava yastıkları ve emniyet kemerleri | şemada görünmez (liste) | mekanik | 3 | - | evet |
| ic-donanim-elektrik | İç donanım ve elektrik-elektronik tesisat | şemada görünmez (liste) | mekanik | 13 | - | evet |

### Otobüs / midibüs (`otobus-midibus`): 33 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-tampon | Ön tampon | ön, sağ yan, sol yan | plastik | 1.2 | - | - |
| on-panel | Ön panel / ön kapak | ön | plastik | 1.4 | B.4 | - |
| on-cam | Ön cam | ön | cam | 1.4 | - | - |
| sag-far | Sağ far | ön, sağ yan | lamba | 0.5 | - | - |
| sol-far | Sol far | ön, sol yan | lamba | 0.5 | - | - |
| sag-dis-ayna | Sağ dış dikiz aynası | ön, sağ yan | plastik | 0.4 | - | - |
| sol-dis-ayna | Sol dış dikiz aynası | ön, sol yan | plastik | 0.4 | - | - |
| on-yolcu-kapisi | Ön yolcu kapısı (sağ) | sağ yan | sac | 1.2 | B.7 | - |
| orta-arka-yolcu-kapisi | Orta/arka yolcu kapısı (sağ) | sağ yan | sac | 1.2 | B.8 | - |
| surucu-cami | Sürücü camı / sürücü kapısı (sol) | sol yan | cam | 0.5 | - | - |
| sag-yan-panel | Sağ yan panel sacı | sağ yan | sac | 2.4 | B.5 | - |
| sol-yan-panel | Sol yan panel sacı | sol yan | sac | 2.4 | B.6 | - |
| sag-yan-camlar | Sağ yan camlar | sağ yan | cam | 1.6 | - | - |
| sol-yan-camlar | Sol yan camlar | sol yan | cam | 1.6 | - | - |
| sag-bagaj-kapaklari | Sağ bagaj / yan servis kapakları | sağ yan | sac | 0.9 | B.2 | - |
| sol-bagaj-kapaklari | Sol bagaj / yan servis kapakları | sol yan | sac | 0.9 | B.2 | - |
| sag-yan-iskelet | Sağ yan iskelet ve direkler | sağ yan | yapisal | 2.6 | B.15 | evet |
| sol-yan-iskelet | Sol yan iskelet ve direkler | sol yan | yapisal | 2.6 | B.15 | evet |
| tavan | Tavan sacı ve havalandırma kapakları | üst | sac | 3 | B.12 | evet |
| klima-unitesi | Tavan klima ünitesi | üst | mekanik | 3 | - | - |
| on-iskelet | Ön iskelet | ön | yapisal | 2.4 | B.13 | evet |
| arka-iskelet-panel | Arka iskelet ve arka panel (sırt sacı) | arka | yapisal | 2.6 | B.9/B.14 | evet |
| arka-cam | Arka cam | arka | cam | 0.6 | - | - |
| motor-kapagi | Arka motor kapağı | arka | sac | 0.8 | B.1 | - |
| arka-tampon-stop | Arka tampon ve stop lambaları | arka, sağ yan, sol yan | plastik | 1.1 | - | - |
| sag-on-teker | Sağ ön teker (jant-lastik) | sağ yan, ön | lastik-jant | 0.6 | - | - |
| sol-on-teker | Sol ön teker (jant-lastik) | sol yan, ön | lastik-jant | 0.6 | - | - |
| sag-arka-teker | Sağ arka tekerler (çift, jant-lastik) | sağ yan, arka | lastik-jant | 1 | - | - |
| sol-arka-teker | Sol arka tekerler (çift, jant-lastik) | sol yan, arka | lastik-jant | 1 | - | - |
| ana-sasi | Ana şasi ve taban | şemada görünmez (liste) | yapisal | 8 | B.3/B.11 | evet |
| aks-suspansiyon | Ön/arka dingil, direksiyon, süspansiyon ve fren | şemada görünmez (liste) | mekanik | 12 | - | - |
| motor-sanziman | Motor, şanzıman ve soğutma grubu | arka | mekanik | 30 | - | - |
| yolcu-koltuk-ic-elektrik | Koltuklar, iç donanım, göstergelik ve elektrik tesisatı | şemada görünmez (liste) | mekanik | 9.6 | - | evet |

### Kamyon (`kamyon`): 32 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-tampon | Ön tampon | ön, sağ yan, sol yan | plastik | 1.2 | - | - |
| on-panjur-kaput | Ön panjur / ön kaput | ön | plastik | 0.8 | C.2 | - |
| on-cam | Ön cam | ön | cam | 0.9 | - | - |
| kabin | Kabin gövdesi (iskelet, göğüs, direkler, sırt) | ön, sağ yan, sol yan, üst | yapisal | 8 | C.3-C.5/C.11-C.13 | evet |
| kabin-tavan-ruzgarlik | Kabin tavanı ve rüzgârlık (spoyler) | ön, üst, sağ yan, sol yan | plastik | 1 | C.6 | evet |
| sag-far | Sağ far | ön, sağ yan | lamba | 0.6 | - | - |
| sol-far | Sol far | ön, sol yan | lamba | 0.6 | - | - |
| sag-kapi | Sağ kabin kapısı (camı dahil) | sağ yan | sac | 1.1 | C.9 | - |
| sol-kapi | Sol kabin kapısı (camı dahil) | sol yan | sac | 1.1 | C.10 | - |
| sag-basamak-camurluk | Sağ basamak ve ön çamurluk | sağ yan, ön | plastik | 0.6 | - | - |
| sol-basamak-camurluk | Sol basamak ve ön çamurluk | sol yan, ön | plastik | 0.6 | - | - |
| sag-dis-ayna | Sağ dış dikiz aynası grubu | ön, sağ yan | plastik | 0.4 | - | - |
| sol-dis-ayna | Sol dış dikiz aynası grubu | ön, sol yan | plastik | 0.4 | - | - |
| sag-kasa-yan | Sağ kasa / damper yan kapağı | sağ yan | sac | 1.7 | C.7 | - |
| sol-kasa-yan | Sol kasa / damper yan kapağı | sol yan | sac | 1.7 | C.8 | - |
| kasa-taban-on-duvar | Kasa tabanı, ön duvarı ve damper mekanizması | üst | sac | 5.4 | - | - |
| arka-kapak | Kasa arka kapağı | arka | sac | 1.2 | - | - |
| arka-tampon-koruma | Arka koruma tamponu ve stop lambaları | arka | sac | 0.8 | - | - |
| sag-yan-koruma | Sağ yan koruma bariyeri | sağ yan | sac | 0.3 | - | - |
| sol-yan-koruma | Sol yan koruma bariyeri | sol yan | sac | 0.3 | - | - |
| yakit-deposu | Yakıt ve AdBlue (üre) deposu | sağ yan, sol yan | mekanik | 2 | - | - |
| sag-on-teker | Sağ ön teker (jant-lastik) | sağ yan, ön | lastik-jant | 0.8 | - | - |
| sol-on-teker | Sol ön teker (jant-lastik) | sol yan, ön | lastik-jant | 0.8 | - | - |
| sag-arka-teker | Sağ arka tekerler (çift, jant-lastik) | sağ yan, arka | lastik-jant | 1.6 | - | - |
| sol-arka-teker | Sol arka tekerler (çift, jant-lastik) | sol yan, arka | lastik-jant | 1.6 | - | - |
| ana-sasi | Ana şasi ve traversler | şemada görünmez (liste) | yapisal | 6 | C.1 | evet |
| on-dingil-direksiyon | Ön dingil, direksiyon ve süspansiyon | şemada görünmez (liste) | mekanik | 5 | - | - |
| arka-aks-diferansiyel | Arka aks, diferansiyel, şaft ve süspansiyon | şemada görünmez (liste) | mekanik | 7.5 | - | - |
| motor-sogutma | Motor ve soğutma grubu | şemada görünmez (liste) | mekanik | 25 | - | - |
| sanziman | Şanzıman ve kavrama | şemada görünmez (liste) | mekanik | 9 | - | - |
| egzoz-emisyon | Egzoz ve emisyon sistemi | sağ yan, sol yan | mekanik | 4 | - | - |
| elektrik-hava-fren | Elektrik tesisatı, hava ve fren sistemi, iç donanım | şemada görünmez (liste) | mekanik | 8 | - | evet |

### Çekici (`cekici`): 29 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-tampon | Ön tampon | ön, sağ yan, sol yan | plastik | 1.4 | - | - |
| on-panjur-kaput | Ön panjur / ön kaput | ön | plastik | 0.9 | C.2 | - |
| on-cam | Ön cam | ön | cam | 0.9 | - | - |
| kabin | Kabin gövdesi (iskelet, göğüs, direkler, sırt) | ön, sağ yan, sol yan, üst, arka | yapisal | 9 | C.3-C.5/C.11-C.13 | evet |
| kabin-tavan-ruzgarlik | Kabin tavanı ve rüzgârlık (spoyler) | ön, üst, sağ yan, sol yan | plastik | 1.3 | C.6 | evet |
| sag-far | Sağ far | ön, sağ yan | lamba | 0.7 | - | - |
| sol-far | Sol far | ön, sol yan | lamba | 0.7 | - | - |
| sag-kapi | Sağ kabin kapısı (camı dahil) | sağ yan | sac | 1.2 | C.9 | - |
| sol-kapi | Sol kabin kapısı (camı dahil) | sol yan | sac | 1.2 | C.10 | - |
| sag-basamak-camurluk | Sağ basamak ve ön çamurluk | sağ yan, ön | plastik | 0.7 | - | - |
| sol-basamak-camurluk | Sol basamak ve ön çamurluk | sol yan, ön | plastik | 0.7 | - | - |
| sag-dis-ayna | Sağ dış dikiz aynası grubu | ön, sağ yan | plastik | 0.4 | - | - |
| sol-dis-ayna | Sol dış dikiz aynası grubu | ön, sol yan | plastik | 0.4 | - | - |
| sag-yan-etek | Sağ yan etek / yan rüzgârlık | sağ yan | plastik | 0.6 | - | - |
| sol-yan-etek | Sol yan etek / yan rüzgârlık | sol yan | plastik | 0.6 | - | - |
| besinci-teker | Beşinci teker (çeki tablası) | üst, arka | mekanik | 1.2 | - | - |
| arka-camurluk-stop | Arka çamurluklar ve stop lambaları | arka, sağ yan, sol yan, üst | plastik | 0.6 | - | - |
| yakit-deposu | Yakıt ve AdBlue (üre) deposu | sağ yan, sol yan | mekanik | 3 | - | - |
| sag-on-teker | Sağ ön teker (jant-lastik) | sağ yan, ön | lastik-jant | 0.7 | - | - |
| sol-on-teker | Sol ön teker (jant-lastik) | sol yan, ön | lastik-jant | 0.7 | - | - |
| sag-arka-teker | Sağ arka tekerler (çift, jant-lastik) | sağ yan, arka | lastik-jant | 1.2 | - | - |
| sol-arka-teker | Sol arka tekerler (çift, jant-lastik) | sol yan, arka | lastik-jant | 1.2 | - | - |
| ana-sasi | Ana şasi ve traversler | üst | yapisal | 5 | C.1 | evet |
| on-dingil-direksiyon | Ön dingil, direksiyon ve süspansiyon | şemada görünmez (liste) | mekanik | 4 | - | - |
| arka-aks-diferansiyel | Arka aks, diferansiyel, şaft ve süspansiyon | şemada görünmez (liste) | mekanik | 6.7 | - | - |
| motor-sogutma | Motor ve soğutma grubu | şemada görünmez (liste) | mekanik | 31 | - | - |
| sanziman | Şanzıman ve kavrama | şemada görünmez (liste) | mekanik | 11 | - | - |
| egzoz-emisyon | Egzoz ve emisyon sistemi | sağ yan, sol yan | mekanik | 5 | - | - |
| elektrik-hava-fren | Elektrik tesisatı, hava ve fren sistemi, iç donanım | şemada görünmez (liste) | mekanik | 8 | - | evet |

### Römork / yarı römork (dorse) (`romork-yari-romork`): 24 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-duvar | Ön duvar | ön, sağ yan, sol yan | sac | 5 | - | - |
| sag-yan-panel-on | Sağ yan panel / kapak / perde - ön bölüm | sağ yan | sac | 3.5 | E.3 | - |
| sol-yan-panel-on | Sol yan panel / kapak / perde - ön bölüm | sol yan | sac | 3.5 | E.4 | - |
| sag-yan-panel-arka | Sağ yan panel / kapak / perde - arka bölüm | sağ yan | sac | 3.5 | E.3 | - |
| sol-yan-panel-arka | Sol yan panel / kapak / perde - arka bölüm | sol yan | sac | 3.5 | E.4 | - |
| tavan-branda | Tavan / branda ve tavan iskeleti | üst | sac | 6 | E.1 | - |
| sag-arka-kapi | Sağ arka kapı / arka kapak | arka | sac | 2.5 | E.6 | - |
| sol-arka-kapi | Sol arka kapı / arka kapak | arka | sac | 2.5 | E.5 | - |
| arka-tampon-koruma | Arka koruma tamponu | arka, sağ yan, sol yan | sac | 1.5 | - | - |
| sag-stop-lambasi | Sağ stop lambası | arka | lamba | 0.7 | - | - |
| sol-stop-lambasi | Sol stop lambası | arka | lamba | 0.7 | - | - |
| isaret-lambalari-reflektor | Yan/park işaret lambaları ve reflektif şerit | sağ yan, sol yan | lamba | 0.6 | - | - |
| sag-yan-koruma | Sağ yan koruma bariyeri | sağ yan | sac | 1 | - | - |
| sol-yan-koruma | Sol yan koruma bariyeri | sol yan | sac | 1 | - | - |
| taban | Taban ve taban traversleri | üst | sac | 9 | - | - |
| ana-sasi | Ana şasi | şemada görünmez (liste) | yapisal | 21 | E.2 | evet |
| kingpin-ceki | Kingpin / çeki oku ve bağlantı tablası | ön | yapisal | 3 | - | - |
| mekanik-ayak | Mekanik ayaklar (destek ayağı) | sağ yan, sol yan, ön | mekanik | 2.5 | - | - |
| dingil-suspansiyon | Dingiller, süspansiyon ve fren | sağ yan, sol yan | mekanik | 19 | - | - |
| sag-teker-grubu | Sağ tekerler (jant-lastik) | sağ yan, arka | lastik-jant | 4 | - | - |
| sol-teker-grubu | Sol tekerler (jant-lastik) | sol yan, arka | lastik-jant | 4 | - | - |
| sag-camurluk | Sağ çamurluklar | sağ yan | plastik | 0.4 | - | - |
| sol-camurluk | Sol çamurluklar | sol yan | plastik | 0.4 | - | - |
| elektrik-hava-ebs | Elektrik, hava ve EBS tesisatı | ön, şemada görünmez (liste) | mekanik | 1.2 | - | - |

### Motosiklet / moped (`motosiklet-moped`): 17 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| on-teker | Ön teker (jant-lastik) | ön, sağ yan, sol yan | lastik-jant | 4 | - | - |
| on-camurluk | Ön çamurluk | ön, sağ yan, sol yan | plastik | 1.5 | - | - |
| on-furs | Ön çatal (furş / ön amortisörler) | ön, sağ yan, sol yan | yapisal | 7 | - | - |
| kafa-demiri-gidon | Gidon ve kafa demiri | ön, üst, sağ yan, sol yan | yapisal | 4 | F.2/F.3 | - |
| kumanda-kollari-gosterge | Manetler, kumandalar ve gösterge paneli | üst, ön | mekanik | 5 | - | - |
| far-on-grenaj | Far ve ön grenaj / siperlik | ön, sağ yan, sol yan | lamba | 6 | - | - |
| sag-ayna-sinyal | Sağ ayna ve sinyal | ön, sağ yan, arka | plastik | 1 | - | - |
| sol-ayna-sinyal | Sol ayna ve sinyal | ön, sol yan, arka | plastik | 1 | - | - |
| sag-yan-grenaj | Sağ yan grenaj | sağ yan | plastik | 3 | - | - |
| sol-yan-grenaj | Sol yan grenaj | sol yan | plastik | 3 | - | - |
| yakit-deposu | Yakıt deposu | üst, sağ yan, sol yan | sac | 5 | F.1 | - |
| sele-kuyruk-stop | Sele, kuyruk grubu ve stop lambası | üst, arka, sağ yan, sol yan | plastik | 5 | - | - |
| sasi | Şasi (kadro) | sağ yan, sol yan | yapisal | 13 | F.4 | evet |
| motor-sanziman | Motor, karter ve şanzıman / varyatör | sağ yan, sol yan | mekanik | 30 | - | - |
| egzoz | Egzoz | sağ yan, arka | mekanik | 4 | - | - |
| ayak-ayakliklar | Ayaklıklar, pedallar ve sehpa | sağ yan, sol yan | mekanik | 1.5 | - | - |
| salincak-arka-amortisor | Salıncak (maşa) ve arka amortisör | sağ yan, sol yan, arka | yapisal | 6 | - | - |

### Bisiklet (`bisiklet`): 11 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| kadro | Kadro | sağ yan, sol yan | yapisal | 26 | - | - |
| on-catal | Ön çatal (maşa) | ön, sağ yan, sol yan | yapisal | 9 | - | - |
| gidon-bogaz | Gidon, gidon boğazı ve furş takımı | ön, üst | yapisal | 5 | - | - |
| fren-vites-kollari | Fren ve vites kolları, kablolar | ön, üst | mekanik | 6 | - | - |
| on-teker | Ön teker (jant, lastik, göbek) | ön, sağ yan, sol yan | lastik-jant | 12 | - | - |
| arka-teker | Arka teker (jant, lastik, göbek) | arka, sağ yan, sol yan | lastik-jant | 15 | - | - |
| frenler | Fren takımları | sağ yan, sol yan, ön, arka | mekanik | 5 | - | - |
| aynakol-pedal | Aynakol, orta göbek ve pedallar | sağ yan, sol yan | mekanik | 7 | - | - |
| zincir-vites | Zincir, ruble ve vites aktarıcıları | sağ yan, arka | mekanik | 8 | - | - |
| sele | Sele ve sele borusu | üst, sağ yan, sol yan | plastik | 4 | - | - |
| aydinlatma-camurluk | Far, stop, reflektör ve çamurluklar | ön, arka, sağ yan, sol yan | lamba | 3 | - | - |

### E-scooter (elektrikli skuter) (`e-scooter`): 12 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| gidon-direk | Gidon ve gidon direği | ön, sağ yan, sol yan | yapisal | 8 | - | - |
| katlama-mekanizmasi | Katlama mekanizması | sağ yan, sol yan | yapisal | 5 | - | - |
| gosterge-kumanda | Gösterge, gaz ve fren kolu | üst, ön | mekanik | 7 | - | - |
| on-catal | Ön çatal ve ön süspansiyon | ön, sağ yan, sol yan | yapisal | 5 | - | - |
| on-teker | Ön teker | ön, sağ yan, sol yan | lastik-jant | 4 | - | - |
| arka-teker | Arka teker | arka, sağ yan, sol yan | lastik-jant | 4 | - | - |
| ayak-platformu | Ayak platformu (şasi) | üst, sağ yan, sol yan | yapisal | 14 | - | - |
| batarya | Batarya | şemada görünmez (liste) | mekanik | 30 | - | evet |
| motor | Göbek motoru | sağ yan, sol yan | mekanik | 9 | - | - |
| kontrol-unitesi | Kontrol ünitesi ve kablo tesisatı | şemada görünmez (liste) | mekanik | 8 | - | - |
| far-stop | Far, stop ve reflektörler | ön, arka | lamba | 3 | - | - |
| camurluklar | Ön ve arka çamurluk | ön, arka, sağ yan, sol yan | plastik | 3 | - | - |

### Traktör / tarım aracı (`traktor-tarim`): 26 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| motor-kaputu | Motor kaputu ve ön panjur | ön, üst, sağ yan, sol yan | sac | 3 | D.2/D.3 | - |
| farlar | Farlar ve çalışma lambaları | ön, arka | lamba | 1.2 | - | - |
| on-agirlik-tampon | Ön ağırlık / ön taşıyıcı | ön, sağ yan, sol yan | yapisal | 1.5 | - | - |
| kabin | Kabin / devrilmeye karşı koruma çerçevesi (ROPS) | ön, arka, sağ yan, sol yan, üst | yapisal | 9 | D.1 | - |
| on-cam | Kabin ön camı | ön | cam | 0.8 | - | - |
| arka-cam | Kabin arka camı | arka | cam | 0.6 | - | - |
| sag-kapi-cam | Sağ kabin kapısı ve camı | sağ yan | cam | 1 | - | - |
| sol-kapi-cam | Sol kabin kapısı ve camı | sol yan | cam | 1 | - | - |
| sag-on-camurluk | Sağ ön çamurluk | sağ yan, ön | plastik | 0.5 | - | - |
| sol-on-camurluk | Sol ön çamurluk | sol yan, ön | plastik | 0.5 | - | - |
| sag-arka-camurluk | Sağ arka çamurluk | sağ yan, arka, üst | sac | 1 | D.4 | - |
| sol-arka-camurluk | Sol arka çamurluk | sol yan, arka, üst | sac | 1 | D.5 | - |
| sag-ayna-sinyal | Sağ ayna, sinyal ve stop lambası | sağ yan, ön, arka | lamba | 0.4 | - | - |
| sol-ayna-sinyal | Sol ayna, sinyal ve stop lambası | sol yan, ön, arka | lamba | 0.4 | - | - |
| sag-basamak-yakit | Sağ basamak / yakıt deposu bölgesi | sağ yan | plastik | 0.8 | - | - |
| sol-basamak-yakit | Sol basamak / yakıt deposu bölgesi | sol yan | plastik | 0.8 | - | - |
| sag-on-teker | Sağ ön teker (jant-lastik) | sağ yan, ön | lastik-jant | 1.7 | - | - |
| sol-on-teker | Sol ön teker (jant-lastik) | sol yan, ön | lastik-jant | 1.7 | - | - |
| sag-arka-teker | Sağ arka teker (jant-lastik) | sağ yan, arka | lastik-jant | 3.6 | - | - |
| sol-arka-teker | Sol arka teker (jant-lastik) | sol yan, arka | lastik-jant | 3.6 | - | - |
| on-aks | Ön dingil / ön aks ve direksiyon | ön | mekanik | 7 | - | - |
| sase-govde | Şase / taşıyıcı gövde | şemada görünmez (liste) | yapisal | 6 | D.6 | - |
| motor-sogutma | Motor ve soğutma grubu | sağ yan, sol yan | mekanik | 23 | - | - |
| sanziman-arka-aks | Şanzıman, arka aks ve kuyruk mili | arka | mekanik | 20 | - | - |
| hidrolik-uc-nokta | Hidrolik sistem ve üç nokta askı | arka | mekanik | 6 | - | - |
| elektrik-gosterge | Elektrik tesisatı, gösterge ve koltuk | şemada görünmez (liste) | mekanik | 3.9 | - | - |

### İş makinesi (`is-makinesi`): 24 parça, toplam %100

| id | Türkçe ad | Görünüş | Sınıf | Pay % (TAHMİN) | Ek-1 (2021) kodu | 2025/12 kritik |
|---|---|---|---|---:|---|---|
| kepce-atasman | Kepçe / ataşman | ön, sağ yan, sol yan | yapisal | 5 | - | - |
| bom-kol | Bom, kol (arm) / yükleyici kolları | ön, sağ yan, sol yan, üst | yapisal | 10 | - | - |
| hidrolik-silindir-hortum | Hidrolik silindirler ve hortumlar | ön, sağ yan, sol yan | mekanik | 7 | - | - |
| kabin | Kabin / koruma çerçevesi (ROPS-FOPS) | ön, arka, sağ yan, sol yan, üst | yapisal | 7 | D.1 | - |
| on-cam | Kabin ön camı | ön | cam | 0.7 | - | - |
| sag-yan-cam-kapi | Sağ kabin yan camı / kapısı | sağ yan | cam | 0.7 | - | - |
| sol-yan-cam-kapi | Sol kabin yan camı / kapısı | sol yan | cam | 0.7 | - | - |
| sag-yan-kapak | Sağ yan kapak sacları | sağ yan | sac | 1 | D.2 | - |
| sol-yan-kapak | Sol yan kapak sacları | sol yan | sac | 1 | D.2 | - |
| motor-kaputu | Motor kaputu | üst, arka | sac | 1.4 | D.3 | - |
| sag-camurluk-basamak | Sağ çamurluk ve basamak | sağ yan | sac | 0.7 | D.4 | - |
| sol-camurluk-basamak | Sol çamurluk ve basamak | sol yan | sac | 0.7 | D.5 | - |
| sag-ayna-lamba | Sağ ayna ve aydınlatma | sağ yan, ön, arka | lamba | 0.4 | - | - |
| sol-ayna-lamba | Sol ayna ve aydınlatma | sol yan, ön, arka | lamba | 0.4 | - | - |
| karsi-agirlik-arka-tampon | Karşı ağırlık / arka tampon | arka | yapisal | 2.5 | - | - |
| sase | Şase (ön/arka, mafsal) | şemada görünmez (liste) | yapisal | 12 | D.6 | - |
| sag-yuruyus-on | Sağ ön teker / palet ön bölümü | sağ yan, ön | lastik-jant | 2.6 | - | - |
| sol-yuruyus-on | Sol ön teker / palet ön bölümü | sol yan, ön | lastik-jant | 2.6 | - | - |
| sag-yuruyus-arka | Sağ arka teker / palet arka bölümü | sağ yan, arka | lastik-jant | 2.6 | - | - |
| sol-yuruyus-arka | Sol arka teker / palet arka bölümü | sol yan, arka | lastik-jant | 2.6 | - | - |
| aks-yuruyus-motoru | Akslar / yürüyüş motorları | şemada görünmez (liste) | mekanik | 8 | - | - |
| motor-sogutma | Motor ve soğutma grubu | arka | mekanik | 16 | - | - |
| hidrolik-pompa-valf | Hidrolik pompa, valf bloğu ve şanzıman | şemada görünmez (liste) | mekanik | 11 | - | - |
| elektrik-gosterge | Elektrik tesisatı, gösterge ve koltuk | şemada görünmez (liste) | mekanik | 3.4 | - | - |

**Elektrikli otomobil (TAHMİN, kaynaklı çapayla):** batarya, ICE tablosunda yok. Oliver Wyman verisinde batarya 8.000 € / 20.200 € = %39,6 ([kaynak](https://insideevs.com/news/444542/evs-45-percent-more-expensive-make-ice/)). Öneri: `motor-sanziman` (28) yerine `batarya` 40 (kritik, 2025/12 madde 8) ve `e-motor` 10; geri kalan 72 puan 50/72 ile çarpılır.

## 3. Hasar türleri ve şiddet katsayıları

Tür adlarının çoğu yukarıdaki Türkçe kaynaklarda geçiyor; tek bir resmî sınıflandırma **bulunamadı**. Katsayılar **TAHMİN**, "-" = uygulanmaz:

| Hasar türü | sac | plastik | cam | lamba | lastik-jant | yapisal | mekanik | Tipik işlem |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Çizik | 0.28 | 0.15 | 0.15 | 0.15 | 0.15 | 0.05 | 0.05 | boya (lokal/tam); cam ve lambada polisaj ya da kabul |
| Sürtme | 0.3 | 0.2 | 0.15 | 0.2 | 0.15 | 0.1 | 0.1 | boya; plastikte yüzey onarımı + boya |
| Ezik / göçük | 0.45 | 0.35 | - | - | 0.5 | 0.5 | 0.3 | boyasız göçük düzeltme veya onarım + boya; ağırsa değişim |
| Çatlak | 0.6 | 0.6 | 1 | 0.8 | 1 | 0.8 | 0.6 | plastikte kaynak/onarım + boya; cam ve lambada değişim; yapısalda eksper kararıyla onarım/değişim |
| Kırık | - | 0.9 | 1 | 1 | 1 | 1 | 0.7 | değişim |
| Yırtılma / delinme | 0.85 | 0.85 | - | - | 0.6 | 0.9 | 0.5 | değişim (küçük alanda onarım + boya) |
| Kopma | 1 | 1 | 1 | 1 | 1 | 1 | 0.8 | değişim; sağlam sökülmüşse sök-tak |
| Eksik parça | 1 | 1 | 1 | 1 | 1 | 1 | 1 | değişim (yeni parça) |
| Eğilme / bükülme | 0.65 | 0.5 | - | - | 0.6 | 0.7 | 0.5 | onarım (doğrultma, şasi tezgâhı) + boya; ağırsa değişim |
| Yanma | 0.9 | 1 | 1 | 1 | 1 | 0.9 | 0.9 | değişim |
| Su hasarı | 0.15 | - | - | 0.5 | - | 0.3 | 0.5 | kurutma/onarım; elektrik-elektronikte değişim |

Aynı parçada birden çok tür seçilirse **en yüksek** katsayı alınır, toplanmaz (tek işlem hepsini giderir).

İsteğe bağlı derece (çizik, sürtme, ezik, eğilme): hafif ×0,67, orta ×1, ağır ×1,33, üst sınır 1. Oran, mülga Ek-1'deki dış panel onarım katsayılarından (0,50 / 0,75 / 1,00, KAYNAKLI) türetildi; bu amaçla kullanımı TAHMİN.

### Katsayıların çapaları (KAYNAKLI)
[Alphera hasar ücret tablosu](https://alphera.co.uk/system/files/2024-08/BGU0624465740-001_ALPHERA%20FS%20Damage%20Matrix%20vF_0.pdf) (İngiltere, kiralama iadesi müşteri ücreti; Türkiye maliyeti değildir):

| Kaynaktaki iş | Ücret | Kullanım |
|---|---:|---|
| Sac panelde boyalı göçük, 50 mm üstü | £255 | sac ezik için temel |
| Metale inen çizik | £160 | 160/255 = 0,63; sac çizik 0,28 / ezik 0,45 = 0,62 |
| Plastiğe inen çizik | £83 | 83/255 = 0,33; plastik çizik 0,15 / sac ezik 0,45 = 0,33 |
| Boyasız göçük düzeltme | £70 | 70/255 = 0,27; boyasız onarım çok daha ucuz |
| Cam taş izi / kırık cam (katkı payı) | £21,33 / £150 | 0,14; cam çizik 0,15 |

Sac ezik için 0,45 tabanının kendisi TAHMİN: bir panelin onarım/değişim maliyet oranını veren kaynak **bulunamadı**. [AZT/Allianz raporu](https://www.azt-automotive.com/_Resources/Persistent/2f45e03259a22b3a5390863e1ed956fd3f1b9732/AZT-Report_Repair%20or%20Replace_Final%20Version.pdf) onarımın genelde daha ekonomik olduğunu söylüyor, ama sayıları karbon salımıdır.

## 4. Maliyet ve mevzuat

### 4.1 Tam hasar ve ağır hasar: yürürlükte
[SEDDK Genelgesi 2025/12](https://www.alomaliye.com/2025/04/29/motorlu-arac-sigortalari-tam-hasara-ya-da-agir-hasara-ugramis-araclarin-tespiti-2025-12/), tarih 25/4/2025, yürürlük 1/7/2025, 2020/3'ü kaldırdı (KAYNAKLI):
- **Tam hasar (md. 4):** KDV dahil onarım masrafı aracın riziko tarihindeki değerini aşar **ve** araç onarım kabul etmez hale gelmiştir. Hurda tescil belgesi gerekir.
- **Ağır hasar (md. 5/1):** KDV dahil onarım masrafı değerin **%60'ını** aşar. "Trafikten çekilmiştir" belgesi gerekir.
- **md. 5/3:** %60 aşılmasa da Ek-1 listesindeki parçalardan biri zarar görmüşse eksper ağır hasar tespiti **yapabilir** (takdir, otomatik değil).
- Tespiti yalnız levhaya kayıtlı eksper yapar.
- Kritik parçalar: Sağ/sol ön şasi kolu; Sağ/sol arka şasi kolu; Taban ile birlikte sağ/sol marşpiyel; Tavan sacı; Sağ/sol orta direk; Ön göğüs sacı; Tavan sacı ön/arka travers; Elektrikli araç bataryası ve ana enerji hattı; Hava yastıkları ve sürücü/yolcu emniyet sistemleri; Ana elektrik tesisat ve elektronik sistem parçaları; Kamyon ve çekici türündeki araçların sürücü kabini.

[Motorlu Araç Sigortalarında Hasar ve Tazminat İşlemlerine İlişkin Yönetmelik](https://resmigazete.gov.tr/eskiler/2026/12/20261211-10.htm) (RG 11/12/2026-33457) aynı kavramları kullanıyor, oran vermiyor, 2025/12'yi kaldırdığını söylemiyor. 2025/12'nin kaldırıldığına dair bir metin görülmedi; resmî sitede ayrıca doğrulanmadı. İnternetteki "%70 pert" ifadeleri eski uygulamadır.

Yazılım için: kritik parça seçilirse otomatik "ağır hasarlı" **yazılmamalı**; "2025/12 md. 5/3 kapsamındaki parça hasarlı, eksper değerlendirmesi gerekir" uyarısı uygundur.

### 4.2 Değer kaybı: parça katsayılı yöntem kalktı
- **Şimdiki kural** (KAYNAKLI, [RG 12/6/2026-33278](https://www.resmigazete.gov.tr/eskiler/2026/06/20260612-3.htm), yürürlük 1/7/2026): Ek-1, 2, 3 ve 7 kaldırıldı. Eksper; marka, yaş, model, kullanılmışlık, hasarlı kısımlar, geçmiş hasar ve kaza öncesi ile onarım sonrası ikinci el değer farkına göre belirler. Parça katsayısı yok.
- **Eski Ek-1** (KAYNAKLI, [2021 metni](https://www.somposigorta.com.tr/uploads/file/fd82bf258b42606e8dafd798704310b3-1711363769225.pdf)): araç grupları A otomobil/taksi, B minibüs/otobüs, C kamyonet/kamyon/çekici, Ç özel amaçlı/tanker, D iş makinesi/traktör/tarım, E römork, F motosiklet. Ç için parça listesi yok.
- Formül: DK = Piyasa Değeri × R × K × H × G; H = (HK + T)/100; T = (Hasar Tutarı / Piyasa Değeri × 100) × 0,10; HK = değişim, onarım ve boya katsayılarının toplamı. Motosiklette sonuç × 2,5.
- R (değer) 0,65-1,00, K (km/saat) 1,00-0,70. Araç değerini ve kullanımını hesaba katmanın resmî örneğidir, ama TL dilimleri 2021'e aittir.
- Madde 4/2 metni onarım derecesini "parça bedelinin işçilik bedeline oranı" (%15 / %30) diye tanımlıyor; mantıken tersi beklenir. Metin aynen böyledir.
- Hangi kazaya eski yöntemin uygulanacağı (geçiş) hukuki sorudur, burada çözülmedi.

| Kod | Parça | Değişim | Onarım hafif/orta/yüksek | Boya tam/lokal |
|---|---|---:|---|---|
| A.1 | Tavan sacı | 5 | 1 / 1.5 / 2 | 3 / 1.5 |
| A.2 | Ön panel (saç) | 1 | 0.5 / 1 / 1.5 | 0.5 / 0.25 |
| A.3 | Sağ ön çamurluk (sac) | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| A.4 | Sol ön çamurluk (sac) | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| A.5 | Sağ ön podya sacı | 2 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.6 | Sol ön podya sacı | 2 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.7 | Sağ şase ön | 3 | 1 / 1.5 / 2 | 0.5 / 0.25 |
| A.8 | Sol şase ön | 3 | 1 / 1.5 / 2 | 0.5 / 0.25 |
| A.9 | Göğüs sacı | 4 | 1 / 1.5 / 2 | 0.5 / 0.25 |
| A.10 | Motor kaputu | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| A.11 | Sağ ön kapı (kapı sacı) | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| A.12 | Sol ön kapı (kapı sacı) | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| A.13 | Sağ arka kapı (kapı sacı) | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| A.14 | Sol arka kapı (kapı sacı) | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| A.15 | Sağ marşpiyel (sac) | 2 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.16 | Sol marşpiyel (sac) | 2 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.17 | A direği sağ | 1 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.18 | B direği sağ | 2 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.19 | A direği sol | 1 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.20 | B direği sol | 2 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| A.21 | Bagaj kapağı | 1 | 0.5 / 1 / 1.5 | 1 / 0.5 |
| A.22 | Arka panel | 2 | 0.5 / 1 / 1.5 | 1 / 0.5 |
| A.23 | Sağ arka çamurluk | 4 | 0.5 / 1 / 1.5 | 1 / 0.5 |
| A.24 | Sol arka çamurluk | 4 | 0.5 / 1 / 1.5 | 1 / 0.5 |
| A.25 | Havuz sacı | 3 | 0.5 / 1 / 1.5 | 0.5 / 0.25 |
| A.26 | Sağ şase arka | 3 | 1 / 1.5 / 2 | 0.5 / 0.25 |
| A.27 | Sol şase arka | 3 | 1 / 1.5 / 2 | 0.5 / 0.25 |
| A.28 | Motor traversi / dingil | 1 | 1 / 1.5 / 2 | - |
| A.29 | Yolcu hava yastığı | 2 | - | - |
| A.30 | Sürücü hava yastığı | 2 | - | - |
| A.31 | Sağ yan hava yastığı | 2 | - | - |
| A.32 | Sol yan hava yastığı | 2 | - | - |
| B.1 | Motor kaputu | 1.5 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| B.2 | Yan kapak (adet) | 0.25 | 0.25 / 0.25 / 0.25 | 0.25 / 0.25 |
| B.3 | Ana şase | 6 | 1 / 2 / 3 | - |
| B.4 | Göğüs sacı | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| B.5 | Sağ yan panel sacı | 1 | 0.5 / 0.75 / 1 | 3 / 1.5 |
| B.6 | Sol yan panel sacı | 1 | 0.5 / 0.75 / 1 | 3 / 1.5 |
| B.7 | Sağ ön kapı | 0.5 | 0.25 / 0.5 / 0.75 | 1 / 0.5 |
| B.8 | Sağ arka kapı | 0.5 | 0.25 / 0.5 / 0.75 | 1 / 0.5 |
| B.9 | Sırt sacı | 1 | 0.5 / 0.75 / 1 | 2 / 1 |
| B.10 | Çamurluk (sac) | 0.25 | 0.25 / 0.5 / 0.75 | 0.25 / 0.25 |
| B.11 | Taban sacı (adet) | 1 | 0.5 / 0.75 / 1 | - |
| B.12 | Tavan sacı (adet) | 1 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| B.13 | Ön iskelet | 2 | 1 / 1.5 / 2 | - |
| B.14 | Arka iskelet | 2 | 1 / 1.5 / 2 | - |
| B.15 | Yan iskelet | 2 | 1 / 1.5 / 2 | - |
| C.1 | Ana şase | 3 | 1 / 1.5 / 2 | - |
| C.2 | Motor kaputu-metal | 1 | 0.5 / 0.75 / 1 | 0.75 / 0.25 |
| C.3 | Göğüs sacı | 1 | 0.5 / 0.75 / 1 | 0.75 / 0.25 |
| C.4 | Sol ön direk sacı | 0.5 | 0.25 / 0.5 / 0.75 | 0.5 / 0.25 |
| C.5 | Sağ ön direk sacı | 0.5 | 0.25 / 0.5 / 0.75 | 0.5 / 0.25 |
| C.6 | Tavan sacı | 2 | 0.5 / 0.75 / 1 | 1 / 0.5 |
| C.7 | Sağ yan panel | 1 | 0.25 / 0.5 / 0.75 | 0.5 / 0.25 |
| C.8 | Sol yan panel | 1 | 0.25 / 0.5 / 0.75 | 0.5 / 0.25 |
| C.9 | Sağ ön kapı | 1 | 0.5 / 0.75 / 1 | 0.75 / 0.25 |
| C.10 | Sol ön kapı | 1 | 0.5 / 0.75 / 1 | 0.75 / 0.25 |
| C.11 | Sırt sacı | 2 | 0.5 / 0.75 / 1 | 0.75 / 0.25 |
| C.12 | Kabin | 1 | - | 5 / - |
| C.13 | Tünel / taban sacı | 1 | 0.5 / 0.75 / 1 | 0.5 / 0.25 |
| D.1 | Kabin | 2 | 0.25 / 0.5 / 1 | 0.25 / - |
| D.2 | Kapak saç (adet) | 0.5 | 0.25 / 0.5 / 0.75 | 0.25 / - |
| D.3 | Motor kaputu (saç) | 0.5 | 0.25 / 0.5 / 0.75 | 0.25 / - |
| D.4 | Sağ çamurluk (saç) | 0.5 | 0.25 / 0.5 / 0.75 | 0.25 / - |
| D.5 | Sol çamurluk (saç) | 0.5 | 0.25 / 0.5 / 0.75 | 0.25 / - |
| D.6 | Şase | 2 | 0.5 / 0.75 / 1 | 0.25 / - |
| E.1 | Tavan | 2 | 0.5 / 1 / 1.5 | 0.5 / 0.25 |
| E.2 | Şase | 3 | 1 / 1.5 / 2 | - |
| E.3 | Sağ yan panel | 2 | 0.5 / 1 / 1.5 | 0.5 / 0.25 |
| E.4 | Sol yan panel | 2 | 0.5 / 1 / 1.5 | 0.5 / 0.25 |
| E.5 | Arka sol kapak | 0.75 | 0.25 / 0.5 / 0.75 | 0.25 / - |
| E.6 | Arka sağ kapak | 0.75 | 0.25 / 0.5 / 0.75 | 0.25 / - |
| F.1 | Yakıt deposu | 2 | 0.5 / 1 / 1.5 | 1 / - |
| F.2 | Gidon | 1 | - | - |
| F.3 | Kafa demiri | 1 | - | - |
| F.4 | Şase | 3 | 1 / 1.5 / 2 | - |

### 4.3 Üst grup maliyet oranları (KAYNAKLI) ve tablolarla farkı

| Araç | Kaynaktaki oran | Bizim tablo |
|---|---|---|
| Otomobil, [Oliver Wyman/FT 2020](https://insideevs.com/news/444542/evs-45-percent-more-expensive-make-ice/) | montaj 1.600, şasi 1.200, gövde/dış 1.700, E/E 1.800, iç 2.700, aktarma 2.000, motor 3.000 € | motor+şanzıman 28; montaj hariç kaynakta yaklaşık 40 |
| Otomobil, [Munro](https://insideevs.com/features/396979/how-much-powertrain-cost-ev/) | güç aktarma 18, gövde dış 25, iç 24 | sac + yapısal yaklaşık 26 |
| Otomobil, [SMM, Çin](https://car.metal.com/cost) | motor 26,12; şanzıman 7,63; elektronik 17,75; gövde+iç 35; şasi 13,5 | iç+elektrik+hava yastığı 22,4 |
| Çekici, [Ricardo/ICCT 2021](https://theicct.org/wp-content/uploads/2022/01/Final-Report-eTruck-Virtual-Teardown-Public-Version.pdf) | fiyatın 43'ü güç aktarma, 6 elektrik/hava fren, 18 aktarma-kabin-şasi, 7 montaj, 26 dolaylı+kâr | güç aktarma 50; montaj ve dolaylı hariç kaynakta 64 |
| Otobüs, [ITDP](https://brtguide.itdp.org/branch/master/guide/vehicles/vehicle-costs) | mini ve midi 50 şasi / 50 gövde; 75 kişilik 55/45; körüklü 60/40 | otobüs şasi grubu yaklaşık 53; minibüs yaklaşık 50 |
| Elektrikli iki teker, [Autocar Pro](https://www.autocarpro.in/news/indias-electric-revolution-a-different-road-from-the-west-121995) | batarya 35-40, motor 5-10, elektronik 20-25, şasi+gövde 25-35 | e-scooter: batarya 30, motor 9, elektronik+lamba 18 |

- Kaynaklar birbiriyle uyuşmuyor (güç aktarma 18 ile yaklaşık 40 arası), hepsi üretim maliyeti; ikinci el değer veya yedek parça fiyatı değil. Ricardo ABD tipi çekicidir.
- Otomobilde iç donanım, çekicide motor kaynaklardan **bilerek düşük**, çarpışmada hasarlanan dış ve yapısal kısımlar yüksek tutuldu. Bu bir tercih, kaynak değil.
- Bisiklet: tek kaynak bir [forum iletisi](https://www.bikeforums.net/road-cycling/136577-cost-equations-building-bike.html) (ARAMA ÖZETİ: teker ~36, aktarma ~26, kadro+çatal ~20); zayıf olduğu için izlenmedi.
- **Kamyonet, kamyon (üst yapılı), römork, benzinli motosiklet, bisiklet, traktör, iş makinesi için güvenilir oran bulunamadı: bu tablolar bütünüyle TAHMİN.**
- Onarım faturasının yapısı (ABD): onarımın toplam faturadaki payı %39,1 (KAYNAKLI, [CCC 2022 özeti](https://www.repairerdrivennews.com/2022/03/15/ccc-examines-collision-industry-trends-in-depth-in-2022-crash-course/)); yedek parça %51'in üzerinde (ARAMA ÖZETİ, [Mitchell](https://www.mitchell.com/print/pdf/node/30026)). Türkiye için karşılığı bulunamadı.
- Motosikletlerde yapısal hasarın ağırlığı: [Queensland ölçütü](https://www.publications.qld.gov.au/dataset/f9e24fec-07dd-48e2-943f-c116eade7582/resource/6550a9e2-3ed7-4acc-8ddc-2a132f41165d/download/damageassessstatwriteoffs.pdf) kadroda iki ayrı yapısal hasarı veya süspansiyonda çizik dışı darbe hasarını hurda ölçütü sayar (KAYNAKLI, yalnız Queensland). Şasi ve ön çatalın yüksek payını destekler.

## 5. Hesap önerisi

`yüzde = min(100, Σ pay × max(seçilen türlerin şiddeti × derece))`

- **Boyut ve değer:** boyut, aile tablosu seçilerek giriyor. Aynı aile içinde boyuta göre çarpan veren kaynak yok; eklenmemesi önerilir.
- **TL karşılığı:** önerilmez. İstenirse kullanıcı rayiç değeri (TSB kasko listesi) girer, "rayiç × yüzde" yalnız "göreli hasar karşılığı" diye gösterilir.
- Yüzdeyi tek ondalıkla göster; sözel bant (hafif/orta/ağır) için kaynaklı eşik yok.
- Paylar ve katsayılar yönetici panelinden değiştirilebilir olmalı; kullanıcı uzmandır ve düzeltmesi beklenir.

### Örnek sonuçlar (makullük denetimi)

**Binek otomobil, hafif arka temas: %0.49**

- Arka tampon: Çizik+Ezik / göçük, 1.4 × 0.35 = 0.49

**Binek otomobil, ön sağ çarpma: %9.1**

- Ön tampon ve panjur: Kırık, 1.8 × 0.9 = 1.62
- Sağ far: Kırık, 1.2 × 1 = 1.2
- Motor kaputu: Ezik / göçük, 1.6 × 0.45 = 0.72
- Sağ ön çamurluk: Ezik / göçük, 0.8 × 0.45 = 0.36
- Ön panel, radyatör ve soğutma grubu: Eğilme / bükülme, 2.4 × 0.5 = 1.2
- Hava yastıkları ve emniyet kemerleri: Eksik parça, 4 × 1 = 4

**Çekici, ön darbe: %7.27**

- Ön tampon: Kırık, 1.4 × 0.9 = 1.26
- Ön panjur / ön kaput: Kırık, 0.9 × 0.9 = 0.81
- Kabin gövdesi (iskelet, göğüs, direkler, sırt): Ezik / göçük, 9 × 0.5 = 4.5
- Sağ far: Kırık, 0.7 × 1 = 0.7

**Motosiklet / moped, sağa devrilme: %5.6**

- Sağ yan grenaj: Çizik+Çatlak, 3 × 0.6 = 1.8
- Sağ ayna ve sinyal: Kırık, 1 × 0.9 = 0.9
- Manetler, kumandalar ve gösterge paneli: Eğilme / bükülme, 5 × 0.5 = 2.5
- Egzoz: Sürtme, 4 × 0.1 = 0.4

Hava yastığı açılması için tür listesinde "eksik" kullanıldı; arayüzde ayrı bir "açılmış" seçeneği (şiddet 1) daha doğru olur.

## 6. Boşluklar
- Kolluk "Trafik Kazası Tespit Tutanağı" formundaki araç hasar bölgesi kodları bulunamadı.
- SAE J224/J1301 bölge tabloları ücretli.
- 2026 Türkiye parça başı onarım/değişim fiyatlarını veren doğrulanmış liste yok; yalnız ilan sitesi aralıkları görüldü, kullanılmadı.
- Araç tescil yönetmeliği md. 43-44'ün güncel metni okunmadı; yalnız 2025/12'nin atfı görüldü.
- En iyi iyileştirme: her aileden 5-10 gerçek eksper raporunun parça bedelleriyle payların kalibre edilmesi.
