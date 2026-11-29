/**
 * İstatistik ve Risk Modülü — kaza yeri kesiminin etkilenime dayalı kaza oranı, KGM Oran–Kalite–Kontrol
 * kritik değerleri, Poisson / ampirik Bayes, EPDO, tekrarlanma süresi, risk matrisi ve zaman / hız / il bağlamı.
 * Sayfa 2'nin Excel hesapları (Rn, Rt, Rk, AC/AD zinciri) değişmez. Literatür: docs/moduller/istatistik-risk-literatur.md
 */
import type { ModuleDefinition, ModuleManifest, ModuleSuggestion } from '../types'
import { effectiveProfiles } from '@/content'
import { decideStatus } from '@/engine/status'
import { IR_MODUL_ID } from './ayar'
import { IR_ALANLARI } from './alanlar'
import { fmt, sureMetni } from './compute'
import { irCozumle, irRaporModeli, irRaporVar, riskVerisi } from './rapor'
import { IrPage, IrReportSection } from './ui'

export const manifest: ModuleManifest = {
  id: IR_MODUL_ID, name: 'İstatistik ve Risk Modülü', version: '1.0.0', kind: 'compute',
  description: 'Kaza yeri kesiminin trafik hacmi (KGM sayımı) ve kaza verisinden 100 milyon taşıt-km başına kaza oranı, KGM Oran–Kalite–Kontrol kritik değerleri, Poisson / ampirik Bayes beklentisi, olası sıklık, risk matrisi ve zaman bağlamı. İstatistik bağlam bilgisidir; kusur sonucu doğurmaz.',
  inputs: [
    { key: 'yolKesimNo', from: 'istatistik.yolKesimNo', required: false, fallback: 'manual' },
    ...IR_ALANLARI.map((a) => ({ key: a.key, from: a.path, required: false, fallback: 'manual' as const })),
    { key: 'tarih', from: 'kazaYeri.tarih', required: false }, { key: 'gunDurumu', from: 'yolCevre.gunDurumu', required: false },
    { key: 'azamiHiz', from: 'kazaYeri.azamiHiz', required: false, fallback: 'manual' }, { key: 'yolSinifi', from: 'yolCevre.yolSinifi', required: false },
  ],
  outputs: [
    { key: 'R', label: 'Kaza oranı', unit: 'ÖY kaza / 10⁸ taşıt-km' }, { key: 'Rc', label: 'Kritik oran' }, { key: 'lambda', label: 'Beklenen kaza sayısı' },
    { key: 'p', label: 'Poisson P(N ≥ n)' }, { key: 'T', label: 'Tekrarlanma süresi', unit: 'yıl' }, { key: 'matris', label: 'Risk matrisi puanı' },
  ],
  pages: [{ route: `/modul/${IR_MODUL_ID}`, title: 'İstatistik ve Risk', sheetName: 'Kesim istatistiği' }],
  hooks: [
    'yol-elemanlari.yol-elemanlari', 'yol-cevre.yol-elemanlari', 'yol-elemanlari.hiz-siniri-ve-hiz-rejimi', 'yol-elemanlari.yolun-sinifi', 'yol-cevre.yolun-sinifi',
    'yol-elemanlari.gun-durumu', 'yol-cevre.gun-durumu', 'yol-elemanlari.saat-dakika', 'yol-cevre.saat-dakika',
  ].map((targetFactorId) => ({ targetFactorId, suggest: 'suggestIstatistik' })),
  settingsSchema: 'istatistikRisk{referansOranlar[], agUzunlukKm, agOYKaza, agOlumluKaza, agirlik, alfa, k, sureklilikIsareti, qcKullan, sigmaQ, kesimUzunlukKm, varsayilanYil, ebKullan, ebK0, siklikEsikleri[], matris, zaman, gunDurumuEslemesi, hizFarkEsigi, oneriV1Durum, metinler}',
  reportSections: [{ id: IR_MODUL_ID, title: 'Kaza Yeri İstatistiği ve Risk Değerlendirmesi', after: 'yer-zaman' }],
  goldenTests: 'tests/golden/istatistik-risk.test.ts',
}

const KOSULLU = new Set(['yol-elemanlari.yol-elemanlari', 'yol-cevre.yol-elemanlari', 'yol-elemanlari.hiz-siniri-ve-hiz-rejimi'])

export const istatistikRiskModule: ModuleDefinition = {
  manifest,
  Page: IrPage,
  ReportSection: IrReportSection,
  raporModeli: irRaporModeli,
  rapordaMi: (c) => irRaporVar(c),
  suggest: ({ caseData, settings, def }) => {
    const { g, r, ayar } = irCozumle(caseData, settings)
    const risk = riskVerisi(caseData)
    const temel = { moduleId: manifest.id, moduleVersion: manifest.version, title: 'İstatistik ve Risk modülü önerisi' }
    /** Önerilen İnceleme Durumu: yalnız v1 kartlarında, profilde ETKEN'e eşlenmiyorsa (en fazla İNCELENMELİ). ST-02 kartlarında derece bilirkişinindir. */
    const durum = (): string | undefined => {
      if (def.template === 'st02' || !ayar.oneriV1Durum) return undefined
      const prof = effectiveProfiles(settings).get(def.statusProfile)
      const d = prof ? decideStatus(prof, ayar.oneriV1Durum).durum : ''
      return d === 'İNCELENMELİ' || d === 'ETKEN DEĞİL' ? ayar.oneriV1Durum : undefined
    }
    let s: ModuleSuggestion | null = null
    if (def.id.endsWith('.yol-elemanlari')) {
      if (!(r.rqc?.asilanlar.length || risk.kgmKaraNokta === 'Evet')) return null
      const metin = risk.kgmKaraNokta === 'Evet'
        ? `Kesimin KGM kara nokta listesinde yer aldığı ${String(risk.kgmKaraNoktaBelge ?? '').trim() || 'kurum yazısı'} ile tespit edilmiştir; "kaza geçmişi" ölçütü bakımından yol elemanları (bariyer vb.) yükümlülüğü incelenmelidir.`
        : `Kesimde KGM Oran–Kalite–Kontrol ölçütlerinden ${r.rqc!.asilanlar.join(', ')} aşılmaktadır (R = ${fmt(r.oran?.R)}, R_c = ${fmt(r.rqc!.Rc)}); "kaza geçmişi" ölçütü bakımından yol elemanları yükümlülüğü incelenmelidir. Bu istatistiksel bir göstergedir, nedensellik kurmaz.`
      s = { ...temel, incelemeDurumu: durum(), muteala: metin, summary: metin, details: [{ label: 'R', value: fmt(r.oran?.R) }, { label: 'R_c', value: fmt(r.rqc?.Rc) }, { label: 'n / A_c', value: r.rqc ? `${r.sayilar?.n} / ${fmt(r.rqc.Ac, 2)}` : '—' }, { label: 'KGM kaydı', value: risk.kgmKaraNokta || 'Sorulmadı' }] }
    } else if (def.id === 'yol-elemanlari.hiz-siniri-ve-hiz-rejimi') {
      if (!r.hiz || r.hiz.fark <= ayar.hizFarkEsigi) return null
      const metin = `KGM trafik sayımında kesimdeki %85'lik hız ${fmt(r.hiz.v85, 0)} km/s, azami hız ${fmt(r.hiz.azami, 0)} km/s'dir (fark +${fmt(r.hiz.fark, 0)} km/s); hız sınırı ile fiilî hız rejimi uyumu incelenmelidir.`
      s = { ...temel, incelemeDurumu: durum(), muteala: metin, summary: metin, details: [{ label: 'V85', value: `${fmt(r.hiz.v85, 0)} km/s` }, { label: 'Azami hız', value: `${fmt(r.hiz.azami, 0)} km/s` }, { label: 'Fark', value: `+${fmt(r.hiz.fark, 0)} km/s` }] }
    } else if (def.id.endsWith('.yolun-sinifi')) {
      if (g.yogt === null) return null
      const metin = `Kesimin YOGT'si ${fmt(g.yogt, 0)} taşıt/gün${g.agirTasitPct !== null ? `, ağır taşıt oranı %${fmt(g.agirTasitPct, 0)}` : ''}${r.oran ? `; kaza oranı referansın ${fmt(r.oran.endeks, 2)} katı` : ''} (kaynak: ${g.yogtKaynagi}).`
      s = { ...temel, muteala: metin, summary: metin, details: [{ label: 'YOGT', value: fmt(g.yogt, 0) }, { label: 'Ağır taşıt', value: g.agirTasitPct !== null ? `%${fmt(g.agirTasitPct, 0)}` : '—' }, { label: 'Oran endeksi', value: r.oran ? fmt(r.oran.endeks, 2) : '—' }] }
    } else if (def.id.endsWith('.gun-durumu')) {
      const gi = r.zaman.gunIsigi
      if (!gi) return null
      const metin = `KGM ağında ${ayar.zaman.yil} yılında ölümlü-yaralanmalı kazaların %${fmt(gi.pay)}'i ${gi.ad.toLocaleLowerCase('tr-TR')} koşulunda gerçekleşmiş, kaza başına ölü sayısı ${fmt(gi.oluOran, 3)} olmuştur (gündüz ${fmt(gi.gunduzOluOran, 3)}). Bağlam bilgisidir.`
      s = { ...temel, muteala: metin, summary: metin, details: [{ label: 'Gün ışığı', value: gi.ad }, { label: 'Kaza payı', value: `%${fmt(gi.pay)}` }, { label: 'Ölü / kaza', value: fmt(gi.oluOran, 3) }] }
    } else if (def.id.endsWith('.saat-dakika')) {
      const { ay, gun } = r.zaman
      if (!ay || !gun) return null
      const metin = `Kaza ${ay.ad} ayında, ${gun.ad} günü meydana gelmiştir; KGM ağında ölümlü-yaralanmalı kazaların %${fmt(ay.pay)}'i bu ayda, %${fmt(gun.pay)}'i bu günde gerçekleşmiştir (${ayar.zaman.kaynak}). Saat dağılımı için kaynak ${ayar.zaman.saat.length ? 'tanımlı' : 'yok'}.`
      s = { ...temel, muteala: metin, summary: metin, details: [{ label: 'Ay endeksi', value: fmt(ay.endeks, 2) }, { label: 'Gün endeksi', value: fmt(gun.endeks, 2) }, ...(r.siklik && Number.isFinite(r.siklik.T) ? [{ label: 'Tekrarlanma', value: sureMetni(r.siklik.T) }] : [])] }
    }
    if (s && !KOSULLU.has(def.id)) delete s.incelemeDurumu
    return s
  },
}
