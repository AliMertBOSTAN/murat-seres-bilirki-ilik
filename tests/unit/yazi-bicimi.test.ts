import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { Packer } from 'docx'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { normalizeCase, type CaseData } from '@/model/case'
import { raporModeli } from '@/lib/raporModeli'
import { buildDocxChildren, docxBelgesi } from '@/lib/docx'
import { udfIcerigi } from '@/lib/udf'
import { sablonluRaporPlani } from '@/lib/mahkemeSablonu'
import { bicimAnahtari, bicimle, bicimYaz, duzMetin, isaretle, kes, parcala, sadelestir, uyarla, type Parca } from '@/lib/yaziBicimi'

const P: Parca[] = [{ metin: 'düz ' }, { metin: 'kalın', k: true }, { metin: ' ve ' }, { metin: 'çizili', a: true, u: true, f: 1, p: 14, r: 1 }]
const METIN = 'düz kalın ve çizili'

describe('Yazı biçimi', () => {
  it('işaretli metin gidiş-dönüş; birleştirme ve satır bölme biçimi bozmaz', () => {
    expect(parcala(isaretle(P))).toEqual(P)
    expect(duzMetin(isaretle(P))).toBe(METIN)
    expect(parcala(`A — ${isaretle(P)}`).map((x) => x.metin).join('')).toBe(`A — ${METIN}`)
    const [a, b] = isaretle([{ metin: 'bir\niki', k: true }]).split('\n')
    expect([parcala(a), parcala(b)]).toEqual([[{ metin: 'bir', k: true }], [{ metin: 'iki', k: true }]])
    expect(parcala('')).toEqual([]); expect(parcala('Yalnız metin')).toEqual([{ metin: 'Yalnız metin' }])
  })
  it('kesme, sadeleştirme ve başka ekranda değişen metne uyarlama', () => {
    expect(kes(P, 4, 9)).toEqual([{ metin: 'kalın', k: true }])
    expect(sadelestir([{ metin: 'a', k: true }, { metin: '' }, { metin: 'b', k: true }])).toEqual([{ metin: 'ab', k: true }])
    const y = uyarla({ metin: METIN, parcalar: P }, 'düz kalın veya çizili')
    expect(y.map((x) => x.metin).join('')).toBe('düz kalın veya çizili')
    expect(y.filter((x) => x.k || x.a).map((x) => x.metin)).toEqual(['kalın', 'çizili'])
  })
  it('paragraflı kaynakta biçim metniyle bulunur: paragraf araya girse de yerini şaşırmaz; soru numarası metne karışmaz', () => {
    expect(bicimAnahtari('metin|sonuc|2')).toBe('metin|sonuc'); expect(bicimAnahtari('kart|x#0|aciklama')).toBe('kart|x#0|aciklama')
    const b = bicimYaz(undefined, 'metin|sonuc|0', '', [{ metin: 'ilk ' }, { metin: 'cümle\nikinci', k: true }])
    const c = { rapor: { bolumler: {}, haricKartlar: [], bicimler: b } }
    expect(parcala(bicimle(c, 'metin|sonuc|5', 'ikinci'))).toEqual([{ metin: 'ikinci', k: true }])
    expect(bicimle(c, 'metin|sonuc|0', 'başka')).toBe('başka')
    const s = bicimYaz(undefined, 'soru|0', '1. Hız?', [{ metin: '1. ' }, { metin: 'Hız?', k: true }])
    expect(s).toEqual({ soru: [{ metin: 'Hız?', parcalar: [{ metin: 'Hız?', k: true }] }] })
    // Biçim temizlenince kayıt kalmaz
    expect(bicimYaz(s, 'soru|0', '1. Hız?', [{ metin: '1. Hız?' }])).toBeUndefined()
  })
  for (const sablon of [undefined, 'mahkeme'] as const) it(`Word ve UYAP çıktısında biçim var, işaret yok (${sablon ?? 'bağımsız'})`, async () => {
    const s = JSON.parse(readFileSync('content/core/sample-case.json', 'utf8'))
    const c: CaseData = normalizeCase(s.case ?? s)
    c.rapor = { bolumler: {}, haricKartlar: [], sablon }
    const k = sablonluRaporPlani(c, S, evaluateAll(c, S), { bolumler: {}, haricKartlar: new Set() }).flatMap((b) => (b.tur === 'kartlar' ? b.list : [])).find((x) => x.result.st02 && x.result.aciklama)!
    const key = keyOf(k.def.id, k.entityIndex)
    const e = c.factorEntries.find((x) => keyOf(x.factorId, x.entityIndex) === key)!
    e.muteala = METIN
    c.rapor.ekYazilar = [{ id: '1', yer: `kart|${key}`, metin: 'Ek not' }]
    c.rapor.bicimler = { [`muteala|${key}`]: [{ metin: METIN, parcalar: P }], 'ek|1': [{ metin: 'Ek not', parcalar: [{ metin: 'Ek not', i: true, f: 7 }] }] }
    const all = evaluateAll(c, S), ozet = { rows: [], etken: 0, incelenmeli: 0 }
    const xml = await (await JSZip.loadAsync(await Packer.toBuffer(docxBelgesi(buildDocxChildren(c, ozet, all, S))))).file('word/document.xml')!.async('string')
    const run = xml.split('<w:r>').find((x) => x.includes('>çizili<'))!
    for (const y of ['<w:u w:val="single"', '<w:strike', 'w:ascii="Arial"', '<w:sz w:val="28"', 'w:val="C00000"']) expect(run).toContain(y)
    expect(xml.split('<w:r>').find((x) => x.includes('>kalın<'))).toContain('<w:b')
    expect(xml.split('<w:r>').find((x) => x.includes('>Ek not<'))).toContain('Courier New')
    const udf = udfIcerigi(raporModeli(c, ozet, all, S))
    expect(udf).toContain(METIN)
    expect(udf).toMatch(/length="6" family="Arial" size="14" underline="true" strikethrough="true" foreground="-4194304"/)
    for (const x of [xml, udf]) expect(x).not.toMatch(/[\uE000-\uE002]/)
    // Kaynak düz kalır
    expect(e.muteala).toBe(METIN)
  })
})
