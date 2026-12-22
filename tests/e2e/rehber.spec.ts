import { test, expect, type Page } from '@playwright/test'

/** "Seresler Bilirkişilik Sistemi nasıl kullanılır?" turu: her adımın vurguladığı yer gerçekten ekranda bulunur. */
async function login(page: Page, username = 'bilirkisi', password = 'seres123') {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill(username)
  await page.getByLabel('Parola').fill(password)
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}
const kart = (page: Page) => page.getByTestId('rehber-karti')
async function ekranda(page: Page) {
  const k = (await kart(page).boundingBox())!, v = page.viewportSize()!
  expect(k.x).toBeGreaterThanOrEqual(0); expect(k.y).toBeGreaterThanOrEqual(0)
  expect(k.x + k.width).toBeLessThanOrEqual(v.width + 1); expect(k.y + k.height).toBeLessThanOrEqual(v.height + 1)
}

/** Listedeki bölümlerden bu dilime düşenleri baştan sona gezer; hedefi bulunamayan adımları döndürür */
async function gez(page: Page, dilim: number, toplam: number) {
  await page.getByTestId('rehber-ac').click()
  const idler = await page.locator('[data-bolum]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.bolum!))
  const eksik: string[] = []
  for (const id of idler.filter((_, i) => i % toplam === dilim)) {
    if (await kart(page).count()) await kart(page).getByRole('button', { name: 'Bölümler' }).click()
    await page.locator(`[data-bolum="${id}"]`).click()
    for (let i = 0; ; i++) {
      await expect(kart(page)).toHaveAttribute('data-adim', `${id}:${i}`)
      await expect(kart(page), `${id}:${i}`).not.toHaveAttribute('data-hedef', 'araniyor', { timeout: 8000 })
      const ortada = (await kart(page).getAttribute('data-hedef')) === 'yok' && (await kart(page).getByText('Bu alan şu anda ekranda yok').count()) > 0
      if (ortada) eksik.push(`${id}:${i}`)
      await ekranda(page)
      const ileri = kart(page).getByRole('button', { name: 'İleri', exact: true })
      if (!(await ileri.count())) break
      await ileri.click()
    }
  }
  return eksik
}

const DILIM = 10
/** Yalnız veri girilince ortaya çıkan yerler (adımın metni bunu söyler): ek bilirkişi önizlemesi satır, modül önerisi modül verisi ister */
const VERIYLE = ['ek-bilirkisiler:2'], BOS_DOSYADA = [...VERIYLE, 'yol-cevre:13']
for (let d = 0; d < DILIM; d++) {
  test(`yönetici, örnek dosya: her adımın yeri ekranda bulunur (${d + 1}/${DILIM})`, async ({ page }) => {
    await login(page, 'admin', 'seres')
    await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
    expect((await gez(page, d, DILIM)).filter((x) => !VERIYLE.includes(x))).toEqual([])
  })
  test(`bilirkişi, boş dosya: her adımın yeri ekranda bulunur (${d + 1}/${DILIM})`, async ({ page }) => {
    await login(page)
    expect((await gez(page, d, DILIM)).filter((x) => !BOS_DOSYADA.includes(x))).toEqual([])
  })
}

test('düğme, ileri / geri, kapatma, kaldığı yerden devam; dosya değişmez; sayfa düğmesi o sayfayı anlatır', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  await expect(page.getByTestId('rehber-ac')).toContainText('Seresler Bilirkişilik Sistemi nasıl kullanılır?')
  await page.getByTestId('rehber-ac').click()
  await page.getByRole('button', { name: 'Baştan başla' }).click()
  await kart(page).getByRole('button', { name: 'İleri', exact: true }).click() // ilk adım turu tanıtır, yer göstermez
  await expect(kart(page)).toHaveAttribute('data-hedef', 'bulundu')
  await expect(page.getByTestId('rehber-isik')).toBeVisible()
  const ilk = await kart(page).getAttribute('data-adim')
  await kart(page).getByRole('button', { name: 'İleri', exact: true }).click()
  await expect(kart(page)).not.toHaveAttribute('data-adim', ilk!)
  await page.keyboard.press('ArrowLeft')
  await expect(kart(page)).toHaveAttribute('data-adim', ilk!)
  await page.keyboard.press('ArrowRight')
  const ikinci = await kart(page).getAttribute('data-adim')
  // Sayfa yenilenirse (ör. yeni sürüm) tur aynı adımdan sürer; kapatılmışsa açılmaz
  await page.reload()
  await expect(kart(page)).toHaveAttribute('data-adim', ikinci!)
  await page.keyboard.press('Escape')
  await expect(kart(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('rehber-ac')).toBeVisible()
  await expect(kart(page)).toHaveCount(0)
  await page.getByTestId('rehber-ac').click()
  await page.getByRole('button', { name: /Kaldığım yerden devam et/ }).click()
  await expect(kart(page)).toHaveAttribute('data-adim', ikinci!)
  await kart(page).getByRole('button', { name: 'Rehberi kapat' }).click()
  // Sayfa düğmesi: bulunulan sayfanın bölümü; başka sayfaya geçilince "dön" bağlantısı
  await page.locator('aside nav').getByRole('link', { name: /^6\. Yayalar/ }).click()
  await page.getByTestId('sayfa-rehberi').click()
  await expect(kart(page)).toContainText('6. Yayalar')
  await expect(page).toHaveURL(/\/analiz\/yaya/)
  await page.locator('aside nav').getByRole('link', { name: /Sonuç Özeti/ }).click()
  await kart(page).getByRole('button', { name: /Anlatılan sayfaya dön/ }).click()
  await expect(page).toHaveURL(/\/analiz\/yaya/)
  await expect(page.getByText('ETKEN 0').first()).toBeVisible()
})

test('telefon: menü adımında çekmece açılır, kart ekrana sığar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await login(page)
  await page.getByTestId('rehber-ac').click()
  await page.getByRole('button', { name: 'Baştan başla' }).click()
  for (let i = 0; ; i++) {
    await expect(kart(page)).not.toHaveAttribute('data-hedef', 'araniyor', { timeout: 8000 })
    await page.waitForTimeout(400)
    await ekranda(page)
    await page.screenshot({ path: test.info().outputPath(`telefon-${i}.png`) })
    const ileri = kart(page).getByRole('button', { name: 'İleri', exact: true })
    if (!(await ileri.count())) break
    await ileri.click()
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await kart(page).getByRole('button', { name: 'Rehberi kapat' }).click()
  await expect(page.getByRole('button', { name: 'Menü' })).toHaveAttribute('aria-expanded', 'false')
})
