/** Hakim / hakime oturumunun çerçevesi: yalnız Mahkeme Dosyaları ve Hesabım. Dosya deposu, eşitleme ve veri girişi menüsü yüklenmez. */
import { useEffect } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { korumaUygula } from '@/lib/baskiKorumasi'
import { rolEtiketi, yolIzinli } from '@/lib/yetki'
import { MAHKEME_YOLU } from '@/lib/mahkemeEkrani'
import { cn } from '@/ui/cn'
import { useOturumDenetimi } from './useOturumDenetimi'

const baglanti = ({ isActive }: { isActive: boolean }) => cn('flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-white/10', isActive && 'bg-white/15 font-semibold')

export function HakimKabuk() {
  const user = useAuthStore((s) => s.user), logout = useAuthStore((s) => s.logout), navigate = useNavigate(), loc = useLocation()
  useOturumDenetimi()
  useEffect(() => { korumaUygula(true); return () => korumaUygula(false) }, [])
  if (!yolIzinli(user, loc.pathname)) return <Navigate to={MAHKEME_YOLU} replace />
  return (
    <div className="flex h-full flex-col">
      <header className="no-print flex flex-wrap items-center gap-x-4 gap-y-1 bg-lacivert px-3 py-2 text-white sm:px-6">
        <img src="/brand/logo-kucuk.jpg" alt="ST Bilirkişilik" className="h-10 w-10 rounded-md bg-white/90 object-contain p-0.5" />
        <div className="mr-auto min-w-0">
          <div className="font-display text-lg font-semibold leading-none tracking-wide">SERESLER</div>
          <div className="text-[11px] text-white/80" data-testid="oturum">{rolEtiketi(user)} · {user?.username}</div>
        </div>
        <button type="button" className="flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-white/10 sm:order-last" onClick={() => { logout(); navigate('/giris', { replace: true }) }}>Çıkış</button>
        <nav className="flex gap-1 max-sm:w-full" aria-label="Sayfalar">
          <NavLink to={MAHKEME_YOLU} className={baglanti}>Mahkeme Dosyaları</NavLink>
          <NavLink to="/hesabim" className={baglanti}>Hesabım</NavLink>
        </nav>
      </header>
      <main className="scroll-thin flex-1 overflow-y-auto px-4 py-5 lg:px-8"><div className="mx-auto max-w-6xl"><Outlet /></div></main>
    </div>
  )
}
