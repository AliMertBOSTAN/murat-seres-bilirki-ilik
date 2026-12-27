/**
 * Rapor türü → sistem düzeni. Seçilen rapor türü giriş sayfasını, menüyü, açık sayfaları ve çıktının biçimini belirler;
 * kararın tek yeri burasıdır. Yeni bir türün kendi düzeni olacaksa SistemDuzeni'ne eklenir. Tanınmayan her tür 'rapor'dur.
 *  - 'rapor': bilirkişi raporu / uzman görüşü (mahkeme şablonu ya da SERESLER düzeni)
 *  - 'tutanak': kolluğun kaza tutanağı; dolduran personeldir, mahkeme / bilirkişi / etken / kusur yoktur; hesap modülleri isteğe bağlıdır (lib/tutanak)
 */
export type SistemDuzeni = 'rapor' | 'tutanak'
/** CaseData'nın yalnız gereken alanları: sunucu işlevi de (netlify/functions/_usersCore) bu dosyayı kullanır, `@/` yolu içermemeli */
interface Dosya { dosya: { raporTuru?: unknown; tutanakNo?: unknown; dosyaNo?: unknown }; rapor?: { tutanak?: boolean } }

/** Dondurulmuş eski kopyada `rapor.tutanak: false` bulunur (veriTablolari › suretIcin): o rapor alındığı düzenle kalır */
export const sistemDuzeni = (c: Dosya): SistemDuzeni =>
  c.rapor?.tutanak !== false && /TUTANA[KĞ]/.test(String(c.dosya?.raporTuru ?? '').toLocaleUpperCase('tr-TR')) ? 'tutanak' : 'rapor'
export const tutanakMi = (c: Dosya): boolean => sistemDuzeni(c) === 'tutanak'

/** Kurum / kuruluş tespiti, kaçınma ve kusur modülleri değerlendirmedir; tutanakta kapalıdır. Öteki hesap modülleri (26.12.2026) isteğe bağlı kullanılır. */
export const tutanakModuluMu = (id: string) => !['kurumlar', 'kuruluslar', 'kacinma-mutalaa', 'sorumluluk'].includes(id)
const KAPALI_MODUL_YOLLARI = /^\/modul\/(kurumlar|kuruluslar|kacinma|sorumluluk|sucun-nevi)(\/|$)/
/** Modül metinlerindeki "Bilirkişi notu / kanaati / değerlendirmesi": tutanağı personel doldurur ("bilirkişi kanaati yerine geçmez" çekincesi durur) */
export const dolduranMetni = (s: string) => s.replace(/(B|b)ilirkişi (?=(notu|kanaati|değerlendirmesi)(?! yerine))/g, (_, b: string) => (b === 'B' ? 'Personel ' : 'personel '))

/** Sistem istatistiği: bütün rollere ve düzenlere açık (rapordan ve tutanaktan bağımsız) */
export const ISTATISTIK_YOLU = '/istatistik'
/** Tutanak düzeninde açık sayfalar; ötekiler (analiz, kaçınma, kusur, sonuç, açıklamalar) Giriş'e yönlenir */
const TUTANAK_YOLLARI = ['/dosya/giris', '/dosya/veri', '/dosya/ekler', '/dosya/kroki', '/rapor/onizleme', '/atama', '/hesabim', '/ayarlar', '/modul', ISTATISTIK_YOLU]
export const tutanakYoluAcik = (yol: string) => !KAPALI_MODUL_YOLLARI.test(yol) && TUTANAK_YOLLARI.some((p) => yol === p || yol.startsWith(`${p}/`))
export const TUTANAK_KAPALI_SAYFA = 'Bu sayfa kaza tutanağında kullanılmaz. Analiz sayfaları için Giriş ve Kapak\'ta rapor türünü değiştirin.'

/** Trafik büro seçenekleri: listedeki {İL} / {İLÇE} seçilen yerle doldurulur; yeri seçilmemiş kalıp gösterilmez */
export function trafikBuroSecenekleri(liste: string[], il?: string, ilce?: string): string[] {
  const buyuk = (s?: string) => String(s ?? '').trim().toLocaleUpperCase('tr-TR')
  return [...new Set(liste.filter((x) => (!x.includes('{İL}') || buyuk(il)) && (!x.includes('{İLÇE}') || buyuk(ilce)))
    .map((x) => x.replaceAll('{İL}', buyuk(il)).replaceAll('{İLÇE}', buyuk(ilce))))]
}
/** Çıktı dosyasının adı: tutanakta tutanak no, raporda dosya no */
export const ciktiAdi = (c: Dosya): string => (tutanakMi(c) ? String(c.dosya.tutanakNo || 'kaza-tutanagi') : String(c.dosya.dosyaNo || 'rapor')).replace(/[^\w.-]+/g, '_')
