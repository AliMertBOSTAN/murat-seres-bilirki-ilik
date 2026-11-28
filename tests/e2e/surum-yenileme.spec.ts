import { test, expect } from '@playwright/test'

/** Yeni sürüm yayınlanınca eski sekme silinmiş parça dosyasını ister (Netlify HTML döner) → sayfa kendini bir kez yeniler. */
test('eski parça dosyası (HTML yanıtı) → otomatik yenileme, Ayarlar açılır', async ({ page }) => {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('admin'); await page.getByLabel('Parola').fill('seres')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
  let ilk = true
  await page.route(/\/assets\/AyarlarPage-.*\.js$/, (r) => {
    if (ilk) { ilk = false; return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html></html>' }) }
    return r.continue()
  })
  await page.locator('aside nav').getByRole('link', { name: /Ayarlar/ }).click()
  await expect(page.getByRole('heading', { name: /Ayarlar — Yönetici Paneli/ })).toBeVisible({ timeout: 15000 })
  await expect(page.getByText('Unexpected Application Error')).toHaveCount(0)
  expect(ilk).toBe(false)
})
