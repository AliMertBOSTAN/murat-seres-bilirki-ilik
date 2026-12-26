/**
 * Kartın durumunu hangi seçim belirler?
 *
 * Kartın kural profili söyler: girdisi `nedensellikDerecesi` olan profil (st02) nedensellik derecesine, diğerleri İnceleme
 * Durumu'na bakar. 22.12.2026'dan beri sürücü, yolcu, yaya, Araç Ek Tespitleri ve 2.2 Saat / Dakika kartları da st02
 * profilindedir; bu kartlarda İnceleme Durumu bulgu olarak kalır. O karardan önce alınmış raporun sureti `oncekiKural` ile
 * değerlendirilir: suret, üretildiği günkü durumları gösterir.
 */
import type { CaseData } from '@/model/case'
import type { EngineSettings, FactorDef, FactorResult, StatusProfile } from './types'
import { eqTR } from './excel-compat'

/**
 * 26.12.2026: nedensellik derecesi "Aranmadı" — olayla illiyet bağına işaret eden bulgu bulunmadığı için araştırılmayan husus.
 * Durumu ÖZEL İNCELEMELİ'dir (gri); raporda kendi durum filtresi vardır. Belirlenemedi'den farkı: orada araştırma yapılmış, veri yetmemiştir.
 */
export const ARANMADI_DERECESI = {
  ad: 'Aranmadı',
  teknikTanim: 'Olayla illiyet bağı bulunduğuna işaret eden bir bulguya rastlanmadığından araştırılmamıştır',
  uygulama: 'İlliyet bağının bulunmadığı yönünde kesin bir tespit niteliği taşımaz',
}
export const OZEL_INCELEMELI = 'ÖZEL İNCELEMELİ'
/** Kartta seçilebilen dereceler. "Aranmadı", karttan önce eklenmiş etkenlerde ve yöneticinin eski listesinde yoksa sona eklenir. */
export const dereceSecenekleri = (adlar: readonly string[]): string[] => (adlar.some((x) => eqTR(x, ARANMADI_DERECESI.ad)) ? [...adlar] : [...adlar, ARANMADI_DERECESI.ad])

export type DurumGirdisi = FactorResult['durumGirdisi']
export const profilGirdisi = (p: Pick<StatusProfile, 'input'> | undefined): DurumGirdisi => (p?.input === 'nedensellikDerecesi' ? 'derece' : 'inceleme')

/** Kartta geçerli profil. Ayarlardaki ortak profil (birleşik) yalnız aynı seçime bakan kartlara uygulanır: derece kartına İnceleme Durumu kuralı uygulanamaz. */
export function gecerliProfil(def: Pick<FactorDef, 'statusProfile'>, profiles: Map<string, StatusProfile>, settings?: Pick<EngineSettings, 'statusProfileOverride'>): StatusProfile | undefined {
  const kendi = profiles.get(def.statusProfile)
  const ortak = settings?.statusProfileOverride ? profiles.get(settings.statusProfileOverride) : undefined
  return ortak && (!kendi || profilGirdisi(ortak) === profilGirdisi(kendi)) ? ortak : kendi
}

/** Kartın 22.12.2026 öncesindeki (Excel) kuralıyla tanımı */
export function oncekiKuralla(def: FactorDef): FactorDef {
  const o = def.oncekiKural
  if (!o) return def
  return { ...def, statusProfile: o.statusProfile, ekDosya: { ...def.ekDosya, on: undefined, hideWhen: undefined, showWhen: undefined, ...o.ekDosya } }
}
/** Dosya, derece kuralından önce alınmış bir raporun sureti mi? */
export const oncekiKuralMi = (c: Pick<CaseData, 'rapor'>): boolean => c.rapor?.durumKurali === 'inceleme'

/** İnceleme Durumu seçilmiş ama durumu belirleyen nedensellik derecesi seçilmemiş kart: durum boş kalır, bilirkişi derece seçmelidir */
export const dereceBekliyor = (r: Pick<FactorResult, 'durumGirdisi' | 'durumSecimi' | 'incelemeDurumu' | 'st02'>): boolean =>
  r.durumGirdisi === 'derece' && !r.st02 && !r.durumSecimi && !!r.incelemeDurumu

/** "Aranmadı" kartı raporda kısa / gizli tutulur; durumu derece belirleyen kart ETKEN ya da İNCELENMELİ ise yine tam yazılır.
 *  ÖZEL İNCELEMELİ kartı bu ayar değil raporun durum filtresi gösterir / gizler. */
export const aranmadiKarti = (r: Pick<FactorResult, 'durumGirdisi' | 'incelemeDurumu' | 'durum'>): boolean =>
  eqTR(r.incelemeDurumu, 'Aranmadı') && !(r.durumGirdisi === 'derece' && ['ETKEN', 'İNCELENMELİ', OZEL_INCELEMELI].includes(r.durum))
