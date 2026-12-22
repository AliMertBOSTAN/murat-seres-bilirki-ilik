import { test, expect, type Page } from '@playwright/test'

/**
 * Hazır mütalaa: yolcu ve yaya kartlarında seçim yapıldıkça metin gelir ve değişir; özne kişinin adı, araç kartında plakadır
 * (Veri Girişi'nde ad / plaka değişince metin de değişir).
 */
async function login(page: Page) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi')
  await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}
const menu = (page: Page) => page.locator('aside nav')
const alan = (page: Page, yol: string) => page.locator(`[id="alan-${yol}"]`).locator('input, textarea').first()

test('yaya ve yolcu kartında hazır mütalaa seçimle gelir ve değişir; ad ve plaka metne girer, Veri Girişi değişince güncellenir', async ({ page }) => {
  await login(page)
  await menu(page).locator('a[href="/dosya/veri"]').first().click()
  // Araç plakası, yaya ve yolcu adı
  await page.getByRole('tab', { name: /^Araçlar/ }).click()
  await alan(page, 'araclar[].plaka').fill('06 ABC 123')
  await page.getByRole('tab', { name: /^Yayalar/ }).click()
  await page.getByRole('button', { name: '+ Ekle' }).click()
  await alan(page, 'yayalar[].adSoyad').fill('Mehmet DEMİR')
  await alan(page, 'yayalar[].giysi').fill('Koyu renk mont')
  await page.getByRole('tab', { name: /^Yolcular/ }).click()
  await page.getByRole('button', { name: '+ Ekle' }).click()
  await alan(page, 'yolcular[].adSoyad').fill('Ayşe KAYA')

  // Yaya kartı: seçim yapıldıkça metin gelir ve değişir
  await menu(page).locator('a[href^="/analiz/yaya"]').first().click()
  const yaya = page.locator('[id="kart-yaya.yayanin-giysi-rengi-0"]'), yayaMetin = yaya.getByLabel('Mütalaa')
  await yaya.scrollIntoViewIfNeeded()
  await expect(yayaMetin).toHaveValue('')
  await yaya.getByRole('button', { name: 'Katkı sağlayıcı', exact: true }).click()
  await expect(yayaMetin).toHaveValue(/^Yaya Mehmet DEMİR’in giysi rengi incelenmiştir\. Dosya kapsamında kaydedilen bilgiler: giysi özelliği “Koyu renk mont”\. Yaya Mehmet DEMİR’in giysi renginin olayın oluşumuna katkı sağlayan/)
  await expect(yaya.getByTestId('mutalaa-uyari')).toContainText('İnceleme Durumu seçilmedi')
  await yaya.getByRole('button', { name: 'Var', exact: true }).click()
  await expect(yayaMetin).toHaveValue(/^Yaya Mehmet DEMİR’in giysi rengi yönünden yapılan incelemede kayıt veya bulgu bulunduğu kaydedilmiştir\./)
  await yaya.getByTestId('mutalaa').getByRole('button', { name: 'ayrıntılı' }).click()
  await expect(yayaMetin).toHaveValue(/Nedensellik derecesi “Katkı sağlayıcı” olarak belirlenmiştir\./)
  await expect(yayaMetin).not.toHaveValue(/somut tespitler/)
  await yaya.getByTestId('ortak-tespit-ac').click()
  await page.getByTestId('ortak-liste').getByRole('textbox').fill('Kamera kaydında yaya görülmektedir')
  await page.getByTestId('ortak-liste').getByRole('textbox').press('Enter')
  await expect(yayaMetin).toHaveValue(/İncelemede kaydedilen somut tespitler: “Kamera kaydında yaya görülmektedir”\./)
  await yaya.getByTestId('ortak-tedbir-ac').click()
  await page.getByTestId('ortak-liste').getByRole('textbox').fill('Reflektif yelek')
  await page.getByTestId('ortak-liste').getByRole('textbox').press('Enter')
  await expect(yayaMetin).toHaveValue(/Tedbir yönünden kaydedilen maddeler: “Reflektif yelek”\./)
  // Derece kaldırılınca derece cümlesi gider
  await yaya.getByRole('button', { name: 'Katkı sağlayıcı', exact: true }).click()
  await expect(yayaMetin).not.toHaveValue(/Nedensellik derecesi|katkı sağlayan/)
  await expect(yayaMetin).toHaveValue(/fark edilebilirliğiyle ilişkisi/)

  // Yolcu kartı
  await menu(page).locator('a[href^="/analiz/yolcu"]').first().click()
  const yolcu = page.locator('[id="kart-yolcu.yolcunun-emniyet-kemeri-0"]'), yolcuMetin = yolcu.getByLabel('Mütalaa')
  await yolcu.scrollIntoViewIfNeeded()
  await expect(yolcuMetin).toHaveValue('')
  await yolcu.getByRole('button', { name: 'Yok', exact: true }).click()
  await expect(yolcuMetin).toHaveValue(/^Yapılan incelemede yolcu Ayşe KAYA’nın emniyet kemeri kullanımının bulunmadığı kaydedilmiştir\..*sonucunun ağırlığına etkisi/)
  await yolcu.getByRole('button', { name: 'Davranış', exact: true }).click()
  await expect(yolcuMetin).toHaveValue(/^Yolcu Ayşe KAYA’nın emniyet kemeri kullanımı yönünden yapılan incelemede durum “Davranış” olarak kaydedilmiştir\./)
  await yolcu.getByRole('button', { name: 'Bağ yok', exact: true }).click()
  await expect(yolcuMetin).toHaveValue(/Yolcu Ayşe KAYA’nın emniyet kemeri kullanımının olayın oluşumuyla teknik bağlantısı tespit edilmemiş/)

  // Araç kartı: plaka
  await menu(page).locator('a[href^="/analiz/grup/arac-st02"]').first().click()
  const arac = page.locator('[id="kart-arac-st02.arac-fren-sistemleri-0"]'), aracMetin = arac.getByLabel('Mütalaa')
  await arac.scrollIntoViewIfNeeded()
  await arac.getByRole('button', { name: 'Bağ yok', exact: true }).click()
  await expect(aracMetin).toHaveValue(/^06 ABC 123 plakalı aracın fren sistemi incelenmiştir\. 06 ABC 123 plakalı aracın fren sisteminin olayın oluşumuyla/)

  // Ad ve plaka değişince metin de değişir; ad silinince sıra numarasına döner
  await menu(page).locator('a[href="/dosya/veri"]').first().click()
  await page.getByRole('tab', { name: /^Araçlar/ }).click()
  await alan(page, 'araclar[].plaka').fill('34 XY 4567')
  await page.getByRole('tab', { name: /^Yolcular/ }).click()
  await alan(page, 'yolcular[].adSoyad').fill('Elif GÜL')
  await page.getByRole('tab', { name: /^Yayalar/ }).click()
  await alan(page, 'yayalar[].adSoyad').fill('')
  await menu(page).locator('a[href^="/analiz/yolcu"]').first().click()
  await expect(page.locator('[id="kart-yolcu.yolcunun-emniyet-kemeri-0"]').getByLabel('Mütalaa')).toHaveValue(/Yolcu Elif GÜL’ün emniyet kemeri kullanımının olayın oluşumuyla/)
  await menu(page).locator('a[href^="/analiz/yaya"]').first().click()
  await expect(page.locator('[id="kart-yaya.yayanin-giysi-rengi-0"]').getByLabel('Mütalaa')).toHaveValue(/^1\. yayanın giysi rengi yönünden/)
  await menu(page).locator('a[href^="/analiz/grup/arac-st02"]').first().click()
  await expect(page.locator('[id="kart-arac-st02.arac-fren-sistemleri-0"]').getByLabel('Mütalaa')).toHaveValue(/^34 XY 4567 plakalı aracın fren sistemi/)

  // Rapor önizlemede kartla aynı metin
  await menu(page).getByRole('link', { name: /Rapor Önizleme/ }).click()
  await expect(page.locator('.belge')).toContainText('34 XY 4567 plakalı aracın fren sisteminin olayın oluşumuyla teknik bağlantısı tespit edilmemiş', { timeout: 20000 })
  await expect(page.locator('.belge')).toContainText('Yolcu Elif GÜL’ün emniyet kemeri kullanımının olayın oluşumuyla teknik bağlantısı tespit edilmemiş')
})
