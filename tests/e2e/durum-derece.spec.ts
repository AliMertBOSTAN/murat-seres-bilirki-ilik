import { test, expect, type Page, type Locator } from '@playwright/test'

/**
 * 22.12.2026: sürücü, yolcu, yaya, araç ek ve 2.2 kartlarında durumu nedensellik derecesi belirler; bütün kartlarda durumu belirleyen
 * seçim başlık ve tanımdan hemen sonradır (geniş ekranda tanımın yanında, telefonda altında).
 */
async function login(page: Page, u = 'bilirkisi', p = 'seres123') {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill(u)
  await page.getByLabel('Parola').fill(p)
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}
const git = (page: Page, yol: string) => page.evaluate((y) => { history.pushState({}, '', y); dispatchEvent(new PopStateEvent('popstate')) }, yol)
const KARTLAR = [
  { ad: 'st02', yol: '/analiz/yol-elemanlari', kart: 'yol-elemanlari.yolun-tipi', tanim: 'st02-tanim' },
  { ad: 'surucu', yol: '/analiz/surucu/1', kart: 'surucu.boyu-kilosu-ten-rengi', tanim: 'v1-tanim' },
  { ad: 'arac-ek', yol: '/analiz/arac/1', kart: 'arac.arac-ici-kamera', tanim: 'v1-tanim' },
  { ad: '2-2-saat', yol: '/analiz/yol-elemanlari', kart: 'yol-cevre.saat-dakika', tanim: 'v1-tanim' },
  { ad: 'yolcu', yol: '/analiz/yolcu/1', kart: 'yolcu.yolcunun-emniyet-kemeri', tanim: 'v1-tanim' },
  { ad: 'yaya', yol: '/analiz/yaya/1', kart: 'yaya.yayanin-boyu', tanim: 'v1-tanim' },
]
/** Kartın üstünü kaydırma alanının en üstüne getirir (geniş ekranda main, telefonda pencere kayar) */
async function uste(k: Locator) {
  await k.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
}
const kutu = async (l: Locator) => { const b = await l.boundingBox(); expect(b).toBeTruthy(); return b! }

for (const [w, h] of [[1400, 900], [390, 844]] as const) {
  test(`durumu belirleyen seçim tanımın ${w > 1000 ? 'yanında' : 'hemen altında'} ve kart başındayken ekranda (${w}×${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await login(page)
    for (const x of KARTLAR) {
      await git(page, x.yol)
      const k = page.locator(`[id="kart-${x.kart}-0"]`), secim = k.getByTestId('durum-secimi'), tanim = k.locator(`[data-rehber="${x.tanim}"]`)
      await expect(secim).toHaveCount(1); await expect(secim).toContainText('4. Nedensellik derecesi (durumu belirler)')
      await expect(secim).toHaveClass(/bg-amber-50/)
      await uste(k)
      const s = await kutu(secim), t = await kutu(tanim), b = await kutu(k.locator('header'))
      if (w > 1000) {
        expect(s.x, x.ad).toBeGreaterThanOrEqual(t.x + t.width) // yanında
        expect(s.y - (b.y + b.height), x.ad).toBeLessThan(40) // başlığın hemen altında
        expect(b.y, x.ad).toBeLessThan(200); expect(s.y + s.height, x.ad).toBeLessThanOrEqual(h)
      } else {
        const ara = s.y - (t.y + t.height)
        expect(ara, x.ad).toBeGreaterThanOrEqual(0); expect(ara, x.ad).toBeLessThanOrEqual(24) // araya bölüm girmez
        expect(s.width, x.ad).toBeGreaterThan(w * 0.7)
      }
      if (process.env.EKRAN) {
        await secim.getByRole('button', { name: 'Katkı sağlayıcı' }).click()
        await k.screenshot({ path: `${process.env.EKRAN}/${x.ad}-${w > 1000 ? 'genis' : 'telefon'}.png` })
        await secim.getByRole('button', { name: 'Katkı sağlayıcı' }).click()
        await uste(k); await page.screenshot({ path: `${process.env.EKRAN}/${x.ad}-${w > 1000 ? 'genis' : 'telefon'}-ekran.png` })
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w)
  })
}

test('durum dereceyi izler; İnceleme Durumu değiştirmez; yalnız İnceleme Durumu seçiliyse durum boştur ve kart bunu söyler', async ({ page }) => {
  await login(page)
  for (const x of KARTLAR) {
    await git(page, x.yol)
    const k = page.locator(`[id="kart-${x.kart}-0"]`), bas = k.locator('header'), derece = (ad: string) => k.getByTestId('durum-secimi').getByRole('button', { name: ad, exact: true })
    for (const [ad, durum] of [['Doğrudan etkili', 'ETKEN'], ['Ortam belirleyici', 'İNCELENMELİ'], ['Bağ yok', 'ETKEN DEĞİL']]) { await derece(ad).click(); await expect(bas.getByText(durum, { exact: true }), `${x.ad} ${ad}`).toBeVisible() }
    await derece('Bağ yok').click()
    await expect(bas).not.toContainText(/ETKEN|İNCELENMELİ/)
    if (x.ad === 'st02') continue
    await k.locator('[data-rehber="v1-inceleme"]').getByRole('button', { name: 'Yok', exact: true }).click()
    await expect(bas).not.toContainText(/ETKEN|İNCELENMELİ/)
    await expect(k.getByTestId('derece-bekliyor')).toContainText('İnceleme Durumu “Yok” seçili')
    // Sayfadaki uyarı boş kartlara götürür; derece seçilince uyarı kalkar
    const uyari = page.getByTestId('derece-bekleyen-uyari')
    await expect(uyari).toContainText('1 kartta'); await uyari.getByRole('button').click(); await expect(k).toBeVisible()
    await derece('Katkı sağlayıcı').click()
    await expect(uyari).toHaveCount(0); await expect(bas.getByText('İNCELENMELİ', { exact: true })).toBeVisible() // Boş filtresinde kart ekranda kalır
    await page.locator('[data-rehber="kart-filtresi"]').getByRole('button', { name: /^Hepsi/ }).click()
  }
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  const blok = page.locator('.belge .rapor-kart').filter({ hasText: 'Boyu-Kilosu' }).or(page.locator('.belge .rapor-kart').filter({ hasText: /BOYU-KİLOSU/i })).first()
  await expect(blok).toContainText('Nedensellik derecesi', { timeout: 20000 }); await expect(blok).toContainText('Katkı sağlayıcı'); await expect(blok).toContainText('İnceleme Durumu')
})

test('modül önerisi: uygulanınca derece uydurulmaz, kart ne yapılacağını söyler', async ({ page }) => {
  await login(page)
  await git(page, '/modul/emniyet-kemeri')
  await page.getByTestId('kemer-formu').getByLabel('Bilirkişi kanaati').selectOption('Kullanılmadı')
  await git(page, '/analiz/surucu/1')
  const k = page.locator('[id="kart-surucu.emniyet-kemeri-0"]')
  await expect(k.getByTestId('oneri-derece-notu')).toContainText('dereceyi siz seçin')
  await k.getByRole('button', { name: 'Uygula' }).click()
  await expect(k.getByTestId('oneri-derece-notu')).toContainText('Öneri karta yazıldı'); await expect(k.locator('header')).not.toContainText(/ETKEN|İNCELENMELİ/)
  await k.getByTestId('durum-secimi').getByRole('button', { name: 'Bağ yok' }).click()
  await expect(k.locator('header')).toContainText('ETKEN DEĞİL'); await expect(k.getByTestId('oneri-derece-notu')).toHaveCount(0)
})

test('yönetici: st02 kural tablosunda nedensellik dereceleri görünür', async ({ page }) => {
  await login(page, 'admin', 'seres')
  await git(page, '/ayarlar/kurallar')
  const t = page.locator('.kart').filter({ has: page.getByRole('heading', { name: /^st02/ }) })
  await expect(t).toContainText('girdi: nedensellik derecesi'); await expect(t).toContainText('Sürücü')
  for (const d of ['Doğrudan etkili', 'Bağ yok', 'Kritik / zorunlu bağ']) await expect(t.getByRole('cell', { name: d, exact: true })).toBeVisible()
  await expect(t.getByRole('cell', { name: 'Yetersiz', exact: true })).toHaveCount(0)
})
