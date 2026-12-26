import { test, expect, type Page } from '@playwright/test'

/** Kaza yeri haritasında araçların seyir yönü okları ve altındaki açıklama */
async function login(page: Page) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi')
  await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}

test('her aracın oku gittiği yönü gösterir; açıklamada araç ve yön yazar; ok sürüklenince yön değişir', async ({ page }, info) => {
  await login(page)
  const dosya = { title: 'Yönler', dosya: { il: 'Ankara', ilce: 'Çankaya' }, kazaYeri: { konum: { lat: 39.92, lon: 32.85 } }, factorEntries: [],
    araclar: [{ cinsi: 'Otomobil', seyirYonu: 90 }, { cinsi: 'Kamyon', seyirYonu: '180' }, { cinsi: 'Motosiklet', seyirYonu: 85 }, {}], suruculer: [{}] }
  await page.locator('input[type="file"][accept=".json"]').first().setInputFiles({ name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(dosya)) })
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Yönler'))).toBe(true)
  await page.locator('aside nav').getByRole('link', { name: /Veri Girişi/ }).click()
  await page.getByRole('tab', { name: /Kaza Yer ve Zamanı/ }).click()
  const harita = page.getByTestId('konum-haritasi')
  if (!(await harita.isVisible())) await page.getByRole('button', { name: 'Haritada işaretle' }).click()
  const oklar = harita.locator('.arac-yon-oku')
  await expect(oklar).toHaveCount(3)
  await expect(oklar.nth(1)).toHaveAttribute('title', '2. araç seyir yönü: 180° Güney')
  const liste = page.getByTestId('arac-yonleri').getByRole('listitem')
  await expect(liste).toHaveText([/1\. Araç \(Otomobil\) → 90° Doğu/, /2\. Araç \(Kamyon\) → 180° Güney/, /3\. Araç \(Motosiklet\) → 85° Doğu/, /4\. Araç → seyir yönü girilmedi/])
  // Oklar kaza yerinin doğru yanında; aynı yöne giden 1. ve 3. aracın okları üst üste binmez
  await page.waitForTimeout(400)
  const orta = async (l: typeof oklar) => { const b = (await l.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
  const pin = (await harita.locator('.konum-pin').boundingBox())!, p = { x: pin.x + 14, y: pin.y + 39 }
  const [a1, a2, a3] = [await orta(oklar.nth(0)), await orta(oklar.nth(1)), await orta(oklar.nth(2))]
  expect(a1.x).toBeGreaterThan(p.x + 30); expect(Math.abs(a1.y - p.y)).toBeLessThan(3)
  expect(a2.y).toBeGreaterThan(p.y + 30); expect(Math.abs(a2.x - p.x)).toBeLessThan(3)
  expect(a3.x - a1.x).toBeGreaterThan(20)
  await harita.locator('..').screenshot({ path: info.outputPath('harita.png') })
  // 2. aracın okunu kaza yerinin soluna sürükle: batı
  const son = await orta(oklar.nth(1)), dx = p.x - 60 - a2.x, dy = p.y - a2.y // ekran görüntüsü sayfayı kaydırmış olabilir
  await page.mouse.move(son.x, son.y); await page.mouse.down()
  await page.mouse.move(son.x + dx, son.y + dy, { steps: 8 }); await page.mouse.up()
  await expect(liste.nth(1)).toContainText(/2\. Araç \(Kamyon\) → 2(69|70|71)° Batı/)
})
