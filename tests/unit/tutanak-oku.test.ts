/** Tutanaktan doldur: sayfayı şablona oturtma, kod çözümü, aktarma planı ve yazma (uydurma veriyle) */
import { describe, expect, it } from 'vitest'
import { hizala, kutudakiler, type Sozcuk } from '@/lib/tutanakOku/hizala'
import { ALANLAR, type SayfaTuru } from '@/lib/tutanakOku/sablon'
import { coz, saatOku, tarihOku, tcknGecerli, type HamSayfa } from '@/lib/tutanakOku/coz'
import { aktarim, planla } from '@/lib/tutanakOku/aktar'
import { LISTE_DISI, V } from '@/lib/tutanakOku/kodlar'
import { egimBul, PAY, yaziyiAyikla, zeminDuzelt, type Gri } from '@/lib/tutanakOku/goruntu'
import { girdiSecenekleri } from '@/lib/listeKatalogu'
import { INPUT_FIELDS } from '@/content'
import { newCase, type CaseData } from '@/model/case'
import { setPath } from '@/engine/path'
import { DEGERLER, sayfaSozcukleri } from '../fixtures/tutanakOrnegi'

const oku = (tur: SayfaTuru, deger = DEGERLER[tur], boz: (w: Sozcuk) => Sozcuk = (w) => w): HamSayfa => {
  const w = sayfaSozcukleri(tur, deger).map(boz), h = hizala(w)
  if (!h) throw new Error('form tanınmadı')
  return { no: 1, tur: h.tur, deger: Object.fromEntries(ALANLAR[h.tur].map((a) => [a.id, { s: kutudakiler(h, w, a.b) }])) }
}
const hepsi = () => coz((['yer', 'arac', 'kisi', 'kroki'] as const).map((t) => oku(t)))
const bul = (z: ReturnType<typeof coz>, yol: string, sira?: number) => z.oneriler.find((o) => o.yol === yol && o.sira === sira)
const dosya = (tur?: string) => { const c = newCase('1', '0'); if (tur) c.dosya.raporTuru = tur; return c }
const yaz = (c: CaseData, p: Record<string, unknown>) => { const y = structuredClone(c); for (const [k, v] of Object.entries(p)) setPath(y as unknown as Record<string, unknown>, k, v); return y }

describe('Sayfayı şablona oturtma', () => {
  it('dört sayfa türü de tanınır ve kutular doğru okunur', () => {
    for (const t of ['yer', 'arac', 'kisi', 'kroki'] as const) { const s = oku(t); expect(s.tur).toBe(t); for (const [k, v] of Object.entries(DEGERLER[t])) expect(s.deger[k].s, `${t}.${k}`).toBe(v) }
  })
  it('kaymış, büyütülmüş, eğik ve perspektifli sayfada da aynı sonuç çıkar', () => {
    const r = (3 * Math.PI) / 180
    const boz = (w: Sozcuk): Sozcuk => { const x = w.x + w.w / 2, y = w.y + w.h / 2, q = 1 + 0.00005 * y, X = ((x * Math.cos(r) - y * Math.sin(r)) * 4) / q + 130, Y = ((x * Math.sin(r) + y * Math.cos(r)) * 4) / q + 60; return { s: w.s, w: w.w * 4, h: w.h * 4, x: X - w.w * 2, y: Y - w.h * 2 } }
    for (const t of ['yer', 'arac', 'kisi'] as const) { const s = oku(t, DEGERLER[t], boz); expect(s.tur).toBe(t); for (const [k, v] of Object.entries(DEGERLER[t])) if (k !== 'ozet') expect(s.deger[k].s, `${t}.${k}`).toBe(v) }
  })
  it('başka bir belge form sanılmaz', () => {
    const w = 'Bilirkişi raporu kazanın oluşumu sürücü kusur değerlendirmesi trafik kanunu araçların konumu yolun durumu hava aydınlatma sonuç kanaat emniyet levha tutanak'.split(' ').map((s, i) => ({ s, x: 50 + (i % 4) * 120, y: 60 + Math.floor(i / 4) * 20, w: 60, h: 8 }))
    expect(hizala(w)).toBeNull(); expect(hizala([])).toBeNull()
  })
})

describe('Kodların çözümü', () => {
  const z = hepsi()
  it('yer, zaman ve yol bilgileri Veri Girişi değerlerine çevrilir', () => {
    const d = (yol: string) => bul(z, yol)?.deger
    expect(d('kazaYeri.tarih')).toBe('2024-05-14'); expect(d('kazaYeri.saat')).toBe('21:15'); expect(d('dosya.il')).toBe('Ankara'); expect(d('dosya.ilce')).toBe('Ayaş')
    expect(d('kazaYeri.konum')).toEqual({ lat: 39.92077, lon: 32.85411 }); expect(d('kazaYeri.azamiHiz')).toBe(90); expect(d('kazaYeri.noKmMevki')).toBe('D-140-05 12. km 300. m')
    expect(d('yolCevre.havaDurumu')).toBe('Yağmur'); expect(d('yolCevre.gunDurumu')).toBe('Gece – yapay aydınlatma yok'); expect(d('guzergah.yatayDikey')).toBe('Viraj'); expect(d('yolCevre.yolSinifi')).toBe('Devlet yolu')
    expect(d('kaza.olusSekli')).toBe('1. Karşılıklı Çarpışma'); expect(d('kaza.aracSayisinaGore')).toBe('3. İki raçlı kaza'); expect(d('yolEkipman.emniyetSeridi')).toBe('Var (150 cm)')
  })
  it('araç, sürücü ve yolcu kendi kaydına yazılır; sürücü aracına bağlanır', () => {
    expect(z.sayi).toEqual({ araclar: 2, suruculer: 2, yayalar: 0, yolcular: 1 })
    expect(bul(z, 'araclar[].plaka', 0)?.deger).toBe('06ABC123'); expect(bul(z, 'araclar[].cinsi', 1)?.deger).toBe('Kamyon'); expect(bul(z, 'araclar[].ilkDarbeBolumu', 1)?.deger).toBe('Ön sağ köşe'); expect(bul(z, 'araclar[].frenUzunlugu', 0)?.deger).toBe('18,5')
    expect(bul(z, 'araclar[].hiz', 0)).toBeUndefined()
    expect(z.surucusu).toEqual({ 0: 1, 1: 0 })
    expect(bul(z, 'suruculer[].kazaSonucu', 1)?.deger).toBe('EXS'); expect(bul(z, 'suruculer[].alkol', 0)?.deger).toBe('0.35'); expect(bul(z, 'suruculer[].alkol', 1)?.deger).toBe('0.00'); expect(bul(z, 'suruculer[].belgeDurumu', 1)?.deger).toBe('Belgesi yok')
    expect(bul(z, 'yolcular[].aractaYer', 0)?.deger).toBe('Ön koltuk')
  })
  it('çelişkiler ve olağan dışı değerler bildirilir', () => {
    expect(z.uyarilar.some((u) => /Pazartesi.*salı/.test(u.toLocaleLowerCase('tr-TR').replace('pazartesi', 'Pazartesi')))).toBe(true)
    expect(z.uyarilar).toContain('Araç 1: fennî muayene kaza tarihinden önce bitmiş.')
    expect(z.bilgiler.find((b) => b.etiket === 'Şerit genişliği')?.not).toContain('3,5 m')
    expect(bul(z, 'araclar[].markaRenkTipAyrinti.modelYili', 1)?.suphe).toBeTruthy(); expect(bul(z, 'suruculer[].tckn', 1)?.suphe).toContain('Geçerli bir T.C.'); expect(bul(z, 'suruculer[].tckn', 0)?.suphe).toBeUndefined()
    expect(z.uyarilar.some((u) => /Kaza sonucu tablosunda/.test(u))).toBe(false)
  })
  it('eksik sayfa tek satırda söylenir; kişi sayısı tutmazsa uyarılır', () => {
    expect(coz([oku('yer')]).uyarilar.filter((u) => /tablosunda|araç sayısı|şu sayfalar yok/.test(u))).toEqual(['Okunan belgede şu sayfalar yok: araç ve sürücü, yolcu / yaya ve özet.'])
    const y = coz([oku('yer', { ...DEGERLER.yer, surucuOlu: '3', aracSayisi: '5' }), oku('arac'), oku('kisi')]).uyarilar
    expect(y).toContain('Kaza sonucu tablosunda 3 ölü sürücü yazıyor, kişi listesinden 1 okundu.'); expect(y).toContain('Tutanakta araç sayısı 5, araç sayfalarından 2 araç okundu.')
  })
  it('kusur kanaati ve yalnız yılı bilinen doğum tarihi alana yazılmaz', () => {
    expect(z.oneriler.some((o) => /kusur|dogumTarihi/i.test(o.yol))).toBe(false)
    expect(z.bilgiler.find((b) => b.grup === 'Sürücü 1' && b.etiket === 'Tutanaktaki kural ihlali')?.deger).toBe('84/g'); expect(z.ozet).toContain('Uydurma kaza')
  })
  it('formda olmayan numara, okunamayan kutu ve düşük güven işaretlenir', () => {
    const h = oku('yer'); h.deger.hava = { s: '77' }; h.deger.yuzey = { s: '', guven: 0, dolu: true }; h.deger.kaplama = { s: '1', guven: 40, dolu: true, resim: 'data:x' }
    const y = coz([h])
    expect(bul(y, 'yolCevre.havaDurumu')).toBeUndefined(); expect(y.uyarilar.some((u) => u.includes('«77»'))).toBe(true); expect(y.uyarilar.some((u) => u.includes('«Yolun yüzeyi» kutusu dolu ama okunamadı'))).toBe(true)
    expect(bul(y, 'yolCevre.kaplamaTipi')).toMatchObject({ suphe: expect.stringContaining('net değil'), resim: ['data:x'] })
  })
  it('hazır seçenekler Veri Girişi listeleriyle birebir aynıdır', () => {
    const alanlar = new Map([...(INPUT_FIELDS.grs1 as { path: string }[]), ...(INPUT_FIELDS.legacy as { path: string }[])].map((f) => [f.path, f])), S = { listOverrides: {}, contentOverrides: {} }
    const YOL: Record<keyof typeof V, string> = { akisYonu: 'yolCevre.akisYonu', kaplama: 'yolCevre.kaplamaTipi', yolSinifi: 'yolCevre.yolSinifi', yolTipi: 'yolCevre.yolTipi', serit: 'yolCevre.seritSayisi', seritCizgisi: 'yolEkipman.yolSeritCizgisi', aydinlatma: 'yolCevre.aydinlatma', hava: 'yolCevre.havaDurumu', yuzey: 'yolCevre.yolYuzeyi', dusey: 'guzergah.dikey', kavsak: 'yolCevre.kavsak', gecit: 'yolCevre.gecitOzellikleri', yuzeyHatasi: 'yolCevre.yolYuzeyHatalari', olus: 'kaza.olusSekli', aracSayisi: 'kaza.aracSayisinaGore', ilkCarpisma: 'kaza.ilkCarpismaYeri', cins: 'araclar[].cinsi', amac: 'araclar[].kullanimAmaci', surucuSonuc: 'suruculer[].kazaSonucu', belgeDurumu: 'suruculer[].belgeDurumu' }
    for (const [k, yol] of Object.entries(YOL)) { const l = girdiSecenekleri(alanlar.get(yol) as never, S as never); for (const v of Object.values(V[k as keyof typeof V])) if (!LISTE_DISI.has(v)) expect(l, `${yol}: ${v}`).toContain(v) }
  })
  it('tarih, saat ve kimlik no denetimi', () => {
    expect(tarihOku('31.02.2024')).toBeNull(); expect(tarihOku('5/3/2024')).toBe('2024-03-05'); expect(saatOku('25:10')).toBeNull(); expect(saatOku('9.05')).toBe('09:05')
    expect(tcknGecerli('10000000146')).toBe(true); expect(tcknGecerli('10000000147')).toBe(false)
  })
})

describe('Dosyaya aktarma', () => {
  const z = hepsi()
  it('boş dosyada şüphesiz bilgiler işaretli gelir; seçilenler yazılır', () => {
    const c = dosya(), p = planla(c, z, 6)
    expect(p.satirlar.every((s) => s.durum === 'yeni')).toBe(true); expect(p.satirlar.filter((s) => s.o.suphe).every((s) => !s.secili)).toBe(true)
    const y = yaz(c, aktarim(c, z, p, p.satirlar.map((s) => s.o)))
    expect(y.araclar).toHaveLength(2); expect(y.suruculer).toHaveLength(2); expect(y.yolcular).toHaveLength(1)
    expect(y.araclar[0]).toMatchObject({ plaka: '06ABC123', surucu: 2, markaRenkTip: 'RENAULT (2015)' }); expect(y.araclar[1]).toMatchObject({ surucu: 1 })
    expect(y.dosya).toMatchObject({ il: 'Ankara', ilce: 'Ayaş', mahalle: 'OLTAN' }); expect(y.kazaYeri.adres).toContain('D-140-05'); expect(y.title).toBe('ANKARA / AYAŞ – 14.05.2024')
    // Tutanak no, birim ve personel yalnız kaza tutanağı türünde yazılır
    expect(y.dosya.tutanakNo).toBeUndefined()
    const t = dosya('KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI'); expect(planla(t, z, 6).satirlar.some((s) => s.o.yol === 'dosya.tutanakNo')).toBe(true)
  })
  it('dolu alan kendiliğinden değişmez; aynı plaka ve kişi kendi kaydına eşlenir', () => {
    const c = dosya()
    c.title = 'Benim dosyam'; c.yolCevre.havaDurumu = 'Açık / Yağışsız'; c.araclar = [{ plaka: '34 xyz 45', cinsi: 'Otomobil' }]; c.suruculer = [{ adi: 'Deneme Iki', cinsiyet: 'KADIN' }]; c.dosya.il = 'Ankara'; c.dosya.ilce = 'Ayaş'
    const p = planla(c, z, 6), s = (yol: string, sira?: number) => p.satirlar.find((x) => x.o.yol === yol && x.o.sira === sira)!
    expect(p.hedef.araclar).toEqual([null, 0]); expect(p.hedef.suruculer).toEqual([null, 0])
    expect(s('yolCevre.havaDurumu')).toMatchObject({ durum: 'degisir', eski: 'Açık / Yağışsız', secili: false }); expect(s('araclar[].cinsi', 1)).toMatchObject({ durum: 'degisir', eski: 'Otomobil' }); expect(s('suruculer[].cinsiyet', 1).durum).toBe('ayni')
    const y = yaz(c, aktarim(c, z, p, p.satirlar.filter((x) => x.secili).map((x) => x.o)))
    expect(y.yolCevre.havaDurumu).toBe('Açık / Yağışsız'); expect(y.title).toBe('Benim dosyam'); expect(y.araclar[0].cinsi).toBe('Otomobil'); expect(y.araclar[1]).toMatchObject({ plaka: '06ABC123', surucu: 1 }); expect(y.araclar[0].surucu).toBe(2)
  })
  it('Kaza Profili\'nin hazırladığı boş kayıtlar doldurulur; seçilmeyen araç boş kayıt açmaz', () => {
    const c = dosya(); c.araclar = [{}, {}]
    expect(planla(c, z, 6).hedef.araclar).toEqual([0, 1])
    const b = dosya(), p = planla(b, z, 6), y = yaz(b, aktarim(b, z, p, p.satirlar.filter((s) => s.o.varlik === 'araclar' && s.o.sira === 1).map((s) => s.o)))
    expect(y.araclar).toHaveLength(1); expect(y.araclar[0].plaka).toBe('34XYZ45'); expect(y.araclar[0].surucu).toBeUndefined()
  })
  it('sınırı aşan araç aktarılmaz; doldurulan alanın Aranmadı işareti kalkar', () => {
    const c = dosya(); c.aranmadi = ['yolCevre.havaDurumu', 'bilirkisi.ad']
    const p = planla(c, z, 1)
    expect(p.sigmayan).toEqual(['Araç 2', 'Sürücü 2']); expect(p.satirlar.filter((s) => s.durum === 'sigmaz').every((s) => !s.secili)).toBe(true)
    expect(yaz(c, aktarim(c, z, p, p.satirlar.filter((s) => s.secili).map((s) => s.o))).aranmadi).toEqual(['bilirkisi.ad'])
  })
})

describe('Taranmış sayfa', () => {
  const bos = (w: number, h: number, ton = 255): Gri => ({ d: new Uint8Array(w * h).fill(ton), w, h })
  const kutu = (g: Gri, x0: number, y0: number, x1: number, y1: number, ton = 0) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g.d[y * g.w + x] = ton }
  it('eğim iki eksende bulunur', () => {
    for (const aci of [-4, 1.3, 8]) {
      const g = bos(800, 1000), t = Math.tan((aci * Math.PI) / 180)
      for (let s = 0; s < 14; s++) for (let x = 60; x < 740; x++) { const y = Math.round(120 + s * 55 + (x - 400) * t); kutu(g, x, y, x + 1, y + 6) }
      expect(egimBul(g)[0]).toBeCloseTo(aci, 0)
    }
  })
  it('kutu çizgileri ve komşu yazı silinir, rakam kalır; boş kutu boş sayılır', () => {
    const O = 5, w = (30 + PAY * 2) * O, h = (10 + PAY * 2) * O, g = bos(w, h), p = PAY * O
    kutu(g, p - 4, 0, p - 1, h); kutu(g, w - p - 3, 0, w - p, h); kutu(g, 0, h - p - 2, w, h - p) // çerçeve
    kutu(g, 5, p + 10, 25, p + 40) // soldaki komşu kutunun yazısı
    expect(yaziyiAyikla(g, O)).toBeNull()
    kutu(g, w / 2 - 6, p + 10, w / 2 + 6, p + 36)
    const y = yaziyiAyikla(g, O)!
    expect(y.parcalar).toHaveLength(1); expect(y.parcalar[0][1] - y.parcalar[0][0]).toBeGreaterThan(8); expect(y.boy).toBeCloseTo(5, 0)
  })
  it('gölgeli kâğıdın zemini beyaza çekilir', () => {
    const g = bos(600, 600)
    for (let y = 0; y < 600; y++) for (let x = 0; x < 600; x++) g.d[y * 600 + x] = 120 + (x / 600) * 120
    kutu(g, 280, 280, 290, 320, 20)
    const z = zeminDuzelt(g)
    expect(z.d[100 * 600 + 20]).toBeGreaterThan(215); expect(z.d[300 * 600 + 285]).toBeLessThan(60)
  })
})
