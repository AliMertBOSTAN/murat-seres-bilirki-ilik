/** 22.12.2026 test geri bildirimi: kişi kartları, menü 7–13, normatif / kaçınma alt bölümleri */
import { describe, expect, it } from 'vitest'
import { ALL_FACTORS, INPUT_FIELDS } from '@/content'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { varlikSil } from '@/engine/varlikSil'
import { raporMenusu } from '@/layout/raporMenusu'
import { kazaGunuYasi } from '@/lib/kisiVerisi'
import { raporPlani } from '@/lib/rapor'
import { kartSatirlari } from '@/lib/raporModeli'
import { newCase } from '@/model/case'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'

const gorunen = (g: string) => ALL_FACTORS.filter((f) => f.group === g && !f.legacy).sort((a, b) => Number(a.draft) - Number(b.draft))
const kod = (g: string, id: string) => gorunen(g).find((f) => f.id === `${g}.${id}`)?.displayCode
const secim = { bolumler: {}, haricKartlar: new Set<string>() }
const dosya = () => {
  const c = newCase('', '')
  c.kazaYeri.tarih = '2026-06-10'
  c.suruculer = [{ adi: 'A' }] as never
  c.yayalar = [{ adSoyad: 'B', boy: 170, dogumTarihi: '2000-06-11' }, { adSoyad: 'C' }] as never
  return c
}

describe('yolcu ve yaya kart sırası', () => {
  it('yolcu: ad ve T.C. başta, 5.7 ve 5.10 yok, kalan dört kart boş', () => {
    expect(kod('yolcu', 'adi-soyadi')).toBe('5.1.'); expect(kod('yolcu', 't-c-nosu')).toBe('5.2.')
    expect(kod('yolcu', 'a-maddesi')).toBeUndefined(); expect(kod('yolcu', 'baba-adi')).toBeUndefined()
    const bos = gorunen('yolcu').slice(8)
    expect(bos).toHaveLength(4)
    for (const f of bos) { expect(f.title).toContain('(Boş başlık)'); expect(f.fields).toEqual({}) }
  })
  it('yaya: T.C., ad, cinsiyet 6.1–6.3; sorumluluğu kuran illiyet 6.16; Baba Adı yok, kalanların hepsi görünür', () => {
    expect(['t-c-nosu', 'adi-soyadi', 'cinsiyeti', 'dogum-tarihi-yasi'].map((x) => kod('yaya', x))).toEqual(['6.1.', '6.2.', '6.3.', '6.4.'])
    expect(kod('yaya', 'yayanin-sorumlulugunu-kuran-illiyet')).toBe('6.16.')
    expect(gorunen('yaya')).toHaveLength(21); expect(gorunen('yaya').some((f) => f.draft)).toBe(false)
  })
  it("yaya kartları 6.16'ya kadar Veri Girişi alanına bağlı, sonrakiler değil; bağlı alanların hepsi formda var", () => {
    const yollar = new Set((INPUT_FIELDS.grs1 as { path: string }[]).map((f) => f.path))
    gorunen('yaya').forEach((f, i) => expect(!!f.veriAlanlari?.length, f.title).toBe(i < 16))
    for (const g of ['surucu', 'yolcu', 'yaya']) for (const f of gorunen(g)) for (const p of f.veriAlanlari ?? []) expect(yollar.has(p), p).toBe(true)
  })
})

describe('kişi kartının bölümleri', () => {
  it('yaş kaza gününe göre', () => {
    expect(kazaGunuYasi('2000-06-11', '2026-06-10')).toBe(25); expect(kazaGunuYasi('2000-06-10', '2026-06-10')).toBe(26); expect(kazaGunuYasi('', '2026-06-10')).toBeNull()
  })
  it('Veri Girişi bilgisi, derece, tespit ve tedbir rapor satırlarında; durumu derece belirler (22.12.2026); boş kart rapora girmez', () => {
    const c = dosya(), id = 'yaya.yayanin-boyu', yeni = 'yaya.yayanin-saglik-durumu'
    c.factorEntries = [{ factorId: id, entityIndex: 0, incelemeDurumu: 'Davranış', st02: { derece: 'Doğrudan etkili', somutTespitler: ['x'], tedbirler: ['y'] } }] as never
    const all = evaluateAll(c, DEFAULT_SETTINGS), k = all.get(keyOf(id, 0))!
    expect(k.result.durum).toBe('ETKEN')
    const s = Object.fromEntries(kartSatirlari(k))
    expect(s['Veri Girişi bilgisi']).toContain('170'); expect(s['Nedensellik derecesi']).toBe('Doğrudan etkili'); expect(s['İnceleme Durumu']).toBe('Davranış'); expect(s['Somut tespitler']).toBe('x'); expect(s['Tedbir alma durumu']).toBe('y')
    const kartlar = raporPlani(c, DEFAULT_SETTINGS, all, secim).flatMap((b) => (b.tur === 'kartlar' ? b.list.map((x) => x.def.id) : []))
    expect(kartlar).toContain(id); expect(kartlar).not.toContain(yeni)
  })
})

describe('menü 7–13 ve alt bölümler', () => {
  it('sıra, numara ve alt modüller', () => {
    const m = raporMenusu(dosya(), DEFAULT_SETTINGS)
    const ana = m.filter((x) => /^\d/.test(x.label)).map((x) => x.label)
    expect(ana.slice(6)).toEqual(['7. Kurumlar', '8. Kuruluşlar', '9. Normatif Kurallar', '10. Kazadan Kaçınma Senaryoları', '11. Suçun Nevi ve Kaza Hareketleri', '12. Tespit, Kanaat ve Kusur Oranları', '13. Ek Bilirkişiler'])
    for (const y of ['/analiz/normatif/', '/modul/kacinma/']) expect(m.filter((x) => x.to.startsWith(y)).map((x) => x.label)).toEqual(['Sürücü', 'Yaya', 'Yolcu', 'Kurum', 'Kuruluş'])
  })
  it('normatif bölümleri raporda yaya kartlarından sonra', () => {
    const c = dosya(), cevap = { listeler: ['yynk'], kayit: { yynk: { cevaplar: { a: 'Evet' } } } }
    ;(c.yayalar[0] as Record<string, unknown>).normatif = cevap; (c.suruculer[0] as Record<string, unknown>).normatif = cevap
    const p = raporPlani(c, DEFAULT_SETTINGS, evaluateAll(c, DEFAULT_SETTINGS), secim)
    const n = p.flatMap((b, i) => (b.tur === 'normatif' ? [{ i, k: b.kapsam }] : []))
    expect(n.map((x) => x.k)).toEqual(['surucu', 'yaya'])
    expect(n[0].i).toBeGreaterThan(p.findLastIndex((b) => b.tur === 'kartlar' && b.g === 'yaya'))
  })
  it('yaya kaçınma puanı kusur hesabına yalnız doldurulunca girer; yaya silinince sıra kayar', () => {
    const c = dosya()
    expect(sorumlulukHesapla(c, DEFAULT_SETTINGS).taraflar.some((t) => t.tur === 'yaya')).toBe(false)
    c.modules['kacinma-mutalaa'] = { yayalar: [{}, { temelKusurPuani: 50, senaryoPuanlari: [2, 0, 0, 0, 0] }] }
    expect(sorumlulukHesapla(c, DEFAULT_SETTINGS).taraflar.find((t) => t.key === 'yaya-1')?.S).toBe(20)
    varlikSil(c, 'yayalar', 0, () => null)
    expect((c.modules['kacinma-mutalaa'] as { yayalar: { temelKusurPuani?: number }[] }).yayalar[0].temelKusurPuani).toBe(50)
  })
})
