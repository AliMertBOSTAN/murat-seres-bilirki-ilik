/**
 * Açıklamalar (giriş yazısı) metinleri. Her dosya türü için iki hazır tarafsız metin (kısa / ayrıntılı), uzman görüşü için ayrı
 * iki metin ve Excel'den gelen itiraz metni vardır; bilirkişi hazır olanı seçer ya da kendi metnini yazar (caseData.rapor.aciklama).
 * Yönetici hazır metinleri Ayarlar › Hukuki Metinler'den değiştirir (textOverrides: `aciklama.<tür>.<kisa|ayrintili>`).
 * Hazır metinlerde kanun atfı yoktur (ürün sahibi kararı 19.12.2026): isteyen bilirkişi kendi metnine ekler.
 */
import { LEGAL_TEXTS } from '@/content'
import { formatDateTR, formatTimeTR } from '@/engine/excel-compat'
import type { CaseData, DosyaTuru } from '@/model/case'
import { bicimle } from './yaziBicimi'
import { kurumSatiri, mahkemeSablonuMu, sayfaBasi, soruListesi } from './mahkemeSablonu'

export type AciklamaSecimi = 'kisa' | 'ayrintili' | 'itiraz' | 'ozel'
export type MetinTuru = DosyaTuru | 'uzman'
type HazirSecim = 'kisa' | 'ayrintili'
export const METIN_TURLERI: { id: MetinTuru; ad: string }[] = [
  { id: 'ceza', ad: 'Ceza mahkemeleri' }, { id: 'hukuk', ad: 'Hukuk, idare ve vergi mahkemeleri' }, { id: 'savcilik', ad: 'Cumhuriyet Başsavcılığı' }, { id: 'icra', ad: 'İcra' }, { id: 'uzman', ad: 'Uzman görüşü' },
]
export const ACIKLAMA_SECENEKLERI: { id: AciklamaSecimi; ad: string; aciklama: string }[] = [
  { id: 'kisa', ad: 'Tarafsız — kısa', aciklama: 'Görevlendirme, kapsam ve takdirin kime ait olduğu; üç kısa paragraf.' },
  { id: 'ayrintili', ad: 'Tarafsız — ayrıntılı', aciklama: 'Bunlara ek olarak tarafsızlık ilkesi, yöntem ve sınırlar.' },
  { id: 'itiraz', ad: 'Rapora itiraz metni', aciklama: 'Önceki bilirkişi raporuna itiraz eden taraf metni (Yargıtay 15. HD). Tarafsız raporda kullanılmamalı.' },
  { id: 'ozel', ad: 'Kendi metnim', aciklama: 'Hazır metinlerden ayrı, kendi yazdığınız metin; yalnız bu raporda geçerlidir.' },
]

/** Metinlere eklenebilen, mahkeme seçiminden ve Veri Girişi'nden dolan alanlar. Verisi girilmemiş cümle hiç yazılmaz. */
export const VERI_ALANLARI = [
  { id: 'giris', ad: 'Görevlendirme cümlesi' }, { id: 'nitelik', ad: 'Raporun niteliği (ek, heyet…)' }, { id: 'dayanakKaydi', ad: 'Görevlendirme dayanağı' }, { id: 'olay', ad: 'Olay: tarih, yer, araç sayısı' },
  { id: 'konu', ad: 'İnceleme konusu' }, { id: 'sorular', ad: 'Yöneltilen sorular' }, { id: 'kesif', ad: 'Keşif tarihi' }, { id: 'merci', ad: 'Takdir makamı (“mahkemeye” …)' },
] as const
type Alan = (typeof VERI_ALANLARI)[number]['id']

/** Paragraflar satır sonuyla ayrılır. */
const KAPSAM = 'İnceleme, dosya kapsamında sunulan bilgi, belge ve görseller ile raporda kaynağı gösterilen teknik veriler esas alınarak yapılmıştır. Dosyada bulunmayan veya doğrulanamayan hususlar raporda ayrıca belirtilmiştir.'
const YONTEM = 'Olaya ilişkin maddi bulgular, bunlara dayanan teknik hesaplamalar ve varılan değerlendirmeler denetime elverişli olması için ayrı ayrı gösterilmiştir. Hesaplamalarda kullanılan değerler ve kabuller ilgili bölümlerde yer almaktadır. Yeni bilgi veya belge sunulması hâlinde değerlendirmenin yeniden yapılması gerekebilir.'
const ILKE = 'İnceleme dürüstlük kuralları çerçevesinde bağımsız, tarafsız ve objektif olarak yürütülmüştür.'
const HAZIR: Record<MetinTuru, Record<HazirSecim, string[]>> = {
  ceza: {
    kisa: ['{giris} {nitelik}', '{olay} {konu}', KAPSAM, 'Raporda yalnızca özel veya teknik bilgiyi gerektiren hususlarda görüş bildirilmiştir. Hukuki nitelendirme ve delillerin takdiri {merci} aittir.'],
    ayrintili: ['{giris} Görevlendirmede istenen incelemeler yapılmış, yapılan işlemler ve varılan sonuçlar aşağıda açıklanmıştır.', '{nitelik} {dayanakKaydi}', '{olay} {konu} {sorular} {kesif}', `${ILKE} Raporda çözümü uzmanlığı, özel veya teknik bilgiyi gerektiren hususlar dışında açıklama yapılmamış; hâkim tarafından yapılması gereken hukuki nitelendirme ve değerlendirmelerden kaçınılmıştır.`, KAPSAM, YONTEM, 'Bu rapor teknik bir değerlendirmedir. Suçun unsurları, kusurluluk ve ceza sorumluluğu hakkındaki takdir {merci} aittir.'],
  },
  hukuk: {
    kisa: ['{giris} {nitelik}', '{olay} {konu}', KAPSAM, 'Raporda yalnızca özel veya teknik bilgiyi gerektiren hususlarda görüş bildirilmiştir. Hukuki nitelendirme ve delillerin takdiri {merci} aittir.'],
    ayrintili: ['{giris} Bilirkişinin görevlendirildiği hususlar, inceleme konusu yapılan maddi vakıalar, gerekçe ve varılan sonuçlar aşağıda açıklanmıştır.', '{nitelik} {dayanakKaydi}', '{olay} {konu} {sorular} {kesif}', `${ILKE} Raporda çözümü uzmanlığı, özel veya teknik bilgiyi gerektiren hususlar dışında açıklama yapılmamış; hâkim tarafından yapılması gereken hukuki nitelendirme ve değerlendirmelerden kaçınılmıştır.`, KAPSAM, YONTEM, 'Bu rapor teknik bir değerlendirmedir. Tarafların hukuki sorumluluğu ve uyuşmazlığın çözümü hakkındaki takdir {merci} aittir.'],
  },
  savcilik: {
    kisa: ['{giris} {nitelik}', '{olay} {konu}', KAPSAM, 'Raporda yalnızca özel veya teknik bilgiyi gerektiren hususlarda görüş bildirilmiştir. Hukuki nitelendirme ve delillerin takdiri {merci} aittir.'],
    ayrintili: ['{giris} Görevlendirmede istenen incelemeler yapılmış, yapılan işlemler ve varılan sonuçlar aşağıda açıklanmıştır.', '{nitelik} {dayanakKaydi}', '{olay} {konu} {sorular} {kesif}', `${ILKE} Raporda çözümü uzmanlığı, özel veya teknik bilgiyi gerektiren hususlar dışında açıklama yapılmamış; hukuki nitelendirme ve değerlendirmelerden kaçınılmıştır.`, KAPSAM, YONTEM, 'Bu rapor, soruşturma dosyasının rapor tarihindeki kapsamına dayanan teknik bir değerlendirmedir. Suç şüphesi ve ceza sorumluluğu hakkındaki takdir {merci} aittir.'],
  },
  icra: {
    kisa: ['{giris} {nitelik}', '{olay} {konu}', KAPSAM, 'Raporda yalnızca özel veya teknik bilgiyi gerektiren hususlarda görüş bildirilmiştir. Hukuki nitelendirme ve takibe ilişkin işlem ve kararlar {merci} aittir.'],
    ayrintili: ['{giris} Bilirkişinin görevlendirildiği hususlar, inceleme konusu yapılan maddi olgular, gerekçe ve varılan sonuçlar aşağıda açıklanmıştır.', '{nitelik} {dayanakKaydi}', '{olay} {konu} {sorular} {kesif}', `${ILKE} Raporda çözümü uzmanlığı, özel veya teknik bilgiyi gerektiren hususlar dışında açıklama yapılmamış; hukuki nitelendirme ve değerlendirmelerden kaçınılmıştır.`, KAPSAM, YONTEM, 'Bu rapor teknik bir değerlendirmedir. Alacaklı ve borçlunun hak ve yükümlülükleri ile takibe ilişkin takdir {merci} aittir.'],
  },
  uzman: {
    kisa: ['{giris} {nitelik}', '{olay} {konu}', KAPSAM, 'Görüş, teknik bilgiyi gerektiren hususlarla sınırlıdır. Hukuki nitelendirme ve delillerin takdiri yargı merciine aittir.'],
    ayrintili: ['{giris} İnceleme konusu yapılan maddi olgular, kullanılan yöntem ve varılan teknik sonuçlar aşağıda açıklanmıştır.', '{nitelik} {dayanakKaydi}', '{olay} {konu} {sorular} {kesif}', 'Bu görüş, yargı merciince görevlendirilen bilirkişinin raporu değildir.', KAPSAM, YONTEM, 'Görüş, talepte bulunan tarafın iddia veya savunmasından bağımsız olarak teknik verilere dayandırılmıştır. Hukuki nitelendirme ve delillerin takdiri yargı merciine aittir.'],
  },
}

const uzmanMi = (c: CaseData) => /UZMAN/.test(String(c.dosya.raporTuru ?? ''))
export const metinTuru = (c: CaseData): MetinTuru => (uzmanMi(c) ? 'uzman' : c.dosya.dosyaTuru ?? 'ceza')
/** "İZMİR 1. AĞIR CEZA MAHKEMESİ" → "İzmir 1. Ağır Ceza Mahkemesi" */
const adYazimi = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('tr-TR')).replace(/ Ve /g, ' ve ')

const yaz = (v: unknown) => String(v ?? '').trim()
const noktali = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`)
/** Doldurulmamış tarih kalıbı ("../../....") boş sayılır */
const tarih = (v: unknown) => { const s = yaz(v); return /\d/.test(s) ? formatDateTR(s) || s : '' }
const gercekTarih = (v: unknown) => { const s = tarih(v); return /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(s) ? s : '' }

function olayCumlesi(c: CaseData): string {
  const gun = gercekTarih(c.kazaYeri.tarih), saat = formatTimeTR(c.kazaYeri.saat)
  const yer = [yaz(c.dosya.il) && `${yaz(c.dosya.il)} ili`, yaz(c.dosya.ilce) && `${yaz(c.dosya.ilce)} ilçesi`, yaz(c.dosya.mahalle) && adYazimi(yaz(c.dosya.mahalle))].filter(Boolean).join(', ')
  if (!gun && !yer) return ''
  const arac = c.araclar.filter((a) => Object.values(a).some((v) => yaz(v) !== '')).length
  return `İncelemeye konu olay, ${[gun && `${gun} tarihinde${saat ? ` saat ${saat} sıralarında` : ''}`, yer && `${yer} sınırlarında`].filter(Boolean).join(' ')} meydana gelen${arac ? ` ve ${arac === 1 ? 'bir' : arac} aracın karıştığı` : ''} trafik kazasıdır.`
}

function yerTutucular(c: CaseData): Record<Alan, string> {
  const tur = c.dosya.dosyaTuru ?? 'ceza'
  const no = /: (.*\d.*)$/.exec(sayfaBasi(c))?.[1]
  const dosya = { ceza: 'esas sayılı dava dosyası', hukuk: 'esas sayılı dava dosyası', savcilik: 'sayılı soruşturma dosyası', icra: 'sayılı icra dosyası' }[tur]
  const kapsam = `${no ? `${no} ${dosya}` : 'dosya'} kapsamında`
  const kurum = c.dosya.mahkemeAdi ? adYazimi(kurumSatiri(c)) : 'görevlendiren merci'
  const merci = { ceza: 'mahkemeye', hukuk: 'mahkemeye', savcilik: 'Cumhuriyet Başsavcılığına', icra: 'icra merciine' }[tur]
  const gorevTarihi = gercekTarih(c.taraflar.slot9)
  const giris = uzmanMi(c) ? `Bu uzman görüşü, ${c.dosya.mahkemeAdi ? `${kurum} nezdindeki ` : ''}${kapsam.replace(/ kapsamında$/, '')} hakkında, talep üzerine düzenlenmiştir.`
    : /KOLLUK/.test(String(c.dosya.raporTuru ?? '')) ? `Bu rapor, ${kapsam} kolluk biriminin istemi üzerine düzenlenmiştir.`
      : `Bu rapor, ${kurum} tarafından ${gorevTarihi ? `${gorevTarihi} tarihinde ` : ''}${kapsam} yapılan görevlendirme üzerine düzenlenmiştir.`
  const g = c.gorevlendirme
  const inceleme = yaz(g.incelemeTuru)
  const soruSayisi = soruListesi(c).length
  const kesifTarihi = gercekTarih(c.taraflar.slot11)
  return {
    giris, merci, olay: olayCumlesi(c),
    nitelik: /^(Bilirkişi Heyeti|Ek|Tamamlayıcı) Rapor/.test(inceleme) ? `Rapor, ${inceleme.toLocaleLowerCase('tr-TR')} niteliğindedir.` : '',
    dayanakKaydi: yaz(g.dayanak) && yaz(g.dayanak) !== 'Tespit edilemedi' ? `${uzmanMi(c) ? 'Talebin' : 'Görevlendirmenin'} dayanağı: ${yaz(g.dayanak)}.` : '',
    konu: yaz(g.konu) ? noktali(`İnceleme konusu: ${yaz(g.konu).replace(/\s+/g, ' ')}`) : '',
    sorular: soruSayisi ? `Cevaplanması istenen ${soruSayisi === 1 ? 'soru' : `${soruSayisi} soru`} raporda ayrıca gösterilmiştir.` : '',
    kesif: kesifTarihi ? `${kesifTarihi} tarihinde keşif yapılmıştır.` : '',
  }
}
export const hazirAnahtar = (tur: MetinTuru, s: HazirSecim) => `aciklama.${tur}.${s}`
/** Hazır metin, yer tutucularla (Ayarlar'daki düzenleme bu biçimde yapılır) */
export const hazirHam = (tur: MetinTuru, s: HazirSecim, ov: Record<string, string> = {}): string => ov[hazirAnahtar(tur, s)] ?? HAZIR[tur][s].join('\n')

const bol = (t: string) => t.split(/\n+/).map((p) => p.trim()).filter(Boolean)

/** Excel'in itiraz metni (Tanım!B81:D94): rapor türüne göre varyant */
export function legalVariant(raporTuru: string | undefined): number {
  const rt = String(raporTuru ?? '')
  return /UZMAN/i.test(rt) ? 0 : /İTİRAZ/i.test(rt) ? 1 : 2
}
export function legalParagraphs(variant: number, overrides: Record<string, string>): string[] {
  const lt = LEGAL_TEXTS as { blocks: { paragraphs: string[] }[] }
  return lt.blocks[variant === 0 ? 1 : 0].paragraphs.map((p, i) => overrides[`legal.${variant}.${i}`] ?? p)
}

/** Geçerli seçim. Seçim yapılmamışsa: mahkeme şablonunda kısa tarafsız metin, bağımsız düzende (eski dosyalar) eskiden olduğu gibi itiraz metni. */
export const aciklamaSecimi = (c: CaseData): AciklamaSecimi => c.rapor?.aciklama?.secim ?? (mahkemeSablonuMu(c) ? 'kisa' : 'itiraz')

/** Hazır metnin düzenlenmiş hâlinin anahtarı: mahkeme türü değişince o türün metni gelir, geri dönünce düzenleme korunur */
export const duzenAnahtari = (c: CaseData, secim: AciklamaSecimi) => `${metinTuru(c)}-${secim}`
export const duzenlendiMi = (c: CaseData, secim: AciklamaSecimi) => secim !== 'ozel' && c.rapor?.aciklama?.duzen?.[duzenAnahtari(c, secim)] !== undefined
/** Bilirkişinin bu seçim için yazdığı metin (yoksa undefined) */
const yazilan = (c: CaseData, secim: AciklamaSecimi) => (secim === 'ozel' ? c.rapor?.aciklama?.metin ?? '' : c.rapor?.aciklama?.duzen?.[duzenAnahtari(c, secim)])

const doldur = (c: CaseData, ham: string) => { const y = yerTutucular(c); return ham.replace(/\{(\w+)\}/g, (t, k: string) => (k in y ? y[k as Alan] : t)) }
/** Alanın dosyadaki karşılığı (boşsa verisi girilmemiş) */
export const alanDegeri = (c: CaseData, id: Alan) => yerTutucular(c)[id]

/** Düzenleme kutusunda görünen metin: alanlar cümleye çevrilmiş olarak */
export const duzenlenecekMetin = (c: CaseData, ov: Record<string, string>, secim: AciklamaSecimi): string => {
  const y = yazilan(c, secim)
  return y !== undefined ? doldur(c, y) : aciklamaParagraflari(c, ov, secim).join('\n\n')
}
/** Kutudan kayda: dosyadan gelen ve değiştirilmemiş cümleler alan olarak saklanır; veriler değişince metinde de güncellenir */
export function kayitMetni(c: CaseData, v: string): string {
  const degerler = Object.entries(yerTutucular(c)).filter(([, d]) => d).sort((a, b) => b[1].length - a[1].length)
  return degerler.reduce((t, [k, d]) => t.split(d).join(`{${k}}`), v)
}

/** Rapora yazılacak açıklama paragrafları (önizleme, PDF, DOCX ve UYAP ortak) */
export function aciklamaParagraflari(c: CaseData, ov: Record<string, string>, secim: AciklamaSecimi = aciklamaSecimi(c)): string[] {
  const y = yazilan(c, secim)
  if (y === undefined && secim === 'itiraz') return legalParagraphs(legalVariant(c.dosya.raporTuru), ov).map((p) => p.trim()).filter(Boolean)
  return bol(doldur(c, y ?? hazirHam(metinTuru(c), secim as HazirSecim, ov)).replace(/ {2,}/g, ' '))
}

/** Rapora yazılacak paragraflar, önizlemede verilen biçimleriyle */
export const bicimliAciklama = (c: CaseData, ov: Record<string, string>): string[] => aciklamaParagraflari(c, ov).map((p, i) => bicimle(c, `aciklama|${i}`, p))

/** Açıklamalar metninin tamamını kaydetmek için dosya yolu ve değer (Açıklamalar sayfasındaki düzenlemeyle aynı yer) */
export const aciklamaKaydi = (c: CaseData, metin: string): { yol: string; metin: string } => {
  const secim = aciklamaSecimi(c)
  return { yol: secim === 'ozel' ? 'rapor.aciklama.metin' : `rapor.aciklama.duzen.${duzenAnahtari(c, secim)}`, metin: kayitMetni(c, metin) }
}
