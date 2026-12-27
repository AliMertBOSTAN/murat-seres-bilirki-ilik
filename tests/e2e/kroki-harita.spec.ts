import { test, expect, type Page } from '@playwright/test'
import { PbfWriter } from 'pbf'

/** Kroki › Yolu haritadan getir: harita sunucusu taklit edilir (kaza yeri çevresinde bir dört yol ağzı) */
const LAT = 39.9, LON = 32.85, Z = 14
const karo = (lat: number, lon: number) => { const n = 2 ** Z, r = (lat * Math.PI) / 180; return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n] }
const [KX, KY] = karo(LAT, LON).map(Math.floor)
type Yol = { ad: string; hat: [number, number][]; tek?: number }
const YOLLAR: Yol[] = [{ ad: 'Deneme Caddesi', hat: [[-300, 0], [300, 0]] }, { ad: 'Örnek Sokak', hat: [[8, -300], [8, 300]] }]
/** Vektör karo (MVT) kodlayıcı: yalnız çizgi */
function mvt(yollar: Yol[]): Buffer {
  const w = new PbfWriter(), zz = (v: number) => (v << 1) ^ (v >> 31)
  for (const katman of ['transportation', 'transportation_name']) w.writeMessage(3, (_: null, l: PbfWriter) => {
    const deger = ['secondary', ...yollar.map((y) => y.ad)]
    l.writeVarintField(15, 2); l.writeStringField(1, katman)
    yollar.forEach((y, i) => l.writeMessage(2, (_n: null, f: PbfWriter) => {
      f.writePackedVarint(2, katman === 'transportation' ? [0, 0] : [0, 0, 1, i + 1]); f.writeVarintField(3, 2)
      const p = y.hat.map(([a, b]) => { const [x, yy] = karo(LAT + b / 110950, LON + a / (111320 * Math.cos((LAT * Math.PI) / 180))); return [Math.round((x - KX) * 4096), Math.round((yy - KY) * 4096)] })
      const g = [9, zz(p[0][0]), zz(p[0][1]), ((p.length - 1) << 3) | 2]
      for (let k = 1; k < p.length; k++) g.push(zz(p[k][0] - p[k - 1][0]), zz(p[k][1] - p[k - 1][1]))
      f.writePackedVarint(4, g)
    }, null))
    l.writeStringField(3, 'class'); l.writeStringField(3, 'name')
    for (const d of deger) l.writeMessage(4, (s: string, v: PbfWriter) => v.writeStringField(1, s), d)
    l.writeVarintField(5, 4096)
  }, null)
  return Buffer.from(w.finish())
}
async function harita(page: Page, yollar = YOLLAR) {
  const istek: string[] = []
  await page.route('https://tiles.openfreemap.org/**', (r) => {
    const u = r.request().url(); istek.push(u)
    const cors = { 'access-control-allow-origin': '*' }
    if (u.endsWith('/planet')) return r.fulfill({ headers: cors, json: { tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'] } })
    return r.fulfill({ headers: cors, contentType: 'application/x-protobuf', body: u.endsWith(`/${KX}/${KY}.pbf`) ? mvt(yollar) : Buffer.alloc(0) })
  })
  return istek
}
async function ac(page: Page, ek: object = {}) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi'); await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
  const d = { title: 'Haritalı', dosya: { il: 'Ankara' }, kazaYeri: { konum: { lat: LAT, lon: LON }, azamiHiz: 50 }, yolCevre: { seritSayisi: 'Üç şerit', yolElemanlari: 'Kaldırım / yaya yolu', gecitOzellikleri: 'Yaya geçidi', hizRejimi: 'Levhayla belirlenmiş özel hız sınırı' }, factorEntries: [], araclar: [{ cinsi: 'Otomobil' }], suruculer: [{}], ...ek }
  await page.locator('input[type="file"][accept=".json"]').first().setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) })
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Haritalı'))).toBe(true)
  await page.locator('aside nav').getByRole('link', { name: /Kaza Krokisi/ }).click()
}
const alan = (page: Page) => page.getByTestId('kroki-alan'), kutu = (page: Page) => page.getByTestId('kroki-harita')
const genislik = async (page: Page) => { const b = (await alan(page).locator('[data-oge="hat"]').first().boundingBox())!; return Math.max(b.width, b.height) }

test('yol seçili alan genişliğine göre gelir, Veri Girişi uygulanır, noktasından düzenlenir; araçlara dokunulmaz', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const istek = await harita(page); await ac(page)
  const hat = alan(page).locator('[data-oge="hat"]'), ayar = page.getByTestId('kroki-ayar'), gen = page.getByLabel('Alan genişliği')
  expect(istek).toHaveLength(0)
  await page.getByTestId('kroki-palet').getByRole('tab', { name: 'Kaza' }).click(); await page.getByTestId('kroki-palet').getByRole('button', { name: /1\. Araç/ }).click()
  await gen.selectOption('15'); await kutu(page).getByRole('button', { name: 'Yolu haritadan getir' }).click()
  await expect(hat).toHaveCount(2); await expect(kutu(page)).toContainText('Deneme Caddesi (3 şerit, Veri Girişi)'); await expect(alan(page).locator('[data-oge="arac"]')).toHaveCount(1)
  // Sunucu kesin koordinatı görmez, yalnız kare numarasını
  expect(istek.every((u) => /\/planet$|\/t\/14\/\d+\/\d+\.pbf$/.test(u))).toBe(true)
  await page.screenshot({ path: info.outputPath('15.png') })
  // Genişlik değişince uyarır; yenileyince yolların yerine geçer
  await gen.selectOption('45'); await expect(kutu(page)).toContainText('yolları 45 m için yeniden getirin')
  await kutu(page).getByRole('button', { name: 'Yolu haritadan yenile' }).click(); await expect(kutu(page)).toContainText('Örnek Sokak'); await expect(hat).toHaveCount(2)
  await expect(alan(page).locator('[data-oge="gecit"]')).toHaveCount(1); await expect(alan(page).locator('[data-oge="levha"]')).toHaveCount(1); await expect(alan(page).locator('[data-oge="arac"]')).toHaveCount(1)
  // Yola tıkla: şerit değişir; uç noktası çekilir; araya nokta eklenir ve silinir
  const b = (await alan(page).boundingBox())!, orta = [b.x + b.width * 0.1, b.y + b.height / 2] as const
  await page.mouse.click(...orta); await expect(ayar).toContainText('Deneme Caddesi')
  const nokta = alan(page).locator('[data-tutamac="nokta"]'); await expect(nokta).toHaveCount(2)
  await ayar.getByLabel('Şerit sayısı (toplam)').selectOption('2')
  const t = (await alan(page).locator('[data-tutamac="ara"]').first().boundingBox())!, x = t.x + t.width / 2, y = t.y + t.height / 2
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 30); await page.mouse.move(x, y + 60); await page.mouse.up()
  await expect(nokta).toHaveCount(3); await page.screenshot({ path: info.outputPath('duzenle.png') })
  await ayar.getByRole('button', { name: 'Seçili noktayı sil' }).click(); await expect(nokta).toHaveCount(2)
  await page.getByRole('button', { name: 'Geri al' }).click(); await expect(alan(page).locator('[data-oge="hat"]')).toHaveCount(2)
  expect(await genislik(page)).toBeGreaterThan(100)
  // Çıktı: yol ve kaynak notu
  await page.getByText('Krokiyi rapora ekle').click(); await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  await expect(page.getByTestId('rapor-kroki')).toContainText('OpenStreetMap'); await page.getByTestId('rapor-kroki').scrollIntoViewIfNeeded(); await page.getByTestId('rapor-kroki').screenshot({ path: info.outputPath('rapor.png') })
})

test('koordinat yoksa düğme kapalı, Veri Girişi\'ne bağlantı var', async ({ page }) => {
  await harita(page, []); await ac(page, { kazaYeri: {} })
  await expect(kutu(page).getByRole('button')).toBeDisabled(); await expect(kutu(page).getByRole('link')).toHaveAttribute('href', /kazaYeri\.konum/)
})

test('yol yoksa ve sunucuya ulaşılamazsa söylenir, çizim bozulmaz', async ({ page }) => {
  await harita(page, []); await ac(page)
  await page.getByTestId('kroki-palet').getByRole('tab', { name: 'Yol' }).click(); await page.getByTestId('kroki-palet').getByRole('button', { name: 'T kavşak' }).click()
  await kutu(page).getByRole('button').click(); await expect(kutu(page).getByRole('alert')).toContainText('haritada yol yok')
  // Kayıt kısa bir gecikmeyle yazılır
  await page.waitForTimeout(1500); await page.reload(); await page.unroute('https://tiles.openfreemap.org/**'); await page.route('https://tiles.openfreemap.org/**', (r) => r.abort())
  await kutu(page).getByRole('button').click(); await expect(kutu(page).getByRole('alert')).toContainText('Haritaya ulaşılamadı')
  await expect(alan(page).locator('[data-oge="kavsak-t"]')).toHaveCount(1)
})

test('telefonda düğme çalışır, sayfa taşmaz', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 900 }); await harita(page); await ac(page); await page.setViewportSize({ width: 390, height: 844 })
  await kutu(page).getByRole('button').click(); await expect(alan(page).locator('[data-oge="hat"]')).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath('mobil.png') })
})
