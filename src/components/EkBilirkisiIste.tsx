/** Kartta: bu konu için ek bilirkişi gerekiyorsa uzmanlığı seçilir; "Ek Bilirkişiler" sayfasına bu bölümün adıyla düşer. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listItems } from '@/content'
import type { FactorDef, FactorEntry } from '@/engine/types'
import { EK_BILIRKISI_YOLU } from '@/lib/ekBilirkisi'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { cn } from '@/ui/cn'
import { ListeBaglantisi } from './ListeBaglantisi'

/** Ek bilirkişi türleri: kendi listesi + mühendislik alanları (adları) */
export function useBilirkisiTurleri(): string[] {
  const ov = useSettingsStore((s) => s.settings.listOverrides)
  return [...new Set([...listItems('ek-bilirkisi-turu', ov), ...listItems('uzmanlik-alani', ov).map((s) => s.split(':')[0].trim())])]
}

export function EkBilirkisiIste({ def, entityIndex, entry }: { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined }) {
  const updateEntry = useCaseStore((s) => s.updateEntry)
  const turler = useBilirkisiTurleri()
  const secili = entry?.ekBilirkisi ?? []
  const [acik, setAcik] = useState(secili.length > 0)
  // Kartta seçilmiş mühendislik alanları başta gelir
  const oneri = entry?.st02?.uzmanlik ?? []
  const hepsi = [...new Set([...secili, ...oneri, ...turler])]
  const patch = (p: Partial<FactorEntry>) => updateEntry(def.id, entityIndex, p)
  const toggle = (u: string) => patch({ ekBilirkisi: secili.includes(u) ? secili.filter((x) => x !== u) : [...secili, u] })
  return (
    <div className="rounded-lg border border-krem-200 bg-white p-3" data-testid="ek-bilirkisi-iste">
      <label className="flex cursor-pointer items-center gap-2 text-sm max-sm:min-h-11"><input type="checkbox" className="accent-lacivert" checked={acik} onChange={(e) => { setAcik(e.target.checked); if (!e.target.checked && secili.length) patch({ ekBilirkisi: [] }) }} /><b className="text-lacivert">Bu konu için ek bilirkişi gerekli</b><ListeBaglantisi liste="ek-bilirkisi-turu" /></label>
      {acik && <>
        <div className="mt-2 flex flex-wrap gap-1.5">{hepsi.map((u) => <button key={u} type="button" aria-pressed={secili.includes(u)} onClick={() => toggle(u)} className={cn('rounded-full border px-2.5 py-1 text-left text-[11px] font-medium max-sm:min-h-11 max-sm:px-3.5 max-sm:text-xs', secili.includes(u) ? 'border-lacivert bg-lacivert text-white' : 'border-krem-200 bg-white text-lacivert hover:border-camgobegi')}>{u}</button>)}</div>
        {secili.length > 0 && <>
          <input className="input mt-2 !py-1 !text-xs" aria-label="Ek bilirkişi gerekçesi" placeholder="Neden gerekli? (rapordaki gerekçe sütununa yazılır)" value={entry?.ekBilirkisiGerekce ?? ''} onChange={(e) => patch({ ekBilirkisiGerekce: e.target.value })} />
          <p className="mt-1 text-[11px] text-gri">Bu bölüm <Link className="text-camgobegi hover:underline" to={EK_BILIRKISI_YOLU}>Ek Bilirkişiler</Link> tablosuna eklendi.</p>
        </>}
      </>}
    </div>
  )
}
