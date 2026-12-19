/**
 * 9. İlgili mühendislik alanı: kartın konusunu inceleyecek uzmanlık alanları (birden çok seçilebilir). Alanlar ve kapsamları
 * "uzmanlik-alani" listesinden gelir ("Ad: kapsam"; Ayarlar › Listeler). Kayıtta yalnız ad durur; seçilenler rapora girer.
 */
import { useState } from 'react'
import { listItems } from '@/content'
import { useSettingsStore } from '@/store/settingsStore'
import { ListeBaglantisi } from './ListeBaglantisi'
import { cn } from '@/ui/cn'

const coz = (s: string) => { const i = s.indexOf(':'); return i < 0 ? { ad: s.trim(), kapsam: '' } : { ad: s.slice(0, i).trim(), kapsam: s.slice(i + 1).trim() } }

export function UzmanlikSecici({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const alanlar = listItems('uzmanlik-alani', useSettingsStore((s) => s.settings.listOverrides)).map(coz)
  const [yeni, setYeni] = useState('')
  const toggle = (ad: string) => onChange(value.includes(ad) ? value.filter((x) => x !== ad) : [...value, ad])
  const ekle = () => { const t = yeni.replace(/\s+/g, ' ').trim(); if (t && !value.includes(t)) onChange([...value, t]); setYeni('') }
  const hepsi = [...alanlar, ...value.filter((v) => !alanlar.some((a) => a.ad === v)).map((ad) => ({ ad, kapsam: '' }))]
  const secili = hepsi.filter((a) => a.kapsam && value.includes(a.ad))
  return (
    <div className="rounded-lg border border-krem-200 bg-white p-3" data-testid="uzmanlik-alani">
      <span className="etiket">9. İlgili mühendislik alanı <span className="font-normal normal-case tracking-normal text-gri">(bu konuyu inceleyecek uzmanlık; birden çok seçilebilir)</span><ListeBaglantisi liste="uzmanlik-alani" /></span>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {hepsi.map((a) => {
          const on = value.includes(a.ad)
          return <button key={a.ad} type="button" aria-pressed={on} title={a.kapsam || undefined} onClick={() => toggle(a.ad)} className={cn('rounded-full border px-2.5 py-1 text-left text-[11px] font-medium transition-colors max-sm:min-h-11 max-sm:px-3.5 max-sm:text-xs', on ? 'border-lacivert bg-lacivert text-white' : 'border-krem-200 bg-white text-lacivert hover:border-camgobegi')}>{a.ad}</button>
        })}
      </div>
      {secili.length > 0 && <dl className="mt-2 space-y-1 text-xs leading-relaxed">{secili.map((a) => <div key={a.ad} className="rounded bg-krem/60 px-2 py-1"><dt className="font-semibold text-lacivert">{a.ad}</dt><dd>{a.kapsam}</dd></div>)}</dl>}
      <details className="mt-2 text-xs"><summary className="cursor-pointer text-[11px] text-camgobegi">Alanlar neleri kapsar?</summary>
        <dl className="mt-1">{alanlar.map((a) => <div key={a.ad} className="border-t border-krem-200 py-1"><dt className="font-semibold text-lacivert">{a.ad}</dt><dd className="text-gri">{a.kapsam}</dd></div>)}</dl>
      </details>
      <div className="mt-1.5 flex gap-1.5">
        <input className="input !py-1 !text-xs" aria-label="Başka alan" placeholder="Listede olmayan alan…" value={yeni} onChange={(e) => setYeni(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ekle() } }} />
        <button type="button" className="btn-outline shrink-0 whitespace-nowrap !px-2.5 !py-1 text-xs" disabled={!yeni.trim()} onClick={ekle}>+ Ekle</button>
      </div>
    </div>
  )
}
