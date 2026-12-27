import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'

/** Kaza Krokisi: ekleme, sürükleme, döndürme, geri alma, rapor / tutanak, dosya yükleme, telefon */
async function ac(page: Page, dosya: object = {}) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi'); await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
  const d = { title: 'Krokili', dosya: { il: 'Ankara', ...dosya }, kazaYeri: {}, factorEntries: [], araclar: [{ cinsi: 'Otomobil' }, { cinsi: 'Kamyon' }], suruculer: [{}, {}], yayalar: [{}] }
  await page.locator('input[type="file"][accept=".json"]').first().setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) })
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Krokili'))).toBe(true)
}
const menu = (page: Page, ad: RegExp) => page.locator('aside nav').getByRole('link', { name: ad }).click()
const alan = (page: Page) => page.getByTestId('kroki-alan')
const orta = async (page: Page, sec: string) => { const b = (await alan(page).locator(sec).first().boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const }
async function surukle(page: Page, bas: readonly [number, number], dx: number, dy: number) { await page.mouse.move(...bas); await page.mouse.down(); await page.mouse.move(bas[0] + dx / 2, bas[1] + dy / 2); await page.mouse.move(bas[0] + dx, bas[1] + dy); await page.mouse.up() }
const ekle = async (page: Page, grup: string, ad: string | RegExp) => { await page.getByTestId('kroki-palet').getByRole('tab', { name: grup }).click(); await page.getByTestId('kroki-palet').getByRole('button', { name: ad }).first().click() }

test('kroki çizilir, sürüklenir, döndürülür, geri alınır; rapora yalnız istenince girer', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await ac(page); await menu(page, /Kaza Krokisi/)
  await ekle(page, 'Yol', 'Dört kollu kavşak')
  await page.getByTestId('kroki-ayar').getByText('Yaya geçidi').click(); await page.getByTestId('kroki-ayar').getByText('Sabitle (sürüklenmesin)').click()
  await ekle(page, 'Kaza', /1\. Araç/)
  const arac = alan(page).locator('[data-oge="arac"]'); await expect(arac).toHaveCount(1)
  const once = await orta(page, '[data-oge="arac"]'); await surukle(page, once, 60, 90)
  const sonra = await orta(page, '[data-oge="arac"]'); expect(Math.abs(sonra[0] - once[0] - 60)).toBeLessThan(4); expect(Math.abs(sonra[1] - once[1] - 90)).toBeLessThan(4)
  // Mavi tutamaç sağa çekilince araç sağa döner
  const aci = page.getByTestId('kroki-ayar').getByLabel('Açı (derece, saat yönünde)'), t = await orta(page, '[data-tutamac="don"]')
  await surukle(page, t, sonra[0] + 80 - t[0], sonra[1] - t[1]); await expect(aci).toHaveValue('90')
  await page.getByRole('button', { name: 'Geri al' }).click(); await expect(aci).toHaveValue('0')
  await page.getByRole('button', { name: 'Geri al' }).click(); expect(Math.abs((await orta(page, '[data-oge="arac"]'))[0] - once[0])).toBeLessThan(2)
  await page.getByRole('button', { name: 'Yinele' }).click(); expect(Math.abs((await orta(page, '[data-oge="arac"]'))[0] - sonra[0])).toBeLessThan(2)
  // Sabit kavşak oynamaz
  const k = (await alan(page).boundingBox())!, kav = await orta(page, '[data-oge="kavsak-4"]'); await surukle(page, [k.x + 25, k.y + k.height / 2], 80, 0); expect((await orta(page, '[data-oge="kavsak-4"]'))[0]).toBeCloseTo(kav[0], 0)
  await ekle(page, 'Kaza', /2\. Araç/); await surukle(page, await orta(page, '[data-oge="arac"][data-secili]'), -170, 20); await aci.fill('90')
  await ekle(page, 'Kaza', 'Çarpışma noktası'); await ekle(page, 'Kaza', 'Seyir yönü oku'); await surukle(page, await orta(page, '[data-tutamac="uc0"]'), 70, 30)
  await ekle(page, 'İşaret', 'Kuzey oku'); await surukle(page, await orta(page, '[data-oge="kuzey"]'), 250, -200)
  // Klavye: kopyala ve sil
  await page.keyboard.press('ControlOrMeta+d'); await expect(alan(page).locator('[data-oge="kuzey"]')).toHaveCount(2); await page.keyboard.press('Delete'); await expect(alan(page).locator('[data-oge="kuzey"]')).toHaveCount(1)
  await page.getByLabel('Krokinin açıklaması').fill('Çarpma anı')
  await page.screenshot({ path: info.outputPath('kroki.png') })
  await menu(page, /Rapor Önizleme/); await expect(page.locator('.a4').first()).toBeVisible(); await expect(page.getByTestId('rapor-kroki')).toHaveCount(0)
  await menu(page, /Kaza Krokisi/); await expect(alan(page).locator('[data-oge="arac"]')).toHaveCount(2)
  await page.getByText('Krokiyi rapora ekle').click(); await menu(page, /Rapor Önizleme/)
  const r = page.getByTestId('rapor-kroki'); await expect(r).toContainText('KAZA KROKİSİ'); await expect(r).toContainText('Gösterim: (1) 1. Araç — Otomobil; (2) 2. Araç — Kamyon.'); await expect(r).toContainText('ölçeksizdir')
  await r.screenshot({ path: info.outputPath('rapor.png') })
  const [indir] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'DOCX', exact: true }).click()])
  const { default: JSZip } = await import('jszip'), zip = await JSZip.loadAsync(fs.readFileSync((await indir.path())!)), png = Object.keys(zip.files).filter((f) => /word\/media\/.*\.png$/.test(f))
  expect(png).toHaveLength(1); const b = await zip.file(png[0])!.async('nodebuffer'); expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([1800, 1350]); expect(b.length).toBeGreaterThan(20000)
  fs.writeFileSync(info.outputPath('word.png'), b)
})

test('Ölç ile cetvel gibi çekilip ölçü, Yazı ile tıklanan yere metin yazılır', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await ac(page); await menu(page, /Kaza Krokisi/); await ekle(page, 'Yol', 'Düz yol')
  const k = (await alan(page).boundingBox())!, yol = await orta(page, '[data-oge="yol"]'), kutu = page.getByTestId('kroki-yazi').getByRole('textbox')
  // Yolun üstünden başlasa da yol oynamaz; çizilen uçlar basılan ve bırakılan yerdedir
  await page.getByRole('button', { name: 'Ölç', exact: true }).click(); await surukle(page, [k.x + 150, k.y + k.height / 2], 260, 0)
  const olcu = alan(page).locator('[data-oge="olcu"]'); await expect(olcu).toHaveCount(1); await expect(kutu).toBeFocused()
  const uc = [await orta(page, '[data-tutamac="uc0"]'), await orta(page, '[data-tutamac="uc1"]')]; expect(Math.abs(uc[0][0] - k.x - 410)).toBeLessThan(4); expect(Math.abs(uc[1][0] - k.x - 150)).toBeLessThan(4)
  await page.keyboard.type('12'); await expect(olcu.locator('text')).toHaveText('12 m'); await page.keyboard.press('Enter')
  expect((await orta(page, '[data-oge="yol"]'))[1]).toBeCloseTo(yol[1], 0)
  await page.getByRole('button', { name: 'Ölç', exact: true }).click(); await surukle(page, [k.x + 300, k.y + 60], 0, 25); await page.keyboard.type('Fren izi 4 m'); await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Yazı', exact: true }).first().click(); await page.mouse.click(k.x + 160, k.y + 80); await expect(kutu).toBeFocused(); await page.keyboard.type('Atatürk Caddesi'); await page.keyboard.press('Enter')
  await expect(alan(page).locator('[data-oge="yazi"] text')).toHaveText('Atatürk Caddesi')
  // Çift tıklayınca yeniden yazılır
  await page.mouse.dblclick(k.x + 280, k.y + k.height / 2); await expect(kutu).toBeFocused(); await page.keyboard.type('15,5'); await expect(olcu.first().locator('text')).toHaveText('15,5 m'); await page.keyboard.press('Enter')
  await page.screenshot({ path: info.outputPath('olcu.png') })
  // Boş bırakılan yazı krokide kalmaz; Esc aracı kapatır
  await page.getByRole('button', { name: 'Yazı', exact: true }).first().click(); await page.mouse.click(k.x + 400, k.y + 330); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await expect(alan(page).locator('[data-oge="yazi"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Ölç', exact: true }).click(); await page.keyboard.press('Escape'); await expect(page.locator('[data-arac="olcu"]')).toHaveAttribute('aria-pressed', 'false')
  await page.getByText('Krokiyi rapora ekle').click(); await menu(page, /Rapor Önizleme/); await expect(page.getByTestId('rapor-kroki')).toContainText('15,5 m'); await expect(page.getByTestId('rapor-kroki')).toContainText('Atatürk Caddesi')
})

test('tutanakta numaralı bölüm; yüklenen dosya da kullanılabilir, çizim silinmez', async ({ page }) => {
  await ac(page, { raporTuru: 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI' }); await menu(page, /Kaza Krokisi/)
  await ekle(page, 'Yol', 'T kavşak'); await page.getByText('Krokiyi tutanağa ekle').click()
  await menu(page, /Tutanak Önizleme/); await expect(page.locator('.a4').getByText(/\d+\. KAZA KROKİSİ/)).toHaveCount(1); await expect(page.getByTestId('rapor-kroki').locator('svg')).toBeVisible()
  await menu(page, /Kaza Krokisi/); await page.getByRole('button', { name: 'Dosya yükle' }).click(); await expect(page.getByText('kroki boşken çıktıya girmez')).toBeVisible()
  const sec = page.getByTestId('kroki-dosya').locator('input[type="file"]')
  await sec.setInputFiles({ name: 'not.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await expect(page.getByRole('alert')).toContainText('görsel ya da PDF')
  await sec.setInputFiles('public/brand/logo.jpg'); await expect(page.getByTestId('kroki-dosya').getByRole('img')).toBeVisible()
  await menu(page, /Tutanak Önizleme/); await expect(page.getByTestId('rapor-kroki').locator('img')).toBeVisible(); await expect(page.getByTestId('rapor-kroki')).not.toContainText('ölçeksizdir')
  await menu(page, /Kaza Krokisi/); await page.getByRole('button', { name: 'Kendim çizeyim' }).click(); await expect(alan(page).locator('[data-oge="kavsak-t"]')).toHaveCount(1)
})

test('telefonda dokunarak sürüklenir, sayfa taşmaz', async ({ browser }, info) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: info.project.use.baseURL }), page = await ctx.newPage()
  await page.goto('/giris'); await page.getByLabel('Kullanıcı adı').fill('bilirkisi'); await page.getByLabel('Parola').fill('seres123'); await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
  await page.goto('/dosya/kroki')
  await ekle(page, 'Yol', 'Düz yol'); await ekle(page, 'Kaza', /1\. Araç/)
  await alan(page).scrollIntoViewIfNeeded(); const [x, y] = await orta(page, '[data-oge="arac"]')
  const cdp = await ctx.newCDPSession(page), dokun = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: [number, number]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] })
  await dokun('touchStart', [x, y]); for (let i = 1; i <= 6; i++) await dokun('touchMove', [x + i * 10, y + i * 12]); await dokun('touchEnd')
  const s = await orta(page, '[data-oge="arac"]'); expect(Math.abs(s[0] - x - 60)).toBeLessThan(5); expect(Math.abs(s[1] - y - 72)).toBeLessThan(5)
  await page.getByRole('button', { name: 'Ölç', exact: true }).tap(); const a = (await alan(page).boundingBox())!, ox = a.x + 60, oy = a.y + 40
  await dokun('touchStart', [ox, oy]); for (let i = 1; i <= 6; i++) await dokun('touchMove', [ox + i * 25, oy]); await dokun('touchEnd'); await expect(alan(page).locator('[data-oge="olcu"]')).toHaveCount(1); await expect(page.getByTestId('kroki-yazi')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath('mobil.png') }); await ctx.close()
})
