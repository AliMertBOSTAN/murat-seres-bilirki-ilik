/**
 * Önizlemede yerinde yazma: rapordaki yazıya tıklanınca o yazının kendisi düzenlenir (kutu / pencere açılmaz), dışarı
 * tıklanınca kaydedilir, Esc vazgeçer. Yer ve saklama: lib/onizlemeDuzeni.
 *
 * Her yazı, tek metin çocuğu olan bir öğedir (`data-yer`). Düzenleme süresince öğe geçici olarak contenteditable yapılır;
 * bitince özgün metin geri konur ve yeni metni React yazar — böylece React'in DOM'u ile elle değişen DOM çakışmaz.
 */
import { createContext, useContext, useEffect, useRef } from 'react'
import type { Duzeltme, EkYazi } from '@/lib/onizlemeDuzeni'
import { gorunen, temizYazi } from '@/lib/onizlemeDuzeni'
import { cn } from '@/ui/cn'

/** acik: tıklanınca düzenlenir; duzeltmeler: bu rapora özel değiştirilmiş yazılar */
export const DuzenBaglami = createContext<{ acik: boolean; duzeltmeler: Record<string, Duzeltme> }>({ acik: false, duzeltmeler: {} })

/** Düzenlenebilir yazı. `bos`: metin yokken yalnız ekranda görünen ipucu. `satirli`: satır sonları zaten korunuyor. */
export function Yazi({ yer, metin, bos, satirli, className }: { yer: string; metin: string; bos?: string; satirli?: boolean; className?: string }) {
  const { duzeltmeler } = useContext(DuzenBaglami)
  const degisti = yer in duzeltmeler
  return <span data-yer={yer} data-bos={bos} data-satirli={satirli || degisti ? '' : undefined} data-degisti={degisti ? '' : undefined} className={cn((satirli || degisti) && 'whitespace-pre-wrap', className)}>{metin}</span>
}

/** İki yazı arasında beliren "+": yer kaplamaz, çıktıda yoktur */
export function YaziEkle({ yer }: { yer: string }) {
  const { acik } = useContext(DuzenBaglami)
  if (!acik) return null
  return <div className="yazi-ekle print:hidden"><button type="button" tabIndex={-1} data-ek-yer={yer} aria-label="Buraya yazı ekle" title="Buraya yazı ekle">+</button></div>
}
export function EkYazilar({ liste }: { liste: EkYazi[] | undefined }) {
  return <>{(liste ?? []).map((e) => <p key={e.id} className="pb-2 text-justify text-[12px] leading-relaxed"><Yazi yer={`ek|${e.id}`} metin={e.metin} bos="Yazın…" satirli /></p>)}</>
}

function imleciKoy(x: number, y: number, el: HTMLElement) {
  const d = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null; caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
  let r = d.caretRangeFromPoint?.(x, y) ?? null
  if (!r) { const p = d.caretPositionFromPoint?.(x, y); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset) } }
  if (!r || !el.contains(r.startContainer)) { r = document.createRange(); r.selectNodeContents(el); r.collapse(false) }
  r.collapse(true)
  const s = getSelection(); s?.removeAllRanges(); s?.addRange(r)
}

/** Belge kabına bağlanan tek tıklama dinleyicisi. `kaydet(yer, önceki, yeni)`, `ekle(yer)` → eklenen yazının yeri. */
export function useYerindeYaz({ acik, kaydet, ekle }: { acik: boolean; kaydet: (yer: string, onceki: string, yeni: string) => void; ekle: (yer: string) => string }) {
  const bekleyen = useRef<string | null>(null)
  const islev = useRef({ kaydet, ekle })
  useEffect(() => { islev.current = { kaydet, ekle } })

  const basla = (el: HTMLElement, x?: number, y?: number) => {
    if (el.isContentEditable) return
    const ham = el.textContent ?? ''
    const satirli = el.dataset.satirli !== undefined
    const onceki = satirli ? temizYazi(ham) : gorunen(ham)
    if (onceki !== ham) el.textContent = onceki
    el.contentEditable = 'plaintext-only'
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true'
    el.focus()
    if (x !== undefined && y !== undefined) imleciKoy(x, y, el)
    let vazgec = false
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape') { vazgec = true; el.blur() } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); el.blur() } }
    // Yapıştırılan biçim (Word, web) alınmaz, yalnız yazı
    const yapistir = (e: ClipboardEvent) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? '') }
    const bitir = () => {
      el.removeEventListener('keydown', tus); el.removeEventListener('paste', yapistir)
      const yeni = temizYazi(el.innerText)
      el.removeAttribute('contenteditable')
      el.textContent = ham
      if (vazgec ? !onceki && el.dataset.yer!.startsWith('ek|') : yeni !== onceki || (!yeni && el.dataset.yer!.startsWith('ek|'))) islev.current.kaydet(el.dataset.yer!, onceki, vazgec ? '' : yeni)
    }
    el.addEventListener('keydown', tus); el.addEventListener('paste', yapistir); el.addEventListener('blur', bitir, { once: true })
  }
  // Yeni eklenen boş yazı çizilince imleç doğrudan içine konur
  useEffect(() => {
    if (!bekleyen.current) return
    const el = document.querySelector<HTMLElement>(`.belge [data-yer="${CSS.escape(bekleyen.current)}"]`)
    if (el) { bekleyen.current = null; basla(el) }
  })
  return (e: React.MouseEvent) => {
    if (!acik) return
    const t = e.target as HTMLElement
    const art = t.closest<HTMLElement>('[data-ek-yer]')
    if (art) { bekleyen.current = islev.current.ekle(art.dataset.ekYer!); return }
    const el = t.closest<HTMLElement>('[data-yer]')
    if (el && (getSelection()?.isCollapsed ?? true)) basla(el, e.clientX, e.clientY)
  }
}
