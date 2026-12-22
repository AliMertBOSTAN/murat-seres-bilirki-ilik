/**
 * "Seresler Bilirkişilik Sistemi nasıl kullanılır?" rehberinin metinleri. Sıra menü sırasıdır.
 * Hedefler sayfalardaki data-rehber / data-testid / id işaretleridir; bir sayfanın düzeni değişince buradaki seçici de güncellenmelidir.
 * Bölüm numarası yazılmaz ({menu:/yol} kullanılır); kartın kendi üstünde yazan parça numaraları ("4. Nedensellik derecesi") yazılabilir.
 */
import type { RehberBolumu } from './tipler'
import { BASLANGIC, DOSYA } from './icerikDosya'
import { RAPOR } from './icerikRapor'
import { MODULLER } from './icerikModul'
import { KONTROL, YONETICI } from './icerikCikti'

export const REHBER: RehberBolumu[] = [...BASLANGIC, ...DOSYA, ...RAPOR, ...MODULLER, ...KONTROL, ...YONETICI]
