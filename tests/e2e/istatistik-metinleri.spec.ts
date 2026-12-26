import { test, expect, type Page } from '@playwright/test'

/** İstatistik sayfasındaki metin blokları: seçim blok kimliğiyle saklanır; yönetici ✎ ile seçenekleri ve başlığı düzenler. */
async function login(page: Page, kullanici = 'bilirkisi', parola = 'seres123') {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill(kullanici); await page.getByLabel('Parola').fill(parola)
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
}
const bolum = (page: Page) => page.getByTestId('metin-bloklari')
const blok = (page: Page, id: string) => page.getByTestId(`blok-${id}`)

test('kullanıcı: kalem yok; arama bloğu açar; seçim yenilemeden sonra durur', async ({ page }) => {
  await login(page); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  // Menüden gidilir: sayfa yeniden yüklenirse örnek dosyanın gecikmeli kaydı yarıda kalır
  await page.locator('aside nav').locator('a[href="/analiz/yer-istatistik"]').first().click()
  await expect(bolum(page).locator('details')).toHaveCount(24)
  await expect(bolum(page).getByRole('link', { name: 'Seçenekleri düzenle' })).toHaveCount(0)
  await expect(bolum(page)).not.toContainText('2.!')
  // Türkçe harf duyarsız arama: yalnız eşleşen blok kalır ve açılır
  await bolum(page).getByLabel('Metin bloklarında ara').fill('SIKLIK arac')
  await expect(bolum(page).locator('details')).toHaveCount(1)
  await expect(blok(page, 'siklik-arac')).toHaveAttribute('open', '')
  await bolum(page).getByRole('button', { name: 'Aramayı temizle' }).click()
  await expect(bolum(page).locator('details')).toHaveCount(24)
  // Klavye ile: başlık açılır, ilk seçenek işaretlenir
  const b = blok(page, 'kazaya-yardim')
  await b.locator('summary').focus(); await page.keyboard.press('Enter')
  const ilk = b.getByRole('checkbox').first()
  await ilk.focus(); await page.keyboard.press('Space')
  await expect(ilk).toBeChecked(); await expect(b.locator('summary')).toContainText('1 seçili')
  await page.waitForTimeout(1200) // dosya kaydı gecikmeli yazılır
  await page.reload()
  await expect(blok(page, 'kazaya-yardim')).toHaveAttribute('open', '')
  await expect(blok(page, 'kazaya-yardim').getByRole('checkbox').first()).toBeChecked()
  await expect(bolum(page)).toContainText('1 seçili')
})

test('yönetici: kalem o listeyi açar; başlık ve yeni seçenek istatistik sayfasında görünür, kaldırılan seçim "listede yok" kalır', async ({ page }) => {
  await login(page, 'admin', 'seres'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  await page.goto('/analiz/yer-istatistik')
  const b = blok(page, 'kazaya-guvenlik')
  await b.locator('summary').click()
  const ilkMetin = (await b.locator('label').first().innerText()).trim()
  await b.getByRole('checkbox').first().check()
  await b.getByRole('link', { name: 'Seçenekleri düzenle' }).click()
  await page.waitForURL(/\/ayarlar\/listeler\?liste=ist-kazaya-guvenlik$/)
  const duzenle = page.getByTestId('liste-duzenle')
  await expect(duzenle.getByRole('heading', { name: /KAZAYA GÜVENLİK/ })).toBeVisible()
  await duzenle.getByLabel('Blok başlığı').fill('Kaza yerinin güvenliği (deneme)')
  await expect(duzenle.getByRole('heading', { name: /Kaza yerinin güvenliği \(deneme\)/ })).toContainText('değişti')
  await duzenle.getByLabel('Yeni seçenek').fill('Deneme güvenlik seçeneği'); await duzenle.getByRole('button', { name: '+ Ekle' }).click()
  await duzenle.getByRole('button', { name: `${ilkMetin} sil` }).click()
  await expect(page.getByTestId('liste-katalogu').getByRole('button', { name: /Kaza yerinin güvenliği \(deneme\)/ })).toBeVisible()
  await duzenle.getByRole('link', { name: /Metin blokları › Kaza yerinin güvenliği/ }).click()
  await page.waitForURL(/\/analiz\/yer-istatistik#blok-kazaya-guvenlik$/)
  const y = blok(page, 'kazaya-guvenlik')
  await expect(y).toHaveAttribute('open', '')
  await expect(y.locator('summary')).toContainText('Kaza yerinin güvenliği (deneme)')
  await expect(y.getByRole('checkbox', { name: 'Deneme güvenlik seçeneği' })).not.toBeChecked()
  const eski = y.locator('li', { hasText: ilkMetin })
  await expect(eski).toContainText('listede yok'); await expect(eski.getByRole('checkbox')).toBeChecked()
  await eski.getByRole('checkbox').click(); await expect(y.locator('li', { hasText: ilkMetin })).toHaveCount(0)
  // Varsayılana dön: başlık ve seçenekler birlikte ilk hâline gelir
  await y.getByRole('link', { name: 'Seçenekleri düzenle' }).click()
  page.once('dialog', (d) => void d.accept())
  await page.getByTestId('liste-duzenle').getByRole('button', { name: 'Varsayılana dön' }).click()
  await expect(page.getByTestId('liste-duzenle').getByLabel('Blok başlığı')).toHaveValue('KAZAYA GÜVENLİK')
  await expect(page.getByTestId('liste-duzenle').getByRole('heading', { name: /KAZAYA GÜVENLİK/ })).not.toContainText('değişti')
})

test('telefon (320 px): bloklar taşmaz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 }); await login(page); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  await page.goto('/analiz/yer-istatistik')
  await bolum(page).getByLabel('Metin bloklarında ara').fill('eksiklik')
  await expect(blok(page, 'yol-eksiklikleri')).toHaveAttribute('open', '')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/istatistik-bloklar-telefon.png` })
})
