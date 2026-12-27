import content from '@content/modules/sorumluluk/content.json'

/** KNAT anahtarları: AP7 (çarpan), AQ7 (KD), AO7 (şiddet ağırlıklı oran); TKSR!Y148 çarpan katsayısı. */
export interface SorumlulukAyar { carpanKatsayisi: number; carpanKullan: boolean; kdKullan: boolean; siddetAgirlikli: boolean; /** kurum / kuruluş tespit puanının katsayısı (0: etki etmez) */ tespitKatsayisi: number; /** kuruluş için ayrı katsayı; boşsa kurumunki */ kurulusKatsayisi?: number; /** kurumun bilgi süresi çarpanlarından değiştirilenler (kacinma-mutalaa › KURUM_CARPANLARI) */ bilgiSuresi?: Record<string, number>; /** kurumda KD girilmemişse geçerli kusur değeri; 0: Suçun Nevi kurumun puanını değiştirmez (Excel) */ kurumKd: number; /** kuruluş için ayrı; boşsa kurumunki */ kurulusKd?: number }
/** Sürücü kural listelerinde (SRNK) en ağır madde 140, tespitte en ağır kalem 5 × 5 = 25 puandır: bu katsayıyla ikisi eşit ağırlıkta olur */
export const TESPIT_OLCEGI = 140 / 25
/** SRNK listelerindeki varsayılan kusur değeri */
export const KURUM_KD = 1
export const SORUMLULUK_VARSAYILAN: SorumlulukAyar = { carpanKatsayisi: (content as { carpan: { katsayi: number } }).carpan.katsayi, carpanKullan: true, kdKullan: true, siddetAgirlikli: true, tespitKatsayisi: TESPIT_OLCEGI, kurumKd: KURUM_KD }

/** Rapor suretine yazılan kurum / kuruluş değerleri: sonradan değişen ayar eski suretin oranlarını oynatmaz */
export interface KurumHesabi { tespitKatsayisi: number; kurulusKatsayisi?: number; kurumKd: number; kurulusKd?: number }
/** Bu değerler gelmeden önce alınmış suret */
export const ESKI_KURUM_HESABI: KurumHesabi = { tespitKatsayisi: 1, kurumKd: 0 }
export const kurumHesabi = (a: SorumlulukAyar): KurumHesabi => ({ tespitKatsayisi: a.tespitKatsayisi, kurulusKatsayisi: a.kurulusKatsayisi, kurumKd: a.kurumKd, kurulusKd: a.kurulusKd })
export const suretAyari = <S extends { sorumluluk: SorumlulukAyar }>(c: { rapor?: { kurumHesabi?: KurumHesabi } }, s: S): S =>
  (c.rapor?.kurumHesabi ? { ...s, sorumluluk: { ...s.sorumluluk, kurulusKatsayisi: undefined, kurulusKd: undefined, ...c.rapor.kurumHesabi } } : s)
