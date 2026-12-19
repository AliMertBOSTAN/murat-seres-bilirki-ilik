import { test, expect, type Page, type Route } from '@playwright/test'

/**
 * Hesabım sayfası, üretilen raporların salt okunur görünümü ve son rapor hakkıyla hesabın kapanması.
 * `vite preview` sunucu işlevi içermez: test kullanıcısı akışı için /api uçları page.route ile taklit edilir
 * (yanıt biçimleri netlify/functions/_usersCore.ts ve _raporlarCore.ts ile aynı).
 */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const KAYIT = { id: 'R000001-abc123', no: 1, tarih: '2026-11-20T09:30:00.000Z', olay: 'pdf', caseId: 'gecmis-1', dosyaAdi: 'Geçmiş Kaza Dosyası', dosyaNo: '2026/77', mahkeme: '5. Asliye Ceza', hash: 'a'.repeat(64), boyut: 300, kopya: true }
const KOPYA = { id: 'gecmis-1', title: 'Geçmiş Kaza Dosyası', dosya: { dosyaNo: '2026/77', mahkemeNo: '5.', mahkemeAdi: 'Asliye Ceza', firma: 'DONMUŞ FİRMA ADI', raporTuru: 'Bilirkişi Raporu', il: 'Ankara' }, factorEntries: [{ factorId: 'yol-elemanlari.yolun-tipi', entityIndex: null, muteala: 'Dondurulmuş mütalaa.', st02: { derece: 'Doğrudan etkili', sinif: 'Cadde', uzmanlik: ['İnşaat Mühendisliği', 'Adli Tıp'] } }] }

async function testKullanicisi(page: Page, me: Record<string, unknown>, usage?: Record<string, unknown>) {
  await page.route('**/api/auth-login', (r) => json(r, { token: 'test.token', role: 'kullanici', username: 'deneme', test: true, rol: 'bilirkisi', kalanPdf: me.kalanPdf, pdfSiniri: me.pdfSiniri }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, username: 'deneme', role: 'kullanici', test: true, rol: 'bilirkisi', ...me }))
  await page.route('**/api/raporlar?id=*', (r) => (new URL(r.request().url()).searchParams.get('id') === KAYIT.id ? json(r, { kayit: KAYIT, case: KOPYA }) : json(r, { error: 'Rapor kaydı bulunamadı' }, 404)))
  await page.route('**/api/raporlar', (r) => json(r, { raporlar: [KAYIT, { ...KAYIT, id: 'R000002-def456', no: 2, olay: 'docx', kopya: false, hash: null }], toplam: 2 }))
  if (usage) await page.route('**/api/usage', (r) => json(r, usage))
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('deneme')
  await page.getByLabel('Parola').fill('gizli123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}

test('Hesabım: bilgiler, rapor hakkı (az kaldı uyarısı), rapor listesi; Görüntüle salt okunur kopyayı açar, açık dosya değişmez', async ({ page }) => {
  await testKullanicisi(page, { kalanPdf: 2, pdfSiniri: 5, pdfCount: 3, bitis: '2027-01-31', kalanGun: 62 })
  await page.getByTestId('hesabim-baglanti').click()
  await page.waitForURL(/\/hesabim$/)
  await expect(page.getByRole('heading', { name: 'Hesabım', exact: true })).toBeVisible()
  await expect(page.getByTestId('hesap-kullanici')).toHaveText('deneme')
  await expect(page.getByTestId('hesap-bitis')).toContainText('62 gün kaldı')
  await expect(page.getByTestId('hak-kullanilan')).toHaveText('3')
  await expect(page.getByTestId('hak-kalan')).toHaveText('2')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3')
  await expect(page.getByTestId('hak-uyari')).toContainText('Yalnız 2 rapor çıktısı hakkınız kaldı')
  const tablo = page.getByRole('table', { name: 'Ürettiğim raporlar' })
  await expect(tablo.getByRole('row')).toHaveCount(3)
  await expect(tablo).toContainText('R-0001')
  await expect(tablo).toContainText('Geçmiş Kaza Dosyası')
  await expect(tablo.locator('[data-rapor="R000002-def456"]')).toContainText('kopya yok')

  const acikDosya = await page.evaluate(() => localStorage.getItem('seres-last-case'))
  await tablo.locator(`[data-rapor="${KAYIT.id}"]`).getByRole('link', { name: 'Görüntüle' }).click()
  await page.waitForURL(/\/hesabim\/rapor\/R000001-abc123$/)
  await expect(page.getByRole('heading', { name: 'Geçmiş Rapor R-0001' })).toBeVisible()
  await expect(page.getByTestId('salt-okunur')).toContainText('a'.repeat(64))
  await expect(page.getByText('DONMUŞ FİRMA ADI').first()).toBeVisible()
  // Karttan kaldırılan "9. İlgili mühendislik alanı" satırı, üretildiği gün onu taşıyan surette durur
  const eskiKart = page.locator('[data-olc="yol-elemanlari.yolun-tipi#0"]')
  await expect(eskiKart).toContainText('9. İlgili mühendislik alanı')
  await expect(eskiKart).toContainText('İnşaat Mühendisliği, Adli Tıp')
  await expect(eskiKart).toContainText('Dondurulmuş mütalaa.')
  // Çıktı düğmeleri ve içerik seçimi yok; açık dosya kopya ile değişmedi
  await expect(page.getByRole('button', { name: 'PDF / Yazdır' })).toHaveCount(0)
  await expect(page.getByText('Rapor İçeriği')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('seres-last-case'))).toBe(acikDosya)
  await expect(page.locator('header', { has: page.getByTestId('oturum') })).not.toContainText('Geçmiş Kaza Dosyası')
  await page.getByRole('link', { name: '← Hesabım' }).click()
  await page.waitForURL(/\/hesabim$/)
})

test('son rapor hakkı: çıktı alınır, hesap kapandı uyarısı görünür; başka sayfaya geçince oturum gerekçesiyle kapanır', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => {} })
  const mesaj = 'Rapor hakkınız doldu (1/1). Hesabınız pasif duruma alındı. Ek hak için yöneticiyle iletişime geçin.'
  let govde: Record<string, unknown> | null = null
  await page.route('**/api/usage', async (r) => { govde = r.request().postDataJSON() as Record<string, unknown>; await json(r, { ok: true, pdfCount: 1, docxCount: 0, kalanPdf: 0, hesapPasif: true, mesaj, kayit: { id: 'R000001-abc123', no: 1, hash: 'b'.repeat(64), kopya: true } }) })
  await testKullanicisi(page, { kalanPdf: 1, pdfSiniri: 1, pdfCount: 0, bitis: null, kalanGun: null })
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  await page.getByRole('button', { name: 'PDF / Yazdır' }).click()
  await expect(page.getByTestId('hesap-kapandi')).toContainText(mesaj)
  // İstemci dosyanın kopyasını ve kimliğini gönderdi (özet sunucuda hesaplanır)
  expect(govde).toMatchObject({ olay: 'pdf', caseId: expect.any(String), snapshot: expect.objectContaining({ id: expect.any(String) }) })
  // Sayfa açık kalır (sunucu artık 401 dönse de)
  await page.unroute('**/api/auth-me')
  await page.route('**/api/auth-me', (r) => json(r, { error: mesaj, kod: 'pdf-siniri' }, 401))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('heading', { name: /Rapor Önizleme/ })).toBeVisible()
  await page.locator('aside nav').getByRole('link', { name: /Sonuç/ }).first().click()
  await page.waitForURL(/\/giris$/)
  await expect(page.getByRole('status')).toContainText(`Oturum kapatıldı: ${mesaj}`)
})

test.describe('dar ekran (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  test('Hesabım yatay kaydırma olmadan açılır; çevrimdışı demo oturumunda rapor listesi yerine bilgi', async ({ page }) => {
    await page.goto('/giris')
    await page.getByLabel('Kullanıcı adı').fill('bilirkisi')
    await page.getByLabel('Parola').fill('seres123')
    await page.getByRole('button', { name: 'Giriş', exact: true }).click()
    await page.waitForURL(/\/dosya\/giris$/)
    await page.getByTestId('hesabim-baglanti').click()
    await page.waitForURL(/\/hesabim$/)
    await expect(page.getByTestId('rapor-hakki')).toContainText('Sınırsız')
    await expect(page.getByTestId('raporlar-hata')).toContainText('çevrimdışı')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
  test('rapor listesi tablosu kendi kutusunda kayar', async ({ page }) => {
    await testKullanicisi(page, { kalanPdf: 0, pdfSiniri: 3, pdfCount: 3, bitis: null, kalanGun: null })
    await page.goto('/hesabim')
    await expect(page.getByRole('table', { name: 'Ürettiğim raporlar' })).toBeVisible()
    await expect(page.getByTestId('hak-uyari')).toContainText('Rapor hakkınız doldu')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
})
