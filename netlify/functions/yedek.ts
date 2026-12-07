import { handleYedek } from './_yedekCore'
import { filesKV } from './_casesStore'
import { casesKV, raporlarKV, secrets, settingsKV, usersKV } from './_usersStore'

/**
 * Yönetici yedeği (yalnız yönetici): GET ?islem=liste · POST ?islem=oku · GET/PUT ?islem=ek · POST ?islem=yaz · POST ?islem=bitir.
 * Tüm kalıcı veri (ayarlar, kullanıcılar + parola özetleri, kaza dosyaları, ekler, raporlar kütüğü, atamalar). Ayrıntı: _yedekCore.ts.
 */
export default async (req: Request) => handleYedek(req, { ayarlar: settingsKV(), kullanicilar: usersKV(), dosyalar: casesKV(), raporlar: raporlarKV(), ekler: filesKV() }, secrets())
