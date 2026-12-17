import { describe, it, expect, beforeEach } from 'vitest'
import { newCase } from '../../src/model/case'
import { profilPlani, baslangicProfili, SORULAR, KURALLAR, modulOnerisi, modulRapordaMi } from '../../src/engine/kazaProfili'
import { INPUT_FIELDS } from '../../src/content'
import { useCaseStore } from '../../src/store/caseStore'

/** Varlıksız yeni dosya (newCase her türden bir boş kayıtla başlar) */
const bos = () => { const c = newCase('2.0.0', 'paket'); c.araclar = []; c.suruculer = []; c.yayalar = []; c.yolcular = []; return c }
const tumYollar = new Set([
  ...(INPUT_FIELDS as unknown as { grs1: { path: string }[] }).grs1.map((f) => f.path),
  ...(INPUT_FIELDS as unknown as { legacy: { path: string }[] }).legacy.map((f) => f.path),
  'istatistik.saatler.ambulans',
])

describe('Kaza Profili sihirbazı', () => {
  it('her kuraldaki alan Veri Girişi\'nde var; her kuralın sorusu var', () => {
    for (const k of KURALLAR) {
      expect(SORULAR.some((s) => s.id === k.soru)).toBe(true)
      for (const a of k.alanlar) expect(tumYollar.has(a), a).toBe(true)
    }
  })
  it('2 araç, yolcu yok, maddi hasarlı, kavşak dışı, gündüz, yük / ticari / yabancı / sigorta / kamera / iz yok', () => {
    const c = bos()
    const p = profilPlani(c, { sonuc: 'maddi', arac: 2, surucu: 2, yaya: 0, yolcu: 0, yer: 'kavsakDisi', isik: 'hayir', gecit: 'hayir', yerlesim: 'disi', gun: 'Gündüz', yolCalisma: 'hayir', yuk: 'hayir', ticari: 'hayir', yabanci: 'hayir', sigorta: 'hayir', kamera: 'hayir', iz: 'hayir', sayilarCevaplandi: true })
    expect(p.varliklar.find((v) => v.kind === 'araclar')).toMatchObject({ eklenecek: 2 })
    expect(p.varliklar.find((v) => v.kind === 'suruculer')).toMatchObject({ eklenecek: 2 })
    const k = p.kapatilacak.map((x) => x.yol)
    for (const y of ['istatistik.saatler.ambulans', 'yolCevre.kavsak', 'yolCevre.isikliKontrolluAlan', 'yolCevre.aydinlatma', 'yolCevre.yoldaCalisma', 'araclar[0].yukCinsi', 'araclar[1].yukCinsi', 'araclar[1].kasko', 'araclar[0].frenUzunlugu', 'araclar[1].farSisAydinlatma']) expect(k).toContain(y)
    expect(k).not.toContain('araclar[0].zorunluTrafikSigortasi') // zorunlu trafik sigortası her zaman açık
    expect(k).not.toContain('araclar[2].kasko')
    expect(p.doldurulacak).toEqual(expect.arrayContaining([
      { yol: 'kazaYeri.yerlesim', deger: 'Meskûn mahal dışı' }, { yol: 'yolCevre.gunDurumu', deger: 'Gündüz' },
      { yol: 'araclar[0].yolcuAdedi', deger: 'Yolcu bulunmuyor' }, expect.objectContaining({ yol: 'kaza.aracSayisinaGore' }),
    ]))
  })
  it('sayılar sihirbazda cevaplanmadıysa (dosyadaki sayı) türetilmiş alanlar doldurulmaz', () => {
    const c = newCase('2.0.0', 'paket')
    const p = profilPlani(c, baslangicProfili(c))
    expect(p.doldurulacak.map((d) => d.yol)).not.toContain('kaza.aracSayisinaGore')
    expect(p.doldurulacak.some((d) => d.yol.endsWith('yolcuAdedi'))).toBe(false)
  })
  it('cevap verilmeyen soruya bağlı alana dokunulmaz; "Evet" önceki Aranmadı\'yı açar', () => {
    const c = newCase('2.0.0', 'paket'); c.aranmadi = ['yolCevre.kavsak', 'yolCevre.aydinlatma']
    const p = profilPlani(c, { yer: 'kavsak' })
    expect(p.acilacak).toEqual(['yolCevre.kavsak'])
    expect(p.kapatilacak).toEqual([])
  })
  it('dolu kayıt silinmez, sondaki boş kayıt silinir; dolu alan üzerine yazılmaz', () => {
    const c = newCase('2.0.0', 'paket'); c.araclar = [{ plaka: '06 AB 123' }, {}, {}]; c.yolCevre.gunDurumu = 'Gece – yapay aydınlatma yok'
    const p = profilPlani(c, { arac: 1, gun: 'Gündüz' })
    expect(p.varliklar.find((v) => v.kind === 'araclar')).toMatchObject({ mevcut: 3, silinecek: 2, korunan: 0 })
    expect(profilPlani(c, { arac: 0 }).varliklar.find((v) => v.kind === 'araclar')).toMatchObject({ silinecek: 2, korunan: 1 })
    expect(p.doldurulacak.find((d) => d.yol === 'yolCevre.gunDurumu')).toBeUndefined()
  })
  it('başlangıç: hukuk dosyasında sigorta incelenir, ceza dosyasında incelenmez; sayılar dosyadan', () => {
    const c = newCase('2.0.0', 'paket'); c.araclar = [{}, {}]
    expect(baslangicProfili(c)).toMatchObject({ sigorta: 'hayir', arac: 2 })
    c.dosya.dosyaTuru = 'hukuk'
    expect(baslangicProfili(c).sigorta).toBe('evet')
  })
  it('modüller: yalnız rapordaki yeri değişen modül plana girer; cevapsız modüle dokunulmaz', () => {
    const c = bos()
    expect(modulRapordaMi(c, 'kavsak')).toBe(true)
    expect(modulRapordaMi(c, 'sorumluluk')).toBe(false) // ayrıca "rapora ekle" ister
    const p = profilPlani(c, { moduller: { kavsak: 'hayir', 'gorus-fren-hiz': 'evet', sorumluluk: 'evet' } })
    expect(p.moduller).toEqual([{ id: 'kavsak', dahil: false }, { id: 'sorumluluk', dahil: true }])
  })
  it('modül önerileri önceki cevaplardan', () => {
    expect(modulOnerisi('kavsak', { yer: 'kavsakDisi' })?.deger).toBe('hayir')
    expect(modulOnerisi('gunes-etkenligi', { gun: 'Gece – yapay aydınlatma yok' })?.deger).toBe('hayir')
    expect(modulOnerisi('iz-analizi', { iz: 'evet' })?.deger).toBe('evet')
    expect(modulOnerisi('istatistik-risk', { sonuc: 'maddi' })?.deger).toBe('hayir')
    expect(modulOnerisi('kavsak', {})).toBeUndefined()
  })
  describe('uygulama (store)', () => {
    beforeEach(() => useCaseStore.setState({ caseData: bos() }))
    it('varlıklar eklenir, işaretler ve değerler yazılır, cevaplar saklanır', () => {
      const prof = { arac: 2, yolcu: 0, yer: 'kavsakDisi' as const, yerlesim: 'ici' as const, sayilarCevaplandi: true }
      useCaseStore.getState().kazaProfiliUygula(prof, profilPlani(useCaseStore.getState().caseData, prof))
      const c = useCaseStore.getState().caseData
      expect(c.araclar).toHaveLength(2); expect(c.suruculer).toHaveLength(0)
      expect(c.aranmadi).toContain('yolCevre.kavsak')
      expect(c.kazaYeri.yerlesim).toBe('Meskûn mahal içi')
      expect(c.araclar[1].yolcuAdedi).toBe('Yolcu bulunmuyor')
      expect(c.kazaProfili).toMatchObject({ arac: 2, yer: 'kavsakDisi' })
    })
    it('modül rapor seçimi yazılır (modül kapatılmaz)', () => {
      const prof = { moduller: { kavsak: 'hayir' as const, sorumluluk: 'evet' as const } }
      useCaseStore.getState().kazaProfiliUygula(prof, profilPlani(useCaseStore.getState().caseData, prof))
      const c = useCaseStore.getState().caseData
      expect(c.rapor!.bolumler['modul-kavsak']).toBe(false)
      expect(c.rapor!.bolumler['modul-sorumluluk']).toBe(true)
      expect((c.modules.sorumluluk as { raporaEkle?: boolean }).raporaEkle).toBe(true)
    })
  })
})
