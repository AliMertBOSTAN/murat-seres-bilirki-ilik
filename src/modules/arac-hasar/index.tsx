/** Araç Hasar Şeması modülü: araç türünün şemasında parça parça hasar, yaklaşık göreli hasar payı; istatistiğe ve istenirse rapora girer. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { ModuleDefinition, ModuleManifest } from '../types'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, PageHeader, Tabs } from '@/ui/primitives'
import { aracHasari, HASAR_MODUL_ID, yuzdeMetni } from './compute'
import { hasarGruplari, hasarRaporModeli } from './rapor'
import { HasarFormu, HasarRaporu, hasarRaporParcalari } from './ui'

export const manifest: ModuleManifest = {
  id: HASAR_MODUL_ID, name: 'Araç Hasar Şeması', version: '1.0.0', kind: 'compute',
  description: 'Araç türüne göre çizilmiş şemada hasarlı parçalar ve hasar türleri (ezik, çizik, kırık…), yaklaşık göreli hasar payı. Sistem istatistiğinde kullanılır; istenirse rapora ya da tutanağa eklenir.',
  inputs: [{ key: 'cinsi[]', from: 'araclar[].cinsi', required: false }, { key: 'hasar[]', from: 'araclar[].hasar', required: false, fallback: 'manual' }],
  outputs: [{ key: 'arac[].oran', label: 'Göreli hasar payı', unit: '%' }],
  pages: [{ route: `/modul/${HASAR_MODUL_ID}`, title: 'Araç Hasar Şeması' }],
  settingsSchema: 'hasar',
  reportSections: [{ id: HASAR_MODUL_ID, title: 'Araç Hasar Durumu', after: 'arac-st02' }],
  goldenTests: 'tests/unit/arac-hasar.test.ts',
}

function Page() {
  const c = useCaseStore((s) => s.caseData), settings = useSettingsStore((s) => s.settings)
  const [sekme, setSekme] = useState('0')
  const i = c.araclar[Number(sekme)] ? Number(sekme) : 0
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title={manifest.name} subtitle={manifest.description} next={{ to: '/rapor/onizleme', label: 'Rapor önizleme' }} />
      {!c.araclar.length ? <p className="text-sm text-gri">Önce <Link className="text-camgobegi hover:underline" to="/dosya/veri">Veri Girişi</Link>'nde araç ekleyin.</p> : <>
        <Tabs value={String(i)} onChange={setSekme} tabs={c.araclar.map((a, n) => { const l = aracHasari(a, settings.hasar).filter((s) => s.satirlar.length); return { id: String(n), label: <span>{n + 1}. Araç{a.cinsi ? ` (${String(a.cinsi)})` : ''}{l.length > 0 && <Badge tone="altin" className="ml-1">{l.map((s) => yuzdeMetni(s.oran)).join(' + ')}</Badge>}</span> } })} />
        <HasarFormu key={i} idx={i} sayfada />
        {hasarGruplari(c, settings).length > 0 && <details className="mt-6 rounded-lg border border-krem-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-lacivert">Rapor bölümü önizlemesi</summary><HasarRaporu caseData={c} settings={settings} /></details>}
      </>}
    </div>
  )
}

export const aracHasarModule: ModuleDefinition = {
  manifest, Page, ReportSection: HasarRaporu, reportBloklari: hasarRaporParcalari, raporModeli: hasarRaporModeli,
  rapordaMi: (c, s) => hasarGruplari(c, s).length > 0,
}
