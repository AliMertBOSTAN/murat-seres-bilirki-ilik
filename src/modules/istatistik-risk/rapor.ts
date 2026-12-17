/**
 * İstatistik ve Risk rapor bölümü: A4 önizleme (ReportSection) ve DOCX (raporModeli) aynı paragrafları kullanır.
 * Paragraf şablonları Ayarlar'dan düzenlenir; {yer tutucu} değeri olmayan paragraf yazılmaz.
 * "Kara nokta" ifadesi yalnız bilirkişi KGM kaydını (Evet / Hayır + belge) girdiyse geçer.
 */
import { karaNoktaAciklamasi } from './alanlar'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { mergeIrAyar, type IstatistikRiskAyar } from './ayar'
import { fmt, girdiOku, irHesapla, sureMetni, type IrGirdi, type IrReferans, type IrSonuc, type RiskVeri } from './compute'
import { irRef } from './veri'

type Degerler = Record<string, string | number | null | undefined>

/** {anahtar} yer tutucularını doldurur; değeri olmayan varsa null döner (paragraf atlanır). */
export function sablonDoldur(tpl: string, v: Degerler): string | null {
  let eksik = false
  const out = tpl.replace(/\{(\w+)\}/g, (_, k: string) => {
    const x = v[k]
    if (x === null || x === undefined || x === '' || (typeof x === 'number' && !Number.isFinite(x))) { eksik = true; return '' }
    return String(x)
  })
  return eksik ? null : out
}

export const irAyar = (s: Settings): IstatistikRiskAyar => mergeIrAyar((s as Settings & { istatistikRisk?: Partial<IstatistikRiskAyar> }).istatistikRisk)
export const riskVerisi = (c: CaseData) => (((c.istatistik ?? {}) as Record<string, unknown>).risk ?? {}) as RiskVeri

export function irCozumle(c: CaseData, s: Settings, ref: IrReferans | null = irRef()): { g: IrGirdi; r: IrSonuc; ayar: IstatistikRiskAyar } {
  const ayar = irAyar(s)
  const g = girdiOku(c, ayar, ref)
  return { g, r: irHesapla(g, ayar), ayar }
}

/** Rapor paragrafları (sırasıyla). */
export function irParagraflar(c: CaseData, s: Settings, ref: IrReferans | null = irRef()): string[] {
  const { g, r, ayar } = irCozumle(c, s, ref)
  const m = ayar.metinler
  const risk = riskVerisi(c)
  const out: (string | null)[] = []
  const P = (key: keyof typeof m, v: Degerler) => out.push(sablonDoldur(m[key], v))
  P('kesim', { yogt: g.yogt !== null ? fmt(g.yogt, 0) : null, yogtKaynagi: g.yogtKaynagi })
  const kn = risk.kgmKaraNokta
  const belge = String(risk.kgmKaraNoktaBelge ?? '').trim() || 'ilgili kurum yazısı'
  if (kn === 'Evet') P('karaNoktaEvet', { belge })
  if (kn === 'Hayır') P('karaNoktaHayir', { belge })
  const knAciklama = karaNoktaAciklamasi(kn)
  if (knAciklama) P('karaNoktaDurum', { aciklama: knAciklama, belge })
  if (r.sayilar) {
    P('veri', { donem: g.donem, Y: fmt(g.Y, 2), sure: g.sure, L: fmt(g.L, 2), nF: r.sayilar.nF, nI: r.sayilar.nI, mhMetni: r.sayilar.nP !== null ? ` (ayrıca ${r.sayilar.nP} maddi hasarlı kaza)` : '',
      kazaKaynagi: g.kazaKaynagi, dahilMetni: r.sayilar.buKazaEklendi ? 'dahil edilmiştir' : 'dahil edilmemiştir' })
    if (r.oran) P('oran', { R: fmt(r.oran.R), Rbar: fmt(r.referans.oran), refKaynak: r.referans.kaynak, endeks: fmt(r.oran.endeks, 2) })
    if (r.rqc) {
      const sonuc = r.rqc.ucuBirden ? m.rqcHepsi : r.rqc.asilanlar.length ? sablonDoldur(m.rqcBazi, { say: r.rqc.asilanlar.length, liste: r.rqc.asilanlar.join(', ') }) : m.rqcHicbiri
      P('rqc', { k: fmt(ayar.k, 3), Rc: fmt(r.rqc.Rc), Ac: fmt(r.rqc.Ac, 2), qcMetni: r.rqc.Qc !== null ? `, kaza başına şiddet için ${fmt(r.rqc.Qc, 2)} (kesim ${fmt(r.rqc.Qj, 2)})` : '', rqcSonuc: sonuc })
    }
    if (r.poisson?.p !== null && r.poisson) P('poisson', { lambda: fmt(r.poisson.lambda, 2), n: r.sayilar.n, p: fmt(r.poisson.p, 3), poissonSonuc: sablonDoldur(r.poisson.anlamli ? m.poissonAnlamli : m.poissonDegil, { alfa: fmt(ayar.alfa, 3) }) })
    if (r.eb) P('eb', { w: fmt(r.eb.w, 3), nEB: fmt(r.eb.N, 2) })
  } else if (r.siklik?.kaynak === 'referans') P('referans', { L: fmt(g.L, 2), lambdaY: fmt(r.siklik.lambdaY, 2) })
  if (r.siklik && Number.isFinite(r.siklik.T)) P('siklik', { T: sureMetni(r.siklik.T), siklikEtiketi: r.siklik.etiket, siklikKaynak: r.siklik.kaynak === 'eb' ? 'ampirik Bayes beklentisi' : r.siklik.kaynak === 'gozlem' ? 'gözlenen yıllık kaza sayısı' : 'referans ortalama ile beklenen değer' })
  if (r.zaman.ay && r.zaman.gun) P('zaman', { ay: r.zaman.ay.ad, gun: r.zaman.gun.ad, zamanYil: ayar.zaman.yil, ayPay: fmt(r.zaman.ay.pay), gunPay: fmt(r.zaman.gun.pay), ayEndeks: fmt(r.zaman.ay.endeks, 2), gunEndeks: fmt(r.zaman.gun.endeks, 2) })
  if (r.zaman.gunIsigi) P('gunIsigi', { gunIsigi: r.zaman.gunIsigi.ad.toLocaleLowerCase('tr-TR'), giPay: fmt(r.zaman.gunIsigi.pay), giOluOran: fmt(r.zaman.gunIsigi.oluOran, 3), gunduzOluOran: fmt(r.zaman.gunIsigi.gunduzOluOran, 3) })
  if (r.hiz) P('hiz', { v85: fmt(r.hiz.v85, 0), azami: fmt(r.hiz.azami, 0), fark: `${r.hiz.fark > 0 ? '+' : ''}${fmt(r.hiz.fark, 0)}` })
  if (r.il) P('il', { il: r.il.ad, ilDeger: fmt(r.il.deger, 1), trDeger: fmt(r.il.tr, 1), ilEndeks: fmt(r.il.endeks, 2), ilKaynak: ayar.il.kaynak })
  if (risk.matrisRapora === 'Evet' && r.matris) P('matris', { olasilik: r.matris.olasilik, siddet: r.matris.siddet, puan: r.matris.puan, bant: r.matris.bant })
  if (String(risk.degerlendirme ?? '').trim()) out.push(String(risk.degerlendirme).trim())
  return out.filter((x): x is string => !!x)
}

/** Özet tablo: [etiket, değer] (yalnız değeri olanlar). */
export function irTablo(c: CaseData, s: Settings, ref: IrReferans | null = irRef()): [string, string][] {
  const { g, r, ayar } = irCozumle(c, s, ref)
  const rows: [string, string | null][] = [
    ['KGM kesimi', g.kesimKey], ['YOGT (taşıt/gün)', g.yogt !== null ? fmt(g.yogt, 0) : null], ['İncelenen uzunluk L / dönem Y', `${fmt(g.L)} km / ${fmt(g.Y)} yıl`],
    ['Ölümlü / yaralanmalı / maddi hasarlı kaza', r.sayilar ? `${r.sayilar.nF} / ${r.sayilar.nI} / ${r.sayilar.nP ?? '—'}` : null],
    ['Etkilenim (milyon taşıt-km)', r.etkilenim ? fmt(r.etkilenim.m, 3) : null],
    ['Kaza oranı R (ÖY / 10⁸ taşıt-km)', r.oran ? fmt(r.oran.R) : null], ['Referans R̄', `${fmt(r.referans.oran)} (${r.referans.kaynak})`],
    ['Kritik oran R_c', r.rqc ? `${fmt(r.rqc.Rc)} — ${r.rqc.oranAsildi ? 'aşılıyor' : 'aşılmıyor'}` : null],
    ['Kritik sıklık A_c', r.rqc ? `${fmt(r.rqc.Ac, 2)} — ${r.rqc.siklikAsildi ? 'aşılıyor' : 'aşılmıyor'}` : null],
    ['Şiddet Q_j / Q_c', r.rqc && r.rqc.Qc !== null ? `${fmt(r.rqc.Qj, 2)} / ${fmt(r.rqc.Qc, 2)} — ${r.rqc.siddetAsildi ? 'aşılıyor' : 'aşılmıyor'} (uyarlama — varsayım)` : null],
    ['Beklenen kaza λ / P(N ≥ n)', r.poisson ? `${fmt(r.poisson.lambda, 2)}${r.poisson.p !== null ? ` / ${fmt(r.poisson.p, 3)}` : ''}` : null],
    ['Ampirik Bayes N_EB (w)', r.eb ? `${fmt(r.eb.N, 2)} (${fmt(r.eb.w, 3)})` : null],
    ['EPDO (9:3:1)', r.epdo ? `${fmt(r.epdo.toplam, 0)} (${fmt(r.epdo.yillik, 2)} / yıl)` : null],
    ['Tekrarlanma süresi', r.siklik && Number.isFinite(r.siklik.T) ? `${sureMetni(r.siklik.T)} — ${r.siklik.etiket}` : null],
    ['Risk matrisi', riskVerisi(c).matrisRapora === 'Evet' && r.matris ? `${r.matris.olasilik} × ${r.matris.siddet} = ${r.matris.puan} (${r.matris.bant})` : null],
  ]
  void ayar
  return rows.filter((x): x is [string, string] => x[1] !== null)
}

/** Bölüm rapora girer mi: KGM kesimi / elle YOGT / kaza sayısı / KGM kaydı girilmişse (referans veri yüklenmeden karar verilir). */
export function irRaporVar(c: CaseData): boolean {
  const r = riskVerisi(c)
  const dolu = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== ''
  return dolu(((c.istatistik ?? {}) as Record<string, unknown>).yolKesimNo) || dolu(r.yogtElle) || dolu(r.kazaOlumlu) || dolu(r.kazaYaralanmali) || r.kgmKaraNokta === 'Evet' || r.kgmKaraNokta === 'Hayır' || !!karaNoktaAciklamasi(r.kgmKaraNokta)
}

export const IR_RAPOR_BOS = 'Kaza yeri kesimine ait trafik (YOGT) ve kaza verisi girilmediğinden istatistiksel değerlendirme yapılmamıştır.'

export function irRaporModeli(c: CaseData, s: Settings): RaporBlok[] {
  const ayar = irAyar(s)
  const out: RaporBlok[] = [{ tur: 'baslik', metin: ayar.metinler.baslik }]
  if (!irRaporVar(c)) {
    out.push({ tur: 'paragraf', metin: IR_RAPOR_BOS })
    return out
  }
  const t = irTablo(c, s)
  if (t.length) out.push({ tur: 'tablo', satirlar: t, etiketSutunu: true })
  for (const p of irParagraflar(c, s)) out.push({ tur: 'paragraf', metin: p })
  out.push({ tur: 'paragraf', metin: ayar.metinler.sinirlama, italik: true, kucuk: true })
  return out
}
