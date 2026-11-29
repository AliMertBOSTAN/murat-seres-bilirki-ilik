import { getStore } from '@netlify/blobs'
import { handleCaseFiles, type EkMetaVeri, type FilesKV } from './_caseFilesCore'
import { secrets, usersKV } from './_usersStore'

/**
 * Kaza dosyası ekleri (ikili; kullanıcıya özel sunucu yedeği): PUT / GET / DELETE ?caseId=&id= ·
 * DELETE ?caseId= (dosyanın tüm ekleri). Ayrıntı: _caseFilesCore.ts. İçerik loglanmaz.
 */
function filesKV(): FilesKV {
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

export default async (req: Request) => handleCaseFiles(req, filesKV(), secrets(), usersKV())
