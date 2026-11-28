import { getStore } from '@netlify/blobs'
import type { KV } from './_settingsCore'

/** Netlify Blobs 'users' deposu (güçlü tutarlılık: sayaç ve kullanıcı listesi hemen görünsün). */
export function usersKV(): KV {
  const store = getStore({ name: 'users', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v) }
}
export const secrets = () => ({ admin: process.env.ADMIN_PASSCODE, user: process.env.USER_PASSCODE })
