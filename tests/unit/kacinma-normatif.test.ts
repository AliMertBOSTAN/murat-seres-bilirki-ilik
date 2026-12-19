import { describe, expect, it } from 'vitest'
import { newCase } from '@/model/case'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { NORMATIF } from '@/engine/normatif'
import { varsayilanEslesme, senaryoOnerisi, surucuNormatifBagi, eslesmeTablosu } from '@/modules/kacinma-mutalaa/normatifBag'
import { kacinmaRaporVerisi } from '@/modules/kacinma-mutalaa/ReportSection'

const liste = NORMATIF.listeler.find((l) => l.id === 'srnk-1')!
const madde = (re: RegExp) => liste.maddeler.find((m) => !m.baslik && re.test(m.metin))!

function dosya(cevaplar: Record<string, string>) {
  const c = newCase('t', 't')
  c.suruculer = [{ adi: 'A' }] as typeof c.suruculer
  ;(c.suruculer[0] as Record<string, unknown>).normatif = { listeler: ['srnk-1'], kayit: { 'srnk-1': { cevaplar } } }
  c.kazaYeri.azamiHiz = 90
  return c
}

describe('Kazadan Kaçınma ↔ sürücü normatif kuralları', () => {
  it('otomatik eşleme: hız / takip → durup-fren + normatif hız; şerit → sola / sağa; genel → yok', () => {
    expect(varsayilanEslesme('Otoyolda seyir halindeyken hız sınırlarına uydunuz mu?')).toEqual([2, 4])
    expect(varsayilanEslesme('Şerit değiştirmeden önce aynalarınızı kontrol ettiniz mi?')).toEqual([0, 1])
    expect(varsayilanEslesme('Emniyet kemeri takılı mıydı?')).toEqual([])
    expect(varsayilanEslesme('Takıldınız mı?', '1. Hız, Takip Mesafesi ve Yol Koşulları')).toEqual([2, 4]) // başlıktan
  })
  it('senaryo puanı önerisi payla orantılı çarpana en yakın puan', () => {
    expect(senaryoOnerisi(0, true)).toBeNull()
    expect(senaryoOnerisi(0.4, true)).toBe(2) // hedef çarpan 2
    expect(senaryoOnerisi(0.8, true)).toBe(4)
    expect(senaryoOnerisi(1, false)).toBe(1) // Excel eşlemesi: 1 → ×5
  })
  it('ihlal puanları eşlendiği senaryolara eşit bölünür; pay ve öneri hesaplanır', () => {
    const hiz = madde(/hız sınırlarına/i), serit = madde(/Şerit değiştirmeden/i)
    const c = dosya({ [hiz.key]: 'Hayır', [serit.key]: 'Hayır' })
    const b = surucuNormatifBagi(c, 0, DEFAULT_SETTINGS)
    expect(b.ihlaller).toHaveLength(2)
    expect(b.toplam).toBeGreaterThan(0)
    const toplamSenaryo = b.senaryolar.reduce((a, s) => a + s.puan, 0)
    expect(toplamSenaryo).toBeCloseTo(b.toplam, 6) // eşlenmeyen yok: dağıtım toplamı korur
    expect(b.senaryolar[3].maddeler).toHaveLength(0)
    expect(b.senaryolar[2].maddeler.map((m) => m.metin)).toContain(hiz.metin)
    expect(b.senaryolar[0].oneri).not.toBeNull()
  })
  it('yönetici eşlemesi otomatiği ezer', () => {
    const hiz = madde(/hız sınırlarına/i)
    const settings = { ...DEFAULT_SETTINGS, kacinmaEslesme: { [`srnk-1:${hiz.key}`]: [3] } }
    const b = surucuNormatifBagi(dosya({ [hiz.key]: 'Hayır' }), 0, settings)
    expect(b.senaryolar[3].pay).toBe(1)
    expect(b.senaryolar[2].maddeler).toHaveLength(0)
    expect(eslesmeTablosu(settings).find((t) => t.liste.id === 'srnk-1')!.maddeler.find((x) => x.m.key === hiz.key)!.degisti).toBe(true)
  })
  it('rapor: senaryo satırında normatif pay, altında ihlal edilen kurallar', () => {
    const hiz = madde(/hız sınırlarına/i)
    const c = dosya({ [hiz.key]: 'Hayır' })
    c.modules['kacinma-mutalaa'] = { suruculer: [{ senaryoPuanlari: [0, 0, 2, 0, 2] }] }
    const v = kacinmaRaporVerisi(c, DEFAULT_SETTINGS)
    expect(v.suruculer[0].senaryolar[2].join(' ')).toMatch(/Normatif: 1 madde/)
    expect(v.suruculer[0].dayanak).toMatch(/İhlal edilen normatif kurallar/)
    expect(v.suruculer[0].dayanak).toMatch(/3, 5\. senaryo/)
  })
  it('normatif ihlal yoksa rapor tablosu eskisi gibi (ek sütun ve paragraf yok)', () => {
    const c = dosya({})
    c.modules['kacinma-mutalaa'] = { suruculer: [{}] }
    const v = kacinmaRaporVerisi(c, DEFAULT_SETTINGS)
    expect(v.suruculer[0].senaryolar[0]).toHaveLength(4)
    expect(v.suruculer[0].dayanak).toBe('')
  })
})
