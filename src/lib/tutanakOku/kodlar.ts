/** Tutanaktaki seçenek numaralarının karşılığı. K: formdaki yazı; V: Veri Girişi'ndeki seçenek (yoksa formdaki yazı bilgi olarak gösterilir). */
type Tablo = Record<number, string>
const sirali = (s: string): Tablo => Object.fromEntries(s.split('|').map((x, i) => [i + 1, x]))

export const K = {
  yolTipi: sirali('Bölünmüş yol|Tek yönlü yol|İki yönlü yol|Diğer'),
  kaplama: sirali('Asfalt|Sathi kaplama|Beton|Parke|Stabilize|Toprak'),
  yolSinifi: sirali('Cadde|Sokak|Otoyol|Devlet yolu|İl yolu|Köy yolu|Orman yolu|Servis yolu|Bağlantı yolu|Park alanı|Tesis-mülk önü veya içi|Su yolu taşıtı|Diğer'),
  yerlesim: sirali('Yerleşim yeri içi|Yerleşim yeri dışı'),
  varYok: sirali('Var|Yok|Uygun değil'), varBozuk: sirali('Var|Var (bozuk)|Yok'), ikili: sirali('Var|Yok'),
  gun: sirali('Gündüz|Gece|Alacakaranlık'),
  hava: sirali('Açık|Sis/duman|Yağmur|Kar|Sulu sepken|Dolu|Tipi|Kuvvetli rüzgâr|Toz/kum fırtınası|Bulutlu'),
  yuzey: sirali('Kuru|Islak, nemli|Karlı|Buzlu|Sel, su birikintili|Diğer kaygan'),
  ilkYardim: sirali('Sağlık ekibi|Trafik zabıtası|Vatandaş'),
  yatay: sirali('Düz yol|Viraj|Tehlikeli viraj'), dusey: sirali('Eğimsiz|Eğimli|Tehlikeli eğim|Tepe üstü'),
  kavsak: sirali('Üç yönlü (T)|Üç yönlü (Y)|Dört yönlü|Dönel kavşak|Köprülü kavşak|Diğer kavşak çeşidi|Hemzemin geçit|Kavşak yok'),
  gecit: sirali('Kontrollü demiryolu geçidi|Kontrolsüz demiryolu geçidi|Okul geçidi|Yaya geçidi|Geçit yok'),
  digerOzellik: sirali('Dar yol|Dar köprü|Köprü üstü|Köprü altı|Menfez üstü|Kasis|Tünel içi|Hiçbiri'),
  yayaGecidi: sirali('Üst geçit|Alt geçit|Sinyalize geçit|Sinyalizasyonsuz geçit|Diğer|Geçit yok'),
  olus: sirali('Karşılıklı çarpışma|Arkadan çarpma|Yandan çarpma|Yan yana çarpışma|Duran araca çarpma|Zincirleme çarpışma|Çoklu çarpışma|Engel/cisim ile çarpışma|Yayaya çarpma|Hayvana çarpma|Devrilme, savrulma, takla|Yoldan çıkma|Araçtan insan düşmesi|Araçtan cisim düşmesi|Park etmiş araca çarpma'),
  ilkCarpisma: sirali('Yol üzerinde|Banket üzerinde|Orta refüjde|Yol kenarında (banket dışı)|Yaya kaldırımında|Durak|Hemzemin geçit|Yaya geçidi|Okul geçidi|Diğer|Tespit edilemedi|Bisiklet şeridi|Bisiklet yolu'),
  aracSayisi: sirali('Tek araçlı|İki araçlı|Çok araçlı'),
  yolSorunu: sirali('Tekerlek izinde oturma|Şerit çökmesi|Kısmi veya münferit çökme|Düşük banket|Yol sathında gevşek malzeme|Yolda münferit çukur|Diğer|Kazaya etken yol sorunu yok'),
  foto: sirali('fotoğraf|kamera kaydı|fotoğraf ve kamera kaydı'),
  konum: sirali('Kaza yerinde|Çarpıp kaçma|Kaza yerinden zorunluluk hâlinde uzaklaşma'),
  cins: sirali('Bisiklet|At arabası|Motorlu bisiklet|Motosiklet|Otomobil|Minibüs|Kamyonet|Kamyon|Çekici|Otobüs|Traktör|Arazi taşıtı|Özel amaçlı taşıt|İş makinesi|Ambulans|Tanker|Tren|Tramvay|Diğer|E-skuter'),
  amac: sirali('Hususi (özel)|Ticari|Emniyet|Askerî|Diğer kamu kuruluşu|Ziraî|Yabancı'),
  kullanim: sirali('Belediye otobüsü|Özel halk otobüsü|Şehirlerarası otobüs|Şehir içi halk otobüsü|Tur minibüsü/otobüsü|Personel servisi|Okul servisi (özel)|Okul servisi (taşımalı eğitim)|Metrobüs|Tarım işçisi servisi|Şehir içi minibüs (dolmuş)|Şehirlerarası minibüs|Köy minibüsü|Ticari taksi|Taksi dolmuş|Diğer otomobil|Sürücü kursu aracı|ADR kapsamında yük taşıyan araç|Sıvı yakıt tankeri|Gaz yakıt tankeri|Diğer tanker|Yük taşıyan diğer araç|Yolcu taşıyan diğer araç|Tarım aracı|İş makinesi|Transmikser|ATV aracı|Yabancı araç|Diplomatik plakalı araç|Özel tertibatlı engelli aracı|Emniyet aracı|Askerî araç|Jandarma aracı|Sahil güvenlik aracı|Hafriyat kamyonu|Biçerdöver|Bisiklet|Elektrikli bisiklet|Acil ambulansı|Hasta nakil ambulansı|Cenaze nakil aracı|Cezaevi aracı|Zırhlı araç|Pat pat aracı|Diğer araç'),
  aracHareket: sirali('Doğru istikamette gidiyor|Şerit değiştiriyor|Öndeki aracın solundan geçiyor|Öndeki aracın sağından geçiyor|Geriye doğru gidiyor|Trafik şeridine katılıyor|Trafik şeridinden ayrılıyor|Sola dönüyor|Sağa dönüyor|U dönüşü yapıyor|Park hâlinde|Durma/duraklama hâlinde|Yavaşlıyor|Tek yönlü veya bölünmüş yolda ters yönde gidiyor|Tespit edilemedi'),
  /** Araç figürleri (O bölümü): araç sola bakar; 1 ön, 2 arka, 3 sol, 4 sağ yan */
  darbe: sirali('Ön|Arka|Sol yan|Sağ yan|Ön sol köşe|Ön sağ köşe|Arka sol köşe|Arka sağ köşe|Sol ön yan|Sağ ön yan|Sol arka yan|Sağ arka yan|Aracın üstü|Aracın altı|Görünür hasar yok'),
  sigortaTuru: sirali('Zorunlu mali sorumluluk (trafik) sigortası|Yeşil Kart (yabancı)'),
  aksam: sirali('Fren|Rot|Makas|Şaft|Kapı|Aks|Direksiyon|Far|Arka lambalar|Dönüş sinyali|Klakson|Lastik|Şanzıman-vites|Cam sileceği'),
  hasar: sirali('Hasarsız|Hafif hasar|Fonksiyonel hasar|Hareket edemez|Ağır hasar|Tespit edilemedi'), yanma: sirali('Yanma yok|Kısmen yanma|Tamamıyla yanma'),
  lastik: sirali('uygun|uygun değil'),
  surucuSonuc: sirali('Ölü|Yaralı|Sağlam|Sürücü yok (araç park hâlinde)|Olay yerini terk'),
  belge: sirali('Belgesi var|Belgesi yok|Tespit edilemedi'), belgeDurumu: sirali('Yeterli belge|Yetersiz belge|Zorunlu değil|Geçici olarak geri alınmış|Geçerlilik süresi dolmuş|Tespit edilemedi'),
  alkol: sirali('Trafik zabıtasınca kontrol edildi|Sağlık kuruluşunca kontrol edildi|Kontrol edilemedi'),
  psiko: sirali('Uykusuzluk|Yorgunluk|Ani hastalık|Uyuşturucu/uyarıcı/keyif verici madde kullanımı|Tespit edilemedi'),
  surucuKemer: sirali('Emniyet kemeri takılı|Emniyet kemeri takılı değil|Zorunlu değil|Kask takılı|Kask takılı değil|Kaskı yok|Emniyet kemeri/kask durumu tespit edilemedi'),
  kisiSonuc: sirali('Ölü|Yaralı'),
  yayaHareket: sirali('Karşıya geçiyor|Duruyor|Yolda yürüyor (koşuyor)|Yaya kaldırımında veya yolun dışında duruyor/yürüyor|Tespit edilemedi'),
  giysi: sirali('Açık renk|Koyu renk|Reflektör malzemesi var|Tespit edilemedi'),
  koltuk: sirali('Ön koltuk|Ara/koridor|Arka koltuk|Kasa içi|Araç üstü|Tespit edilemedi'),
  yolcuKemer: sirali('Takılı|Takılı değil|Zorunlu değil|Belirsiz (emniyet kemeri ve kask için)|Kask takılı|Kask takılı değil|Kaskı yok'),
} satisfies Record<string, Tablo>

export const V = {
  akisYonu: { 1: 'Bölünmüş yol – tek yönlü taşıt yolu', 2: 'Tek yönlü', 3: 'Çift yönlü' } as Tablo,
  kaplama: { 1: 'Asfalt', 2: 'Sathi kaplama', 3: 'Beton', 4: 'Kilitli parke / parke taşı', 5: 'Stabilize', 6: 'Toprak' } as Tablo,
  /** Formda sınıf ve tip tek kutudur; sistemde ayrı alanlardır */
  yolSinifi: { 3: 'Otoyol', 4: 'Devlet yolu', 5: 'İl yolu', 6: 'Köy yolu', 7: 'Orman yolu', 11: 'Özel kullanım / tesis içi yol' } as Tablo,
  yolTipi: { 1: 'Cadde', 2: 'Sokak', 8: 'Servis yolu', 9: 'Bağlantı yolu / kavşak kolu' } as Tablo,
  serit: { 1: 'Tek şerit', 2: 'İki şerit', 3: 'Üç şerit', 4: 'Dört şerit' } as Tablo,
  seritCizgisi: { 2: 'Şerit çizgisi yok', 3: 'Hatalı / uygunsuz' } as Tablo,
  aydinlatma: { 1: 'Aydınlatma mevcut ve çalışıyor', 2: 'Aydınlatma mevcut ancak çalışmıyor', 3: 'Aydınlatma mevcut değil' } as Tablo,
  hava: { 1: 'Açık / Yağışsız', 2: 'Sis / Pus', 3: 'Yağmur', 4: 'Kar yağışı', 5: 'Yağmur; Kar yağışı', 6: 'Dolu / Donan yağış', 7: 'Yoğun kar / Tipi', 8: 'Kuvvetli rüzgâr', 9: 'Toz / Kum / Meteorolojik taşınım', 10: 'Bulutlu / Kapalı' } as Tablo,
  yuzey: { 1: 'Kuru', 2: 'Islak', 3: 'Karlı', 4: 'Buzlu', 5: 'Su birikintili', 6: 'Diğer' } as Tablo,
  dusey: { 1: 'Eğimsiz / yaklaşık düz', 4: 'Tepe düşey kurbu' } as Tablo,
  kavsak: { 1: 'Üç kollu / T kavşak', 2: 'Y kavşak', 3: 'Dört kollu kavşak', 4: 'Dönel kavşak', 5: 'Katlı kavşak / bağlantı alanı', 6: 'Diğer' } as Tablo,
  gecit: { 1: 'Hemzemin demiryolu geçidi', 2: 'Kontrolsüz hemzemin geçit', 3: 'Okul geçidi', 4: 'Yaya geçidi', 5: 'Geçit bulunmuyor' } as Tablo,
  yuzeyHatasi: { 1: 'Tekerlek izi / oluklaşma', 2: 'Çökme / oturma', 3: 'Çökme / oturma', 6: 'Çukur' } as Tablo,
  olus: { 1: '1. Karşılıklı Çarpışma', 2: '2. Arkadan Çarpma', 3: '3. Yandan Çarpma', 4: '4.Yan Yana Çarpışma', 5: '5. Duran Araca Çarpma', 6: '6. Zincirleme Çarpışma', 7: '7. Çoklu Çarpışma', 8: '8. Engel/Cisim ile Çarpışma', 9: '9. Yaya ya Çarpma', 10: '10. Hayvana Çarpma', 11: '11. Devrilme,Svrulma,Takla atma', 12: '12. Yoldan Çıkma', 13: '13. Araçtan İnsan Düşmesi', 14: '14.Araçtan Cisim düşmesi', 15: '15. Park Etmiş Araca Çarpma' } as Tablo,
  /** Sistemin listesinde 2 ve 3 formdakinin tersidir */
  aracSayisi: { 1: '1. Tek Araçlı kaza', 2: '3. İki raçlı kaza', 3: '2. Çok Araçlı Kaza' } as Tablo,
  ilkCarpisma: { 1: '1. Yol  Üzerinde', 2: '2. Banket Üzerinde', 3: '3. Orta Refujda', 4: '4. Yol kenarında ( Banket Dışı)', 5: '5. Yaya Kaldırımında Çarpma', 6: '6. Durak önünde', 7: '7. Hemzemin Geçidinde', 8: '8. Yaya Geçidinde', 9: '9. Okul Geçidinde', 10: '10. Diğerleri', 11: '11. Tespit edilemedi', 12: 'Bisiklet şeridi', 13: 'Bisiklet yolu' } as Tablo,
  cins: { 1: 'Bisiklet', 3: 'Motorlu bisiklet', 4: 'Motosiklet', 5: 'Otomobil', 6: 'Minibüs', 7: 'Kamyonet', 8: 'Kamyon', 9: 'Çekici', 10: 'Otobüs', 11: 'Traktör', 12: 'Arazi taşıtı', 13: 'Özel amaçlı araç', 14: 'İş makinesi', 15: 'Ambulans/acil yardım aracı', 16: 'Tanker', 17: 'Tren', 18: 'Tramvay', 19: 'Diğer', 20: 'Elektrikli kişisel ulaşım aracı', 2: 'At arabası' } as Tablo,
  amac: { 1: 'Hususi', 2: 'Ticari', 3: 'Kolluk/güvenlik görevi', 4: 'Resmî', 5: 'Resmî', 6: 'Tarımsal faaliyet' } as Tablo,
  surucuSonuc: { 1: 'EXS', 2: 'YARALI', 3: 'SAĞLAM' } as Tablo,
  belgeDurumu: { 1: 'Belgesi var', 2: 'Belge yetersiz', 4: 'Geçici alımda', 6: 'Belirsiz' } as Tablo,
}
/** Listede bulunması gereken (Veri Girişi seçenekleriyle birebir) değerler — sınama: tests/unit/tutanak-oku.test.ts */
export const LISTE_DISI = new Set(['Sathi kaplama', '10. Hayvana Çarpma', 'Bisiklet şeridi', 'Bisiklet yolu', 'At arabası', 'Arazi taşıtı', 'Tanker', 'Tren', 'Tramvay', 'Yağmur; Kar yağışı'])
