import type { ModuleDefinition, ModuleManifest } from '../types'
import { PageHeader } from '@/ui/primitives'
import { IZ_HOOK_KARTLARI, IZ_MODUL_ID, type IzTur } from './ayar'
import { hizYaz, izAnalizi, izVerisi, oneriDurumu } from './compute'
import { izRapordaMi, izRaporModeli, oneriMetni } from './rapor'
import { IzReportSection, IzSonucPaneli } from './ui'
import { turAdi } from './alanlar'

export const manifest: ModuleManifest = {
  id: IZ_MODUL_ID, name: 'İz Analizi', version: '1.0.0', kind: 'compute',
  description: 'Savrulma, birleşik / kesintili / ABS fren izi, çarpma sonrası sürüklenme, motosiklet kayması ve yaya fırlatma mesafesinden hız aralıkları (en az – en çok); çarpma noktası kanıtlarının sıralaması; iz kayıtlarının kaynak belge ve eklerle tutulması.',
  inputs: [
    { key: 'izler[]', from: `modules.${IZ_MODUL_ID}.izler[]`, required: false, fallback: 'manual' },
    { key: 'aracCinsi[]', from: 'araclar[].cinsi', required: false },
    { key: 'yolYuzeyi', from: 'yolCevre.yolYuzeyi', required: false },
    { key: 'havaDurumu', from: 'yolCevre.havaDurumu', required: false },
    { key: 'egim[]', from: 'suruculer[].gfh.egim', required: false, fallback: 'setting' },
    { key: 'azamiHiz', from: 'kazaYeri.azamiHiz', required: false },
    { key: 'yayaDogum[]', from: 'yayalar[].dogumTarihi', required: false },
  ],
  outputs: [{ key: 'izler[].aralik', label: 'Hız aralığı', unit: 'km/sa' }, { key: 'izler[].etiket', label: 'Sonuç etiketi' }, { key: 'poi[]', label: 'Çarpma noktası kanıt sırası' }],
  pages: [{ route: `/modul/${IZ_MODUL_ID}`, title: 'İz Analizi' }],
  hooks: IZ_HOOK_KARTLARI.map((id) => ({ targetFactorId: id, suggest: 'izOnerisi' })),
  settingsSchema: 'iz{muBandi, toleranslar, lambournBandi, kiriş, carpmaSonrasiK, motosiklet, yayaZeminleri, firlatmaModelleri, poiSirasi, oneriEslemesi, hedefKartlar, etiketler, metinler, kaynakca}; μ ve g: gfh',
  reportSections: [{ id: IZ_MODUL_ID, title: 'İz Analizi ve İzlerden Hız Değerlendirmesi', after: 'iz' }],
  goldenTests: 'tests/golden/iz-analizi.test.ts',
}

function Page() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={manifest.name} subtitle={manifest.description} next={{ to: '/dosya/veri#iz-veri', label: 'Veri Girişi › İzler' }} />
      <IzSonucPaneli />
    </div>
  )
}

export const izAnaliziModule: ModuleDefinition = {
  manifest, Page, ReportSection: IzReportSection, raporModeli: izRaporModeli, rapordaMi: (c) => izRapordaMi(c),
  suggest: ({ caseData, settings, def, entityIndex }) => {
    // Taslak / gizli kartta öneri gösterilmez (kart durumu ve profil değişmez — açık soru)
    if (def.draft && !settings.showDrafts) return null
    const ayar = settings.iz
    const turler = (Object.entries(ayar.hedefKartlar) as [IzTur, string[]][]).filter(([, ids]) => ids.includes(def.id)).map(([t]) => t)
    if (!turler.length) return null
    const { izler } = izVerisi(caseData)
    const varlik = def.perEntity === 'yaya' ? 'yaya' : def.perEntity === 'arac' ? 'arac' : null
    const sec = izler.map((k, i) => ({ k, i })).filter(({ k }) => turler.includes(k.tur) && (!varlik || (k.sahipTur === varlik && (k.sahipNo ?? 1) - 1 === (entityIndex ?? 0))))
    if (!sec.length) return null
    const a = izAnalizi(caseData as never, settings.gfh, ayar)
    const sonuclar = sec.map(({ i }) => a.sonuclar[i])
    const d = oneriDurumu(sec.map((x) => x.k), sonuclar)
    const metin = sec.map(({ k, i }) => oneriMetni(caseData, k, a.sonuclar[i], ayar, settings.gfh.muTablosu)).join('\n')
    return {
      moduleId: manifest.id, moduleVersion: manifest.version, title: 'İz Analizi önerisi',
      incelemeDurumu: d ? ayar.oneriEslemesi[d] : undefined, muteala: metin, summary: metin,
      details: sec.slice(0, 4).map(({ k, i }) => ({ label: `${i + 1}. ${turAdi(k.tur, ayar)}`, value: a.sonuclar[i].kapsayici ? hizYaz(a.sonuclar[i].kapsayici) : k.kaynakBelge ?? '—' })),
    }
  },
}
