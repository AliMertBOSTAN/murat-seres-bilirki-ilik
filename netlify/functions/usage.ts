import { handleUsage } from './_usersCore'
import { secrets, usersKV } from './_usersStore'

/** Kullanım sayacı: POST {olay:'pdf'} — PDF / yazdırma */
export default async (req: Request) => handleUsage(req, usersKV(), secrets())
