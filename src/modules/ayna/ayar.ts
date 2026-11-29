/**
 * Ayna Görüş Analizi — yönetici ayarları (Ayarlar › Katsayılar › Ayna Görüş Analizi) ve paket varsayılanları.
 * Kaynaklar ve gerekçeler: docs/moduller/ayna-literatur.md (§2, §6).
 */

/** UN R46 ayna sınıfları */
export type Sinif = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI'
export const SINIFLAR: Sinif[] = ['I', 'II', 'III', 'IV', 'V', 'VI']

/**
 * Yer düzleminde bir asgari görüş alanı dikdörtgeni (UN R46 §15.2.4).
 *  - yan sınıflar: `basla` / `bitis` göz düzleminin gerisindeki mesafe (m; negatif = önünde; bitis null = ufka kadar),
 *    `genislik` aracın o taraftaki en dış düzleminden dışarı doğru (m).
 *  - iç ayna (I): `genislik` araç orta düzlemine simetrik toplam genişlik.
 *  - ön ayna (VI): `basla` / `bitis` aracın en ön noktasından ileri (m), `genislik` yolcu tarafı düzleminin ötesine taşma (m).
 */
export interface AlanDikdortgen { genislik: number; basla: number; bitis: number | null }
export interface SinifAlani { sinif: Sinif; ad: string; tur: 'yan' | 'ic' | 'on'; dikdortgenler: AlanDikdortgen[]; /** Alanın ön sınırı aracın en ön noktasını geçemez (Sınıf V: "tampon daha yakınsa") */ onTamponaKadar?: boolean }

/** Kategori × sınıf hücresi (R46 §15.2.1.1.1) */
export type HucreKod = 'yok' | 'istege' | 'zorunlu' | 'zorunlu-iki' | 'zorunlu-yolcu' | 'zorunlu-surucu'
export const HUCRE_ETIKET: Record<HucreKod, string> = {
  yok: '— (izin yok / tanımsız)', istege: 'İsteğe bağlı', zorunlu: 'Zorunlu', 'zorunlu-iki': 'Zorunlu — iki taraf', 'zorunlu-yolcu': 'Zorunlu — yolcu tarafı', 'zorunlu-surucu': 'Zorunlu — sürücü tarafı',
}

/** UN araç kategorileri (L / T / yok: R46 kapsamı dışı) */
export const KATEGORILER: { id: string; ad: string; kapsamDisi?: boolean }[] = [
  { id: 'M1', ad: 'M1 — otomobil (≤ 8 yolcu)' }, { id: 'M2', ad: 'M2 — minibüs / otobüs (≤ 5 t)' }, { id: 'M3', ad: 'M3 — otobüs (> 5 t)' },
  { id: 'N1', ad: 'N1 — yük (≤ 3,5 t)' }, { id: 'N2a', ad: 'N2 — yük (3,5–7,5 t)' }, { id: 'N2b', ad: 'N2 — yük (7,5–12 t)' }, { id: 'N3', ad: 'N3 — yük (> 12 t)' },
  { id: 'L', ad: 'L — motosiklet / motorlu bisiklet (R46 kapsamı dışında)', kapsamDisi: true },
  { id: 'T', ad: 'T — traktör / tarım aracı (R46 kapsamı dışında)', kapsamDisi: true },
  { id: 'yok', ad: 'Motorsuz / diğer (R46 kapsamı dışında)', kapsamDisi: true },
]
export const KATEGORI_AD = (id: string) => KATEGORILER.find((k) => k.id === id)?.ad ?? id
export const kapsamDisiMi = (id: string) => !!KATEGORILER.find((k) => k.id === id)?.kapsamDisi

export type Etiket = 'G0' | 'G1' | 'G2' | 'G3' | 'G4' | 'GX'
export const ETIKETLER: Etiket[] = ['G1', 'G2', 'G3', 'G4', 'G0', 'GX']

export interface OneriEslemesi { derece: string; sinif: string; incelemeKod: string; somutKodlar: string[] }

export interface AynaMetinleri {
  baslik: string
  /** Yer tutucu: {atif} */
  yontem: string
  /** Yer tutucular: {arac} {kategori} {manevra} {hedef} {x0} {konumX} {y0} {konumY} {P} {siniflar} {gorunurSure} {disindaSure} {etiketCumlesi} */
  degerlendirme: string
  cumleler: Record<Etiket, string>
  /** Yer tutucu: {sure} (tepki: {tepki} {ilk}) */
  bayraklar: { gozcu: string; omuz: string; disbukey: string; bsis: string; aSutunu: string; tepki: string; pencereAlti: string }
  dipnot: string
  dogrulanmadiNotu: string
}

export interface AynaAyar {
  alanlar: { surum: string; kaynak: string; siniflar: SinifAlani[] }
  kategoriTablosu: { kaynak: string; dogrulandi: boolean; hucreler: Record<string, Record<Sinif, HucreKod>>; /** zorunlu sınıfın yerine geçebilecek sınıf (R46: M1/N1'de III yerine II) */ ikame: Partial<Record<Sinif, Sinif>> }
  /** 5.1 Araç cinsi → UN kategorisi ('' = elle seçim gerekli) */
  cinsKategori: Record<string, string>
  /** İlk tescil tarihine göre uygulanan R46 serisi ve rapordaki atıf (tarih artan; boş tarih = en eski) */
  seriTablosu: { tescilBaslangic: string; seri: string; atif: string }[]
  pencere: number
  bakisMin: number
  thetaOn: number
  thetaOmuz: number
  aSutunuSinir: number
  epsilon: number
  etiketler: Record<Etiket, string>
  oneriEslemesi: Record<Etiket, OneriEslemesi>
  metinler: AynaMetinleri
  atiflar: { kod: string; metin: string }[]
}

const D = (genislik: number, basla: number, bitis: number | null): AlanDikdortgen => ({ genislik, basla, bitis })
const satir = (I: HucreKod, II: HucreKod, III: HucreKod, IV: HucreKod, V: HucreKod, VI: HucreKod): Record<Sinif, HucreKod> => ({ I, II, III, IV, V, VI })

export const AYNA_VARSAYILAN: AynaAyar = {
  alanlar: {
    surum: 'UN R46 02 serisi, Ek 4 (§15.2.4)',
    kaynak: 'UN R46 §15.2.4 (EUR-Lex 42010X0710(06) yeniden yayımı); 2003/97/AT',
    siniflar: [
      { sinif: 'I', ad: 'İç ayna', tur: 'ic', dikdortgenler: [D(20, 60, null)] },
      { sinif: 'II', ad: 'Ana dış ayna (büyük)', tur: 'yan', dikdortgenler: [D(5, 30, null), D(1, 4, null)] },
      { sinif: 'III', ad: 'Ana dış ayna (küçük)', tur: 'yan', dikdortgenler: [D(4, 20, null), D(1, 4, null)] },
      { sinif: 'IV', ad: 'Geniş açılı ayna', tur: 'yan', dikdortgenler: [D(15, 10, 25), D(4.5, 1.5, 10)] },
      { sinif: 'V', ad: 'Yakın alan aynası', tur: 'yan', dikdortgenler: [D(2, -1, 1.75)], onTamponaKadar: true },
      { sinif: 'VI', ad: 'Ön ayna', tur: 'on', dikdortgenler: [D(2, 0, 2)] },
    ],
  },
  kategoriTablosu: {
    kaynak: 'UN R46 §15.2.1.1.1 (02 serisi; EUR-Lex 42010X0710(06) metniyle karşılaştırıldı, UNECE resmî metniyle doğrulanmadı)',
    dogrulandi: false,
    hucreler: {
      M1: satir('zorunlu', 'istege', 'zorunlu-iki', 'istege', 'istege', 'istege'),
      N1: satir('zorunlu', 'istege', 'zorunlu-iki', 'istege', 'istege', 'istege'),
      M2: satir('istege', 'zorunlu-iki', 'yok', 'istege', 'istege', 'istege'),
      M3: satir('istege', 'zorunlu-iki', 'yok', 'istege', 'istege', 'istege'),
      N2a: satir('istege', 'zorunlu-iki', 'yok', 'zorunlu-iki', 'zorunlu-yolcu', 'istege'),
      N2b: satir('istege', 'zorunlu-iki', 'yok', 'zorunlu-iki', 'zorunlu-yolcu', 'zorunlu'),
      N3: satir('istege', 'zorunlu-iki', 'yok', 'zorunlu-iki', 'zorunlu-yolcu', 'zorunlu'),
    },
    ikame: { III: 'II' },
  },
  cinsKategori: {
    Otomobil: 'M1', Minibüs: 'M2', Otobüs: 'M3', Kamyonet: 'N1', Kamyon: '', Çekici: 'N3', 'Çekici + yarı römork': 'N3', 'Römorklu araç': '',
    Motosiklet: 'L', 'Motorlu bisiklet': 'L', Bisiklet: 'yok', 'Elektrikli kişisel ulaşım aracı': 'yok', Traktör: 'T', 'Tarım aracı/makinesi': 'T',
  },
  seriTablosu: [{ tescilBaslangic: '', seri: '02', atif: 'UN R46 (02 serisi) — AİTM Yönetmeliği kapsamında' }],
  pencere: 3, bakisMin: 0.68, thetaOn: 90, thetaOmuz: 135, aSutunuSinir: 6, epsilon: 0.05,
  etiketler: {
    G1: 'Görülebilir durumda (R46 asgari ayna alanı / doğrudan görüş)',
    G2: 'Kısmen görülebilir durumda',
    G3: 'R46 asgari görüş alanı dışında — kör alan olasılığı (ölçüm/keşif gerekli)',
    G4: 'Ayna eksikliği / ayarsızlığı nedeniyle sağlanamayan görüş — kör alan olasılığı (ölçüm/keşif gerekli)',
    G0: 'Belirlenemedi (veri eksik)',
    GX: 'R46 kapsamı dışında (araç kategorisi)',
  },
  oneriEslemesi: {
    G1: { derece: 'Bağ yok', sinif: 'AYN-38', incelemeKod: 'İNC-AYN-15', somutKodlar: ['ST-AYN-19', 'ST-AYN-20', 'ST-AYN-21', 'ST-AYN-24', 'ST-AYN-32'] },
    G2: { derece: 'Ortam belirleyici', sinif: 'AYN-39', incelemeKod: 'İNC-AYN-15', somutKodlar: ['ST-AYN-19', 'ST-AYN-20', 'ST-AYN-21', 'ST-AYN-22', 'ST-AYN-32'] },
    G3: { derece: 'Belirlenemedi', sinif: 'AYN-47', incelemeKod: 'İNC-AYN-27', somutKodlar: ['ST-AYN-19', 'ST-AYN-20', 'ST-AYN-21', 'ST-AYN-23', 'ST-AYN-32'] },
    G4: { derece: 'Katkı sağlayıcı', sinif: 'AYN-47', incelemeKod: 'İNC-AYN-15', somutKodlar: ['ST-AYN-12', 'ST-AYN-19', 'ST-AYN-20', 'ST-AYN-23', 'ST-AYN-32'] },
    G0: { derece: '', sinif: '', incelemeKod: '', somutKodlar: [] },
    GX: { derece: '', sinif: '', incelemeKod: '', somutKodlar: [] },
  },
  metinler: {
    baslik: 'AYNA VE DOĞRUDAN GÖRÜŞ ANALİZİ',
    yontem: 'Sürücü görüş alanı, Karayolları Trafik Yönetmeliği m.3 uyarınca sürücünün ön cam, ön yan camlar ve dış aynalar aracılığıyla yolu, trafiği ve çevresini doğrudan veya dolaylı olarak görebildiği alandır. Dolaylı görüş, {atif} ayna sınıflarının asgari görüş alanlarıyla incelenmiştir. Bu alanlar yer düzleminde, sürücü göz noktalarına (koltuk R noktasının 635 mm üstü) göre tanımlıdır ve mevzuata uygun, doğru ayarlı bir aynanın en az göstermesi gereken alanı ifade eder; gerçek aynanın görüş alanı daha geniş olabilir. Hedefin konumu ve bağıl hızı sabit kabul edilerek manevra başlangıcından önceki kontrol aralığında hedefin bu alanlarda bulunduğu süreler hesaplanmıştır.',
    degerlendirme: '{arac} ({kategori}) sürücüsünün {manevra} manevrasına başladığı anda {hedef}, sürücü göz noktasına göre {x0} m {konumX} ve {y0} m {konumY} konumdadır. Manevradan önceki {P} s\'lik kontrol aralığında hedef; {siniflar} toplam {gorunurSure} s görülebilir durumda bulunmuş, {disindaSure} s süreyle R46 asgari görüş alanı ve ön doğrudan görüş sektörü dışında kalmıştır. {etiketCumlesi}',
    cumleler: {
      G1: 'Hedef kontrol aralığının tamamında, mevzuata uygun ve doğru ayarlı aynaların asgari görüş alanında veya sürücünün ön doğrudan görüş sektöründe bulunmaktadır.',
      G2: 'Hedef kontrol aralığının yalnız bir bölümünde aynaların asgari görüş alanında veya ön doğrudan görüş sektöründe bulunmaktadır.',
      G3: 'Hedef kontrol aralığında UN R46 asgari görüş alanlarının dışında kalmaktadır; kör alan olasılığı bulunmakla birlikte aracın gerçek ayna görüş alanı ölçülmediğinden hedefin görülüp görülemeyeceği ancak ölçüm / keşif ile belirlenebilir.',
      G4: 'Mevzuata uygun ve doğru ayarlı aynalar bulunsaydı hedef asgari görüş alanında bulunacaktı; mevcut ayna eksikliği / ayarsızlığı nedeniyle bu alan sağlanamamıştır. Kör alan olasılığı ölçüm / keşif ile doğrulanmalıdır.',
      G0: 'Konum, bağıl hız veya araç bilgileri eksik olduğundan görülebilirlik belirlenememiştir.',
      GX: 'Araç kategorisi UN R46 kapsamı dışında olduğundan ayna görüş alanı bu yöntemle değerlendirilmemiştir.',
    },
    bayraklar: {
      gozcu: 'KTY m.137/B uyarınca kamyon, otobüs, çekici veya römorklu aracın geri manevrası ya da duraklanan / parkedilen yerden çıkışı sürücünün görüşüne açık alanda emniyetle sağlanamıyorsa gözcü bulundurulması gerekir.',
      omuz: 'Hedef kontrol aralığında {sure} s süreyle omuz kontrolü (baş çevirme) gerektiren bölgededir; KTY m.137/A-3 sürücünün aynalardan ve gerekli hallerde başını çevirerek trafik durumunu kontrol etmesini öngörür.',
      disbukey: 'Dışbükey (geniş açılı / yakın alan) aynalarda nesneler olduğundan uzak algılanabilir; mesafe ve hız tahmini bu analizin konusu değildir.',
      bsis: 'Kör nokta bilgi sistemi (UN R151) / hareket başlatma bilgi sistemi (UN R159) kaydı: {sure}.',
      aSutunu: 'Hedef kontrol aralığında {sure} s süreyle ölçülen A sütunu engel açısı içinde kalmaktadır (UN R125: A sütunu engel açısı en çok 6°).',
      tepki: 'Hedef kontrol aralığında ilk kez görülebilir olduğu an manevra başlangıcından {ilk} s öncedir; kabul edilen tepki süresi {tepki} s\'dir (bilgi amaçlı, kaçınma değerlendirmesi değildir).',
      pencereAlti: 'Yolcu tarafı yan cam alt kenarı üzerinden görüş çizgisi yere {dg} m yanal mesafede değmektedir; hedefin bulunduğu yanal mesafede doğrudan görülebilmesi için en az {hgerek} m yükseklik gerekir (hedef yüksekliği {hh} m).',
    },
    dipnot: 'Bir nesnenin aynada teorik olarak görülebilir olması, sürücünün onu fiilen algıladığını göstermez; aynanın doğru ayarlı olması sürücünün aynaya baktığının kanıtı değildir. Bu bölüm teknik görülebilirlik tespitidir; kusur değerlendirmesi içermez.',
    dogrulanmadiNotu: 'Kategori × ayna sınıfı tablosu UN R46 resmî metniyle henüz doğrulanmamıştır (Ayarlar › Katsayılar).',
  },
  atiflar: [
    { kod: 'KTK m.46', metin: 'Şerit değiştirmeden önce gireceği şeritte sürülen araçların emniyetle geçişini beklemek.' },
    { kod: 'KTK m.67', metin: 'Manevralarda karayolunu kullananlar için tehlike yaratmamak; geriye gitme yönetmelikteki şartlarla.' },
    { kod: 'KTY m.102/a-5', metin: 'Sağa dönüşte karşıya geçen yayalara ve bisiklet yolundaki bisikletlilere geçiş hakkı vermek.' },
    { kod: 'KTY m.103/b-4', metin: 'Geçilen araç, geriyi görme aynasından görülünceye kadar geçiş şeridinde ilerlemek.' },
    { kod: 'KTY m.137/A-3', metin: 'İşaret verilmeden önce, iç ve dış aynalardan ve gerekli hallerde sürücünün başını çevirip bakması suretiyle ön, arka ve yanlarda trafik durumu kontrol edilir.' },
    { kod: 'KTY m.137/B', metin: 'Ağır vasıtanın geri manevrası ve park yerinden çıkışında görüş alanı dışında kalan yerler varsa gözcü bulundurmak.' },
  ],
}

/** Kayıtlı (eksik olabilir) ayarı varsayılanla tamamlar. */
export function aynaAyarBirlestir(p: Partial<AynaAyar> | undefined): AynaAyar {
  const v = AYNA_VARSAYILAN
  if (!p) return v
  return {
    ...v, ...p,
    alanlar: { ...v.alanlar, ...(p.alanlar ?? {}), siniflar: p.alanlar?.siniflar ?? v.alanlar.siniflar },
    kategoriTablosu: { ...v.kategoriTablosu, ...(p.kategoriTablosu ?? {}), hucreler: p.kategoriTablosu?.hucreler ?? v.kategoriTablosu.hucreler, ikame: p.kategoriTablosu?.ikame ?? v.kategoriTablosu.ikame },
    cinsKategori: { ...v.cinsKategori, ...(p.cinsKategori ?? {}) },
    seriTablosu: p.seriTablosu?.length ? p.seriTablosu : v.seriTablosu,
    etiketler: { ...v.etiketler, ...(p.etiketler ?? {}) },
    oneriEslemesi: { ...v.oneriEslemesi, ...(p.oneriEslemesi ?? {}) },
    metinler: { ...v.metinler, ...(p.metinler ?? {}), cumleler: { ...v.metinler.cumleler, ...(p.metinler?.cumleler ?? {}) }, bayraklar: { ...v.metinler.bayraklar, ...(p.metinler?.bayraklar ?? {}) } },
    atiflar: p.atiflar ?? v.atiflar,
  }
}
