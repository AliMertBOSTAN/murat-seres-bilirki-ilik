/**
 * Kavşak Analizi — yönetici ayarları (Ayarlar › Katsayılar › Kavşak Analizi). Kaynaklar: docs/moduller/kavsak-literatur.md §2, §6.
 * [K] kaynaklı · [V] varsayım (ayardan değiştirilebilir) · [D] kaynak var, birincil metinden doğrulanmalı.
 */

export type TasarimTasiti = 'binek' | 'tek' | 'kombine'
export type ManevraDurumu = 'B1' | 'B2' | 'B3' | 'C2'
/** Kural motoru adımları (sıra kodda sabittir; etiket ve dayanak metni ayarlanabilir). */
export const KURAL_IDLERI = ['gorevli', 'isik', 'isik-donus', 'levha', 'b1-gecis-ustunlugu', 'b2-rayli', 'b4-bolunmus', 'b5-tali', 'b6-donel', 'b7-mulk', 'b8-donus', 'c1-motorsuz', 'c2-traktor', 'c3-sagdan', 'yaya', 'yaya-uymayan'] as const
export type KuralId = (typeof KURAL_IDLERI)[number]

export interface KavsakAyar {
  /** ITE (2020) sarı/tüm kırmızı hesabı */
  ite: { t: number; a: number; L: number }
  /** Kurulu sarı süre girilmemişse kullanılan değer (s) [V] */
  sariVarsayilan: number
  sariAlt: number
  sariUst: number
  /** Tip II ikilem bölgesi: dur çizgisine seyir süresi aralığı (s) [D] */
  tipII: [number, number]
  /** Sinyal hesabında yaklaşım hızı: kaza yeri azami hızı ya da Kazadan Kaçınma modülündeki "yolun kavşak hızı" (girilmişse) */
  tasarimHizi: 'azami' | 'kavsak'
  /** AASHTO 2018 görüş üçgeni zaman aralıkları t_g (s) */
  tg: Record<ManevraDurumu, Record<TasarimTasiti, number>>
  tgSeritEk: { binek: number; kamyon: number }
  tgEgimEk: { B1: number; B2: number; B3: number; esik: number }
  /** Araç cinsi (5.1) → tasarım taşıtı / motorsuz / traktör grupları */
  aracGrubu: { tek: string[]; kombine: string[]; motorsuz: string[]; traktor: string[] }
  /** "Sağdan gelen" belirlemesinde karşıdan / aynı kol toleransı (°) [V] */
  sagdanTolerans: number
  kurallar: Record<KuralId, { etiket: string; dayanak: string }>
  etiketler: Record<string, string>
  /** Rapor metinleri ({yer tutucu} biçimli) */
  metinler: { baslik: string; hak: string; ekYukumluluk: string; kusurAtfi: string; dipnot: string; bos: string }
  /** S-2: KTK 84/h atfı rapor cümlesinde (varsayılan kapalı) */
  kusurAtfi: boolean
  /** Öneri eşlemesi: sonuç → ST-02 kart kodları */
  oneri: { hakBelirlendi: string; belirsiz: string; gorusYeterli: string; gorusYetersiz: string; isikliKontrol: string }
}

export const KAVSAK_VARSAYILAN: KavsakAyar = {
  ite: { t: 1.0, a: 3.05, L: 6.0 },
  sariVarsayilan: 3.0, sariAlt: 3.0, sariUst: 6.0,
  tipII: [2.5, 5.5],
  tasarimHizi: 'azami',
  tg: {
    B1: { binek: 7.5, tek: 9.5, kombine: 11.5 },
    B2: { binek: 6.5, tek: 8.5, kombine: 10.5 },
    B3: { binek: 6.5, tek: 8.5, kombine: 10.5 },
    C2: { binek: 8.0, tek: 10.0, kombine: 12.0 },
  },
  tgSeritEk: { binek: 0.5, kamyon: 0.7 },
  tgEgimEk: { B1: 0.2, B2: 0.1, B3: 0.2, esik: 3 },
  aracGrubu: {
    tek: ['Minibüs', 'Otobüs', 'Kamyonet', 'Kamyon', 'Servis aracı', 'Toplu taşıma aracı', 'Yük taşıma aracı', 'İtfaiye aracı', 'Ambulans/acil yardım aracı'],
    kombine: ['Çekici', 'Çekici + yarı römork', 'Römorklu araç', 'Tehlikeli madde taşıyan araç'],
    motorsuz: ['Bisiklet'],
    traktor: ['Traktör', 'Tarım aracı/makinesi', 'İş makinesi'],
  },
  sagdanTolerans: 20,
  kurallar: {
    gorevli: { etiket: 'Görevli işareti', dayanak: 'KTK md. 47/1-a; Karayolları Trafik Yönetmeliği md. 96' },
    isik: { etiket: 'Trafik ışığı', dayanak: 'KTK md. 47/1-b; Trafik İşaretleri Hakkında Yönetmelik md. 9' },
    'isik-donus': { etiket: 'Yeşil ışıkta dönüş — karşı akıma yol verme', dayanak: 'Karayolları Trafik Yönetmeliği md. 102/b-7, md. 109/b-8' },
    levha: { etiket: 'Trafik işaret levhası / yer işaretlemesi', dayanak: 'KTK md. 47/1-c' },
    'b1-gecis-ustunlugu': { etiket: 'Geçiş üstünlüğüne sahip araç', dayanak: 'KTK md. 57/1-b-1, md. 71' },
    'b2-rayli': { etiket: 'Raylı taşıt / tramvay', dayanak: 'KTK md. 57/1-b-2, b-3, f; Yönetmelik md. 109/g' },
    'b4-bolunmus': { etiket: 'Bölünmüş yola çıkış', dayanak: 'KTK md. 57/1-b-4' },
    'b5-tali': { etiket: 'Tali yoldan ana yola çıkış', dayanak: 'KTK md. 57/1-b-5' },
    'b6-donel': { etiket: 'Dönel kavşak içindeki araç', dayanak: 'KTK md. 57/1-b-6' },
    'b7-mulk': { etiket: 'İz veya mülkten çıkış', dayanak: 'KTK md. 57/1-b-7' },
    'b8-donus': { etiket: 'Dönüş yapan — doğru geçen', dayanak: 'Karayolları Trafik Yönetmeliği md. 109/b-8, md. 102/b-5' },
    'c1-motorsuz': { etiket: 'Motorsuz araç — motorlu araç', dayanak: 'KTK md. 57/1-c-1' },
    'c2-traktor': { etiket: 'Traktör / iş makinesi — diğer motorlu araç', dayanak: 'Karayolları Trafik Yönetmeliği md. 109/c-2' },
    'c3-sagdan': { etiket: 'Sağdan gelen araç', dayanak: 'KTK md. 57/1-c-2' },
    yaya: { etiket: 'Kurala uygun geçen yaya', dayanak: 'Karayolları Trafik Yönetmeliği md. 109/c-4, d' },
    'yaya-uymayan': { etiket: 'Yaya geçiş kuralına uymayan yaya (yaya kırmızısı / geçit dışı)', dayanak: 'KTK md. 68; Karayolları Trafik Yönetmeliği md. 109/c-4, d' },
  },
  etiketler: {
    belirlenemedi: 'Belirlenemedi',
    durabilirdi: 'İlk görüldüğü anda durabilirdi',
    duramazdi: 'İlk görüldüğü anda duramazdı',
    ucgenYeterli: 'Görüş üçgeni yeterli',
    ucgenYetersiz: 'Görüş üçgeni yetersiz',
    sariYeterli: 'Sarı süre ITE kinematik ölçütünü karşılıyor',
    sariYetersiz: 'Sarı süre ITE kinematik ölçütünün altında',
    kirmiziYeterli: 'Tüm kırmızı süre ITE ölçütünü karşılıyor',
    kirmiziYetersiz: 'Tüm kırmızı süre ITE ölçütünün altında',
    sureYok: 'Kurulu süre bilgisi yok',
    durmaliydi: 'Durabilirdi; sarı bitmeden dur çizgisine ulaşamazdı (durması gerekirdi)',
    gecebilirdi: 'Duramazdı; sarıda girebilirdi',
    secenek: 'Seçenek bölgesi: hem durabilir hem sarıda girebilirdi',
    ikilem: 'Tip I ikilem bölgesi: ne konforlu durabilir ne sarıda girebilirdi',
    kirmizidaGiris: 'Dur çizgisini kırmızıda geçti',
    saridaGiris: 'Dur çizgisini sarıda geçti',
  },
  metinler: {
    baslik: 'KAVŞAK ANALİZİ',
    hak: '{a} ile {b} arasında ilk geçiş hakkı {hak} tarafındadır; {yolVeren} tarafının ilk geçişi sağlama yükümlülüğü bulunmaktadır (dayanak: {dayanak}).',
    ekYukumluluk: '{hak} sürücüsü de KTK md. 57/1-a ve md. 52/1-a gereği kavşağa yaklaşırken yavaşlama ve dikkatli olma yükümlülüğü altındadır.',
    kusurAtfi: 'Bu tespit 2918 sayılı KTK md. 84/h\'de sayılan "kavşaklarda geçiş önceliğine uymama" hâliyle ilgili olabilir; kusur takdiri Sayın Mahkemeye aittir.',
    dipnot: 'Sarı / tüm kırmızı değerlendirmesi ITE (2020) kinematik tasarım ölçütüne göredir; Türk mevzuatında bağlayıcı süre bulunmamaktadır. Görüş üçgeni AASHTO (2018) §9.5 zaman aralıklarıyla; durma mesafeleri Görüş – Fren İzi – Hız modülündendir. Hesaplar bilgi amaçlıdır; kusur nitelendirmesi içermez.',
    bos: 'Bu dosyada kavşak verisi girilmemiştir.',
  },
  kusurAtfi: false,
  oneri: { hakBelirlendi: 'İNC-KVŞ-09', belirsiz: 'İNC-KVŞ-13', gorusYeterli: 'İNC-KVŞ-06', gorusYetersiz: 'İNC-KVŞ-07', isikliKontrol: 'IKY-04' },
}

/** Kayıtlı (eski / kısmi) ayarı varsayılanlarla tamamlar. */
export function mergeKavsakAyar(p: Partial<KavsakAyar> | undefined | null): KavsakAyar {
  const d = KAVSAK_VARSAYILAN
  if (!p) return d
  return {
    ...d, ...p,
    ite: { ...d.ite, ...(p.ite ?? {}) },
    tipII: Array.isArray(p.tipII) && p.tipII.length === 2 ? p.tipII : d.tipII,
    tg: { B1: { ...d.tg.B1, ...(p.tg?.B1 ?? {}) }, B2: { ...d.tg.B2, ...(p.tg?.B2 ?? {}) }, B3: { ...d.tg.B3, ...(p.tg?.B3 ?? {}) }, C2: { ...d.tg.C2, ...(p.tg?.C2 ?? {}) } },
    tgSeritEk: { ...d.tgSeritEk, ...(p.tgSeritEk ?? {}) },
    tgEgimEk: { ...d.tgEgimEk, ...(p.tgEgimEk ?? {}) },
    aracGrubu: { ...d.aracGrubu, ...(p.aracGrubu ?? {}) },
    kurallar: Object.fromEntries(KURAL_IDLERI.map((k) => [k, { ...d.kurallar[k], ...(p.kurallar?.[k] ?? {}) }])) as KavsakAyar['kurallar'],
    etiketler: { ...d.etiketler, ...(p.etiketler ?? {}) },
    metinler: { ...d.metinler, ...(p.metinler ?? {}) },
    oneri: { ...d.oneri, ...(p.oneri ?? {}) },
  }
}
