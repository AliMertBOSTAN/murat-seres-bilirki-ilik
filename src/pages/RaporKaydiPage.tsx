/**
 * Geçmiş raporun salt okunur görünümü: sunucudaki dondurulmuş kopya, rapor önizlemesinin aynı dizgisiyle gösterilir.
 *   /hesabim/rapor/:id                 — kendi kaydı
 *   /ayarlar/rapor/:kullanici/:id      — yönetici denetimi (başka kullanıcının, silinmiş olsa da)
 * Kopya düzenlenen dosya deposuna (caseStore / IndexedDB) yüklenmez; "dosyaya yükle" / "kopya olarak aç" yoktur.
 * Yeniden baskı yalnız SURET olarak (sunucu izniyle, hak düşmeden, her sayfada SURET işaretiyle).
 */
import { suretIcin } from '@/lib/veriTablolari'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { normalizeCase, type CaseData } from '@/model/case'
import { raporGetir, type RaporKaydi } from '@/lib/raporKayitlari'
import { RaporOnizleme } from './RaporOnizlemePage'
import { PageHeader } from '@/ui/primitives'

export function RaporKaydiPage() {
  const { id = '', kullanici } = useParams()
  const user = useAuthStore((s) => s.user)
  const adminToken = useSettingsStore((s) => s.adminToken)
  // Yönetici görünümünde yönetici token'ı (Ayarlar'ın kullandığı) — yoksa oturum token'ı
  const token = kullanici ? (adminToken ?? user?.token) : user?.token
  const [veri, setVeri] = useState<{ kayit: RaporKaydi; case: CaseData } | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  useEffect(() => {
    if (!token) return
    let iptal = false
    setVeri(null); setHata(null)
    void raporGetir(token, id, kullanici).then((r) => {
      if (iptal) return
      if (r.ok) setVeri(r.veri)
      else setHata(r.yok ? 'Rapor kaydı bulunamadı.' : r.message)
    })
    return () => { iptal = true }
  }, [token, id, kullanici])
  // Derin kopya + eksik alanları tamamla (dondurulmuş veri hiçbir yerde değiştirilmez)
  const c = useMemo(() => (veri ? suretIcin(normalizeCase(JSON.parse(JSON.stringify(veri.case)) as Partial<CaseData>)) : null), [veri])
  const geri = kullanici ? <Link to="/ayarlar/kullanicilar" className="text-lacivert underline">Kullanıcılar'a dön</Link> : <Link to="/hesabim" className="text-lacivert underline">Hesabım'a dön</Link>

  if (hata) return <div><PageHeader title="Geçmiş Rapor" /><p role="alert" className="kart p-4 text-sm text-gri">{hata} {geri}</p></div>
  if (!veri || !c) return <div className="p-8 text-sm text-gri">Yükleniyor…</div>
  return <RaporOnizleme c={c} salt={{ kayit: veri.kayit, user: kullanici ?? null, token }} />
}
