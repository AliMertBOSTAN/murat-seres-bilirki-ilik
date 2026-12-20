/**
 * Ayna Görüş Analizi girdileri — Veri Girişi › Araçlar › "Ayna Görüş Analizi" (araclar[i].ayna.<anahtar>).
 * Araç i gözlemcidir (sürücüsü: engine/aracSurucu); her araç için bir hedef analizi yapılır.
 * Veri şablonu (Excel) ve "Etkili olabilir" işareti bu listeyi kullanır. Ağır bağımlılık içermez (etkili.ts bunu içe aktarır).
 */
import { KATEGORILER } from './ayar'

export const AYNA_MODUL_ID = 'ayna'
export const AYNA_KISA = 'Ayna Görüş'
export const AYNA_KART_ID = 'arac-st02.arac-aynalari-ve-dolayli-gorus-sistemleri'
export const KOR_NOKTA_KART_ID = 'yol-elemanlari.kor-nokta-ve-gorus-engelleri'

/** Ayna / sistem durumu seçenekleri → hesapta kullanılan teknik durum */
export const AYNA_DURUMLARI = ['Yok', 'Mevcut — işlevsel, uygun ayarlı', 'Mevcut — kısmen işlevsel / kirli / buğulu', 'Mevcut — ayarı yetersiz / görüş alanı dışına yönelmiş', 'Kırık / çatlak / görüntü bozuk', 'Kaza kaynaklı hasar — olay öncesi işlevsel', 'Belirlenemedi'] as const
export type TeknikDurum = 'yok' | 'uygun' | 'kismen' | 'ayarsiz' | 'islevsiz' | 'belirsiz' | 'girilmedi'
export function teknikDurum(v: unknown): TeknikDurum {
  const s = String(v ?? '').trim()
  if (!s) return 'girilmedi'
  if (s === 'Yok') return 'yok'
  if (s.startsWith('Mevcut — işlevsel') || s.startsWith('Kaza kaynaklı hasar')) return 'uygun'
  if (s.startsWith('Mevcut — kısmen')) return 'kismen'
  if (s.startsWith('Mevcut — ayarı')) return 'ayarsiz'
  if (s.startsWith('Kırık')) return 'islevsiz'
  return 'belirsiz'
}
export const TEKNIK_ETIKET: Record<TeknikDurum, string> = { yok: 'EKSİK', uygun: 'UYGUN', kismen: 'KISMEN', ayarsiz: 'AYARSIZ', islevsiz: 'İŞLEVSİZ', belirsiz: 'BELİRLENEMEDİ (işlevsel kabul)', girilmedi: 'GİRİLMEDİ (işlevsel kabul)' }

export const SISTEM_DURUMLARI = ['Yok', 'Var — çalışıyor', 'Var — çalışmıyor / arızalı', 'Belirlenemedi'] as const
export const CMS_DURUMLARI = ['Yok', 'Var — çalışıyor (Sınıf V / VI yerine)', 'Var — çalışmıyor / arızalı', 'Belirlenemedi'] as const

/** 4.29 kartının manevra sınıfları (AYN-48 … AYN-58) */
export const MANEVRALAR = ['Düz seyir', 'Sağ şerit değişimi', 'Sol şerit değişimi', 'Sağa dönüş', 'Sola dönüş', 'Geri hareket', 'Parktan çıkış', 'Yol kenarından hareket', 'Sollama', 'Sollama sonrası şeride dönüş', 'Diğer'] as const
export const HEDEF_TURLERI = ['Araç', 'Motosiklet', 'Bisikletli', 'Yaya', 'Engel / nesne'] as const
export const VERI_KAYNAKLARI = ['Kamera / görüntü', 'Kroki / ölçekli plan', 'Keşif / ölçüm', 'EDR / araç verisi', 'Tanık / beyan', 'Varsayım'] as const

export type AlanTur = 'sayi' | 'secim' | 'metin'
export interface AynaAlan { key: string; path: string; label: string; tur: AlanTur; birim?: string; secenekler?: readonly string[]; grup: 'geometri' | 'envanter' | 'olay'; ipucu?: string }

const A = (key: string, label: string, tur: AlanTur, grup: AynaAlan['grup'], extra: Partial<AynaAlan> = {}): AynaAlan => ({ key, path: `araclar[].ayna.${key}`, label, tur, grup, ...extra })

export const AYNA_ALANLARI: AynaAlan[] = [
  // Araç ve sürücü geometrisi
  A('kategori', 'UN araç kategorisi', 'secim', 'geometri', { secenekler: KATEGORILER.map((k) => k.ad), ipucu: 'Boşsa 5.1 Araç cinsinden (Ayarlar tablosu); kamyonda kütleye göre seçin' }),
  A('ilkTescil', 'İlk tescil / tip onay tarihi', 'metin', 'geometri', { ipucu: 'GG.AA.YYYY veya YYYY-AA-GG; R46 serisi seçimi için' }),
  A('direksiyon', 'Direksiyon konumu', 'secim', 'geometri', { secenekler: ['Solda', 'Sağda'] }),
  A('genislik', 'Araç genişliği (aynalar hariç)', 'sayi', 'geometri', { birim: 'm' }),
  A('uzunluk', 'Araç / kombinasyon uzunluğu', 'sayi', 'geometri', { birim: 'm' }),
  A('gozYan', 'Göz noktası – sürücü tarafı yan düzlemi', 'sayi', 'geometri', { birim: 'm', ipucu: 'Göz orta noktasının aracın sürücü tarafındaki en dış düzleme yatay uzaklığı' }),
  A('gozOn', 'Göz noktası – aracın en ön noktası', 'sayi', 'geometri', { birim: 'm' }),
  A('gozYukseklik', 'Göz yüksekliği (yerden)', 'sayi', 'geometri', { birim: 'm', ipucu: 'İsteğe bağlı; yan cam alt kenarı hesabı için' }),
  A('pencereAlt', 'Yolcu tarafı yan cam alt kenarı yüksekliği', 'sayi', 'geometri', { birim: 'm' }),
  A('aSutunuYon', 'Ölçülen A sütunu engeli — yön (θ)', 'sayi', 'geometri', { birim: '°', ipucu: '0° = ileri, + sol, − sağ (isteğe bağlı)' }),
  A('aSutunuAci', 'Ölçülen A sütunu engel açısı', 'sayi', 'geometri', { birim: '°' }),
  // Ayna ve görüş sistemleri
  A('s1', 'Sınıf I — iç ayna', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s2Sol', 'Sınıf II — sol ana dış ayna (büyük)', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s2Sag', 'Sınıf II — sağ ana dış ayna (büyük)', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s3Sol', 'Sınıf III — sol ana dış ayna (küçük)', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s3Sag', 'Sınıf III — sağ ana dış ayna (küçük)', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s4Sol', 'Sınıf IV — sol geniş açılı ayna', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s4Sag', 'Sınıf IV — sağ geniş açılı ayna', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s5Sol', 'Sınıf V — sol yakın alan aynası', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s5Sag', 'Sınıf V — sağ yakın alan aynası', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('s6', 'Sınıf VI — ön ayna', 'secim', 'envanter', { secenekler: AYNA_DURUMLARI }),
  A('cms', 'Kamera-monitör sistemi (CMS)', 'secim', 'envanter', { secenekler: CMS_DURUMLARI }),
  A('bsis', 'Kör nokta bilgi sistemi (UN R151)', 'secim', 'envanter', { secenekler: SISTEM_DURUMLARI }),
  A('mois', 'Hareket başlatma bilgi sistemi (UN R159)', 'secim', 'envanter', { secenekler: SISTEM_DURUMLARI }),
  // Olay: hedef ve manevra
  A('hedef', 'Hedef (diğer taraf)', 'metin', 'olay', { ipucu: 'ör. 2. Araç (motosiklet), 1. Yaya' }),
  A('hedefTur', 'Hedef türü', 'secim', 'olay', { secenekler: HEDEF_TURLERI }),
  A('manevra', 'Manevra', 'secim', 'olay', { secenekler: MANEVRALAR }),
  A('x0', 'Hedef konumu t0 — boyuna x (+ ileri)', 'sayi', 'olay', { birim: 'm', ipucu: 'Manevra başlangıcında, sürücü göz noktasına göre; arkada ise negatif' }),
  A('y0', 'Hedef konumu t0 — yanal y (+ sol)', 'sayi', 'olay', { birim: 'm', ipucu: 'Sağda ise negatif' }),
  A('vx', 'Bağıl hız — boyuna (+ hedef öne doğru)', 'sayi', 'olay', { birim: 'km/sa', ipucu: 'Hedef hızı − gözlemci hızı (aynı yönde)' }),
  A('vy', 'Bağıl hız — yanal (+ sola doğru)', 'sayi', 'olay', { birim: 'km/sa' }),
  A('hedefYukseklik', 'Hedefin görülecek en üst noktası', 'sayi', 'olay', { birim: 'm', ipucu: 'ör. bisikletli başı 1,70' }),
  A('pencere', 'Kontrol aralığı (boşsa ayar)', 'sayi', 'olay', { birim: 's' }),
  A('x0Min', 'Konum belirsizliği — x en az', 'sayi', 'olay', { birim: 'm', ipucu: 'İsteğe bağlı; iki uç senaryo hesaplanır' }),
  A('x0Max', 'Konum belirsizliği — x en çok', 'sayi', 'olay', { birim: 'm' }),
  A('y0Min', 'Konum belirsizliği — y en az', 'sayi', 'olay', { birim: 'm' }),
  A('y0Max', 'Konum belirsizliği — y en çok', 'sayi', 'olay', { birim: 'm' }),
  A('vxMin', 'Bağıl hız belirsizliği — en az', 'sayi', 'olay', { birim: 'km/sa' }),
  A('vxMax', 'Bağıl hız belirsizliği — en çok', 'sayi', 'olay', { birim: 'km/sa' }),
  A('veriKaynagi', 'Konum / hız verisinin kaynağı', 'secim', 'olay', { secenekler: VERI_KAYNAKLARI }),
  A('not', 'Bilirkişi notu', 'metin', 'olay'),
]
export const AYNA_ALAN_BY_KEY = new Map(AYNA_ALANLARI.map((a) => [a.key, a]))
export const AYNA_GRUP_BASLIK: Record<AynaAlan['grup'], string> = { geometri: 'Araç ve sürücü geometrisi', envanter: 'Ayna ve dolaylı görüş sistemleri', olay: 'Olay: hedef, manevra ve konum' }

/** Veri şablonu ve "Etkili olabilir" için düz liste (Araçlar bölümü). */
export const AYNA_SABLON_ALANLARI: { path: string; label: string; options: string[] | null; section: 'araclar'; st02FactorId: string }[] =
  AYNA_ALANLARI.map((a) => ({ path: a.path, label: `${AYNA_KISA} · ${a.label}${a.birim ? ` (${a.birim})` : ''}`, options: a.secenekler ? [...a.secenekler] : null, section: 'araclar' as const, st02FactorId: AYNA_KART_ID }))
