import type { CaseData } from '@/model/case'

/** Görevlendiren mahkemenin tam adı: "ANKARA 3 AĞIR CEZA MAHKEMESİ". İl seçilmemişse yazılmaz (kaza ilinden alınmaz). */
export const mahkemeTamAdi = (d: CaseData['dosya'] | undefined): string =>
  [String(d?.mahkemeIli ?? '').trim().toLocaleUpperCase('tr-TR'), d?.mahkemeNo, d?.mahkemeAdi].filter(Boolean).join(' ')

/** Kapak / rapor başlığı: mahkeme + rapor türü. "… İSTEMİ ÜZERİNE …" türleri çizgiyle ayrılır (yoksa "MAHKEMESİ MAHKEME İSTEMİ" okunur). */
export const raporBasligi = (d: CaseData['dosya'] | undefined): string =>
  [mahkemeTamAdi(d), d?.raporTuru].filter(Boolean).join(/İSTEMİ ÜZERİNE/.test(d?.raporTuru ?? '') ? ' – ' : ' ')
