import { test, expect, type Route } from '@playwright/test'
import { readFile } from 'node:fs/promises'

/**
 * Ayarlar › Yedekleme: yedeği indir (.json), son yedek tarihi + 7 gün hatırlatması, geri yükleme özeti, sayfa içi onay,
 * "tamamen değiştir" için ayrı onay kutusu, bozuk dosya reddi. Tarayıcı confirm/alert AÇILMAMALI.
 * `vite preview` sunucu işlevi içermez: /api uçları page.route ile taklit edilir (biçimler netlify/functions/_yedekCore.ts ile aynı).
 */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const GUN = 86_400_000

const DEGERLER: Record<string, Record<string, unknown>> = {
  ayarlar: { current: { settings: { version: '3', lastHash: 'h3' }, publishedAt: '2026-12-01T09:00:00.000Z', publishedBy: 'admin' } },
  kullanicilar: { doc: { users: [{ username: 'ayse', salt: 'a'.repeat(32), hash: 'b'.repeat(64), createdAt: '2026-11-01T09:00:00.000Z', createdBy: 'admin' }], stats: { ayse: { pdfCount: 1 } }, girisler: {}, silinenler: [] } },
  dosyalar: {
    'u/ayse/index': { cases: { 'case-1': { id: 'case-1', title: 'Ayaş kazası', updatedAt: '2026-12-01T09:00:00.000Z', size: 40 } } },
    'u/ayse/c/case-1': { case: { id: 'case-1', title: 'Ayaş kazası' }, updatedAt: '2026-12-01T09:00:00.000Z', size: 40 },
  },
  raporlar: {
    'u/ayse/index': { sira: 1, raporlar: [{ id: 'R000001-abc123', no: 1, tarih: '2026-12-01T10:00:00.000Z', olay: 'pdf', caseId: 'case-1', dosyaAdi: 'Ayaş kazası', dosyaNo: null, mahkeme: null, hash: 'c'.repeat(64), boyut: 40, kopya: true }] },
    'u/ayse/r/R000001-abc123': { kayit: { id: 'R000001-abc123', no: 1 }, case: { id: 'case-1' } },
  },
}
const EK = 'u/ayse/f/case-1/foto-1'

test('yönetici yedeği indirir, son yedek tarihi güncellenir; yedeği geri yüklerken önce özet ve sayfa içi onay görür; bozuk dosya reddedilir', async ({ page }) => {
  const diyaloglar: string[] = []
  page.on('dialog', (d) => { diyaloglar.push(d.message()); void d.dismiss() })
  // Son yedek 10 gün önce (yalnız ilk yüklemede; uygulama sonra kendisi yazar)
  await page.addInitScript((t) => { if (!sessionStorage.getItem('e2e-hazir')) { localStorage.setItem('seres-son-yedek', t); sessionStorage.setItem('e2e-hazir', '1') } }, new Date(Date.now() - 10 * GUN).toISOString())

  const yazilan: { kip: string; ogeler: { depo: string; anahtar: string }[] }[] = []
  const ekYazilan: string[] = []
  let bitir: Record<string, unknown> | null = null
  const yetkiler = new Set<string>()
  await page.route('**/api/auth-login', (r) => json(r, { token: 'admin.token', role: 'admin', username: 'admin' }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, username: 'admin', role: 'admin', test: false, rol: 'bilirkisi', kalanPdf: null, pdfSiniri: null }))
  await page.route('**/api/yedek?**', async (r) => {
    const req = r.request()
    yetkiler.add(req.headers().authorization ?? '')
    const q = new URL(req.url()).searchParams
    const islem = q.get('islem')
    if (islem === 'liste') return json(r, { olusturma: new Date().toISOString(), olusturan: 'admin', anahtarlar: Object.fromEntries(Object.entries(DEGERLER).map(([d, v]) => [d, Object.keys(v)])), ekler: [EK] })
    if (islem === 'oku') {
      const { ogeler } = req.postDataJSON() as { ogeler: { depo: string; anahtar: string }[] }
      return json(r, { degerler: ogeler.map((o) => ({ ...o, deger: DEGERLER[o.depo][o.anahtar] })), okunan: ogeler.length })
    }
    if (islem === 'ek' && req.method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'x-ek-tur': 'image/png', 'x-ek-guncelleme': '2026-12-01T09:00:00.000Z' }, body: Buffer.from([137, 80, 78, 71]) })
    if (islem === 'ek' && req.method() === 'PUT') { ekYazilan.push(`${q.get('anahtar')}|${q.get('kip')}|${req.headers()['content-type']}`); return json(r, { yazildi: true }) }
    if (islem === 'yaz') { const b = req.postDataJSON() as (typeof yazilan)[number]; yazilan.push(b); return json(r, { eklenen: b.ogeler.length, guncellenen: 0, birlestirilen: 0, atlanan: 0, cakisanRaporNo: 0 }) }
    if (islem === 'bitir') { bitir = req.postDataJSON() as Record<string, unknown>; return json(r, { ok: true, silinen: 0, sayac: { ayse: 1 } }) }
    return json(r, { error: 'Desteklenmeyen işlem' }, 405)
  })

  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('admin')
  await page.getByLabel('Parola').fill('seres')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
  await page.goto('/ayarlar/kullanicilar')
  // Başka sekmede de hatırlatma; bağlantı Yedekleme sekmesine götürür
  await expect(page.getByTestId('yedek-hatirlatma-ust')).toBeVisible()
  await page.getByTestId('yedek-hatirlatma-ust').getByRole('button', { name: 'Yedekleme sekmesinden' }).click()
  await page.waitForURL(/\/ayarlar\/yedekleme$/)

  await expect(page.getByTestId('yedek-gizlilik')).toContainText('parola özetlerini')
  await expect(page.getByTestId('son-yedek')).toContainText('10 gün önce')
  await expect(page.getByTestId('yedek-hatirlatma')).toContainText('7 günden fazla')

  // ---- Yedeği indir ----
  const [indirme] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Yedeği indir (.json)' }).click()])
  expect(indirme.suggestedFilename()).toMatch(/^seres-yedek-\d{4}-\d{2}-\d{2}-\d{4}\.json$/)
  const yol = await indirme.path()
  const yedek = JSON.parse(await readFile(yol, 'utf8')) as { tur: string; surum: number; eklerDahil: boolean; sayilar: Record<string, number>; ekler: Record<string, { veri: string }> }
  expect(yedek).toMatchObject({ tur: 'seres-yedek', surum: 1, eklerDahil: true })
  expect(yedek.sayilar).toMatchObject({ kazaDosyasi: 1, kullanici: 1, rapor: 1, raporKopyasi: 1, ayar: 1, ek: 1, ekBoyutu: 4 })
  expect(yedek.ekler[EK].veri).toBe(Buffer.from([137, 80, 78, 71]).toString('base64'))
  await expect(page.getByTestId('yedek-bilgi')).toContainText('1 kaza dosyası')
  await expect(page.getByTestId('son-yedek')).toContainText('bugün')
  await expect(page.getByTestId('yedek-hatirlatma')).toHaveCount(0)
  expect([...yetkiler]).toEqual(['Bearer admin.token'])

  // ---- Geri yükle: özet → kip → sayfa içi onay ----
  await page.getByLabel('Yedek dosyası').setInputFiles(yol)
  const ozet = page.getByTestId('yedek-ozet')
  await expect(ozet).toBeVisible()
  await expect(ozet.locator('[data-sayi="kazaDosyasi"]')).toContainText('1')
  await expect(ozet.locator('[data-sayi="kullanici"]')).toContainText('1')
  await expect(ozet.locator('[data-sayi="rapor"]')).toContainText('1')
  await expect(ozet.locator('[data-sayi="ek"]')).toContainText('1')
  expect(yazilan).toHaveLength(0) // onaydan önce hiçbir şey yazılmaz
  // "Tamamen değiştir" ayrı onay kutusu ister
  await ozet.getByLabel(/Tamamen değiştir/).check()
  const degistir = ozet.getByRole('button', { name: 'Onayla: tamamen değiştir' })
  await expect(degistir).toBeDisabled()
  await ozet.getByLabel(/silineceğini anlıyorum/).check()
  await expect(degistir).toBeEnabled()
  // Varsayılana dön: eksikleri ekle
  await ozet.getByLabel(/Eksikleri ekle, mevcutları ezme/).check()
  await ozet.getByRole('button', { name: 'Onayla: eksikleri ekle' }).click()
  await expect(page.getByTestId('yedek-sonuc')).toContainText('Geri yükleme tamamlandı')
  expect(yazilan.every((y) => y.kip === 'birlestir')).toBe(true)
  expect(yazilan.flatMap((y) => y.ogeler).length).toBe(6)
  expect(ekYazilan).toEqual([`${EK}|birlestir|image/png`])
  expect(bitir).toMatchObject({ kip: 'birlestir', ekler: [EK] })
  await expect(page.getByTestId('yedek-ozet')).toHaveCount(0)

  // ---- Bozuk dosya reddedilir ----
  await page.getByLabel('Yedek dosyası').setInputFiles({ name: 'bozuk.json', mimeType: 'application/json', buffer: Buffer.from('{"tur":"seres-yedek", "surum": 1, "depolar": ') })
  await expect(page.getByTestId('yedek-hata')).toContainText('reddedildi')
  await expect(page.getByTestId('yedek-ozet')).toHaveCount(0)
  const sahte = { ...yedek, sayilar: { ...yedek.sayilar, kazaDosyasi: 5 } }
  await page.getByLabel('Yedek dosyası').setInputFiles({ name: 'degistirilmis.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sahte)) })
  await expect(page.getByTestId('yedek-hata')).toContainText('sayılar içerikle tutmuyor')
  await expect(page.getByTestId('yedek-ozet')).toHaveCount(0)
  expect(yazilan.length).toBeGreaterThan(0)
  expect(diyaloglar).toEqual([])
})
