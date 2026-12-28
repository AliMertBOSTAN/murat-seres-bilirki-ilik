import { test, expect, type Page, type Route } from '@playwright/test'

/**
 * Veri girişi rolü: yalnız veri girişi sayfaları görünür, kapalı yollara doğrudan gidilince yönlendirilir, dosya bilirkişiye
 * atanır. Bilirkişi tarafında atanan dosya "Yeni atanan — <atayan>" rozetiyle listelenir.
 * `vite preview` sunucu işlevi içermez: /api uçları page.route ile taklit edilir (biçimler netlify/functions/_atamaCore.ts,
 * _casesCore.ts, _usersCore.ts ile aynı).
 */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const SUNUCU_ZAMANI = '2026-11-30T10:00:00.000Z'

interface Durum { atamaGovdesi: Record<string, unknown> | null; atadiklarim: unknown[]; putSayisi: number }

async function oturumAc(page: Page, kullanici: { username: string; rol: string }, listeler: { cases?: unknown[] } = {}): Promise<Durum> {
  const d: Durum = { atamaGovdesi: null, atadiklarim: [], putSayisi: 0 }
  await page.route('**/api/auth-login', (r) => json(r, { token: 'test.token', role: 'kullanici', username: kullanici.username, test: true, rol: kullanici.rol, kalanPdf: null, pdfSiniri: null }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, username: kullanici.username, role: 'kullanici', test: true, rol: kullanici.rol, kalanPdf: null, pdfSiniri: null, pdfCount: 0, bitis: null, kalanGun: null }))
  await page.route('**/api/raporlar*', (r) => json(r, { raporlar: [], toplam: 0 }))
  await page.route('**/api/case-files*', (r) => json(r, { ok: true, size: 1 }))
  await page.route('**/api/cases*', async (r) => {
    const req = r.request()
    if (req.method() === 'PUT') { d.putSayisi++; const b = req.postDataJSON() as { case: { id: string } }; return json(r, { ok: true, id: b.case.id, updatedAt: SUNUCU_ZAMANI, size: 100 }) }
    if (new URL(req.url()).searchParams.get('id')) return json(r, { error: 'Dosya bulunamadı' }, 404)
    return json(r, { cases: listeler.cases ?? [], serverTime: SUNUCU_ZAMANI, copSuresiGun: 30 })
  })
  await page.route('**/api/atama*', async (r) => {
    const req = r.request()
    const islem = new URL(req.url()).searchParams.get('islem')
    if (islem === 'bilirkisiler') return json(r, { bilirkisiler: [{ username: 'bilirkisi', ad: 'Bilirkişi (yerleşik hesap)' }, { username: 'ayse', ad: 'ayse' }] })
    if (islem === 'goruldu') return json(r, { ok: true, durum: 'inceleniyor' })
    if (req.method() === 'POST') {
      d.atamaGovdesi = req.postDataJSON() as Record<string, unknown>
      const atama = { atayan: kullanici.username, atanan: d.atamaGovdesi.hedef, atanmaTarihi: SUNUCU_ZAMANI, durum: 'atandi', not: d.atamaGovdesi.not }
      d.atadiklarim = [{ caseId: d.atamaGovdesi.caseId, title: 'Ankara kazası 2026/12', atanan: d.atamaGovdesi.hedef, atanmaTarihi: SUNUCU_ZAMANI, durum: 'atandi', not: d.atamaGovdesi.not }]
      return json(r, { ok: true, atama, ekSayisi: 0 })
    }
    return json(r, { atadiklarim: d.atadiklarim, gelenler: [] })
  })
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill(kullanici.username)
  await page.getByLabel('Parola').fill('gizli123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
  return d
}
const veriGirisi = (page: Page) => oturumAc(page, { username: 'veri1', rol: 'veri-girisi' })

test('veri girişi: menüde yalnız veri girişi sayfaları + Bilirkişiye Ata; sonuç sayacı ve çıktı düğmeleri yok', async ({ page }) => {
  await veriGirisi(page)
  const menu = page.locator('aside nav')
  // (Excel sayfa notu ayarı açıksa bağlantı metninde "Sayfa: …" de bulunur)
  await expect(menu.getByRole('link')).toHaveText([/^Giriş ve Kapak/, /^Veri Girişi/, /^Fotoğraflar ve Ekler/, /^Kaza Krokisi/, /^Sistem İstatistiği/, /^Bilirkişiye Ata ve Atadıklarım/])
  await expect(page.getByTestId('oturum')).toContainText('Trafik Memuru')
  await expect(page.locator('header').getByText('ETKEN')).toHaveCount(0)
  await expect(page.getByTestId('veri-girisi-bilgi')).toBeVisible()
  await expect(page.getByRole('button', { name: "Excel'e aktar" })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Yeni kaza tutanağı' })).toBeVisible()
  // Veri Girişi sayfasının sonraki adımı analiz değil atama
  await menu.getByRole('link', { name: 'Veri Girişi' }).click()
  await expect(page.getByRole('link', { name: 'Bilirkişiye Ata →' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Açıklamalar/ })).toHaveCount(0)
  // Ekler: kart ekleri bölümü yok
  await menu.getByRole('link', { name: 'Fotoğraflar ve Ekler' }).click()
  await expect(page.getByText('Genel ekler (olay yeri, kroki, tutanak)')).toBeVisible()
  await expect(page.getByText('Kartlardaki ekler')).toHaveCount(0)
})

test('veri girişi: kapalı sayfalara doğrudan adresle gidilince Giriş sayfasına yönlendirilir', async ({ page }) => {
  await veriGirisi(page)
  for (const yol of ['/sonuc', '/rapor/onizleme', '/rapor/aciklamalar', '/analiz/yol-elemanlari', '/analiz/arac/1', '/modul/gunes', '/bag-haritasi', '/ayarlar', '/analiz/yer-istatistik']) {
    await page.goto(yol)
    await page.waitForURL(/\/dosya\/giris$/)
    await expect(page.getByRole('status').filter({ hasText: 'trafik memuru rolüne kapalıdır' })).toBeVisible()
  }
  await page.goto('/hesabim')
  await expect(page.getByTestId('veri-girisi-hak')).toBeVisible()
  await expect(page.getByTestId('raporlarim')).toHaveCount(0)
})

test('veri girişi: kaza tutanağında modüller ve çıktı açılır; rapora çevrilince kapanır', async ({ page }) => {
  await veriGirisi(page)
  let istek: { olay?: string; snapshot?: { rapor?: { tutanak?: boolean } } } = {}
  await page.route('**/api/usage', (r) => { istek = r.request().postDataJSON(); return json(r, { ok: true, kalanPdf: null, kayit: { id: 'R000001-abcdef', no: 1, hash: null, kopya: true } }) })
  await page.getByLabel('Rapor türü', { exact: true }).selectOption('KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI')
  const menu = page.locator('aside nav')
  await expect(menu.getByRole('link', { name: /Bilirkişiye Ata/ })).toBeVisible()
  await menu.getByRole('link', { name: /Kavşak/ }).click()
  await page.waitForURL(/\/modul\/kavsak/)
  await menu.getByRole('link', { name: 'Tutanak Önizleme' }).click()
  await expect(page.getByTestId('rapor-engel')).toHaveCount(0)
  const [indirilen] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /DOCX/ }).first().click()])
  expect(indirilen.suggestedFilename()).toMatch(/\.docx$/)
  expect(istek).toMatchObject({ olay: 'docx', snapshot: { rapor: { tutanak: true } } })
  await page.getByTestId('rapora-cevir').click()
  await page.waitForURL(/\/dosya\/veri/)
  await expect(page.locator('[id="alan-gorevlendirme.konu"]')).toBeVisible()
  await expect(page.getByText('trafik memuru rolüne kapalıdır')).toHaveCount(0)
  await expect(menu.getByRole('link', { name: /Önizleme|Kavşak/ })).toHaveCount(0)
})

test('veri girişi: dosya sunucuya yüklenir, bilirkişi seçilip atanır; dosya bu cihazdan kalkar, Atadığım dosyalar listesinde görünür', async ({ page }) => {
  const d = await veriGirisi(page)
  page.on('dialog', (dlg) => void dlg.accept())
  await page.getByLabel('Dosya başlığı (uygulama içi)').fill('Ankara kazası 2026/12')
  await page.locator('aside nav').getByRole('link', { name: /Bilirkişiye Ata/ }).click()
  await page.waitForURL(/\/atama$/)
  await expect(page.getByTestId('atama-dosya')).toHaveText('Ankara kazası 2026/12')
  await page.getByLabel('Bilirkişi').selectOption('ayse')
  await page.getByLabel('Atama notu').fill('Fotoğraflar eksiksiz')
  await page.getByRole('button', { name: 'Bilirkişiye ata' }).click()
  await expect(page.getByTestId('atama-bilgi')).toContainText('ayse bilirkişisine atandı')
  expect(d.putSayisi).toBeGreaterThan(0)
  expect(d.atamaGovdesi).toMatchObject({ hedef: 'ayse', not: 'Fotoğraflar eksiksiz', baseUpdatedAt: SUNUCU_ZAMANI, caseId: expect.any(String) })
  // yeni boş kayıt açıldı
  await expect(page.getByTestId('atama-dosya')).toHaveText('Yeni dosya')
  const tablo = page.getByRole('table', { name: 'Atadığım dosyalar' })
  await expect(tablo).toContainText('Ankara kazası 2026/12')
  await expect(tablo).toContainText('ayse')
  await expect(tablo).toContainText('Atandı — açılmadı')
  // bilirkişi raporu tamamlayınca memur yalnız aşamayı görür
  d.atadiklarim = d.atadiklarim.map((a) => ({ ...(a as object), durum: 'inceleniyor', asama: 'hazir', asamaTarihi: SUNUCU_ZAMANI }))
  await page.locator('aside nav').getByRole('link', { name: 'Giriş ve Kapak' }).click()
  await page.locator('aside nav').getByRole('link', { name: /Bilirkişiye Ata/ }).click()
  await expect(tablo).toContainText('Rapor hazır · 30.11.2026')
  if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/memur-atama.png` })
  // atanan dosya bu cihazın kayıtlı dosyalarında yok
  await page.locator('aside nav').getByRole('link', { name: 'Giriş ve Kapak' }).click()
  await expect(page.locator('section', { hasText: 'Kayıtlı dosyalar' })).not.toContainText('Ankara kazası 2026/12')
})

test('trafik memuru: yeni dosya kaza tutanağı olarak açılır; aşama menüsünde yalnız kendi aşamaları', async ({ page }) => {
  await veriGirisi(page)
  await page.getByRole('button', { name: 'Yeni kaza tutanağı' }).click()
  await expect(page.getByLabel('Rapor türü', { exact: true })).toHaveValue(/TUTANAĞI/)
  await page.keyboard.press('Escape')
  const d = page.getByTestId('dosya-durumu')
  await d.getByRole('button', { name: /^Dosya durumu/ }).click()
  await expect(d.getByRole('button', { name: /aşamasına al$/ })).toHaveCount(1)
  await d.getByRole('button', { name: 'Tutanak hazırlandı aşamasına al' }).click()
  await expect(d.getByRole('button', { name: /^Dosya durumu/ })).toContainText('Tutanak hazırlandı')
  if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/memur.png` })
})

test('bilirkişi: atanan dosya "Yeni atanan — <atayan>" rozetiyle listelenir', async ({ page }) => {
  await oturumAc(page, { username: 'ayse', rol: 'bilirkisi' }, { cases: [{ id: 'atanan-1', title: 'Atanan kaza dosyası', updatedAt: SUNUCU_ZAMANI, size: 100, atama: { atayan: 'veri1', atanmaTarihi: SUNUCU_ZAMANI, durum: 'atandi', not: 'Acil' } }] })
  await expect(page.locator('aside nav').getByRole('link', { name: /Rapor Önizleme/ })).toBeVisible()
  await expect(page.getByTestId('atama-rozeti')).toHaveText('Yeni atanan — veri1')
})

test.describe('dar ekran (320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  test('Bilirkişiye Ata ve Giriş sayfaları yatay kaydırma olmadan açılır', async ({ page }) => {
    await veriGirisi(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await page.getByRole('button', { name: 'Menü' }).click()
    await page.locator('aside nav').getByRole('link', { name: /Bilirkişiye Ata/ }).click()
    await page.waitForURL(/\/atama$/)
    await expect(page.getByTestId('atama-formu')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
})
