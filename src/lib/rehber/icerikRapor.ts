/** Rehber metinleri: Rapor grubu (Açıklamalar → rapor bölümleri → Sonuç Özeti). Bölüm numaraları yazılmaz; {menu:/yol} menüdeki güncel adı verir. */
import type { RehberBolumu } from './tipler'

const KART = '[data-rehber="kart-baslik"]'

export const RAPOR: RehberBolumu[] = [
  {
    id: 'aciklamalar', grup: 'Rapor', baslik: 'Açıklamalar', ozet: 'Raporun giriş yazısı: hazır metni seçme, düzenleme ya da kendi metninizi yazma.', yol: '/rapor/aciklamalar',
    adimlar: [
      { hedef: '[data-testid="mahkeme-bilgisi"]', baslik: 'Mahkeme ve taraf bilgileri', metin: 'Giriş sayfasında seçtiğiniz mahkeme ile Veri Girişi\'ndeki taraf ve görevlendirme bilgileri burada özetlenir. Boş kalan satırdaki **Doldur** bağlantısı sizi ilgili alana götürür.' },
      { hedef: '[data-testid="aciklama-secimi"]', baslik: 'Giriş yazısını seçin', metin: 'Dört seçenek vardır: **Tarafsız — kısa**, **Tarafsız — ayrıntılı**, **Rapora itiraz metni** ve **Kendi metnim**. Hazır metinler mahkeme ve dosya bilgileriyle kendiliğinden dolar.', ipucu: '«Rapora itiraz metni» taraf adına yazılan itiraz içindir; tarafsız raporda kullanmayın.' },
      { hedef: '[data-testid="aciklama-secimi"]', baslik: 'Metni düzenleme', metin: 'Hazır metni değiştirmek için **Bu metni düzenle**\'ye basın. Değişiklik yalnız bu rapor için geçerlidir; **Hazır hâline dön** ile geri alınır. Kutunun altındaki düğmeler dosyadaki bir bilgiyi (ör. görevlendirme cümlesi, keşif tarihi) metne ekler.' },
      { hedef: 'main header > div:last-child', baslik: 'Raporda yer alsın', metin: '**Raporda yer alsın** anahtarı giriş yazısını rapora ekler ya da çıkarır. **Belge başlığı (tüm sayfalar)** anahtarı firma ve doküman bilgisi tablosunu raporun her sayfasına koyar.' },
      { hedef: '[data-testid="aciklama-onizleme"]', baslik: 'Raporda böyle görünür', metin: 'Seçtiğiniz ya da yazdığınız metnin rapordaki görünüşü aşağıdadır; yazdıkça güncellenir.' },
    ],
  },
  {
    id: 'yer-istatistik', grup: 'Rapor', baslik: 'Kazanın Yeri, Zamanı ve İstatistik', ozet: 'Kaza yerinin il / ilçe istatistikleri, yol kesimi, kaza oranları ve risk değerlendirmesi.', yol: '/analiz/yer-istatistik',
    adimlar: [
      { hedef: '[data-rehber="yer-ozet"]', baslik: 'Yer ve zaman özeti', metin: 'Tarih, gün, saat ve adres Veri Girişi\'nden gelir; değiştirmek için oraya gidin. Altındaki dört saati (olay, inceleme başlama, ambulans geliş, kaza ihbar) burada girersiniz.' },
      { hedef: '[data-rehber="kesim-verileri"]', baslik: 'İl, ilçe ve yol kesimi', metin: '**Yol No / Kesim No**\'yu, yolun yönünü ve hareketini seçin. İl ve ilçenin nüfus, araç ve kaza sayıları seçtiğiniz yere göre kendiliğinden gelir.' },
      { hedef: '[data-rehber="kaza-oranlari"]', baslik: 'Kaza oranları', metin: 'Nüfusa (Rn), taşıt sayısına (Rt) ve taşıt-km\'ye (Rk) göre kaza oranları hesaplanır. Buraya bir şey yazılmaz.' },
      { hedef: '[data-rehber="risk-siklik"]', baslik: 'Risk ve olası sıklık', metin: 'Yaya ve araç katsayılarını girin, olası sıklığı seçin; risk değerleri bu kutunun içinde hesaplanır.' },
      { hedef: '[data-rehber="metin-bloklari"]', baslik: 'Metin blokları', metin: 'Başlığa basınca bloğun seçenekleri açılır; dosyaya uyanları işaretleyin. Çok seçenekli bloklarda üstteki **Bloklarda ara** kutusuna başlığı ya da seçeneği yazın. İşaretlediğiniz bir metin sonradan listeden kaldırılırsa **listede yok** notuyla işaretli kalır.', ipucu: 'Yönetici, başlığın yanındaki ✎ ile o bloğun seçeneklerini ve başlığını düzenler.' },
      { hedef: '#gfh', baslik: 'Görüş mesafesi, fren izi ve hız', metin: 'Sürücü başına hız ve durma mesafesi hesabı bu sayfanın altındadır. Ölçümler Veri Girişi › Sürücüler sekmesinde girilir; burada sonuç tablosunu görür, inceleme notlarınızı yazarsınız.', ipucu: 'Bu bölüm yalnız Görüş – Fren İzi – Hız modülü açıkken görünür.' },
      { hedef: 'main header button.btn-outline', baslik: 'Neden?', metin: 'Sağ üstteki **Neden?** düğmesi, bu sayfadaki her değerin hangi veriden ve hangi hesapla geldiğini adım adım gösterir.' },
    ],
  },
  {
    id: 'yol-cevre', grup: 'Rapor', baslik: 'Yol ve Çevre Elemanları', ozet: 'Bir inceleme kartı baştan sona nasıl doldurulur: tanım, nedensellik derecesi, sınıflandırma, tespitler, mütalaa, ekler.', yol: '/analiz/yol-elemanlari',
    adimlar: [
      { hedef: '[data-rehber="kart-cipleri"]', baslik: 'Sayfadaki kartlar', metin: 'Bu sayfada yol, hava ve çevreyle ilgili her madde ayrı bir **kart**tır. Buradaki küçük düğmeler kartların listesidir: birine basınca yalnız o kart görünür, **Tümü** hepsini geri getirir. Doldurulan kartın düğmesi sonucuna göre renklenir.' },
      { hedef: '[data-rehber="kart-filtresi"]', baslik: 'Süzme', metin: 'Yalnız **ETKEN**, yalnız **İNCELENMELİ**, yalnız **ÖZEL İNCELEMELİ** (Aranmadı) ya da henüz doldurmadığınız (**Boş**) kartları göstermek için kullanın. **Sıkışık** anahtarı kartları daha kısa gösterir.' },
      { hedef: KART, baslik: 'Kartın başlığı ve durumu', metin: 'Başlıkta maddenin numarası ve adı, sağında kartın **durumu** yazar: ETKEN, İNCELENMELİ ya da ETKEN DEĞİL. Durumu siz yazmazsınız; aşağıdaki seçiminizden çıkar.' },
      { hedef: '[data-rehber="st02-tanim"]', baslik: '1. Tanım', metin: 'Bu maddenin ne olduğunu ve kazayla nasıl bir bağı olabileceğini anlatan hazır metindir. Okumak içindir; satıra basınca açılır ya da kapanır.' },
      { hedef: '[data-rehber="st02-derece"]', baslik: '4. Nedensellik derecesi (durumu belirler)', metin: 'Kartın en önemli seçimidir; tanımın yanında (telefonda altında) durur. **Doğrudan etkili** kartı ETKEN yapar; **Ortam belirleyici**, **Katkı sağlayıcı** ve **Kritik / zorunlu bağ** İNCELENMELİ; **Bağ yok** ve **Belirlenemedi** ETKEN DEĞİL. Olayla illiyet bağına işaret eden bulgu olmadığı için araştırmadığınız hususta **Aranmadı** seçin: kart gri, ÖZEL İNCELEMELİ olur.', ipucu: 'Kutu sarıysa henüz seçim yapılmamıştır. Seçili düğmeye yeniden basınca seçim kalkar.' },
      { hedef: '[data-rehber="st02-sinif"]', baslik: '5. Durum sınıflandırması', metin: 'Veri Girişi\'nde seçtiğiniz değer buraya kendiliğinden gelir; altında o durumun açıklaması görünür. Sağ üstteki **Veri Girişi** bağlantısı alanın kendisine götürür.', ipucu: 'Burası boşsa önce Veri Girişi\'ndeki ilgili alanı doldurun.' },
      { hedef: '[data-rehber="st02-tespitler"]', baslik: '6, 7 ve 8: tespit, inceleme, tedbir', metin: '**Somut tespitler**de dosyada gördüklerinizi işaretleyin; listede yoksa **+ Tespit ekle**ye basın: açılan pencerede kayıtlı tam listeyi görür, orada da yoksa kendiniz yazarsınız. Yazdığınız, bu kartın listesine kaydedilir ve sonraki dosyalarda da çıkar (yöneticinin ayarına göre herkese ya da yalnız size). **İnceleme durumu**nda incelemenin nasıl yapıldığını, **Tedbir alma durumu**nda alınan ya da alınmayan tedbirleri aynı yolla seçin. Seçtikleriniz rapora ve hazır mütalaaya girer.' },
      { hedef: '[data-rehber="kart-delil"]', baslik: '9. Delil kodlaması', metin: 'Bu tespiti hangi delile dayandırdığınızı işaretleyin (fotoğraf, tutanak, kamera kaydı…). Seçilen kodlar raporda kartla birlikte yazılır. Listede yoksa **+ Delil kodu ekle** ile arayıp ekleyin.' },
      { hedef: '[data-testid="mutalaa"]', baslik: 'Mütalaa', metin: 'Bilirkişi görüşünüzü buraya yazın. Kartta seçim yapınca kutu hazır metinle kendiliğinden dolar; **kısa · ayrıntılı** ile uzunluğunu seçersiniz. Nedensellik derecesi seçilmediyse metin yalnız kaydettiklerinizi aktarır, olayla bağ konusunda sonuç yazmaz. Seçimler birbiriyle çelişiyorsa metin yazılmaz, nedeni kutunun altında söylenir. Kişinin adı ve aracın plakası **{menu:/dosya/veri}** sayfasından gelir; girilmemişse sıra numarası yazılır. Üstüne yazdığınız an metin sizin olur ve artık kendiliğinden değişmez.', ipucu: 'Hazır metin rapora girer; okuyup onaylamadan bırakmayın.' },
      { hedef: '[data-rehber="kart-sorumlu"]', baslik: 'Sorumlu ve Hâkim / Savcı tespiti', metin: 'Bu maddeden kimin sorumlu olduğunu **Sorumlu Tespiti**\'nden, mahkemenin takdirine bırakılan hususu **Hâkim / Savcı Tespit**\'ten seçin. İkisi de isteğe bağlıdır.' },
      { hedef: '[data-testid="ek-bilirkisi-iste"]', baslik: 'Ek bilirkişi gerekiyorsa', metin: 'Konu uzmanlığınızın dışındaysa kutuyu işaretleyin, gereken uzmanlığı seçin ve nedenini yazın. İstek **{menu:/rapor/bilirkisiler}** sayfasındaki tabloya kendiliğinden eklenir.' },
      { hedef: '[data-testid="ek-dugmesi"]', baslik: '📎 Karta ek koyma', metin: 'Bu kartla ilgili fotoğraf, kroki ya da tutanağı buradan eklersiniz: düğme bir pencere açar, dosyayı orada seçersiniz. Düğme altın renkliyse bu madde için ek dosya hazırlanması beklenir.' },
      { hedef: '[data-rehber="neden-nasil"]', baslik: 'Neden / Nasıl?', metin: 'Kartın durumunun hangi seçimden ve hangi kuraldan çıktığını gösterir. Birçok kartta ayrıca doldurulmuş bir **örnek uygulama** vardır; rehberdir, rapora girmez.' },
      { hedef: '[data-rehber="modul-onerisi"]', baslik: 'Modül önerisi', metin: 'Bazı kartlarda bir hesap modülünün önerisi mavi kutuda görünür (ör. güneş, kavşak, iz). **Uygula**\'ya basarsanız öneri karta yazılır; basmazsanız hiçbir şey değişmez.', ipucu: 'Öneri kutusu yalnız ilgili modüle veri girildiğinde çıkar.' },
    ],
  },
  {
    id: 'araclar', grup: 'Rapor', baslik: 'Araçlar', ozet: 'Her araç için ayrı inceleme kartları; araçlar arasında geçiş ve yan yana karşılaştırma.', yol: '/analiz/grup/arac-st02/1',
    adimlar: [
      { hedef: '[data-rehber="varlik-secimi"]', baslik: 'Araç seçimi', metin: 'Kartlar her araç için ayrı doldurulur. Numaralı düğmelerle araç değiştirin; **+ Araç ekle** yeni araç açar (bilgilerini Veri Girişi › Araçlar\'da girersiniz).' },
      { hedef: KART, baslik: 'Kartlar aynı biçimde doldurulur', metin: 'Araç kartları **{menu:/analiz/yol-elemanlari}** kartlarıyla aynıdır: sınıflandırma Veri Girişi\'nden gelir, **nedensellik derecesi** kartın sonucunu belirler, tespit, delil ve mütalaa eklenir.' },
      { hedef: 'main header > div:last-child', baslik: 'Yan yana karşılaştırma', metin: 'Dosyada birden fazla araç varsa burada **Yan yana** anahtarı çıkar: aynı kartı iki araç için yan yana gösterir.' },
    ],
  },
  {
    id: 'arac-ek', grup: 'Rapor', baslik: 'Araç Ek Tespitleri', ozet: 'Araç bölümünün devamı: araç içi kamera, plaka, dorse gibi ek maddeler.', yol: '/analiz/arac/1',
    adimlar: [
      { hedef: '[data-rehber="varlik-secimi"]', baslik: 'Araç bölümünün devamı', metin: 'Buradaki kartlar araçla ilgili ek maddelerdir ve yine her araç için ayrıdır. Aracı üstteki numaralı düğmelerden seçin.' },
      { hedef: '[data-rehber="v1-derece"]', baslik: '4. Nedensellik derecesi (durumu belirler)', metin: 'Kartın sonucu bu seçimden çıkar, yol ve araç kartlarındaki gibi: **Doğrudan etkili** kartı ETKEN yapar; **Ortam belirleyici**, **Katkı sağlayıcı** ve **Kritik / zorunlu bağ** İNCELENMELİ; **Bağ yok** ve **Belirlenemedi** ETKEN DEĞİL. Olayla illiyet bağına işaret eden bulgu olmadığı için araştırmadığınız hususta **Aranmadı** seçin: kart gri, ÖZEL İNCELEMELİ olur.', ipucu: 'Kutu sarıysa henüz seçim yapılmamıştır; kartın durumu da boştur.' },
      { hedef: '[data-rehber="v1-deger-inceleme"]', baslik: '5. Durum sınıflandırması', metin: 'Maddenin değerini listeden seçin ya da yazın.' },
      { hedef: '[data-rehber="v1-somut-tedbir"]', baslik: '6, 7 ve 8: tespit, inceleme, tedbir', metin: 'En çok kullanılan üç kayıt kartta hazır durur, işaretlemeniz yeter. **+ Tespit ekle** ve **+ Tedbir ekle** tam listeyi açar; orada yoksa yazıp ekleyin, sonraki dosyalarda da çıkar. **İnceleme Durumu**\'nda ne bulduğunuzu seçin (yeterli, yetersiz, var, yok…): rapora ve hazır mütalaaya girer, kartın durumunu değiştirmez.' },
      { hedef: '[data-rehber="v1-kazada"]', baslik: 'Kazada Durumu', metin: 'Seçimlerinize göre kurulan cümledir; siz yazmazsınız. Altındaki **Mütalaa** kutusuna kendi görüşünüzü ekleyin.' },
      { hedef: '[data-rehber="v1-tespit"]', baslik: 'Tespit yöntemi ve 9. Delil kodlaması', metin: 'Tespiti nasıl yaptığınızı (**Tespit Yöntemi**), dayandığınız **delil kodunu** ve isterseniz **Tespit doğrulama**yı seçin.' },
    ],
  },
  {
    id: 'suruculer', grup: 'Rapor', baslik: 'Sürücüler', ozet: 'Sürücü kartları: Veri Girişi bilgisiyle başlar, nedensellik derecesi kartın sonucunu belirler.', yol: '/analiz/surucu/1',
    adimlar: [
      { hedef: '[data-rehber="varlik-secimi"]', baslik: 'Sürücü seçimi', metin: 'Kartlar her sürücü için ayrı doldurulur; numaralı düğmelerle sürücü değiştirin.' },
      { hedef: '[data-testid="kisi-veri-ozeti"]', baslik: 'Veri Girişi\'nden gelen bilgiler', metin: 'Bu sürücü için Veri Girişi\'nde doldurduğunuz bilgiler burada toplu görünür. Bir bilgiye basınca Veri Girişi\'ndeki alanına gidersiniz; düzeltme orada yapılır.' },
      { hedef: '[data-testid="kart-verisi"]', baslik: 'Kart, veriyle başlar', metin: 'Her kişi kartının başında o kartın konusuna ait Veri Girişi bilgisi durur. «— girilmemiş —» yazıyorsa üzerine basıp bilgiyi girin.' },
      { hedef: '[data-rehber="v1-derece"]', baslik: '4. Nedensellik derecesi (durumu belirler)', metin: 'Kartın sonucu bu seçimden çıkar, yol ve araç kartlarındaki gibi: **Doğrudan etkili** kartı ETKEN yapar; **Ortam belirleyici**, **Katkı sağlayıcı** ve **Kritik / zorunlu bağ** İNCELENMELİ; **Bağ yok** ve **Belirlenemedi** ETKEN DEĞİL. Olayla illiyet bağına işaret eden bulgu olmadığı için araştırmadığınız hususta **Aranmadı** seçin: kart gri, ÖZEL İNCELEMELİ olur.', ipucu: 'Kutu sarıysa henüz seçim yapılmamıştır; kartın durumu da boştur.' },
      { hedef: '[data-rehber="v1-inceleme"]', baslik: '7. İnceleme Durumu', metin: 'İncelemede ne bulduğunuzu seçin (yeterli, yetersiz, var, yok…). Bulgu olarak rapora ve hazır mütalaaya girer; kartın durumunu **değiştirmez**.', ipucu: 'Daha önce yalnız İnceleme Durumu seçilmiş kartlarda durum boş görünür; nedensellik derecesini seçince dolar.' },
      { hedef: '[data-rehber="v1-somut-tedbir"]', baslik: 'Somut tespitler ve tedbirler', metin: 'Bu kartların listesi siz kullandıkça oluşur. En çok kullanılan üç kayıt kartta durur; **+ Tespit ekle** ve **+ Tedbir ekle** tam listeyi açar. Orada yoksa yazıp **+ Ekle**ye basın: hem karta eklenir hem listeye kaydedilir.', ipucu: 'Listeyi bütün bilirkişiler görür; kişi adı ve plaka yazmayın.' },
      { hedef: '[data-testid="mutalaa"]', baslik: 'Mütalaa', metin: 'Görüşünüzü yazın ya da seçimlerden kurulan **hazır metni** kullanın; yol kartlarındakiyle aynı çalışır.' },
      { hedef: '[data-rehber="normatif-baglantisi"]', baslik: 'Kural ihlalleri ayrı sayfada', metin: 'Sürücünün uyması gereken trafik kuralları bu kartlarda değil, **{menu:/analiz/normatif}** sayfasında işaretlenir. Sayfanın sonundaki bağlantı oraya götürür.' },
    ],
  },
  {
    id: 'yolcular', grup: 'Rapor', baslik: 'Yolcular', ozet: 'Yolcu kartları; dosyada yolcu yoksa bu sayfa atlanır.', yol: '/analiz/yolcu/1',
    adimlar: [
      { hedef: '[data-rehber="varlik-secimi"]', baslik: 'Önce yolcu kaydı', metin: 'Kazada yolcu varsa Veri Girişi › Yolcular\'da ya da buradaki **+ Yolcu ekle** ile kayıt açın. **Yolcu yoksa bu sayfayı doldurmayın**, sonraki bölüme geçin.', ipucu: 'Dosyada yolcu kaydı yokken de burada «1. Yolcu» yazar ve kartlar boş görünür; yanıltmasın.' },
      { hedef: '[data-testid="kisi-veri-ozeti"]', baslik: 'Veri Girişi bilgileri', metin: 'Yolcunun Veri Girişi\'ndeki bilgileri burada görünür; bilgi girilmemişse Veri Girişi\'ne giden bağlantı çıkar.' },
      { hedef: KART, baslik: 'Kartlar', metin: 'Yolcu kartları sürücü kartlarıyla aynı biçimde doldurulur: sonucu **nedensellik derecesi** belirler, İnceleme Durumu bulgu olarak yazılır.' },
    ],
  },
  {
    id: 'yayalar', grup: 'Rapor', baslik: 'Yayalar', ozet: 'Yaya kartları; dosyada yaya yoksa bu sayfa atlanır.', yol: '/analiz/yaya/1',
    adimlar: [
      { hedef: '[data-rehber="varlik-secimi"]', baslik: 'Önce yaya kaydı', metin: 'Kazada yaya varsa Veri Girişi › Yayalar\'da ya da buradaki **+ Yaya ekle** ile kayıt açın. **Yaya yoksa bu sayfayı doldurmayın**, sonraki bölüme geçin.', ipucu: 'Dosyada yaya kaydı yokken de burada «1. Yaya» yazar ve kartlar boş görünür; yanıltmasın.' },
      { hedef: '[data-testid="kisi-veri-ozeti"]', baslik: 'Veri Girişi bilgileri', metin: 'Yayanın Veri Girişi\'ndeki bilgileri burada görünür; bilgi girilmemişse Veri Girişi\'ne giden bağlantı çıkar.' },
      { hedef: KART, baslik: 'Kartlar', metin: 'Yaya kartları sürücü kartlarıyla aynı biçimde doldurulur: sonucu **nedensellik derecesi** belirler, İnceleme Durumu bulgu olarak yazılır.' },
    ],
  },
  {
    id: 'kurumlar', grup: 'Rapor', baslik: 'Kurumlar', ozet: 'Yoldan sorumlu kurum yönünden işaret ve donatı tespiti; 1–25 puan ve müdahale kademesi.', yol: '/modul/kurumlar', modul: 'kurumlar',
    adimlar: [
      { hedef: 'main', baslik: 'Kurumu ekleyin', metin: '**+ Kurum ekle** ile yolun yapımından, bakımından ya da işaretlenmesinden sorumlu kurumu ekleyin ve **Kesim türü**nü seçin (T kavşak, viraj, yaya geçidi…). Veri Girişi ve kartlar bir tür gösteriyorsa düğme olarak önerilir.' },
      { hedef: 'main', baslik: 'İşaretlerin durumunu girin', metin: 'Seçtiğiniz kesim için zorunlu ve önerilen işaretler tablo olarak açılır. **Saha durumu**nu seçin; eksik ya da uygunsuzsa olasılık (O) ve şiddet (Ş) verin. Kartlardan gelen durumlar tablonun üstünde listelenir, siz uygulamadan yazılmaz.', ipucu: 'Bakılmayan işareti **Aranmadı** bırakın; eksik sayılmaz.' },
      { hedef: 'main', baslik: 'Rapora ekleyin', metin: 'Dosyada geçen ve kaza yerinde yetkili kurumlar tek tıkla eklenir. Kalem puanlarının toplamı, katsayıyla çarpılıp kusur puanı olur; mütalaanın altındaki puan hesabından da değiştirilebilir. Eklediğiniz kurum bilgileriyle **{menu:/modul/sucun-nevi}** sayfasına gelir; orada doldurulunca adıyla **{menu:/modul/sorumluluk}** tablosuna geçer. Mütalaa kendiliğinden hazırlanır, **Metni düzenle** ile değiştirebilirsiniz. Bölüm ancak üstteki **Bu bölümü rapora ekle** açıkken rapora girer; kapalıyken rapordaki numaralar atlamadan sürer.' },
    ],
  },
  {
    id: 'kuruluslar', grup: 'Rapor', baslik: 'Kuruluşlar', ozet: 'Pano, kazı, kapak ve direk sahibi kuruluş yönünden tesis ve çalışma alanı tespiti.', yol: '/modul/kuruluslar', modul: 'kuruluslar',
    adimlar: [
      { hedef: 'main', baslik: 'Kuruluşu ve tesis türünü seçin', metin: '**+ Kuruluş ekle** ile tesisin ya da çalışmanın sahibini ekleyin, **Tesis / çalışma türü**nü seçin (elektrik panosu, kazı, rögar kapağı…). Gerekli kalemler tabloda açılır; doldurma biçimi **{menu:/modul/kurumlar}** sayfasıyla aynıdır.' },
    ],
  },
  {
    id: 'normatif', grup: 'Rapor', baslik: 'Normatif Kurallar', ozet: 'Tarafların uyması gereken kuralları madde madde işaretleme; ihlal puanları.', yol: '/analiz/normatif',
    adimlar: [
      { hedef: 'main h1', baslik: 'Bu sayfa ne işe yarar?', metin: 'Sürücü, yaya, yolcu ile yoldan sorumlu kurum ve kuruluşun uyması gereken kurallar burada madde madde işaretlenir. İhlal puanları kazadan kaçınma ve kusur oranı sayfalarına aktarılır.', ipucu: 'Menüde bu sayfanın altındaki Sürücü, Yaya, Yolcu, Kurum ve Kuruluş satırları yalnız o tarafın kurallarını açar.' },
      { hedef: '[id^="normatif-"] header', baslik: 'Taraf paneli', metin: 'Her kişi ve kurum için ayrı bir panel vardır; başlığa basınca açılır ya da kapanır. Doldurdukça listenin toplam puanı başlığın sağında görünür.', ipucu: 'Dosyada kaydı olmayan taraf (ör. yaya) için panel açılmaz; önce Veri Girişi\'nde ekleyin.' },
      { hedef: '[data-rehber="normatif-liste-ekle"]', baslik: 'Olaya uyan kural listesini ekleyin', metin: '**+ liste ekle…** kutusundan kazaya uyan listeyi seçin (ör. kavşak, motosiklet, park). Gerekirse birden fazla liste eklenir; **Çıkar** listeyi panelden kaldırır, cevaplarınız silinmez.' },
      { hedef: '[id^="normatif-"] > div', baslik: 'Kuralları cevaplayın', metin: 'Liste eklenince kuralları tablo olarak açılır. Her kural için **Cevap** sütunundan seçim yapın; ihlal anlamına gelen cevap satırı kırmızıya boyar ve puan doğurur. Cevaplamadığınız kural raporda yer almaz.', ipucu: 'Bir kuralın yanında «Uygula» yazan küçük bir öneri çıkarsa, Veri Girişi\'ndeki bilgiden türetilmiştir; uygun bulursanız basın.' },
      { hedef: '[id^="normatif-"] > div', baslik: 'Liste mütalaası', metin: 'Her listenin tablosunun altında bir **Mütalaa** kutusu vardır; o kurallarla ilgili görüşünüzü yazın. Rapora listenin tablosuyla birlikte girer.' },
    ],
  },
  {
    id: 'kacinma', grup: 'Rapor', baslik: 'Kazadan Kaçınma Senaryoları', ozet: 'Her taraf için kaçınma manevralarını puanlama; hız hesabı ve sorumlu kurumlar.', yol: '/modul/kacinma', modul: 'kacinma-mutalaa',
    adimlar: [
      { hedef: '[data-rehber="kacinma-hizlar"]', baslik: 'Yolun hızı', metin: 'Kaza mahallindeki yol hızını ve varsa kavşak hızını girin. Sayfa, her tarafın kazadan kaçınıp kaçınamayacağını senaryo senaryo değerlendirmeniz içindir.' },
      { hedef: 'main section.kart', baslik: 'Sürücünün hızı ve temel kusur puanı', metin: '**Aldığı yol** (m) ile **Yolun zamanı**nı (s) girince sürücünün hızı hesaplanır. **Temel kusur puanı** normatif kurallardaki ihlal puanından kendiliğinden gelir; elle yazarsanız yazdığınız kullanılır.' },
      { hedef: 'main section.kart table', baslik: 'Kaçınma senaryoları', metin: 'Her manevra için 0–5 arası **puan** verin ve mütalaasını yazın. Normatif kurallarda işaretlediğiniz ihlaller ilgili senaryoya dağıtılır ve bir puan önerilir; **Önerileri uygula** ile kabul edersiniz.', ipucu: 'Öneri ancak {menu:/analiz/normatif} sayfası doldurulduysa çıkar.' },
      { hedef: '[data-rehber="kacinma-kurum"]', baslik: 'Sorumlu kurum ve kuruluşlar', metin: 'Yol, işaretleme ya da bakım sorumluluğu incelenen belediye, müteahhit gibi kurumları **+ Kurum ekle** / **+ Kuruluş ekle** ile buraya ekleyin.' },
    ],
  },
  {
    id: 'sucun-nevi', grup: 'Rapor', baslik: 'Suçun Nevi ve Kaza Hareketleri', ozet: 'Her taraf için suçun nevi sorularını ve kaza hareketlerini puanlama.', yol: '/modul/sucun-nevi', modul: 'sorumluluk',
    adimlar: [
      { hedef: '[data-rehber="nevi-taraflar"]', baslik: 'Tarafı seçin', metin: 'Sorular her taraf için ayrı cevaplanır. Önce buradan tarafı seçin. Aynı kurum farklı yazılmışsa üstteki kutudan birleştirin. Kurumlar ve Kuruluşlar sayfasında ekledikleriniz tespit bilgileriyle burada görünür; cevap girilince kusur oranları tablosuna geçer.', ipucu: 'Taraf görünmüyorsa Veri Girişi\'nde sürücü ekleyin ya da Kurumlar / Kuruluşlar sayfasında kurum ekleyin.' },
      { hedef: '[data-taraf-detay] details', baslik: 'Suçun nevi soruları', metin: 'Her soru için ölçekten bir değer seçin. Toplam puan ve karşılık geldiği sınıf başlıkta görünür.' },
      { hedef: '[data-taraf-detay] details + details', baslik: 'Kaza hareketleri', metin: 'Tarafın kaza öncesi ve kaza anındaki hareketlerini madde madde puanlayın, altından dayandığınız delil türünü işaretleyin. İki puanın ortalaması **{menu:/modul/sorumluluk}** sayfasındaki çarpanı belirler.' },
    ],
  },
  {
    id: 'kusur', grup: 'Rapor', baslik: 'Tespit, Kanaat ve Kusur Oranları', ozet: 'Tespitlerin özeti, hesaplanan oranlar, bilirkişinin verdiği son kusur oranı ve genel mütalaa.', yol: '/modul/sorumluluk', modul: 'sorumluluk',
    adimlar: [
      { hedef: 'main header > div:last-child', baslik: 'Rapora ekle', metin: 'Bu bölüm rapora ancak **Rapora ekle** anahtarı açıkken girer. Oran ya da mütalaa girip anahtarı açmadıysanız sayfa sizi uyarır.' },
      { hedef: '[data-rehber="kusur-siddet"]', baslik: 'Kazanın şiddet düzeyi', metin: 'Kazanın ülke geneline göre ve oluşumuna göre şiddet düzeyini seçin (ölümlü, yaralamalı, maddi hasarlı…). İkisi seçilince karşılaştırması yanında görünür.' },
      { hedef: '[data-testid="kusur-tespitler"]', baslik: 'Tespitler', metin: 'Kartlarda ETKEN ve İNCELENMELİ çıkan maddeler mütalaalarıyla burada toplanır. Kanaatinizi yazarken elinizin altında durur; düzeltme kartın kendisinde yapılır.' },
      { hedef: '[data-rehber="kusur-tablosu"]', baslik: 'Taraflar ve oranlar', metin: 'Her taraf için normatif puan, kaçınma puanı ve çarpandan bir **hesaplanan oran** çıkar. Kurum ve kuruluşların puanı {menu:/modul/kurumlar} ve {menu:/modul/kuruluslar} sayfalarındaki tespitten gelir. Hesap bilgi amaçlıdır: son oranı **Bilirkişi oranı** sütununa siz yazarsınız ya da **Hesaplanan oranları bilirkişi oranına aktar**\'a basarsınız.', ipucu: 'Bilirkişi oranlarının toplamı %100 olmalıdır; tamamlanınca ASLİ / TALİ kusur durumu bu oranlara göre belirlenir ve raporda kullanılır.' },
      { hedef: '[data-rehber="kusur-tablosu"] tbody button', baslik: 'Tarafın ayrıntısı', metin: 'Tarafın adına basınca altında ayrıntısı açılır: kusur değeri, kanaat düzeltmesi, şiddet düzeyindeki etkenlik ve rapora giren **taraf mütalaası**. Listede olmayan bir tarafı **+ Taraf ekle** ile eklersiniz.' },
      { hedef: '[data-rehber="kusur-genel"]', baslik: 'Genel kanaat / mütalaa', metin: 'Bütün değerlendirmenin sonucunu buraya yazın; rapora kusur oranları tablosuyla birlikte girer.' },
    ],
  },
  {
    id: 'ek-bilirkisiler', grup: 'Rapor', baslik: 'Ek Bilirkişiler', ozet: 'Uzmanlık alanı dışındaki konular için gereken bilirkişilerin tablosu.', yol: '/rapor/bilirkisiler',
    adimlar: [
      { hedef: '[data-rehber="bilirkisi-bicim"]', baslik: 'Rapordaki biçimi', metin: '**İhtiyaç bildirimi** henüz görevlendirilmemiş uzmanlar içindir: rapor ihtiyacı bildirir, isim ve imza yer almaz. **Bilirkişi heyeti (imzalı)** yalnız merciin zaten görevlendirdiği bilirkişiler içindir.' },
      { hedef: '[data-testid="bilirkisi-tablosu"]', baslik: 'Satırlar', metin: 'Kartlarda «Bu konu için ek bilirkişi gerekli» dediğiniz konular buraya kendiliğinden gelir. Uzmanlık alanını, görevi, ilgili bölümü ve gerekçeyi düzenleyebilir, **+ Satır ekle** ile elle satır açabilirsiniz.', ipucu: '«Çıkar ×» satırı rapordan çıkarır; alttaki «geri getir» ile geri alınır.' },
      { hedef: '[data-testid="bilirkisi-onizleme"]', baslik: 'Giriş cümlesi ve önizleme', metin: 'En az bir satır olunca tablonun altında iki kutu açılır: rapordaki **giriş cümlesi** (düzenleyebilirsiniz) ve bölümün rapordaki görünüşü.' },
      { hedef: 'main header > div:last-child', baslik: 'Raporda yer alsın', metin: 'Bu bölümün rapora girip girmeyeceğini sağ üstteki **Raporda yer alsın** anahtarı belirler.' },
    ],
  },
  {
    id: 'sonuc', grup: 'Rapor', baslik: 'Sonuç Özeti', ozet: 'ETKEN ve İNCELENMELİ çıkan maddelerin toplu listesi.', yol: '/sonuc',
    adimlar: [
      { hedef: '[data-rehber="sonuc-sayaclari"]', baslik: 'Sayaçlar', metin: 'Kartlardan kaç maddenin **ETKEN**, kaçının **İNCELENMELİ** çıktığını gösterir. Bu sayfaya bir şey yazılmaz; kartlardaki seçimlerinizin özetidir.' },
      { hedef: 'main header > div:last-child', baslik: 'Kapsam', metin: 'Özetin yalnız **Yol elemanları** kartlarını mı yoksa **Tüm gruplar**ı mı sayacağını seçin; üst çubuktaki sayaç da buna uyar. **Tüm durumları göster** anahtarı ETKEN DEĞİL çıkanları da listeye ekler.' },
      { hedef: '[data-rehber="sonuc-filtresi"]', baslik: 'Süzme', metin: 'Listeyi tek bir duruma indirmek için kullanın.' },
      { hedef: 'main table', baslik: 'Liste', metin: 'Her satır bir karttır: grubu, adı, durumu ve mütalaası. Kartın adına basınca kartın kendisine gidersiniz; eksik mütalaayı buradan fark edip tamamlayabilirsiniz.' },
    ],
  },
]
