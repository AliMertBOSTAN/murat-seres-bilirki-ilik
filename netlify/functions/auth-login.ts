import { handleLogin } from './_usersCore'
import { secrets, usersKV } from './_usersStore'

/**
 * Giriş: yerleşik hesaplar (admin → ADMIN_PASSCODE, bilirkisi → USER_PASSCODE) ve yönetici panelinden
 * tanımlanan test kullanıcıları (Blobs 'users'; parola PBKDF2 özeti). Ayrıntı: _usersCore.ts
 */
export default async (req: Request) => handleLogin(req, usersKV(), secrets())
