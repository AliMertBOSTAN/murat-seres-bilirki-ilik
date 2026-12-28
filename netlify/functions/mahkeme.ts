import { handleMahkeme } from './_mahkemeCore'
import { filesKV } from './_casesStore'
import { casesKV, raporlarKV, secrets, usersKV } from './_usersStore'

/** Hakim / hakime ekranı: kendi mahkemesine sunulan raporlar, suret ve ek rapor isteği. Ayrıntı: _mahkemeCore.ts. İçerik loglanmaz. */
export default async (req: Request) => handleMahkeme(req, casesKV(), filesKV(), raporlarKV(), secrets(), usersKV())
