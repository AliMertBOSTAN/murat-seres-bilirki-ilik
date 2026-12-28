import { useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'
import { oturumBilgisi } from '@/lib/central'
import { syncFromCentral } from '@/lib/centralSync'

/**
 * Açılışta ve sekmeye dönüşte oturumu denetler (silinen / pasif / süresi dolmuş kullanıcı çıkarılır; güncel rol, mahkeme ve PDF hakkı
 * oturuma işlenir) ve yayımlı ayarları okur; ayarlar ayrıca 5 dakikada bir okunur. `ek`: aynı anlarda yapılacak başka iş (sabit işlev).
 */
export function useOturumDenetimi(ek?: () => unknown) {
  useEffect(() => {
    const denetle = () => {
      const u = useAuthStore.getState().user
      if (u) void oturumBilgisi(u.token).then((r) => {
        // Son rapor hakkıyla kapanan hesap: bulunulan sayfa açık kalır, çıkış sayfa değişince (AppShell)
        if (!r.gecerli) { if (!useAuthStore.getState().bekleyenCikis) useAuthStore.getState().logout(r.hata ?? 'Oturum sona erdi.') }
        else if (r.bilgi) useAuthStore.getState().sinirlariGuncelle(r.bilgi)
      })
    }
    void syncFromCentral(); ek?.(); denetle()
    const onFocus = () => { if (document.visibilityState === 'visible') { void syncFromCentral(); ek?.(); denetle() } }
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('focus', onFocus)
    const t = setInterval(() => void syncFromCentral(), 5 * 60 * 1000)
    return () => { document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('focus', onFocus); clearInterval(t) }
  }, [ek])
}
