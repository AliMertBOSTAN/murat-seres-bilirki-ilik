import { handleUsers } from './_usersCore'
import { secrets, usersKV } from './_usersStore'

/** Test kullanıcıları (yalnız yönetici): GET liste · POST ekle · PATCH düzenle (süre, PDF sınırı, pasif, rol, parola, sayaç sıfırla) · DELETE ?username= */
export default async (req: Request) => handleUsers(req, usersKV(), secrets())
