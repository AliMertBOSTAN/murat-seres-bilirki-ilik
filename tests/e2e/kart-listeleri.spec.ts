import { test, expect, type Page } from '@playwright/test'
import { handleOrtakListe } from '../../netlify/functions/_ortakListeCore'
import { handleLogin, handleUsers } from '../../netlify/functions/_usersCore'

/** Kartlardaki 7, 8 ve 9. bölümlerin ✎ ile düzenlenmesi; elle eklenenleri kimin gördüğü ve "Sisteme ekle". */
async function login(page: Page, u: string, p: string) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill(u); await page.getByLabel('Parola').fill(p)
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL((x) => !x.pathname.startsWith('/giris'))
}
const kart = (page: Page) => page.locator('main article[id^="kart-"]').first()
const duz = (page: Page) => page.getByTestId('kart-listeleri')
const ekran = async (page: Page, ad: string) => { if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/${ad}.png`, fullPage: true }) }

test('araç kartı: 7, 8 ve 9 numaralı; ✎ listeyi açar, tek tek ve toplu düzenleme karta yansır', async ({ page }) => {
  await login(page, 'admin', 'seres'); await page.goto('/dosya/giris'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  await page.goto('/analiz/grup/arac-st02/1'); const k = kart(page), adres = page.url()
  for (const b of ['7. İnceleme durumu', '8. Tedbir alma durumu', '9. Delil kodlaması']) await expect(k.getByText(b, { exact: true })).toHaveCount(1)
  const satir = (ad: string) => k.getByText(ad, { exact: true }).locator('xpath=..')
  await k.scrollIntoViewIfNeeded(); await ekran(page, 'kl-kart')
  await satir('7. İnceleme durumu').getByRole('link', { name: 'Seçenekleri düzenle' }).click()
  await expect(duz(page).getByRole('tab', { selected: true })).toContainText('7. İnceleme durumu')
  await duz(page).getByLabel('Yeni madde', { exact: true }).fill('Yetkili serviste incelendi'); await duz(page).getByRole('button', { name: '+ Ekle' }).click()
  await expect(duz(page).getByLabel(/madde: metin$/).last()).toHaveValue('Yetkili serviste incelendi'); await ekran(page, 'kl-inceleme')
  await duz(page).getByRole('tab', { name: /8\. Tedbir/ }).click(); await duz(page).getByRole('button', { name: /Toplu düzenle/ }).click()
  await duz(page).getByLabel('Toplu düzenleme').fill('TDB-1\tBakım yapılmalı\nLastik değişmeli'); await duz(page).getByRole('button', { name: /Tek tek/ }).click()
  await expect(duz(page).getByTestId('kart-liste-satirlari').getByRole('listitem')).toHaveCount(2)
  await duz(page).getByRole('tab', { name: /9\. Delil/ }).click()
  await expect(duz(page).getByRole('tab', { selected: true })).toContainText('9. Delil') // sekme değişmeden yazılan, eski formla birlikte silinir
  await duz(page).getByLabel('Yeni maddenin kodu').fill('D-900'); await duz(page).getByLabel('Yeni madde', { exact: true }).fill('Servis kaydı'); await duz(page).getByRole('button', { name: '+ Ekle' }).click()
  await duz(page).getByLabel('Yeni maddenin kodu').fill('d-900'); await duz(page).getByLabel('Yeni madde', { exact: true }).fill('Başka'); await expect(duz(page).getByRole('button', { name: '+ Ekle' })).toBeDisabled()
  await ekran(page, 'kl-delil')
  await page.goto(adres)
  await expect(k.getByRole('checkbox', { name: /Bakım yapılmalı/ })).toBeVisible(); await expect(k.getByRole('checkbox', { name: /Servis kaydı/ })).toBeVisible()
  await expect(k.locator('datalist option[value="Yetkili serviste incelendi"]')).toHaveCount(1)
  // Genel delil kodları: kart süzgeciyle açılır
  await satir('9. Delil kodlaması').getByRole('link').click(); await duz(page).getByRole('link', { name: /Genel kodları düzenle/ }).click(); await expect(page.getByTestId('delil-kart-suzgeci')).toBeVisible()
})
test('ek araç kartı (eski şablon): 7. bölümün listesi düzenlenir', async ({ page }) => {
  await login(page, 'admin', 'seres'); await page.goto('/dosya/giris'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  await page.goto('/analiz/arac/1'); const k = kart(page), adres = page.url()
  await expect(k.getByText('9. Delil kodlaması', { exact: true })).toBeVisible()
  await k.locator('[data-rehber="v1-inceleme"]').getByRole('link', { name: 'Seçenekleri düzenle' }).click()
  await expect(duz(page).getByTestId('kart-liste-satirlari').getByRole('listitem')).toHaveCount(8)
  await duz(page).getByLabel('Yeni madde', { exact: true }).fill('Kısmen yeterli'); await duz(page).getByRole('button', { name: '+ Ekle' }).click(); await page.goto(adres)
  await k.locator('[data-rehber="v1-inceleme"]').getByRole('button', { name: 'Kısmen yeterli' }).click(); await expect(k.getByRole('button', { name: 'Kısmen yeterli' })).toHaveAttribute('aria-pressed', 'true')
})
test('elle eklenen tedbir: ayar "Yalnız ekleyen"; yönetici sisteme ekler; bilirkişide kalem yok', async ({ page }) => {
  await login(page, 'admin', 'seres'); await page.goto('/dosya/giris'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  await page.goto('/ayarlar/listeler'); const ayar = page.getByTestId('elle-eklenenler-ayari')
  await ayar.getByRole('button', { name: 'Yalnız ekleyen' }).click(); await expect(ayar).toContainText('kendine özeldir')
  await page.goto('/analiz/grup/arac-st02/1'); const k = kart(page)
  await k.getByTestId('ortak-tedbir-ac').click(); const p = page.getByTestId('ortak-liste')
  await p.getByRole('textbox').fill('Yedek parça denetlenmeli'); await expect(p).toContainText('başka bilirkişiler görmez'); await ekran(page, 'kl-pencere'); await p.getByRole('button', { name: '+ Ekle' }).click()
  await page.goto('/ayarlar/listeler'); await ayar.getByRole('button', { name: /elle eklenenleri göster/ }).click()
  const satir = ayar.getByRole('listitem').filter({ hasText: 'Yedek parça denetlenmeli' }); await expect(satir).toContainText('özel')
  await satir.getByRole('button', { name: 'Sisteme ekle' }).click(); await expect(satir).toContainText('sistemde'); await ekran(page, 'kl-ayar')
  await page.evaluate(() => localStorage.removeItem('seres-auth')); await login(page, 'bilirkisi', 'seres123'); await page.goto('/analiz/grup/arac-st02/1')
  await expect(k.getByRole('checkbox', { name: /Yedek parça denetlenmeli/ })).toHaveCount(1); await expect(k.getByRole('link', { name: 'Seçenekleri düzenle' })).toHaveCount(0)
})
test('telefon (320 px): kart listesi düzenleyicisi taşmaz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 }); await login(page, 'admin', 'seres'); await page.goto('/ayarlar/listeler?liste=mahkeme')
  await page.getByLabel('Liste ara').fill('kart listeleri fren'); await page.getByTestId('liste-katalogu').getByRole('button').first().click()
  await duz(page).getByRole('tab', { name: /9\. Delil/ }).click(); await ekran(page, 'kl-telefon')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
test('sunucuyla: özel ayarda aynı bilgisayardaki ikinci kullanıcı birincinin kaydını görmez, yönetici görür', async ({ page }) => {
  const depo = () => { const m = new Map<string, unknown>(); return { get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: unknown) => void m.set(k, JSON.parse(JSON.stringify(v))) } }
  const kv = depo(), ukv = depo(), S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
  const istek = (body: unknown, t?: string) => new Request('http://x/api/x', { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(body) })
  const token = async (username: string, password: string) => ((await (await handleLogin(istek({ username, password }), ukv, S)).json()) as { token: string }).token
  const admin = await token('admin', S.admin)
  for (const username of ['ayse', 'veli']) await handleUsers(istek({ username, password: 'gizli123' }, admin), ukv, S)
  await kv.set('current', { settings: { elleEklenenler: 'ozel' } })
  await page.route('**/api/ortak-liste*', async (r) => {
    const q = r.request(), y = await handleOrtakListe(new Request(q.url(), { method: q.method(), headers: { authorization: q.headers().authorization ?? '', 'content-type': 'application/json' }, body: q.method() === 'GET' ? undefined : q.postData() }), kv, S, ukv)
    await r.fulfill({ status: y.status, contentType: 'application/json', body: await y.text() })
  })
  await page.goto('/giris')
  const gir = async (username: string, t: string, role: string, yol: string) => {
    await page.evaluate((user) => localStorage.setItem('seres-auth', JSON.stringify({ state: { user }, version: 0 })), { username, token: t, role, loginAt: new Date().toISOString(), rol: 'bilirkisi', kalanPdf: null })
    const y = page.waitForResponse(/ortak-liste/); await page.goto(yol); await y
  }
  const k = kart(page), KART = '/analiz/grup/arac-st02/1', ayse = await token('ayse', 'gizli123')
  await gir('ayse', ayse, 'user', KART)
  await k.getByTestId('ortak-tedbir-ac').click(); const p = page.getByTestId('ortak-liste')
  await p.getByRole('textbox').fill('Ayşenin tedbiri'); await expect(p).toContainText('başka bilirkişiler görmez')
  const gitti = page.waitForResponse((r) => r.url().includes('ortak-liste') && r.request().method() === 'POST'); await p.getByRole('button', { name: '+ Ekle' }).click(); await gitti
  await gir('veli', await token('veli', 'gizli123'), 'user', KART)
  await k.getByTestId('ortak-tedbir-ac').click(); await expect(p).toBeVisible(); await expect(p).not.toContainText('Ayşenin tedbiri')
  await gir('ayse', ayse, 'user', KART); await k.getByTestId('ortak-tedbir-ac').click(); await expect(p).toContainText('Ayşenin tedbiri')
  await gir('admin', admin, 'admin', '/ayarlar/listeler'); await page.getByRole('button', { name: /elle eklenenleri göster/ }).click()
  const satir = page.getByTestId('elle-eklenenler').getByRole('listitem').filter({ hasText: 'Ayşenin tedbiri' }); await expect(satir).toContainText('1 kişi · özel'); await expect(satir).not.toContainText('ayse')
  page.once('dialog', (d) => void d.accept()); await satir.getByRole('button', { name: /sil$/ }).click(); await expect(satir).toHaveCount(0)
})
