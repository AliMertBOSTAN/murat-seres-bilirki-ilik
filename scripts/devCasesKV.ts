/**
 * Yerel geliştirme (npm run dev) için kaza dosyası deposu: `.local-data/cases/u/<kullanıcı>/c/<id>.json`.
 * Anahtar parçaları dizinlere ayrılır (düzleştirme yok → farklı kullanıcıların anahtarları çakışmaz);
 * `_casesCore` parçaları zaten [A-Za-z0-9._-] ile sınırlar, burada ayrıca '.' / '..' reddedilir.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { CasesKV } from '../netlify/functions/_casesCore.ts'

export function dirCasesKV(dir: string): CasesKV {
  const file = (key: string) => {
    const parts = key.split('/').map((p) => p.replace(/[^\w.-]+/g, '_'))
    if (parts.some((p) => !p || p === '.' || p === '..')) throw new Error('Geçersiz anahtar')
    return path.join(dir, ...parts) + '.json'
  }
  return {
    get: async (key) => { try { return JSON.parse(await readFile(file(key), 'utf8')) } catch { return null } },
    set: async (key, value) => { const f = file(key); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, JSON.stringify(value), 'utf8') },
    delete: async (key) => { await rm(file(key), { force: true }) },
  }
}
