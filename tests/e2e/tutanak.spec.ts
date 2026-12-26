import { test, expect, type Page } from '@playwright/test'

/** Rapor türü "kaza tutanağı" seçilince sistemin düzeni değişir; geri alınınca bilirkişi raporu düzeni aynen gelir. */
const TUR = 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI'
async function login(page: Page) {
  await page.goto('/giris')
  await page.getByLabel('Kullanıcı adı').fill('bilirkisi')
  await page.getByLabel('Parola').fill('seres123')
  await page.getByRole('button', { name: 'Giriş', exact: true }).click()
  await page.waitForURL(/\/dosya\/giris$/)
}

test('kaza tutanağı: giriş alanları, menü, veri girişi, önizleme ve geri dönüş', async ({ page }) => {
  const hatalar: string[] = []
  page.on('pageerror', (e) => hatalar.push(e.message))
  await login(page)
  await page.getByRole('button', { name: /Örnek dosyayı yükle/ }).click()
  const kimlik = page.locator('[data-rehber="dosya-kimligi"]'), menu = page.locator('aside nav'), tur = page.getByLabel('Rapor türü', { exact: true })
  await expect(kimlik.getByText('Mahkeme no')).toBeVisible()
  const oncekiMenu = await menu.getByRole('link').allInnerTexts()

  await tur.selectOption(TUR)
  await expect(kimlik.getByText('Mahkeme no')).toHaveCount(0)
  await expect(kimlik.getByText('Personel adı (bilirkişi)')).toHaveCount(0)
  await expect(kimlik.getByLabel('Mahalle / köy')).toHaveCount(0)
  await kimlik.getByLabel('Trafik büro müdürlüğü', { exact: true }).click()
  await page.getByRole('option', { name: 'AYAŞ TRAFİK BÜRO MÜDÜRLÜĞÜ' }).click()
  await kimlik.getByLabel('Tutanağı dolduran personel', { exact: true }).fill('Deneme Personel')
  await kimlik.getByLabel('Personel sicil no', { exact: true }).fill('4455')
  await kimlik.getByLabel('Tutanak no', { exact: true }).fill('2026/17')
  await page.screenshot({ path: 'test-results/tutanak-giris.png', fullPage: true })
  const baglantilar = await menu.getByRole('link').allInnerTexts()
  for (const x of [/Giriş ve Kapak/, /Veri Girişi/, /Kavşak/, /İz Analizi/, /Kemer/, /Güneş/, /Tutanak Önizleme/]) expect(baglantilar.some((b) => x.test(b)), String(x)).toBe(true)
  expect(baglantilar.filter((b) => /Kaçınma|Kusur|Suçun|Sonuç Özeti|Normatif/.test(b))).toEqual([])

  await menu.getByRole('link', { name: /Veri Girişi/ }).click()
  await expect(page.getByText('Etiket seti:')).toHaveCount(0)
  await expect(page.getByLabel('Mahalle / köy').first()).toBeVisible()

  await expect(page.getByText('Taraflar ve Görevlendirme', { exact: true })).toHaveCount(0)
  // Hesap modülleri isteğe bağlı: formlar ve İzler sekmesi açık, sonuç bağlantısı açık bir sayfaya gider
  await page.getByRole('tab', { name: /İzler/ }).or(page.getByRole('button', { name: /^İzler/ })).first().click()
  await expect(page.locator('#iz-veri')).toBeVisible()
  await page.getByRole('tab', { name: /Sürücü/ }).or(page.getByRole('button', { name: /^Sürücü/ })).first().click()
  await page.getByLabel('Personel kanaati').or(page.getByLabel('Bilirkişi kanaati')).first().selectOption('Kullanılmadı')
  await expect(page.getByText('Personel kanaati').first()).toBeVisible()
  await page.locator('#gfh-veri').getByRole('link', { name: /Sonuçlar ve detay/ }).click()
  await page.waitForURL(/\/modul\//)
  await menu.getByRole('link', { name: /Tutanak Önizleme/ }).click()
  const belge = page.locator('.belge')
  await expect(belge.getByTestId('tutanak-baslik')).toContainText('AYAŞ TRAFİK BÜRO MÜDÜRLÜĞÜ')
  await expect(belge).toContainText('Deneme Personel')
  await expect(belge).not.toContainText(/mahkeme|bilirkişi|kusur|mütalaa/i)
  // Modül sonucu yalnız işaretlenirse yazılır
  const moduller = page.getByTestId('tutanak-modulleri')
  await expect(moduller.getByRole('checkbox', { checked: true })).toHaveCount(0)
  await moduller.getByText(/Emniyet Kemeri/).click()
  await expect(belge).toContainText('Personel kanaati')
  // Metin hiçbir sayfada kâğıdın altına taşmaz
  const tasan = await page.locator('.belge .a4').evaluateAll((xs) => xs.filter((x) => x.scrollHeight > x.clientHeight + 2).length)
  expect(tasan).toBe(0)
  await page.screenshot({ path: 'test-results/tutanak-onizleme.png', fullPage: true })
  const [indirilen] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /DOCX/ }).first().click()])
  expect(indirilen.suggestedFilename()).toBe('2026_17.docx')

  await menu.getByRole('link', { name: /Giriş ve Kapak/ }).click()
  await tur.selectOption('BİLİRKİŞİ RAPORUDUR')
  await expect(kimlik.getByText('Mahkeme no')).toBeVisible()
  await expect(kimlik.getByText('Trafik büro müdürlüğü')).toHaveCount(0)
  expect(await menu.getByRole('link').allInnerTexts()).toEqual(oncekiMenu)

  // Rapora çevir: aynı dosya bilirkişi raporu olur, Taraflar ve Görevlendirme açılır ve doldurulur; tutanağa dönüş bilgi kaybettirmez
  await tur.selectOption(TUR)
  await page.getByTestId('rapora-cevir').click()
  await page.waitForURL(/\/dosya\/veri/)
  await expect(page.getByText('Etiket seti:')).toBeVisible()
  const uzmanlik = page.locator('[id="alan-gorevlendirme.konu"]').locator('input, textarea').first()
  await uzmanlik.fill('Çevrilen dosyanın konusu')
  await menu.getByRole('link', { name: /Giriş ve Kapak/ }).click()
  await expect(tur).toHaveValue('BİLİRKİŞİ RAPORUDUR')
  await tur.selectOption(TUR)
  await expect(kimlik.getByLabel('Tutanağı dolduran personel', { exact: true })).toHaveValue('Deneme Personel')
  await menu.getByRole('link', { name: /Tutanak Önizleme/ }).click()
  await expect(belge).not.toContainText('Çevrilen dosyanın konusu')
  await page.getByTestId('rapora-cevir').click()
  await expect(uzmanlik).toHaveValue('Çevrilen dosyanın konusu')
  expect(hatalar).toEqual([])
})
