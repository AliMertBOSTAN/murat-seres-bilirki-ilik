/** Rehber metinleri: Modüller grubu (menüde "Modüller" başlığı altındaki hesap modülleri). Modül kapalıysa bölüm gösterilmez. */
import type { RehberBolumu } from './tipler'

export const MODULLER: RehberBolumu[] = [
  {
    id: 'gunes', grup: 'Modüller', baslik: 'Güneş Etkenliği', ozet: 'Kaza anında güneşin sürücünün gözünü alıp almadığı: girdiler, hesap ve rapor metni.', yol: '/modul/gunes', modul: 'gunes-etkenligi',
    adimlar: [
      { hedef: 'main [role="tablist"]', baslik: 'Sekmeler', metin: 'Modül, kaza anında güneşin sürücünün görüşünü kamaştırıp kamaştırmadığını inceler. **Model** sekmesi yöntemi anlatır; işi **Vaka Girişi**, **Hesap** ve **Rapor Çıktısı** sekmelerinde yaparsınız.' },
      { yol: '/modul/gunes/vaka', hedef: '[data-rehber="gunes-panel"]', baslik: 'Vaka Girişi', metin: 'Tarih, saat ve konum Veri Girişi\'nden gelir; her aracın **seyir yönünü** (0 = kuzey, 90 = doğu) ve hızını burada ya da Veri Girişi › Araçlar\'da girersiniz. Konumu ve yönü sağdaki haritadan da seçebilirsiniz.', ipucu: 'Burada değiştirdiğiniz değer Veri Girişi\'nde de değişir.' },
      { yol: '/modul/gunes/hesap', hedef: '[data-rehber="gunes-panel"]', baslik: 'Hesap', metin: 'Güneşin o andaki yüksekliği ve yönü ile her araç için bakış doğrultusuyla güneş arasındaki açı (θ) hesaplanır. Açı küçüldükçe kamaşma artar; sınıf ve K katsayısı aracın yanında yazar.', ipucu: 'Eksik bilgi varsa (konum, saat, seyir yönü) bu sekme neyin eksik olduğunu söyler.' },
      { yol: '/modul/gunes/rapor', hedef: '[data-rehber="gunes-panel"]', baslik: 'Rapor Çıktısı', metin: 'Rapora girecek özet ve her araç için değerlendirme cümlesi burada görünür. Sonuç ayrıca gün durumu ve saat gibi ilgili kartlara **öneri** olarak düşer; kartta «Uygula» demeden karta yazılmaz.', ipucu: 'Tarih, saat ya da konum eksikse bu sekmede de neyin eksik olduğu yazar.' },
    ],
  },
  {
    id: 'gorus-fren-hiz', grup: 'Modüller', baslik: 'Görüş Mesafesi – Fren İzi – Hız', ozet: 'Sürücü başına kamera hızı, fren izi hızı, durma mesafesi ve görüşe göre azami hız.', yol: '/modul/gorus-fren-hiz', modul: 'gorus-fren-hiz',
    adimlar: [
      { hedef: '#gfh h3', baslik: 'Modül ne hesaplar?', metin: 'Her sürücü için görüş mesafesi, fren izi ve kamera kaydındaki zaman / mesafeden hız, durma mesafesi ve görüşe göre azami hız ayrı ayrı hesaplanır. Aynı bölüm **{menu:/analiz/yer-istatistik}** sayfasının altında da yer alır.' },
      { yol: '/dosya/veri#gfh-veri', hedef: '#gfh-veri', baslik: 'Ölçümler nerede girilir?', metin: 'Ölçümler **Veri Girişi › Sürücüler** sekmesinin altındaki bu kutuya, her sürücü için ayrı girilir. Bilinmeyen ölçümü boş bırakın; yalnız girilen verilerle yapılabilen hesap yapılır.' },
      { hedef: '#gfh details', baslik: 'Kullanım ve teknik sınırlar', metin: 'Hesabın hangi varsayımlarla yapıldığını ve sonucun nasıl okunacağını anlatan maddelerdir. Sonuç tablosu bunun altında, en az bir sürücü için ölçüm girildiğinde görünür.' },
      { hedef: '[data-rehber="gfh-detay"]', baslik: 'Detay inceleme', metin: 'Sürücüyü seçip görüş koşulları, fren izi ve hız karşılaştırması üzerine inceleme notlarınızı ve değerlendirmenizi yazın; rapordaki modül bölümüne girer.' },
    ],
  },
  {
    id: 'istatistik-risk', grup: 'Modüller', baslik: 'İstatistik ve Risk', ozet: 'Kaza yeri kesiminin trafik hacmi ve kaza verisinden kaza oranı ve risk değerlendirmesi.', yol: '/modul/istatistik-risk', modul: 'istatistik-risk',
    adimlar: [
      { hedef: '[data-ir-sonuc]', baslik: 'Özet değerler', metin: 'Kesimin günlük trafiği, kaza oranı ve beklenen kaza sayısı burada özetlenir. Bu sonuçlar **bağlam bilgisidir**; tek başına nedensellik ya da kusur sonucu doğurmaz.' },
      { yol: '/dosya/veri#ir-veri', hedef: '#ir-veri', baslik: 'Girdiler nerede?', metin: 'Kesimin uzunluğu, incelenen dönem ve o dönemdeki kaza sayıları **Veri Girişi › Kaza Yer ve Zamanı** sekmesinin altındaki bu kutuya girilir.' },
      { hedef: '[data-rehber="ir-rqc"]', baslik: 'KGM ölçütleri', metin: 'Kesimin kaza oranı KGM\'nin kritik değerleriyle karşılaştırılır. Veri eksikse burada «Veri yok» yazar ve neyin girilmesi gerektiği belirtilir.' },
      { hedef: '[data-ir-rapor]', baslik: 'Rapor metni', metin: 'Girilen verilere göre rapora girecek paragraflar burada önizlenir. Kesim verisi girilmediyse bölüm rapora girmez; burada da öyle yazar.' },
    ],
  },
  {
    id: 'ayna', grup: 'Modüller', baslik: 'Ayna Görüş Analizi', ozet: 'Sürücünün aynalardan ve ön camdan hedefi ne kadar süre görebildiği.', yol: '/modul/ayna', modul: 'ayna',
    adimlar: [
      { hedef: 'main [role="tablist"]', baslik: 'Araç seçimi', metin: 'Analiz her araç için ayrı yapılır; araç sekmesini seçin.', ipucu: 'Sekme yoksa önce Veri Girişi › Araçlar\'da araç ekleyin.' },
      { hedef: '#ayna-veri', baslik: 'Girdiler', metin: 'Üç grup bilgi girilir: **araç ve sürücü geometrisi**, **aynalar** ve **olay** (hedef, manevra, hedefin konumu ve bağıl hızı). Aynı kutu Veri Girişi › Araçlar sekmesinde de vardır; ikisi aynı veriyi gösterir.' },
      { hedef: '#ayna-veri', baslik: 'Sonuç', metin: 'Hedef, manevra, konum ve bağıl hız girilince kutunun altında sonuç çıkar: hedefin manevra öncesinde ne kadar süre görülebilir olduğu ve eksik ya da ayarsız aynanın etkisi. Sonuç ilgili araç kartına öneri olarak düşer ve rapora ayrı bölüm olarak girer.' },
    ],
  },
  {
    id: 'kavsak', grup: 'Modüller', baslik: 'Kavşak Analizi', ozet: 'Kavşakta geçiş hakkı, görüş ve durma imkânı, sinyal süreleri.', yol: '/modul/kavsak', modul: 'kavsak',
    adimlar: [
      { hedef: '[data-testid="kavsak-sonuc"]', baslik: 'Kavşak ve geçiş hakkı', metin: 'Kavşağın şeması, tipi ve araç çiftleri arasında **ilk geçiş hakkının** kimde olduğu burada görünür. Modül kusur nitelendirmesi yapmaz; kuralı ve dayanağını gösterir.' },
      { yol: '/dosya/veri#kavsak-veri', hedef: '#kavsak-veri', baslik: 'Girdiler nerede?', metin: 'Kavşağın kolları ve kontrol türü **Veri Girişi › Gün, Hava ve Yol Elemanları** sekmesindeki «Kavşak ayrıntısı» kutusuna girilir. Her aracın geldiği kol ve hareketi Araçlar sekmesinde, yayanınki Yayalar sekmesindedir.' },
      { hedef: '[data-testid="kavsak-sonuc"] + section', baslik: 'Görüş ve durma imkânı', metin: 'Her aracın görüş mesafesinde durup duramayacağı gösterilir. Değerler Görüş Mesafesi – Fren İzi – Hız modülünden gelir; önce onu doldurun.' },
    ],
  },
  {
    id: 'iz-analizi', grup: 'Modüller', baslik: 'İz Analizi', ozet: 'Savrulma, fren, sürüklenme gibi izlerden hız aralığı; iz kayıtlarını girme.', yol: '/modul/iz-analizi', modul: 'iz-analizi',
    adimlar: [
      { hedef: '[data-rehber="iz-sonuclar"]', baslik: 'İz kayıtları ve hız aralıkları', metin: 'Girdiğiniz her iz için hesaplanan hız aralığı (en az – en çok) burada listelenir. Kayıt yoksa liste boştur.' },
      { yol: '/dosya/veri#iz-veri', hedef: '[data-testid="iz-veri"]', baslik: 'İz kaydı ekleme', metin: 'İzler **Veri Girişi › İzler** sekmesinde girilir. **Yeni iz türü**nü seçip **+ İz ekle**\'ye basın; izin sahibini, ölçüsünü, kaynak belgesini ve fotoğraflarını girin.', ipucu: 'Düz, tek yüzeyli fren izi buraya değil, Sürücüler sekmesindeki görüş – fren izi – hız kutusuna girilir.' },
      { hedef: '[data-rehber="iz-sonuclar"]', baslik: 'Sonucun kullanımı', metin: 'Sonuçlar izle ilgili kartlara öneri olarak düşer ve iz kaydı girildiyse rapora ayrı bölüm olarak eklenir.' },
    ],
  },
  {
    id: 'emniyet-kemeri', grup: 'Modüller', baslik: 'Emniyet Kemeri İncelemesi', ozet: 'Sürücü ve yolcular için kemer sistemi, kullanım bulguları ve bilirkişi kanaati.', yol: '/modul/emniyet-kemeri', modul: 'emniyet-kemeri',
    adimlar: [
      { hedef: 'main [role="tablist"]', baslik: 'Kişi seçimi', metin: 'İnceleme her sürücü ve yolcu için ayrı yapılır; kişiyi sekmeden seçin.', ipucu: 'Sekme yoksa önce Veri Girişi\'nde sürücü ya da yolcu ekleyin.' },
      { hedef: '[data-testid="kemer-formu"]', baslik: 'Kemer sistemi soruları', metin: 'Bağlantı noktaları, kayış ve kilit düzeneği ile kullanım biçimi sorularını cevaplayın. **Cevaplamadığınız soru raporda yer almaz.** Aynı form Veri Girişi\'nde sürücü ve yolcu sekmelerinin altında da vardır.' },
      { hedef: '[data-testid="kemer-bulgular"]', baslik: 'Kemer takılı mıydı?', metin: 'Kemerin kullanıldığını ve kullanılmadığını destekleyen bulguları ayrı ayrı işaretleyin.' },
      { hedef: '[data-rehber="kemer-kanaat"]', baslik: 'Bilirkişi kanaati', metin: 'Sonucu siz seçersiniz: **Kullanıldı**, **Hatalı kullanıldı**, **Kullanılmadı** ya da **Belirlenemedi**. Cevaplardan kendiliğinden seçilmez. Kanaat seçilince ilgili kişi kartına öneri düşer.' },
    ],
  },
  {
    id: 'surucu-fizyo', grup: 'Modüller', baslik: 'Sürücü Yaşı, Cinsiyeti ve Boyu', ozet: 'Üç isteğe bağlı bölüm: yaş, cinsiyet ve ergonomi, boy ve kokpit uyumu.', yol: '/modul/surucu-fizyo', modul: 'surucu-fizyo',
    adimlar: [
      { hedef: '[data-testid="fizyo-formu"]', baslik: 'Üç isteğe bağlı bölüm', metin: 'Sürücünün yaşı, cinsiyeti ve boyu ayrı bölümlerdir ve hepsi isteğe bağlıdır. İncelemek istediğiniz bölümü **İncele** ile açın; gerekmiyorsa hiç açmayın.', ipucu: 'Sürücü sekmesi yoksa önce Veri Girişi\'nde sürücü ekleyin.' },
      { hedef: '[data-testid="fizyo-formu"] [data-testid^="fizyo-"]', baslik: 'Bir bölümü doldurma', metin: 'Bölüm açılınca girdileri doldurun; **Otomatik profil** hesaplanır. Değerlendirmeyi siz seçersiniz, kapanış çeklistini cevaplarsınız. Bölüm rapora yalnız **Rapora ekle** anahtarı açıksa girer.', ipucu: '«Kapat» girdiklerinizi silmez; bölümü rapordan çıkarır.' },
    ],
  },
  {
    id: 'arac-hasar', grup: 'Modüller', baslik: 'Araç Hasar Şeması', ozet: 'Araç türünün şemasında hasarlı parçalar, hasar türleri ve yaklaşık hasar payı.', yol: '/modul/arac-hasar', modul: 'arac-hasar',
    adimlar: [
      { hedef: '[data-testid="hasar-formu"]', baslik: 'Araç şeması', metin: 'Şema, Veri Girişi\'ndeki **araç cinsine** göre kendiliğinden gelir; gerekirse buradan değiştirin. Aynı form Veri Girişi\'nde Araçlar sekmesinin altında da vardır.', ipucu: 'Çekici + yarı römorkta iki şema birlikte gelir. Araç sekmesi yoksa önce Veri Girişi\'nde araç ekleyin.' },
      { hedef: '[data-testid="hasar-formu"]', baslik: 'Hasarı işaretleme', metin: 'Hasarlı parçaya tıklayın, sonra **ezik, çizik, kırık** gibi hasar türünü seçin; bir parçada birden çok tür olabilir. Şemada görünmeyen parçalar (hava yastığı, şasi, motor…) çizimin altındaki listededir.' },
      { hedef: '[data-testid="hasar-formu"]', baslik: 'Hasar payı ve rapor', metin: 'Yüzde; araç türüne göre tahminî parça paylarından hesaplanır, **onarım bedeli değildir**. Hasar rapora ya da tutanağa yalnız **ekle** anahtarı açılırsa girer; sistem istatistiğinde her durumda kullanılır.' },
    ],
  },
]
