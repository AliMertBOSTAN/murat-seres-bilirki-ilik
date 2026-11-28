/**
 * Yerel geliştirme API'si (yalnız `npm run dev`). Netlify Functions'ın yerel karşılığı:
 *   POST /api/auth-login, POST /api/auth-admin, GET /api/settings-get, PUT /api/settings-put
 * Merkezi ayarlar `.local-data/settings/` altındaki JSON dosyalarında tutulur; böylece yerelde de
 * yönetici "Yayınla" dediğinde aynı makinedeki tüm tarayıcılar güncel ayarı alır.
 * Parolalar: .env › ADMIN_PASSCODE / USER_PASSCODE; tanımlı değilse demo parolaları (seres / seres123).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { issueToken, json } from '../netlify/functions/_auth.ts'
import { handleSettingsGet, handleSettingsPut, type KV } from '../netlify/functions/_settingsCore.ts'

function fileKV(dir: string): KV {
  const file = (key: string) => path.join(dir, `${key.replace(/[^\w.-]+/g, '_')}.json`)
  return {
    get: async (key) => { try { return JSON.parse(await readFile(file(key), 'utf8')) } catch { return null } },
    set: async (key, value) => { await mkdir(dir, { recursive: true }); await writeFile(file(key), JSON.stringify(value, null, 1), 'utf8') },
  }
}

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = []
  for await (const c of req) chunks.push(c as Buffer)
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  const method = req.method ?? 'GET'
  return new Request(`http://localhost${req.url ?? '/'}`, { method, headers, body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks) })
}

async function send(res: ServerResponse, r: Response) {
  res.statusCode = r.status
  r.headers.forEach((v, k) => res.setHeader(k, v))
  res.end(Buffer.from(await r.arrayBuffer()))
}

export function devApi(): Plugin {
  return {
    name: 'seres-dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '')
      const ADMIN = env.ADMIN_PASSCODE || 'seres'
      const USER = env.USER_PASSCODE || 'seres123'
      const kv = fileKV(path.join(server.config.root, '.local-data', 'settings'))
      server.middlewares.use('/api', (req, res, next) => {
        const route = (req.url ?? '').split('?')[0].replace(/^\//, '')
        void (async () => {
          const request = await toRequest(req)
          if (route === 'settings-get') return send(res, await handleSettingsGet(kv))
          if (route === 'settings-put') return send(res, await handleSettingsPut(request, kv, ADMIN))
          if (route === 'auth-admin' || route === 'auth-login') {
            const body = (await request.json().catch(() => ({}))) as { passcode?: string; username?: string; password?: string }
            if (route === 'auth-admin') {
              if (body.passcode !== ADMIN) return send(res, json({ error: 'Parola hatalı' }, 401))
              return send(res, json({ token: await issueToken(ADMIN, 2 * 60 * 60 * 1000, { role: 'admin', username: 'admin' }), expiresIn: 7200 }))
            }
            const uname = (body.username ?? '').trim().toLowerCase()
            const role = uname === 'admin' ? 'admin' : uname === 'bilirkisi' ? 'kullanici' : null
            const secret = role === 'admin' ? ADMIN : USER
            if (!role || body.password !== secret) return send(res, json({ error: 'Kullanıcı adı veya parola hatalı' }, 401))
            return send(res, json({ token: await issueToken(secret, 12 * 60 * 60 * 1000, { sub: role, role, username: uname }), role, username: uname, expiresIn: 43200 }))
          }
          next()
        })().catch((e) => send(res, json({ error: String(e) }, 500)))
      })
    },
  }
}
