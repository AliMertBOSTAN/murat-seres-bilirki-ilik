/**
 * Dosyanın süreçteki aşaması (sağ üstteki durum). Aktörler, aşamalar ve gelecek roller: docs/aktorler-ve-dosya-asamalari.md
 *  - Aşama seçilmemişse dosyadan anlaşılır: bilirkişiye atanmış ya da inceleme kartı doldurulmuşsa "Bilirkişi incelemesinde", değilse "Veri girişi".
 *  - "Rapor hazır" ve sonrası kendiliğinden gelmez: çıktı almak raporun bittiğini göstermez, kararı bilirkişi verir.
 *  - Seçim dosyanın içinde durur (case.surec); rapora ve hesaba girmez.
 */
import type { CaseData } from '@/model/case'
import { tutanakMi } from './raporTuru'
import { veriGirisiMi } from './yetki'

export type Asama = 'veri' | 'tutanak' | 'inceleme' | 'hazir' | 'mahkemede' | 'ek-rapor'
export interface SurecKaydi { asama: Asama; tarih: string; kim?: string }
/** Eskiden yeniye; son kayıt geçerli aşamadır */
export interface Surec { gecmis: SurecKaydi[] }

export const ASAMALAR: { id: Asama; ad: string; kisa: string; aciklama: string }[] = [
  { id: 'veri', ad: 'Veri girişi', kisa: '1/5', aciklama: 'Kaza bilgileri, fotoğraflar ve kroki giriliyor.' },
  { id: 'tutanak', ad: 'Tutanak hazırlandı', kisa: '2/5', aciklama: 'Veri girişi bitti; dosya bilirkişiye gönderilebilir.' },
  { id: 'inceleme', ad: 'Bilirkişi incelemesinde', kisa: '3/5', aciklama: 'Bilirkişi kartları, hesapları ve kusur oranlarını dolduruyor.' },
  { id: 'hazir', ad: 'Rapor hazır', kisa: '4/5', aciklama: 'Bilirkişi raporu tamamladı.' },
  { id: 'mahkemede', ad: 'Mahkemede', kisa: '5/5', aciklama: 'Rapor mahkemeye sunuldu.' },
  { id: 'ek-rapor', ad: 'Ek rapor bekleniyor', kisa: 'Ek', aciklama: 'Mahkeme ek rapor istedi; dosya yeniden bilirkişide.' },
]
export const asamaAdi = (c: CaseData, id: Asama) => (id === 'tutanak' && !tutanakMi(c) ? 'Veri girişi tamamlandı' : ASAMALAR.find((a) => a.id === id)!.ad)

type Dosya = CaseData & { surec?: Surec; atama?: { atanmaTarihi?: string } }
const gecmisi = (c: CaseData): SurecKaydi[] => { const g = (c as Dosya).surec?.gecmis; return Array.isArray(g) ? g.filter((k) => ASAMALAR.some((a) => a.id === k?.asama)) : [] }

export function dosyaAsamasi(c: CaseData): { asama: Asama; tarih?: string; otomatik: boolean } {
  const son = gecmisi(c).at(-1), atama = (c as Dosya).atama
  if (atama && (!son || son.asama === 'veri' || son.asama === 'tutanak') && !(son && atama.atanmaTarihi && son.tarih > atama.atanmaTarihi)) return { asama: 'inceleme', tarih: atama.atanmaTarihi, otomatik: true }
  if (son) return { asama: son.asama, tarih: son.tarih, otomatik: false }
  return { asama: !tutanakMi(c) && c.factorEntries.length > 0 ? 'inceleme' : 'veri', otomatik: true }
}
/** Aşamaya en son ne zaman geçildi */
export const asamaTarihi = (c: CaseData, id: Asama): string | undefined => gecmisi(c).findLast((k) => k.asama === id)?.tarih ?? (id === 'inceleme' ? (c as Dosya).atama?.atanmaTarihi : undefined)
export const asamayaAl = (c: CaseData, asama: Asama, kim?: string, tarih = new Date().toISOString()): Surec => ({ gecmis: [...gecmisi(c), { asama, tarih, ...(kim ? { kim } : {}) }] })

/** Raporu tamamlama ve sonrası bilirkişinin ve yöneticinindir; veri girişi rolü yalnız kendi aşamalarını seçer */
export function asamaSecebilir(u: Parameters<typeof veriGirisiMi>[0], asama: Asama): boolean {
  if (!u) return false
  if (asama === 'veri' || asama === 'tutanak') return true
  if (veriGirisiMi(u)) return false
  return u.role === 'admin' || u.rol !== 'personel' || asama === 'inceleme'
}
