import { getStore } from '@netlify/blobs'
import { handleOrtakListe } from './_ortakListeCore'
import { secrets, usersKV } from './_usersStore'

/** Bilirkişilerin elle eklediği tespit ve tedbirlerin ortak listesi: GET · POST {islemler} · DELETE. Ayrıntı: _ortakListeCore.ts. */
export default async (req: Request) => {
  // Eklenen kayıt hemen görünsün: 'settings' deposu burada güçlü tutarlılıkla okunur
  const store = getStore({ name: 'settings', consistency: 'strong' })
  return handleOrtakListe(req, { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v) }, secrets(), usersKV())
}
