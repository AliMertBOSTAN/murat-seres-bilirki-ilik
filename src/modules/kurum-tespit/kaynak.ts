/**
 * Kurumlar / Kuruluşlar'a tek tıkla eklenebilecek adlar:
 *  - dosyada adı geçenler: Kazadan Kaçınma › Sorumlu kurum, Normatif Kurallar › Sorumlu kurum
 *  - kaza ilinin ve ilçesinin yetkilileri: yöneticinin düzenlediği "Yer → yetkili" listesi (kusur:tespit-yetkili). Satır biçimi "Ad: kapsam";
 *    kapsam il adları, "her il", "büyükşehir" ya da "büyükşehir dışı". Adda {il} ve {ilçe} kullanılabilir.
 * Yalnız öneridir; bilirkişi eklemeden dosyaya yazılmaz.
 */
import ilIlce from '@data/reference/il-ilce.json'
import { foldTR } from '@/engine/yerlesim'
import { NORMATIF, normalizeVeri } from '@/engine/normatif'
import { kusurMetni } from '@/lib/kusurMetinleri'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { kimlik } from './kimlik'
import { doldur, kayitlari } from './compute'
import type { TespitTarafi } from './veri'

export interface KurumAdayi { ad: string; birim?: string; not?: string; kaynak: string; yer: boolean }
const ILLER = (ilIlce as unknown as { data: Record<string, string[]> }).data
const anahtar = (x: unknown) => foldTR(String(x ?? '').replace(/\s+/g, ' '))
const KURULUS_LISTELERI = new Set(['cvnk-elektrik-panosu', 'cvnk-ptt-panosu'])
/** Büyükşehir belediyesi olan illerde "Merkez" ilçesi yoktur */
export const buyuksehirMi = (il: string) => !!ILLER[il] && !ILLER[il].includes('Merkez')

/** "Ad: Ankara, İstanbul (Avrupa yakası)" → bu ile uyuyorsa ad ve parantez içi not */
export function yetkiliSatiri(satir: string, il: string): { ad: string; not?: string } | null {
  const i = satir.lastIndexOf(':')
  const ad = (i < 0 ? satir : satir.slice(0, i)).trim(), kapsam = i < 0 ? 'her il' : satir.slice(i + 1)
  if (!ad) return null
  for (const p of kapsam.split(',')) {
    const not = /\(([^)]*)\)/.exec(p)?.[1].trim(), k = anahtar(p.replace(/\([^)]*\)/g, ''))
    if (k === anahtar('her il') || k === anahtar(il) || (k === anahtar('büyükşehir') && buyuksehirMi(il)) || (k === anahtar('büyükşehir dışı') && !buyuksehirMi(il))) return { ad, ...(not ? { not } : {}) }
  }
  return null
}

export function kurumAdaylari(c: CaseData, s: Pick<Settings, 'listOverrides'>, taraf: TespitTarafi): KurumAdayi[] {
  const out: KurumAdayi[] = [], var_ = new Set(kayitlari(c, taraf).map((r) => kimlik(c, taraf, r.ad)))
  const ekle = (a: KurumAdayi) => { const k = kimlik(c, taraf, a.ad); if (k && !var_.has(k)) { var_.add(k); out.push(a) } }
  const kac = (c.modules['kacinma-mutalaa'] as { kurumlar?: { tur?: string; kurum?: string; sube?: string }[] } | undefined)?.kurumlar ?? []
  for (const k of kac) if ((k.tur ?? 'kurum') === taraf) ekle({ ad: String(k.kurum ?? '').trim(), birim: String(k.sube ?? '').trim() || undefined, kaynak: 'Kazadan Kaçınma', yer: false })
  const kayit = normalizeVeri('dosya', (c as unknown as { normatif?: unknown }).normatif).kayit ?? {}
  for (const l of NORMATIF.listeler) if (l.sorumluKurum && KURULUS_LISTELERI.has(l.id) === (taraf === 'kurulus')) ekle({ ad: String(kayit[l.id]?.sorumluKurum ?? '').trim(), kaynak: `Normatif Kurallar › ${l.ad}`, yer: false })
  const il = Object.keys(ILLER).find((x) => anahtar(x) === anahtar(c.dosya.il))
  if (il) {
    const ilce = String(c.dosya.ilce ?? '').trim(), ilceAdi = anahtar(ilce) === 'merkez' || anahtar(ilce) === anahtar('Merkez') ? il : ilce
    for (const satir of kusurMetni(s.listOverrides, 'tespit-yetkili', taraf)) {
      const y = yetkiliSatiri(satir, il)
      if (y && !(y.ad.includes('{ilçe}') && !ilceAdi)) ekle({ ...y, ad: doldur(y.ad, { il, ilçe: ilceAdi }), kaynak: [il, ilce].filter(Boolean).join(' / '), yer: true })
    }
  }
  return out
}
