/**
 * Yeni sürüm yayınlandığında açık sekmeler eski, artık var olmayan parça dosyalarını (assets/*-hash.js) ister.
 * Bu durumda sayfa bir kez yenilenir (en fazla 30 sn'de bir; sonsuz döngü olmaz).
 */
const ANAHTAR = 'seres-surum-yenileme'

export function parcaHatasi(e: unknown): boolean {
  const m = String((e as Error)?.message ?? e)
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Expected a JavaScript.*module script|ChunkLoadError/i.test(m)
}

/** Yeniler ve true döner; son 30 sn içinde zaten yenilendiyse false (hata ekranı gösterilsin). */
export function surumYenile(): boolean {
  try {
    const son = Number(sessionStorage.getItem(ANAHTAR) ?? 0)
    if (Date.now() - son < 30_000) return false
    sessionStorage.setItem(ANAHTAR, String(Date.now()))
  } catch { /* depolama kapalı: yine de bir kez dene */ }
  window.location.reload()
  return true
}

/** Vite'ın önyükleme hatası (modulepreload) */
export function surumYenilemeDinle() {
  window.addEventListener('vite:preloadError', (ev) => { ev.preventDefault(); surumYenile() })
}
