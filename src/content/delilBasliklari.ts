/**
 * Genel delil kodlarının ilgili olduğu başlıklar (kart kimlikleri). Kartta yalnız o başlığın kodları görünür; ötekiler
 * "+ Delil kodu ekle" ile aranır. Yönetici Ayarlar › Delil Kodları › İlgili başlıklar'dan değiştirir (evidenceOverrides.*.kartlar).
 * ST-02 kartlarının kendi kodları (bölüm 8) bilgi bankasındadır; burada yalnız genel listenin eşlemesi vardır.
 */
const Y = (...x: string[]) => x.map((k) => `yol-elemanlari.${k}`)
const SAAT = 'yol-cevre.saat-dakika'

export const DELIL_KARTLARI: Record<string, string[]> = {
  'ÇEV-01': Y('hava-durumu'),
  'ÇEV-02': [...Y('gun-durumu', 'yolda-aydinlatma-durumu'), SAAT],
  'ÇEV-03': Y('hava-durumu', 'kor-nokta-ve-gorus-engelleri', 'gorus-mesafesi-ve-gorulebilirlik-alani'),
  'ÇEV-04': Y('trafik-isaret-levhalari'),
  'ÇEV-05': Y('gecici-sonradan-degisen-olay-yeri-durumu'),
  'ÇEV-KUL-01': Y('yolun-cevre-ozelligi', 'cevre-ve-diger-ozellikler', 'kor-nokta-ve-gorus-engelleri'),
  'ZMN-KYN-02': [SAAT],
  'YOL-01': Y('yolun-sinifi'),
  'YOL-02': Y('yolun-tipi', 'yolun-akis-yonu', 'yolun-yapi-ozelligi'),
  'YOL-03': Y('yolun-serit-sayisi'),
  'YOL-04': Y('yolun-yatay-egimi', 'yolun-dikey-egimi', 'egimli-yol', 'virajli-yol'),
  'YOL-05': Y('yolun-platformu', 'yol-kenari-guvenlik-alani'),
  'YOL-06': Y('yolun-kaplama-cinsi', 'yolun-yuzeyi'),
  'YOL-07': Y('kazaya-etki-eden-yol-yuzey-hatalari', 'drenaj-ve-su-tahliyesi'),
  'YOL-08': Y('yolun-serit-cizgisi', 'dur-cizgisi-yol-ver-cizgisi-diger-yatay-isaretlemeler'),
  'YOL-09': Y('trafik-isaret-levhalari', 'isikli-ve-sesli-uyarilar', 'isikli-kontrollu-yol-alan'),
  'YOL-10': Y('yolda-aydinlatma-durumu'),
  'YOL-11': Y('yolda-calisma', 'yolda-calisma-isaretleme'),
  'YOL-12': Y('kor-nokta-ve-gorus-engelleri', 'yol-kenari-guvenlik-alani'),
  'YOL-13': Y('yolun-kesitsel-yapisal-duzeni'),
  'YOL-ELM-01': Y('yol-elemanlari', 'yol-kenari-guvenlik-alani'),
  'YOL-ÖZL-01': Y('karakteristik-yol-yapisi', 'kazanin-meydana-geldigi-yerin-konumu'),
  'YÜZ-01': Y('yolun-yuzeyi'),
  'TRF-01': Y('cevre-ve-diger-ozellikler'),
  'TRF-02': Y('yolun-akis-yonu'),
  'ÇRP-01': Y('kaza-yeri-isaretleme', 'olay-yeri-olcu-ve-referans-sistemi'),
  'KON-01': Y('kaza-yeri-isaretleme', 'olay-yeri-olcu-ve-referans-sistemi'),
  'SNY-01': Y('kavsak-yapisi-ve-kavsak-kontrolu', 'isikli-kontrollu-yol-alan'),
  'GRŞ-01': Y('kor-nokta-ve-gorus-engelleri', 'gorus-mesafesi-ve-gorulebilirlik-alani'),
  'GRŞ-02': [...Y('gorus-mesafesi-ve-gorulebilirlik-alani'), 'surucu.suruculerin-araclara-gore-gorus-mesafesi'],
  'GRŞ-03': [...Y('gorus-mesafesi-ve-gorulebilirlik-alani'), 'surucu.suruculerin-araclara-gore-gorus-mesafesi'],
  'GRŞ-04': Y('gorus-mesafesi-ve-gorulebilirlik-alani', 'yolda-aydinlatma-durumu'),
  'BKM-KYT-01': Y('kazaya-etki-eden-yol-yuzey-hatalari', 'yolda-aydinlatma-durumu'),
  'YÇL-01': Y('yolda-calisma'),
  'YÇL-İŞR-01': Y('yolda-calisma-isaretleme'),
  'GÇT-01': Y('gecitler'),
  'RSK-01': Y('kaza-mahalli-veri-yeterliligi-ve-rekonstruksiyon-siniri'),
  'ETS-01': Y('kaza-mahalli-veri-yeterliligi-ve-rekonstruksiyon-siniri', 'hiz-siniri-ve-hiz-rejimi'),
  'HIZ-01': Y('hiz-siniri-ve-hiz-rejimi'),
  'GÖZ-01': Y('kaza-mahalli-veri-yeterliligi-ve-rekonstruksiyon-siniri'),
  'SIN-01': Y('kaza-mahalli-veri-yeterliligi-ve-rekonstruksiyon-siniri'),
  'ST02-04': Y('kaza-mahalli-veri-yeterliligi-ve-rekonstruksiyon-siniri'),
  'ST02-11': ['surucu.surucu-reaksiyon-suresi'],
}

/** Kendi delil listesi olmayan (eski şablonlu) kart → aynı konudaki ST-02 kartı: onun kodları da ilgili sayılır */
export const DELIL_ES_KART: Record<string, string> = {
  'surucu.emniyet-kemeri': 'arac-st02.aracin-emniyet-kemeri',
  'yolcu.yolcunun-emniyet-kemeri': 'arac-st02.aracin-emniyet-kemeri',
  'yolcu.yolcunun-bulundugu-arac': 'arac-st02.yolcu-adedi',
}
