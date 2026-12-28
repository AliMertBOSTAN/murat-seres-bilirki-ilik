import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { loginRequest, type KullaniciRolu, type OturumBilgisi, type UserRole } from '@/lib/central'
import { useSettingsStore } from '@/store/settingsStore'

export { DEMO_USERS } from '@/lib/central'

/**
 * `rol`: test kullanıcısının görevi ('personel' rapor yazdıramaz); yoksa 'bilirkisi'.
 * `kalanPdf`: kalan rapor çıktısı hakkı (null / yok = sınırsız). Sunucudaki `auth-me` ile tazelenir.
 */
export interface AuthUser { username: string; role: UserRole; token: string; loginAt: string; rol?: KullaniciRolu; kalanPdf?: number | null; pdfSiniri?: number | null; bitis?: string | null; kalanGun?: number | null; pdfCount?: number | null; test?: boolean; /** Hakim / hakime hesabının mahkemesi */ mahkeme?: string }

interface AuthStore {
  user: AuthUser | null
  /** Son oturum kapanışının gerekçesi (ör. "Hesabın süresi doldu"); giriş sayfasında gösterilir. */
  cikisNedeni: string | null
  login: (username: string, password: string) => Promise<boolean>
  logout: (neden?: string | null) => void
  /**
   * Hesap bu oturumda kapandı (son rapor hakkı kullanıldı): kullanıcı bulunduğu sayfayı görmeye devam eder, başka sayfaya
   * geçince (AppShell) oturum `neden` ile kapanır. Bu arada sunucunun 401 yanıtları oturumu hemen kapatmaz.
   */
  bekleyenCikis: { neden: string; yol: string } | null
  cikisiBeklet: (neden: string, yol: string) => void
  /** Sunucudan gelen güncel sınırları oturuma işler. */
  sinirlariGuncelle: (b: Partial<OturumBilgisi>) => void
}

/** Demo giriş kapısı: Netlify Function (`/api/auth-login`) → yoksa çevrimdışı DEMO_USERS. Oturum `seres-auth` anahtarında kalıcıdır. */
export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      cikisNedeni: null,
      bekleyenCikis: null,
      login: async (username, password) => {
        const r = await loginRequest(username, password)
        if (!r) return false
        set({ cikisNedeni: null, bekleyenCikis: null, user: { username: r.username, role: r.role, token: r.token, loginAt: new Date().toISOString(), rol: r.rol ?? 'bilirkisi', kalanPdf: r.kalanPdf ?? null, pdfSiniri: r.pdfSiniri ?? null, test: r.test === true, mahkeme: r.mahkeme } })
        return true
      },
      logout: (neden = null) => {
        set({ user: null, cikisNedeni: neden, bekleyenCikis: null })
        useSettingsStore.getState().setAdminToken(null)
      },
      cikisiBeklet: (neden, yol) => set({ bekleyenCikis: { neden, yol } }),
      sinirlariGuncelle: (b) => set((s) => (s.user ? { user: { ...s.user, ...b } } : {})),
    }),
    { name: 'seres-auth', partialize: (s) => ({ user: s.user }) },
  ),
)

/**
 * Rapor çıktısı korumalı mı (test kullanıcısı ya da personel)? Korumalı oturumda tarayıcının yazdırma komutu (Ctrl+P) raporu
 * basmaz, yalnız "düğmeyi kullanın" uyarısı basar; rapor ancak sunucu onayıyla `cikti-onayli` sınıfı eklenince basılır
 * (src/lib/baskiKorumasi.ts). Rapor sayfasında metin seçimi / kopyalama kapalıdır; ekranda "ÖNİZLEME" filigranı görünür.
 */
export function ciktiKorumali(u: AuthUser | null): boolean {
  return !!u && u.role !== 'admin' && (u.test === true || u.rol === 'personel' || u.rol === 'veri-girisi')
}

/** Veri girişi ve personel rolleri rapor çıktısı alamaz, yalnız kaza tutanağı alır */
export const yalnizTutanakRolu = (u: AuthUser | null) => !!u && u.role !== 'admin' && (u.rol === 'personel' || u.rol === 'veri-girisi')
/** Kullanıcı raporu (tutanak: açık belge kaza tutanağı) yazdırabilir / dışa aktarabilir mi? Değilse Türkçe gerekçe. (Sunucu ayrıca denetler.) */
export function raporEngeli(u: AuthUser | null, tutanak = false): string | null {
  if (!u) return null
  if (!tutanak && u.rol === 'veri-girisi') return 'Trafik memuru rapor çıktısı alamaz; dosyayı bir bilirkişiye atayın.'
  if (!tutanak && u.rol === 'personel') return 'Personel rolü raporu yazdıramaz, PDF ya da DOCX olarak dışa aktaramaz. Rapor çıktısını bir bilirkişi almalıdır.'
  if (typeof u.kalanPdf === 'number' && u.kalanPdf <= 0) return `PDF sınırına ulaşıldı${u.pdfSiniri != null ? ` (${u.pdfSiniri} rapor)` : ''}. Yeni rapor çıktısı için yöneticiyle görüşün.`
  return null
}
