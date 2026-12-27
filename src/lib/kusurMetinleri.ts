/**
 * Raporun Kurumlar, Kuruluşlar, Normatif Kurallar, Kazadan Kaçınma, Suçun Nevi ve Kaza Hareketleri, Tespit / Kanaat / Kusur Oranları bölümlerinde
 * yöneticinin ✎ ile düzenlediği metinler. Tarafa göre değişmesi gereken metinlerin sürücü, yaya, yolcu, kurum ve kuruluş için ayrı listesi vardır.
 *  - Düzenleme settings.listOverrides['kusur:<grup>.<taraf>'] içinde durur; öteki listeler gibi taslaktır, Yayınla ile herkese gider.
 *  - Satırlı (satirlar) listelerde yalnız metin değişir: satır sayısı, sırası, puanı ve kodu hesaba ve dosyadaki kayda bağlıdır.
 *    Boş bırakılan satır varsayılan metne döner.
 *  - Serbest listelerde satır eklenir, silinir, sıralanır.
 * Sayfa, A4 ve Word raporu aynı metni buradan okur. ASLİ / TALİ KUSUR etiketleri, Evet / Hayır cevapları, bilgi süresi ve katsayılar burada yoktur.
 */
import icerik from '@content/modules/sorumluluk/content.json'
import sabitler from '@content/core/rules/constants.json'
import normatif from '@content/core/knowledge/normatif.json'
import { BANTLAR, DURUMLAR, GEREKLILIKLER, KADEMELER, TARAF_AYARI, TURLER } from '../modules/kurum-tespit/veri'

export const TARAF_CINSLERI = [
  { id: 'surucu', ad: 'Sürücü' }, { id: 'yaya', ad: 'Yaya' }, { id: 'yolcu', ad: 'Yolcu' }, { id: 'kurum', ad: 'Kurum' }, { id: 'kurulus', ad: 'Kuruluş' },
] as const
export type TarafCinsi = (typeof TARAF_CINSLERI)[number]['id']
type Ezme = Record<string, string[]> | undefined

export interface KusurListesi {
  /** listOverrides anahtarı */
  id: string; grup: string; taraf?: TarafCinsi
  ad: string; bolum: string; yer: { ad: string; to: string }
  varsayilan: string[]
  /** Satırlı liste: her satırın anahtarı ve ekrandaki adı (sayısı sabit). Yoksa serbest liste. */
  satirlar?: { anahtar: string; etiket: string }[]
  uyari?: string
}

const SR = icerik, KC = sabitler.kacinma
const KISI: TarafCinsi[] = ['surucu', 'yaya', 'yolcu'], KURUM: TarafCinsi[] = ['kurum', 'kurulus'], HEPSI: TarafCinsi[] = [...KISI, ...KURUM]
const kurumMu = (t: TarafCinsi) => t === 'kurum' || t === 'kurulus'
export const cinsAdi = (t: TarafCinsi) => TARAF_CINSLERI.find((x) => x.id === t)!.ad
export const kusurKimligi = (grup: string, taraf?: TarafCinsi) => `kusur:${grup}${taraf ? `.${taraf}` : ''}`

/* ── Tarafa göre varsayılanlar ── */
const KISI_SOZU = { yaya: ['Yayanın', 'yayanın', 'Yaya', 'yaya'], yolcu: ['Yolcunun', 'yolcunun', 'Yolcu', 'yolcu'] } as const
/** Sürücü için yazılmış sorunun öznesini yaya / yolcu yapar (başka sözcüğe dokunmaz) */
const ozne = (s: string, t: 'yaya' | 'yolcu') => { const [Nin, nin, Ad, ad] = KISI_SOZU[t]; return s.replace(/Sürücünün/g, Nin).replace(/sürücünün|sürücnün/g, nin).replace(/Sürücü/g, Ad).replace(/sürücü/g, ad) }
const sorular = (t: TarafCinsi): string[] => (kurumMu(t) ? SR.sucunNevi.zilyetSorulari : t === 'surucu' ? SR.sucunNevi.surucuSorulari : SR.sucunNevi.surucuSorulari.map((s) => ozne(s, t as 'yaya' | 'yolcu')))

/** Kaza hareketi satırları: kodlar dosyadaki kaydın anahtarıdır, her tarafta aynıdır */
export const HAREKET_GRUPLARI = SR.kazaHareketi.gruplar.map((g, i) => ({ baslik: `g${i + 1}`, kodlar: g.maddeler.map((m) => m.kod) }))
const HAREKET_SATIRLARI = HAREKET_GRUPLARI.flatMap((g, i) => [{ anahtar: g.baslik, etiket: `${i + 1}. grup başlığı` }, ...g.kodlar.map((k) => ({ anahtar: k, etiket: `Madde ${k}` }))])
const hareketDuz = (gruplar: { baslik: string; maddeler: { metin: string }[] }[]) => gruplar.flatMap((g) => [g.baslik, ...g.maddeler.map((m) => m.metin)])
const HAREKETLER: Record<TarafCinsi, string[]> = {
  surucu: hareketDuz(SR.kazaHareketi.gruplar),
  yaya: ['1- Kaza anında durma eylemini vermek', 'Kaza mahallinde yerinde durarak nedensellik bağını durdurmak', 'Kaza mahallinde yerinde durarak nedensellik bağını durdurmak, sonra yürümeye devam etmek',
    '2- Kaza sonrası durma eylemini vermek', 'Kaza sonrası ileride durarak nedensellik bağını durdurmak', 'Kaza sonrası durur ancak olay yerinden ayrılır', 'Kaza sonrası durmadan yürümeye devam eder'],
  yolcu: ['1- Kaza anındaki yolcu hareketi', 'Kaza anında yerinde kalarak nedensellik bağını durdurmak', 'Kaza anında yerinde kalarak nedensellik bağını durdurmak, sonra yolculuğa devam etmek',
    '2- Kaza sonrasındaki yolcu hareketi', 'Kaza sonrası araçtan inip olay yerinde kalarak nedensellik bağını durdurmak', 'Kaza sonrası araçtan iner ancak olay yerinden ayrılır', 'Kaza sonrası araçtan inmeden yolculuğa devam eder'],
  kurum: hareketDuz(SR.kazaHareketi.kurumGruplari), kurulus: hareketDuz(SR.kazaHareketi.kurumGruplari),
}
const HAREKET_ADI: Record<TarafCinsi, string> = { surucu: SR.kazaHareketi.baslik, yaya: 'YAYA KAZA HAREKETLERİ', yolcu: 'YOLCU KAZA HAREKETLERİ', kurum: 'Kurum / zilyet hareketleri', kurulus: 'Kuruluş / zilyet hareketleri' }
const DELIL_ADI: Record<TarafCinsi, string> = { surucu: SR.kazaHareketi.delilBaslik, yaya: 'Yaya kaza hareketi inceleme delili', yolcu: 'Yolcu kaza hareketi inceleme delili', kurum: 'Kurum hareketi inceleme delili', kurulus: 'Kuruluş hareketi inceleme delili' }
const NEVI_ACIKLAMA = (t: TarafCinsi) => (t === 'surucu' ? SR.sucunNevi.aciklama : SR.sucunNevi.aciklama.replace('Normatif sürücü Kuralları', `Normatif ${cinsAdi(t).toLocaleLowerCase('tr-TR')} Kuralları`))

const NORMATIF_BASLIK: Record<TarafCinsi, string> = { surucu: 'Sürücü Normatif Kuralları', yaya: 'Yaya Normatif Kuralları', yolcu: 'Yolcu Normatif Kuralları', kurum: 'Kurum Normatif Kuralları (yol, işaretleme, çevre)', kurulus: 'Kuruluş Normatif Kuralları (elektrik, PTT panoları)' }
const YOL_ACIKLAMASI = 'Yol ve çevre düzenlemesinin uyması gereken kuralları madde madde işaretleyin; eksiklik puanları toplanır ve rapora girer.'
const NORMATIF_ACIKLAMA: Record<TarafCinsi, string> = {
  surucu: 'Sürücünün uyması gereken trafik kurallarını madde madde işaretleyin; ihlal puanları toplanır ve rapora girer.',
  yaya: 'Yayanın uyması gereken trafik kurallarını madde madde işaretleyin; ihlal puanları toplanır ve rapora girer.',
  yolcu: 'Yolcunun uyması gereken kuralları madde madde işaretleyin; ihlal puanları toplanır ve rapora girer.',
  kurum: YOL_ACIKLAMASI, kurulus: YOL_ACIKLAMASI,
}

/* ── Tanımlar ── */
// Bölüm adları numarasızdır: numara menüdeki sıradan gelir (layout/raporMenusu), kapatılan bölümle değişir
const NORMATIF = 'Normatif Kurallar', KACINMA = 'Kazadan Kaçınma', NEVI = 'Suçun Nevi ve Kaza Hareketleri', KANAAT = 'Tespit, Kanaat ve Kusur Oranları', TESPIT = 'Kurumlar ve Kuruluşlar', EKLER = 'Fotoğraflar ve Ekler'
export const KUSUR_BOLUMLERI = [EKLER, TESPIT, NORMATIF, KACINMA, NEVI, KANAAT]
const YOL: Record<string, string> = { [EKLER]: '/dosya/ekler', [TESPIT]: TARAF_AYARI.kurum.yol, [NORMATIF]: '/analiz/normatif', [KACINMA]: '/modul/kacinma', [NEVI]: '/modul/sucun-nevi', [KANAAT]: '/modul/sorumluluk' }
const RAPORDA = 'Bu metinler rapora da girer; değişiklik, bölüm rapora ekliyse eski dosyaların yeni çıktısında da görünür.'
const SABIT = 'Satırlar puana ve dosyadaki kayda bağlıdır: yalnız yazısı değişir. Anlamı değişen bir satır, eski dosyalarda verilmiş puanın da yeni yazıyla görünmesine yol açar.'

type Sozler = Record<string, [etiket: string, metin: string]>
const tanim = (grup: string, bolum: string, ad: string, govde: Pick<KusurListesi, 'varsayilan' | 'satirlar' | 'uyari'>, taraf?: TarafCinsi): KusurListesi => ({
  id: kusurKimligi(grup, taraf), grup, taraf, bolum, ad: taraf ? `${ad} — ${cinsAdi(taraf)}` : ad,
  yer: { ad: `${bolum}${taraf ? ` › ${cinsAdi(taraf)}` : ''}`, to: bolum === TESPIT && taraf === 'kurulus' ? TARAF_AYARI.kurulus.yol : `${YOL[bolum]}${taraf && (bolum === NORMATIF || bolum === KACINMA) ? `/${taraf}` : ''}` }, ...govde,
})
const sozler = (s: Sozler, uyari?: string) => ({ satirlar: Object.entries(s).map(([anahtar, [etiket]]) => ({ anahtar, etiket })), varsayilan: Object.values(s).map(([, m]) => m), uyari })
const sirali = (varsayilan: string[], etiket: (i: number) => string, uyari = SABIT) => ({ varsayilan, satirlar: varsayilan.map((_, i) => ({ anahtar: String(i), etiket: etiket(i) })), uyari })

export const KUSUR_LISTELERI: KusurListesi[] = [
  tanim('foto-cekim', EKLER, 'Fotoğraf çekim önerileri', { varsayilan: [
    'Kazanın, hasarın ve yolun bütün ayrıntıları görünsün: önce uzaktan genel görünümü, sonra yaklaşarak ayrıntıları çekmeye çalışın.',
    'Yol: her aracın geliş yönünden, sürücünün gördüğü doğrultuda; karşı yönden de çekin. Şeritler, çizgiler, levhalar ve ışıklar kareye girsin.',
    'Araçlar: son durdukları yerde, yolun kenarı ya da sabit bir nesneyle birlikte; ardından önden, arkadan ve iki yandan.',
    'Hasar: önce aracın o tarafının tamamı, sonra hasarlı yerin yakını. Plaka en az bir karede okunsun.',
    'İzler: fren izi, sıvı, cam ve parça dağılımını hem yakından hem yolla birlikte; mümkünse yanına metre koyarak çekin.',
    'Görüşü kapatan engelleri, yol bozukluğunu, eksik ya da silik işaretleri ve aydınlatmayı ayrıca çekin.',
    'Kamerayı düz tutun, net ve aydınlık çekin. Önce kendi güvenliğinizi alın; trafik akarken yola çıkmayın.',
  ], uyari: 'İlk satır her zaman görünür, ötekiler altında açılır. Rapora girmez.' }),
  // Kurumlar ve Kuruluşlar (modules/kurum-tespit): kalemler ve gereklilik matrisi Ayarlar › Katsayılar'da
  ...(['kurum', 'kurulus'] as const).flatMap((t) => [
    tanim('tespit-sayfa', TESPIT, 'Sayfa metinleri', sozler({
      aciklama: ['Sayfa açıklaması', t === 'kurum'
        ? 'Kaza yerindeki yol işaretlerini kesim türüne göre denetleyin: her işaretin gerekliliği kendiliğinden gelir; saha durumunu, olasılığı ve şiddeti girin. Öneriler Veri Girişi ile Yol ve Çevre Elemanları kartlarından gelir, siz uygulamadan yazılmaz.'
        : 'Pano, kazı, kapak, direk gibi tesislerin durumunu tesis türüne göre denetleyin; saha durumunu, olasılığı ve şiddeti girin. Öneriler Veri Girişi ile Yol ve Çevre Elemanları kartlarından gelir, siz uygulamadan yazılmaz.'],
      bos: ['Kayıt yokken görünen yazı', t === 'kurum' ? 'Yolun yapımından, bakımından ya da işaretlenmesinden sorumlu kurumu ekleyerek başlayın.' : 'Kaza yerindeki tesisin ya da çalışmanın sahibi kuruluşu ekleyerek başlayın.'],
      raporBaslik: ['Rapor bölümünün başlığı', t === 'kurum' ? 'Kurumlar — Yol İşaretleme ve Donatı Tespiti' : 'Kuruluşlar — Tesis ve Çalışma Alanı Tespiti'],
      not: ['Rapor bölümünün sonundaki not', 'Puan, olasılık (1–5) ile şiddetin (1–5) çarpımıdır (ST-02 güvenlik istem şiddeti, 1–25); yalnız eksik ya da uygunsuz kaydedilen kalemlere verilmiştir.'],
    }, 'Rapor başlığının numarasını sistem verir.'), t),
    tanim('tespit-ad', TESPIT, 'Önerilen adlar', { varsayilan: t === 'kurum'
      ? ['Karayolları Genel Müdürlüğü', 'Büyükşehir Belediyesi', 'İlçe Belediyesi', 'Belediye', 'İl Özel İdaresi', 'Köy Tüzel Kişiliği', 'Yol yapım / bakım yüklenicisi']
      : ['Elektrik dağıtım şirketi', 'Doğal gaz dağıtım şirketi', 'Su ve kanalizasyon idaresi', 'Telekomünikasyon şirketi', 'PTT', 'TCDD', 'Altyapı yüklenicisi', 'Reklam / açık hava ilan şirketi'], uyari: 'Ad kutusunda öneri olarak çıkar; başka bir ad da yazılabilir.' }, t),
    // Dağıtım şirketi → il: enerjiatlasi.com/elektrik-dagitim-sirketleri (27.12.2026). Karayolları bölgelerinin illeri doğrulanamadığından bölge yazılmadı.
    tanim('tespit-yetkili', TESPIT, 'Kaza yerine göre yetkililer', { varsayilan: t === 'kurum'
      ? ['Karayolları Genel Müdürlüğü: her il', '{il} Büyükşehir Belediyesi: büyükşehir', '{ilçe} Belediyesi: her il', '{il} İl Özel İdaresi: büyükşehir dışı']
      : ['BEDAŞ: İstanbul (Avrupa yakası)', 'AYEDAŞ: İstanbul (Anadolu yakası)', 'Toroslar EDAŞ: Adana, Gaziantep, Mersin, Hatay, Osmaniye, Kilis', 'Başkent EDAŞ: Ankara, Zonguldak, Kastamonu, Kırıkkale, Karabük, Çankırı, Bartın', 'Dicle EDAŞ: Şanlıurfa, Diyarbakır, Mardin, Batman, Şırnak, Siirt', 'Gediz EDAŞ: İzmir, Manisa', 'Uludağ EDAŞ: Bursa, Balıkesir, Çanakkale, Yalova', 'MEDAŞ: Konya, Aksaray, Niğde, Nevşehir, Karaman, Kırşehir', 'SEDAŞ: Kocaeli, Sakarya, Düzce, Bolu', 'YEDAŞ: Samsun, Ordu, Çorum, Amasya, Sinop', 'Aydem EDAŞ: Aydın, Denizli, Muğla', 'Akdeniz EDAŞ: Antalya, Isparta, Burdur', 'OEDAŞ: Eskişehir, Afyonkarahisar, Kütahya, Uşak, Bilecik', 'Aras EDAŞ: Erzurum, Ağrı, Kars, Erzincan, Iğdır, Ardahan, Bayburt', 'VEDAŞ: Van, Muş, Bitlis, Hakkari', 'Çoruh EDAŞ: Trabzon, Giresun, Rize, Artvin, Gümüşhane', 'Fırat EDAŞ: Malatya, Elazığ, Bingöl, Tunceli', 'AKEDAŞ: Kahramanmaraş, Adıyaman', 'ÇEDAŞ: Sivas, Tokat, Yozgat', 'TREDAŞ: Tekirdağ, Kırklareli, Edirne', 'KCETAŞ: Kayseri', 'PTT: her il'],
      uyari: 'Her satır "Ad: iller" biçimindedir; kaza iline uyanlar sayfada tek tıkla eklenir. İl adı yerine "her il", "büyükşehir" ya da "büyükşehir dışı" yazılabilir; adda {il} ve {ilçe} kullanılabilir. Örnek: Karayolları 4. Bölge Müdürlüğü: Ankara' }, t),
    tanim('tespit-tur', TESPIT, TARAF_AYARI[t].secim, sirali(TURLER[t].map((x) => x.ad), (i) => TURLER[t][i].ad, `${SABIT} ${RAPORDA}`), t),
    tanim('tespit-tur-not', TESPIT, `${TARAF_AYARI[t].secim}: risk notu`, sirali(TURLER[t].map((x) => x.not), (i) => TURLER[t][i].ad, 'Tür seçilince altında görünür; rapora girmez.'), t),
    tanim('tespit-metin', TESPIT, 'Hazır mütalaa cümleleri', sozler({
      giris: ['Giriş (ad girildiyse)', '{ad} yönünden incelenen yer, {tür} olarak değerlendirilmiştir.'], girisAdsiz: ['Giriş (ad yoksa)', 'İncelenen yer, {tür} olarak değerlendirilmiştir.'],
      sayim: ['Kalem sayıları', 'Bu tür için zorunlu ya da önerilen {kapsam} kalemden {incelenen} tanesinin saha durumu kaydedilmiş; {uygun} kalem uygun, {uygunsuz} kalem eksik ya da uygunsuz bulunmuştur.'],
      liste: ['Eksik ve uygunsuz kalemler', 'Eksik ya da uygunsuz kalemler: {liste}.'], tamam: ['Hepsi uygunsa', 'Zorunlu {zorunlu} kalemin tamamı karşılanmıştır; periyodik bakım ve denetim yeterlidir.'],
      belirsiz: ['Bakılmamış zorunlu kalem varsa', 'Zorunlu {belirsiz} kalemin durumu aranmamış ya da kaydedilmemiştir; bu kalemler hakkında tespit yapılmamıştır.'],
      puan: ['Puan (ardından kademe metni gelir)', 'Güvenlik istem şiddeti en çok {puan} puandır ({düzey}).'], puansiz: ['Puan verilmediyse', 'Olasılık ve şiddet girilmediğinden müdahale kademesi belirlenmemiştir.'],
      proje: ['Proje eşiği (ardından 4. kademe metni gelir)', 'Bildirilen değerler proje eşiğini aşmaktadır: {gerekçe}.'],
      son: ['Son cümle', 'Bu değerlendirme teknik tespittir; kusur oranı ve hukuki sorumluluk mahkemenin takdirindedir.'],
      hesap: ['Puan hesabı (istenirse en sona eklenir)', 'Kalem puanlarının toplamı {toplam}, katsayı {katsayı} alınarak kusur puanı {kusur} olarak hesaplanmıştır.'],
    }, `Süslü parantezli sözcüklerin yerine değerler gelir; aynen bırakın. ${RAPORDA}`), t),
  ]),
  tanim('tespit-durum', TESPIT, 'Saha durumları', { ...sirali(DURUMLAR.map((d) => d.ad), (i) => DURUMLAR[i].ad, `İlk satır uygun, son satır aranmadı sayılır; ötekiler eksik ya da uygunsuz sayılıp puan alır. ${SABIT} ${RAPORDA}`) }),
  tanim('tespit-gereklilik', TESPIT, 'Gereklilik adları', sirali(GEREKLILIKLER.map((g) => g.ad), (i) => GEREKLILIKLER[i].ad, `${SABIT} ${RAPORDA}`)),
  tanim('tespit-bant', TESPIT, 'Düzey adları', sirali(BANTLAR.map((b) => b.ad), (i) => `${BANTLAR[i].min}–${BANTLAR[i].max} puan`, `${SABIT} ${RAPORDA}`)),
  tanim('tespit-bant-anlam', TESPIT, 'Düzeylerin anlamı', sirali(BANTLAR.map((b) => b.anlam), (i) => `${BANTLAR[i].min}–${BANTLAR[i].max} puan`, 'Sayfadaki puan cetvelinde görünür; rapora girmez.')),
  tanim('tespit-kademe', TESPIT, 'Müdahale kademeleri', sirali(KADEMELER.map((k) => k.ad), (i) => `${i + 1}. kademe`, `${SABIT} ${RAPORDA}`)),
  tanim('tespit-kademe-metin', TESPIT, 'Kademelerin mütalaa cümlesi', sirali(KADEMELER.map((k) => k.metin), (i) => `${i + 1}. kademe`, RAPORDA)),
  // Normatif Kurallar
  ...HEPSI.map((t) => tanim('normatif', NORMATIF, 'Başlık ve açıklamalar', sozler({
    baslik: ['Panel başlığı', NORMATIF_BASLIK[t]], aciklama: ['Başlığın altındaki açıklama', NORMATIF_ACIKLAMA[t]], ornek: ['Mütalaa kutusundaki örnek', 'Yapılan incelemede normatif kurallar yukarıda çıkartılmıştır…'],
  }), t)),
  tanim('normatif-sayfa', NORMATIF, 'Sayfa açıklaması', sozler({ aciklama: ['Sayfa açıklaması', 'Tarafların uyması gereken kuralları madde madde işaretleyin. İhlal puanları kazadan kaçınma senaryolarına ve kusur oranlarına aktarılır, rapora ayrı bölüm olarak girer.'] })),
  tanim('normatif-seviye', NORMATIF, 'Seviye adları (ölçekli listeler)', sirali(normatif.seviyeler.map((s) => s.ad), (i) => `Seviye ${normatif.seviyeler[i].deger}`, `${SABIT} ${RAPORDA}`)),
  // Kazadan Kaçınma
  ...KISI.map((t) => tanim('senaryo', KACINMA, 'Kaçınma manevraları', sirali(KC.senaryolar, (i) => `${i + 1}. manevra`, `${t === 'surucu' ? 'Normatif kurallar bu sıraya göre manevralara dağıtılır (Katsayılar › Kazadan Kaçınma normatif eşlemesi). ' : ''}${SABIT} ${RAPORDA}`), t)),
  ...KURUM.flatMap((t) => [
    tanim('kurum-senaryo', KACINMA, 'Kaçınma senaryoları', sirali(KC.kurumSenaryolar.map((s) => s.ad), (i) => `Puan ${KC.kurumSenaryolar[i].puan}`), t),
    tanim('kurum-senaryo-aciklama', KACINMA, 'Kaçınma senaryolarının açıklamaları', sirali(KC.kurumSenaryolar.map((s) => s.aciklama), (i) => `Puan ${KC.kurumSenaryolar[i].puan}`, 'Senaryo seçilince altında görünen açıklama; rapora girmez.'), t),
  ]),
  tanim('kacinma-sayfa', KACINMA, 'Sayfa metinleri', sozler({
    aciklama: ['Sayfa açıklaması', 'Temel kusur puanı sürücünün normatif kural toplamından otomatik gelir; elle girilirse o kullanılır. İhlal edilen normatif maddeler eşlendikleri kaçınma senaryolarına dağıtılır ve senaryo puanı önerilir (bilirkişi uygular). Kaçınma sonucu Tespit, Kanaat ve Kusur Oranları sayfasına aktarılır.'],
    kurumBos: ['Kurum eklenmemişken görünen yazı', 'Kayıt eklenmedi. Yol, işaretleme ya da bakım sorumluluğu incelenen belediye, müteahhit firma gibi kurumları buradan ekleyin.'],
    kurumOrnek: ['Kurum mütalaası kutusundaki örnek', 'Tehlike mütalaası (19!G88)'],
    raporBaslik: ['Rapor başlığı (yalnız sürücü)', 'SÜRÜCÜ KAZADAN KAÇINMA HESAPLAMASI (MÜTALAA)'], raporBaslikTaraflar: ['Rapor başlığı (yaya ya da yolcu da varsa)', 'KAZADAN KAÇINMA HESAPLAMASI (MÜTALAA)'],
  }, 'Rapor başlıkları A4 ve Word çıktısında görünür.')),
  // Suçun Nevi
  ...HEPSI.flatMap((t) => [
    tanim('nevi-soru', NEVI, 'Suçun nevi soruları', sirali(sorular(t), (i) => `${i + 1}. soru`), t),
    tanim('hareket', NEVI, 'Kaza hareketleri', { varsayilan: HAREKETLER[t], satirlar: HAREKET_SATIRLARI, uyari: SABIT }, t),
    tanim('hareket-olcek', NEVI, 'Kaza hareketi puan adları', sirali(kurumMu(t) ? SR.kazaHareketi.kurumOlcek : SR.kazaHareketi.surucuOlcek, (i) => `Puan ${5 - i}`), t),
    tanim('delil', NEVI, 'İnceleme delilleri', { varsayilan: SR.kazaHareketi.delilSecenekleri, uyari: 'Silinen ya da adı değişen delil, işaretlendiği dosyalarda «listede yok» notuyla kalır.' }, t),
    tanim('nevi-metin', NEVI, 'Başlık ve açıklamalar', sozler({
      nevi: ['Suçun nevi başlığı', SR.sucunNevi.baslik], aciklama: ['Suçun nevi açıklaması', NEVI_ACIKLAMA(t)], hareket: ['Kaza hareketleri başlığı', HAREKET_ADI[t]], talimat: ['Kaza hareketleri açıklaması', SR.kazaHareketi.talimat], delil: ['Delil satırının başlığı', DELIL_ADI[t]],
    }), t),
  ]),
  tanim('nevi-olcek', NEVI, 'Suçun nevi puan adları', sirali(SR.sucunNevi.olcek.map((o) => o.ad), (i) => `Puan ${SR.sucunNevi.olcek[i].puan}`)),
  tanim('nevi-sinif', NEVI, 'Suçun nevi sınıf adları', sirali(SR.carpan.siniflar.map((s) => s.ad), (i) => `${SR.carpan.siniflar[i].min}–${SR.carpan.siniflar[i].max} puan`, `${SABIT} ${RAPORDA}`)),
  tanim('nevi-sayfa', NEVI, 'Sayfa açıklaması', sozler({ aciklama: ['Sayfa açıklaması', 'Her taraf için suçun nevi sorularını ve kaza hareketlerini puanlayın. Sonuç, Tespit, Kanaat ve Kusur Oranları sayfasındaki oranların çarpanını belirler.'] })),
  // Tespit, Kanaat
  tanim('siddet', KANAAT, 'Şiddet düzeyleri', sirali(SR.siddet.etiketler, (i) => `Düzey ${i + 1}`, `${SABIT} ${RAPORDA}`)),
  tanim('siddet-sonuc', KANAAT, 'Şiddet karşılaştırma sonuçları', sirali(SR.siddet.karsilastirma, (i) => ['Ülke = oluşum', 'Ülke > oluşum', 'Ülke < oluşum'][i], `${SABIT} ${RAPORDA}`)),
  tanim('mutalaa-ornek', KANAAT, 'Taraf mütalaası örnekleri', { satirlar: TARAF_CINSLERI.map((t) => ({ anahtar: t.id, etiket: t.ad })), varsayilan: TARAF_CINSLERI.map((t) => `${t.ad}; somut olayın gerçekleşme koşullarına ilişkin …`), uyari: 'Boş mütalaa kutusunda soluk görünen örnek; rapora girmez.' }),
  tanim('kanaat-sayfa', KANAAT, 'Sayfa metinleri', sozler({
    aciklama: ['Sayfa açıklaması', 'Normatif kurallar (SRNK) → kazadan kaçınma (SKKİ) → suçun nevi ve kaza hareketleri çarpanı (TKSR) → şiddet düzeyi (KŞDZ) → kanaat ve oran (KNAT). Hesap bilgi amaçlıdır; son oranı bilirkişi verir.'],
    kanaat: ['Taraflar tablosunun başlığı', `${SR.kanaat.baslik} — taraflar ve oranlar`], siddetIpucu: ['Şiddet etkenliği ipucu', `${SR.carpan.notlar[0].slice(0, 160)}…`],
    genelOrnek: ['Genel mütalaa kutusundaki örnek', 'Yapılan inceleme sonucunda …'], tck137Baslik: ['TCK 137 başlığı', SR.hukuk.tck137Baslik], riskNotu: ['Risk notu', SR.kanaat.riskNotu], neviNotu: ['Sayfa sonu notu', SR.sucunNevi.not],
  })),
  tanim('kanaat-rapor', KANAAT, 'Rapor metinleri', sozler({
    baslik: ['Rapor bölümünün başlığı', 'KUSUR ORANLARI VE MÜTALAA'], ulke: ['Ülke geneli şiddet başlığı', SR.siddet.ulkeBaslik], olusum: ['Oluşuma göre şiddet başlığı', SR.siddet.olusumBaslik],
    s1: ['Tablo: 1. sütun', 'Sorumlu taraf'], s2: ['Tablo: 2. sütun', 'Suçun nevi'], s3: ['Tablo: 3. sütun', 'Kanaat puanı'], s4: ['Tablo: 4. sütun', 'Kusur oranı'], s5: ['Tablo: 5. sütun', 'Kusur durumu'],
    hesaplanan: ['Son oran girilmediyse not', 'Oranlar hesaplanan değerlerdir; bilirkişi son oranları girilmemiştir.'], hakim: ['Hâkim takdiri notu', SR.kanaat.hakimNotu], takdir: ['Bölüm sonu notu', 'Bu değerlendirme bilgi amaçlıdır; kusur oranının takdiri mahkemeye aittir.'],
  }, RAPORDA)),
  tanim('tck22', KANAAT, 'TCK 22 metni', { varsayilan: SR.hukuk.tck22, uyari: 'Kanun metnidir; yürürlükteki hâliyle karşılaştırarak değiştirin. Rapora girmez.' }),
  tanim('tck137', KANAAT, 'TCK 137 metni', { varsayilan: SR.hukuk.tck137, uyari: 'Kanun metnidir; yürürlükteki hâliyle karşılaştırarak değiştirin. Rapora girmez.' }),
]
const KIMLIKLE = new Map(KUSUR_LISTELERI.map((l) => [l.id, l]))
export const kusurListesi = (id: string): KusurListesi | undefined => KIMLIKLE.get(id)
/** Aynı listenin öteki tarafları (düzenleme ekranındaki sekmeler) */
export const kardesListeler = (l: KusurListesi): KusurListesi[] => (l.taraf ? KUSUR_LISTELERI.filter((x) => x.grup === l.grup) : [])

/* ── Okuma ── */
/** Listenin geçerli metinleri. Satırlı listede uzunluk hep paketteki kadardır; boş satır varsayılanı gösterir. */
export function gecerliMetinler(l: KusurListesi, ezme: Ezme): string[] {
  const o = ezme?.[l.id]
  if (!Array.isArray(o)) return l.varsayilan
  if (l.satirlar) return l.varsayilan.map((v, i) => String(o[i] ?? '').trim() || v)
  return [...new Set(o.map((x) => String(x).trim()).filter(Boolean))]
}
export function kusurMetni(ezme: Ezme, grup: string, taraf?: TarafCinsi): string[] {
  const l = KIMLIKLE.get(kusurKimligi(grup, taraf))
  if (!l) throw new Error(`Tanımsız metin listesi: ${kusurKimligi(grup, taraf)}`)
  return gecerliMetinler(l, ezme)
}
/** Satırlı listenin metinleri anahtarlarıyla */
export function kusurSozleri(ezme: Ezme, grup: string, taraf?: TarafCinsi): Record<string, string> {
  const m = kusurMetni(ezme, grup, taraf)
  return Object.fromEntries((KIMLIKLE.get(kusurKimligi(grup, taraf))!.satirlar ?? []).map((s, i) => [s.anahtar, m[i]]))
}

/* ── Yazma ── */
/** Düzenlemeyi katmana yazar; paketle aynı kalırsa düzenlemeyi kaldırır. */
export function kusurYaz(ezme: Record<string, string[]>, id: string, metinler: string[] | undefined): Record<string, string[]> {
  const l = KIMLIKLE.get(id), o = { ...ezme }
  if (!l || !metinler || (metinler.length === l.varsayilan.length && metinler.every((m, i) => m === l.varsayilan[i]))) delete o[id]
  else o[id] = metinler
  return o
}
