/** Rehber metinleri: Başlangıç ve Dosya grubu (Giriş ve Kapak, Veri Girişi, Fotoğraflar ve Ekler, Bilirkişiye Ata). */
import type { RehberBolumu } from './tipler'

export const BASLANGIC: RehberBolumu[] = [
  {
    id: 'genel-bakis', grup: 'Başlangıç', baslik: 'Sisteme genel bakış', ozet: 'Ekranın bölümleri: menü, sonuç sayacı, hesabınız ve kaydın nasıl yapıldığı.', yol: '/dosya/giris',
    adimlar: [
      { baslik: 'Bu tur ne yapar?', metin: 'Sizi sayfa sayfa gezdirir, anlattığı yeri ekranda işaretler. **Dosyanıza hiçbir şey yazmaz**; sayfa tur sırasında da kullanılabilir.', ipucu: 'İstediğiniz an ✕ ile kapatın; sonra kaldığınız yerden devam edebilirsiniz.' },
      { hedef: '#ana-menu', baslik: 'Sol menü', metin: 'Bütün sayfalar buradadır ve işin sırasına göre dizilidir: önce **Dosya**, sonra rapor bölümleri, en sonda kontrol ve çıktı. Bir grubun başlığına basınca o grup kapanır ya da açılır. Araçlar, Normatif Kurallar ve Kazadan Kaçınma Senaryoları satırlarındaki **ok** alt başlıkları açıp kapatır.', ipucu: 'Telefonda menü sol üstteki ☰ düğmesiyle açılır; geniş ekranda « ile daraltılır.' },
      { veriGirisindeYok: true, hedef: '[title="Canlı sonuç sayacı"]', baslik: 'Canlı sonuç sayacı', metin: 'Kartlarda yaptığınız seçimlere göre kaç maddenin **ETKEN**, kaçının **İNCELENMELİ** çıktığını anında gösterir. Bir şey yazmanız gerekmez; kartları doldurdukça değişir.' },
      { hedef: '[data-testid="oturum"]', baslik: 'Hesabınız', metin: 'Kullanıcı adınız ve rolünüz burada yazar. Adınıza basınca **Hesabım** sayfası açılır; yanındaki düğme oturumu kapatır. Rapor çıktısı hakkınız sınırlıysa kalan sayı da burada görünür.' },
      { hedef: '[data-rehber="kayitli-dosyalar"]', baslik: 'Kayıt kendiliğinden yapılır', metin: '**Kaydet düğmesi yoktur.** Yazdığınız her şey anında bu tarayıcıya kaydedilir; hesabınız sunucuya bağlıysa dosya birkaç saniye sonra sunucuya da yedeklenir.\nDosyanın yanındaki rozet durumu gösterir: «☁ eşitlendi», «⟳ bekliyor» ya da «yalnız bu cihazda».', ipucu: '«yalnız bu cihazda» yazan dosyanın yedeği yoktur; tarayıcı verisi silinirse kaybolur.' },
      { hedef: '[data-testid="sayfa-rehberi"]', baslik: 'Her sayfada yardım', metin: 'Üst çubuktaki **?** düğmesi, o an bulunduğunuz sayfanın anlatımını açar. Bir sayfada takılırsanız buraya basın.' },
    ],
  },
  {
    id: 'is-sirasi', grup: 'Başlangıç', baslik: 'İşin sırası: yeni dosyadan rapora', ozet: 'Bir kaza dosyası hangi sırayla doldurulur, rapor nereden alınır.', yol: '/rapor/aciklamalar',
    adimlar: [
      { yol: '/dosya/giris', hedef: '#ana-menu a[href="/dosya/giris"]', baslik: '1. Dosyayı açın', metin: '**{menu:/dosya/giris}** sayfasında **Yeni dosya**\'ya basın, Kaza Profili sorularını cevaplayın, ardından mahkemeyi, dosya numarasını ve kaza yerinin il / ilçesini girin.' },
      { yol: '/dosya/veri', hedef: '#ana-menu a[href="/dosya/veri"]', baslik: '2. Kazanın bilgilerini girin', metin: '**{menu:/dosya/veri}** sayfasında taraflar, yer ve zaman, yol, sürücü, araç, yaya ve yolcu bilgilerini sekme sekme doldurun. Rapor sayfaları bu bilgilerle başlar; önce burayı bitirmek işi kısaltır.' },
      { yol: '/dosya/ekler', hedef: '#ana-menu a[href="/dosya/ekler"]', baslik: '3. Fotoğraf ve belgeleri ekleyin', metin: 'Olay yeri fotoğrafları, kroki ve tutanakları **{menu:/dosya/ekler}** sayfasına yükleyin; rapora girecekleri orada işaretlersiniz.' },
      { hedef: '#ana-menu [data-grup="Rapor"]', baslik: '4. Rapor bölümlerini sırayla doldurun', metin: '**Rapor** grubundaki sayfalar raporun bölümleridir ve rapordaki sırayla dizilidir. Açıklamalar\'dan başlayıp Sonuç Özeti\'ne kadar ilerleyin: her kartta durumu kontrol edin, seçimi yapın, mütalaayı yazın.', ipucu: 'Dosyada bulunmayan kişi türünün sayfasını (ör. yaya yoksa Yayalar) atlayın.' },
      { hedef: 'main header a.btn-outline', baslik: 'Sıradaki bölüme geçiş', metin: 'Her rapor sayfasının sağ üstündeki **→** düğmesi sizi menüdeki bir sonraki bölüme götürür; menüye dönmeniz gerekmez.' },
      { hedef: '#ana-menu [data-grup="Modüller"]', baslik: '5. Gerekirse hesap modüllerini kullanın', metin: 'Güneş, görüş ve fren izi, kavşak, iz, emniyet kemeri gibi hesaplar **Modüller** grubundadır. Girdileri Veri Girişi\'nden gelir; sonuçları ilgili kartlara öneri olarak düşer ve rapora ayrı bölüm olarak eklenir.', ipucu: 'Kazayla ilgisi olmayan modülü doldurmayın; veri girilmeyen modül rapora girmez.' },
      { yol: '/bag-haritasi', hedef: '#ana-menu a[href="/bag-haritasi"]', baslik: '6. Eksikleri kontrol edin', metin: '**{menu:/bag-haritasi}** sayfasının Kontroller sekmesi eksik girdileri ve birbiriyle çelişen seçimleri listeler.' },
      { yol: '/rapor/onizleme', hedef: '#ana-menu a[href="/rapor/onizleme"]', baslik: '7. Raporu alın', metin: '**{menu:/rapor/onizleme}** sayfasında raporu A4 olarak görür, rapora girecek bölüm ve kartları seçer, eksikleri tamamlar ve **PDF / DOCX / UYAP** çıktısını alırsınız.' },
    ],
  },
  {
    id: 'veri-girisi-sirasi', grup: 'Başlangıç', baslik: 'Trafik memuru için işin sırası', ozet: 'Trafik memuru hangi sayfaları doldurur, dosyayı bilirkişiye nasıl devreder.', yol: '/dosya/giris', yalniz: 'veri-girisi',
    adimlar: [
      { hedef: 'main header', baslik: 'Sizin göreviniz', metin: 'Kaza tutanağını, fotoğrafları ve krokiyi girer, tutanağı yazdırır ve dosyayı bilirkişiye gönderirsiniz. Kusur oranı ve bilirkişi raporu bilirkişiye aittir; o sayfalar size kapalıdır.' },
      { hedef: '#ana-menu a[href="/dosya/giris"]', baslik: '1. Kayıt açın', metin: 'Bu sayfada **Yeni kaza tutanağı**\'na basın, Kaza Profili sorularını cevaplayın ve dosya kimliğini doldurun.', ipucu: 'Resmî tutanağın PDF\'i ya da fotoğrafı varsa **Tutanaktan doldur** bilgilerin çoğunu sizin yerinize yazar.' },
      { yol: '/dosya/veri', hedef: '#ana-menu a[href="/dosya/veri"]', baslik: '2. Bilgileri girin', metin: '**{menu:/dosya/veri}** sayfasındaki sekmeleri sırayla doldurun.' },
      { yol: '/dosya/ekler', hedef: '#ana-menu a[href="/dosya/ekler"]', baslik: '3. Fotoğraf ve belgeleri yükleyin', metin: 'Olay yeri fotoğrafları, kroki ve tutanakları **{menu:/dosya/ekler}** sayfasına ekleyin.' },
      { yol: '/atama', hedef: '#ana-menu a[href="/atama"]', baslik: '4. Bilirkişiye atayın', metin: 'İş bitince dosyayı **{menu:/atama}** sayfasından bir bilirkişiye atayın.', ipucu: 'Atadıktan sonra o kaydı artık düzenleyemezsiniz; atamadan önce son kez kontrol edin.' },
    ],
  },
]

export const DOSYA: RehberBolumu[] = [
  {
    id: 'giris-kapak', grup: 'Dosya', baslik: 'Giriş ve Kapak', ozet: 'Yeni dosya açma, örnek dosya, içe / dışa aktarma, kapak ve dosya kimliği.', yol: '/dosya/giris',
    adimlar: [
      { hedef: 'main button[title^="Boş bir dosya açar"]', baslik: 'Yeni dosya', metin: 'Yeni bir kaza için buraya basın. Boş bir dosya açılır ve önce **Kaza Profili** soruları gelir: araç ve kişi sayısını hazırlar, bu kazada gerekmeyen kutucukları kapatır.', ipucu: 'O an açık olan dosyanız silinmez; sağdaki «Kayıtlı dosyalar» listesinde kalır.' },
      { veriGirisindeYok: true, hedef: 'main button[title^="Doldurulmuş örnek"]', baslik: 'Örnek dosya', metin: '**★ Örnek dosyayı yükle** doldurulmuş bir kaza dosyası (Ankara / Ayaş, 01.09.2025) açar; sistemi denemek içindir. Onay sormadan açık dosyanın yerine geçer: kendi dosyanız «Kayıtlı dosyalar»da kalır, oradan geri açarsınız.', ipucu: 'Dikkat: örnek dosyada daha önce yaptığınız değişiklikler silinir, örnek her seferinde baştan yüklenir.' },
      { hedef: '[data-rehber="tutanaktan-doldur"]', baslik: 'Tutanaktan doldur', metin: 'Resmî **Ölümlü / Yaralanmalı Trafik Kazası Tespit Tutanağı** elinizdeyse elle yazmayın: PDF\'ini, taramasını ya da sayfa fotoğraflarını seçin. Bulunan bilgiler liste olarak gelir; işaretlediklerinizi **Dosyaya aktar** ile açık dosyaya yazarsınız.\nDolu alanlar kendiliğinden değişmez, belge bu bilgisayardan dışarı çıkmaz. Krokiyi ve fotoğrafları da ekleyebilir.', ipucu: 'Fotoğraftan okunan bilgilerde harf ve rakam hatası olabilir; her satırı yanındaki kutu resmiyle karşılaştırın.' },
      { hedef: 'main label[title^="Tek dosya"]', baslik: 'İçe ve dışa aktarma', metin: '**İçe aktar** daha önce indirilmiş bir SERES dosyasını ya da toplu yedeği açar. **Excel\'e aktar** açık dosyayı veri şablonu olarak indirir; Excel\'de düzenleyip **Excel\'den içe aktar** ile geri yüklersiniz.' },
      { hedef: '[data-rehber="kapak"]', baslik: 'Kapak', metin: 'Raporun kapağında görünecek firma adını yazın, altındaki satıra basıp **rapor türünü** seçin.' },
      { hedef: '[data-rehber="dosya-kimligi"]', baslik: 'Dosya kimliği', metin: 'Dosya başlığını, kaza yerinin **il / ilçe / mahalle**sini, **mahkemeyi** ve **dosya numarasını** girin. Mahkeme seçilince dosya türü (ceza, hukuk, savcılık, icra) ve rapor düzeni kendiliğinden gelir; gerekirse değiştirin.', ipucu: 'Başlıkların yanındaki «i» işaretinin üzerine gelince o alanın ne işe yaradığı yazar.' },
      { hedef: '[data-rehber="kayitli-dosyalar"]', baslik: 'Kayıtlı dosyalar', metin: 'Üzerinde çalıştığınız bütün dosyalar buradadır; adına basınca açılır. Açık olmayan bir dosyayı **sil** ile kaldırabilir, hepsinin yedeğini **Tümünü JSON olarak indir** ile alabilirsiniz.' },
    ],
  },
  {
    id: 'veri-girisi', grup: 'Dosya', baslik: 'Veri Girişi', ozet: 'Kazaya ait bütün bilgiler: sekmeler, Kaza Profili, Arandı / Aranmadı anahtarı, araç ve kişi ekleme.', yol: '/dosya/veri',
    adimlar: [
      { hedef: 'main [role="tablist"]', baslik: 'Sekmeler', metin: 'Bilgiler sekmelere ayrılmıştır: taraflar, kaza yeri ve zamanı, gün / hava / yol, sürücüler, araçlar, yayalar, yolcular. Soldan sağa doldurun. Kişi ve araç sekmelerindeki sayı, dosyada kaç kayıt olduğunu gösterir.' },
      { hedef: '[data-testid="kaza-profili-ac"]', baslik: 'Kaza Profili', metin: 'Yeni dosyada önce burayı doldurun. Birkaç soruya göre araç ve kişileri hazırlar, bu kazada gerekmeyen kutucukları «Aranmadı» olarak kapatır.', ipucu: 'Bilmediğiniz soruyu boş bırakın; kapatılan kutucuğu sonra tek tek yeniden açabilirsiniz.' },
      { yol: '/dosya/veri#taraflar.slot2', hedef: '[id="alan-taraflar.slot2"]', baslik: 'Taraflar ve Görevlendirme', metin: 'Tarafların adları, görevlendirme tarihleri ve bilirkişi bilgileri buraya girilir. Başlıklar Giriş sayfasında seçilen dosya türüne göre değişir (ör. ceza: sanık / müşteki, hukuk: davacı / davalı).', ipucu: 'Aynı başlıkta birden fazla kişi varsa başlığın yanındaki + işaretine basın.' },
      { yol: '/dosya/veri#yolCevre.gunDurumu', hedef: '[id="alan-yolCevre.gunDurumu"]', baslik: 'Bir kutucuk nasıl doldurulur?', metin: 'Listeden seçin ya da yazın. Bilgi dosyada yoksa altındaki anahtarı **Aranmadı** yapın: kutu kapanır, eksik sayılmaz, isterseniz nedeni rapora yazılır. Bu bilginin kazada payı olabileceğini düşünüyorsanız **Etkili olabilir**\'i işaretleyin; ilgili kartta uyarı olarak görünür.' },
      { yol: '/dosya/veri#kazaYeri.tarih', hedef: '[id="alan-kazaYeri.tarih"]', baslik: 'Kaza Yer ve Zamanı', metin: 'Kazanın tarihini ve saatini girin; haftanın günü kendiliğinden hesaplanır. İstatistik, güneş ve hız hesapları bu sekmedeki bilgileri kullanır.' },
      { yol: '/dosya/veri#kazaYeri.konum', hedef: '#kaza-yeri-adres', baslik: 'Adres ve konum', metin: 'Kaza yerinin adresini ve haritadaki konumunu buradan girin. İl ve ilçe Giriş sayfasındakiyle aynıdır; birinde değiştirince ötekinde de değişir.' },
      { yol: '/dosya/veri#yolCevre.havaDurumu', hedef: '[data-testid="coklu-secim"]', baslik: 'Gün, Hava ve Yol Elemanları', metin: 'Gün durumu, hava, yolun sınıfı, tipi, kaplaması, eğimi gibi bilgiler bu sekmededir. Hava durumunda birden çok koşul işaretlenebilir (ör. yağmur + sis).', ipucu: 'Bir alanın altındaki «İnceleme kartı» bağlantısı, o bilginin değerlendirildiği karta götürür.' },
      { yol: '/dosya/veri#suruculer[0].adi', hedef: '[data-rehber="varlik-secimi"]', baslik: 'Sürücüler: kayıt ekleme ve seçme', metin: 'Sürücü, araç, yaya ve yolcu sekmelerinde her kayıt ayrı doldurulur. **+ Ekle** yeni kayıt açar, numaralı düğmeler kayıtlar arasında geçirir, **Sil** seçili kaydı kaldırır.', ipucu: 'Sil geri alınmaz ve o kişinin kartlarda yapılmış değerlendirmelerini de kaldırır.' },
      { yol: '/dosya/veri#gfh-veri', hedef: '#gfh-veri', baslik: '«modül» kutuları', metin: 'Sekmelerin altındaki «modül» etiketli kutular hesap modüllerinin girdileridir (ör. görüş mesafesi ve fren izi, emniyet kemeri, sürücü yaşı). Yalnız kazayla ilgili olanları doldurun; boş bıraktığınız modül rapora girmez.' },
      { yol: '/dosya/veri#araclar[0].surucu', hedef: '[data-testid="arac-surucusu"]', baslik: 'Araçlar: aracın sürücüsü', metin: 'Her aracı kimin kullandığını burada seçin. Hız, ayna, güneş, kavşak ve kaçınma hesapları ile rapor bu eşleşmeye göre çalışır.', ipucu: 'Park hâlindeki araç için «Sürücüsüz» seçin.' },
      { yol: '/dosya/veri#yayalar[0].adSoyad', hedef: '[data-rehber="varlik-secimi"]', baslik: 'Yayalar ve Yolcular', metin: 'Kazada yaya ya da yolcu varsa ilgili sekmede **+ Ekle** ile kayıt açıp bilgilerini girin. Yoksa bu sekmeleri boş bırakın.' },
      { hedef: 'main header a[href="/rapor/aciklamalar"], main header a[href="/atama"]', baslik: 'Sonraki adım', metin: 'Veri girişi bitince sağ üstteki **→** düğmesiyle devam edin: bilirkişi için Açıklamalar, veri girişi rolü için Bilirkişiye Ata.' },
    ],
  },
  {
    id: 'ekler', grup: 'Dosya', baslik: 'Fotoğraflar ve Ekler', ozet: 'Olay yeri fotoğrafı, kroki ve tutanak yükleme; hangilerinin rapora gireceğini seçme.', yol: '/dosya/ekler',
    adimlar: [
      { hedef: '[data-rehber="genel-ekler"]', baslik: 'Genel ekler', metin: 'Dosyanın tümüne ait fotoğraf, kroki, tutanak ve diğer belgeler buraya yüklenir. Dosyaları bu alana sürükleyip bırakabilirsiniz.' },
      { hedef: '[data-rehber="ek-yukle"]', baslik: 'Dosya ekleme', metin: '**+ Dosya** ile her tür dosyayı seçersiniz. Fotoğraflar yüklenirken kendiliğinden küçültülür.', ipucu: 'Telefonda ayrıca «Kamerayla çek» ve «Galeriden» düğmeleri çıkar.' },
      { hedef: '[data-rehber="genel-ekler"]', baslik: 'Açıklama ve «rapora ekle»', metin: 'Eklenen her dosyanın altına bir **açıklama** yazabilirsiniz; raporda fotoğrafın alt yazısı olur. **rapora ekle** işaretli fotoğraflar raporun ekler bölümünde gösterilir, diğer belgeler adıyla listelenir.', ipucu: 'Küçük resme basınca fotoğraf büyük açılır.' },
      { veriGirisindeYok: true, hedef: '[data-rehber="kart-ekleri"]', baslik: 'Kartlardaki ekler', metin: 'Bir karta özel kanıt, o kartın başlığındaki 📎 düğmesinden eklenir. Hangi kartlara ek konduğu burada listelenir; satıra basınca karta gidersiniz.' },
      { sorguAcikken: true, veriGirisindeYok: true, hedef: '[data-testid="taraf-sorgu"]', baslik: 'Taraf sorgusu: kod verme', metin: 'Sürücü, yaya ya da yolcunun yanındaki **Kod ver** düğmesine basın, çıkan kodu ya da bağlantıyı o kişiye iletin. Kişi sisteme girmeden dosyanın durumunu görür ve bilgi, fotoğraf ya da PDF gönderebilir. Yalnız kendi adını görür.', ipucu: 'Kod yalnız verildiği an görünür. Kaybolursa ya da kişinin adı değişirse yeni kod verin.' },
      { sorguAcikken: true, veriGirisindeYok: true, hedef: '[data-testid="yayimlanan-oranlar"]', baslik: 'Taraf sorgusu: kusur oranları', metin: 'Taraflar kusur oranlarını dosya durumu **Rapor hazır** ya da **Mahkemede** iken görür; ek rapor istenince oranlar gizlenir. Oranı sonradan değiştirirseniz buradaki **Değişen oranları yayımla** düğmesine basın.' },
      { sorguAcikken: true, veriGirisindeYok: true, hedef: '[data-testid="taraf-sorgu"]', baslik: 'Taraftan gelenler', metin: 'Kişinin gönderdikleri bu bölümün altında listelenir. **Dosyaya al** gönderiyi dosyanın eklerine koyar, **Alma** dışarıda bırakır. Aldığınız belge, siz **rapora ekle**yi işaretlemedikçe rapora girmez.' },
    ],
  },
  {
    id: 'kroki', grup: 'Dosya', baslik: 'Kaza Krokisi', ozet: 'Krokiyi sistemde çizme ya da dosya olarak yükleme; rapora ve tutanağa ekleme.', yol: '/dosya/kroki',
    adimlar: [
      { hedef: '[data-testid="kroki-palet"]', baslik: 'Öğe ekleme', metin: 'Önce **Yol** sekmesinden yolu ya da kavşağı ekleyin. **Kaza** sekmesinde Veri Girişi\'ndeki araçlar hazır durur; bastığınız öğe çizim alanının ortasına gelir.' },
      { hedef: '[data-testid="kroki-harita"]', baslik: 'Yolu haritadan getirme', metin: 'Veri Girişi\'nde kaza yerinin koordinatı girilmişse yol, seçtiğiniz **Alan genişliği** kadar haritadan gelir. Şerit sayısı, refüj, kaldırım, geçit ve levha Veri Girişi\'nden alınır.', ipucu: 'Gelen yola tıklayıp beyaz noktalarından çekerek şeklini düzeltebilirsiniz.' },
      { hedef: '[data-testid="kroki-alan"]', baslik: 'Düzenleme', metin: 'Öğeyi sürükleyerek taşıyın. Seçili öğeyi mavi tutamaçtan döndürün, beyaz tutamaçtan büyütün. Yol, ok, fren izi ve ölçü çizgisi iki ucundan çekilir.', ipucu: 'Yolu yerine koyunca «Sabitle» ile kilitleyin; araçları taşırken oynamaz.' },
      { hedef: '[data-arac="olcu"]', baslik: 'Ölçü ve yazı', metin: '**Ölç** düğmesine basın, krokide iki nokta arasını cetvel gibi çekin ve altta açılan kutuya ölçüyü yazın (örnek: 12 m). **Yazı** ile tıkladığınız yere yazı koyarsınız. Sonradan değiştirmek için yazıya çift tıklayın.' },
      { hedef: '[data-testid="kroki-ayar"]', baslik: 'Seçili öğenin ayarları', metin: 'Şerit sayısı, orta çizgi, kaldırım, renk, açı ve yazı buradan değişir. Aynı aracı kopyalayıp **Soluk göster** ile kaza öncesi ya da son konumunu gösterebilirsiniz.' },
      { hedef: '[data-testid="kroki-rapora-ekle"]', baslik: 'Rapora ya da tutanağa ekleme', metin: 'Kroki yalnız bu anahtar açıksa çıktıya girer; eklerden hemen önce kendi bölümünde yer alır. Çizimin altına ölçeksiz ve temsilî olduğu yazılır.' },
    ],
  },
  {
    id: 'atama', grup: 'Dosya', baslik: 'Bilirkişiye Ata', ozet: 'Veri girişi biten dosyayı bir bilirkişiye devretme ve atadıklarınızı izleme.', yol: '/atama', yalniz: 'veri-girisi',
    adimlar: [
      { hedef: '[data-testid="atama-formu"]', baslik: 'Atanacak kayıt', metin: 'O an açık olan veri girişi kaydının özeti burada görünür: dosya, yer, kaç araç ve kişi, kaç ek. Atamadan önce doğru dosyanın açık olduğunu kontrol edin.' },
      { hedef: '[data-testid="atama-formu"]', baslik: 'Bilirkişiyi seçin ve atayın', metin: '**Bilirkişi** listesinden kişiyi seçin, isterseniz kısa bir not yazın ve **Bilirkişiye ata**\'ya basın. Dosya ve ekleri bilirkişinin hesabına geçer.', ipucu: 'Atanan kaydı artık düzenleyemezsiniz; değişiklik gerekirse bilirkişiyle görüşün.' },
      { hedef: '#atadiklarim-baslik', baslik: 'Atadığım dosyalar', metin: 'Atadığınız dosyaların listesi ve durumu burada durur: bilirkişi dosyayı açtığında, raporu tamamladığında ve mahkemeye sunduğunda durum değişir.' },
    ],
  },
]
