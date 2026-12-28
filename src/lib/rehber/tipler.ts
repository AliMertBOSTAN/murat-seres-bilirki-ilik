/** "Nasıl kullanılır?" rehberi: her bölüm bir sayfayı, her adım o sayfadaki bir yeri anlatır. Metinler icerik.ts'te. */
export interface RehberAdimi {
  /** Vurgulanacak yerin CSS seçicisi (tercihen [data-rehber="…"]). Yoksa anlatım kartı ortada durur. İlk GÖRÜNÜR eşleşme kullanılır. */
  hedef?: string
  baslik: string
  /** Kısa anlatım. **kalın** ve satır sonu desteklenir; {menu:/yol} o sayfanın menüdeki güncel numaralı adına çevrilir. */
  metin: string
  /** Tek cümlelik öneri ya da sık yapılan hata */
  ipucu?: string
  /** Bölümün yolundan farklıysa (ör. '/dosya/veri#yayalar[0].adSoyad' ile başka sekme) */
  yol?: string
  /** Veri girişi rolünde ekranda olmayan yer: adım o role gösterilmez */
  veriGirisindeYok?: boolean
  /** Vatandaş sorgu hizmeti kapalıyken ekranda olmayan yer: adım yalnız hizmet açıkken gösterilir */
  sorguAcikken?: boolean
}
export interface RehberBolumu {
  id: string
  /** Bölümler listesinin alt başlığı */
  grup: 'Başlangıç' | 'Dosya' | 'Rapor' | 'Modüller' | 'Kontrol ve Çıktı' | 'Yönetici'
  /** Menüde karşılığı varsa ekranda menüdeki numaralı ad gösterilir; buraya numara yazılmaz */
  baslik: string
  /** Listede görünen tek cümle: bu bölümde ne öğrenilir */
  ozet: string
  yol: string
  /** Modül sayfasıysa modül kimliği (modül kapalıysa bölüm gösterilmez) */
  modul?: string
  /** 'yonetici': yalnız yönetici görür. 'veri-girisi': yalnız veri girişi rolü. Boşsa yola yetkisi olan herkes. */
  yalniz?: 'yonetici' | 'veri-girisi'
  adimlar: RehberAdimi[]
}
