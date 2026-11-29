/**
 * Yerel geliştirme (npm run dev) için ikili ek deposu: `.local-data/cases/u/<kullanıcı>/f/<dosya>/<ek>.bin`
 * (+ yanında `.meta.json`). Anahtar parçaları dizinlere ayrılır; '.' / '..' reddedilir (bkz. devCasesKV).
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { FilesKV } from '../netlify/functions/_caseFilesCore.ts'

export function dirFilesKV(dir: string): FilesKV {
  const parcalar = (key: string) => {
    const parts = key.replace(/\/$/, '').split('/').map((p) => p.replace(/[^\w.-]+/g, '_'))
    if (parts.some((p) => !p || p === '.' || p === '..')) throw new Error('Geçersiz anahtar')
    return parts
  }
  const file = (key: string) => path.join(dir, ...parcalar(key))
  return {
    getBinary: async (key) => {
      try {
        const b = await readFile(file(key) + '.bin')
        const metadata = JSON.parse(await readFile(file(key) + '.meta.json', 'utf8').catch(() => '{}'))
        return { data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, metadata }
      } catch { return null }
    },
    setBinary: async (key, data, metadata) => {
      const f = file(key)
      await mkdir(path.dirname(f), { recursive: true })
      await writeFile(f + '.bin', new Uint8Array(data))
      await writeFile(f + '.meta.json', JSON.stringify(metadata), 'utf8')
    },
    delete: async (key) => { const f = file(key); await rm(f + '.bin', { force: true }); await rm(f + '.meta.json', { force: true }) },
    // önek her zaman ".../f/<dosya>/" biçiminde (dizin)
    list: async (prefix) => {
      const adlar = await readdir(file(prefix)).catch(() => [] as string[])
      const p = prefix.endsWith('/') ? prefix : `${prefix}/`
      return adlar.filter((a) => a.endsWith('.bin')).map((a) => `${p}${a.slice(0, -4)}`)
    },
  }
}
