# ST.02 SERESLER BİLİRKİŞİLİK.xlsx — ST-02 güncellemesi (otomatik)

Üretici: `scripts/extract/build_st02_guncelleme.py` (`npm run build:content` adım [1d]). Kaynak: `ST.02 SERESLER BİLİRKİŞİLİK.xlsx` → `scripts/extract/out/st02`.

- Güncellenen etken: **82**
- Yeni eklenen etken: **10**
- Yeni kitapta karşılığı olmayan (v2 içeriği korundu): **2**
- ST-02 karşılığı olduğu için legacy yapılan v1 araç kartı: **39**

## Yeni etkenler

| Etken | Kaynak | Tam | Kontrol tablosu |
|---|---|---|---|
| 4.27 MOTOR VE DİFERANSİYEL ARIZALARI | `vtbn1!B3280` | evet | 3 |
| 2.34 KAZA MAHALLİ KAPANIŞ KONTROLLÜ ÇEKLİSTİ | `çeklist1!B1` | evet | 0 |
| 4.27.1 ŞANZIMAN, HİDROLİK VE ŞAFT ARIZALARI | `Sayfa9!B1` | evet | 3 |
| 4.27.2 ELEKTRİK VE ELEKTRONİK DONANIMA BAĞLI ARIZALAR | `Sayfa2!B1` | evet | 3 |
| 4.28 ARAÇ İLK İNCELEME VE KRİTİK GÖSTERGE TESPİTLERİ | `Sayfa1!B1` | evet | 1 |
| 4.29 ARAÇ AYNALARI VE DOLAYLI GÖRÜŞ SİSTEMLERİ | `Sayfa10!B1` | evet | 3 |
| 4.30 ARAÇ CAM SİLECEK VE CAM YIKAMA SİSTEMLERİ | `Sayfa11!B1` | evet | 2 |
| 4.31 LASTİK VE JANT İNCELEMESİ | `Sayfa12!B1` | evet | 1 |
| 4.32 ARAÇ CAMLARI VE GÖRÜŞ YÜZEYLERİ İNCELEMESİ | `Sayfa3!B1` | evet | 2 |
| 4.33 KORNA VE SESLİ İKAZ SİSTEMİ İNCELEMESİ | `Sayfa4!B1` | evet | 1 |

## Karşılığı olmayan etkenler

- 2.2 SAAT/DAKİKA (`yol-elemanlari.saat-dakika`)
- 3.3 YOLUN TİPİ (`yol-elemanlari.yolun-tipi`)

## Korunan bölümler (yeni blokta bölüm yok)

- `yol-elemanlari.yolun-sinifi` › sınıf açıklaması ×7
- `yol-elemanlari.yolun-akis-yonu` › sınıf açıklaması ×5
- `yol-elemanlari.yolun-kaplama-cinsi` › sınıf açıklaması ×4
- `yol-elemanlari.yolun-yuzeyi` › sınıf açıklaması ×11

## Güncellenen etkenler

| Eski | Yeni | Kaynak | Değişen alanlar |
|---|---|---|---|
| 2.1. GÜN DURUMU | 2.1 GÜN DURUMU | `vtbn1!C43` | secenekler, delilKodlama, tedbirler |
| 2.3. HAVA DURUMU | 2.3 HAVA DURUMU | `vtbn1!C70` | tanimEk, secenekler, nedensellikAdedi, uygulamaBasligi, tedbirler, sonuc, sorumlular, tespitYontemi |
| 3.1. YOLUN SINIFI | 2.4 YOLUN SINIFI | `vtbn1!C110` | tanimEk, nedensellikBagi, siniflar, tedbirler, sonuc, sorumlular, tespitYontemi |
| 3.2. YOLUN AKIŞ YÖNÜ | 2.5 YOLUN AKIŞ YÖNÜ | `vtbn1!C140` | siniflar, tedbirler |
| 3.4. YOLUN KAPLAMA CİNSİ | 2.6 YOLUN KAPLAMA CİNSİ | `vtbn1!C180` | tanimEk, secenekler, uygulamaBasligi, siniflar, delilKodlama, ornekUygulama, tedbirler |
| 3.5. YOLUN YÜZEYİ | 2.7 YOLUN YÜZEYİ | `vtbn1!C220` | tanimEk, aranan, nedensellikAdedi, nedensellikBagi, siniflar, tedbirler, sonuc, sorumlular |
| 3.6. KAZAYA ETKİ EDEN YOL YÜZEY HATALARI | 2.8 KAZAYA ETKİ EDEN YOL YÜZEY HATALARI | `vtbn1!C260` | secenekler, nedensellikBagi, siniflar, tedbirler |
| 3.7. KAZANIN MEYDANA GELDİĞİ YERİN KONUMU | 2.9 KAZANIN MEYDANA GELDİĞİ YERİN KONUMU | `vtbn1!C300` | secenekler, tedbirler |
| 3.8. YOLUN ÇEVRE ÖZELLİĞİ | 2.10 YOLUN ÇEVRE ÖZELLİĞİ | `vtbn1!C340` | secenekler, nedensellikBagi, siniflar, tedbirler |
| 3.9. YOLUN ŞERİT SAYISI | 2.11 YOLUN ŞERİT SAYISI | `vtbn1!C380` | aranan, nedensellikAdedi, nedensellikBagi, tedbirler |
| 3.10. YOLUN ŞERİT ÇİZGİSİ | 2.11.1 YOLUN ŞERİT ÇİZGİSİ | `vtbn1!C420` | nedensellikBagi, somutTespitler, tedbirler, sonuc, sorumlular |
| 3.11. YOLUN PLATFORMU | 2.12 YOLUN PLATFORMU | `vtbn1!C460` | — (yalnız numara/başlık) |
| 3.12. YOL ELEMANLARI | 2.13 YOL ELEMANLARI | `vtbn1!C500` | tanimEk, aranan, secenekler, nedensellikBagi, siniflar, tedbirler, sonuc, sorumlular |
| 3.13. YOLUN YATAY EĞİMİ | 2.14.1 YOLUN YATAY EĞİMİ | `vtbn1!C540` | secenekler |
| 3.14. YOLUN DİKEY EĞİMİ | 2.14.2 YOLUN DİKEY EĞİMİ | `vtbn1!C580` | siniflar |
| 3.15. KAZA YERİ İŞARETLEME | 2.15 KAZA YERİ İŞARETLEME | `vtbn1!C620` | secenekler |
| 3.16. IŞIKLI VE SESLİ UYARILAR | 2.16 IŞIKLI VE SESLİ UYARILAR | `vtbn1!C660` | tanimEk, aranan, nedensellikAdedi, nedensellikBagi, sonuc, sorumlular |
| 3.17. KÖR NOKTA VE GÖRÜŞ ENGELLERİ | 2.17 KÖR NOKTA VE GÖRÜŞ ENGELLERİ | `vtbn1!C700` | secenekler, nedensellikBagi |
| 3.18. YOLDA ÇALIŞMA | 2.18 YOLDA ÇALIŞMA | `vtbn1!C740` | secenekler, nedensellikBagi |
| 3.19. YOLDA ÇALIŞMA İŞARETLEME | 2.18.1 YOLDA ÇALIŞMA İŞARETLEME | `vtbn1!C780` | tanimEk, secenekler |
| 3.20. GEÇİTLER | 2.19 GEÇİTLER | `vtbn1!C820` | secenekler, nedensellikBagi |
| 3.21. YOLDA AYDINLATMA DURUMU | 2.20 YOLDA AYDINLATMA DURUMU | `vtbn1!C860` | secenekler, incelemeDurumlari |
| 3.22. ÇEVRE VE DİĞER ÖZELLİKLER | 2.21 ÇEVRE VE DİĞER ÖZELLİKLER | `vtbn1!C900` | — (yalnız numara/başlık) |
| 3.23. YOLUN YÜZEYİ | 2.22 YOLUN YÜZEYİ | `vtbn1!C940` | — (yalnız numara/başlık) |
| 3.24. YOLUN YAPI ÖZELLİĞİ | 2.23 YOLUN YAPI ÖZELLİĞİ | `vtbn1!C980` | — (yalnız numara/başlık) |
| 3.25. KARAKTERİSTİK YOL YAPISI | 2.23.1 KARAKTERİSTİK YOL YAPISI | `vtbn1!C1020` | siniflar |
| 3.26. YOLUN KESİTSEL / YAPISAL DÜZENİ | 2.23.2 YOLUN KESİTSEL / YAPISAL DÜZENİ | `vtbn1!C1060` | — (yalnız numara/başlık) |
| 3.27. DÜZ YOL | 2.23.3 DÜZ YOL | `vtbn1!C1100` | somutTespitler |
| 3.28. EĞİMLİ YOL | 2.23.4 EĞİMLİ YOL | `vtbn1!C1140` | siniflar |
| 3.29. IŞIKLI KONTROLLÜ YOL / ALAN | 2.23.5 IŞIKLI KONTROLLÜ YOL / ALAN | `vtbn1!C1180` | — (yalnız numara/başlık) |
| 3.30. VİRAJLI YOL | 2.23.6 VİRAJLI YOL | `vtbn1!C1220` | siniflar |
| 3.31. DİĞER KARAKTERİSTİK YOL YAPISI | 2.23.7 DİĞER KARAKTERİSTİK YOL YAPISI | `vtbn1!C1260` | siniflar |
| 3.32. HIZ SINIRI VE HIZ REJİMİ | 2.24 HIZ SINIRI VE HIZ REJİMİ | `vtbn1!C1300` | siniflar |
| 3.33. TRAFİK İŞARET LEVHALARI | 2.25 TRAFİK İŞARET LEVHALARI | `vtbn1!C1340` | — (yalnız numara/başlık) |
| 3.34. DUR ÇİZGİSİ – YOL VER ÇİZGİSİ – DİĞER YATAY İŞARETLEMELER | 2.26 DUR ÇİZGİSİ – YOL VER ÇİZGİSİ – DİĞER YATAY İŞARETLEMELER | `vtbn1!C1380` | — (yalnız numara/başlık) |
| 3.35. KAVŞAK YAPISI VE KAVŞAK KONTROLÜ | 2.27 KAVŞAK YAPISI VE KAVŞAK KONTROLÜ | `vtbn1!C1420` | — (yalnız numara/başlık) |
| 3.36. GÖRÜŞ MESAFESİ VE GÖRÜLEBİLİRLİK ALANI | 2.28 GÖRÜŞ MESAFESİ VE GÖRÜLEBİLİRLİK ALANI | `vtbn1!C1460` | siniflar |
| 3.37. DRENAJ VE SU TAHLİYESİ | 2.29 DRENAJ VE SU TAHLİYESİ | `vtbn1!C1500` | — (yalnız numara/başlık) |
| 3.38. YOL KENARI GÜVENLİK ALANI | 2.30 YOL KENARI GÜVENLİK ALANI | `vtbn1!C1540` | — (yalnız numara/başlık) |
| 3.39. GEÇİCİ / SONRADAN DEĞİŞEN OLAY YERİ DURUMU | 2.31 GEÇİCİ / SONRADAN DEĞİŞEN OLAY YERİ DURUMU | `vtbn1!C1580` | — (yalnız numara/başlık) |
| 3.40. OLAY YERİ ÖLÇÜ VE REFERANS SİSTEMİ | 2.32 OLAY YERİ ÖLÇÜ VE REFERANS SİSTEMİ | `vtbn1!C1620` | siniflar |
| 3.41. KAZA MAHALLİ VERİ YETERLİLİĞİ VE REKONSTRÜKSİYON SINIRI | 2.33 KAZA MAHALLİ VERİ YETERLİLİĞİ VE REKONSTRÜKSİYON SINIRI | `vtbn1!C1660` | — (yalnız numara/başlık) |
| 5.1. ARAÇ CİNSİ | 4.2 ARAÇ CİNSİ | `vtbn1!C1700` | siniflar |
| 5.2. MOTOR GÜCÜ | 4.3 MOTOR GÜCÜ | `vtbn1!C1740` | siniflar |
| 5.3. ARACIN MARKA – RENK – TİP BİLGİLERİ | 4.4 ARACIN MARKA – RENK – TİP BİLGİLERİ | `vtbn1!C1780` | nedensellikAdedi, siniflar, somutTespitler, incelemeDurumlari |
| 5.4. ARACIN KULLANIM AMACI | 4.5 ARACIN KULLANIM AMACI | `vtbn1!C1820` | siniflar, somutTespitler, incelemeDurumlari |
| 5.5. ARACIN FENNİ MUAYENESİ | 4.6 ARACIN FENNİ MUAYENESİ | `vtbn1!C1860` | somutTespitler, incelemeDurumlari · +1 kontrol tablosu |
| 5.6. TAŞIT SAHİBİ | 4.7 TAŞIT SAHİBİ | `vtbn1!C1900` | siniflar, somutTespitler, incelemeDurumlari |
| 5.7. ARACIN EMNİYET KEMERİ | 4.8 ARACIN EMNİYET KEMERİ | `vtbn1!C1940` | siniflar, somutTespitler, incelemeDurumlari |
| 5.8. YOLCU ADEDİ | 4.9 YOLCU ADEDİ | `vtbn1!C1980` | siniflar, somutTespitler, incelemeDurumlari · +1 kontrol tablosu |
| 5.9. ARACA AİT ÖZEL TERTİBATLAR | 4.10 ARACA AİT ÖZEL TERTİBATLAR | `vtbn1!C2020` | siniflar, somutTespitler, incelemeDurumlari |
| 5.10. ARACIN İSTİHAP HADDİ | 4.11 ARACIN İSTİHAP HADDİ | `vtbn1!C2060` | siniflar, somutTespitler, incelemeDurumlari · +1 kontrol tablosu |
| 5.11. GABARİ VE YÜKLEME | 4.12 GABARİ VE YÜKLEME | `vtbn1!C2100` | siniflar, somutTespitler, incelemeDurumlari · +1 kontrol tablosu |
| 5.12. ZORUNLU TRAFİK SİGORTASI | 4.13.1 ZORUNLU TRAFİK SİGORTASI | `vtbn1!C2140` | siniflar, somutTespitler, incelemeDurumlari · +1 kontrol tablosu |
| 5.13. KASKO SİGORTASI | 4.13.2 KASKO SİGORTASI | `vtbn1!C2180` | siniflar, somutTespitler, incelemeDurumlari · +2 kontrol tablosu |
| 5.14. İHTİYARİ MALİ SORUMLULUK SİGORTASI | 4.13.3 İHTİYARİ MALİ SORUMLULUK SİGORTASI | `vtbn1!C2220` | siniflar, somutTespitler · +1 kontrol tablosu |
| 5.15. ZORUNLU KOLTUK FERDİ KAZA SİGORTASI | 4.13.4 ZORUNLU KOLTUK FERDİ KAZA SİGORTASI | `vtbn1!C2260` | siniflar · +2 kontrol tablosu |
| 5.16. TAŞIMACILIK VE YÜK SİGORTALARI | 4.13.5 TAŞIMACILIK VE YÜK SİGORTALARI | `vtbn1!C2300` | siniflar, somutTespitler · +1 kontrol tablosu |
| 5.17. TEHLİKELİ MADDE VE ÖZEL YÜK SİGORTALARI | 4.13.6 TEHLİKELİ MADDE VE ÖZEL YÜK SİGORTALARI | `vtbn1!C2340` | nedensellikAdedi, nedensellikTanimi, siniflar, somutTespitler · +1 kontrol tablosu |
| 5.18. YEŞİL KART SİGORTASI | 4.13.7 YEŞİL KART SİGORTASI | `vtbn1!C2380` | siniflar · +2 kontrol tablosu |
| 5.19. SINIR SİGORTASI | 4.13.8 SINIR SİGORTASI | `vtbn1!C2420` | siniflar · +2 kontrol tablosu |
| 5.20. GÜVENCE HESABI | 4.13.9 GÜVENCE HESABI | `vtbn1!C2450` | siniflar, delilKodlama, ornekUygulama · +2 kontrol tablosu |
| 5.21. SİGORTA HASAR VE EKSPERTİZ KAYITLARI | 4.13.10 SİGORTA HASAR VE EKSPERTİZ KAYITLARI | `vtbn1!C2480` | siniflar · +2 kontrol tablosu |
| 5.22. SİGORTA ONARIM VE PARÇA DEĞİŞİM GEÇMİŞİ | 4.13.11 SİGORTA ONARIM VE PARÇA DEĞİŞİM GEÇMİŞİ | `vtbn1!C2520` | siniflar, somutTespitler, incelemeDurumlari · +1 kontrol tablosu |
| 5.23. SİGORTA KAYNAKLI ARAÇ TEKNİK GEÇMİŞİ VE KRONOLOJİK İZLEME | 4.13.12 SİGORTA KAYNAKLI ARAÇ TEKNİK GEÇMİŞİ VE KRONOLOJİK İZLEME | `vtbn1!C2560` | siniflar · +3 kontrol tablosu |
| 5.24. SİGORTA KAYITLARINDA TEKNİK VERİ ÇELİŞKİLERİ VE DOĞRULAMA | 4.13.13 SİGORTA KAYITLARINDA TEKNİK VERİ ÇELİŞKİLERİ VE DOĞRULAMA | `vtbn1!C2600` | siniflar, somutTespitler · +2 kontrol tablosu |
| 5.25. SİGORTA KAYITLARINDAN ELDE EDİLEN TEKNİK BULGULARIN İLGİLİ İNCELEME ALANLARINA AKTARILMASI | 4.13.14 SİGORTA KAYITLARINDAN ELDE EDİLEN TEKNİK BULGULARIN İLGİLİ İNCELEME ALANLARINA AKTARILMASI | `vtbn1!C2640` | siniflar · +2 kontrol tablosu |
| 5.26. YÜKÜN DEĞERİ | 4.15 YÜKÜN DEĞERİ | `vtbn1!C2680` | siniflar, somutTespitler · +1 kontrol tablosu |
| 5.27. YÜKÜN CİNSİ | 4.15.2 YÜKÜN CİNSİ | `vtbn1!C2720` | siniflar · +1 kontrol tablosu |
| 5.28. YÜKÜN SON HALİ | 4.15.3 YÜKÜN SON HALİ | `vtbn1!C2760` | siniflar · +1 kontrol tablosu |
| 5.29. ARACIN AVADANLIKLARI | 4.16 ARACIN AVADANLIKLARI | `vtbn1!C2800` | siniflar · +1 kontrol tablosu |
| 5.30. ARACIN YETKİ BELGESİ | 4.17 ARACIN YETKİ BELGESİ | `vtbn1!C2840` | siniflar · +2 kontrol tablosu |
| 5.31. RESMÎ VE TİCARİ ARAÇ BAKIMI | 4.18 RESMÎ VE TİCARİ ARAÇ BAKIMI | `vtbn1!C2880` | siniflar, somutTespitler · +2 kontrol tablosu |
| 5.32. SERVİS ARAÇLARI REHBER İNCELEMESİ | 4.19 SERVİS ARAÇLARI REHBER İNCELEMESİ | `vtbn1!C2920` | siniflar · +2 kontrol tablosu |
| 5.33. ESKORTLUK HİZMETİ İNCELEMESİ | 4.20 ESKORTLUK HİZMETİ İNCELEMESİ | `vtbn1!C2960` | siniflar · +2 kontrol tablosu |
| 5.34. ARAÇ FAR VE SİS AYDINLATMA SİSTEMLERİ | 4.21 ARAÇ FAR VE SİS AYDINLATMA SİSTEMLERİ | `vtbn1!C3000` | siniflar · +2 kontrol tablosu |
| 5.35. ARAÇ PARK VE FREN LAMBALARI | 4.22 ARAÇ PARK VE FREN LAMBALARI | `vtbn1!C3040` | siniflar · +3 kontrol tablosu |
| 5.36. ARAÇ SİNYAL LAMBALARI | 4.23 ARAÇ SİNYAL LAMBALARI | `vtbn1!C3080` | siniflar · +2 kontrol tablosu |
| 5.37. ARAÇ CAM FİLMLERİ | 4.24 ARAÇ CAM FİLMLERİ | `vtbn1!C3120` | siniflar · +3 kontrol tablosu |
| 5.38. ARAÇ AMORTİSÖR VE MAKAS ARIZALARI | 4.25 ARAÇ AMORTİSÖR VE MAKAS ARIZALARI | `vtbn1!B3160` | siniflar · +3 kontrol tablosu |
| 5.39. DİREKSİYON, ROT VE ROTİL ARIZALARI | 4.25.1 DİREKSİYON, ROT VE ROTİL ARIZALARI | `vtbn1!B3201` | siniflar · +4 kontrol tablosu |
| 4.26. ARAÇ FREN SİSTEMLERİ | 4.26 ARAÇ FREN SİSTEMLERİ | `vtbn1!B3240` | tanimEk, secenekler, nedensellikAdedi, siniflar · +5 kontrol tablosu |

## Legacy yapılan v1 araç kartları ('4' sayfası)

| v1 kartı | ST-02 karşılığı |
|---|---|
| 4.2. Araç Cinsi | 4.2 |
| 4.3.  Modeli - motor gücü | 4.3 |
| 4.4.1. Markası / Rengi/ Tipi/kg | 4.4 |
| 4.5.  Kullanım Amacı | 4.5 |
| 4.6. Aracın Fenni Muayenesi | 4.6 |
| 4.7.  Taşıt sahibi | 4.7 |
| 4.8. Araç Emniyet Kemeri | 4.8 |
| 4.9. Yolcu adedi | 4.9 |
| 4.10. Araca Ait Özel Koruyucu Tertibatlar | 4.10 |
| 4.11. Aracın İstihap haddi | 4.11 |
| 4.12. Gabari aşılmışmı veya yükleme durumu | 4.12 |
| 4.13.1. Mali  Sigorta Adı-Poliçe No - Tarihi | 4.13.1 |
| 4.13.2. Kasko Sigorta | 4.13.2 |
| 4.13.3. İhtiyari - Mali Sigorta | 4.13.3 |
| 4.13.4. Zorunlu Koltuk Ferdi Kaza Sigortası | 4.13.4 |
| 4.14. Araç Yol Yetki Belgesi | 4.17 |
| 4.15.1. Yükün Değeri | 4.15 |
| 4.15.2. Yükün cinsi | 4.15.2 |
| 4.15.3. Yükün son hali | 4.15.3 |
| 4.16. Araç avadanlıkları mevcutmu | 4.16 |
| 4.17. Araç Yetki belgesi | 4.17 |
| 4.18.. Aracın son bakım tarihi - (Özel araçlarda Muyene aranacak Resmi-Şirket veya özel kurum kuruluşlarda son bakım tarihi aranacak ) | 4.18 |
| 4.19. Servis aracında Rehber varmı | 4.19 |
| 4.20. Eskortluk hizmeti | 4.20 |
| 4.22.1. Araç Far ve sis lambaları | 4.21 |
| 4.22.2.   Araç Dur-Sinyalleri | 4.22 |
| 4.22.3.  Araç Sinyal lambaları | 4.23 |
| 4.23. Araç Cam filmleri | 4.24 |
| 4.24.1.Amortisör, makas, arızaları | 4.25 |
| 4.24.2.Direksiyon, rot ve rotil arızaları | 4.25.1 |
| 4.25. Frenler, | 4.26 |
| 4.26.1. Motor ve diferansiyel arızaları, | 4.27 |
| 4.26.2. Şanzuman, hidrolik, şaft arızaları, | 4.27.1 |
| 4.27. Elektrik donanımına bağlı arızalar. | 4.27.2 |
| 4.28. Araç hız metre göstergesi | 4.28 |
| 4.29. Araç hız vites konumu | 4.28 |
| 4.30. Takograf kontrolü | 4.28 |
| 4.31. Araç Aynaları | 4.29 |
| 4.32.  Araç Cam silecekleri | 4.30 |
