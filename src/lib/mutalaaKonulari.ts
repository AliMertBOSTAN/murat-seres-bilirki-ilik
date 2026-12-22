/**
 * Hazır mütalaada her başlığın kendi adı ve giriş cümlesi.
 *  - olarak: seçenekler başlığın değeridir → "Yolun kaplama cinsi “Asfalt” olarak kaydedilmiştir."
 *  - inceleme: seçenekler karışıktır (parça, tür, arıza, belge) → "1. aracın fren sistemi yönünden yapılan incelemede “ABS” kaydedilmiştir."
 * `kayit`: fiziksel bir unsur değil kayıt / belge / ölçüm başlığı; olayın koşulu ya da oluşumuna etkili seçilirse bilirkişi uyarılır.
 * `sonuc`: kazanın oluşumunu değil sonucunun ağırlığını etkileyen koruyucu donanım; aynı durumda bilirkişi uyarılır.
 * Varlığa bağlı kartların adı "Aracın / Sürücünün …" diye başlar; yerine plaka ya da kişinin adı yazılır ("06 ABC 123 plakalı aracın …",
 * "sürücü Ahmet YILMAZ’ın …"), girilmemişse sıra numarası ("1. aracın …").
 * Tabloda olmayan (yöneticinin eklediği) kart kendi başlığıyla yazılır.
 */
export interface Konu { ad: string; bicim: 'olarak' | 'inceleme'; kayit?: boolean; sonuc?: boolean }
const o = (ad: string, kayit = false): Konu => ({ ad, bicim: 'olarak', kayit })
const i = (ad: string, kayit = false): Konu => ({ ad, bicim: 'inceleme', kayit })

export const KONULAR: Record<string, Konu> = {
  'yol-elemanlari.gun-durumu': o('Olay anındaki gün durumu'),
  'yol-elemanlari.hava-durumu': o('Olay anındaki hava durumu'),
  'yol-elemanlari.yolun-sinifi': o('Yolun sınıfı'),
  'yol-elemanlari.yolun-akis-yonu': o('Yolun akış yönü'),
  'yol-elemanlari.yolun-tipi': o('Yolun tipi'),
  'yol-elemanlari.yolun-kaplama-cinsi': o('Yolun kaplama cinsi'),
  'yol-elemanlari.yolun-yuzeyi': o('Yol yüzeyinin durumu'),
  'yol-elemanlari.kazaya-etki-eden-yol-yuzey-hatalari': i('Yol yüzeyinin hata durumu'),
  'yol-elemanlari.kazanin-meydana-geldigi-yerin-konumu': o('Kazanın meydana geldiği yerin konumu'),
  'yol-elemanlari.yolun-cevre-ozelligi': o('Yolun çevre özelliği'),
  'yol-elemanlari.yolun-serit-sayisi': o('Yolun şerit sayısı ve düzeni'),
  'yol-elemanlari.yolun-serit-cizgisi': o('Yolun şerit çizgisi'),
  'yol-elemanlari.yolun-platformu': o('Yolun platformu'),
  'yol-elemanlari.yol-elemanlari': i('Yol elemanlarının durumu'),
  'yol-elemanlari.yolun-yatay-egimi': o('Yolun yatay eğimi'),
  'yol-elemanlari.yolun-dikey-egimi': o('Yolun dikey eğimi'),
  'yol-elemanlari.kaza-yeri-isaretleme': i('Kaza yeri işaretlemesi', true),
  'yol-elemanlari.isikli-ve-sesli-uyarilar': i('Işıklı ve sesli uyarı düzeni'),
  'yol-elemanlari.kor-nokta-ve-gorus-engelleri': o('Olay yerindeki kör nokta ve görüş engeli durumu'),
  'yol-elemanlari.yolda-calisma': o('Yoldaki çalışma durumu'),
  'yol-elemanlari.yolda-calisma-isaretleme': i('Yol çalışmasının işaretlenmesi'),
  'yol-elemanlari.gecitler': o('Olay yerindeki geçit durumu'),
  'yol-elemanlari.yolda-aydinlatma-durumu': o('Yolun aydınlatma durumu'),
  'yol-elemanlari.cevre-ve-diger-ozellikler': i('Çevre ve diğer özelliklerin durumu'),
  'yol-elemanlari.yolun-yapi-ozelligi': o('Yolun yapı özelliği'),
  'yol-elemanlari.karakteristik-yol-yapisi': o('Yolun karakteristik yapısı'),
  'yol-elemanlari.yolun-kesitsel-yapisal-duzeni': o('Yolun kesitsel ve yapısal düzeni'),
  'yol-elemanlari.duz-yol': o('Düz yol kesiminin özelliği'),
  'yol-elemanlari.egimli-yol': o('Eğimli yol kesiminin özelliği'),
  'yol-elemanlari.isikli-kontrollu-yol-alan': i('Işıklı kontrol düzeni'),
  'yol-elemanlari.virajli-yol': o('Viraj kesiminin özelliği'),
  'yol-elemanlari.diger-karakteristik-yol-yapisi': o('Yolun diğer karakteristik yapısı'),
  'yol-elemanlari.hiz-siniri-ve-hiz-rejimi': o('Yolun hız sınırı ve hız rejimi'),
  'yol-elemanlari.trafik-isaret-levhalari': i('Trafik işaret levhalarının durumu'),
  'yol-elemanlari.dur-cizgisi-yol-ver-cizgisi-diger-yatay-isaretlemeler': i('Dur çizgisi, yol ver çizgisi ve diğer yatay işaretlemelerin durumu'),
  'yol-elemanlari.kavsak-yapisi-ve-kavsak-kontrolu': o('Kavşağın yapısı ve kontrol düzeni'),
  'yol-elemanlari.gorus-mesafesi-ve-gorulebilirlik-alani': o('Görüş mesafesi ve görülebilirlik durumu'),
  'yol-elemanlari.drenaj-ve-su-tahliyesi': i('Yolun drenaj ve su tahliye düzeni'),
  'yol-elemanlari.yol-kenari-guvenlik-alani': i('Yol kenarı güvenlik alanının durumu'),
  'yol-elemanlari.gecici-sonradan-degisen-olay-yeri-durumu': o('Olay yerinin korunma ve değişme durumu', true),
  'yol-elemanlari.olay-yeri-olcu-ve-referans-sistemi': i('Olay yeri ölçü ve referans sistemi', true),
  'yol-elemanlari.kaza-mahalli-veri-yeterliligi-ve-rekonstruksiyon-siniri': o('Kaza mahalli veri yeterliliği ve rekonstrüksiyon durumu', true),
  'yol-elemanlari.kaza-mahalli-kapanis-kontrollu-ceklisti': o('Kaza mahalli kapanış kontrolünün sonucu', true),

  'arac-st02.arac-cinsi': o('Aracın cinsi'),
  'arac-st02.motor-gucu': i('Aracın motor gücü'),
  'arac-st02.aracin-marka-renk-tip-bilgileri': i('Aracın marka, renk ve tip bilgisi', true),
  'arac-st02.aracin-kullanim-amaci': o('Aracın kullanım amacı'),
  'arac-st02.aracin-fenni-muayenesi': i('Aracın fennî muayenesi', true),
  'arac-st02.tasit-sahibi': i('Aracın sahiplik durumu', true),
  'arac-st02.aracin-emniyet-kemeri': { ...i('Aracın emniyet kemeri sistemi'), sonuc: true },
  'arac-st02.yolcu-adedi': i('Araçtaki yolcu adedi ve düzeni'),
  'arac-st02.araca-ait-ozel-tertibatlar': i('Aracın özel tertibatı'),
  'arac-st02.aracin-istihap-haddi': i('Aracın istihap haddi ve yüklenme durumu'),
  'arac-st02.gabari-ve-yukleme': i('Aracın gabari ve yükleme durumu'),
  'arac-st02.zorunlu-trafik-sigortasi': i('Aracın zorunlu trafik sigortası', true),
  'arac-st02.kasko-sigortasi': i('Aracın kasko sigortası', true),
  'arac-st02.ihtiyari-mali-sorumluluk-sigortasi': i('Aracın ihtiyari mali sorumluluk sigortası', true),
  'arac-st02.zorunlu-koltuk-ferdi-kaza-sigortasi': i('Aracın zorunlu koltuk ferdi kaza sigortası', true),
  'arac-st02.tasimacilik-ve-yuk-sigortalari': i('Aracın taşımacılık ve yük sigortası ile yük durumu', true),
  'arac-st02.tehlikeli-madde-ve-ozel-yuk-sigortalari': i('Aracın tehlikeli madde ve özel yük sigortası ile yük durumu', true),
  'arac-st02.yesil-kart-sigortasi': i('Aracın Yeşil Kart sigortası', true),
  'arac-st02.sinir-sigortasi': i('Aracın sınır sigortası', true),
  'arac-st02.guvence-hesabi': i('Araca ilişkin Güvence Hesabı kaydı', true),
  'arac-st02.sigorta-hasar-ve-ekspertiz-kayitlari': i('Araca ilişkin sigorta hasar ve ekspertiz kaydı', true),
  'arac-st02.sigorta-onarim-ve-parca-degisim-gecmisi': i('Aracın onarım ve parça değişim geçmişi', true),
  'arac-st02.sigorta-kaynakli-arac-teknik-gecmisi-ve-kronolojik-izleme': i('Aracın sigorta kayıtlarındaki teknik geçmişi', true),
  'arac-st02.sigorta-kayitlarinda-teknik-veri-celiskileri-ve-dogrulama': i('Aracın sigorta kayıtlarındaki teknik veri uyumu', true),
  'arac-st02.sigorta-kayitlarindan-elde-edilen-teknik-bulgularin-ilgili-inceleme-alanlarina-aktarilmasi': i('Aracın sigorta kayıtlarından elde edilen teknik bulguların aktarımı', true),
  'arac-st02.yukun-degeri': i('Araçtaki yükün değeri', true),
  'arac-st02.yukun-cinsi': i('Araçtaki yükün cinsi'),
  'arac-st02.yukun-son-hali': i('Araçtaki yükün son hâli'),
  'arac-st02.aracin-avadanliklari': i('Aracın avadanlık durumu'),
  'arac-st02.aracin-yetki-belgesi': i('Aracın yetki belgesi', true),
  'arac-st02.resm-ve-ticari-arac-bakimi': i('Aracın resmî ve ticari kullanıma ilişkin bakımı'),
  'arac-st02.servis-araclari-rehber-incelemesi': i('Araçtaki rehber görevlendirmesi'),
  'arac-st02.eskortluk-hizmeti-incelemesi': i('Aracın eskortluk hizmeti'),
  'arac-st02.arac-far-ve-sis-aydinlatma-sistemleri': i('Aracın far ve sis aydınlatma sistemi'),
  'arac-st02.arac-park-ve-fren-lambalari': i('Aracın park ve fren lambalarının durumu'),
  'arac-st02.arac-sinyal-lambalari': i('Aracın sinyal lambalarının durumu'),
  'arac-st02.arac-cam-filmleri': i('Aracın cam filmi durumu'),
  'arac-st02.arac-amortisor-ve-makas-arizalari': i('Aracın amortisör ve makas sistemi'),
  'arac-st02.direksiyon-rot-ve-rotil-arizalari': i('Aracın direksiyon, rot ve rotil sistemi'),
  'arac-st02.arac-fren-sistemleri': i('Aracın fren sistemi'),
  'arac-st02.motor-ve-diferansiyel-arizalari': i('Aracın motor ve diferansiyel sistemi'),
  'arac-st02.sanziman-hidrolik-ve-saft-arizalari': i('Aracın şanzıman, hidrolik ve şaft sistemi'),
  'arac-st02.elektrik-ve-elektronik-donanima-bagli-arizalar': i('Aracın elektrik ve elektronik donanımı'),
  'arac-st02.arac-ilk-inceleme-ve-kritik-gosterge-tespitleri': i('Aracın ilk inceleme ve kritik gösterge durumu', true),
  'arac-st02.arac-aynalari-ve-dolayli-gorus-sistemleri': i('Aracın ayna ve dolaylı görüş sistemi'),
  'arac-st02.arac-cam-silecek-ve-cam-yikama-sistemleri': i('Aracın cam silecek ve cam yıkama sistemi'),
  'arac-st02.lastik-ve-jant-incelemesi': i('Aracın lastik ve jant durumu'),
  'arac-st02.arac-camlari-ve-gorus-yuzeyleri-incelemesi': i('Aracın cam ve görüş yüzeylerinin durumu'),
  'arac-st02.korna-ve-sesli-ikaz-sistemi-incelemesi': i('Aracın korna ve sesli ikaz sistemi'),
}

const UNLU = /[aıoueiöüâîû]/g
/** Ad tamlamasının ilgi eki: "kaplama cinsi" → "kaplama cinsinin", "levhalar" → "levhaların", "görülebilirlik" → "görülebilirliğin" */
export function ilgiEki(ad: string): string {
  const son = (ad.toLocaleLowerCase('tr-TR').match(UNLU) ?? ['i']).at(-1)!
  const u = 'aıâ'.includes(son) ? 'ı' : 'ouû'.includes(son) ? 'u' : 'öü'.includes(son) ? 'ü' : 'i'
  if (/[aıoueiöüâîû]$/i.test(ad)) return `${ad}n${u}n`
  return `${/[^\s]{3,}k$/.test(ad) ? `${ad.slice(0, -1)}ğ` : ad}${u}n`
}

/* ── Kişi adı ve plaka (Veri Girişi'nden): "sürücü Ahmet YILMAZ’ın yaşı", "06 ABC 123 plakalı aracın fren sistemi" ── */
const SAYI_OKUNUSU: Record<string, string> = { '0': 'sıfır', '1': 'bir', '2': 'iki', '3': 'üç', '4': 'dört', '5': 'beş', '6': 'altı', '7': 'yedi', '8': 'sekiz', '9': 'dokuz' }
const ONLUK_OKUNUSU: Record<string, string> = { '1': 'on', '2': 'yirmi', '3': 'otuz', '4': 'kırk', '5': 'elli', '6': 'altmış', '7': 'yetmiş', '8': 'seksen', '9': 'doksan' }
/** Son ünlüsü kalın olduğu hâlde ince ek alan adlar ("Kemal’in", "Meral’in") */
const INCE_EK = /(kemal|cemal|celal|bilal|hilal|nihal|zuhal|ikbal|iclal|meral|seval|şevval|resul|şefkat)$/
/** Ekin uyacağı son hece: [son ünlü, ünlüyle mi bitiyor]. Kısaltma ve baş harf harfin adıyla ("Y." → "ye"), sayı okunuşuyla ("3" → "üç") eklenir. */
function sonSes(sozcuk: string): [unlu: string, unluyleBiter: boolean] {
  let s = sozcuk.toLocaleLowerCase('tr-TR')
  if (/^\d+$/.test(s)) {
    const sifir = /0*$/.exec(s)![0].length
    s = sifir === s.length ? 'sıfır' : sifir >= 6 ? 'milyon' : sifir >= 3 ? 'bin' : sifir === 2 ? 'yüz' : sifir === 1 ? ONLUK_OKUNUSU[s.at(-2)!] : SAYI_OKUNUSU[s.at(-1)!]
  } else if (/\d$/.test(s)) s = SAYI_OKUNUSU[s.at(-1)!]
  const unluler = s.match(UNLU)
  // Ünlüsü olmayan (kısaltma) ya da tek harflik sözcük: son harfin adı ("be", "ye"; ünlü harf kendi sesiyle)
  if (!unluler || s.length === 1) { const h = s.at(-1) ?? 'e'; return [/[aıoueiöü]/.test(h) ? h : 'e', true] }
  let u = unluler.at(-1)!
  if (u === 'â') u = /â[lk]$/.test(s) ? 'e' : 'a'
  else if (u === 'î') u = 'i'
  else if (u === 'û') u = 'u'
  if (INCE_EK.test(s)) u = u === 'u' ? 'ü' : 'e'
  return [u, /[aıoueiöüâîû]$/.test(s)]
}
/**
 * Özel ada kesme işaretiyle hâl eki: ilgi ("YILMAZ’ın", "Ayşe’nin", "ÇELİK’in", "A. Y.’nin") ve yönelme ("YILMAZ’a", "Ayşe’ye").
 * Ad yazıldığı gibi kalır; ek küçük harfle, son sözcüğün son ünlüsüne göre eklenir. Sondaki virgül / noktalı virgül atılır.
 */
export function ozelAdEki(ad: string, hal: 'ilgi' | 'yonelme' = 'ilgi'): string {
  const govde = ad.replace(/[\s,;:]+$/, '')
  const [u, biter] = sonSes(/([\p{L}\d]+)[^\p{L}\d]*$/u.exec(govde)?.[1] ?? '')
  const kalin = 'aıou'.includes(u)
  if (hal === 'yonelme') return `${govde}’${biter ? 'y' : ''}${kalin ? 'a' : 'e'}`
  const dar = 'aı'.includes(u) ? 'ı' : 'ou'.includes(u) ? 'u' : 'öü'.includes(u) ? 'ü' : 'i'
  return `${govde}’${biter ? 'n' : ''}${dar}n`
}

/** Metinde kullanılacak kimlik: kişinin adı ya da aracın plakası; `sirali`: aynı ad / plaka başka kayıtta da var, sıra numarası da yazılır */
export interface Kimlik { ad: string; sirali: boolean }
const YER_TUTUCU = /^(bilinmiyor|bilinmeyen|bilinmemekte|belirsiz|belli değil|meçhul|isimsiz|adsız|plakasız|tescilsiz|yok|plaka yok|plakası yok|aranmadı|incelenmedi|tespit edilemedi|tespit edilemeyen|belirlenemedi|belirlenemeyen|kimliği (belirsiz|meçhul|bilinmiyor|tespit edilemedi|belirlenemedi)|n\/?a|x+)$/
const duz = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()
/** Yazılabilir ad / plaka: en az iki harf (plakada harf ya da rakam), yer tutucu ("bilinmiyor", "....", "?") değil */
export function kullanilabilirAd(v: unknown, plaka = false): string {
  const s = duz(v), k = s.toLocaleLowerCase('tr-TR').replace(/[.…\-–—_*]+$/g, '').trim()
  // Tek harfin yinelenmesi ("MMMMMMM", "xxx") doldurulmamış kutudur
  if (!s || /[?…{}“”"]|\.\./.test(s) || YER_TUTUCU.test(k) || /^(\p{L})\1+$/u.test(k.replace(/\s/g, ''))) return ''
  return (plaka ? /[\p{L}\d].*[\p{L}\d]/u : /\p{L}.*\p{L}/u).test(s) ? s : ''
}
const KIMLIK_ALANI: Record<string, [kok: 'araclar' | 'suruculer' | 'yolcular' | 'yayalar', alanlar: string[]]> = {
  arac: ['araclar', ['plaka']], surucu: ['suruculer', ['adi', 'adSoyad']], yolcu: ['yolcular', ['adSoyad', 'adi']], yaya: ['yayalar', ['adSoyad', 'adi']],
}
type Varliklar = Partial<Record<'araclar' | 'suruculer' | 'yolcular' | 'yayalar', Record<string, unknown>[]>> & { aranmadi?: string[] }
/** Kaydın Veri Girişi'ndeki adı / plakası; "Aranmadı" işaretli alan kullanılmaz */
function kimlikMetni(c: Varliklar, varlik: string, sira: number): string {
  const [kok, alanlar] = KIMLIK_ALANI[varlik]
  for (const alan of alanlar) {
    if (c.aranmadi?.includes(`${kok}[${sira}].${alan}`)) continue
    const ad = kullanilabilirAd(c[kok]?.[sira]?.[alan], varlik === 'arac')
    if (ad) return ad
  }
  return ''
}
const esitlik = (s: string, plaka: boolean) => { const k = s.toLocaleLowerCase('tr-TR'); return plaka ? k.replace(/[^\p{L}\d]/gu, '') : k }
/** Kartın varlığının (araç / sürücü / yolcu / yaya) metindeki kimliği; ad ya da plaka girilmemişse undefined (sıra numarası yazılır) */
export function varlikKimligi(c: Varliklar | undefined, varlik: string | null | undefined, sira: number | null): Kimlik | undefined {
  if (!c || !varlik || sira === null || !KIMLIK_ALANI[varlik]) return undefined
  const ad = kimlikMetni(c, varlik, sira)
  if (!ad) return undefined
  const plaka = varlik === 'arac', a = esitlik(ad, plaka)
  const sirali = (c[KIMLIK_ALANI[varlik][0]] ?? []).some((_, i) => i !== sira && esitlik(kimlikMetni(c, varlik, i), plaka) === a)
  return { ad, sirali }
}

type Hal = 'yalin' | 'ilgi' | 'bulunma' | 'yonelme'
const VARLIK: Record<string, { ad: string; basta: RegExp; hal: Record<string, Hal>; ek: Record<Hal, string> }> = {
  arac: { ad: 'araç', basta: /^(aracın|araçtaki|araca)(?=\s)/i, hal: { aracın: 'ilgi', araçtaki: 'bulunma', araca: 'yonelme' }, ek: { yalin: 'araç', ilgi: 'aracın', bulunma: 'araçtaki', yonelme: 'araca' } },
  surucu: { ad: 'sürücü', basta: /^(sürücünün|sürücüye)(?=\s)/i, hal: { sürücünün: 'ilgi', sürücüye: 'yonelme' }, ek: { yalin: 'sürücü', ilgi: 'sürücünün', bulunma: 'sürücüdeki', yonelme: 'sürücüye' } },
  yolcu: { ad: 'yolcu', basta: /^(yolcunun|yolcuya)(?=\s)/i, hal: { yolcunun: 'ilgi', yolcuya: 'yonelme' }, ek: { yalin: 'yolcu', ilgi: 'yolcunun', bulunma: 'yolcudaki', yonelme: 'yolcuya' } },
  yaya: { ad: 'yaya', basta: /^(yayanın|yayaya)(?=\s)/i, hal: { yayanın: 'ilgi', yayaya: 'yonelme' }, ek: { yalin: 'yaya', ilgi: 'yayanın', bulunma: 'yayadaki', yonelme: 'yayaya' } },
}
/**
 * Varlığın cümledeki adı, istenen hâlde:
 *  - ad / plaka yok: "1. sürücünün", "1. aracın", "1. araçtaki", "1. araca", "1. araç"
 *  - plaka: "06 ABC 123 plakalı aracın"; aynı plaka iki kayıtta: "06 ABC 123 plakalı 1. aracın"
 *  - ad: "sürücü Ahmet YILMAZ’ın", "yaya Ayşe KAYA’ya"; aynı ad iki kayıtta: "1. sürücü Ahmet YILMAZ’ın"
 */
export function varlikAdi(varlik: string, sira: number, hal: Hal, kimlik?: Kimlik): string {
  const v = VARLIK[varlik], no = `${sira + 1}. `
  if (!kimlik) return no + v.ek[hal]
  if (varlik === 'arac') return `${kimlik.ad} plakalı ${kimlik.sirali ? no : ''}${v.ek[hal]}`
  const on = `${kimlik.sirali ? no : ''}${v.ad} `
  return on + (hal === 'yalin' ? kimlik.ad : hal === 'bulunma' ? `${kimlik.ad}’${'aıou'.includes(sonSes(/([\p{L}\d]+)[^\p{L}\d]*$/u.exec(kimlik.ad)?.[1] ?? '')[0]) ? 'daki' : 'deki'}` : ozelAdEki(kimlik.ad, hal))
}
/**
 * Cümlede kullanılacak ad: yalın ve ilgi ekli; başındaki "Aracın / Araçtaki / Araca / Sürücünün / Yolcunun / Yayanın / Yayaya" sözcüğü
 * varlığın adıyla (plaka ya da kişi adı; yoksa sıra numarası) yazılır. Cümle ortasında da kullanılabilir.
 * `kimlik` verilmezse (ad / plaka girilmemiş, yer tutucu, "Aranmadı") sıra numarası kullanılır: "1. aracın fren sistemi".
 */
export function konuAdi(ad: string, tirnakli: boolean, varlik: string | null | undefined, sira: number | null, kimlik?: Kimlik): { yalin: string; ilgi: string } {
  const v = varlik && sira !== null ? VARLIK[varlik] : undefined
  if (tirnakli) {
    const on = varlik && sira !== null ? `${v ? varlikAdi(varlik, sira, 'yalin', kimlik) : `${sira + 1}. kayıt`} bakımından ` : ''
    return { yalin: `${on}“${ad}” hususu`, ilgi: `${on}“${ad}” hususunun` }
  }
  const kucuk = ad.charAt(0).toLocaleLowerCase('tr-TR') + ad.slice(1)
  if (!v) return { yalin: kucuk, ilgi: ilgiEki(kucuk) }
  const m = v.basta.exec(ad)
  const yalin = m ? varlikAdi(varlik!, sira!, v.hal[m[1].toLocaleLowerCase('tr-TR')], kimlik) + ad.slice(m[1].length) : `${varlikAdi(varlik!, sira!, 'yalin', kimlik)} bakımından ${kucuk}`
  return { yalin, ilgi: ilgiEki(yalin) }
}
