import { test, expect, type Page, type Route } from '@playwright/test'
import { eklenenSay, etiketleyici, istatistikKaydi, konumda, konumSayilari, ozetle } from '../../src/lib/sistemIstatistigi'

/** Sistem istatistiği: konum süzgeci, karşılaştırma ve ayrı PDF sayfası. /api taklittir; toplamlar gerçek çekirdekle hesaplanır. */
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
const dosya = (il: string, ilce: string, hava: string, raporTuru = 'BİLİRKİŞİ RAPORUDUR') => ({
  id: 'x', title: 'Dolu kaza', factorEntries: [], dosya: { il, ilce, mahalle: 'Merkez', raporTuru }, kazaYeri: { tarih: '2026-09-01', saat: '17:45', yerlesim: 'Meskûn mahal içi', azamiHiz: 50 },
  yolCevre: { havaDurumu: hava, gunDurumu: 'Gece – yapay aydınlatma yetersiz / düzensiz', yolSinifi: 'Belediye yolu (şehir içi)', yolTipi: 'Şehirlerarası / kırsal yol kesimi', yerinKonumu: 'Şerit birleşme / daralma alanı', yolYuzeyi: 'Yağ / akaryakıt / kaygan madde mevcut; Kuru; Islak', aydinlatma: 'Düzensiz / homojen olmayan aydınlatma' }, kaza: { olusSekli: '2. Arkadan Çarpma' },
  araclar: [{ cinsi: 'Elektrikli kişisel ulaşım aracı', kullanimAmaci: 'Tehlikeli madde taşımacılığı', hiz: 70, hasar: { isaretler: { 'e-scooter': { 'on-teker': { t: ['kirik', 'egilme'] }, 'ayak-platformu': { t: ['ezik'] } } } } }, { cinsi: 'Kamyon', hasar: { isaretler: { kamyon: { 'on-tampon': { t: ['cizik'] }, 'elektrik-hava-fren': { t: ['yanma'] }, 'sag-kasa-yan': { t: ['ezik'] } } } } }, { cinsi: 'Otobüs', hasar: { isaretler: { otobus: { 'yolcu-koltuk-ic-elektrik': { t: ['yanma'] }, 'ana-sasi': { t: ['kopma'] }, 'aks-suspansiyon': { t: ['kopma'] }, 'motor-sanziman': { t: ['kopma'] } } } } }], suruculer: [{ dogumTarihi: '1990-01-01', cinsiyet: 'ERKEK', alkol: '0.00', belgeDurumu: 'Belgesi var', kazaSonucu: 'YARALI' }],
})
const kaza = (...a: Parameters<typeof dosya>) => istatistikKaydi(dosya(...a))!
const KAYITLAR = [kaza('Ankara', 'Ayaş', 'Yağmur'), kaza('Ankara', 'Ayaş', 'Yağmur'), kaza('Ankara', 'Ayaş', 'Açık / Yağışsız'), kaza('İzmir', 'Bornova', 'Yağmur', 'KAZA TUTANAĞI')]

async function ac(page: Page, rol: string, kayitlar = KAYITLAR) {
  const usage: unknown[] = []
  await page.addInitScript(() => { window.print = () => { (window as unknown as { __baski: object[] }).__baski = [...((window as unknown as { __baski?: object[] }).__baski ?? []), { sinif: document.body.className, baslik: document.title }] } })
  const kim = { role: rol === 'admin' ? 'admin' : 'kullanici', username: 'ayse', test: rol !== 'admin', rol: rol === 'admin' ? undefined : rol, kalanPdf: null, pdfSiniri: null }
  await page.route('**/api/**', (r) => json(r, { ok: true, cases: [], raporlar: [], atadiklarim: [], gelenler: [], settings: null }))
  await page.route('**/api/auth-login', (r) => json(r, { token: 'test.token', ...kim }))
  await page.route('**/api/auth-me', (r) => json(r, { ok: true, ...kim, pdfCount: 0, bitis: null, kalanGun: null }))
  await page.route('**/api/usage', (r) => { usage.push(1); return json(r, { ok: true }) })
  await page.route('**/api/istatistik*', (r) => {
    const q = new URL(r.request().url()).searchParams, e = etiketleyici()
    const f = { il: q.get('il') ?? '', ilce: q.get('ilce') ?? '', mahalle: q.get('mahalle') ?? '' }
    return json(r, { toplam: kayitlar.length, eklenen: eklenenSay(kayitlar), konumlar: konumSayilari(kayitlar), genel: ozetle(kayitlar, e), secili: f.il ? ozetle(kayitlar.filter((k) => konumda(k, f)), e) : null, kalan: 0 })
  })
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('ayse')
  await page.getByLabel('Parola').fill('gizli123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
  await page.locator('aside nav').getByRole('link', { name: 'Sistem İstatistiği' }).click()
  await expect(page.getByTestId('istatistik-kapsam')).toBeVisible()
  return usage
}

test('konum süzgeci tabloyu değiştirir', async ({ page }) => {
  await ac(page, 'bilirkisi')
  await expect(page.getByTestId('istatistik-kapsam')).toContainText('4 kaza var (3 rapor, 1 tutanak)')
  const hava = page.locator('tr[data-alan="havaDurumu"]')
  await expect(hava).toContainText('Yağmur — %75 (3/4)')
  await expect(page.getByLabel('İstatistik İlçe')).toBeDisabled()
  await page.getByLabel('İstatistik İl', { exact: true }).selectOption('Ankara')
  await expect(page.getByTestId('istatistik-kapsam')).toContainText('Ankara için 3 kaza')
  await expect(hava).toContainText('Yağmur — %67 (2/3)')
  await expect(page.locator('tr[data-yer="Ankara"]')).toContainText('+3')
  const carpan = page.getByTestId('il-carpani')
  await expect(carpan).toContainText('Ankara · Ölüm çarpanı5,37')
  await carpan.getByText('81 ilin çarpanları').click()
  await expect(carpan.locator('tbody tr')).toHaveCount(81)
  if (process.env.EKRAN) await carpan.screenshot({ path: `${process.env.EKRAN}/il-carpani.png` })
  await expect(page.locator('tr[data-yer="Türkiye"]')).toContainText('1.549.578')
  await page.getByLabel('İstatistik İlçe').selectOption('Ayaş')
  await expect(page.getByTestId('istatistik-kapsam')).toContainText('Ankara / Ayaş için 3 kaza')
  await page.getByRole('button', { name: 'Konumu temizle' }).click()
  await expect(page.getByTestId('istatistik-kapsam')).not.toContainText('Ankara')
})

test('ek sayfa: korumalı oturumda yalnız karşılaştırma basılır, tek sayfaya sığar, rapor hakkı kullanılmaz', async ({ page }, info) => {
  const usage = await ac(page, 'veri-girisi')
  // Bütün alanları dolu, uzun seçenekli kaza: sayfanın en kalabalık hâli
  await page.goto('/dosya/giris')
  await page.locator('input[type="file"][accept*="json"]').first().setInputFiles({ name: 'dolu.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(dosya('Ankara', 'Ayaş', 'Toz / Kum / Meteorolojik taşınım; Şiddetli yağmur / Sağanak; Dolu / Donan yağış'))) })
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Dolu kaza'))).toBe(true)
  await page.locator('aside nav').getByRole('link', { name: 'Sistem İstatistiği' }).click()
  await expect(page.locator('tr[data-alan="aracCinsi"]').first()).toContainText('Elektrikli kişisel ulaşım aracı')
  await page.getByLabel('İstatistik İl', { exact: true }).selectOption('Ankara')
  await expect(page.getByTestId('istatistik-kapsam')).toContainText('Ankara için')
  await page.getByTestId('istatistik-pdf').click()
  const [b] = await page.evaluate(() => (window as unknown as { __baski: { sinif: string; baslik: string }[] }).__baski)
  expect(b.sinif).toContain('ek-baski')
  expect(b.sinif).not.toContain('cikti-onayli')
  expect(b.baslik).toMatch(/^kaza-istatistik-karsilastirmasi/)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('#root')).toBeHidden()
  const sayfa = page.locator('body > .ek-cikti').getByTestId('karsilastirma-sayfasi')
  await expect(sayfa).toBeVisible()
  expect(await sayfa.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1)
  // page.pdf tarayıcının gerçek `afterprint` olayını da gönderir
  const pdf = (await page.pdf({ path: info.outputPath('ek.pdf'), preferCSSPageSize: true, printBackground: true })).toString('latin1')
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
  // Yazdırma bitince uygulama geri gelir, tarayıcının yazdırma komutu yine hiçbir şey basmaz
  await expect(page.locator('.ek-cikti')).toHaveCount(0)
  await expect(page.locator('#root')).toBeHidden()
  expect(await page.evaluate(() => document.body.classList.contains('ek-baski'))).toBe(false)
  expect(usage).toHaveLength(0)
})

test('kayıt yokken bilgi verir; 1. bölümün istatistik sayfasında da görünür, rapora girmez', async ({ page }) => {
  await ac(page, 'bilirkisi', [])
  await expect(page.getByTestId('sistem-istatistigi')).toContainText('henüz başka kaza kaydı yok')
  await expect(page.locator('tr[data-yer="Türkiye"]')).toContainText('1.549.574')
  await expect(page.getByTestId('istatistik-pdf')).toHaveCount(0)
  await expect(page.getByTestId('istatistik-kayitlari')).toHaveCount(0)
  await page.goto('/analiz/yer-istatistik')
  await expect(page.getByTestId('sistem-istatistigi')).toBeVisible()
  await page.goto('/rapor/onizleme')
  await expect(page.locator('.a4').first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('KAZA İSTATİSTİK KARŞILAŞTIRMASI')
})
