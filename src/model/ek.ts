/**
 * Ek (fotoğraf / kroki / tutanak / belge) üst verisi. İçerik (Blob) IndexedDB `blobs` tablosunda, aynı `id` ile;
 * sunucu yedeği /api/case-files (u/<kullanıcı>/f/<dosya>/<ek>). Yeni alanların hepsi isteğe bağlıdır: eski dosyalar
 * ve Excel şablonu (lib/veriSablonu) bu alanlar olmadan çalışır.
 */
export interface EkMeta {
  id: string
  /** Özgün dosya adı (görsel küçültülüp JPEG'e çevrilse de ad korunur) */
  name: string
  /** Saklanan içeriğin MIME türü (küçültülen görsellerde image/jpeg) */
  type: string
  /** Saklanan içeriğin bayt boyutu */
  size: number
  /** Eski CaseData.ekler alanı (kullanılmıyor) */
  factorId?: string
  /** Rapordaki alt yazı */
  aciklama?: string
  /** Rapora eklensin mi? Tanımsızsa: görsellerde evet, diğer dosyalarda hayır */
  raporaEkle?: boolean
  /** Görsel piksel boyutu (DOCX'te en-boy oranı için) */
  w?: number
  h?: number
}
