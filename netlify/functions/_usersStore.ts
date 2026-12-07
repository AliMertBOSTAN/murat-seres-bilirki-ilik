import { getStore } from '@netlify/blobs'
import type { KV } from './_settingsCore'
import type { CasesKV } from './_casesCore'

/** Blobs list(): sayfalamayı kendisi yürütür, tüm anahtarları döner (yedekleme). */
const listeleyici = (store: ReturnType<typeof getStore>) => async (prefix?: string) => (await store.list(prefix ? { prefix } : {})).blobs.map((b) => b.key)

/** Netlify Blobs 'settings' deposu (merkezi ayarlar: current + history/…; bkz. _settingsCore.ts). */
export function settingsKV(): KV {
  const store = getStore('settings')
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k), list: listeleyici(store) }
}
/** Netlify Blobs 'users' deposu (güçlü tutarlılık: sayaç ve kullanıcı listesi hemen görünsün). */
export function usersKV(): KV {
  const store = getStore({ name: 'users', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k), list: listeleyici(store) }
}
/** Netlify Blobs 'raporlar' deposu: üretilen raporlar kütüğü + dondurulmuş kopyalar (bkz. _raporlarCore.ts). */
export function raporlarKV(): CasesKV {
  const store = getStore({ name: 'raporlar', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k), list: listeleyici(store) }
}
/** Netlify Blobs 'cases' deposu: kullanıcıya özel kaza dosyaları (bkz. _casesCore.ts). */
export function casesKV(): CasesKV {
  const store = getStore({ name: 'cases', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k), list: listeleyici(store) }
}
export const secrets = () => ({ admin: process.env.ADMIN_PASSCODE, user: process.env.USER_PASSCODE })
