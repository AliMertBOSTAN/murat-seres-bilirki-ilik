/**
 * Sürücü Yaşı, Cinsiyeti ve Boyu — saf hesap (React'siz). Excel formülleri:
 *  4.14 G5 = DATEDIF(doğum, kaza, "Y") · G6 = DATEDIF(ehliyet, kaza, "Y") · G7 <21 → DS-AGE.02, ≥65 → DS-AGE.03, aksi DS-AGE.01 · G9 ≥18 reşit
 *       G10 t_reak = 0,75 + max(0, (yaş − 65) / 20)
 *  4.15 G5 Kadın → DS-GEN.01, Erkek → DS-GEN.02, aksi DS-GEN.03 · G7 koltuk ya da kemer "Uyumsuz" → risk · G8 özel durum ≠ Yok → hassasiyet
 *  4.16 G5 boy ≤ 0 → veri yok, < 155 → DS-HT.02, > 188 → DS-HT.03, aksi DS-HT.01 · G7 boy + koltuk ray + kemer kolon belirtilmişse yeterli veri
 *       G9 kemer kolonu "Uyumsuz" ya da airbag "Çakışma Var" → yüksek risk
 * Değerlendirme (nedensellik, KÇ, inceleme, delil) yalnız bilirkişiden gelir; hesaplardan seçilmez.
 */
import type { CaseData } from '@/model/case'
import { aracAdi, surucununAraci } from '@/engine/aracSurucu'
import { BOLUMLER, BOLUM_IDLERI, type BolumId, type BolumVeri, type FizyoVeri } from './alanlar'

export const evetMi = (v: unknown) => v === true || /^(evet|true)$/i.test(String(v ?? '').trim())
const dolu = (v: unknown) => String(v ?? '').trim() !== ''
const metin = (v: unknown) => String(v ?? '').trim()

export const fizyoVerisi = (c: Pick<CaseData, 'suruculer'>, i: number): FizyoVeri => ((c.suruculer[i] as Record<string, unknown> | undefined)?.fizyo ?? {}) as FizyoVeri
export const bolumVerisi = (c: Pick<CaseData, 'suruculer'>, i: number, b: BolumId): BolumVeri => fizyoVerisi(c, i)[b] ?? {}

/** Tarih: "1975-11-24T00:00:00", "1975-11-24", "24.11.1975" → {y,m,d}; yalnız yıl "1975" → {y, yalnizYil} */
export function tarihCoz(v: unknown): { y: number; m: number; d: number; yalnizYil?: boolean } | null {
  const t = metin(v)
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t)
  if (m) return { y: +m[1], m: +m[2], d: +m[3] }
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(t)
  if (m && +m[2] >= 1 && +m[2] <= 12) return { y: +m[3], m: +m[2], d: +m[1] }
  m = /^(\d{4})$/.exec(t)
  if (m && +m[1] > 1900) return { y: +m[1], m: 7, d: 1, yalnizYil: true }
  return null
}
/** Excel DATEDIF(baş, son, "Y"): tamamlanan yıl */
export function tamYil(bas: unknown, son: unknown): { yil: number; yalnizYil: boolean } | null {
  const a = tarihCoz(bas), b = tarihCoz(son)
  if (!a || !b) return null
  let y = b.y - a.y
  if (!a.yalnizYil && !b.yalnizYil && (b.m < a.m || (b.m === a.m && b.d < a.d))) y--
  return { yil: y, yalnizYil: !!(a.yalnizYil || b.yalnizYil) }
}
/** "175", "175 cm", "1,75", "1.75 m" → cm; tanınmazsa null */
export function boyCm(v: unknown): number | null {
  const m = /(\d+(?:[.,]\d+)?)/.exec(metin(v))
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  if (!Number.isFinite(n) || n <= 0) return null
  return n < 3 ? Math.round(n * 100) : n
}
export const reaksiyonSuresi = (yas: number) => 0.75 + Math.max(0, (yas - 65) / 20)
/** Veri Girişi › gün durumu → Excel seyir/ışık koşulu */
export function isikKosulu(gunDurumu: unknown): string | undefined {
  const g = metin(gunDurumu).toLocaleLowerCase('tr-TR')
  return !g ? undefined : g.startsWith('gece') ? 'Gece' : g.includes('alacakaranlık') ? 'Alacakaranlık' : g === 'gündüz' ? 'Gündüz' : undefined
}
export function cinsiyetCoz(v: unknown): 'Kadın' | 'Erkek' | undefined {
  const s = metin(v).toLocaleLowerCase('tr-TR')
  return /^kad[ıi]n/.test(s) ? 'Kadın' : /^erkek/.test(s) ? 'Erkek' : undefined
}

export type CeklistDurumu = 'TAMAMLANDI' | 'EKSİK / KONTROL GEREKLİ' | 'KOŞULLU TAMAMLANDI' | 'Doldurulmadı'
export interface CeklistOzeti { evet: number; toplam: number; cevaplanan: number; durum: CeklistDurumu }
/** Excel CEKLIST!E2: hepsi EVET → tamamlandı; bir HAYIR → eksik; aksi koşullu (hiç cevap yoksa "doldurulmadı") */
export function ceklistOzeti(b: BolumId, v: BolumVeri): CeklistOzeti {
  const cv = BOLUMLER[b].ceklist.map((m) => metin(v.ceklist?.[m.no]).toLocaleUpperCase('tr-TR'))
  const evet = cv.filter((x) => x === 'EVET').length, cevaplanan = cv.filter(Boolean).length, toplam = cv.length
  const durum: CeklistDurumu = !cevaplanan ? 'Doldurulmadı' : evet === toplam ? 'TAMAMLANDI' : cv.includes('HAYIR') ? 'EKSİK / KONTROL GEREKLİ' : 'KOŞULLU TAMAMLANDI'
  return { evet, toplam, cevaplanan, durum }
}

export interface Profil { etiket: string; deger: string }
export interface BolumSonucu {
  bolum: BolumId; veri: BolumVeri; acik: boolean; raporda: boolean
  /** bilirkişi bölüme bir şey girdi mi (girdi, seçim, çeklist ya da not) */
  doldurulmus: boolean
  /** otomatik mütalaa için yeterli veri (yoksa Excel'in "veri yok" metni) */
  veriYeterli: boolean
  profil: Profil[]; ceklist: CeklistOzeti; uyarilar: string[]; mutalaa: string
}

const sirala = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ve ${xs.at(-1)}`)
const sayi = (n: number, k = 2) => n.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k })
/** Bilirkişi seçimlerinden "X "değer"" cümleleri (yalnız seçilenler) */
function degerlendirmeCumlesi(v: BolumVeri, konu: string): string {
  const d = v.degerler ?? {}, ad: Record<string, string> = { olusum: 'kaza oluşumu nedensellik derecesi', sonuc: 'sonuç şiddeti nedensellik derecesi', kacinma: 'kaçınılabilirlik temeli', inceleme: 'inceleme durumu' }
  const parcalar = Object.keys(ad).filter((k) => dolu(d[k])).map((k) => `${ad[k]} "${metin(d[k])}"`)
  const delil = dolu(d.delil) ? `Mevcut deliller (${metin(d.delil)}) ışığında ` : 'Mevcut deliller ışığında '
  return parcalar.length ? `${delil}${konu} ${sirala(parcalar)} olarak değerlendirilmiştir.` : ''
}
const TAKDIR_SON = 'kesin hukuki nitelendirme ve sorumluluk takdiri Sayın Mahkemenin/Hâkimin takdirindedir.'
const notEki = (v: BolumVeri) => (dolu(v.not) ? ` ${metin(v.not).replace(/([^.!?])$/, '$1.')}` : '')

function doldurulmus(v: BolumVeri) {
  return Object.values(v.degerler ?? {}).some(dolu) || Object.values(v.ceklist ?? {}).some(dolu) || dolu(v.not)
}

/** Görüş – Fren İzi – Hız'da bu sürücü için elle girilen tepki süresi (yoksa null → Ayarlar varsayılanı) */
export function gfhTepki(s: Record<string, unknown>): number | null {
  const n = Number(metin((s.gfh as Record<string, unknown> | undefined)?.tepkiSuresi).replace(',', '.'))
  return dolu((s.gfh as Record<string, unknown> | undefined)?.tepkiSuresi) && Number.isFinite(n) ? n : null
}
const KAZA_TURU: Record<string, string> = { maddi: 'Maddi hasarlı', yaralanmali: 'Yaralanmalı', olumlu: 'Ölümlü' }
const belirtilmis = (x: unknown) => dolu(x) && x !== 'Belirtilmemiş' && x !== 'Tespit Edilemedi'
/** Cinsiyet (4.15) ve boy (4.16) bölümleri aynı kokpit unsurlarını sorar; çelişen cevaplar iki bölümde de uyarılır (tutarsızlık #79) */
export function caprazUyarilar(c: Pick<CaseData, 'suruculer'>, i: number): string[] {
  const g = bolumVerisi(c, i, 'cinsiyet').degerler ?? {}, b = bolumVerisi(c, i, 'boy').degerler ?? {}, out: string[] = []
  if (belirtilmis(g.kemerUyumu) && belirtilmis(b.kemerKolon) && g.kemerUyumu !== b.kemerKolon) out.push(`Emniyet kemeri uyumu çelişiyor: cinsiyet / ergonomi bölümünde "${g.kemerUyumu}", boy / kokpit bölümünde kemer kolon ayarı "${b.kemerKolon}".`)
  const kokpitUyumsuz = b.koltukRay === 'Uyumsuz' || b.direksiyon === 'Uyumsuz'
  if (g.koltukUyumu === 'Uygun' && kokpitUyumsuz) out.push('Koltuk / pedal uyumu çelişiyor: cinsiyet / ergonomi bölümünde "Uygun", boy / kokpit bölümünde koltuk ya da direksiyon "Uyumsuz".')
  if (g.koltukUyumu === 'Uyumsuz' && b.koltukRay && b.koltukRay !== 'Uyumsuz' && b.koltukRay !== 'Belirtilmemiş' && b.direksiyon === 'Uygun') out.push('Koltuk / pedal uyumu çelişiyor: cinsiyet / ergonomi bölümünde "Uyumsuz", boy / kokpit bölümünde koltuk ve direksiyon uygun.')
  return out
}

export function yasHesapla(c: CaseData, i: number, kisa: string): BolumSonucu {
  const s = c.suruculer[i] ?? {}, v = bolumVerisi(c, i, 'yas'), d = v.degerler ?? {}, kaza = c.kazaYeri?.tarih
  const yas = tamYil(s.dogumTarihi, kaza), kidem = dolu(d.ehliyetTarihi) ? tamYil(d.ehliyetTarihi, kaza) : null
  const uyarilar: string[] = []
  if (!dolu(kaza)) uyarilar.push('Kaza tarihi girilmedi (Veri Girişi › 1. Kaza Yer ve Zamanı); yaş hesaplanamıyor.')
  if (!dolu(s.dogumTarihi)) uyarilar.push('Sürücünün doğum tarihi girilmedi; yaş hesaplanamıyor.')
  else if (!tarihCoz(s.dogumTarihi)) uyarilar.push('Doğum tarihi tanınmadı (gg.aa.yyyy ya da yyyy-aa-gg yazın).')
  if (yas?.yalnizYil) uyarilar.push('Yalnız yıl bilindiğinden yaş bir yıl sapabilir.')
  if (yas && yas.yil < 0) uyarilar.push('Doğum tarihi kaza tarihinden sonra görünüyor; tarihleri kontrol edin.')
  if (kidem && kidem.yil < 0) uyarilar.push('Ehliyet tarihi kaza tarihinden sonra görünüyor; tarihleri kontrol edin.')
  if (dolu(d.ehliyetTarihi) && !tarihCoz(d.ehliyetTarihi)) uyarilar.push('Ehliyet tarihi tanınmadı.')
  const gecerli = yas && yas.yil >= 0 ? yas.yil : null
  const grup = gecerli === null ? null : gecerli < 21 ? { kod: 'DS-AGE.02', ad: 'Genç sürücü / aday (21 yaş altı)' } : gecerli >= 65 ? { kod: 'DS-AGE.03', ad: 'İleri yaş sürücü (65 ve üzeri)' } : { kod: 'DS-AGE.01', ad: 'Standart sürüş yaşı (21–64)' }
  const resit = gecerli === null ? null : gecerli >= 18 ? 'Reşit' : 'Reşit olmayan'
  if (gecerli !== null && gecerli < 18) uyarilar.push('Sürücü kaza tarihinde 18 yaşından küçük: sürücü belgesi durumunu ayrıca inceleyin.')
  // Ehliyet alındığı gündeki yaş (tutarsızlık #81): 16 altı olanaksız; 16–17 yalnız M / A1 / B1 sınıfları
  const belgeYasi = dolu(d.ehliyetTarihi) ? tamYil(s.dogumTarihi, d.ehliyetTarihi) : null
  if (belgeYasi && belgeYasi.yil < 16) uyarilar.push(`Ehliyet verildiğinde sürücü ${Math.max(0, belgeYasi.yil)} yaşında görünüyor; doğum ve ehliyet tarihlerini kontrol edin.`)
  else if (belgeYasi && belgeYasi.yil < 18) uyarilar.push(`Ehliyet ${belgeYasi.yil} yaşında alınmış: 18 yaş altında yalnız M, A1 ve B1 sınıfı verilir; belge sınıfını kontrol edin.`)
  const t = gecerli === null ? null : reaksiyonSuresi(gecerli)
  // Görüş – Fren İzi – Hız hesabı bu süreyi kendiliğinden kullanmaz (tutarsızlık #80)
  if (t !== null && t > 0.75) uyarilar.push(`Yaşa bağlı ek reaksiyon süresi +${sayi(t - 0.75)} sn. Görüş – Fren İzi – Hız hesabı ${gfhTepki(s) === null ? 'Ayarlar\'daki varsayılan tepki süresini' : `girilen ${sayi(gfhTepki(s)!)} sn tepki süresini`} kullanır; bu ek süre orada kendiliğinden eklenmez — gerekiyorsa o sürücünün tepki süresini düzeltin.`)
  const isik = metin(d.isik) || isikKosulu(c.yolCevre?.gunDurumu)
  const profil: Profil[] = [
    { etiket: 'Kronolojik yaş', deger: gecerli === null ? '—' : `${gecerli}${yas?.yalnizYil ? ' (yaklaşık)' : ''}` },
    { etiket: 'Ehliyet kıdemi (yıl)', deger: kidem && kidem.yil >= 0 ? String(kidem.yil) : '—' },
    { etiket: 'Yaş grubu', deger: grup ? `${grup.kod} — ${grup.ad}` : '—' },
    { etiket: 'Reşitlik', deger: resit ?? '—' },
    { etiket: 'Baz reaksiyon süresi t_reak', deger: t === null ? '—' : `${sayi(t)} sn` },
    { etiket: 'Seyir / ışık koşulu', deger: isik ?? '—' },
  ]
  const veriYeterli = gecerli !== null
  const mutalaa = !veriYeterli ? BOLUMLER.yas.veriYokMetni : [
    `Dosya kapsamında incelenen ${kisa} yönünden sürücünün ${sirala([
      `kaza tarihinde ${gecerli}${yas?.yalnizYil ? ' (yaklaşık)' : ''} yaşında olduğu (${grup!.ad} – ${grup!.kod}, ${resit!.toLocaleLowerCase('tr-TR')})`,
      ...(kidem && kidem.yil >= 0 ? [`ehliyet kıdeminin ${kidem.yil} yıl olduğu`] : []),
      ...(dolu(d.kisit) ? [`ehliyet kısıt/sağlık kodunun "${metin(d.kisit)}" olduğu`] : []),
    ])} tespit edilmiştir.`,
    `ST-02.4.14 Madde 15 modeli uyarınca${isik ? ` ${isik.toLocaleLowerCase('tr-TR')} seyir koşulunda` : ''} sürücünün yaşına bağlı baz reaksiyon süresinin (t_reak) ${sayi(t!)} sn düzeyinde olduğu belirlenmiş; adli tıp/sağlık kaydı "${metin(d.adliTip) || 'Kayıt / bulgu yok'}" olarak işlenmiştir.`,
    degerlendirmeCumlesi(v, 'sürücünün yaş faktörünün'),
    `Sürücünün yaşı tek başına kusur üretmez; ${TAKDIR_SON}`,
  ].filter(Boolean).join(' ')
  return sonuc('yas', v, veriYeterli, profil, uyarilar, mutalaa, dolu(d.ehliyetTarihi) || dolu(d.kisit) || dolu(d.isik) || dolu(d.adliTip) || doldurulmus(v))
}

export function cinsiyetHesapla(c: CaseData, i: number, kisa: string): BolumSonucu {
  const s = c.suruculer[i] ?? {}, v = bolumVerisi(c, i, 'cinsiyet'), d = v.degerler ?? {}
  const cins = cinsiyetCoz(s.cinsiyet), kod = cins === 'Kadın' ? 'DS-GEN.01' : cins === 'Erkek' ? 'DS-GEN.02' : 'DS-GEN.03'
  const uyum = [metin(d.koltukUyumu), metin(d.kemerUyumu)]
  const ergonomi = uyum.includes('Uyumsuz') ? 'Risk mevcut (incelenmeli)' : uyum.every((x) => x === 'Uygun') ? 'Uygun / risk yok' : uyum.some(Boolean) ? 'Tam tespit edilemedi' : '—'
  const ozel = !dolu(d.ozelDurum) ? '—' : d.ozelDurum === 'Yok' ? 'Standart biyomekanik profil' : 'Özel tıbbi / biyomekanik hassasiyet'
  const uyarilar: string[] = []
  if (!cins) uyarilar.push(dolu(s.cinsiyet) ? `Cinsiyet "${metin(s.cinsiyet)}" olarak girilmiş; ${kod} (belirtilmemiş / doğrulanamadı) sayılır.` : 'Sürücünün cinsiyeti girilmedi (Veri Girişi › Sürücüler).')
  const etkili = ['Ortam belirleyici', 'Katkı sağlayıcı', 'Doğrudan etkili'].includes(metin(d.olusum))
  const dayanak = uyum.includes('Uyumsuz') || (dolu(d.ozelDurum) && d.ozelDurum !== 'Yok')
  const etkiliSecim = etkili || metin(d.olusum) === 'Kritik / zorunlu bağ'
  if (etkiliSecim && !dayanak && !dolu(v.not)) uyarilar.push(`Cinsiyet tek başına kusur üretmez: ergonomi uyumsuzluğu ya da özel fizyolojik durum işaretlenmeden oluşum derecesi "${metin(d.olusum)}" seçildi; gerekçesini bilirkişi notuna yazın.`)
  if (/^KÇ-0[13]/.test(metin(d.kacinma)) && !dayanak && !dolu(v.not)) uyarilar.push(`Kaçınılabilirlik "${metin(d.kacinma)}" seçildi ama ergonomi uyumsuzluğu işaretli değil; cinsiyetin kaçınmaya etkisi yoksa KÇ-00 seçin ya da gerekçe yazın.`)
  uyarilar.push(...caprazUyarilar(c, i))
  const profil: Profil[] = [
    { etiket: 'Cinsiyet', deger: cins ?? (metin(s.cinsiyet) || '—') }, { etiket: 'Durum sınıflandırma kodu', deger: kod },
    { etiket: 'Oluşum etkisi (ilke)', deger: 'Tek başına etken değil' }, { etiket: 'Ergonomik risk', deger: ergonomi }, { etiket: 'Özel biyomekanik risk', deger: ozel },
    // Excel G9 / G11 sabit yazıydı (tutarsızlık #74): Veri Girişi ve Kaza Profili'nden
    { etiket: 'Sürücü belgesi durumu', deger: metin(s.belgeDurumu) || '—' },
    { etiket: 'Kaza türü', deger: KAZA_TURU[String((c.kazaProfili as { sonuc?: string } | undefined)?.sonuc ?? '')] ?? '—' },
  ]
  if (dolu(s.boy) || dolu(s.kilo)) profil.push({ etiket: 'Boy / kilo', deger: [metin(s.boy) && `${metin(s.boy)}${/\d$/.test(metin(s.boy)) ? ' cm' : ''}`, metin(s.kilo) && `${metin(s.kilo)}${/\d$/.test(metin(s.kilo)) ? ' kg' : ''}`].filter(Boolean).join(' / ') })
  const veriYeterli = !!cins
  const tespit = [dolu(d.koltukUyumu) && `koltuk/pedal/görüş erişim uyumu "${metin(d.koltukUyumu)}"`, dolu(d.kemerUyumu) && `emniyet kemeri/başlık uyumu "${metin(d.kemerUyumu)}"`, dolu(d.ozelDurum) && `özel fizyolojik durum "${metin(d.ozelDurum)}"`].filter(Boolean) as string[]
  const mutalaa = !veriYeterli ? BOLUMLER.cinsiyet.veriYokMetni : [
    `Dosya kapsamında incelenen ${kisa} yönünden sürücü cinsiyeti "${cins}" (${kod}) olarak kayıt altına alınmıştır.`,
    tespit.length ? `${sirala(tespit).replace(/^./, (x) => x.toLocaleUpperCase('tr-TR'))} olarak tespit edilmiştir${ergonomi !== '—' ? ` (ergonomik risk: ${ergonomi.toLocaleLowerCase('tr-TR')})` : ''}.` : '',
    `Adli tıp/travma kaydı "${metin(d.adliTip) || 'Kayıt / bulgu yok'}" olup sürücü cinsiyetinin kaza oluşum mekanizmasıyla tek başına teknik/fiziksel bir bağlantısı bulunmamaktadır.`,
    degerlendirmeCumlesi(v, 'ergonomi ve biyomekanik yönünden'),
    `Sürücünün cinsiyeti tek başına kusur veya etkenlik üretmez; ${TAKDIR_SON}`,
  ].filter(Boolean).join(' ')
  return sonuc('cinsiyet', v, veriYeterli, profil, uyarilar, mutalaa, doldurulmus(v))
}

export function boyHesapla(c: CaseData, i: number, kisa: string): BolumSonucu {
  const s = c.suruculer[i] ?? {}, v = bolumVerisi(c, i, 'boy'), d = v.degerler ?? {}
  const boy = boyCm(s.boy), uyarilar: string[] = []
  if (!dolu(s.boy)) uyarilar.push('Sürücünün boyu girilmedi (Veri Girişi › Sürücüler › Boyu).')
  else if (boy === null) uyarilar.push(`Boy "${metin(s.boy)}" sayı olarak okunamadı; santimetre yazın (ör. 172).`)
  else if (boy < 100 || boy > 230) uyarilar.push(`Boy ${boy} cm olağan aralığın dışında; birimi kontrol edin.`)
  const sinif = boy === null ? null : boy < 155 ? { kod: 'DS-HT.02', ad: 'Aşırı kısa boy / pedal-görüş riski', gorus: 'Kısa boy kör nokta riski (ön kaput / A sütunu)' } : boy > 188 ? { kod: 'DS-HT.03', ad: 'Aşırı uzun boy / sıkışma-tavan riski', gorus: 'Tavan / ayna hiza riski' } : { kod: 'DS-HT.01', ad: 'Ergonomik uyumlu boy aralığı', gorus: 'Standart' }
  uyarilar.push(...caprazUyarilar(c, i))
  const veriYeterli = boy !== null && belirtilmis(d.koltukRay) && belirtilmis(d.kemerKolon)
  const airbagRisk = d.kemerKolon === 'Uyumsuz' || d.airbag === 'Çakışma Var' ? 'Yüksek risk' : 'Doğrulanmalı'
  const profil: Profil[] = [
    { etiket: 'Boy', deger: boy === null ? '—' : `${boy} cm` }, { etiket: 'Boy sınıfı', deger: sinif ? `${sinif.kod} — ${sinif.ad}` : 'Veri yok' },
    { etiket: 'Veri yeterliliği', deger: veriYeterli ? 'Yeterli veri' : 'Yetersiz bilgi / veri yok' },
    { etiket: 'Ön görüş ve A sütunu riski', deger: sinif?.gorus ?? 'Belirsiz' }, { etiket: 'Hava yastığı ve kemer riski', deger: airbagRisk },
  ]
  const ayar = [belirtilmis(d.koltukRay) && `koltuk kızak/ray konumu "${metin(d.koltukRay)}"`, belirtilmis(d.direksiyon) && `direksiyon yükseklik/derinlik ayarı "${metin(d.direksiyon)}"`, belirtilmis(d.kemerKolon) && `emniyet kemeri kolon ayarı "${metin(d.kemerKolon)}"`, belirtilmis(d.airbag) && `hava yastığı açılma bölgesi ile "${metin(d.airbag).toLocaleLowerCase('tr-TR')}"`].filter(Boolean) as string[]
  const mutalaa = !veriYeterli ? BOLUMLER.boy.veriYokMetni : [
    `Dosya kapsamında incelenen ${kisa} yönünden sürücünün boyu ${boy} cm olup ${sinif!.kod} (${sinif!.ad.toLocaleLowerCase('tr-TR')}) sınıfındadır.`,
    `Kokpit incelemesinde ${sirala(ayar)} olarak tespit edilmiştir${dolu(d.olcumKaynagi) ? ` (kaynak: ${metin(d.olcumKaynagi)})` : ''}.`,
    `Ön görüş yönünden ${sinif!.gorus.toLocaleLowerCase('tr-TR')}; hava yastığı ve kemer yönünden ${airbagRisk.toLocaleLowerCase('tr-TR')} değerlendirmesi yapılmıştır.`,
    degerlendirmeCumlesi(v, 'kokpit antropometrik uyumunun'),
    `Sürücünün boyu tek başına kusur üretmez; ${TAKDIR_SON}`,
  ].filter(Boolean).join(' ')
  return sonuc('boy', v, veriYeterli, profil, uyarilar, mutalaa, doldurulmus(v))
}

function sonuc(bolum: BolumId, veri: BolumVeri, veriYeterli: boolean, profil: Profil[], uyarilar: string[], mutalaa: string, doldurulmus: boolean): BolumSonucu {
  const acik = evetMi(veri.acik)
  return { bolum, veri, acik, raporda: acik && evetMi(veri.raporaEkle), doldurulmus, veriYeterli, profil, ceklist: ceklistOzeti(bolum, veri), uyarilar, mutalaa: mutalaa + notEki(veri) }
}

export interface Surucu { index: number; ad: string; kisa: string }
export function fizyoSuruculeri(c: Pick<CaseData, 'araclar' | 'suruculer'>): Surucu[] {
  return c.suruculer.map((x, i) => { const a = surucununAraci(c, i), ad = metin(x.adi); return { index: i, kisa: `${i + 1}. Sürücü`, ad: `${i + 1}. Sürücü${ad ? ` — ${ad}` : ''}${a !== null ? ` (${aracAdi(c, a)})` : ''}` } })
}
const HESAP = { yas: yasHesapla, cinsiyet: cinsiyetHesapla, boy: boyHesapla } as const
/** Mütalaada sürücünün anılışı: "1. Araç Sürücüsü" (araç eşleşmesi varsa) ya da "1. Sürücü" */
export function surucuAnilis(c: Pick<CaseData, 'araclar' | 'suruculer'>, i: number): string {
  const a = surucununAraci(c, i)
  return a !== null ? `${a + 1}. Araç Sürücüsü` : `${i + 1}. Sürücü`
}
export const bolumHesapla = (c: CaseData, i: number, b: BolumId) => HESAP[b](c, i, surucuAnilis(c, i))
export const fizyoHesapla = (c: CaseData, i: number) => BOLUM_IDLERI.map((b) => bolumHesapla(c, i, b))
