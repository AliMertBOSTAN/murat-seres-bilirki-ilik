/**
 * Raporun biçimden bağımsız içerik modeli (DOCX dışa aktarımı bunu Word öğelerine çevirir). Bölüm sırası ve seçimler
 * A4 önizleme ile aynı plandan (raporPlani) gelir; modül bölümleri her modülün `raporModeli` işlevinden gelir.
 */
import { raporBasligi } from '@/lib/mahkeme'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { EvaluatedCard } from '@/engine/selectors'
import type { RaporBlok } from '@/modules/types'
import type { SummaryRow } from '@/engine/summary'
import { groupTitle } from '@/engine/selectors'
import { CONTENT_VERSION, effectiveEvidenceCodes, type EvidenceCode } from '@/content'
import { tespitCumlesi } from './tespit'
import { somutListesi, tedbirListesi } from '@/engine/st02'
import { aranmadiKarti } from '@/engine/durumKurali'
import { formatDateTR } from '@/engine/excel-compat'
import { bicimliAciklama } from './aciklamaMetinleri'
import { normatifRaporModeli } from '@/components/NormatifPanel'
import { keyOf } from '@/engine/selectors'
import { raporKartAdi } from './raporNumara'
import { bolumNumarali, fotoEtiketi, fotoNoMetni, normatifBasligi, tarafSatirlari, yerZamanSatirlari, type RaporBolumu, type RaporSecimi } from './rapor'
import { kurumSatiri, mahkemeRaporAdi, mahkemeSablonuMu, mahkemeYerZaman, sablonluRaporPlani } from './mahkemeSablonu'
import { satirlariDuzelt, type EkYazi } from './onizlemeDuzeni'
import { boyutMetni, gorselMi } from './ekler'
import { KROKI_BOLUMU, KROKI_GORSEL_ID, krokiNotlari, ORAN } from './kroki/model'
import { tutanakMi } from './raporTuru'

/** DOCX için ek blok türleri: kapak satırı (ortalı) ve dipnot. Başlık düzeyi: 'baslik' = Başlık 1, 'altbaslik' = Başlık 2. */
export type DocxBlok = RaporBlok | { tur: 'kapak'; metin: string; boyut: 'buyuk' | 'orta' | 'normal' } | { tur: 'bosluk' }
  /** Mahkeme şablonu: içindekiler (ana bölüm başlıkları) ve sayfa sonu */
  | { tur: 'icindekiler'; basliklar: string[] } | { tur: 'sayfa-sonu' }
  /** Fotoğraf ızgarası (satırda 2); içerik DOCX oluşturulurken önceden getirilmiş görsel haritasından (id → bayt) gelir */
  | { tur: 'gorseller'; /** tek görsel, sayfa genişliğinde (kroki) */ tek?: true; ogeler: { id: string; etiket: string; w?: number; h?: number }[] }
export interface RaporOzeti { rows: Pick<SummaryRow, 'title' | 'durum' | 'muteala' | 'entityIndex'>[]; etken: number; incelenmeli: number; count?: number }

/** Sürücü / yolcu / yaya kartında araç kartıyla ortak bölümler ve Veri Girişi bilgisi (A4 ve DOCX ortak; boş olanlar yazılmaz) */
export function kisiKartiSatirlari(k: EvaluatedCard): { bas: [string, string][]; son: [string, string][] } {
  const s = k.entry?.st02
  const dolu = (x: [string, string][]) => x.filter(([, v]) => v)
  return {
    bas: dolu([['Veri Girişi bilgisi', (k.veri ?? []).filter((x) => x.metin).map((x) => `${x.etiket}: ${x.metin}`).join(' · ')]]),
    son: k.result.st02 ? [] : dolu([['Nedensellik derecesi', k.result.durumGirdisi === 'derece' ? '' : s?.derece ?? ''], ['Somut tespitler', somutListesi(s ?? {}).join('; ')], ['Tedbir alma durumu', tedbirListesi(s ?? {}).join('; ')]]),
  }
}

/** Kart bloğu satırları ([etiket, değer]; boş değerler atlanır). kisa: Aranmadı kartı kısa gösterimi (Ayarlar). */
export function kartSatirlari(k: EvaluatedCard, kisa = false, delilKodlari: EvidenceCode[] = []): [string, string][] {
  const r = k.result, e = k.entry
  const sorumlu = [e?.sorumlu, e?.hakimSavciTespit].filter(Boolean).join(' · ')
  const kisi = kisiKartiSatirlari(k), durum = r.durumDefined ? r.durum : 'Kural tanımsız'
  const rows: [string, string, boolean?][] = r.st02 ? [
    ['1. Tanım', r.aciklama, true], ['3. Nedensellik tanımı', r.nedensellik, true],
    ['5. Durum sınıflandırması', [r.valueText, r.st02.sinifAciklama].filter(Boolean).join(' — ')],
    ['4. Nedensellik derecesi', [r.st02.derece, r.st02.teknikTanim, r.st02.uygulama].filter(Boolean).join(' · ')], ['Durum', durum],
    ['6. Somut tespit', [r.st02.somutKod, r.st02.somutTespit].filter(Boolean).join(' — ')], ['7. İnceleme durumu', [r.st02.incelemeKod, r.st02.incelemeDurumu].filter(Boolean).join(' — '), true], ['8. Tedbir alma durumu', [r.st02.tedbirKod, r.st02.tedbir].filter(Boolean).join(' — '), true], ['Delil kodları', r.st02.delilKodlari, true], ['Yaklaşık eğim (not)', r.st02.egimNotu ?? '', true],
    ...(r.st02.tamamlayici ?? []).map((t): [string, string, boolean] => [`Tamamlayıcı (${t.baslik}${t.ad ? ` — ${t.ad}` : ''})`, [t.aciklama, t.nedensellik, t.sorun, t.sonuc].filter(Boolean).join(' '), true]),
    ['Mütalaa', e?.muteala ?? '', true], ['Sorumlu', sorumlu, true], ['Ek dosya', r.ekDosyaBayragi],
  ] : [...kisi.bas, [k.def.subTitle || 'Değer', r.valueText], ['Kazada Durumu', r.kazadaDurumu], ...(r.durumGirdisi === 'derece' ? [['Nedensellik derecesi', r.durumSecimi], ['Durum', durum], ['İnceleme Durumu', r.incelemeDurumu]] : [['İnceleme Durumu', r.incelemeDurumu], ['Durum', durum]]) as [string, string][], ['Açıklama', r.aciklama, true], ['Nedensellik', r.nedensellik, true], ['Müteala', e?.muteala ?? '', true], ['Sorun açıklama', r.sorunAciklama, true], ...kisi.son.map(([l, v]): [string, string, boolean] => [l, v, true]),
    ['Tespit Yöntemi', k.tespitMetni ?? tespitCumlesi(e?.tespit, delilKodlari), true], ['Sorumlu', sorumlu, true]]
  return rows.filter(([, v, uzun]) => v && !(kisa && uzun)).map(([l, v]): [string, string] => [l, String(v)])
}

/** Raporun tüm içeriği, A4 önizlemedeki bölüm sırasıyla. */
export function raporModeli(c: CaseData, summary: RaporOzeti, all: Map<string, EvaluatedCard>, settings: Settings, secim: RaporSecimi = { bolumler: {}, haricKartlar: new Set() }, uretim = new Date()): DocxBlok[] {
  const title = raporBasligi(c.dosya)
  const out: DocxBlok[] = []
  const yolHizi = (c.kazaYeri as Record<string, unknown>).azamiHiz
  const plan = sablonluRaporPlani(c, settings, all, secim, uretim)
  const kartFoto = plan.find((b): b is Extract<RaporBolumu, { tur: 'ekler' }> => b.tur === 'ekler')?.kartFoto ?? {}
  const mahkeme = mahkemeSablonuMu(c)
  /** Önizlemede eklenen yazılar; her satır ayrı paragraf */
  const ekle = (xs: EkYazi[] | undefined) => { for (const x of xs ?? []) for (const p of x.metin.split('\n')) if (p.trim()) out.push({ tur: 'paragraf', metin: p.trim() }) }
  const kartAdi = raporKartAdi(plan, c)
  for (const b of plan) {
    const bas = out.length
    switch (b.tur) {
      case 'mahkeme-kapak':
        if (b.kapak) out.push({ tur: 'kapak', metin: 'T.C.', boyut: 'orta' }, { tur: 'kapak', metin: kurumSatiri(c), boyut: 'orta' }, { tur: 'bosluk' }, { tur: 'kapak', metin: mahkemeRaporAdi(c), boyut: 'buyuk' }, { tur: 'bosluk' })
        if (b.satirlar.length) out.push({ tur: 'tablo', satirlar: b.satirlar, etiketSutunu: true })
        out.push({ tur: 'sayfa-sonu' })
        break
      case 'tutanak-baslik':
        out.push(...b.satirlar.map((metin, i): DocxBlok => ({ tur: 'kapak', metin, boyut: i === b.satirlar.length - 1 ? 'buyuk' : 'orta' })), { tur: 'bosluk' })
        break
      case 'icindekiler':
        out.push({ tur: 'icindekiler', basliklar: b.basliklar.map((x) => x.baslik) }, { tur: 'sayfa-sonu' })
        break
      case 'ana':
        out.push({ tur: 'baslik', metin: b.baslik })
        break
      case 'ek-bilirkisi':
        out.push({ tur: 'baslik', metin: b.baslik }, ...b.bloklar)
        break
      case 'blok':
        out.push(...b.bloklar)
        break
      case 'kapak':
        out.push({ tur: 'kapak', metin: String(c.dosya.firma ?? ''), boyut: 'buyuk' }, { tur: 'kapak', metin: String(c.dosya.raporTuru ?? ''), boyut: 'orta' }, { tur: 'kapak', metin: title, boyut: 'normal' },
          { tur: 'kapak', metin: `Dosya No: ${c.dosya.dosyaNo || '—'}${c.dosya.suc ? ` · ${c.dosya.suc}` : ''}`, boyut: 'normal' },
          { tur: 'kapak', metin: [[c.dosya.il, c.dosya.ilce, c.dosya.mahalle].filter(Boolean).join(' / '), formatDateTR(c.kazaYeri.tarih)].filter(Boolean).join(' · '), boyut: 'normal' }, { tur: 'bosluk' })
        break
      case 'taraflar': {
        const rows = satirlariDuzelt(c, 'taraflar', tarafSatirlari(c))
        if (rows.length) out.push({ tur: 'baslik', metin: 'TARAFLAR VE GÖREVLENDİRME' }, ...(title ? [{ tur: 'paragraf' as const, metin: [{ metin: title, kalin: true }] }] : []), { tur: 'tablo', satirlar: rows, etiketSutunu: true })
        break
      }
      case 'aciklamalar':
        out.push({ tur: 'baslik', metin: 'AÇIKLAMALAR' }, ...bicimliAciklama(c, settings.textOverrides).map((p): DocxBlok => ({ tur: 'paragraf', metin: p })))
        break
      case 'yer-zaman':
        out.push({ tur: 'baslik', metin: b.baslik ?? '1. KAZANIN YERİ VE ZAMANI' }, { tur: 'tablo', satirlar: satirlariDuzelt(c, 'yer-zaman', mahkeme ? mahkemeYerZaman(c) : yerZamanSatirlari(c)), etiketSutunu: true })
        break
      case 'veri':
        if (!mahkeme) out.push({ tur: 'baslik', metin: 'KAZAYA VE ARAÇLARA İLİŞKİN BİLGİLER' })
        for (const t of b.tablolar) out.push({ tur: 'altbaslik', metin: t.baslik }, { tur: 'tablo', satirlar: satirlariDuzelt(c, t.yer, t.satirlar), etiketSutunu: true })
        break
      case 'modul': {
        const blok = b.m.raporModeli?.(c, settings)
        if (bolumNumarali(b.m)) out.push({ tur: 'baslik', metin: b.baslik })
        out.push(...(blok?.length ? blok : [{ tur: 'baslik' as const, metin: b.baslik.toLocaleUpperCase('tr-TR') }]))
        break
      }
      case 'kartlar':
        out.push({ tur: 'baslik', metin: b.baslik ?? `${b.ad ?? groupTitle(settings, b.g)}${b.idx !== null ? ` — ${b.ek?.singular ?? ''} ${b.idx + 1}` : ''}` })
        for (const k of b.list) {
          out.push({ tur: 'altbaslik', metin: `${k.def.title}${k.entityIndex !== null ? ` (#${k.entityIndex + 1})` : ''}` })
          const rows = kartSatirlari(k, settings.reportAranmadi === 'kisa' && aranmadiKarti(k.result), effectiveEvidenceCodes(settings))
          if (rows.length) out.push({ tur: 'tablo', satirlar: rows, etiketSutunu: true })
          const nolar = kartFoto[keyOf(k.def.id, k.entityIndex)]
          if (nolar?.length) out.push({ tur: 'paragraf', kucuk: true, metin: fotoNoMetni(nolar) })
          ekle(b.kartEk?.[keyOf(k.def.id, k.entityIndex)])
        }
        break
      case 'normatif':
        out.push({ tur: 'baslik', metin: b.baslik ?? normatifBasligi(b) },
          ...normatifRaporModeli(b.kapsam, b.veri, yolHizi, settings.normatifOverrides as Record<string, { ad?: string }> | undefined, settings.listOverrides))
        break
      case 'kroki': {
        const k = b.kroki, d = k.dosya
        if (!b.basliksiz) out.push({ tur: 'baslik', metin: KROKI_BOLUMU.baslik })
        if (k.kaynak === 'cizim') out.push({ tur: 'gorseller', tek: true, ogeler: [{ id: KROKI_GORSEL_ID, etiket: KROKI_BOLUMU.label, w: 1000, h: 1000 * ORAN }] })
        else if (d && gorselMi(d.type, d.name)) out.push({ tur: 'gorseller', tek: true, ogeler: [{ id: d.id, etiket: KROKI_BOLUMU.label, w: d.w, h: d.h }] })
        else if (d) out.push({ tur: 'paragraf', metin: `Kroki dosyası: ${d.name}` })
        for (const x of krokiNotlari(k)) for (const p of x.split('\n')) if (p.trim()) out.push({ tur: 'paragraf', metin: p.trim() })
        break
      }
      case 'ekler': {
        if (!mahkeme) out.push({ tur: 'baslik', metin: 'EKLER — FOTOĞRAFLAR' })
        const foto = b.ogeler.filter((o) => o.no)
        if (foto.length) out.push({ tur: 'gorseller', ogeler: foto.map((o) => ({ id: o.meta.id, etiket: fotoEtiketi(o), w: o.meta.w, h: o.meta.h })) })
        const diger = b.ogeler.filter((o) => !o.no)
        if (diger.length) out.push({ tur: 'altbaslik', metin: 'Diğer ekler' }, { tur: 'tablo', basliklar: ['Ek', 'Bölüm', 'Açıklama'], satirlar: diger.map((o) => [`${o.meta.name} (${boyutMetni(o.meta.size)})`, o.grup, o.meta.aciklama ?? '']) })
        break
      }
      case 'aranmadi':
        out.push({ tur: 'baslik', metin: 'ARAŞTIRILAMAYAN / TESPİT EDİLEMEYEN HUSUSLAR' },
          { tur: 'paragraf', metin: 'Aşağıdaki hususlar dosya kapsamında araştırılamamış, tespit veya belirlenememiş ya da inceleme konusu dışında kalmış olup değerlendirmede bu durum dikkate alınmıştır:' },
          ...b.satirlar.map((s, i): DocxBlok => ({ tur: 'paragraf', metin: `${i + 1}. ${s.cumle}` })))
        break
      case 'sonuc':
        out.push({ tur: 'baslik', metin: 'SONUÇ' },
          { tur: 'paragraf', metin: [{ metin: 'Yapılan incelemede ' }, { metin: String(summary.etken), kalin: true }, { metin: ' etken, ' }, { metin: String(summary.incelenmeli), kalin: true }, { metin: ` incelenmeli başlık tespit edilmiştir (toplam ${summary.count ?? summary.rows.length}).` }] },
          { tur: 'tablo', basliklar: ['Başlık', 'Durum', 'Müteala'], satirlar: summary.rows.map((r) => [`${kartAdi(r)}${r.entityIndex !== null && r.entityIndex !== undefined ? ` (#${r.entityIndex + 1})` : ''}`, r.durum, r.muteala]) })
        ekle(b.ekYazi)
        out.push({ tur: 'bosluk' },
          { tur: 'tablo', satirlar: [[c.bilirkisi.ad || 'Bilirkişi', 'İmza'], [`${c.bilirkisi.uzmanlik ?? ''} · Sicil ${c.bilirkisi.sicilNo ?? ''}`, '']] },
          { tur: 'paragraf', kucuk: true, metin: `Bu rapor SERESLER BİLİRKİŞİLİK sistemi ile üretilmiştir. İçerik v${CONTENT_VERSION} · Ayar sürümü ${settings.version} (#${c.settingsVersionHash || settings.lastHash}) · Üretim zamanı ${uretim.toLocaleString('tr-TR')}.` })
        break
    }
    // Mahkeme şablonunda yalnız yedi ana bölüm Başlık 1'dir; içerik başlıkları bir düzey iner
    if (mahkeme && b.tur !== 'ana' && b.tur !== 'blok') for (let i = bas; i < out.length; i++) {
      const x = out[i]
      if (x.tur === 'baslik') out[i] = { tur: 'altbaslik', metin: x.metin }
      else if (x.tur === 'altbaslik') out[i] = { ...x, duzey: 3 }
    }
    if (b.tur !== 'sonuc') ekle(b.ekYazi)
  }
  if (!mahkeme && !tutanakMi(c) && !out.some((b) => b.tur === 'baslik' && b.metin === 'SONUÇ')) out.push({ tur: 'bosluk' }, { tur: 'paragraf', kucuk: true, metin: `İçerik v${CONTENT_VERSION} · Ayar sürümü ${settings.version} (#${c.settingsVersionHash || settings.lastHash}) · ${uretim.toLocaleString('tr-TR')}` })
  return out
}
