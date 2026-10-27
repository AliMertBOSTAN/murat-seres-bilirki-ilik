# Yerel Test Rehberi — EĞİTİM 001 v2 geçişi (25 Ekim 2026)

Commit öncesi yerelde doğrulanacaklar. Komutlar:

```bash
npm install            # bağımlılık değişmedi; emin olmak için
npm test               # Vitest: 147 test (v1 altın 128 + ST-02/v2 19)
npm run build          # tsc + vite build
npm run preview        # http://localhost:4173
npx playwright test    # 9 uçtan uca test (Chrome)
```

Giriş: `bilirkisi / seres123` (kullanıcı), `admin / seres` (yönetici).

## 1. Giriş · Kapak (Giriş sayfası)
- [ ] **Örnek dosyayı yükle** → Ankara / Ayaş / ŞEYHMUHİTTİN, mahkeme no 1 AĞIR CEZA, suç "4. Trafik güvenliğiyle ilgili suçlar", dosya türü Ceza.
- [ ] Mahalle listesi Ayaş için dolu (güncel yerleşim verisi, "Şeyhmuhittin Mahallesi" biçiminde; örnek dosyadaki büyük harfli ŞEYHMUHİTTİN serbest metin olarak kalır). İl listesi 81, ilçe listesi Ankara için 25 (Kahramankazan, Pursaklar dahil).
- [ ] Yer İstatistik: Bolu / Merkez seçilince ilçe nüfusu Bolu'nun kendi satırından gelir (Adıyaman Merkez değil); eski dosyadaki "Kazan" ilçesi Kahramankazan nüfusunu (60.804) bulur.
- [ ] Suçun konusu listesi hiyerarşik (▸ 1. Kişilere karşı suçlar … 5. Diğer).
- [ ] Personel adını değiştirince Veri Girişi › Taraflar › Bilirkişi Ad Soyadı birlikte değişiyor (Excel `Grş 1!D19 = Giriş!M7`); bilirkişi adı elle farklı yazılınca personel değişse de korunuyor.
- [ ] Üst şeritteki sayaç örnek dosyada **ETKEN 0 · İNCELENMELİ 0** (Excel örneğinde tüm ST-02 kartları "Bağ yok").

## 2. Veri Girişi (Grş 1 · Bil List)
- [ ] Sekmeler: Taraflar · 1. Kaza Yer ve Zamanı · 2–3. Gün, Hava ve Yol Elemanları · 4. Sürücüler · 5. Araçlar · 6. Yayalar · 7. Yolcular.
- [ ] Etiketler numaralı (`1.1-TARİH … 1.16-Kaza İhbar Saati`, `2.1-GÜN DURUMU`, `3.1 … 3.41`, `4.1 … 4.20`, `5.1 … 5.40`, `6.1 … 6.11`, `7.1 … 7.9`).
- [ ] Taraflar: dosya türü Hukuk'a çevrilince DAVACI / DAVALI etiketleri; "+" ile ikinci kişi; tarih alanları takvim.
- [ ] Görevlendirme satırları (İnceleme türü, dayanak, konu, sorular) v1 etiketleriyle ve listeleriyle (Excel'de etiketleri boş).
- [ ] Yer-zaman: 1.13–1.16 saat alanları; altında Tanım!K52:K54 ek alanları (yerleşim, azami hız, öneri) — örnekte yerleşim "MEKUN MAHAL".
- [ ] 2–3 sekmesi: her alanın altında ilgili ST-02 kartına bağlantı; 2.1 Gün durumu listesi yeni 7 madde (Gündüz … Gün durumu belirlenemedi); 3.1 Yolun sınıfı 1 Cadde … 15 Diğer; 2.2 Saat/Dakika salt okunur (1.3'ten gelir).
- [ ] Sürücüler: 3 sürücü (Excel sütunları D / H / K), öğrenim/adaylık/kaza sonucu/alkol (0.00–4.00)/psiko-fiziksel/eğitim/meslek listeleri Bil List'ten; koruyucu tertibat A–E kategorileri.
- [ ] Araçlar: 3 araç (D / G / K); araç cinsi Otomobil … (ARC kodlu ST-02 listesi); 5.12–5.20 sigorta alanları.
- [ ] Sağ üst **"v1 alanları"** anahtarı: Araçlar sekmesinde plaka, model yılı, hız, fren uzunluğu…; 2–3 sekmesinde oluş şekli, ilk çarpışma yeri… (46 alan). Kapalıyken "… v1 alanı gizli" notu.

## 3. 3. Yol Elemanları (ST-02) — yeni kart şablonu
- [ ] 42 kart (2.1, 2.3, 3.1–3.26, 3.28–3.41); taslak 2.2 ve 3.27 yalnız Ayarlar › taslaklar açıkken.
- [ ] Kart 2.1 Gün Durumu: 1. Tanım metni, 3. Nedensellik tanımı, 5. Durum sınıflandırması (ÇEV-02.01 Gündüz seçili — Grş 1 değeri), sınıf açıklaması "Gündüzleri görüş mesafesi…" (Excel F21 ile aynı), 4. derece "Bağ yok" → **ETKEN DEĞİL**.
- [ ] Derece **Doğrudan etkili** → ETKEN, başlıkta "📎 Ek dosya: 2.1 GÜN DURUMU", sayaç ETKEN 1; **Katkı sağlayıcı / Ortam belirleyici / Kritik-zorunlu bağ** → İNCELENMELİ; **Belirlenemedi** → ETKEN DEĞİL; derece kaldırılınca durum boş.
- [ ] 6/7/8 listeleri (somut tespit ST-GÜN…, inceleme İNC-GÜN…, tedbir ST.TBR01…) seçilebiliyor; Mütalaa, Sorumlu, Hâkim/Savcı listeleri (yeni: "Dosya Üzerinden" dâhil).
- [ ] "Neden?" paneli: Girdi → Durum sınıflandırması → Nedensellik derecesi → Kural st02 ⇒ durum; kural tablosu ve `'3.'!V10` formülü görünüyor.
- [ ] Kart 3.1 Yolun Sınıfı: sınıf "1 Cadde" açıklaması ("Genellikle şehir içinde…"); 3.2 Akış Yönü sınıfları YOL-AKY-01… ve 37 maddelik tedbir listesi; 3.4 Kaplama "Beton".
- [ ] Rozetler: ST-02; 3.6+ kartlarda "yalnız Tanım" (Excel'de '3.' kartı hizasız); Excel izleri açıkken `'3.' satır 8` / `Tanım!C90 bloğu` kaynakları; "blok satırları (40)" çekmecesi.
- [ ] Güneş modülü önerisi (hava "Açık…" + konum) 2.1 / 2.2 kartlarında çıkıyor; "Uygula" mütalaaya yazıyor.

## 4. Araç kartları
- [ ] **4. Araç (3)**: v1 kartları (araç cinsi vb.) Grş 1 v2 değerlerini okuyor (Otomobil / Otomobil / Tarım aracı).
- [ ] **5. Araç (ST-02) (3)**: 40 kart, "hazırlanıyor" rozeti (Excel'de '3.' sayfasında henüz yok); araç 1/2/3 arasında geçiş; 5.1 Araç Cinsi ARC-01 Otomobil varsayılan.
- [ ] 5. Sürücü / 6. Yolcu / 9Y. Yaya v1 kartları eskisi gibi (Grş 1 v2 alanlarından: ad, alkol, belge ili…).

## 5. Sonuç, Rapor, Bağ Haritası
- [ ] Sonuç Özeti: "Excel uyumlu (sayfa '3.')" kapsamı yalnız yol kartları; "Tüm gruplar" ile araç/sürücü dâhil; satır bağlantıları doğru karta götürüyor (ST-02 araç → `/analiz/grup/arac-st02/n`).
- [ ] Rapor Önizleme: bölüm sırası Kapak → Taraflar → 1. → 2. Kazanın Yeri ve Zamanı (1.1–1.11 etiketleri Bil List'ten, dolu olanlar) → **3. Yol Elemanları (ST-02)** → Güneş bölümü → 4. Araç → 5. Araç (ST-02) → 5. Sürücü → 6. Yolcu → 9. Yaya → Sonuç. ST-02 blokları: 1. Tanım, 3. Nedensellik tanımı, 5. sınıf, 4. derece, Durum, 6/7/8, Mütalaa, Sorumlu.
- [ ] "Eksikleri vurgula": derece seçilmemiş ST-02 kartlarında "— seçilmedi —"; Eksikler panelinde ilgili karta bağlantı.
- [ ] PDF / Yazdır ve DOCX (ST-02 satırları 1./3./5./4./6./7./8.).
- [ ] Bağ Haritası: gruplar yol-elemanlari / arac / arac-st02 / surucu / yolcu / yaya; Kontroller'de sahipsiz girdi yok.

## 6. Ayarlar (admin)
- [ ] Genel: **"v1 şablonu kartlarını ve alanlarını göster"** → menüde "2. Yol ve Çevre (v1 şablonu)" belirir; eski 28 kart ve örnek girişleri (ETKEN 3 / İNCELENMELİ 7) geri gelir; kapatınca kaybolur. `/analiz/yol-cevre` kapalıyken açıklayıcı boş durum.
- [ ] Bilgi Bankası: grup listesinde "3. Yol Elemanları (ST-02)" ve "5. Araç (ST-02)"; bir ST-02 kartı seçilince başlık/sıra/grup düzenlenebiliyor.
- [ ] Listeler: yeni listeler (ogrenim, adaylik, kaza-sonucu, alkol-derecesi, psiko-fiziksel, surucu-egitimi, meslek, koruyucu-ekipman, st02-derece, gun-durumu-v2, suc-turu, personel); kaynağı "(v1 arşivi)" olanlar (tespit-yontemi, delil-kodu, il…).
- [ ] Kural Profilleri: `st02` profili (girdi: nedensellik derecesi).
- [ ] Referans Veriler: kaynak sütunu "v1 … (v2 … kaymış)" açıklamaları.
- [ ] Tutarsızlık Raporu: #31–#41 yeni maddeler.
- [ ] Rapor Meta: Haz.Tarihi 22.02.2025 (v2'deki 2015 yazım hatası raporlandı, v1 değeri kullanılır).
- [ ] Bilgi Bankası › bir ST-02 kartı seçin: 1. Tanım, nedensellik, 4. derece tablosu, 5. sınıf tablosu, 6/7/8 listeleri, delil kodlaması düzenlenebiliyor; değişiklik kartta ve Veri Girişi seçeneklerinde anında görünüyor; "Sürüm kaydet" hash alıyor.

## 7. Excel içe aktarma
- [ ] Giriş › "Excel'den içe aktar" ile `EĞİTİM 001.xlsx` (v2): "Grş 1 v2 düzeni (Bil List) tanındı", alanlar + 8 ST-02 kart girişi.
- [ ] `docs/excel-arsiv/EGITIM_001_v1.xlsx` (v1): eski yol çalışıyor.

## 8. Eski kayıtlar
- [ ] Tarayıcıda kayıtlı eski bir dosya (IndexedDB) açıldığında hata yok; eski `yol-cevre.*` girişleri saklı, v1 anahtarı açılınca görünür; Kontroller'de "kopuk" uyarısı yok.
