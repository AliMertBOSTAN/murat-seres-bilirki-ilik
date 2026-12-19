/**
 * Ayarlar › Katsayılar › Kazadan Kaçınma — sürücü normatif kural maddelerinin kaçınma senaryolarına eşlemesi.
 * Değişen maddeler `settings.kacinmaEslesme`'ye yazılır; diğerleri madde metninden otomatik (normatifBag.ts).
 */
import { useMemo, useState } from 'react'
import type { Settings } from '@/store/settingsStore'
import { CONSTANTS } from '@/content'
import { eslesmeTablosu } from '@/modules/kacinma-mutalaa/normatifBag'
import { Select } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const SENARYOLAR = (CONSTANTS as { kacinma: { senaryolar: string[] } }).kacinma.senaryolar

export function KacinmaEslesmeEditor({ settings, update }: { settings: Settings; update: U }) {
  const tablo = useMemo(() => eslesmeTablosu(settings), [settings])
  const [listeId, setListeId] = useState(tablo[0]?.liste.id ?? '')
  const secili = tablo.find((t) => t.liste.id === listeId) ?? tablo[0]
  const degisen = Object.keys(settings.kacinmaEslesme ?? {}).length
  const yaz = (anahtar: string, varsayilan: number[], yeni: number[]) => update((s) => {
    const o = { ...(s.kacinmaEslesme ?? {}) }
    const sirali = [...yeni].sort()
    if (JSON.stringify(sirali) === JSON.stringify(varsayilan)) delete o[anahtar]; else o[anahtar] = sirali
    return { kacinmaEslesme: o }
  })
  return (
    <div className="kart p-4 lg:col-span-2" id="kacinma-eslesme" data-testid="kacinma-eslesme">
      <h3 className="mb-1 font-semibold text-lacivert">Kazadan Kaçınma — normatif kural eşlemesi</h3>
      <p className="mb-2 text-xs text-gri">Sürücünün ihlal ettiği normatif kural maddesinin puanı, eşlendiği kaçınma senaryolarına eşit bölünür; senaryonun payına göre Kazadan Kaçınma sayfasında senaryo puanı önerilir (bilirkişi uygular). İlk eşleme madde metninden otomatik gelir; değiştirilen maddeler sarı görünür. Hiçbir senaryo seçilmeyen madde yalnız temel kusur puanında kalır.</p>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Select options={tablo.map((t) => ({ value: t.liste.id, label: t.liste.ad }))} value={secili?.liste.id ?? ''} onChange={setListeId} className="!w-96 max-w-full !py-1 !text-xs" />
        {degisen > 0 && <><span className="text-xs text-gri">{degisen} madde değiştirildi</span><button className="btn-ghost !py-0.5 text-xs" onClick={() => { if (confirm('Tüm eşlemeler otomatik eşlemeye dönsün mü?')) update({ kacinmaEslesme: {} }) }}>Otomatiğe dön</button></>}
      </div>
      {secili && (
        <div className="tablo-kap scroll-thin max-h-[60vh] overflow-y-auto"><table className="w-full text-xs">
          <thead className="sticky top-0 bg-white text-left text-gri"><tr><th className="py-1 pr-2">Madde</th>{SENARYOLAR.map((s, k) => <th key={k} className="px-1 text-center font-normal" title={s}>{k + 1}. {s.replace(/\s*-\s*Fren yolu kontrol ederek/i, ' / fren').replace(/ hareket etmesi/i, '').slice(0, 16)}</th>)}</tr></thead>
          <tbody>{secili.maddeler.map(({ m, anahtar, varsayilan, eslesme, degisti }) => (
            <tr key={anahtar} className={`border-t border-krem-200 align-top ${degisti ? 'bg-altin-100' : ''}`}>
              <td className="py-1 pr-2">{m.metin.length > 140 ? `${m.metin.slice(0, 139)}…` : m.metin}</td>
              {SENARYOLAR.map((_, k) => <td key={k} className="px-1 text-center"><input type="checkbox" aria-label={`${k + 1}. senaryo`} checked={eslesme.includes(k)} onChange={(e) => yaz(anahtar, varsayilan, e.target.checked ? [...eslesme, k] : eslesme.filter((x) => x !== k))} /></td>)}
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  )
}
