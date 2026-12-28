import { test, expect } from '@playwright/test'

test('sağ üstte dosya durumu: aşamalar, değiştirme, kayıt; telefonda taşmaz', async ({ page }) => {
  await page.goto('/giris'); await page.getByLabel('Kullanıcı adı').fill('admin'); await page.getByLabel('Parola').fill('seres'); await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL((x) => !x.pathname.startsWith('/giris'))
  const d = page.getByTestId('dosya-durumu'), dugme = d.getByRole('button', { name: /^Dosya durumu/ })
  await expect(dugme).toContainText('Veri girişi'); await page.goto('/dosya/giris'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click(); await page.waitForTimeout(700)
  await dugme.click(); await d.getByRole('button', { name: 'Rapor hazır aşamasına al' }).click(); await expect(dugme).toContainText('Rapor hazır')
  if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/durum.png` })
  await page.keyboard.press('Escape'); await expect(d.getByRole('dialog')).toHaveCount(0); await page.waitForTimeout(700)
  await page.reload(); await expect(dugme).toContainText('Rapor hazır')
  await page.setViewportSize({ width: 320, height: 740 }); await dugme.click(); await expect(d.getByRole('dialog')).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/durum-telefon.png` })
})
