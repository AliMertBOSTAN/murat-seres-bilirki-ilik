/**
 * Veri Girişi başlıklarının tek biçimi (17.12.2026): numarasız, cümle düzeni (yalnız ilk harf büyük; kısaltmalar
 * büyük kalır), yazım hataları düzeltilmiş. İçerik dosyasındaki ham etiket (Excel'den) değişmez; ekranda bu biçim
 * kullanılır. Excel veri şablonu alan kodlarıyla çalıştığı için etkilenmez.
 */
import { numarasiz } from '@/lib/etiket'

/** Elle düzeltilen başlıklar (yazım hatası, anlaşılmaz ya da mükerrer ad) */
export const ETIKET_DUZELTME: Record<string, string> = {
  'bilirkisi.sicilNo': 'Bilirkişi sicil no',
  'gorevlendirme.dayanak': 'Görevlendirme / talep dayanağı',
  'gorevlendirme.sorular': 'Bilirkişiye yöneltilen sorular',
  'kazaYeri.tarih': 'Kaza tarihi',
  'kazaYeri.haftaninGunu': 'Haftanın günü',
  'kazaYeri.saat': 'Saat / dakika',
  'dosya.il': 'İl',
  'dosya.ilce': 'İlçe',
  'kazaYeri.mahalle': 'Mahalle / köy',
  'kazaYeri.adres': 'Adres',
  'kazaYeri.tamAdres': 'Tam adres',
  'kazaYeri.istikametinden': 'Geldiği istikamet (il, ilçe, cadde / sokak)',
  'kazaYeri.istikametine': 'Gittiği istikamet (il, ilçe, cadde / sokak)',
  'kazaYeri.onunde': 'Önünde (belirgin yer)',
  'kazaYeri.azamiHiz': 'Azami hız (km/sa)',
  'kazaYeri.azamiHizOnerisi': 'Azami hız önerisi (km/sa)',
  'kazaYeri.yerlesim': 'Kaza yeri yerleşimi',
  'yolCevre.yolunOzelligi': 'Yolun özelliği (yüzey durumu)',
  'yolCevre.kazaYeriIsaretleme': 'Kaza yeri işaretlemesi',
  'yolCevre.yoldaCalismaIsaretleme': 'Yolda çalışma işaretlemesi',
  'yolEkipman.yatayIsaretleme': 'Dur çizgisi, yol ver çizgisi ve diğer yatay işaretlemeler',
  'suruculer[].tckn': 'T.C. kimlik numarası', 'yayalar[].tckn': 'T.C. kimlik numarası', 'yolcular[].tckn': 'T.C. kimlik numarası',
  'suruculer[].dogumTarihi': 'Doğum tarihi', 'yayalar[].dogumTarihi': 'Doğum tarihi', 'yolcular[].dogumTarihi': 'Doğum tarihi',
  'suruculer[].cinsiyet': 'Cinsiyet', 'yayalar[].cinsiyet': 'Cinsiyet',
  'suruculer[].boy': 'Boy (cm)',
  'suruculer[].kilo': 'Kilo (kg)',
  'suruculer[].tenGozRengi': 'Ten / göz rengi',
  'suruculer[].belgeNo': 'Sürücü belgesi no',
  'suruculer[].kazaSonucu': 'Kaza sonucu',
  'suruculer[].alkol': 'Alkol derecesi (promil)',
  'suruculer[].psikoFizikselSuphe': 'Psiko-fiziksel durum şüphesi',
  'suruculer[].koruyucuTertibat': 'Koruyucu tertibatlar',
  'suruculer[].ozelTertibat': 'Özel tertibatlar',
  'araclar[].markaRenkTip': 'Marka / renk / tip',
  'araclar[].fenniMuayeneBitis': 'Fenni muayene',
  'araclar[].istihapAsimi': 'İstihap haddi',
  'araclar[].aracNo': 'Araç no',
  'araclar[].plaka': 'Plaka',
  'araclar[].modelYili': 'Model yılı',
  'araclar[].tescilUlkesi': 'Tescil ülkesi (yabancı plaka)',
  'araclar[].kameraKaydi': 'Araç içi / üstü kamera kaydı var mı?',
  'araclar[].kazaOncesiHareket': 'Kaza öncesi araç hareketleri',
  'araclar[].hiz': 'Aracın hızı (km/sa)',
  'araclar[].frenUzunlugu': 'Fren izi uzunluğu (m)',
  'araclar[].sigortaTuru': 'Sigorta türü',
  'araclar[].sigortaSirketi': 'Sigorta şirketi',
  'araclar[].policeNo': 'Poliçe numarası',
  'araclar[].sigortaBitis': 'Sigorta bitiş tarihi',
  'araclar[].etkenAksamlar': 'Kazaya etki eden araç aksamları',
  'araclar[].hasarDerecesi': 'Hasar derecesi / yanma durumu',
  'araclar[].lastikDisDerinligi': 'Lastik türü ve diş derinliği',
  'araclar[].dikizAynaDurumu': 'Dikiz ayna durumu',
  'araclar[].firmaIsletme': 'Firma / işletme sahibi',
  'yolEkipman.otoKorkuluk': 'Otokorkuluk',
  'yolEkipman.yayaYolu': 'Yaya yolu',
  'yolEkipman.yolSorunuIsaretleme': 'Yol sorunu işaretlemesi',
  'yolEkipman.yoldaCalismaIsaretleme': 'Yolda çalışma işaretlemesi',
  'kaza.olusSekli': 'Oluş şekli',
  'kaza.fotoKameraKayitlari': 'Fotoğraf ve kamera kayıtları',
  'yolcular[].adi': 'Kazaya karışan yolcu',
}

/** Büyük harf kalacak kısaltmalar */
const KISALTMA = new Set(['KGM', 'ABS', 'LPG', 'CNG', 'KTK', 'TÜİK', 'MOBESE', 'GNSS', 'GPS', 'VIN', 'ADR', 'ESP', 'EGM', 'JGK', 'AASHTO', 'ITE', 'TCKN', 'SGK', 'SMS'])
const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')
const buyuk = (s: string) => s.toLocaleUpperCase('tr-TR')

/** "HAVA DURUMU" → "Hava durumu"; kısaltmalar korunur */
export function cumleDuzeni(s: string): string {
  const t = kucuk(s.replace(/^[/\s]+/, '').replace(/\s*\(\s*/g, ' (').replace(/\s*\)\s*/g, ') ').replace(/\s+/g, ' ').trim())
  const ilk = t ? buyuk(t[0]) + t.slice(1) : t
  return ilk.replace(/[\p{L}]+/gu, (w) => (KISALTMA.has(buyuk(w)) ? buyuk(w) : w)).replace(/\s+\)/g, ')').trim()
}

/** Veri Girişi'nde gösterilecek başlık (şablon yol + içerikteki ham etiket) */
export function alanEtiketi(sablonYol: string, ham: string): string {
  return ETIKET_DUZELTME[sablonYol] ?? cumleDuzeni(numarasiz(ham))
}
