/**
 * İstatistik ve Risk modülü — yönetici ayarları (Ayarlar › Katsayılar ve Sabitler › İstatistik ve Risk).
 * Her varsayılanın kaynağı yanında yazılıdır; kaynağı olmayanlar "varsayım" olarak işaretlidir
 * (ayrıntı: docs/moduller/istatistik-risk-literatur.md).
 */

export const IR_MODUL_ID = 'istatistik-risk'

export interface ReferansOran {
  /** Yol sınıfı (Veri Girişi 3.1 Yolun sınıfı ile eşleşir); ilk satır genel (eşleşme yoksa kullanılır). */
  yolSinifi: string
  /** Ölümlü-yaralanmalı kaza / 10⁸ taşıt-km */
  oran: number
  /** Ölü / 10⁸ taşıt-km (bilgi) */
  olu: number
  yil: number
  kaynak: string
}

export interface SiklikEsigi { T: number; etiket: string }
export interface RiskBandi { max: number; etiket: string; renk: string }
export interface GunIsigiSatiri { ad: 'Gündüz' | 'Gece' | 'Alacakaranlık'; kaza: number; olu: number }

export interface IstatistikRiskAyar {
  referansOranlar: ReferansOran[]
  /** Sıklık ölçütü: ağ ortalaması F̄ = agOYKaza / agUzunlukKm (ÖY kaza / km·yıl) */
  agUzunlukKm: number
  agOYKaza: number
  /** Şiddet referansı: ağdaki ölümlü kaza sayısı (p = agOlumluKaza / agOYKaza) */
  agOlumluKaza: number
  agKaynak: string
  /** Kaza başına şiddet ağırlıkları (KGM/SweRoad 9:3:1) */
  agirlik: { olumlu: number; yaralanmali: number; maddi: number }
  /** Anlamlılık düzeyi ve normal dağılım sabiti k */
  alfa: number
  k: number
  /** Süreklilik düzeltmesinin işareti: '-' SweRoad / Stokes & Mutabazi; '+' KGM'nin uyguladığı form */
  sureklilikIsareti: '-' | '+'
  /** Şiddet kritik değeri Q_c (uyarlama — varsayım); kapalıysa şiddet ölçütü hesaplanmaz */
  qcKullan: boolean
  /** SweRoad özgün formundaki σ̂ (kesimler arası); null → uyarlama σₓ/√n */
  sigmaQ: number | null
  kesimUzunlukKm: number
  varsayilanYil: number
  ebKullan: boolean
  /** HSM Denk. 10-7: k = k₀ / L(mil) — Türkiye için kalibre değil (varsayım) */
  ebK0: number
  /** Tekrarlanma süresi T (yıl) üst sınırı → etiket (sayfa 2 sıklık ölçeği) */
  siklikEsikleri: SiklikEsigi[]
  siklikSeyrekEtiket: string
  matris: {
    /** T ≤ e[0] → 5, ≤ e[1] → 4, ≤ e[2] → 3, ≤ e[3] → 2, aksi 1 */
    olasilikEsikleri: [number, number, number, number]
    /** kaza sonucu (büyük harf) → şiddet düzeyi 1..5 */
    siddetEslemesi: Record<string, number>
    siddetEtiketleri: [string, string, string, string, string]
    bantlar: RiskBandi[]
  }
  zaman: { ay: number[]; gun: number[]; gunIsigi: GunIsigiSatiri[]; saat: { aralik: string; pay: number }[]; yil: number; kaynak: string }
  gunDurumuEslemesi: Record<string, '' | 'Gündüz' | 'Gece' | 'Alacakaranlık'>
  /** V85 − azami hız bu değeri aşarsa 2.24 kartına öneri (varsayım) */
  hizFarkEsigi: number
  /** v1 (yol-cevre profili) kartlarına önerilen İnceleme Durumu; ETKEN'e eşlenen değer asla önerilmez */
  oneriV1Durum: string
  il: { yil: string; kaynak: string }
  metinler: Record<IrMetinAnahtari, string>
}

export type IrMetinAnahtari =
  | 'baslik' | 'kesim' | 'veri' | 'oran' | 'rqc' | 'rqcHepsi' | 'rqcBazi' | 'rqcHicbiri' | 'poisson' | 'poissonAnlamli' | 'poissonDegil'
  | 'eb' | 'referans' | 'siklik' | 'karaNoktaEvet' | 'karaNoktaHayir' | 'karaNoktaDurum' | 'zaman' | 'gunIsigi' | 'hiz' | 'il' | 'matris' | 'sinirlama'

export const IR_METIN_ETIKETLERI: Record<IrMetinAnahtari, string> = {
  baslik: 'Bölüm başlığı', kesim: 'Kesim ve trafik', veri: 'Kaza verisi', oran: 'Kaza oranı', rqc: 'Kritik değerler (Oran–Kalite–Kontrol)',
  rqcHepsi: 'Sonuç: üç ölçüt de aşılıyor', rqcBazi: 'Sonuç: bazı ölçütler aşılıyor', rqcHicbiri: 'Sonuç: hiçbiri aşılmıyor',
  poisson: 'Poisson olasılığı', poissonAnlamli: 'Poisson: anlamlı', poissonDegil: 'Poisson: anlamlı değil', eb: 'Ampirik Bayes', referans: 'Kaza sayısı yokken (referans beklenti)',
  siklik: 'Tekrarlanma süresi', karaNoktaEvet: 'KGM kaydı: listede', karaNoktaHayir: 'KGM kaydı: listede değil', karaNoktaDurum: 'KGM kara nokta verisi durumu', zaman: 'Ay / gün bağlamı', gunIsigi: 'Gün ışığı bağlamı',
  hiz: 'Hız rejimi', il: 'İl bağlamı', matris: 'Risk matrisi (yalnız bilirkişi açarsa)', sinirlama: 'Sınırlama paragrafı (her zaman)',
}

export const IR_METIN_VARSAYILAN: Record<IrMetinAnahtari, string> = {
  baslik: 'KAZA YERİ İSTATİSTİĞİ VE RİSK DEĞERLENDİRMESİ',
  kesim: 'Kaza yeri kesiminin yıllık ortalama günlük trafiği (YOGT) {yogt} taşıt/gün olarak alınmıştır (kaynak: {yogtKaynagi}).',
  veri: '{donem} döneminde ({Y} yıl) incelenen {L} km\'lik kesimde {nF} ölümlü ve {nI} yaralanmalı kaza{mhMetni} bildirilmiştir (kaynak: {kazaKaynagi}); incelenen kaza bu sayılara {dahilMetni}.',
  oran: 'Bu verilerle kesimin kaza oranı 100 milyon taşıt-km başına {R} ölümlü-yaralanmalı kazadır; bu değer referans ortalamanın ({Rbar}; {refKaynak}) {endeks} katıdır.',
  rqc: 'KGM\'nin Oran–Kalite–Kontrol yönteminin kritik değerleri (k = {k}) oran için {Rc}, sıklık için {Ac} kaza{qcMetni} olup {rqcSonuc}. Bu sonuç istatistiksel bir göstergedir; kesimin resmî niteliği yalnız KGM kaydıyla belirlenir.',
  rqcHepsi: 'üç ölçüt de aşılmaktadır',
  rqcBazi: 'ölçütlerden {say} tanesi aşılmaktadır ({liste})',
  rqcHicbiri: 'ölçütlerin hiçbiri aşılmamaktadır',
  poisson: 'Referans ortalamaya göre bu kesimde aynı dönemde beklenen ölümlü-yaralanmalı kaza sayısı {lambda}\'dır; gözlenen {n} veya daha fazla kazanın rastlantısal olarak ortaya çıkma olasılığı P = {p} olup {poissonSonuc}.',
  poissonAnlamli: 'gözlenen sayı referans ortalamaya göre istatistiksel olarak anlamlı biçimde yüksektir (α = {alfa})',
  poissonDegil: 'fark rastlantısal dalgalanma ile açıklanabilir düzeydedir (α = {alfa})',
  eb: 'Ortalamaya dönüş etkisini gidermek için ampirik Bayes düzeltmesi uygulanmıştır (w = {w}); düzeltilmiş beklenen kaza sayısı {nEB}\'dir. Aşırı yayılım parametresi Türkiye için kalibre edilmemiş bir varsayımdır.',
  referans: 'Kesime ait kaza sayıları girilmediğinden yalnız referans ortalamaya göre beklenen değer hesaplanmıştır: {L} km\'lik kesimde yılda {lambdaY} ölümlü-yaralanmalı kaza beklenir. Oran ve kritik değer ölçütleri için veri yoktur.',
  siklik: 'Ölümlü-yaralanmalı bir kazanın bu kesimdeki ortalama tekrarlanma süresi {T} ({siklikEtiketi}) olarak hesaplanmıştır (dayanak: {siklikKaynak}).',
  karaNoktaEvet: 'Kesimin KGM kara nokta listesinde yer aldığı {belge} ile tespit edilmiştir.',
  karaNoktaHayir: 'Kesimin KGM kara nokta listesinde yer almadığı {belge} ile bildirilmiştir.',
  karaNoktaDurum: 'Kaza yeri kesiminin KGM kara nokta listesinde yer alıp almadığına ilişkin veri talebi ({belge}): {aciklama}',
  zaman: 'Kaza {ay} ayında, {gun} günü meydana gelmiştir. KGM ağında {zamanYil} yılında ölümlü-yaralanmalı kazaların %{ayPay}\'i bu ayda, %{gunPay}\'i bu günde gerçekleşmiştir (ay endeksi {ayEndeks}, gün endeksi {gunEndeks}; 1,00 = eşit dağılım).',
  gunIsigi: 'Kaza {gunIsigi} koşullarında meydana gelmiştir; KGM ağında ölümlü-yaralanmalı kazaların %{giPay}\'i bu koşulda gerçekleşmiş, kaza başına ölü sayısı {giOluOran} olmuştur (gündüz {gunduzOluOran}).',
  hiz: 'KGM trafik sayımında kesimdeki %85\'lik hız {v85} km/s, kaza yerindeki azami hız {azami} km/s\'dir (fark {fark} km/s).',
  il: '{il} ilinde 100 000 kişiye düşen ölümlü-yaralanmalı kaza sayısı {ilDeger} olup Türkiye ortalamasının ({trDeger}) {ilEndeks} katıdır ({ilKaynak}).',
  matris: 'Olasılık × şiddet risk matrisinde olasılık düzeyi {olasilik}, şiddet düzeyi {siddet} olup risk puanı {puan} ({bant}) bulunmuştur. Risk matrisi sıralı ölçekli bir özet araçtır; sayısal değerlerin yerine geçmez.',
  sinirlama: 'Sınırlama: Yukarıdaki değerler kaza yeri kesiminin genel kaza örüntüsüne ilişkin istatistiksel bağlam bilgisidir; tek başına incelenen kazanın oluşumu, nedeni veya tarafların kusuru hakkında bir sonuç doğurmaz. Kusur değerlendirmesi olay yerine özgü delillere dayanılarak ilgili bölümlerde yapılmıştır.',
}

const KGM25 = 'KGM 2025 Trafik Kazalarına Ait Özet Bilgiler'

export const IR_VARSAYILAN: IstatistikRiskAyar = {
  referansOranlar: [{ yolSinifi: 'Tümü (KGM ağı)', oran: 32.39, olu: 1.85, yil: 2025, kaynak: `${KGM25}, Tablo 2.17` }],
  agUzunlukKm: 68517, // KGM Karayolu Ulaşım İstatistikleri 2025 (otoyol 3 796 + devlet 30 789 + il 33 932)
  agOYKaza: 55394, // KGM 2025 Özet, Tablo 2.2
  agOlumluKaza: 2626, // KGM 2025 Özet, Tablo 2.2
  agKaynak: `${KGM25}, Tablo 2.2; KGM Karayolu Ulaşım İstatistikleri 2025`,
  agirlik: { olumlu: 9, yaralanmali: 3, maddi: 1 }, // KGM/SweRoad Black Spot Manual 2001 §2.7.3
  alfa: 0.05, k: 1.645, // KGM uygulaması %5 (SweRoad §2.5.1, §2.10)
  sureklilikIsareti: '-', // SweRoad §2.5.2
  qcKullan: true, sigmaQ: null,
  kesimUzunlukKm: 1, // KGM kesim tanımı (SweRoad §2.2)
  varsayilanYil: 3, // SweRoad §2.11
  ebKullan: false, ebK0: 0.236, // HSM 1. baskı Denk. 10-7 (varsayım: kalibre değil)
  siklikEsikleri: [
    { T: 1 / 365, etiket: 'Günlük' }, { T: 7 / 365, etiket: '1 Haftalık' }, { T: 1 / 12, etiket: '1 Aylık' }, { T: 0.25, etiket: '3 Aylık' },
    { T: 0.5, etiket: '6 Aylık' }, { T: 1, etiket: '1 Yıllık' }, { T: 5, etiket: '5 Yıllık' }, { T: 10, etiket: '10 Yıllık' },
  ],
  siklikSeyrekEtiket: '10 yıldan seyrek',
  matris: {
    olasilikEsikleri: [1 / 12, 1, 5, 10],
    siddetEslemesi: { 'EXS': 5, 'ÖLÜ': 5, 'YARALI': 4, 'HAFİF YARALI': 3, 'TEDBİR AMAÇLI': 2, 'SAĞLAM': 1 },
    siddetEtiketleri: ['Maddi hasar', 'Tedbir amaçlı sevk', 'Hafif yaralanma', 'Yaralanma', 'Ölüm'],
    // sayfa 2 renk ölçeği ile aynı (YerIstatistikPage: ≤5 yeşil, ≤10 mavi, ≤15 amber, >15 kırmızı)
    bantlar: [{ max: 5, etiket: 'Düşük', renk: '#92D050' }, { max: 10, etiket: 'Orta', renk: '#00B0F0' }, { max: 15, etiket: 'Yüksek', renk: '#FFC000' }, { max: 25, etiket: 'Çok yüksek', renk: '#FF0000' }],
  },
  zaman: {
    // KGM 2025 Özet, Tablo 2.6 (Ocak…Aralık) ve 2.7 (Pazartesi…Pazar): ÖY kaza payı %
    ay: [6.91, 5.44, 7.12, 7.50, 8.28, 9.07, 10.68, 11.40, 9.68, 8.45, 8.03, 7.44],
    gun: [15.02, 13.91, 13.09, 13.54, 13.65, 15.24, 15.55],
    // Tablo 2.8: kaza ve ölü sayıları
    gunIsigi: [{ ad: 'Gündüz', kaza: 35915, olu: 1815 }, { ad: 'Gece', kaza: 18057, olu: 1220 }, { ad: 'Alacakaranlık', kaza: 1422, olu: 132 }],
    saat: [], // kaynak yok (KGM/TÜİK özetinde saat dağılımı yayımlanmıyor)
    yil: 2025, kaynak: `${KGM25}, Tablo 2.6–2.8`,
  },
  gunDurumuEslemesi: {
    'Gündüz': 'Gündüz', 'Gün doğumu / alacakaranlık': 'Alacakaranlık', 'Gün batımı / alacakaranlık': 'Alacakaranlık',
    'Gece – yapay aydınlatma mevcut': 'Gece', 'Gece – yapay aydınlatma yok': 'Gece', 'Gece – yapay aydınlatma yetersiz / düzensiz': 'Gece', 'Gün durumu belirlenemedi': '',
  },
  hizFarkEsigi: 10,
  oneriV1Durum: 'Belirsiz', // yol-cevre profili: Belirsiz → İNCELENMELİ
  il: { yil: '2023', kaynak: 'TÜİK 2023 il istatistikleri' },
  metinler: { ...IR_METIN_VARSAYILAN },
}

/** Eksik alanları varsayılandan tamamlar (eski ayar dosyaları). */
export function mergeIrAyar(p: Partial<IstatistikRiskAyar> | undefined): IstatistikRiskAyar {
  const d = IR_VARSAYILAN
  if (!p) return d
  return {
    ...d, ...p,
    referansOranlar: p.referansOranlar?.length ? p.referansOranlar : d.referansOranlar,
    agirlik: { ...d.agirlik, ...(p.agirlik ?? {}) },
    matris: { ...d.matris, ...(p.matris ?? {}), siddetEslemesi: p.matris?.siddetEslemesi ?? d.matris.siddetEslemesi },
    zaman: { ...d.zaman, ...(p.zaman ?? {}) },
    gunDurumuEslemesi: p.gunDurumuEslemesi ?? d.gunDurumuEslemesi,
    il: { ...d.il, ...(p.il ?? {}) },
    metinler: { ...d.metinler, ...(p.metinler ?? {}) },
  }
}

/** α → k (tek yönlü standart normal): seçenekler SweRoad §2.5.1 */
export const ALFA_SECENEKLERI: { alfa: number; k: number; etiket: string }[] = [
  { alfa: 0.10, k: 1.282, etiket: '%10 — k = 1,282 (SweRoad önerisi)' },
  { alfa: 0.05, k: 1.645, etiket: '%5 — k = 1,645 (KGM uygulaması)' },
  { alfa: 0.005, k: 2.576, etiket: '%0,5 — k = 2,576' },
]
