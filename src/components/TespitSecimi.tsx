/** Etken kartı "Tespit" bölümü: tespit yöntemleri işaretlenir; "Tespit edilemedi" ötekileri temizler. (Delil kodu: DelilSecici) */
import { useMemo } from 'react'
import { TESPIT_EDILEMEDI, YONTEM_BELIRSIZ, yontemTemiz } from '@/lib/tespit'
import { cn } from '@/ui/cn'

export function YontemSecimi({ secenekler, value, onChange }: { secenekler: string[]; value: string[]; onChange: (v: string[]) => void }) {
  const liste = useMemo(() => {
    const out: string[] = []
    for (const s of secenekler) { const t = yontemTemiz(s); if (t && t !== YONTEM_BELIRSIZ && !out.includes(t)) out.push(t) }
    // Kayıtta olup listede olmayan (eski "Belirsiz" ya da yönetici listesinden çıkarılmış) değerler de görünür kalır.
    for (const v of value) if (!out.includes(v)) out.push(v)
    return out
  }, [secenekler, value])
  const yontemler = liste.filter((y) => y !== TESPIT_EDILEMEDI)
  const edilemedi = value.includes(TESPIT_EDILEMEDI)
  const toggle = (y: string, on: boolean) => {
    if (y === TESPIT_EDILEMEDI) return onChange(on ? [TESPIT_EDILEMEDI] : [])
    onChange(on ? [...value.filter((v) => v !== y && v !== TESPIT_EDILEMEDI), y] : value.filter((v) => v !== y))
  }
  const kutu = (y: string, on: boolean) => (
    <label key={y} className={cn('inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs max-sm:min-h-11', on ? 'border-lacivert bg-camgobegi-100 text-lacivert' : 'border-krem-200 bg-white text-murekkep hover:bg-krem/70')}>
      <input type="checkbox" className="accent-lacivert" checked={on} onChange={(ev) => toggle(y, ev.target.checked)} />{y}
    </label>
  )
  return (
    <div data-testid="tespit-yontemi">
      <div className="flex flex-wrap gap-1.5">{yontemler.map((y) => kutu(y, value.includes(y)))}</div>
      {liste.includes(TESPIT_EDILEMEDI) && <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{kutu(TESPIT_EDILEMEDI, edilemedi)}<span className="text-[10px] text-gri">işaretlenirse öteki yöntemler kaldırılır</span></div>}
    </div>
  )
}
