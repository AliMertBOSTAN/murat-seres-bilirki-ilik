/** Mahkeme Dosyaları (hakim / hakime): kendi mahkemesine sunulan raporlar, aşamaları ve ek rapor isteği */
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { hakimMi } from '@/lib/yetki'
import { ekRaporIste, GEREKCE_SINIRI, mahkemeDosyalari, raporYolu, type MahkemeDosyasi } from '@/lib/mahkemeEkrani'
import { raporNoMetni } from '@/lib/raporKayitlari'
import { Badge, PageHeader, TextInput } from '@/ui/primitives'

const gun = (s: string) => new Date(s).toLocaleDateString('tr-TR')
const DURUM: Record<MahkemeDosyasi['asama'], { metin: string; ton: 'lacivert' | 'altin' | 'cam' }> = {
  mahkemede: { metin: 'Rapor sunuldu', ton: 'lacivert' }, 'ek-rapor': { metin: 'Ek rapor bekleniyor', ton: 'altin' }, hazirlaniyor: { metin: 'Ek rapor hazırlanıyor', ton: 'cam' },
}
const anahtar = (d: MahkemeDosyasi) => `${d.sahip}/${d.caseId}`

export function MahkemePage() {
  const user = useAuthStore((s) => s.user), token = user?.token, hakim = hakimMi(user)
  const [dosyalar, setDosyalar] = useState<MahkemeDosyasi[] | null>(null), [hata, setHata] = useState<string | null>(null), [bilgi, setBilgi] = useState<string | null>(null)
  const [ara, setAra] = useState(''), [istenen, setIstenen] = useState<string | null>(null)
  const yukle = useCallback(async () => {
    if (!token || !hakim) return
    const r = await mahkemeDosyalari(token)
    if (r.ok) { setDosyalar(r.veri.dosyalar); setHata(null) } else setHata(r.message)
  }, [token, hakim, user?.mahkeme])
  useEffect(() => { void yukle() }, [yukle])
  if (!user || !hakim) return <Navigate to="/dosya/giris" replace />

  const a = ara.trim().toLocaleLowerCase('tr-TR')
  const gorunen = (dosyalar ?? []).filter((d) => !a || `${d.dosyaNo ?? ''} ${d.baslik ?? ''}`.toLocaleLowerCase('tr-TR').includes(a))
  return (
    <div>
      <PageHeader title="Mahkeme Dosyaları" subtitle={user.mahkeme || undefined} actions={<button type="button" className="btn-outline" onClick={() => { setBilgi(null); void yukle() }}>Yenile</button>} />
      <details className="kart mb-3 px-4 py-3 text-sm" data-testid="hakim-rehberi">
        <summary className="cursor-pointer font-medium text-lacivert">Bu sayfa nasıl kullanılır?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Bilirkişinin mahkemenize sunduğu raporlar burada listelenir. Dosya no ya da dosya adıyla arayabilirsiniz.</li>
          <li><b>Raporu aç</b> raporu ve eklerini gösterir. Rapor değiştirilemez; oradan yazdırabilir ya da PDF olarak indirebilirsiniz.</li>
          <li><b>Ek rapor iste</b> düğmesine basıp incelenmesini istediklerinizi yazın. İsteğiniz bilirkişiye iletilir.</li>
          <li>Ek rapor sunulunca dosyanın durumu yeniden «Rapor sunuldu» olur.</li>
        </ul>
      </details>
      {bilgi && <p role="status" className="mb-3 rounded-lg bg-camgobegi-100 px-3 py-2 text-sm text-lacivert">{bilgi}</p>}
      {hata && <p role="alert" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{hata}</p>}
      {!dosyalar ? !hata && <p className="text-sm text-gri">Yükleniyor…</p>
        : !dosyalar.length ? <p className="kart p-4 text-sm text-gri">Mahkemenize sunulmuş rapor yok. Bilirkişi raporu mahkemeye sununca burada görünür.</p>
        : <>
          <div className="mb-3 max-w-sm"><TextInput value={ara} onChange={setAra} placeholder="Dosya no ya da dosya adı ara" aria-label="Dosya ara" /></div>
          {!gorunen.length && <p className="text-sm text-gri">Aramayla eşleşen dosya yok.</p>}
          <ul className="space-y-3">{gorunen.map((d) => (
            <li key={anahtar(d)} className="kart p-4" data-dosya={d.caseId}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-60">
                  <h2 className="break-words font-semibold text-lacivert">{d.dosyaNo ? `Dosya no ${d.dosyaNo}` : d.baslik ?? 'Dosya'}</h2>
                  {d.dosyaNo && d.baslik && <p className="break-words text-sm">{d.baslik}</p>}
                  <p className="mt-1 text-xs text-gri">Sunulma: {gun(d.sunulma)}{d.rapor && <> · Rapor {raporNoMetni(d.rapor.no)}, {gun(d.rapor.tarih)}</>}</p>
                </div>
                {d.rapor ? <Badge tone={DURUM[d.asama].ton}>{DURUM[d.asama].metin}</Badge> : <Badge>Rapor bekleniyor</Badge>}
              </div>
              {d.ekRapor && <p className="mt-2 whitespace-pre-line break-words rounded-md bg-krem px-3 py-2 text-sm"><b>{gun(d.ekRapor.tarih)} tarihli ek rapor isteği{d.ekRapor.gerekce ? ':' : ''}</b> {d.ekRapor.gerekce}</p>}
              {!d.rapor ? <p className="mt-3 text-sm text-gri">Raporun kendisi henüz sisteme ulaşmadı.</p>
                : istenen === anahtar(d) ? <EkRaporFormu dosya={d} token={user.token} onVazgec={() => setIstenen(null)} onBitti={(y) => { setDosyalar((l) => l?.map((x) => (anahtar(x) === anahtar(y) ? y : x)) ?? null); setIstenen(null); setBilgi('Ek rapor isteği bilirkişiye iletildi.') }} />
                : <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={raporYolu(d)} className="btn-primary">Raporu aç</Link>
                  {d.asama === 'mahkemede' && <button type="button" className="btn-outline" onClick={() => { setBilgi(null); setIstenen(anahtar(d)) }}>Ek rapor iste</button>}
                </div>}
            </li>
          ))}</ul>
        </>}
    </div>
  )
}

function EkRaporFormu({ dosya, token, onVazgec, onBitti }: { dosya: MahkemeDosyasi; token: string; onVazgec: () => void; onBitti: (d: MahkemeDosyasi) => void }) {
  const [metin, setMetin] = useState(''), [mesgul, setMesgul] = useState(false), [hata, setHata] = useState<string | null>(null)
  const gonder = async () => {
    setMesgul(true); setHata(null)
    const r = await ekRaporIste(token, { sahip: dosya.sahip, caseId: dosya.caseId }, metin)
    setMesgul(false)
    if (r.ok) onBitti(r.veri.dosya); else setHata(r.message)
  }
  return (
    <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); void gonder() }}>
      <label className="block text-sm font-medium text-lacivert">Ek raporda incelenmesini istedikleriniz
        <textarea autoFocus className="input mt-1 min-h-28 w-full font-normal" maxLength={GEREKCE_SINIRI} value={metin} onChange={(e) => setMetin(e.target.value)} />
      </label>
      {hata && <p role="alert" className="text-sm text-red-700">{hata}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary" disabled={mesgul || !metin.trim()}>{mesgul ? 'Gönderiliyor…' : 'Bilirkişiye gönder'}</button>
        <button type="button" className="btn-ghost" onClick={onVazgec}>Vazgeç</button>
      </div>
    </form>
  )
}
