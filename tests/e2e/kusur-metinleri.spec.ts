import { test, expect, type Page } from '@playwright/test'

/** 7–10. bölümlerde yöneticinin ✎ kalemleri; tarafa göre ayrı metinler */
async function login(page: Page, u: string, p: string) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill(u); await page.getByLabel('Parola').fill(p)
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL((x) => !x.pathname.startsWith('/giris'))
}
const ornek = async (page: Page) => { await page.goto('/dosya/giris'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click(); await page.waitForTimeout(900) }
const ekran = async (page: Page, ad: string) => { if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/${ad}.png`, fullPage: true }) }
const SAYFALAR = ['/analiz/normatif', '/modul/kacinma', '/modul/sucun-nevi', '/modul/sorumluluk']

test('9. bölüm: sürücü sorusu düzenlenir, yalnız sürücüde değişir, varsayılana döner', async ({ page }) => {
  await login(page, 'admin', 'seres'); await ornek(page); await page.goto('/modul/sucun-nevi')
  await ekran(page, 'km-9'); await page.getByRole('link', { name: '✎ sorular' }).click()
  const duz = page.getByTestId('liste-duzenle'), sekme = page.getByTestId('taraf-sekmeleri')
  await expect(sekme.getByRole('tab')).toHaveText(['Sürücü', 'Yaya', 'Yolcu', 'Kurum', 'Kuruluş'])
  await expect(duz.getByTestId('liste-satirlari').getByRole('listitem')).toHaveCount(7)
  await duz.getByLabel('1. soru').fill('Sürücü yan neticeyi göze almış mı?'); await ekran(page, 'km-duzenle')
  await sekme.getByRole('tab', { name: 'Yaya' }).click(); await expect(duz.getByLabel('1. soru')).toHaveValue(/^Yaya asıl amacından/)
  await page.goto('/modul/sucun-nevi'); await expect(page.getByText('1. Sürücü yan neticeyi göze almış mı?')).toBeVisible()
  await page.getByRole('link', { name: '✎ sorular' }).click(); page.once('dialog', (d) => d.accept()); await duz.getByRole('button', { name: 'Varsayılana dön' }).click()
  await expect(duz.getByLabel('1. soru')).toHaveValue(/^Sürücü asıl amacından/)
})
test('9. bölüm: delil listesine eklenen seçenek işaretlenir; listeden silinince «listede yok» ile kalır', async ({ page }) => {
  await login(page, 'admin', 'seres'); await ornek(page)
  const liste = '/ayarlar/listeler?liste=' + encodeURIComponent('kusur:delil.surucu'), duz = page.getByTestId('liste-duzenle')
  await page.goto(liste); await duz.getByLabel('Yeni seçenek').fill('Takograf'); await duz.getByRole('button', { name: '+ Ekle' }).click()
  await page.goto('/modul/sucun-nevi'); await page.getByLabel('Takograf').check(); await page.waitForTimeout(700)
  await page.goto(liste); page.once('dialog', (d) => d.accept()); await duz.getByRole('button', { name: 'Varsayılana dön' }).click()
  await page.goto('/modul/sucun-nevi'); await expect(page.getByLabel(/Takograf \(listede yok\)/)).toBeChecked()
})
test('7. bölüm: kalem kural listesini seçili açar; 8. bölüm manevrası sayfaya yansır', async ({ page }) => {
  await login(page, 'admin', 'seres'); await ornek(page); await page.goto('/analiz/normatif/surucu')
  const sec = page.locator('[data-rehber="normatif-liste-ekle"] select').first()
  if (!(await page.getByRole('link', { name: '✎ kuralları düzenle' }).count())) await sec.selectOption('srnk-4')
  const ad = (await page.locator('h4').first().innerText()).replace(/\s*✎.*/, '').trim(); await ekran(page, 'km-7')
  await page.getByRole('link', { name: '✎ kuralları düzenle' }).first().click(); await expect(page.getByRole('textbox', { name: 'Liste adı', exact: true })).toHaveValue(ad)
  await page.getByTestId('normatif-ust-metin').locator('summary').click(); await page.getByLabel('1. dayanak: metin').fill('Yeni dayanak metni'); await ekran(page, 'km-7-duzenle')
  await page.goto('/analiz/normatif/surucu'); await expect(page.getByText('Yeni dayanak metni').first()).toBeVisible()
  await page.goto('/modul/kacinma/surucu'); await page.locator('th').getByRole('link', { name: 'Seçenekleri düzenle' }).first().click()
  await page.getByLabel('1. manevra').fill('Sola yönelerek'); await page.goto('/modul/kacinma/surucu'); await expect(page.getByRole('cell', { name: 'Sola yönelerek' }).first()).toBeVisible(); await ekran(page, 'km-8')
  await page.goto('/modul/sorumluluk'); await page.getByRole('link', { name: '✎ rapor metinleri' }).click(); await expect(page.getByLabel('Rapor bölümünün başlığı')).toHaveValue('KUSUR ORANLARI VE MÜTALAA')
  await page.goto('/modul/sorumluluk'); await ekran(page, 'km-10')
})
test('bilirkişi dört sayfada da kalem görmez', async ({ page }) => {
  await login(page, 'bilirkisi', 'seres123'); await ornek(page)
  for (const y of SAYFALAR) { await page.goto(y); await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible(); await expect(page.locator('main a', { hasText: '✎' })).toHaveCount(0) }
})
test('telefon (320 px): sayfalar ve düzenleyici taşmaz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 }); await login(page, 'admin', 'seres'); await ornek(page)
  for (const y of [...SAYFALAR, '/ayarlar/listeler?liste=' + encodeURIComponent('kusur:nevi-soru.kurulus')]) { await page.goto(y); await page.waitForTimeout(300); expect(await page.evaluate(() => document.documentElement.scrollWidth), y).toBeLessThanOrEqual(320) }
  await ekran(page, 'km-telefon')
})
