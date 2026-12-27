import { test, expect, type Page, type Route } from '@playwright/test'

/**
 * Telefon görünümü (390×844 iPhone, 360×800 Android): yatay kaydırma yok, menü (hamburger çekmece) ile sayfalara gidilir,
 * form alanları iOS yakınlaştırmasını önleyen 16 px yazıda, fotoğraf yüklemede kamera düğmesi var.
 * `vite preview` sunucu işlevi içermez: /api uçları page.route ile taklit edilir (veri-girisi.spec.ts ile aynı kalıp).
 */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const SUNUCU_ZAMANI = '2026-11-30T10:00:00.000Z'

async function oturumAc(page: Page, kullanici: { username: string; rol: string; kalanPdf?: number }) {
  await page.route('**/api/auth-login', (r) => json(r, { token: 'test.token', role: 'kullanici', username: kullanici.username, test: true, rol: kullanici.rol, kalanPdf: kullanici.kalanPdf ?? null, pdfSiniri: kullanici.kalanPdf != null ? 10 : null }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, username: kullanici.username, role: 'kullanici', test: true, rol: kullanici.rol, kalanPdf: kullanici.kalanPdf ?? null, pdfSiniri: kullanici.kalanPdf != null ? 10 : null, pdfCount: 0, bitis: '2026-12-10', kalanGun: 3 }))
  await page.route('**/api/raporlar*', (r) => json(r, { raporlar: [], toplam: 0 }))
  await page.route('**/api/case-files*', (r) => json(r, { ok: true, size: 1 }))
  await page.route('**/api/cases*', async (r) => {
    const req = r.request()
    if (req.method() === 'PUT') { const b = req.postDataJSON() as { case: { id: string } }; return json(r, { ok: true, id: b.case.id, updatedAt: SUNUCU_ZAMANI, size: 100 }) }
    if (new URL(req.url()).searchParams.get('id')) return json(r, { error: 'Dosya bulunamadı' }, 404)
    return json(r, { cases: [], serverTime: SUNUCU_ZAMANI, copSuresiGun: 30 })
  })
  await page.route('**/api/atama*', async (r) => {
    const islem = new URL(r.request().url()).searchParams.get('islem')
    if (islem === 'bilirkisiler') return json(r, { bilirkisiler: [{ username: 'ayse', ad: 'ayse' }] })
    return json(r, { atadiklarim: [{ caseId: 'c1', title: 'Ankara kazası 2026/12', atanan: 'ayse', atanmaTarihi: SUNUCU_ZAMANI, durum: 'atandi', not: 'Fotoğraflar eksiksiz' }], gelenler: [] })
  })
  await page.goto('/giris')
  await yatayKaydirmaYok(page)
  await page.getByLabel('Kullanıcı adı').fill(kullanici.username)
  await page.getByLabel('Parola').fill('gizli123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}

async function yatayKaydirmaYok(page: Page) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  expect(sw, `yatay kaydırma: scrollWidth ${sw} > innerWidth ${iw} (${page.url()})`).toBeLessThanOrEqual(iw)
}

/** Hamburger menüyü açıp bağlantıya dokunur; çekmece kapanır ve sayfa yatay kaymaz. */
async function menudenGit(page: Page, baglanti: RegExp, yol: RegExp) {
  const menuDugmesi = page.getByRole('button', { name: 'Menü' })
  await expect(menuDugmesi).toBeVisible()
  await menuDugmesi.click()
  await expect(menuDugmesi).toHaveAttribute('aria-expanded', 'true')
  const link = page.locator('aside nav').getByRole('link', { name: baglanti })
  // Uzun menü (bilirkişi) çekmecenin içinde kayar
  await link.scrollIntoViewIfNeeded()
  await expect(link).toBeInViewport()
  // Menü bağlantıları dokunmaya uygun yükseklikte
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await link.click()
  await page.waitForURL(yol)
  await expect(menuDugmesi).toHaveAttribute('aria-expanded', 'false')
  await expect(link).not.toBeInViewport()
  await yatayKaydirmaYok(page)
}

for (const boyut of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
  test.describe(`telefon ${boyut.width}×${boyut.height}`, () => {
    test.use({ viewport: boyut, hasTouch: true, isMobile: true })

    test('veri girişi: menüden tüm sayfalara gidilir, hiçbir sayfa yatay kaymaz', async ({ page }) => {
      await oturumAc(page, { username: 'veri1', rol: 'veri-girisi' })
      await yatayKaydirmaYok(page)
      // Menü düğmesi en az 44×44 px
      const kutu = (await page.getByRole('button', { name: 'Menü' }).boundingBox())!
      expect(kutu.width).toBeGreaterThanOrEqual(44)
      expect(kutu.height).toBeGreaterThanOrEqual(44)
      await menudenGit(page, /^Veri Girişi/, /\/dosya\/veri$/)
      // Sekmeler tek satırda kayar; her sekmede sayfa yatay kaymaz
      for (const sekme of [/^Kaza Yer/, /^Sürücüler/, /^Araçlar/]) {
        await page.getByRole('tab', { name: sekme }).click()
        await expect(page.getByRole('tab', { name: sekme })).toHaveAttribute('aria-selected', 'true')
        await yatayKaydirmaYok(page)
      }
      // iOS yakınlaştırması olmasın: görünen metin alanları en az 16 px
      const kucukYazi = await page.evaluate(() => [...document.querySelectorAll('main input:not([type=checkbox]):not([type=radio]), main select, main textarea')]
        .filter((el) => el.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(el).fontSize) < 16).length)
      expect(kucukYazi).toBe(0)
      await menudenGit(page, /^Fotoğraflar ve Ekler/, /\/dosya\/ekler$/)
      await menudenGit(page, /^Bilirkişiye Ata/, /\/atama$/)
      // Atadığım dosyalar tablosu telefonda kart listesi: başlık satırı gizli, içerik görünür
      const tablo = page.getByRole('table', { name: 'Atadığım dosyalar' })
      await expect(tablo).toContainText('Ankara kazası 2026/12')
      await expect(tablo.locator('thead')).toBeHidden()
      await menudenGit(page, /^Giriş ve Kapak/, /\/dosya\/giris$/)
      await page.getByTestId('hesabim-baglanti').click()
      await page.waitForURL(/\/hesabim$/)
      await yatayKaydirmaYok(page)
    })

    test('menü: açık sayfanın bağlantısına dokununca ve ✕ ile çekmece kapanır', async ({ page }) => {
      await oturumAc(page, { username: 'veri1', rol: 'veri-girisi' })
      const menuDugmesi = page.getByRole('button', { name: 'Menü' })
      await menuDugmesi.click()
      await page.locator('aside nav').getByRole('link', { name: /^Giriş ve Kapak/ }).click()
      await expect(menuDugmesi).toHaveAttribute('aria-expanded', 'false')
      await menuDugmesi.click()
      await page.getByRole('button', { name: 'Gezinmeyi kapat' }).click()
      await expect(menuDugmesi).toHaveAttribute('aria-expanded', 'false')
      await expect(page.locator('aside nav').getByRole('link', { name: /^Veri Girişi/ })).not.toBeInViewport()
    })

    test('fotoğraf yükleme: "Kamerayla çek" kamerayı açar, galeri ve dosya seçimi ayrı düğmelerde kalır', async ({ page }) => {
      await oturumAc(page, { username: 'veri1', rol: 'veri-girisi' })
      await menudenGit(page, /^Fotoğraflar ve Ekler/, /\/dosya\/ekler$/)
      await expect(page.getByText('📷 Kamerayla çek')).toBeVisible()
      const oneri = page.getByTestId('foto-cekim'); await expect(oneri).toContainText('Fotoğraf çekerken'); await oneri.getByText('Neyi, hangi yönden çekmeli?').click(); await expect(oneri.getByText(/^Hasar:/)).toBeVisible()
      if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/foto-cekim.png` })
      await expect(page.getByText('🖼 Galeriden')).toBeVisible()
      await expect(page.getByText('+ Dosya', { exact: true })).toBeVisible()
      const kamera = page.getByLabel('Kamerayla fotoğraf çek')
      await expect(kamera).toHaveAttribute('accept', 'image/*')
      await expect(kamera).toHaveAttribute('capture', 'environment')
      const galeri = page.getByLabel('Fotoğraf seç (galeri ya da kamera)')
      await expect(galeri).toHaveAttribute('accept', 'image/*')
      expect(await galeri.getAttribute('capture')).toBeNull()
      // Kamera girişinden gelen fotoğraf listeye eklenir
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
      await kamera.setInputFiles({ name: 'olay-yeri.png', mimeType: 'image/png', buffer: png })
      await expect(page.getByTestId('ek-oge')).toHaveCount(1)
      await yatayKaydirmaYok(page)
    })

    test('bilirkişi: etken kartları ve Sonuç sayfası yatay kaymaz', async ({ page }) => {
      await oturumAc(page, { username: 'ayse', rol: 'bilirkisi' })
      await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
      await menudenGit(page, /^2\. Yol ve Çevre Elemanları/, /\/analiz\/yol-elemanlari/)
      await expect(page.locator('article').first()).toBeVisible()
      await menudenGit(page, /^Sonuç Özeti/, /\/sonuc$/)
      await menudenGit(page, /^Rapor Önizleme/, /\/rapor\/onizleme$/)
    })

    test('bilirkişi: üst çubuk tek satır; kart, rapor önizleme ve bağ haritasındaki küçük düğmeler 44 px', async ({ page }) => {
      await oturumAc(page, { username: 'ayse', rol: 'bilirkisi', kalanPdf: 7 })
      await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
      const ust = page.locator('header').first()
      // Menü (44 px) + dikey boşluk: iki satıra sararsa ~90 px olur
      expect((await ust.boundingBox())!.height).toBeLessThan(64)
      await expect(page.getByTestId('kalan-pdf')).toBeVisible()
      const cikis = page.getByTestId('oturum').getByRole('button', { name: 'Çıkış', exact: true })
      expect((await cikis.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      const enAz44 = async (loc: ReturnType<Page['locator']>) => { await loc.scrollIntoViewIfNeeded(); expect((await loc.boundingBox())!.height).toBeGreaterThanOrEqual(44) }
      await menudenGit(page, /^2\. Yol ve Çevre Elemanları/, /\/analiz\/yol-elemanlari/)
      await enAz44(page.locator('article').first().getByRole('button', { name: /^1\. Tanım/ }))
      await menudenGit(page, /^Rapor Önizleme/, /\/rapor\/onizleme$/)
      const yalniz = page.getByRole('button', { name: 'yalnız', exact: true }).first()
      if (await yalniz.count()) await enAz44(yalniz)
      const eksik = page.getByRole('button', { name: 'Eksikleri gör' })
      if (await eksik.count()) await enAz44(eksik)
      await menudenGit(page, /^Bağ Haritası/, /\/bag-haritasi|harita/)
      const zoom = page.locator('.react-flow__controls-button').first()
      await expect(zoom).toBeVisible()
      const k = (await zoom.boundingBox())!
      expect(k.width).toBeGreaterThanOrEqual(44); expect(k.height).toBeGreaterThanOrEqual(44)
      await yatayKaydirmaYok(page)
    })
  })
}
