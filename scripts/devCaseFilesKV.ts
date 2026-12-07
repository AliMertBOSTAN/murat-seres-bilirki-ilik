/**
 * Yerel geliştirme (npm run dev) için ikili ek deposu: `.local-data/cases/u/<kullanıcı>/f/<dosya>/<ek>.bin`
 * (+ yanında `.meta.json`). Anahtar parçaları dizinlere ayrılır; '.' / '..' reddedilir (bkz. devCasesKV).
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { FilesKV } from '../netlify/functions/_caseFilesCore.ts'
import { agacTara } from './devCasesKV.ts'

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
    // önek ".../f/<dosya>/" (bir dosyanın ekleri) ya da '' (tüm ekler, yedekleme); alt dizinler de taranır
    list: async (prefix) => {
      const p = prefix && !prefix.endsWith('/') ? `${prefix}/` : prefix
      const kok = p ? file(p) : dir
      return (await agacTara(kok)).filter((a) => a.endsWith('.bin')).map((a) => `${p}${a.slice(0, -4)}`)
    },
  }
}
