/**
 * Aramalı seçim kutusu (combobox): yazdıkça liste süzülür — Türkçe harf / aksan duyarsız ("istanbul" → İstanbul).
 *  - `serbest` yoksa yalnız listedeki değer kaydedilir (il, ilçe); listede olmayan yazı odaktan çıkınca geri alınır
 *  - `serbest` ise her yazı kaydedilir, liste öneri olarak çıkar (mahalle / köy: listede olmayan yer de yazılabilir)
 * Klavye: ↓ / ↑ gezin, Enter seç, Esc kapat. Dokunmatik ekranda listeden dokunarak seçilir.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { aramaFiltrele, secenekEslestir } from '@/engine/adres'
import { cn } from './cn'

export function AramaliSecim({ options, value, onChange, serbest = false, placeholder, disabled, className, 'aria-label': ariaLabel, sinir = 60 }: {
  options: readonly string[]; value: string | null | undefined; onChange: (v: string) => void; serbest?: boolean; placeholder?: string; disabled?: boolean; className?: string; 'aria-label'?: string; sinir?: number
}) {
  const id = useId()
  const [metin, setMetin] = useState(value ?? '')
  const [acik, setAcik] = useState(false)
  const [vurgu, setVurgu] = useState(0)
  const odak = useRef(false)
  /** Kullanıcı listede ok tuşuyla ya da fareyle gezindi mi; gezinmediyse Enter tam yazılan seçeneği alır (yazı değere eşitlenince liste yeniden tümüyle açılır) */
  const gezindi = useRef(false)
  const liste = useRef<HTMLUListElement>(null)
  useEffect(() => { if (!odak.current) setMetin(value ?? '') }, [value])
  const sorgu = metin === (value ?? '') ? '' : metin
  const suzulmus = useMemo(() => aramaFiltrele(options, sorgu, sinir), [options, sorgu, sinir])
  const gecersiz = !serbest && metin.trim() !== '' && !secenekEslestir(options, metin)

  const sec = (v: string) => { setMetin(v); onChange(v); setAcik(false) }
  const yaz = (t: string) => {
    setMetin(t); setAcik(true); setVurgu(0); gezindi.current = false
    if (serbest) { onChange(t); return }
    if (t.trim() === '') { onChange(''); return }
    const m = secenekEslestir(options, t)
    if (m && m !== value) onChange(m)
  }
  useEffect(() => { liste.current?.children[vurgu]?.scrollIntoView?.({ block: 'nearest' }) }, [vurgu])

  return (
    <div className="relative">
      <input
        className={cn('input', gecersiz && '!border-red-400', className)} role="combobox" aria-expanded={acik && suzulmus.length > 0} aria-controls={`${id}-l`} aria-autocomplete="list" aria-invalid={gecersiz || undefined}
        aria-activedescendant={acik && suzulmus[vurgu] ? `${id}-${vurgu}` : undefined} aria-label={ariaLabel} autoComplete="off" spellCheck={false}
        value={metin} placeholder={placeholder} disabled={disabled}
        onFocus={() => { odak.current = true }}
        onClick={() => setAcik((v) => !v)}
        onBlur={() => {
          odak.current = false; setAcik(false)
          if (!serbest) { const m = secenekEslestir(options, metin); setMetin(m ?? (metin.trim() === '' ? '' : value ?? '')); if (m && m !== value) onChange(m) }
        }}
        onChange={(e) => yaz(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); gezindi.current = true; setAcik(true); setVurgu((v) => Math.min(v + 1, suzulmus.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); gezindi.current = true; setVurgu((v) => Math.max(v - 1, 0)) }
          else if (e.key === 'Enter' && acik && suzulmus[vurgu]) { e.preventDefault(); sec((!gezindi.current && metin.trim() && secenekEslestir(options, metin)) || suzulmus[vurgu]) }
          else if (e.key === 'Escape') setAcik(false)
        }}
      />
      {acik && suzulmus.length > 0 && !disabled && (
        <ul ref={liste} id={`${id}-l`} role="listbox" aria-label={ariaLabel} className="absolute z-[1100] mt-1 max-h-60 w-full overflow-auto overscroll-contain rounded-md border border-krem-200 bg-white py-1 text-sm shadow-lg max-sm:max-h-[45vh] max-sm:text-base">
          {suzulmus.map((o, i) => (
            <li key={o} id={`${id}-${i}`} role="option" aria-selected={i === vurgu} className={cn('cursor-pointer px-2 py-1.5 max-sm:flex max-sm:min-h-11 max-sm:items-center', i === vurgu ? 'bg-camgobegi-100 text-lacivert' : 'hover:bg-krem')}
              onMouseDown={(e) => { e.preventDefault(); sec(o) }} onClick={(e) => e.preventDefault()} onMouseEnter={() => setVurgu(i)}>{o}</li>
          ))}
          {options.length > suzulmus.length && !sorgu && <li className="px-2 py-1 text-[11px] text-gri" aria-hidden>… yazarak arayın ({options.length} kayıt)</li>}
        </ul>
      )}
      {gecersiz && <span className="mt-0.5 block text-[11px] text-red-700">Listede yok — listeden seçin.</span>}
    </div>
  )
}
