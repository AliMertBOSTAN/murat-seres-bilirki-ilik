/**
 * Ayna Görüş Analizi — saf hesap (docs/moduller/ayna-literatur.md §4).
 *
 * Koordinat sistemi (araç i'ye bağlı, plan görünüş): orijin sürücü göz noktalarının orta noktası (UN R46 §12.1),
 * x ileri (+), y sola (+). Hedef konumu manevra başlangıcından τ s önce: x(τ) = x0 − vx·τ, y(τ) = y0 − vy·τ.
 * R46 asgari alanları eksenlere hizalı dikdörtgenlerdir; içinde kalınan τ aralıkları kapalı biçimde (slab) çözülür.
 * Doğrudan görüş sektörleri açısal olduğu için 5 ms adımla örneklenir.
 *
 * Terim: R46 alanı dışında geçen süre "R46 asgari görüş alanı dışında geçen süre"dir; kör alan olduğu iddia edilmez.
 */
import { aracinSurucusu } from '@/engine/aracSurucu'
import { aracHizi } from '@/engine/aracOlcu'
import { parseNumberTR } from '@/engine/excel-compat'
import type { CaseData } from '@/model/case'
import { KATEGORILER, kapsamDisiMi, type AynaAyar, type Etiket, type HucreKod, type Sinif, type SinifAlani } from './ayar'
import { AYNA_ALANLARI, teknikDurum, type TeknikDurum } from './alanlar'

export type Aralik = [number, number]
export interface Kutu { xmin: number; xmax: number; ymin: number; ymax: number }

/* ───────────── aralık yardımcıları ───────────── */

/** lo ≤ p0 − v·τ ≤ hi koşulunu sağlayan τ aralığı (v = 0 ise sabit) */
export function slab(p0: number, v: number, lo: number, hi: number): Aralik | null {
  if (v === 0) return p0 >= lo - 1e-9 && p0 <= hi + 1e-9 ? [-Infinity, Infinity] : null
  const a = (p0 - hi) / v, b = (p0 - lo) / v
  return [Math.min(a, b), Math.max(a, b)]
}
/** Doğru parçasının kutu içinde kaldığı τ aralığı, [0, P] ile kesilmiş */
export function kutuAraligi(k: Kutu, x0: number, y0: number, vx: number, vy: number, P: number): Aralik | null {
  const sx = slab(x0, vx, k.xmin, k.xmax), sy = slab(y0, vy, k.ymin, k.ymax)
  if (!sx || !sy) return null
  const a = Math.max(sx[0], sy[0], 0), b = Math.min(sx[1], sy[1], P)
  return b >= a - 1e-9 ? [a, Math.max(a, b)] : null
}
export function birlesim(list: Aralik[]): Aralik[] {
  const s = list.filter((a) => a[1] >= a[0]).sort((p, q) => p[0] - q[0])
  const out: Aralik[] = []
  for (const a of s) { const l = out[out.length - 1]; if (l && a[0] <= l[1] + 1e-9) l[1] = Math.max(l[1], a[1]); else out.push([a[0], a[1]]) }
  return out
}
export const toplam = (l: Aralik[]) => birlesim(l).reduce((t, a) => t + (a[1] - a[0]), 0)

/* ───────────── girdiler ───────────── */

export type Taraf = 'surucu' | 'yolcu'
export interface Geometri { genislik: number; gozYan: number; gozOn?: number; direksiyonSolda: boolean }
export interface Duzlemler { surucu: { y: number; n: 1 | -1 }; yolcu: { y: number; n: 1 | -1 }; orta: number; on?: number }
export function duzlemler(g: Geometri): Duzlemler {
  const s = g.direksiyonSolda ? 1 : -1
  const surucuY = s * g.gozYan, yolcuY = s * (g.gozYan - g.genislik)
  return { surucu: { y: surucuY, n: s as 1 | -1 }, yolcu: { y: yolcuY, n: (-s) as 1 | -1 }, orta: (surucuY + yolcuY) / 2, on: g.gozOn }
}

/** Bir sınıfın (taraf için) asgari alan kutuları */
export function sinifKutulari(a: SinifAlani, d: Duzlemler, taraf: Taraf | 'ic' | 'on'): Kutu[] {
  return a.dikdortgenler.flatMap((r): Kutu[] => {
    if (a.tur === 'ic') return [{ xmin: r.bitis === null ? -Infinity : -r.bitis, xmax: -r.basla, ymin: d.orta - r.genislik / 2, ymax: d.orta + r.genislik / 2 }]
    if (a.tur === 'on') {
      if (d.on === undefined) return []
      const ys = d.surucu.y, yy = d.yolcu.y + d.yolcu.n * r.genislik
      return [{ xmin: d.on + r.basla, xmax: d.on + (r.bitis ?? Infinity), ymin: Math.min(ys, yy), ymax: Math.max(ys, yy) }]
    }
    if (taraf !== 'surucu' && taraf !== 'yolcu') return []
    const p = d[taraf]
    let xmax = -r.basla
    if (a.onTamponaKadar && d.on !== undefined) xmax = Math.min(xmax, d.on)
    const y1 = p.y, y2 = p.y + p.n * r.genislik
    return [{ xmin: r.bitis === null ? -Infinity : -r.bitis, xmax, ymin: Math.min(y1, y2), ymax: Math.max(y1, y2) }]
  })
}

/** Envanter alanı anahtarı: (sınıf, fiziksel taraf) */
export function envanterAnahtari(s: Sinif, fiziksel: 'sol' | 'sag' | 'ic' | 'on'): string {
  if (s === 'I') return 's1'
  if (s === 'VI') return 's6'
  return `s${['', 'I', 'II', 'III', 'IV', 'V'].indexOf(s)}${fiziksel === 'sol' ? 'Sol' : 'Sag'}`
}

export interface AynaVeri { [k: string]: unknown }
export const aynaVerisi = (c: Pick<CaseData, 'araclar'>, i: number): AynaVeri => ((c.araclar[i] as Record<string, unknown> | undefined)?.ayna ?? {}) as AynaVeri
const num = (v: unknown) => parseNumberTR(v)

export function kategoriBelirle(veri: AynaVeri, cinsi: unknown, ayar: AynaAyar): { id: string; kaynak: 'girildi' | 'cins' | '' } {
  const s = String(veri.kategori ?? '').trim()
  if (s) { const k = KATEGORILER.find((x) => x.ad === s || x.id === s); if (k) return { id: k.id, kaynak: 'girildi' } }
  const c = String(cinsi ?? '').trim()
  const m = c ? ayar.cinsKategori[c] : undefined
  return m ? { id: m, kaynak: 'cins' } : { id: '', kaynak: '' }
}

/** İlk tescil tarihine göre seri satırı */
export function seriSec(ayar: AynaAyar, tarih: unknown): { seri: string; atif: string } {
  const iso = tarihIso(tarih)
  const rows = [...ayar.seriTablosu].sort((a, b) => (a.tescilBaslangic || '').localeCompare(b.tescilBaslangic || ''))
  let sec = rows[0]
  for (const r of rows) if (!r.tescilBaslangic || (iso && r.tescilBaslangic <= iso)) sec = r
  return sec ?? { seri: '', atif: 'UN R46' }
}
export function tarihIso(v: unknown): string {
  const s = String(v ?? '').trim()
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  m = /^(\d{4})$/.exec(s); if (m) return `${m[1]}-01-01`
  return ''
}

/* ───────────── zorunlu sınıflar ve teknik durum (soru A) ───────────── */

export interface SinifSatiri { sinif: Sinif; taraf: Taraf | 'ic' | 'on'; fiziksel: 'sol' | 'sag' | 'ic' | 'on'; zorunlu: boolean; kullanilan: Sinif; durum: TeknikDurum; ikameEdildi?: boolean; cms?: boolean }

function hucreTaraflari(h: HucreKod, s: Sinif): (Taraf | 'ic' | 'on')[] {
  if (s === 'I') return ['ic']
  if (s === 'VI') return ['on']
  if (h === 'zorunlu-yolcu') return ['yolcu']
  if (h === 'zorunlu-surucu') return ['surucu']
  return ['surucu', 'yolcu']
}

export function sinifSatirlari(veri: AynaVeri, kategori: string, ayar: AynaAyar, direksiyonSolda: boolean): SinifSatiri[] {
  const satir = ayar.kategoriTablosu.hucreler[kategori]
  if (!satir) return []
  const fiz = (t: Taraf | 'ic' | 'on'): 'sol' | 'sag' | 'ic' | 'on' => (t === 'ic' || t === 'on' ? t : (t === 'surucu') === direksiyonSolda ? 'sol' : 'sag')
  const cmsCalisiyor = String(veri.cms ?? '').startsWith('Var — çalışıyor')
  const out: SinifSatiri[] = []
  for (const s of ['I', 'II', 'III', 'IV', 'V', 'VI'] as Sinif[]) {
    const h = satir[s] ?? 'yok'
    const zorunlu = h.startsWith('zorunlu')
    for (const t of hucreTaraflari(h, s)) {
      const f = fiz(t)
      let d = teknikDurum(veri[envanterAnahtari(s, f)])
      // İsteğe bağlı (veya tabloda tanımsız) sınıf: yalnız envanterde mevcut bildirilmişse hesaba girer
      if (!zorunlu) {
        if (d !== 'girilmedi' && d !== 'yok') out.push({ sinif: s, taraf: t, fiziksel: f, zorunlu: false, kullanilan: s, durum: d })
        continue
      }
      let kullanilan = s, ikameEdildi = false, cms = false
      const ik = ayar.kategoriTablosu.ikame[s]
      if (zorunlu && ik && (d === 'yok' || d === 'girilmedi')) {
        const dk = teknikDurum(veri[envanterAnahtari(ik, f)])
        if (dk !== 'yok' && dk !== 'girilmedi') { kullanilan = ik; d = dk; ikameEdildi = true }
      }
      if ((s === 'V' || s === 'VI') && cmsCalisiyor && (d === 'yok' || d === 'girilmedi' || d === 'islevsiz')) { d = 'uygun'; cms = true }
      out.push({ sinif: s, taraf: t, fiziksel: f, zorunlu, kullanilan, durum: d, ikameEdildi, cms })
    }
  }
  return out
}
const fiiliSayilir = (d: TeknikDurum) => d === 'uygun' || d === 'kismen' || d === 'belirsiz' || d === 'girilmedi'

/* ───────────── kapsama (sorular B ve C) ───────────── */

export interface SinifKapsama { sinif: Sinif; kullanilan: Sinif; taraf: Taraf | 'ic' | 'on'; fiziksel: SinifSatiri['fiziksel']; araliklar: Aralik[] }
export interface Kapsama { siniflar: SinifKapsama[]; ayna: Aralik[]; dogrudan: Aralik[]; omuz: Aralik[]; aSutunu: Aralik[]; gorunur: Aralik[]; sureGorunur: number; sureDisinda: number; ilkGorunme: number | null }

export interface Senaryo { ad: string; x0: number; y0: number; vx: number; vy: number }
export interface SenaryoSonuc extends Senaryo { P: number; theta0: number; bolge0: 'on' | 'omuz' | 'arka'; t0Alanlari: string[]; varsayimsal: Kapsama; fiili: Kapsama; etiket: Etiket; altEtiket: '' | 'yeterli' | 'kisa'; azaldi: boolean }

const ADIM = 0.005
export const aciDerece = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI
const fark = (a: number, b: number) => { let d = a - b; while (d > 180) d -= 360; while (d < -180) d += 360; return d }

/** Açısal bölgeleri örnekleyerek aralığa çevirir */
function aciAraliklari(s: Senaryo, P: number, kosul: (theta: number) => boolean): Aralik[] {
  const out: Aralik[] = []
  let bas: number | null = null
  const n = Math.round(P / ADIM)
  for (let k = 0; k <= n; k++) {
    const t = k * ADIM, x = s.x0 - s.vx * t, y = s.y0 - s.vy * t
    const ok = kosul(aciDerece(x, y))
    if (ok && bas === null) bas = t
    if (!ok && bas !== null) { out.push([bas, Math.max(bas, t - ADIM)]); bas = null }
  }
  if (bas !== null) out.push([bas, P])
  return out
}

export interface HesapOrtam { duz: Duzlemler; satirlar: SinifSatiri[]; ayar: AynaAyar; aSutunu?: { yon: number; aci: number } }

function kapsama(s: Senaryo, P: number, o: HesapOrtam, mod: 'varsayimsal' | 'fiili'): Kapsama {
  const siniflar: SinifKapsama[] = []
  for (const r of o.satirlar) {
    if (mod === 'fiili' && !fiiliSayilir(r.durum)) continue
    if (mod === 'varsayimsal' && !r.zorunlu && !fiiliSayilir(r.durum)) continue
    const alan = o.ayar.alanlar.siniflar.find((a) => a.sinif === r.kullanilan)
    if (!alan) continue
    const kutular = sinifKutulari(alan, o.duz, r.taraf)
    const araliklar = birlesim(kutular.map((k) => kutuAraligi(k, s.x0, s.y0, s.vx, s.vy, P)).filter((x): x is Aralik => !!x))
    siniflar.push({ sinif: r.sinif, kullanilan: r.kullanilan, taraf: r.taraf, fiziksel: r.fiziksel, araliklar })
  }
  const ayna = birlesim(siniflar.flatMap((x) => x.araliklar))
  const a = o.aSutunu
  const aSutunu = a ? aciAraliklari(s, P, (th) => Math.abs(th) <= o.ayar.thetaOn && Math.abs(fark(th, a.yon)) <= a.aci / 2) : []
  const onSektor = aciAraliklari(s, P, (th) => Math.abs(th) <= o.ayar.thetaOn)
  const dogrudan = a ? birlesim(onSektor.flatMap((iv) => cikar(iv, aSutunu))) : onSektor
  const omuz = aciAraliklari(s, P, (th) => Math.abs(th) > o.ayar.thetaOn && Math.abs(th) <= o.ayar.thetaOmuz)
  const gorunur = birlesim([...ayna, ...dogrudan])
  const sureGorunur = toplam(gorunur)
  return { siniflar, ayna, dogrudan, omuz, aSutunu, gorunur, sureGorunur, sureDisinda: Math.max(0, P - sureGorunur), ilkGorunme: gorunur.length ? gorunur[gorunur.length - 1][1] : null }
}
function cikar(iv: Aralik, cut: Aralik[]): Aralik[] {
  let parts: Aralik[] = [iv]
  for (const c of cut) parts = parts.flatMap(([a, b]) => { const out: Aralik[] = []; if (c[0] > a) out.push([a, Math.min(b, c[0])]); if (c[1] < b) out.push([Math.max(a, c[1]), b]); return out.filter((p) => p[1] > p[0] + 1e-9) })
  return parts
}

export function senaryoHesapla(s: Senaryo, P: number, o: HesapOrtam): SenaryoSonuc {
  const eps = o.ayar.epsilon
  const varsayimsal = kapsama(s, P, o, 'varsayimsal'), fiili = kapsama(s, P, o, 'fiili')
  const theta0 = aciDerece(s.x0, s.y0)
  const bolge0 = Math.abs(theta0) <= o.ayar.thetaOn ? 'on' : Math.abs(theta0) <= o.ayar.thetaOmuz ? 'omuz' : 'arka'
  const t0Alanlari = fiili.siniflar.filter((k) => k.araliklar.some((a) => a[0] <= 1e-9)).map((k) => sinifEtiketi(k))
  let etiket: Etiket
  if (fiili.sureGorunur >= P - eps) etiket = 'G1'
  else if (fiili.sureGorunur > eps) etiket = 'G2'
  else etiket = varsayimsal.sureGorunur > eps ? 'G4' : 'G3'
  const altEtiket = etiket === 'G2' ? (fiili.sureGorunur >= o.ayar.bakisMin ? 'yeterli' : 'kisa') : ''
  return { ...s, P, theta0, bolge0, t0Alanlari, varsayimsal, fiili, etiket, altEtiket, azaldi: varsayimsal.sureGorunur - fiili.sureGorunur > eps }
}

export const TARAF_AD: Record<string, string> = { sol: 'sol', sag: 'sağ', ic: 'iç', on: 'ön' }
export const sinifEtiketi = (k: { sinif: Sinif; kullanilan: Sinif; fiziksel: string }) => `Sınıf ${k.kullanilan}${k.kullanilan !== k.sinif ? ` (Sınıf ${k.sinif} yerine)` : ''}${k.fiziksel === 'sol' || k.fiziksel === 'sag' ? ` ${TARAF_AD[k.fiziksel]}` : ''}`

/* ───────────── araç başına analiz ───────────── */

export interface PencereAlti { dg: number; hGerek: number; hedefYukseklik: number; gorunen: number }
export interface AynaAnalizi {
  index: number
  veriVar: boolean
  kategori: string; kategoriKaynak: 'girildi' | 'cins' | ''
  kapsamDisi: boolean
  seri: { seri: string; atif: string }
  satirlar: SinifSatiri[]
  P: number
  senaryolar: SenaryoSonuc[]
  etiket: Etiket
  etiketMetni: string
  senaryoyaBagli: boolean
  pencereAlti?: PencereAlti
  tepki: number
  bayraklar: { gozcu: boolean; omuzSure: number; aSutunuSure: number; bsis: string; mois: string; disbukey: boolean }
  uyarilar: string[]
}

export const AGIR = ['M2', 'M3', 'N2a', 'N2b', 'N3']

/**
 * Bağıl hız önerisi: hedef − bu araç, Veri Girişi › Araçlar'daki hızlardan. Hedef araç "2. Araç" yazımından; yazılmamışsa ve dosyada iki
 * araç varsa ötekidir. İki aracın seyir yönü de girildiyse yön farkı hesaba katılır, yoksa aynı yön varsayılır. Kendiliğinden yazılmaz.
 */
export function bagilHizOnerisi(c: Pick<CaseData, 'araclar'>, i: number): { vx: number; vy: number; hedef: number; yonlu: boolean } | null {
  const v = aynaVerisi(c as CaseData, i), yazi = String(v.hedef ?? '').trim(), no = /(\d+)\s*\.?\s*araç/iu.exec(yazi)?.[1]
  if (/^(Yaya|Bisikletli|Engel)/.test(String(v.hedefTur ?? ''))) return null
  const hedef = no ? Number(no) - 1 : !yazi && c.araclar.length === 2 ? 1 - i : -1
  const kendi = aracHizi(c.araclar[i]), oteki = aracHizi(c.araclar[hedef])
  if (hedef === i || kendi === undefined || oteki === undefined) return null
  const a = num(c.araclar[i]?.seyirYonu), b = num(c.araclar[hedef]?.seyirYonu), yonlu = a !== undefined && b !== undefined
  const f = yonlu ? ((b - a) * Math.PI) / 180 : 0, yuvarla = (x: number) => Math.round(x * 10) / 10 + 0
  // Pusula açısı saat yönünde artar; y sola artıdır
  return { vx: yuvarla(oteki * Math.cos(f) - kendi), vy: yuvarla(-oteki * Math.sin(f)), hedef, yonlu }
}

/** Araç i için analiz. tepkiSuresi: GFH (sürücü değeri yoksa ayar). */
export function aynaAnalizi(c: Pick<CaseData, 'araclar' | 'suruculer'>, i: number, ayar: AynaAyar, tepkiVarsayilan: number): AynaAnalizi {
  const arac = (c.araclar[i] ?? {}) as Record<string, unknown>
  const v = aynaVerisi(c, i)
  const uyarilar: string[] = []
  const kat = kategoriBelirle(v, arac.cinsi, ayar)
  const seri = seriSec(ayar, v.ilkTescil)
  const P = num(v.pencere) ?? ayar.pencere
  const surucu = (c.suruculer[aracinSurucusu(c, i) ?? -1] ?? {}) as { gfh?: { tepkiSuresi?: unknown }; reaksiyonSuresi?: unknown }
  const tepki = num(surucu.gfh?.tepkiSuresi) ?? num(surucu.reaksiyonSuresi) ?? tepkiVarsayilan
  const veriVar = AYNA_ALANLARI.some((a) => a.grup === 'olay' && String(v[a.key] ?? '').trim() !== '')
  const direksiyonSolda = String(v.direksiyon ?? 'Solda') !== 'Sağda'
  const bsis = String(v.bsis ?? '').trim(), mois = String(v.mois ?? '').trim()
  const bos: AynaAnalizi = { index: i, veriVar, kategori: kat.id, kategoriKaynak: kat.kaynak, kapsamDisi: false, seri, satirlar: [], P, senaryolar: [], etiket: 'G0', etiketMetni: ayar.etiketler.G0, senaryoyaBagli: false, tepki, bayraklar: { gozcu: false, omuzSure: 0, aSutunuSure: 0, bsis, mois, disbukey: false }, uyarilar }
  if (kat.id && kapsamDisiMi(kat.id)) return { ...bos, kapsamDisi: true, etiket: 'GX', etiketMetni: ayar.etiketler.GX }
  if (!kat.id) uyarilar.push(String(arac.cinsi ?? '').trim() ? `"${arac.cinsi}" için UN kategorisi belirlenemedi; Ayna Görüş › UN araç kategorisi seçin.` : 'UN araç kategorisi seçilmedi (5.1 Araç cinsi de boş).')
  else if (!ayar.kategoriTablosu.hucreler[kat.id]) uyarilar.push(`Kategori ${kat.id} için sınıf tablosu satırı yok (Ayarlar).`)
  const genislik = num(v.genislik), gozYan = num(v.gozYan), gozOn = num(v.gozOn)
  if (genislik === undefined || gozYan === undefined) uyarilar.push('Araç genişliği ve göz noktası – yan düzlem mesafesi gerekli.')
  if (!(P > 0)) uyarilar.push('Kontrol aralığı sıfırdan büyük olmalı.')
  const x0 = num(v.x0), y0 = num(v.y0), vxK = num(v.vx), vyK = num(v.vy) ?? 0
  const x0Min = num(v.x0Min), x0Max = num(v.x0Max), y0Min = num(v.y0Min), y0Max = num(v.y0Max), vxMin = num(v.vxMin), vxMax = num(v.vxMax)
  const orta = (a?: number, b?: number) => (a !== undefined && b !== undefined ? (a + b) / 2 : undefined)
  const X0 = x0 ?? orta(x0Min, x0Max), Y0 = y0 ?? orta(y0Min, y0Max), VX = vxK ?? orta(vxMin, vxMax)
  if (veriVar && (X0 === undefined || Y0 === undefined || VX === undefined)) uyarilar.push('Hedef konumu (x0, y0) ve boyuna bağıl hız gerekli.')
  if (!kat.id || !ayar.kategoriTablosu.hucreler[kat.id] || genislik === undefined || gozYan === undefined || X0 === undefined || Y0 === undefined || VX === undefined || !(P > 0)) return bos
  if (!ayar.kategoriTablosu.dogrulandi) uyarilar.push(ayar.metinler.dogrulanmadiNotu)

  const duz = duzlemler({ genislik, gozYan, gozOn, direksiyonSolda })
  const satirlar = sinifSatirlari(v, kat.id, ayar, direksiyonSolda)
  for (const r of satirlar) if (r.zorunlu && (r.durum === 'girilmedi' || r.durum === 'belirsiz')) { uyarilar.push(`Sınıf ${r.sinif} ${TARAF_AD[r.fiziksel]} ayna durumu ${r.durum === 'girilmedi' ? 'girilmedi' : 'belirlenemedi'}; işlevsel kabul edildi.`) }
  if (satirlar.some((r) => r.sinif === 'VI' && r.zorunlu) && gozOn === undefined) uyarilar.push('Sınıf VI alanı için göz noktası – ön nokta mesafesi gerekli; ön ayna alanı hesaplanmadı.')
  const aYon = num(v.aSutunuYon), aAci = num(v.aSutunuAci)
  const o: HesapOrtam = { duz, satirlar, ayar, aSutunu: aYon !== undefined && aAci !== undefined && aAci > 0 ? { yon: aYon, aci: aAci } : undefined }
  const ms = (k: number) => k / 3.6
  const senaryolar: SenaryoSonuc[] = [senaryoHesapla({ ad: 'Esas', x0: X0, y0: Y0, vx: ms(VX), vy: ms(vyK) }, P, o)]
  const belirsizlik = [x0Min, x0Max, y0Min, y0Max, vxMin, vxMax].some((x) => x !== undefined)
  if (belirsizlik) {
    senaryolar.push(senaryoHesapla({ ad: 'Alt uç', x0: x0Min ?? X0, y0: y0Min ?? Y0, vx: ms(vxMin ?? VX), vy: ms(vyK) }, P, o))
    senaryolar.push(senaryoHesapla({ ad: 'Üst uç', x0: x0Max ?? X0, y0: y0Max ?? Y0, vx: ms(vxMax ?? VX), vy: ms(vyK) }, P, o))
  }
  const esas = senaryolar[0]
  const uclar = senaryolar.slice(1)
  const senaryoyaBagli = uclar.length === 2 && uclar[0].etiket !== uclar[1].etiket
  const etiketMetni = senaryoyaBagli ? `Senaryoya bağlı (${uclar[0].etiket} / ${uclar[1].etiket})` : ayar.etiketler[esas.etiket]

  // Yolcu tarafı yan cam alt kenarı (benzer üçgenler)
  let pencereAlti: PencereAlti | undefined
  const He = num(v.gozYukseklik), Hs = num(v.pencereAlt), hh = num(v.hedefYukseklik)
  if (He !== undefined && Hs !== undefined && hh !== undefined && He > Hs) {
    const p = duz.yolcu, ds = Math.abs(p.y), dt = Math.abs(Y0)
    if (p.n * (Y0 - p.y) > 0 && ds > 0) {
      const hGerek = He - ((He - Hs) * dt) / ds
      pencereAlti = { dg: (ds * He) / (He - Hs), hGerek, hedefYukseklik: hh, gorunen: hh - hGerek }
    }
  }
  const manevra = String(v.manevra ?? '')
  const gozcu = (manevra === 'Geri hareket' || manevra === 'Parktan çıkış' || manevra === 'Yol kenarından hareket') && AGIR.includes(kat.id) && (esas.etiket === 'G3' || esas.etiket === 'G4' || esas.etiket === 'G2')
  const disbukey = esas.fiili.siniflar.some((k) => ['IV', 'V', 'VI'].includes(k.kullanilan) && k.araliklar.length > 0)
  return {
    ...bos, satirlar, senaryolar, etiket: esas.etiket, etiketMetni, senaryoyaBagli, pencereAlti,
    bayraklar: { gozcu, omuzSure: toplam(esas.fiili.omuz), aSutunuSure: toplam(esas.fiili.aSutunu), bsis, mois, disbukey },
  }
}

export function aynaAnalizleri(c: Pick<CaseData, 'araclar' | 'suruculer'>, ayar: AynaAyar, tepki: number): AynaAnalizi[] {
  return c.araclar.map((_, i) => aynaAnalizi(c, i, ayar, tepki))
}

export const fmt = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }))
export const araliklarMetni = (l: Aralik[]) => (l.length ? l.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join('; ') : '—')
