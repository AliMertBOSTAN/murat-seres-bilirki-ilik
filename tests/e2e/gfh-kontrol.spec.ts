import { test, expect } from '@playwright/test'

test('hız kontrol tablosu azami hıza göre; görüş sütunu ve rengi korunur', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 1100 })
  await page.goto('/giris'); await page.getByLabel('Kullanıcı adı').fill('bilirkisi'); await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
  const d = { title: 'Kontrol', dosya: { il: 'Ankara' }, kazaYeri: { azamiHiz: 82, azamiHizOnerisi: 67 }, factorEntries: [], araclar: [{ cinsi: 'Otomobil' }], suruculer: [{ gfh: { gorusMesafesi: '40' } }] }
  await page.locator('input[type="file"][accept=".json"]').first().setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) })
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Kontrol'))).toBe(true)
  await page.locator('aside nav').getByRole('link', { name: /Görüş Mesafesi/ }).click()
  await page.getByText('KULLANICI PARAMETRELİ').click()
  const t = page.getByTestId('gfh-kontrol'); await expect(page.getByTestId('gfh-azami')).toContainText('82 km/sa')
  await expect(t.locator('th').nth(7)).toContainText('Azami hıza (82 km/sa)'); await expect(t.locator('th').nth(8)).toContainText('50 m görüşte marj')
  const satir = t.locator('tbody tr').filter({ hasText: 'azami hız' }); await expect(satir).toHaveCount(1); await expect(satir.locator('td').nth(7)).toHaveText('0,00')
  await expect(page.getByTestId('gfh-tavsiye')).toContainText('67 km/sa'); const tav = t.locator('tbody tr').filter({ hasText: 'tavsiye hız' }); await expect(tav).toHaveCount(1); await expect(tav.locator('td').first()).toContainText('67'); await expect(tav).toHaveClass(/D9EAF7/)
  const ilk = t.locator('tbody tr').first().locator('td'), son = t.locator('tbody tr').last().locator('td')
  for (const i of [7, 8]) { await expect(ilk.nth(i)).toHaveClass(/E2F0D9/); await expect(son.nth(i)).toHaveClass(/FCE4D6/) }
  await t.scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath('kontrol.png') })
})
