/**
 * Veri Girişi'nde numarasız başlık: "2.3-HAVA DURUMU" → "HAVA DURUMU", "1.7a-KONUM" → "KONUM",
 * "10.1. OLUŞ ŞEKLİ" → "OLUŞ ŞEKLİ", "2–3. Gün, Hava ve Yol Elemanları" → "Gün, Hava ve Yol Elemanları".
 * Numaralar Excel şablonunun iki ayrı sayfasından geliyordu ve kartlardaki numaralarla uyuşmuyordu (17.12.2026).
 */
export const numarasiz = (l: string): string =>
  String(l ?? '').replace(/^\s*\d+[a-z]?(?:[.–-]\d+[a-z]?)*\.?\s*[-–·.)]?\s*/i, '').replace(/\s+/g, ' ').trim() || String(l ?? '').trim()
