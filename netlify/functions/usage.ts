import { handleUsage } from './_usersCore'
import { raporlarKV, secrets, usersKV } from './_usersStore'

/** Rapor çıktısı izni + sayaç + üretilen raporlar kütüğü: POST {olay:'pdf'|'docx', caseId?, kimlik?, snapshot?} — ayrıntı: _usersCore.ts, _raporlarCore.ts */
export default async (req: Request) => handleUsage(req, usersKV(), secrets(), raporlarKV())
