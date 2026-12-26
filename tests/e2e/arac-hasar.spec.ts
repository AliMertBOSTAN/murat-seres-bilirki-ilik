import { test, expect, type Page } from '@playwright/test'

/** Araç Hasar Şeması: şemadan işaretleme, pay, rapora / tutanağa isteğe bağlı ekleme, ayarlar */
async function ac(page: Page, araclar: object[], raporTuru?: string, kim: [string, string] = ['bilirkisi', 'seres123']) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill(kim[0]); await page.getByLabel('Parola').fill(kim[1])
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
  const d = { title: 'Hasarlı', dosya: { il: 'Ankara', ...(raporTuru ? { raporTuru } : {}) }, kazaYeri: {}, factorEntries: [], araclar, suruculer: araclar.map(() => ({})) }
  await page.locator('input[type="file"][accept=".json"]').first().setInputFiles({ name: 'h.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) })
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Hasarlı'))).toBe(true)
}
async function araclar(page: Page) {
  await page.locator('aside nav').getByRole('link', { name: /Veri Girişi/ }).click()
  await page.getByRole('tab', { name: /^Araçlar/ }).click()
  await expect(page.getByTestId('hasar-formu')).toBeVisible()
}
const onizleme = (page: Page) => page.locator('aside nav').getByRole('link', { name: /Önizleme/ }).click()

test('parçaya tıklanır, hasar türü seçilir, pay hesaplanır; rapora yalnız istenince girer', async ({ page }, info) => {
  await ac(page, [{ cinsi: 'Otomobil' }]); await araclar(page)
  const f = page.getByTestId('hasar-formu'), oran = f.getByTestId('hasar-orani'), sec = f.getByTestId('hasar-secim')
  await expect(oran).toHaveText('Hasar işaretlenmedi')
  await f.locator('[data-gorunus="sag"] [data-parca="sag-on-kapi"]').click({ position: { x: 20, y: 25 } })
  await expect(sec).toContainText('Sağ ön kapı')
  await sec.getByRole('button', { name: 'Ezik / göçük' }).click()
  await expect(oran).toContainText('%0,7')
  await sec.getByLabel('Hasarın derecesi').selectOption('agir')
  await expect(oran).toContainText('%0,9')
  // Camda "ezik" yoktur; klavyeyle de seçilir
  await f.locator('[data-gorunus="on"] [data-parca="on-cam"]').focus(); await page.keyboard.press('Enter')
  await expect(sec.getByRole('button', { name: 'Ezik / göçük' })).toHaveCount(0)
  await sec.getByRole('button', { name: 'Kırık', exact: true }).click()
  // Sol yandaki far, çizimde aynalı şekildir
  await f.locator('[data-gorunus="sol"] [data-parca="sol-far"]').click()
  await expect(sec).toContainText('Sol far'); await sec.getByRole('button', { name: 'Kopma' }).click()
  await f.getByRole('button', { name: /^Hava yastıkları/ }).click(); await sec.getByRole('button', { name: 'Açılmış' }).click()
  await expect(oran).toContainText('%7,3'); await expect(f.getByTestId('hasar-kritik')).toBeVisible()
  await f.getByLabel('Aracın değeri (TL)').fill('1.000.000'); await expect(f).toContainText('72.978 TL')
  await page.setViewportSize({ width: 1280, height: 1500 }); await f.scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath('hasar.png') }); await page.setViewportSize({ width: 1280, height: 720 })
  await onizleme(page)
  await expect(page.locator('.a4').first()).toBeVisible(); await expect(page.getByText('ARAÇ HASAR DURUMU', { exact: true })).toHaveCount(0)
  await araclar(page); await page.getByTestId('hasar-rapora-ekle').getByRole('switch').or(page.getByTestId('hasar-rapora-ekle').getByRole('checkbox')).first().click()
  await onizleme(page)
  await expect(page.locator('.a4').getByText('Sağ ön kapı', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.a4').getByText(/Yaklaşık göreli hasar payı %7,3/).first()).toBeVisible()
})

test('çekici + yarı römorkta iki şema; şema değişince işaretler silinmez', async ({ page }) => {
  await ac(page, [{ cinsi: 'Çekici + yarı römork' }]); await araclar(page)
  await expect(page.getByTestId('hasar-sema-cekici')).toBeVisible()
  const r = page.getByTestId('hasar-sema-romork')
  await r.getByRole('button', { name: /^Taban ve/ }).click(); await r.getByRole('button', { name: 'Yanma' }).click()
  await expect(r.getByTestId('hasar-orani')).toContainText('%8,1')
  const romork = page.getByTestId('hasar-formu').getByText('Römork / yarı römork da var')
  await romork.click(); await expect(r).toHaveCount(0); await expect(page.getByTestId('hasar-kalan')).toContainText('Römork')
  await romork.click(); await expect(r.getByTestId('hasar-orani')).toContainText('%8,1')
})

test('tutanakta önizlemeden eklenir; dar ekranda form taşmaz', async ({ page }, info) => {
  await ac(page, [{ cinsi: 'Motosiklet', hasar: { isaretler: { motosiklet: { 'arka-teker': { t: ['kirik'] } } } } }], 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI')
  await onizleme(page)
  await expect(page.locator('.a4').getByText('Arka teker (jant-lastik)', { exact: true })).toHaveCount(0)
  await page.getByText('Araç Hasar Durumu', { exact: true }).first().click()
  await expect(page.locator('.a4').getByText('Arka teker (jant-lastik)', { exact: true }).first()).toBeVisible()
  await araclar(page)
  await page.setViewportSize({ width: 375, height: 800 })
  expect(await page.evaluate(() => { const f = document.querySelector('[data-testid="hasar-formu"]')!; return f.scrollWidth - f.clientWidth })).toBeLessThanOrEqual(1)
  // Alttaki görünüşe tıklanınca hasar seçme kutusu ekranda ve üst çubuğun altında kalır (telefon ve masaüstü)
  for (const [width, height] of [[375, 800], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await page.locator('[data-gorunus="ust"] [data-parca="yakit-deposu"]').click()
    const kutu = page.getByTestId('hasar-secim'); await expect(kutu).toContainText('Yakıt deposu')
    const ezik = kutu.getByRole('button', { name: 'Ezik / göçük' }); await expect(ezik).toBeInViewport({ ratio: 1 })
    expect(await ezik.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) })).toBe(true)
    if (width === 375) await page.screenshot({ path: info.outputPath('mobil.png') })
  }
})

test('yönetici payı değiştirir; toplam uyarısı ve varsayılana dönüş', async ({ page }) => {
  await ac(page, [{ cinsi: 'Otomobil' }], undefined, ['admin', 'seres'])
  await page.locator('aside nav').getByRole('link', { name: /Ayarlar/ }).first().click()
  await page.getByRole('tab', { name: /Katsayı/ }).or(page.getByRole('button', { name: /^Katsayı/ })).first().click()
  const e = page.getByTestId('hasar-ayar'), cam = e.getByLabel('Pay: Ön cam')
  await cam.fill('3,2'); await cam.blur()
  await expect(e.getByTestId('hasar-ayar-toplam')).toContainText('102')
  await e.getByRole('button', { name: 'Tümünü varsayılana dön' }).click()
  await expect(cam).toHaveValue('1,2'); await expect(e.getByTestId('hasar-ayar-toplam')).toContainText('toplamı: 100')
})
