/**
 * Karttaki seçimlerden hazır mütalaa (bilirkişinin düzenleyeceği temel metin).
 *
 * İlkeler — metin mahkemeye gider:
 *  - Her başlığın kendi adı ve cümlesi vardır (lib/mutalaaKonulari). Ayrıntılı metin kartta seçilen her alanı kullanır.
 *  - Yalnız kartta yapılmış seçimler kullanılır; bilgi bankasındaki açıklamalar tespit gibi yazılmaz, hiçbir olgu eklenmez.
 *  - Sonuç cümlesi durumdan (ETKEN DEĞİL …) değil seçilen nedensellik derecesinden kurulur: "Belirlenemedi"nin durumu da ETKEN DEĞİL'dir,
 *    ama "sorun yok" demek değildir.
 *  - Seçimler birbiriyle çelişiyorsa metin üretilmez, çelişki bildirilir.
 *  - Veri eksikse ya da inceleme tamamlanmadıysa "Bağ yok" seçilmiş olsa da kesin olumsuz kanaat yazılmaz.
 *  - Kişi kartlarında "Yok" her zaman kazanın nedeni değildir (kemer sonucu etkiler; geçmiş kayıt bu olayın bulgusu değildir): nedensellik
 *    iddia edilmez, "eksiklik" denerek yükümlülük varsayılmaz, kural farklı söylüyorsa uyarılır.
 *  - Kusur ve hukuki nitelendirme yapılmaz.
 */
import type { FactorDef, FactorEntry, FactorResult } from '@/engine/types'
import type { CaseData, DosyaTuru } from '@/model/case'
import { delilKodlariOku } from './delil'
import { KONULAR, konuAdi } from './mutalaaKonulari'

export type TaslakTuru = 'kisa' | 'ayrintili'
export interface Taslak { metin: string; /** seçimlerde çelişki ya da dikkat edilecek nokta (rapora girmez) */ uyari?: string }
interface Kart { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined; result: FactorResult }

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')
const temiz = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim()
/** Seçenek adının metne uygun hâli: başındaki eski kart numarası ("4.24 …") atılır */
const ad = (s: string) => temiz(s).replace(/^\d+(\.\d+)+\.?\s+/, '')
const tirnak = (s: string) => `“${ad(s).replace(/[“”"]/g, '’').replace(/[.;:,]+$/, '')}”`
const sirala = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ve ${xs.at(-1)}`)
const baslik = (t: string) => { const k = kucuk(temiz(t).replace(/^\d+(\.\d+)*\.?\s*/, '').replace(/[.?:]+$/, '')); return k.charAt(0).toLocaleUpperCase('tr-TR') + k.slice(1) }
const bas = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1)

/** Her hazır mütalaanın son cümlesi; dosya türüne göre (Ayarlar › Hukuki Metinler'den değişir, boş bırakılırsa yazılmaz) */
const TAKDIR_BASI = 'Kesin hukuki nitelendirme ve sorumluluk takdiri Sayın'
export const TAKDIR: Record<DosyaTuru, string> = {
  ceza: `${TAKDIR_BASI} Mahkemenin/Hâkimin takdirindedir.`, hukuk: `${TAKDIR_BASI} Mahkemenin/Hâkimin takdirindedir.`,
  savcilik: `${TAKDIR_BASI} Cumhuriyet Başsavcılığının takdirindedir.`, icra: `${TAKDIR_BASI} İcra Mahkemesinin/Dairesinin takdirindedir.`,
}
export const TAKDIR_TURLERI: { id: DosyaTuru; ad: string }[] = [{ id: 'ceza', ad: 'Ceza mahkemesi' }, { id: 'hukuk', ad: 'Hukuk, idare ve vergi mahkemesi' }, { id: 'savcilik', ad: 'Cumhuriyet Başsavcılığı' }, { id: 'icra', ad: 'İcra' }]
export const takdirAnahtari = (t: DosyaTuru) => `mutalaa.takdir.${t}`
export const takdirCumlesi = (dosya: CaseData['dosya'] | undefined, ov: Record<string, string> = {}): string => {
  const t = dosya?.dosyaTuru && dosya.dosyaTuru in TAKDIR ? dosya.dosyaTuru : 'ceza'
  return temiz(ov[takdirAnahtari(t)] ?? TAKDIR[t])
}

/* ── Seçenek adlarının anlamı (bilgi bankasındaki bütün adlar üzerinde sınandı: tests/unit/mutalaa-taslagi.test.ts) ── */
const eslesir = (re: RegExp) => (s: string) => re.test(kucuk(temiz(s)))
/** Olayın oluşumuyla bağ bulunmadığını söyleyen seçenek */
export const bagYokDer = eslesir(/^(kaza oluşumuna )?(teknik )?(etkisi|etki) (bulunmadı|tespit edilmedi)$|^etkisiz$|^oluşuma etkili değil$|^(teknik bağlantı|\S+ olayla teknik bağlantısı) bulunmadı$/)
/** Olayın oluşumuyla bağ bulunduğunu söyleyen seçenek ("olası etki", "incelendi" gibi ifadeler sayılmaz) */
export const bagVarDer = (s: string) => { const t = kucuk(temiz(s)); return !/olası|sonuç şiddet|değil|edilmedi|bulunmadı/.test(t) && /^etkili$|^teknik etkisi mevcut$|^teknik bağlantı (mevcut|tespit edildi)$|kaza oluşum\S*( bakımından)? etkili$|kaza oluşum\S* (teknik |doğrudan )?etkisi (mevcut|belirlendi)$|kaza oluşum\S* teknik bağlantı tespit edildi$|^(kontrol kaybına|savrulmaya|devrilme eğilimine) katkı$|(kaza|çarpışma|devrilme) mekanizmasıyla (teknik )?bağlantı tespit edildi$/.test(t) }
/** Sonucun ağırlığına etki bildiren seçenek (olayın oluşumundan ayrı tutulur) */
export const siddetVarDer = (s: string) => { const t = kucuk(temiz(s)); return /sonuç şiddet/.test(t) && !/olası|incelen|değerlendirmesinde/.test(t) && /(etkili|etkisi mevcut|bağlantı (mevcut|tespit edildi))$/.test(t) }
/** Durumu ortaya koymayan seçenek: veri yok / yetersiz / çelişkili, belirlenemedi */
export const belirsizDer = eslesir(/^(diğer|belirsiz|aranmadı|incelenmedi|aranmadı \/ incelenmedi)$|veri bulunamadı|^veri yetersiz|veri (eksik|mevcut değil)$|araştırılmadı$|çelişkili veri|çelişki çözülemedi$|^rekonstrüksiyon yapılamaz$|(belirlenem|doğrulanam|saptanam)\S*$|tespit edilemedi$|bilinmiyor$/)
/** İncelemenin sürdüğünü / ek çalışma gerektiğini bildiren seçenek */
export const tamamlanmadiDer = eslesir(/^ek .*gerekli$|doğrulama(sı)? gerekli$|^tercüme gerekli$|aktarılacak$|incelemeye alındı$|incelemesine alındı$|^incelenmeli$|^incelemede$|^dr tarafından inceleme$/)
const aranmadi = eslesir(/^(aranmadı|incelenmedi)/)
const uygulanamaz = eslesir(/uygulanamaz$/)
const digeri = (s: string) => /^diğer\s*:?[\s.…]*$/i.test(temiz(s))
/** Yokluk bildiren sınıf ("Çalışma yok", "Özel tertibat bulunmuyor") */
const yoklukDer = eslesir(/\byok$|bulunmuyor$|bulunmayan$|mevcut değil$|bulunmamaktadır$/)
/** Metne alınabilir seçenek: kontrol sorusu ("… mi?") ya da doldurulmamış noktalı boşluk değil */
const yazilabilir = (s: string) => !/\?$/.test(temiz(s)) && /\p{L}{2}/u.test(s)
/** Sınıf listesine karışmış kullanım notu ("… ayrıca belirlenmelidir.", "… çoklu seçimli kullanılmalıdır.") sınıf değildir */
const kullanimNotu = eslesir(/(malıdır|melidir)\.?$/)
/** Tek başına seçildiğinde konunun olayda bulunmadığını söyleyen sınıf: böyle bir konu olayın koşulu ya da etkeni olamaz */
const konuYok = eslesir(/^(çalışma bulunmuyor|geçit bulunmuyor|görüş engeli yok|özellik bulunmuyor|yolcu bulunmuyor|özel tertibat bulunmuyor|değişiklik yok)$/)

/* ── Ayrıntılı metinde öteki seçimler (ST-02 ve kişi kartlarında ortak) ── */
const MUHATAP = /^(sürücü|yol|idare|kurum|yaya|işletme|araç sahibi|işveren|kolluk)(?![a-zçğıöşü])/
/**
 * Uzun tedbir maddesinin adı: "Gündüz — Görüş Alanının Açık Tutulması: Trafik…" → "Görüş Alanının Açık Tutulması".
 * Başlığı olmayan ya da muhatabıyla başlayan ("Islak — İdare: …") maddede ilk cümlenin tamamı, sınıf ön ekiyle birlikte yazılır:
 * cümle noktalı virgülde ya da kısaltmada ("min. 3,25 m") kesilmez, öbür muhatabın yükümlülüğü düşmez.
 */
export function tedbirAdi(s: string): string {
  const t = temiz(s), m = /^([^:]{4,90}):\s/.exec(t.replace(/^.{2,90}? — /, ''))
  if (m && !MUHATAP.test(kucuk(m[1]))) return m[1]
  return /^(.+?[a-zçğıöşü)]{3})\.(\s+(?=[A-ZÇĞİÖŞÜ“"(])|$)/.exec(t)?.[1] ?? t
}
const TESPIT: [RegExp, string, yapildi?: boolean][] = [
  [/^trafik kazası$/, 'Husus, trafik kazası incelemesi kapsamında ele alınmıştır.', true],
  [/^dosya üzerinden$/, 'Tespit dosya üzerinden yapılmıştır.', true], [/^mahkeme üzerinden$/, 'Tespit mahkeme üzerinden yapılmıştır.', true], [/^savcılık üzerinden$/, 'Tespit savcılık üzerinden yapılmıştır.', true],
  [/^kolluk .*araştırılmasına$/, 'Hususun kolluk kuvvetleri tarafından araştırılması öngörülmüştür.'], [/^savcılık .*araştırılmasına$/, 'Hususun savcılık tarafından araştırılması öngörülmüştür.'],
  [/^bilirkişi .*inceleme/, 'Hususun bilirkişi tarafından incelenmesi öngörülmüştür.'], [/^uzmanı .*inceleme/, 'Hususun uzmanı tarafından incelenmesi öngörülmüştür.'],
  [/^aranmadı$/, 'Hâkim veya savcı tespiti aranmamıştır.'],
]
/** incelendi: konu incelenmiş (aranmadı / uygulanamaz değil) */
function ekCumleler(e: FactorEntry | undefined, incelendi: boolean): string[] {
  const out: string[] = []
  const hs = temiz(e?.hakimSavciTespit), hk = kucuk(hs)
  if (hs) { const x = TESPIT.find(([re]) => re.test(hk)); out.push(x && (incelendi || !x[2]) ? x[1] : `Hâkim veya savcı tespiti bölümünde ${tirnak(hs)} kaydı bulunmaktadır.`) }
  const tedbir = (e?.st02?.tedbirler?.length ? e.st02.tedbirler : [e?.st02?.tedbir]).map(temiz).filter((x) => x && yazilabilir(x))
  if (tedbir.length) out.push(`Tedbir yönünden kaydedilen maddeler: ${sirala([...new Set(tedbir.map((x) => tirnak(tedbirAdi(x))))])}.`)
  const so = temiz(e?.sorumlu), sk = kucuk(so)
  if (so) out.push(sk === 'sorumlu yok' ? 'Bu husus yönünden sorumlu kaydedilmemiştir.' : sk === 'sorumlu tespit edilemedi' ? 'Bu husus yönünden sorumlu tespit edilememiştir.'
    : sk === 'sorumlu tespiti yapılması' ? 'Bu husus yönünden sorumlu tespitinin yapılması öngörülmüştür.' : sk === 'kolluk ve adalet sorgusu' ? 'Sorumlu tespiti için kolluk ve adli makam kayıtlarının sorgulanması öngörülmüştür.'
      : `Sorumlu tespiti bölümünde ${tirnak(so)} kaydı bulunmaktadır; bu kayıt hukuki sorumluluk tespiti değildir.`)
  const ekb = [...new Set((e?.ekBilirkisi ?? []).map(temiz).filter(Boolean))]
  if (ekb.length) out.push(`Bu hususta ek bilirkişi incelemesi (${sirala(ekb.map(tirnak))}) yapılması gerektiği değerlendirilmektedir.`)
  return out
}
const birlestir = (...xs: string[]) => xs.filter(Boolean).join(' ')

const CELISKI = 'Seçimler birbiriyle çelişiyor; bu yüzden hazır mütalaa yazılmadı'

function st02Taslagi(k: Kart, tur: TaslakTuru, takdir: string): Taslak {
  const r = k.result, s = r.st02!, e = k.entry?.st02 ?? {}
  const derece = kucuk(temiz(s.derece))
  const tip = derece === 'bağ yok' ? 'yok' : derece === 'ortam belirleyici' ? 'ortam' : derece === 'katkı sağlayıcı' ? 'katki' : derece === 'doğrudan etkili' ? 'dogrudan' : derece === 'kritik / zorunlu bağ' ? 'kritik' : derece === 'belirlenemedi' ? 'belirsiz' : null
  if (!tip) return { metin: '', uyari: derece ? `“${s.derece}” derecesi için hazır metin tanımlı değil; mütalaayı kendiniz yazın.` : undefined }
  const bilinen = KONULAR[k.def.id], konu = konuAdi(bilinen?.ad ?? ad(baslik(k.def.title)).replace(/[“”"]/g, '’'), !bilinen, k.def.perEntity, k.entityIndex)
  const siniflar = s.sinifAd.split(/\s*;\s*/).map(temiz).filter((x) => x && !digeri(x) && yazilabilir(x) && !kullanimNotu(x))
  const belliSinif = siniflar.filter((x) => !belirsizDer(x) && !uygulanamaz(x))
  const somut = (e.somutTespitler?.length ? e.somutTespitler : s.somutTespit.split(/\s*;\s*/)).map(temiz).filter((x) => x && yazilabilir(x))
  const belliSomut = somut.filter((x) => !belirsizDer(x))
  const inceleme = temiz(s.incelemeDurumu)
  const secimler = [...siniflar, ...somut, inceleme].filter(Boolean)
  const varDiyen = secimler.find(bagVarDer), yokDiyen = secimler.find(bagYokDer)
  const etkiliTip = tip === 'katki' || tip === 'dogrudan' || tip === 'kritik'

  // Çelişkiler
  const celiski = (a: string, b: string): Taslak => ({ metin: '', uyari: `${CELISKI}: ${tirnak(a)} ile ${tirnak(b)} birlikte seçilmiş. Seçimleri kontrol edin ya da mütalaayı kendiniz yazın.` })
  if (varDiyen && yokDiyen) return celiski(varDiyen, yokDiyen)
  if (yokDiyen && (etkiliTip || tip === 'belirsiz')) return celiski(s.derece, yokDiyen)
  if (varDiyen && !etkiliTip) return celiski(s.derece, varDiyen)
  const kusurYok = secimler.find((x) => kucuk(x) === 'teknik kusur bulunmadı')
  if (kusurYok && etkiliTip) return celiski(s.derece, kusurYok)
  const incelenmeyen = aranmadi(inceleme) ? inceleme : undefined
  // Çok gruplu kartta tek bir grubun "Uygulanamaz"ı (ör. kornanın kullanımı) öteki sınıfları örtmez
  const uygulanmayan = uygulanamaz(inceleme) ? inceleme : belliSinif.length ? undefined : siniflar.find(uygulanamaz)
  // Verinin yetersiz ya da incelemenin eksik olduğunu gösteren seçim
  const eksik = inceleme && (belirsizDer(inceleme) || tamamlanmadiDer(inceleme)) && !incelenmeyen ? inceleme
    : siniflar.length && !belliSinif.length && !uygulanmayan ? siniflar[0] : somut.length && !belliSomut.length ? somut[0] : somut.find(tamamlanmadiDer)
  if ((incelenmeyen || uygulanmayan) && belliSomut.length) return celiski((incelenmeyen ?? uygulanmayan)!, belliSomut[0])
  if ((etkiliTip || tip === 'ortam') && (incelenmeyen || uygulanmayan)) return celiski(s.derece, (incelenmeyen ?? uygulanmayan)!)
  if (etkiliTip && eksik) return celiski(s.derece, eksik)
  const yoktur = kucuk(inceleme) === 'yok'
  const varOlan = yoktur ? belliSinif.find((x) => !yoklukDer(x)) : undefined
  if (varOlan) return celiski(varOlan, inceleme)
  const olmayan = (etkiliTip || tip === 'ortam') && belliSinif.length && belliSinif.every(konuYok) ? belliSinif[0] : undefined
  if (olmayan) return celiski(s.derece, olmayan)
  const beklenen = tip === 'yok' ? ['ETKEN DEĞİL'] : tip === 'dogrudan' ? ['ETKEN'] : tip === 'ortam' || tip === 'katki' || tip === 'kritik' ? ['İNCELENMELİ', 'ETKEN'] : null
  if (beklenen && (!r.durumDefined || !beklenen.includes(r.durum))) return { metin: '', uyari: `${CELISKI}: derece ${tirnak(s.derece)} ama kartın durumu ${tirnak(r.durum || 'tanımsız')}. Kural Profilleri’ni kontrol edin ya da mütalaayı kendiniz yazın.` }

  const siddetVar = secimler.some(siddetVarDer)
  const { yalin, ilgi } = konu
  // Çok gruplu "inceleme" kartında sınıf grubuyla yazılır (“Lastik Basıncı: Düşük”); adı birden çok grupta geçen sınıf yalın kalır
  const tanimli = bilinen?.bicim === 'inceleme' ? k.def.st02?.siniflar ?? [] : []
  const grubu = (x: string) => { const g = [...new Set(tanimli.filter((t) => temiz(t.ad) === x).map((t) => temiz(t.grup).replace(/^\d+(\.\d+)*\s*[—–-]\s*/, '')))]; return g.length === 1 && g[0] && new Set(tanimli.map((t) => t.grup)).size > 1 ? `${g[0]}: ` : '' }
  const kayit = sirala(belliSinif.map((x) => tirnak(grubu(x) + x)))
  let giris = yoktur ? `${yalin} yönünden yapılan incelemede “Yok” kaydedilmiştir.`
    : belliSinif.length ? (bilinen?.bicim === 'olarak' ? `${yalin} ${kayit} olarak kaydedilmiştir.` : `${yalin} yönünden yapılan incelemede ${kayit} kaydedilmiştir.`)
      : siniflar.length ? `${yalin} yönünden olay anındaki durum belirlenememiştir.` : eksik && tamamlanmadiDer(eksik) ? `${yalin} yönünden inceleme tamamlanmamıştır.` : `${yalin} incelenmiştir.`
  let uyari: string | undefined
  let sonuc: string
  if (uygulanmayan) {
    giris = `${yalin}, somut olayda uygulanabilir nitelikte değildir.`
    sonuc = tip === 'yok' ? 'Bu husus yönünden olaya etken bir durum bulunmamaktadır.' : 'Bu nedenle olayla teknik bağlantısı konusunda kanaat bildirilmemiştir.'
  } else if (incelenmeyen) {
    giris = `${yalin} incelenmemiştir.`; sonuc = 'Bu nedenle olayla teknik bağlantısı konusunda olumlu veya olumsuz kanaat bildirilmemiştir.'
    if (tip === 'yok') uyari = `“Bağ yok” seçilmiş ama inceleme durumu ${tirnak(inceleme)}. İncelenmeyen konuda bağ bulunmadığı yazılamaz; metin kanaat bildirilmediğini söyler. İncelediyseniz inceleme durumunu düzeltin.`
  } else if (tip === 'yok' && eksik) {
    sonuc = tamamlanmadiDer(eksik) ? `Bu aşamada ${ilgi} olayla teknik bağlantısı konusunda kesin kanaat bildirilememiştir.` : `Mevcut veriler yeterli olmadığından ${ilgi} olayla teknik bağlantısı konusunda kesin kanaat bildirilememiştir.`
    uyari = `“Bağ yok” seçilmiş ama ${tirnak(eksik)} de seçili; metin kesin kanaat bildirilemediğini söyler. İnceleme tamamlandıysa bu seçimi, tamamlanmadıysa dereceyi (“Belirlenemedi”) düzeltin.`
  } else sonuc = {
    yok: siddetVar ? `${bas(ilgi)} olayın oluşumuyla teknik bağlantısı tespit edilmemiş olup olayın oluşumu yönünden etken olmadığı değerlendirilmiştir.` : `${bas(ilgi)} olayın oluşumuyla teknik bağlantısı tespit edilmemiş olup olaya etken olmadığı değerlendirilmiştir.`,
    ortam: `${bas(ilgi)} olayın meydana geldiği koşulları belirleyen unsurlar arasında yer aldığı değerlendirilmiştir. Olayın oluşumuna etkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.`,
    katki: `${bas(ilgi)} olayın oluşumuna katkı sağlayan nitelikte olduğu değerlendirilmiştir. Katkının kapsamı diğer teknik bulgularla birlikte ele alınmalıdır.`,
    dogrudan: `${bas(ilgi)} olayın oluşumuna doğrudan etkili olduğu ve olayda etken niteliği taşıdığı değerlendirilmiştir.`,
    kritik: `${bas(ilgi)} olayın oluş mekanizması bakımından zorunlu unsur niteliği taşıdığı değerlendirilmiştir. Bu değerlendirme diğer teknik bulgularla birlikte ele alınmalıdır.`,
    belirsiz: `Mevcut veriler ${ilgi} olayla teknik bağlantısını belirlemeye yeterli olmadığından olumlu veya olumsuz kesin kanaat bildirilememiştir.`,
  }[tip]
  if (!uyari && (etkiliTip || tip === 'ortam') && !uygulanmayan && !incelenmeyen) uyari = bilinen?.kayit ? `${bilinen.ad} bir kayıt veya belge konusudur; olayın koşulu ya da oluşumuna etkili olduğunu yazmadan önce dereceyi kontrol edin ve gerekçenizi ekleyin.`
    : bilinen?.sonuc ? `${bilinen.ad} kazanın oluşumunu değil sonucunun ağırlığını etkiler; olayın koşulu ya da oluşumuna etkili olduğunu yazmadan önce dereceyi kontrol edin ve gerekçenizi ekleyin.` : undefined
  const kapali = !!incelenmeyen || !!uygulanmayan
  const siddet = siddetVar ? ' Sonucun ağırlığına etkisi yönündeki tespit, olayın oluşumundan ayrı olarak değerlendirilmelidir.' : ''
  if (tur === 'kisa') return { metin: birlestir(bas(giris), `${sonuc}${siddet}`, takdir), uyari }

  const orta: string[] = []
  if (somut.length && !kapali) orta.push(`İncelemede kaydedilen somut tespitler: ${sirala(somut.map(tirnak))}.`)
  if (inceleme && !kapali && !yoktur) orta.push(`İnceleme sonucu ${tirnak(inceleme)} olarak kaydedilmiştir.`)
  if (s.delilKodlari && !kapali) orta.push(`Değerlendirmede dikkate alınan deliller: ${s.delilKodlari.replace(/\s*;\s*/g, ', ').replace(/\.+$/, '')}.`)
  const son = [`${sonuc}${siddet}`]
  if (!kapali && !eksik && tip !== 'belirsiz') son.push(`Nedensellik derecesi ${tirnak(s.derece)} olarak belirlenmiştir.`)
  return { metin: [bas(giris), orta.join(' '), son.join(' '), birlestir(...ekCumleler(k.entry, !kapali)), takdir].filter(Boolean).join('\n'), uyari }
}

/* ── Kişi ve ek tespit kartları (sürücü, yolcu, yaya, araç ek) ── */
/** gerekli: varlığı aranan husus · sonuc: kazanın oluşumunu değil sonucunu etkileyen koruyucu · bilgi: yalnız kayıt ·
 *  gecmis: bu olaya ilişkin olmayan geçmiş kayıt · notr: sonucu değerine bağlı */
type Nitelik = 'gerekli' | 'sonuc' | 'bilgi' | 'gecmis' | 'notr'
const KISI: Record<string, [konu: string, nitelik: Nitelik]> = {
  'yol-cevre.saat-dakika': ['Olayın saati', 'bilgi'],
  'surucu.surucunun-cinsiyeti-yasi': ['Sürücünün yaşı ve cinsiyeti', 'bilgi'], 'surucu.boyu-kilosu-ten-rengi': ['Sürücünün fiziksel özellikleri', 'bilgi'],
  'surucu.surucunun-son-saglik-tarihi': ['Sürücünün sağlık muayenesi', 'gerekli'], 'surucu.egitimi-calistigi-kurumu-veya-kurulusu-meslegi-gorevi': ['Sürücünün eğitimi ve mesleki yeterliliği', 'bilgi'],
  'surucu.surucu-reaksiyon-suresi': ['Sürücünün reaksiyon süresi', 'notr'], 'surucu.psikoteknik': ['Sürücünün psikoteknik değerlendirmesi', 'gerekli'],
  'surucu.ticari-resmi-arac-kullanma-ehliyeti': ['Sürücünün araç kullanma yetkisi', 'gerekli'], 'surucu.surucu-ozel-izinli': ['Sürücünün özel izin durumu', 'bilgi'],
  'surucu.surucu-kisisel-koruyucu-ekipmanlari': ['Sürücünün kişisel koruyucu ekipmanı', 'sonuc'], 'surucu.surucu-guzergah-formu': ['Sürücünün güzergâh formu', 'gerekli'],
  'surucu.emniyet-kemeri': ['Sürücünün emniyet kemeri kullanımı', 'sonuc'], 'surucu.surucunun-alkol-kontrolu': ['Sürücünün alkol kontrolü', 'notr'],
  'surucu.surucunun-beklenmedik-davranislari': ['Sürücünün beklenmedik davranışı', 'notr'], 'surucu.surucunun-son-sefer-gorev-gunu': ['Sürücünün son sefer ve görev süresi', 'bilgi'],
  'surucu.surucu-kaza-sonrasi-onlemi': ['Sürücünün kaza sonrası aldığı önlemler', 'bilgi'], 'surucu.src-tasidigi-yolcu-yuk-hakkinda-egitimi-mevcutmu': ['Sürücünün taşıdığı yolcu veya yüke ilişkin SRC eğitimi', 'gerekli'],
  'surucu.carpmadan-sonra-surucu-durumu': ['Sürücünün çarpma sonrası durumu', 'notr'], 'surucu.carpmadan-sonra-surucu-hastane-deyse-elbisesi-pantolon-rengi-kriminal-112-dr-beyani': ['Sürücünün hastane ve kriminal kayıtları', 'bilgi'],
  'surucu.suruculerin-araclara-gore-gorus-mesafesi': ['Sürücünün araca göre görüş mesafesi', 'notr'],
  'surucu.surucunun-surucu-belgesi-herhangi-bir-suctan-geri-alinma-islemi-varmi': ['Sürücünün belgesine ilişkin geri alınma kaydı', 'gecmis'], 'surucu.surucunun-daha-once-kazasi-varmi': ['Sürücünün önceki kaza kaydı', 'gecmis'],
  'surucu.sucta-tekerrur-ve-ozel-tehlikeli-sucu-varmi': ['Sürücünün geçmiş suç kaydı', 'gecmis'],
  'arac.arac-ici-kamera': ['Aracın iç kamera kaydı', 'bilgi'], 'arac.digerleri': ['Araca ilişkin diğer hususlar', 'bilgi'], 'arac.d-r-plakasi-plakasi-modeli': ['Aracın dorse veya römork plakası ve modeli', 'bilgi'], 'arac.kapali-kasa-dorse-dry-van-box-trailer': ['Aracın dorse türü', 'bilgi'],
  'yolcu.yolcunun-yasi': ['Yolcunun yaşı', 'bilgi'], 'yolcu.yolcunun-bulundugu-arac': ['Yolcunun araçta bulunduğu yer', 'bilgi'], 'yolcu.yolcunun-emniyet-kemeri': ['Yolcunun emniyet kemeri kullanımı', 'sonuc'],
  'yolcu.yolcununalkol-ilac-veya-uyusturucu-etkisi-altinda-kas-kontrolundeki-bozukluk': ['Yolcunun alkol, ilaç veya uyuşturucu madde etkisi altında olması', 'notr'], 'yolcu.carpmadan-sonra-yolcularin-durumu': ['Yolcunun çarpma sonrası durumu', 'notr'],
  'yolcu.yolcu-oturma-pozisyonu-ve-sirt-dayama-durumu-durumu': ['Yolcunun oturma pozisyonu', 'notr'],
  'yolcu.adi-soyadi': ['Yolcunun adı ve soyadı', 'bilgi'], 'yolcu.t-c-nosu': ['Yolcunun T.C. kimlik numarası', 'bilgi'],
  'yaya.t-c-nosu': ['Yayanın T.C. kimlik numarası', 'bilgi'], 'yaya.adi-soyadi': ['Yayanın adı ve soyadı', 'bilgi'], 'yaya.cinsiyeti': ['Yayanın cinsiyeti', 'bilgi'],
  'yaya.yayanin-saglik-durumu': ['Yayanın sağlık durumu', 'notr'], 'yaya.carpmadan-sonra-yayalarin-durumu': ['Yayanın çarpma sonrası durumu', 'bilgi'],
  'yaya.yayanin-kazadaki-izleri': ['Yayanın kazadaki izleri', 'bilgi'], 'yaya.yaya-tespitleri': ['Yayanın tespitleri', 'bilgi'], 'yaya.yaya-ihlalleri': ['Yayanın kural ihlalleri', 'notr'],
  'yaya.kaza-oncesi-aani-ve-sonrasi-hareketi': ['Yayanın kaza öncesi, anı ve sonrası hareketi', 'notr'],
  'yaya.yayanin-sorumlulugunu-kuran-illiyet': ['Yayanın sorumluluğunu kuran illiyet', 'notr'], 'yaya.yayanin-sorumlulugunu-sinirlayan-illiyet': ['Yayanın sorumluluğunu sınırlayan illiyet', 'notr'],
  'yaya.yayanin-kazadan-kacma-orani': ['Yayanın kazadan kaçınma oranı', 'bilgi'], 'yaya.yaya-etkileyen-etken': ['Yayanın etkilendiği etken', 'notr'],
  'yaya.yayanin-olasi-illiyet-bagi-baslangici': ['Yayanın olası illiyet bağı başlangıcı', 'notr'], 'yaya.yayanin-illiyet-bagi-baslangici': ['Yayanın illiyet bağı başlangıcı', 'notr'],
  'yaya.dogum-tarihi-yasi': ['Yayanın yaşı', 'bilgi'], 'yaya.yayanin-boyu': ['Yayanın boyu', 'bilgi'], 'yaya.yayanin-kilosu': ['Yayanın kilosu', 'bilgi'], 'yaya.yayanin-giysi-rengi': ['Yayanın giysi rengi', 'notr'],
  'yaya.yayanin-carpilma-noktasi': ['Yayanın çarpılma noktası', 'bilgi'], 'yaya.yayanin-alkol-durumu': ['Yayanın alkol durumu', 'notr'],
}
/** Kaynak Excel'de listesi başka karta ait olan kartlar: bu değerler metne alınmaz */
const KARISIK_DEGER: Record<string, RegExp> = { 'yaya.yayanin-boyu': /geliyor|gidiyor/i, 'yaya.yayanin-kilosu': /kemer|edilemedi|incelemede/i, 'yaya.yayanin-carpilma-noktasi': /^(sağlam|yaralı|eks)$/i }
const olumsuzDeger = eslesir(/değil$|\byok$|^yetersiz|^eğitimsiz$/)
const olumluDeger = eslesir(/^yeterli|takılı$|eğitimli$|eğitim almış$|\bvar$|^var$/)
/** Başlığı listesindeki bir seçeneğin adı olan kart: değeri başlıkla aynı olsa da yazılır */
const BASLIGI_SECENEK = new Set(['arac.kapali-kasa-dorse-dry-van-box-trailer'])
const ILISKI = 'Bu hususun olayla ilişkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.'

function kisiTaslagi(k: Kart, tur: TaslakTuru, takdir: string): Taslak {
  const r = k.result, inceleme = temiz(r.incelemeDurumu)
  if (!inceleme) return { metin: '' }
  const bilinen = KISI[k.def.id], [konuBasligi, nitelik] = bilinen ?? [ad(baslik(k.def.title)).replace(/[“”"]/g, '’'), 'bilgi' as Nitelik]
  const yaz = (metin: string): Taslak => ({ metin: '', uyari: metin })
  if (!['Yeterli', 'Yetersiz', 'Var', 'Yok', 'Aranmadı', 'Belirsiz'].includes(inceleme) || !r.durumDefined) return yaz(`${tirnak(inceleme)} seçimi için bu kartta hazır metin tanımlı değil; mütalaayı kendiniz yazın.`)
  const ham = temiz(r.valueText)
  const sade = (x: string) => kucuk(x).replace(/[^\p{L}\d]/gu, '')
  const deger = ham && !KARISIK_DEGER[k.def.id]?.test(ham) && (BASLIGI_SECENEK.has(k.def.id) || !sade(`${konuBasligi} ${k.def.title}`).includes(sade(ham))) ? ham.replace(/^\d+\.\s*/, '') : ''
  const { yalin, ilgi } = konuAdi(konuBasligi, !bilinen, k.def.perEntity, k.entityIndex)
  const olumlu = inceleme === 'Yeterli' || inceleme === 'Var', olumsuz = inceleme === 'Yok' || inceleme === 'Yetersiz'
  const aranan = nitelik === 'gerekli' || nitelik === 'sonuc' || nitelik === 'bilgi'
  if (deger && ((olumlu && (belirsizDer(deger) || tamamlanmadiDer(deger) || (aranan && olumsuzDeger(deger)))) || (olumsuz && aranan && olumluDeger(deger))))
    return yaz(`${CELISKI}: değer ${tirnak(deger)}, inceleme durumu ${tirnak(inceleme)}. Seçimleri kontrol edin ya da mütalaayı kendiniz yazın.`)

  const alt = temiz(k.entry?.altSecim)
  const kayit = `${deger ? ` Kaydedilen değer: ${tirnak(deger)}.` : ''}${tur === 'ayrintili' && alt && yazilabilir(alt) ? ` Alt seçim: ${tirnak(alt)}.` : ''}`
  let giris: string, sonuc: string, uyari: string | undefined
  if (inceleme === 'Aranmadı') { giris = `${yalin} araştırılmamıştır.`; sonuc = 'Bu nedenle olayla ilişkisi konusunda olumlu veya olumsuz kanaat bildirilmemiştir.' }
  else if (inceleme === 'Belirsiz') { giris = `${yalin} yönünden yeterli veri bulunmamaktadır.${kayit}`; sonuc = 'Mevcut verilerle olayla ilişkisi belirlenemediğinden kesin kanaat bildirilememiştir.' }
  else {
    giris = inceleme === 'Yok' ? `${yalin} yönünden yapılan incelemede kayıt veya bulgu olmadığı kaydedilmiştir.${kayit}` : `${yalin} yönünden yapılan incelemede durum ${tirnak(inceleme)} olarak kaydedilmiştir.${kayit}`
    if (inceleme === 'Yok' && (nitelik === 'gerekli' || nitelik === 'sonuc')) giris = `Yapılan incelemede ${ilgi} bulunmadığı kaydedilmiştir.${kayit}`
    if (nitelik === 'gecmis') sonuc = 'Geçmişe ilişkin bu husus, tek başına incelenen olayın oluşumuna dair teknik bir bulgu niteliği taşımamaktadır.'
    else if (nitelik === 'notr') sonuc = ILISKI
    else if (nitelik === 'bilgi') sonuc = olumlu ? 'Bu husus kayıt altına alınmış olup tek başına olayın oluşumuna ilişkin bir tespit içermemektedir.' : inceleme === 'Yok' ? 'Bu kaydın bulunmaması tek başına olayın oluşumuna ilişkin bir tespit içermemektedir.' : ILISKI
    else if (olumlu) sonuc = r.durum === 'ETKEN DEĞİL' ? 'Bu hususta olaya etken bir eksiklik tespit edilmemiştir.' : ILISKI
    else if (nitelik === 'sonuc') sonuc = `Bu durumun yaralanma veya ölüm sonucunun ağırlığına etkisi, diğer teknik ve tıbbi bulgularla birlikte değerlendirilmelidir.`
    else sonuc = inceleme === 'Yok' ? 'Bu hususun bulunmamasının olayla ilişkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.' : 'Kaydedilen yetersizliğin olayla ilişkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.'
    if (inceleme === 'Yok' && nitelik !== 'gerekli' && r.durum === 'ETKEN') uyari = nitelik === 'sonuc'
      ? `Kart kuralı “Yok” seçimini ETKEN sayıyor. ${konuBasligi} kazanın oluşumunu değil sonucunun ağırlığını etkiler; metin bunu ayırır, mütalaada gerekçenizi yazın.`
      : `Kart kuralı “Yok” seçimini ETKEN sayıyor. ${konuBasligi} konusunda kaydın bulunmaması tek başına kazanın nedeni sayılamaz; durumu kontrol edin, mütalaada gerekçenizi yazın.`
  }
  if (tur === 'kisa') return { metin: birlestir(bas(giris), sonuc, takdir), uyari }
  const t = k.entry?.tespit, arandi = inceleme !== 'Aranmadı'
  const yontem = (t?.yontemler ?? []).map((y) => temiz(y).replace(/,$/, '')).filter(Boolean)
  const kaynak = yontem.filter((y) => !/^(belirsiz|tespit edilemedi)$/i.test(y))
  const orta: string[] = []
  if (arandi && kaynak.length) orta.push(`Tespitin dayandığı kaynaklar: ${sirala(kaynak.map(tirnak))}.`)
  else if (arandi && yontem.length) orta.push('Tespitin dayandığı kaynak belirlenememiştir.')
  const delil = delilKodlariOku(t?.delilKodu)
  if (arandi && delil.length) orta.push(`Değerlendirmede dikkate alınan deliller: ${delil.join(', ')}.`)
  const dogrulama = kucuk(temiz(t?.dogrulama))
  // "Belirsiz" (yeterli veri yok) ile "Tespit doğrulanmıştır" birlikte yazılmaz: doğrulama yalnız kayıt olarak geçer
  if (arandi && dogrulama) orta.push(dogrulama === 'doğrulandı' && inceleme !== 'Belirsiz' ? 'Tespit doğrulanmıştır.' : dogrulama === 'belirsiz' ? 'Tespitin doğrulanması konusunda belirsizlik bulunmaktadır.' : `Tespit doğrulama kaydı: ${tirnak(temiz(t?.dogrulama))}.`)
  return { metin: [bas(giris), orta.join(' '), sonuc, birlestir(...ekCumleler(k.entry, arandi)), takdir].filter(Boolean).join('\n'), uyari }
}

/** Kartın hazır mütalaası; seçim yetersizse metin boştur */
export const mutalaaTaslagi = (k: Kart, tur: TaslakTuru, takdir: string = TAKDIR.ceza): Taslak => (k.result.st02 ? st02Taslagi(k, tur, takdir) : kisiTaslagi(k, tur, takdir))
