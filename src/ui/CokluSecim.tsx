/** Kutucuklu çoklu seçim + elle ekleme. Liste öğeleri (kod — metin) işaretlenir; listede olmayan tespit elle eklenir.
 *  Değer: seçili metinlerin dizisi (liste öğesi için `metin`, elle eklenen için yazılan metin). */
import { useState, type ReactNode } from 'react'
import { cn } from '@/ui/cn'

export interface KodluOge { kod: string; metin: string; ek?: string }

export function CokluSecim({ label, items, value, onChange, source, placeholder = 'Elle ekle…', emptyText = 'Bu blokta liste yok; elle ekleyin.', cols = 2, manualTag = 'elle', unitLabel = 'seçili', ekleAlani, kalem }:
  { label?: string; items: KodluOge[]; value: string[]; onChange: (v: string[]) => void; source?: string; placeholder?: string; emptyText?: string; cols?: 1 | 2; manualTag?: string; unitLabel?: string; /** Elle ekleme kutusunun yerine */ ekleAlani?: ReactNode; /** Etiketin yanındaki düzenleme bağlantısı (yönetici) */ kalem?: ReactNode }) {
  const [yeni, setYeni] = useState('')
  const listed = items.filter((i) => i.metin)
  const isListed = (v: string) => listed.some((i) => i.metin === v || (!!i.kod && i.kod === v))
  const custom = value.filter((v) => !isListed(v))
  // Kayıtta öğe metniyle ya da koduyla durabilir (ör. delil kodları kod olarak yazılır): kaldırırken ikisi de silinir
  const ayni = (v: string, i: KodluOge) => v === i.metin || (!!i.kod && v === i.kod)
  const toggleOge = (i: KodluOge, on: boolean) => { const kalan = value.filter((v) => !ayni(v, i)); onChange(on ? [...kalan, i.metin] : kalan) }
  const toggle = (metin: string, on: boolean) => onChange(on ? [...value.filter((v) => v !== metin), metin] : value.filter((v) => v !== metin))
  const add = () => { const t = yeni.replace(/\s+/g, ' ').trim(); if (!t) return; if (!value.includes(t)) onChange([...value, t]); setYeni('') }
  return (
    <div className="mb-2 last:mb-0">
      {(label || source) && <div className="flex items-center justify-between">{label && <span className="flex items-center"><span className="etiket">{label}</span>{kalem}</span>}{source && <span className="font-mono text-[10px] text-gri">{source}</span>}</div>}
      {listed.length > 0 ? (
        // Uzun listeler (ör. sınıfa göre tedbirler) kartı uzatmasın: kendi içinde kayar
        <div className={cn('mt-1 grid gap-0.5', cols === 2 && 'sm:grid-cols-2', listed.length > 12 && 'scroll-thin max-h-72 overflow-y-auto')}>
          {listed.map((i) => {
            const on = value.some((v) => ayni(v, i))
            return (
              <label key={`${i.kod}|${i.metin}`} className={cn('flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-xs leading-snug hover:bg-krem/70', on && 'bg-camgobegi-100 text-lacivert')}>
                <input type="checkbox" className="mt-0.5 shrink-0 accent-lacivert" checked={on} onChange={(ev) => toggleOge(i, ev.target.checked)} />
                <span>{i.kod && <span className="mr-1 font-mono text-[10px] text-gri">{i.kod}</span>}{i.metin}{i.ek && <span className="ml-1 text-[10px] text-gri">· {i.ek}</span>}</span>
              </label>
            )
          })}
        </div>
      ) : <p className="text-[11px] text-gri">{emptyText}</p>}
      {custom.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {custom.map((v) => <li key={v} className="flex items-start gap-2 rounded-md bg-altin-100/70 px-2 py-1 text-xs text-bronz"><span className="font-mono text-[10px]">{manualTag}</span><span className="flex-1">{v}</span><button type="button" className="text-gri hover:text-d-etken" title="Kaldır" onClick={() => toggle(v, false)}>×</button></li>)}
        </ul>
      )}
      {ekleAlani ?? <div className="mt-1.5 flex gap-1.5">
        <input className="input !py-1 !text-xs" placeholder={placeholder} value={yeni} onChange={(ev) => setYeni(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); add() } }} />
        <button type="button" className="btn-outline !px-2.5 !py-1 text-xs" disabled={!yeni.trim()} onClick={add}>+ Ekle</button>
      </div>}
      {value.length > 0 && <p className="mt-1 text-[10px] text-gri">{value.length} {unitLabel}</p>}
    </div>
  )
}
