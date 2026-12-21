/**
 * Sürücü Yaşı, Cinsiyeti ve Boyu — alanlar, seçenekler ve çeklistler.
 * Kaynak: modulsxls/ST-02.4.14_Surucu_Yasi_ve_FizyoRisk_Programi-v2.xlsx, ST-02.4.15_Surucu_Cinsiyeti_ve_Ergonomi_Programi.xlsx,
 * ST-02.4.16_Surucu_Boyu_ve_Antropometri_Programi.xlsx (tutarsızlık #71–81).
 * Veri sürücüde durur: suruculer[i].fizyo.{yas,cinsiyet,boy}. Doğum tarihi, cinsiyet, boy ve kaza tarihi Veri Girişi'ndeki alanlardan okunur (tek kaynak).
 * Her bölüm kapalı başlar (acik); rapora yalnız açık ve "rapora ekle" işaretli bölüm girer. Kimlikler kayıtlı dosyalarda geçer, değiştirilmez.
 */
export const FIZYO_MODUL_ID = 'surucu-fizyo'
export type BolumId = 'yas' | 'cinsiyet' | 'boy'
export const BOLUM_IDLERI: BolumId[] = ['yas', 'cinsiyet', 'boy']

export interface BolumVeri {
  acik?: boolean
  raporaEkle?: boolean
  /** bölüme özel girdiler ve bilirkişi seçimleri (alan kimliği → değer) */
  degerler?: Record<string, string | undefined>
  /** çeklist cevapları (madde no → EVET / HAYIR / BEKLİYOR / UYGULANAMAZ) */
  ceklist?: Record<string, string | undefined>
  not?: string
}
export type FizyoVeri = Partial<Record<BolumId, BolumVeri>>

export interface Alan { id: string; etiket: string; tur: 'liste' | 'metin' | 'tarih'; secenekler?: string[]; ipucu?: string }
export interface CeklistMaddesi { no: string; soru: string; aciklama: string }

export const CEKLIST_CEVAPLARI = ['EVET', 'HAYIR', 'BEKLİYOR', 'UYGULANAMAZ'] as const
const uygunluk = ['Uygun', 'Uyumsuz', 'Tespit Edilemedi']
const belirtilmemis = ['Uygun', 'Uyumsuz', 'Belirtilmemiş']
const madde = (...xs: [string, string][]): CeklistMaddesi[] => xs.map(([soru, aciklama], i) => ({ no: String(i + 1).padStart(2, '0'), soru, aciklama }))

export interface BolumTanimi {
  id: BolumId; kod: string; baslik: string; raporBasligi: string; ilke: string
  /** bölüme özel girdiler (Excel "1. ... (GİRİŞ)") */
  girdiler: Alan[]
  /** "3. Bilirkişi değerlendirme" açılır listeleri */
  degerlendirme: Alan[]
  ceklist: CeklistMaddesi[]
  /** dosyada yeterli veri yokken rapora giden metin (Excel A22) */
  veriYokMetni: string
}

/**
 * Üç bölümde ortak ölçekler (tutarsızlık #77–80). Oluşum derecesi sistemin ST-02 kartlarındaki 6 dereceli ölçekle aynı;
 * sonuç şiddetinde "Ortam belirleyici" / "Kritik bağ" anlamsız olduğundan 4 derece; KÇ kodları her bölümde aynı anlamda.
 */
export const OLUSUM_DERECELERI = ['Bağ yok', 'Ortam belirleyici', 'Katkı sağlayıcı', 'Doğrudan etkili', 'Kritik / zorunlu bağ', 'Belirlenemedi']
export const SONUC_DERECELERI = ['Bağ yok', 'Katkı sağlayıcı', 'Doğrudan etkili', 'Belirlenemedi']
export const KACINMA_KODLARI = ['KÇ-00 (Kaçınma yönünden etkisiz)', 'KÇ-01 (Kaçınılabilir)', 'KÇ-02 (Koşullu kaçınılabilir)', 'KÇ-03 (Kaçınılamaz)']
const inceleme = (on: string, eksiksiz: string, kismi: string, sinirli: string) => [`${on}.01 — Eksiksiz inceleme (${eksiksiz})`, `${on}.02 — Kısmi inceleme (${kismi})`, `${on}.03 — Sınırlı inceleme (${sinirli})`]
const delil = (on: string, bir: string, iki: string) => [`${on}-01 (${bir})`, `${on}-02 (${iki})`, `${on}-01 ve ${on}-02`, `${on}-01 / ${on}-02 eksik`]
const degerlendirme = (konu: string, inc: string[], del: string[]): Alan[] => [
  { id: 'olusum', etiket: 'Kaza oluşumu nedensellik derecesi', tur: 'liste', secenekler: OLUSUM_DERECELERI },
  { id: 'sonuc', etiket: 'Sonuç şiddeti nedensellik derecesi', tur: 'liste', secenekler: SONUC_DERECELERI },
  { id: 'kacinma', etiket: 'Kaçınılabilirlik temeli (KÇ)', tur: 'liste', secenekler: KACINMA_KODLARI, ipucu: `KÇ-00: ${konu} kaçınma imkânını etkilememiştir.` },
  { id: 'inceleme', etiket: 'İnceleme durumu', tur: 'liste', secenekler: inc },
  { id: 'delil', etiket: 'Delil kodu', tur: 'liste', secenekler: del },
]
const TAKDIR = 'Kesin hukuki nitelendirme, delillerin değerlendirilmesi ve sorumluluk takdiri Sayın Mahkemenin/Hâkimin takdirindedir.'

export const BOLUMLER: Record<BolumId, BolumTanimi> = {
  yas: {
    id: 'yas', kod: 'ST-02.4.14', baslik: 'Sürücü Yaşı ve Fizyo-Risk', raporBasligi: 'Sürücü yaşı ve fizyo-risk (ST-02.4.14)',
    ilke: 'Sürücünün yaşı tek başına kusur üretmez; yaş, kıdem, ehliyet kısıtı ve reaksiyon yönünden değerlendirilir.',
    girdiler: [
      { id: 'ehliyetTarihi', etiket: 'Ehliyet ilk veriliş tarihi', tur: 'tarih', ipucu: 'ST-AGE-T02: kıdem başlangıcı' },
      { id: 'kisit', etiket: 'Ehliyet kısıt / sağlık kodu', tur: 'metin', ipucu: 'Gözlük, işitme cihazı vb. (ör. "Kısıt yok / normal")' },
      { id: 'isik', etiket: 'Seyir / ışık koşulu', tur: 'liste', secenekler: ['Gündüz', 'Gece', 'Alacakaranlık'], ipucu: 'Boşsa Veri Girişi › gün durumundan alınır.' },
      { id: 'adliTip', etiket: 'Adli tıp / sağlık bulgusu (ST-AGE-T03)', tur: 'metin', ipucu: 'Osteoporoz, kırılganlık, görüş vb.; yoksa boş bırakın.' },
    ],
    degerlendirme: degerlendirme('yaş', inceleme('ID-AGE', 'yaş, ehliyet kıdemi ve sağlık', 'yalnız kronolojik yaş', 'sağlık verisi yetersiz'), delil('DEL-AGE', 'resmî / kurumsal: nüfus, sürücü belgesi, sağlık raporu', 'fiziki / saha: fren izi, kroki')),
    ceklist: madde(
      ['Sürücünün kronolojik yaşı resmi kayıtlarla doğrulandı mı?', 'Nüfus sicili ve ehliyet kayıtları üzerinden yaş tespiti yapıldı.'],
      ['Ehliyet sınıfı kıdemi (tecrübe yılı) hesaplandı mı?', 'Sürücünün ilk belge alış tarihi ile kaza tarihi arasındaki süre kıdemi.'],
      ['Yaş grubuna özgü risk analizi (genç/ileri yaş) tanımlandı mı?', 'Sürücünün yaş kategorisi (DS-AGE.01 / 02 / 03) tablosu seçildi.'],
      ['Sağlık raporu ve ehliyet kısıt kodları incelendi mi?', 'Gözlük, işitme veya aparat zorunluluk kodları denetlendi.'],
      ['Yaşa bağlı reaksiyon süresi (t_reak) revize edildi mi?', 'Genç veya ileri yaş fizyolojik katsayıları formüle yansıtıldı.'],
      ['Görüş kısıtı veya gece/gündüz adaptasyon analizi yapıldı mı?', 'İleri yaşlarda gece sürüşü ve kontrast algı düşüşü irdelendi.'],
      ['Yaş faktörünün kaza oluşumuna etkisi (illiyet) kuruldu mu?', 'Yaşın kazayı tetikleyip tetiklemediği somut delillere bağlandı.'],
      ['Sonuç şiddeti ile biyolojik kırılganlık korelasyonu kuruldu mu?', 'İleri yaş iskelet direnci ve AIS/ISS travma skorları incelendi.'],
      ['Nedensellik derecesi (Bağ yok - Kritik bağ) seçildi mi?', 'Madde 4 tablosundaki 6 dereceli matristen uygun olanı işaretlendi.'],
      ['Durum sınıflandırma kodu (DS-AGE) rapora işlendi mi?', 'İlgili sınıflandırma kodu teknik metne entegre edildi.'],
      ['Somut tespitler (ST-AGE) evrakla doğrulandı mı?', 'Adli tıp, otopsi veya ehliyet verileri somut tespitlere eklendi.'],
      ['Reaksiyon mesafesi değerlendirme kapsamına alındı mı?', 'Hız verisi bu aşamada hariç tutuldu (gerektiğinde eklenecek).'],
      ['Kaçınılabilirlik analizi (KÇ-01 / 02 / 03) yapıldı mı?', 'Yaş faktörünün kazayı önleyebilme imkânı denetlendi.'],
      ['Çarpışma odak ve geometri analizi (POC) eşleştirildi mi?', 'Manevra kısıtının kaza noktasıyla uyumu kontrol edildi.'],
      ['İnceleme durumu (ID-AGE) kategorisi belirlendi mi?', 'Veri eksiksizliği veya sınırlılığı kodlandı.'],
      ['Delil kodlamaları (DEL-AGE) eksiksiz yapıldı mı?', 'Resmî sicil, nüfus ve saha delilleri tabloya bağlandı.'],
      ['Sürücü ve idare yükümlülük çerçevesi çizildi mi?', 'Sürücünün ve sağlık kurulunun denetim sorumlulukları yazıldı.'],
      ['Bilirkişi mütalaa cümlesi teknik formata döküldü mü?', 'Hâkimin denetimine hazır mütalaa paragrafı oluşturuldu.'],
      ['Sistem entegrasyon zinciri (yaş, kıdem, delil) sağlandı mı?', 'Diğer modüllerle veri akışı çapraz doğrulandı.'],
      ['Bölüm kapanış kararı onaylandı mı?', 'Tamamlandı / koşullu tamamlandı kararı verildi.'],
    ),
    veriYokMetni: `Dosya kapsamındaki mevcut bilgi ve belgeler incelendiğinde; sürücünün yaşına bağlı fizyo-motor durumunun kaza anındaki seyrine ilişkin yeterli, doğrulanabilir teknik bilgi ve veri bulunmamaktadır. Teknik bir öngörü olarak; yaşın reaksiyon süresi, görüş uyumu, araç içi hâkimiyet yahut çarpışma şiddeti üzerinde teorik düzeyde etkilerinin bulunması olabilir ise de, somut olayda bu olasılığı doğrulayacak veya çürütecek objektif bulgu, ölçüm, sağlık raporu ya da kamera/fiziki iz verisi dosyada yer almadığından kesin bir teknik illiyet bağı kurulamamıştır. Bu nedenle söz konusu hususta olumlu veya olumsuz bir etkenlik kanaati bildirilmemiştir. ${TAKDIR}`,
  },
  cinsiyet: {
    id: 'cinsiyet', kod: 'ST-02.4.15', baslik: 'Sürücü Cinsiyeti ve Ergonomi', raporBasligi: 'Sürücü cinsiyeti ve ergonomi (ST-02.4.15)',
    ilke: 'Cinsiyet tek başına kusur üretmez; yalnızca ergonomi, koltuk/kemer uyumu ve biyomekanik yaralanma yönünden değerlendirilir.',
    girdiler: [
      { id: 'koltukUyumu', etiket: 'Koltuk / pedal / görüş uyumu', tur: 'liste', secenekler: uygunluk, ipucu: 'ST-02.4.15.01: direksiyon-pedal erişimi' },
      { id: 'kemerUyumu', etiket: 'Emniyet kemeri / başlık uyumu', tur: 'liste', secenekler: uygunluk, ipucu: 'ST-02.4.15.02: boy / omuz kemer hizası' },
      { id: 'ozelDurum', etiket: 'Özel fizyolojik durum', tur: 'liste', secenekler: ['Yok', 'Gebelik', 'Diğer Tıbbi Hassasiyet'], ipucu: 'Tıbbi raporla doğrulanır.' },
      { id: 'adliTip', etiket: 'Adli tıp / travma bulgusu (ST-GEN-T03)', tur: 'metin', ipucu: 'Otopsi / adli rapor yaralanma notu; yoksa boş bırakın.' },
    ],
    degerlendirme: degerlendirme('cinsiyet / ergonomi', inceleme('ID-GEN', 'kimlik, ergonomi ve tıbbi bulgu', 'yalnız kimlik kaydı', 'kayıt yetersiz'), delil('DEL-GEN', 'resmî / kurumsal: nüfus, sürücü belgesi, adli tıp', 'fiziki / saha: koltuk konumu, kemer izi, fotoğraf')),
    ceklist: madde(
      ['Sürücünün cinsiyeti resmi nüfus/ehliyet kayıtlarıyla doğrulandı mı?', 'Nüfus sicili veya tutanak üzerinden kayıt yapıldı.'],
      ['Cinsiyetin tek başına kusur üretmediği ilkesi gözetildi mi?', 'Objektif ve tarafsız teknik değerlendirme sağlandı.'],
      ['Sürücü belgesi sınıfı ve geçerliliği kontrol edildi mi?', 'Sürücünün yasal sürüş yetkisi doğrulandı.'],
      ['Koltuk, direksiyon ve pedal erişim ergonomisi incelendi mi?', 'Antropometrik/fiziksel araç içi uyum kontrol edildi.'],
      ['Emniyet kemeri ve koltuk başlığı hizalaması denetlendi mi?', 'Omuz/boyun hizası ve pasif güvenlik uyumu.'],
      ['Özel fizyolojik/tıbbi durum (gebelik vb.) dosyada araştırıldı mı?', 'Adli tıp veya hastane evrakı incelendi.'],
      ['Çarpışma anı yaralanma/travma biyomekaniği eşleştirildi mi?', 'Varsa adli rapor bulguları kontrol edildi.'],
      ['Kaza oluşumu nedensellik derecesi seçildi mi?', 'Bağ yok / diğer seçeneklerden uygun olanı işaretlendi.'],
      ['Sonuç şiddeti nedensellik derecesi seçildi mi?', 'Biyomekanik hassasiyet/ergonomi etkisi belirlendi.'],
      ['Durum sınıflandırma kodu (DS-GEN) rapora işlendi mi?', 'DS-GEN.01 / 02 / 03 kodu teknik metne entegre edildi.'],
      ['İnceleme durumu (ID-GEN) kategorisi belirlendi mi?', 'Veri bütünlüğü seviyesi kodlandı.'],
      ['Delil kodlamaları (DEL-GEN) eksiksiz yapıldı mı?', 'Resmi kayıt ve saha delilleri eşleştirildi.'],
      ['Sürücü mütalaa paragrafı tarafsız hukuk diline döküldü mü?', 'Mahkeme denetimine hazır metin oluşturuldu.'],
      ['Diğer modüllerle (yaş, ehliyet, kemer) çapraz doğrulama yapıldı mı?', 'Çelişkisiz veri akışı sağlandı.'],
      ['Bölüm kapanış kararı onaylandı mı?', 'Tamamlandı / koşullu tamamlandı kararı verildi.'],
    ),
    veriYokMetni: `Dosya kapsamındaki mevcut bilgi ve belgeler incelendiğinde; sürücünün cinsiyetine bağlı ergonomik ya da biyomekanik durumunun kaza anındaki seyrine ilişkin yeterli, doğrulanabilir teknik bilgi ve veri bulunmamaktadır. Teknik bir öngörü olarak; fiziksel/ergonomik özelliklerin görüş uyumu, araç içi hâkimiyet yahut çarpışma şiddeti üzerinde teorik düzeyde etkilerinin bulunması olabilir ise de, somut olayda bu olasılığı doğrulayacak veya çürütecek objektif bulgu, ölçüm, sağlık raporu ya da kamera/fiziki iz verisi dosyada yer almadığından kesin bir teknik illiyet bağı kurulamamıştır. Bu nedenle söz konusu hususta olumlu veya olumsuz bir etkenlik kanaati bildirilmemiştir. ${TAKDIR}`,
  },
  boy: {
    id: 'boy', kod: 'ST-02.4.16', baslik: 'Sürücü Boyu ve Antropometri', raporBasligi: 'Sürücü boyu ve antropometrik kokpit uyumu (ST-02.4.16)',
    ilke: 'Boy tek başına kusur üretmez; koltuk/pedal/direksiyon erişimi, görüş ve hava yastığı uyumu değerlendirilir.',
    girdiler: [
      { id: 'koltukRay', etiket: 'Koltuk kızak / ray konumu', tur: 'liste', secenekler: ['En Ön', 'Orta', 'En Arka', 'Uyumsuz', 'Belirtilmemiş'] },
      { id: 'direksiyon', etiket: 'Direksiyon yükseklik / derinlik', tur: 'liste', secenekler: belirtilmemis },
      { id: 'kemerKolon', etiket: 'Emniyet kemeri kolon ayarı', tur: 'liste', secenekler: belirtilmemis, ipucu: 'Üst bağlantı hizası' },
      { id: 'airbag', etiket: 'Hava yastığı (airbag) / POC çakışması', tur: 'liste', secenekler: ['Çakışma Yok', 'Çakışma Var', 'Belirtilmemiş'], ipucu: 'Açılma bölgesi uyumu' },
      { id: 'olcumKaynagi', etiket: 'Boy ölçüm kaynağı / koltuk konumu notu', tur: 'metin', ipucu: 'DEL-HT-01 tutanak / fotoğraf, DEL-HT-02 tıbbi ölçüm' },
    ],
    degerlendirme: degerlendirme('boy / kokpit uyumu', inceleme('ID-HT', 'boy ölçüsü ve kokpit ayarları', 'boy ya da kokpit ayarlarından biri', 'fiziki ölçü verisi yetersiz'), delil('DEL-HT', 'koltuk ray ve direksiyon tutanağı', 'boy ölçüm ve antropometri raporu')),
    ceklist: madde(
      ['Sürücünün boy ölçüsü resmi kayıt/raporla doğrulandı mı?', 'DEL-HT-02 kapsamında boy verisi kontrolü.'],
      ['Boy sınıfı kodu (DS-HT.01 / 02 / 03) tanımlandı mı?', 'Madde 05 antropometrik sınıflandırması.'],
      ['Koltuk kızak/ray konumu tutanak veya fotoğrafla incelendi mi?', 'DEL-HT-01 ray üzerindeki konum kaydı.'],
      ['Direksiyon yükseklik ve derinlik ayarı değerlendirildi mi?', 'Kumanda erişim ergonomisi kontrolü.'],
      ['Emniyet kemeri kolon yükseklik ayarı kontrol edildi mi?', 'Omuz/boyun hizası ve kemer uyumu.'],
      ['Ön kaput ve A sütunu kör nokta etkisi incelendi mi?', 'Madde 02 ve 14 kısa boy görüş analizi.'],
      ['Tavan üstü trafik lambası/ayna görüş hizası denetlendi mi?', 'Madde 15 uzun boy görüş analizi.'],
      ['Debriyaj/fren pedalına tam basma mesafesi değerlendirildi mi?', 'Madde 07.1 ve 07.2 pedal erişim analizi.'],
      ['Direksiyona yakın/uzak oturma manevra torkunu etkiledi mi?', 'Madde 07.3 kaçınma manevrası analizi.'],
      ['Airbag açılma bölgesi (POC) ile gövde mesafesi incelendi mi?', 'Madde 08 ve 16 travma korelasyonu.'],
      ['Kaza oluşumu nedensellik derecesi seçildi mi?', 'Bağ yok / Katkı sağlayıcı / Doğrudan etkili / Belirlenemedi.'],
      ['Sonuç şiddeti nedensellik derecesi seçildi mi?', 'Darbe sönümleme ve yaralanma şiddeti.'],
      ['Kaçınılabilirlik temeli (KÇ-01 / 02 / 03) belirlendi mi?', 'Madde 07.4 kusur kurgusu.'],
      ['İnceleme durumu (Madde 09) rapora işlendi mi?', 'Eksiksiz / Kısmi / Veri yetersizliği.'],
      ['Delil kodlamaları (DEL-HT-01 / DEL-HT-02) kaydedildi mi?', 'Madde 10 delil eşleştirmesi.'],
      ['Sürücünün kokpit ayar yükümlülüğü (Madde 11) belirtildi mi?', 'Hareket öncesi koltuk/ayna/kemer optimizasyonu.'],
      ['Boyun kusur değil ergonomi olduğu ilkesi gözetildi mi?', 'Madde 12 uygulama esası.'],
      ["Veri yoksa 'olabilir' öngörüsü ve veri eksikliği yazıldı mı?", 'Hukuk mahkemesine uyumlu çekincesiz dil.'],
      ['Diğer modüllerle (yaş, cinsiyet, kemer) çapraz kontrol yapıldı mı?', 'Çelişkisiz veri akışı.'],
      ['Bölüm kapanış kararı onaylandı mı?', 'Tamamlandı / koşullu tamamlandı.'],
    ),
    veriYokMetni: `Dosya kapsamında sürücünün boy uzunluğu, koltuk kızak konumu, direksiyon/kemer hizası ve hava yastığı (airbag) açılma mesafesine ilişkin yeterli, doğrulanabilir bilgi ve veri bulunmamaktadır. Bilirkişi öngörüsü olarak; kokpit antropometrik uyumsuzluğunun pedal/direksiyon hâkimiyeti, görüş açısı veya çarpışma şiddeti üzerinde teorik etkilerinin bulunması olabilir ise de, somut delil eksikliği nedeniyle olumlu veya olumsuz bir etkenlik kanaati bildirilmemiştir. ${TAKDIR}`,
  },
}

/** Excel veri şablonu sütunları (Sürücüler sayfası) */
export function fizyoSablonAlanlari(): { path: string; label: string; options: string[] | null }[] {
  return BOLUM_IDLERI.flatMap((b) => {
    const t = BOLUMLER[b], p = (k: string) => `suruculer[].fizyo.${b}.${k}`, on = `${t.baslik}`
    return [
      { path: p('acik'), label: `${on} · İncelendi (Evet / Hayır)`, options: ['Evet', 'Hayır'] },
      { path: p('raporaEkle'), label: `${on} · Rapora ekle (Evet / Hayır)`, options: ['Evet', 'Hayır'] },
      ...[...t.girdiler, ...t.degerlendirme].map((a) => ({ path: p(`degerler.${a.id}`), label: `${on} · ${a.etiket}`, options: a.secenekler ?? null })),
      { path: p('not'), label: `${on} · Bilirkişi notu`, options: null },
    ]
  })
}
