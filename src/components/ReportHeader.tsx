import { REPORT_META } from '@/content'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { belgeBasligiVerisi } from '@/lib/belgeBasligi'
import type { CaseData } from '@/model/case'

/** Excel rapor sayfalarının ISO tipi başlık bloğu (satır 2–6) ve altbilgisi.
 *  `caseData` verilirse (ör. geçmiş raporun dondurulmuş kopyası) açık dosya yerine o kullanılır. */
export function ReportHeader({ pageNo, total, logo = 'logo.jpg', frozenDate, caseData }: { pageNo: number; total?: number; logo?: string; frozenDate?: string; caseData?: CaseData }) {
  const acik = useCaseStore((s) => s.caseData)
  const c = caseData ?? acik
  const ov = useSettingsStore((s) => s.settings.reportMetaOverrides)
  const v = belgeBasligiVerisi(c, ov, frozenDate ? new Date(frozenDate) : new Date())
  const cell = 'border border-black px-1 py-0.5'
  const sag = (i: number) => v.sag[i].flatMap(([l, d]) => [<td key={l} className={`${cell} font-semibold`}>{l}</td>, <td key={`${l}-d`} className={cell}>{d === null ? `${pageNo} / ${total ?? '…'}` : d}</td>])
  return (
    <table className="w-full border-collapse text-[9px] leading-tight" data-testid="belge-basligi">
      <tbody>
        <tr>
          <td rowSpan={4} className={`${cell} w-[16%] text-center`}><img src={`/brand/${logo}`} alt="" className="mx-auto h-16 object-contain" /></td>
          <td rowSpan={2} colSpan={2} className={`${cell} w-[44%] text-center`}><div className="text-[13px] font-bold">{v.firma}</div><div className="text-[11px]">{v.raporTuru}</div></td>
          {sag(0)}
        </tr>
        <tr>{sag(1)}</tr>
        <tr><td className={`${cell} font-semibold`}>Birim :</td><td className={cell}>{v.birim}</td>{sag(2)}</tr>
        <tr><td className={`${cell} font-semibold`}>Konu</td><td className={cell}>{v.konu}</td>{sag(3)}</tr>
        <tr><td className={`${cell} font-semibold`}>Yenileyen</td><td className={cell} colSpan={2}>{v.yenileyen}</td>{sag(4)}</tr>
      </tbody>
    </table>
  )
}

export function ReportFooter() {
  const m = REPORT_META as unknown as Record<string, string>
  return (
    <div className="mt-6 border-t border-black pt-1 text-[9px]">
      <div className="grid grid-cols-4 gap-2"><span>Yenileyen: {m.yenileyen}</span><span>Onaylayan: {m.onaylayan}</span><span>Yenilenme Tarihi:</span><span>Onaylanma Tarihi:</span></div>
      <div className="mt-1 text-center font-bold">{m.altbilgiNotu}</div>
    </div>
  )
}
