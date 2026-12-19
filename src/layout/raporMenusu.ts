/**
 * Rapor bölümlerinin menü sırası ve numarası — sol menü ile sayfalardaki "sonraki bölüm" düğmeleri aynı listeyi kullanır.
 * Sıra rapordaki sıradır: Açıklamalar → 1. Yer ve zaman → 2. Yol ve çevre → 3. Araçlar (alt: araç ek tespitleri) →
 * 4. Sürücüler → 5. Yolcular → 6. Yayalar → (yönetici bölümleri) → Kusur Oranları ve Mütalaa → Ek Bilirkişiler → Sonuç Özeti.
 */
import { EK_BILIRKISI_YOLU } from '@/lib/ekBilirkisi'
import { GROUP_META } from '@/content'
import { groupBase } from '@/engine/routes'
import type { CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'

export interface NavItem { to: string; label: string; sheet?: string; badge?: string; /** kayıt sayısı rozeti (ör. 3 araç) */ sayi?: number; /** alt öğe (girintili) */ alt?: boolean }

export const KUSUR_YOLU = '/modul/sorumluluk'

type Ayarlar = ReturnType<typeof useSettingsStore.getState>['settings']
const KIND: Record<string, 'araclar' | 'suruculer' | 'yolcular' | 'yayalar'> = { arac: 'araclar', surucu: 'suruculer', yolcu: 'yolcular', yaya: 'yayalar' }
const MENU_GRUPLARI: { g: string; ad: string; alt?: boolean }[] = [
  { g: 'yol-elemanlari', ad: 'Yol ve Çevre Elemanları' }, { g: 'arac-st02', ad: 'Araçlar' }, { g: 'arac', ad: 'Araç Ek Tespitleri', alt: true },
  { g: 'surucu', ad: 'Sürücüler' }, { g: 'yolcu', ad: 'Yolcular' }, { g: 'yaya', ad: 'Yayalar' },
]

export function raporMenusu(c: CaseData, settings: Ayarlar): NavItem[] {
  const groupItem = (g: string, ad: string, alt?: boolean): NavItem | null => {
    const meta = GROUP_META.find((x) => x.group === g)
    if (!meta || meta.count === meta.drafts) return null
    if (meta.legacy && !settings.showLegacy) return null
    const kind = meta.perEntity ? KIND[meta.perEntity] : null
    const base = groupBase(g)
    return { to: kind ? `${base}/1` : base, label: ad, alt, sayi: kind && c[kind].length > 1 ? c[kind].length : undefined, badge: meta.template === 'st02' && meta.sheet !== '3.' ? 'hazırlanıyor' : undefined }
  }
  const numarali: NavItem[] = [
    { to: '/analiz/yer-istatistik', label: 'Kazanın Yeri, Zamanı ve İstatistik' },
    ...MENU_GRUPLARI.map((x) => groupItem(x.g, x.ad, x.alt)).filter((x): x is NavItem => !!x),
    // Yöneticinin bilgi bankasına eklediği bölümler (Ayarlar › Bilgi Bankası › Bölümler)
    ...settings.customGroups.map((g): NavItem => { const kind = g.perEntity ? KIND[g.perEntity] : null; return { to: kind ? `/analiz/grup/${g.id}/1` : `/analiz/grup/${g.id}`, label: g.title.replace(/^\s*\d+(\.\d+)*\.?\s*/, ''), sayi: kind && c[kind].length > 1 ? c[kind].length : undefined, badge: 'yeni' } }),
  ]
  // Kusur oranları ve mütalaa (modules/sorumluluk): raporda Sonuç'tan hemen önce
  if (settings.enabledModules.includes('sorumluluk')) numarali.push({ to: KUSUR_YOLU, label: 'Kusur Oranları ve Mütalaa' })
  numarali.push({ to: EK_BILIRKISI_YOLU, label: 'Ek Bilirkişiler' })
  let no = 0
  return [
    { to: '/rapor/aciklamalar', label: 'Açıklamalar' },
    ...numarali.map((it) => (it.alt ? it : { ...it, label: `${++no}. ${it.label}` })),
    { to: '/sonuc', label: 'Sonuç Özeti' },
  ]
}

/** Menüdeki bir rapor bölümü (yol önekiyle bulunur; ör. '/analiz/yer-istatistik' → "1. Kazanın Yeri, Zamanı ve İstatistik") */
export function useRaporBolumu(to: string): { to: string; label: string } {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const yol = to.split('#')[0]
  const it = raporMenusu(c, settings).find((x) => x.to === yol || x.to.replace(/\/1$/, '') === yol)
  return { to, label: it?.label ?? to }
}

/** Bir rapor sayfasından sonraki bölüm (menü sırasıyla); son bölümden sonra Rapor Önizleme */
export function useSonrakiRaporBolumu(yol: string): { to: string; label: string } {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const liste = raporMenusu(c, settings)
  const tabani = (to: string) => to.replace(/\/\d+$/, '')
  const i = liste.findIndex((x) => tabani(x.to) === tabani(yol))
  const s = i >= 0 ? liste[i + 1] : undefined
  return s ? { to: s.to, label: s.label } : { to: '/rapor/onizleme', label: 'Rapor Önizleme' }
}
