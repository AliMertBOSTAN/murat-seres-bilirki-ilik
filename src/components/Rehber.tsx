/**
 * "Seresler Bilirkişilik Sistemi nasıl kullanılır?" — bölüm listesi ve sayfaları gezdiren adım adım tur.
 * Tur sayfaya gider, anlatılan yeri vurgular ve yanında bir kart gösterir. Sayfa tur sırasında kullanılabilir kalır.
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { REHBER } from '@/lib/rehber/icerik'
import { gorunenBolumler, menuAdi, sayfaBolumu, useRehber } from '@/lib/rehber/durum'
import type { RehberBolumu } from '@/lib/rehber/tipler'
import { useAuthStore } from '@/store/authStore'
import { useCaseStore } from '@/store/caseStore'
import { tutanakMi } from '@/lib/raporTuru'
import { sorguAcik } from '@/lib/sorguOrtak'
import { useSettingsStore } from '@/store/settingsStore'
import { cn } from '@/ui/cn'
import { Modal } from '@/ui/primitives'

function useBolumler() {
  const user = useAuthStore((s) => s.user)
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const tutanak = tutanakMi(c), sorgu = sorguAcik(settings.vatandasSorgu)
  const bolumler = useMemo(() => gorunenBolumler(REHBER, user, settings.enabledModules, tutanak, sorgu), [user, settings.enabledModules, tutanak, sorgu])
  const ad = (b: RehberBolumu) => (b.grup === 'Başlangıç' || b.grup === 'Yönetici' ? b.baslik : menuAdi(b.yol, c, settings) ?? b.baslik)
  const cevir = (t: string) => t.replace(/\{menu:([^}]+)\}/g, (_, y: string) => menuAdi(y, c, settings) ?? y)
  return { bolumler, ad, cevir }
}

/** Ana sayfadaki büyük düğme */
export function RehberDugmesi() {
  const ac = useRehber((s) => s.listeyiAc)
  return (
    <button type="button" data-testid="rehber-ac" onClick={ac} className="mb-4 flex w-full items-center gap-3 rounded-xl border border-camgobegi/50 bg-camgobegi-100 px-4 py-3 text-left hover:border-camgobegi">
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lacivert text-lg font-bold text-white">?</span>
      <span className="min-w-0"><b className="block text-lacivert">Seresler Bilirkişilik Sistemi nasıl kullanılır?</b>
        <span className="block text-sm text-gri">Adım adım tur: nerede ne var, ne nasıl doldurulur. Girdiğiniz bilgilere dokunmaz.</span></span>
      <span aria-hidden className="ml-auto text-lacivert">→</span>
    </button>
  )
}

/** Üst çubuktaki düğme: bulunulan sayfayı anlatır; sayfanın bölümü yoksa listeyi açar */
export function SayfaRehberi() {
  const { bolumler } = useBolumler()
  const { pathname } = useLocation()
  const git = useRehber((s) => s.git), ac = useRehber((s) => s.listeyiAc)
  const b = sayfaBolumu(bolumler, pathname)
  return (
    <button type="button" data-testid="sayfa-rehberi" onClick={() => (b ? git(b.id) : ac())} aria-label="Bu sayfa nasıl kullanılır?" title="Bu sayfa nasıl kullanılır?"
      className="btn-outline shrink-0 !px-2.5 !py-1 text-xs max-[359px]:hidden max-sm:h-11 max-sm:min-w-9 max-sm:justify-center"><span aria-hidden className="font-bold">?</span><span className="max-xl:hidden">Nasıl kullanılır</span></button>
  )
}

export function Rehber({ menuAc }: { menuAc: (acik: boolean) => void }) {
  const liste = useRehber((s) => s.liste), aktif = useRehber((s) => s.aktif), kapat = useRehber((s) => s.kapat)
  const { bolumler } = useBolumler()
  const b = aktif && bolumler.find((x) => x.id === aktif.bolum)
  return <>{liste && <BolumListesi />}{b && <Tur key={b.id} bolum={b} adimNo={Math.min(aktif.adim, b.adimlar.length - 1)} menuAc={menuAc} onKapat={kapat} />}</>
}

function BolumListesi() {
  const { bolumler, ad } = useBolumler()
  const { biten, son, git, kapat } = useRehber()
  const devam = son && bolumler.find((b) => b.id === son.bolum)
  const gruplar = [...new Set(bolumler.map((b) => b.grup))]
  return (
    <Modal title="Seresler Bilirkişilik Sistemi nasıl kullanılır?" onClose={kapat}>
      <p className="text-sm text-gri">Tur sizi sayfa sayfa gezdirir, anlattığı yeri ekranda işaretler. İstediğiniz an kapatıp sonra kaldığınız yerden devam edebilirsiniz.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => git(bolumler[0].id)}>Baştan başla</button>
        {devam && <button type="button" className="btn-outline" onClick={() => git(devam.id, son.adim)}>Kaldığım yerden devam et: {ad(devam)}</button>}
      </div>
      <p className="mt-3 text-xs text-gri" data-testid="rehber-ilerleme">{bolumler.filter((b) => biten.includes(b.id)).length} / {bolumler.length} bölüm tamamlandı</p>
      {gruplar.map((g) => (
        <section key={g} className="mt-3">
          <h4 className="etiket mb-1">{g}</h4>
          <ul className="space-y-1">
            {bolumler.filter((b) => b.grup === g).map((b) => (
              <li key={b.id}>
                <button type="button" data-bolum={b.id} onClick={() => git(b.id)} className="flex w-full items-start gap-2 rounded-lg border border-krem-200 bg-white px-3 py-2 text-left hover:border-camgobegi">
                  <span className={cn('mt-0.5 w-4 shrink-0 text-sm', biten.includes(b.id) ? 'text-green-700' : 'text-gri')} aria-label={biten.includes(b.id) ? 'tamamlandı' : undefined}>{biten.includes(b.id) ? '✓' : '○'}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-lacivert">{ad(b)}</span><span className="block text-xs text-gri">{b.ozet}</span></span>
                  <span className="shrink-0 text-[11px] text-gri">{b.adimlar.length} adım</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  )
}

interface Kutu { x: number; y: number; w: number; h: number }
/** Seçicinin ekranda yer kaplayan ilk eşleşmesi */
const gorunurOge = (secici: string) => Array.from(document.querySelectorAll<HTMLElement>(secici)).find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' })
const PAY = 6, ARA = 14

/** Kartın yeri: hedefin altı, üstü, sağı, solu; hiçbirine sığmazsa hedefin üstüne binse de sağ alt köşe */
function kartYeri(k: Kutu | null, kw: number, kh: number): { left: number; top: number } {
  const W = window.innerWidth, H = window.innerHeight
  const sikistir = (v: number, enCok: number) => Math.max(ARA, Math.min(v, enCok - ARA))
  if (!k) return { left: (W - kw) / 2, top: Math.max(ARA, (H - kh) / 2) }
  if (W < 640) return { left: (W - kw) / 2, top: k.y + k.h / 2 > H / 2 ? ARA : H - kh - ARA }
  const left = sikistir(k.x, W - kw), top = sikistir(k.y, H - kh)
  if (k.y + k.h + ARA + kh < H - 4) return { left, top: k.y + k.h + ARA }
  if (k.y - ARA - kh > 4) return { left, top: k.y - ARA - kh }
  if (k.x + k.w + ARA + kw < W - 4) return { left: k.x + k.w + ARA, top }
  if (k.x - ARA - kw > 4) return { left: k.x - ARA - kw, top }
  return { left: W - kw - ARA, top: H - kh - ARA }
}

function Tur({ bolum, adimNo, menuAc, onKapat }: { bolum: RehberBolumu; adimNo: number; menuAc: (acik: boolean) => void; onKapat: () => void }) {
  const { bolumler, ad, cevir } = useBolumler()
  const { git, bitir, listeyiAc } = useRehber()
  const navigate = useNavigate()
  const loc = useLocation()
  const kart = useRef<HTMLDivElement>(null)
  const [kutu, setKutu] = useState<Kutu | null>(null)
  const [durum, setDurum] = useState<'araniyor' | 'bulundu' | 'yok'>('araniyor')
  const [boy, setBoy] = useState({ w: 380, h: 220 })
  const adim = bolum.adimlar[adimNo], yol = adim.yol ?? bolum.yol
  const sira = bolumler.findIndex((b) => b.id === bolum.id), sonraki = bolumler[sira + 1], onceki = bolumler[sira - 1]
  const sonAdim = adimNo === bolum.adimlar.length - 1
  const uzakta = loc.pathname !== yol.split('#')[0]

  const sayfayaGit = () => { if (window.location.pathname + decodeURIComponent(window.location.hash) !== yol) navigate(yol) }
  useEffect(sayfayaGit, [bolum.id, adimNo]) // eslint-disable-line react-hooks/exhaustive-deps

  // Hedefi bul (sayfa geç yüklenebilir), görünür yere kaydır, sonra konumunu izle
  useEffect(() => {
    setDurum('araniyor'); setKutu(null)
    if (uzakta) return
    if (!adim.hedef) { setDurum('yok'); menuAc(false); return }
    const bas = performance.now()
    let kaydirildi = 0, zaman = 0
    const izle = () => {
      const e = gorunurOge(adim.hedef!)
      if (e) {
        if (!kaydirildi) {
          kaydirildi = performance.now()
          const menude = !!e.closest('#ana-menu')
          menuAc(menude) // telefonda çekmece; geniş ekranda etkisiz
          e.scrollIntoView({ block: e.offsetHeight > window.innerHeight * 0.5 ? 'start' : 'center', inline: 'nearest' })
        } else if (kaydirildi > 0 && performance.now() - kaydirildi > 500) {
          // Veri Girişi alanı odaklarken sayfayı kaydırabilir: hedef ekran dışında kaldıysa bir kez daha getir
          const r = e.getBoundingClientRect()
          if (r.bottom < 60 || r.top > window.innerHeight - 40) e.scrollIntoView({ block: 'center' })
          kaydirildi = -1
        }
        const r = e.getBoundingClientRect()
        const x = Math.max(0, r.left - PAY), y = Math.max(0, r.top - PAY)
        const yeni = { x, y, w: Math.min(window.innerWidth, r.right + PAY) - x, h: Math.min(window.innerHeight, r.bottom + PAY) - y }
        setKutu((k) => (yeni.w <= 0 || yeni.h <= 0 ? null : k && k.x === yeni.x && k.y === yeni.y && k.w === yeni.w && k.h === yeni.h ? k : yeni))
        setDurum('bulundu')
      } else if (performance.now() - bas > 5000) { setKutu(null); setDurum('yok') }
      zaman = window.setTimeout(izle, 80)
    }
    zaman = window.setTimeout(izle, 60) // sayfa değişince AppShell menüyü kapatır; menü ondan sonra açılsın
    return () => clearTimeout(zaman)
  }, [bolum.id, adimNo, uzakta]) // eslint-disable-line react-hooks/exhaustive-deps

  // Kartın gerçek boyu her çizimde, ekrana basılmadan ölçülür (metin uzayınca kart ekrandan taşmasın); pencere boyu değişince de
  const olc = () => { const e = kart.current; if (e) setBoy((b) => (b.w === e.offsetWidth && b.h === e.offsetHeight ? b : { w: e.offsetWidth, h: e.offsetHeight })) }
  useLayoutEffect(olc)
  const [, yenile] = useState(0)
  useEffect(() => { const f = () => yenile((n) => n + 1); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  useEffect(() => { kart.current?.focus({ preventScroll: true }) }, [adimNo])
  // Kapanınca telefondaki menü çekmecesi açık kalmasın
  useEffect(() => () => menuAc(false), []) // eslint-disable-line react-hooks/exhaustive-deps

  const ileri = () => { if (!sonAdim) git(bolum.id, adimNo + 1); else { bitir(bolum.id); if (sonraki) git(sonraki.id); else listeyiAc() } }
  const geri = () => { if (adimNo > 0) git(bolum.id, adimNo - 1); else if (onceki) git(onceki.id, onceki.adimlar.length - 1) }
  const tus = useRef({ ileri, geri, onKapat })
  tus.current = { ileri, geri, onKapat }
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const baska = Array.from(document.querySelectorAll('[role="dialog"]')).some((d) => d !== kart.current)
      if (baska || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable="true"], [role="combobox"], [role="tab"]')) return
      if (e.key === 'Escape') tus.current.onKapat()
      else if (e.key === 'ArrowRight') tus.current.ileri()
      else if (e.key === 'ArrowLeft') tus.current.geri()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  const yer = kartYeri(uzakta ? null : kutu, boy.w, boy.h)
  return (
    <>
      {kutu && !uzakta && <div aria-hidden data-testid="rehber-isik" className="no-print pointer-events-none fixed z-[60] rounded-lg outline-2 outline-altin transition-all duration-200" style={{ left: kutu.x, top: kutu.y, width: kutu.w, height: kutu.h, boxShadow: '0 0 0 9999px rgb(10 25 47 / 0.5)' }} />}
      <div ref={kart} role="dialog" aria-label="Kullanım rehberi" tabIndex={-1} data-testid="rehber-karti" data-hedef={durum} data-adim={`${bolum.id}:${adimNo}`}
        className="no-print fixed z-[61] flex max-h-[min(70vh,32rem)] w-[min(24rem,calc(100vw-1.75rem))] flex-col rounded-xl border border-altin/60 bg-kagit shadow-2xl outline-none" style={yer}>
        <header className="flex items-start justify-between gap-2 px-4 pt-3">
          <div className="min-w-0 text-[11px] text-gri"><b className="text-lacivert">{ad(bolum)}</b> · bölüm {sira + 1}/{bolumler.length} · adım {adimNo + 1}/{bolum.adimlar.length}</div>
          <button type="button" className="btn-ghost -mr-2 -mt-1 !px-2 !py-0.5 max-sm:h-11 max-sm:min-w-11 max-sm:justify-center" onClick={onKapat} aria-label="Rehberi kapat">✕</button>
        </header>
        <div className="scroll-thin overflow-y-auto px-4 pb-1" aria-live="polite">
          <h3 className="text-lg font-semibold leading-snug text-lacivert">{cevir(adim.baslik)}</h3>
          <p className="mt-1 text-sm leading-relaxed"><Metin t={cevir(adim.metin)} /></p>
          {adim.ipucu && <p className="mt-2 rounded-lg bg-altin-100 px-3 py-1.5 text-xs text-bronz">💡 <Metin t={cevir(adim.ipucu)} /></p>}
          {adim.hedef && durum === 'yok' && <p className="mt-2 text-[11px] text-gri">Bu alan şu anda ekranda yok; ilgili bilgi girilince görünür.</p>}
          {uzakta && <button type="button" className="mt-2 text-xs text-camgobegi underline" onClick={sayfayaGit}>Başka bir sayfadasınız. Anlatılan sayfaya dön</button>}
        </div>
        <footer className="flex flex-wrap items-center gap-2 px-4 py-3">
          <button type="button" className="btn-ghost !px-2 !py-1 text-xs max-sm:min-h-11" onClick={listeyiAc}>Bölümler</button>
          <span className="ml-auto flex gap-2">
            <button type="button" className="btn-outline !py-1 text-sm max-sm:min-h-11" onClick={geri} disabled={adimNo === 0 && !onceki}>Geri</button>
            <button type="button" className="btn-primary !py-1 text-sm max-sm:min-h-11" onClick={ileri}>{!sonAdim ? 'İleri' : sonraki ? 'Sonraki bölüm' : 'Bitir'}</button>
          </span>
        </footer>
      </div>
    </>
  )
}

function Metin({ t }: { t: string }) {
  return <>{t.split('\n').map((s, i) => <Fragment key={i}>{i > 0 && <br />}{s.split(/\*\*(.+?)\*\*/g).map((p, j) => (j % 2 ? <b key={j}>{p}</b> : p))}</Fragment>)}</>
}
