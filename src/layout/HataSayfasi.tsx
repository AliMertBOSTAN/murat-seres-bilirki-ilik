import { useEffect } from 'react'
import { useRouteError } from 'react-router-dom'
import { parcaHatasi, surumYenile } from '@/lib/surumYenile'

/** Yönlendirici hata sınırı: yeni sürüm parça hatasında sayfayı kendiliğinden yeniler; diğer hatalarda anlaşılır ekran. */
export function HataSayfasi() {
  const err = useRouteError()
  const surum = parcaHatasi(err)
  useEffect(() => { if (surum) surumYenile() }, [surum])
  return (
    <div className="mx-auto mt-16 max-w-lg rounded-xl border border-krem-200 bg-white p-6 text-center shadow-sm">
      <h1 className="text-xl font-semibold text-lacivert">{surum ? 'Uygulamanın yeni sürümü yayınlandı' : 'Beklenmeyen bir hata oluştu'}</h1>
      <p className="mt-2 text-sm text-gri">{surum ? 'Sayfa yeni sürümle yeniden yükleniyor. Yüklenmezse aşağıdaki düğmeye basın.' : 'Sayfayı yenilemeyi deneyin. Sorun sürerse bu mesajı yöneticiye iletin.'}</p>
      {!surum && <pre className="mt-3 max-h-32 overflow-auto rounded bg-krem p-2 text-left text-[11px] text-gri">{String((err as Error)?.message ?? err)}</pre>}
      <button className="btn-primary mt-4" onClick={() => window.location.reload()}>Sayfayı yenile</button>
    </div>
  )
}
