/**
 * Emniyet Kemeri İncelemesi hesabı. Üç konu birbirinden ayrı tutulur:
 *  1) sistem sağlam mı (bağlantı, kilit, sarma) · 2) kemerin kullanıldığını / kullanılmadığını gösteren bulgular · 3) bilirkişinin kanaati.
 * Excel kilit kusurundan "takmadı" sonucu çıkarır; burada çıkarılmaz: kusurlu kemer takılı, sağlam kemer takılmamış olabilir.
 * Risk puanı Excel'deki gibi kusurlu cevapların ortalamasıdır (AVERAGE); kusur oranı değildir.
 */
import type { CaseData } from '@/model/case'
import { aracAdi, surucununAraci } from '@/engine/aracSurucu'
import { BASAMAKLAR, BOLUMLER, BULGULAR, DURUM_BOLUMLERI, DURUMLAR, KANAATLER, KOLTUKLAR, type BolumId, type Bulgu, type Cevap, type Kanaat, type KemerVeri, type KisiDurumu, type KisiTuru, type KoltukId, type Soru } from './alanlar'

export const cevap = (v: unknown): Cevap | undefined => { const s = String(v ?? '').trim().toLocaleLowerCase('tr-TR'); return s === 'evet' ? 'Evet' : s === 'hayır' ? 'Hayır' : s === 'belirlenemedi' || s === 'belirsiz' ? 'Belirlenemedi' : undefined }
export const kemerVerisi = (c: Pick<CaseData, KisiTuru>, tur: KisiTuru, i: number): KemerVeri => ((c[tur][i] as Record<string, unknown> | undefined)?.kemer ?? {}) as KemerVeri

export interface BolumSonucu { id: BolumId; baslik: string; tur: 'sistem' | 'bicim'; sorular: { soru: Soru; cevap: Cevap | undefined; kusurlu: boolean }[]; cevaplanan: number; kusurlar: Soru[]; puan: number | null }
export type SistemDurumu = 'kusurlu' | 'saglam' | 'eksik' | 'bos'
export type BulguSonucu = 'kullanilmis' | 'kullanilmamis' | 'celiskili' | 'yok'
export interface KemerSonucu {
  tur: KisiTuru; index: number; veri: KemerVeri; durum: KisiDurumu; koltuk: (typeof KOLTUKLAR)[number]; koltukBelli: boolean; veriVar: boolean
  bolumler: BolumSonucu[]; sistem: SistemDurumu; sistemKusurlari: Soru[]; bicimKusurlari: Soru[]
  lehte: Bulgu[]; aleyhte: Bulgu[]; bulgu: BulguSonucu
  kanaat: Kanaat | undefined; uyarilar: string[]
}
export const basamak = (puan: number) => BASAMAKLAR.find((b) => puan <= b.enCok)!.ad
export const koltukMetni = (t: string, k: KemerSonucu['koltuk']) => t.replace('{iz}', k.iz).replace('{temas}', k.temas)

/** Veri Girişi'ndeki "yolcunun araçta bulunduğu yer" yazısından otomobil koltuğu; açık değilse (ör. "arka", otobüs) seçilmez */
export function koltukOku(v: unknown): KoltukId | undefined {
  const s = String(v ?? '').toLocaleLowerCase('tr-TR'), sag = s.includes('sağ'), sol = s.includes('sol'), on = /(^|[^a-zçğıöşü])ön/.test(s), arka = s.includes('arka'), orta = s.includes('orta')
  if (/otobüs|minibüs|kasa|ayakta/.test(s) || (on && arka) || (sag && sol)) return undefined
  if (arka) return orta && !sag && !sol ? 'ortaArka' : orta ? undefined : sag ? 'sagArka' : sol ? 'solArka' : undefined
  return on && sag && !orta ? 'sagOn' : undefined
}

export function kemerHesapla(c: Pick<CaseData, KisiTuru>, tur: KisiTuru, index: number): KemerSonucu {
  const veri = kemerVerisi(c, tur, index), cv = veri.cevaplar ?? {}
  const durum: KisiDurumu = tur === 'yolcular' && DURUMLAR.some((d) => d.id === veri.durum) ? veri.durum! : 'yetiskin'
  const yer = tur === 'yolcular' ? koltukOku((c[tur][index] as Record<string, unknown> | undefined)?.aractaYer) : undefined
  const koltuk = KOLTUKLAR.find((k) => k.id === (tur === 'suruculer' ? 'surucu' : veri.koltuk ?? yer ?? 'sagOn')) ?? KOLTUKLAR[1]
  const bolumler = DURUM_BOLUMLERI[durum].map((id): BolumSonucu => {
    const b = BOLUMLER[id], sorular = b.sorular.map((soru) => { const x = cevap(cv[soru.id]); return { soru, cevap: x, kusurlu: x === soru.risk } }), kusurlar = sorular.filter((x) => x.kusurlu).map((x) => x.soru)
    return { id, baslik: b.baslik, tur: b.tur, sorular, cevaplanan: sorular.filter((x) => x.cevap).length, kusurlar, puan: kusurlar.length ? kusurlar.reduce((t, q) => t + q.puan, 0) / kusurlar.length : null }
  })
  const sis = bolumler.filter((b) => b.tur === 'sistem'), sistemKusurlari = sis.flatMap((b) => b.kusurlar), tum = sis.flatMap((b) => b.sorular)
  const sistem: SistemDurumu = sistemKusurlari.length ? 'kusurlu' : tum.every((x) => x.cevap && x.cevap !== 'Belirlenemedi') ? 'saglam' : tum.some((x) => x.cevap) ? 'eksik' : 'bos'
  const bicimKusurlari = bolumler.filter((b) => b.tur === 'bicim').flatMap((b) => b.kusurlar)
  const var_ = (yon: Bulgu['yon']) => BULGULAR.filter((b) => b.yon === yon && cevap(cv[b.id]) === 'Evet')
  const lehte = var_('kullanilmis'), aleyhte = var_('kullanilmamis')
  const bulgu: BulguSonucu = lehte.length && aleyhte.length ? 'celiskili' : lehte.length ? 'kullanilmis' : aleyhte.length ? 'kullanilmamis' : 'yok'
  const kanaat = KANAATLER.find((k) => k === String(veri.kanaat ?? '').trim())
  const kullanildi = kanaat === 'Kullanıldı' || kanaat === 'Hatalı kullanıldı'

  const uyarilar: string[] = []
  if (bulgu === 'celiskili') uyarilar.push('Bulgular çelişiyor: hem kullanıldığını hem kullanılmadığını gösteren cevap var. Kanaatinizin gerekçesini yazın.')
  if (kullanildi && bulgu === 'kullanilmamis') uyarilar.push('Kanaat “kullanıldı” ama işaretlenen bulgular kullanılmadığını gösteriyor.')
  if (kanaat === 'Kullanılmadı' && bulgu === 'kullanilmis') uyarilar.push('Kanaat “kullanılmadı” ama işaretlenen bulgular kullanıldığını gösteriyor.')
  if (kanaat && kanaat !== 'Belirlenemedi' && bulgu === 'yok' && !String(veri.not ?? '').trim()) uyarilar.push('Kanaatin dayandığı kullanım bulgusu işaretlenmedi; gerekçesini yazın.')
  if (kanaat === 'Kullanıldı' && bicimKusurlari.length) uyarilar.push('Kullanım biçiminde kusur işaretli; kanaat “Hatalı kullanıldı” olabilir.')
  if (kanaat === 'Kullanılmadı' && bolumler.some((b) => b.tur === 'bicim' && b.sorular.some((x) => x.cevap && x.cevap !== 'Belirlenemedi'))) uyarilar.push('Kemer takılmadıysa kullanım biçimi soruları cevaplanamaz; “Belirlenemedi” yapın ya da boş bırakın.')
  if (sistem === 'kusurlu' && kanaat === 'Kullanılmadı') uyarilar.push('Kemer sistemi kusurlu: kullanılmamanın kişiden mi arızadan mı kaynaklandığını ayrıca değerlendirin.')
  if (cevap(cv.bAci) === 'Evet' && sistemKusurlari.some((q) => q.id === 'm2' || q.id === 'm6')) uyarilar.push('Kemer kazada kilitli kalmış olabilir: sarma / açılma kusuru kazadan önceki bir arıza sayılmayabilir.')
  if (tur === 'yolcular' && !veri.koltuk && !yer && BULGULAR.some((b) => cv[b.id])) uyarilar.push('Koltuk seçilmedi; beden bulguları sağ ön koltuğa göre gösteriliyor.')
  return { tur, index, veri, durum, koltuk, koltukBelli: tur === 'suruculer' || !!veri.koltuk || !!yer, veriVar: Object.values(cv).some((x) => cevap(x)) || !!kanaat || !!String(veri.not ?? '').trim(), bolumler, sistem, sistemKusurlari, bicimKusurlari, lehte, aleyhte, bulgu, kanaat, uyarilar }
}

export interface Kisi { tur: KisiTuru; index: number; ad: string; kisa: string }
/** Dosyadaki sürücü ve yolcular; sürücünün aracı engine/aracSurucu eşleşmesinden */
export function kemerKisileri(c: Pick<CaseData, 'araclar' | 'suruculer' | 'yolcular'>): Kisi[] {
  return [
    ...c.suruculer.map((x, i): Kisi => { const a = surucununAraci(c, i), ad = String(x.adi ?? '').trim(); return { tur: 'suruculer', index: i, kisa: `${i + 1}. Sürücü`, ad: `${i + 1}. Sürücü${ad ? ` — ${ad}` : ''}${a !== null ? ` (${aracAdi(c, a)})` : ''}` } }),
    ...c.yolcular.map((x, i): Kisi => { const ad = String(x.adSoyad ?? x.adi ?? '').trim(); return { tur: 'yolcular', index: i, kisa: `${i + 1}. Yolcu`, ad: `${i + 1}. Yolcu${ad ? ` — ${ad}` : ''}` } }),
  ]
}
