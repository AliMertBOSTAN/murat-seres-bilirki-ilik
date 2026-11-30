import { getStore } from '@netlify/blobs'
import type { KV } from './_settingsCore'
import type { CasesKV } from './_casesCore'

/** Netlify Blobs 'users' deposu (güçlü tutarlılık: sayaç ve kullanıcı listesi hemen görünsün). */
export function usersKV(): KV {
  const store = getStore({ name: 'users', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v) }
}
/** Netlify Blobs 'raporlar' deposu: üretilen raporlar kütüğü + dondurulmuş kopyalar (bkz. _raporlarCore.ts). */
export function raporlarKV(): CasesKV {
  const store = getStore({ name: 'raporlar', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k) }
}
/** Netlify Blobs 'cases' deposu: kullanıcıya özel kaza dosyaları (bkz. _casesCore.ts). */
export function casesKV(): CasesKV {
  const store = getStore({ name: 'cases', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k) }
}
export const secrets = () => ({ admin: process.env.ADMIN_PASSCODE, user: process.env.USER_PASSCODE })
