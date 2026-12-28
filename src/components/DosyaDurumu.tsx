/** Sağ üstteki dosya durumu: geçerli aşama; tıklanınca bütün aşamalar, tarihleri ve yetkiye göre değiştirme (lib/dosyaDurumu) */
import { useEffect, useRef, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { useAuthStore } from '@/store/authStore'
import { acikEkRapor, ASAMALAR, asamaAdi, asamaSecebilir, asamaTarihi, asamayaAl, dosyaAsamasi, istekleriEkle, sonSunus, type Asama } from '@/lib/dosyaDurumu'
import { formatDateTR } from '@/engine/excel-compat'
import type { CaseData } from '@/model/case'
import { SUREC_DEGISTI, useCaseSyncStore } from '@/lib/caseSync'
import { sunusDurumu, type SunusDurumu } from '@/lib/mahkemeEkrani'
import { sonOranlar } from '@/lib/sorguIstemci'
import { sorguAcik } from '@/lib/sorguOrtak'
import { useSettingsStore } from '@/store/settingsStore'
import { raporNoMetni } from '@/lib/raporKayitlari'
import { cn } from '@/ui/cn'

const RENK: Record<Asama, string> = { veri: 'bg-gri', tutanak: 'bg-altin', inceleme: 'bg-camgobegi', hazir: 'bg-green-600', mahkemede: 'bg-lacivert', 'ek-rapor': 'bg-amber-600' }

const HAKIM_NOTU = (d: SunusDurumu) => {
  const no = d.rapor ? raporNoMetni(d.rapor.no) : ''
  if (d.eksik === 'mahkeme') return 'Hakim / hakime raporu göremiyor: Giriş ve Kapak sayfasında mahkemenin ilini ve adını seçin.'
  if (d.eksik === 'rapor') return `Hakim / hakime raporu göremiyor: ${d.mahkeme} adıyla alınmış rapor çıktısı yok. Rapor Önizleme'den çıktı alın.`
  if (d.eksik === 'hesap') return `${no} sunuldu. ${d.mahkeme} için açılmış hakim / hakime hesabı yok.`
  return `${d.mahkeme} hakim / hakimesi ${no} numaralı raporu görüyor.`
}

export function DosyaDurumu() {
  const c = useCaseStore((s) => s.caseData), setField = useCaseStore((s) => s.setField), user = useAuthStore((s) => s.user)
  const [acik, setAcik] = useState(false), kutu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!acik) return
    const disari = (e: PointerEvent) => { if (!kutu.current?.contains(e.target as Node)) setAcik(false) }, tus = (e: KeyboardEvent) => { if (e.key === 'Escape') setAcik(false) }
    document.addEventListener('pointerdown', disari); document.addEventListener('keydown', tus)
    return () => { document.removeEventListener('pointerdown', disari); document.removeEventListener('keydown', tus) }
  }, [acik])
  // Sunulan dosya: hakim raporu görüyor mu, ek rapor istedi mi (sunucu yoksa sessiz)
  const sunus = sonSunus(c)?.tarih, sonBasari = useCaseSyncStore((s) => s.sonBasari), [mahkeme, setMahkeme] = useState<(SunusDurumu & { id: string }) | null>(null)
  useEffect(() => {
    if (!sunus || !user) return
    let iptal = false
    void sunusDurumu(user.token, c.id).then((r) => {
      if (iptal || !r.ok) return
      setMahkeme({ ...r.veri, id: c.id })
      const simdi = useCaseStore.getState().caseData, surec = simdi.id === c.id ? istekleriEkle(simdi, r.veri.surec) : null
      if (surec) setField('surec', surec)
    })
    return () => { iptal = true }
  }, [c.id, sunus, user?.token, acik, acik ? sonBasari : null])
  useEffect(() => {
    const al = (e: Event) => { const d = (e as CustomEvent<{ id: string; surec?: unknown }>).detail; if (d.id === useCaseStore.getState().caseData.id) setField('surec', d.surec) }
    window.addEventListener(SUREC_DEGISTI, al)
    return () => window.removeEventListener(SUREC_DEGISTI, al)
  }, [setField])
  /** Rapor hazır olunca o andaki son oranlar vatandaş sorgusu için dondurulur (hizmet kapalıysa dosyaya bir şey yazılmaz) */
  const oranlariYayimla = (a: Asama) => {
    const ayar = useSettingsStore.getState().settings
    if (sorguAcik(ayar.vatandasSorgu) && (a === 'hazir' || a === 'mahkemede')) setField('sorguOranlari', sonOranlar(useCaseStore.getState().caseData, ayar) ?? undefined)
  }
  const istek = acikEkRapor(c)
  const { asama, tarih } = dosyaAsamasi(c), sira = ASAMALAR.findIndex((a) => a.id === asama), su = ASAMALAR[sira], ad = asamaAdi(c, asama)
  const gun = (t?: string) => (t ? formatDateTR(t.slice(0, 10)) : '')
  return (
    <div ref={kutu} className="relative shrink-0" data-testid="dosya-durumu">
      <button type="button" className="flex min-h-11 items-center gap-1.5 max-[379px]:px-1.5 rounded-lg border border-krem-200 bg-white px-2 py-1 text-xs font-semibold text-lacivert shadow-sm hover:bg-krem sm:min-h-0 sm:px-3 sm:py-1.5" aria-expanded={acik} aria-label={`Dosya durumu: ${ad}`} title={`Dosya durumu: ${ad}${tarih ? ` · ${gun(tarih)}` : ''}`} onClick={() => setAcik((v) => !v)}>
        <span className={cn('h-2.5 w-2.5 rounded-full', RENK[asama])} /><span className="max-sm:hidden">{ad}</span><span className="hidden min-[380px]:max-sm:inline">{su.kisa}</span>
      </button>
      {acik && <div role="dialog" aria-label="Dosya durumu" className="absolute right-0 top-full z-40 mt-1 w-80 max-w-[calc(100vw-1.5rem)] rounded-lg border border-krem-200 bg-white p-3 text-xs shadow-lg max-sm:fixed max-sm:right-3 max-sm:top-16">
        <p className="etiket mb-2">Dosya durumu</p>
        <ol className="space-y-1">{ASAMALAR.map((a, i) => {
          const simdi = a.id === asama, gecti = a.id !== 'ek-rapor' && (asama === 'ek-rapor' || i < sira), t = simdi ? tarih : asamaTarihi(c, a.id)
          return <li key={a.id} aria-current={simdi ? 'step' : undefined} className={cn('flex items-start gap-2 rounded-md px-2 py-1.5', simdi && 'bg-krem')}>
            <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] text-white', simdi || gecti ? RENK[a.id] : 'border border-krem-200 bg-white')} aria-hidden>{gecti ? '✓' : ''}</span>
            <span className="min-w-0 flex-1"><b className={simdi ? 'text-lacivert' : 'font-medium'}>{asamaAdi(c, a.id)}</b>{t && (simdi || gecti) ? <span className="text-gri"> · {gun(t)}</span> : null}{simdi && <span className="block text-gri">{a.aciklama}</span>}</span>
            {!simdi && asamaSecebilir(user, a.id) && <button type="button" className="btn-ghost shrink-0 !px-1.5 !py-0.5 text-[11px] max-sm:min-h-9" aria-label={`${asamaAdi(c, a.id)} aşamasına al`} onClick={() => { setField('surec', asamayaAl(useCaseStore.getState().caseData as CaseData, a.id, user?.username)); oranlariYayimla(a.id) }}>Bu aşamaya al</button>}
          </li>
        })}</ol>
        {istek?.not && <div className="mt-2 rounded-md bg-altin-100 px-2 py-1.5 text-bronz" data-testid="ek-rapor-istegi"><b>Mahkemenin ek rapor isteği · {gun(istek.tarih)}</b><p className="mt-0.5 max-h-40 overflow-y-auto whitespace-pre-line break-words">{istek.not}</p></div>}
        {sunus && mahkeme?.id === c.id && mahkeme.sunuldu && <p className="mt-2 rounded-md bg-krem px-2 py-1.5" data-testid="hakim-goruyor">{HAKIM_NOTU(mahkeme)}</p>}
        <p className="mt-2 text-[11px] text-gri">Durum yalnız bilgi verir; dosyayı kilitlemez ve rapora yazılmaz. «Mahkemede» seçilince son rapor çıktınız, mahkemenin hakim / hakime hesabına açılır.</p>
      </div>}
    </div>
  )
}
