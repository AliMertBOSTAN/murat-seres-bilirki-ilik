import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { Packer } from 'docx'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { normalizeCase, type CaseData } from '@/model/case'
import { raporModeli } from '@/lib/raporModeli'
import { buildDocxChildren, docxBelgesi } from '@/lib/docx'
import { udfIcerigi } from '@/lib/udf'
import { raporPlani, tarafSatirlari } from '@/lib/rapor'
import { sablonluRaporPlani } from '@/lib/mahkemeSablonu'
import { gorunen, kartYeri, satirYeri, temizYazi, yaziHaritasi } from '@/lib/onizlemeDuzeni'

const S = DEFAULT_SETTINGS
const ozet = { rows: [], etken: 0, incelenmeli: 0 }
const secim = { bolumler: {}, haricKartlar: new Set<string>() }
function ornek(sablon?: 'mahkeme'): CaseData {
  const s = JSON.parse(readFileSync('content/core/sample-case.json', 'utf8'))
  const c = normalizeCase(s.case ?? s)
  c.rapor = { bolumler: {}, haricKartlar: [], sablon }
  return c
}
/** Word ve UYAP çıktılarının düz metni */
async function ciktilar(c: CaseData) {
  const all = evaluateAll(c, S)
  const z = await JSZip.loadAsync(await Packer.toBuffer(docxBelgesi(buildDocxChildren(c, ozet, all, S))))
  return [(await z.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, '\n'), udfIcerigi(raporModeli(c, ozet, all, S))]
}

describe('Önizlemede yerinde düzenleme', () => {
  for (const sablon of [undefined, 'mahkeme'] as const) it(`düzeltme, silme ve eklenen yazı Word ve UYAP çıktısına girer (${sablon ?? 'bağımsız'})`, async () => {
    const c = ornek(sablon), all = evaluateAll(c, S)
    const plan = sablonluRaporPlani(c, S, all, secim)
    const kartlar = plan.flatMap((b) => (b.tur === 'kartlar' ? b.list : []))
    const k = kartlar.find((x) => x.result.st02 && x.result.aciklama && x.result.nedensellik)!, v1 = kartlar.find((x) => !x.result.st02 && x.entry?.tespit?.yontemler?.length)!
    const silinen = k.result.nedensellik
    const tablo = sablon ? 'kapak' : 'taraflar', etiket = sablon ? 'SANIK' : tarafSatirlari(c)[1][0]
    c.rapor!.duzeltmeler = {
      [kartYeri(k, 'aciklama')]: { asil: k.result.aciklama, metin: 'DÜZELTİLMİŞ TANIM\nikinci satır' }, [kartYeri(k, 'nedensellik')]: { asil: silinen, metin: '' },
      [kartYeri(v1, 'tespit')]: { asil: 'x', metin: 'DÜZELTİLMİŞ TESPİT' }, [satirYeri(tablo, etiket)]: { asil: '', metin: 'DÜZELTİLMİŞ TARAF' },
    }
    c.rapor!.ekYazilar = [{ id: '1', yer: `kart|${keyOf(k.def.id, k.entityIndex)}`, metin: 'KART ALTI NOT\nikinci paragraf' }, { id: '2', yer: sablon ? 'ana|mb-analiz' : 'bolum|yer-zaman', metin: 'BÖLÜM NOTU' }, { id: '3', yer: 'ana|yok', metin: 'YERSİZ' }]
    for (const x of await ciktilar(c)) {
      for (const y of ['DÜZELTİLMİŞ TANIM', 'ikinci satır', 'DÜZELTİLMİŞ TESPİT', 'DÜZELTİLMİŞ TARAF', 'KART ALTI NOT', 'ikinci paragraf', 'BÖLÜM NOTU']) expect(x).toContain(y)
      expect(x).not.toContain('YERSİZ')
      expect(x.indexOf('DÜZELTİLMİŞ TANIM')).toBeLessThan(x.indexOf('KART ALTI NOT'))
    }
    // Bilgi bankası, hesap ve öteki kartlar değişmez
    expect(evaluateAll(c, S).get(keyOf(k.def.id, k.entityIndex))!.result).toEqual(k.result)
    const sonra = sablonluRaporPlani(c, S, all, secim).flatMap((b) => (b.tur === 'kartlar' ? b.list : []))
    expect(sonra.map((x) => x.result.durum)).toEqual(kartlar.map((x) => x.result.durum))
    expect(sonra.find((x) => x.def.id === k.def.id)!.result.nedensellik).toBe('')
  })
  it('düzenleme yoksa plan aynen kalır', () => {
    const c = ornek(), all = evaluateAll(c, S)
    expect(sablonluRaporPlani(c, S, all, secim)).toEqual(raporPlani(c, S, all, secim))
  })
  it('düzeltmenin asıl metni haritada bulunur (aslı değişeni işaretlemek için)', () => {
    const c = ornek('mahkeme'), all = evaluateAll(c, S), plan = sablonluRaporPlani(c, S, all, secim)
    const m = yaziHaritasi(plan, { taraflar: tarafSatirlari(c) }, S)
    const k = plan.flatMap((b) => (b.tur === 'kartlar' ? b.list : []))[0]
    expect(m.get(kartYeri(k, 'aciklama'))).toBe(gorunen(k.result.aciklama))
    expect(m.get(satirYeri('konu', 'İnceleme türü'))).toBe(gorunen(c.gorevlendirme.incelemeTuru))
    expect(m.has(satirYeri('kapak', 'SANIK'))).toBe(true)
  })
  it('yazılan metin temizlenir, satırlar korunur', () => expect(temizYazi('  a\u00a0 b \n\n\n c  ')).toBe('a b\nc'))
})
