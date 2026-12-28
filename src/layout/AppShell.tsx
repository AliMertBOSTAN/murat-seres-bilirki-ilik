import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ciktiKorumali, useAuthStore } from '@/store/authStore'
import { korumaUygula } from '@/lib/baskiKorumasi'
import { rolEtiketi, veriGirisiMi, yolIzinli, YETKISIZ_SAYFA } from '@/lib/yetki'
import { useSummary } from '@/engine/selectors'
import { GROUP_TITLES, GROUP_META } from '@/content'
import { formatDateTR } from '@/engine/excel-compat'
import { MODULES } from '@/modules/registry'
import { cn } from '@/ui/cn'
import { AnimatedNumber } from '@/components/AnimatedNumber'
import { listCases, loadCaseById } from '@/store/db'
import { syncFromCentral } from '@/lib/centralSync'
import { ortakListeyiEsitle } from '@/lib/ortakListe'
import { oturumBilgisi } from '@/lib/central'
import { esitlemeyiBaslat } from '@/lib/caseSync'
import { ekEsitlemesiniBaslat } from '@/lib/ekDepo'
import { KazaProfiliSihirbazi } from '@/components/KazaProfiliSihirbazi'
import { mahkemeTamAdi } from '@/lib/mahkeme'
import { DosyaDurumu } from '@/components/DosyaDurumu'
import { Rehber, SayfaRehberi } from '@/components/Rehber'
import { raporMenusu, type NavItem } from '@/layout/raporMenusu'
import { ISTATISTIK_YOLU, TUTANAK_KAPALI_SAYFA, tutanakMi, tutanakModuluMu, tutanakYoluAcik } from '@/lib/raporTuru'

interface NavGroup { title: string; items: NavItem[] }

export function AppShell() {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const summary = useSummary()
  const loc = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const isAdmin = user?.role === 'admin'
  const [navOpen, setNavOpen] = useState(false)
  // Geniş ekranda sol menü daraltılabilir (yalnız logo + açma işareti); tercih bu tarayıcıda hatırlanır
  const [dar, setDar] = useState(() => { try { return localStorage.getItem('seres-menu-dar') === '1' } catch { return false } })
  // Menü grupları (Dosya, Rapor, Modüller …) ayrı ayrı kapatılıp açılır; tercih bu tarayıcıda hatırlanır
  const [kapaliGruplar, setKapaliGruplar] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('seres-menu-kapali') ?? '[]') as string[] } catch { return [] } })
  const grupAcKapat = (t: string) => setKapaliGruplar((x) => { const y = x.includes(t) ? x.filter((v) => v !== t) : [...x, t]; try { localStorage.setItem('seres-menu-kapali', JSON.stringify(y)) } catch { /* yok say */ } return y })
  // Alt başlığı olan bölümler (Araçlar, Normatif Kurallar, Kazadan Kaçınma) kapalı başlar; okla ya da bölüme girince açılır, tercih hatırlanır
  const [acikAltlar, setAcikAltlar] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('seres-menu-acik-alt') ?? '[]') as string[] } catch { return [] } })
  const altAcKapat = (to: string, ac?: boolean) => setAcikAltlar((x) => { const y = ac ?? !x.includes(to) ? [...x.filter((v) => v !== to), to] : x.filter((v) => v !== to); try { localStorage.setItem('seres-menu-acik-alt', JSON.stringify(y)) } catch { /* yok say */ } return y })
  const darAyarla = (v: boolean) => { setDar(v); try { localStorage.setItem('seres-menu-dar', v ? '1' : '0') } catch { /* yok say */ } }
  const [warn, setWarn] = useState<string | null>(null)
  const sync = useSettingsStore((s) => s.sync)

  // Merkezi (yayımlı) ayarlar: açılışta, sekmeye dönüşte ve 5 dakikada bir okunur; yönetici yayınlayınca tüm tarayıcılar güncellenir.
  useEffect(() => {
    // Oturum denetimi: silinen / pasif / süresi dolmuş test kullanıcısı çıkarılır; güncel rol ve PDF hakkı oturuma işlenir.
    const denetle = () => {
      const u = useAuthStore.getState().user
      if (u) void oturumBilgisi(u.token).then((r) => {
        // Son rapor hakkıyla kapanan hesap: bulunulan sayfa açık kalır, çıkış sayfa değişince (aşağıda)
        if (!r.gecerli) { if (!useAuthStore.getState().bekleyenCikis) useAuthStore.getState().logout(r.hata ?? 'Oturum sona erdi.') }
        else if (r.bilgi) useAuthStore.getState().sinirlariGuncelle(r.bilgi)
      })
    }
    void syncFromCentral(); void ortakListeyiEsitle(); denetle()
    const onFocus = () => { if (document.visibilityState === 'visible') { void syncFromCentral(); void ortakListeyiEsitle(); denetle() } }
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('focus', onFocus)
    const t = setInterval(() => void syncFromCentral(), 5 * 60 * 1000)
    return () => { document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('focus', onFocus); clearInterval(t) }
  }, [])

  // Yazdırma koruması: test kullanıcısı / personel oturumunda Ctrl+P raporu basmaz (yalnız uyarı); bkz. lib/baskiKorumasi
  const korumali = ciktiKorumali(user)
  useEffect(() => { korumaUygula(korumali); return () => korumaUygula(false) }, [korumali])
  // Kaza dosyalarının kullanıcıya özel sunucu eşitlemesi (sunucu yoksa sessizce yalnız yerel)
  useEffect(() => esitlemeyiBaslat(), [])
  // Ek içeriklerinin (fotoğraf, kroki, PDF) sunucu yedeği
  useEffect(() => ekEsitlemesiniBaslat(), [])
  useEffect(() => { setNavOpen(false) }, [loc.pathname])
  // Hesap bu oturumda kapandıysa (son rapor hakkı) başka sayfaya geçişte oturum gerekçesiyle kapanır
  const bekleyenCikis = useAuthStore((s) => s.bekleyenCikis)
  useEffect(() => { const b = useAuthStore.getState().bekleyenCikis; if (b && loc.pathname !== b.yol) useAuthStore.getState().logout(b.neden) }, [loc.pathname])
  useEffect(() => {
    if (!navOpen) return
    const kapat = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false) }
    window.addEventListener('keydown', kapat)
    return () => window.removeEventListener('keydown', kapat)
  }, [navOpen])
  // Yetki yönlendirmesinden gelen kısa uyarı (RequireAdmin → state.warn)
  useEffect(() => { const w = (loc.state as { warn?: string } | null)?.warn; if (w) { setWarn(w); const t = setTimeout(() => setWarn(null), 6000); return () => clearTimeout(t) } }, [loc.state])
  useEffect(() => {
    const last = localStorage.getItem('seres-last-case')
    if (last && last !== useCaseStore.getState().caseData.id) void loadCaseById(last).then((cc) => { if (cc) useCaseStore.getState().loadCase(cc) })
    else void listCases()
  }, [])

  const raporItems = raporMenusu(c, settings)
  // Modül adları menüde kısa ve tek biçimde
  const modulAdi = (ad: string) => ad.replace(/\s*\((Sayfa \d+|Solar Glare)\)\s*$/i, '').replace(/\s+Modülü$/i, '').trim()
  const taslakGruplar = GROUP_META.filter((g) => g.count === g.drafts).map((g) => g.group)
  const veriGirisi = veriGirisiMi(user)
  // Kaza tutanağı: veri sayfaları, isteğe bağlı hesap modülleri ve tutanağın önizlemesi (lib/raporTuru)
  const tutanak = tutanakMi(c)
  const dosyaGrubu: NavGroup = { title: 'Dosya', items: [{ to: '/dosya/giris', label: 'Giriş ve Kapak' }, { to: '/dosya/veri', label: 'Veri Girişi' }, { to: '/dosya/ekler', label: 'Fotoğraflar ve Ekler' }, { to: '/dosya/kroki', label: 'Kaza Krokisi' }] }
  // Veri girişi rolü: yalnız veri girişi sayfaları + Bilirkişiye Ata (bkz. lib/yetki)
  const atamaGrubu: NavGroup = { title: 'Atama', items: [{ to: '/atama', label: 'Bilirkişiye Ata ve Atadıklarım' }] }
  const istatistik = { to: ISTATISTIK_YOLU, label: 'Sistem İstatistiği' }
  const groups: NavGroup[] = veriGirisi && !tutanak ? [dosyaGrubu, { title: 'İstatistik', items: [istatistik] }, atamaGrubu] : tutanak ? [
    dosyaGrubu,
    { title: 'Modüller (isteğe bağlı)', items: MODULES.filter((m) => tutanakModuluMu(m.id) && settings.enabledModules.includes(m.id)).map((m) => ({ to: m.pages[0].route, label: modulAdi(m.name) })) },
    { title: 'Kontrol ve Çıktı', items: [{ to: '/rapor/onizleme', label: 'Tutanak Önizleme' }, istatistik, ...(isAdmin ? [{ to: '/ayarlar', label: 'Ayarlar' }] : [])] },
    ...(veriGirisi ? [atamaGrubu] : []),
  ] : [
    dosyaGrubu,
    { title: 'Rapor', items: raporItems },
    { title: 'Modüller', items: MODULES.filter((m) => !raporItems.some((x) => x.to === m.pages[0]?.route)).map((m) => ({ to: m.pages[0]?.route ?? `/modul/${m.id}`, label: modulAdi(m.name), badge: m.status === 'gelistiriliyor' ? 'geliştiriliyor' : settings.enabledModules.includes(m.id) ? undefined : 'kapalı' })) },
    ...(settings.showDrafts ? [{ title: 'Taslak gruplar', items: taslakGruplar.map((g) => ({ to: `/analiz/grup/${g}`, label: GROUP_TITLES[g] ?? g })) }] : []),
    { title: 'Kontrol ve Çıktı', items: [{ to: '/bag-haritasi', label: 'Bağ Haritası ve Kontroller' }, { to: '/rapor/onizleme', label: 'Rapor Önizleme' }, istatistik, ...(isAdmin ? [{ to: '/ayarlar', label: 'Ayarlar' }] : [])] },
  ]

  return (
    <div className="flex h-full">
      {/* Mobil menü açıkken arka plan: dokununca / Esc ile kapanır */}
      {navOpen && <div className="no-print fixed inset-0 z-30 bg-lacivert-900/40 lg:hidden" aria-hidden="true" onClick={() => setNavOpen(false)} />}
      {/* Telefon / tablet: soldan açılan çekmece (en çok ekranın %85'i; arka plan görünür kalır); lg ve üstü: sabit kenar menü */}
      <aside id="ana-menu" data-dar={dar || undefined} className={cn('no-print fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col bg-lacivert text-white transition-[transform,width] lg:static lg:max-w-none lg:translate-x-0', navOpen ? 'translate-x-0' : '-translate-x-full', dar && 'lg:w-16')}>
        {/* Daraltılmış (yalnız geniş ekran): logo ve altında menüyü açma işareti */}
        {dar && (
          <div className="hidden flex-col items-center gap-3 px-2 py-4 lg:flex">
            <img src="/brand/logo-kucuk.jpg" alt="ST Bilirkişilik" className="h-11 w-11 rounded-md bg-white/90 object-contain p-0.5" />
            <button type="button" data-testid="menu-ac" className="flex h-9 w-9 items-center justify-center rounded-md text-lg text-white/80 hover:bg-white/10 hover:text-white" onClick={() => darAyarla(false)} aria-label="Menüyü aç" title="Menüyü aç">»</button>
          </div>
        )}
        <div className={cn('flex items-center gap-3 border-b border-white/10 px-4 py-4', dar && 'lg:hidden')}>
          <img src="/brand/logo-kucuk.jpg" alt="ST Bilirkişilik" className="h-11 w-11 rounded-md bg-white/90 object-contain p-0.5" />
          <div>
            <div className="font-display text-xl font-semibold leading-none tracking-wide">SERESLER</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-altin">Bilirkişilik Sistemi</div>
          </div>
          <button type="button" className="ml-auto flex h-11 w-11 items-center justify-center rounded-md text-xl text-white/80 hover:bg-white/10 hover:text-white lg:hidden" onClick={() => setNavOpen(false)} aria-label="Gezinmeyi kapat">✕</button>
          <button type="button" data-testid="menu-daralt" className="ml-auto hidden h-9 w-9 items-center justify-center rounded-md text-lg text-white/70 hover:bg-white/10 hover:text-white lg:flex" onClick={() => darAyarla(true)} aria-label="Menüyü daralt" title="Menüyü daralt">«</button>
        </div>
        <nav className={cn('scroll-thin flex-1 overflow-y-auto px-2 py-3', dar && 'lg:hidden')}>
          {groups.map((g) => {
            const kapali = kapaliGruplar.includes(g.title)
            const aktifMi = (to: string) => loc.pathname === to || loc.pathname.startsWith(to.replace(/\/1$/, ''))
            // Kapalı grupta yalnız açık olan sayfanın satırı görünür (nerede olduğunuz kaybolmasın)
            const acikGrup = kapali ? g.items.filter((it) => aktifMi(it.to)) : g.items
            // Alt başlığın bölümü: kendinden önceki ilk ana satır. Kapalı bölümde yalnız bulunulan alt sayfanın satırı görünür
            const ustu = new Map<string, string>(); let ust = ''
            for (const it of g.items) { if (it.alt) ustu.set(it.to, ust); else ust = it.to }
            const altSayisi = (to: string) => [...ustu.values()].filter((v) => v === to).length
            const buSayfa = (to: string) => { const t = to.replace(/\/1$/, ''); return loc.pathname === t || loc.pathname.startsWith(`${t}/`) }
            const gorunen = acikGrup.filter((it) => !it.alt || acikAltlar.includes(ustu.get(it.to)!) || buSayfa(it.to))
            return (
            <div key={g.title} className="mb-3" data-grup={g.title}>
              <button type="button" onClick={() => grupAcKapat(g.title)} aria-expanded={!kapali} data-testid="menu-grup"
                className="flex w-full items-center justify-between rounded px-3 pb-1 pt-0.5 text-left text-[10px] font-semibold uppercase tracking-widest text-white/65 hover:text-white max-lg:min-h-11"
                title={kapali ? `${g.title} grubunu aç` : `${g.title} grubunu kapat`}>
                <span>{g.title}{kapali && <span className="ml-1.5 normal-case tracking-normal text-white/45">({g.items.length})</span>}</span>
                <span aria-hidden="true" className={cn('text-xs transition-transform', kapali ? '-rotate-90' : '')}>▾</span>
              </button>
              {gorunen.map((it) => {
                const alt = altSayisi(it.to), altAcik = acikAltlar.includes(it.to)
                const satir = (
                <NavLink key={it.to} to={it.to} title={menuAciklamasi(it.to, it.label)} onClick={() => { setNavOpen(false); if (alt) altAcKapat(it.to, true) }} className={({ isActive }) => cn(it.alt ? 'ml-4 border-l border-white/15 !rounded-l-none' : '', alt > 0 && 'min-w-0 flex-1', 'flex min-h-11 items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm transition-colors lg:min-h-0', isActive || loc.pathname.startsWith(it.to.replace(/\/1$/, '')) ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white')}>
                  <span className={cn('block leading-tight', it.alt && 'text-[13px]')}>{it.alt ? '↳ ' : ''}{it.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {it.sayi !== undefined && <span className="rounded-full bg-white/15 px-1.5 text-[10px] font-semibold text-white" title={`${it.sayi} kayıt`}>{it.sayi}</span>}
                    {it.badge && <span className="rounded bg-altin/20 px-1.5 py-0.5 text-[9px] uppercase text-altin">{it.badge}</span>}
                  </span>
                </NavLink>
                )
                if (!alt) return satir
                return (
                  <div key={it.to} className="flex items-stretch gap-0.5">
                    {satir}
                    <button type="button" data-testid="menu-alt" onClick={() => altAcKapat(it.to)} aria-expanded={altAcik} aria-label={`${it.label}: alt başlıkları ${altAcik ? 'kapat' : 'aç'}`} title={altAcik ? 'Alt başlıkları kapat' : 'Alt başlıkları aç'}
                      className="flex w-8 shrink-0 items-center justify-center rounded-md text-lg leading-none text-white/75 hover:bg-white/10 hover:text-white max-lg:w-11">
                      <span aria-hidden="true" className={cn('transition-transform', !altAcik && '-rotate-90')}>▾</span>
                    </button>
                  </div>
                )
              })}
            </div>
            )
          })}
        </nav>
        <div className={cn('border-t border-white/10 px-4 py-3 text-[10px] text-white/70', dar && 'lg:hidden')}>
          İçerik v{c.contentVersion} · ayar v{settings.version} #{settings.lastHash}
          {isAdmin && sync.dirty && <NavLink to="/ayarlar/yayin" className="mt-1 block rounded bg-altin/20 px-2 py-1 text-altin hover:bg-altin/30">● Yayınlanmamış ayar değişikliği var</NavLink>}
          {!sync.dirty && sync.publishedHash && <span className="block">Merkezle eşit{sync.publishedBy ? ` · yayınlayan ${sync.publishedBy}` : ''}</span>}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Telefon / tablet: menü · dosya adı · sonuç · oturum; geniş ekran (xl): + dosya no / mahkeme / yer / tarih */}
        <header className="no-print sticky top-0 z-30 flex flex-nowrap items-center gap-x-2 sm:flex-wrap sm:gap-x-3 gap-y-1.5 border-b border-krem-200 bg-kagit/90 px-3 py-2 backdrop-blur sm:gap-x-5 sm:px-4 lg:px-6">
          <button className="btn-ghost h-11 w-11 shrink-0 justify-center !px-0 text-lg lg:hidden" onClick={() => setNavOpen((v) => !v)} aria-label="Menü" aria-expanded={navOpen} aria-controls="ana-menu">☰</button>
          <div className="flex min-w-0 flex-1 items-center gap-x-5 gap-y-1 overflow-hidden text-xs xl:flex-wrap">
            <Kimlik label="Dosya" etiketClass="hidden sm:inline" value={c.title} />
            <Kimlik className="hidden xl:flex" label={tutanak ? 'Tutanak No' : 'Dosya No'} value={String((tutanak ? c.dosya.tutanakNo : c.dosya.dosyaNo) ?? '—')} />
            <Kimlik className="hidden xl:flex" label={tutanak ? 'Trafik büro' : 'Mahkeme'} value={(tutanak ? c.dosya.trafikBuro : mahkemeTamAdi(c.dosya)) || '—'} />
            <Kimlik className="hidden xl:flex" label="Yer" value={[c.dosya.il, c.dosya.ilce].filter(Boolean).join(' / ') || '—'} />
            <Kimlik className="hidden xl:flex" label="Tarih" value={formatDateTR(c.kazaYeri.tarih) || '—'} />
          </div>
          {!veriGirisi && !tutanak && <div className="flex shrink-0 items-center gap-2 rounded-lg border border-krem-200 bg-white px-2 py-1 shadow-sm sm:px-3 sm:py-1.5" title="Canlı sonuç sayacı">
            <span className="etiket hidden sm:inline">Sonuç</span>
            <span className="flex items-center gap-1 text-xs font-semibold" title="ETKEN"><span className="h-2.5 w-2.5 rounded-full bg-d-etken" /> <span className="max-sm:hidden">ETKEN</span> <AnimatedNumber value={summary.etken} /></span>
            <span className="flex items-center gap-1 text-xs font-semibold" title="İNCELENMELİ"><span className="h-2.5 w-2.5 rounded-full bg-d-incelenmeli" /> <span className="max-sm:hidden">İNCELENMELİ</span> <AnimatedNumber value={summary.incelenmeli} /></span>
            {summary.tanimsiz > 0 && <span className="text-[10px] text-amber-700" title="Kural tanımsız kart">⚠ {summary.tanimsiz}</span>}
          </div>}
          <SayfaRehberi />
          <DosyaDurumu />
          {user && (
            <div className="ml-auto flex shrink-0 items-center gap-2" data-testid="oturum" title={`${user.username} · giriş: ${formatDateTR(user.loginAt.slice(0, 10))}`}>
              <NavLink to="/hesabim" aria-label="Hesabım" title="Hesabım — bilgilerim, rapor hakkı, ürettiğim raporlar" className={({ isActive }) => cn('flex min-h-11 items-center gap-2 rounded-md px-1 py-0.5 hover:bg-krem sm:min-h-0', isActive && 'bg-krem')} data-testid="hesabim-baglanti">
                <span className="hidden text-xs font-medium text-lacivert underline-offset-2 hover:underline sm:inline">{user.username}</span>
                <span aria-hidden className={cn('flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold uppercase sm:hidden', isAdmin ? 'bg-lacivert text-white' : 'bg-camgobegi-100 text-lacivert')}>{user.username.slice(0, 1)}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider max-sm:hidden', isAdmin ? 'bg-lacivert text-white' : 'bg-camgobegi-100 text-lacivert')}>{rolEtiketi(user)}</span>
              </NavLink>
              {!isAdmin && (!veriGirisi || tutanak) && typeof user.kalanPdf === 'number' && <span className={cn('text-[10px]', user.kalanPdf > 0 ? 'text-gri' : 'font-semibold text-red-700')} title="Kalan rapor çıktısı hakkı (PDF + DOCX + UYAP)" data-testid="kalan-pdf">PDF {user.kalanPdf}</span>}
              {!isAdmin && typeof user.kalanGun === 'number' && user.kalanGun <= 7 && <span className="text-[10px] text-amber-700" title={`Hesap son günü: ${user.bitis ?? ''}`}>{user.kalanGun} gün</span>}
              <button className="btn-ghost !px-2 !py-1 text-xs max-sm:min-w-11 max-sm:justify-center" aria-label="Çıkış" title="Çıkış" onClick={() => { logout(); navigate('/giris', { replace: true }) }}><span className="max-sm:hidden">Çıkış</span><span aria-hidden className="text-base sm:hidden">⏻</span></button>
            </div>
          )}
        </header>
        {bekleyenCikis && <div className="no-print mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 lg:mx-8" role="alert" data-testid="hesap-kapandi">
          <span><b>{bekleyenCikis.neden}</b> Bu sayfayı görmeye devam edebilirsiniz; başka bir sayfaya geçtiğinizde oturumunuz kapanır.</span>
          <button className="btn-outline !py-0.5 text-xs" onClick={() => logout(bekleyenCikis.neden)}>Çıkış yap</button>
        </div>}
        {warn && <div className="no-print mx-4 mt-3 flex items-center justify-between rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm text-bronz lg:mx-8" role="status">{warn}<button className="ml-3 text-xs underline" onClick={() => setWarn(null)}>kapat</button></div>}
        <main className="scroll-thin flex-1 overflow-y-auto px-4 py-5 lg:px-8">
          {!yolIzinli(user, loc.pathname, tutanak) ? <Navigate to="/dosya/giris" replace state={{ warn: YETKISIZ_SAYFA }} />
            : tutanak && !tutanakYoluAcik(loc.pathname) ? <Navigate to="/dosya/giris" replace state={{ warn: TUTANAK_KAPALI_SAYFA }} /> : <Outlet />}
        </main>
      </div>
      <ProfilSihirbazi />
      <Rehber menuAc={setNavOpen} />
    </div>
  )
}

/** Menü öğesinin üzerine gelince görünen açıklama: sayfa ne işe yarar */
const MENU_ACIKLAMA: [RegExp, string][] = [
  [/^\/dosya\/giris/, 'Kapak ve dosya kimliği: mahkeme, dosya no, il / ilçe. Yeni dosya buradan açılır.'],
  [/^\/dosya\/veri/, 'Kazaya ait tüm bilgiler: taraflar, yer ve zaman, yol, sürücü, araç, yaya, yolcu. Kaza Profili de buradadır.'],
  [/^\/dosya\/ekler/, 'Olay yeri fotoğrafları, kroki, tutanak ve diğer belgeler; rapora eklenecekleri seçin.'],
  [/^\/dosya\/kroki/, 'Kaza krokisi: yol, araç ve işaretleri sürükleyerek çizin ya da hazır krokiyi yükleyin; istenirse rapora ve tutanağa eklenir.'],
  [/^\/rapor\/bilirkisiler/, 'Uzmanlık alanı dışında kalan konular için gereken bilirkişiler: kartlardan gelen istekler, görev ve gerekçe; rapora ihtiyaç bildirimi ya da heyet tablosu olarak girer.'],
  [/^\/rapor\/aciklamalar/, 'Raporun giriş açıklamaları: görevlendirme, inceleme yöntemi ve deliller.'],
  [/^\/analiz\/yer-istatistik/, 'Kaza yeri ve zamanının incelemesi; il / ilçe istatistikleri ve modül sonuçları.'],
  [/^\/analiz\/yol-elemanlari/, 'Yol, hava ve çevre maddeleri: her madde için nedensellik derecesi seçilir, mütalaa yazılır.'],
  [/^\/sonuc/, 'Etken ve incelenmeli maddelerin özeti; raporun sonuç bölümünün taslağı.'],
  [/^\/analiz\/grup\/arac/, 'Araçlara ait maddeler: her araç için ayrı değerlendirme; durumu nedensellik derecesi belirler.'],
  [/^\/analiz\/grup\/surucu|^\/analiz\/surucu/, 'Sürücülere ait maddeler: belge, alkol, dikkat, kural ihlalleri; durumu nedensellik derecesi belirler.'],
  [/^\/analiz\/grup\/yolcu|^\/analiz\/yolcu/, 'Yolculara ait maddeler; durumu nedensellik derecesi belirler.'],
  [/^\/analiz\/grup\/yaya|^\/analiz\/yaya/, 'Yayalara ait maddeler; durumu nedensellik derecesi belirler.'],
  [/^\/analiz\/normatif/, 'Sürücü, yaya, yolcu, kurum ve kuruluşun uyması gereken kurallar; ihlaller puanlanır.'],
  [/^\/modul\/kurumlar/, 'Yoldan sorumlu kurum yönünden işaretleme ve donatı tespiti: kesim türüne göre gerekli işaretler, saha durumu, 1–25 puan.'],
  [/^\/modul\/kuruluslar/, 'Pano, kazı, kapak ve direk sahibi kuruluş yönünden tesis ve çalışma alanı tespiti; 1–25 puan.'],
  [/^\/modul\/kacinma/, 'Kazadan kaçınma senaryoları: sola, sağa, durma, ileri ve normatif hız; her taraf için ayrı.'],
  [/^\/modul\/sucun-nevi/, 'Her taraf için suçun nevi soruları ve kaza hareketleri; kusur hesabındaki çarpanı belirler.'],
  [/^\/modul\/sorumluluk/, 'Tespitler, bilirkişi kanaati ve kusur oranları bir arada.'],
  [/^\/modul\//, 'Hesap modülü: girdiler Veri Girişi\'nden gelir; sonuçlar ilgili kartlara öneri olarak ve rapora bölüm olarak eklenir.'],
  [/^\/bag-haritasi/, 'Kartların hangi veriden beslendiğini ve eksik / tutarsız alanları gösterir.'],
  [/^\/rapor\/onizleme/, 'Raporun A4 görünümü: bölümleri seçin, eksikleri tamamlayın, PDF / DOCX / UYAP çıktısı alın.'],
  [/^\/ayarlar/, 'Yönetici ayarları: listeler, katsayılar, kullanıcılar, yayın.'],
  [/^\/hesabim/, 'Hesap bilgileri ve aldığınız raporların listesi (suret yazdırma).'],
  [/^\/atama/, 'Veri girişi tamamlanan dosyayı bir bilirkişiye devreder.'],
]
const menuAciklamasi = (to: string, label: string) => MENU_ACIKLAMA.find(([r]) => r.test(to))?.[1] ?? label

/** Kaza Profili sihirbazı tek yerde: Veri Girişi'ndeki düğme ya da "Yeni dosya" açar (useCaseStore.profilSihirbazi) */
function ProfilSihirbazi() {
  const acik = useCaseStore((s) => s.profilSihirbazi)
  const ac = useCaseStore((s) => s.profilSihirbaziAc)
  return <KazaProfiliSihirbazi acik={acik} onKapat={() => ac(false)} />
}

function Kimlik({ label, value, className, etiketClass }: { label: string; value: string; className?: string; etiketClass?: string }) {
  return (
    <span className={cn('flex min-w-0 items-baseline', className)}>
      <span className={cn('etiket mr-1 shrink-0', etiketClass)}>{label}</span>
      <span className="truncate font-medium text-lacivert" title={value}>{value}</span>
    </span>
  )
}
