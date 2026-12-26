/**
 * Yazdırma koruması (test kullanıcısı / personel).
 *
 * Tarayıcının yazdırma komutu (Ctrl+P, menü › Yazdır) engellenemez ve beklenemez. Bu yüzden korumalı oturumda gövdede
 * hep `cikti-korumali` sınıfı durur; yazdırma CSS'i (src/index.css) bu durumda uygulamayı gizleyip yalnız
 * "Rapor çıktısı için PDF / Yazdır düğmesini kullanın" uyarısını basar. Rapor YALNIZ sunucu çıktıyı onayladıktan
 * (POST /api/usage ya da SURET izni) hemen sonra, `onayliYazdir` ile basılır:
 *   1. `cikti-onayli` sınıfı eklenir, 2. window.print(), 3. `afterprint` gelince sınıf kaldırılır.
 * `afterprint` hiç gelmezse (bazı mobil tarayıcılar) sınıf güvenlik süresi sonunda yine kaldırılır.
 * Not: istemci tarafı önlemdir; geliştirici araçlarıyla DOM'u değiştiren kullanıcıyı durduramaz (sunucu sayacı ve
 * rapor kütüğü asıl güvencedir).
 */
export const KORUMALI = 'cikti-korumali'
export const ONAYLI = 'cikti-onayli'
/** `afterprint` gelmezse onayın en geç kalkacağı süre */
export const ONAY_SURESI_MS = 60_000

let bitir: (() => void) | null = null

/** Korumalı oturum sınıfını gövdeye işler (AppShell). */
export function korumaUygula(korumali: boolean) {
  document.body.classList.toggle(KORUMALI, korumali)
  if (!korumali) onayiKaldir()
}

/**
 * Rapordan bağımsız ek sayfa (ör. istatistik karşılaştırması): uygulama gizlenir, yalnız gövdedeki `.ek-cikti` basılır. Rapor bu yolla
 * basılamadığından korumalı oturumda da çalışır ve rapor hakkından düşmez. `ad`: tarayıcının önerdiği PDF dosya adı.
 */
export const EK_BASKI = 'ek-baski'
export function ekSayfaYazdir(ad: string, sonra?: () => void) {
  const eskiAd = document.title
  document.body.classList.add(EK_BASKI)
  document.title = ad
  let bitti = false
  const kapat = () => {
    if (bitti) return
    bitti = true
    window.clearTimeout(zamanlayici)
    window.removeEventListener('afterprint', kapat)
    document.body.classList.remove(EK_BASKI)
    document.title = eskiAd
    sonra?.()
  }
  const zamanlayici = window.setTimeout(kapat, ONAY_SURESI_MS)
  window.addEventListener('afterprint', kapat)
  window.print()
}

/** Şu an süren yazdırma sunucu onaylı mı? */
export const onayliMi = () => document.body.classList.contains(ONAYLI)

export function onayiKaldir() {
  bitir?.()
}

/**
 * Sunucu onayından hemen sonra çağrılır (damga DOM'a işlenmiş olmalı: flushSync): onay sınıfını ekler, yazdırır;
 * yazdırma bitince onayı kaldırır ve `sonra`yı çağırır (ör. damgayı temizle).
 */
export function onayliYazdir(sonra?: () => void) {
  onayiKaldir()
  const body = document.body
  body.classList.add(ONAYLI)
  const zamanlayici = window.setTimeout(() => kapat(), ONAY_SURESI_MS)
  const kapat = () => {
    window.clearTimeout(zamanlayici)
    window.removeEventListener('afterprint', kapat)
    body.classList.remove(ONAYLI)
    if (bitir === kapat) bitir = null
    sonra?.()
  }
  bitir = kapat
  window.addEventListener('afterprint', kapat)
  window.print()
}
