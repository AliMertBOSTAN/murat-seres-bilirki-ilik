/**
 * İz Analizi — yönetici ayarları (Ayarlar › Katsayılar › İz Analizi). Kaynakları docs/moduller/iz-analizi-literatur.md §6.
 * "varsayım" notlu değerler literatürde sayısal karşılığı bulunamayan, yöneticinin değiştirebileceği değerlerdir.
 * μ tablosu ve g burada YOK: Görüş – Fren İzi – Hız modülünün ayarından (settings.gfh) okunur (tek kaynak).
 */

export const IZ_MODUL_ID = 'iz-analizi'

export type IzTur =
  | 'savrulma' | 'fren-bilesik' | 'fren-kesintili' | 'abs' | 'carpma-sonrasi' | 'motosiklet-kayma' | 'yaya-firlatma'
  | 'kazima' | 'surtunme' | 'jant' | 'agirlik-transfer' | 'dokuntu' | 'yuk' | 'kan-doku' | 'suruklenme-kisi' | 'esya'

export const IZ_TURLERI: IzTur[] = ['savrulma', 'fren-bilesik', 'fren-kesintili', 'abs', 'carpma-sonrasi', 'motosiklet-kayma', 'yaya-firlatma',
  'kazima', 'surtunme', 'jant', 'agirlik-transfer', 'dokuntu', 'yuk', 'kan-doku', 'suruklenme-kisi', 'esya']
/** Hız hesabı yapılan türler (diğerleri nitel: çarpma noktası / iz kaydı) */
export const HESAPLI_TURLER: IzTur[] = ['savrulma', 'fren-bilesik', 'fren-kesintili', 'abs', 'carpma-sonrasi', 'motosiklet-kayma', 'yaya-firlatma']

export type YayaGrubu = 'yetiskin' | 'cocuk' | 'yuvarlanma'
/** Fırlatma modeli: v [km/sa] = a · S[m]^us; a aralığı grup başına. Katsayısı girilmemiş / aktif olmayan model hesaba girmez. */
export interface FirlatmaModeli { id: string; ad: string; kaynak: string; aktif: boolean; us: number | null; katsayilar: Partial<Record<YayaGrubu, [number, number] | null>>; not?: string }
export interface YayaZemini { id: string; ad: string; mu: number | null; kaynak: string }
export type OneriDurumu = 'hesaplandi' | 'eksik-veri' | 'kosul-saglanmadi' | 'dusuk-guven'

export interface IzAyar {
  /** Doğrulanmamış (taslak) katsayılar: modül sayfasında ve rapor dipnotunda uyarı */
  taslak: boolean
  /** μ belirsizlik bandı (oran; 0,10 = ±%10) — varsayım */
  muBandi: number
  /** Uzunluk ölçüm toleransı: ± max(oran·d, en az) — varsayım */
  uzunlukToleransOrani: number
  uzunlukToleransMin: number
  /** Orta ordinat toleransı (m) — varsayım */
  ordinatTolerans: number
  /** Kritik hız yöntem bandı (Lambourn 1989: ±%10) */
  lambournBandi: number
  /** Önerilen kiriş aralığı (m): Lambourn ~15 m; Amirault ve MacInnis 2009: 20 m */
  kirisMin: number
  kirisMax: number
  /** M/C uyarı eşikleri — varsayım */
  mcMin: number
  mcMax: number
  /** Varsayılan iz genişliği t (m) ve dever (%) — varsayım; iz kaydında değiştirilebilir */
  izGenisligi: number
  dever: number
  /** Çarpma sonrası sürükleme: f ∈ [kMin·μ ; kMax·μ] — varsayım (Erickson ve Hayes 2008 yalnız nitel) */
  carpmaSonrasiK: [number, number]
  /** Motosiklet yatarak kayma sürükleme katsayısı aralıkları (Bartlett 2007 / Peck vd.; ort. ±1 SS) */
  motosiklet: { genel: [number, number]; spor: [number, number] }
  /** Yaya kayma sürtünmesi (Searle ve Searle 1983: asfalt 0,66, çim 0,79) */
  yayaZeminleri: YayaZemini[]
  /** Yaya μ bandı (oran) — varsayım */
  yayaMuBandi: number
  /** Searle yükseklik terimi (S − μ·H); varsayılan kapalı (orijinal makaleden doğrulanmalı) */
  searleYukseklik: boolean
  /** Yayanın kütle merkezi yüksekliği H (m) — varsayım */
  yayaH: number
  /** Wood katsayısında çocuk yaş eşiği (yaş < eşik → çocuk) — varsayım */
  cocukYasi: number
  firlatmaModelleri: FirlatmaModeli[]
  /** Çarpma noktası kanıt güvenilirlik sırası (en güçlüden zayıfa; Fricke 1990'a dayanan uygulama sıralaması) */
  poiSirasi: IzTur[]
  /** Döküntü alanı ile ÇN uzaklığı uyarı eşiği (m) — varsayım */
  dokuntuEsigi: number
  /** Lastik diş derinliği alt sınırları (mm; EGM Yönergesi md. 50/b-2.6) */
  disDerinligi: { dortVeFazla: number; dorttenAz: number }
  /** Öneri → İnceleme Durumu eşlemesi (onay bekler) — varsayım */
  oneriEslemesi: Record<OneriDurumu, string>
  /** İz türü → öneri gösterilecek kartlar (yalnız manifest.hooks içindeki kartlar) */
  hedefKartlar: Record<IzTur, string[]>
  etiketler: { turler: Record<IzTur, string>; kaynakBelgeleri: string[]; olcumYontemleri: string[]; guvenDuzeyleri: string[] }
  metinler: {
    baslik: string; yontem: string; sinirlar: string; taslakUyari: string; oneriSablonu: string
    azamiAlti: string; azamiKapsar: string; azamiUstu: string; asgariNotu: string
  }
  kaynakca: string[]
}

export const IZ_TUR_ADLARI: Record<IzTur, string> = {
  'savrulma': 'Savrulma (yaw) izi', 'fren-bilesik': 'Fren izi — birleşik / çok yüzeyli', 'fren-kesintili': 'Fren izi — kesintili (zıplama)', 'abs': 'ABS izi (gölge iz)',
  'carpma-sonrasi': 'Çarpma sonrası sürüklenme', 'motosiklet-kayma': 'Motosiklet yatarak kayma', 'yaya-firlatma': 'Yaya fırlatma mesafesi',
  'kazima': 'Kazıma / oyuk izi', 'surtunme': 'Sürtünme / çizilme izi', 'jant': 'Jant izi', 'agirlik-transfer': 'Virajda ağırlık transfer izi', 'dokuntu': 'Döküntü / enkaz alanı',
  'yuk': 'Yük izi', 'kan-doku': 'Kan / vücut sıvısı / doku izi', 'suruklenme-kisi': 'Kişinin sürüklenme izi', 'esya': 'Eşya / giysi konumu',
}

/** Varsayılan hedef kartlar (literatür §5.2). Yaya kartları varlık başına; iz / ölü-yaralı kartları dosya düzeyinde. */
export const IZ_HEDEF_KARTLAR: Record<IzTur, string[]> = {
  'savrulma': ['iz.savrulma-izi'], 'fren-bilesik': ['iz.arac-lastik-izleri'], 'fren-kesintili': ['iz.kesik-fren-izi'], 'abs': ['iz.fren-izi-ans-abs-vb-sistemler'],
  'carpma-sonrasi': ['iz.suruklenme-kayma'], 'motosiklet-kayma': ['iz.suruklenme-kayma'],
  'yaya-firlatma': ['yaya.yayanin-carpilma-noktasi', 'yaya.yayanin-kazadaki-izleri', 'yaya.carpmadan-sonra-yayalarin-durumu'],
  'kazima': ['iz.cizme-cizilme-izleri'], 'surtunme': ['iz.cizme-cizilme-izleri'], 'jant': ['iz.jant-izleri'], 'agirlik-transfer': ['iz.virajda-agirlik-transfer-izleri'],
  'dokuntu': ['iz.dokuntu-izleri', 'iz.enkaz-izleri'], 'yuk': ['iz.yuk-izleri', 'iz.kazaya-etken-arac-ve-baska-yuk-izleri'],
  'kan-doku': ['olu-yarali.kan-veya-vucut-sivisi', 'olu-yarali.doku-ve-organ-izleri'], 'suruklenme-kisi': ['olu-yarali.suruklenme-izleri'], 'esya': ['olu-yarali.esya-giysi-izleri-ve-bulunduklari-yerler'],
}
export const IZ_HOOK_KARTLARI = [...new Set(Object.values(IZ_HEDEF_KARTLAR).flat())]

export const IZ_VARSAYILAN: IzAyar = {
  taslak: true,
  muBandi: 0.1, uzunlukToleransOrani: 0.02, uzunlukToleransMin: 0.1, ordinatTolerans: 0.02,
  lambournBandi: 0.1, kirisMin: 15, kirisMax: 20, mcMin: 0.02, mcMax: 0.15,
  izGenisligi: 1.5, dever: 0,
  carpmaSonrasiK: [0.5, 1.0],
  motosiklet: { genel: [0.35, 0.61], spor: [0.29, 0.45] },
  yayaZeminleri: [
    { id: 'asfalt', ad: 'Asfalt / beton', mu: 0.66, kaynak: 'Searle ve Searle 1983 (SAE 831622)' },
    { id: 'cim', ad: 'Çim', mu: 0.79, kaynak: 'Searle ve Searle 1983 (SAE 831622)' },
    { id: 'diger', ad: 'Diğer (toprak, çakıl…)', mu: null, kaynak: 'değer girilmemiş' },
  ],
  yayaMuBandi: 0.1, searleYukseklik: false, yayaH: 1.0, cocukYasi: 15,
  firlatmaModelleri: [
    { id: 'searle', ad: 'Searle (min–max)', kaynak: 'Searle ve Searle 1983, SAE 831622; Searle 1993, SAE 930659', aktif: true, us: null, katsayilar: {}, not: 'Fizik modeli; katsayı tablosu kullanılmaz (yaya zemini μ).' },
    { id: 'wood', ad: 'Wood (C_W·√S)', kaynak: 'Wood; Andraș, Kertesz ve Popescu 2019 (Annals Univ. Petroşani 21:5–14)', aktif: true, us: 0.5, katsayilar: { yetiskin: [7.02, 13.57], cocuk: [7.308, 14.04], yuvarlanma: [9, 16.2] } },
    { id: 'hill', ad: 'Hill / Dettinger (12,89·√S)', kaynak: 'Hill; Dettinger — Andraș vd. 2019 aktarımı', aktif: true, us: 0.5, katsayilar: { yetiskin: [12.89, 12.89] } },
    { id: 'toor', ad: 'Toor ve Araszewski', kaynak: 'SAE 2003-01-0883 — katsayılar makaleden girilmeli', aktif: false, us: null, katsayilar: {} },
    { id: 'appleby', ad: 'Appleby', kaynak: 'künye doğrulanamadı — katsayılar girilmeli', aktif: false, us: null, katsayilar: {} },
  ],
  poiSirasi: ['kazima', 'jant', 'surtunme', 'savrulma', 'fren-bilesik', 'fren-kesintili', 'abs', 'agirlik-transfer', 'dokuntu', 'yuk', 'kan-doku', 'esya', 'suruklenme-kisi', 'carpma-sonrasi', 'motosiklet-kayma', 'yaya-firlatma'],
  dokuntuEsigi: 10,
  disDerinligi: { dortVeFazla: 1.6, dorttenAz: 1.0 },
  oneriEslemesi: { 'hesaplandi': 'Yeterli', 'eksik-veri': 'Yetersiz', 'kosul-saglanmadi': 'Belirsiz', 'dusuk-guven': 'Belirsiz' },
  hedefKartlar: IZ_HEDEF_KARTLAR,
  etiketler: {
    turler: IZ_TUR_ADLARI,
    kaynakBelgeleri: ['Kaza tespit tutanağı', 'Kroki', 'Ek kroki', 'Fotoğraf', 'Keşif', 'Kamera kaydı', 'Bilirkişi ölçümü', 'Tanık beyanı', 'Diğer'],
    olcumYontemleri: ['Şerit metre', 'Tekerlekli metre', 'Total station / lazer', 'Fotogrametri', 'Ölçekli kroki', 'Tahmin'],
    guvenDuzeyleri: ['Yüksek', 'Orta', 'Düşük'],
  },
  metinler: {
    baslik: 'İZ ANALİZİ VE İZLERDEN HIZ DEĞERLENDİRMESİ',
    yontem: 'Kaza yerindeki izler kaynak belgeleriyle (tutanak, kroki, fotoğraf, keşif) birlikte kaydedilmiş; hız hesapları her girdinin en az ve en çok değeriyle yapılarak aralık olarak verilmiştir (aralık aritmetiği). Sürtünme katsayısı μ, Görüş – Fren İzi – Hız modülündeki araç grubu × yol yüzeyi tablosundan alınmıştır.',
    sinirlar: 'Hesaplanan değerler izin başladığı andaki hızı gösterir; frenin devreye girmesinden önceki hız kaybı dâhil değildir, bu nedenle fren izlerinden bulunan hızlar asgari hızdır. Kritik hız formülü yalnız yanal kayma izlerinde ve iz başından ölçülen kirişle geçerlidir; frenleme sırasında hızı fazla tahmin edebilir. Yaya fırlatma modelleri yüksek belirsizlik taşır ve ortalanmamıştır. Bu bölüm teknik değerlendirmedir; hukuki nitelendirme içermez (6754 sayılı Bilirkişilik Kanunu md. 3/2).',
    taslakUyari: 'İz Analizi katsayılarının bir kısmı doğrulanmamıştır (taslak); değerler yönetici tarafından kaynağıyla doğrulanmalıdır.',
    oneriSablonu: '{sahip} — {iz}: {olcu}; kaynak {kaynak}. {aralik} {uyari}',
    azamiAlti: 'Hesaplanan aralığın tamamı kaza yeri azami hızının ({limit} km/sa) altındadır.',
    azamiKapsar: 'Hesaplanan aralık kaza yeri azami hızını ({limit} km/sa) kapsamaktadır.',
    azamiUstu: 'Hesaplanan aralığın tamamı kaza yeri azami hızının ({limit} km/sa) üzerindedir.',
    asgariNotu: 'İzden hesaplanan hız, izin başladığı andaki asgari hızdır.',
  },
  kaynakca: [
    'EGM, Trafik Denetimlerinde ve Trafik Kazalarında Alınacak Önlemlere İlişkin Yönerge (2011; 2018 değişiklikleri), md. 49–51, 55.',
    '6754 sayılı Bilirkişilik Kanunu, md. 3.',
    'Lambourn R.F. (1989), The calculation of motor car speeds from curved tyre marks, J. Forensic Sci. Soc. 29:371–386.',
    'Amirault G., MacInnis D. (2009), Variability of Yaw Calculations from Field Testing, SAE 2009-01-0103.',
    'Wach W. (2013), Uncertainty in Calculations Using Lambourn\'s Critical Speed Procedure, SAE 2013-01-0779.',
    'Brach R.M. (1997), An Analytical Assessment of the Critical Speed Formula, SAE 970957.',
    'Erickson M., Hayes W. (2008), Drag Factor Attenuation for Rotating Vehicles.',
    'Peck L.R., Focha B., Gloekler T.L., Motorcycle Sliding Friction for Accident Investigation (Bartlett vd. 2007 derlemesi).',
    'Searle J.A., Searle A. (1983), The Trajectories of Pedestrians, Motorcycles, Motorcyclists, etc., Following a Road Accident, SAE 831622.',
    'Andraș A., Kertesz I., Popescu F.D. (2019), Comparative study of the throw distance of pedestrians…, Annals Univ. Petroşani Mech. Eng. 21:5–14.',
    'Bhalla K. vd. (2002), Vehicle impact velocity prediction from pedestrian throw distance, IRCOBI.',
    'Fricke L.B. (1990), Traffic Accident Reconstruction, Northwestern University Traffic Institute.',
  ],
}

const cift = (v: unknown, d: [number, number]): [number, number] => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [v[0], v[1]] : d)

/** Kayıtlı (eski / kısmi) ayarı varsayılanlarla tamamlar. */
export function izAyarBirlestir(p: Partial<IzAyar> | null | undefined): IzAyar {
  const d = IZ_VARSAYILAN
  if (!p || typeof p !== 'object') return d
  return {
    ...d, ...p,
    carpmaSonrasiK: cift(p.carpmaSonrasiK, d.carpmaSonrasiK),
    motosiklet: { genel: cift(p.motosiklet?.genel, d.motosiklet.genel), spor: cift(p.motosiklet?.spor, d.motosiklet.spor) },
    yayaZeminleri: Array.isArray(p.yayaZeminleri) ? p.yayaZeminleri : d.yayaZeminleri,
    firlatmaModelleri: Array.isArray(p.firlatmaModelleri) ? p.firlatmaModelleri : d.firlatmaModelleri,
    poiSirasi: Array.isArray(p.poiSirasi) ? [...p.poiSirasi.filter((t) => IZ_TURLERI.includes(t)), ...IZ_TURLERI.filter((t) => !p.poiSirasi!.includes(t))] : d.poiSirasi,
    disDerinligi: { ...d.disDerinligi, ...(p.disDerinligi ?? {}) },
    oneriEslemesi: { ...d.oneriEslemesi, ...(p.oneriEslemesi ?? {}) },
    hedefKartlar: { ...d.hedefKartlar, ...(p.hedefKartlar ?? {}) },
    etiketler: { ...d.etiketler, ...(p.etiketler ?? {}), turler: { ...d.etiketler.turler, ...(p.etiketler?.turler ?? {}) } },
    metinler: { ...d.metinler, ...(p.metinler ?? {}) },
    kaynakca: Array.isArray(p.kaynakca) ? p.kaynakca : d.kaynakca,
  }
}
