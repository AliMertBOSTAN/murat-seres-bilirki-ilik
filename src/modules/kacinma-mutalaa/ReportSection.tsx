import { surucununAraci } from '@/engine/aracSurucu'
import type { ReactNode } from 'react'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { kacinmaTespitleri, kurumTemeli, tespitKusurlari } from '../kurum-tespit/kusur'
import { kacinmaOlcusu, computeSurucuKacinma, computeKurumKacinma, kurumCarpanlari } from './compute'
import { formatNumberTR } from '@/engine/excel-compat'
import { kusurMetni, kusurSozleri } from '@/lib/kusurMetinleri'
import type { KacinmaData, SurucuK } from './index'
import { KACINMA_ANAHTAR, kacinmaTemel } from '@/modules/sorumluluk/compute'
import { surucuNormatifBagi, kisaMadde } from './normatifBag'

/** JSX'in yazdığı metin (null / undefined / boolean boş) */
const t = (v: unknown) => (v === null || v === undefined || typeof v === 'boolean' ? '' : String(v))
/** Yaya / yolcu satırı yalnız doldurulmuşsa rapora girer */
const dolu = (s: SurucuK | undefined) => !!s && (!!(s.muteala || s.sonucMuteala || s.aldigiYol || s.yolunZamani || s.temelKusurPuani) || !!s.senaryoPuanlari?.some((x) => Number(x) > 0) || !!s.senaryoMutealalari?.some(Boolean))

/** Rapor bölümünün verisi (A4 ve DOCX ortak): sürücü / kurum başına hesap ve metinler. */
export function kacinmaRaporVerisi(caseData: CaseData, settings: Settings) {
  const d = (caseData.modules['kacinma-mutalaa'] ?? {}) as KacinmaData
  const senaryoAdlari = (tur: 'surucu' | 'yaya' | 'yolcu') => kusurMetni(settings.listOverrides, 'senaryo', tur)
  const sozler = kusurSozleri(settings.listOverrides, 'kacinma-sayfa')
  const suruculer = (d.suruculer ?? []).map((s, i) => {
    const o = kacinmaOlcusu(s, caseData.suruculer[i])
    const r = computeSurucuKacinma({ aldigiYol: o.y, yolunZamani: o.t, temelKusurPuani: kacinmaTemel(caseData, i, settings), senaryoPuanlari: s.senaryoPuanlari ?? [] }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })
    // Normatif kurallar ↔ senaryolar: senaryo satırında pay, altta ihlal edilen maddeler (normatifBag.ts)
    const bag = surucuNormatifBagi(caseData, i, settings)
    const normatifVar = bag.ihlaller.length > 0
    const normatifHucre = (k: number) => { const n = bag.senaryolar[k]; return n.maddeler.length ? `Normatif: ${n.maddeler.length} madde, ${formatNumberTR(n.puan, 1)} puan (%${formatNumberTR(n.pay * 100, 0)})` : '' }
    const dayanak = normatifVar
      ? `İhlal edilen normatif kurallar (toplam ${formatNumberTR(bag.toplam, 1)} puan): ${bag.ihlaller.map((x) => `${kisaMadde(x.metin)} (${formatNumberTR(x.puan, 1)}${x.senaryolar.length ? ` → ${x.senaryolar.map((k) => k + 1).join(', ')}. senaryo` : ''})`).join('; ')}.`
      : ''
    return {
      key: `surucu-${i}`, ad: `${i + 1}. Sürücü`, i, s, r, dayanak,
      /** "1. Sürücü" başlığından sonraki satır */
      ozet: ` ${String(caseData.suruculer[i]?.adi ?? '')} · ${String(caseData.araclar[surucununAraci(caseData, i) ?? -1]?.plaka ?? '')} — y = ${o.kamera ? formatNumberTR(o.y!, 2) : t(s.aldigiYol)} m, t = ${o.kamera ? formatNumberTR(o.t!, 2) : t(s.yolunZamani)} s → V = ${r.hizKmS === '' ? '—' : formatNumberTR(r.hizKmS, 2)} km/s (${r.hizMS === '' ? '—' : formatNumberTR(r.hizMS, 2)} m/s)`,
      senaryolar: senaryoAdlari('surucu').map((ad, k) => [`${k + 1}- ${ad}`, t(r.senaryolar[k]?.durum), formatNumberTR(Number(r.senaryolar[k]?.kusur || 0), 0), ...(normatifVar ? [normatifHucre(k)] : []), t(s.senaryoMutealalari?.[k])]),
      kusur: formatNumberTR(r.toplamKusur, 0),
    }
  })
  const kisiler = (['yaya', 'yolcu'] as const).flatMap((tur) => (d[KACINMA_ANAHTAR[tur]] ?? []).flatMap((s, i) => {
    const kayit = caseData[KACINMA_ANAHTAR[tur]][i] as Record<string, unknown> | undefined
    if (!kayit || !dolu(s)) return []
    const r = computeSurucuKacinma({ aldigiYol: Number(s.aldigiYol), yolunZamani: Number(s.yolunZamani), temelKusurPuani: kacinmaTemel(caseData, i, settings, tur), senaryoPuanlari: s.senaryoPuanlari ?? [] }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })
    const hiz = r.hizKmS === '' ? '' : ` — y = ${t(s.aldigiYol)} m, t = ${t(s.yolunZamani)} s → V = ${formatNumberTR(r.hizKmS, 2)} km/s`
    return [{ key: `${tur}-${i}`, ad: `${i + 1}. ${tur === 'yaya' ? 'Yaya' : 'Yolcu'}`, i, s, r, dayanak: '', ozet: ` ${t(kayit.adSoyad)}${hiz}`, kusur: formatNumberTR(r.toplamKusur, 0),
      senaryolar: senaryoAdlari(tur).map((ad, k) => [`${k + 1}- ${ad}`, t(r.senaryolar[k]?.durum) || 'KAZADAN KAÇINAMAZ', formatNumberTR(Number(r.senaryolar[k]?.kusur || 0), 0), t(s.senaryoMutealalari?.[k])]) }]
  }))
  const tespitler = kacinmaTespitleri(d.kurumlar ?? [], tespitKusurlari(caseData, settings), caseData)
  const kurumlar = (d.kurumlar ?? []).map((k, i) => {
    const r = computeKurumKacinma({ temelKusur: kurumTemeli(k, tespitler[i]), bilgiSuresi: k.bilgiSuresi, senaryoPuani: k.senaryoPuani ?? null, carpanlar: kurumCarpanlari(settings) }, { duzeltilmisAnlam: settings.duzeltmeler.kurumAnlam })
    return { i, k, r, ozet: ` ${t(k.kurum)} / ${t(k.sube)} — bilgi süresi ${t(k.bilgiSuresi)}, kusur ${formatNumberTR(r.kusur, 0)} (${r.durum})` }
  })
  return { baslik: kisiler.length ? sozler.raporBaslikTaraflar : sozler.raporBaslik, kisiler: [...suruculer, ...kisiler], kurumlar }
}

export function KacinmaReportSection({ caseData, settings }: { caseData: CaseData; settings: Settings }) {
  return <>{kacinmaRaporBloklari(caseData, settings)}</>
}

/** Sayfalara bölünebilir bloklar: başlık ilk sürücüyle birlikte, sonra her sürücü ve kurum ayrı blok. */
export function kacinmaRaporBloklari(caseData: CaseData, settings: Settings): ReactNode[] {
  const v = kacinmaRaporVerisi(caseData, settings)
  const baslik = <h2 className="my-3 text-center text-base font-bold">{v.baslik}</h2>
  const bloklar: ReactNode[] = [
    ...v.kisiler.map(({ key, ad, s, ozet, senaryolar, kusur, dayanak }) => (
        <div key={key} className="mb-3 border border-black p-2">
          <b>{ad}</b>{ozet}
          {s.muteala && <p className="mt-1 indent-6 text-justify">{s.muteala}</p>}
          <table className="mt-1 w-full border-collapse"><tbody>{senaryolar.map((row, k) => <tr key={k}>{row.map((h, n) => <td key={n} className={`border border-black px-1${n === 2 ? ' text-right' : ''}`}>{h}</td>)}</tr>)}</tbody></table>
          {dayanak && <p className="mt-1 text-justify text-[11px]">{dayanak}</p>}
          <div className="mt-1"><b>Kusur puanı:</b> {kusur}</div>
          {s.sonucMuteala && <p className="mt-1 indent-6 text-justify">{s.sonucMuteala}</p>}
        </div>
    )),
    ...v.kurumlar.map(({ i, k, ozet }) => <div key={`k${i}`} className="mb-2 border border-black p-2"><b>{k.tur === 'kurulus' ? 'Sorumlu kuruluş:' : 'Sorumlu kurum:'}</b>{ozet}{k.muteala && <p className="mt-1 indent-6 text-justify">{k.muteala}</p>}</div>),
  ]
  const ilk = bloklar[0] ?? null
  return [<div key="b0" className="flow-root text-[12px]">{baslik}{ilk}</div>, ...bloklar.slice(1).map((b, n) => <div key={`b${n + 1}`} className="flow-root text-[12px]">{b}</div>)]
}

/** Rapor modeli (DOCX): KacinmaReportSection ile aynı içerik. */
export function kacinmaRaporModeli(caseData: CaseData, settings: Settings): RaporBlok[] {
  const v = kacinmaRaporVerisi(caseData, settings)
  const out: RaporBlok[] = [{ tur: 'baslik', metin: v.baslik }]
  for (const { ad, s, ozet, senaryolar, kusur, dayanak } of v.kisiler) {
    out.push({ tur: 'paragraf', metin: [{ metin: ad, kalin: true }, { metin: ozet }] })
    if (s.muteala) out.push({ tur: 'paragraf', metin: String(s.muteala) })
    out.push({ tur: 'tablo', satirlar: senaryolar })
    if (dayanak) out.push({ tur: 'paragraf', metin: dayanak })
    out.push({ tur: 'paragraf', metin: [{ metin: 'Kusur puanı:', kalin: true }, { metin: ` ${kusur}` }] })
    if (s.sonucMuteala) out.push({ tur: 'paragraf', metin: String(s.sonucMuteala) })
  }
  for (const { k, ozet } of v.kurumlar) {
    out.push({ tur: 'paragraf', metin: [{ metin: k.tur === 'kurulus' ? 'Sorumlu kuruluş:' : 'Sorumlu kurum:', kalin: true }, { metin: ozet }] })
    if (k.muteala) out.push({ tur: 'paragraf', metin: String(k.muteala) })
  }
  return out
}
