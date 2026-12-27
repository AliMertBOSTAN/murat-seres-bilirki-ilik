/**
 * Rapor bölümlerinin menü sırası ve numarası — sol menü ile sayfalardaki "sonraki bölüm" düğmeleri aynı listeyi kullanır.
 * Sıra rapordaki sıradır: Açıklamalar → 1. Yer ve zaman → 2. Yol ve çevre → 3. Araçlar (alt: araç ek tespitleri) →
 * 4. Sürücüler → 5. Yolcular → 6. Yayalar → 7. Kurumlar → 8. Kuruluşlar → 9. Normatif Kurallar → 10. Kazadan Kaçınma Senaryoları →
 * (yönetici bölümleri) → 11. Suçun Nevi ve Kaza Hareketleri → 12. Tespit, Kanaat ve Kusur Oranları → 13. Ek Bilirkişiler → Sonuç Özeti.
 * Numara sıradan verilir: kapatılan modülün ardındakiler kayar. Raporda yalnız rapora giren bölümler sayılır (lib/raporNumara).
 */
import { EK_BILIRKISI_YOLU } from '@/lib/ekBilirkisi'
import { GROUP_META } from '@/content'
import { groupBase } from '@/engine/routes'
import { TARAF_AYARI } from '@/modules/kurum-tespit/veri'
import { tutanakMi, tutanakYoluAcik } from '@/lib/raporTuru'
import type { CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'

export interface NavItem { to: string; label: string; sheet?: string; badge?: string; /** kayıt sayısı rozeti (ör. 3 araç) */ sayi?: number; /** alt öğe (girintili) */ alt?: boolean }

export const KUSUR_YOLU = '/modul/sorumluluk'
export const SUCUN_NEVI_YOLU = '/modul/sucun-nevi'
export const NORMATIF_YOLU = '/analiz/normatif'
export const KACINMA_YOLU = '/modul/kacinma'
const KISI_ALT = [['surucu', 'Sürücü'], ['yaya', 'Yaya'], ['yolcu', 'Yolcu'], ['kurum', 'Kurum'], ['kurulus', 'Kuruluş']] as const
const altlar = (yol: string): NavItem[] => KISI_ALT.map(([id, ad]) => ({ to: `${yol}/${id}`, label: ad, alt: true }))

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
    ...Object.values(TARAF_AYARI).filter((t) => settings.enabledModules.includes(t.modul)).map((t) => ({ to: t.yol, label: t.menu })),
    { to: NORMATIF_YOLU, label: 'Normatif Kurallar' }, ...altlar(NORMATIF_YOLU),
    ...(settings.enabledModules.includes('kacinma-mutalaa') ? [{ to: KACINMA_YOLU, label: 'Kazadan Kaçınma Senaryoları' }, ...altlar(KACINMA_YOLU)] : []),
    // Yöneticinin bilgi bankasına eklediği bölümler (Ayarlar › Bilgi Bankası › Bölümler)
    ...settings.customGroups.map((g): NavItem => { const kind = g.perEntity ? KIND[g.perEntity] : null; return { to: kind ? `/analiz/grup/${g.id}/1` : `/analiz/grup/${g.id}`, label: g.title.replace(/^\s*\d+(\.\d+)*\.?\s*/, ''), sayi: kind && c[kind].length > 1 ? c[kind].length : undefined, badge: 'yeni' } }),
  ]
  // Kusur oranları ve mütalaa (modules/sorumluluk): raporda Sonuç'tan hemen önce
  if (settings.enabledModules.includes('sorumluluk')) numarali.push({ to: SUCUN_NEVI_YOLU, label: 'Suçun Nevi ve Kaza Hareketleri' }, { to: KUSUR_YOLU, label: 'Tespit, Kanaat ve Kusur Oranları' })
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
  // Tutanakta analiz sayfaları kapalı: modülden sonra önizlemeye gidilir
  if (tutanakMi(c) && !tutanakYoluAcik(yol)) return { to: '/rapor/onizleme', label: 'Tutanak Önizleme' }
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
