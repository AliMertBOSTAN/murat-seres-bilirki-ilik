import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { cn } from './cn'
import { useSettingsStore } from '@/store/settingsStore'

/**
 * Açıklama balonu: başlığın yanında ⓘ; fareyle üzerine gelince (ya da dokunup odaklanınca) o maddenin ne olduğunu,
 * neyi incelediğini anlatan metin açılır. Ekran okuyucu için aria-describedby ile bağlıdır.
 */
export function Bilgi({ children, className }: { children: ReactNode; className?: string }) {
  const id = useId()
  if (!children) return null
  return (
    <span className={cn('group/bilgi relative inline-flex align-middle hover:z-[100] focus-within:z-[100]', className)}>
      <span tabIndex={0} role="button" aria-label="Açıklama" aria-describedby={id} onClick={(e) => e.preventDefault()}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-camgobegi/60 text-[10px] font-bold leading-none text-camgobegi hover:bg-camgobegi hover:text-white focus:bg-camgobegi focus:text-white focus:outline-none max-sm:h-6 max-sm:w-6 max-sm:text-xs">i</span>
      <span id={id} role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-[100] mb-1.5 w-72 max-w-[80vw] -translate-x-1/2 rounded-lg border border-krem-200 bg-white p-2.5 text-left text-[11.5px] font-normal normal-case leading-snug tracking-normal text-murekkep opacity-0 shadow-kart transition-opacity group-hover/bilgi:visible group-hover/bilgi:opacity-100 group-focus-within/bilgi:visible group-focus-within/bilgi:opacity-100">
        {children}
      </span>
    </span>
  )
}

export function Field({ label, hint, children, className, source, bilgi, liste }: { /** yöneticiye: seçeneklerin düzenlendiği liste */ liste?: string | null; label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; source?: string; bilgi?: ReactNode }) {
  const showRefs = useSettingsStore((s) => s.settings.showExcelRefs)
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 flex items-baseline justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-lacivert">{label}{bilgi && <Bilgi>{bilgi}</Bilgi>}{liste && <ListeBaglantisi liste={liste} />}</span>
        {source && showRefs && <span className="font-mono text-[10px] text-gri" title="Kaynak">{source}</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-gri">{hint}</span>}
    </label>
  )
}

export function Select({ options, value, onChange, placeholder = '— seçin —', className, ...rest }: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> & { options: (string | number | { value: string; label: string })[]; value: string | number | null | undefined; onChange: (v: string) => void; placeholder?: string }) {
  const vals = options.map((o) => (typeof o === 'object' ? o.value : String(o)))
  const cur = value === null || value === undefined ? '' : String(value)
  const missing = cur && !vals.includes(cur)
  return (
    <select className={cn('input', className)} value={cur} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">{placeholder}</option>
      {missing && <option value={cur}>{cur} (listede yok)</option>}
      {options.map((o) => { const v = typeof o === 'object' ? o.value : String(o); const l = typeof o === 'object' ? o.label : String(o); return <option key={v} value={v}>{l}</option> })}
    </select>
  )
}

export function TextInput({ value, onChange, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { value: string | number | null | undefined; onChange: (v: string) => void }) {
  return <input className={cn('input', className)} value={value === null || value === undefined ? '' : String(value)} onChange={(e) => onChange(e.target.value)} {...rest} />
}

export function TextArea({ value, onChange, className, ...rest }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> & { value: string | null | undefined; onChange: (v: string) => void }) {
  return <textarea className={cn('input min-h-[72px] leading-relaxed', className)} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
}

/** Serbest metin + öneri listesi (datalist). */
export function ComboInput({ options, value, onChange, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'list'> & { options: string[]; value: string | number | null | undefined; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <>
      <input className={cn('input', className)} list={id} value={value === null || value === undefined ? '' : String(value)} onChange={(e) => onChange(e.target.value)} {...rest} />
      <datalist id={id}>{options.map((o) => <option key={o} value={o} />)}</datalist>
    </>
  )
}

export function Segmented<T extends string>({ options, value, onChange, labels, className, size = 'sm' }: { options: T[]; value: T | '' | null | undefined; onChange: (v: T | '') => void; labels?: Partial<Record<T, string>>; className?: string; size?: 'sm' | 'xs' }) {
  return (
    <div className={cn('seg', className)} role="group">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} className={size === 'xs' ? '!px-2 !py-0.5 !text-[11px]' : ''} onClick={() => onChange(value === o ? '' : o)}>{labels?.[o] ?? o}</button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    // Etiketin tamamı tıklanabilir (yalnız küçük düğme değil); klavye: Boşluk / Enter
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-sm:min-h-11" onClick={(e) => { e.preventDefault(); onChange(!checked) }}>
      <span role="switch" aria-checked={checked} tabIndex={0} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onChange(!checked) } }}
        className={cn('relative h-5 w-9 rounded-full transition-colors', checked ? 'bg-camgobegi' : 'bg-krem-200')}>
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-4.5' : 'translate-x-0.5')} />
      </span>
      {label}
    </label>
  )
}

export function Badge({ children, tone = 'gri', className, title }: { children: ReactNode; tone?: 'gri' | 'altin' | 'cam' | 'kirmizi' | 'yesil' | 'lacivert'; className?: string; title?: string }) {
  const tones = { gri: 'bg-krem-200 text-gri', altin: 'bg-altin-100 text-bronz', cam: 'bg-camgobegi-100 text-lacivert', kirmizi: 'bg-red-50 text-red-700', yesil: 'bg-green-50 text-green-700', lacivert: 'bg-lacivert text-white' }
  return <span title={title} className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium', tones[tone], className)}>{children}</span>
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    // Telefonda sekmeler alt alta yığılmaz: tek satır, yatay kaydırılır (seçilen sekme görünür alana kayar); sm ve üstü sarmalanır
    <div className="scroll-thin flex gap-1 overflow-x-auto overscroll-x-contain border-b border-krem-200 sm:flex-wrap sm:overflow-visible" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={(e) => { onChange(t.id); e.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }) }}
          className={cn('shrink-0 whitespace-nowrap border-b-2 sm:-mb-px px-3 py-2 text-sm font-medium transition-colors sm:shrink sm:whitespace-normal', value === t.id ? 'border-camgobegi text-lacivert' : 'border-transparent text-gri hover:text-lacivert')}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-krem px-1.5 text-[10px] text-gri">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Drawer({ open, onClose, title, children, width = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; width?: 'md' | 'lg' }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-lacivert/30 backdrop-blur-[1px]" onClick={onClose} />
      <aside className={cn('relative flex h-full flex-col bg-kagit shadow-2xl', width === 'lg' ? 'w-full max-w-3xl' : 'w-full max-w-xl')}>
        <header className="flex items-center justify-between border-b border-krem-200 px-5 py-3">
          <h3 className="text-lg font-semibold text-lacivert">{title}</h3>
          <button className="btn-ghost" onClick={onClose} aria-label="Kapat">✕</button>
        </header>
        <div className="scroll-thin flex-1 overflow-y-auto p-5">{children}</div>
      </aside>
    </div>
  )
}

/** Ortada açılan pencere: Esc, ✕ ya da dışına tıklama kapatır; kapanınca odak açan düğmeye döner. */
export function Modal({ onClose, title, children, genis = false }: { onClose: () => void; title: string; children: ReactNode; genis?: boolean }) {
  const panel = useRef<HTMLDivElement>(null)
  const kapat = useRef(onClose)
  kapat.current = onClose
  useEffect(() => {
    const onceki = document.activeElement as HTMLElement | null
    panel.current?.focus()
    // Üstte başka bir pencere (fotoğraf önizleme) açıksa Esc yalnız onu kapatır
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape' && !panel.current?.querySelector('[role="dialog"]')) kapat.current() }
    window.addEventListener('keydown', tus, true)
    return () => { window.removeEventListener('keydown', tus, true); onceki?.focus({ preventScroll: true }) }
  }, [])
  return createPortal(
    // Pencerenin dışına bırakılan dosyayı tarayıcı açmasın
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" onDragOver={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}>
      <div className="absolute inset-0 bg-lacivert/40" onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={cn('relative flex max-h-full w-full flex-col rounded-xl bg-kagit shadow-2xl outline-none', genis ? 'max-w-5xl' : 'max-w-xl')}>
        <header className="flex items-center justify-between gap-3 border-b border-krem-200 px-5 py-3">
          <h3 className="min-w-0 text-lg font-semibold text-lacivert">{title}</h3>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Kapat">✕</button>
        </header>
        <div className="scroll-thin overflow-y-auto p-5">{children}</div>
      </div>
    </div>, document.body)
}

export function PageHeader({ title, subtitle, sheet, actions, next }: { title: ReactNode; subtitle?: ReactNode; sheet?: string; actions?: ReactNode; next?: { to: string; label: string } }) {
  const showRefs = useSettingsStore((s) => s.settings.showExcelRefs)
  return (
    <header className="no-print mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {sheet && showRefs && <div className="etiket">Excel sayfası: {sheet}</div>}
        <h1 className="text-2xl font-semibold leading-tight text-lacivert sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-gri">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}{next && <a href={next.to} className="btn-outline">{next.label} →</a>}</div>
    </header>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="kart p-8 text-center text-sm text-gri">{children}</div>
}
