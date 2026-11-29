import { getStore } from '@netlify/blobs'
import { handleCases, type CasesKV } from './_casesCore'
import { secrets, usersKV } from './_usersStore'

/**
 * Kaza dosyaları (kullanıcıya özel sunucu kopyası): GET liste · GET ?id= · PUT {case, baseUpdatedAt} ·
 * DELETE ?id= (çöp kutusu) · POST ?id=&islem=geriYukle. Ayrıntı: _casesCore.ts. İçerik loglanmaz.
 */
function casesKV(): CasesKV {
  const store = getStore({ name: 'cases', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k) }
}

export default async (req: Request) => handleCases(req, casesKV(), secrets(), usersKV())
