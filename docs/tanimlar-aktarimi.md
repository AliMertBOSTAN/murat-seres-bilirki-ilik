# Tanımlar.xlsx → bilgi bankası (19.12.2026)

Kaynak: `Tanımlar.xlsx` › Sayfa1 (40 satırlık 84 blok + eski şablon satırları). 84 bloğun tamamı bir kartla eşleşti.
Eşleme: `scripts/bilgi/tanimlar_2026_12_19.py` (her hücre beklenen ilk sözcüklerle doğrulanır) → katman: `data/source/bilgi-bankasi/2026-12-19-tanimlar.json` (260 kayıt, 47 kart).

## Sonuç

| | Önce | Sonra |
|---|---|---|
| Yol ve çevre: açıklaması olan seçenek | 36 / 697 | 116 / 697 |
| Araçlar: açıklaması olan seçenek | 5 / 1817 | 43 / 1817 |
| Seçilebilir tedbiri olan kart | 2 / 92 | 13 / 92 |

## Kaymış / yer değiştirmiş içerik (doğru yere kondu)

- 3.7 Konum bloğundaki "okul, hastane, kamu…" tanımları → Yolun çevre özelliği. 3.8'deki konum listesi bankadaki Konum kartında zaten vardı.
- 3.9 Şerit sayısı bloğundaki "Aranan" ve nedensellik metni şerit çizgisini anlatıyor → Şerit çizgisi.
- 4.1 Araç cinsi 21–24. satır tedbirleri kaymış → Taksi / Toplu taşıma / Yük taşıma / Tehlikeli madde yeniden eşlendi.
- 3.4 Kaplama tedbirleri bir satır kaymış, iki cümle bölünmüş → birleştirildi.
- 4.11 Gabari ve 4.26 Yükün değeri tanımları seçeneklere değil 20 nedensellik maddesine ait → "madde / tanım / tedbir / mütalaa" tablosu. Gabari 20. maddede tanım ile tedbir yer değiştirmişti.
- 4.4 Kullanım amacı açıklamaları satıra göre değil başındaki ada göre eşlendi.
- 4.5 Muayene sınıf listesinin üstüne araç grubu başlıkları yazılmış → ayrı tablo; bankadaki sınıf listesi korundu.

## Çakışan açıklamalar

| Yer | Karar |
|---|---|
| Akış yönü › Geçici trafik düzenine bağlı yön | Bankada "Diğer / belirlenemedi" anlamında bir metin vardı → kitaptaki "yol çalışması, kaza…" tanımıyla değiştirildi |
| Yolun tipi › tedbirler | Tedbir diye mütalaa metninin yarım cümleleri duruyordu → gerçek tedbirler; mütalaa ayrı not |
| Yolun yüzeyi (iki tanım sütunu) | Bankadaki öteki sınıflarla aynı sütun (M) kullanıldı |
| Şerit çizgisi nedensellik bağı (üç metin) | Yatay işaretlemenin geneli için yazılan seçildi; öteki ikisi not |
| Yolun sınıfı / tipi listeleri | 17.12.2026 kararı (sınıf ile tip ayrı) korundu; kitaptaki karışık liste alınmadı |

## Bilerek alınmayanlar

- Çoğu blokta tekrar eden 6'lı tedbir dolgusu (Özel tertibat, Aranmadı, Güneş gözlüğü, Araç Siperliği, İnceleme Durumu).
- Yapay zekâ sohbetinden kalan cümleler (Y1900, Y1939, AA2811, AA2832, AA1933, M1974).
- Belirli bir olayın verisini taşıyan örnek mütalaalar: W453:X456 (Sürücü M.A., 22 m), W492:X494 (Sürücü H.T., 120 km/s), G303:G305 (62 m duruş), O534:O536.
- Yalnız tek seçeneği anlatan nedensellik metinleri (3.6, 3.8, 3.17, 3.20): genel alana yazılırsa yanlış genelleme olur.
- 3.16 Işıklı ve sesli uyarılar sonuç / sorumlular / nedensellik: yol yüzeyi metninin kopyası.

## Kitapta karşılığı olmadığı için boş kalanlar

- Sürücü: Özel izinli, Beklenmedik davranışları, Çarpmadan sonra sürücü durumu; Araç: Diğerleri, D-R plakası (kitapta yalnız başlık).
- Yolun yüzeyi: Toprak / malzeme taşınımı, Kırağılı / donmuş, Kirlenmiş. Akış yönü: Akış yönü değiştirilmiş. Şerit çizgisi: 6 seçenek.
- Araç kartlarının çoğunda seçenek açıklaması yok (kitapta da yok).

## Gösterim

Seçenek açıklaması seçilince kartta ve raporda görünür; tedbir işaretlenirse rapora girer. Tablolar, bölüm notları ve mütalaa şablonları kartta
"Kontrol tabloları ve notlar" altındadır, rapora kendiliğinden girmez. Gün durumu cümleleri kesin tespit içerdiği için ("engelin bulunmadığı
anlaşılmıştır") açıklama değil tablo olarak eklendi.

# Bundan sonra: doldurma şablonu

1. `npm run bilgi:disa` → `bilgi-bankasi/SERES_bilgi_bankasi_doldurma.xlsx` (bankanın bugünkü hâli; "Durum = BOŞ" süzülür)
2. Sarı "Yeni …" sütunu doldurulur.
3. `npm run bilgi:ice -- "dosya.xlsx"` → denetler (bilinmeyen kart / seçenek, sohbet artığı, formül kodu, yarım parantez, dört ve daha çok karta yapıştırılmış aynı metin) ve katman yazar.
4. `npm run bilgi:uygula` → boşsa yazar; doluysa yalnız bugünkü metin şablondakiyle aynıysa değiştirir.

Katmanlar `npm run build:content` sonunda yeniden uygulanır; Excel'den içerik yeniden üretilince kaybolmaz.
