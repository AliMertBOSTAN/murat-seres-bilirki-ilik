/**
 * Cihazın ŞU ANKİ konumu (navigator.geolocation). Bilirkişi çoğu zaman kaza yerinde değildir; bu yalnız olay
 * yerindeyken (keşif) kullanılacak isteğe bağlı bir kısayoldur. Konum hiçbir sunucuya gönderilmez; dosyaya yazılır.
 */
import { cihazKonumuHatasi, yuvarla6 } from '@/engine/adres'

export interface CihazKonumu { lat: number; lon: number; dogruluk: number }

export function cihazKonumuAl(zamanAsimiMs = 15000): Promise<CihazKonumu> {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) return reject(new Error(cihazKonumuHatasi(-1)))
    if (typeof navigator === 'undefined' || !navigator.geolocation) return reject(new Error(cihazKonumuHatasi(0)))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: yuvarla6(p.coords.latitude), lon: yuvarla6(p.coords.longitude), dogruluk: Math.round(p.coords.accuracy) }),
      (e) => reject(new Error(cihazKonumuHatasi(e.code))),
      { enableHighAccuracy: true, timeout: zamanAsimiMs, maximumAge: 0 },
    )
  })
}
