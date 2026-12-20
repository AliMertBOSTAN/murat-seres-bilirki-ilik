/** Emniyet Kemeri İncelemesi modülü: sürücü ve yolcular için kemer sistemi, kullanım bulguları ve bilirkişi kanaati. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { ModuleDefinition, ModuleManifest, ModuleSuggestion } from '../types'
import type { CaseData } from '@/model/case'
import { aracinSurucusu } from '@/engine/aracSurucu'
import { useCaseStore } from '@/store/caseStore'
import { Badge, PageHeader, Tabs } from '@/ui/primitives'
import { KEMER_MODUL_ID, type KisiTuru } from './alanlar'
import { kemerHesapla, kemerKisileri, type KemerSonucu } from './compute'
import { BULGU_METNI, kemerGruplari, kemerMetni, kemerRaporModeli, SISTEM_METNI } from './rapor'
import { KemerFormu, KemerRaporu, kemerRaporParcalari } from './ui'

export const SURUCU_KARTI = 'surucu.emniyet-kemeri', YOLCU_KARTI = 'yolcu.yolcunun-emniyet-kemeri', ARAC_KARTI = 'arac-st02.aracin-emniyet-kemeri'

export const manifest: ModuleManifest = {
  id: KEMER_MODUL_ID, name: 'Emniyet Kemeri İncelemesi', version: '1.0.0', kind: 'compute',
  description: 'Sürücü ve yolcular için kemerin bağlantı, kilit ve sarma düzeneği, kullanım biçimi, kemerin takılı olup olmadığını gösteren bulgular ve bilirkişi kanaati. Hamile / yaralı ve çocuk yolcu için ayrı sorular.',
  inputs: [{ key: 'surucu[]', from: 'suruculer[].kemer', required: false, fallback: 'manual' }, { key: 'yolcu[]', from: 'yolcular[].kemer', required: false, fallback: 'manual' }],
  outputs: [{ key: 'kisi[].sistem', label: 'Kemer sistemi' }, { key: 'kisi[].kanaat', label: 'Kullanım kanaati' }],
  pages: [{ route: `/modul/${KEMER_MODUL_ID}`, title: 'Emniyet Kemeri İncelemesi' }],
  hooks: [SURUCU_KARTI, YOLCU_KARTI, ARAC_KARTI].map((targetFactorId) => ({ targetFactorId, suggest: 'kemerOnerisi' })),
  reportSections: [{ id: KEMER_MODUL_ID, title: 'Emniyet Kemeri İncelemesi', after: 'yolcu' }],
  goldenTests: 'tests/unit/emniyet-kemeri.test.ts',
}

function Page() {
  const c = useCaseStore((s) => s.caseData)
  const [sekme, setSekme] = useState('')
  const kisiler = kemerKisileri(c), id = (k: { tur: KisiTuru; index: number }) => `${k.tur}-${k.index}`
  const secili = kisiler.find((k) => id(k) === sekme) ?? kisiler[0]
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title={manifest.name} subtitle={manifest.description} next={{ to: '/rapor/onizleme', label: 'Rapor önizleme' }} />
      {!secili ? <p className="text-sm text-gri">Önce <Link className="text-camgobegi hover:underline" to="/dosya/veri">Veri Girişi</Link>'nde sürücü ya da yolcu ekleyin.</p> : <>
        <Tabs value={id(secili)} onChange={setSekme} tabs={kisiler.map((k) => { const s = kemerHesapla(c, k.tur, k.index); return { id: id(k), label: <span>{k.kisa} {s.veriVar && <Badge tone="cam" className="ml-1">{s.kanaat ?? 'inceleniyor'}</Badge>}</span> } })} />
        <p className="mt-2 text-sm font-semibold text-lacivert">{secili.ad}</p>
        <KemerFormu key={id(secili)} tur={secili.tur} idx={secili.index} sayfada />
        {kemerGruplari(c).length > 0 && <details className="mt-6 rounded-lg border border-krem-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-lacivert">Rapor bölümü önizlemesi</summary><KemerRaporu caseData={c} /></details>}
      </>}
    </div>
  )
}

const V1_DURUM = { Kullanıldı: 'Var', 'Hatalı kullanıldı': 'Yetersiz', Kullanılmadı: 'Yok', Belirlenemedi: 'Belirsiz' } as const
/** Kartlara öneri; bilirkişi kanaatini seçmeden kişi kartına, sistem incelenmeden araç kartına öneri çıkmaz. Derece önerilmez. */
export function kemerOnerisi(c: CaseData, defId: string, entityIndex: number | null): ModuleSuggestion | null {
  const i = entityIndex ?? 0
  const ortak = (s: KemerSonucu, kisa: string): ModuleSuggestion => ({
    moduleId: KEMER_MODUL_ID, moduleVersion: manifest.version, title: 'Emniyet Kemeri İncelemesi önerisi', summary: kemerMetni(s, kisa), muteala: kemerMetni(s, kisa),
    details: [{ label: 'Kemer sistemi', value: SISTEM_METNI[s.sistem] }, { label: 'Bulgular', value: BULGU_METNI[s.bulgu] }, { label: 'Kanaat', value: s.kanaat ?? 'Bildirilmedi' }],
  })
  if (defId === SURUCU_KARTI || defId === YOLCU_KARTI) {
    const tur: KisiTuru = defId === SURUCU_KARTI ? 'suruculer' : 'yolcular', s = kemerHesapla(c, tur, i)
    return s.kanaat ? { ...ortak(s, `${i + 1}. ${tur === 'suruculer' ? 'sürücü' : 'yolcu'}`), incelemeDurumu: V1_DURUM[s.kanaat] } : null
  }
  if (defId !== ARAC_KARTI) return null
  // Araç kartı: yalnız bu aracın sürücüsünün kemeri (yolcunun hangi araçta olduğu kayıtlı değil)
  const surucu = aracinSurucusu(c, i)
  if (surucu === null) return null
  const s = kemerHesapla(c, 'suruculer', surucu)
  if (s.sistem !== 'kusurlu' && s.sistem !== 'saglam') return null
  return { ...ortak(s, `${surucu + 1}. sürücü`), st02: {
    sinif: s.sistem === 'kusurlu' ? 'EKM-07' : 'EKM-06', incelemeKod: s.sistem === 'kusurlu' ? 'İNC-EKM-03' : 'İNC-EKM-02',
    somutKodlar: [...(s.sistem === 'kusurlu' ? ['ST-EKM-15'] : ['ST-EKM-03', 'ST-EKM-04', 'ST-EKM-05']), ...(s.kanaat === 'Kullanıldı' ? ['ST-EKM-12'] : s.kanaat === 'Kullanılmadı' ? ['ST-EKM-13'] : s.kanaat === 'Hatalı kullanıldı' ? ['ST-EKM-14'] : s.kanaat === 'Belirlenemedi' ? ['ST-EKM-22'] : [])],
  } }
}

export const emniyetKemeriModule: ModuleDefinition = {
  manifest, Page, ReportSection: KemerRaporu, reportBloklari: (c) => kemerRaporParcalari(c), raporModeli: (c) => kemerRaporModeli(c),
  rapordaMi: (c) => kemerGruplari(c).length > 0,
  suggest: ({ caseData, def, entityIndex }) => kemerOnerisi(caseData, def.id, entityIndex),
}
