import { test, expect, type Page } from '@playwright/test'

/** 7. Kurumlar ve 8. Kuruluşlar: tespit, rapora ekleme, numaralar, yönetici düzenlemesi */
async function hazirla(page: Page) {
  await page.goto('/giris'); await page.getByLabel('Kullanıcı adı').fill('admin'); await page.getByLabel('Parola').fill('seres')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click(); await page.waitForURL((x) => !x.pathname.startsWith('/giris'))
  await page.goto('/dosya/giris'); await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click(); await page.waitForTimeout(900)
}
const ekran = async (page: Page, ad: string) => { if (process.env.EKRAN) await page.screenshot({ path: `${process.env.EKRAN}/${ad}.png`, fullPage: true }) }
async function doldur(page: Page) {
  await page.goto('/modul/kurumlar'); await page.getByRole('button', { name: '+ Kurum ekle' }).click()
  await page.getByLabel('1. Kurum adı').fill('Örnek Belediyesi'); await page.getByLabel('1. Kurum: Kesim türü').selectOption('t-kavsak')
  const satir = page.getByTestId('kalem-tt-2'); await satir.getByLabel(/^Saha durumu/).selectOption('eksik'); await satir.getByLabel(/^Olasılık/).selectOption('4'); await satir.getByLabel(/^Şiddet/).selectOption('5')
}
test('kurum tespiti: puan, mütalaa, rapora ekleme ve atlamayan numara', async ({ page }) => {
  await hazirla(page); await doldur(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('7. Kurumlar')
  await expect(page.getByTestId('tespit-sonuc')).toContainText('20'); await expect(page.getByTestId('hazir-mutalaa')).toContainText('TT-2 Dur Levhası')
  await page.waitForTimeout(700); await ekran(page, 'kt-kurum')
  await page.goto('/rapor/onizleme'); await expect(page.getByText(/^\d+\. Kurumlar — Yol İşaretleme/)).toHaveCount(0)
  await page.goto('/modul/kurumlar'); await page.getByText('Bu bölümü rapora ekle').click(); await page.waitForTimeout(700)
  await page.reload(); await expect(page.getByLabel('1. Kurum adı')).toHaveValue('Örnek Belediyesi')
  await page.goto('/rapor/onizleme'); await expect(page.getByText(/Kurumlar — Yol İşaretleme/).first()).toBeVisible(); await ekran(page, 'kt-rapor')
})
test('kuruluş sayfası ve yönetici: kalem adı değişir, sayfada görünür, varsayılana döner', async ({ page }) => {
  await hazirla(page); await page.goto('/modul/kuruluslar'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('8. Kuruluşlar')
  await page.getByRole('button', { name: '+ Kuruluş ekle' }).click(); await page.getByLabel('1. Kuruluş: Tesis / çalışma türü').selectOption('pano-elektrik'); await page.waitForTimeout(700); await ekran(page, 'kt-kurulus')
  await page.getByRole('link', { name: '✎ kalemler ve gereklilik' }).click()
  const ayar = page.getByTestId('kurum-tespit-ayar'), k = ayar.getByTestId('ayar-kalem-kr-01'); await k.getByRole('button', { expanded: false }).first().click()
  await k.getByLabel('Ad: kr-01').fill('Pano yola uzak mı'); await k.getByLabel('Ad: kr-01').blur(); await expect(k.getByText('değişti')).toBeVisible(); await ekran(page, 'kt-ayar')
  await page.goto('/modul/kuruluslar'); await expect(page.getByText('Pano yola uzak mı')).toBeVisible()
  await page.goto('/ayarlar/katsayilar?tespit=kurulus'); await k.getByRole('button', { name: /^Varsayılana dön/ }).click(); await expect(k.getByText('değişti')).toHaveCount(0)
})
test('telefonda sayfa yana taşmaz', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await hazirla(page); await doldur(page); await ekran(page, 'kt-telefon')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
})
test('kurum → Suçun Nevi → Tespit, Kanaat: bilgiler taşınır, doldurulunca adıyla tabloya geçer', async ({ page }) => {
  await hazirla(page); await doldur(page); await expect(page.getByTestId('tespit-kusur')).toContainText('Kusur puanı: 112'); await page.waitForTimeout(700)
  const satir = page.getByLabel('Sorumluluk tablosu').getByRole('row').filter({ hasText: 'Örnek Belediyesi' })
  await page.goto('/modul/sorumluluk'); await expect(satir).toHaveCount(0); await page.getByTestId('kusur-bekleyen').getByRole('link', { name: 'Örnek Belediyesi' }).click()
  await expect(page.getByTestId('nevi-tespit')).toContainText('TT-2 Dur Levhası (eksik, 20 puan)'); await page.getByRole('group', { name: 'Soru 1', exact: true }).getByRole('button').first().click()
  await ekran(page, 'kt-nevi'); await page.waitForTimeout(700)
  await page.getByTestId('nevi-tespit').getByRole('link', { name: /^Tespit, Kanaat/ }).click()
  await expect(satir).toHaveCount(1); await expect(satir.getByRole('cell').nth(2)).toHaveText('112'); await expect(page.getByTestId('kusur-bekleyen')).toHaveCount(0); await ekran(page, 'kt-kusur')
})
test('hazır kurum eklenir, puan mütalaanın altından hesaplanır, katsayı ayardan değişir', async ({ page }) => {
  await hazirla(page); await page.goto('/modul/kurumlar'); await page.getByTestId('kurum-getir').getByRole('button', { name: '+ Ayaş Belediyesi' }).click()
  await expect(page.getByLabel('1. Kurum adı')).toHaveValue('Ayaş Belediyesi'); await expect(page.getByTestId('kurum-getir').getByText('+ Ayaş Belediyesi')).toHaveCount(0)
  await page.getByLabel('1. Kurum: Kesim türü').selectOption('t-kavsak'); await page.getByTestId('kalem-tt-2').getByLabel(/^Saha durumu/).selectOption('eksik')
  const h = page.getByTestId('puan-hesabi'); await h.getByLabel(/^Hesap olasılık/).selectOption('4'); await h.getByLabel(/^Hesap şiddet/).selectOption('5'); await expect(h).toContainText('kusur puanı 112')
  await page.getByText('Puan hesabını mütalaanın sonuna ekle').click(); await expect(page.getByTestId('hazir-mutalaa')).toContainText('kusur puanı 112'); await page.waitForTimeout(700); await ekran(page, 'kt-hesap')
  await h.getByRole('link', { name: '✎ katsayılar' }).click(); await expect(page.locator('#sorumluluk-ayar')).toBeInViewport(); await page.getByLabel(/^Kurum tespit katsayısı/).fill('3'); await page.waitForTimeout(700)
  await page.goto('/modul/sucun-nevi'); await page.getByRole('group', { name: 'Taraf' }).getByRole('button', { name: /^Ayaş Belediyesi/ }).click(); await page.getByRole('group', { name: 'Soru 1', exact: true }).getByRole('button').first().click(); await page.waitForTimeout(700)
  await page.goto('/modul/sorumluluk'); await page.getByLabel('Sorumluluk tablosu').getByRole('row').filter({ hasText: 'Ayaş Belediyesi' }).getByRole('cell').first().click()
  await expect(h).toContainText('kusur puanı 60'); await expect(h.getByTestId('hesaplanan-oran')).toContainText('%'); await h.getByRole('button', { name: 'Hesabı mütalaaya ekle' }).click()
  await expect(page.getByLabel(/^Taraf mütalaası/)).toHaveValue(/kusur puanı 60/); await ekran(page, 'kt-oran')
})
test('aynı kurum farklı yazılınca tek taraf olur; benzer ad sorulup birleştirilir, ayrılır', async ({ page }) => {
  await hazirla(page); await doldur(page); await page.getByLabel('1. Kurum adı').fill('Kayseri Büyükşehir Belediyesi'); await page.waitForTimeout(700)
  await page.goto('/modul/sorumluluk'); const satir = page.getByLabel('Sorumluluk tablosu').getByRole('row').filter({ hasText: /KAYSERİ|Kayseri/ }); await expect(satir).toHaveCount(1); await expect(page.getByTestId('kusur-bekleyen')).toHaveCount(0)
  await page.goto('/modul/kurumlar'); await page.getByLabel('1. Kurum adı').fill('Müteahhit firma'); const kutu = page.getByTestId('ayni-kurum'); await expect(kutu).toContainText('aynı kurum mu?'); await ekran(page, 'kt-ayni')
  await kutu.getByRole('button', { name: 'Aynı, birleştir' }).click(); await expect(kutu).toContainText('tek taraf sayılıyor'); await page.waitForTimeout(700)
  await page.goto('/modul/sorumluluk'); await expect(page.getByTestId('kusur-bekleyen')).toHaveCount(0); await expect(page.getByLabel('Sorumluluk tablosu').getByRole('row').filter({ hasText: 'Müteahhit firma' })).toHaveCount(1); await ekran(page, 'kt-birlesik')
  await kutu.getByRole('button', { name: /: ayır$/ }).click(); await expect(page.getByTestId('kusur-bekleyen')).toBeVisible()
})
