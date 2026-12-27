import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { newCase } from '@/model/case'
import { NORMATIF } from '@/engine/normatif'
import { suretIcin } from '@/lib/veriTablolari'
import { TESPIT_OLCEGI } from '@/modules/sorumluluk/ayar'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'

const dosya = (sorular = [2, 2, 2, 2, 2, 0, 0]) => { const c = newCase('t', 'paket'); c.modules = { kurumlar: { kayitlar: [{ id: 'a', ad: 'X', tur: 't-kavsak', kalemler: { 'tt-2': { durum: 'eksik', o: 5, s: 5 } } }] }, sorumluluk: { taraflar: { 'tespit-a': { sucunNevi: sorular } } } }; return c }
const t = (c = dosya(), s = S) => sorumlulukHesapla(c, s).taraflar.find((x) => x.key === 'tespit-a')!
const ayar = (p: object) => ({ ...S, sorumluluk: { ...S.sorumluluk, ...p } })

describe('kurum puanı sürücü ölçeğinde', () => {
  it('katsayı kaynaktaki en ağır sürücü maddesinden gelir: 25 puanlık kalem 140 olur', () => {
    const srnk = NORMATIF.listeler.filter((l) => l.id.startsWith('srnk-'))
    expect(srnk).toHaveLength(5); for (const l of srnk) { const b = l.bant.indeks ?? 2; expect(Math.max(...l.maddeler.filter((m) => !m.baslik).map((m) => m.tehlike[b] * m.risk[b]))).toBe(TESPIT_OLCEGI * 25); expect(l.kd!.varsayilan).toBe(S.sorumluluk.kurumKd) }
    expect(t().S).toBeCloseTo(140)
  })
  it('Suçun Nevi kurumun puanını değiştirir; KD 0 ise değiştirmez, elle KD önce gelir, kuruluş ayrı', () => {
    expect(t().AA).toBeCloseTo(140 * 1.5); expect(t(dosya([1, 1, 1, 1, 0, 0, 0])).AA).toBeCloseTo(140 * 1.2)
    expect(t(dosya(), ayar({ kurumKd: 0 }))).toMatchObject({ kd: null }); expect(t(dosya(), ayar({ kurumKd: 0 })).AA).toBeCloseTo(140)
    const c = dosya(); (c.modules.sorumluluk as { taraflar: Record<string, object> }).taraflar['tespit-a'] = { sucunNevi: [10], kd: 2 }; expect(t(c)).toMatchObject({ kd: 2, kdKaynak: 'elle' })
    expect(t(dosya(), ayar({ kurulusKd: 0 })).kd).toBe(1)
  })
  it('suret alındığı değerlerle kalır: işaretsiz olan eski hesapla, işaretli olan kendi katsayısıyla', () => {
    const eski = dosya(); eski.rapor = { bolumler: {}, haricKartlar: [], tespitKusuru: true, ayniKurum: true }; expect(t(suretIcin(eski))).toMatchObject({ S: 25, AA: 25 })
    const yeni = dosya(); yeni.rapor = { ...eski.rapor, kurumHesabi: { tespitKatsayisi: 3, kurumKd: 1 } }; expect(t(suretIcin(yeni), ayar({ tespitKatsayisi: 9 })).S).toBe(75)
  })
})
