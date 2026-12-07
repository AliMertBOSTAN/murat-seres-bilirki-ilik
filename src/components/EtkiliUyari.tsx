/** Veri girişinde "etkili olabilir" işareti: kartta uyarı, bölüm sayfasında özet. Bkz. src/engine/etkili.ts */
import { useCaseStore } from '@/store/caseStore'
import { ETKILI_NOTU, bolumIsaretleri, etiket, kartIsaretleri, kodluEtiket } from '@/engine/etkili'
import type { FactorDef } from '@/engine/types'

const UYARI = 'border-amber-400 bg-amber-50 text-amber-900'

export function KartEtkiliUyari({ def, entityIndex }: { def: FactorDef; entityIndex: number | null }) {
  const c = useCaseStore((s) => s.caseData)
  const yollar = kartIsaretleri(c, def, entityIndex)
  if (!yollar.length) return null
  return (
    <div role="note" data-etkili className={`border-b border-l-4 px-4 py-2 text-xs ${UYARI}`}>
      <b>⚠ Etkili olabilir:</b> {ETKILI_NOTU}
      <span className="ml-1 text-amber-800">(Veri Girişi: {yollar.map((p) => <a key={p} className="underline" href={`/dosya/veri#alan-${p.replace(/\[\d+\]/, '[]')}`}>{etiket(p)}</a>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, ', ', x] : [x]), [])})</span>
    </div>
  )
}

export function BolumEtkiliOzet({ bolumler, entityIndex }: { bolumler: string[]; entityIndex: number | null }) {
  const c = useCaseStore((s) => s.caseData)
  const yollar = bolumIsaretleri(c, bolumler, entityIndex)
  if (!yollar.length) return null
  return (
    <div role="note" data-etkili-ozet className={`mb-4 rounded-lg border border-l-4 px-4 py-2.5 text-sm ${UYARI}`}>
      <div className="font-semibold">⚠ Veri girişini yapan kişinin etkili olabileceğini değerlendirdiği maddeler</div>
      <ul className="mt-1 list-disc pl-5 text-xs">{yollar.map((p) => <li key={p}>{kodluEtiket(p)}</li>)}</ul>
      <div className="mt-1 text-[11px] text-amber-800">Kartı olan maddelerde uyarı kartın üstünde de gösterilir. İşaret durum sonucunu değiştirmez; incelemede öncelik içindir.</div>
    </div>
  )
}

/** Veri Girişi alanının altında: "Etkili olabilir" işareti */
export function EtkiliIsaret({ path }: { path: string }) {
  const on = useCaseStore((s) => (s.caseData.etkili ?? []).includes(path))
  const toggle = useCaseStore((s) => s.toggleEtkili)
  return (
    <label className={`mt-1 inline-flex cursor-pointer select-none items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] max-sm:min-h-11 max-sm:text-xs ${on ? 'bg-amber-100 font-semibold text-amber-900' : 'text-gri hover:text-lacivert'}`}
      title="Bu maddenin kazada etkili olabileceğini düşünüyorsanız işaretleyin; ilgili kartta ve bölüm sayfasında uyarı gösterilir.">
      <input type="checkbox" className="h-3.5 w-3.5 accent-amber-600" checked={on} onChange={() => toggle(path)} />
      {on ? '⚠ Etkili olabilir (işaretli)' : 'Etkili olabilir'}
    </label>
  )
}
