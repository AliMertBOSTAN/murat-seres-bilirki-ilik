/**
 * Önizlemede yerinde yazma: rapordaki yazıya tıklanınca o yazının kendisi düzenlenir (kutu / pencere açılmaz), dışarı
 * tıklanınca kaydedilir, Esc vazgeçer. Yer ve saklama: lib/onizlemeDuzeni.
 *
 * Düzenleme süresince öğenin (`data-yer`) içeriğinin kopyası contenteditable olur; bitince özgün düğümler geri konur ve yeni metni
 * React yazar — böylece React'in DOM'u ile elle değişen DOM çakışmaz. Biçim çubuğu: BicimCubugu.
 */
import { createContext, useContext, useEffect, useRef } from 'react'
import type { Duzeltme, EkYazi } from '@/lib/onizlemeDuzeni'
import { gorunen, temizYazi } from '@/lib/onizlemeDuzeni'
import { bicimli, cssBicimi, kes, parcala, RENKLER, sadelestir, YAZI_TIPLERI, type Parca } from '@/lib/yaziBicimi'
import { cn } from '@/ui/cn'
import { aktifYazi } from './BicimCubugu'

const bicimliMi = (s: string) => s.includes('\uE000')

/** acik: tıklanınca düzenlenir; duzeltmeler: bu rapora özel değiştirilmiş yazılar; suret: sunucudaki dondurulmuş kopya gösteriliyor */
export const DuzenBaglami = createContext<{ acik: boolean; duzeltmeler: Record<string, Duzeltme>; suret?: boolean }>({ acik: false, duzeltmeler: {} })

/** Düzenlenebilir yazı. `bos`: metin yokken yalnız ekranda görünen ipucu. `satirli`: satır sonları zaten korunuyor. */
export function Yazi({ yer, metin, bos, satirli, className }: { yer: string; metin: string; bos?: string; satirli?: boolean; className?: string }) {
  const { duzeltmeler } = useContext(DuzenBaglami)
  const degisti = yer in duzeltmeler
  return <span data-yer={yer} data-bos={bos} data-satirli={satirli || degisti ? '' : undefined} data-degisti={degisti ? '' : undefined} className={cn((satirli || degisti) && 'whitespace-pre-wrap', className)}>{bicimliMi(metin) ? parcala(metin).map((x, i) => <span key={i} style={cssBicimi(x)}>{x.metin}</span>) : metin}</span>
}
/** Düzenlenmeyen yerde biçimli metin (ör. sonuç tablosundaki mütalaa) */
export const Bicimli = ({ metin }: { metin: string }) => (bicimliMi(metin) ? <>{parcala(metin).map((x, i) => <span key={i} style={cssBicimi(x)}>{x.metin}</span>)}</> : <>{metin}</>)

/** İki yazı arasında beliren "+": yer kaplamaz, çıktıda yoktur */
export function YaziEkle({ yer }: { yer: string }) {
  const { acik } = useContext(DuzenBaglami)
  if (!acik) return null
  return <div className="yazi-ekle print:hidden"><button type="button" tabIndex={-1} data-ek-yer={yer} aria-label="Buraya yazı ekle" title="Buraya yazı ekle">+</button></div>
}
export function EkYazilar({ liste }: { liste: EkYazi[] | undefined }) {
  return <>{(liste ?? []).map((e) => <p key={e.id} className="pb-2 text-justify text-[12px] leading-relaxed"><Yazi yer={`ek|${e.id}`} metin={e.metin} bos="Yazın…" satirli /></p>)}</>
}

/** Düzenlenen öğenin içeriği → metin parçaları (biçim, öğelerin satır içi stillerinden) */
export function domParcalari(kok: HTMLElement): Parca[] {
  const out: Parca[] = []
  const gez = (n: Node, b: Omit<Parca, 'metin'>) => {
    if (n.nodeType === Node.TEXT_NODE) { out.push({ ...b, metin: (n.textContent ?? '').replace(/\u00a0|\u200b/g, ' ') }); return }
    if (!(n instanceof HTMLElement)) return
    if (n.tagName === 'BR') { out.push({ metin: '\n' }); return }
    const y = { ...b }
    if (n !== kok) {
      const st = n.style, t = n.tagName, cizgi = `${st.textDecorationLine} ${st.textDecoration}`
      if (/^(B|STRONG)$/.test(t) || /bold|[6-9]00/.test(st.fontWeight)) y.k = true; else if (st.fontWeight) delete y.k
      if (/^(I|EM)$/.test(t) || st.fontStyle === 'italic') y.i = true; else if (st.fontStyle) delete y.i
      if (t === 'U' || cizgi.includes('underline')) y.a = true
      if (/^(S|STRIKE|DEL)$/.test(t) || cizgi.includes('line-through')) y.u = true
      const font = (st.fontFamily || n.getAttribute('face') || '').split(',')[0].replace(/["']/g, '').trim(), f = YAZI_TIPLERI.findIndex((x) => x === font)
      if (f >= 0) y.f = f
      const pt = /^([\d.]+)(pt|px)$/.exec(st.fontSize); if (pt) y.p = Math.round(Number(pt[1]) * (pt[2] === 'px' ? 0.75 : 1))
      const renk = (st.color || n.getAttribute('color') || '').match(/\d+/g)
      if (renk && renk.length >= 3) { const h = renk.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase(), i = RENKLER.findIndex((x) => x.kod === h); if (i >= 0) y.r = i }
    }
    // Tarayıcı yeni satır için blok açtıysa
    if (n !== kok && /^(DIV|P)$/.test(n.tagName) && out.length && !out.at(-1)!.metin.endsWith('\n')) out.push({ metin: '\n' })
    n.childNodes.forEach((x) => gez(x, y))
  }
  gez(kok, {})
  return sadelestir(out)
}
/** Parçalar üzerinde temizYazi: çift boşluk / boş satır atılır, baş ve son kırpılır; biçim korunur */
export function temizParcalar(xs: Parca[]): Parca[] {
  const ham = xs.map((x) => x.metin).join('')
  const kalan: number[] = []
  for (let i = 0; i < ham.length; i++) {
    const h = ham[i], son = kalan.length ? ham[kalan.at(-1)!] : '\n'
    if (h === '\n' ? son === '\n' : /\s/.test(h) && /\s/.test(son)) continue
    if (h === '\n' && son !== '\n' && /\s/.test(son)) kalan.pop()
    kalan.push(i)
  }
  while (kalan.length && /\s/.test(ham[kalan.at(-1)!])) kalan.pop()
  return sadelestir(kalan.flatMap((i) => kes(xs, i, i + 1).map((p) => (/[^\S\n]/.test(p.metin) ? { ...p, metin: ' ' } : p))))
}

function imleciKoy(x: number, y: number, el: HTMLElement) {
  const d = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null; caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
  let r = d.caretRangeFromPoint?.(x, y) ?? null
  if (!r) { const p = d.caretPositionFromPoint?.(x, y); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset) } }
  if (!r || !el.contains(r.startContainer)) { r = document.createRange(); r.selectNodeContents(el); r.collapse(false) }
  r.collapse(true)
  const s = getSelection(); s?.removeAllRanges(); s?.addRange(r)
}

/** Belge kabına bağlanan tek tıklama dinleyicisi. `kaydet(yer, önceki, yeni, parçalar)`, `ekle(yer)` → eklenen yazının yeri. */
export function useYerindeYaz({ acik, kaydet, ekle }: { acik: boolean; kaydet: (yer: string, onceki: string, yeni: string, parcalar: Parca[] | null) => void; ekle: (yer: string) => string }) {
  const bekleyen = useRef<string | null>(null)
  const islev = useRef({ kaydet, ekle })
  useEffect(() => { islev.current = { kaydet, ekle } })

  const basla = (el: HTMLElement, x?: number, y?: number) => {
    if (el.isContentEditable) return
    const ozgun = [...el.childNodes]
    const ham = el.textContent ?? ''
    const satirli = el.dataset.satirli !== undefined
    const onceki = satirli ? temizYazi(ham) : gorunen(ham)
    // React'in düğümleri kenara alınır, kopyası düzenlenir
    if (el.children.length || onceki === ham) el.replaceChildren(...ozgun.map((n) => n.cloneNode(true))); else el.replaceChildren(document.createTextNode(onceki))
    el.contentEditable = 'true'
    el.focus()
    if (x !== undefined && y !== undefined) imleciKoy(x, y, el)
    const ilk = JSON.stringify(temizParcalar(domParcalari(el)))
    aktifYazi(el)
    let vazgec = false
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { vazgec = true; el.blur() }
      else if (e.key === 'Enter') { e.preventDefault(); if (e.metaKey || e.ctrlKey) el.blur(); else document.execCommand('insertLineBreak') }
    }
    // Yapıştırılan biçim (Word, web) alınmaz, yalnız yazı
    const yapistir = (e: ClipboardEvent) => {
      e.preventDefault()
      const d = document.createElement('div')
      d.textContent = e.clipboardData?.getData('text/plain') ?? ''
      document.execCommand('insertHTML', false, d.innerHTML.replace(/\r?\n/g, '<br>'))
    }
    const bitir = () => {
      el.removeEventListener('keydown', tus); el.removeEventListener('paste', yapistir)
      const parcalar = temizParcalar(domParcalari(el)), yeni = parcalar.map((p) => p.metin).join('')
      el.removeAttribute('contenteditable')
      el.replaceChildren(...ozgun)
      aktifYazi(null)
      const ek = el.dataset.yer!.startsWith('ek|')
      const bicimDegisti = JSON.stringify(parcalar) !== ilk
      if (vazgec) { if (!onceki && ek) islev.current.kaydet(el.dataset.yer!, onceki, '', null) }
      else if (yeni !== onceki || bicimDegisti || (!yeni && ek)) islev.current.kaydet(el.dataset.yer!, onceki, yeni, bicimDegisti || bicimli(parcalar) ? parcalar : null)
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
