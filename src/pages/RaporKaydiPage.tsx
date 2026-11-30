/**
 * Geçmiş raporun salt okunur görünümü (/hesabim/rapor/:id): sunucudaki dondurulmuş kopya, rapor önizlemesinin
 * aynı dizgisiyle gösterilir. Kopya düzenlenen dosya deposuna (caseStore / IndexedDB) yüklenmez.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { normalizeCase, type CaseData } from '@/model/case'
import { raporGetir, type RaporKaydi } from '@/lib/raporKayitlari'
import { RaporOnizleme } from './RaporOnizlemePage'
import { PageHeader } from '@/ui/primitives'

export function RaporKaydiPage() {
  const { id = '' } = useParams()
  const token = useAuthStore((s) => s.user?.token)
  const [veri, setVeri] = useState<{ kayit: RaporKaydi; case: CaseData } | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  useEffect(() => {
    if (!token) return
    let iptal = false
    setVeri(null); setHata(null)
    void raporGetir(token, id).then((r) => {
      if (iptal) return
      if (r.ok) setVeri(r.veri)
      else setHata(r.yok ? 'Rapor kaydı bulunamadı.' : r.message)
    })
    return () => { iptal = true }
  }, [token, id])
  // Derin kopya + eksik alanları tamamla (dondurulmuş veri hiçbir yerde değiştirilmez)
  const c = useMemo(() => (veri ? normalizeCase(JSON.parse(JSON.stringify(veri.case)) as Partial<CaseData>) : null), [veri])

  if (hata) return <div><PageHeader title="Geçmiş Rapor" /><p role="alert" className="kart p-4 text-sm text-gri">{hata} <Link to="/hesabim" className="text-lacivert underline">Hesabım'a dön</Link></p></div>
  if (!veri || !c) return <div className="p-8 text-sm text-gri">Yükleniyor…</div>
  return <RaporOnizleme c={c} salt={{ kayit: veri.kayit }} />
}
