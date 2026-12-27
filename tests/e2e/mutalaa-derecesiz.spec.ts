import { test, expect, type Page } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi'); await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL((x) => !x.pathname.startsWith('/giris'))
}

test.describe('Hazır mütalaa — derece seçilmeden', () => {
  for (const id of ['yol-elemanlari.gorus-mesafesi-ve-gorulebilirlik-alani', 'yol-elemanlari.drenaj-ve-su-tahliyesi']) {
    test(`${id}: durum sınıfı seçilince metin gelir, derece seçilince sonuç cümlesi eklenir`, async ({ page }) => {
      await login(page)
      await page.goto('/analiz/yol-elemanlari')
      const kart = page.locator(`[id="kart-${id}-0"]`), metin = kart.getByLabel('Mütalaa')
      await expect(metin).toHaveValue('')
      await expect(kart.getByTestId('mutalaa-ipucu')).toContainText('kendiliğinden gelir')
      const sinif = kart.locator('[data-rehber="st02-sinif"] select').first()
      await sinif.selectOption({ index: 1 })
      await expect(metin).toHaveValue(/kaydedilmiştir\. Bu hususun olayla ilişkisi/)
      await expect(kart.getByTestId('mutalaa-uyari')).toContainText('Nedensellik derecesi seçilmedi')
      if (process.env.EKRAN) await kart.screenshot({ path: `${process.env.EKRAN}/mutalaa-derecesiz-${id.split('.')[1].slice(0, 7)}.png` })
      await kart.getByRole('button', { name: 'Bağ yok', exact: true }).click()
      await expect(metin).toHaveValue(/etken olmadığı değerlendirilmiştir/)
      await expect(kart.getByTestId('mutalaa-uyari')).toHaveCount(0)
    })
  }
})
