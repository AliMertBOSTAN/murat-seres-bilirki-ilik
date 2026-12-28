import { test, expect, type Page, type Route } from '@playwright/test'

/** Vatandaş sorgu sayfası, bilirkişinin Taraf sorgusu bölümü ve yönetici ayarı. /api uçları taklit edilir (biçim: netlify/functions/_sorguCore.ts). */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const KOD = 'ABCDEFGHJKLMNPQR', YAZILI = 'ABCD-EFGH-JKLM-NPQR', PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const yanit = (ek: object = {}) => ({
  kisi: { ad: 'Ayşe Yılmaz', etiket: '1. sürücü' }, kaza: { tarih: '2026-12-01', il: 'Ankara', ilce: 'Çankaya' }, asama: { ad: 'Bilirkişi incelemesinde', tarih: '2026-12-20T09:00:00.000Z' },
  oranlar: null, raporHazir: false, eklemeAcik: true, gonderiler: [], kalan: { not: 10, dosya: 10 }, ...ek,
})
const HAZIR = yanit({ asama: { ad: 'Rapor hazır', tarih: '2026-12-22T09:00:00.000Z' }, raporHazir: true, eklemeAcik: false, oranlar: { tarih: '2026-12-22T09:00:00.000Z', taraflar: [{ etiket: '1. sürücü', oran: 25, siz: true }, { etiket: '2. sürücü', oran: 60, siz: false }, { etiket: 'kurum', oran: 15, siz: false }] } })
const tasmaz = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
const ekran = async (page: Page, ad: string) => { if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/sorgu-${ad}.png`, fullPage: true }) }

test('vatandaş: hizmet kapalıyken sayfa kapalı, giriş ekranında bağlantı yok', async ({ page }) => {
  await page.route('**/api/sorgu*', (r) => json(r, { acik: false, aydinlatma: '' }))
  await page.goto('/giris'); await expect(page.getByRole('button', { name: 'Giriş', exact: true })).toBeVisible(); await expect(page.getByRole('link', { name: /Sorgu kodunuz/ })).toHaveCount(0)
  await page.goto('/sorgu'); await expect(page.getByTestId('sorgu-kapali')).toBeVisible(); await expect(page.getByLabel('Sorgu kodu')).toHaveCount(0)
})

test('vatandaş: kodla sorgular, açıklama ve fotoğraf gönderir; rapor hazırken oranları görür', async ({ page }) => {
  let hazir = false; const gonderiler: object[] = [], basliklar: (string | undefined)[] = [], adresler: string[] = []
  await page.route('**/api/sorgu*', (r) => {
    const q = new URL(r.request().url()).searchParams, kod = r.request().headers()['x-sorgu-kodu']; adresler.push(r.request().url())
    if (!kod) return json(r, { acik: true, aydinlatma: 'Örnek aydınlatma metni.' })
    basliklar.push(kod)
    if (kod !== KOD) return json(r, { error: 'Bu kodla kayıt bulunamadı.', kod: 'yok' }, 404)
    if (q.get('islem') === 'not') gonderiler.push({ tarih: '2026-12-28T09:00:00.000Z', tur: 'not', metin: r.request().postDataJSON().metin })
    if (q.get('islem') === 'dosya') gonderiler.push({ tarih: '2026-12-28T09:00:00.000Z', tur: 'dosya', ad: q.get('ad') })
    return json(r, hazir ? HAZIR : yanit({ gonderiler }))
  })
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/giris'); await page.getByRole('link', { name: /Sorgu kodunuz/ }).click(); const kutu = page.getByLabel('Sorgu kodu'), sor = page.getByRole('button', { name: 'Sorgula' })
  await kutu.fill('abc'); await sor.click(); await expect(page.getByRole('alert')).toContainText('16 harf ve rakam')
  await kutu.fill('ABCDEFGHJKLMNPQ2'); await sor.click(); await expect(page.getByRole('alert')).toContainText('kayıt bulunamadı'); await ekran(page, 'giris')
  await kutu.fill('abcdefghjklmnpqr'); await expect(kutu).toHaveValue(YAZILI); await sor.click()
  const sonuc = page.getByTestId('sorgu-sonucu'), ekle = page.getByTestId('sorgu-ekleme')
  await expect(sonuc).toContainText('Ayşe Yılmaz'); await expect(sonuc).toContainText('Bilirkişi incelemesinde'); await expect(sonuc).toContainText('raporu tamamlayınca görünür')
  const gonder = ekle.getByRole('button', { name: 'Açıklamayı gönder' }), dosya = ekle.locator('input[type=file]')
  await ekle.getByLabel(/^Açıklama/).fill('Işık yeşildi.'); await expect(gonder).toBeDisabled(); await expect(dosya).toBeDisabled()
  await ekle.getByRole('checkbox').check(); await gonder.click(); await expect(ekle).toContainText('Açıklamanız bilirkişiye iletildi.')
  await dosya.setInputFiles({ name: 'yol.png', mimeType: 'image/png', buffer: PNG }); await expect(ekle).toContainText('1 dosya bilirkişiye iletildi.'); await expect(ekle.getByRole('listitem')).toHaveText([/Işık yeşildi\./, /yol\.png/])
  expect(await tasmaz(page)).toBe(true); await ekran(page, 'ekleme')
  // Bağlantıyla gelen kod kendiliğinden sorulur, adreste kalmaz
  hazir = true; await page.goto('/giris'); await page.goto(`/sorgu#${YAZILI}`); await expect(sonuc.getByRole('listitem')).toHaveText([/1\. sürücü \(siz\)\s*%25/, /2\. sürücü\s*%60/, /kurum\s*%15/])
  expect(page.url()).toMatch(/\/sorgu$/); await expect(sonuc).toContainText('Kesin kararı mahkeme verir'); await expect(ekle).toContainText('ekleme kapandı'); expect(await tasmaz(page)).toBe(true); await ekran(page, 'oranlar')
  expect(basliklar).toContain(KOD); expect(adresler.join()).not.toContain('ABCD')
})

async function giris(page: Page, username: string, role = 'kullanici') {
  const kim = { username, role, test: role !== 'admin', rol: 'bilirkisi', kalanPdf: null, pdfSiniri: null }
  await page.route('**/api/auth-login', (r) => json(r, { token: 'test.token', ...kim })); await page.route('**/api/auth-me', (r) => json(r, { ok: true, ...kim, pdfCount: 0, bitis: null, kalanGun: null }))
  await page.goto('/giris'); await page.getByLabel('Kullanıcı adı').fill(username); await page.getByLabel('Parola').fill('gizli123'); await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/dosya\/giris/)
}

test('bilirkişi: kod verir, taraftan geleni dosyaya alır; hizmet kapalıysa bölüm görünmez', async ({ page }) => {
  let acik = true; const kararlar: unknown[] = []
  const g = [{ id: 't1-aaaa', taraf: 'surucu-0', etiket: '1. sürücü', tarih: '2026-12-28T09:00:00.000Z', tur: 'not', durum: 'bekliyor', metin: 'Işık yeşildi.' }, { id: 't2-bbbb', taraf: 'surucu-0', etiket: '1. sürücü', tarih: '2026-12-28T09:01:00.000Z', tur: 'dosya', durum: 'bekliyor', ad: 'yol.png', type: 'image/png', size: 68 }]
  let kod: object | null = null
  const durum = () => ({ acik, kisiler: [{ key: 'surucu-0', ad: 'Ayşe Yılmaz', etiket: '1. sürücü', kod }, { key: 'surucu-1', ad: '', etiket: '2. sürücü', kod: null }], gonderiler: acik ? g : [] })
  await page.route('**/api/case-files*', (r) => (r.request().method() === 'GET' ? r.fulfill({ status: 200, contentType: 'image/png', body: PNG }) : json(r, { ok: true })))
  await page.route('**/api/sorgu*', (r) => {
    const islem = new URL(r.request().url()).searchParams.get('islem')
    if (!islem) return json(r, { acik, aydinlatma: 'x' })
    if (islem === 'bekleyen') return json(r, {})
    if (islem === 'kod-ver') { kod = { tarih: '2026-12-28T09:00:00.000Z', degisti: false }; return json(r, { ...durum(), kod: KOD }) }
    if (islem === 'karar') { const b = r.request().postDataJSON(); kararlar.push([b.id, b.karar]); g.find((x) => x.id === b.id)!.durum = b.karar }
    return json(r, durum())
  })
  await giris(page, 'ayse'); await page.goto('/dosya/ekler'); const kutu = page.getByTestId('taraf-sorgu')
  await expect(kutu.locator('[data-kisi=surucu-1]').getByRole('button', { name: 'Kod ver' })).toBeDisabled()
  await kutu.locator('[data-kisi=surucu-0]').getByRole('button', { name: 'Kod ver' }).click(); await expect(page.getByTestId('yeni-kod')).toContainText(YAZILI); await expect(kutu.getByRole('button', { name: 'Yeni kod' })).toBeVisible()
  await ekran(page, 'bilirkisi')
  for (const id of ['t1-aaaa', 't2-bbbb']) { await kutu.locator(`[data-gonderi=${id}]`).getByRole('button', { name: 'Dosyaya al' }).click(); await expect(kutu.locator(`[data-gonderi=${id}]`)).toContainText('Dosyaya alındı') }
  expect(kararlar).toEqual([['t1-aaaa', 'alindi'], ['t2-bbbb', 'alindi']])
  const ekler = page.getByTestId('ek-oge'); await expect(ekler).toHaveCount(2); await expect(ekler.first()).toContainText('Taraf beyanı - 1. sürücü.txt'); for (const i of [0, 1]) await expect(ekler.nth(i).getByRole('checkbox')).not.toBeChecked()
  await page.setViewportSize({ width: 320, height: 740 }); expect(await tasmaz(page)).toBe(true); await ekran(page, 'bilirkisi-telefon')
  acik = false; await page.reload(); await expect(page.getByRole('heading', { name: 'Fotoğraflar ve Ekler' })).toBeVisible(); await expect(kutu).toHaveCount(0)
})

test('yönetici: sayfa varsayılan kapalı; aydınlatma metni boşken açılmaz, yayın listesinde görünür', async ({ page }) => {
  await giris(page, 'admin', 'admin'); await page.goto('/ayarlar/genel'); const k = page.getByTestId('sorgu-ayari'), anahtar = k.getByRole('switch').or(k.getByRole('checkbox'))
  await expect(anahtar).not.toBeChecked(); await k.getByText('Sorgu sayfası açık').click(); await expect(k).toContainText('Aydınlatma metni boş olduğu için sayfa kapalı kalır.')
  await k.getByLabel(/Aydınlatma metni/).fill('Metin'); await expect(k).toContainText('yayınlayınca geçerli olur'); await k.scrollIntoViewIfNeeded(); await ekran(page, 'yonetici')
  await page.goto('/ayarlar/yayin'); await expect(page.getByText(/Vatandaş sorgu sayfası/).first()).toBeVisible()
  // Öğretici: hizmet açılınca Fotoğraflar ve Ekler turunda taraf sorgusu adımları çıkar ve yerleri ekranda bulunur
  await page.route('**/api/sorgu*', (r) => json(r, { acik: true, aydinlatma: 'x', kisiler: [{ key: 'surucu-0', ad: 'Ayşe Yılmaz', etiket: '1. sürücü', kod: null }], gonderiler: [] }))
  await page.goto('/dosya/ekler'); await expect(page.getByTestId('taraf-sorgu')).toBeVisible(); await page.getByTestId('sayfa-rehberi').click(); const tur = page.getByTestId('rehber-karti')
  for (const baslik of ['Taraf sorgusu: kod verme', 'Taraf sorgusu: kusur oranları', 'Taraftan gelenler']) {
    while (!(await tur.getByRole('heading', { name: baslik }).count())) { await expect(tur).not.toContainText('Sonraki bölüm'); const once = await tur.getAttribute('data-adim'); await tur.getByRole('button', { name: 'İleri', exact: true }).click(); await expect(tur).not.toHaveAttribute('data-adim', once!) }
    await expect(tur).toHaveAttribute('data-hedef', 'bulundu'); await ekran(page, `tur-${baslik.slice(-6)}`)
  }
})
