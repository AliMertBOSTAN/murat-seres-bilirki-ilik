/**
 * Karttaki seçimlerden hazır mütalaa (bilirkişinin düzenleyeceği temel metin).
 *
 * İlkeler — metin mahkemeye gider:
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
import type { DosyaTuru } from '@/model/case'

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
const VARLIK: Record<string, string> = { arac: 'araç', surucu: 'sürücü', yolcu: 'yolcu', yaya: 'yaya' }
const varlik = (k: Kart) => (k.entityIndex !== null && k.def.perEntity ? `${k.entityIndex + 1}. ${VARLIK[k.def.perEntity] ?? 'kayıt'} bakımından ` : '')
const bas = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1)
const MERCI: Record<DosyaTuru, string> = { ceza: 'mahkemeye', hukuk: 'mahkemeye', savcilik: 'soruşturma makamına', icra: 'icra merciine' }

/* ── Seçenek adlarının anlamı (bilgi bankasındaki bütün adlar üzerinde sınandı: tests/unit/mutalaa-taslagi.test.ts) ── */
const eslesir = (re: RegExp) => (s: string) => re.test(kucuk(temiz(s)))
/** Olayın oluşumuyla bağ bulunmadığını söyleyen seçenek */
export const bagYokDer = eslesir(/^(kaza oluşumuna )?(teknik )?(etkisi|etki) (bulunmadı|tespit edilmedi)$|^etkisiz$|^oluşuma etkili değil$|^(teknik bağlantı|\S+ olayla teknik bağlantısı) bulunmadı$/)
/** Olayın oluşumuyla bağ bulunduğunu söyleyen seçenek ("olası etki", "incelendi" gibi ifadeler sayılmaz) */
export const bagVarDer = (s: string) => { const t = kucuk(temiz(s)); return !/olası|sonuç şiddet|değil|edilmedi|bulunmadı/.test(t) && /^etkili$|^teknik etkisi mevcut$|^teknik bağlantı (mevcut|tespit edildi)$|kaza oluşum\S*( bakımından)? etkili$|kaza oluşum\S* (teknik |doğrudan )?etkisi (mevcut|belirlendi)$|kaza oluşum\S* teknik bağlantı tespit edildi$|^(kontrol kaybına|savrulmaya|devrilme eğilimine) katkı$|(kaza|çarpışma|devrilme) mekanizmasıyla (teknik )?bağlantı tespit edildi$/.test(t) }
/** Sonucun ağırlığına etki bildiren seçenek (olayın oluşumundan ayrı tutulur) */
export const siddetVarDer = (s: string) => { const t = kucuk(temiz(s)); return /sonuç şiddet/.test(t) && !/olası|incelen|değerlendirmesinde/.test(t) && /(etkili|etkisi mevcut|bağlantı (mevcut|tespit edildi))$/.test(t) }
/** Durumu ortaya koymayan seçenek: veri yok / yetersiz / çelişkili, belirlenemedi */
export const belirsizDer = eslesir(/^(diğer|belirsiz|aranmadı|incelenmedi|aranmadı \/ incelenmedi)$|veri bulunamadı|^veri yetersiz|veri (eksik|mevcut değil)$|çelişkili veri|çelişki çözülemedi$|^rekonstrüksiyon yapılamaz$|(belirlenem|doğrulanam|saptanam)\S*$|tespit edilemedi$|bilinmiyor$/)
/** İncelemenin sürdüğünü / ek çalışma gerektiğini bildiren seçenek */
export const tamamlanmadiDer = eslesir(/^ek .*gerekli$|doğrulama gerekli$|incelemeye alındı$|incelemesine alındı$|^incelenmeli$|^incelemede$|^dr tarafından inceleme$/)
const aranmadi = eslesir(/^(aranmadı|incelenmedi)/)
const uygulanamaz = eslesir(/uygulanamaz$/)
const digeri = (s: string) => /^diğer\s*:?[\s.…]*$/i.test(temiz(s))
/** Yokluk bildiren sınıf ("Çalışma yok", "Özel tertibat bulunmuyor") */
const yoklukDer = eslesir(/\byok$|bulunmuyor$|bulunmayan$|mevcut değil$|bulunmamaktadır$/)
/** Metne alınabilir seçenek: kontrol sorusu ("… mi?") ya da doldurulmamış noktalı boşluk değil */
const yazilabilir = (s: string) => !/\?$/.test(temiz(s)) && /\p{L}{2}/u.test(s)

const CELISKI = 'Seçimler birbiriyle çelişiyor; bu yüzden hazır mütalaa yazılmadı'

function st02Taslagi(k: Kart, tur: TaslakTuru, dosya: DosyaTuru): Taslak {
  const r = k.result, s = r.st02!, e = k.entry?.st02 ?? {}
  const derece = kucuk(temiz(s.derece))
  const tip = derece === 'bağ yok' ? 'yok' : derece === 'ortam belirleyici' ? 'ortam' : derece === 'katkı sağlayıcı' ? 'katki' : derece === 'doğrudan etkili' ? 'dogrudan' : derece === 'kritik / zorunlu bağ' ? 'kritik' : derece === 'belirlenemedi' ? 'belirsiz' : null
  if (!tip) return { metin: '', uyari: derece ? `“${s.derece}” derecesi için hazır metin tanımlı değil; mütalaayı kendiniz yazın.` : undefined }
  const konu = tirnak(baslik(k.def.title))
  const siniflar = s.sinifAd.split(/\s*;\s*/).map(temiz).filter((x) => x && !digeri(x) && yazilabilir(x))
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
  const uygulanmayan = uygulanamaz(inceleme) ? inceleme : siniflar.find(uygulanamaz)
  // Verinin yetersiz ya da incelemenin eksik olduğunu gösteren seçim
  const eksik = inceleme && (belirsizDer(inceleme) || tamamlanmadiDer(inceleme)) && !incelenmeyen ? inceleme
    : siniflar.length && !belliSinif.length && !uygulanmayan ? siniflar[0] : somut.length && !belliSomut.length ? somut[0] : somut.find(tamamlanmadiDer)
  if ((incelenmeyen || uygulanmayan) && belliSomut.length) return celiski((incelenmeyen ?? uygulanmayan)!, belliSomut[0])
  if ((etkiliTip || tip === 'ortam') && (incelenmeyen || uygulanmayan)) return celiski(s.derece, (incelenmeyen ?? uygulanmayan)!)
  if (etkiliTip && eksik) return celiski(s.derece, eksik)
  const yoktur = kucuk(inceleme) === 'yok'
  const varOlan = yoktur ? belliSinif.find((x) => !yoklukDer(x)) : undefined
  if (varOlan) return celiski(varOlan, inceleme)
  const beklenen = tip === 'yok' ? ['ETKEN DEĞİL'] : tip === 'dogrudan' ? ['ETKEN'] : tip === 'ortam' || tip === 'katki' || tip === 'kritik' ? ['İNCELENMELİ', 'ETKEN'] : null
  if (beklenen && (!r.durumDefined || !beklenen.includes(r.durum))) return { metin: '', uyari: `${CELISKI}: derece ${tirnak(s.derece)} ama kartın durumu ${tirnak(r.durum || 'tanımsız')}. Kural Profilleri’ni kontrol edin ya da mütalaayı kendiniz yazın.` }

  const v = varlik(k), siddetVar = secimler.some(siddetVarDer)
  let giris = yoktur ? `${v}${konu} hususunda yapılan incelemede bu hususun bulunmadığı kaydedilmiştir.`
    : belliSinif.length ? `${v}${konu} hususunda yapılan incelemede ${sirala(belliSinif.map(tirnak))} kaydedilmiştir.`
      : siniflar.length ? `${v}${konu} hususunda olay anındaki durum belirlenememiştir.` : eksik && tamamlanmadiDer(eksik) ? `${v}${konu} hususundaki inceleme tamamlanmamıştır.` : `${v}${konu} hususu incelenmiştir.`
  let uyari: string | undefined
  let sonuc: string
  if (uygulanmayan) {
    giris = `${v}${konu} hususu, somut olayda uygulanabilir nitelikte değildir.`
    sonuc = tip === 'yok' ? 'Bu husus yönünden olaya etken bir durum bulunmamaktadır.' : 'Bu nedenle hususun olayla teknik bağlantısı konusunda kanaat bildirilmemiştir.'
  } else if (incelenmeyen) {
    giris = `${v}${konu} hususu incelenmemiştir.`; sonuc = 'Bu nedenle hususun olayla teknik bağlantısı konusunda olumlu veya olumsuz kanaat bildirilmemiştir.'
    if (tip === 'yok') uyari = `“Bağ yok” seçilmiş ama inceleme durumu ${tirnak(inceleme)}. İncelenmeyen konuda bağ bulunmadığı yazılamaz; metin kanaat bildirilmediğini söyler. İncelediyseniz inceleme durumunu düzeltin.`
  } else if (tip === 'yok' && eksik) {
    sonuc = tamamlanmadiDer(eksik) ? 'Bu aşamada hususun olayla teknik bağlantısı konusunda kesin kanaat bildirilememiştir.' : 'Mevcut veriler yeterli olmadığından hususun olayla teknik bağlantısı konusunda kesin kanaat bildirilememiştir.'
    uyari = `“Bağ yok” seçilmiş ama ${tirnak(eksik)} de seçili; metin kesin kanaat bildirilemediğini söyler. İnceleme tamamlandıysa bu seçimi, tamamlanmadıysa dereceyi (“Belirlenemedi”) düzeltin.`
  } else sonuc = {
    yok: siddetVar ? 'Bu hususun olayın oluşumuyla teknik bağlantısı tespit edilmemiş olup olayın oluşumu yönünden etken olmadığı değerlendirilmiştir.' : 'Bu hususun olayın oluşumuyla teknik bağlantısı tespit edilmemiş olup olaya etken olmadığı değerlendirilmiştir.',
    ortam: 'Bu hususun, olayın meydana geldiği koşulları belirleyen unsurlar arasında yer aldığı değerlendirilmiştir. Olayın oluşumuna etkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.',
    katki: 'Bu hususun olayın oluşumuna katkı sağlayan nitelikte olduğu değerlendirilmiştir. Katkının kapsamı diğer teknik bulgularla birlikte ele alınmalıdır.',
    dogrudan: 'Bu hususun olayın oluşumuna doğrudan etkili olduğu ve olayda etken niteliği taşıdığı değerlendirilmiştir.',
    kritik: 'Bu hususun, olayın oluş mekanizması bakımından zorunlu unsur niteliği taşıdığı değerlendirilmiştir. Bu değerlendirme diğer teknik bulgularla birlikte ele alınmalıdır.',
    belirsiz: 'Mevcut veriler hususun olayla teknik bağlantısını belirlemeye yeterli olmadığından olumlu veya olumsuz kesin kanaat bildirilememiştir.',
  }[tip]
  const kapali = !!incelenmeyen || !!uygulanmayan
  const siddet = siddetVar ? ' Sonucun ağırlığına etkisi yönündeki tespit, olayın oluşumundan ayrı olarak değerlendirilmelidir.' : ''
  if (tur === 'kisa') return { metin: `${bas(giris)} ${sonuc}${siddet}`, uyari }

  const orta: string[] = []
  if (somut.length && !kapali) orta.push(`İncelemede kaydedilen somut tespitler: ${sirala(somut.map(tirnak))}.`)
  if (inceleme && !kapali && !yoktur) orta.push(`İnceleme sonucu ${tirnak(inceleme)} olarak kaydedilmiştir.`)
  if (s.delilKodlari && !kapali) orta.push(`Değerlendirmede dikkate alınan deliller: ${s.delilKodlari.replace(/\s*;\s*/g, ', ').replace(/\.+$/, '')}.`)
  const son = [`${sonuc}${siddet}`]
  if (!kapali && !eksik && tip !== 'belirsiz') son.push(`Nedensellik derecesi ${tirnak(s.derece)} olarak belirlenmiştir.`)
  if (k.entry?.ekBilirkisi?.length) son.push(`Bu husus ayrıca ${sirala(k.entry.ekBilirkisi.map(tirnak))} alanında ayrıca uzman incelemesi yapılması gerektiği değerlendirilmektedir.`)
  if (etkiliTip) son.push(`Değerlendirme teknik niteliktedir; hukuki nitelendirme ${MERCI[dosya]} aittir.`)
  return { metin: [bas(giris), orta.join(' '), son.join(' ')].filter(Boolean).join('\n'), uyari }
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
  'surucu.surucu-kisisel-koruyucu-ekipmanlari': ['Sürücünün kişisel koruyucu ekipmanı', 'sonuc'], 'surucu.surucu-guzergah-formu': ['Güzergâh formu', 'gerekli'],
  'surucu.emniyet-kemeri': ['Sürücünün emniyet kemeri', 'sonuc'], 'surucu.surucunun-alkol-kontrolu': ['Sürücünün alkol kontrolü', 'notr'],
  'surucu.surucunun-beklenmedik-davranislari': ['Sürücünün beklenmedik davranışı', 'notr'], 'surucu.surucunun-son-sefer-gorev-gunu': ['Sürücünün son sefer ve görev süresi', 'bilgi'],
  'surucu.surucu-kaza-sonrasi-onlemi': ['Sürücünün kaza sonrası aldığı önlemler', 'bilgi'], 'surucu.src-tasidigi-yolcu-yuk-hakkinda-egitimi-mevcutmu': ['Taşınan yolcu veya yüke ilişkin SRC eğitimi', 'gerekli'],
  'surucu.carpmadan-sonra-surucu-durumu': ['Sürücünün çarpma sonrası durumu', 'notr'], 'surucu.carpmadan-sonra-surucu-hastane-deyse-elbisesi-pantolon-rengi-kriminal-112-dr-beyani': ['Sürücünün hastane ve kriminal kayıtları', 'bilgi'],
  'surucu.suruculerin-araclara-gore-gorus-mesafesi': ['Sürücünün araca göre görüş mesafesi', 'notr'],
  'surucu.surucunun-surucu-belgesi-herhangi-bir-suctan-geri-alinma-islemi-varmi': ['Sürücü belgesinin geri alınma kaydı', 'gecmis'], 'surucu.surucunun-daha-once-kazasi-varmi': ['Sürücünün önceki kaza kaydı', 'gecmis'],
  'surucu.sucta-tekerrur-ve-ozel-tehlikeli-sucu-varmi': ['Sürücünün geçmiş suç kaydı', 'gecmis'],
  'arac.arac-ici-kamera': ['Araç içi kamera kaydı', 'bilgi'], 'arac.digerleri': ['Araca ilişkin diğer hususlar', 'bilgi'], 'arac.d-r-plakasi-plakasi-modeli': ['Dorse / römork plakası ve modeli', 'bilgi'], 'arac.kapali-kasa-dorse-dry-van-box-trailer': ['Dorse türü', 'bilgi'],
  'yolcu.yolcunun-yasi': ['Yolcunun yaşı', 'bilgi'], 'yolcu.yolcunun-bulundugu-arac': ['Yolcunun araçta bulunduğu yer', 'bilgi'], 'yolcu.yolcunun-emniyet-kemeri': ['Yolcunun emniyet kemeri', 'sonuc'],
  'yolcu.yolcununalkol-ilac-veya-uyusturucu-etkisi-altinda-kas-kontrolundeki-bozukluk': ['Yolcunun alkol, ilaç veya uyuşturucu madde etkisi altında olması', 'notr'], 'yolcu.carpmadan-sonra-yolcularin-durumu': ['Yolcunun çarpma sonrası durumu', 'notr'],
  'yolcu.yolcu-oturma-pozisyonu-ve-sirt-dayama-durumu-durumu': ['Yolcunun oturma pozisyonu', 'notr'],
  'yaya.dogum-tarihi-yasi': ['Yayanın yaşı', 'bilgi'], 'yaya.yayanin-boyu': ['Yayanın boyu', 'bilgi'], 'yaya.yayanin-kilosu': ['Yayanın kilosu', 'bilgi'], 'yaya.yayanin-giysi-rengi': ['Yayanın giysi rengi', 'notr'],
  'yaya.yayanin-carpilma-noktasi': ['Yayanın çarpılma noktası', 'bilgi'], 'yaya.yayanin-alkol-durumu': ['Yayanın alkol durumu', 'notr'],
}
/** Kaynak Excel'de listesi başka karta ait olan kartlar: bu değerler metne alınmaz */
const KARISIK_DEGER: Record<string, RegExp> = { 'yaya.yayanin-boyu': /geliyor|gidiyor/i, 'yaya.yayanin-kilosu': /kemer|edilemedi|incelemede/i, 'yaya.yayanin-carpilma-noktasi': /^(sağlam|yaralı|eks)$/i }
const olumsuzDeger = eslesir(/değil$|\byok$|^yetersiz|^eğitimsiz$/)
const olumluDeger = eslesir(/^yeterli|takılı$|eğitimli$|eğitim almış$|\bvar$|^var$/)
const ILISKI = 'Bu hususun olayla ilişkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.'

function kisiTaslagi(k: Kart, tur: TaslakTuru): Taslak {
  const r = k.result, inceleme = temiz(r.incelemeDurumu)
  if (!inceleme) return { metin: '' }
  const [konuAdi, nitelik] = KISI[k.def.id] ?? [baslik(k.def.title), 'bilgi' as Nitelik]
  const yaz = (metin: string): Taslak => ({ metin: '', uyari: metin })
  if (!['Yeterli', 'Yetersiz', 'Var', 'Yok', 'Aranmadı', 'Belirsiz'].includes(inceleme) || !r.durumDefined) return yaz(`${tirnak(inceleme)} seçimi için bu kartta hazır metin tanımlı değil; mütalaayı kendiniz yazın.`)
  const ham = temiz(r.valueText)
  const sade = (x: string) => kucuk(x).replace(/[^\p{L}\d]/gu, '')
  const deger = ham && !KARISIK_DEGER[k.def.id]?.test(ham) && !sade(`${konuAdi} ${k.def.title}`).includes(sade(ham)) ? ham.replace(/^\d+\.\s*/, '') : ''
  const v = varlik(k), konu = tirnak(konuAdi)
  const olumlu = inceleme === 'Yeterli' || inceleme === 'Var', olumsuz = inceleme === 'Yok' || inceleme === 'Yetersiz'
  const aranan = nitelik === 'gerekli' || nitelik === 'sonuc' || nitelik === 'bilgi'
  if (deger && ((olumlu && (belirsizDer(deger) || tamamlanmadiDer(deger) || (aranan && olumsuzDeger(deger)))) || (olumsuz && aranan && olumluDeger(deger))))
    return yaz(`${CELISKI}: değer ${tirnak(deger)}, inceleme durumu ${tirnak(inceleme)}. Seçimleri kontrol edin ya da mütalaayı kendiniz yazın.`)

  const kayit = deger ? ` Kaydedilen değer: ${tirnak(deger)}.` : ''
  let giris: string, sonuc: string, uyari: string | undefined
  if (inceleme === 'Aranmadı') { giris = `${v}${konu} hususu araştırılmamıştır.`; sonuc = 'Bu nedenle olayla ilişkisi konusunda olumlu veya olumsuz kanaat bildirilmemiştir.' }
  else if (inceleme === 'Belirsiz') { giris = `${v}${konu} hususunda yeterli veri bulunmamaktadır.${kayit}`; sonuc = 'Mevcut verilerle olayla ilişkisi belirlenemediğinden kesin kanaat bildirilememiştir.' }
  else {
    giris = inceleme === 'Yok' ? `${v}${konu} hususunda yapılan incelemede kayıt veya bulgu olmadığı kaydedilmiştir.${kayit}` : `${v}${konu} hususunda yapılan incelemede durum ${tirnak(inceleme)} olarak kaydedilmiştir.${kayit}`
    if (inceleme === 'Yok' && (nitelik === 'gerekli' || nitelik === 'sonuc')) giris = `${v}${konu} hususunda yapılan incelemede bu hususun bulunmadığı kaydedilmiştir.${kayit}`
    if (nitelik === 'gecmis') sonuc = 'Geçmişe ilişkin bu husus, tek başına incelenen olayın oluşumuna dair teknik bir bulgu niteliği taşımamaktadır.'
    else if (nitelik === 'notr') sonuc = ILISKI
    else if (nitelik === 'bilgi') sonuc = olumlu ? 'Bu husus kayıt altına alınmış olup tek başına olayın oluşumuna ilişkin bir tespit içermemektedir.' : ILISKI
    else if (olumlu) sonuc = r.durum === 'ETKEN DEĞİL' ? 'Bu hususta olaya etken bir eksiklik tespit edilmemiştir.' : ILISKI
    else if (nitelik === 'sonuc') sonuc = `Bu durumun yaralanma veya ölüm sonucunun ağırlığına etkisi, diğer teknik ve tıbbi bulgularla birlikte değerlendirilmelidir.`
    else sonuc = inceleme === 'Yok' ? 'Bu hususun bulunmamasının olayla ilişkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.' : 'Kaydedilen yetersizliğin olayla ilişkisi, diğer teknik bulgularla birlikte değerlendirilmelidir.'
    if (inceleme === 'Yok' && nitelik !== 'gerekli' && r.durum === 'ETKEN') uyari = nitelik === 'sonuc'
      ? `Kart kuralı “Yok” seçimini ETKEN sayıyor. ${konuAdi} kazanın oluşumunu değil sonucunun ağırlığını etkiler; metin bunu ayırır, mütalaada gerekçenizi yazın.`
      : `Kart kuralı “Yok” seçimini ETKEN sayıyor. ${konuAdi} konusunda kaydın bulunmaması tek başına kazanın nedeni sayılamaz; durumu kontrol edin, mütalaada gerekçenizi yazın.`
  }
  const kisa = `${bas(giris)} ${sonuc}`
  if (tur === 'kisa') return { metin: kisa, uyari }
  const yontem = (k.entry?.tespit?.yontemler ?? []).map((y) => temiz(y).replace(/,$/, '')).filter((y) => y && !/^(belirsiz|tespit edilemedi)$/i.test(y))
  const orta = yontem.length && inceleme !== 'Aranmadı' ? `Tespitin dayandığı kaynaklar: ${sirala(yontem.map(tirnak))}.` : ''
  const ek = k.entry?.ekBilirkisi?.length ? ` Bu husus ayrıca ${sirala(k.entry.ekBilirkisi.map(tirnak))} alanında ayrıca uzman incelemesi yapılması gerektiği değerlendirilmektedir.` : ''
  return { metin: [bas(giris), orta, `${sonuc}${ek}`].filter(Boolean).join('\n'), uyari }
}

/** Kartın hazır mütalaası; seçim yetersizse metin boştur */
export const mutalaaTaslagi = (k: Kart, tur: TaslakTuru, dosya: DosyaTuru = 'ceza'): Taslak => (k.result.st02 ? st02Taslagi(k, tur, dosya) : kisiTaslagi(k, tur))
