import { handleUsers } from './_usersCore'
import { casesKV, raporlarKV, secrets, usersKV } from './_usersStore'

/**
 * Test kullanıcıları (yalnız yönetici): GET liste · POST ekle · PATCH düzenle (süre, PDF sınırı, pasif, rol, parola, sayaç sıfırla) · DELETE ?username=
 * Silinen adın yeniden kullanılmasını önlemek için raporlar / dosyalar depoları da verilir (bkz. _usersCore.ts).
 */
export default async (req: Request) => handleUsers(req, usersKV(), secrets(), { raporKv: raporlarKV(), casesKv: casesKV() })
