/**
 * Sistem istatistiği paneli: sisteme girilen bütün rapor ve tutanakların anonim toplamı, konuma göre süzülür ve açık kazayla
 * karşılaştırılır. Karşılaştırma istenirse tek sayfalık ayrı PDF olur; mevcut rapora ve tutanağa hiçbir şey eklemez.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { cn } from '@/ui/cn'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ekSayfaYazdir } from '@/lib/baskiKorumasi'
import { istatistikGetir } from '@/lib/sistemIstatistikApi'
import { degerAnahtari, etiketleyici, istatistikKaydi, karsilastir, KISI_ESIGI, ORNEK_DOSYA_ID, type IstatistikYaniti, tabanSatirlari, type IlTabani, type Konum, type KonumSayisi } from '@/lib/sistemIstatistigi'
import { Badge, Field } from '@/ui/primitives'
import { loadIlTehlikesi } from '@/data/reference'
import { KarsilastirmaSayfasi, payMetni } from './KarsilastirmaSayfasi'
import { IlCarpani } from './IlCarpani'
import { TABAN_NOTU, TabanTablosu } from './TabanTablosu'

/** Bir konum düzeyinin seçenekleri: ad + kaza sayısı */
function secenekler(l: KonumSayisi[], duzey: 'il' | 'ilce' | 'mahalle', ust: Konum): [string, number][] {
  const m = new Map<string, number>()
  for (const k of l) {
    if ((ust.il && k.il !== ust.il) || (ust.ilce && k.ilce !== ust.ilce)) continue
    const ad = k[duzey]
    if (ad) m.set(ad, (m.get(ad) ?? 0) + k.n)
  }
  return [...m].sort((a, b) => a[0].localeCompare(b[0], 'tr'))
}

export function SistemIstatistigi({ className, yenile = 0 }: { className?: string; /** değişince yeniden okunur */ yenile?: number }) {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const [konum, setKonum] = useState<Konum>({})
  const [veri, setVeri] = useState<IstatistikYaniti | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [okunuyor, setOkunuyor] = useState(false)
  const [sayfaAcik, setSayfaAcik] = useState(false)
  const [baski, setBaski] = useState(false)
  const [tekrar, setTekrar] = useState(0)
  const [ilTabani, setIlTabani] = useState<IlTabani[]>([])
  useEffect(() => { void loadIlTehlikesi().then(setIlTabani) }, [])

  useEffect(() => {
    let gecerli = true
    void (async () => {
      setOkunuyor(true); setHata(null)
      // Eski dosyalar parça parça işlenir: kalan bitene (ya da ilerleme durana) kadar yeniden istenir
      for (let onceki = Infinity; gecerli;) {
        const r = await istatistikGetir(konum, c.id)
        if (!gecerli) return
        if (!r.ok) { setHata(r.mesaj); break }
        setVeri(r.veri)
        if (!r.veri.kalan || r.veri.kalan >= onceki) break
        onceki = r.veri.kalan
      }
      setOkunuyor(false)
    })()
    return () => { gecerli = false }
  }, [konum, c.id, tekrar, yenile])

  const kayit = useMemo(() => istatistikKaydi(c.id === ORNEK_DOSYA_ID ? { ...c, id: '' } : c), [c])
  const etiket = useMemo(() => etiketleyici(settings), [settings])
  const satirlar = useMemo(() => (veri ? karsilastir(kayit, veri.genel, veri.secili, etiket) : []), [veri, kayit, etiket])
  const taban = useMemo(() => (veri ? tabanSatirlari(ilTabani, veri.eklenen, konum.il ?? kayit?.il) : []), [veri, ilTabani, konum.il, kayit])
  const yer = [konum.il, konum.ilce, konum.mahalle].filter(Boolean).join(' / ')
  // Açık kazanın yeri, sistemdeki yazımıyla (bu yerde kayıt yoksa kaydın kendi yazımı)
  const buYer = useCallback((duzey: 'il' | 'ilce' | 'mahalle'): Konum | null => {
    if (!kayit?.il || (duzey !== 'il' && !kayit.ilce) || (duzey === 'mahalle' && !kayit.mahalle)) return null
    return { il: kayit.il, ...(duzey !== 'il' ? { ilce: kayit.ilce } : {}), ...(duzey === 'mahalle' ? { mahalle: kayit.mahalle } : {}) }
  }, [kayit])
  const yazdir = () => {
    flushSync(() => setBaski(true))
    const no = String(c.dosya.dosyaNo || c.dosya.tutanakNo || '').replace(/[^\w.-]+/g, '_')
    ekSayfaYazdir(['kaza-istatistik-karsilastirmasi', no].filter(Boolean).join('-'), () => setBaski(false))
  }

  const secim = (duzey: 'il' | 'ilce' | 'mahalle', ad: string, ust: Konum, kapali: boolean) => {
    const l = kapali ? [] : secenekler(veri?.konumlar ?? [], duzey, ust)
    const v = konum[duzey] ?? ''
    // Açık kazanın yerinde henüz başka kayıt yoksa seçim yine görünür kalsın
    if (v && !l.some(([x]) => degerAnahtari(x) === degerAnahtari(v))) l.push([v, 0])
    return (
      <Field label={ad}>
        <select className="input" aria-label={`İstatistik ${ad}`} value={v} disabled={kapali} onChange={(e) => setKonum({ ...ust, ...(e.target.value ? { [duzey]: e.target.value } : {}) })}>
          <option value="">{duzey === 'il' ? 'Tüm sistem' : 'Tümü'}</option>
          {l.map(([x, n]) => <option key={x} value={x}>{x} ({n})</option>)}
        </select>
      </Field>
    )
  }

  return (
    <section className={cn('kart min-w-0 p-4', className)} data-testid="sistem-istatistigi" data-rehber="sistem-istatistigi">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-lacivert">Sistem istatistiği {veri && <Badge tone="gri">{veri.toplam} kaza</Badge>}</h3>
        <button type="button" className="btn-ghost text-xs" disabled={okunuyor} onClick={() => setTekrar((t) => t + 1)}>{okunuyor ? 'Okunuyor…' : 'Yenile'}</button>
      </div>
      <p className="mb-3 text-xs text-gri">2025 il kaza verisiyle başlar; sisteme girilen her rapor ve tutanak üzerine kendiliğinden eklenir. Ad, kimlik no, plaka, adres ve dosya no istatistiğe alınmaz. Buradaki hiçbir şey rapora ya da tutanağa eklenmez.</p>
      {hata && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="istatistik-hata">{hata}</div>}
      {veri && <>
        <div>
          <div className="grid gap-3 sm:grid-cols-3">
            {secim('il', 'İl', {}, false)}
            {secim('ilce', 'İlçe', { il: konum.il }, !konum.il)}
            {secim('mahalle', 'Mahalle / köy', { il: konum.il, ilce: konum.ilce }, !konum.ilce)}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['il', 'ilce', 'mahalle'] as const).map((d) => { const k = buYer(d); return k && <button key={d} type="button" className="btn-outline !px-2 !py-1 text-xs" onClick={() => setKonum(k)}>Bu kazanın {d === 'il' ? 'ili' : d === 'ilce' ? 'ilçesi' : 'mahallesi'}: {k[d]}</button> })}
            {konum.il && <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setKonum({})}>Konumu temizle</button>}
          </div>
        </div>
        {taban.length > 0 && <div className="mt-3"><div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Başlangıç verisi ve güncel toplam"><TabanTablosu satirlar={taban} /></div><p className="mt-1 text-[11px] text-gri">{TABAN_NOTU}</p></div>}
      </>}
      {/* Sunucudan gelmez: istatistik okunamasa da görünür */}
      <IlCarpani il={konum.il ?? kayit?.il} />
      {veri && <>
        <p className="mt-3 text-sm" role="status" data-testid="istatistik-kapsam">
          Bu kaza dışında sistemde <b>{veri.genel.kaza}</b> kaza var ({veri.genel.rapor} rapor, {veri.genel.tutanak} tutanak){veri.secili && <>; <b>{yer}</b> için <b>{veri.secili.kaza}</b> kaza</>}.
          {veri.kalan > 0 && ` Önceden kaydedilmiş ${veri.kalan} dosya henüz işlenmedi; Yenile'ye basın.`}
        </p>
        {!veri.genel.kaza && <p className="mt-2 rounded-md bg-krem px-3 py-2 text-sm text-gri">Özellik karşılaştırması için sistemde henüz başka kaza kaydı yok; dosyalar kaydedildikçe kendiliğinden oluşur.</p>}
        {satirlar.length > 0 && <>
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Karşılaştırma tablosu">
            <table className="w-full min-w-[40rem] text-left text-xs" data-testid="istatistik-tablosu">
              <thead className="text-gri"><tr><th className="py-1 pr-2">Özellik</th><th className="pr-2">Bu kaza</th>{veri.secili && <><th className="pr-2">{yer}</th><th className="pr-2">En sık</th></>}<th className="pr-2">Sistem geneli</th><th>En sık</th></tr></thead>
              <tbody>
                {satirlar.map((r) => Array.from({ length: Math.max(1, r.buKaza.length) }, (_, i) => {
                  const x = r.buKaza[i], n = Math.max(1, r.buKaza.length)
                  return (
                    <tr key={`${r.alan.id}-${i}`} className={cn('align-top', i === 0 && 'border-t border-krem-200')} data-alan={r.alan.id}>
                      {i === 0 && <th scope="row" rowSpan={n} className="py-1.5 pr-2 font-semibold text-lacivert">{r.alan.ad}</th>}
                      <td className="py-1.5 pr-2">{x ? x.deger : <span className="text-gri">girilmedi</span>}</td>
                      {veri.secili && <><td className="whitespace-nowrap py-1.5 pr-2">{payMetni(x?.secili ?? null)}</td>
                        {i === 0 && <td rowSpan={n} className="py-1.5 pr-2 text-gri">{r.enSikSecili ? `${r.enSikSecili.deger} — ${payMetni(r.enSikSecili.pay)}` : '—'}</td>}</>}
                      <td className="whitespace-nowrap py-1.5 pr-2">{payMetni(x?.genel ?? null)}</td>
                      {i === 0 && <td rowSpan={n} className="py-1.5 text-gri">{r.enSikGenel ? `${r.enSikGenel.deger} — ${payMetni(r.enSikGenel.pay)}` : '—'}</td>}
                    </tr>
                  )
                }))}
              </tbody>
            </table>
          </div>
          {(veri.genel.kisiGizli || veri.secili?.kisiGizli) && <p className="mt-1 text-[11px] text-gri">Sürücü dağılımları, kişiler tanınmasın diye {KISI_ESIGI} kazadan az kayıt bulunan grupta gösterilmez.</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-outline" aria-expanded={sayfaAcik} onClick={() => setSayfaAcik((a) => !a)}>{sayfaAcik ? 'Karşılaştırma sayfasını gizle' : 'Karşılaştırma sayfasını göster'}</button>
            <button type="button" className="btn-primary" onClick={yazdir} data-testid="istatistik-pdf">Ek sayfayı PDF indir</button>
            <span className="text-[11px] text-gri">Tek sayfa, ayrı dosya. Açılan pencerede «PDF olarak kaydet»i seçin. Rapor hakkınızdan düşmez.</span>
          </div>
          {sayfaAcik && <div className="mt-3 overflow-x-auto rounded-lg bg-krem p-3"><KarsilastirmaSayfasi c={c} veri={veri} satirlar={satirlar} taban={taban} yer={yer} /></div>}
          {baski && createPortal(<div className="ek-cikti"><KarsilastirmaSayfasi c={c} veri={veri} satirlar={satirlar} taban={taban} yer={yer} /></div>, document.body)}
        </>}
      </>}
    </section>
  )
}
