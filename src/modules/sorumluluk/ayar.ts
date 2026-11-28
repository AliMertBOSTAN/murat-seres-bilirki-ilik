import content from '@content/modules/sorumluluk/content.json'

/** KNAT anahtarları: AP7 (çarpan), AQ7 (KD), AO7 (şiddet ağırlıklı oran); TKSR!Y148 çarpan katsayısı. */
export interface SorumlulukAyar { carpanKatsayisi: number; carpanKullan: boolean; kdKullan: boolean; siddetAgirlikli: boolean }
export const SORUMLULUK_VARSAYILAN: SorumlulukAyar = { carpanKatsayisi: (content as { carpan: { katsayi: number } }).carpan.katsayi, carpanKullan: true, kdKullan: true, siddetAgirlikli: true }
