import { test, expect } from '@playwright/test'

test('Aranmadı derecesi: kart gri ÖZEL İNCELEMELİ olur, hazır mütalaa yazılır, rapor filtresi gösterir / gizler', async ({ page }) => {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi'); await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
  const git = (yol: string) => page.evaluate((y) => { history.pushState({}, '', y); dispatchEvent(new PopStateEvent('popstate')) }, yol)
  const KARTLAR = [['/analiz/yol-elemanlari', 'yol-elemanlari.yolun-tipi', 'st02'], ['/analiz/yaya/1', 'yaya.yayanin-giysi-rengi', 'kisi']] as const
  await git('/dosya/veri'); await page.getByRole('tab', { name: /^Yayalar/ }).click()
  if (!(await page.locator('[id="alan-yayalar[].giysi"]').count())) await page.getByRole('button', { name: '+ Ekle' }).click()
  for (const [yol, id, ad] of KARTLAR) {
    await git(yol)
    const k = page.locator(`[id="kart-${id}-0"]`)
    // Örnek dosyada kartın kaydı varsa somut tespit çelişki sayılır; yalnız derece değişir
    await k.getByTestId('durum-secimi').getByRole('button', { name: 'Aranmadı', exact: true }).click()
    const cip = k.locator('header').getByText('ÖZEL İNCELEMELİ', { exact: true })
    await expect(cip).toBeVisible(); expect(await cip.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--chip'))).toBe('#8497B0')
    await expect(k.getByLabel('Mütalaa')).toHaveValue(/bu kazada etken olmadığı kanaatine varılmakla birlikte, .*kesin kanaat bildirilememiştir\./)
    await k.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await page.screenshot({ path: `test-results/aranmadi-${ad}.png` })
    await page.locator('[data-rehber="kart-filtresi"]').getByRole('button', { name: /^ÖZEL İNCELEMELİ 1$/ }).click(); await expect(k).toBeVisible()
    await page.locator('[data-rehber="kart-filtresi"]').getByRole('button', { name: /^Hepsi/ }).click()
  }
  await git('/sonuc')
  await page.locator('[data-rehber="sonuc-filtresi"]').getByRole('button', { name: 'ÖZEL İNCELEMELİ' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  const blok = page.locator('.belge .rapor-kart').filter({ hasText: 'ÖZEL İNCELEMELİ' }), filtre = page.getByRole('group', { name: 'Durum filtresi' }).getByLabel('ÖZEL İNCELEMELİ (Aranmadı)')
  await expect(blok).toHaveCount(2, { timeout: 20000 })
  await filtre.scrollIntoViewIfNeeded(); await page.screenshot({ path: 'test-results/aranmadi-filtre.png' })
  await filtre.uncheck(); await expect(blok).toHaveCount(0)
  await filtre.check(); await expect(blok).toHaveCount(2)
})
