import { handleRaporlar } from './_raporlarCore'
import { raporlarKV, secrets, usersKV } from './_usersStore'

/** Üretilen raporlar (yalnız kendi kayıtları): GET liste · GET ?id= dondurulmuş kopya. Ayrıntı: _raporlarCore.ts. İçerik loglanmaz. */
export default async (req: Request) => handleRaporlar(req, raporlarKV(), secrets(), usersKV())
