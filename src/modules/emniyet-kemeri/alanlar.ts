/**
 * Emniyet Kemeri İncelemesi — sorular, puanlar ve seçenekler (kaynak: "3.7 EĞİTİM 012 EMNİYET KEMERİ", "kemer" sayfası; docs tutarsızlık #66–70).
 * Veri kişide durur: suruculer[i].kemer / yolcular[i].kemer. Soru kimlikleri kayıtlı dosyalarda geçer, değiştirilmez.
 * Ağır bağımlılık içermez.
 */
export const KEMER_MODUL_ID = 'emniyet-kemeri'
export const CEVAPLAR = ['Evet', 'Hayır', 'Belirlenemedi'] as const
export type Cevap = (typeof CEVAPLAR)[number]
export type KisiTuru = 'suruculer' | 'yolcular'

export const DURUMLAR = [{ id: 'yetiskin', ad: 'Yetişkin' }, { id: 'hamile', ad: 'Hamile / yaralı taşınan' }, { id: 'cocuk', ad: 'Çocuk (çocuk koltuğu)' }] as const
export type KisiDurumu = (typeof DURUMLAR)[number]['id']

export type BolumId = 'nokta' | 'mekanik' | 'kullanim' | 'hamileNokta' | 'hamileKullanim' | 'cocukNokta' | 'cocukKullanim' | 'cocukHareket'
/** risk: kusur gösteren cevap · puan: kusurda Excel'deki risk puanı · kusur: kusur cevabının rapordaki adı */
export interface Soru { id: string; metin: string; risk: 'Evet' | 'Hayır'; puan: number; kusur: string }
const s = (id: string, metin: string, puan: number, kusur: string, risk: Soru['risk'] = 'Hayır'): Soru => ({ id, metin, risk, puan, kusur })

/** sistem: donanımın durumu · bicim: kişinin kemeri kullanma biçimi (takılı olduğu kabulüyle) */
export const BOLUMLER: Record<BolumId, { baslik: string; tur: 'sistem' | 'bicim'; sorular: Soru[] }> = {
  nokta: { baslik: 'Bağlantı noktaları', tur: 'sistem', sorular: [
    s('n1', '1. nokta: yan direk bağlantısı sağlam mı?', 25, 'yan direk bağlantısı kusurlu'),
    s('n2', '2. nokta: koltuk – şase alt bağlantısı sağlam mı?', 25, 'koltuk – şase alt bağlantısı kusurlu'),
    s('n3', '3. nokta: yan direk – şase bağlantısı sağlam mı?', 25, 'yan direk – şase bağlantısı kusurlu'),
  ] },
  mekanik: { baslik: 'Kayış, sarma ve kilit düzeneği', tur: 'sistem', sorular: [
    s('m1', 'Kayış (dokuma) kullanılabilir durumda mı?', 22, 'kayış kullanılamaz durumda'),
    s('m2', 'Kemer kendiliğinden geri sarıyor mu?', 11, 'geri sarma düzeneği çalışmıyor'),
    s('m3', 'Kemer hızlı çekildiğinde kilitleniyor mu?', 13, 'hızlı çekildiğinde kilitlenmiyor'),
    s('m4', 'Kilit tokası işlevini görüyor mu?', 12, 'kilit tokası işlevini görmüyor'),
    s('m5', 'Hızlı çekildiği hâlde kilitlenmeden ileri geri hareket ediyor mu?', 12, 'kilitlenmeden ileri geri hareket ediyor', 'Evet'),
    s('m6', 'Yavaş çekildiğinde son noktasına kadar açılıyor mu?', 19, 'son noktasına kadar açılmıyor'),
  ] },
  kullanim: { baslik: 'Kullanım biçimi', tur: 'bicim', sorular: [
    s('k1', 'Alt kayış leğen kemiğini sarıyor mu?', 6, 'alt kayış leğen kemiğini sarmıyor'),
    s('k2', 'Kemer ile vücut arasında bir cisim var mı?', 14, 'kemer ile vücut arasında cisim var', 'Evet'),
    s('k3', 'Kemer vücudu sıkıca sarıyor mu?', 9, 'kemer vücudu sıkıca sarmıyor'),
    s('k4', 'Kemer kişiyi koltuğa bağlayarak ileri hareketini önlüyor mu?', 12, 'ileri hareketi önlemiyor'),
    s('k5', 'Yük, kayış boyunca vücuda yayılıyor mu?', 4, 'yük vücuda yayılmıyor'),
    s('k6', 'Omuz kayışı göğüs kemiği üzerinden çapraz geçiyor mu?', 13, 'omuz kayışı göğüsten çapraz geçmiyor'),
    s('k7', 'Kayış koltuk altından geçirilerek göğüs kafesindeki organlar riske atılmış mı?', 15, 'kayış koltuk altından geçirilmiş', 'Evet'),
  ] },
  hamileNokta: { baslik: 'Bağlantı noktaları (4 nokta)', tur: 'sistem', sorular: [
    s('h1', '1. nokta: araç kasası alt şase bağlantısı (ana aparat) sağlam mı?', 24, 'alt şase bağlantısı kusurlu'),
    s('h2', '2. nokta: araç kasası yan direk bağlantısı (oynar aparat) sağlam mı?', 25, 'yan direk bağlantısı kusurlu'),
    s('h3', '3. nokta: koltuk – taban bağlantısı sağlam mı?', 26, 'koltuk – taban bağlantısı kusurlu'),
    s('h4', '4. nokta: koltuk üstü aparat sağlam mı?', 27, 'koltuk üstü aparat kusurlu ya da yok'),
  ] },
  hamileKullanim: { baslik: 'Kullanım biçimi (hamile / yaralı)', tur: 'bicim', sorular: [
    s('hk1', 'Alt (kalça) ve çapraz (omuz) kayış birlikte kullanılmış mı?', 21, 'alt ve çapraz kayış birlikte kullanılmamış'),
    s('hk2', 'Alt kayış karnın altından, kalça üzerinden geçirilmiş mi?', 21, 'alt kayış kalça üzerinden geçirilmemiş'),
    s('hk3', 'Koltuk üstü kayış bacaklar arasına yerleştirilmiş mi?', 21, 'koltuk üstü kayış yerleştirilmemiş'),
    s('hk4', 'Çapraz kayış göğüslerin arasından ve karnın yanından geçirilmiş mi?', 21, 'çapraz kayış göğüs arası ve karın yanından geçirilmemiş'),
    s('hk5', 'Çapraz kayış kolun üstünden geçirilmiş mi?', 21, 'çapraz kayış kolun üstünden geçirilmemiş'),
    s('hk6', 'Çapraz kayış doğru oturacak biçimde ayarlanmış mı?', 21, 'çapraz kayış ayarlanmamış'),
    s('hk7', 'Kemer sıkı mı?', 21, 'kemer gevşek'),
  ] },
  cocukNokta: { baslik: 'Çocuk koltuğu bağlantı noktaları (11 nokta)', tur: 'sistem', sorular: [
    s('c1', '1. nokta: araç kasası yan direk bağlantısı (oynar aparat) sağlam mı?', 21, 'yan direk bağlantısı kusurlu'),
    s('c2', '2. nokta: araç kasası alt şase bağlantısı (ana aparat) sağlam mı?', 22, 'alt şase bağlantısı kusurlu'),
    s('c3', '3. nokta: koltuk sol dizlik kemer köprüsü sağlam mı?', 6, 'sol dizlik kemer köprüsü kusurlu'),
    s('c4', '4. nokta: koltuk sağ dizlik kemer köprüsü sağlam mı?', 6, 'sağ dizlik kemer köprüsü kusurlu'),
    s('c5', '5. nokta: araç koltuğu – taban bağlantısı sağlam mı?', 22, 'koltuk – taban bağlantısı kusurlu'),
    s('c6', '6. nokta: koltuk arka (baş) kemer köprüsü sağlam mı?', 19, 'arka kemer köprüsü kusurlu'),
    s('c7', '7. nokta: çocuk koltuğu içi sol kemer sağlam mı?', 21, 'koltuk içi sol kemer kusurlu'),
    s('c8', '8. nokta: çocuk koltuğu içi sağ kemer sağlam mı?', 21, 'koltuk içi sağ kemer kusurlu'),
    s('c9', '9. nokta: çocuk koltuğu bacak arası kemeri sağlam mı?', 22, 'bacak arası kemeri kusurlu'),
    s('c10', '10. nokta: bacak arası kemer köprüsü sağlam mı?', 18, 'bacak arası kemer köprüsü kusurlu'),
    s('c11', '11. nokta: araç koltuğuna kilit aparatı sağlam mı?', 19, 'araç koltuğuna kilit aparatı kusurlu'),
  ] },
  cocukKullanim: { baslik: 'Kullanım biçimi (çocuk)', tur: 'bicim', sorular: [
    s('ck1', 'Alt (kalça) ve çapraz (omuz) kayış birlikte kullanılmış mı?', 21, 'alt ve çapraz kayış birlikte kullanılmamış'),
    s('ck2', 'Alt kayış kalça üzerinden bağlanmış mı?', 22, 'alt kayış kalça üzerinden bağlanmamış'),
    s('ck3', 'Alt kayış karnın altına yerleştirilmiş mi?', 10, 'alt kayış karnın altına yerleştirilmemiş'),
    s('ck4', 'Göğüs ve karın yanındaki kayışlar takılmış mı?', 8, 'göğüs ve karın yanındaki kayışlar takılmamış'),
    s('ck5', 'Çapraz kayış kolun üstünden geçirilmiş mi?', 22, 'çapraz kayış kolun üstünden geçirilmemiş'),
    s('ck6', 'Çapraz kayış doğru oturacak biçimde ayarlanmış mı?', 19, 'çapraz kayış ayarlanmamış'),
    s('ck7', 'Kemer sıkı mı?', 14, 'kemer gevşek'),
  ] },
  cocukHareket: { baslik: 'Çocuk koltuğunun hareketi', tur: 'sistem', sorular: [
    s('ch1', 'Koltuk öne doğru hareket ediyor mu?', 21, 'koltuk öne hareket ediyor', 'Evet'),
    s('ch2', 'Koltuk sağa doğru hareket ediyor mu?', 22, 'koltuk sağa hareket ediyor', 'Evet'),
    s('ch3', 'Koltuk sola doğru hareket ediyor mu?', 6, 'koltuk sola hareket ediyor', 'Evet'),
    s('ch4', 'Koltuk geriye doğru hareket ediyor mu?', 6, 'koltuk geriye hareket ediyor', 'Evet'),
    s('ch5', 'Koltuk yukarı doğru hareket ediyor mu?', 22, 'koltuk yukarı hareket ediyor', 'Evet'),
    s('ch6', 'Koltuk boşta hareket ediyor mu?', 19, 'koltuk boşta hareket ediyor', 'Evet'),
  ] },
}
export const DURUM_BOLUMLERI: Record<KisiDurumu, BolumId[]> = {
  yetiskin: ['nokta', 'mekanik', 'kullanim'], hamile: ['hamileNokta', 'mekanik', 'hamileKullanim'], cocuk: ['cocukNokta', 'cocukHareket', 'mekanik', 'cocukKullanim'],
}

/** Koltuğa göre beklenen beden bulguları (hekim raporuyla karşılaştırılır) */
const OTOBUS = { iz: 'leğen kemiği, boyun, kollar ve bacaklarda kemerle uyumlu iz', temas: 'baş – boyun, kol, bacak ve göğüste kırık ya da çarpma yarası' }
export const KOLTUKLAR = [
  { id: 'surucu', ad: 'Sürücü koltuğu', iz: 'sol köprücük kemiği, göğüs kafesi ve sol kolda çizgi hâlinde iz', temas: 'göğüste direksiyon kaynaklı kırık; baş, bel ya da bacakta çarpma yarası' },
  { id: 'sagOn', ad: 'Sağ ön koltuk', iz: 'sağ köprücük kemiği ve sağ kolda iz', temas: 'baş, kol ya da bacakta çatlak, kırık ya da çarpma yarası' },
  { id: 'sagArka', ad: 'Sağ arka koltuk', iz: 'sağ köprücük kemiği, sağ kol ve göğüste iz', temas: 'çarpma yönünde başta kırık ya da çarpma yarası' },
  { id: 'ortaArka', ad: 'Arka orta koltuk', iz: 'köprücük kemiği, leğen kemiği ve göğüste (kemerin yapısına göre) iz', temas: 'çarpma yönünde başta kırık ya da çarpma yarası' },
  { id: 'solArka', ad: 'Sol arka koltuk', iz: 'sol köprücük kemiği, sol kol ve göğüste iz', temas: 'çarpma yönünde başta kırık ya da çarpma yarası' },
  { id: 'otobusSag', ad: 'Minibüs / otobüs — sağ taraf', ...OTOBUS }, { id: 'otobusOrta', ad: 'Minibüs / otobüs — orta', ...OTOBUS }, { id: 'otobusSol', ad: 'Minibüs / otobüs — sol taraf', ...OTOBUS },
] as const
export type KoltukId = (typeof KOLTUKLAR)[number]['id']

/** yon: "Evet" cevabının desteklediği durum. {iz} / {temas}: koltuğa göre dolar */
export interface Bulgu { id: string; yon: 'kullanilmis' | 'kullanilmamis'; metin: string; rapor: string }
export const BULGULAR: Bulgu[] = [
  { id: 'bIz', yon: 'kullanilmis', metin: 'Hekim raporunda kemerle uyumlu iz var mı? Beklenen: {iz}', rapor: 'hekim raporunda kemerle uyumlu iz ({iz})' },
  { id: 'bAci', yon: 'kullanilmis', metin: 'Kemer, boş ve gerilmiş hâli arasında açıyla (yaklaşık 20–25°) açık ve kilitli kalmış mı?', rapor: 'kemerin açılmış durumda kilitli kalması' },
  { id: 'bYuk', yon: 'kullanilmis', metin: 'Kayışta, tokada ya da kilitte olayla uyumlu yüklenme izi var mı?', rapor: 'kayış, toka ya da kilitte yüklenme izi' },
  { id: 'bKayitVar', yon: 'kullanilmis', metin: 'Araç verisi, kamera ya da tutanak kemerin takılı olduğunu gösteriyor mu?', rapor: 'kemerin takılı olduğunu gösteren kayıt' },
  { id: 'bSarili', yon: 'kullanilmamis', metin: 'Kemer yuvasında sarılı durumda kilitli kalmış, çekilince açılmıyor mu?', rapor: 'kemerin yuvasında sarılı durumda kilitli kalması' },
  { id: 'bTemas', yon: 'kullanilmamis', metin: 'Hekim raporunda kemersiz savrulmayla uyumlu yaralanma var mı? Beklenen: {temas}', rapor: 'kemersiz savrulmayla uyumlu yaralanma ({temas})' },
  { id: 'bFirlama', yon: 'kullanilmamis', metin: 'Kişi araç dışına fırlamış mı?', rapor: 'araç dışına fırlama' },
  { id: 'bKayitYok', yon: 'kullanilmamis', metin: 'Araç verisi, kamera ya da tutanak kemerin takılı olmadığını gösteriyor mu?', rapor: 'kemerin takılı olmadığını gösteren kayıt' },
]

export const KANAATLER = ['Kullanıldı', 'Hatalı kullanıldı', 'Kullanılmadı', 'Belirlenemedi'] as const
export type Kanaat = (typeof KANAATLER)[number]
export const KONTROL_YONTEMLERI = ['Gözle inceleme', 'Elle kontrol', 'Fotoğraf / kamera kaydı', 'Dosya üzerinden'] as const
export const COCUK_GRUPLARI = ['Yüzü arkaya dönük koltuk — 0–13 kg, yaklaşık 13–15 aya kadar', 'Birleşik koltuk — 18 kg’a kadar, yaklaşık 4 yaşa kadar', 'Grup 1, ileriye dönük — 9–18 kg, yaklaşık 9 ay – 4 yaş', 'Grup 1-2-3 yükseltici — 9–36 kg, yaklaşık 9 ay – 11 yaş', 'Grup 2-3 yükseltici — 15–36 kg, yaklaşık 4 – 11 yaş', 'Çocuk koltuğu yok'] as const
/** Risk puanı basamakları (Excel puan tablosu) */
export const BASAMAKLAR = [{ enCok: 5, ad: 'çok düşük' }, { enCok: 10, ad: 'düşük' }, { enCok: 15, ad: 'orta' }, { enCok: 20, ad: 'yüksek' }, { enCok: Infinity, ad: 'çok yüksek' }]

export interface KemerVeri { durum?: KisiDurumu; koltuk?: KoltukId; cocukGrubu?: string; yontem?: string; cevaplar?: Record<string, string | undefined>; kanaat?: string; not?: string }

/** Excel veri şablonu sütunları (Sürücüler / Yolcular sayfası) */
export function kemerSablonAlanlari(kind: KisiTuru): { path: string; label: string; options: string[] | null }[] {
  const K = 'Emniyet kemeri', p = (k: string) => `${kind}[].kemer.${k}`
  const bolumler = kind === 'suruculer' ? (['nokta', 'mekanik', 'kullanim'] as BolumId[]) : (Object.keys(BOLUMLER) as BolumId[])
  return [
    ...(kind === 'yolcular' ? [{ path: p('durum'), label: `${K} · Kişi (${DURUMLAR.map((d) => d.id).join(' / ')})`, options: DURUMLAR.map((d) => d.id) as string[] }, { path: p('koltuk'), label: `${K} · Koltuk kodu`, options: KOLTUKLAR.map((k) => k.id) as string[] }, { path: p('cocukGrubu'), label: `${K} · Çocuk koltuğu grubu`, options: [...COCUK_GRUPLARI] as string[] }] : []),
    { path: p('yontem'), label: `${K} · İnceleme yöntemi`, options: [...KONTROL_YONTEMLERI] },
    ...bolumler.flatMap((b) => BOLUMLER[b].sorular.map((q) => ({ path: p(`cevaplar.${q.id}`), label: `${K} · ${BOLUMLER[b].baslik} · ${q.metin}`, options: [...CEVAPLAR] as string[] }))),
    ...BULGULAR.map((b) => ({ path: p(`cevaplar.${b.id}`), label: `${K} · Kullanım bulgusu · ${b.metin.replace(/ Beklenen: \{\w+\}/, '')}`, options: [...CEVAPLAR] as string[] })),
    { path: p('kanaat'), label: `${K} · Bilirkişi kanaati`, options: [...KANAATLER] }, { path: p('not'), label: `${K} · Gerekçe / not`, options: null },
  ]
}
