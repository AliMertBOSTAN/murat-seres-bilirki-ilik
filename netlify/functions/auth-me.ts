import { handleMe } from './_usersCore'
import { secrets, usersKV } from './_usersStore'

export default async (req: Request) => handleMe(req, usersKV(), secrets())
