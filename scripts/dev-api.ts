/**
 * Yerel geliştirme API'si (yalnız `npm run dev`). Netlify Functions'ın yerel karşılığı:
 *   POST /api/auth-login, POST /api/auth-admin, GET /api/settings-get, PUT /api/settings-put,
 *   GET /api/auth-me, GET|POST|DELETE /api/users (test kullanıcıları), POST /api/usage (PDF sayacı),
 *   GET|PUT|DELETE|POST /api/cases (kullanıcıya özel kaza dosyaları; .local-data/cases/)
 *   GET|PUT|DELETE /api/case-files (dosya ekleri, ikili; .local-data/cases/u/<kullanıcı>/f/)
 *   GET|POST /api/atama (veri girişi → bilirkişiye dosya atama; .local-data/cases/)
 *   GET|POST|PUT /api/yedek (yönetici yedeği: tüm kalıcı veri → tek JSON; geri yükleme; bkz. _yedekCore.ts)
 *   GET|POST /api/raporlar (üretilen raporlar kütüğü + dondurulmuş kopyalar + SURET; yönetici ?user=; .local-data/raporlar/)
 *   GET|POST|DELETE /api/ortak-liste (bilirkişilerin eklediği tespit / tedbir listesi; .local-data/settings/ortak-liste.json)
 *   GET|POST /api/mahkeme (hakim / hakime: kendi mahkemesine sunulan raporlar, suret, ek rapor isteği)
 *   GET|POST /api/sorgu (vatandaş sorgusu: kodla durum, oran, bilgi / belge gönderme; bilirkişiye kod yönetimi)
 *   GET|POST /api/istatistik (bütün rapor ve tutanakların anonim istatistiği; .local-data/cases/ist/)
 * Merkezi ayarlar `.local-data/settings/` altındaki JSON dosyalarında tutulur; böylece yerelde de
 * yönetici "Yayınla" dediğinde aynı makinedeki tüm tarayıcılar güncel ayarı alır.
 * Parolalar: .env › ADMIN_PASSCODE / USER_PASSCODE; tanımlı değilse demo parolaları (seres / seres123).
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { issueToken, json } from '../netlify/functions/_auth.ts'
import { handleSettingsGet, handleSettingsPut, type KV } from '../netlify/functions/_settingsCore.ts'
import { handleLogin, handleMe, handleUsers } from '../netlify/functions/_usersCore.ts'
import { handleAtama, handleCaseFilesAtamali, handleCasesAtamali } from '../netlify/functions/_atamaCore.ts'
import { handleRaporlar } from '../netlify/functions/_raporlarCore.ts'
import { handleOrtakListe } from '../netlify/functions/_ortakListeCore.ts'
import { handleIstatistik, handleUsageIstatistikli } from '../netlify/functions/_istatistikCore.ts'
import { handleMahkeme } from '../netlify/functions/_mahkemeCore.ts'
import { handleSorgu } from '../netlify/functions/_sorguCore.ts'
import { handleYedek } from '../netlify/functions/_yedekCore.ts'
import { dirCasesKV } from './devCasesKV.ts'
import { dirFilesKV } from './devCaseFilesKV.ts'

function fileKV(dir: string): KV {
  const file = (key: string) => path.join(dir, `${key.replace(/[^\w.-]+/g, '_')}.json`)
  return {
    get: async (key) => { try { return JSON.parse(await readFile(file(key), 'utf8')) } catch { return null } },
    set: async (key, value) => { await mkdir(dir, { recursive: true }); await writeFile(file(key), JSON.stringify(value, null, 1), 'utf8') },
    delete: async (key) => { await rm(file(key), { force: true }) },
    // Düz dosya adları anahtar olarak döner ('history/…' → 'history_…'); get/set aynı düzleştirmeyi uyguladığından gidiş-dönüş tutarlıdır
    list: async (prefix = '') => (await readdir(dir).catch(() => [] as string[])).filter((a) => a.endsWith('.json')).map((a) => a.slice(0, -5)).filter((k) => k.startsWith(prefix)),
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
      const usersKv = fileKV(path.join(server.config.root, '.local-data', 'users'))
      const sirlar = { admin: ADMIN, user: USER }
      const casesKv = dirCasesKV(path.join(server.config.root, '.local-data', 'cases'))
      const filesKv = dirFilesKV(path.join(server.config.root, '.local-data', 'cases'))
      const raporKv = dirCasesKV(path.join(server.config.root, '.local-data', 'raporlar'))
      server.middlewares.use('/api', (req, res, next) => {
        const route = (req.url ?? '').split('?')[0].replace(/^\//, '')
        void (async () => {
          const request = await toRequest(req)
          if (route === 'settings-get') return send(res, await handleSettingsGet(kv))
          if (route === 'settings-put') return send(res, await handleSettingsPut(request, kv, ADMIN))
          if (route === 'ortak-liste') return send(res, await handleOrtakListe(request, kv, sirlar, usersKv))
          if (route === 'auth-login') return send(res, await handleLogin(request, usersKv, sirlar, { ip: req.socket.remoteAddress ?? null, konum: 'Yerel geliştirme' }))
          if (route === 'auth-me') return send(res, await handleMe(request, usersKv, sirlar))
          if (route === 'users') return send(res, await handleUsers(request, usersKv, sirlar, { raporKv, casesKv }))
          if (route === 'usage') return send(res, await handleUsageIstatistikli(request, usersKv, sirlar, raporKv, casesKv))
          if (route === 'istatistik') return send(res, await handleIstatistik(request, casesKv, raporKv, kv, sirlar, usersKv))
          if (route === 'raporlar') return send(res, await handleRaporlar(request, raporKv, sirlar, usersKv))
          if (route === 'cases') return send(res, await handleCasesAtamali(request, casesKv, sirlar, usersKv))
          if (route === 'case-files') return send(res, await handleCaseFilesAtamali(request, filesKv, casesKv, sirlar, usersKv))
          if (route === 'yedek') return send(res, await handleYedek(request, { ayarlar: kv, kullanicilar: usersKv, dosyalar: casesKv, raporlar: raporKv, ekler: filesKv }, sirlar))
          if (route === 'mahkeme') return send(res, await handleMahkeme(request, casesKv, filesKv, raporKv, sirlar, usersKv))
          if (route === 'sorgu') return send(res, await handleSorgu(request, casesKv, filesKv, kv, sirlar, usersKv, { ip: req.socket.remoteAddress ?? null }))
          if (route === 'atama') return send(res, await handleAtama(request, casesKv, filesKv, sirlar, usersKv))
          if (route === 'auth-admin') {
            const body = (await request.json().catch(() => ({}))) as { passcode?: string }
            if (body.passcode !== ADMIN) return send(res, json({ error: 'Parola hatalı' }, 401))
            return send(res, json({ token: await issueToken(ADMIN, 2 * 60 * 60 * 1000, { role: 'admin', username: 'admin' }), expiresIn: 7200 }))
          }
          next()
        })().catch((e) => send(res, json({ error: String(e) }, 500)))
      })
    },
  }
}
