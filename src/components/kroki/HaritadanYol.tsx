/** Kroki › "Yolu haritadan getir": Veri Girişi'ndeki koordinatın çevresi, seçili alan genişliği kadar (lib/kroki/harita) */
import { useEffect, useRef, useState } from 'react'
import { Map as Harita } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CaseData } from '@/model/case'
import { adresAyarBirlestir } from '@/engine/adres'
import { konumMetni, konumOku } from '@/engine/konum'
import { yolAdaylari } from '@/engine/egim'
import { haritaOgeleri } from '@/lib/kroki/harita'
import type { Oge } from '@/lib/kroki/model'
import { useSettingsStore } from '@/store/settingsStore'

export function HaritadanYol({ c, alan, varMi, kuzeyVar, onYollar }: { c: CaseData; alan: number; varMi: boolean; kuzeyVar: boolean; onYollar: (o: Oge[]) => boolean }) {
  const acik = useSettingsStore((s) => adresAyarBirlestir(s.settings.adres).egimHesabi)
  const [suruyor, setSuruyor] = useState(false), [sonuc, setSonuc] = useState<{ ozet?: string; notlar: string[]; hata?: string; alan: number } | null>(null)
  const canli = useRef(true), son = useRef({ c, alan, kuzeyVar })
  son.current = { c, alan, kuzeyVar }
  useEffect(() => { canli.current = true; return () => { canli.current = false } }, [])
  if (!acik) return null
  const konum = konumOku(c.kazaYeri.konum)
  const getir = async () => {
    if (!konum || suruyor) return
    setSuruyor(true); setSonuc(null)
    try {
      const { yollariGetir } = await import('@/lib/egimVeri')
      // Karolar en geniş alana yetecek kadar alınır; ne kadarının çizileceğini o anki alan genişliği belirler
      const yollar = await yollariGetir(konum, 160, true)
      if (!canli.current) return
      const s = son.current, k = konumOku(s.c.kazaYeri.konum)
      if (!k || k.lat !== konum.lat || k.lon !== konum.lon) { setSonuc({ notlar: [], hata: 'Koordinat bu arada değişti; yeniden getirin.', alan: s.alan }); return }
      const r = haritaOgeleri(yollar, s.c, s.alan, s.kuzeyVar)
      const yakin = yolAdaylari(yollar)[0]
      if (!r) setSonuc({ notlar: [], hata: `Bu alan genişliğinde (${s.alan} m) haritada yol yok${yakin ? `; en yakın yol «${yakin.ad}», ${Math.round(yakin.uzaklik)} m uzakta` : ''}. Koordinatı kontrol edin ya da alan genişliğini büyütün.`, alan: s.alan })
      else if (!onYollar(r.ogeler)) setSonuc({ notlar: [], hata: 'Krokide çok fazla öğe var; önce bazılarını silin ya da alanı küçültün.', alan: s.alan })
      else setSonuc({ ozet: r.ozet, notlar: r.notlar, alan: s.alan })
    } catch { if (canli.current) setSonuc({ notlar: [], hata: 'Haritaya ulaşılamadı. İnternet bağlantısını kontrol edip yeniden deneyin.', alan }) } finally { if (canli.current) setSuruyor(false) }
  }
  return (
    <div className="mb-2 rounded-lg bg-krem p-2 text-xs" data-testid="kroki-harita">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary !px-2.5 !py-1 text-xs" disabled={!konum || suruyor} onClick={() => void getir()}><Harita className="h-3.5 w-3.5" aria-hidden /> {suruyor ? 'Getiriliyor…' : varMi ? 'Yolu haritadan yenile' : 'Yolu haritadan getir'}</button>
        {konum ? <span className="text-gri">Kaza yeri {konumMetni(konum)} · {alan} m genişlikte (Alan genişliği)</span>
          : <span className="text-gri">Önce <Link className="text-camgobegi hover:underline" to="/dosya/veri#kazaYeri.konum">Veri Girişi'nde kaza yerinin koordinatını</Link> girin.</span>}
      </div>
      <div aria-live="polite">
        {varMi && sonuc?.ozet && sonuc.alan !== alan && <p className="mt-1 text-amber-800">Alan genişliği değişti: yolları {alan} m için yeniden getirin. Yollarda yaptığınız düzeltmeler yenilenir, eklediğiniz araçlar ve ölçüler kalır.</p>}
        {sonuc?.ozet && sonuc.alan === alan && <p className="mt-1 text-lacivert"><b>Gelen yollar:</b> {sonuc.ozet}. Şekli düzeltmek için yola tıklayın.</p>}
        {sonuc?.notlar.map((n) => <p key={n} className="mt-1 text-amber-800">{n}</p>)}
        {sonuc?.hata && <p role="alert" className="mt-1 text-red-700">{sonuc.hata}</p>}
      </div>
    </div>
  )
}
