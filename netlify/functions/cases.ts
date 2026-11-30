import { handleCasesAtamali } from './_atamaCore'
import { casesKV } from './_casesStore'
import { secrets, usersKV } from './_usersStore'

/**
 * Kaza dosyaları (kullanıcıya özel sunucu kopyası): GET liste · GET ?id= · PUT {case, baseUpdatedAt} ·
 * DELETE ?id= (çöp kutusu) · POST ?id=&islem=geriYukle. Ayrıntı: _casesCore.ts. İçerik loglanmaz.
 * Atama sarmalayıcısı (_atamaCore.ts): bilirkişiye atanmış dosyaya eski sahibin yazması 423; listede atama bilgisi.
 */
export default async (req: Request) => handleCasesAtamali(req, casesKV(), secrets(), usersKV())
