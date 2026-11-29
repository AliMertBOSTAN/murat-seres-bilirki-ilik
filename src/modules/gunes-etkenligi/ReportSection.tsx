import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { computeGunes, type GunesCompute } from './compute'
import { formatNumberTR } from '@/engine/excel-compat'

const BASLIK = 'GÜNEŞ ETKENLİĞİ DEĞERLENDİRMESİ'
const KAYNAK = 'Kaynak: Güneş Etkenliği modülü v1.0.0 (NOAA yaklaşık algoritması). Saha koşulları ayrıca değerlendirilmelidir.'
const tarihSaat = (c: CaseData) => `${String(c.kazaYeri.tarih).slice(0, 10)} ${String(c.kazaYeri.saat).slice(0, 5)}`
const gunesKonumu = (r: GunesCompute) => `${formatNumberTR(r.sun!.elevation, 2)}° / ${formatNumberTR(r.sun!.azimuth, 2)}°`
type Arac = GunesCompute['araclar'][number]
/** "1. Araç" başlığından sonraki hesap özeti (A4 ve DOCX ortak). */
const aracOzeti = (a: Arac) => ` (heading ${a.heading}°): θ = ${formatNumberTR(a.g!.theta, 2)}°, ${a.g!.sinif}, K = ${a.g!.K}; reaksiyon mesafesi ${formatNumberTR(a.g!.reaksiyonMesafesiNormal, 2)} m → glare ${formatNumberTR(a.g!.reaksiyonMesafesiGlare, 2)} m.`

export function GunesReportSection({ caseData, settings }: { caseData: CaseData; settings: Settings }) {
  const r = computeGunes(caseData, settings)
  return (
    <div className="text-[12px]">
      <h2 className="my-3 text-center text-base font-bold">{BASLIK}</h2>
      {!r.ok ? <p>{r.reason}</p> : (
        <>
          <table className="w-full border-collapse"><tbody>
            <tr><td className="w-56 border border-black px-2 py-0.5 font-bold">Tarih / saat</td><td className="border border-black px-2 py-0.5">{tarihSaat(caseData)}</td></tr>
            <tr><td className="border border-black px-2 py-0.5 font-bold">Güneş elevasyon / azimut</td><td className="border border-black px-2 py-0.5">{gunesKonumu(r)}</td></tr>
          </tbody></table>
          {r.araclar.filter((a) => a.g).map((a) => (
            <div key={a.index} className="mt-2 border border-black px-2 py-1"><b>{a.index + 1}. Araç</b>{aracOzeti(a)}<div className="italic">{a.cumle}</div></div>
          ))}
          <p className="mt-2 text-[10px]">{KAYNAK}</p>
        </>
      )}
    </div>
  )
}

/** Rapor modeli (DOCX): GunesReportSection ile aynı içerik. */
export function gunesRaporModeli(caseData: CaseData, settings: Settings): RaporBlok[] {
  const r = computeGunes(caseData, settings)
  if (!r.ok) return [{ tur: 'baslik', metin: BASLIK }, { tur: 'paragraf', metin: r.reason ?? '' }]
  return [
    { tur: 'baslik', metin: BASLIK },
    { tur: 'tablo', etiketSutunu: true, satirlar: [['Tarih / saat', tarihSaat(caseData)], ['Güneş elevasyon / azimut', gunesKonumu(r)]] },
    ...r.araclar.filter((a) => a.g).flatMap((a): RaporBlok[] => [
      { tur: 'paragraf', metin: [{ metin: `${a.index + 1}. Araç`, kalin: true }, { metin: aracOzeti(a) }] },
      { tur: 'paragraf', metin: a.cumle ?? '', italik: true },
    ]),
    { tur: 'paragraf', metin: KAYNAK, kucuk: true },
  ]
}
