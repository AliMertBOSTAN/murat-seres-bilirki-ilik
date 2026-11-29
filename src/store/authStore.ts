import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { loginRequest, type KullaniciRolu, type OturumBilgisi, type UserRole } from '@/lib/central'
import { useSettingsStore } from '@/store/settingsStore'

export { DEMO_USERS } from '@/lib/central'

/**
 * `rol`: test kullanıcısının görevi ('personel' rapor yazdıramaz); yoksa 'bilirkisi'.
 * `kalanPdf`: kalan rapor çıktısı hakkı (null / yok = sınırsız). Sunucudaki `auth-me` ile tazelenir.
 */
export interface AuthUser { username: string; role: UserRole; token: string; loginAt: string; rol?: KullaniciRolu; kalanPdf?: number | null; pdfSiniri?: number | null; bitis?: string | null; kalanGun?: number | null }

interface AuthStore {
  user: AuthUser | null
  /** Son oturum kapanışının gerekçesi (ör. "Hesabın süresi doldu"); giriş sayfasında gösterilir. */
  cikisNedeni: string | null
  login: (username: string, password: string) => Promise<boolean>
  logout: (neden?: string | null) => void
  /** Sunucudan gelen güncel sınırları oturuma işler. */
  sinirlariGuncelle: (b: Partial<OturumBilgisi>) => void
}

/** Demo giriş kapısı: Netlify Function (`/api/auth-login`) → yoksa çevrimdışı DEMO_USERS. Oturum `seres-auth` anahtarında kalıcıdır. */
export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      cikisNedeni: null,
      login: async (username, password) => {
        const r = await loginRequest(username, password)
        if (!r) return false
        set({ cikisNedeni: null, user: { username: r.username, role: r.role, token: r.token, loginAt: new Date().toISOString(), rol: r.rol ?? 'bilirkisi', kalanPdf: r.kalanPdf ?? null } })
        return true
      },
      logout: (neden = null) => {
        set({ user: null, cikisNedeni: neden })
        useSettingsStore.getState().setAdminToken(null)
      },
      sinirlariGuncelle: (b) => set((s) => (s.user ? { user: { ...s.user, ...b } } : {})),
    }),
    { name: 'seres-auth', partialize: (s) => ({ user: s.user }) },
  ),
)

/** Kullanıcı raporu yazdırabilir / dışa aktarabilir mi? Değilse Türkçe gerekçe. (Sunucu ayrıca denetler.) */
export function raporEngeli(u: AuthUser | null): string | null {
  if (!u) return null
  if (u.rol === 'personel') return 'Personel rolü raporu yazdıramaz, PDF ya da DOCX olarak dışa aktaramaz. Rapor çıktısını bir bilirkişi almalıdır.'
  if (typeof u.kalanPdf === 'number' && u.kalanPdf <= 0) return `PDF sınırına ulaşıldı${u.pdfSiniri != null ? ` (${u.pdfSiniri} rapor)` : ''}. Yeni rapor çıktısı için yöneticiyle görüşün.`
  return null
}
