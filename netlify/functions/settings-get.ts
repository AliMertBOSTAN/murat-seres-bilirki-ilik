import { getStore } from '@netlify/blobs'
import { handleSettingsGet } from './_settingsCore'

export default async () => {
  const store = getStore('settings')
  return handleSettingsGet({ get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v) })
}
