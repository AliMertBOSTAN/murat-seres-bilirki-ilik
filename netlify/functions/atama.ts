import { handleAtama } from './_atamaCore'
import { filesKV } from './_casesStore'
import { casesKV, secrets, usersKV } from './_usersStore'

/**
 * Veri girişi → bilirkişiye dosya atama: GET (atadıklarım / gelenler) · GET ?islem=bilirkisiler · GET ?islem=tumu (yönetici) ·
 * POST {caseId, hedef, not?, baseUpdatedAt?} · POST ?islem=goruldu {caseId}. Ayrıntı: _atamaCore.ts. İçerik loglanmaz.
 */
export default async (req: Request) => handleAtama(req, casesKV(), filesKV(), secrets(), usersKV())
