import { describe, expect, it } from 'vitest'
import { ILLER, getIlceler } from '@/data/reference'
import {
  adresBirlestir, adresGuncelle, adresElleMi, tamAdresBirlestir, noBicimle, aramaFiltrele, secenekEslestir, ilceEslestir, mahalleEslestir,
  dereceCoz, koordinatCiftiCoz, koordinatDenetle, derece6, cihazKonumuHatasi, nominatimAdresCoz, aramaSorgusu, adresAyarBirlestir, ADRES_AYAR_VARSAYILAN,
} from '@/engine/adres'
import { DEFAULT_SETTINGS, mergeSettings } from '@/store/settingsStore'
import { diffSettings } from '@/lib/settingsDiff'

describe('adres birleştirme', () => {
  it('cadde + no → 1.7 Adres; yalın sayıya "No:" eklenir, km / mevki olduğu gibi', () => {
    expect(adresBirlestir({ caddeSokak: 'Atatürk Bulvarı', noKmMevki: '120' })).toBe('Atatürk Bulvarı No: 120')
    expect(adresBirlestir({ caddeSokak: ' Ankara–Konya  yolu ', noKmMevki: 'km 12+300' })).toBe('Ankara–Konya yolu km 12+300')
    expect(adresBirlestir({ caddeSokak: 'Gül Sk.', noKmMevki: 5 })).toBe('Gül Sk. No: 5')
    expect(adresBirlestir({ noKmMevki: 'Kırkpınar mevkii' })).toBe('Kırkpınar mevkii')
    expect(adresBirlestir({})).toBe('')
    expect(noBicimle('12A')).toBe('No: 12A'); expect(noBicimle('5/1')).toBe('No: 5/1'); expect(noBicimle('No: 7')).toBe('No: 7')
  })

  it('adres yalnız boşsa ya da parçalardan oluşmuşsa güncellenir; elle yazılmış / eski adres korunur', () => {
    expect(adresGuncelle('', {}, { caddeSokak: 'Gül Sk.' })).toBe('Gül Sk.')
    expect(adresGuncelle('Gül Sk.', { caddeSokak: 'Gül Sk.' }, { caddeSokak: 'Gül Sk.', noKmMevki: '3' })).toBe('Gül Sk. No: 3')
    // eski dosya: yalnız adres metni var, parçalar yok → dokunulmaz
    expect(adresGuncelle('Köy hizmetleri misafir hanesi ', {}, { caddeSokak: 'Gül Sk.' })).toBeUndefined()
    // elle düzeltilmiş
    expect(adresGuncelle('Gül Sokak No 3 karşısı', { caddeSokak: 'Gül Sk.', noKmMevki: '3' }, { caddeSokak: 'Gül Sk.', noKmMevki: '4' })).toBeUndefined()
    expect(adresElleMi('Gül Sokak No 3 karşısı', { caddeSokak: 'Gül Sk.', noKmMevki: '3' })).toBe(true)
    expect(adresElleMi('Gül Sk. No: 3', { caddeSokak: 'Gül Sk.', noKmMevki: '3' })).toBe(false)
    expect(adresElleMi('Eski adres', {})).toBe(false)
  })

  it('tam adres önerisi', () => {
    expect(tamAdresBirlestir({ il: 'Ankara', ilce: 'Çankaya', mahalle: 'Kızılay Mahallesi', adres: 'Atatürk Bulvarı No: 120' })).toBe('Kızılay Mahallesi, Atatürk Bulvarı No: 120, Çankaya / Ankara')
    expect(tamAdresBirlestir({ il: 'Ankara' })).toBe('Ankara')
  })
})

describe('il / ilçe / mahalle arama ve eşleme', () => {
  it('Türkçe harf / aksan duyarsız süzme: önce baştan eşleşenler', () => {
    expect(aramaFiltrele(ILLER, 'istanbul')).toEqual(['İstanbul'])
    expect(aramaFiltrele(ILLER, 'IZMIR')).toEqual(['İzmir'])
    expect(aramaFiltrele(ILLER, 'cank')).toEqual(['Çankırı'])
    const k = aramaFiltrele(ILLER, 'ka')
    expect(k[0].startsWith('Ka')).toBe(true)
    expect(k).toContain('Afyonkarahisar') // içinde geçenler sonda
    expect(k.indexOf('Afyonkarahisar')).toBeGreaterThan(k.indexOf('Kars'))
    expect(aramaFiltrele(ILLER, '', 5)).toHaveLength(5)
  })
  it('ilçeler ile süzülür; ile göre filtrelenir', () => {
    const ankara = getIlceler('Ankara')
    expect(ankara).toContain('Çankaya')
    expect(getIlceler('Bolu')).not.toContain('Çankaya')
    expect(aramaFiltrele(ankara, 'golbasi')).toEqual(['Gölbaşı'])
    expect(getIlceler('olmayan il')).toEqual([])
  })
  it('yazılan değer listedeki ada çevrilir (eski Excel biçimleri dahil)', () => {
    expect(secenekEslestir(ILLER, 'ANKARA')).toBe('Ankara')
    expect(secenekEslestir(ILLER, 'Ankar')).toBeUndefined()
    expect(ilceEslestir('Ankara', getIlceler('Ankara'), 'Kazan')).toBe('Kahramankazan')
    expect(ilceEslestir('Ankara', getIlceler('Ankara'), '06 Gölbaşı')).toBe('Gölbaşı')
    expect(mahalleEslestir(['Kızılay Mahallesi', 'Akören Köyü', 'Yeni Mahallesi (Belde)'], 'KIZILAY MAH.')).toBe('Kızılay Mahallesi')
    expect(mahalleEslestir(['Kızılay Mahallesi', 'Akören Köyü'], 'akoren')).toBe('Akören Köyü')
    expect(mahalleEslestir(['Kızılay Mahallesi'], 'Bahçelievler')).toBeUndefined()
  })
})

describe('koordinat çözme ve denetim', () => {
  it('tek derece: virgül / nokta, derece işareti', () => {
    expect(dereceCoz('40,0186')).toBe(40.0186)
    expect(dereceCoz('40.0186°')).toBe(40.0186)
    expect(dereceCoz(' -3.5 ')).toBe(-3.5)
    expect(dereceCoz('40,')).toBeUndefined()
    expect(dereceCoz('40°01\'')).toBeUndefined()
    expect(dereceCoz('abc')).toBeUndefined()
    expect(dereceCoz('1.234,5')).toBeUndefined()
  })
  it('yapıştırılan çift', () => {
    expect(koordinatCiftiCoz('40.018600, 32.340400')).toEqual({ lat: 40.0186, lon: 32.3404 })
    expect(koordinatCiftiCoz('40,0186 32,3404')).toEqual({ lat: 40.0186, lon: 32.3404 })
    expect(koordinatCiftiCoz('40,0186;32,3404')).toEqual({ lat: 40.0186, lon: 32.3404 })
    expect(koordinatCiftiCoz('40,0186,32,3404')).toEqual({ lat: 40.0186, lon: 32.3404 })
    expect(koordinatCiftiCoz('40.0186° K, 32.3404° D')).toEqual({ lat: 40.0186, lon: 32.3404 })
    expect(koordinatCiftiCoz('33.9 S 18.4 E')).toEqual({ lat: -33.9, lon: 18.4 })
    expect(koordinatCiftiCoz('40,1')).toBeNull() // tek enlem, çift değil
    expect(koordinatCiftiCoz('95, 32')).toBeNull()
    expect(koordinatCiftiCoz('40.1234567, 32.9999999')).toEqual({ lat: 40.123457, lon: 33 })
  })
  it('aralık hatası ve Türkiye dışı uyarısı (enlem / boylam yer değiştirme)', () => {
    expect(koordinatDenetle(40, 32)).toEqual({})
    expect(koordinatDenetle(91, 32).hata).toMatch(/Enlem/)
    expect(koordinatDenetle(40, 181).hata).toMatch(/Boylam/)
    expect(koordinatDenetle(32.34, 40.01).uyari).toMatch(/yer değiştirmiş/)
    expect(koordinatDenetle(48.85, 2.35).uyari).toMatch(/dışında/)
    expect(koordinatDenetle(undefined, 32)).toEqual({})
  })
  it('6 ondalık gösterim', () => {
    expect(derece6(40.0186)).toBe('40,018600')
    expect(derece6(undefined)).toBe('')
  })
  it('cihaz konumu hata iletileri', () => {
    expect(cihazKonumuHatasi(1)).toMatch(/izni/)
    expect(cihazKonumuHatasi(2)).toMatch(/belirlenemedi/)
    expect(cihazKonumuHatasi(3)).toMatch(/zaman aşımı/)
    expect(cihazKonumuHatasi(-1)).toMatch(/https/)
    expect(cihazKonumuHatasi(0)).toMatch(/desteklemiyor/)
  })
})

describe('Nominatim yanıtı → adres alanları (yalnız yerel listeyle eşleşen il / ilçe)', () => {
  it('Ankara / Çankaya örneği', () => {
    const o = nominatimAdresCoz({ road: 'Atatürk Bulvarı', house_number: '120', suburb: 'Kızılay Mahallesi', town: 'Çankaya', province: 'Ankara', state: 'İç Anadolu Bölgesi', country_code: 'tr' }, ILLER, getIlceler)
    expect(o).toEqual({ il: 'Ankara', ilce: 'Çankaya', mahalle: 'Kızılay Mahallesi', caddeSokak: 'Atatürk Bulvarı', noKmMevki: '120' })
  })
  it('bilinmeyen il / ilçe yazılmaz; merkez ilçe il adıyla gelir', () => {
    expect(nominatimAdresCoz({ state: 'Bilinmeyen', road: 'X' }, ILLER, getIlceler)).toEqual({ caddeSokak: 'X' })
    expect(nominatimAdresCoz({ province: 'Ankara', county: 'Yokilçe' }, ILLER, getIlceler)).toEqual({ il: 'Ankara' })
    expect(nominatimAdresCoz({ province: 'Bolu', town: 'Bolu', village: 'Karacasu' }, ILLER, getIlceler)).toEqual({ il: 'Bolu', ilce: 'Merkez', mahalle: 'Karacasu' })
  })
  it('ileri arama sorgusu yalnız dolu parçalardan', () => {
    expect(aramaSorgusu({ caddeSokak: 'Atatürk Bulvarı', noKmMevki: '120', mahalle: 'Kızılay Mahallesi', ilce: 'Çankaya', il: 'Ankara' })).toBe('Atatürk Bulvarı 120, Kızılay Mahallesi, Çankaya, Ankara')
    expect(aramaSorgusu({ caddeSokak: 'D-100', noKmMevki: 'Kırkpınar mevkii', il: 'Sakarya' })).toBe('D-100, Sakarya')
    expect(aramaSorgusu({ serbest: 'Köy hizmetleri misafir hanesi', ilce: 'Ayaş', il: 'Ankara' })).toBe('Köy hizmetleri misafir hanesi, Ayaş, Ankara')
    expect(aramaSorgusu({})).toBe('')
  })
})

describe('yönetici ayarı: çevrimiçi adres arama', () => {
  it('varsayılan kapalı; eski kayıtlı ayarlar kapalı gelir; yalnız true açar', () => {
    expect(ADRES_AYAR_VARSAYILAN.cevrimiciArama).toBe(false)
    expect(DEFAULT_SETTINGS.adres.cevrimiciArama).toBe(false)
    expect(mergeSettings({}).adres).toEqual({ cevrimiciArama: false, egimHesabi: true })
    expect(mergeSettings({ adres: { cevrimiciArama: true, egimHesabi: true } }).adres.cevrimiciArama).toBe(true)
    expect(adresAyarBirlestir({ cevrimiciArama: 'evet' as unknown as boolean }).cevrimiciArama).toBe(false)
  })
  it('eğim hesabı varsayılan açık; yalnız yönetici kapatınca kapanır', () => {
    expect(adresAyarBirlestir(undefined).egimHesabi).toBe(true)
    expect(adresAyarBirlestir({ egimHesabi: false }).egimHesabi).toBe(false)
  })
  it('değişiklik yayın listesinde etiketli görünür', () => {
    const d = diffSettings(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, adres: { cevrimiciArama: true, egimHesabi: true } })
    expect(d.map((x) => x.label).join(' ')).toMatch(/Kaza yeri adresi ve konum/)
  })
})
