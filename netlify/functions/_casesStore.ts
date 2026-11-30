import { getStore } from '@netlify/blobs'
import type { CasesKV } from './_casesCore'
import type { EkMetaVeri, FilesKV } from './_caseFilesCore'

/** Netlify Blobs 'cases' deposu — JSON kayıtlar (dosyalar, dizinler, atama izleri). */
export function casesKV(): CasesKV {
  const store = getStore({ name: 'cases', consistency: 'strong' })
  return { get: (k) => store.get(k, { type: 'json' }), set: (k, v) => store.setJSON(k, v), delete: (k) => store.delete(k) }
}

/** Aynı deponun ikili ekleri (u/<kullanıcı>/f/<dosya>/<ek>). */
export function filesKV(): FilesKV {
  const store = getStore({ name: 'cases', consistency: 'strong' })
  return {
    getBinary: async (k) => {
      const r = await store.getWithMetadata(k, { type: 'arrayBuffer' })
      return r ? { data: r.data, metadata: (r.metadata ?? {}) as Partial<EkMetaVeri> } : null
    },
    setBinary: async (k, data, metadata) => { await store.set(k, data, { metadata: { ...metadata } }) },
    delete: (k) => store.delete(k),
    list: async (prefix) => (await store.list({ prefix })).blobs.map((b) => b.key),
  }
}
