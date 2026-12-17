import { describe, it, expect } from 'vitest'
import { numarasiz } from '../../src/lib/etiket'
import { alanEtiketi, cumleDuzeni } from '../../src/content/alanEtiketleri'
import { INPUT_FIELDS } from '../../src/content'
import { newCase } from '../../src/model/case'
import { DEFAULT_SETTINGS } from '../../src/store/settingsStore'
import { evaluateAll } from '../../src/engine/selectors'
import { raporPlani } from '../../src/lib/rapor'
import { raporModeli } from '../../src/lib/raporModeli'
import { raporaGirenAranmadilar, nedenAnahtarlariniKaydir } from '../../src/engine/aranma'

describe('Veri Girişi başlıkları: numarasız, tek biçim, yazım düzeltmeli', () => {
  it('numara önekleri', () => {
    for (const [a, b] of [['2.3-HAVA DURUMU', 'HAVA DURUMU'], ['1.7a-KONUM (ENLEM / BOYLAM)', 'KONUM (ENLEM / BOYLAM)'], ['10.1. OLUŞ ŞEKLİ', 'OLUŞ ŞEKLİ'], ['2–3. Gün, Hava ve Yol Elemanları', 'Gün, Hava ve Yol Elemanları'], ['1.7 · CADDE / SOKAK / YOL', 'CADDE / SOKAK / YOL'], ['3.14- YOLUN DİKEY EĞİMİ', 'YOLUN DİKEY EĞİMİ'], ['7.   TRAFİK GÖREVLİSİ', 'TRAFİK GÖREVLİSİ'], ['2.5.1 YOLUN TİPİ', 'YOLUN TİPİ'], ['DAVACI VEKİLİ', 'DAVACI VEKİLİ'], ['Taraflar ve Görevlendirme', 'Taraflar ve Görevlendirme']]) expect(numarasiz(a)).toBe(b)
  })
  it('cümle düzeni (Türkçe İ / I, kısaltmalar korunur)', () => {
    expect(cumleDuzeni('HAVA DURUMU')).toBe('Hava durumu')
    expect(cumleDuzeni('İLK ÇARPIŞMA YERİ')).toBe('İlk çarpışma yeri')
    expect(cumleDuzeni('IŞIKLI VE SESLİ UYARILAR')).toBe('Işıklı ve sesli uyarılar')
    expect(cumleDuzeni('KGM KARA NOKTA')).toBe('KGM kara nokta')
    expect(cumleDuzeni('/KATILAN')).toBe('Katılan')
  })
  it('bütün alanlar: numara yok, büyük harfle yazılmış kelime yok (kısaltma hariç), bilinen yazım hataları yok', () => {
    const d = INPUT_FIELDS as unknown as { grs1: { path: string; label: string; kind: string }[]; legacy: { path: string; label: string }[] }
    for (const f of [...d.grs1.filter((x) => x.path && x.kind !== 'header'), ...d.legacy]) {
      const e = alanEtiketi(f.path, f.label)
      expect(e, f.path).not.toMatch(/^\s*\d/)
      expect(e, f.path).not.toMatch(/PRİKO|Priko|yöetilen|\bArça\b|[Hh]arket|\bdurmu\b|polçe|varmı|isletme|\( /)
      expect(e.slice(1), f.path).not.toMatch(/\b(?!KGM|ABS|LPG|CNG|ADR)[A-ZÇĞİÖŞÜ]{3,}\b/)
    }
    expect(alanEtiketi('suruculer[].psikoFizikselSuphe', '4.16-PRİKO-FİZİKSEL DURUM ŞÜPHESİ')).toBe('Psiko-fiziksel durum şüphesi')
  })
})

describe('Aranmadı nedeni ve rapordaki açıklama', () => {
  const vaka = () => {
    const c = newCase('2.0.0', 'paket')
    c.aranmadi = ['suruculer[0].alkol', 'yolCevre.kavsak', 'yolCevre.aydinlatma']
    c.aranmadiNeden = { 'suruculer[0].alkol': { neden: 'tespitEdilemedi', rapor: true }, 'yolCevre.kavsak': { rapor: true }, 'yolCevre.aydinlatma': { neden: 'belirlenemedi' } }
    return c
  }
  it('yalnız "rapora ekle" işaretli ve hâlâ Aranmadı olan alanlar; neden seçilmemişse "Aranmadı"', () => {
    const r = raporaGirenAranmadilar(vaka())
    expect(r.map((x) => x.yol)).toEqual(['suruculer[0].alkol', 'yolCevre.kavsak'])
    expect(r[0].cumle).toBe('“Alkol derecesi (promil)” (Sürücü 1) hususu dosya kapsamındaki deliller ile tespit edilememiştir.')
    expect(r[1].cumle).toBe('“Kavşak yapısı ve kavşak kontrolü” hususu dosya kapsamında araştırılmamış olup değerlendirme dışında bırakılmıştır.')
    const c = vaka(); c.aranmadi = ['yolCevre.kavsak'] // alkol yeniden "Arandı"
    expect(raporaGirenAranmadilar(c).map((x) => x.yol)).toEqual(['yolCevre.kavsak'])
  })
  it('rapor planında Sonuç\'tan önce; bölüm kapatılabilir; DOCX modelinde başlık ve cümleler', () => {
    const c = vaka(), S = DEFAULT_SETTINGS, all = evaluateAll(c, S)
    const plan = raporPlani(c, S, all, { bolumler: {}, haricKartlar: new Set() }).map((b) => b.tur)
    expect(plan.indexOf('aranmadi')).toBeGreaterThan(-1)
    expect(plan.indexOf('aranmadi')).toBeLessThan(plan.indexOf('sonuc'))
    expect(raporPlani(c, S, all, { bolumler: { 'aranmadi-aciklama': false }, haricKartlar: new Set() }).some((b) => b.tur === 'aranmadi')).toBe(false)
    const m = raporModeli(c, { etken: 0, incelenmeli: 0, rows: [] } as never, all, S)
    const metin = JSON.stringify(m)
    expect(metin).toContain('ARAŞTIRILAMAYAN / TESPİT EDİLEMEYEN HUSUSLAR')
    expect(metin).toContain('1. “Alkol derecesi (promil)” (Sürücü 1) hususu dosya kapsamındaki deliller ile tespit edilememiştir.')
  })
  it('varlık silinince neden anahtarları kayar', () => {
    expect(nedenAnahtarlariniKaydir({ 'suruculer[0].alkol': { rapor: true }, 'suruculer[2].alkol': { neden: 'x' }, 'yolCevre.kavsak': {} }, 'suruculer', 0))
      .toEqual({ 'suruculer[1].alkol': { neden: 'x' }, 'yolCevre.kavsak': {} })
  })
})
