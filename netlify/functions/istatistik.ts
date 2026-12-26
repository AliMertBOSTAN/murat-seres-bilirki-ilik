import { handleIstatistik } from './_istatistikCore'
import { casesKV, raporlarKV, secrets, settingsKV, usersKV } from './_usersStore'

/** Sistem istatistiği: GET ?il=&ilce=&mahalle=&haric= (anonim toplamlar) · yönetici: GET ?islem=kayitlar, POST ?islem=haric. Ayrıntı: _istatistikCore.ts */
export default async (req: Request) => handleIstatistik(req, casesKV(), raporlarKV(), settingsKV(), secrets(), usersKV())
