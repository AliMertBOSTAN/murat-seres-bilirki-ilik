/**
 * Merkezi ayar eşitlemesi. Herkes (bilirkişi ve yönetici) açılışta, pencereye dönüşte ve belirli aralıklarla
 * yayımlı ayarı okur. Yayınlanmamış yönetici taslağı varsa ezilmez; yalnız "merkezde daha yeni sürüm var" uyarısı düşer.
 */
import { DEFAULT_SETTINGS, hashSettings, mergeSettings, useSettingsStore } from '@/store/settingsStore'
import { pullCentral } from './central'
import { diffSettings } from './settingsDiff'

export type SyncOutcome = 'alindi' | 'guncel' | 'taslak-korundu' | 'bos' | 'cevrimdisi'

let defaultHash: Promise<string> | null = null
let inflight: Promise<SyncOutcome> | null = null

export function syncFromCentral(): Promise<SyncOutcome> {
  inflight ??= run().finally(() => { inflight = null })
  return inflight
}

async function run(): Promise<SyncOutcome> {
  const r = await pullCentral()
  const st = useSettingsStore.getState()
  const now = new Date().toISOString()
  if (!r) { st.setSync({ lastCheck: now }); return 'cevrimdisi' }
  if (!r.settings) {
    // Merkezde henüz yayın yok: yereldeki (eski sürümden kalma) değişiklikler kaybolmasın, yayınlanmamış taslak sayılsın.
    defaultHash ??= hashSettings(DEFAULT_SETTINGS)
    const differs = (await hashSettings(st.settings)) !== (await defaultHash)
    st.setSync({ lastCheck: now, publishedHash: null, base: null, dirty: st.sync.dirty || differs })
    return 'bos'
  }
  const central = mergeSettings(r.settings)
  const hash = central.lastHash
  // Yönetici değişikliklerini geri aldıysa taslak kalmamıştır.
  if (st.sync.dirty && st.sync.base && diffSettings(st.sync.base, st.settings).length === 0) st.setSync({ dirty: false })
  if (useSettingsStore.getState().sync.dirty) {
    if (hash !== st.sync.publishedHash) st.setSync({ lastCheck: now, centralAhead: { version: central.version, hash, publishedAt: r.publishedAt, publishedBy: r.publishedBy } })
    else st.setSync({ lastCheck: now })
    return 'taslak-korundu'
  }
  if (hash === st.settings.lastHash && st.sync.publishedHash === hash && st.sync.base) { st.setSync({ lastCheck: now }); return 'guncel' }
  st.applyCentral(central, { publishedAt: r.publishedAt, publishedBy: r.publishedBy })
  return 'alindi'
}
