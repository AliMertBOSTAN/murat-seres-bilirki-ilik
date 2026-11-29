/** Ayna Görüş Analizi modülü (docs/moduller/ayna-literatur.md). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { ModuleDefinition, ModuleManifest, ModuleSuggestion } from '../types'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, PageHeader, Tabs } from '@/ui/primitives'
import { AYNA_ALANLARI, AYNA_KART_ID, AYNA_MODUL_ID, KOR_NOKTA_KART_ID } from './alanlar'
import { araliklarMetni, fmt, sinifEtiketi, type AynaAnalizi } from './compute'
import { analizEt, aynaAyari, aynaRaporModeli, bayrakMetinleri, degerlendirmeMetni } from './rapor'
import { AynaPlan, AynaReportSection, AynaVeriGirisi, ETIKET_TON, RaporBloklari, useAynaAnaliz } from './ui'

export const manifest: ModuleManifest = {
  id: AYNA_MODUL_ID, name: 'Ayna Görüş Analizi', version: '1.0.0', kind: 'compute',
  description: 'Araç kategorisine göre zorunlu ayna sınıflarının UN R46 asgari görüş alanları, ön doğrudan görüş sektörü ve hedefin manevra öncesi kontrol aralığındaki konumundan görülebilirlik süresi; teknik durum (eksik / ayarsız ayna) etkisi.',
  inputs: [
    ...AYNA_ALANLARI.map((a) => ({ key: `${a.key}[]`, from: a.path, required: false, fallback: 'manual' as const })),
    { key: 'cinsi[]', from: 'araclar[].cinsi', required: false },
    { key: 'tepkiSuresi[]', from: 'suruculer[].gfh.tepkiSuresi', required: false, fallback: 'setting' },
  ],
  outputs: [{ key: 'arac[].etiket', label: 'Görülebilirlik sonucu' }, { key: 'arac[].sureGorunur', label: 'Görülebilir süre', unit: 's' }, { key: 'arac[].sureDisinda', label: 'R46 asgari görüş alanı dışında geçen süre', unit: 's' }],
  pages: [{ route: `/modul/${AYNA_MODUL_ID}`, title: 'Ayna Görüş Analizi' }],
  hooks: [{ targetFactorId: AYNA_KART_ID, suggest: 'aynaOnerisi' }, { targetFactorId: KOR_NOKTA_KART_ID, suggest: 'aynaOnerisi' }],
  settingsSchema: 'ayna{alanlar(T1), kategoriTablosu(T2, dogrulandi), cinsKategori(T3), seriTablosu, pencere, bakisMin, thetaOn, thetaOmuz, epsilon, etiketler, oneriEslemesi, metinler, atiflar}',
  reportSections: [{ id: AYNA_MODUL_ID, title: 'Ayna ve Doğrudan Görüş Analizi', after: 'arac-st02' }],
  goldenTests: 'tests/golden/ayna.test.ts',
}

function Sonuc({ c, a }: { c: CaseData; a: AynaAnalizi }) {
  const settings = useSettingsStore((s) => s.settings)
  const ayar = aynaAyari(settings)
  const s = a.senaryolar[0]
  return (
    <section className="mt-4 grid gap-4 lg:grid-cols-[1fr_20rem]" aria-label="Ayna görüş sonucu">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2"><Badge tone={ETIKET_TON[a.etiket]}>{a.etiket}</Badge><span className="font-semibold text-lacivert" data-testid="ayna-etiket">{a.etiketMetni}</span>{s?.altEtiket && <Badge tone="gri">{s.altEtiket === 'yeterli' ? 'bir ayna bakışına yeterli süre' : 'kısa süreli görünürlük'}</Badge>}</div>
        {a.uyarilar.map((u, i) => <p key={i} className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">{u}</p>)}
        {s && <>
          <div className="tablo-kap"><table className="w-full text-xs"><thead><tr className="text-left text-gri"><th>Alan</th><th>Aralık (t0 öncesi, s)</th><th className="text-right">Süre (s)</th></tr></thead><tbody>
            {s.fiili.siniflar.map((k, i) => <tr key={i} className="border-t border-krem-200"><td>{sinifEtiketi(k)}</td><td>{araliklarMetni(k.araliklar)}</td><td className="text-right font-mono">{fmt(k.araliklar.reduce((t, x) => t + x[1] - x[0], 0))}</td></tr>)}
            <tr className="border-t border-krem-200"><td>Ön doğrudan görüş</td><td>{araliklarMetni(s.fiili.dogrudan)}</td><td className="text-right font-mono">{fmt(s.fiili.dogrudan.reduce((t, x) => t + x[1] - x[0], 0))}</td></tr>
            <tr className="border-t border-krem-200 font-semibold"><td>Görülebilir</td><td>{araliklarMetni(s.fiili.gorunur)}</td><td className="text-right font-mono" data-testid="ayna-gorunur">{fmt(s.fiili.sureGorunur)}</td></tr>
            <tr className="border-t border-krem-200"><td>R46 asgari görüş alanı dışında geçen süre</td><td /><td className="text-right font-mono">{fmt(s.fiili.sureDisinda)}</td></tr>
          </tbody></table></div>
          {s.azaldi && <p className="text-xs text-red-800">Uygun ve doğru ayarlı aynalarla görülebilir süre {fmt(s.varsayimsal.sureGorunur)} s olacaktı (mevcut durum {fmt(s.fiili.sureGorunur)} s).</p>}
          {a.senaryolar.length > 1 && <p className="text-xs">Senaryolar: {a.senaryolar.map((x) => `${x.ad} ${x.etiket} (${fmt(x.fiili.sureGorunur)} s)`).join(' · ')}</p>}
          <p className="text-xs">{degerlendirmeMetni(c, a, ayar)}</p>
          {bayrakMetinleri(a, ayar).map((m, i) => <p key={i} className="text-xs text-gri">{m}</p>)}
        </>}
      </div>
      <AynaPlan c={c} a={a} ayar={ayar} />
    </section>
  )
}

function Page() {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const analiz = useAynaAnaliz()
  const [sekme, setSekme] = useState('0')
  const idx = Math.min(Number(sekme), Math.max(0, c.araclar.length - 1))
  const ayar = aynaAyari(settings)
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title={manifest.name} subtitle={manifest.description} next={{ to: '/rapor/onizleme', label: 'Rapor önizleme' }} />
      {!ayar.kategoriTablosu.dogrulandi && <div className="mb-3 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-xs" role="note">{ayar.metinler.dogrulanmadiNotu} Hesap varsayılan tabloyla yapılır; rapor dipnotunda belirtilir.</div>}
      {c.araclar.length === 0 ? <p className="text-sm text-gri">Önce Veri Girişi › Araçlar'da araç ekleyin.</p> : <>
        <Tabs value={String(idx)} onChange={setSekme} tabs={c.araclar.map((_, i) => ({ id: String(i), label: <span>{i + 1}. Araç {analiz[i]?.veriVar && <Badge tone={ETIKET_TON[analiz[i].etiket]} className="ml-1">{analiz[i].etiket}</Badge>}</span> }))} />
        <AynaVeriGirisi idx={idx} sayfada />
        {analiz[idx]?.veriVar ? <Sonuc c={c} a={analiz[idx]} /> : <p className="mt-3 text-sm text-gri">Sonuç için hedef, manevra, konum (x0, y0) ve bağıl hız girin.</p>}
        <details className="mt-6 rounded-lg border border-krem-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-lacivert">Rapor bölümü önizlemesi</summary><RaporBloklari bloklar={aynaRaporModeli(c, settings)} /></details>
        <p className="mt-3 text-[11px] text-gri">Katsayılar, R46 alan tablosu, kategori tablosu, etiketler ve rapor metinleri: <Link className="underline" to="/ayarlar/katsayilar">Ayarlar › Katsayılar</Link>.</p>
      </>}
    </div>
  )
}

/** 4.29 (araç) ve 2.17 (kör nokta) kartlarına öneri. */
export function aynaOnerisi(caseData: CaseData, settings: Settings, defId: string, entityIndex: number | null): ModuleSuggestion | null {
  const ayar = aynaAyari(settings)
  const analiz = analizEt(caseData, settings).filter((a) => a.veriVar && a.etiket !== 'G0' && a.etiket !== 'GX')
  const ozet = (a: AynaAnalizi) => [
    { label: 'Sonuç', value: `${a.etiket} — ${a.etiketMetni}` },
    { label: 'Görülebilir', value: `${fmt(a.senaryolar[0]?.fiili.sureGorunur)} s` },
    { label: 'R46 alanı dışında', value: `${fmt(a.senaryolar[0]?.fiili.sureDisinda)} s` },
    { label: 'Kontrol aralığı', value: `${fmt(a.P, 1)} s` },
  ]
  if (defId === AYNA_KART_ID) {
    const a = analiz.find((x) => x.index === (entityIndex ?? 0))
    if (!a) return null
    const m = ayar.oneriEslemesi[a.etiket]
    const metin = degerlendirmeMetni(caseData, a, ayar)
    return {
      moduleId: AYNA_MODUL_ID, moduleVersion: manifest.version, title: 'Ayna Görüş Analizi önerisi', summary: `${a.etiketMetni}. ${metin}`, muteala: metin,
      details: ozet(a), st02: { derece: m.derece || undefined, sinif: m.sinif || undefined, incelemeKod: m.incelemeKod || undefined, somutKodlar: m.somutKodlar },
    }
  }
  if (defId === KOR_NOKTA_KART_ID) {
    const a = analiz.find((x) => x.etiket === 'G3' || x.etiket === 'G4')
    if (!a) return null
    return {
      moduleId: AYNA_MODUL_ID, moduleVersion: manifest.version, title: 'Ayna Görüş Analizi önerisi', summary: `${a.index + 1}. araç: ${a.etiketMetni}`,
      muteala: `${a.index + 1}. araç için ${ayar.metinler.cumleler[a.etiket]}`, details: ozet(a), st02: { sinif: 'GRŞ-14' },
    }
  }
  return null
}

export const aynaModule: ModuleDefinition = {
  manifest, Page, ReportSection: AynaReportSection, raporModeli: aynaRaporModeli,
  /** Hiçbir araçta hedef / manevra verisi yoksa bölüm rapora girmez */
  rapordaMi: (c, s) => analizEt(c, s).some((a) => a.veriVar),
  suggest: ({ caseData, settings, def, entityIndex }) => aynaOnerisi(caseData, settings, def.id, entityIndex),
}
