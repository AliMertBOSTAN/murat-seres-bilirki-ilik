import { handleUsers } from './_usersCore'
import { secrets, usersKV } from './_usersStore'

/** Test kullanıcıları (yalnız yönetici): GET liste · POST ekle · DELETE ?username= */
export default async (req: Request) => handleUsers(req, usersKV(), secrets())
