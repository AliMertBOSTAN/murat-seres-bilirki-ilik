import { getStore } from '@netlify/blobs'
import { handleSettingsPut } from './_settingsCore'

export default async (req: Request) => {
  const store = getStore('settings')
  return handleSettingsPut(req, { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v) }, process.env.ADMIN_PASSCODE)
}
