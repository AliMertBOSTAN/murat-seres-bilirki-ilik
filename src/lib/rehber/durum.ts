/** Rehberin durumu (açık bölüm / adım, tamamlanan bölümler) ve kullanıcıya görünen bölümlerin seçimi. Kaza dosyasına hiçbir şey yazmaz. */
import { create } from 'zustand'
import { raporMenusu } from '@/layout/raporMenusu'
import type { KullaniciRolu, UserRole } from '@/lib/central'
import { veriGirisiMi, yolIzinli } from '@/lib/yetki'
import { useAuthStore } from '@/store/authStore'
import { tutanakYoluAcik } from '@/lib/raporTuru'
import type { CaseData } from '@/model/case'
import { MODULES } from '@/modules/registry'
import type { useSettingsStore } from '@/store/settingsStore'
import type { RehberBolumu } from './tipler'

const ANAHTAR = 'seres-rehber'
interface Kayit { biten: string[]; son: { bolum: string; adim: number } | null }
const oku = (): Kayit => { try { const k = JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') as Partial<Kayit>; return { biten: Array.isArray(k.biten) ? k.biten : [], son: k.son ?? null } } catch { return { biten: [], son: null } } }
const yaz = (k: Kayit) => { try { localStorage.setItem(ANAHTAR, JSON.stringify(k)) } catch { /* yok say */ } }

/** Açık tur bu sekmede hatırlanır: yeni sürüm yayınlanınca sayfa kendini yeniler (lib/surumYenile), tur aynı adımdan sürsün */
const ACIK = 'seres-rehber-acik'
const acikOku = (): Kayit['son'] => { try { return JSON.parse(sessionStorage.getItem(ACIK) ?? 'null') as Kayit['son'] } catch { return null } }
const acikYaz = (a: Kayit['son']) => { try { if (a) sessionStorage.setItem(ACIK, JSON.stringify(a)); else sessionStorage.removeItem(ACIK) } catch { /* yok say */ } }

interface RehberDurumu extends Kayit {
  liste: boolean
  aktif: { bolum: string; adim: number } | null
  listeyiAc: () => void
  git: (bolum: string, adim?: number) => void
  bitir: (bolum: string) => void
  kapat: () => void
}
export const useRehber = create<RehberDurumu>((set, get) => ({
  ...oku(), liste: false, aktif: acikOku(),
  listeyiAc: () => { set({ liste: true, aktif: null }); acikYaz(null) },
  git: (bolum, adim = 0) => { const son = { bolum, adim }; set({ aktif: son, son, liste: false }); yaz({ biten: get().biten, son }); acikYaz(son) },
  bitir: (bolum) => { const biten = [...new Set([...get().biten, bolum])]; set({ biten }); yaz({ biten, son: get().son }) },
  kapat: () => { set({ liste: false, aktif: null }); acikYaz(null) },
}))

type Ayarlar = ReturnType<typeof useSettingsStore.getState>['settings']
type Kim = { role?: UserRole; rol?: KullaniciRolu } | null | undefined

/** Kullanıcının rolüne ve açık modüllere göre gösterilecek bölümler */
export function gorunenBolumler(hepsi: RehberBolumu[], user: Kim, acikModuller: string[], tutanak = false, sorgu = false): RehberBolumu[] {
  return hepsi.filter((b) => (!tutanak || tutanakYoluAcik(b.yol.split('#')[0])) && yolIzinli(user, b.yol.split('#')[0], tutanak) && (!b.modul || acikModuller.includes(b.modul))
    && (b.yalniz === 'yonetici' ? user?.role === 'admin' : b.yalniz === 'veri-girisi' ? veriGirisiMi(user) : true))
    .map((b) => ({ ...b, adimlar: b.adimlar.filter((a) => !(a.veriGirisindeYok && veriGirisiMi(user)) && (!a.sorguAcikken || (sorgu && !tutanak && user?.rol !== 'personel'))) }))
}

const SABIT: Record<string, string> = {
  '/dosya/giris': 'Giriş ve Kapak', '/dosya/veri': 'Veri Girişi', '/dosya/ekler': 'Fotoğraflar ve Ekler', '/dosya/kroki': 'Kaza Krokisi', '/atama': 'Bilirkişiye Ata ve Atadıklarım',
  '/bag-haritasi': 'Bağ Haritası ve Kontroller', '/rapor/onizleme': 'Rapor Önizleme', '/ayarlar': 'Ayarlar', '/hesabim': 'Hesabım', '/istatistik': 'Sistem İstatistiği',
}
const taban = (y: string) => y.split('#')[0].replace(/\/\d+$/, '')
/** Sayfanın menüdeki güncel adı (rapor bölümlerinde numarasıyla); menüde yoksa undefined */
export function menuAdi(yol: string, c: CaseData, settings: Ayarlar): string | undefined {
  const m = raporMenusu(c, settings), i = m.findIndex((x) => taban(x.to) === taban(yol))
  if (i >= 0) {
    if (!m[i].alt || /^\/analiz\/(grup|arac)/.test(m[i].to)) return m[i].label
    const ust = m.slice(0, i).reverse().find((x) => !x.alt)
    return ust ? `${ust.label} › ${m[i].label}` : m[i].label
  }
  return SABIT[taban(yol)] ?? MODULES.find((x) => x.pages[0]?.route === taban(yol))?.name.replace(/\s*\((Sayfa \d+|Solar Glare)\)\s*$/i, '').replace(/\s+Modülü$/i, '').trim()
}

/** Bulunulan sayfayı anlatan bölüm (en uzun eşleşen yol); yoksa undefined */
export function sayfaBolumu(bolumler: RehberBolumu[], yol: string): RehberBolumu | undefined {
  const y = taban(yol)
  return bolumler.filter((b) => b.grup !== 'Başlangıç' && (y === taban(b.yol) || y.startsWith(`${taban(b.yol)}/`))).sort((a, b) => taban(b.yol).length - taban(a.yol).length)[0]
}

// Oturum kapanınca tur da kapanır; sonraki kullanıcının ekranında açılmasın
useAuthStore.subscribe((s) => { if (!s.user && useRehber.getState().aktif) useRehber.getState().kapat() })
