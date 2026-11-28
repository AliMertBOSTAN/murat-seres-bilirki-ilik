import { test, expect, type Page } from '@playwright/test'

/** Giriş kapısı: /giris → bilirkisi/seres123 → kapak sayfası. Demo hesapları README › "Giriş ve roller". */
async function login(page: Page, username = 'bilirkisi', password = 'seres123') {
  await page.goto('/giris')
  await expect(page.getByText('SERESLER')).toBeVisible()
  await page.getByLabel('Kullanıcı adı').fill(username)
  await page.getByLabel('Parola').fill(password)
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}

test.describe('Giriş kapısı ve roller', () => {
  test('giriş yapmadan korumalı sayfa /giris\'e yönlenir', async ({ page }) => {
    await page.goto('/dosya/veri')
    await page.waitForURL(/\/giris$/)
    await expect(page.getByRole('button', { name: 'Giriş', exact: true })).toBeVisible()
    await expect(page.getByText('Demo hesapları: admin / seres · bilirkisi / seres123')).toBeVisible()
  })
  test('hatalı parola reddedilir, girişten sonra gelinen sayfaya dönülür', async ({ page }) => {
    await page.goto('/dosya/veri')
    await page.waitForURL(/\/giris$/)
    await page.getByLabel('Kullanıcı adı').fill('bilirkisi')
    await page.getByLabel('Parola').fill('yanlis')
    await page.getByRole('button', { name: 'Giriş', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('hatalı')
    await page.getByLabel('Parola').fill('seres123')
    await page.getByLabel('Parola').press('Enter')
    await page.waitForURL(/\/dosya\/veri$/)
    await expect(page.getByTestId('oturum').getByText('Bilirkişi', { exact: true })).toBeVisible()
  })
  test('kullanıcı rolüyle /ayarlar → /dosya/giris, menüde Ayarlar yok', async ({ page }) => {
    await login(page)
    await expect(page.locator('nav').getByRole('link', { name: /Ayarlar/ })).toHaveCount(0)
    await page.goto('/ayarlar')
    await page.waitForURL(/\/dosya\/giris$/)
    await expect(page.getByText('Ayarlar paneli yalnız yönetici rolüne açıktır.')).toBeVisible()
  })
  test('yönetici rolüyle Ayarlar paneli parola ekranı olmadan açılır, Çıkış /giris\'e döner', async ({ page }) => {
    await login(page, 'admin', 'seres')
    await expect(page.getByTestId('oturum').getByText('Yönetici', { exact: true })).toBeVisible()
    await page.locator('nav').getByRole('link', { name: /Ayarlar/ }).click()
    await expect(page.getByRole('heading', { name: 'Ayarlar — Yönetici Paneli' })).toBeVisible()
    await page.getByTestId('oturum').getByRole('button', { name: 'Çıkış', exact: true }).click()
    await page.waitForURL(/\/giris$/)
    await page.goto('/ayarlar')
    await page.waitForURL(/\/giris$/)
  })
})

test.describe('Uçtan uca duman testi (EĞİTİM 001 v2 — ST-02 akışı)', () => {
  test.beforeEach(async ({ page }) => { await login(page) })
  test('örnek dosya (Ankara/Ayaş) yüklenir, ST-02 kartları Excel ile uyumlu', async ({ page }) => {
    await page.goto('/dosya/giris')
    await expect(page.getByRole('heading', { name: 'Kapak ve Dosya Kimliği' })).toBeVisible()
    await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
    await expect(page.getByText('Ankara / Ayaş')).toBeVisible()
    // Mahalle/köy listesi güncel yerleşim verisinden gelir (Ayaş için dolu)
    await expect(page.getByText(/\d+ kayıt \(mahalle, köy, mezra\)/)).toBeVisible()
    // Örnekte tüm hizalı ST-02 kartları "Bağ yok" → ETKEN DEĞİL; sayaç 0 / 0
    await expect(page.getByText('ETKEN 0')).toBeVisible()
    await page.getByRole('link', { name: /2\. Yol ve Çevre Elemanları/ }).click()
    await expect(page.getByRole('heading', { name: '2. Yol ve Çevre Elemanları' })).toBeVisible()
    const card = page.locator('[id="kart-yol-elemanlari.gun-durumu-0"]')
    await expect(card.getByText('ÇEV-02.01', { exact: true })).toBeVisible()
    await expect(card.getByRole('button', { name: 'Bağ yok' })).toHaveAttribute('aria-pressed', 'true')
    await card.getByRole('button', { name: 'Neden?' }).click()
    await expect(page.getByText('İspat zinciri')).toBeVisible()
    await page.keyboard.press('Escape')
  })
  test('nedensellik derecesi değişince durum ve sayaç güncellenir', async ({ page }) => {
    await page.goto('/dosya/giris')
    await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
    await expect(page.getByText('ETKEN 0')).toBeVisible()
    await page.getByRole('link', { name: /2\. Yol ve Çevre Elemanları/ }).click()
    const card = page.locator('[id="kart-yol-elemanlari.gun-durumu-0"]')
    await card.getByRole('button', { name: 'Doğrudan etkili', exact: true }).click()
    await expect(card.getByText('ETKEN', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('ETKEN 1')).toBeVisible()
    await expect(card.getByText(/Ek dosya: 2\.1 GÜN DURUMU/)).toBeVisible()
    await card.getByRole('button', { name: 'Katkı sağlayıcı', exact: true }).click()
    await expect(page.getByText('İNCELENMELİ 1')).toBeVisible()
  })
  test('veri girişi Bil List düzeninde; dosya türü değişince taraf etiketleri değişir', async ({ page }) => {
    await page.goto('/dosya/giris')
    await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
    await expect(page.getByText('ETKEN 0')).toBeVisible()
    await page.getByLabel(/Dosya türü/).selectOption('hukuk')
    await page.locator('nav').getByRole('link', { name: /Veri Girişi/ }).click()
    await expect(page.getByText('DAVACI VEKİLİ').first()).toBeVisible()
    await page.getByRole('tab', { name: /Gün, Hava ve Yol/ }).click()
    await expect(page.getByText('2.1-GÜN DURUMU')).toBeVisible()
    await expect(page.getByText('3.41-KAZA MAHALLİ VERİ YETERLİLİĞİ VE REKONSTRÜKSİYON SINIRI')).toBeVisible()
    await page.getByRole('tab', { name: /4\. Sürücüler/ }).click()
    await expect(page.getByText('4.1-ADI SOYADI')).toBeVisible()
  })
  test('sonuç, rapor önizleme ve güneş modülü açılır', async ({ page }) => {
    await page.goto('/dosya/giris')
    await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
    await expect(page.getByText('ETKEN 0')).toBeVisible()
    await page.getByRole('link', { name: /Sonuç Özeti/ }).click()
    await expect(page.getByText('Toplam (sonuç1!A1)')).toBeVisible()
    await page.getByRole('link', { name: /Rapor Önizleme/ }).click()
    await expect(page.getByRole('heading', { name: /Rapor Önizleme/ })).toBeVisible()
    await expect(page.getByText('2. Yol ve Çevre Elemanları').first()).toBeVisible()
    await page.goto('/modul/gunes/hesap')
    await expect(page.getByText('Elevasyon (°)')).toBeVisible({ timeout: 15000 })
  })
})

test.describe('v1 şablonu anahtarı (yönetici)', () => {
  test('Yol ve Çevre tek bölümde: eski adres yönlenir; eski kartlar tekrar etmez (metinleri ST-02 kartında tamamlayıcı)', async ({ page }) => {
    await login(page, 'admin', 'seres')
    await page.goto('/analiz/yol-cevre')
    await page.waitForURL(/\/analiz\/yol-elemanlari$/)
    await expect(page.getByRole('heading', { name: '2. Yol ve Çevre Elemanları' })).toBeVisible()
    await expect(page.locator('[id="kart-yol-cevre.saat-dakika-0"]')).toBeAttached() // 2.2 Saat/Dakika (v1 kart) her zaman bölümde
    await expect(page.locator('[id="kart-yol-cevre.gun-durumu-0"]')).toHaveCount(0)
    await page.goto('/ayarlar/genel')
    await page.getByText('Eski şablon (v1) kartlarını ve alanlarını göster', { exact: false }).click()
    await page.goto('/analiz/yol-elemanlari')
    // Anahtar açıkken de içeriği tamamlayıcıya taşınmış eski kart ayrıca görünmez (kendi kaydı yoksa) — tek Gün Durumu kartı
    await expect(page.locator('[id="kart-yol-cevre.gun-durumu-0"]')).toHaveCount(0)
    await expect(page.locator('[id="kart-yol-elemanlari.gun-durumu-0"]').getByText('Tamamlayıcı açıklama')).toBeAttached()
  })
})

test.describe('Rapor durum filtresi ve dosya kalıcılığı', () => {
  test('yalnız ETKEN seçilince yalnız ETKEN kartlar rapora girer; seçim ve düzenlemeler yenilemeden sonra kalır', async ({ page }) => {
    await login(page)
    await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
    await page.locator('aside nav').getByRole('link', { name: /2\. Yol ve Çevre Elemanları/ }).click()
    await page.locator('[id="kart-yol-elemanlari.gun-durumu-0"]').getByRole('button', { name: 'Doğrudan etkili', exact: true }).click()
    await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
    const f = page.getByRole('group', { name: 'Durum filtresi' })
    await f.locator('li').nth(0).getByRole('button', { name: 'yalnız' }).click()
    await expect(page.getByText(/^8 sayfa\./)).toBeVisible() // kapak, taraflar, açıklamalar, yer-zaman, 2.1 kartı, modüller, sonuç
    await expect(f.getByRole('checkbox').nth(2)).not.toBeChecked()
    await page.waitForTimeout(800) // dosya kaydı 400 ms gecikmeli
    await page.reload()
    await expect(page.getByRole('group', { name: 'Durum filtresi' }).getByRole('checkbox').nth(2)).not.toBeChecked()
    await expect(page.getByText(/^8 sayfa\./)).toBeVisible() // 2.1 kartının ETKEN durumu da kalıcı
  })
})
