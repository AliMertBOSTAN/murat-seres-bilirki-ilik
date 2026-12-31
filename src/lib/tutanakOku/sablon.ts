/**
 * Ölümlü/Yaralanmalı Trafik Kazası Tespit Tutanağı'nın şablonu (A4, 595 × 842 punto).
 *  - CAPA: formun basılı sözcükleri ve yerleri ("sozcuk x y"). Okunan sayfa bunlara oturtulur (hizala.ts); sayfa kaymış, küçülmüş
 *    ya da eğik taranmış olsa da kutular bulunur.
 *  - ALANLAR: doldurulan kutuların yerleri. Metinli PDF ve taranmış görüntü aynı kutuları kullanır.
 * Kişi bilgisi içermez. Form değişirse yalnız bu dosya değişir.
 */
export const EN = 595.2, BOY = 841.8
export type SayfaTuru = 'yer' | 'arac' | 'kisi' | 'kroki'
export type Bolge = [x0: number, y0: number, x1: number, y1: number]
/** kod: yalnız rakam (seçenek numarası) · sayi: rakam, nokta, tire · metin: serbest yazı · blok: çok satırlı yazı */
export type AlanTuru = 'kod' | 'sayi' | 'metin' | 'blok'
export interface Alan { id: string; tur: AlanTuru; b: Bolge }
export interface Capa { k: string; x: number; y: number }

const CAPA: Record<SayfaTuru, string> = {
  yer: 'duzenleyen 116 38|birim 159 38|yapiniz 326 115|orman 397 173|alani 470 173|servis 397 185|tesismulk 462 185|baglanti 400 195|tasiti 479 195|kontrol 495 204|kesim 531 204|arkasi 316 214|cadsokagi 297 237|kavsaginda 326 237|ilindenilcesindenmahalledenkoyden 155 255|ilcesimahkoyu 316 255|yonune 343 255|metrede 326 273|korkuluk 73 327|sisduman 470 346|yagmur 466 355|kuvvetli 516 355|ruzgar 542 355|tozkum 514 365|firtinasi 540 365|sepken 480 374|bulutlu 519 374|saglik 503 463|ekibi 524 463|zabitasi 526 474|vatandas 508 485|geometrik 95 499|ozelligi 145 499|ozellikler 286 499|engelcisim 380 512|karsilikli 285 525|yayaya 374 525|arkadan 283 538|hayvana 380 538|refujde 477 538|edilemedi 552 538|yandan 281 551|devrilme 379 551|savrulma 405 551|takla 426 551|yoldan 378 564|cikma 399 564|kaldiriminda 487 564|duran 279 578|insan 399 578|durak 462 578|zincirleme 286 591|coklu 279 604|etmis 390 604|koprulu 143 616|cesidi 172 626|donel 83 648|kontrollu 129 659|dusuk 314 659|kontrolsuz 131 671|tekerlek 209 671|izinde 232 671|oturma 253 671|sathinda 330 671|gevsek 355 671|malzeme 378 671|cokmesi 225 682|cukur 358 682|kismi 205 694|cokme 266 694|etken 334 694|uyarici 288 745|asfalt 281 140|yerindeki 402 105|azami 439 105|limiti 487 105|zamani 139 80|bolunmus 273 84|yerlesim 378 84|sokak 283 184|sinifi 230 171|cadde 283 173|tarih 44 97|haftanin 52 114|saatdakika 59 134|parke 332 140|cinsi 201 138|beton 281 159|toprak 334 159|sathi 280 149|kasis 159 734|menfez 160 721|ozellik 71 718|olumluyaralanmali 105 24|kazasi 281 24|sayfa 539 27|konum 386 38|bilgisi 420 38|telefon 47 65|stabilize 336 149|yarali 548 632|sinyalizasyonsuz 97 796|yaziniz 343 797|sinyalize 89 783|tunel 158 746|hicbiri 161 757|parantez 337 716|icinde 362 716|belirtilecek 419 716|gerekli 312 725|ayrica 398 725|fotograflama 227 734|yolcu 461 694|toplam 464 751|kaydi 451 770|ikisi 524 783|hayir 340 784|buzlu 474 427|birikintili 501 436|yardim 415 462|bolumunde 88 474|yapilmali 183 474|fotograflanmalidir 55 482|isaretci 260 485|personel 284 485|calisma 255 463|surucu 463 665|levha 38 428|sayisina 233 615|egimli 133 580|yatay 43 513|dusey 43 566|egimsiz 135 566|kenarinda 473 547|sonucu 530 615|sekline 231 511|kaygan 496 445|levhasi 47 418|goren 219 418|unsurlar 287 418|karli 473 418|platform 398 154|bozuk 366 309|adresi 96 203|mahkoy 52 189|gunduz 474 287|alacakaranlik 483 310|aydinlatma 234 319|goruse 221 374|engel 252 374|haricinde 229 408|hasar 268 408|gorevlisi 261 346|isikli 219 287|sesli 252 287|lambasi 246 300|guvenlik 85 287|ekipmanlari 139 287|cevre 43 298|cizgisi 88 397|emniyet 45 374|kaldirim 47 354|islak 474 407|nemli 493 407|yuzeyi 425 395',
  arac: 'sayfa 548 22|arabasi 423 59|kamyonet 419 67|motorlubisiklet 463 60|kamyon 457 67|cekici 500 67|traktor 371 77|arazi 415 77|tasiti 429 77|tasit 474 78|tramvay 461 85|ambulans 552 77|eskuter 551 85|belediye 364 152|iscisi 420 152|diplomatik 501 159|plakarac 518 159|elektrikli 544 159|sehirlerarasi 367 167|sehirlerar 415 167|tertib 505 167|engelli 515 167|sehirici 363 174|minibusu 421 174|tasdiger 461 174|hasnak 544 174|minibusuotobusu 377 182|cenaze 542 182|nakil 553 182|personel 363 189|jandarma 499 189|cezaevi 543 189|sahil 496 197|guvenlik 508 197|zirhli 542 197|tasimali 380 205|egitim 391 205|surkursu 414 204|transmikser 456 204|hafriyat 500 204|kamyonu 514 204|metrobus 364 212|kapyuktasarac 428 212|bicerdover 501 212|benzin 366 459|dizellpg 418 459|benzinbiyometan 515 459|elektrik 415 467|benzinelektrik 463 467|motorsuz 505 467|benzinlilpg 373 474|benzincng 460 474|derinligini 495 498|dogum 212 577|evethayir 377 585|cinsiyet 212 600|koruyucu 464 593|tertibatlar 464 599|kemerikask 464 612|yeterli 214 712|ilkokul 315 712|yetersiz 215 720|ilkogretim 319 728|gecici 212 736|alinmis 261 736|gecerlilik 217 743|yil10 277 743|mbisiklet 271 760|akili 175 782|kaski 277 782|sebebiyet 462 758|verdigi 486 758|belirlenen 510 758|karayollari 540 758|kanunu 330 766|yonetmelik 414 766|yazilmak 462 766|istenildiginde 493 766|harfi 529 766|baslanarak 559 766|suruculerin 337 784|temin 401 784|edilemedigi 425 784|durumlarda 456 784|bilgilerine 506 784|sistemden 548 784|gerekli 330 792|sorgulama 353 792|yapilarak 378 792|bolumlere 481 792|mutlaka 504 792|udonusu 462 227|yapiyor 486 227|durmaduraklama 471 241|yavasliyor 464 247|oncesindeki 387 274|kmsaat 418 274|metre 462 274|yonlu 467 254|bolunmus 500 254|yolda 518 254|yonde 541 254|asilmis 451 286|lambalar 470 400|donus 456 409|sinyali 473 409|asiri 504 744|bolume 555 744|sanzimanvites 514 400|tablolari 468 33|aciklamalar 535 33|sonrasi 37 50|konumu 68 50|yerinde 381 42|yerinden 470 42|zorunluluk 495 42|uzaklasma 541 42|durdugu 456 49|yerin 473 49|carpisma 491 49|uzakligi 529 49|plaka 34 63|carpip 367 50|kacma 386 50|hangi 456 107|secilecektir 441 115|model 32 93|yetki 33 101|marka 35 80|hususi 369 122|kurulusu 507 122|zirai 465 131|sagindan 405 241|isaretlenmis 423 97|kazanin 463 97|ozeti 482 97|bolumunde 504 97|aciklayiniz 535 97|oncesi 54 219|hareketi 40 227|serit 366 227|degistiriyor 387 227|solundan 405 234|uzeri 81 138|araclarin 153 183|cinsleri 178 183|sekilleri 237 183|orantili 279 183|kodlanacaktir 332 183|cinsikullanim 268 192|edilmemis 337 192|kodlamasi 168 201|yapilacaktir 204 201|alandaki 246 201|bilgiler 270 201|istatistik 297 201|kazasina 376 138|araclarda 432 138|sisteminin 469 138|bulunup 489 138|bulunmadigi 510 138|arastirilarak 536 138|vardi 360 145|yoktur 386 145|anindaki 40 182|geriye 368 247|seridine 385 254|katiliyor 406 254|yuklu 51 263|yukunun 37 270|seridinden 388 261|ayriliyor 412 261|asilma 35 286|bolum 73 303|bolge 423 295|krokisi 491 295|bolumunun 516 295|altindaki 545 295|figurlerine 368 303|1sigorta 31 318|ulkemize 50 318|sorumluluk 404 333|policelerinden 514 333|yararlanilarak 554 333|eksiksiz 365 341|sigortasi 453 341|bulunmayan 483 341|dolan 544 341|yazilip 502 350|acente 65 355|uykusuzluk 44 770|hastalik 49 793|uyusturucuuyarici 105 768|keyif 86 776|verici 104 776|kullanimi 92 784|yorgunluk 42 782|yarali 35 720|saglam 37 728|zabitasinca 435 712|saglik 414 720|kurulusunca 437 720|belirtilecektir 512 735|surucuye 223 695|kodlar 289 695|aciklamalari 361 695|turudis 62 505|aksamlari 62 408|hareket 457 436|edemez 477 436|police 64 372|ulkemizde 368 371|kaydi 449 371|bulunan 469 371|mevcut 565 371|belgeleri 365 379|uzerinden 392 379|kayitlarindan 483 379|silecegi 516 409|makas 367 419|hasarsiz 369 436|sinifi 336 606|adisoyadi 407 521|adina 491 521|yapilan 499 529|arastirmalar 523 529|neticesi 548 529|alanlara 413 536|klakson 460 419|fonksiyonel 372 451|fenni 32 420|muayene 58 420|direksiyon 420 419|sirket 61 529|unvani 33 535|irtibat 509 588|telefonu 509 596|verildigi 292 580|ililce 292 588|tamamiyla 505 451|kismen 501 444|isleten 34 544|sahibi 74 544|degilse 35 551|calismis 417 548|oldugu 437 548|acikca 478 548|turizm 533 548|pasaport 153 585',
  kisi: 'dogum 228 35|cinsiyeti 228 57|karsiya 42 361|geciyor 66 361|duruyor 109 361|zabitakontrol 287 361|yolda 39 370|yuruyor 61 370|kosuyor 90 370|edildi 310 370|arakoridor 356 370|kaldiriminda 59 378|yolun 95 378|duruyoryuruyor 143 378|reflektor 195 378|malzemesi 223 378|zorunlu 461 378|kaski 509 378|belirsiz 462 387|681a1 46 407|681a2 112 407|681a3 155 407|681b1 198 407|681b2 231 407|yonet 386 407|mad138 412 407|sarkmak 70 427|camurluk 238 427|tasitlarda 434 427|kullanmamak 546 427|habersiz 43 439|tasita 67 439|binmek 88 439|inmek 151 439|halindeki 220 439|tasitlardan 252 439|atlamak 297 439|icinde 58 450|uzerinde 222 450|tehlikeli 298 450|kodlar 354 338|2yarali 291 60|1yolcu 260 53|2yaya 260 61|yayayolcu 108 60|soyadi 174 60|cocuk 462 353|baglama 483 353|sistemi 506 353|kazazedelere 63 459|doldurulmasi 118 459|gereken 153 459|bolumler 182 459|dogru 231 459|kodlanarak 285 459|yazilarak 336 459|doldurulacaktir 377 459|ozellikle 418 459|eksiksiz 103 469|bilinmiyor 288 469|seklinde 319 469|metin 343 469|yazilmayacak 375 469|bolum 426 469|birakilmayacaktir 480 469|yayayolculara 534 469|bilgisinin 61 478|tespiti 88 478|edildikleri 145 478|kurulusu 196 478|birimlerle 253 478|irtibata 282 478|gecilerek 309 478|edilecek 356 478|yolcularin 356 350|bulundugu 400 350|kanunu 219 396|yonetmelik 278 396|maddesi 325 396|yolcunun 510 37|aracta 510 45|bulun 510 52|kemcbs 557 45|promil 472 56|kazaya 68 21|karisan 120 21|sayfa 541 21',
  kroki: 'bolumunde 155 575|kazaya 188 575|karisan 216 575|unsurlarin 251 575|oncesi 304 575|sonrasi 396 575|konumlari 430 575|belirtilmelidir 479 575|bilgisi 222 668|karayollari 98 680|trafik 122 680|kanunu 139 680|uyarinca 160 680|edilerek 200 680|imzalanmistir 231 680|gorunur 503 649|hasar 523 649|tarihi 332 679|saati 367 679|sayfa 510 23|figurleri 124 586|tutanagi 69 690|edenlerin 143 690|soyadi 75 704|rutbesi 63 719|sicil 59 734',
}
export const capalar = (t: SayfaTuru): Capa[] => CAPA[t].split('|').map((s) => { const [k, x, y] = s.split(' '); return { k, x: +x, y: +y } })

const kod = (id: string, ...b: Bolge): Alan => ({ id, tur: 'kod', b })
const sayi = (id: string, ...b: Bolge): Alan => ({ id, tur: 'sayi', b })
const metin = (id: string, ...b: Bolge): Alan => ({ id, tur: 'metin', b })

const YER: Alan[] = [
  metin('birimIl', 205, 33, 356, 43.5), metin('birim', 28, 44.5, 356, 57), sayi('kazaSiraNo', 262, 60, 356, 71),
  sayi('koordX', 449, 43, 565, 54), sayi('koordY', 449, 59.5, 565, 69.5),
  sayi('tarih', 111, 92, 187, 105), metin('gun', 111, 108, 187, 122), sayi('saat', 111, 125, 187, 141), metin('il', 111, 145, 187, 161), metin('ilce', 111, 165, 187, 179), metin('mahalle', 111, 182, 187, 198),
  kod('yolTipi', 207, 92, 241, 104), kod('kaplama', 207, 149, 241, 160), metin('yolSinifi', 189, 183, 262, 195),
  kod('yerlesim', 525, 80.5, 565, 88), sayi('hizLimiti', 525, 108.5, 556, 119), kod('seritSayisi', 491, 133.5, 508, 142), sayi('seritGenisligi', 525, 133.5, 556, 142), metin('platform', 486, 149, 555, 160),
  metin('cadde1', 32, 208, 108, 219), metin('onu', 195, 208, 280, 219), metin('cadde2', 32, 231, 108, 241), metin('kavsagi', 195, 231, 280, 241),
  metin('yonunden', 32, 248, 108, 259), metin('yonune', 195, 248, 280, 259), sayi('mesafeKm', 140, 267, 205, 277), sayi('mesafeM', 255, 267, 313, 277),
  sayi('otoyolNo', 465, 221, 566, 231), sayi('devletYoluNo', 465, 239.5, 566, 249.5), sayi('ilYoluNo', 449, 259, 566, 268), sayi('kkKm', 470, 267.5, 510, 277), sayi('kkM', 535, 267.5, 557, 277),
  kod('korkuluk', 110, 322, 143, 331), kod('yayaYolu', 110, 341, 143, 349.5), kod('banket', 110, 370, 143, 378.5), sayi('banketEn', 149, 368, 164, 378.5), kod('seritCizgisi', 110, 392.5, 143, 400.5), kod('levha', 110, 413.5, 143, 422),
  metin('levha1', 37, 432, 144, 440.5), metin('levha2', 37, 441, 144, 449), metin('levha3', 37, 449.5, 144, 457.5),
  kod('isik', 299, 293.5, 332.5, 302.5), kod('aydinlatma', 299, 315, 332.5, 324), kod('gorevli', 299, 341, 332.5, 349.5), kod('engel', 299, 370, 332.5, 378.5), metin('engelAdi', 281, 384, 378, 393), kod('digerHasar', 299, 404, 332.5, 413.5),
  metin('calisma', 299, 458, 332.5, 467), metin('calismaIsaret', 335.5, 470, 358, 477.5),
  kod('gunDurumu', 397, 304, 432.5, 313.5), kod('hava', 397, 369, 432.5, 378.5), kod('yuzey', 397, 416, 432.5, 430.5), kod('ilkYardim', 397, 479.5, 432.5, 488.5),
  kod('yatay', 29, 533, 67, 543), kod('dusey', 29, 585.5, 67, 595.5), kod('kavsak', 29, 632, 67, 641.5), kod('gecit', 29, 677.5, 67, 687), kod('digerOzellik', 29, 739, 67, 749), kod('yayaGecidi', 206.5, 790.5, 241.5, 801),
  kod('olus1', 206.5, 558.5, 241.5, 568.5), kod('olus2', 206.5, 585.5, 241.5, 595.5), kod('ilkCarpisma', 525, 586, 556.5, 597), kod('aracSayisiTuru', 206.5, 632, 241.5, 641.5), kod('aracSayisi', 418, 621.5, 431.5, 630.5),
  kod('yolSorunu', 397.5, 677.5, 432.5, 687), kod('yolSorunuIsaret', 397.5, 751.5, 432.5, 761), metin('fotoVar', 299.5, 779.5, 314.5, 789), kod('fotoTuru', 359.5, 780, 377.5, 789),
  ...(['surucu', 'yolcu', 'yaya'] as const).flatMap((k, i) => { const y = [656, 685, 713][i]; return [kod(`${k}Olu`, 486, y, 522, y + 18), kod(`${k}Yarali`, 527, y, 570, y + 18)] }),
]

/** Araç sayfasındaki üç sütun: yazı kutusu, küçük kutunun (tek / çift) yatay yerleri */
const SUTUN = [
  { yazi: [95, 178.5], tek: [129, 145.5], cift: [[103, 129.5], [147, 171.5]], konum: [103, 129.5], mesafe: [131.5, 172.5], yil: [95, 148.5], yetki: [150.5, 178.5] },
  { yazi: [181, 271.5], tek: [226.5, 243.5], cift: [[201, 225.5], [242.5, 263]], konum: [200, 225.5], mesafe: [227.5, 264.5], yil: [181, 243], yetki: [245, 271.5] },
  { yazi: [273.5, 352], tek: [302, 319], cift: [[281, 300.5], [320.5, 337.5]], konum: [281, 300.5], mesafe: [302.5, 342.5], yil: [273.5, 321], yetki: [323, 352] },
] as const
const ARAC: Alan[] = SUTUN.flatMap((s, i): Alan[] => {
  const n = `${i}.`, y = (id: string, a: number, b: number, tur: AlanTuru = 'metin'): Alan => ({ id: n + id, tur, b: [s.yazi[0], a, s.yazi[1], b] })
  const t = (id: string, a: number, b: number) => kod(n + id, s.tek[0], a, s.tek[1], b), c = (id: string, a: number, b: number) => s.cift.map((x, k) => kod(`${n}${id}${k + 1}`, x[0], a, x[1], b))
  return [
    kod(`${n}no`, s.yazi[0], 30, s.yazi[1], 37), kod(`${n}konum`, s.konum[0], 42.5, s.konum[1], 49.5), sayi(`${n}konumM`, s.mesafe[0], 42.5, s.mesafe[1], 49.5),
    y('plaka', 56, 71), y('marka', 74, 88), kod(`${n}yil`, s.yil[0], 91, s.yil[1], 103.5), metin(`${n}yetki`, s.yetki[0], 91, s.yetki[1], 103.5), y('ulke', 106, 117),
    ...c('cins', 123, 131), y('kamera', 136, 147), t('kullanim', 157.5, 169), y('hareket', 217, 228.5), y('hiz', 231.5, 242.5, 'sayi'), y('fren', 245.5, 256.5, 'sayi'), y('yuk', 260, 273.5), y('istiap', 277, 288.5),
    t('darbe', 295, 302), t('sigortaTuru', 316, 323), { ...y('sigorta', 329.5, 345.5), tur: 'blok' }, y('acente', 348.5, 361.5, 'sayi'), y('police', 365, 378, 'sayi'), y('sigortaBitis', 381.5, 393.5, 'sayi'),
    ...c('aksam', 401.5, 408.5), y('muayene', 416.5, 431, 'sayi'), ...c('hasar', 440, 447), y('yakit', 457, 477.5), ...c('lastik', 487, 493.5), y('lastikTuru', 503.5, 516), y('sahibi', 519.5, 538.5), y('isleten', 542.5, 554),
  ]
})
/** Sürücü satırları: üstte kimlik no, altta ad soyad */
const SURUCU: Alan[] = [0, 1, 2].flatMap((i): Alan[] => {
  const n = `s${i}.`, u = 615.2 + i * 25.1, U = (id: string, x0: number, x1: number, tur: AlanTuru): Alan => ({ id: n + id, tur, b: [x0, u, x1, u + 10.6] }), A = (id: string, x0: number, x1: number, tur: AlanTuru): Alan => ({ id: n + id, tur, b: [x0, u + 12.4, x1, u + 23] }), T = (id: string, x0: number, x1: number, tur: AlanTuru): Alan => ({ id: n + id, tur, b: [x0, u, x1, u + 23] })
  return [
    T('arac', 23.5, 34, 'kod'), U('tckn', 36, 198, 'metin'), A('ad', 36, 198, 'metin'), U('dogum', 200, 224.5, 'kod'), A('cins', 200, 224.5, 'metin'), T('sonuc', 227, 243, 'kod'), U('belge', 245, 263, 'kod'), A('belgeDurumu', 245, 263, 'kod'),
    T('verildigi', 265, 319, 'metin'), U('belgeNo', 321, 352.5, 'sayi'), A('sinif', 321, 352.5, 'metin'), U('aday', 354.5, 400, 'metin'), { id: `${n}ogrenim`, tur: 'blok', b: [354.5, u + 12, 400, u + 24] }, U('alkolKontrol', 402, 440.5, 'kod'), A('promil', 402, 440.5, 'metin'),
    U('psiko', 442.5, 485.5, 'kod'), A('kemer', 442.5, 485.5, 'kod'), T('telefon', 488, 529.5, 'sayi'), U('ihlal1', 532, 571.5, 'metin'), A('ihlal2', 532, 571.5, 'metin'),
  ]
})
/** Yolcu ve yayalar: sekiz satır */
const KISI: Alan[] = [
  ...Array.from({ length: 8 }, (_, i) => i).flatMap((i): Alan[] => {
    const n = `k${i}.`, u = 70 + i * 32.93, T = (id: string, x0: number, x1: number): Alan => kod(n + id, x0, u + 6, x1, u + 26), kutu = (id: string, x0: number, x1: number): Alan => kod(n + id, x0, u + 9.5, x1, u + 22)
    return [
      T('arac', 43, 60), metin(`${n}tckn`, 62, u + 1, 210, u + 15), metin(`${n}ad`, 62, u + 17, 210, u + 31), kod(`${n}dogum`, 212, u, 243.5, u + 14), metin(`${n}cins`, 212, u + 16.5, 243.5, u + 31), T('tur', 245.5, 273.5), T('sonuc', 275.5, 306), metin(`${n}ihlal`, 308.5, u + 1, 333, u + 31),
      kutu('hareket', 340, 366.5), kutu('giysi', 380, 407), kutu('alkol', 420.5, 445), { ...kutu('promil', 459, 483), tur: 'sayi' }, kutu('yer', 496.5, 520), kutu('kemer', 537.5, 566),
    ]
  }),
  { id: 'ozet', tur: 'blok', b: [26, 489, 570, 827] },
]
const KROKI: Alan[] = [
  sayi('tanzimTarihi', 385, 674.5, 428, 685), sayi('tanzimSaati', 430.5, 674.5, 470, 685),
  ...[0, 1].flatMap((i) => { const [a, b] = [[98, 215], [255, 370]][i]; return [metin(`p${i}.ad`, a, 698, b, 709.5), metin(`p${i}.rutbe`, a, 713, b, 724), sayi(`p${i}.sicil`, a, 728, b, 739.5)] }),
]
export const ALANLAR: Record<SayfaTuru, Alan[]> = { yer: YER, arac: [...ARAC, ...SURUCU], kisi: KISI, kroki: KROKI }
