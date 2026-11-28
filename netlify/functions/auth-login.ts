import type { Context } from '@netlify/functions'
import { handleLogin } from './_usersCore'
import { secrets, usersKV } from './_usersStore'

/**
 * Giriş: yerleşik hesaplar (admin → ADMIN_PASSCODE, bilirkisi → USER_PASSCODE) ve yönetici panelinden
 * tanımlanan test kullanıcıları (Blobs 'users'; parola PBKDF2 özeti). Her başarılı girişte IP, yaklaşık konum
 * (Netlify geo), cihaz / tarayıcı ve cihaz kimliği kaydedilir. Ayrıntı: _usersCore.ts
 */
export default async (req: Request, context: Context) => {
  const g = context?.geo
  const konum = g ? [g.city, g.subdivision?.name, g.country?.name].filter(Boolean).join(', ') || null : null
  return handleLogin(req, usersKV(), secrets(), { ip: context?.ip ?? null, konum })
}
