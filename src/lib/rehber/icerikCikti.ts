/** Rehber metinleri: Kontrol ve Çıktı (Bağ Haritası, Rapor Önizleme, Hesabım) ve Yönetici (Ayarlar, taslak → Yayınla). */
import type { RehberBolumu } from './tipler'

const USTTEKI = 'main header > div:last-child'
const SECILI_SEKME = 'main [role="tab"][aria-selected="true"]'

export const KONTROL: RehberBolumu[] = [
  {
    id: 'bag-haritasi', grup: 'Kontrol ve Çıktı', baslik: 'Bağ Haritası ve Kontroller', ozet: 'Hangi kart hangi veriden besleniyor; eksik ve tutarsız yerlerin listesi.', yol: '/bag-haritasi',
    adimlar: [
      { hedef: 'main [role="tablist"]', baslik: 'İki sekme', metin: '**Bağ Haritası** verinin nereden nereye aktığını çizer. **Kontroller** eksik girdileri ve birbiriyle çelişen seçimleri listeler; yanındaki sayı bulunan sorun sayısıdır. Rapor almadan önce asıl bakacağınız yer Kontroller\'dir.' },
      { hedef: '[data-rehber="harita-grup"]', baslik: 'Bölüm seçimi', metin: 'Haritanın hangi kart grubunu göstereceğini buradan seçin. Düğmelerde grupların kısa adları yazar: yol-elemanlari, arac-st02 (araçlar), arac (araç ek tespitleri), surucu, yolcu, yaya.' },
      { hedef: '[data-rehber="harita"]', baslik: 'Harita nasıl okunur?', metin: 'Soldan sağa: Veri Girişi alanı → kart → sonuç özeti → rapor. Kartın altında o anki durumu yazar; modüller ve kural profilleri ayrı renkle gösterilir. Buraya bir şey yazılmaz.', ipucu: 'Farenin tekerleğiyle yakınlaşır, sürükleyerek kaydırırsınız.' },
      { hedef: 'main [role="tab"]:nth-of-type(2)', baslik: 'Kontroller', metin: 'Bu sekmeye basınca sorunlar satır satır listelenir. Satırın sonundaki **git →** sizi düzeltilecek alana ya da karta götürür. Sorun yoksa «Sorun bulunmadı» yazar.' },
    ],
  },
  {
    id: 'rapor-onizleme', grup: 'Kontrol ve Çıktı', baslik: 'Rapor Önizleme', ozet: 'Raporun A4 görünümü: düzen, bölüm ve kart seçimi, eksikler, yerinde düzenleme, PDF / DOCX / UYAP.', yol: '/rapor/onizleme',
    adimlar: [
      { hedef: '[data-rehber="rapor-belgesi"] .a4', baslik: 'Raporun kendisi', metin: 'Burada gördüğünüz sayfalar çıktıda alacağınız raporun aynısıdır. Kartlarda ve Veri Girişi\'nde ne değiştirirseniz buraya yansır.' },
      { hedef: '[data-testid="rapor-duzeni"]', baslik: 'Rapor düzeni', metin: '**Mahkeme şablonu** seçilen mahkeme türünün beklediği kapak, içindekiler ve ana bölümlerle; **Mahkemeden bağımsız** SERESLER\'in kendi düzeniyle yazar. İstediğiniz an değiştirebilirsiniz.', ipucu: 'Mahkeme şablonunda panelde ayrıca «Metinler» sekmesi çıkar; şablonun bölüm metinleri orada yazılır.' },
      { hedef: '[data-rehber="rapor-icerigi"]', baslik: 'Rapora neler girecek?', metin: 'Altındaki listede işaretli bölümler rapora girer. Bir kart grubunun satırına basınca kartları açılır; rapora girmesini istemediğiniz kartın işaretini kaldırın. **Durum filtresi** örneğin ETKEN DEĞİL çıkan kartları topluca dışarıda bırakır.', ipucu: 'Seçimler dosyayla birlikte saklanır; PDF, DOCX ve UYAP aynı içeriği kullanır.' },
      { hedef: '[data-rehber="eksik-ozeti"]', baslik: 'Eksikler', metin: 'Kaç alanın eksik olduğu burada yazar. **Eksikleri gör**\'e basınca paneldeki Eksikler sekmesi açılır: «Zorunlu» ve «Öneri» olarak ayrılır, her satır sizi ilgili alana götürür.', ipucu: 'Mütalaası boş kalan kartlar için aynı panelde «Boş mütalaaları seçimlere göre doldur» düğmesi çıkar.' },
      { hedef: USTTEKI, baslik: 'Raporun üstüne yazarak düzenleme', metin: '**Üstüne yazarak düzenle** açıkken rapordaki bir yazıya tıklayıp doğrudan değiştirebilir, yazıların arasındaki + ile araya yazı ekleyebilirsiniz. Hesaplanan değerler kilitlidir.', ipucu: 'Yaptığınız değişiklikler soldaki «Düzenlemeler» sekmesinde listelenir; oradan geri alınır.' },
      { hedef: '[data-testid="udf-indir"]', baslik: 'Çıktı alma', metin: '**PDF / Yazdır**, **DOCX** ve **UYAP (.udf)** düğmeleri raporu üretir. Her çıktı yeni bir rapor sayılır: rapor numarası alır ve hakkınız sınırlıysa bir hak düşer.', ipucu: 'Aynı raporun bir kopyası gerekiyorsa yeniden çıktı almayın; Hesabım sayfasındaki «Suret yazdır» hakkınızdan düşmez.' },
      { hedef: '[data-testid="dosya-durumu"]', baslik: 'Dosya durumu', metin: 'Sağ üstte dosyanın hangi aşamada olduğu yazar; basınca aşamaları görür ve değiştirirsiniz. Raporu bitirince **Rapor hazır**ı kendiniz seçin; çıktı almak durumu değiştirmez.' },
      { hedef: '[data-testid="dosya-durumu"]', baslik: 'Mahkemeye sunma', metin: 'Çıktıyı aldıktan sonra sağ üstteki dosya durumundan **Mahkemede** aşamasını seçin. Son çıktınız o mahkemenin hakim / hakime hesabına açılır; ek rapor istenirse gerekçesi yine burada yazar.', ipucu: 'Bunun için Giriş ve Kapak sayfasında mahkemenin ili, numarası ve adı seçili olmalıdır.' },
    ],
  },
  {
    id: 'sistem-istatistigi', grup: 'Kontrol ve Çıktı', baslik: 'Sistem İstatistiği', ozet: 'Bütün rapor ve tutanakların istatistiği, konuma göre süzme ve bu kazayla karşılaştırma sayfası.', yol: '/istatistik',
    adimlar: [
      { hedef: '[data-rehber="sistem-istatistigi"]', baslik: 'İstatistik nereden gelir?', metin: '2025 il kaza sayılarıyla başlar. Sisteme kaydedilen her rapor ve tutanak bunun üzerine kendiliğinden eklenir; ayrıca bir şey girmezsiniz. Ad, kimlik no, plaka, adres ve dosya no alınmaz.' },
      { hedef: '[data-rehber="sistem-istatistigi"]', baslik: 'Konuma göre süzme', metin: 'İl, ilçe ve mahalle seçin ya da **Bu kazanın ili / ilçesi / mahallesi** düğmelerini kullanın. Tablo, bu kazayı hem seçtiğiniz yerdeki hem de sistemin tamamındaki kazalarla karşılaştırır.' },
      { hedef: '[data-testid="il-carpani"]', baslik: 'İl çarpanı', metin: 'Seçilen ilin 2025 kaza, ölü, yaralı ve araç sayılarından çıkan çarpanıdır; 1,00 seksen bir ilin ortalamasıdır. **81 ilin çarpanları** bütün sıralamayı açar.', ipucu: 'İlin toplam kaza yükünü gösterir, bu yüzden büyük iller yüksek çıkar. Rapora ve kusur oranına girmez.' },
      { hedef: '[data-rehber="sistem-istatistigi"]', baslik: 'Ek sayfa (PDF)', metin: '**Ek sayfayı PDF indir** karşılaştırmayı tek sayfalık ayrı bir belge olarak verir. Rapora ve tutanağa eklenmez, rapor hakkınızdan düşmez.', ipucu: 'Açılan yazdırma penceresinde hedef olarak «PDF olarak kaydet»i seçin.' },
    ],
  },
  {
    id: 'hesabim', grup: 'Kontrol ve Çıktı', baslik: 'Hesabım', ozet: 'Hesap bilgileri, kalan rapor hakkı ve daha önce ürettiğiniz raporlar.', yol: '/hesabim',
    adimlar: [
      { hedef: '[data-testid="hesap-bilgileri"]', baslik: 'Bilgilerim', metin: 'Kullanıcı adınız, rolünüz ve hesabınızın bitiş tarihi burada yazar. Bu sayfaya üst çubukta adınıza basarak gelirsiniz.' },
      { hedef: '[data-testid="rapor-hakki"]', baslik: 'Rapor çıktısı hakkı', metin: 'Kaç rapor çıktısı aldığınız ve kaç hakkınız kaldığı gösterilir. Hak azalınca sayfa sizi uyarır; ek hak için yöneticiyle görüşün.' },
      { veriGirisindeYok: true, hedef: '[data-testid="raporlarim"]', baslik: 'Ürettiğim raporlar', metin: 'Aldığınız her çıktı, üretildiği andaki dosya verisiyle birlikte burada saklanır. **Görüntüle** o kopyayı salt okunur açar; açık dosyanız değişmez. Oradaki **Suret yazdır** aynı raporu yeniden basar ve hakkınızdan düşmez.' },
    ],
  },
]

export const YONETICI: RehberBolumu[] = [
  {
    id: 'ayarlar', grup: 'Yönetici', baslik: 'Ayarlar: sekmeler', ozet: 'Yönetici panelinin ana sekmeleri: listeler, bilgi bankası, kurallar, modüller, kullanıcılar, yedekleme.', yol: '/ayarlar', yalniz: 'yonetici',
    adimlar: [
      { hedef: 'main [role="tablist"]', baslik: 'Yönetici paneli', metin: 'Ayarlar yalnız yöneticiye açıktır. Burada yaptığınız her değişiklik önce **taslak** olarak yalnız sizin tarayıcınızda kalır; bütün kullanıcılara ancak **Yayın** sekmesinden yayınlayınca ulaşır.' },
      { yol: '/ayarlar/listeler', hedef: '[data-testid="liste-katalogu"]', baslik: 'Listeler', metin: 'Formlardaki ve kartlardaki açılır listelerin seçenekleri burada düzenlenir (mahkeme, rapor türü, sorumlu…). Soldan listeyi seçin ya da üstten arayın; sağda seçenekleri ekleyin, sıralayın, silin. Kartların tespit, inceleme, tedbir ve delil listeleri **Kart listeleri** başlığındadır. Kurumlar’dan Kusur Oranları’na kadarki bölümlerin soruları, manevraları, başlıkları ve rapor metinleri kendi bölüm adlarının altındadır; tarafa göre değişenlerde üstten Sürücü, Yaya, Yolcu, Kurum ya da Kuruluş seçilir. En üstteki ayar, bilirkişilerin kartlarda elle eklediklerini herkesin mi yalnız ekleyenin mi göreceğini belirler; beğendiğiniz kaydı **Sisteme ekle** ile kartın listesine alırsınız.', ipucu: 'Kısa yol: formda ya da kartta alanın yanındaki ✎ işaretine basınca doğrudan o liste açılır.' },
      { yol: '/ayarlar/bilgi-bankasi', hedef: '[data-rehber="bilgi-bankasi-alt"]', baslik: 'Bilgi Bankası', metin: 'Kartların içeriği buradadır. **Etken editörü** bir kartın tanımını, sınıflarını, tespit, tedbir ve delil listelerini değiştirir, yeni etken ekler. **Bölümler** yeni rapor bölümü açar; **Normatif kurallar** kural listelerini düzenler.', ipucu: '«Rehber: alanlar ve etkileri» her alanın neyi etkilediğini ve nerede göründüğünü gösterir.' },
      { yol: '/ayarlar/kurallar', hedef: SECILI_SEKME, baslik: 'Kural Profilleri', metin: 'Kartta seçilen nedensellik derecesinin hangi sonuca (ETKEN, İNCELENMELİ, ETKEN DEĞİL) karşılık geldiği **st02** tablosunda tanımlıdır; diğer tablolar durumu İnceleme Durumu\'nun belirlediği eski kartlar içindir. Bir hücreyi değiştirmek o tabloyu kullanan bütün kartları, bütün dosyalarda etkiler.' },
      { yol: '/ayarlar/katsayilar', hedef: SECILI_SEKME, baslik: 'Katsayılar ve Sabitler', metin: 'Hesap modüllerinin katsayı ve varsayılanları buradadır: istatistik oranları, kaçınma puanlaması, görüş – fren – hız varsayılanları, kusur oranı anahtarları, güneş bantları.' },
      { yol: '/ayarlar/hukuki', hedef: SECILI_SEKME, baslik: 'Hukuki Metinler', metin: 'Açıklamalar sayfasındaki hazır giriş yazıları, hazır mütalaaların son cümlesi ve rapora itiraz metni buradan düzenlenir.' },
      { yol: '/ayarlar/moduller', hedef: SECILI_SEKME, baslik: 'Modüller', metin: 'Her hesap modülünü buradan açıp kapatırsınız. Kapatılan modülün kart önerileri kalkar, bölümü rapora girmez ve menüde «kapalı» yazar; girilmiş veri silinmez.' },
      { yol: '/ayarlar/kullanicilar', hedef: '[data-rehber="kullanici-ekle"]', baslik: 'Kullanıcılar', metin: 'Yeni kullanıcıyı buradan eklersiniz: kullanıcı adı, parola, isterseniz rol, bitiş süresi ve rapor çıktısı sınırı. Hakim / hakime rolünde bağlı olduğu mahkemeyi de seçersiniz. Alttaki listede kullanıcıları pasifleştirir, süresini uzatır, raporlarını denetlersiniz.', ipucu: 'Kullanıcı işlemleri taslak değildir; yayın beklemeden hemen geçerli olur.' },
      { yol: '/ayarlar/yedekleme', hedef: '#yedek-al-baslik', baslik: 'Yedekleme', metin: '**Yedeği indir (.json)** ayarları, kullanıcıları, kaza dosyalarını ve rapor kayıtlarını tek dosyaya alır. Düzenli yedek alın; yedi günden eskiyse panel hatırlatır.', ipucu: 'Yedek dosyası kişisel veri içerir; güvenli bir yerde saklayın.' },
      { yol: '/ayarlar/genel', hedef: SECILI_SEKME, baslik: 'Genel ve diğer sekmeler', metin: '**Genel**: sonuç özetinin kapsamı, araç / kişi üst sınırı, taslak kartların görünmesi. Diğer sekmeler daha seyrek kullanılır: Referans Veriler, Delil Kodları, Rapor Meta ve Kimlik, Numaralandırma, Sürüm Geçmişi, Tutarsızlık Raporu.' },
      { yol: '/ayarlar/genel', hedef: '[data-testid="sorgu-ayari"]', baslik: 'Vatandaş sorgu sayfası', metin: 'Kazaya karışan kişilerin kodla dosya durumunu sorguladığı sayfa buradan açılır. **Aydınlatma metni**ni yapıştırın, **Sorgu sayfası açık** ayarını açın ve yayınlayın. Metin boşsa sayfa açılmaz; kapatınca verilmiş kodlar da çalışmaz.', ipucu: 'Açmadan önce metni KVKK yönünden bir hukukçuya gösterin.' },
    ],
  },
  {
    id: 'yayin', grup: 'Yönetici', baslik: 'Taslaktan yayına', ozet: 'Ayar değişikliğini bütün kullanıcılara ulaştırma: taslak, yayın notu, Yayınla.', yol: '/ayarlar/yayin', yalniz: 'yonetici',
    adimlar: [
      { hedef: '[data-rehber="yayin-durum"]', baslik: 'Yayındaki sürüm ve taslak', metin: 'Solda herkesin gördüğü **yayındaki sürüm**, sağda bu tarayıcıdaki **taslak** durur. Taslaktaki değişiklikleri yalnız siz görürsünüz; diğer kullanıcılar etkilenmez.' },
      { hedef: USTTEKI, baslik: 'Bekleyen değişiklik var mı?', metin: 'Yayınlanmamış değişiklik varsa burada **Yayınla (sayı)** düğmesi, sol menünün altında da bir uyarı görünür. Yoksa «Yayındakiyle aynı» ya da «Taslak yok» yazar.' },
      { hedef: '[data-rehber="yayin-degisiklikler"]', baslik: 'Yayınlanacak değişiklikler', metin: 'Taslaktaki her değişiklik ayrı satırdır. Yanındaki kutuya neyi neden değiştirdiğinizi yazabilirsiniz; notlar sürüm geçmişinde saklanır.' },
      { hedef: '[data-rehber="yayin-notu"]', baslik: 'Yayın notu ve Yayınla', metin: '**Yayın notu**nu yazın (zorunludur) ve **Yayınla**\'ya basın. Değişiklikler merkeze yazılır; kullanıcıların ekranı sayfayı açtıklarında, sekmeye döndüklerinde ya da en geç beş dakika içinde güncellenir.', ipucu: '«Taslağı at» bütün yayınlanmamış değişikliklerinizi siler ve yayındaki sürümü geri yükler.' },
      { hedef: '[data-rehber="yayin-durum"]', baslik: 'Başka biri yayınladıysa', metin: 'Siz çalışırken merkezde daha yeni bir yayın yapıldıysa burada uyarı çıkar. Yayınlarsanız onun üzerine yazılır; önce taslağı atıp güncel sürümü almanız önerilir.' },
    ],
  },
]
