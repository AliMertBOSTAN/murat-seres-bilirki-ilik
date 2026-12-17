/**
 * İstatistik ve Risk modülü — saf hesaplar (React / mağaza yok).
 * Yöntem ve kaynaklar: docs/moduller/istatistik-risk-literatur.md §4.
 *  - Etkilenim ve kaza oranı (ÖY kaza / 10⁸ taşıt-km)
 *  - KGM Oran–Kalite–Kontrol kritik değerleri (SweRoad/KGM Black Spot Manual 2001 §2.5–2.7)
 *  - Poisson kuyruk olasılığı, isteğe bağlı ampirik Bayes (HSM Ek A, Denk. A-4/A-5)
 *  - EPDO (9:3:1), tekrarlanma süresi → sıklık etiketi, 5×5 risk matrisi
 *  - Zaman (ay / gün / gün ışığı), hız rejimi (V85), il bağlamı
 * İstatistik bağlam bilgisidir; nedensellik veya kusur sonucu üretmez.
 */
import type { CaseData } from '@/model/case'
import { parseNumberTR, toDate, trUpper } from '@/engine/excel-compat'
import { eqTR } from '@/engine/excel-compat'
import type { IstatistikRiskAyar } from './ayar'

/* ───────────── Girdi ───────────── */

/** Veri Girişi alanları: istatistik.risk.* */
export interface RiskVeri {
  kgmKaraNokta?: string; kgmKaraNoktaBelge?: string
  donemBaslangic?: string; donemBitis?: string; yilSayisi?: number | string; analizUzunlukKm?: number | string
  kazaOlumlu?: number | string; kazaYaralanmali?: number | string; kazaMaddi?: number | string; kazaVeriKaynagi?: string
  yogtElle?: number | string; yogtKaynagi?: string; buKazaDahil?: string; ebKullan?: string; siddetElle?: number | string
  matrisRapora?: string; degerlendirme?: string
}

export interface KgmSatiri { key: string | null; uzunlukKm: number | null; toplam: number | null; sayimTuru?: string | null; agirTasitPct?: number | null; siniflar: { yogt: number | null; ortHiz: number | null; p85: number | null }[] }
export interface IlSatiri { il: string; by?: { nufus?: number; olumluYaralanmali?: number } }
export interface IrReferans { kgm: KgmSatiri[]; ilIstatistik: IlSatiri[]; meta?: Record<string, string> }

export interface IrGirdi {
  yogt: number | null; yogtKaynagi: string; kesimKey: string | null; kesimUzunlukKm: number | null; agirTasitPct: number | null; sayimTuru: string | null
  L: number; Y: number; donem: string
  /** Dönem süresi metni: tarihlerden "1 yıl 2 ay 4 gün", yoksa "3 yıl" */
  sure: string
  /** null: kesim kaza sayıları girilmedi */
  nF: number | null; nI: number | null; nP: number | null; kazaKaynagi: string
  buKazaDahil: boolean; buKazaSiddet: number | null; buKazaSiddetKaynagi: 'elle' | 'kisiler' | null
  ebKullan: boolean; yolSinifi: string
  tarih: string | null; gunDurumu: string | null; azamiHiz: number | null; v85: { sinif: number; v85: number }[]
  il: { ad: string; nufus: number; oy: number } | null; tr: { nufus: number; oy: number } | null
}

export const sayiOku = (v: unknown): number | null => { const n = parseNumberTR(v); return n === undefined ? null : n }
const pozitif = (v: unknown): number | null => { const n = sayiOku(v); return n !== null && n > 0 ? n : null }
const sayim = (v: unknown): number | null => { const n = sayiOku(v); return n !== null && n >= 0 ? Math.round(n) : null }

/** Dönem uzunluğu (yıl): (gün + 1) / 365,25, iki ondalık. */
/**
 * Dönem süresi takvim farkıyla (yıl / ay / gün), iki uç dahil: aynı gün = 1 gün; 01.01.2022 – 31.12.2024 = 3 yıl.
 * Bitiş başlangıçtan önceyse null.
 */
export function donemSuresi(bas: unknown, bit: unknown): { yil: number; ay: number; gun: number } | null {
  const a = toDate(bas as string), b = toDate(bit as string)
  if (!a || !b || b < a) return null
  const s = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate() + 1)) // bitiş günü dahil
  let yil = s.getUTCFullYear() - a.getUTCFullYear(), ay = s.getUTCMonth() - a.getUTCMonth(), gun = s.getUTCDate() - a.getUTCDate()
  if (gun < 0) { ay--; gun += new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), 0)).getUTCDate() } // önceki ayın gün sayısı
  if (ay < 0) { yil--; ay += 12 }
  return { yil, ay, gun }
}

/** "1 yıl 2 ay 4 gün"; sıfır olan kısımlar yazılmaz (yıl yoksa "2 ay 4 gün"). */
export function donemSuresiMetni(bas: unknown, bit: unknown): string | null {
  const d = donemSuresi(bas, bit)
  if (!d) return null
  return [d.yil ? `${d.yil} yıl` : '', d.ay ? `${d.ay} ay` : '', d.gun ? `${d.gun} gün` : ''].filter(Boolean).join(' ') || '1 gün'
}

export function donemYili(bas: unknown, bit: unknown): number | null {
  const a = toDate(bas as string), b = toDate(bit as string)
  if (!a || !b || b < a) return null
  return Math.round(((b.getTime() - a.getTime()) / 86400000 + 1) / 365.25 * 100) / 100
}

/** Kişilerin kaza sonuçlarından bu kazanın şiddet düzeyi (en ağır). */
export function kazaSiddeti(c: CaseData, ayar: IstatistikRiskAyar): number | null {
  const es = Object.fromEntries(Object.entries(ayar.matris.siddetEslemesi).map(([k, v]) => [trUpper(k.trim()), v]))
  let best: number | null = null
  for (const kind of ['suruculer', 'yolcular', 'yayalar'] as const) for (const e of c[kind] ?? []) {
    const s = String((e as Record<string, unknown>).kazaSonucu ?? '').trim()
    if (!s) continue
    const d = es[trUpper(s)]
    if (d !== undefined && (best === null || d > best)) best = d
  }
  return best
}

/** Vaka + referans veriden hesap girdisi. */
export function girdiOku(c: CaseData, ayar: IstatistikRiskAyar, ref: IrReferans | null): IrGirdi {
  const ist = (c.istatistik ?? {}) as Record<string, unknown>
  const r = (ist.risk ?? {}) as RiskVeri
  const key = String(ist.yolKesimNo ?? '').trim() || null
  const kesim = key && ref ? ref.kgm.find((k) => k.key === key) : undefined
  const yogtElle = pozitif(r.yogtElle)
  const yogt = yogtElle ?? (kesim?.toplam && kesim.toplam > 0 ? kesim.toplam : null)
  const yogtKaynagi = String(r.yogtKaynagi ?? '').trim() || (yogtElle ? 'elle girildi' : kesim?.toplam ? `KGM trafik sayımı, kesim ${key}${ref?.meta?.kgm ? ` (${ref.meta.kgm})` : ''}` : '')
  const nF0 = sayim(r.kazaOlumlu), nI0 = sayim(r.kazaYaralanmali)
  const varMi = nF0 !== null || nI0 !== null
  // Dönem uzunluğu başlangıç–bitiş tarihlerinden hesaplanır; tarih yoksa eski dosyadaki elle Y, o da yoksa ayar
  const Y = donemYili(r.donemBaslangic, r.donemBitis) ?? pozitif(r.yilSayisi) ?? ayar.varsayilanYil
  const sure = donemSuresiMetni(r.donemBaslangic, r.donemBitis) ?? `${fmt(Y, 2)} yıl`
  const donem = r.donemBaslangic && r.donemBitis ? `${fmtTarih(r.donemBaslangic)} – ${fmtTarih(r.donemBitis)}` : `Son ${fmt(Y, 2)} yıllık`
  const siddetElle = sayiOku(r.siddetElle)
  const elle = siddetElle !== null && siddetElle >= 1 && siddetElle <= 5 ? Math.round(siddetElle) : null
  const kisi = kazaSiddeti(c, ayar)
  const kesimV85 = (kesim?.siniflar ?? []).map((s, i) => ({ sinif: i + 1, v85: s.p85 })).filter((x): x is { sinif: number; v85: number } => typeof x.v85 === 'number' && x.v85 > 0)
  const ilRow = ref?.ilIstatistik.find((x) => eqTR(x.il, c.dosya.il))
  const trRow = ref?.ilIstatistik.find((x) => /^toplam/i.test(x.il))
  const ilOk = (x?: IlSatiri) => (x?.by?.nufus && x.by.olumluYaralanmali !== undefined ? { nufus: x.by.nufus, oy: x.by.olumluYaralanmali } : null)
  const il = ilOk(ilRow)
  return {
    yogt, yogtKaynagi, kesimKey: key, kesimUzunlukKm: kesim?.uzunlukKm ?? null, agirTasitPct: kesim?.agirTasitPct ?? null, sayimTuru: kesim?.sayimTuru ?? null,
    L: pozitif(r.analizUzunlukKm) ?? ayar.kesimUzunlukKm, Y, donem, sure,
    nF: varMi ? (nF0 ?? 0) : null, nI: varMi ? (nI0 ?? 0) : null, nP: varMi ? sayim(r.kazaMaddi) : null, kazaKaynagi: String(r.kazaVeriKaynagi ?? '').trim() || 'belirtilmedi',
    buKazaDahil: r.buKazaDahil === 'Evet', buKazaSiddet: elle ?? kisi, buKazaSiddetKaynagi: elle !== null ? 'elle' : kisi !== null ? 'kisiler' : null,
    ebKullan: r.ebKullan === 'Evet' ? true : r.ebKullan === 'Hayır' ? false : ayar.ebKullan,
    yolSinifi: String((c.yolCevre as Record<string, unknown>)?.yolSinifi ?? ''),
    tarih: c.kazaYeri?.tarih ? String(c.kazaYeri.tarih) : null, gunDurumu: String((c.yolCevre as Record<string, unknown>)?.gunDurumu ?? '').trim() || null,
    azamiHiz: pozitif(c.kazaYeri?.azamiHiz), v85: kesimV85,
    il: il && c.dosya.il ? { ad: String(ilRow!.il), ...il } : null, tr: ilOk(trRow),
  }
}

/* ───────────── Sonuç ───────────── */

export interface IrSonuc {
  referans: { oran: number; olu: number; yil: number; kaynak: string; yolSinifi: string }
  etkilenim: { E: number; m: number; E8: number } | null
  sayilar: { nF: number; nI: number; nP: number | null; n: number; buKazaEklendi: boolean } | null
  oran: { R: number; endeks: number } | null
  rqc: {
    Rc: number; oranAsildi: boolean; Fbar: number; Ac: number; siklikAsildi: boolean
    Qbar: number; Qj: number | null; Qc: number | null; siddetAsildi: boolean | null; qcYontem: 'uyarlama' | 'sweroad' | 'kapali'
    asilanlar: string[]; ucuBirden: boolean
  } | null
  poisson: { lambda: number; oe: number | null; p: number | null; anlamli: boolean | null } | null
  eb: { kod: number; w: number; N: number } | null
  epdo: { toplam: number; yillik: number; kmYillik: number } | null
  siklik: { lambdaY: number; T: number; etiket: string; kaynak: 'eb' | 'gozlem' | 'referans' } | null
  matris: { olasilik: number; siddet: number; puan: number; bant: string; renk: string } | null
  zaman: {
    ay: { ad: string; pay: number; endeks: number } | null; gun: { ad: string; pay: number; endeks: number } | null
    gunIsigi: { ad: string; pay: number; oluOran: number; gunduzOluOran: number | null } | null
  }
  hiz: { v85: number; sinif: number; azami: number; fark: number } | null
  il: { ad: string; deger: number; tr: number; endeks: number } | null
  uyarilar: string[]
  adimlar: { adim: string; detay: string; kaynak?: string }[]
}

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']

export const fmt = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString('tr-TR', { maximumFractionDigits: d }))
const fmtTarih = (v: unknown) => { const d = toDate(v as string); return d ? `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}` : String(v ?? '') }

/** P(N ≥ n | λ) — Poisson üst kuyruk (log uzayında toplam). */
export function poissonUstKuyruk(n: number, lambda: number): number {
  if (n <= 0) return 1
  if (!(lambda > 0)) return 0
  let logTerm = -lambda, sum = Math.exp(logTerm)
  for (let i = 1; i < n; i++) { logTerm += Math.log(lambda) - Math.log(i); sum += Math.exp(logTerm) }
  return Math.min(1, Math.max(0, 1 - sum))
}

/** Tekrarlanma süresi (yıl) → sıklık etiketi. */
export function siklikEtiketi(T: number, ayar: IstatistikRiskAyar): string {
  const e = [...ayar.siklikEsikleri].sort((a, b) => a.T - b.T).find((x) => T <= x.T + 1e-12)
  return e?.etiket ?? ayar.siklikSeyrekEtiket
}

/** T → olasılık düzeyi 1..5 */
export function olasilikDuzeyi(T: number, ayar: IstatistikRiskAyar): number {
  const [e5, e4, e3, e2] = ayar.matris.olasilikEsikleri
  return T <= e5 ? 5 : T <= e4 ? 4 : T <= e3 ? 3 : T <= e2 ? 2 : 1
}

export function riskBandi(puan: number, ayar: IstatistikRiskAyar): { etiket: string; renk: string } {
  const b = [...ayar.matris.bantlar].sort((a, b2) => a.max - b2.max).find((x) => puan <= x.max) ?? ayar.matris.bantlar[ayar.matris.bantlar.length - 1]
  return { etiket: b?.etiket ?? '', renk: b?.renk ?? '#999' }
}

/** Süreyi okunur yazar: ≥1 yıl → yıl, ≥1 ay → ay, aksi gün. */
export function sureMetni(T: number): string {
  if (!Number.isFinite(T)) return '—'
  if (T >= 1) return `${fmt(T, 2)} yıl`
  if (T >= 1 / 12) return `${fmt(T * 12, 1)} ay`
  return `${fmt(T * 365, 1)} gün`
}

export function referansOrani(ayar: IstatistikRiskAyar, yolSinifi: string) {
  return ayar.referansOranlar.find((r, i) => i > 0 && eqTR(r.yolSinifi, yolSinifi)) ?? ayar.referansOranlar[0]
}

export function irHesapla(g: IrGirdi, ayar: IstatistikRiskAyar): IrSonuc {
  const adim: IrSonuc['adimlar'] = []
  const uyarilar: string[] = []
  const ref = referansOrani(ayar, g.yolSinifi)
  adim.push({ adim: 'Referans oran R̄', detay: `${fmt(ref.oran)} ÖY kaza / 10⁸ taşıt-km (${ref.yolSinifi})`, kaynak: ref.kaynak })
  const s = ayar.sureklilikIsareti === '+' ? 1 : -1
  const k = ayar.k

  // 1. Etkilenim
  const etkilenim = g.yogt ? (() => { const E = g.yogt * 365 * g.L * g.Y; return { E, m: E / 1e6, E8: E / 1e8 } })() : null
  if (etkilenim) adim.push({ adim: 'Etkilenim', detay: `E = YOGT ${fmt(g.yogt, 0)} × 365 × L ${fmt(g.L)} km × Y ${fmt(g.Y)} yıl = ${fmt(etkilenim.E, 0)} taşıt-km (m = ${fmt(etkilenim.m, 4)} milyon)` })
  else uyarilar.push('YOGT yok: KGM kesimi seçin (1. Kazanın Yeri sayfası) veya Veri Girişi\'nde YOGT\'yi elle girin.')

  // Sayılar (incelenen kaza isteğe bağlı eklenir)
  let sayilar: IrSonuc['sayilar'] = null
  if (g.nF !== null && g.nI !== null) {
    let nF = g.nF, nI = g.nI, nP = g.nP
    let ek = false
    if (g.buKazaDahil && g.buKazaSiddet !== null) {
      ek = true
      if (g.buKazaSiddet >= 5) nF++
      else if (g.buKazaSiddet >= 2) nI++
      else nP = (nP ?? 0) + 1
    } else if (g.buKazaDahil) uyarilar.push('İncelenen kaza dahil edilecek, ancak kazanın şiddeti (kişi sonuçları) belirlenemedi; sayılara eklenmedi.')
    sayilar = { nF, nI, nP, n: nF + nI, buKazaEklendi: ek }
    adim.push({ adim: 'Kaza sayıları', detay: `ölümlü ${nF}, yaralanmalı ${nI} (ÖY n = ${nF + nI})${nP !== null ? `, maddi hasarlı ${nP}` : ''}${ek ? ' — incelenen kaza dahil' : ''}` })
  } else uyarilar.push('Kesim kaza sayıları girilmedi: oran, kritik değer ve Poisson ölçütleri için veri yok; yalnız referans beklenti hesaplanır.')

  // 2–6
  let oran: IrSonuc['oran'] = null, rqc: IrSonuc['rqc'] = null, poisson: IrSonuc['poisson'] = null, eb: IrSonuc['eb'] = null
  const lambda = etkilenim ? ref.oran * etkilenim.E8 : null
  if (etkilenim && sayilar) {
    const n = sayilar.n
    const R = n / etkilenim.E8
    oran = { R, endeks: R / ref.oran }
    adim.push({ adim: 'Kaza oranı', detay: `R = n / E₈ = ${n} / ${fmt(etkilenim.E8, 6)} = ${fmt(R)} (endeks ${fmt(oran.endeks, 3)})` })
    const rbar = ref.oran / 100, m = etkilenim.m
    const Rc = (rbar + k * Math.sqrt(rbar / m) + s * 0.5 / m) * 100
    const Fbar = ayar.agOYKaza / ayar.agUzunlukKm
    const FYL = Fbar * g.Y * g.L
    const Ac = FYL + k * Math.sqrt(FYL) + s * 0.5
    const wF = ayar.agirlik.olumlu, wI = ayar.agirlik.yaralanmali
    const p = ayar.agOlumluKaza / ayar.agOYKaza
    const Qbar = wF * p + wI * (1 - p)
    const Qj = n > 0 ? (wF * sayilar.nF + wI * sayilar.nI) / n : null
    let Qc: number | null = null
    let qcYontem: 'uyarlama' | 'sweroad' | 'kapali' = 'kapali'
    if (ayar.qcKullan && n > 0) {
      if (ayar.sigmaQ !== null && ayar.sigmaQ !== undefined) { Qc = Qbar + k * ayar.sigmaQ + s * 0.5; qcYontem = 'sweroad' }
      else { const sx = Math.abs(wF - wI) * Math.sqrt(p * (1 - p)); Qc = Qbar + k * sx / Math.sqrt(n) + s * 0.5 / n; qcYontem = 'uyarlama' }
    }
    const oranAsildi = R > Rc, siklikAsildi = n > Ac, siddetAsildi = Qj !== null && Qc !== null ? Qj > Qc : null
    const asilanlar = [oranAsildi && 'oran', siklikAsildi && 'sıklık', siddetAsildi && 'şiddet'].filter(Boolean) as string[]
    rqc = { Rc, oranAsildi, Fbar, Ac, siklikAsildi, Qbar, Qj, Qc, siddetAsildi, qcYontem, asilanlar, ucuBirden: oranAsildi && siklikAsildi && siddetAsildi === true }
    adim.push({ adim: 'Kritik oran R_c', detay: `[${fmt(rbar, 4)} + ${k}·√(${fmt(rbar, 4)}/${fmt(m, 4)}) ${s < 0 ? '−' : '+'} 0,5/${fmt(m, 4)}] × 100 = ${fmt(Rc)} → ${oranAsildi ? 'aşılıyor' : 'aşılmıyor'}`, kaynak: 'SweRoad/KGM Black Spot Manual 2001 §2.5.1' })
    adim.push({ adim: 'Kritik sıklık A_c', detay: `F̄ = ${fmt(Fbar, 4)} ÖY/km·yıl; F̄·Y·L = ${fmt(FYL, 4)}; A_c = ${fmt(FYL, 4)} + ${k}·√${fmt(FYL, 4)} ${s < 0 ? '−' : '+'} 0,5 = ${fmt(Ac, 3)} → ${siklikAsildi ? 'aşılıyor' : 'aşılmıyor'}`, kaynak: 'SweRoad §2.6.1; ' + ayar.agKaynak })
    adim.push({ adim: 'Şiddet Q (kaza başına)', detay: qcYontem === 'kapali' ? `Q_j = ${fmt(Qj, 3)}; kritik değer kapalı` : `Q̄ = ${fmt(Qbar, 4)}, Q_j = ${fmt(Qj, 3)}, Q_c = ${fmt(Qc, 3)} (${qcYontem === 'uyarlama' ? 'uyarlama — varsayım: σₓ/√n' : 'SweRoad özgün σ̂'}) → ${siddetAsildi ? 'aşılıyor' : 'aşılmıyor'}`, kaynak: 'SweRoad §2.7 (ağırlıklar 9:3:1)' })
    const pp = poissonUstKuyruk(n, lambda!)
    poisson = { lambda: lambda!, oe: lambda! > 0 ? n / lambda! : null, p: pp, anlamli: pp < ayar.alfa }
    adim.push({ adim: 'Poisson', detay: `λ = R̄ × E₈ = ${fmt(lambda, 4)}; P(N ≥ ${n}) = ${fmt(pp, 4)} (α = ${fmt(ayar.alfa, 3)})` })
    if (g.ebKullan) {
      const kod = ayar.ebK0 / (g.L / 1.609344)
      const w = 1 / (1 + kod * lambda!)
      eb = { kod, w, N: w * lambda! + (1 - w) * n }
      adim.push({ adim: 'Ampirik Bayes', detay: `k = ${ayar.ebK0}/${fmt(g.L / 1.609344, 4)} mil = ${fmt(kod, 4)}; w = 1/(1 + k·λ) = ${fmt(w, 4)}; N_EB = ${fmt(eb.N, 3)}`, kaynak: 'HSM Ek A Denk. A-4/A-5; Denk. 10-7 (varsayım: kalibre değil)' })
    }
  } else if (lambda !== null) poisson = { lambda, oe: null, p: null, anlamli: null }

  // 8. EPDO
  const epdo = sayilar ? (() => { const t = ayar.agirlik.olumlu * sayilar.nF + ayar.agirlik.yaralanmali * sayilar.nI + ayar.agirlik.maddi * (sayilar.nP ?? 0); return { toplam: t, yillik: t / g.Y, kmYillik: t / (g.Y * g.L) } })() : null

  // 9. Tekrarlanma süresi
  let siklik: IrSonuc['siklik'] = null
  const lamY = eb ? { v: eb.N / g.Y, k: 'eb' as const } : sayilar ? { v: sayilar.n / g.Y, k: 'gozlem' as const } : g.yogt ? { v: ref.oran * g.yogt * 365 * g.L / 1e8, k: 'referans' as const } : null
  if (lamY) {
    const T = lamY.v > 0 ? 1 / lamY.v : Infinity
    siklik = { lambdaY: lamY.v, T, etiket: siklikEtiketi(T, ayar), kaynak: lamY.k }
    adim.push({ adim: 'Tekrarlanma süresi', detay: `λ_yıl = ${fmt(lamY.v, 4)} (${lamY.k === 'eb' ? 'N_EB / Y' : lamY.k === 'gozlem' ? 'gözlenen n / Y' : 'referans R̄ × YOGT × 365 × L / 10⁸'}); T = ${sureMetni(T)} → ${siklik.etiket}` })
  }

  // 10. Risk matrisi
  let matris: IrSonuc['matris'] = null
  if (siklik && g.buKazaSiddet !== null) {
    const o = olasilikDuzeyi(siklik.T, ayar)
    const puan = o * g.buKazaSiddet
    const b = riskBandi(puan, ayar)
    matris = { olasilik: o, siddet: g.buKazaSiddet, puan, bant: b.etiket, renk: b.renk }
  }

  // 11. Zaman
  const d = toDate(g.tarih)
  const ay = d && ayar.zaman.ay.length === 12 ? (() => { const i = d.getUTCMonth(); return { ad: AYLAR[i], pay: ayar.zaman.ay[i], endeks: ayar.zaman.ay[i] / (100 / 12) } })() : null
  const gun = d && ayar.zaman.gun.length === 7 ? (() => { const i = (d.getUTCDay() + 6) % 7; return { ad: GUNLER[i], pay: ayar.zaman.gun[i], endeks: ayar.zaman.gun[i] / (100 / 7) } })() : null
  const giAd = g.gunDurumu ? ayar.gunDurumuEslemesi[g.gunDurumu] ?? (Object.entries(ayar.gunDurumuEslemesi).find(([kk]) => eqTR(kk, g.gunDurumu))?.[1] ?? '') : ''
  const toplamKaza = ayar.zaman.gunIsigi.reduce((a, x) => a + x.kaza, 0)
  const gi = giAd ? ayar.zaman.gunIsigi.find((x) => x.ad === giAd) : undefined
  const gunduz = ayar.zaman.gunIsigi.find((x) => x.ad === 'Gündüz')
  const gunIsigi = gi && toplamKaza > 0 ? { ad: gi.ad, pay: gi.kaza / toplamKaza * 100, oluOran: gi.kaza ? gi.olu / gi.kaza : 0, gunduzOluOran: gunduz?.kaza ? gunduz.olu / gunduz.kaza : null } : null

  // 12. Hız rejimi
  const enYuksek = g.v85.length ? g.v85.reduce((a, b) => (b.v85 > a.v85 ? b : a)) : null
  const hiz = enYuksek && g.azamiHiz ? { v85: enYuksek.v85, sinif: enYuksek.sinif, azami: g.azamiHiz, fark: enYuksek.v85 - g.azamiHiz } : null

  // 13. İl
  const il = g.il && g.tr && g.il.nufus > 0 && g.tr.nufus > 0 ? (() => { const deger = g.il!.oy / g.il!.nufus * 1e5, tr = g.tr!.oy / g.tr!.nufus * 1e5; return { ad: g.il!.ad, deger, tr, endeks: deger / tr } })() : null

  if (g.yolSinifi && !/otoyol|devlet|il yolu|bağlantı/i.test(g.yolSinifi)) uyarilar.push(`Yol sınıfı "${g.yolSinifi}": referans oran KGM ağına (otoyol, devlet ve il yolları) aittir; şehir içi yollarda karşılaştırma yaklaşıktır.`)
  return { referans: { oran: ref.oran, olu: ref.olu, yil: ref.yil, kaynak: ref.kaynak, yolSinifi: ref.yolSinifi }, etkilenim, sayilar, oran, rqc, poisson, eb, epdo, siklik, matris, zaman: { ay, gun, gunIsigi }, hiz, il, uyarilar, adimlar: adim }
}
