# Kaza tutanağı düzeni — tasarım ve plan (26.12.2026, ürün sahibi onayladı)

**Amaç:** Sistemin düzenini seçilen **rapor türü** belirler. İlk tür: «KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI».
Tutanağı bilirkişi değil, kolluk personeli doldurur. **Öteki rapor türlerinde hiçbir şey değişmez.**

## Yaklaşımlar
1. **Rapor türünden türeyen düzen + ayrı çıktı planı (seçilen):** `src/lib/raporTuru.ts` tek karar noktası; çıktı ortak blok yapısını kullanır.
2. Ayrı kullanıcı rolü: tür dosyaya aittir, kullanıcıya değil; elendi.
3. Resmî matbu formun birebir kopyası: boş örnek gerekir; sonraki iş.

## Kurallar
- **Giriş:** mahkeme, dosya türü, rapor düzeni, dosya no ve mahalle / köy yerine trafik büro müdürlüğü, tutanağı dolduran personel, sicil no, tutanak no.
  Yeni alanlar `dosya.trafikBuro / tutanakPersoneli / tutanakSicilNo / tutanakNo`: mahkeme ve bilirkişi alanlarına dokunulmaz, tür geri alınınca hepsi yerindedir.
- **Trafik büro:** `trafik-buro` listesi ({İL} / {İLÇE} yer tutuculu, Ayarlar › Listeler'den düzenlenir); listede yoksa elle yazılır.
- **Menü / yollar:** Giriş, Veri Girişi, Ekler, Tutanak Önizleme (+ Atama, Hesabım, Ayarlar). Analiz yolları Giriş'e yönlenir.
- **Veri Girişi:** Taraflar ve Görevlendirme sekmesi gizlidir; «Rapora çevir» (Giriş ve önizleme) türü bilirkişi raporu yapar ve sekmeyi doldurulmak üzere açar. (26.12.2026 güncellemesi: İzler ve hesap modülü formları isteğe bağlı açıldı; aşağıdaki "yok" yalnız analiz kartları, kaçınma ve kusur için geçerlidir.) İzler, analiz modülü formları, "etkili olabilir" işareti ve kusur alanları görünmez; mahalle adres bloğunda kalır.
- **Çıktı (A4 / Word / UYAP):** başlık, yer ve zaman, yol ve hava, araçlar, sürücüler, yolcular, yayalar, kazanın oluşu, ekler, personel imzası. Etken / kusur / mütalaa / mahkeme / bilirkişi yok.
- **Eski suretler:** işaretsiz dondurulmuş kopya (`rapor.tutanak` yok) alındığı günkü rapor düzeniyle gösterilir.

## Plan
1. `raporTuru.ts`, listeler, model alanları. 2. `tutanak.ts` planı; önizleme, Word, UYAP bağlantısı. 3. Giriş, Veri Girişi, menü, yönlendirme, rehber. 4. Birim + e2e testleri; öteki türler için bütün mevcut testler.
