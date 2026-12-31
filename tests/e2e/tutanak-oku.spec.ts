/** Tutanaktan doldur: metinli PDF ve taranmış görüntü (Tesseract, sitenin kendi dosyalarıyla) uydurma tutanaktan okunur */
import { expect, test, type Page } from '@playwright/test'
import { DEGERLER, pdfYap, sayfaSozcukleri, type OrnekSozcuk } from '../fixtures/tutanakOrnegi'
import { BOY, EN } from '../../src/lib/tutanakOku/sablon'

const EKRAN = process.env.EKRAN
const latin = (l: OrnekSozcuk[]) => l.map((w) => ({ ...w, s: w.s.replace(/[ĞğŞşİı]/g, (c) => ({ Ğ: 'G', ğ: 'g', Ş: 'S', ş: 's', İ: 'I', ı: 'i' })[c]!) }))
async function ac(page: Page): Promise<string[]> {
  const istekler: string[] = []
  page.on('request', (r) => { if (r.method() !== 'GET' || !/^(http:\/\/localhost|data:|blob:|https:\/\/fonts\.)/.test(r.url())) istekler.push(`${r.method()} ${r.url()}`) })
  await page.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/plain', body: 'yok' }))
  await page.goto('/')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi')
  await page.getByLabel('Parola', { exact: true }).fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL(/\/dosya\/giris$/, { timeout: 15_000 })
  await page.getByRole('button', { name: 'Tutanaktan doldur' }).click()
  istekler.length = 0
  return istekler
}
const sec = (page: Page, dosyalar: { name: string; mimeType: string; buffer: Buffer }[]) => page.getByRole('dialog', { name: 'Tutanaktan doldur' }).locator('input[type=file]').setInputFiles(dosyalar)
/** Sayfayı 200 dpi görüntüye çizer (kutu çizgileriyle), eğik */
const resim = async (page: Page, l: OrnekSozcuk[], aci: number) => Buffer.from(await page.evaluate(({ l, aci, EN, BOY }) => {
  const k = 200 / 72, c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = EN * k + 80; c.height = BOY * k + 80
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.rotate((aci * Math.PI) / 180); x.scale(k, k); x.translate(-EN / 2, -BOY / 2)
  x.fillStyle = '#111'; x.textBaseline = 'alphabetic'
  for (const w of l) { x.font = `${w.h > 5 ? 'bold ' : ''}${w.h}px Arial`; x.fillText(w.s, w.x, w.y + w.h * 0.83, w.w) }
  return c.toDataURL('image/png').split(',')[1]
}, { l, aci, EN, BOY }), 'base64')

test('metinli PDF: liste onaylanınca dosya dolar, belge dışarı gitmez', async ({ page }) => {
  const istekler = await ac(page), pencere = page.getByRole('dialog', { name: 'Tutanaktan doldur' })
  // Tutanakla ilgisi olmayan PDF anlaşılır biçimde reddedilir
  await sec(page, [{ name: 'baska.pdf', mimeType: 'application/pdf', buffer: pdfYap([[{ s: 'Baska bir belge', x: 50, y: 50, w: 90, h: 10 }]]) }])
  await expect(pencere.getByRole('alert')).toContainText('bulunamadı')
  await sec(page, [{ name: 'tutanak.pdf', mimeType: 'application/pdf', buffer: pdfYap((['yer', 'arac', 'kisi', 'kroki'] as const).map((t) => latin(sayfaSozcukleri(t)))) }])
  const liste = page.getByTestId('tutanak-listesi')
  await expect(liste).toContainText('2 araç, 2 sürücü, 1 yolcu')
  await expect(page.getByTestId('goruntuden')).toHaveCount(0)
  await expect(page.getByTestId('tutanak-uyarilar')).toContainText('fennî muayene kaza tarihinden önce bitmiş')
  await expect(page.getByTestId('tutanak-ozet')).toContainText('Uydurma kaza')
  // Şüpheli bilgi işaretsiz gelir; istenmeyen satırın işareti kaldırılır, serbest yazı düzeltilir
  const surucu2 = page.getByTestId('grup-Sürücü 2')
  await expect(surucu2.getByRole('checkbox', { name: 'Kimlik no' })).not.toBeChecked()
  await page.getByTestId('grup-Yol ve çevre').getByRole('checkbox', { name: 'Hava durumu' }).uncheck()
  await page.getByLabel('Sürücü 1 Adı soyadı').fill('DENEME DUZELTILDI')
  if (EKRAN) await page.screenshot({ path: `${EKRAN}/tutanak-liste.png` })
  await liste.getByRole('button', { name: /Dosyaya aktar/ }).click()
  await expect(page.getByText(/Tutanaktan \d+ bilgi ve 2 ek aktarıldı/)).toBeVisible()
  await expect(page.getByLabel('İl', { exact: true })).toHaveValue('Ankara')
  const git = (yol: string) => page.locator(`#ana-menu a[href="${yol}"]`).click()
  await git('/dosya/veri'); await page.getByRole('tab', { name: /Araçlar/ }).click()
  await expect(page.getByRole('tab', { name: /Araçlar/ })).toContainText('2'); await expect(page.getByRole('tab', { name: /Yolcular/ })).toContainText('1')
  await expect(page.getByRole('option', { name: /2\. Sürücü/ }).first()).toHaveJSProperty('selected', true)
  // Kroki kendi sayfasında, tutanağın PDF'i eklerde
  await git('/dosya/kroki'); await expect(page.getByTestId('kroki-dosya')).toContainText('Tutanak krokisi.jpg')
  await git('/dosya/ekler'); await expect(page.getByText('tutanak.pdf').first()).toBeVisible()
  // Yeniden okununca dolu alanlar korunur, aynı araçlar yeniden eklenmez
  await git('/dosya/giris'); await page.getByRole('button', { name: 'Tutanaktan doldur' }).click()
  await sec(page, [{ name: 'tutanak.pdf', mimeType: 'application/pdf', buffer: pdfYap([latin(sayfaSozcukleri('arac', { ...DEGERLER.arac, '0.marka': 'OPEL' }))]) }])
  const arac1 = page.getByTestId('grup-Araç 1')
  await expect(arac1).toContainText('Dosyada şu an: RENAULT'); await expect(arac1.getByRole('checkbox', { name: 'Marka' })).not.toBeChecked()
  await expect(arac1).toContainText('alan zaten aynı')
  expect(istekler.filter((u) => !u.includes('/api/'))).toEqual([])
})

test('taranmış sayfa: görüntü tanıma ile okunur, kutunun resmi gösterilir; iptal edilebilir', async ({ page }) => {
  test.setTimeout(120_000)
  const istekler = await ac(page)
  const yer = await resim(page, latin(sayfaSozcukleri('yer')), 1.5), dosya = { name: 'sayfa1.png', mimeType: 'image/png', buffer: yer }
  await sec(page, [dosya])
  await expect(page.getByTestId('tutanak-okunuyor')).toBeVisible()
  await page.getByRole('button', { name: 'İptal' }).click()
  await expect(page.getByTestId('tutanak-okunuyor')).toHaveCount(0)
  await sec(page, [dosya])
  await expect(page.getByTestId('goruntuden')).toBeVisible({ timeout: 90_000 })
  const yerZaman = page.getByTestId('grup-Kaza yeri ve zamanı'), satir = (g: string, ad: string) => page.getByTestId(`grup-${g}`).locator('li').filter({ has: page.getByText(ad, { exact: true }) })
  await expect(satir('Kaza yeri ve zamanı', 'Kaza tarihi')).toContainText('14.05.2024'); await expect(satir('Kaza yeri ve zamanı', 'İl')).toContainText('Ankara')
  await expect(satir('Yol ve çevre', 'Hava durumu')).toContainText('Yağmur'); await expect(satir('Yol ve çevre', 'Oluş şekli')).toContainText('Karşılıklı')
  await expect(page.getByTestId('tutanak-uyarilar')).toContainText('Okunan belgede şu sayfalar yok: araç ve sürücü')
  await expect(yerZaman.getByAltText('Belgedeki kutu').first()).toBeVisible()
  if (EKRAN) await page.screenshot({ path: `${EKRAN}/tutanak-ocr.png` })
  expect(istekler.filter((u) => !u.includes('/api/'))).toEqual([])
})
