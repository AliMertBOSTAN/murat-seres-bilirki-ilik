/** Hakim / hakime: sunulan raporun dondurulmuş kopyası (salt okunur), ekleri ve sureti */
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { normalizeCase, type CaseData } from '@/model/case'
import type { EkMeta } from '@/model/ek'
import { hakimMi } from '@/lib/yetki'
import { suretIcin } from '@/lib/veriTablolari'
import { MAHKEME_YOLU, mahkemeEki, mahkemeRaporu } from '@/lib/mahkemeEkrani'
import { ekBlobu, ekKaynagiAyarla } from '@/lib/ekDepo'
import { boyutMetni } from '@/lib/ekler'
import { krokiOku } from '@/lib/kroki/model'
import { download } from '@/lib/io'
import type { RaporKaydi } from '@/lib/raporKayitlari'
import { PageHeader } from '@/ui/primitives'
import { RaporOnizleme } from './RaporOnizlemePage'

export function MahkemeRaporPage() {
  const { sahip = '', caseId = '' } = useParams(), user = useAuthStore((s) => s.user), token = user?.token, hakim = hakimMi(user)
  const [veri, setVeri] = useState<{ kayit: RaporKaydi; case: CaseData } | null>(null), [hata, setHata] = useState<string | null>(null)
  useEffect(() => {
    if (!token || !hakim) return
    let iptal = false
    const d = { sahip, caseId }
    setVeri(null); setHata(null)
    void mahkemeRaporu(token, d).then((r) => {
      if (iptal) return
      if (!r.ok) { setHata(r.message); return }
      ekKaynagiAyarla({ caseId: r.veri.case.id, getir: (id) => mahkemeEki(token, d, id) })
      setVeri(r.veri)
    })
    return () => { iptal = true; ekKaynagiAyarla(null) }
  }, [token, hakim, sahip, caseId])
  const c = useMemo(() => (veri ? suretIcin(normalizeCase(JSON.parse(JSON.stringify(veri.case)) as Partial<CaseData>)) : null), [veri])

  if (!hakim) return <Navigate to="/dosya/giris" replace />
  if (hata) return <div><PageHeader title="Rapor" /><p role="alert" className="kart p-4 text-sm text-gri">{hata} <Link to={MAHKEME_YOLU} className="text-lacivert underline">Dosyalara dön</Link></p></div>
  if (!veri || !c) return <div className="p-8 text-sm text-gri">Yükleniyor…</div>
  return <RaporOnizleme c={c} salt={{ kayit: veri.kayit, user: sahip, token, mahkeme: { sahip, caseId }, ust: <Ekler c={c} /> }} />
}

/** Rapora eklenen dosyalar (sunucu ötekileri göndermez) */
function Ekler({ c }: { c: CaseData }) {
  const [hata, setHata] = useState<string | null>(null)
  const kroki = krokiOku(c).dosya
  const ekler: EkMeta[] = [...(c.ekler ?? []), ...(kroki ? [kroki] : []), ...c.factorEntries.flatMap((e) => e.ekler ?? [])]
  if (!ekler.length) return null
  const indir = async (e: EkMeta) => {
    setHata(null)
    const b = await ekBlobu(c.id, e)
    if (b) download(e.name, b); else setHata(`"${e.name}" sunucuda bulunamadı.`)
  }
  return (
    <details className="no-print kart mb-4 p-3 text-sm" data-testid="mahkeme-ekleri">
      <summary className="flex min-h-9 cursor-pointer items-center font-semibold text-lacivert">Raporun ekleri ({ekler.length})</summary>
      <ul className="mt-2 divide-y divide-krem-200">{ekler.map((e) => (
        <li key={e.id} className="flex items-center justify-between gap-3 py-1.5">
          <span className="min-w-0 break-words">{e.aciklama || e.name} <span className="text-xs text-gri">{boyutMetni(e.size)}</span></span>
          <button type="button" className="btn-outline shrink-0" aria-label={`${e.name} dosyasını indir`} onClick={() => void indir(e)}>İndir</button>
        </li>
      ))}</ul>
      {hata && <p role="alert" className="mt-2 text-red-700">{hata}</p>}
    </details>
  )
}
