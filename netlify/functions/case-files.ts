import { handleCaseFilesAtamali } from './_atamaCore'
import { filesKV } from './_casesStore'
import { casesKV, secrets, usersKV } from './_usersStore'

/**
 * Kaza dosyası ekleri (ikili; kullanıcıya özel sunucu yedeği): PUT / GET / DELETE ?caseId=&id= ·
 * DELETE ?caseId= (dosyanın tüm ekleri). Ayrıntı: _caseFilesCore.ts. İçerik loglanmaz.
 * Atama sarmalayıcısı (_atamaCore.ts): bilirkişiye atanmış dosyanın eklerine eski sahibin yazması 423.
 */
export default async (req: Request) => handleCaseFilesAtamali(req, filesKV(), casesKV(), secrets(), usersKV())
