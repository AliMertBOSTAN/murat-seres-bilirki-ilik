import { describe, it, expect } from 'vitest'
import JSZip from 'jszip'
import { Packer, Paragraph } from 'docx'
import { normalizeCase } from '@/model/case'
import { belgeBasligiVar, belgeBasligiVerisi } from '@/lib/belgeBasligi'
import { docxBelgeBasligi, docxBelgesi } from '@/lib/docx'

describe('Sayfa üstü belge başlığı', () => {
  it('seçilmemişse bağımsız düzende açık, mahkeme şablonunda kapalı; seçim ikisinde de geçerli', () => {
    const c = normalizeCase({})
    expect(belgeBasligiVar(c)).toBe(true)
    c.rapor!.sablon = 'mahkeme'; expect(belgeBasligiVar(c)).toBe(false)
    c.rapor!.bolumler['belge-basligi'] = true; expect(belgeBasligiVar(c)).toBe(true)
    c.rapor!.sablon = 'serbest'; c.rapor!.bolumler['belge-basligi'] = false; expect(belgeBasligiVar(c)).toBe(false)
  })
  it('Word üstbilgisinde aynı hücreler ve sayfa numarası; kapalıyken yok', async () => {
    const c = normalizeCase({}), tarih = new Date('2026-12-19T12:00:00')
    const ust = async (bas?: string, acik = true) => {
      const z = await JSZip.loadAsync(await Packer.toBuffer(docxBelgesi([new Paragraph('x')], undefined, bas, acik ? docxBelgeBasligi(c, { dokNo: 'DOK-7' }, tarih) : undefined)))
      return (await Promise.all(Object.keys(z.files).filter((n) => /word\/header\d+\.xml$/.test(n)).map((n) => z.file(n)!.async('string')))).join('')
    }
    for (const bas of [undefined, 'ESAS NO: 2025/216']) {
      const x = await ust(bas)
      for (const [l] of belgeBasligiVerisi(c, {}, tarih).sag.flat()) expect(x).toContain(l)
      for (const y of ['DOK-7', '19.12.2026', 'NUMPAGES', 'SERESLER BİLİRKİŞİLİK', ...(bas ? [bas] : [])]) expect(x).toContain(y)
    }
    expect(await ust(undefined, false)).toBe('')
  })
})
