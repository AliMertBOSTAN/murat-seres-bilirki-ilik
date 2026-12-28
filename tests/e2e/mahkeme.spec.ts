import { test, expect, type Page, type Route } from '@playwright/test'

/** Hakim / hakime ekranı ve bilirkişiye görünen sunuş durumu. /api uçları taklit edilir (biçim: netlify/functions/_mahkemeCore.ts). */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const MAHKEME = 'ANKARA 1 AĞIR CEZA MAHKEMESİ'
const RAPOR = { id: 'R000007-3f9a1c', no: 7, tarih: '2026-12-20T09:00:00.000Z' }
const satir = (ek: object = {}) => ({ sahip: 'ayse', caseId: 'k1', baslik: 'Kızılay kazası', dosyaNo: '2026/12', sunulma: '2026-12-21T09:00:00.000Z', asama: 'mahkemede', ekRapor: null, rapor: RAPOR, ...ek })
const KAYIT = { ...RAPOR, olay: 'pdf', caseId: 'k1', dosyaAdi: 'Kızılay kazası', dosyaNo: '2026/12', mahkeme: MAHKEME, hash: 'a'.repeat(64), boyut: 10, kopya: true }
const KOPYA = {
  id: 'k1', title: 'Kızılay kazası', createdAt: '2026-12-01T00:00:00.000Z', contentVersion: '1.0.0', settingsVersionHash: '',
  dosya: { firma: 'SERESLER BİLİRKİŞİLİK', raporTuru: 'BİLİRKİŞİ RAPORUDUR', dosyaTuru: 'ceza', dosyaNo: '2026/12', mahkemeIli: 'Ankara', mahkemeNo: 1, mahkemeAdi: 'AĞIR CEZA MAHKEMESİ' },
  ekler: [{ id: 'foto1', name: 'yol.png', type: 'image/png', size: 68 }],
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

async function giris(page: Page, username: string, rol: string, yol: RegExp) {
  const kim = { username, role: 'kullanici', test: true, rol, kalanPdf: null, pdfSiniri: null, ...(rol === 'hakim' ? { mahkeme: MAHKEME } : {}) }
  await page.route('**/api/auth-login', (r) => json(r, { token: 'test.token', ...kim }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, ...kim, pdfCount: 0, bitis: null, kalanGun: null }))
  await page.goto('/giris'); await page.getByLabel('Kullanıcı adı').fill(username); await page.getByLabel('Parola').fill('gizli123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(yol)
}
const tasmaz = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
const ekran = async (page: Page, ad: string) => { if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/mahkeme-${ad}.png` }) }

test('hakim: yalnız mahkeme dosyaları; ek rapor ister, raporu ve eklerini açar, suret alır', async ({ page }) => {
  const yasak: string[] = []; let govde: unknown = null, suret = 0
  await page.route(/\/api\/(cases|case-files|atama|raporlar|ortak-liste|istatistik|usage)/, (r) => { yasak.push(r.request().url()); return json(r, { error: 'Yetkisiz' }, 401) })
  await page.route('**/api/mahkeme*', (r) => {
    const q = new URL(r.request().url()).searchParams
    if (q.get('islem') === 'ek-rapor') { govde = r.request().postDataJSON(); return json(r, { ok: true, dosya: satir({ asama: 'ek-rapor', ekRapor: { tarih: '2026-12-28T09:00:00.000Z', gerekce: 'Takograf kaydı da incelensin.' } }) }) }
    if (q.get('islem') === 'suret') { suret++; return json(r, { ok: true, kayit: KAYIT, suret: { sira: 1, tarih: '2026-12-28T09:00:00.000Z' } }) }
    if (q.get('ek')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG })
    if (q.get('caseId')) return json(r, { dosya: satir(), kayit: KAYIT, case: KOPYA })
    return json(r, { mahkeme: MAHKEME, dosyalar: [satir(), satir({ caseId: 'k2', baslik: 'Ulus kazası', dosyaNo: '2026/40', rapor: null })] })
  })
  await page.addInitScript(() => { (window as unknown as { baski: number }).baski = 0; window.print = () => { (window as unknown as { baski: number }).baski++ } })
  await giris(page, 'ankara1', 'hakim', /\/mahkeme$/)
  await expect(page.getByTestId('oturum')).toContainText('Hakim / Hakime'); await expect(page.getByText(MAHKEME)).toBeVisible()
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText(['Mahkeme Dosyaları', 'Hesabım']); await expect(page.getByTestId('dosya-durumu')).toHaveCount(0)
  await page.getByText('Bu sayfa nasıl kullanılır?').click(); await expect(page.getByTestId('hakim-rehberi').getByRole('listitem')).toHaveCount(4); await ekran(page, 'rehber'); await page.getByText('Bu sayfa nasıl kullanılır?').click()
  const k1 = page.locator('[data-dosya=k1]'), k2 = page.locator('[data-dosya=k2]')
  await expect(k2).toContainText('henüz sisteme ulaşmadı'); await expect(k2.getByRole('button')).toHaveCount(0); await ekran(page, 'liste')
  await page.getByLabel('Dosya ara').fill('2026/40'); await expect(k1).toHaveCount(0); await page.getByLabel('Dosya ara').fill('')
  await k1.getByRole('button', { name: 'Ek rapor iste' }).click(); const gonder = k1.getByRole('button', { name: 'Bilirkişiye gönder' }); await expect(gonder).toBeDisabled()
  await k1.getByLabel('Ek raporda incelenmesini istedikleriniz').fill('Takograf kaydı da incelensin.'); await page.setViewportSize({ width: 320, height: 740 }); expect(await tasmaz(page)).toBe(true); await ekran(page, 'form-telefon'); await gonder.click()
  await expect(k1).toContainText('Ek rapor bekleniyor'); await expect(k1).toContainText('Takograf kaydı da incelensin.'); await expect(k1.getByRole('button', { name: 'Ek rapor iste' })).toHaveCount(0)
  expect(govde).toEqual({ sahip: 'ayse', caseId: 'k1', gerekce: 'Takograf kaydı da incelensin.' })
  // Rapor: salt okunur, ekleri iner, suret izinle basılır
  await k1.getByRole('link', { name: 'Raporu aç' }).click(); await expect(page.getByRole('heading', { name: 'Dosya no 2026/12' })).toBeVisible(); expect(await tasmaz(page)).toBe(true); await ekran(page, 'rapor-telefon')
  await page.setViewportSize({ width: 1280, height: 900 }); await expect(page.getByTestId('suret-isaret').first()).toContainText('SURET'); await expect(page.getByRole('button', { name: /DOCX|UYAP/ })).toHaveCount(0); await ekran(page, 'rapor')
  await page.getByText('Raporun ekleri (1)').click(); const inen = page.waitForEvent('download'); await page.getByRole('button', { name: 'yol.png dosyasını indir' }).click(); expect((await inen).suggestedFilename()).toBe('yol.png')
  await page.getByRole('button', { name: 'Yazdır / PDF indir' }).click(); await expect.poll(() => page.evaluate(() => (window as unknown as { baski: number }).baski)).toBe(1); expect(suret).toBe(1)
  // Öteki sayfalar kapalı, Hesabım'da rapor hakkı yok
  for (const yol of ['/dosya/giris', '/rapor/onizleme', '/ayarlar', '/istatistik']) { await page.goto(yol); await page.waitForURL(/\/mahkeme$/) }
  await page.getByRole('link', { name: 'Hesabım' }).click(); await expect(page.getByTestId('hesap-mahkeme')).toHaveText(MAHKEME); await expect(page.getByTestId('rapor-hakki')).toHaveCount(0)
  expect(yasak).toEqual([])
})

test('bilirkişi: sunulan raporu hakimin görüp görmediğini ve ek rapor isteğini dosya durumunda görür', async ({ page }) => {
  let durum: object = { sunuldu: true, mahkeme: MAHKEME, rapor: null, eksik: 'rapor', surec: null }, sonPut: { surec?: { gecmis: { asama: string }[] } } | null = null
  await page.route('**/api/raporlar*', (r) => json(r, { raporlar: [], toplam: 0 }))
  await page.route('**/api/cases*', (r) => {
    if (r.request().method() === 'PUT') { const c = (r.request().postDataJSON() as { case: { id: string; surec?: { gecmis: { asama: string }[] } } }).case; sonPut = c; return json(r, { ok: true, id: c.id, updatedAt: new Date().toISOString(), size: 1 }) }
    return json(r, { cases: [{ id: 'baska', title: 'Ulus kazası', updatedAt: '2026-12-28T10:00:00.000Z', size: 1, ekRapor: '2026-12-28T10:00:00.000Z' }], serverTime: '', copSuresiGun: 30 })
  })
  await page.route('**/api/mahkeme*', (r) => json(r, durum))
  await giris(page, 'ayse', 'bilirkisi', /\/dosya\/giris$/)
  await expect(page.getByTestId('ek-rapor-rozeti')).toBeVisible()
  const d = page.getByTestId('dosya-durumu'), dugme = d.getByRole('button', { name: /^Dosya durumu/ })
  await dugme.click(); await expect(d.getByTestId('hakim-goruyor')).toHaveCount(0)
  await d.getByRole('button', { name: 'Mahkemede aşamasına al' }).click(); await expect(d.getByTestId('hakim-goruyor')).toContainText('rapor çıktısı yok')
  await page.keyboard.press('Escape')
  // Hakim ek rapor istedi: sunucudaki istek açık dosyaya işlenir ve kaydedilir
  durum = { sunuldu: true, mahkeme: MAHKEME, rapor: { no: 7, tarih: RAPOR.tarih }, eksik: null, surec: { gecmis: [{ asama: 'ek-rapor', tarih: new Date(Date.now() + 60_000).toISOString(), kim: 'ankara1', not: 'Takograf kaydı da incelensin.' }] } }
  await dugme.click(); await expect(d.getByTestId('ek-rapor-istegi')).toContainText('Takograf kaydı da incelensin.'); await expect(dugme).toContainText('Ek rapor bekleniyor'); await expect(d.getByTestId('hakim-goruyor')).toContainText('R-0007'); await ekran(page, 'bilirkisi')
  await expect.poll(() => sonPut?.surec?.gecmis.map((k) => k.asama).join(), { timeout: 10_000 }).toBe('mahkemede,ek-rapor')
  await page.setViewportSize({ width: 320, height: 740 }); await expect(d.getByRole('dialog')).toBeInViewport({ ratio: 1 }); expect(await tasmaz(page)).toBe(true)
})

test('yönetici: hakim hesabı mahkeme seçilmeden eklenemez', async ({ page }) => {
  let eklenen: Record<string, unknown> | null = null
  await page.route('**/api/auth-login', (r) => json(r, { token: 'yonetici.token', role: 'admin', username: 'admin' }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, username: 'admin', role: 'admin', rol: 'bilirkisi' }))
  await page.route('**/api/auth-admin', (r) => json(r, { token: 'yonetici.token', expiresIn: 7200 }))
  await page.route('**/api/atama*', (r) => json(r, { kayitlar: [], atadiklarim: [], gelenler: [] }))
  await page.route('**/api/users*', (r) => {
    if (r.request().method() === 'POST') eklenen = r.request().postDataJSON() as Record<string, unknown>
    return json(r, { users: eklenen ? [{ username: eklenen.username, rol: 'kullanici', yerlesik: false, yetki: 'hakim', mahkeme: eklenen.mahkeme, pdfCount: 0, girisler: [], cihazSayisi: 0 }] : [], silinenler: [] })
  })
  await page.goto('/giris'); await page.getByLabel('Kullanıcı adı').fill('admin'); await page.getByLabel('Parola').fill('seres'); await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/)
  await page.goto('/ayarlar/kullanicilar')
  const parola = page.getByLabel(/yönetici parolası/i); if (await parola.isVisible().catch(() => false)) { await parola.fill('seres'); await page.keyboard.press('Enter') }
  await page.getByLabel('Yeni kullanıcı adı').fill('ankara1'); await page.getByLabel('Yeni kullanıcı parolası').fill('gizli123')
  const ekle = page.getByRole('button', { name: 'Ekle', exact: true }); await expect(ekle).toBeEnabled()
  await page.getByLabel('Yeni rol', { exact: true }).selectOption('hakim'); await expect(ekle).toBeDisabled(); await expect(page.getByLabel('Yeni PDF sınırı')).toHaveCount(0)
  await page.getByLabel('Yeni mahkemenin ili').fill('Ankara'); await page.keyboard.press('Enter')
  await page.getByLabel('Yeni mahkeme no').fill('1'); await page.getByLabel('Yeni mahkeme', { exact: true }).selectOption({ index: 1 })
  await ekran(page, 'yonetici'); await ekle.click()
  await expect(page.locator('[data-kullanici=ankara1]')).toContainText('hakim / hakime'); await expect(page.locator('[data-kullanici=ankara1]')).toContainText('ANKARA 1')
  expect(eklenen).toMatchObject({ rol: 'hakim', mahkeme: { il: 'Ankara', no: 1 } })
})
