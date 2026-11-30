import { handleCases } from './_casesCore'
import { casesKV, secrets, usersKV } from './_usersStore'

/**
 * Kaza dosyaları (kullanıcıya özel sunucu kopyası): GET liste · GET ?id= · PUT {case, baseUpdatedAt} ·
 * DELETE ?id= (çöp kutusu) · POST ?id=&islem=geriYukle. Ayrıntı: _casesCore.ts. İçerik loglanmaz.
 */
export default async (req: Request) => handleCases(req, casesKV(), secrets(), usersKV())
