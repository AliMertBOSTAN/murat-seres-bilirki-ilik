# SERESLER BİLİRKİŞİLİK — Web Uygulaması

Trafik kazası bilirkişiliği için Excel'de kurulmuş **SERESLER BİLİRKİŞİLİK** sisteminin (`EĞİTİM 001.xlsx` v2 + v1 arşivi `docs/excel-arsiv/EGITIM_001_v1.xlsx` + `2.2 Gunes_Etkenligi_Model.xlsx`) Netlify'da çalışan modüler web uygulaması.

> **25 Ekim 2026 — Excel v2:** `Bil List` numaralı giriş şablonu, Tanım'da 40 satırlık **ST-02 etken blokları** (84 blok) ve `'3.'` sayfasında yeni kart düzeni. Yeni Excel'de kırık/silinmiş kısımlar (4/5/6/9Y kart formülleri, referans tablolar, delil kodları, hukuki metinler) v1 arşivinden taşınır. Ayrıntı: `docs/excel-v2-degisiklikler.md`, test listesi: `docs/test-rehberi-v2.md`.

- Çalışma mantığı Excel ile bire bir; **altın testler** Excel'in kayıtlı hesap değerlerine kilitler (`tests/golden`).
- Sayfa yapısı ve numaralandırma korunur; sol navigasyonda her öğenin Excel sayfa adı yazar.
- Etken kartları tek, veri odaklı şablondan üretilir (`content/core/factors/*.json`); "Neden?" paneli her sonucun hangi girdi, kural ve kütüphane sürümünden geldiğini gösterir.
- Modüller (Güneş Etkenliği, Kazadan Kaçınma) manifest sözleşmesiyle eklenir; içerik paketleri Ayarlar'dan JSON olarak yüklenir.
- Ayarlar (bilgi bankası, listeler, kural profilleri, katsayılar, referans veriler, tutarsızlık raporu) yönetici parolasıyla korunur ve sürümlenir.

## Yerel geliştirme

```bash
npm install
npm run dev            # http://localhost:5173
npm run build && npm run preview   # üretim derlemesi, http://localhost:4173
npm test               # Vitest: altın (v1 128 + ST-02/v2 19) ve birim testler
npx playwright test    # uçtan uca duman testi (Chrome gerektirir)
netlify dev            # Functions + Blobs ile birlikte (Netlify CLI)
```

Demo yönetici parolası: Functions çalışmıyorsa (yerel statik önizleme) `seres`; Netlify'da `ADMIN_PASSCODE` ortam değişkeni.

## Excel'den içerik üretimi (Faz 0)

```bash
python3 -m pip install openpyxl
npm run extract        # extract_workbook.py → scripts/extract/out/{core (v2), core-v1 (arşiv), gunes}
npm run build:content  # build_content.py + build_v2.py + build_yerlesim.py → content/, data/reference/, tests/golden/expected*.json, docs/excel-analysis.md, docs/excel-v2-degisiklikler.auto.md
npm run build:yerlesim # yalnız il/ilçe/mahalle-köy referansı (data/source/turkiye-il-ilce-mahalle-koy.json → data/reference/il-ilce.json, mahalle/*.json)
```

Betikler metinleri elle kopyalamaz; her alan Excel hücre referansıyla taşınır. İki Excel birlikte okunur: v2'den ST-02 kartları, Bil List giriş alanları, listeler, örnek dosya; v1 arşivinden sayfa 3/4/5/6/9Y kartları, eski kütüphane, hukuki metinler, delil kodları, sabitler ve (v2'de bozuk olduğu için) referans tablolar. ST-02 blok çözümleyici: `scripts/extract/lib/st02.py`; Grş 1 v2 alan haritası: `scripts/extract/lib/paths_v2.py`.

## Dizinler

| Dizin | İçerik |
|---|---|
| `scripts/extract/` | Çıkarım (openpyxl + ham XML: x14 veri doğrulama/koşullu biçim, köprü, çizim, dış bağlantı) ve içerik derleme betikleri, formül ayrıştırıcı |
| `content/core/` | Etken kütüphanesi: ST-02 (84 blok: 44 yol elemanı + 40 araç) ve v1 (178 etken: 105 canlı + 73 taslak; yol-cevre grubu legacy), listeler (261), kural profilleri (+`st02`), delil kodları, hukuki metinler, rapor meta, sabitler, örnek dosyalar (v2/v1), giriş alanları (v2/v1), Excel hücre haritaları (v1/v2) |
| `docs/excel-arsiv/` | Önceki Excel sürümü (v1, 10.10.2026) — `npm run extract` ikinci kaynak olarak okur |
| `content/modules/` | Modül içerikleri (güneş) |
| `data/reference/` | İl/ilçe (81 il, 973 ilçe) ve mahalle/köy/mezra (74.389, il başına parça) **güncel yerleşim listesinden** (`data/source/turkiye-il-ilce-mahalle-koy.json` → `scripts/extract/build_yerlesim.py`); il istatistikleri, ilçe nüfusu (2023, 973 ilçenin tamamı eşleşir), KGM trafik sayımı (4.097 kesim) Excel v1 arşivinden. Excel'in eski il→ilçe listesi `il-ilce-excel-v1.json` (arşiv). İl / ilçe merkez koordinatları `ilce-koordinat.json` (Wikidata, CC0; `/usr/bin/python3 scripts/extract/build_ilce_koordinat.py`) |
| `src/engine/` | Excel uyumluluk yardımcıları, kart motoru (v1 `factor.ts` + ST-02 `st02.ts`), durum kuralları, istatistik, seçiciler, rotalar, bağımlılık grafiği, kontroller |
| `src/modules/` | Modül sözleşmesi, kayıt defteri, Güneş ve Kaçınma modülleri, iskelet modüller |
| `src/pages/`, `src/components/` | Rotalar ve Etken Kartı / provenance bileşenleri |
| `netlify/functions/` | `auth-login`, `auth-admin`, `settings-get`, `settings-put`, `module-pack-upload` (Netlify Blobs) |
| `docs/` | `excel-analysis.md`, `excel-v2-degisiklikler.md` (+`.auto.md`), `test-rehberi-v2.md`, `tutarsizlik-raporu.md` (41 madde), `acik-sorular.md` (28 soru), `adr/ADR-001..006`, `screens/`, `excel-arsiv/` |

## Netlify dağıtımı

1. Depoyu Netlify'a bağlayın (`netlify.toml` build komutu `npm run build`, publish `dist`, functions `netlify/functions`).
2. Ortam değişkenleri: `ADMIN_PASSCODE` (yönetici parolası) ve `USER_PASSCODE` (bilirkişi parolası) — bkz. "Giriş ve roller". Netlify Blobs otomatik etkindir (`settings`, `packs` depoları).
3. SPA yönlendirmesi `netlify.toml` içinde (`/* → /index.html 200`); yenilemede 404 olmaz.
4. `netlify deploy --prod` veya git push ile yayın.

## Giriş ve roller

Uygulama iki kullanıcılı basit bir giriş kapısıyla korunur; oturum açılmadan hiçbir sayfa kullanılamaz (`/giris`'e yönlendirilir). Oturum tarayıcıda `seres-auth` anahtarında saklanır; üst şeritteki **Çıkış** düğmesi oturumu kapatır.

| Kullanıcı adı | Rol | Parola kaynağı (Netlify) | Çevrimdışı demo parolası |
|---|---|---|---|
| `admin` | `admin` — tüm sayfalar + **Ayarlar (Yönetici)** paneli (parola ekranı atlanır) | `ADMIN_PASSCODE` | `seres` |
| `bilirkisi` | `kullanici` — Ayarlar dışındaki tüm sayfalar; `/ayarlar` isteği `/dosya/giris`'e döner | `USER_PASSCODE` | `seres123` |

Akış: `src/store/authStore.ts` → `loginRequest()` (`src/lib/central.ts`) önce `POST /api/auth-login` (`netlify/functions/auth-login.ts`) çağırır; Function erişilemezse (yerel `vite preview`, 404, JSON olmayan yanıt) `DEMO_USERS` sabitindeki çevrimdışı hesaplar kabul edilir. Function 401 döndürürse çevrimdışı hesaplara düşülmez. Token, `_auth.ts` içindeki HMAC imzalı yükte `role` ve `username` alanlarını taşır; yönetici token'ı `ADMIN_PASSCODE` ile imzalandığı için `settings-put` tarafından doğrulanır, bilirkişi token'ı (`USER_PASSCODE`) yönetici uç noktalarında geçersizdir.

> Bu kapı bir demo mekanizmasıdır; üretimde Netlify Identity / OIDC önerilir (ADR-004).

## Yönetici ayarlarının yayını (tüm tarayıcılar)

Ayar katmanları: **paket varsayılanı** (Excel'den üretilen `content/`) → **merkezi yayın** (herkes) → **taslak** (yalnız yöneticinin tarayıcısı).

- Yöneticinin Ayarlar'da yaptığı her değişiklik önce taslaktır; menünün altında "Yayınlanmamış ayar değişikliği var" görünür.
- **Ayarlar › Yayın**: değişiklikler madde madde listelenir, her birine gerekçe yazılabilir; zorunlu yayın notuyla **Yayınla** merkezi depoya yazar (Netlify'da Blobs `settings`, yerelde `.local-data/settings/`). Her yayın tam anlık görüntü olarak `history/` altında da saklanır.
- Tüm kullanıcılar açılışta, sekmeye dönüşte ve 5 dakikada bir yayımlı sürümü okur (`src/lib/centralSync.ts`). Taslağı olan yöneticinin taslağı ezilmez.
- İki yönetici aynı anda yayınlarsa ikinci yayın 409 (çakışma) alır: "taslağı at, merkezdekini al" ya da bilinçli "üzerine yaz".
- Yerelde `npm run dev`, Netlify Functions'ın yerel karşılığını (`scripts/dev-api.ts`) çalıştırır; parolalar `.env` › `ADMIN_PASSCODE` / `USER_PASSCODE`, yoksa demo parolaları. `vite preview` statik olduğundan yayın orada çalışmaz.
- Yayın Excel'i ya da `content/` JSON dosyalarını değiştirmez; ayarlar çalışma anında paket içeriğinin üstüne biner. Kalıcı paket değişikliği için Excel güncellenip `npm run extract && npm run build:content` çalıştırılır.

## Yeni modül ekleme

1. `src/modules/<id>/index.tsx` içinde `ModuleManifest` (inputs/outputs/pages/hooks/reportSections) ve `ModuleDefinition` (Page, isteğe bağlı `suggest`, `ReportSection`) tanımlayın.
2. `src/modules/registry.ts` listesine ekleyin. Kayıt defteri sahipsiz girdi, döngü ve sürüm uyumsuzluğunu denetler.
3. Modül yalnızca Dosya deposundaki isimlendirilmiş alanlar üzerinden okur/yazar (`modules.<id>.*`); modüller birbirini import etmez.
4. Hesap fonksiyonlarını saf tutun ve altın testlerini `tests/golden` altına ekleyin.

Yalnız içerik (kod yok) için: `{ id, factors: FactorDef[], lists: {...} }` biçiminde JSON paketini Ayarlar › Modüller'den yükleyin.

## Durum

| Faz | Durum |
|---|---|
| 0 Analiz, çıkarım, içerik paketleri, ADR'ler | ✅ |
| 1 İskelet, tasarım sistemi, depo, motor, Etken Kartı, altın testler | ✅ |
| 2 Sayfa 2., 4 (çok varlıklı), 5, 6, 9Y, provenance, Bağ Haritası | ✅ |
| 3 Modül sistemi, Güneş (düzeltilmiş NOAA, araç başına θ, kart önerisi), Kaçınma | ✅ |
| 4 Ayarlar paneli, sürümleme, Netlify Functions/Blobs, içerik paketi | ✅ (profil matrisi düzenleme yeni paket sürümüyle) |
| 5 A4 belge modu, PDF/DOCX, Excel içe aktarma, demo modu, Lighthouse, Playwright, Netlify yayını | ✅ kod; canlı URL için Netlify hesabı gerekir |

## Test kullanıcıları (Ayarlar › Kullanıcılar)

Yönetici, **Ayarlar › Kullanıcılar** sekmesinden test kullanıcısı (kullanıcı adı + parola + not) ekler ve siler. Liste merkezi depodadır (Netlify Blobs `users`; yerelde `.local-data/users/`), tüm tarayıcılarda geçerlidir. Tabloda tanımlanma tarihi, ekleyen, son giriş ve **PDF rapor** sayısı (Rapor Önizleme'de "PDF / Yazdır" ya da Ctrl+P ile açılan her yazdırma penceresi bir kez) görünür.

- Test kullanıcıları "bilirkişi" rolündedir (Ayarlar'a giremez); token `USER_PASSCODE` ile imzalanır, bu yüzden Netlify'da `USER_PASSCODE` tanımlı olmalıdır.
- **Giriş geçmişi** (satırdaki "n giriş · n cihaz" düğmesi): her başarılı girişte tarih, IP, yaklaşık konum (Netlify geo), işletim sistemi / tarayıcı ve cihaz kimliği (kullanıcı başına son 100; yerleşik hesaplar dahil). MAC adresi web tarayıcısından okunamaz; cihaz, tarayıcıda saklanan rastgele kimlikle (`localStorage › seres-cihaz`) ayırt edilir. IP / konum kişisel veridir (KVKK bilgilendirmesi).
- Parola düz metin saklanmaz (PBKDF2-SHA256, tuzlu); sonradan görüntülenemez. Silinen kullanıcının açık oturumu bir sonraki denetimde (açılış / sekmeye dönüş) kapanır.
- Uç noktalar: `POST /api/auth-login`, `GET /api/auth-me`, `GET|POST|DELETE /api/users`, `POST /api/usage`. Ortak çekirdek `netlify/functions/_usersCore.ts` (yerel `npm run dev` aynı kodu kullanır). Statik önizlemede (`npm run preview`) kullanıcı deposu yoktur.

### Trafik memuru rolü ve bilirkişiye atama

Test kullanıcısının rolü (Ayarlar › Kullanıcılar): **Bilirkişi** (tam kullanıcı) · **Trafik Memuru** · **Personel** (eski, yeni hesapta sunulmaz; analiz eder, kaza tutanağı dışında çıktı alamaz — mevcut kayıtlar aynen çalışır).

- **Trafik Memuru** (`rol: 'veri-girisi'`; yeni dosyası kaza tutanağı olarak açılır): menüde yalnız Giriş · Kapak, Veri Girişi, Fotoğraflar · Kroki · Ekler, Bilirkişiye Ata ve Hesabım. Etken grupları, modüller, sonuç, bağ haritası, açıklamalar, rapor önizleme ve ayarlar kapalıdır; doğrudan adresle gidilirse Giriş'e yönlendirilir (`src/lib/yetki.ts`). Rapor çıktısı alamaz (`POST /api/usage` → 403 `kod: 'veri-girisi'`). Açık dosya kaza tutanağıysa hesap modülleri, Tutanak Önizleme ve çıktı açıktır; sunucu gönderilen kopyanın tutanak olduğunu denetler (`tutanakKopyasiMi`), PDF hakkı ve kütük aynen işler; Excel'e aktar / JSON yedeği düğmeleri gizli.
- **Atama** (`/atama`, `src/pages/AtamaPage.tsx`, `src/lib/atama.ts`): kayıt ve ekler sunucuya yüklenir, bilirkişi seçilir (+ isteğe bağlı not), `POST /api/atama` dosyayı ve eklerini bilirkişinin sunucu alanına **taşır** (dosyanın içine `atama {atayan, atanan, atanmaTarihi, durum, not}` yazılır). Veri girişi kullanıcısında yalnız "Atadığım dosyalar" izi kalır; o dosyaya yazma (`PUT /api/cases`, `/api/case-files`, geri yükleme) 423 ile reddedilir.
- **Bilirkişi**: atanan dosya Kayıtlı dosyalar listesinde "Yeni atanan — <atayan>" rozetiyle görünür; açınca durum iki tarafta "Bilirkişi inceliyor" olur. Raporu kendi hakkından üretir.
- **Yönetici**: Kullanıcılar sekmesinde "Dosya atamaları" kütüğü (kim, kime, ne zaman, durum; dosya adı / not gösterilmez).
- Uç nokta `/api/atama`: `GET` (atadıklarım / gelenler) · `GET ?islem=bilirkisiler` (yalnız veri girişi / yönetici; yalnız `username`, `ad`) · `GET ?islem=tumu` (yönetici) · `POST {caseId, hedef, not?, baseUpdatedAt?}` · `POST ?islem=goruldu {caseId}`. Atanabilir: yerleşik `bilirkisi`, `admin` ve rolü bilirkişi olan aktif, süresi dolmamış test kullanıcıları. Yetki kararları depodaki güncel role göredir. Çekirdek `netlify/functions/_atamaCore.ts` (cases / case-files uçlarını da sarmalar), test `tests/unit/atama.test.ts`, `tests/e2e/veri-girisi.spec.ts`.

### Hakim / hakime rolü

`rol: 'hakim'` hesabı bir mahkemeye bağlıdır (`mahkeme {il, no?, ad}`) ve yalnız **Mahkeme Dosyaları** ile Hesabım'ı görür (`src/layout/HakimKabuk.tsx`). Bilirkişi dosyayı "Mahkemede" aşamasına alınca, sunuştan önceki son rapor çıktısının dondurulmuş kopyası o mahkemenin hesabına açılır; hakim okur, SURET olarak indirir, gerekçe yazıp ek rapor ister. Kurallar: `docs/aktorler-ve-dosya-asamalari.md`.

- Öteki uçlar bu role kendiliğinden kapalıdır: `aktifOturum` hakim oturumunu yalnız `{ hakim: true }` diyen çekirdekte kabul eder.
- Uç nokta `/api/mahkeme`: `GET` (liste) · `GET ?sahip=&caseId=` (kopya) · `&ek=` (ek) · `POST ?islem=suret` · `POST ?islem=ek-rapor {sahip, caseId, gerekce}` · `GET ?islem=durum&caseId=` (dosyanın sahibi: hakim raporu görüyor mu). Dizin `cases` deposunda `mahkeme/<mahkeme>/<kullanıcı>/<dosya>`.
- Ek rapor isteği dosyanın aşama geçmişine sunucuda eklenir; bilirkişinin o sırada süren düzenlemesi çakışma sayılmaz. Test `tests/unit/mahkeme-ekrani.test.ts`, `tests/e2e/mahkeme.spec.ts`.

### Vatandaş sorgu sayfası (`/sorgu`)

Oturumsuz sayfadır; varsayılan **kapalıdır**. Ayarlar › Genel › Vatandaş sorgu sayfası'nda aydınlatma metni yazılıp açılır ve yayınlanır (`settings.vatandasSorgu`; sunucu yayımlı değeri uygular). Kurallar: `docs/aktorler-ve-dosya-asamalari.md`.

- Uç nokta `/api/sorgu` (`_sorguCore.ts`). Kod `x-sorgu-kodu` başlığında gider, adreste yer almaz; depoda SHA-256 özeti durur. Yanıt izin listesiyle kurulur: öteki tarafların adı sunucudan çıkmaz.
- Yayımlanan oranlar dosyada `sorguOranlari` alanındadır (`src/lib/sorguIstemci.ts` › `sonOranlar`); hizmet kapalıyken yazılmaz.
- Gönderiler `cases` deposunda `sorgu/g/…`, dosyaların içeriği bilirkişinin ek alanındadır; kabul edilince `ekler` listesine girer.
- Test: `tests/unit/sorgu.test.ts`, `tests/e2e/sorgu.spec.ts`.

## Kaza dosyaları sunucuda (kullanıcıya özel eşitleme ve yedek)

Dosyalar önce tarayıcıda (IndexedDB) kaydedilir; oturum gerçek bir sunucu hesabıyla açıksa (~3 sn sonra) kullanıcının kendi sunucu alanına da yüklenir (Netlify Blobs `cases`, güçlü tutarlılık; yerelde `.local-data/cases/`). Böylece tarayıcı temizlense ya da bilgisayar değişse de dosyalar kaybolmaz.

- **Giriş › Kayıtlı dosyalar**: her dosyada rozet — ☁ eşitlendi · ⟳ bekliyor · ⚠ çakışma · yalnız bu cihazda ("yükle") · yalnız sunucuda ("indir"; açınca indirilir) · sunucuda daha yeni ("güncelle"). "Son sunucu yedeği" zamanı; yedeği olmayan dosya ya da 24 saatten eski yüklenmemiş değişiklik varsa uyarı.
- **Çakışma** (dosya iki cihazda değişti): bu cihazdaki / sunucudaki / ikisi de (bu cihazdaki ayrı kopya olur). Sunucu her kayda kendi zamanını (`updatedAt`) verir; istemci dayandığı sürümü (`baseUpdatedAt`) gönderir, uyuşmazsa 409.
- **Silme**: bu cihazdan silerken sunucu yedeğinin de silinip silinmeyeceği sorulur. Sunucudan silinen dosya **Çöp kutusu**'nda 30 gün kalır (geri al / kalıcı sil).
- **Çevrimdışı**: bekleyen yüklemeler tarayıcıda (`localStorage › seres-esitleme:<kullanıcı>`) tutulur, bağlantı gelince artan aralıklarla yüklenir. Sunucu yoksa (statik önizleme, çevrimdışı demo girişi) uygulama eskisi gibi yalnız yerel çalışır ("çevrimdışı" notu).
- **Tümünü JSON olarak indir**: bu tarayıcıdaki tüm dosyalar tek JSON dizisi; "İçe aktar" ile geri yüklenir (bu cihazdaki daha yeni dosya ezilmez).
- **Gizlilik**: dosyalar kişisel veri içerir; yalnız sahibi okur/yazar (anahtarlar `u/<kullanıcı>/…`). Yönetici içerik göremez, yalnız kullanıcı başına dosya sayısını (`GET /api/cases?ozet=1`) ve anonim istatistik kayıtlarını alabilir (aşağıda). İçerik loglanmaz. Örnek dosya ve bu tarayıcıda başka kullanıcının kaydettiği dosyalar yüklenmez. Silinen test kullanıcısının dosyaları depoda kalır ama erişilemez.
- Sınır: dosya başına 5 MB (JSON). Ek içerikleri (fotoğraf, PDF) ayrı uç noktayla yedeklenir — aşağıdaki "Fotoğraflar ve ekler".

## Sistem istatistiği ve karşılaştırma sayfası

Sisteme kaydedilen **her** rapor ve tutanak anonim bir istatistik kaydı bırakır; menüde **Sistem İstatistiği** (`/istatistik`, bütün roller, tutanakta da açık) ve 1. bölümün istatistik sayfasında gösterilir. Mevcut rapora ve tutanağa hiçbir şey eklemez.

- **Kayıt** (`netlify/functions/_istatistikCore.ts`; `cases` deposu, `ist/<dosyaId>`): dosya her sunucuya kaydedildiğinde ve çıktı alındığında yazılır. Eksik ya da eski sürüm kayıtlar (önceki dosyalar, yedekten dönenler) istatistik istenince taranıp tamamlanır (istek başına 60). Anahtar dosya kimliği olduğundan yeniden kaydetme ve atama çift sayılmaz. Dosya silinse de anonim kayıt kalır; yönetici deneme kayıtlarını sayfadan çıkarabilir. Örnek dosya, kaza bilgisi girilmemiş dosya ve sunucuya hiç yüklenmemiş dosya sayılmaz.
- **Gizlilik** (`src/lib/sistemIstatistigi.ts`): ad, kimlik no, plaka, adres, dosya no, tam tarih ve kullanıcı adı alınmaz. Uç nokta yalnız toplam döner; listede olmayan elle yazılmış değerler "Listede olmayan" sayılır; sürücü dağılımları 3 kazadan az grupta gizlenir. Çıkarma kuralı değişince `KAYIT_SURUMU` artırılır.
- **Başlangıç verisi**: il ve Türkiye kaza toplamları 2025 il verisinden (`data/reference/il-tehlike-2025.json`; `scripts/extract/build_il_tehlike.py`) gelir; güncel toplam = başlangıç + sisteme girilen. 2025 tarihli kazalar yeniden eklenmez. Kitap1'deki ilçe ve yol kesimi kaza sütunları dolgu değerdir (2 ve 1), başlangıç alınmaz. Rapora giren Sayfa 2'deki Rn / Rt 2023 tablosunu kullanmaya devam eder.
- **Konum süzgeci**: il → ilçe → mahalle. Oranlar açık dosya hariç hesaplanır.
- **Ek sayfa**: tek A4 (`KarsilastirmaSayfasi`), `ekSayfaYazdir` ile yazdırma penceresinden ayrı PDF olur; yalnız bu sayfa basılır, rapor hakkından düşmez.
- Uç nokta `/api/istatistik`: `GET ?il=&ilce=&mahalle=&haric=` · yönetici `GET ?islem=kayitlar`, `POST ?islem=haric`. Test `tests/unit/sistem-istatistigi.test.ts`, `tests/e2e/sistem-istatistigi.spec.ts`.

## Fotoğraflar ve ekler

Excel'deki "Resimler Dosyasına Git" köprüsünün (yerel .docx) karşılığı (`docs/acik-sorular.md` #19).

- **Nerede**: dosya düzeyi ekler (olay yeri fotoğrafları, kroki, tutanak) menüde **Dosya › Fotoğraflar · Kroki · Ekler** (`/dosya/ekler`; Veri Girişi başlığında da bağlantı var) — `CaseData.ekler`. Karta özgü ekler kart başlığındaki **📎** düğmesinin açtığı **Ekler / kanıt** penceresinde — `FactorEntry.ekler`. İkisi aynı bileşeni kullanır (`src/components/EkListesi.tsx`): küçük resimler, büyük önizleme (← → / Esc), açıklama, "rapora ekle", sil; dosyalar sürükle-bırak ile de eklenir.
- **Yükleme** (`src/lib/ekler.ts`): JPEG / PNG / WebP (ve tarayıcı açabiliyorsa HEIC) tarayıcıda küçültülür: uzun kenar en çok 1600 px, JPEG kalite 0,82, beyaz zemin, EXIF / konum bilgisi atılır; özgün ad korunur. PDF ve diğer dosyalar olduğu gibi saklanır (dosya başına 10 MB; ham görsel 40 MB). Açılamayan HEIC için Türkçe uyarı verilir. Küçük resimler kayıtlı (küçültülmüş) görselden anında üretilir.
- **Saklama**: içerik IndexedDB `blobs` tablosunda (ek kimliğiyle), üst veri (`{ id, name, type, size, aciklama?, raporaEkle?, w?, h? }`) dosyanın içinde. Excel şablonu (veri şablonu) ekleri taşımaz; alanların hepsi isteğe bağlıdır.
- **Rapor** (`src/lib/rapor.ts › raporEkleri`, A4 önizleme ve DOCX aynı plan): **EKLER — FOTOĞRAFLAR** bölümü imzalı **Sonuç'tan hemen önce** yer alır (imza ekleri de kapsasın; "EK-1" olarak sona koymak yerine). Rapora eklenecek en az bir ek varsa Rapor İçeriği panelinde kutusu görünür ve varsayılan açıktır. Önce genel ekler, sonra rapordaki kartların ekleri (kart sırasıyla; rapordan çıkarılan kartın ekleri girmez). Görseller 1'den numaralanır, 2'li ızgarada (A4 sayfasında 4) "Fotoğraf n — <kart başlığı / Genel> — açıklama" alt yazısıyla; kartın rapor bloğunun altına "Ek: Fotoğraf n" satırı eklenir. Görsel olmayan ekler "Diğer ekler" tablosunda adıyla. DOCX'te görseller `ImageRun` ile gömülür (hücre kutusu 280×260 px'e sığdırılır, satır bölünmez); baytlar dışa aktarmadan önce IndexedDB'den (gerekirse sunucudan) okunup oluşturucuya harita olarak verilir (`buildDocxChildren(…, gorseller)`).
- **Sunucu yedeği** (`/api/case-files`, `netlify/functions/_caseFilesCore.ts`; Netlify Blobs `cases`, anahtar `u/<kullanıcı>/f/<dosya>/<ek>`; yerelde `.local-data/cases/u/…/f/` altında `.bin`): `PUT ?caseId=&id=` ham gövde · `GET ?caseId=&id=` · `DELETE ?caseId=&id=` · `DELETE ?caseId=` (dosyanın tüm ekleri). Yalnız sahibinin oturumu; ek başına 5 MB (aşan ek yalnız bu cihazda kalır, ⚠ rozeti). Sunulan tür görsel/PDF dışında `application/octet-stream`, her zaman `attachment` + `nosniff`. İstemci (`src/lib/ekDepo.ts`): dosya eşitlenebiliyorsa (kaza dosyası eşitlemesiyle aynı kural) ek ~2 sn sonra yüklenir; yüklenmemiş ekler IndexedDB'de işaretsiz kalır ve çevrimdışıyken artan aralıklarla yeniden denenir. Silinen ek sunucudan da silinir; dosya çöp kutusundan kalıcı silinince tüm ekleri de silinir (30 gün sonunda kendiliğinden temizlenen çöp kutusu kayıtlarının ekleri şimdilik depoda kalır). Başka cihazdan gelen dosyada yerelde olmayan ek, gösterileceği / rapora gireceği an indirilir. İçerik loglanmaz.
- Uç nokta: `GET /api/cases` (liste) · `GET ?id=` · `PUT {case, baseUpdatedAt}` · `DELETE ?id=` (çöp) / `&kalici=1` · `POST ?id=&islem=geriYukle`. Çekirdek `netlify/functions/_casesCore.ts`, istemci `src/lib/caseSync.ts` (+ saf mantık `caseSyncMerge.ts`), test `tests/unit/cases-sync.test.ts`.

## Kullanım rehberi ("Seresler Bilirkişilik Sistemi nasıl kullanılır?")

- Ana sayfadaki düğme bölüm listesini, üst çubuktaki **?** bulunulan sayfanın bölümünü açar. Tur sayfaya gider, anlatılan yeri vurgular; kaza dosyasına yazmaz. İlerleme tarayıcıda (`seres-rehber`), açık tur sekmede (`seres-rehber-acik`) saklanır.
- Metinler `src/lib/rehber/icerik*.ts`, sözleşme `tipler.ts`, durum ve role göre süzme `durum.ts`, ekran `src/components/Rehber.tsx`. Yerler `data-rehber` / `data-testid` ile bulunur.
- Yeni sayfa ya da modül eklenince rehber bölümü de yazılır (`tests/unit/rehber.test.ts` eksik bölümü yakalar). `tests/e2e/rehber.spec.ts` her adımın yerini ekranda arar; bir yeri kaldıran ya da adını değiştiren kod bu testi düşürür.

## Ortak tespit ve tedbir listesi

Kartlardaki **6. Somut tespitler** ve **8. Tedbir alma durumu** listeleri kullanıldıkça oluşur. Bir bilirkişinin elle eklediği kayıt o kartın listesine girer, bütün bilirkişiler sonraki dosyalarda seçebilir. Kartta en çok kullanılan üç kayıt durur; **+ Tespit ekle / + Tedbir ekle** tam listeyi açar, orada yoksa yazılıp eklenir. ST-02 kartlarının kendi hazır listesi yerinde kalır.

- Listeler karta özeldir. Aynı kayıt (büyük / küçük harf ve sondaki nokta ayırt edilmez) yinelenmez, kullanım sayısı artar.
- T.C. kimlik no, plaka, telefon, e-posta ya da dosyadaki kişi adı geçen metin yalnız dosyaya yazılır, listeye girmez. Bilirkişi "Listeye de kaydet" işaretini kaldırabilir.
- Kaydı ekleyen kişi ya da yönetici siler; dosyalardaki seçimler değişmez.
- **Kim görsün?** Ayarlar › Listeler'in başındaki ayar (`settings.elleEklenenler`): `ortak` (varsayılan) herkes, `ozel` yalnız ekleyen. Kuralı sunucu yayımlı ayara göre uygular. Özelken eklenen kayıt işaretlidir, ayar sonradan `ortak` yapılınca da açılmaz. Ortakken eklenmiş kayıtlar ayar `ozel` olunca yalnız ekleyene kalır; yeniden `ortak` yapılınca geri gelir.
- Yönetici bütün kayıtları (özel olanlar dahil, ekleyenin adı olmadan) Ayarlar › Listeler'de görür; **Sisteme ekle** kaydı kartın kendi listesine alır, **Yayınla** ile herkese gider.
- Sunucu: `/api/ortak-liste` (`_ortakListeCore.ts`), `settings` deposunda `ortak-liste`; yönetici yedeğine girer. Bağlantı yoksa kayıt tarayıcıda bekler (`src/lib/ortakListe.ts`).

## Kart listelerinin düzenlenmesi (27.12.2026)

Kartlardaki **6. Somut tespitler**, **7. İnceleme durumu**, **8. Tedbir alma durumu** ve **9. Delil kodlaması** başlıklarının yanındaki **✎** (yalnız yönetici) Ayarlar › Listeler'de o kartın listesini açar: tek tek eklenir, düzenlenir, sıralanır, silinir ya da toplu yapıştırılır (`kod | metin`; delilde `kod | inceleme alanı | kaynak`; Excel sütunları da olur).

- Kod `src/lib/kartListeleri.ts`: ST-02 kartında `st02.*`, öteki kartlarda `kartListeleri.*` (`contentOverrides`). Liste değişikliği kartın durumunu etkilemez.
- Karta bağlı genel delil kodları aynı yerde listelenir, Ayarlar › Delil Kodları'nda (`?kart=…` süzgeciyle) düzenlenir.

## 7–10. bölüm metinlerinin düzenlenmesi (27.12.2026)

Normatif Kurallar, Kazadan Kaçınma, Suçun Nevi ve Kaza Hareketleri ile Tespit, Kanaat ve Kusur Oranları sayfalarındaki **✎** (yalnız yönetici) ilgili metni Ayarlar'da açar. Tanımlar `src/lib/kusurMetinleri.ts`; değişiklik `settings.listOverrides['kusur:<grup>.<taraf>']` altında taslaktır, **Yayınla** ile herkese gider.

- **Tarafa göre ayrı** (sürücü, yaya, yolcu, kurum, kuruluş): normatif panel başlıkları, suçun nevi soruları, kaza hareketleri, hareket puan adları, inceleme delilleri, 9. bölüm başlıkları. Kaçınma manevraları sürücü / yaya / yolcu, kaçınma senaryoları kurum / kuruluş için ayrıdır.
- **Ortak**: suçun nevi puan ve sınıf adları, normatif seviye adları, şiddet düzeyleri, sayfa ve rapor metinleri, TCK 22 / 137.
- Satır sayısı sabit listelerde yalnız yazı değişir: cevaplar dosyada sıra ya da kodla (`sucunNevi[i]`, `kazaHareketi['1.1']`, `senaryoPuanlari[k]`) durur. Boş satır varsayılana döner. Delil ve TCK listeleri serbesttir.
- Düzenlenemeyenler (hesap bunlara bağlı): ASLİ / TALİ KUSUR / KUSURSUZ, Evet / Hayır / Belirsiz / Aranmadı, bilgi süresi ve çarpanları, sınıf bantlarının sınırları, senaryo puanları.
- 7. bölümdeki kural listeleri Bilgi Bankası › Normatif kurallar'da (`?normatif=<liste>`) düzenlenir; rapordaki üst başlık, dayanak, not ve grup başlıkları da oradadır (`normatifOverrides`).
- Kurum kaza hareketlerinde kaynakta iki kez geçen 1.1 kodu 1.1 ve 1.2 olarak ayrıldı; eski dosyada verilen puan 1.1'de kalır.

## İstatistik sayfasındaki metin blokları (26.12.2026)

**Kazanın Yeri, Zamanı ve İstatistik › Metin blokları (seçilebilir)** 24 bloktan oluşur (`content/core/knowledge/istatistik-metinleri.json`); her bloğun seçenekleri `ist-<kimlik>` listesindedir. Yönetici blok başlığının yanındaki **✎** ile Ayarlar › Listeler'de o listeyi açar: seçenek ekler, siler, sıralar, Excel'den toplu yapıştırır ve **Blok başlığı** alanından başlığı değiştirir. Değişiklik öteki listeler gibi taslaktır, **Yayınla** ile bütün kullanıcılara gider.

- Başlık `settings.textOverrides['istatistik.baslik.<kimlik>']` altında tutulur; boş ya da varsayılanla aynı bırakılınca kayıt silinir. "Varsayılana dön" başlığı ve seçenekleri birlikte geri alır.
- Dosyadaki seçimler `istatistik.metinSecimleri[<kimlik>]` altındadır. Eski dosyalarda anahtar başlığın kendisiydi; `normalizeCase` bunları kimliğe taşır, yazımı düzeltilen seçenekleri yenisine çevirir (`src/lib/istatistikMetinleri.ts`).
- Seçili bir metin sonradan listeden kaldırılır ya da adı değişirse dosyada **listede yok** notuyla işaretli kalır; işareti kaldırılınca dosyadan çıkar.
- Sonu iki noktayla biten seçenek grup başlığı gibi koyu görünür, yine seçilebilir. Seçimler şimdilik rapor çıktısına girmez.

## Kurumlar ve Kuruluşlar tespiti (`src/modules/kurum-tespit`)

- İki sayfa, tek hesap: tür seçilir → kalemlerin gerekliliği (Zorunlu / Önerilen / Kapsam dışı) → saha durumu, olasılık × şiddet (1–25) → düzey, müdahale kademesi, hazır mütalaa. Kaynak: ST02.04.33.02 Excel'i; kuruluş kalemleri başlangıç önerisidir.
- Puan yalnız eksik / uygunsuz kalemde hesaplanır; Aranmadı eksik sayılmaz. 4. kademe (proje) yalnız girilen sayım ya da kaza sayısından doğar. Kalem puanlarının toplamı (× `sorumluluk.tespitKatsayisi`; kuruluş için `kurulusKatsayisi`; varsayılan 140 ÷ 25 = 5,6 ile sürücü maddesine eşit ağırlık, KD varsayılanı `kurumKd` 1; suret kendi değerlerini `rapor.kurumHesabi`nda taşır) kusur puanı olarak Tespit, Kanaat ve Kusur Oranları'na gider (`kusur.ts`): aynı ad kaçınma sayfasında varsa onun temel puanı olur (elle yazılan geçerli), yoksa kendi tarafı açılır: önce Suçun Nevi ve Kaza Hareketleri'nde görünür, orada cevap girilince kusur tablosuna geçer (`Taraf.bekliyor`). Aynı kurumun kayıtları sayfa ve yazım farkına bakmadan tek taraftır (`kimlik.ts`; suret işareti `rapor.ayniKurum`). `rapor.tespitKusuru` işareti olmayan suretler eski oranlarla kalır.
- Öneriler Veri Girişi ve 2. bölüm kartlarından gelir (`oneri.ts`), uygulanmadan yazılmaz.
- Rapora yalnız istenince girer (`SECILINCE_GIREN`); tutanakta kapalıdır.
- Yönetici: metinler Listeler sekmesinde (`tespit-*`), kalemler, gereklilik ve eşikler Katsayılar'da (`settings.kurumTespit`, yalnız farklar).
- **Rapor numaraları** `src/lib/raporNumara.ts`'te verilir: yalnız rapora giren bölümler ve kartlar sayılır, atlama olmaz. `rapor.numaralama` işareti olmayan eski suretler alındıkları günkü numaralarla kalır.

## Rapor menüsü 7–13 ve kişi kartları (22.12.2026 test geri bildirimi)

- Menü: **7. Kurumlar**, **8. Kuruluşlar**, **9. Normatif Kurallar** (`/analiz/normatif/:kisi`), **10. Kazadan Kaçınma Senaryoları** (`/modul/kacinma/:kisi`), ikisinde de sürücü / yaya / yolcu / kurum / kuruluş alt sayfaları; **11. Suçun Nevi ve Kaza Hareketleri** (`/modul/sucun-nevi`), **12. Tespit, Kanaat ve Kusur Oranları** (`/modul/sorumluluk`), **13. Ek Bilirkişiler**. Raporda normatif kurallar yaya kartlarından sonra gelir.
- Kurum ve kuruluş normatifleri aynı dosya kaydını (`normatif`) paylaşır: elektrik ve PTT panoları kuruluş, gerisi kurum.
- Sürücü / yolcu / yaya kartı Veri Girişi bilgisiyle başlar (`FactorDef.veriAlanlari`) ve araç kartının bölümlerini taşır (`entry.st02`). Araç Ek Tespitleri ve 2.2 Saat / Dakika da aynı düzendedir. Bu kartlarda durumu nedensellik derecesi belirler (profil `st02`, 22.12.2026); İnceleme Durumu bulgudur. Derece boşsa durum boştur.
- Durumu hangi seçimin belirlediği profilin `input` alanından gelir (`src/engine/durumKurali.ts`). Excel kuralı kartın `oncekiKural` alanındadır: `rapor.durumKurali` işareti olmayan eski suretler onunla değerlendirilir (`suretIcin`).
- Durumu belirleyen seçim bütün kartlarda Tanım'ın yanında, telefonda altındadır (`src/components/DurumSecimi.tsx`).
- Kart sırası, kaldırılan / boşaltılan kartlar ve durum kuralı: `scripts/extract/urun_sahibi_kararlari.py`.

## Nedensellik derecesi: Aranmadı → ÖZEL İNCELEMELİ
Olayla illiyet bağına işaret eden bulgu olmadığı için araştırılmayan husus. Durumu gri **ÖZEL İNCELEMELİ**'dir (`st02` profili); ETKEN / İNCELENMELİ sayacına girmez, ek dosya, tespit yöntemi ve sorumlu istemez.
- Raporda Rapor Önizleme › Durum filtresi › "ÖZEL İNCELEMELİ (Aranmadı)" ile gösterilir / gizlenir; "Aranmadı kartları" ayarı bu kartlara uygulanmaz.
- Hazır mütalaa: "Sürücü …’ün … yönünden bu kazada etken olmadığı kanaatine varılmakla birlikte … kesin kanaat bildirilememiştir."; ad, plaka ve başlık dosyadan gelir (`src/lib/mutalaaTaslagi.ts › arastirilmadi`).
- Derece seçilmemiş yol / araç kartında da hazır mütalaa gelir: yalnız kaydedilen sınıf, tespit ve inceleme durumunu aktarır, olayla bağ konusunda sonuç bildirmez; kutunun altında derecenin eksik olduğu yazar. Çelişen seçimlerde metin yazılmaz, nedeni gösterilir.

## Rapor türü → sistem düzeni (kaza tutanağı)
Sistemin düzenini Giriş'teki **rapor türü** belirler; kararın tek yeri `src/lib/raporTuru.ts`. Adında "TUTANAK" geçen tür tutanak düzenini açar, öteki bütün türler rapor düzenindedir.
- Giriş'te mahkeme / bilirkişi alanları yerine trafik büro, tutanak no, personel ve sicil no (`dosya.trafikBuro / tutanakNo / tutanakPersoneli / tutanakSicilNo`); öteki alanların kaydı silinmez.
- Veri Girişi'nde "Taraflar ve Görevlendirme" gizlidir; **Rapora çevir** düğmesi (`src/components/RaporaCevir.tsx`) aynı dosyayı bilirkişi raporu yapar ve bu sekmeyi açar.
- Hesap modülleri (güneş, görüş / fren izi / hız, istatistik, ayna, kavşak, iz, kemer, sürücü) isteğe bağlıdır; sonuçları tutanağa yalnız önizlemede işaretlenirse yazılır. Kaçınma ve kusur kapalıdır.
- Analiz yolları Giriş'e yönlenir.

### Veri Girişi → modüller

Modülün kendi alanı doluysa o geçerlidir; boşsa Veri Girişi'ndeki değer kullanılır ve kaynağı gösterilir. Araç hızı ve fren izi `src/engine/aracOlcu.ts` ile okunur ("70", "70,5", "70 km/sa"; aralık okunmaz). Kusur puanını etkileyen normatif araç hızı kendiliğinden doldurulmaz; Normatif Kurallar › Sürücü'de (motosiklet ve park listeleri) "Bu hızı yaz" düğmesiyle yazılır, bandın değişip değişmeyeceği düğmenin yanında yazar. Çıktının içeriği `src/lib/tutanak.ts` (A4, Word, UYAP ortak).
- Trafik büro önerileri: Ayarlar › Listeler › Trafik büro müdürlüğü (`{İL}`, `{İLÇE}` yer tutucuları).

## Sorumluluk Puanlaması modülü

Kaynak `Trafik Kazası Bilirkişiliği 001.xlsb` (TKSR · SKKİ · KŞDZ · KNAT; Excel analizi `docs/sorumluluk-puanlamasi.md`, metinler `scripts/extract/build_sorumluluk.py` → `content/modules/sorumluluk/content.json`).
Zincir: **normatif kurallar** (7. bölüm; N) → **Kazadan Kaçınma** (temel puan boşsa normatif toplamdan; S) → **suçun nevi** (7 soru, Evet 5 … Hayır 1) + **kaza hareketleri** (5 madde) → çarpan Ç = ORT × 0,05 → **kanaat puanı** S·(1 + KD·Ç) − S·W/100 → (şiddet ağırlıklı) **hesaplanan %** ve ASLİ / TALİ durumu.
- Taraflar: sürücüler, Kazadan Kaçınma'daki sorumlu kurumlar, normatifi doldurulmuş yayalar ve elle eklenen taraflar.
- Bilirkişi her taraf için **son oranı** girer (toplam %100 denetlenir; "Hesaplanan oranları aktar" yuvarlayarak doldurur). Son oranlar tamamsa rapor ve durum etiketleri bunlara göre.
- **Rapora ekle** anahtarı (modül sayfası ya da Rapor Önizleme › Rapor İçeriği): "Sorumluluk ve Kusur Oranları" bölümü Sonuç'tan önce.
- Ayarlar › Katsayılar: çarpan katsayısı ve KNAT anahtarları (çarpan, KD, şiddet ağırlıklı). Excel hataları tutarsızlık #55–62. Altın test `tests/golden/sorumluluk.test.ts`.

## Güneş Etkenliği — Veri Girişi bağlantısı

Güneş modülü verisini Veri Girişi'nden alır (tek kaynak; modül sayfasında değiştirilen değer Veri Girişi'nde de değişir):
- **1. Kaza Yer ve Zamanı › Kaza yeri adresi ve konumu** (`src/components/adres/KazaYeriGirisi.tsx`): aramalı il / ilçe (`dosya.il` / `dosya.ilce`, Türkçe harf duyarsız), mahalle / köy (`dosya.mahalle`; eski dosyalarda boşsa `kazaYeri.mahalle` önerilir), cadde / sokak (`kazaYeri.caddeSokak`), no / km / mevki (`kazaYeri.noKmMevki`); 1.7 Adres (`kazaYeri.adres`) parçalardan kendiliğinden oluşur, elle düzeltilebilir (elle yazılmış / eski adres korunur). Koordinat (`kazaYeri.konum`, 6 ondalık; "40,0186, 32,3404" yapıştırılabilir), "Konumumu kullan" (cihazın şu anki konumu; isteğe bağlı), Leaflet haritası (tıkla / sürükle; il / ilçe seçimi haritayı yerel `data/reference/ilce-koordinat.json` tablosundan ortalar — dış istek yok; Leaflet tembel yüklenir). Çevrimiçi adres arama (OpenStreetMap Nominatim: koordinattan adres / adresten koordinat) yalnız Ayarlar › Genel › "Kaza yeri adresi ve konum" açıksa ve yalnız düğmeyle, bildirimle; varsayılan **kapalı** (koordinat / sokak adresi üçüncü tarafa gider). Saf yardımcılar `src/engine/adres.ts`. Tarih ve saat de bu sekmeden.
- **Yol, Çevre › Yolun dikey eğimi › Koordinattan yaklaşık boyuna eğim** (2.14.2 kartında da): `src/engine/egim.ts` (hesap), `src/lib/egimVeri.ts` (açık yükseklik ve yol hattı karoları; anahtar gerekmez), `kazaYeri.egimTahmini`. Doğal arazinin yaklaşık eğimidir; köprü, viyadük, tünel, yarma ve dolguda yanlış olabilir. Rapora yalnız işaretlenirse not olarak girer. Ayarlar › Genel'den kapatılır.
- **Araçlar › seyir bilgisi**: seyir yönü (°) ve hız (`araclar[i].seyirYonu`, `araclar[i].hiz`); araç sayısı Veri Girişi'ndeki araçlar kadardır. Haritadaki oklar seyir yönünü değiştirir.
- Veri şablonunda konum Dosya sayfasında, seyir yönü / hız Araçlar sayfasında. Hesap `src/modules/gunes-etkenligi/compute.ts`.

## Emniyet Kemeri İncelemesi modülü

`src/modules/emniyet-kemeri/` (sorular ve puanlar `alanlar.ts`, hesap `compute.ts`, rapor `rapor.ts`). Veri kişide durur: `suruculer[i].kemer`, `yolcular[i].kemer`. Form Veri Girişi › Sürücüler / Yolcular ve modül sayfasında aynıdır.
- Sistem durumu, kullanım bulguları ve bilirkişi kanaati ayrıdır; kanaat cevaplardan üretilmez. Risk puanı kusurlu cevapların ortalamasıdır, kusur oranı değildir.
- Sürücü / yolcu emniyet kemeri ve aracın emniyet kemeri kartlarına öneri verir. Excel'deki hatalar: tutarsızlık #66–70.

## Kaza Krokisi

`/dosya/kroki` (`src/pages/KrokiPage.tsx`). Kroki sistemde çizilir ya da dosya olarak yüklenir; ikisi birlikte `caseData.kroki` içinde saklanır, çıktıya `kaynak` ile seçilen girer.
- `src/lib/kroki/model.ts`: öğe türleri, kayıttan okuma (`krokiOku`: her sayı sınırlanır, tanınmayan öğe atılır), düzenleme hesapları. Ölçüler metredir. `src/lib/kroki/cizim.ts`: tek SVG çizicisi; ekran, PDF, Word ve UYAP aynı çizimi kullanır (Word / UYAP için PNG'ye çevrilir).
- **Yolu haritadan getir** (`src/components/kroki/HaritadanYol.tsx`, `src/lib/kroki/harita.ts`): `kazaYeri.konum` çevresindeki yollar OpenStreetMap verisinden (eğim hesabıyla aynı kaynak: `lib/egimVeri` › `yollariGetir`), seçili alan genişliği kadar gelir. Haritadan yolun şekli, adı ve tek yön bilgisi; Veri Girişi'nden şerit sayısı, bölünmüş yol / refüj, kaldırım, yaya geçidi, ışık ve hız levhası alınır. Veri Girişi yalnız kaza yerine en yakın yola uygulanır (kaldırım bütün yollara). Koordinat yolun dışına en çok 25 m düşüyorsa çizim yola ortalanır ve bu yazılır. Sunucu kesin koordinatı görmez. Ayarlar › Genel › Kaza yeri adresi ve konum'daki açık veri izniyle kapanır.
- Gelen yollar `hat` (noktalı yol) öğesidir, her noktasından düzenlenir; kavşaklar kayıtlı değildir, yollar kesiştikçe çizim sırasında kurulur (`src/lib/kroki/yolAgi.ts`). Haritadan gelen öğeler `harita: true` taşır; yeniden getirince yalnız onlar yenilenir, çıktıya kaynak notu düşer.
- Rapora ve tutanağa yalnız `rapor.bolumler.kroki === true` ise, eklerden hemen önce girer. Çizimin altına "ölçeksizdir, temsilîdir" yazılır.
- Yeni öğe türü: `TANIM` satırı ve `cizim.ts` › `govde` + `sinir`.

## Araç Hasar Şeması modülü

`src/modules/arac-hasar/`: parça tabloları ve tahminî değerler `veri.ts`, hesap `compute.ts`, SVG çizimleri `sema.ts`, rapor `rapor.ts`, form `ui.tsx`. Veri araçta durur: `araclar[i].hasar`. Form Veri Girişi › Araçlar ve modül sayfasında aynıdır. Kaynaklar ve sınırlar: `docs/moduller/arac-hasar.md`.
- Şema araç cinsinden gelir (12 tür), elle değiştirilebilir; işaretler şema başına saklanır. Çekici + yarı römorkta iki şema vardır.
- Hasar payı = Σ parça payı × en ağır hasar türünün ağırlığı. **Paylar ve ağırlıklar tahmindir**; sonuç onarım bedeli değildir. Yönetici Ayarlar › Katsayılar'da değiştirir (`settings.hasar`, yalnız farklar).
- Rapora ve tutanağa yalnız seçilince girer (`rapor.bolumler['modul-arac-hasar']` / `['tut-modul-arac-hasar']` `true` ise).
- Sistem istatistiğinde dört alan: hasar payı grubu, hasarlı bölge, parça, tür. Kayıtta ham işaretler durur; pay grubu yayındaki katsayılarla hesaplanır. `veri.ts` ve `compute.ts` sunucuda da çalışır: `@/` yolu içermez.

## Sürücü Yaşı, Cinsiyeti ve Boyu modülü

Kaynak `modulsxls/` (ST-02.4.14 yaş ve fizyo-risk, 4.15 cinsiyet ve ergonomi, 4.16 boy ve antropometri). `src/modules/surucu-fizyo/` (alanlar ve çeklistler `alanlar.ts`, Excel formülleri `compute.ts`, rapor `rapor.ts`). Veri sürücüde durur: `suruculer[i].fizyo.{yas,cinsiyet,boy}`; doğum tarihi, cinsiyet, boy, kaza tarihi ve gün durumu Veri Girişi alanlarından okunur (modülde düzenlenince aynı alana yazılır).
- Her bölüm kapalı başlar (`acik`); doldurmadan kapatılabilir, girilenler saklanır. Rapora yalnız açık ve "Rapora ekle" (`raporaEkle`) işaretli bölümler girer; veri yetersizse Excel'in "veri yok" metni basılır.
- Nedensellik, KÇ, inceleme ve delil kodlarını bilirkişi seçer. v1 kartlarına (5.1 cinsiyet-yaş, 5.2 boy-kilo) mütalaa önerir; 5.1 kartına reşitliğe göre Var / Yok da önerir (kartın Excel kuralıyla aynı). Excel tutarsızlıkları #71–81 (hepsi çözüldü): üç bölümde ortak nedensellik / KÇ / inceleme / delil ölçekleri, cinsiyet ↔ boy kokpit çapraz denetimi ve ehliyet yaşı denetimi.

## Görüş Mesafesi – Fren İzi – Hız modülü

Kaynak `Gorus_Mesafesi_Fren_Izi_Hiz_Analiz_Sistemi.xlsx` (içerik: `scripts/extract/build_gorus_fren_hiz.py` → `content/modules/gorus-fren-hiz/content.json`; `build:content` adım [6b]).
- **Girdiler**: Veri Girişi › Sürücüler › sürücü başına görüş mesafesi, fren izi, kamera mesafesi / zaman aralığı (mavi) ve μ, tepki süresi, eğim (sarı; boşsa Ayarlar › Katsayılar varsayılanı, tepki süresi sürücünün reaksiyon süresi girilmişse ondan).
- **Sürtünme katsayısı μ sistemce belirlenir** (veri girişinde yazılmaz): sürücünün aracının cinsi (5.1; sürücü i ↔ araç i) → araç grubu satırı, 3.5 Yol yüzeyi (boşsa 2.3 Hava durumu) → yüzey koşulu sütunu. Tablo Ayarlar › Katsayılar › "Sürtünme katsayısı μ" (araç grupları, araç cinsi atamaları, yüzey / hava eşlemeleri, değerler). Paket değerleri literatür taslağıdır; Karayolları tablosuyla doğrulanınca "Değerler doğrulandı" işaretlenir. Eşlenemeyen durumda yedek μ ve uyarı. Kod: `src/modules/gorus-fren-hiz/mu.ts`.
- **Sonuç ve detay inceleme**: 1. Kazanın Yeri, Zamanı ve İstatistik sayfası (ve Modüller › Görüş – Fren İzi – Hız): Açıklamalar (11 madde), Excel tablosu (I–Q birebir), sürücü başına dayanak / doğrulama kayıtları, Hız Kontrol Tablosu.
- **Rapor**: "1. Kazanın Yeri ve Zamanı"nın ardından modül bölümü. Ayarlar › Modüller'den kapatılabilir. Excel'e özgü durumlar tutarsızlık #50–54.
- Altın test `tests/golden/gorus-fren-hiz.test.ts` (Excel önbellek değerleri).

## Etkili olabilir işareti (Veri Girişi)

Veri Girişi'ndeki her maddenin altında **"Etkili olabilir"** kutusu vardır (taraf / görevlendirme bilgileri hariç). İşaretlenen madde:
- kendi kartı varsa (ör. 2.1 Gün Durumu) kartın üstünde sarı uyarı: *"Bu maddenin kazada etkili olabileceği, veri girişini yapan kişi tarafından değerlendirilmiştir."*; kart şeridinde ⚠;
- ilgili bölüm sayfasının (Yol ve Çevre, Sürücü n, Yaya n …; yer-zaman için 1. Kazanın Yeri) üstündeki özet kutusunda listelenir.

İşaret durum sonucunu (ETKEN vb.) değiştirmez. Dosyada `caseData.etkili` (somut alan yolları) olarak saklanır; veri şablonunda "Etkili Maddeler" sayfası. Kod: `src/engine/etkili.ts`, `src/components/EtkiliUyari.tsx`.

## Tutanaktan doldur (PDF / tarama / fotoğraf okuma)

**Giriş · Kapak › Tutanaktan doldur**, resmî "Ölümlü/Yaralanmalı Trafik Kazası Tespit Tutanağı"nı tarayıcıda okur, bulduklarını listeler, yalnız işaretlenenleri açık dosyaya yazar. Belge sunucuya gitmez. Kod `src/lib/tutanakOku/` altındadır ve yalnız pencere açılınca yüklenir:

- `sablon.ts` formun basılı sözcükleri (çapa) ve doldurulan kutuların yerleri; form değişirse yalnız bu dosya değişir. `kodlar.ts` seçenek numaralarının karşılığı.
- `hizala.ts` okunan sayfayı şablona oturtur (kayma, ölçek, eğim, perspektif). Metinli PDF (`pdfjs-dist`) ve görüntü (`tesseract.js`, Türkçe) aynı kutuları kullanır. Belgede metinli form sayfası varsa kalan görüntü sayfaları fotoğraf sayılır; hiç yoksa bütün sayfalar görüntüden okunur.
- `goruntu.ts` / `gorselOku.ts` eğimi ve gölgeyi giderir, kutuları tek tek kesip okur. Emin olunamayan bilgi işaretsiz gelir; her satırda kutunun resmi gösterilir.
- `coz.ts` öneri listesini, `aktar.ts` yazma planını kurar: dolu alan kendiliğinden değişmez, aynı plaka / kimlik no / ad kendi kaydına eşlenir. Tutanaktaki kusur kanaati ve yalnız yılı yazan doğum tarihi aktarılmaz, bilgi olarak gösterilir.
- Tesseract dosyaları sitenin `/ocr/<sürüm>/` klasöründen gelir (`scripts/ocr-dosyalari.ts`); paket güncellenirse `ocrYolu.ts` de değişmelidir.

Sınama verisi uydurmadır (`tests/fixtures/tutanakOrnegi.ts`); gerçek tutanak depoya konmaz.

## SERES veri şablonu (Excel ile dosya taşıma)

Bir Dosyanın tamamı (Giriş ve Veri Girişi alanları, araç / sürücü / yaya / yolcu, tüm etken kartları, normatif kurallar) tek bir `.xlsx` ile taşınır (`src/lib/veriSablonu.ts`).

- **Giriş · Kapak › Excel'e aktar**: açık dosyayı şablon olarak indirir. **Excel'den içe aktar**: şablonu (Bilgi!A1 = "SERES VERİ ŞABLONU") ya da EĞİTİM 001 düzenini otomatik tanır.
- Örnekler: `ornek-dosyalar/SERES_ornek_dolu.xlsx` (tüm alanlar, 293 kart girişi, tüm normatif listeler dolu) ve `ornek-dosyalar/SERES_veri_sablonu_bos.xlsx`. Yeniden üretmek için `npm run sablon` (içerik değişince çalıştırın).
- Sayfalar: Bilgi, Dosya, Araçlar, Sürücüler, Yayalar, Yolcular, Kartlar, Normatif, Normatif Ayar, Listeler. Sütunlar başlık adına göre okunur; çoklu değerler ` ; ` ile ayrılır.
