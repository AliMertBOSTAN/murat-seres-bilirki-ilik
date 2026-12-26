/**
 * Kaza Profili sihirbazı (Veri Girişi): birkaç soruyla dosyanın iskeletini kurar.
 *
 * Trafik kazası bilirkişi raporunda (KTK 2918, Karayolları Trafik Yönetmeliği; ceza dosyasında TCK 85/89, hukuk dosyasında
 * tazminat / sigorta) incelenecek alanları belirleyen temel olgular sorulur: kazanın sonucu, karışan araç / sürücü / yaya /
 * yolcu sayısı, kaza yerinin niteliği (kavşak, ışıklı kontrol, geçit, yerleşim), gün durumu, yol çalışması, yük / ticari /
 * yabancı plakalı araç, sigorta incelemesi, kamera kaydı ve iz. Cevaplara göre:
 *   - araç / sürücü / yaya / yolcu sayısı hazırlanır (yalnız eklenir; dolu kayıt silinmez),
 *   - ilgisiz kutucuklar "Aranmadı" yapılır, ilgili olanlar yeniden açılır (yalnız sihirbazın yönettiği alanlar),
 *   - bazı alanlar boşsa doldurulur (1.8 yerleşim, 2.1 gün durumu, oluş şekli, araç sayısına göre kaza türü).
 * Cevaplar `caseData.kazaProfili` içinde saklanır; sihirbaz yeniden açılınca önceki cevaplarla gelir.
 */
import type { CaseData, EntityKind } from '@/model/case'
import { getPath } from './path'
import { listItems } from '@/content'

export type EH = 'evet' | 'hayir'
export interface KazaProfili {
  sonuc?: 'maddi' | 'yaralanmali' | 'olumlu'
  arac?: number; surucu?: number; yaya?: number; yolcu?: number
  yer?: 'kavsak' | 'kavsakDisi' | 'hemzemin' | 'tesis'
  isik?: EH; gecit?: EH
  yerlesim?: 'ici' | 'disi'
  gun?: string
  olusSekli?: string
  yolCalisma?: EH; yuk?: EH; ticari?: EH; yabanci?: EH; sigorta?: EH; kamera?: EH; iz?: EH
  /** Sayılar sihirbazda cevaplandı mı (dosyadaki mevcut sayıdan gelmedi): araç sayısına göre kaza türü ve "Yolcu bulunmuyor" yalnız o zaman yazılır */
  sayilarCevaplandi?: boolean
  /** Modül → bu dosyanın raporunda yer alsın mı (modül kapatılmaz; yalnız rapor bölümü). Cevapsız modüle dokunulmaz. */
  moduller?: Record<string, EH>
}

/** Rapor bölümü anahtarı (src/lib/rapor.ts › modulBolumId ile aynı) */
export const modulBolumu = (id: string) => `modul-${id}`
/** Modül şu an bu dosyanın raporunda mı (Sorumluluk Puanlaması ayrıca "rapora ekle" ister) */
export function modulRapordaMi(c: CaseData, id: string): boolean {
  if ((c.rapor?.bolumler ?? {})[modulBolumu(id)] === false) return false
  if (id === 'arac-hasar') return (c.rapor?.bolumler ?? {})[modulBolumu(id)] === true
  if (id === 'sorumluluk') return !!(c.modules?.sorumluluk as { raporaEkle?: boolean } | undefined)?.raporaEkle
  return true
}

/** Önceki cevaplara göre modül önerisi (yalnız ipucu / "Önerileri uygula"; kendiliğinden seçilmez). */
export function modulOnerisi(id: string, p: KazaProfili): { deger: EH; neden: string } | undefined {
  const gece = p.gun ? /^gece/i.test(p.gun) : undefined
  switch (id) {
    case 'kavsak': return p.yer ? (p.yer === 'kavsak' ? { deger: 'evet', neden: 'kaza kavşakta' } : { deger: 'hayir', neden: 'kaza kavşakta değil' }) : undefined
    case 'iz-analizi': return p.iz ? (p.iz === 'evet' ? { deger: 'evet', neden: 'iz tespit edilmiş' } : { deger: 'hayir', neden: 'iz yok' }) : undefined
    case 'gorus-fren-hiz': return p.iz === 'evet' ? { deger: 'evet', neden: 'fren izinden hız hesabı' } : undefined
    case 'gunes-etkenligi': return gece === undefined ? undefined : gece ? { deger: 'hayir', neden: 'gece — güneş etkisi yok' } : { deger: 'evet', neden: 'gün ışığında güneş kamaşması incelenebilir' }
    case 'istatistik-risk': return p.sonuc ? (p.sonuc === 'maddi' ? { deger: 'hayir', neden: 'KGM istatistiği ölümlü-yaralanmalı kazalar içindir' } : { deger: 'evet', neden: 'ölümlü / yaralanmalı kaza' }) : undefined
    case 'emniyet-kemeri': return p.sonuc ? (p.sonuc === 'maddi' ? { deger: 'hayir', neden: 'yaralanma yok' } : { deger: 'evet', neden: 'ölümlü / yaralanmalı kaza — kemer kullanımı incelenebilir' }) : undefined
    case 'ayna': return p.olusSekli && /yan|arkadan/i.test(p.olusSekli) ? { deger: 'evet', neden: 'yandan / arkadan çarpma — ayna görüşü' } : undefined
    case 'kacinma-mutalaa': return typeof p.arac === 'number' && p.sayilarCevaplandi ? (p.arac + (p.yaya ?? 0) >= 2 ? { deger: 'evet', neden: 'birden çok taraf' } : undefined) : undefined
    default: return undefined
  }
}

export interface Soru {
  id: keyof KazaProfili
  baslik: string
  ipucu?: string
  tur: 'secim' | 'sayi' | 'liste'
  secenekler?: { deger: string; ad: string }[]
  /** 'liste': seçenekler içerik listesinden */
  listId?: string
  en?: number; enCok?: number
  grup: 'Kaza' | 'Karışanlar' | 'Kaza yeri' | 'Araçlar' | 'Deliller'
}
const EVET_HAYIR = [{ deger: 'evet', ad: 'Evet' }, { deger: 'hayir', ad: 'Hayır' }]

export const SORULAR: Soru[] = [
  { id: 'sonuc', grup: 'Kaza', baslik: 'Kazanın sonucu', tur: 'secim', ipucu: 'Maddi hasarlı kazada ambulans saati ve ilk yardım aranmaz.',
    secenekler: [{ deger: 'maddi', ad: 'Maddi hasarlı' }, { deger: 'yaralanmali', ad: 'Yaralanmalı' }, { deger: 'olumlu', ad: 'Ölümlü' }] },
  { id: 'olusSekli', grup: 'Kaza', baslik: 'Oluş şekli', tur: 'liste', listId: 'tanim-c294-r294', ipucu: 'Boşsa "Oluş şekline göre kaza türü" alanına yazılır.' },
  { id: 'arac', grup: 'Karışanlar', baslik: 'Kaç araç karıştı?', tur: 'sayi', en: 0, enCok: 6, ipucu: 'Araçlar sekmesi bu sayıda hazırlanır.' },
  { id: 'surucu', grup: 'Karışanlar', baslik: 'Kaç sürücü?', tur: 'sayi', en: 0, enCok: 6, ipucu: 'Genellikle araç sayısı kadar; park hâlindeki sürücüsüz araç varsa daha az.' },
  { id: 'yaya', grup: 'Karışanlar', baslik: 'Kaç yaya karıştı?', tur: 'sayi', en: 0, enCok: 6 },
  { id: 'yolcu', grup: 'Karışanlar', baslik: 'Araçlarda kaç yolcu vardı?', tur: 'sayi', en: 0, enCok: 6, ipucu: 'Yolcu yoksa araçların "yolcu adedi" boşsa "Yolcu bulunmuyor" yazılır.' },
  { id: 'yer', grup: 'Kaza yeri', baslik: 'Kaza yeri', tur: 'secim', ipucu: 'Kavşak dışında "Kavşak yapısı ve kavşak kontrolü" aranmaz.',
    secenekler: [{ deger: 'kavsak', ad: 'Kavşak' }, { deger: 'kavsakDisi', ad: 'Kavşak dışı yol kesimi' }, { deger: 'hemzemin', ad: 'Hemzemin geçit' }, { deger: 'tesis', ad: 'Otopark / tesis içi' }] },
  { id: 'yerlesim', grup: 'Kaza yeri', baslik: 'Yerleşim', tur: 'secim', secenekler: [{ deger: 'ici', ad: 'Meskûn mahal içi' }, { deger: 'disi', ad: 'Meskûn mahal dışı' }] },
  { id: 'isik', grup: 'Kaza yeri', baslik: 'Trafik ışığı (sinyalizasyon) var mı?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise "Işıklı kontrollü yol / alan" aranmaz.' },
  { id: 'gecit', grup: 'Kaza yeri', baslik: 'Yaya / okul / bisiklet geçidi var mı?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise geçitler ve geçit özellikleri aranmaz.' },
  { id: 'gun', grup: 'Kaza yeri', baslik: 'Gün durumu', tur: 'liste', listId: 'sayfa6-l43-l51', ipucu: 'Gündüz ise yol aydınlatması ve araç farları aranmaz.' },
  { id: 'yolCalisma', grup: 'Kaza yeri', baslik: 'Kaza yerinde yol çalışması var mıydı?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise yolda çalışma ve işaretlemesi aranmaz.' },
  { id: 'yuk', grup: 'Araçlar', baslik: 'Yük taşıyan araç (kamyon, TIR, tanker…) var mı?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise yük, gabari, tehlikeli madde ve taşımacılık sigortası alanları aranmaz.' },
  { id: 'ticari', grup: 'Araçlar', baslik: 'Ticari / servis / resmî araç var mı?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise yetki belgesi, araç bakımı, servis rehberi ve eskort alanları aranmaz.' },
  { id: 'yabanci', grup: 'Araçlar', baslik: 'Yabancı plakalı araç var mı?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise yeşil kart, sınır sigortası ve tescil ülkesi aranmaz.' },
  { id: 'sigorta', grup: 'Araçlar', baslik: 'Sigorta / hasar kayıtları incelenecek mi?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Genellikle hukuk (tazminat) dosyasında. Hayır ise zorunlu trafik sigortası dışındaki sigorta ve hasar kaydı alanları aranmaz.' },
  { id: 'kamera', grup: 'Deliller', baslik: 'Kamera / video kaydı var mı?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise kamera kaydı alanları aranmaz.' },
  { id: 'iz', grup: 'Deliller', baslik: 'Fren / lastik izi tespit edilmiş mi?', tur: 'secim', secenekler: EVET_HAYIR, ipucu: 'Hayır ise araçların fren izi uzunluğu aranmaz.' },
]

/** Sihirbazın yönettiği alanlar: koşul doğruysa "Aranmadı", yanlışsa açılır; cevap yoksa dokunulmaz. `[]` = her varlık. */
export const KURALLAR: { soru: keyof KazaProfili; kapat: (p: KazaProfili) => boolean | undefined; alanlar: string[]; neden: string }[] = [
  { soru: 'sonuc', kapat: (p) => (p.sonuc ? p.sonuc === 'maddi' : undefined), alanlar: ['istatistik.saatler.ambulans', 'kaza.ilkYardim'], neden: 'maddi hasarlı kaza' },
  { soru: 'yer', kapat: (p) => (p.yer ? p.yer !== 'kavsak' : undefined), alanlar: ['yolCevre.kavsak'], neden: 'kaza kavşakta değil' },
  { soru: 'isik', kapat: (p) => (p.isik ? p.isik === 'hayir' : undefined), alanlar: ['yolCevre.isikliKontrolluAlan'], neden: 'trafik ışığı yok' },
  { soru: 'gecit', kapat: (p) => (p.gecit ? p.gecit === 'hayir' : undefined), alanlar: ['yolCevre.gecitOzellikleri', 'kaza.yayaGecidiOzellikleri', 'kaza.gecitDurumu'], neden: 'geçit yok' },
  { soru: 'gun', kapat: (p) => (p.gun ? /^gündüz$/i.test(p.gun.trim()) : undefined), alanlar: ['yolCevre.aydinlatma', 'araclar[].farSisAydinlatma'], neden: 'gündüz' },
  { soru: 'yolCalisma', kapat: (p) => (p.yolCalisma ? p.yolCalisma === 'hayir' : undefined), alanlar: ['yolCevre.yoldaCalisma', 'yolCevre.yoldaCalismaIsaretleme'], neden: 'yol çalışması yok' },
  { soru: 'yuk', kapat: (p) => (p.yuk ? p.yuk === 'hayir' : undefined), alanlar: ['araclar[].yukDegeri', 'araclar[].yukCinsi', 'araclar[].yukSonHali', 'araclar[].gabariYukleme', 'araclar[].tehlikeliMaddeSigortasi', 'araclar[].tasimacilikYukSigortasi'], neden: 'yük taşıyan araç yok' },
  { soru: 'ticari', kapat: (p) => (p.ticari ? p.ticari === 'hayir' : undefined), alanlar: ['araclar[].yetkiBelgesi', 'araclar[].bakim', 'araclar[].servisRehber', 'araclar[].eskortluk'], neden: 'ticari / servis / resmî araç yok' },
  { soru: 'yabanci', kapat: (p) => (p.yabanci ? p.yabanci === 'hayir' : undefined), alanlar: ['araclar[].yesilKart', 'araclar[].sinirSigortasi', 'araclar[].tescilUlkesi'], neden: 'yabancı plakalı araç yok' },
  { soru: 'sigorta', kapat: (p) => (p.sigorta ? p.sigorta === 'hayir' : undefined),
    alanlar: ['araclar[].kasko', 'araclar[].ihtiyariMaliSorumluluk', 'araclar[].koltukFerdiKaza', 'araclar[].guvenceHesabi', 'araclar[].hasarEkspertizKayitlari', 'araclar[].onarimGecmisi', 'araclar[].teknikGecmis', 'araclar[].veriCeliskileri', 'araclar[].bulgularAktarimi', 'araclar[].sigortaTuru', 'araclar[].sigortaSirketi', 'araclar[].policeNo', 'araclar[].sigortaBitis'],
    neden: 'sigorta / hasar kaydı incelenmiyor' },
  { soru: 'kamera', kapat: (p) => (p.kamera ? p.kamera === 'hayir' : undefined), alanlar: ['kaza.fotoKameraKayitlari', 'araclar[].kameraKaydi'], neden: 'kamera kaydı yok' },
  { soru: 'iz', kapat: (p) => (p.iz ? p.iz === 'hayir' : undefined), alanlar: ['araclar[].frenUzunlugu'], neden: 'fren / lastik izi yok' },
]

const VARLIK: { kind: EntityKind; soru: 'arac' | 'surucu' | 'yaya' | 'yolcu' }[] = [
  { kind: 'araclar', soru: 'arac' }, { kind: 'suruculer', soru: 'surucu' }, { kind: 'yayalar', soru: 'yaya' }, { kind: 'yolcular', soru: 'yolcu' },
]

const bosMu = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)
/** Varlık kaydı boş mu (hiç değer girilmemiş) */
export const varlikBos = (o: Record<string, unknown> | undefined): boolean => !o || Object.values(o).every((v) => (v && typeof v === 'object' && !Array.isArray(v) ? varlikBos(v as Record<string, unknown>) : bosMu(v)))

export interface ProfilPlani {
  /** Varlık sayıları: hedef, şu anki, silinecek (sondaki boş kayıtlar) ve silinemeyen (dolu) kayıt sayısı */
  varliklar: { kind: EntityKind; hedef: number; mevcut: number; eklenecek: number; silinecek: number; korunan: number }[]
  kapatilacak: { yol: string; neden: string }[]
  acilacak: string[]
  doldurulacak: { yol: string; deger: string }[]
  /** Rapordaki yeri değişecek modüller */
  moduller: { id: string; dahil: boolean }[]
}

/** Cevaplardan uygulanacak değişiklikleri hesaplar (dosyayı değiştirmez). */
export function profilPlani(c: CaseData, p: KazaProfili, sinir = 6): ProfilPlani {
  const varliklar = VARLIK.map(({ kind, soru }) => {
    const mevcut = c[kind].length
    const istenen = p[soru]
    const hedef = typeof istenen === 'number' && Number.isFinite(istenen) ? Math.max(0, Math.min(sinir, Math.round(istenen))) : mevcut
    let silinecek = 0
    if (hedef < mevcut) for (let i = mevcut - 1; i >= hedef && varlikBos(c[kind][i] as Record<string, unknown>); i--) silinecek++
    return { kind, hedef, mevcut, eklenecek: Math.max(0, hedef - mevcut), silinecek, korunan: Math.max(0, mevcut - silinecek - hedef) }
  })
  const sonSayi = (kind: EntityKind) => { const v = varliklar.find((x) => x.kind === kind)!; return v.mevcut + v.eklenecek - v.silinecek }
  const somut = (sablon: string) => {
    const m = /^(araclar|suruculer|yayalar|yolcular)\[\]/.exec(sablon)
    if (!m) return [sablon]
    return Array.from({ length: sonSayi(m[1] as EntityKind) }, (_, i) => sablon.replace('[]', `[${i}]`))
  }
  const aranmadi = new Set(c.aranmadi ?? [])
  const kapatilacak: ProfilPlani['kapatilacak'] = [], acilacak: string[] = []
  for (const k of KURALLAR) {
    const kapat = k.kapat(p)
    if (kapat === undefined) continue
    for (const yol of k.alanlar.flatMap(somut)) {
      if (kapat && !aranmadi.has(yol)) kapatilacak.push({ yol, neden: k.neden })
      if (!kapat && aranmadi.has(yol)) acilacak.push(yol)
    }
  }
  const doldurulacak: ProfilPlani['doldurulacak'] = []
  const doldur = (yol: string, deger: string | undefined) => { if (deger && bosMu(getPath(c, yol))) doldurulacak.push({ yol, deger }) }
  if (p.yerlesim) doldur('kazaYeri.yerlesim', p.yerlesim === 'ici' ? 'Meskûn mahal içi' : 'Meskûn mahal dışı')
  doldur('yolCevre.gunDurumu', p.gun)
  doldur('kaza.olusSekli', p.olusSekli)
  const aracSay = typeof p.arac === 'number' ? p.arac : undefined
  if (p.sayilarCevaplandi && aracSay !== undefined && aracSay > 0) {
    const tur = listItems('tanim-c295-h295').map(String)
    const anahtar = aracSay === 1 ? 'tek' : aracSay === 2 ? 'iki' : 'çok'
    doldur('kaza.aracSayisinaGore', tur.find((t) => t.toLocaleLowerCase('tr-TR').includes(anahtar)))
  }
  if (p.sayilarCevaplandi && p.yolcu === 0) for (let i = 0; i < sonSayi('araclar'); i++) doldur(`araclar[${i}].yolcuAdedi`, 'Yolcu bulunmuyor')
  const moduller = Object.entries(p.moduller ?? {}).filter(([id, v]) => v && (v === 'evet') !== modulRapordaMi(c, id)).map(([id, v]) => ({ id, dahil: v === 'evet' }))
  return { varliklar, kapatilacak, acilacak, doldurulacak, moduller }
}

/** Dosyanın şu anki durumundan sihirbaz için başlangıç cevapları (önceki cevaplar + sayılar + dosya türü). */
export function baslangicProfili(c: CaseData): KazaProfili {
  const onceki = (c.kazaProfili ?? {}) as KazaProfili
  const yer = String(c.kazaYeri?.yerlesim ?? '')
  return {
    ...(c.dosya?.dosyaTuru === 'hukuk' ? { sigorta: 'evet' as const } : c.dosya?.dosyaTuru ? { sigorta: 'hayir' as const } : {}),
    ...(yer === 'Meskûn mahal içi' ? { yerlesim: 'ici' as const } : yer === 'Meskûn mahal dışı' ? { yerlesim: 'disi' as const } : {}),
    ...(c.yolCevre?.gunDurumu ? { gun: String(c.yolCevre.gunDurumu) } : {}),
    ...onceki,
    // Sayılar her zaman dosyanın şu anki hâlinden (sihirbaz dışında eklenen / silinen kayıtlar)
    arac: c.araclar.length, surucu: c.suruculer.length, yaya: c.yayalar.length, yolcu: c.yolcular.length,
  }
}
