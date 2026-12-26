import type { ModuleDefinition, ModuleManifest } from '../types'
import { PageHeader } from '@/ui/primitives'
import { useRaporBolumu } from '@/layout/raporMenusu'
import { BolumEtkiliOzet } from '@/components/EtkiliUyari'
import { GFH } from './compute'
import { GfhDetay, GfhReportSection } from './ui'
import { GFH_GIRDI_ALANLARI, GFH_MODUL_ID } from './alanlar'
import { gfhRaporModeli } from './rapor'

export const manifest: ModuleManifest = {
  id: GFH_MODUL_ID, name: 'Görüş Mesafesi – Fren İzi – Hız', version: '1.0.0', kind: 'compute',
  description: 'Sürücü başına görüş mesafesi, fren izi ve kamera zaman/mesafe verilerinden kamera hızı, fren izi hızı, durma mesafesi ve görüşe göre azami teorik hızı ayrı ayrı hesaplar.',
  inputs: [
    ...GFH_GIRDI_ALANLARI.map((a) => ({ key: `${a.key}[]`, from: a.path, required: false, fallback: a.tur === 'parametre' ? ('setting' as const) : ('manual' as const) })),
    { key: 'tepkiOrtak[]', from: 'suruculer[].reaksiyonSuresi', required: false, fallback: 'setting' },
    { key: 'azamiHiz', from: 'kazaYeri.azamiHiz', required: false },
    { key: 'aracHizi[]', from: 'araclar[].hiz', required: false }, { key: 'aracFrenIzi[]', from: 'araclar[].frenUzunlugu', required: false },
  ],
  outputs: GFH.sutunlar.filter((s) => s.tur === 'hesap').map((s) => ({ key: `surucu[].${s.key}`, label: s.label, unit: s.birim ?? undefined })),
  pages: [{ route: `/modul/${GFH_MODUL_ID}`, title: 'Görüş – Fren İzi – Hız', sheetName: 'Sürücü Analizi' }],
  settingsSchema: 'gfh{mu, tepkiSuresi, egim, g, kontrolGorus, kontrolHizlar[]}',
  reportSections: [{ id: GFH_MODUL_ID, title: 'Görüş Mesafesi – Fren İzi – Hız Analizi', after: 'yer-zaman' }],
  goldenTests: 'tests/golden/gorus-fren-hiz.test.ts',
}

function Page() {
  const yerBolumu = useRaporBolumu('/analiz/yer-istatistik#gfh')
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader sheet="Sürücü Analizi · Açıklamalar · Hız Kontrol Tablosu" title={manifest.name} subtitle={`${manifest.description} Aynı bölüm "1. Kazanın Yeri, Zamanı ve İstatistik" sayfasında da yer alır.`}
        next={yerBolumu} />
      <BolumEtkiliOzet bolumler={['suruculer']} entityIndex={0} />
      <GfhDetay />
    </div>
  )
}

export const gorusFrenHizModule: ModuleDefinition = { manifest, Page, ReportSection: GfhReportSection, raporModeli: gfhRaporModeli }
