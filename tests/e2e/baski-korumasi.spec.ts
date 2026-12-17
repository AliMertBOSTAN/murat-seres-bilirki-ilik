import { test, expect, type Page, type Route } from '@playwright/test'

/**
 * Yazdırma koruması ve SURET (src/lib/baskiKorumasi.ts, src/index.css, RaporOnizlemePage).
 * - Test kullanıcısının Ctrl+P / tarayıcı yazdırması raporu basmaz, yalnız "düğmeyi kullanın" uyarısı basılır ve SAYILMAZ.
 * - "PDF / Yazdır": sunucu onayı → `cikti-onayli` window.print() anında var, rapor kayıt no damgası basılır; afterprint'te kalkar.
 * - Sunucu onayı alınamazsa (istek engellenirse) test kullanıcısı çıktı alamaz.
 * - Geçmiş rapor: her sayfada "SURET — R-0001 — tarih"; "Suret yazdır" suret izni alır (usage çağrılmaz), DOCX yok.
 * /api uçları page.route ile taklit edilir (biçimler: netlify/functions/_usersCore.ts, _raporlarCore.ts).
 */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const KAYIT = { id: 'R000001-abc123', no: 1, tarih: '2026-11-20T09:30:00.000Z', olay: 'pdf', caseId: 'gecmis-1', dosyaAdi: 'Geçmiş Kaza Dosyası', dosyaNo: '2026/77', mahkeme: '5. Asliye Ceza', hash: 'a'.repeat(64), boyut: 300, kopya: true }
const KOPYA = { id: 'gecmis-1', title: 'Geçmiş Kaza Dosyası', dosya: { dosyaNo: '2026/77', mahkemeNo: '5.', mahkemeAdi: 'Asliye Ceza', firma: 'DONMUŞ FİRMA ADI', raporTuru: 'Bilirkişi Raporu', il: 'Ankara' }, factorEntries: [] }

declare global { interface Window { __baskilar: { onayli: boolean; korumali: boolean; damga: string[]; suret: number; sayfa: number }[] } }

/** window.print yerine: basıldığı andaki durumu kaydeder (gerçek yazdırma penceresi açılmaz) */
async function baskiyiYakala(page: Page) {
  await page.addInitScript(() => {
    window.__baskilar = []
    window.print = () => {
      const b = document.body
      window.__baskilar.push({
        onayli: b.classList.contains('cikti-onayli'), korumali: b.classList.contains('cikti-korumali'),
        damga: [...document.querySelectorAll('[data-testid="rapor-damga"]')].map((e) => e.textContent ?? ''),
        suret: document.querySelectorAll('[data-testid="suret-isaret"]').length, sayfa: document.querySelectorAll('.a4').length,
      })
    }
  })
}

async function testKullanicisi(page: Page, usage: (r: Route) => unknown) {
  await page.route('**/api/auth-login', (r) => json(r, { token: 'test.token', role: 'kullanici', username: 'deneme', test: true, rol: 'bilirkisi', kalanPdf: 3, pdfSiniri: 5 }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, username: 'deneme', role: 'kullanici', test: true, rol: 'bilirkisi', kalanPdf: 3, pdfSiniri: 5, pdfCount: 2, bitis: null, kalanGun: null }))
  await page.route('**/api/raporlar**', (r) => {
    const q = new URL(r.request().url()).searchParams
    if (r.request().method() === 'POST') return q.get('islem') === 'suret' && q.get('id') === KAYIT.id ? json(r, { ok: true, kayit: { ...KAYIT, suretSayisi: 1 }, suret: { sira: 1, tarih: '2026-11-30T10:00:00.000Z' } }) : json(r, { error: 'yok' }, 404)
    if (q.get('id')) return q.get('id') === KAYIT.id ? json(r, { kayit: KAYIT, case: KOPYA }) : json(r, { error: 'Rapor kaydı bulunamadı' }, 404)
    return json(r, { raporlar: [KAYIT], toplam: 1 })
  })
  await page.route('**/api/usage', usage)
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('deneme')
  await page.getByLabel('Parola').fill('gizli123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}

const baskiDurumu = (page: Page) => page.evaluate(() => ({
  kokGorunur: getComputedStyle(document.getElementById('root')!).display !== 'none',
  uyari: getComputedStyle(document.body, '::before').content,
}))

test('test kullanıcısı: Ctrl+P raporu basmaz (yalnız uyarı) ve sayılmaz; düğme sunucu onayıyla basar, rapor no damgalanır', async ({ page }) => {
  await baskiyiYakala(page)
  let usageSayisi = 0
  await testKullanicisi(page, (r) => { usageSayisi++; return json(r, { ok: true, pdfCount: 3, docxCount: 0, kalanPdf: 2, kayit: { id: 'R000007-3f9a1c', no: 7, hash: 'c'.repeat(64), kopya: true } }) })
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  await expect(page.getByRole('heading', { name: /Rapor Önizleme/ })).toBeVisible()
  await expect(page.locator('body')).toHaveClass(/cikti-korumali/)

  // Tarayıcı yazdırması (Ctrl+P): baskı ortamında uygulama gizli, yalnız uyarı
  await page.emulateMedia({ media: 'print' })
  const ctrlP = await baskiDurumu(page)
  expect(ctrlP.kokGorunur).toBe(false)
  expect(ctrlP.uyari).toContain('PDF / Yazdır')
  await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint')) })
  await expect(page.getByTestId('rapor-engel')).toContainText('Tarayıcının yazdırma komutuyla rapor basılmaz')
  expect(usageSayisi).toBe(0)
  await page.emulateMedia({ media: 'screen' })

  // Metin seçimi kapalı (korumalı oturum)
  expect(await page.locator('.belge').first().evaluate((e) => getComputedStyle(e).userSelect)).toBe('none')

  // Düğme: onay sınıfı ve damga yalnız baskı anında
  await page.getByRole('button', { name: 'PDF / Yazdır' }).click()
  await expect.poll(() => page.evaluate(() => window.__baskilar.length)).toBe(1)
  const b = (await page.evaluate(() => window.__baskilar))[0]
  expect(usageSayisi).toBe(1)
  expect(b.onayli).toBe(true)
  expect(b.damga.length).toBe(b.sayfa)
  expect(b.damga[0]).toBe('Rapor kayıt no: R-0007 · R000007-3f9a1c · deneme · SHA-256 cccccccccccc')
  // Onaylı baskı ortamında rapor görünür
  await page.emulateMedia({ media: 'print' })
  expect((await baskiDurumu(page)).kokGorunur).toBe(true)
  // Baskıda yalnız A4 sayfaları: sayfa başlığı (başlık, düğmeler, "eksik alan" rozeti) basılmaz
  await expect(page.getByRole('heading', { name: /Rapor Önizleme/ })).toBeHidden()
  await expect(page.getByRole('button', { name: 'PDF / Yazdır' })).toBeHidden()
  await expect(page.getByText(/eksik alan|Tüm alanlar dolu/)).toBeHidden()
  await expect(page.locator('.a4').first()).toBeVisible()
  // afterprint → onay ve damga kalkar; bir sonraki Ctrl+P yine yalnız uyarı basar
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page.locator('body')).not.toHaveClass(/cikti-onayli/)
  await expect(page.getByTestId('rapor-damga')).toHaveCount(0)
  expect((await baskiDurumu(page)).kokGorunur).toBe(false)
})

test('sunucu onayı alınamazsa (istek engellendi / ağ yok) test kullanıcısı çıktı alamaz', async ({ page }) => {
  await baskiyiYakala(page)
  await testKullanicisi(page, (r) => r.abort('failed'))
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  await page.getByRole('button', { name: 'PDF / Yazdır' }).click()
  await expect(page.getByTestId('rapor-engel')).toContainText('sunucu onayı alınamadı')
  expect(await page.evaluate(() => window.__baskilar.length)).toBe(0)
})

test('aynı dosyadan daha önce rapor alındıysa uyarı bandı: düzeltip yeniden çıktı yeni, ücretli rapordur; suret bağlantısı', async ({ page }) => {
  await baskiyiYakala(page)
  // Açık dosyanın kimliği ilk çıktının gövdesinden öğrenilir; kütük sonra bu dosyaya ait bir kayıt döner
  let caseId: string | null = null
  await testKullanicisi(page, (r) => { caseId = (r.request().postDataJSON() as { caseId: string }).caseId; return json(r, { ok: true, kalanPdf: 2, kayit: { id: 'R000004-abcdef', no: 4, hash: 'd'.repeat(64), kopya: true } }) })
  await page.unroute('**/api/raporlar**')
  await page.route('**/api/raporlar**', (r) => json(r, { raporlar: caseId ? [{ ...KAYIT, caseId, no: 4 }, { ...KAYIT, id: 'R000002-ffffff', caseId: 'baska' }] : [], toplam: caseId ? 2 : 0 }))
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  const bant = page.getByTestId('dosya-rapor-uyari')
  await expect(page.getByRole('heading', { name: /Rapor Önizleme/ })).toBeVisible()
  await expect(bant).toHaveCount(0)
  await page.getByRole('button', { name: 'PDF / Yazdır' }).click()
  await expect(bant).toContainText('daha önce 1 rapor üretildi')
  await expect(bant).toContainText('R-0004')
  await expect(bant).toContainText('yeni bir rapor')
  await expect(bant.getByRole('link', { name: /Suret yazdır/ })).toHaveAttribute('href', `/hesabim/rapor/${KAYIT.id}`)
})

test('geçmiş rapor: her sayfada SURET işareti; Suret yazdır sunucu suret iznini alır (hak düşmez), DOCX yok, düzenleme yok', async ({ page }) => {
  await baskiyiYakala(page)
  let usageSayisi = 0
  const suretIstekleri: string[] = []
  page.on('request', (q) => { if (q.method() === 'POST' && q.url().includes('/api/raporlar')) suretIstekleri.push(q.url()) })
  await testKullanicisi(page, (r) => { usageSayisi++; return json(r, { ok: true }) })
  await page.goto(`/hesabim/rapor/${KAYIT.id}`)
  await expect(page.getByRole('heading', { name: 'Geçmiş Rapor R-0001' })).toBeVisible()
  const sayfa = await page.locator('.a4').count()
  expect(sayfa).toBeGreaterThan(0)
  await expect(page.getByTestId('suret-isaret')).toHaveCount(sayfa)
  await expect(page.getByTestId('suret-isaret').first()).toHaveText('SURET — R-0001 — 20.11.2026 12:30')
  await expect(page.getByRole('button', { name: 'DOCX' })).toHaveCount(0)
  await expect(page.getByTestId('udf-indir')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'PDF / Yazdır' })).toHaveCount(0)
  await expect(page.getByText('Rapor İçeriği')).toHaveCount(0)
  // Ctrl+P: uyarı
  await page.emulateMedia({ media: 'print' })
  expect((await baskiDurumu(page)).kokGorunur).toBe(false)
  await page.emulateMedia({ media: 'screen' })

  await page.getByRole('button', { name: 'Suret yazdır' }).click()
  await expect.poll(() => page.evaluate(() => window.__baskilar.length)).toBe(1)
  const b = (await page.evaluate(() => window.__baskilar))[0]
  expect(b).toMatchObject({ onayli: true, suret: sayfa })
  expect(b.damga[0]).toContain('1. suret')
  expect(b.damga[0]).toContain('R-0001 · R000001-abc123 · deneme')
  expect(suretIstekleri).toHaveLength(1)
  expect(suretIstekleri[0]).toContain(`id=${KAYIT.id}&islem=suret`)
  expect(usageSayisi).toBe(0)
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page.locator('body')).not.toHaveClass(/cikti-onayli/)
})

test('sınırsız yerleşik kullanıcı etkilenmez: koruma sınıfı yok, baskıda rapor görünür, metin seçilebilir', async ({ page }) => {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi')
  await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  await expect(page.getByRole('heading', { name: /Rapor Önizleme/ })).toBeVisible()
  await expect(page.locator('body')).not.toHaveClass(/cikti-korumali/)
  await page.emulateMedia({ media: 'print' })
  expect((await baskiDurumu(page)).kokGorunur).toBe(true)
  expect(await page.locator('.belge').first().evaluate((e) => getComputedStyle(e).userSelect)).not.toBe('none')
})

test('yönetici denetimi: Kullanıcılar › Raporlar listesi (rapor no, özet başı); Görüntüle salt okunur SURET görünümünü açar; silinmiş kullanıcı da listelenir', async ({ page }) => {
  const satir = { username: 'deneme', rol: 'kullanici', yerlesik: false, createdAt: '2026-11-01T09:00:00.000Z', createdBy: 'admin', note: null, lastLoginAt: null, pdfCount: 1, lastPdfAt: KAYIT.tarih, docxCount: 0, yetki: 'bilirkisi', bitis: null, kalanGun: null, pdfSiniri: 5, kalanPdf: 4, pasif: false, pasifNedeni: null, pasifTarihi: null, girisler: [], cihazSayisi: 0 }
  const istenen: string[] = []
  await page.route('**/api/auth-login', (r) => json(r, { token: 'admin.token', role: 'admin', username: 'admin' }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, username: 'admin', role: 'admin', test: false, rol: 'bilirkisi', kalanPdf: null, pdfSiniri: null }))
  await page.route('**/api/users**', (r) => json(r, { users: [satir], silinenler: [{ username: 'eski', silindi: '2026-11-10T09:00:00.000Z', by: 'admin' }] }))
  await page.route('**/api/raporlar**', (r) => {
    istenen.push(r.request().url())
    const q = new URL(r.request().url()).searchParams
    if (q.get('user') !== 'deneme' && q.get('user') !== 'eski') return json(r, { error: 'Yalnız yönetici' }, 403)
    if (q.get('id')) return json(r, { kayit: KAYIT, case: KOPYA })
    return json(r, { raporlar: q.get('user') === 'deneme' ? [KAYIT] : [], toplam: q.get('user') === 'deneme' ? 1 : 0 })
  })
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('admin')
  await page.getByLabel('Parola').fill('seres')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
  await page.goto('/ayarlar/kullanicilar')
  await page.locator('[data-kullanici="deneme"] [data-raporlar-dugme]').click()
  const tablo = page.getByRole('table', { name: 'deneme raporları' })
  await expect(tablo).toContainText('R-0001')
  await expect(tablo).toContainText('R000001-abc123')
  await expect(tablo).toContainText('aaaaaaaaaaaa…')
  await expect(page.getByTestId('silinen-kullanicilar')).toContainText('eski')
  await tablo.getByRole('link', { name: 'Görüntüle' }).click()
  await page.waitForURL(/\/ayarlar\/rapor\/deneme\/R000001-abc123$/)
  await expect(page.getByRole('heading', { name: 'Geçmiş Rapor R-0001' })).toBeVisible()
  await expect(page.getByTestId('suret-isaret').first()).toContainText('SURET — R-0001')
  await expect(page.getByText('DONMUŞ FİRMA ADI').first()).toBeVisible()
  await expect(page.getByRole('link', { name: '← Kullanıcılar' })).toBeVisible()
  expect(istenen.some((u) => u.includes('user=deneme') && u.includes(`id=${KAYIT.id}`))).toBe(true)
})

test('UYAP (.udf): sunucu onayıyla (olay "udf", bir hak) indirilir; ZIP içinde content.xml, rapor kayıt no altbilgide', async ({ page }) => {
  let govde: Record<string, unknown> | null = null
  await testKullanicisi(page, async (r) => { govde = r.request().postDataJSON() as Record<string, unknown>; await json(r, { ok: true, pdfCount: 2, docxCount: 1, kalanPdf: 2, kayit: { id: 'R000008-aa11bb', no: 8, hash: 'd'.repeat(64), kopya: true } }) })
  await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  await page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ }).click()
  const [indirme] = await Promise.all([page.waitForEvent('download'), page.getByTestId('udf-indir').click()])
  expect(indirme.suggestedFilename()).toMatch(/\.udf$/)
  expect(govde).toMatchObject({ olay: 'udf' })
  const { default: JSZip } = await import('jszip')
  const { readFileSync } = await import('node:fs')
  const zip = await JSZip.loadAsync(readFileSync((await indirme.path())!))
  expect(Object.keys(zip.files)).toEqual(['content.xml'])
  const xml = await zip.file('content.xml')!.async('string')
  expect(xml).toContain('<template format_id="1.8">')
  expect(xml).toContain('SONUÇ')
  expect(xml).toMatch(/<footer>[\s\S]*<\/footer>\n<\/elements>/)
  expect(xml).toContain('R-0008')
})
