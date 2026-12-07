import { getStore } from '@netlify/blobs'
import type { EkMetaVeri, FilesKV } from './_caseFilesCore'

/** Netlify Blobs 'cases' deposunun ikili ekleri (JSON kayıtlar: _usersStore.casesKV) (u/<kullanıcı>/f/<dosya>/<ek>). */
export function filesKV(): FilesKV {
  const store = getStore({ name: 'cases', consistency: 'strong' })
  return {
    getBinary: async (k) => {
      const r = await store.getWithMetadata(k, { type: 'arrayBuffer' })
      return r ? { data: r.data, metadata: (r.metadata ?? {}) as Partial<EkMetaVeri> } : null
    },
    setBinary: async (k, data, metadata) => { await store.set(k, data, { metadata: { ...metadata } }) },
    delete: (k) => store.delete(k),
    list: async (prefix) => (await store.list(prefix ? { prefix } : {})).blobs.map((b) => b.key),
  }
}
