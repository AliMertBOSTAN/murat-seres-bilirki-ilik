/** Yalnız yöneticiye: alanın yanında, seçeneklerinin düzenlendiği yere giden kalem */
import { Link } from 'react-router-dom'
import type { KartBolumu } from '@/lib/kartListeleri'
import { kartListeKimligi } from '@/lib/listeKatalogu'
import { useAuthStore } from '@/store/authStore'

const SINIF = 'no-print ml-1 text-[11px] font-normal normal-case tracking-normal text-camgobegi hover:underline'
/** Normatif Kurallar: kural listesinin düzenlendiği ekran (Bilgi Bankası › Normatif kurallar) */
export function NormatifBaglantisi({ liste, metin }: { liste: string; metin?: string }) {
  const yonetici = useAuthStore((s) => s.user?.role === 'admin')
  if (!yonetici) return null
  return <Link to={`/ayarlar/bilgi-bankasi?normatif=${encodeURIComponent(liste)}`} className={SINIF} title="Bu kural listesini düzenle (yönetici)" aria-label={metin ? undefined : 'Kuralları düzenle'}>✎{metin ? ` ${metin}` : ''}</Link>
}

export function ListeBaglantisi({ liste, kart, metin }: { liste?: string | null; /** kartın 6–9. bölüm listelerinden biri */ kart?: { id: string; bolum: KartBolumu }; metin?: string }) {
  const yonetici = useAuthStore((s) => s.user?.role === 'admin')
  if (!yonetici || (!liste && !kart)) return null
  const to = kart ? `/ayarlar/listeler?liste=${encodeURIComponent(kartListeKimligi(kart.id))}&bolum=${kart.bolum}` : `/ayarlar/listeler?liste=${encodeURIComponent(liste!)}`
  return <Link to={to} onClick={(e) => e.stopPropagation()} className={SINIF} title="Bu seçenekleri düzenle (yönetici)" aria-label={metin ? undefined : 'Seçenekleri düzenle'}>✎{metin ? ` ${metin}` : ''}</Link>
}
