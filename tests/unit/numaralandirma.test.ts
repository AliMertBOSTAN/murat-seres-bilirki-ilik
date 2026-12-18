import { describe, expect, it } from 'vitest'
import { ALL_FACTORS, GROUP_TITLES } from '@/content'

const gorunen = (g: string) => ALL_FACTORS.filter((f) => f.group === g && !f.draft && !f.legacy)
const ust = (kod: string) => kod.split('.').filter(Boolean).slice(0, 2).join('.')

describe('kart numaraları sol menüdeki bölüm numaralarıyla', () => {
  it('bölüm başlıkları menüyle aynı numarayı taşır', () => {
    expect(GROUP_TITLES['yol-elemanlari']).toBe('2. Yol ve Çevre Elemanları')
    expect(GROUP_TITLES['arac-st02']).toBe('3. Araçlar')
    expect(GROUP_TITLES.surucu).toBe('4. Sürücüler')
    expect(GROUP_TITLES.yolcu).toBe('5. Yolcular')
    expect(GROUP_TITLES.yaya).toBe('6. Yayalar')
  })
  it.each([['yol-elemanlari', '2'], ['arac-st02', '3'], ['arac', '3'], ['surucu', '4'], ['yolcu', '5'], ['yaya', '6']])('%s kartları %s. ile başlar, başlık numarası kodla aynı', (g, no) => {
    for (const f of gorunen(g)) {
      expect(f.displayCode.startsWith(`${no}.`), `${f.id} ${f.displayCode}`).toBe(true)
      expect(f.title.startsWith(`${f.displayCode.replace(/\.$/, '')} `), f.title).toBe(true)
    }
  })
  it('görünen kartlarda kod tekrarı ve boşluk yok (araç ek tespitleri araçların devamı)', () => {
    for (const grup of [['yol-elemanlari'], ['arac-st02', 'arac'], ['surucu'], ['yolcu'], ['yaya']]) {
      const kodlar = grup.flatMap(gorunen).map((f) => f.displayCode)
      expect(new Set(kodlar).size).toBe(kodlar.length)
      const ustler = [...new Set(kodlar.map(ust))].map((k) => Number(k.split('.')[1]))
      expect(ustler).toEqual(ustler.map((_, i) => i + 1))
    }
  })
  it('örnekler: araç cinsi 3.1, sigortalar 3.12.x, ilk sürücü kartı 4.1, ilk yolcu 5.1, ilk yaya 6.1', () => {
    expect(gorunen('arac-st02')[0].title).toBe('3.1 ARAÇ CİNSİ')
    expect(gorunen('arac-st02').find((f) => /KASKO/.test(f.title))?.displayCode).toBe('3.12.2.')
    expect(gorunen('surucu')[0].displayCode).toBe('4.1.')
    expect(gorunen('yolcu')[0].displayCode).toBe('5.1.')
    expect(gorunen('yaya')[0].displayCode).toBe('6.1.')
  })
})
