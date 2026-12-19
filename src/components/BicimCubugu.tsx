/**
 * Önizlemede yazarken yazının üstünde beliren biçim çubuğu. Sayfada yer kaplamaz (ekrana sabit konumlu); düğmeler odağı almaz,
 * imleç ve seçim yazıda kalır. Biçim, düzenlenen öğeye tarayıcının kendi komutlarıyla verilir (Ctrl+Z ile geri alınır).
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { PUNTOLAR, RENKLER, YAZI_TIPLERI } from '@/lib/yaziBicimi'
import { cn } from '@/ui/cn'

let aktif: HTMLElement | null = null
const dinleyenler = new Set<() => void>()
/** Düzenlenen öğe (yoksa null); sayfanın tamamı yeniden çizilmesin diye ayrı tutulur */
export const aktifYazi = (el: HTMLElement | null) => { aktif = el; dinleyenler.forEach((f) => f()) }

const komut = (ad: string, deger?: string) => { document.execCommand('styleWithCSS', false, 'true'); document.execCommand(ad, false, deger) }
/** Seçim yoksa yazının tamamı biçimlenir (yazı tipi, boyut, renk); kalın vb. seçim yokken bundan sonra yazılacaklara uygulanır */
function tumunuSec(el: HTMLElement) { const s = getSelection(); if (s?.isCollapsed) { const r = document.createRange(); r.selectNodeContents(el); s.removeAllRanges(); s.addRange(r) } }
function punto(el: HTMLElement, p: number) {
  tumunuSec(el); komut('fontSize', '7')
  // Tarayıcının 1–7 ölçüsü yerine gerçek punto
  el.querySelectorAll<HTMLElement>('[style*="xxx-large"], font[size="7"]').forEach((x) => { x.removeAttribute('size'); x.style.fontSize = `${p}pt` })
}

export function BicimCubugu() {
  const el = useSyncExternalStore((f) => { dinleyenler.add(f); return () => dinleyenler.delete(f) }, () => aktif)
  const [konum, setKonum] = useState({ x: 0, y: 0 })
  const [menu, setMenu] = useState<'f' | 'p' | 'r' | null>(null)
  const [, yenile] = useState(0)
  useEffect(() => {
    if (!el) { setMenu(null); return }
    const yerlestir = () => {
      const r = el.getBoundingClientRect(), s = getSelection(), secim = s?.rangeCount && !s.isCollapsed && el.contains(s.anchorNode) ? s.getRangeAt(0).getBoundingClientRect() : r
      const ust = Math.min(r.top, secim.top || r.top)
      // Yazı ekranın üstüne taşmışsa çubuk üst menünün altında kalır
      setKonum({ x: Math.max(8, Math.min(window.innerWidth - 372, secim.left || r.left)), y: ust - 46 < 64 ? Math.min(window.innerHeight - 60, Math.max(64, Math.max(r.bottom, secim.bottom) + 8)) : ust - 46 })
      yenile((n) => n + 1)
    }
    yerlestir()
    document.addEventListener('selectionchange', yerlestir); window.addEventListener('scroll', yerlestir, true); window.addEventListener('resize', yerlestir)
    return () => { document.removeEventListener('selectionchange', yerlestir); window.removeEventListener('scroll', yerlestir, true); window.removeEventListener('resize', yerlestir) }
  }, [el])
  if (!el) return null
  const durum = (k: string) => { try { return document.queryCommandState(k) } catch { return false } }
  const dugme = (ad: string, icerik: React.ReactNode, yap: () => void, basili = false, cls = '') => <button type="button" tabIndex={-1} title={ad} aria-label={ad} aria-pressed={basili} onClick={() => { yap(); yenile((n) => n + 1) }} className={cn('flex h-8 min-w-8 items-center justify-center rounded px-1.5 text-sm hover:bg-white/15 max-sm:h-10 max-sm:min-w-10', basili && 'bg-white/25', cls)}>{icerik}</button>
  const sec = (f: () => void) => () => { f(); setMenu(null) }
  return (
    // mousedown engellenir: odak ve seçim yazıda kalır
    <div className="no-print fixed z-50 flex items-center gap-0.5 rounded-lg bg-lacivert p-1 text-white shadow-2xl" style={{ left: konum.x, top: konum.y }} role="toolbar" aria-label="Yazı biçimi" onMouseDown={(e) => e.preventDefault()}>
      {dugme('Kalın (Ctrl+B)', <b>K</b>, () => komut('bold'), durum('bold'))}
      {dugme('İtalik (Ctrl+I)', <i className="font-serif">T</i>, () => komut('italic'), durum('italic'))}
      {dugme('Altı çizili (Ctrl+U)', <span className="underline">A</span>, () => komut('underline'), durum('underline'))}
      {dugme('Üstü çizili', <span className="line-through">S</span>, () => komut('strikeThrough'), durum('strikeThrough'))}
      <span className="mx-0.5 h-5 w-px bg-white/25" />
      {dugme('Yazı tipi', 'Yazı tipi ▾', () => setMenu(menu === 'f' ? null : 'f'), menu === 'f', '!text-xs')}
      {dugme('Boyut', 'Boyut ▾', () => setMenu(menu === 'p' ? null : 'p'), menu === 'p', '!text-xs')}
      {dugme('Renk', <span className="flex flex-col items-center leading-none">A<span className="mt-0.5 h-1 w-4 rounded bg-gradient-to-r from-red-500 via-sky-400 to-green-500" /></span>, () => setMenu(menu === 'r' ? null : 'r'), menu === 'r')}
      {dugme('Biçimi temizle', '⌫', () => { tumunuSec(el); komut('removeFormat') }, false, '!text-xs')}
      {menu && <div className="scroll-thin absolute left-0 top-full mt-1 max-h-64 overflow-y-auto rounded-lg bg-white p-1 text-sm text-murekkep shadow-2xl" role="menu">
        {menu === 'f' && YAZI_TIPLERI.map((f) => <button key={f} type="button" role="menuitem" tabIndex={-1} className="block w-full rounded px-3 py-1.5 text-left hover:bg-krem" style={{ fontFamily: `"${f}"` }} onClick={sec(() => { tumunuSec(el); komut('fontName', f) })}>{f}</button>)}
        {menu === 'p' && PUNTOLAR.map((p) => <button key={p} type="button" role="menuitem" tabIndex={-1} className="block w-full rounded px-4 py-1 text-left hover:bg-krem" onClick={sec(() => punto(el, p))}>{p} punto</button>)}
        {menu === 'r' && RENKLER.map((r) => <button key={r.kod} type="button" role="menuitem" tabIndex={-1} className="flex w-full items-center gap-2 rounded px-3 py-1.5 text-left hover:bg-krem" onClick={sec(() => { tumunuSec(el); komut('foreColor', `#${r.kod}`) })}><span className="h-3.5 w-3.5 rounded-full" style={{ background: `#${r.kod}` }} />{r.ad}</button>)}
      </div>}
    </div>
  )
}
