/**
 * Kutulardan okunan yazılar → Veri Girişi önerileri. Hiçbir şey yazmaz; kullanıcı listeyi onaylar (aktar.ts yazar).
 *  - Karşılığı kesin olmayan bilgi alana yazılmaz, "bilgiler" altında gösterilir (ör. yalnız doğum yılı, sürücü kural ihlali).
 *  - Tutanaktaki kusur kanaati hiçbir alana aktarılmaz: kusuru bilirkişi belirler.
 */
import { ILLER, getIlceler } from '@/data/reference'
import { ilceEslestir, koordinatDenetle, secenekEslestir } from '@/engine/adres'
import { weekdayTR } from '@/engine/excel-compat'
import { K, V } from './kodlar'
import { yalin } from './hizala'
import type { SayfaTuru } from './sablon'

export interface Okunan { s: string; /** OCR güveni 0–100; metinli PDF'te yok (kesin) */ guven?: number; /** kutuda yazı var (okunamasa da) */ dolu?: boolean; /** kutunun belgedeki görüntüsü (yalnız OCR) */ resim?: string }
export interface HamSayfa { no: number; tur: SayfaTuru; deger: Record<string, Okunan> }
export type Varlik = 'araclar' | 'suruculer' | 'yayalar' | 'yolcular'
export interface Oneri {
  id: string; grup: string; etiket: string
  /** Veri Girişi yolu; araç / kişi alanlarında "araclar[].plaka" + sira (belgedeki sıra, 0'dan) */
  yol: string; varlik?: Varlik; sira?: number
  deger: unknown
  /** Belgede yazan (kod ise açılımıyla) */
  belgede: string
  suphe?: string
  /** Kutunun belgedeki görüntüsü (taranmış belgede): kullanıcı gözüyle karşılaştırır */
  resim?: string[]
  /** Kullanıcı listede düzeltebilir (serbest yazı) */
  serbest?: boolean
  /** Yalnız kaza tutanağı türündeki dosyada yeri olan alan */
  tutanakta?: boolean
}
export interface Bilgi { grup: string; etiket: string; deger: string; not?: string }
export interface Cozum { oneriler: Oneri[]; bilgiler: Bilgi[]; uyarilar: string[]; ozet: string; sayi: Record<Varlik, number>; /** belgedeki araç sırası → sürücü sırası; null: sürücüsüz */ surucusu: Record<number, number | null>; /** yalnız kişi / araç tanıma */ mahalle?: string }

type EkBilgi = { suphe?: string; resim?: string[]; serbest?: boolean; tutanakta?: boolean }
const GUVEN = 80
const temiz = (s: string | undefined) => { const t = (s ?? '').replace(/[ \t]+/g, ' ').trim(); return /^[\s.…_\-–—/|:,;'"]*$/.test(t) ? '' : t }
const buyuk = (s: string) => s.toLocaleUpperCase('tr-TR')
export function tarihOku(s: string): string | null {
  const m = /(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})/.exec(s)
  if (!m) return null
  const [g, a, y] = [+m[1], +m[2], +m[3]], d = new Date(Date.UTC(y, a - 1, g))
  return y > 1900 && y < 2100 && d.getUTCMonth() === a - 1 && d.getUTCDate() === g ? `${y}-${String(a).padStart(2, '0')}-${String(g).padStart(2, '0')}` : null
}
export function saatOku(s: string): string | null { const m = /(\d{1,2})\s*[:.]\s*(\d{2})/.exec(s); return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : null }
/** T.C. kimlik no denetimi (son iki hane) */
export function tcknGecerli(s: string): boolean {
  if (!/^[1-9]\d{10}$/.test(s)) return false
  const d = [...s].map(Number), tek = d[0] + d[2] + d[4] + d[6] + d[8], cift = d[1] + d[3] + d[5] + d[7]
  return (((tek * 7 - cift) % 10) + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10]
}

const MARKALAR = 'ALFA ROMEO|AUDI|BMC|BMW|CHERY|CHEVROLET|CHRYSLER|CITROEN|CUPRA|DACIA|DAEWOO|DAF|DAIHATSU|DODGE|FIAT|FORD|GEELY|HONDA|HYUNDAI|IKCO|INFINITI|ISUZU|IVECO|JAGUAR|JEEP|KARSAN|KIA|LADA|LANCIA|LAND ROVER|LEXUS|MAN|MAZDA|MERCEDES-BENZ|MERCEDES|MINI|MITSUBISHI|NISSAN|OPEL|OTOKAR|PEUGEOT|PORSCHE|PROTON|RENAULT|ROVER|SAAB|SCANIA|SEAT|SKODA|SMART|SSANGYONG|SUBARU|SUZUKI|TATA|TEMSA|TESLA|TOFAŞ|TOGG|TOYOTA|VOLKSWAGEN|VOLVO|YAMAHA|KAWASAKI|MONDIAL|KUBA|KRONE|TIRSAN|MASSEY FERGUSON|NEW HOLLAND|ERKUNT|BAJAJ|HERO|TVS'.split('|')
function markaBul(s: string): string | undefined {
  const a = buyuk(s).trim(), fark = (b: string) => (a.length === b.length ? [...a].filter((h, i) => h !== b[i]).length : 9)
  return MARKALAR.includes(a) ? a : a.length > 3 ? MARKALAR.find((m) => fark(m) === 1) : undefined
}

export function coz(sayfalar: HamSayfa[]): Cozum {
  const oneriler: Oneri[] = [], bilgiler: Bilgi[] = [], uyarilar: string[] = [], sayi = { araclar: 0, suruculer: 0, yayalar: 0, yolcular: 0 }, surucusu: Record<number, number | null> = {}
  let ozet = '', mahalle: string | undefined
  /** Bir sayfanın okuyucusu: yazı, seçenek numarası, öneri ekleme */
  const okuyucu = (p: HamSayfa, on: string, grup: string, varlik?: Varlik, sira?: number) => {
    const ham = (id: string): Okunan => p.deger[on + id] ?? { s: '' }
    const y = (id: string) => temiz(ham(id).s)
    const net = (...ids: string[]) => (ids.some((i) => (ham(i).guven ?? 100) < GUVEN) ? 'Okuma net değil; belgeyle karşılaştırın.' : undefined)
    /** Şüphe nedeni (yoksa okuma güveni) ve kutunun resmi */
    const im = (neden: string | undefined | false, ...ids: string[]) => { const suphe = neden || net(...ids), resim = ids.map((i) => ham(i).resim).filter((r): r is string => !!r); return { ...(suphe ? { suphe } : {}), ...(resim.length ? { resim } : {}) } }
    const bilgi = (etiket: string, deger: string | undefined, not?: string) => { if (deger) bilgiler.push({ grup, etiket, deger, ...(not ? { not } : {}) }) }
    const ekle = (yol: string, etiket: string, deger: unknown, belgede: string, o: EkBilgi = {}) => {
      if (deger === undefined || deger === null || deger === '') return
      oneriler.push({ id: `${sira ?? ''}${yol}`, grup, etiket, yol, deger, belgede, ...(varlik ? { varlik, sira } : {}), ...(o.suphe ? { suphe: o.suphe } : {}), ...(o.resim ? { resim: o.resim } : {}), ...(o.serbest ? { serbest: true } : {}), ...(o.tutanakta ? { tutanakta: true } : {}) })
    }
    /** Kutudaki numara; formda olmayan numara uyarı verir */
    const kod = (id: string, etiket: string, tablo: Record<number, string>): number | undefined => {
      const s = y(id), m = /^\D{0,2}(\d{1,2})(?!\d)/.exec(s)
      if (!s && ham(id).dolu) uyarilar.push(`${grup}: «${etiket}» kutusu dolu ama okunamadı.`)
      if (!s) return undefined
      if (!m || !tablo[+m[1]]) { uyarilar.push(`${grup}: «${etiket}» kutusunda «${s}» okundu; formda böyle bir seçenek yok.`); return undefined }
      return +m[1]
    }
    const belge = (n: number, t: Record<number, string>) => `${n} · ${t[n]}`
    /** Numara → hazır seçenek; seçeneği yoksa bilgi */
    const secim = (id: string, etiket: string, yol: string, k: Record<number, string>, v: Record<number, string>) => {
      const n = kod(id, etiket, k)
      if (n === undefined) return
      if (v[n]) ekle(yol, etiket, v[n], belge(n, k), im(undefined, id)); else bilgi(etiket, k[n])
      return n
    }
    const yazi = (id: string, etiket: string, yol: string, o: { tutanakta?: boolean; suphe?: string; cevir?: (s: string) => string } = {}) => { const s = y(id).replace(/\n/g, ' '); if (s) ekle(yol, etiket, o.cevir ? o.cevir(s) : s, s, { ...im(o.suphe, id), serbest: true, tutanakta: o.tutanakta }) }
    const tarih = (id: string, etiket: string, yol: string) => { const s = y(id); if (!s || !/\d/.test(s)) return; const t = tarihOku(s); if (t) ekle(yol, etiket, t, s, im(undefined, id)); else bilgi(etiket, s, 'Tarih olarak okunamadı.'); return t ?? undefined }
    return { ham, y, net, im, bilgi, ekle, kod, belge, secim, yazi, tarih }
  }
  let kazaTarihi: string | undefined

  const yer = sayfalar.find((p) => p.tur === 'yer')
  if (yer) {
    const a = okuyucu(yer, '', 'Kaza yeri ve zamanı'), { y, im, bilgi, ekle, kod, belge } = a
    kazaTarihi = a.tarih('tarih', 'Kaza tarihi', 'kazaYeri.tarih')
    if (kazaTarihi && y('gun')) { const g = weekdayTR(kazaTarihi); if (g && yalin(g) !== yalin(y('gun'))) uyarilar.push(`Tutanakta gün «${y('gun')}» yazıyor; ${kazaTarihi.split('-').reverse().join('.')} tarihi ${g} gününe denk geliyor.`) }
    const saat = saatOku(y('saat')); if (saat) ekle('kazaYeri.saat', 'Saat', saat, y('saat'), im(undefined, 'saat')); else bilgi('Saat', y('saat'), 'Saat olarak okunamadı.')
    const il = secenekEslestir(ILLER, y('il')), ilce = il ? ilceEslestir(il, getIlceler(il), y('ilce')) : undefined
    if (il) ekle('dosya.il', 'İl', il, y('il'), im(undefined, 'il')); else bilgi('İl', y('il'), 'İl listesinde bulunamadı.')
    if (ilce) ekle('dosya.ilce', 'İlçe', ilce, y('ilce'), im(undefined, 'ilce')); else bilgi('İlçe', y('ilce'), 'İlçe listesinde bulunamadı.')
    if (y('mahalle')) { mahalle = y('mahalle'); ekle('dosya.mahalle', 'Mahalle / köy', mahalle, mahalle, { ...im(undefined, 'mahalle'), serbest: true }) }
    const cadde = [y('cadde1'), [y('cadde2'), y('kavsagi')].filter(Boolean).join(' ile ') + (y('cadde2') && y('kavsagi') ? ' kavşağı' : '')].filter(Boolean).join(', ')
    if (cadde) ekle('kazaYeri.caddeSokak', 'Cadde / sokak', cadde, cadde, { ...im(undefined, 'cadde1', 'cadde2', 'kavsagi'), serbest: true })
    const yolNo = [['otoyolNo', 'O'], ['devletYoluNo', 'D'], ['ilYoluNo', '']].map(([id, h]) => ({ id, s: y(id).replace(/^[OD]\s*/i, ''), h })).find((x) => /\d/.test(x.s))
    if (yolNo) { const km = y('kkKm'), m = y('kkM'), t = `${yolNo.h ? `${yolNo.h}-` : ''}${yolNo.s}${km ? ` ${km}. km${m && +m ? ` ${m}. m` : ''}` : ''}`; ekle('kazaYeri.noKmMevki', 'Yol no / km', t, `${yolNo.s}${km ? ` · ${km} km ${m || 0} m` : ''}`, { ...im(undefined, yolNo.id, 'kkKm', 'kkM'), serbest: true }) }
    const eksiz = (s: string) => s.replace(/^\S{0,4}\)\s*/, '') // kutunun başındaki basılı ek: “(e/a)”
    a.yazi('onu', 'Önünde', 'kazaYeri.onunde', { cevir: eksiz }); a.yazi('yonunden', 'İstikametinden', 'kazaYeri.istikametinden', { cevir: eksiz }); a.yazi('yonune', 'İstikametine', 'kazaYeri.istikametine', { cevir: eksiz })
    if (/[1-9]/.test(y('mesafeKm') + y('mesafeM'))) bilgi('İstikamet başlangıcına uzaklık', `${y('mesafeKm') || 0} km ${y('mesafeM') || 0} m`)
    const sayiya = (s: string) => { const m = /\d+[.,]\d+/.exec(s.replace(/\s/g, '')); return m ? Number(m[0].replace(',', '.')) : undefined }
    let lon = sayiya(y('koordX')), lat = sayiya(y('koordY'))
    // Formda X doğu, Y kuzeydir; iki kutu ters doldurulmuşsa Türkiye sınırlarına göre anlaşılır
    let ters = false
    if (lat !== undefined && lon !== undefined && koordinatDenetle(lat, lon).uyari && !koordinatDenetle(lon, lat).uyari) { [lat, lon] = [lon, lat]; ters = true }
    if (lat !== undefined && lon !== undefined) { const d = koordinatDenetle(lat, lon); if (d.hata) bilgi('Koordinat', `${y('koordX')} / ${y('koordY')}`, d.hata); else ekle('kazaYeri.konum', 'Koordinat', { lat, lon }, `X ${y('koordX')} · Y ${y('koordY')}`, { ...im(d.uyari ?? (ters && 'X ile Y formda yer değiştirmiş görünüyor; düzeltilerek alındı.'), 'koordX', 'koordY') }) }
    else if (y('koordX') || y('koordY')) bilgi('Koordinat', `${y('koordX')} / ${y('koordY')}`, 'Koordinat olarak okunamadı.')
    { const n = kod('yerlesim', 'Yerleşim yeri', K.yerlesim); if (n) ekle('kazaYeri.yerlesim', 'Yerleşim yeri', n === 1 ? 'Meskûn mahal içi' : 'Meskûn mahal dışı', belge(n, K.yerlesim), im(undefined, 'yerlesim')) }
    { const h = Number(y('hizLimiti').replace(/\D/g, '')); if (h) ekle('kazaYeri.azamiHiz', 'Azami hız', h, `${y('hizLimiti')} km/sa`, { ...im((h < 10 || h > 140 || h % 10 > 0) && 'Olağan hız sınırlarından farklı.', 'hizLimiti') }) }
    a.yazi('kazaSiraNo', 'Kaza sıra no', 'dosya.tutanakNo', { tutanakta: true })
    const birim = [y('birimIl').replace(/^[-–\s]+/, ''), y('birim')].filter(Boolean).join(' ')
    if (birim) ekle('dosya.trafikBuro', 'Düzenleyen birim', buyuk(birim), birim, { ...im(undefined, 'birimIl', 'birim'), serbest: true, tutanakta: true })

    const b = okuyucu(yer, '', 'Yol ve çevre')
    { const n = b.secim('yolTipi', 'Yolun tipi (akış yönü)', 'yolCevre.akisYonu', K.yolTipi, V.akisYonu); if (n === 1) b.ekle('yolCevre.yolunYapiOzelligi', 'Yolun yapı özelliği', 'Bölünmüş yol', belge(1, K.yolTipi), im(undefined, 'yolTipi')) }
    b.secim('kaplama', 'Kaplama cinsi', 'yolCevre.kaplamaTipi', K.kaplama, V.kaplama)
    { const s = y('yolSinifi'), n = +(/^\d+/.exec(s)?.[0] ?? 0) || +(Object.entries(K.yolSinifi).find(([, v]) => yalin(v) === yalin(s))?.[0] ?? 0)
      if (V.yolSinifi[n]) b.ekle('yolCevre.yolSinifi', 'Yolun sınıfı', V.yolSinifi[n], s, im(undefined, 'yolSinifi')); else if (V.yolTipi[n]) b.ekle('yolCevre.yolTipi', 'Yolun tipi', V.yolTipi[n], s, im(undefined, 'yolSinifi')); else b.bilgi('Yolun sınıfı', K.yolSinifi[n] ?? s) }
    { const n = Number(y('seritSayisi').replace(/\D/g, '')); if (n) b.ekle('yolCevre.seritSayisi', 'Şerit sayısı', V.serit[n] ?? 'Beş ve üzeri şerit', String(n), { ...im((n > 8) && 'Şerit sayısı olağan dışı.', 'seritSayisi') }) }
    { const g = Number(y('seritGenisligi').replace(',', '.').replace(/[^\d.]/g, '')); if (g) b.bilgi('Şerit genişliği', `${y('seritGenisligi')} m`, g > 20 ? `Tutanakta metre kutusuna ${y('seritGenisligi')} yazılmış; büyük olasılıkla ${g >= 200 ? `${y('seritGenisligi')} cm (${(g / 100).toLocaleString('tr-TR')} m)` : 'santimetredir'}.` : undefined) }
    b.bilgi('Yol platform genişliği', y('platform'))
    for (const [id, etiket, yol] of [['korkuluk', 'Oto korkuluk', 'otoKorkuluk'], ['yayaYolu', 'Yaya yolu (kaldırım)', 'yayaYolu'], ['banket', 'Emniyet şeridi / banket', 'emniyetSeridi']] as const) {
      const n = kod(id, etiket, K.varYok), en = id === 'banket' ? /\d+/.exec(y('banketEn'))?.[0] : undefined
      if (n) b.ekle(`yolEkipman.${yol}`, etiket, `${K.varYok[n]}${n === 1 && en ? ` (${en} cm)` : ''}`, belge(n, K.varYok), im(undefined, id))
    }
    b.secim('seritCizgisi', 'Yol şerit çizgisi', 'yolEkipman.yolSeritCizgisi', K.varYok, V.seritCizgisi)
    { const n = kod('levha', 'Trafik işaret levhası', K.varYok), ad = ['levha1', 'levha2', 'levha3'].map((i) => y(i).replace(/^\d\)\s*/, '').replace(/[\s-]+$/, '')).filter((s) => temiz(s)); if (n === 1 || n === 3) b.ekle('yolEkipman.trafikIsaretLevhasi', 'Trafik işaret levhası', n === 1 ? 'Levha mevcut ve görünür' : 'Levha yanlış/uygunsuz', belge(n, K.varYok), im(undefined, 'levha')); if (n) b.bilgi('Trafik işaret levhası', [K.varYok[n], ...ad].join(' · ')) }
    { const n = kod('isik', 'Trafik lambası', K.varBozuk); if (n === 1) b.ekle('yolCevre.isikliKontrolluAlan', 'Trafik lambası', 'Araç trafik ışığı', belge(1, K.varBozuk), im(undefined, 'isik')); else if (n === 2) b.ekle('yolCevre.isikliKontrolluAlan', 'Trafik lambası', 'Sistem çalışmıyor', belge(2, K.varBozuk), im(undefined, 'isik')); else if (n) b.bilgi('Trafik lambası', K.varBozuk[n]) }
    const isik = b.secim('aydinlatma', 'Aydınlatma', 'yolCevre.aydinlatma', K.varBozuk, V.aydinlatma)
    { const n = kod('gorevli', 'Trafik görevlisi', K.ikili); if (n) b.ekle('yolEkipman.trafikGorevlisi', 'Trafik görevlisi', K.ikili[n], belge(n, K.ikili), im(undefined, 'gorevli')) }
    { const n = kod('engel', 'Görüşe engel cisim', K.ikili); if (n) b.bilgi('Görüşe engel cisim', [K.ikili[n], y('engelAdi').replace(/^var ise ad[ıi]\s*:?\s*/i, '')].filter(Boolean).join(' · ')) }
    { const n = kod('digerHasar', 'Araç dışında hasar gören unsur', K.ikili); if (n === 1) b.bilgi('Araç dışında hasar gören unsur', 'Var') }
    { const n = kod('calisma', 'Yolda çalışma', K.ikili); if (n === 2) b.ekle('yolCevre.yoldaCalisma', 'Yolda çalışma', 'Çalışma bulunmuyor', belge(2, K.ikili), im(undefined, 'calisma')); else if (n) b.bilgi('Yolda çalışma', `Var${kod('calismaIsaret', 'Yolda çalışma işaretleme', K.ikili) === 1 ? ' · işaretleme var' : ' · işaretleme yok'}`, 'Çalışmanın türünü Veri Girişi\'nde seçin.') }
    { const n = kod('gunDurumu', 'Gün durumu', K.gun); if (n) b.ekle('yolCevre.gunDurumu', 'Gün durumu', n === 1 ? 'Gündüz' : n === 2 ? (isik === 1 ? 'Gece – yapay aydınlatma mevcut' : isik ? 'Gece – yapay aydınlatma yok' : 'Gün durumu belirlenemedi') : saat ? (+saat.slice(0, 2) < 12 ? 'Gün doğumu / alacakaranlık' : 'Gün batımı / alacakaranlık') : 'Gün batımı / alacakaranlık', belge(n, K.gun), { ...im(n === 2 && !isik ? 'Aydınlatma okunamadığı için gece türü belli değil.' : n === 3 && !saat && 'Saat okunamadığı için gün batımı varsayıldı.', 'gunDurumu') }) }
    b.secim('hava', 'Hava durumu', 'yolCevre.havaDurumu', K.hava, V.hava); b.secim('yuzey', 'Yolun yüzeyi', 'yolCevre.yolYuzeyi', K.yuzey, V.yuzey)
    const yatay = kod('yatay', 'Yatay güzergâh', K.yatay), dusey = b.secim('dusey', 'Düşey güzergâh', 'guzergah.dikey', K.dusey, V.dusey), kavsak = kod('kavsak', 'Kavşak', K.kavsak)
    if (yatay) { const egim = dusey === 2 || dusey === 3, vir = yatay > 1; b.ekle('guzergah.yatayDikey', 'Karakteristik yol yapısı', egim && vir ? 'Birleşik karakteristik yapı' : vir ? 'Viraj' : egim ? 'Eğimli yol' : 'Düz yol', [belge(yatay, K.yatay), dusey ? K.dusey[dusey] : ''].filter(Boolean).join(' · '), im(undefined, 'yatay', 'dusey')) }
    if (kavsak && V.kavsak[kavsak]) b.ekle('yolCevre.kavsak', 'Kavşak', V.kavsak[kavsak], belge(kavsak, K.kavsak), im(undefined, 'kavsak')); else if (kavsak) { b.bilgi('Kavşak', K.kavsak[kavsak]); if (kavsak === 8 && yatay) b.ekle('yolCevre.yerinKonumu', 'Kaza yerinin konumu', yatay === 1 ? 'Düz yol kesimi' : 'Viraj / kurp', `${K.yatay[yatay]} · kavşak yok`, im(undefined, 'kavsak', 'yatay')) }
    { const n = b.secim('gecit', 'Geçit', 'yolCevre.gecitOzellikleri', K.gecit, V.gecit); if (n) b.ekle('kaza.gecitDurumu', 'Geçit durumu', K.gecit[n], belge(n, K.gecit), im(undefined, 'gecit')) }
    for (const [id, etiket, yol, t] of [['digerOzellik', 'Diğer özellik', 'kaza.digerOzellik', K.digerOzellik], ['yayaGecidi', 'Yaya geçidi özellikleri', 'kaza.yayaGecidiOzellikleri', K.yayaGecidi], ['ilkYardim', 'İlk yardım', 'kaza.ilkYardim', K.ilkYardim], ['yolSorunu', 'Yol sorunu', 'yolEkipman.yolSorunu', K.yolSorunu], ['yolSorunuIsaret', 'Yol sorunu işaretleme', 'yolEkipman.yolSorunuIsaretleme', K.ikili]] as const) b.secim(id, etiket, yol, t, t)
    { const n = +(/\d/.exec(y('yolSorunu'))?.[0] ?? 0); if (V.yuzeyHatasi[n]) b.ekle('yolCevre.yolYuzeyHatalari', 'Yüzey hatası', V.yuzeyHatasi[n], belge(n, K.yolSorunu), im(undefined, 'yolSorunu')) }
    b.secim('olus1', 'Oluş şekli', 'kaza.olusSekli', K.olus, V.olus); { const n = kod('olus2', 'Oluş şekli (2)', K.olus); if (n) b.bilgi('Oluş şekli (ikinci)', K.olus[n], 'Sistemde tek oluş şekli seçilir.') }
    b.secim('aracSayisiTuru', 'Araç sayısına göre', 'kaza.aracSayisinaGore', K.aracSayisi, V.aracSayisi); b.secim('ilkCarpisma', 'İlk çarpışma yeri', 'kaza.ilkCarpismaYeri', K.ilkCarpisma, V.ilkCarpisma)
    { const v = buyuk(y('fotoVar')), n = v === 'A' ? kod('fotoTuru', 'Fotoğraf / kamera', K.foto) : undefined; if (n) b.ekle('kaza.fotoKameraKayitlari', 'Fotoğraf ve kamera kaydı', `Var: ${K.foto[n]}`, `A · ${n}`, im(undefined, 'fotoVar', 'fotoTuru')); else if (v === 'B') b.ekle('kaza.fotoKameraKayitlari', 'Fotoğraf ve kamera kaydı', 'Yok', 'B · Hayır', im(undefined, 'fotoVar')) }
  }

  const aracNo: number[] = [], surucuArac: number[] = []
  for (const p of sayfalar.filter((x) => x.tur === 'arac')) {
    for (let i = 0; i < 3; i++) {
      const dolu = ['plaka', 'marka', 'cins1', 'yil'].some((k) => temiz(p.deger[`${i}.${k}`]?.s))
      if (!dolu) continue
      const n = sayi.araclar++, a = okuyucu(p, `${i}.`, `Araç ${n + 1}`, 'araclar', n), { y, im, bilgi, ekle, kod, belge } = a, yol = (k: string) => `araclar[].${k}`
      aracNo.push(+(/\d+/.exec(y('no'))?.[0] ?? 0) || n + 1)
      { const s = buyuk(y('plaka')).replace(/[\s-]/g, ''); if (s) ekle(yol('plaka'), 'Plaka', s, y('plaka'), { ...im(!(/^(0[1-9]|[1-7]\d|8[01])[A-ZÇĞİÖŞÜ]{1,4}\d{2,5}$/.test(s) || y('ulke')) && 'Türkiye plaka biçimine uymuyor.', 'plaka'), serbest: true }) }
      { // Görüntüden okunan marka, bilinen bir markadan bir harf farklıysa ona çevrilir (FLAT → FIAT) ve işaretlenir
        const s = y('marka').replace(/\n/g, ' '), b = a.ham('marka').guven !== undefined ? markaBul(s) : undefined
        if (s) ekle(yol('markaRenkTipAyrinti.marka'), 'Marka', b ?? s, s, { ...im(b && b !== s && `Belgeden «${s}» okundu; bilinen markaya çevrildi.`, 'marka'), serbest: true }) }
      { const s = /\d{4}/.exec(y('yil'))?.[0]; if (s) ekle(yol('markaRenkTipAyrinti.modelYili'), 'Model yılı', s, y('yil'), { ...im((+s < 1940 || (kazaTarihi && +s > +kazaTarihi.slice(0, 4) + 1)) && 'Model yılı kaza tarihiyle uyuşmuyor.', 'yil') }) }
      a.yazi('ulke', 'Tescil ülkesi', yol('tescilUlkesi'), { cevir: (s) => (/bilinmiyor/i.test(yalin(s)) ? 'Yabancı – ülke bilinmiyor' : s) })
      a.secim('cins1', 'Araç cinsi', yol('cinsi'), K.cins, V.cins); a.secim('cins2', 'Kullanım amacı', yol('kullanimAmaci'), K.amac, V.amac); a.secim('kullanim', 'Kaza anındaki kullanım şekli', yol('kullanimSekli'), K.kullanim, K.kullanim)
      { const h = kod('konum', 'Kaza sonrası konum', K.konum), m = /[1-9]\d*/.exec(y('konumM'))?.[0]; if (h) ekle(yol('kazaSonrasiKonum'), 'Kaza sonrası konum', `${K.konum[h]}${m ? ` (çarpışma noktasına ${y('konumM').replace(/\s*m$/, '')} m)` : ''}`, belge(h, K.konum), im(undefined, 'konum', 'konumM')) }
      a.yazi('kamera', 'Araç kamerası', yol('kameraKaydi'))
      { const s = y('hareket'), h = +(/^\d+/.exec(s)?.[0] ?? 0) || +(Object.entries(K.aracHareket).find(([, v]) => yalin(v) === yalin(s))?.[0] ?? 0); if (K.aracHareket[h]) ekle(yol('kazaOncesiHareket'), 'Kaza öncesi hareket', K.aracHareket[h], s, im(undefined, 'hareket')); else a.yazi('hareket', 'Kaza öncesi hareket', yol('kazaOncesiHareket')) }
      for (const [id, etiket, k, br, ust] of [['hiz', 'Hız', 'hiz', 'km/sa', 250], ['fren', 'Fren izi', 'frenUzunlugu', 'm', 150]] as const) { const s = /\d+(?:[.,]\d+)?/.exec(y(id))?.[0]; if (s && Number(s.replace(',', '.'))) ekle(yol(k), etiket, s, `${s} ${br}`, { ...im((Number(s.replace(',', '.')) > ust) && 'Değer olağan dışı büyük.' || (k === 'hiz' && Number(s) < 5) && 'Değer olağan dışı küçük.', id), serbest: true }) }
      a.yazi('yuk', 'Yükün cinsi', yol('yukCinsi')); bilgi('İstiap haddi aşımı', y('istiap'))
      a.secim('darbe', 'İlk darbe bölümü', yol('ilkDarbeBolumu'), K.darbe, K.darbe); a.secim('sigortaTuru', 'Sigorta türü', yol('sigortaTuru'), K.sigortaTuru, K.sigortaTuru)
      a.yazi('sigorta', 'Sigorta şirketi', yol('sigortaSirketi'), { cevir: (s) => (a.ham('sigorta').guven === undefined ? s : s.replace(/\bS[Iİ]GORTA/g, 'SİGORTA').replace(/ANON[Iİ]M/g, 'ANONİM').replace(/\bT[ÜU]RK[Iİ]YE/g, 'TÜRKİYE').replace(/[ŞS][Iİ]RKET[Iİ]/g, 'ŞİRKETİ')) }); bilgi('Sigorta acente no', y('acente')); a.yazi('police', 'Poliçe no', yol('policeNo'))
      const sb = a.tarih('sigortaBitis', 'Sigorta bitiş tarihi', yol('sigortaBitis')), mb = a.tarih('muayene', 'Fennî muayene bitişi', yol('fenniMuayeneBitis'))
      if (kazaTarihi && sb && sb < kazaTarihi) uyarilar.push(`Araç ${n + 1}: sigorta kaza tarihinden önce bitmiş.`)
      if (kazaTarihi && mb && mb < kazaTarihi) uyarilar.push(`Araç ${n + 1}: fennî muayene kaza tarihinden önce bitmiş.`)
      { const x = ['aksam1', 'aksam2'].map((k) => kod(k, 'Kazaya etki eden aksam', K.aksam)).filter((v): v is number => !!v); if (x.length) ekle(yol('etkenAksamlar'), 'Kazaya etki eden aksam', x.map((v) => K.aksam[v]).join(', '), x.join(' / '), im(undefined, 'aksam1', 'aksam2')) }
      { const h = kod('hasar1', 'Hasar derecesi', K.hasar), v = kod('hasar2', 'Yanma durumu', K.yanma); if (h || v) ekle(yol('hasarDerecesi'), 'Hasar / yanma', [h && K.hasar[h], v && K.yanma[v]].filter(Boolean).join(' · '), [h, v].filter(Boolean).join(' / '), im(undefined, 'hasar1', 'hasar2')) }
      a.yazi('yakit', 'Yakıt', yol('yakitCinsi'), { suphe: a.ham('yakit').guven !== undefined && !/benzin|d[ıi]zel|lpg|elektrik|h[ıi]br[ıi]t|motorin/.test(yalin(y('yakit'))) ? 'Bilinen bir yakıt adı okunamadı; belgeyle karşılaştırın.' : undefined, cevir: (s) => (/^benzin(li)?$/i.test(yalin(s)) ? 'Benzin' : /^d[ıi]zel$/i.test(s) ? 'Dizel' : s) })
      { const h = kod('lastik1', 'Lastik (mevsim)', K.lastik), v = kod('lastik2', 'Lastik (diş derinliği)', K.lastik); if (h || v) ekle(yol('lastikDurumu'), 'Lastik durumu', [h && `Mevsim şartlarına ${K.lastik[h]}`, v && `diş derinliği ${K.lastik[v]}`].filter(Boolean).join('; '), [h, v].filter(Boolean).join(' / '), im(undefined, 'lastik1', 'lastik2')) }
      a.yazi('lastikTuru', 'Lastik türü / diş derinliği', yol('lastikDisDerinligi')); a.yazi('sahibi', 'Araç sahibi', yol('sahibi')); a.yazi('isleten', 'İşleten firma', yol('firmaIsletme')); a.yazi('yetki', 'Yetki belgesi', yol('yetkiBelgesi'), { cevir: (s) => s.replace(/^([A-Z])[Iıl](?=\(|\s|$)/, '$11') })
    }
    for (let i = 0; i < 3; i++) {
      const on = `s${i}.`, var_ = (k: string) => temiz(p.deger[on + k]?.s), no = +(/\d+/.exec(var_('arac'))?.[0] ?? 0), parkta = /^4/.test(var_('sonuc'))
      if (!var_('ad') && !var_('tckn')) { if (parkta && no) surucuArac.push(-no); continue }
      const n = sayi.suruculer++, a = okuyucu(p, on, `Sürücü ${n + 1}`, 'suruculer', n), { y, im, bilgi, ekle, kod, belge } = a, yol = (k: string) => `suruculer[].${k}`
      surucuArac.push(no || n + 1)
      a.yazi('ad', 'Adı soyadı', yol('adi')); kimlik(a, yol('tckn')); dogumYili(a); cinsiyet(a, yol('cinsiyet'))
      a.secim('sonuc', 'Kaza sonucu', yol('kazaSonucu'), K.surucuSonuc, V.surucuSonuc)
      { const v = kod('belge', 'Sürücü belgesi', K.belge), d = kod('belgeDurumu', 'Belge durumu', K.belgeDurumu), s = v === 2 ? 'Belgesi yok' : v === 3 ? 'Belirsiz' : d ? V.belgeDurumu[d] : v === 1 ? 'Belgesi var' : undefined
        const b = [v && K.belge[v], d && K.belgeDurumu[d]].filter(Boolean).join(' · '); if (s) ekle(yol('belgeDurumu'), 'Sürücü belgesi', s, b, im(undefined, 'belge', 'belgeDurumu')); else bilgi('Sürücü belgesi', b) }
      { const s = y('verildigi').replace(/\n/g, ' '), [a1, a2] = s.split(/\s*[-/]\s*/), il = secenekEslestir(ILLER, a1), adaylar = il ? [] : ILLER.filter((x) => secenekEslestir(getIlceler(x), s))
        if (il) { ekle(yol('belgeIli'), 'Belgenin verildiği il', il, s, im(undefined, 'verildigi')); if (a2) ekle(yol('belgeIlcesi'), 'Belgenin verildiği ilçe', a2, s, { ...im(undefined, 'verildigi'), serbest: true }) }
        else if (adaylar.length === 1) { ekle(yol('belgeIli'), 'Belgenin verildiği il', adaylar[0], s, im(undefined, 'verildigi')); ekle(yol('belgeIlcesi'), 'Belgenin verildiği ilçe', secenekEslestir(getIlceler(adaylar[0]), s), s, im(undefined, 'verildigi')) }
        else bilgi('Belgenin verildiği yer', s) }
      a.yazi('belgeNo', 'Belge no', yol('belgeNo')); bilgi('Belge sınıfı', y('sinif'))
      { const s = yalin(y('aday')); if (/^(hayir|evet)$/.test(s)) ekle(yol('adaylik'), 'Aday sürücü', s === 'evet' ? 'ADAY' : 'ASİL', y('aday'), im(undefined, 'aday')) }
      { const s = y('ogrenim').replace(/\n/g, ' '), t = yalin(s), v = /onlisans|yuksekokul(?!lisans)/.test(t) ? 'Yüksek Okul' : /lisans|universite/.test(t) ? 'Lisans' : /lise/.test(t) ? 'Lise' : /ortaokul|ilkogretim/.test(t) ? 'Orta Okul' : /ilkokul/.test(t) ? 'İlk Okul' : /tespit|bilinmiyor|belirsiz/.test(t) ? 'BELİRSİZ' : undefined
        if (v) ekle(yol('ogrenim'), 'Öğrenim durumu', v, s, { ...im((/ilkogretim/.test(t)) && 'İlköğretimin karşılığı sistemde yok; orta okul seçildi.', 'ogrenim') }); else bilgi('Öğrenim durumu', s) }
      { const s = y('promil'), h = kod('alkolKontrol', 'Alkol kontrolü', K.alkol), sy = /\d+[.,]\d+|\b0\b/.exec(s)?.[0], kontrol = h ? K.alkol[h] : ''
        if (/alkolsuz/.test(yalin(s))) ekle(yol('alkol'), 'Alkol', '0.00', [s, kontrol].filter(Boolean).join(' · '), im(undefined, 'promil')); else if (sy) { const v = Number(sy.replace(',', '.')); ekle(yol('alkol'), 'Alkol', v ? String(v) : '0.00', [s, kontrol].filter(Boolean).join(' · '), { ...im((v > 4) && 'Promil değeri olağan dışı.', 'promil') }) } else bilgi('Alkol', [s, kontrol].filter(Boolean).join(' · '), s ? 'Promil değeri yazılmamış.' : undefined) }
      { const h = kod('psiko', 'Psiko-fiziksel durum', K.psiko); if (h && h < 5) ekle(yol('psikoFizikselSuphe'), 'Psiko-fiziksel durum şüphesi', 'VAR', belge(h, K.psiko), im(undefined, 'psiko')); if (h) bilgi('Psiko-fiziksel durum', K.psiko[h]) }
      { const h = kod('kemer', 'Emniyet kemeri / kask', K.surucuKemer); if (h) bilgi('Emniyet kemeri / kask', K.surucuKemer[h]) }
      bilgi('Telefon', /[1-9]/.test(y('telefon')) ? y('telefon') : ''); bilgi('Tutanaktaki kural ihlali', [y('ihlal1'), y('ihlal2')].filter(Boolean).join(', '), 'Kolluğun kanaatidir; kusura aktarılmaz.')
      void belge
    }
  }
  for (const [s, no] of surucuArac.filter((x) => x > 0).entries()) { const i = aracNo.indexOf(no); if (i >= 0) surucusu[i] = s }
  for (const no of surucuArac.filter((x) => x < 0)) { const i = aracNo.indexOf(-no); if (i >= 0) surucusu[i] = null }

  for (const p of sayfalar.filter((x) => x.tur === 'kisi')) {
    for (let i = 0; i < 8; i++) {
      const on = `k${i}.`, var_ = (k: string) => temiz(p.deger[on + k]?.s)
      if (!var_('ad') && !var_('tckn')) continue
      const yaya = /^2/.test(var_('tur')), tur: Varlik = yaya ? 'yayalar' : 'yolcular', n = sayi[tur]++, a = okuyucu(p, on, `${yaya ? 'Yaya' : 'Yolcu'} ${n + 1}`, tur, n), { y, im, bilgi, ekle, kod } = a, yol = (k: string) => `${tur}[].${k}`
      if (!/^[12]/.test(var_('tur'))) uyarilar.push(`${var_('ad')}: yolcu mu yaya mı olduğu okunamadı; yolcu sayıldı.`)
      a.yazi('ad', 'Adı soyadı', yol('adSoyad')); kimlik(a, yol('tckn')); dogumYili(a)
      if (yaya) cinsiyet(a, yol('cinsiyet')); else bilgi('Cinsiyet', /^[ek]$/i.test(y('cins')) ? (/^e$/i.test(y('cins')) ? 'Erkek' : 'Kadın') : '')
      { const h = kod('sonuc', 'Kaza sonucu', K.kisiSonuc); if (h) ekle(yol('kazaSonucu'), 'Kaza sonucu', h === 1 ? 'EXS' : 'YARALI', a.belge(h, K.kisiSonuc), im(undefined, 'sonuc')) }
      if (yaya) { a.secim('hareket', 'Kaza öncesi hareket', yol('kazaOncesiHareket'), K.yayaHareket, K.yayaHareket); a.secim('giysi', 'Giysi', yol('giysi'), K.giysi, K.giysi)
        const h = kod('alkol', 'Alkol kontrolü', K.alkol), pr = /\d+[.,]\d+/.exec(y('promil'))?.[0]; if (h || pr) ekle(yol('alkol'), 'Alkol kontrolü', [h && K.alkol[h], pr && `${pr} promil`].filter(Boolean).join(' · '), [h, pr].filter(Boolean).join(' / '), im(undefined, 'alkol', 'promil')) }
      else { bilgi('Bulunduğu araç', y('arac') && `Araç ${y('arac')}`); a.secim('yer', 'Araçta bulunduğu yer', yol('aractaYer'), K.koltuk, K.koltuk); a.secim('kemer', 'Kemer / kask', yol('guvenlikEkipmani'), K.yolcuKemer, K.yolcuKemer) }
      bilgi('Tutanaktaki kural ihlali', y('ihlal').replace(/\n/g, ', '), 'Kolluğun kanaatidir; kusura aktarılmaz.')
    }
    const s = temiz(p.deger.ozet?.s).replace(/^\s*M\s*[.,]?\s*KAZANIN ÖZET[İI]\s*:?\s*/i, '')
    if (s) ozet = [ozet, s].filter(Boolean).join('\n')
  }

  const kroki = sayfalar.find((p) => p.tur === 'kroki')
  if (kroki) {
    const a = okuyucu(kroki, '', 'Tutanağı düzenleyen')
    a.yazi('p0.ad', 'Tutanağı dolduran personel', 'dosya.tutanakPersoneli', { tutanakta: true }); a.yazi('p0.sicil', 'Personel sicil no', 'dosya.tutanakSicilNo', { tutanakta: true })
    a.bilgi('İkinci personel', [a.y('p1.ad'), a.y('p1.rutbe'), a.y('p1.sicil')].filter(Boolean).join(' · ')); a.bilgi('Tanzim tarihi', [a.y('tanzimTarihi'), a.y('tanzimSaati').replace(/^:\s*/, '')].filter(Boolean).join(' '))
  }
  // Eksik sayfa varsa sayılar karşılaştırılmaz, eksik olan söylenir
  const eksik = ([['yer', 'kaza yeri ve yol'], ['arac', 'araç ve sürücü'], ['kisi', 'yolcu / yaya ve özet']] as const).filter(([t]) => !sayfalar.some((p) => p.tur === t))
  if (eksik.length) uyarilar.push(`Okunan belgede şu sayfalar yok: ${eksik.map(([, ad]) => ad).join(', ')}.`)
  if (yer) sayilariDenetle(yer, oneriler, sayi, uyarilar, (t) => sayfalar.some((p) => p.tur === t))
  return { oneriler, bilgiler, uyarilar: [...new Set(uyarilar)], ozet, sayi, surucusu, mahalle }
}

interface KisiOkuyucu { y: (id: string) => string; im: (neden: string | undefined | false, ...ids: string[]) => EkBilgi; bilgi: (e: string, d: string | undefined, n?: string) => void; ekle: (yol: string, e: string, d: unknown, b: string, o?: EkBilgi) => void }
function kimlik(a: KisiOkuyucu, yol: string) {
  const s = a.y('tckn').replace(/\n/g, ' '), t = s.replace(/\s/g, '')
  if (!s) return
  a.ekle(yol, 'Kimlik no', /^\d+$/.test(t) ? t : s, s, { serbest: true, ...a.im(/^\d+$/.test(t) && !tcknGecerli(t) && 'Geçerli bir T.C. kimlik no değil; rakamları kontrol edin.', 'tckn') })
}
const dogumYili = (a: KisiOkuyucu) => a.bilgi('Doğum yılı', /\d{4}/.exec(a.y('dogum'))?.[0], 'Sistem gün, ay ve yıl ister; tutanakta yalnız yıl var.')
function cinsiyet(a: KisiOkuyucu, yol: string) { const s = a.y('cins'); if (/^[ek]$/i.test(s)) a.ekle(yol, 'Cinsiyet', /^e$/i.test(s) ? 'ERKEK' : 'KADIN', s, a.im(undefined, 'cins')) }

/** H. Kaza sonucu tablosu ile kişi listesinin tutarlılığı (yanlış okuma ya da eksik sayfa buradan anlaşılır) */
function sayilariDenetle(yer: HamSayfa, oneriler: Oneri[], sayi: Cozum['sayi'], uyarilar: string[], var_: (t: SayfaTuru) => boolean) {
  const n = (id: string) => { const s = temiz(yer.deger[id]?.s); return /^\d+$/.test(s) ? +s : undefined }
  const say = (v: Varlik, s: string) => oneriler.filter((o) => o.varlik === v && o.yol.endsWith('.kazaSonucu') && o.deger === s).length
  for (const [v, k, ad] of [['suruculer', 'surucu', 'sürücü'], ['yolcular', 'yolcu', 'yolcu'], ['yayalar', 'yaya', 'yaya']] as const) for (const [s, ek, yazi] of [['EXS', 'Olu', 'ölü'], ['YARALI', 'Yarali', 'yaralı']] as const) {
    if (!var_(v === 'suruculer' ? 'arac' : 'kisi')) continue
    const t = n(k + ek), l = say(v, s)
    if (t !== undefined && t !== l) uyarilar.push(`Kaza sonucu tablosunda ${t} ${yazi} ${ad} yazıyor, kişi listesinden ${l} okundu.`)
  }
  const a = n('aracSayisi')
  if (a && var_('arac') && a !== sayi.araclar) uyarilar.push(`Tutanakta araç sayısı ${a}, araç sayfalarından ${sayi.araclar} araç okundu.`)
}
