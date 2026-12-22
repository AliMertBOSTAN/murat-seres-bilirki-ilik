/** Sürücü / yolcu / yaya sayfasının başında kişinin Veri Girişi'ndeki bilgileri (salt okunur; alana bağlantılı). */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { kisiBilgileri, type KisiTuru } from '@/lib/kisiVerisi'
import { useCaseStore } from '@/store/caseStore'

export function KisiVeriOzeti({ tur, index }: { tur: KisiTuru; index: number }) {
  const c = useCaseStore((s) => s.caseData)
  const alanlar = useMemo(() => kisiBilgileri(c, tur, index), [c, tur, index])
  const dolu = alanlar.filter((a) => a.metin)
  return (
    <details open className="kart mb-4 p-4" data-testid="kisi-veri-ozeti">
      <summary className="cursor-pointer font-semibold text-lacivert">Veri Girişi'nden gelen bilgiler <span className="text-xs font-normal text-gri">{dolu.length} / {alanlar.length} alan dolu</span></summary>
      {dolu.length ? (
        <dl className="mt-2 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-4">
          {dolu.map((a) => <div key={a.yol} className="min-w-0"><dt className="text-[11px] text-gri">{a.etiket}</dt><dd><Link to={`/dosya/veri#${a.yol}`} className="text-lacivert underline-offset-2 hover:underline" title="Veri Girişi'ndeki alana git">{a.metin}</Link></dd></div>)}
        </dl>
      ) : <p className="mt-2 text-sm text-gri">Bu kişi için bilgi girilmemiş. <Link className="text-camgobegi underline" to={`/dosya/veri#${alanlar[0]?.yol ?? ''}`}>Veri Girişi'ne git</Link></p>}
    </details>
  )
}
