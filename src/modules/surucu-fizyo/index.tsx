/** Sürücü Yaşı, Cinsiyeti ve Boyu modülü (ST-02.4.14 / 4.15 / 4.16): sürücü başına üç isteğe bağlı inceleme bölümü. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { ModuleDefinition, ModuleManifest, ModuleSuggestion } from '../types'
import type { CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { Badge, PageHeader, Tabs } from '@/ui/primitives'
import { BOLUMLER, FIZYO_MODUL_ID, type BolumId } from './alanlar'
import { bolumHesapla, bolumVerisi, fizyoHesapla, fizyoSuruculeri } from './compute'
import { fizyoGruplari, fizyoRapordaMi, fizyoRaporModeli } from './rapor'
import { FizyoFormu, FizyoRaporu, fizyoRaporParcalari } from './ui'

export const YAS_CINSIYET_KARTI = 'surucu.surucunun-cinsiyeti-yasi', BOY_KARTI = 'surucu.boyu-kilosu-ten-rengi'

export const manifest: ModuleManifest = {
  id: FIZYO_MODUL_ID, name: 'Sürücü Yaşı, Cinsiyeti ve Boyu', version: '1.0.0', kind: 'compute',
  description: 'Sürücü yaşı ve fizyo-risk (ST-02.4.14), cinsiyet ve ergonomi (ST-02.4.15), boy ve antropometrik kokpit uyumu (ST-02.4.16). Her bölüm isteğe bağlıdır; doldurmadan kapatılabilir, istenirse rapora eklenir.',
  inputs: [
    { key: 'dogumTarihi[]', from: 'suruculer[].dogumTarihi', required: false, fallback: 'manual' }, { key: 'cinsiyet[]', from: 'suruculer[].cinsiyet', required: false, fallback: 'manual' },
    { key: 'boy[]', from: 'suruculer[].boy', required: false, fallback: 'manual' }, { key: 'kazaTarihi', from: 'kazaYeri.tarih', required: false, fallback: 'manual' },
    { key: 'gunDurumu', from: 'yolCevre.gunDurumu', required: false }, { key: 'fizyo[]', from: 'suruculer[].fizyo', required: false, fallback: 'manual' },
  ],
  outputs: [{ key: 'yasGrubu', label: 'Yaş grubu (DS-AGE)' }, { key: 'tReak', label: 'Baz reaksiyon süresi', unit: 'sn' }, { key: 'cinsiyetKodu', label: 'DS-GEN' }, { key: 'boySinifi', label: 'Boy sınıfı (DS-HT)' }],
  pages: [{ route: `/modul/${FIZYO_MODUL_ID}`, title: 'Sürücü Yaşı, Cinsiyeti ve Boyu' }],
  hooks: [YAS_CINSIYET_KARTI, BOY_KARTI].map((targetFactorId) => ({ targetFactorId, suggest: 'fizyoOnerisi' })),
  reportSections: [{ id: FIZYO_MODUL_ID, title: 'Sürücü Yaşı, Cinsiyeti ve Boyu', after: 'surucu' }],
  goldenTests: 'tests/unit/surucu-fizyo.test.ts',
}

function Page() {
  const c = useCaseStore((s) => s.caseData)
  const [sekme, setSekme] = useState('')
  const suruculer = fizyoSuruculeri(c)
  const secili = suruculer.find((k) => String(k.index) === sekme) ?? suruculer[0]
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title={manifest.name} subtitle={manifest.description} next={{ to: '/rapor/onizleme', label: 'Rapor önizleme' }} />
      {!secili ? <p className="text-sm text-gri">Önce <Link className="text-camgobegi hover:underline" to="/dosya/veri">Veri Girişi</Link>'nde sürücü ekleyin.</p> : <>
        <Tabs value={String(secili.index)} onChange={setSekme} tabs={suruculer.map((k) => { const n = fizyoHesapla(c, k.index).filter((b) => b.raporda).length; return { id: String(k.index), label: <span>{k.kisa} {n > 0 && <Badge tone="cam" className="ml-1">raporda {n}</Badge>}</span> } })} />
        <p className="mt-2 text-sm font-semibold text-lacivert">{secili.ad}</p>
        <FizyoFormu key={secili.index} idx={secili.index} sayfada />
        {fizyoGruplari(c).length > 0 && <details className="mt-6 rounded-lg border border-krem-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-lacivert">Rapor bölümü önizlemesi</summary><FizyoRaporu caseData={c} /></details>}
      </>}
    </div>
  )
}

/**
 * Sürücü kartlarına mütalaa önerisi: yalnız açık ve doldurulmuş bölümlerden. 5.1 kartına reşitliğe göre İnceleme Durumu Var / Yok.
 * Nedensellik derecesi hesaplanmaz: bilirkişinin modülde seçtiği "Kaza oluşumu nedensellik derecesi" karta taşınır. Kartın iki bölümünde
 * (yaş, cinsiyet) farklı derece seçilmişse hiçbiri önerilmez; kartta bilirkişi seçer.
 */
export function fizyoOnerisi(c: CaseData, defId: string, entityIndex: number | null): ModuleSuggestion | null {
  const bolumler: BolumId[] | null = defId === YAS_CINSIYET_KARTI ? ['yas', 'cinsiyet'] : defId === BOY_KARTI ? ['boy'] : null
  const i = entityIndex ?? 0
  if (!bolumler || !c.suruculer[i]) return null
  const s = bolumler.map((b) => bolumHesapla(c, i, b)).filter((x) => x.acik && (x.doldurulmus || x.veriYeterli))
  if (!s.length) return null
  const metin = s.map((x) => x.mutalaa).join('\n\n')
  // 5.1 kartı Excel kuralı: Var → "reşit olarak", Yok → "reşit olmadığından" (Tanım!K685 / J685); yaş hesaplanmışsa aynı sonuç önerilir
  const resit = defId === YAS_CINSIYET_KARTI ? s.find((x) => x.bolum === 'yas')?.profil.find((p) => p.etiket === 'Reşitlik')?.deger : undefined
  const dereceler = [...new Set(s.map((x) => String(bolumVerisi(c, i, x.bolum).degerler?.olusum ?? '').trim()).filter(Boolean))]
  return {
    moduleId: FIZYO_MODUL_ID, moduleVersion: manifest.version, title: `${manifest.name} önerisi`, summary: metin, muteala: metin,
    ...(resit === 'Reşit' ? { incelemeDurumu: 'Var' } : resit === 'Reşit olmayan' ? { incelemeDurumu: 'Yok' } : {}),
    ...(dereceler.length === 1 ? { st02: { derece: dereceler[0] } } : {}),
    details: s.flatMap((x) => [{ label: BOLUMLER[x.bolum].baslik, value: x.profil.filter((p) => p.deger !== '—').slice(0, 3).map((p) => `${p.etiket}: ${p.deger}`).join(' · ') || '—' }]),
  }
}

export const surucuFizyoModule: ModuleDefinition = {
  manifest, Page, ReportSection: FizyoRaporu, reportBloklari: (c) => fizyoRaporParcalari(c), raporModeli: (c) => fizyoRaporModeli(c),
  rapordaMi: (c) => fizyoRapordaMi(c),
  suggest: ({ caseData, def, entityIndex }) => fizyoOnerisi(caseData, def.id, entityIndex),
}
