/**
 * Giriş ekranındaki "Hesabınız yok mu?" WhatsApp iletişimi. Varsayılanlar tek yerde; yönetici Ayarlar › Genel › İletişim'den
 * değiştirip yayınlayabilir (Settings.iletisim). Giriş ekranı oturumdan önce açıldığından, yayımlı değer `settings-get`ten
 * (kimlik doğrulamasız) okunur; okunamazsa son eşitlenen yerel ayar, o da yoksa buradaki varsayılan kullanılır.
 */
export interface IletisimAyar {
  /** Görünen telefon (ör. "0505 489 63 97"); wa.me bağlantısı bundan üretilir. */
  telefon: string
  /** Yeni hesap / fiyat bilgisi için hazır WhatsApp mesajı. */
  mesaj: string
  /** Pasif / süresi dolmuş / PDF hakkı bitmiş hesap için hazır mesaj. */
  yenidenMesaj: string
}

export const ILETISIM_VARSAYILAN: IletisimAyar = {
  telefon: '0505 489 63 97',
  mesaj: 'Merhaba, SERESLER Bilirkişilik Sistemi için hesap açma ve fiyatlandırma hakkında bilgi almak istiyorum.',
  yenidenMesaj: 'Merhaba, SERESLER Bilirkişilik Sistemi hesabımı yeniden etkinleştirmek / ek rapor hakkı almak istiyorum.',
}

/** Eksik / boş alanlar varsayılandan tamamlanır. */
export function iletisimBirlestir(p: Partial<IletisimAyar> | null | undefined): IletisimAyar {
  const t = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v : d)
  return { telefon: t(p?.telefon, ILETISIM_VARSAYILAN.telefon), mesaj: t(p?.mesaj, ILETISIM_VARSAYILAN.mesaj), yenidenMesaj: t(p?.yenidenMesaj, ILETISIM_VARSAYILAN.yenidenMesaj) }
}

/**
 * Telefonu wa.me'nin istediği uluslararası rakam dizisine çevirir (Türkiye varsayılan):
 * "0505 489 63 97" → "905054896397" · "+90 505…" / "0090 505…" → "90505…" · "505 489 63 97" → "905054896397".
 */
export function waNumara(telefon: string): string {
  let d = telefon.replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  else if (d.startsWith('0')) d = `90${d.slice(1)}`
  else if (d.length === 10 && d.startsWith('5')) d = `90${d}`
  return d
}

/** `https://wa.me/<numara>?text=<url-kodlu mesaj>`; mesaj boşsa `text` eklenmez. */
export function whatsappBaglanti(telefon: string, mesaj?: string): string {
  const m = mesaj?.trim()
  return `https://wa.me/${waNumara(telefon)}${m ? `?text=${encodeURIComponent(m)}` : ''}`
}

/** Giriş reddi / oturum kapanışı hesap engelinden mi (pasif, süre, PDF sınırı)? Öyleyse "yeniden etkinleştir" iletişimi gösterilir. */
export function hesapEngeliMi(mesaj: string | null | undefined): boolean {
  return !!mesaj && /pasif|süresi doldu|sınır/i.test(mesaj)
}
