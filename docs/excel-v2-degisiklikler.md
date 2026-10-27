# EĞİTİM 001.xlsx v2 (25 Ekim 2026) — Değişiklik Envanteri ve Uygulamaya Yansıması

Kaynaklar: `EĞİTİM 001.xlsx` (v2, 25.10.2026) ve arşiv `docs/excel-arsiv/EGITIM_001_v1.xlsx` (v1, 10.10.2026).
Otomatik üretilen ayrıntılı envanter (blok tablosu, kart hizası, liste taşıma, alan haritası): `docs/excel-v2-degisiklikler.auto.md`.
Üretici: `npm run extract && npm run build:content`.

Excel yazarının notu: *"Tanım sayfasının satır atlaması 40; 3. sayfaya çalışıyorum, 6 tane yaptım, sırasıyla devam ediyorum; şablonu buna göre yapalım."*

## 1. Yapısal değişiklikler (sayfa düzeyi)

| Sayfa | v1 | v2 | Uygulamadaki karşılığı |
|---|---|---|---|
| `Bil List` | yok | **yeni**: numaralı giriş etiketleri (1.x yer-zaman, 2.x gün/hava, 3.x yol 41 madde, 4.x sürücü 20, 5.x araç 40, 6.x yaya 11, 7.x yolcu 9), bilirkişi listesi (C2:C4), suç konusu (Y1:Y39), öğrenim/adaylık/kaza sonucu/alkol/psiko-fiziksel/eğitim/meslek (Z:AA), koruyucu ekipman (AB) | Veri Girişi sayfası bu düzene geçti (`content/core/input-fields.json`), listeler `lists/index.json`'a eklendi |
| `Tanım` | B250:B1760 eski etken kütüphanesi; listeler A:K; referans tablolar G:AA, AG:AI, AT:BX, BY:CN, CU:CZ, DD:DI | Eski kütüphane **kaldırıldı**; C90'dan itibaren **40 satırlık ST-02 blokları** (84 blok: 2.1–2.3, 3.1–3.41, 5.1–5.40); listeler yer değiştirdi (sorumlu H26:H43, mahkeme C41:C55, hâkim/savcı F10:F19…); referans tablolar 46 sütun sağa (BA:BU, CN:DR, DS:EH) ve EO:ET / EX:FC / CD:CE'ye taşındı | Bloklar `lib/st02.py` ile çözümlenip `factors/yol-elemanlari.json` ve `factors/arac-st02.json` üretildi; listeler otomatik taşındı; **referans tablolar v2'de bozuk olduğu için v1 arşivinden** (bkz. §4) |
| `3.` (eski `3`) | 28 v1 kartı (İnceleme Durumu → durum) | **Yeni ST-02 kart şablonu**, 30 satırlık kartlar, 45 kart; durum **nedensellik derecesine** göre (`V{t+2}` IF zinciri); ilk 8 kart (2.1–3.5) Tanım bloklarıyla hizalı, 9+ kaymış | Yeni `St02Card` bileşeni ve `evaluateSt02` motoru; eski 28 kart **legacy** (Ayarlar › "v1 şablonu kartlarını göster") |
| `Grş 1` | 175 satır, etiketler Tanım!B250+; sürücü/araç D/E/F | 210 satır, etiketler `'Bil List'`; **sürücü D/H/K, araç D/G/K**; dosya türü seçici **B1** (Giriş!M11'den ayrıldı); taraf etiketleri Tanım!C64:F79; 9 doğrulama `#REF!` | Alan yolları `lib/paths_v2.py`; aynı anlamdaki alanlar v1 yollarını korur; Excel'de artık olmayan 46 v1 alanı "v1 alanları" anahtarıyla |
| `Giriş` | suç listesi Tanım!D60:D76, J10 etiketi "İLÇE GİRİNİZ" (hatalı) | suç listesi `'Bil List'!Y1:Y39`, personel `'Bil List'!C2:C4`, il Tanım!DS4:DS85, J10 "MAHALLE GİRİNİZ" (düzeltildi), örnek Ankara/Ayaş/ŞEYHMUHİTTİN | Giriş sayfası listeleri güncellendi; tutarsızlık #19 ve #31 çözüldü |
| `1.`, `2.`, `4`, `5`, `6`, `9Y` | başlık etiketleri sabit metin | başlık etiketleri Tanım'dan formülle (`=Tanım!B5` vb.); 2. sayfada sıklık girişleri E60:E61/I60:I61, metin blokları B/N–E/Q; **4/5/6/9Y kart formülleri `#REF!`** (eski kütüphane silindiği için) | 4/5/6/9Y kartları v1 arşivinden üretilmeye devam eder; 2. sayfa metinleri v2'den |
| `sonuç1` | FILTER B1:B4998 / V3:V5000 | FILTER B7:B4996 / V7:V4998 (`'3.'`) | Özet açık alanlardan; Excel kapsamı = ST-02 yol kartları |
| `19` | dış dosya bağlantıları | bağlantılar sabit değere çevrildi (hesap değerleri aynı) | değişiklik yok |
| `Sayfa5`, `Sayfa1` | delil kodu eşlemesi; görseller | **silindi** | delil kodları v1 arşivinden; ST-02 blok kodları `evidence-codes.json › st02Codes` |
| `Sayfa6` | yok | yeni: mahkeme listesi kopyası (C1:C15), gün durumu listesi (L43:L49), ST-02 yardımcı metinleri | gün durumu listesi `gun-durumu-v2` |

## 2. ST-02 şablonu (yeni kart)

Tanım'daki her blok 40 satır; `'3.'` sayfasındaki her kart 30 satır. Bölümler ve uygulamadaki karşılıkları:

| Bölüm (Tanım başlığı) | Excel hücresi ('3.', t = başlık satırı) | Kartta |
|---|---|---|
| 1. TANIM (+ "Aranan: …") | F{t+2} | Tanım metni, aranan |
| 2. KAÇ NEDENSELLİĞİ VAR | — | Nedensellik adedi ve maddeleri (açılır) |
| 3. NEDENSELLİK TANIMI | F{t+5} | Nedensellik tanımı |
| 4. NEDENSELLİK DERECESİ (Bağ yok / Ortam belirleyici / Katkı sağlayıcı / Doğrudan etkili / Kritik-zorunlu bağ / Belirlenemedi) | V{t+5} seçim → **V{t+2} durum** | Derece düğmeleri; teknik tanım + "… bakımından uygulama" |
| 5. DURUM SINIFLANDIRMASI (kod + ad + açıklama) | B{t+15} seçim, F{t+13} VLOOKUP | Sınıf seçimi (Grş 1 değeri varsayılan), açıklama, kod |
| 6. SOMUT TESPİTLER | F{t+16}, U/X kodlar | Liste seçimi |
| 7. İNCELEME DURUMU | F{t+18} | Liste seçimi |
| 8. İNCELEME ALANI DELİL KODLAMASI, 9. ÖRNEK UYGULAMA | — | Rehber (açılır) |
| 8./10. TEDBİR ALMA DURUMU | F{t+20} | Liste seçimi |
| Mütalaa / Sorumlu Tespiti / Hâkim-Savcı Tespit | F{t+22}, F{t+25}, S{t+25} | Serbest metin, listeler |
| Ek dosya bayrağı | V{t} = IF(durum="etken" veya "İNCELENMELİ", başlık, "") | Başlıkta 📎 |

Durum kuralı (`'3.'!V10`, profil `st02`): `"" → ""`, `Belirlenemedi → ETKEN DEĞİL`, `Kritik / zorunlu bağ → İNCELENMELİ`, `Doğrudan etkili → ETKEN`, `Katkı sağlayıcı → İNCELENMELİ`, `Ortam belirleyici → İNCELENMELİ`, `Bağ yok → ETKEN DEĞİL`; diğer → FALSE (⚠ tanımsız). Karşılaştırma Excel gibi büyük/küçük harf duyarsız.

Blok tamlığı: 84 bloktan 82'si tam (tanım + ≥4 derece + ≥2 sınıf + somut tespit + inceleme durumu). `2.2 SAAT/DAKİKA` (yer tutucu) ve `3.27 DÜZ YOL` (7. bölüm başlığı yok) taslak.
`'3.'` sayfasında yalnız ilk 8 kart (2.1–3.5) Tanım bloklarıyla hizalı; kart 9'dan itibaren formüller 30'ar satır kaydığı için `C323, C353…` gibi blok ortalarını okur (Excel yazarı "sırasıyla devam ediyorum" diyor). Uygulama kartları **doğrudan Tanım bloklarından** ürettiği için 3.6–3.41 ve 5.x de kullanılabilir; hizasızlık yalnız altın test kapsamını (8 kart) ve Excel içe aktarmayı sınırlar.

## 3. Uygulamada korunan kasıtlı farklar (Excel'e geri alınmadı)

- `Giriş!M11` mahkeme no / dosya türü ayrımı — v2 Excel de ayırdı (`Grş 1!B1`); uygulama bu hücreyi okur.
- "Yenileyen" adı raporda gösterilmez (ürün sahibi kararı); v2 1. sayfa `K5:K6` ile adı tekrar getirdi, uygulama Ayarlar › Rapor Meta'dan yönetir.
- Taraflar: tarih alanları takvim, "+" ile birden fazla kişi; raporda tüm ek taraflar.
- Mahalle serbest metin + öneri; görevlendirme alanlarının etiketleri (Excel v2'de boş) v1'den.
- Durum profilleri yol-cevre / arac / kisi + yeni `st02`; "birleşik" öneri profili ST-02 derecelerine uygulanmaz.
- Excel'deki hatalar sessizce düzeltilmez: v2 ile gelen 10 yeni madde `docs/tutarsizlik-raporu.md` #32–#41 ve Ayarlar › Tutarsızlık Raporu'nda.

## 4. Excel yazarına iletilmesi gereken bulgular (v2 dosyasındaki hatalar)

1. **Tanım referans tabloları satır kaymasıyla bozulmuş** (#32): `CD:CE` il→ilçe Afyonkarahisar'dan itibaren 3 satır kaymış (Ağrı'nın ilçeleri Afyon'un ilçeleri görünüyor); bu yüzden **Excel'in kendi `Giriş!M9` ilçe açılır listesi yanlış ilçeler gösteriyor**. `CN:DR` KGM tablosunda `625-03.0, 010-22.7, 885-01.x` kesimleri silinmiş; `EX:FC` ilçe nüfusunda Ankara/Kalecik yok; `EO:ET` mahalle tablosunda Haymana civarında 12 bozuk satır; `DS:EH` il bloğu kaymış (il listesinde Kahramanmaraş, Şanlıurfa, Yalova eksik). Uygulama v1 arşivindeki (birebir aynı veri) tabloları kullanır.
2. `'3.'` kartları 9+ hizasız (#33); `'3.'!B248` `=Tanım!C323` yerine `C410` olmalı (40'ar).
3. `Grş 1` örnek değerleri kaymış (#35): D20 sicil no "Uzmanlık" satırında, D22:D24 etiketsiz (Tanım!C80:C83 boş), D42 "MEKUN MAHAL", D94:K95 eski satır değerleri.
4. `Grş 1!D116` araç cinsi doğrulaması `Tanım!L1405:L1430` (3.31 bloğu) okuyor, `D117` boş aralık (#37); 9 doğrulama `#REF!` (D22, D46:D48, D51, D93:K95, D129, D159:K160, D164; Giriş M11; 1./2./3. R3:T3).
5. `2.!N17` artık "ilçe kazası" değil kesimin taşıt/gün toplamı; `2.!AC17` `#REF!` (#36).
6. `Tanım!C11` Haz.Tarihi 2025 → 2015 (#39); iki "YOLUN YÜZEYİ" bloğu 3.5 ve 3.23 (#40); `Kritik / zorunlu bağ → İNCELENMELİ` kasıtlı mı (#34, açık soru #24).
7. `Sayfa5` (delil kodu eşlemesi) ve `Tanım!B81:D94` hukuki metin bloğu silinmiş; 4/5/6/9Y sayfaları `#REF!` (#41) — bu sayfalar ST-02'ye geçene kadar uygulama v1 arşivini kullanır.

## 5. Üretim hattı

```
EĞİTİM 001.xlsx (v2) ──extract──▶ scripts/extract/out/core     ─┐
docs/excel-arsiv/EGITIM_001_v1.xlsx ──extract──▶ out/core-v1   ─┼─ build_content.py (+ build_v2.py) ─▶ content/, data/reference/, tests/golden/expected*.json, docs/*.auto.md
2.2 Gunes_Etkenligi_Model.xlsx ──extract──▶ out/gunes          ─┘
```

| Çıktı | Kaynak |
|---|---|
| `factors/yol-elemanlari.json`, `factors/arac-st02.json` | v2 Tanım blokları + `'3.'` (hizalı kartlar) |
| `factors/yol-cevre.json` (legacy), `arac`, `surucu`, `yolcu`, `yaya`, taslak gruplar | v1 arşivi |
| `input-fields.json` (v2), `input-fields-v1.json` | v2 Grş 1 + Bil List / v1 |
| `sample-case.json` (v2 Ankara/Ayaş), `sample-case-v1.json` | v2 / v1 |
| `excel-map.json` (v1), `excel-map-v2.json` | içe aktarma her iki düzeni tanır (`Grş 1!B27` "1.1-" ile başlıyorsa v2) |
| `lists/index.json` | v1 + v2 veri doğrulamaları; adlandırılmış listeler otomatik taşındı (`remap`) |
| `data/reference/il-ilce.json`, `mahalle/*` | **güncel yerleşim listesi** `data/source/turkiye-il-ilce-mahalle-koy.json` (`build_yerlesim.py`, 27.10.2026); Excel listesi `il-ilce-excel-v1.json` arşiv (tutarsızlık #42) |
| `data/reference/*` (nüfus, il istatistik, KGM, taşıt) | **v1 arşivi** (v2 tabloları bozuk; veri birebir doğrulandı) |
| `report-meta.json`, `party-labels.json`, `knowledge/istatistik-metinleri.json`, `knowledge/bil-list.json` | v2 |
| `legal-texts.json`, `evidence-codes.json` (+ `st02Codes`), `rules/constants.json` (+ `v2Notlar`), `rules/colors.json` | v1 arşivi (+ v2 notları) |
| `tests/golden/expected.json` (v1), `expected-v2.json` (v2: Giriş, Grş 1, 1., 2., 3., sonuç1 — 1.121 hücre) | v1 / v2 |
