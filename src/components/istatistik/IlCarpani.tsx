/** Sistem İstatistiği › il çarpanı: seçilen (ya da açık kazanın) ilin çarpanı ve 81 ilin sıralaması. Hesap: lib/ilCarpani */
import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/ui/cn'
import { loadIlTehlikesi } from '@/data/reference'
import { ilCarpanlari, ilinCarpani, type IlTehlikesi } from '@/lib/ilCarpani'

const f = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function IlCarpani({ il }: { il?: string }) {
  const [veri, setVeri] = useState<IlTehlikesi[]>([])
  useEffect(() => { void loadIlTehlikesi().then(setVeri) }, [])
  const l = useMemo(() => ilCarpanlari(veri), [veri]), s = ilinCarpani(l, il)
  if (!l.length) return null
  return (
    <div className="mt-4 rounded-lg border border-krem-200 p-3" data-testid="il-carpani">
      <h4 className="text-sm font-semibold text-lacivert">İl çarpanı (2025)</h4>
      {s ? <div className="mt-2 flex flex-wrap gap-2 text-sm">
        {[['Ölüm çarpanı', f(s.olum)], ['Yaralanma çarpanı', f(s.yaralanma)], ['Sıra (81 il)', `${s.sira}.`]].map(([ad, d]) => (
          <div key={ad} className="rounded-lg bg-krem px-3 py-2"><div className="etiket">{s.il} · {ad}</div><div className="font-mono text-base font-semibold text-lacivert">{d}</div></div>
        ))}
      </div> : <p className="mt-1 text-sm text-gri">İlin çarpanını görmek için yukarıdan il seçin ya da listeyi açın.</p>}
      <p className="mt-2 text-[11px] text-gri">Tehlike değeri = kaza sayısı × ölü (ya da yaralı) ÷ araç sayısı. Çarpan, bu değerin 81 il ortalamasına oranıdır; 1,00 ortalamadır. İlin toplam kaza yükünü gösterir, tek bir aracın riskini değil; bu yüzden büyük iller yüksek çıkar. Rapora ve kusur oranına girmez.</p>
      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">81 ilin çarpanları</summary>
        <div className="mt-2 max-h-80 overflow-auto" tabIndex={0} role="region" aria-label="81 ilin çarpanları">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-white text-gri"><tr>{['Sıra', 'İl', 'Ölüm çarpanı', 'Yaralanma çarpanı'].map((x) => <th key={x} className="py-1 pr-2">{x}</th>)}</tr></thead>
            <tbody>{l.map((x) => <tr key={x.il} aria-current={x === s ? 'true' : undefined} className={cn('border-t border-krem-200', x === s && 'bg-krem font-semibold')}><td className="py-1 pr-2">{x.sira}</td><td className="pr-2">{x.il}</td><td className="pr-2 font-mono">{f(x.olum)}</td><td className="font-mono">{f(x.yaralanma)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
