/**
 * Ortak tespit / tedbir listesinin biçimi ve kuralları (istemci ve sunucu birlikte kullanır; bkz. _ortakListeCore.ts).
 * Liste karta özeldir: `kart` etken kimliğidir. Metinleri başkaları görebilir; bu yüzden kişisel bilgi alınmaz.
 * Kimin gördüğü yönetici ayarıdır (settings.elleEklenenler): 'ortak' → herkes; 'ozel' → yalnız ekleyen (ve Ayarlar'da yönetici).
 */
export const TURLER = ['tespit', 'tedbir'] as const
export type OrtakTur = (typeof TURLER)[number]
/** m: metin · n: kaç kez seçildi · s: son kullanım (ISO) · benim: isteyen kullanıcının eklediği kayıt (silebilir) · ozel: kaydı yalnız ekleyeni görür */
export interface OrtakOge { m: string; n: number; s: string; benim?: boolean; ozel?: boolean }
/** Yöneticinin gördüğü döküm: aynı metin tek satır; ekleyenlerin adı değil sayısı verilir */
export interface OrtakKayit { kart: string; tur: OrtakTur; m: string; n: number; s: string; kisi: number; ozel: boolean }
export type OrtakListeler = Record<string, Partial<Record<OrtakTur, OrtakOge[]>>>

export const METIN_SINIRI = 300
export const LISTE_SINIRI = 300
export const metinDuzelt = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
/** Aynı kayıt mı? Büyük / küçük harf, boşluk ve sondaki noktalama ayırt edilmez. */
export const metinAnahtari = (m: string) => metinDuzelt(m).toLocaleLowerCase('tr-TR').replace(/[\s.,;:]+$/, '')
/** Çok kullanılan önce; eşitse son kullanılan önce */
export const siralama = (a: OrtakOge, b: OrtakOge) => b.n - a.n || b.s.localeCompare(a.s) || a.m.localeCompare(b.m, 'tr')

const PLAKA = /(^|[^\p{L}\d])(0[1-9]|[1-7]\d|8[01])\s?[A-ZÇĞİÖŞÜ]{1,3}\s?\d{2,5}(?![\p{L}\d])/u
const TELEFON = /(^|\D)(\+?90\s?)?0?\s?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/
/** Biçiminden belli olan kişisel bilgi: T.C. kimlik no, plaka, telefon, e-posta */
export const kisiselBicim = (m: string) => /(^|\D)\d{11}(?!\d)/.test(m) || PLAKA.test(m) || TELEFON.test(m) || /\S@\S+\.\S/.test(m)
