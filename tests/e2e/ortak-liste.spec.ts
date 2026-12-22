import { test, expect, type Page } from '@playwright/test'

/** Kartlardaki tespit / tedbir listesi kullanıldıkça oluşur: üç kayıt kartta, tamamı "+" penceresinde. */
async function login(page: Page) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi'); await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
}
const kart = (page: Page) => page.locator('[id="kart-surucu.psikoteknik-0"]')
const blok = (page: Page, ad: string) => kart(page).locator('div.mb-2', { has: page.getByText(ad, { exact: true }) }).first()
const pencere = (page: Page) => page.getByTestId('ortak-liste')
async function ekle(page: Page, tur: string, metin: string) { await kart(page).getByTestId(`ortak-${tur}-ac`).click(); await pencere(page).getByRole('textbox').fill(metin); await pencere(page).getByRole('button', { name: '+ Ekle' }).click(); await expect(pencere(page)).toHaveCount(0) }
const git = (page: Page) => page.locator('aside nav').locator('a[href^="/analiz/surucu"]').first().click()

test('eklenen kayıt yeni dosyada da çıkar; üçü kartta, kalanı pencerede; tedbir ayrı; kişisel bilgi listeye girmez; silinir', async ({ page }) => {
  await login(page); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click(); await git(page)
  const T = '6. Somut tespitler', D = '8. Tedbir alma durumu'
  for (const m of ['Bir numaralı tespit', 'İki numaralı tespit', 'Üç numaralı tespit', 'Dört numaralı tespit']) await ekle(page, 'tespit', m)
  await ekle(page, 'tedbir', 'Eğitim tedbiri')
  await ekle(page, 'tespit', '06 ABC 123 plakalı araçta iz')
  await expect(blok(page, T)).toContainText('06 ABC 123'); await expect(blok(page, T)).toContainText('5 tespit seçili')
  await expect(blok(page, T).getByRole('checkbox')).toHaveCount(3)
  // Yeni dosya: seçim yok, liste duruyor
  // (örnek dosyanın kimliği hep aynıdır; aynı dosyada aynı kayıt bir kez sayıldığından sayfa yenilenir)
  await page.goto('/dosya/giris'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click(); await git(page)
  await expect(blok(page, T).getByRole('checkbox')).toHaveCount(3); await expect(blok(page, T).getByRole('checkbox', { checked: true })).toHaveCount(0)
  await expect(blok(page, D).getByRole('checkbox')).toHaveCount(1); await expect(blok(page, D)).toContainText('Eğitim tedbiri')
  await kart(page).getByTestId('ortak-tespit-ac').click()
  await expect(pencere(page).getByRole('listitem')).toHaveCount(4); await expect(pencere(page)).not.toContainText('06 ABC 123')
  if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/ortak-pencere.png` })
  await pencere(page).getByRole('textbox').fill('BİR num'); await expect(pencere(page).getByRole('listitem')).toHaveCount(1)
  await pencere(page).getByRole('checkbox', { name: /Bir numaralı/ }).check(); await pencere(page).getByRole('button', { name: 'Tamam' }).click()
  // Seçilen kayıt öne geçer ve kartta işaretli görünür
  await expect(blok(page, T).getByRole('checkbox').first()).toBeChecked(); await expect(blok(page, T).locator('label').first()).toContainText('Bir numaralı tespit')
  await kart(page).scrollIntoViewIfNeeded(); if (process.env.EKRAN) await blok(page, T).screenshot({ path: `${process.env.EKRAN}/ortak-kart.png` })
  page.once('dialog', (d) => void d.accept())
  await kart(page).getByTestId('ortak-tespit-ac').click(); await pencere(page).getByRole('button', { name: /“Dört numaralı tespit” kaydını/ }).click()
  await expect(pencere(page).getByRole('listitem')).toHaveCount(3)
})
test('telefon (320 px): pencere taşmaz, listede ekleme yapılır', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 }); await login(page); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click(); await page.goto('/analiz/surucu/1')
  await kart(page).getByTestId('ortak-tespit-ac').click()
  await pencere(page).getByRole('textbox').fill('Uzunca bir tespit metni satıra sığmadığında alta geçer')
  if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/ortak-telefon.png` })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await pencere(page).getByRole('button', { name: '+ Ekle' }).click(); await expect(kart(page).getByText('Uzunca bir tespit metni')).toBeVisible()
})
