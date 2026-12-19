/** Yalnız yöneticiye: alanın yanında, seçeneklerinin düzenlendiği yere giden kalem */
import { Link } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

export function ListeBaglantisi({ liste, etken, metin }: { liste?: string | null; etken?: string; metin?: string }) {
  const yonetici = useAuthStore((s) => s.user?.role === 'admin')
  if (!yonetici || (!liste && !etken)) return null
  const to = etken ? `/ayarlar/bilgi-bankasi?etken=${encodeURIComponent(etken)}` : `/ayarlar/listeler?liste=${encodeURIComponent(liste!)}`
  return <Link to={to} onClick={(e) => e.stopPropagation()} className="no-print ml-1 text-[11px] font-normal normal-case tracking-normal text-camgobegi hover:underline" title="Bu seçenekleri düzenle (yönetici)" aria-label={metin ? undefined : 'Seçenekleri düzenle'}>✎{metin ? ` ${metin}` : ''}</Link>
}
