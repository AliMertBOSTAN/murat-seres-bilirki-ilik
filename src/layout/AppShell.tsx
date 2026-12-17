import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ciktiKorumali, useAuthStore } from '@/store/authStore'
import { korumaUygula } from '@/lib/baskiKorumasi'
import { rolEtiketi, veriGirisiMi, yolIzinli, YETKISIZ_SAYFA } from '@/lib/yetki'
import { useSummary } from '@/engine/selectors'
import { GROUP_TITLES, GROUP_META } from '@/content'
import { groupBase } from '@/engine/routes'
import { formatDateTR } from '@/engine/excel-compat'
import { MODULES } from '@/modules/registry'
import { cn } from '@/ui/cn'
import { AnimatedNumber } from '@/components/AnimatedNumber'
import { listCases, loadCaseById } from '@/store/db'
import { syncFromCentral } from '@/lib/centralSync'
import { oturumBilgisi } from '@/lib/central'
import { esitlemeyiBaslat } from '@/lib/caseSync'
import { ekEsitlemesiniBaslat } from '@/lib/ekDepo'
import { KazaProfiliSihirbazi } from '@/components/KazaProfiliSihirbazi'

interface NavItem { to: string; label: string; sheet?: string; badge?: string }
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
    void syncFromCentral(); denetle()
    const onFocus = () => { if (document.visibilityState === 'visible') { void syncFromCentral(); denetle() } }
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

  const KIND: Record<string, 'araclar' | 'suruculer' | 'yolcular' | 'yayalar'> = { arac: 'araclar', surucu: 'suruculer', yolcu: 'yolcular', yaya: 'yayalar' }
  // Rapor sırası: Açıklamalar → 1. Yer-zaman → 2. Yol ve Çevre Elemanları (eski Yol ve Çevre ile birleşik) → Sonuç → 4. Araç (+ ek tespitler) → 5 → 8 → 9.
  // Menü numarası = kart kodlarının ilk hanesi (1.x yer-zaman, 2.x yol, 4.x araç, 5.x sürücü, 8.x yolcu, 9.x yaya); numarasızlar ek bölümdür.
  const SIRA = ['yol-elemanlari', 'sonuc', 'arac-st02', 'arac', 'surucu', 'yolcu', 'yaya']
  const TEKIL: Record<string, string> = { araclar: 'araç', suruculer: 'sürücü', yolcular: 'yolcu', yayalar: 'yaya' }
  const groupItem = (g: string): NavItem | null => {
    const meta = GROUP_META.find((x) => x.group === g)
    if (!meta || meta.count === meta.drafts) return null
    if (meta.legacy && !settings.showLegacy) return null
    const kind = meta.perEntity ? KIND[meta.perEntity] : null
    const base = groupBase(g)
    return { to: kind ? `${base}/1` : base, label: `${GROUP_TITLES[g] ?? g}${kind && c[kind].length > 1 ? ` · ${c[kind].length} ${TEKIL[kind]}` : ''}`, sheet: meta.sheet, badge: meta.template === 'st02' && meta.sheet !== '3.' ? 'hazırlanıyor' : undefined }
  }
  const raporItems: NavItem[] = [
    { to: '/rapor/aciklamalar', label: 'Açıklamalar', sheet: '1.' },
    { to: '/analiz/yer-istatistik', label: '1. Kazanın Yeri, Zamanı ve İstatistik', sheet: '2.' },
    ...SIRA.map((g) => (g === 'sonuc' ? { to: '/sonuc', label: 'Sonuç Özeti', sheet: 'sonuç1' } : groupItem(g))).filter((x): x is NavItem => !!x),
    // Yöneticinin bilgi bankasına eklediği bölümler (Ayarlar › Bilgi Bankası › Bölümler)
    ...settings.customGroups.map((g): NavItem => { const kind = g.perEntity ? KIND[g.perEntity] : null; return { to: kind ? `/analiz/grup/${g.id}/1` : `/analiz/grup/${g.id}`, label: `${g.title}${kind && c[kind].length > 1 ? ` · ${c[kind].length} ${TEKIL[kind]}` : ''}`, badge: 'yeni' } }),
  ]
  const taslakGruplar = GROUP_META.filter((g) => g.count === g.drafts).map((g) => g.group)
  const veriGirisi = veriGirisiMi(user)
  const dosyaGrubu: NavGroup = { title: 'Dosya', items: [{ to: '/dosya/giris', label: 'Giriş · Kapak', sheet: 'Giriş' }, { to: '/dosya/veri', label: 'Veri Girişi', sheet: 'Grş 1 · Bil List' }, { to: '/dosya/ekler', label: 'Fotoğraflar · Kroki · Ekler' }] }
  // Veri girişi rolü: yalnız veri girişi sayfaları + Bilirkişiye Ata (bkz. lib/yetki)
  const groups: NavGroup[] = veriGirisi ? [dosyaGrubu, { title: 'Atama', items: [{ to: '/atama', label: 'Bilirkişiye Ata · Atadıklarım' }] }] : [
    dosyaGrubu,
    { title: 'Rapor', items: raporItems },
    { title: 'Modüller', items: MODULES.map((m) => ({ to: m.pages[0]?.route ?? `/modul/${m.id}`, label: m.name, sheet: m.pages[0]?.sheetName, badge: m.status === 'gelistiriliyor' ? 'geliştiriliyor' : settings.enabledModules.includes(m.id) ? undefined : 'kapalı' })) },
    ...(settings.showDrafts ? [{ title: 'Taslak gruplar', items: taslakGruplar.map((g) => ({ to: `/analiz/grup/${g}`, label: GROUP_TITLES[g] ?? g, sheet: 'Tanım' })) }] : []),
    { title: 'Araçlar', items: [{ to: '/bag-haritasi', label: 'Bağ Haritası ve Kontroller' }, { to: '/rapor/onizleme', label: 'Rapor Önizleme (A4)' }, ...(isAdmin ? [{ to: '/ayarlar', label: 'Ayarlar (Yönetici)', sheet: 'Tanım · BİLGİ HESAP' }] : [])] },
  ]

  return (
    <div className="flex h-full">
      {/* Mobil menü açıkken arka plan: dokununca / Esc ile kapanır */}
      {navOpen && <div className="no-print fixed inset-0 z-30 bg-lacivert-900/40 lg:hidden" aria-hidden="true" onClick={() => setNavOpen(false)} />}
      {/* Telefon / tablet: soldan açılan çekmece (en çok ekranın %85'i; arka plan görünür kalır); lg ve üstü: sabit kenar menü */}
      <aside id="ana-menu" className={cn('no-print fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col bg-lacivert text-white transition-transform lg:static lg:max-w-none lg:translate-x-0', navOpen ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
          <img src="/brand/logo-kucuk.jpg" alt="ST Bilirkişilik" className="h-11 w-11 rounded-md bg-white/90 object-contain p-0.5" />
          <div>
            <div className="font-display text-xl font-semibold leading-none tracking-wide">SERESLER</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-altin">Bilirkişilik Sistemi</div>
          </div>
          <button type="button" className="ml-auto flex h-11 w-11 items-center justify-center rounded-md text-xl text-white/80 hover:bg-white/10 hover:text-white lg:hidden" onClick={() => setNavOpen(false)} aria-label="Gezinmeyi kapat">✕</button>
        </div>
        <nav className="scroll-thin flex-1 overflow-y-auto px-2 py-3">
          {groups.map((g) => (
            <div key={g.title} className="mb-3">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-white/65">{g.title}</div>
              {g.items.map((it) => (
                <NavLink key={it.to} to={it.to} title={menuAciklamasi(it.to, it.label)} onClick={() => setNavOpen(false)} className={({ isActive }) => cn('flex min-h-11 items-center justify-between rounded-md px-3 py-1.5 text-sm transition-colors lg:min-h-0', isActive || loc.pathname.startsWith(it.to.replace(/\/1$/, '')) ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white')}>
                  <span>
                    <span className="block leading-tight">{it.label}</span>
                                  </span>
                  {it.badge && <span className="rounded bg-altin/20 px-1.5 py-0.5 text-[9px] uppercase text-altin">{it.badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 px-4 py-3 text-[10px] text-white/70">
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
            <Kimlik className="hidden xl:flex" label="Dosya No" value={String(c.dosya.dosyaNo ?? '—')} />
            <Kimlik className="hidden xl:flex" label="Mahkeme" value={[c.dosya.mahkemeNo, c.dosya.mahkemeAdi].filter(Boolean).join(' ') || '—'} />
            <Kimlik className="hidden xl:flex" label="Yer" value={[c.dosya.il, c.dosya.ilce].filter(Boolean).join(' / ') || '—'} />
            <Kimlik className="hidden xl:flex" label="Tarih" value={formatDateTR(c.kazaYeri.tarih) || '—'} />
          </div>
          {!veriGirisi && <div className="flex shrink-0 items-center gap-2 rounded-lg border border-krem-200 bg-white px-2 py-1 shadow-sm sm:px-3 sm:py-1.5" title="Canlı sonuç sayacı">
            <span className="etiket hidden sm:inline">Sonuç</span>
            <span className="flex items-center gap-1 text-xs font-semibold" title="ETKEN"><span className="h-2.5 w-2.5 rounded-full bg-d-etken" /> <span className="max-sm:hidden">ETKEN</span> <AnimatedNumber value={summary.etken} /></span>
            <span className="flex items-center gap-1 text-xs font-semibold" title="İNCELENMELİ"><span className="h-2.5 w-2.5 rounded-full bg-d-incelenmeli" /> <span className="max-sm:hidden">İNCELENMELİ</span> <AnimatedNumber value={summary.incelenmeli} /></span>
            {summary.tanimsiz > 0 && <span className="text-[10px] text-amber-700" title="Kural tanımsız kart">⚠ {summary.tanimsiz}</span>}
          </div>}
          {user && (
            <div className="ml-auto flex shrink-0 items-center gap-2" data-testid="oturum" title={`${user.username} · giriş: ${formatDateTR(user.loginAt.slice(0, 10))}`}>
              <NavLink to="/hesabim" aria-label="Hesabım" title="Hesabım — bilgilerim, rapor hakkı, ürettiğim raporlar" className={({ isActive }) => cn('flex min-h-11 items-center gap-2 rounded-md px-1 py-0.5 hover:bg-krem sm:min-h-0', isActive && 'bg-krem')} data-testid="hesabim-baglanti">
                <span className="hidden text-xs font-medium text-lacivert underline-offset-2 hover:underline sm:inline">{user.username}</span>
                <span aria-hidden className={cn('flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold uppercase sm:hidden', isAdmin ? 'bg-lacivert text-white' : 'bg-camgobegi-100 text-lacivert')}>{user.username.slice(0, 1)}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider max-sm:hidden', isAdmin ? 'bg-lacivert text-white' : 'bg-camgobegi-100 text-lacivert')}>{rolEtiketi(user)}</span>
              </NavLink>
              {!isAdmin && !veriGirisi && typeof user.kalanPdf === 'number' && <span className={cn('text-[10px]', user.kalanPdf > 0 ? 'text-gri' : 'font-semibold text-red-700')} title="Kalan rapor çıktısı hakkı (PDF + DOCX + UYAP)" data-testid="kalan-pdf">PDF {user.kalanPdf}</span>}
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
          {yolIzinli(user, loc.pathname) ? <Outlet /> : <Navigate to="/dosya/giris" replace state={{ warn: YETKISIZ_SAYFA }} />}
        </main>
      </div>
      <ProfilSihirbazi />
    </div>
  )
}

/** Menü öğesinin üzerine gelince görünen açıklama: sayfa ne işe yarar */
const MENU_ACIKLAMA: [RegExp, string][] = [
  [/^\/dosya\/giris/, 'Kapak ve dosya kimliği: mahkeme, dosya no, il / ilçe. Yeni dosya buradan açılır.'],
  [/^\/dosya\/veri/, 'Kazaya ait tüm bilgiler: taraflar, yer ve zaman, yol, sürücü, araç, yaya, yolcu. Kaza Profili de buradadır.'],
  [/^\/dosya\/ekler/, 'Olay yeri fotoğrafları, kroki, tutanak ve diğer belgeler; rapora eklenecekleri seçin.'],
  [/^\/rapor\/aciklamalar/, 'Raporun giriş açıklamaları: görevlendirme, inceleme yöntemi ve deliller.'],
  [/^\/analiz\/yer-istatistik/, 'Kaza yeri ve zamanının incelemesi; il / ilçe istatistikleri ve modül sonuçları.'],
  [/^\/analiz\/yol-elemanlari/, 'Yol, hava ve çevre maddeleri: her madde için nedensellik derecesi seçilir, mütalaa yazılır.'],
  [/^\/sonuc/, 'Etken ve incelenmeli maddelerin özeti; raporun sonuç bölümünün taslağı.'],
  [/^\/analiz\/grup\/arac/, 'Araçlara ait maddeler: her araç için ayrı değerlendirme.'],
  [/^\/analiz\/grup\/surucu|^\/analiz\/surucu/, 'Sürücülere ait maddeler: belge, alkol, dikkat, kural ihlalleri.'],
  [/^\/analiz\/grup\/yolcu|^\/analiz\/yolcu/, 'Yolculara ait maddeler.'],
  [/^\/analiz\/grup\/yaya|^\/analiz\/yaya/, 'Yayalara ait maddeler.'],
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
