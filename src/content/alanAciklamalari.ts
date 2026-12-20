/**
 * Veri Girişi alanlarının açıklama balonları (ⓘ). ST-02 kartı olan alanlarda kartın kendi tanımı kullanılır
 * (alanAciklamasi); burada kartı olmayan alanlar için kısa, kullanıcıya yönelik açıklamalar vardır:
 * alana ne yazılır, raporda / incelemede ne işe yarar.
 */
import { FACTOR_BY_ID, INPUT_FIELDS } from '@/content'

export const ALAN_ACIKLAMALARI: Record<string, string> = {
  // Taraflar ve görevlendirme (etiketler dosya türüne göre değişir)
  'taraflar.slot1': 'Mahkeme / savcılık dosya numarası (ör. 2025/216 Esas). Raporun kapağında ve her sayfanın başlığında yer alır.',
  'taraflar.slot2': 'Dosyadaki ilk taraf (ceza dosyasında müşteki / mağdur, hukuk dosyasında davacı). Birden çok kişi için "+" ile satır ekleyin.',
  'taraflar.slot3': 'Dosyadaki ikinci taraf sıfatı (katılan, davacı vekili vb.). Kapakta taraflar bölümünde yazılır.',
  'taraflar.slot4': 'Tarafın vekili (avukat). Birden çok vekil "+" ile eklenebilir.',
  'taraflar.slot5': 'Karşı taraf (ceza dosyasında sanık / şüpheli, hukuk dosyasında davalı).',
  'taraflar.slot6': 'Karşı tarafın vekili.',
  'taraflar.slot7': 'Suç / olay tarihi; çoğunlukla kaza tarihidir.',
  'taraflar.slot8': 'Bilirkişinin görevlendirildiği merci veya karar (ör. ara karar).',
  'taraflar.slot9': 'Görevlendirme tarihi; rapor teslim süresinin başlangıcıdır.',
  'taraflar.slot10': 'Mahkemenin rapor için verdiği süre.',
  'taraflar.slot11': 'Olay yerinde keşif yapıldıysa tarihi.',
  'taraflar.slot12': 'Raporun düzenlendiği tarih.',
  'bilirkisi.ad': 'Raporu imzalayacak bilirkişinin adı soyadı. Boş bırakılırsa Giriş sayfasındaki personel adı kullanılır.',
  'bilirkisi.uzmanlik': 'Bilirkişinin Bilirkişilik Daire Başkanlığı sicilindeki uzmanlık alanı (ör. Trafik Kazası).',
  'bilirkisi.sicilNo': 'Bilirkişi sicil numarası; rapor sonunda imza bloğunda yazılır.',
  'gorevlendirme.incelemeTuru': 'İncelemenin türü (dosya üzerinden, keşifli, ek rapor vb.). Raporun giriş bölümünü belirler.',
  'gorevlendirme.dayanak': 'Görevlendirmenin dayanağı: mahkeme ara kararı, savcılık görevlendirmesi, taraf veya kurum talebi.',
  'gorevlendirme.konu': 'Mahkemenin incelenmesini istediği konu (ör. kusur oranlarının tespiti). Raporda "İnceleme konusu" olarak yazılır.',
  'gorevlendirme.sorular': 'Mahkemenin bilirkişiye yönelttiği sorular; raporun sonuç bölümünde her biri ayrıca cevaplanmalıdır.',
  // 1. Kaza yer ve zamanı
  'kazaYeri.tarih': 'Kazanın meydana geldiği gün. Haftanın günü, güneş konumu ve istatistik hesapları bu tarihten yapılır.',
  'kazaYeri.haftaninGunu': 'Tarihten kendiliğinden hesaplanır.',
  'dosya.il': 'Kazanın olduğu il. İlçe ve mahalle listeleri buna göre gelir; il istatistikleri bu ilden hesaplanır.',
  'dosya.ilce': 'Kazanın olduğu ilçe.',
  'kazaYeri.mahalle': 'Kazanın olduğu mahalle veya köy.',
  'kazaYeri.adres': 'Cadde / sokak / yol ve kapı no ya da km bilgisinden oluşan açık adres. Tutanaktaki adresle karşılaştırın.',
  'kazaYeri.daireNo': 'Olay yeri bir binanın önündeyse kapı / daire numarası.',
  'kazaYeri.istikametinden': 'Araçların geldiği yön (hangi yer / cadde istikametinden).',
  'kazaYeri.istikametine': 'Araçların gittiği yön (hangi yer / cadde istikametine).',
  'kazaYeri.onunde': 'Olay yerini tarif eden belirgin nokta (ör. "X market önünde").',
  'kazaYeri.tamAdres': 'Raporda kullanılacak tam adres. "Bileşenlerden doldur" ile il / ilçe / mahalle / adresten oluşturulabilir.',
  'istatistik.saatler.olay': 'Kazanın olduğu saat (tutanak / ihbar kaydı). Güneş ve gün durumu değerlendirmesinde kullanılır.',
  'istatistik.saatler.incelemeBaslama': 'Kolluğun olay yerinde incelemeye başladığı saat; olay yerinin ne kadar korunduğunu değerlendirmeye yarar.',
  'istatistik.saatler.ambulans': 'Ambulansın olay yerine ulaştığı saat (112 kaydı). Yalnız yaralanmalı / ölümlü kazalarda aranır.',
  'istatistik.saatler.ihbar': 'Kazanın 112 / 155 / 156\'ya bildirildiği saat.',
  'kazaYeri.yerlesim': 'Kaza yerinin meskûn mahal (yerleşim yeri) içinde mi dışında mı olduğu. Yasal hız sınırı ve yol kuralları buna göre değişir.',
  'kazaYeri.azamiHiz': 'Kaza yerinde geçerli azami hız (levha ya da yasal sınır, km/sa). Hız ihlali değerlendirmesinin temelidir.',
  'kazaYeri.azamiHizOnerisi': 'Yol sınıfı ve yerleşime göre önerilen yasal hız sınırı; levha yoksa karşılaştırma için.',
  // 4. Sürücüler
  'suruculer[].adi': 'Sürücünün adı soyadı; raporda sürücü bu adla anılır.',
  'suruculer[].tckn': 'T.C. kimlik numarası (yabancı uyruklularda pasaport no).',
  'suruculer[].dogumTarihi': 'Doğum tarihi; kaza tarihindeki yaşı ve sürücü belgesi sınıfının uygunluğu buradan değerlendirilir.',
  'suruculer[].cinsiyet': 'Sürücünün cinsiyeti.',
  'suruculer[].boy': 'Boy (cm); oturma yüksekliği ve görüş açısı değerlendirmesinde gerekebilir.',
  'suruculer[].kilo': 'Kilo (kg); alkol / ilaç etkisi değerlendirmesinde gerekebilir.',
  'suruculer[].tenGozRengi': 'Ten ve göz rengi; gerektiğinde kimlik ve görüş değerlendirmesi için.',
  'suruculer[].belgeDurumu': 'Sürücü belgesinin varlığı, sınıfı ve geçerliliği. Belgesiz veya uygun olmayan sınıfla araç kullanma kusur değerlendirmesinde ayrıca ele alınır.',
  'suruculer[].belgeIli': 'Sürücü belgesinin verildiği il.',
  'suruculer[].belgeIlcesi': 'Sürücü belgesinin verildiği ilçe.',
  'suruculer[].belgeNo': 'Sürücü belgesi numarası.',
  'suruculer[].ogrenim': 'Sürücünün öğrenim durumu.',
  'suruculer[].adaylik': 'Sürücü adaylık (stajyerlik) dönemi; ilk iki yıl içindeki sürücüler için ek kurallar vardır.',
  'suruculer[].kazaSonucu': 'Sürücünün kaza sonucundaki durumu (sağlam, yaralı, ölü). Kazanın şiddeti buradan belirlenir.',
  'suruculer[].alkol': 'Alkolmetre veya kan tahlili sonucu (promil). Yasal sınırın aşılması kusur değerlendirmesini doğrudan etkiler.',
  'suruculer[].psikoFizikselSuphe': 'Yorgunluk, uykusuzluk, ilaç, hastalık gibi sürüş yeteneğini etkileyebilecek durum şüphesi.',
  'suruculer[].koruyucuTertibat': 'Emniyet kemeri, kask vb. koruyucu donanımın kullanılıp kullanılmadığı; yaralanmanın ağırlığıyla ilişkilidir.',
  'suruculer[].ozelTertibat': 'Sürücüye özel tertibat (gözlük, protez, araç uyarlaması vb.) gerekliliği ve kullanımı.',
  'suruculer[].egitim': 'Sürücünün aldığı eğitimler (ileri sürüş, mesleki eğitim vb.).',
  'suruculer[].meslek': 'Sürücünün mesleği; profesyonel sürücülükte özen yükümlülüğü değerlendirmesi için.',
  // 5. Araçlar (kartı olmayan)
  'araclar[].frenSistemleri': 'Aracın fren sistemlerinin (servis, park, ABS vb.) durumu ve kazaya etkisi.',
  // 6. Yayalar
  'yayalar[].adSoyad': 'Yayanın adı soyadı.',
  'yayalar[].tckn': 'T.C. kimlik numarası.',
  'yayalar[].dogumTarihi': 'Doğum tarihi; çocuk ve yaşlı yayalarda sürücünün özen yükümlülüğü artar.',
  'yayalar[].cinsiyet': 'Yayanın cinsiyeti.',
  'yayalar[].kazaSonucu': 'Yayanın kaza sonucundaki durumu (yaralı, ölü vb.).',
  'yayalar[].kurallar': 'Yayanın uyması gereken kurallar (geçitten geçme, kaldırımı kullanma vb.) ve bunlara uyup uymadığı.',
  'yayalar[].kazaOncesiHareket': 'Yayanın kazadan hemen önceki hareketi (yolu karşıdan karşıya geçiyor, yol kenarında yürüyor vb.).',
  'yayalar[].giysi': 'Giysi rengi ve görünürlük (özellikle gece kazalarında fark edilebilirlik için).',
  'yayalar[].alkol': 'Yayanın alkol kontrolü sonucu.',
  'yayalar[].kusurlar': 'Yayaya yüklenebilecek kural ihlalleri.',
  'yayalar[].meslek': 'Yayanın mesleği.',
  // 7. Yolcular
  'yolcular[].adSoyad': 'Yolcunun adı soyadı.',
  'yolcular[].tckn': 'T.C. kimlik numarası.',
  'yolcular[].dogumTarihi': 'Doğum tarihi.',
  'yolcular[].kazaSonucu': 'Yolcunun kaza sonucundaki durumu.',
  'yolcular[].kurallar': 'Yolcunun uyması gereken kurallar (kemer takma, sürücünün dikkatini dağıtmama vb.).',
  'yolcular[].aractaYer': 'Yolcunun araçtaki oturma yeri; yaralanma mekanizması ve kemer kullanımıyla birlikte değerlendirilir.',
  'yolcular[].guvenlikEkipmani': 'Emniyet kemeri, çocuk koltuğu, kask vb. kullanımı.',
  'yolcular[].kusurlar': 'Yolcuya yüklenebilecek kural ihlalleri (müterafik kusur değerlendirmesi için).',
  'yolcular[].meslek': 'Yolcunun mesleği.',
  // Ek bilgiler (eski şablon alanları)
  'yolEkipman.otoKorkuluk': 'Yol kenarında / ortasında otokorkuluk (bariyer) bulunup bulunmadığı ve durumu.',
  'yolEkipman.yayaYolu': 'Kaldırım / yaya yolunun varlığı ve kullanılabilirliği.',
  'yolEkipman.emniyetSeridi': 'Emniyet şeridinin varlığı ve kaza sırasında kullanımı.',
  'yolEkipman.trafikGorevlisi': 'Olay yerinde trafiği yöneten görevli bulunup bulunmadığı; görevlinin işareti ışık ve levhadan önce gelir.',
  'yolEkipman.yolSorunu': 'Yolda kazaya etki edebilecek sorun (çukur, kaygan zemin, malzeme dökülmesi vb.).',
  'yolEkipman.yolSorunuIsaretleme': 'Yoldaki sorun için uyarı işaretlemesi yapılıp yapılmadığı (idarenin sorumluluğu).',
  'kaza.olusSekli': 'Kazanın oluş şekli (karşılıklı, arkadan, yandan çarpma, yayaya çarpma, devrilme vb.). Kusur incelemesinin çerçevesini belirler.',
  'kaza.aracSayisinaGore': 'Kazaya karışan araç sayısına göre tür (tek araçlı, iki araçlı, çok araçlı).',
  'kaza.ilkCarpismaYeri': 'İlk temasın yol üzerindeki yeri (şerit, kavşak içi, banket vb.); kroki ve izlerle belirlenir.',
  'kaza.yayaGecidiOzellikleri': 'Yaya geçidinin türü, işaretlemesi ve görünürlüğü.',
  'kaza.gecitDurumu': 'Geçidin (yaya / hemzemin) kaza anındaki durumu.',
  'kaza.ilkYardim': 'Olay yerinde ilk yardım yapılıp yapılmadığı ve kimin yaptığı.',
  'kaza.digerOzellik': 'Başka bir alana girmeyen önemli özellik.',
  'kaza.fotoKameraKayitlari': 'Kazaya ait fotoğraf, MOBESE, işyeri kamerası veya araç kamerası kayıtları; olayın oluşunu en güvenilir biçimde gösteren delillerdir.',
  'araclar[].plaka': 'Aracın plakası; raporun araç bilgileri tablosunda ve analiz bölümlerinde araç bu plakayla anılır.',
  'araclar[].modelYili': 'Aracın model yılı; araçta bulunması gereken donanım (ABS, hava yastığı vb.) buna göre değişir.',
  'araclar[].tescilUlkesi': 'Yabancı plakalı araçlarda tescil ülkesi.',
  'araclar[].kameraKaydi': 'Araç içi / üstü kamera kaydı olup olmadığı.',
  'araclar[].kullanimSekli': 'Aracın kaza anındaki kullanım şekli (hususi, ticari sefer, servis vb.).',
  'araclar[].kazaOncesiHareket': 'Aracın kazadan hemen önceki hareketi (düz seyir, dönüş, şerit değiştirme, geri manevra vb.).',
  'araclar[].hiz': 'Aracın kaza anındaki hızı (km/sa): tespit, takograf, fren izi hesabı veya beyandan. Güneş ve görüş–fren–hız hesaplarında kullanılır.',
  'araclar[].frenUzunlugu': 'Olay yerinde ölçülen fren izi uzunluğu (m); hız hesabının temel verisidir.',
  'araclar[].ilkDarbeBolumu': 'Aracın darbeyi ilk aldığı bölüm (ön, arka, sağ, sol, köşe); çarpışma açısını belirlemeye yarar.',
  'araclar[].sigortaTuru': 'Aracın sigorta türü.',
  'araclar[].sigortaSirketi': 'Sigorta şirketinin adı.',
  'araclar[].policeNo': 'Poliçe numarası.',
  'araclar[].sigortaBitis': 'Poliçe bitiş tarihi; kaza tarihinde geçerli olup olmadığı buradan görülür.',
  'araclar[].etkenAksamlar': 'Kazaya etki etmiş olabilecek araç aksamları (fren, lastik, aydınlatma, direksiyon vb.).',
  'araclar[].hasarDerecesi': 'Aracın hasar derecesi veya yanma durumu.',
  'araclar[].yakitCinsi': 'Aracın yakıt cinsi.',
  'araclar[].lastikDurumu': 'Lastiklerin genel durumu (aşınma, patlak, mevsime uygunluk).',
  'araclar[].lastikDisDerinligi': 'Lastik türü ve diş derinliği (mm); yasal sınırın altında olması kayma ve fren mesafesini etkiler.',
  'araclar[].camDurumu': 'Camların görüşü etkileyen durumu (kırık, buğu, film vb.).',
  'araclar[].dikizAynaDurumu': 'İç ve dış dikiz aynalarının varlığı ve durumu.',
  'araclar[].firmaIsletme': 'Araç bir firmaya / işletmeye aitse adı (işleten sorumluluğu için).',
  'araclar[].kazaSonrasiKonum': 'Aracın kazadan sonra durduğu yer ve konum (kroki); çarpışma sonrası hareketin değerlendirilmesinde kullanılır.',
}

const ST02_BY_PATH: Record<string, string> = Object.fromEntries(
  (INPUT_FIELDS as unknown as { grs1: { path: string; st02FactorId?: string | null }[] }).grs1.filter((f) => f.st02FactorId).map((f) => [f.path, f.st02FactorId!]),
)

/** Alanın açıklama balonu metni: kartı varsa kartın tanımı (ilk 2 cümle), yoksa yukarıdaki açıklama. */
export function alanAciklamasi(sablonYol: string): string | undefined {
  const elle = ALAN_ACIKLAMALARI[sablonYol]
  if (elle) return elle
  const fid = ST02_BY_PATH[sablonYol]
  const tanim = fid ? FACTOR_BY_ID.get(fid)?.st02?.tanim : undefined
  if (!tanim) return undefined
  const cumleler = tanim.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+/g) ?? [tanim]
  const kisa = cumleler.slice(0, 2).join(' ').trim()
  return kisa.length > 420 ? kisa.slice(0, 417).replace(/\s+\S*$/, '') + '…' : kisa
}
