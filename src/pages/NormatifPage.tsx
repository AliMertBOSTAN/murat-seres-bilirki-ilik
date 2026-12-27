/** Normatif Kurallar: sürücü, yaya, yolcu, kurum ve kuruluş alt sayfaları (alt sayfa seçilmemişse hepsi). */
import { Link, useParams } from 'react-router-dom'
import { NORMATIF_ALT, NormatifPanel } from '@/components/NormatifPanel'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { kusurKimligi, kusurSozleri } from '@/lib/kusurMetinleri'
import { useSettingsStore } from '@/store/settingsStore'
import { NORMATIF_YOLU, useRaporBolumu, useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { useCaseStore } from '@/store/caseStore'
import { PageHeader } from '@/ui/primitives'

const KIND = { surucu: 'suruculer', yaya: 'yayalar', yolcu: 'yolcular' } as const

export function NormatifPage() {
  const { kisi } = useParams()
  const c = useCaseStore((s) => s.caseData)
  const ov = useSettingsStore((s) => s.settings.listOverrides)
  const alt = NORMATIF_ALT.find((x) => x.id === kisi)
  const bolum = useRaporBolumu(NORMATIF_YOLU)
  const sonraki = useSonrakiRaporBolumu(alt ? `/analiz/normatif/${alt.id}` : '/analiz/normatif')
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title={`${bolum.label}${alt ? ` — ${alt.ad}` : ''}`} next={sonraki}
        subtitle={<>{kusurSozleri(ov, 'normatif-sayfa').aciklama}<ListeBaglantisi liste={kusurKimligi('normatif-sayfa')} /></>} />
      {(alt ? [alt] : NORMATIF_ALT).map(({ id, ad }) => {
        if (id === 'kurum' || id === 'kurulus') return <NormatifPanel key={id} kapsam="dosya" index={null} kurum={id} />
        const kayitlar = c[KIND[id]]
        if (!kayitlar.length) return <p key={id} className="kart mt-6 p-4 text-sm text-gri">Dosyada {ad.toLocaleLowerCase('tr-TR')} kaydı yok. <Link className="text-camgobegi underline" to={`/dosya/veri#${KIND[id]}[0]`}>Veri Girişi</Link>'nden ekleyince kuralları burada açılır.</p>
        return kayitlar.map((_, i) => <NormatifPanel key={`${id}-${i}`} kapsam={id} index={i} />)
      })}
    </div>
  )
}
