import content from '@content/modules/sorumluluk/content.json'

/** KNAT anahtarları: AP7 (çarpan), AQ7 (KD), AO7 (şiddet ağırlıklı oran); TKSR!Y148 çarpan katsayısı. */
export interface SorumlulukAyar { carpanKatsayisi: number; carpanKullan: boolean; kdKullan: boolean; siddetAgirlikli: boolean; /** kurum / kuruluş tespit puanının katsayısı (0: etki etmez) */ tespitKatsayisi: number; /** kuruluş için ayrı katsayı; boşsa kurumunki */ kurulusKatsayisi?: number; /** kurumun bilgi süresi çarpanlarından değiştirilenler (kacinma-mutalaa › KURUM_CARPANLARI) */ bilgiSuresi?: Record<string, number> }
export const SORUMLULUK_VARSAYILAN: SorumlulukAyar = { carpanKatsayisi: (content as { carpan: { katsayi: number } }).carpan.katsayi, carpanKullan: true, kdKullan: true, siddetAgirlikli: true, tespitKatsayisi: 1 }
