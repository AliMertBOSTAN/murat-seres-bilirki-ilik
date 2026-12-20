import { surucununAraci } from '@/engine/aracSurucu'
import type { ReactNode } from 'react'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { computeSurucuKacinma, computeKurumKacinma } from './compute'
import { formatNumberTR } from '@/engine/excel-compat'
import { CONSTANTS } from '@/content'
import type { KacinmaData } from './index'
import { kacinmaTemel } from '@/modules/sorumluluk/compute'
import { surucuNormatifBagi, kisaMadde } from './normatifBag'

/** JSX'in yazdığı metin (null / undefined / boolean boş) */
const t = (v: unknown) => (v === null || v === undefined || typeof v === 'boolean' ? '' : String(v))
const BASLIK = 'SÜRÜCÜ KAZADAN KAÇINMA HESAPLAMASI (MÜTALAA)'

/** Rapor bölümünün verisi (A4 ve DOCX ortak): sürücü / kurum başına hesap ve metinler. */
export function kacinmaRaporVerisi(caseData: CaseData, settings: Settings) {
  const d = (caseData.modules['kacinma-mutalaa'] ?? {}) as KacinmaData
  const sen = (CONSTANTS as { kacinma: { senaryolar: string[] } }).kacinma.senaryolar
  const suruculer = (d.suruculer ?? []).map((s, i) => {
    const r = computeSurucuKacinma({ aldigiYol: Number(s.aldigiYol), yolunZamani: Number(s.yolunZamani), temelKusurPuani: kacinmaTemel(caseData, i, settings), senaryoPuanlari: s.senaryoPuanlari ?? [] }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })
    // Normatif kurallar ↔ senaryolar: senaryo satırında pay, altta ihlal edilen maddeler (normatifBag.ts)
    const bag = surucuNormatifBagi(caseData, i, settings)
    const normatifVar = bag.ihlaller.length > 0
    const normatifHucre = (k: number) => { const n = bag.senaryolar[k]; return n.maddeler.length ? `Normatif: ${n.maddeler.length} madde, ${formatNumberTR(n.puan, 1)} puan (%${formatNumberTR(n.pay * 100, 0)})` : '' }
    const dayanak = normatifVar
      ? `İhlal edilen normatif kurallar (toplam ${formatNumberTR(bag.toplam, 1)} puan): ${bag.ihlaller.map((x) => `${kisaMadde(x.metin)} (${formatNumberTR(x.puan, 1)}${x.senaryolar.length ? ` → ${x.senaryolar.map((k) => k + 1).join(', ')}. senaryo` : ''})`).join('; ')}.`
      : ''
    return {
      i, s, r, dayanak,
      /** "1. Sürücü" başlığından sonraki satır */
      ozet: ` ${String(caseData.suruculer[i]?.adi ?? '')} · ${String(caseData.araclar[surucununAraci(caseData, i) ?? -1]?.plaka ?? '')} — y = ${t(s.aldigiYol)} m, t = ${t(s.yolunZamani)} s → V = ${r.hizKmS === '' ? '—' : formatNumberTR(r.hizKmS, 2)} km/s (${r.hizMS === '' ? '—' : formatNumberTR(r.hizMS, 2)} m/s)`,
      senaryolar: sen.map((ad, k) => [`${k + 1}- ${ad}`, t(r.senaryolar[k]?.durum), formatNumberTR(Number(r.senaryolar[k]?.kusur || 0), 0), ...(normatifVar ? [normatifHucre(k)] : []), t(s.senaryoMutealalari?.[k])]),
      kusur: formatNumberTR(r.toplamKusur, 0),
    }
  })
  const kurumlar = (d.kurumlar ?? []).map((k, i) => {
    const r = computeKurumKacinma({ temelKusur: Number(k.temelKusur), bilgiSuresi: k.bilgiSuresi, senaryoPuani: k.senaryoPuani ?? null }, { duzeltilmisAnlam: settings.duzeltmeler.kurumAnlam })
    return { i, k, r, ozet: ` ${t(k.kurum)} / ${t(k.sube)} — bilgi süresi ${t(k.bilgiSuresi)}, kusur ${formatNumberTR(r.kusur, 0)} (${r.durum})` }
  })
  return { suruculer, kurumlar }
}

export function KacinmaReportSection({ caseData, settings }: { caseData: CaseData; settings: Settings }) {
  return <>{kacinmaRaporBloklari(caseData, settings)}</>
}

/** Sayfalara bölünebilir bloklar: başlık ilk sürücüyle birlikte, sonra her sürücü ve kurum ayrı blok. */
export function kacinmaRaporBloklari(caseData: CaseData, settings: Settings): ReactNode[] {
  const v = kacinmaRaporVerisi(caseData, settings)
  const baslik = <h2 className="my-3 text-center text-base font-bold">{BASLIK}</h2>
  const bloklar: ReactNode[] = [
    ...v.suruculer.map(({ i, s, ozet, senaryolar, kusur, dayanak }) => (
        <div key={i} className="mb-3 border border-black p-2">
          <b>{i + 1}. Sürücü</b>{ozet}
          {s.muteala && <p className="mt-1 indent-6 text-justify">{s.muteala}</p>}
          <table className="mt-1 w-full border-collapse"><tbody>{senaryolar.map((row, k) => <tr key={k}>{row.map((h, n) => <td key={n} className={`border border-black px-1${n === 2 ? ' text-right' : ''}`}>{h}</td>)}</tr>)}</tbody></table>
          {dayanak && <p className="mt-1 text-justify text-[11px]">{dayanak}</p>}
          <div className="mt-1"><b>Kusur puanı:</b> {kusur}</div>
          {s.sonucMuteala && <p className="mt-1 indent-6 text-justify">{s.sonucMuteala}</p>}
        </div>
    )),
    ...v.kurumlar.map(({ i, k, ozet }) => <div key={`k${i}`} className="mb-2 border border-black p-2"><b>Sorumlu kurum:</b>{ozet}{k.muteala && <p className="mt-1 indent-6 text-justify">{k.muteala}</p>}</div>),
  ]
  const ilk = bloklar[0] ?? null
  return [<div key="b0" className="flow-root text-[12px]">{baslik}{ilk}</div>, ...bloklar.slice(1).map((b, n) => <div key={`b${n + 1}`} className="flow-root text-[12px]">{b}</div>)]
}

/** Rapor modeli (DOCX): KacinmaReportSection ile aynı içerik. */
export function kacinmaRaporModeli(caseData: CaseData, settings: Settings): RaporBlok[] {
  const v = kacinmaRaporVerisi(caseData, settings)
  const out: RaporBlok[] = [{ tur: 'baslik', metin: BASLIK }]
  for (const { i, s, ozet, senaryolar, kusur, dayanak } of v.suruculer) {
    out.push({ tur: 'paragraf', metin: [{ metin: `${i + 1}. Sürücü`, kalin: true }, { metin: ozet }] })
    if (s.muteala) out.push({ tur: 'paragraf', metin: String(s.muteala) })
    out.push({ tur: 'tablo', satirlar: senaryolar })
    if (dayanak) out.push({ tur: 'paragraf', metin: dayanak })
    out.push({ tur: 'paragraf', metin: [{ metin: 'Kusur puanı:', kalin: true }, { metin: ` ${kusur}` }] })
    if (s.sonucMuteala) out.push({ tur: 'paragraf', metin: String(s.sonucMuteala) })
  }
  for (const { k, ozet } of v.kurumlar) {
    out.push({ tur: 'paragraf', metin: [{ metin: 'Sorumlu kurum:', kalin: true }, { metin: ozet }] })
    if (k.muteala) out.push({ tur: 'paragraf', metin: String(k.muteala) })
  }
  return out
}
