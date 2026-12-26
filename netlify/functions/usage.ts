import { handleUsageIstatistikli } from './_istatistikCore'
import { casesKV, raporlarKV, secrets, usersKV } from './_usersStore'

/** Rapor çıktısı izni + sayaç + üretilen raporlar kütüğü: POST {olay:'pdf'|'docx', caseId?, kimlik?, snapshot?} — ayrıntı: _usersCore.ts, _raporlarCore.ts */
export default async (req: Request) => handleUsageIstatistikli(req, usersKV(), secrets(), raporlarKV(), casesKV())
