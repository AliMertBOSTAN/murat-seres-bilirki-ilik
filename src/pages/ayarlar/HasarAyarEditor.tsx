/** Ayarlar › Katsayılar › Araç Hasar Şeması: araç türü başına parça payları ve hasar ağırlıkları. Yalnız paketten farklı değerler saklanır. */
import { useState } from 'react'
import type { Settings } from '@/store/settingsStore'
import { AILE, AILELER, HASAR_TURLERI, MALZEMELER, SIDDET, type AileId, type Malzeme } from '@/modules/arac-hasar/veri'
import { payi, siddeti } from '@/modules/arac-hasar/compute'
import { parseNumberTR } from '@/engine/excel-compat'
import { Field, Select, TextInput } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
function Kutu({ deger, farkli, enCok, aria, onChange }: { deger: number; farkli: boolean; enCok: number; aria: string; onChange: (v: number | null) => void }) {
  const [metin, setMetin] = useState<string | null>(null)
  return <TextInput inputMode="decimal" aria-label={aria} className={`!w-20 !py-0.5 !text-xs ${farkli ? '!bg-altin-100' : ''}`} value={metin ?? String(deger).replace('.', ',')} onChange={setMetin}
    onBlur={() => { if (metin !== null) { const n = parseNumberTR(metin); if (!metin.trim()) onChange(null); else if (n !== undefined && n >= 0 && n <= enCok) onChange(n); setMetin(null) } }} />
}

export function HasarAyarEditor({ settings, update }: { settings: Settings; update: U }) {
  const [aile, setAile] = useState<AileId>('otomobil')
  const a = settings.hasar
  const yaz = (tur: 'pay' | 'siddet', grup: string, id: string, v: number | null, paket: number) => update((s) => {
    const g = { ...(s.hasar[tur]?.[grup] ?? {}) }
    if (v === null || v === paket) delete g[id]; else g[id] = v
    const t = { ...(s.hasar[tur] ?? {}), [grup]: g }
    if (!Object.keys(g).length) delete t[grup]
    const { [tur]: _, ...oteki } = s.hasar
    return { hasar: Object.keys(t).length ? { ...oteki, [tur]: t } : oteki }
  })
  const toplam = AILE[aile].parcalar.reduce((t, p) => t + payi(aile, p, a), 0)
  return (
    <div className="kart p-4 lg:col-span-2" id="arac-hasar-ayar" data-testid="hasar-ayar">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-lacivert">Araç Hasar Şeması — parça payları ve hasar ağırlıkları</h3>
        <button type="button" className="btn-ghost !py-0.5 text-xs" disabled={!Object.keys(a).length} onClick={() => update({ hasar: {} })}>Tümünü varsayılana dön</button>
      </div>
      <p className="mb-3 text-xs text-gri"><b>Bu değerlerin tamamı tahmindir.</b> Araç türü başına parça parça değer oranı veren bir kaynak bulunamadı; gerçek eksper raporlarınıza göre düzeltin. Pay × ağırlık toplanır. Kutuyu boşaltmak varsayılana döndürür, değiştirilen kutu sarı görünür. İstatistikteki oranlar da yayınlanan değerlerle hesaplanır.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <Field label="Araç türü"><Select aria-label="Hasar payları: araç türü" options={AILELER.map((x) => ({ value: x.id, label: x.ad }))} value={aile} onChange={(v) => v && setAile(v as AileId)} placeholder="" /></Field>
          <p className={`my-1 text-xs ${Math.abs(toplam - 100) < 0.05 ? 'text-gri' : 'text-amber-800'}`} data-testid="hasar-ayar-toplam">Payların toplamı: {toplam.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}{Math.abs(toplam - 100) < 0.05 ? '' : ' — 100 değil; hesapta toplama göre oranlanır.'}</p>
          <div className="tablo-kap max-h-96 overflow-y-auto"><table className="w-full text-xs"><thead className="text-left text-gri"><tr><th>Parça</th><th>Pay (%)</th></tr></thead><tbody>
            {AILE[aile].parcalar.map((p) => <tr key={`${aile}-${p.id}`} className="border-t border-krem-200"><td className="py-1 pr-2">{p.ad}</td><td><Kutu aria={`Pay: ${p.ad}`} enCok={100} deger={payi(aile, p, a)} farkli={a.pay?.[aile]?.[p.id] !== undefined} onChange={(v) => yaz('pay', aile, p.id, v, p.pay)} /></td></tr>)}
          </tbody></table></div>
        </div>
        <div className="tablo-kap"><div className="etiket mb-1">Hasar ağırlığı (0–1)</div><table className="text-xs"><thead className="text-left text-gri"><tr><th className="pr-2">Hasar türü</th>{Object.entries(MALZEMELER).map(([m, ad]) => <th key={m} className="pr-1 align-bottom">{ad}</th>)}</tr></thead><tbody>
          {HASAR_TURLERI.map((t) => <tr key={t.id} className="border-t border-krem-200"><td className="py-1 pr-2">{t.ad}</td>{(Object.keys(MALZEMELER) as Malzeme[]).map((m) => <td key={m} className="pr-1">{SIDDET[m][t.id] === undefined ? <span className="text-gri">—</span> : <Kutu aria={`Ağırlık: ${t.ad}, ${MALZEMELER[m]}`} enCok={1} deger={siddeti(m, t.id, a)!} farkli={a.siddet?.[m]?.[t.id] !== undefined} onChange={(v) => yaz('siddet', m, t.id, v, SIDDET[m][t.id]!)} />}</td>)}</tr>)}
        </tbody></table></div>
      </div>
    </div>
  )
}
