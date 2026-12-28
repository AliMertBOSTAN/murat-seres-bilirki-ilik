import type { Context } from '@netlify/functions'
import { handleSorgu } from './_sorguCore'
import { filesKV } from './_casesStore'
import { casesKV, secrets, settingsKV, usersKV } from './_usersStore'

/** Vatandaş sorgusu: kodla durum ve kusur oranı, bilgi / belge gönderme; bilirkişiye kod yönetimi. Ayrıntı: _sorguCore.ts. İçerik loglanmaz. */
export default async (req: Request, context: Context) => handleSorgu(req, casesKV(), filesKV(), settingsKV(), secrets(), usersKV(), { ip: context?.ip ?? null })
