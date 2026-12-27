/**
 * Raporun 7–10. bölümlerinde (Normatif Kurallar, Kazadan Kaçınma, Suçun Nevi ve Kaza Hareketleri, Tespit / Kanaat / Kusur Oranları)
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
const B7 = '7. Normatif Kurallar', B8 = '8. Kazadan Kaçınma', B9 = '9. Suçun Nevi ve Kaza Hareketleri', B10 = '10. Tespit, Kanaat ve Kusur Oranları'
export const KUSUR_BOLUMLERI = [B7, B8, B9, B10]
const YOL: Record<string, string> = { [B7]: '/analiz/normatif', [B8]: '/modul/kacinma', [B9]: '/modul/sucun-nevi', [B10]: '/modul/sorumluluk' }
const RAPORDA = 'Bu metinler rapora da girer; değişiklik, bölüm rapora ekliyse eski dosyaların yeni çıktısında da görünür.'
const SABIT = 'Satırlar puana ve dosyadaki kayda bağlıdır: yalnız yazısı değişir. Anlamı değişen bir satır, eski dosyalarda verilmiş puanın da yeni yazıyla görünmesine yol açar.'

type Sozler = Record<string, [etiket: string, metin: string]>
const tanim = (grup: string, bolum: string, ad: string, govde: Pick<KusurListesi, 'varsayilan' | 'satirlar' | 'uyari'>, taraf?: TarafCinsi): KusurListesi => ({
  id: kusurKimligi(grup, taraf), grup, taraf, bolum, ad: taraf ? `${ad} — ${cinsAdi(taraf)}` : ad,
  yer: { ad: `${bolum}${taraf ? ` › ${cinsAdi(taraf)}` : ''}`, to: `${YOL[bolum]}${taraf && (bolum === B7 || bolum === B8) ? `/${taraf}` : ''}` }, ...govde,
})
const sozler = (s: Sozler, uyari?: string) => ({ satirlar: Object.entries(s).map(([anahtar, [etiket]]) => ({ anahtar, etiket })), varsayilan: Object.values(s).map(([, m]) => m), uyari })
const sirali = (varsayilan: string[], etiket: (i: number) => string, uyari = SABIT) => ({ varsayilan, satirlar: varsayilan.map((_, i) => ({ anahtar: String(i), etiket: etiket(i) })), uyari })

export const KUSUR_LISTELERI: KusurListesi[] = [
  // 7
  ...HEPSI.map((t) => tanim('normatif', B7, 'Başlık ve açıklamalar', sozler({
    baslik: ['Panel başlığı', NORMATIF_BASLIK[t]], aciklama: ['Başlığın altındaki açıklama', NORMATIF_ACIKLAMA[t]], ornek: ['Mütalaa kutusundaki örnek', 'Yapılan incelemede normatif kurallar yukarıda çıkartılmıştır…'],
  }), t)),
  tanim('normatif-sayfa', B7, 'Sayfa açıklaması', sozler({ aciklama: ['Sayfa açıklaması', 'Tarafların uyması gereken kuralları madde madde işaretleyin. İhlal puanları kazadan kaçınma senaryolarına ve kusur oranlarına aktarılır, rapora 7. bölüm olarak girer.'] })),
  tanim('normatif-seviye', B7, 'Seviye adları (ölçekli listeler)', sirali(normatif.seviyeler.map((s) => s.ad), (i) => `Seviye ${normatif.seviyeler[i].deger}`, `${SABIT} ${RAPORDA}`)),
  // 8
  ...KISI.map((t) => tanim('senaryo', B8, 'Kaçınma manevraları', sirali(KC.senaryolar, (i) => `${i + 1}. manevra`, `${t === 'surucu' ? 'Normatif kurallar bu sıraya göre manevralara dağıtılır (Katsayılar › Kazadan Kaçınma normatif eşlemesi). ' : ''}${SABIT} ${RAPORDA}`), t)),
  ...KURUM.flatMap((t) => [
    tanim('kurum-senaryo', B8, 'Kaçınma senaryoları', sirali(KC.kurumSenaryolar.map((s) => s.ad), (i) => `Puan ${KC.kurumSenaryolar[i].puan}`), t),
    tanim('kurum-senaryo-aciklama', B8, 'Kaçınma senaryolarının açıklamaları', sirali(KC.kurumSenaryolar.map((s) => s.aciklama), (i) => `Puan ${KC.kurumSenaryolar[i].puan}`, 'Senaryo seçilince altında görünen açıklama; rapora girmez.'), t),
  ]),
  tanim('kacinma-sayfa', B8, 'Sayfa metinleri', sozler({
    aciklama: ['Sayfa açıklaması', 'Temel kusur puanı sürücünün normatif kural toplamından otomatik gelir; elle girilirse o kullanılır. İhlal edilen normatif maddeler eşlendikleri kaçınma senaryolarına dağıtılır ve senaryo puanı önerilir (bilirkişi uygular). Kaçınma sonucu 10. Tespit, Kanaat ve Kusur Oranları sayfasına aktarılır.'],
    kurumBos: ['Kurum eklenmemişken görünen yazı', 'Kayıt eklenmedi. Yol, işaretleme ya da bakım sorumluluğu incelenen belediye, müteahhit firma gibi kurumları buradan ekleyin.'],
    kurumOrnek: ['Kurum mütalaası kutusundaki örnek', 'Tehlike mütalaası (19!G88)'],
    raporBaslik: ['Rapor başlığı (yalnız sürücü)', 'SÜRÜCÜ KAZADAN KAÇINMA HESAPLAMASI (MÜTALAA)'], raporBaslikTaraflar: ['Rapor başlığı (yaya ya da yolcu da varsa)', 'KAZADAN KAÇINMA HESAPLAMASI (MÜTALAA)'],
  }, 'Rapor başlıkları A4 ve Word çıktısında görünür.')),
  // 9
  ...HEPSI.flatMap((t) => [
    tanim('nevi-soru', B9, 'Suçun nevi soruları', sirali(sorular(t), (i) => `${i + 1}. soru`), t),
    tanim('hareket', B9, 'Kaza hareketleri', { varsayilan: HAREKETLER[t], satirlar: HAREKET_SATIRLARI, uyari: SABIT }, t),
    tanim('hareket-olcek', B9, 'Kaza hareketi puan adları', sirali(kurumMu(t) ? SR.kazaHareketi.kurumOlcek : SR.kazaHareketi.surucuOlcek, (i) => `Puan ${5 - i}`), t),
    tanim('delil', B9, 'İnceleme delilleri', { varsayilan: SR.kazaHareketi.delilSecenekleri, uyari: 'Silinen ya da adı değişen delil, işaretlendiği dosyalarda «listede yok» notuyla kalır.' }, t),
    tanim('nevi-metin', B9, 'Başlık ve açıklamalar', sozler({
      nevi: ['Suçun nevi başlığı', SR.sucunNevi.baslik], aciklama: ['Suçun nevi açıklaması', NEVI_ACIKLAMA(t)], hareket: ['Kaza hareketleri başlığı', HAREKET_ADI[t]], talimat: ['Kaza hareketleri açıklaması', SR.kazaHareketi.talimat], delil: ['Delil satırının başlığı', DELIL_ADI[t]],
    }), t),
  ]),
  tanim('nevi-olcek', B9, 'Suçun nevi puan adları', sirali(SR.sucunNevi.olcek.map((o) => o.ad), (i) => `Puan ${SR.sucunNevi.olcek[i].puan}`)),
  tanim('nevi-sinif', B9, 'Suçun nevi sınıf adları', sirali(SR.carpan.siniflar.map((s) => s.ad), (i) => `${SR.carpan.siniflar[i].min}–${SR.carpan.siniflar[i].max} puan`, `${SABIT} ${RAPORDA}`)),
  tanim('nevi-sayfa', B9, 'Sayfa açıklaması', sozler({ aciklama: ['Sayfa açıklaması', 'Her taraf için suçun nevi sorularını ve kaza hareketlerini puanlayın. Sonuç, 10. sayfadaki kusur oranlarının çarpanını belirler.'] })),
  // 10
  tanim('siddet', B10, 'Şiddet düzeyleri', sirali(SR.siddet.etiketler, (i) => `Düzey ${i + 1}`, `${SABIT} ${RAPORDA}`)),
  tanim('siddet-sonuc', B10, 'Şiddet karşılaştırma sonuçları', sirali(SR.siddet.karsilastirma, (i) => ['Ülke = oluşum', 'Ülke > oluşum', 'Ülke < oluşum'][i], `${SABIT} ${RAPORDA}`)),
  tanim('mutalaa-ornek', B10, 'Taraf mütalaası örnekleri', { satirlar: TARAF_CINSLERI.map((t) => ({ anahtar: t.id, etiket: t.ad })), varsayilan: TARAF_CINSLERI.map((t) => `${t.ad}; somut olayın gerçekleşme koşullarına ilişkin …`), uyari: 'Boş mütalaa kutusunda soluk görünen örnek; rapora girmez.' }),
  tanim('kanaat-sayfa', B10, 'Sayfa metinleri', sozler({
    aciklama: ['Sayfa açıklaması', 'Normatif kurallar (SRNK) → kazadan kaçınma (SKKİ) → suçun nevi ve kaza hareketleri çarpanı (TKSR) → şiddet düzeyi (KŞDZ) → kanaat ve oran (KNAT). Hesap bilgi amaçlıdır; son oranı bilirkişi verir.'],
    kanaat: ['Taraflar tablosunun başlığı', `${SR.kanaat.baslik} — taraflar ve oranlar`], siddetIpucu: ['Şiddet etkenliği ipucu', `${SR.carpan.notlar[0].slice(0, 160)}…`],
    genelOrnek: ['Genel mütalaa kutusundaki örnek', 'Yapılan inceleme sonucunda …'], tck137Baslik: ['TCK 137 başlığı', SR.hukuk.tck137Baslik], riskNotu: ['Risk notu', SR.kanaat.riskNotu], neviNotu: ['Sayfa sonu notu', SR.sucunNevi.not],
  })),
  tanim('kanaat-rapor', B10, 'Rapor metinleri', sozler({
    baslik: ['Rapor bölümünün başlığı', 'KUSUR ORANLARI VE MÜTALAA'], ulke: ['Ülke geneli şiddet başlığı', SR.siddet.ulkeBaslik], olusum: ['Oluşuma göre şiddet başlığı', SR.siddet.olusumBaslik],
    s1: ['Tablo: 1. sütun', 'Sorumlu taraf'], s2: ['Tablo: 2. sütun', 'Suçun nevi'], s3: ['Tablo: 3. sütun', 'Kanaat puanı'], s4: ['Tablo: 4. sütun', 'Kusur oranı'], s5: ['Tablo: 5. sütun', 'Kusur durumu'],
    hesaplanan: ['Son oran girilmediyse not', 'Oranlar hesaplanan değerlerdir; bilirkişi son oranları girilmemiştir.'], hakim: ['Hâkim takdiri notu', SR.kanaat.hakimNotu], takdir: ['Bölüm sonu notu', 'Bu değerlendirme bilgi amaçlıdır; kusur oranının takdiri mahkemeye aittir.'],
  }, RAPORDA)),
  tanim('tck22', B10, 'TCK 22 metni', { varsayilan: SR.hukuk.tck22, uyari: 'Kanun metnidir; yürürlükteki hâliyle karşılaştırarak değiştirin. Rapora girmez.' }),
  tanim('tck137', B10, 'TCK 137 metni', { varsayilan: SR.hukuk.tck137, uyari: 'Kanun metnidir; yürürlükteki hâliyle karşılaştırarak değiştirin. Rapora girmez.' }),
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
