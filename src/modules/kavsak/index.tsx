import type { ModuleDefinition, ModuleManifest } from '../types'
import { KAVSAK_MODUL_ID } from './alanlar'
import { KAVSAK_HEDEFLERI, kavsakOnerisi } from './oneri'
import { kavsakRaporModeli } from './rapor'
import { kavsakHesapla } from './compute'
import { KavsakReportSection, KavsakSayfasi } from './ui'

export const manifest: ModuleManifest = {
  id: KAVSAK_MODUL_ID, name: 'Kavşak Analizi', version: '1.0.0', kind: 'compute',
  description: 'Kavşak tipi ve kontrol türü, KTK md. 47 / 57 sırasıyla geçiş hakkı (öncelik), görüş ve durma imkânı (Görüş – Fren İzi – Hız sonuçlarıyla), AASHTO görüş üçgeni, ITE sarı / tüm kırmızı süreleri ve ikilem bölgesi. Kusur nitelendirmesi yapmaz.',
  dependsOn: [{ id: 'gorus-fren-hiz', version: '1' }],
  inputs: [
    { key: 'kollar', from: 'modules.kavsak.kollar', required: false, fallback: 'manual' },
    { key: 'sinyal', from: 'modules.kavsak.sinyal', required: false, fallback: 'setting' },
    { key: 'arac[]', from: 'araclar[].kavsak', required: false, fallback: 'manual' },
    { key: 'yaya[]', from: 'yayalar[].kavsak', required: false, fallback: 'manual' },
    { key: 'kavsakKarti', from: 'yolCevre.kavsak', required: false },
    { key: 'cinsi[]', from: 'araclar[].cinsi', required: false },
    { key: 'hiz[]', from: 'araclar[].hiz', required: false },
    { key: 'seyirYonu[]', from: 'araclar[].seyirYonu', required: false },
    { key: 'azamiHiz', from: 'kazaYeri.azamiHiz', required: false },
    { key: 'gfh[]', from: 'suruculer[].gfh', required: false },
  ],
  outputs: [
    { key: 'sinif', label: 'Kavşak tipi ve kontrol türü' }, { key: 'ciftler[].hak', label: 'İlk geçiş hakkı ve dayanağı' },
    { key: 'araclar[].gorus', label: 'Görüş / durma imkânı' }, { key: 'araclar[].ucgen', label: 'Görüş üçgeni (AASHTO)' },
    { key: 'sinyal.yMin', label: 'ITE en az sarı', unit: 's' }, { key: 'sinyal.rMin', label: 'ITE tüm kırmızı', unit: 's' }, { key: 'araclar[].ikilem', label: 'İkilem bölgesi' },
  ],
  pages: [{ route: `/modul/${KAVSAK_MODUL_ID}`, title: 'Kavşak Analizi' }],
  hooks: KAVSAK_HEDEFLERI.map((targetFactorId) => ({ targetFactorId, suggest: 'kavsakOnerisi' })),
  settingsSchema: 'kavsak{ite{t,a,L}, sariVarsayilan, sariAlt, sariUst, tipII, tasarimHizi, tg, tgSeritEk, tgEgimEk, aracGrubu, sagdanTolerans, kurallar, etiketler, metinler, kusurAtfi, oneri}',
  reportSections: [{ id: KAVSAK_MODUL_ID, title: 'Kavşak Analizi', after: 'yol-elemanlari' }],
  goldenTests: 'tests/golden/kavsak.test.ts',
}

function Page() {
  return <KavsakSayfasi manifestAd={manifest.name} aciklama={manifest.description} />
}

export const kavsakModule: ModuleDefinition = {
  manifest, Page, ReportSection: KavsakReportSection, raporModeli: kavsakRaporModeli,
  /** Kavşak verisi girilmemiş dosyada bölüm rapora girmez */
  rapordaMi: (c, s) => kavsakHesapla(c, s).veriVar,
  suggest: ({ caseData, settings, def }) => kavsakOnerisi(caseData, settings, def),
}
