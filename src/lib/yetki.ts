/**
 * Rol tabanlı sayfa yetkisi (istemci). Sunucu ayrıca denetler: rapor çıktısı (/api/usage) ve dosya atama (/api/atama).
 *
 * Trafik memuru (kayıtlı rol adı 'veri-girisi'; 28.12.2026'ya kadar ekranda "Veri Girişi") yalnız veri girişi sayfalarını görür: Giriş · Kapak, Veri Girişi, Fotoğraflar · Ekler, Kaza Krokisi,
 * Bilirkişiye Ata, Sistem İstatistiği (anonim toplamlar) ve Hesabım. Etken grupları, modüller, sonuç, bağ haritası, açıklamalar, rapor önizleme ve ayarlar kapalıdır;
 * bu yollara doğrudan gidilirse Giriş sayfasına yönlendirilir. Açık dosya kaza tutanağıysa tutanağın önizlemesi, çıktısı ve hesap
 * modülleri de açıktır; rapora çevrilince yeniden kapanır.
 *
 * Hakim / hakime yalnız Mahkeme Dosyaları'nı ve Hesabım'ı görür (kendi çerçevesi: layout/HakimKabuk).
 */
import type { KullaniciRolu, UserRole } from '@/lib/central'
import { MAHKEME_YOLU } from '@/lib/mahkemeEkrani'

export const VERI_GIRISI_YOLLARI = ['/dosya/giris', '/dosya/veri', '/dosya/ekler', '/dosya/kroki', '/atama', '/hesabim', '/istatistik'] as const

type Kim = { role?: UserRole; rol?: KullaniciRolu } | null | undefined

export const veriGirisiMi = (u: Kim) => !!u && u.role !== 'admin' && u.rol === 'veri-girisi'

export const hakimMi = (u: Kim) => !!u && u.role !== 'admin' && u.rol === 'hakim'

/** Kaza tutanağını hazırlayan veri girişi kullanıcısına ayrıca açılan sayfalar (hangi modüllerin açık olduğu: lib/raporTuru) */
const TUTANAK_EK_YOLLARI = ['/rapor/onizleme', '/modul']

/** Bu yol bu kullanıcıya açık mı? `tutanak`: açık dosya kaza tutanağı. (Yönetici yolları ayrıca RequireAdmin ile korunur.) */
export function yolIzinli(u: Kim, yol: string, tutanak = false): boolean {
  const icinde = (l: readonly string[]) => l.some((p) => yol === p || yol.startsWith(`${p}/`))
  if (hakimMi(u)) return icinde([MAHKEME_YOLU, '/hesabim'])
  if (!veriGirisiMi(u)) return true
  return icinde([...VERI_GIRISI_YOLLARI, ...(tutanak ? TUTANAK_EK_YOLLARI : [])])
}

export function rolEtiketi(u: Kim): string {
  if (!u) return ''
  if (u.role === 'admin') return 'Yönetici'
  return u.rol === 'personel' ? 'Personel' : u.rol === 'veri-girisi' ? 'Trafik Memuru' : u.rol === 'hakim' ? 'Hakim / Hakime' : 'Bilirkişi'
}

export const YETKISIZ_SAYFA = 'Bu sayfa trafik memuru rolüne kapalıdır. Veri girişini tamamlayınca dosyayı "Bilirkişiye Ata" sayfasından bir bilirkişiye atayın.'
