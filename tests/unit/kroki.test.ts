/** Kaza krokisi: kayıttan okuma, çizim, düzenleme hesapları, rapor / tutanak / şablon yeri, Word ve UYAP */
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import { Document, Packer } from 'docx'
import JSZip from 'jszip'
import { normalizeCase, type CaseData } from '@/model/case'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { buildSummary } from '@/engine/summary'
import { raporModeli } from '@/lib/raporModeli'
import { sablonluRaporPlani } from '@/lib/mahkemeSablonu'
import { docxOgeleri } from '@/lib/docx'
import { udfIcerigi } from '@/lib/udf'
import { ekIdleri } from '@/lib/ekler'
import { yolIzinli } from '@/lib/yetki'
import { AILELER } from '@/modules/arac-hasar/veri'
import { cizimSirasi, krokiSvg, ogeSvg, olcuYazisi, sinir } from '@/lib/kroki/cizim'
import { ARAC_BOYUTU, aracOgeleri, boyutla, dosyaAraclari, gosterim, krokiNotlari, krokiOku, KROKI_GORSEL_ID, LEVHALAR, OLCEKSIZ, TANIM, uclar, ucCek, yeniOge, type Oge, type OgeTuru } from '@/lib/kroki/model'

const TURLER = Object.keys(TANIM) as OgeTuru[]
const CIZIM = { kaynak: 'cizim', alan: 60, aciklama: 'Çarpma anı', ogeler: [{ ...yeniOge('arac', 60, []), yazi: '1', ad: '1. Araç — Otomobil' }, yeniOge('kavsak-4', 60, [])] }
const DOSYA = { kaynak: 'dosya', ogeler: [], dosya: { id: 'kr1', name: 'kroki.jpg', type: 'image/jpeg', size: 10, w: 800, h: 600 } }
const dosya = (kroki: unknown, ek: object = {}): CaseData => normalizeCase({ id: 'd', kroki, araclar: [{ cinsi: 'Otomobil' }], dosya: { il: 'Ankara', ...ek }, factorEntries: [], ekler: [{ id: 'f1', name: 'a.jpg', type: 'image/jpeg', size: 1 }] } as never)
const TUTANAK = { raporTuru: 'KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI' }
const plan = (c: CaseData, bolumler: Record<string, boolean> = { kroki: true }) => sablonluRaporPlani(c, S, evaluateAll(c, S), { bolumler, haricKartlar: new Set() })
const model = (c: CaseData, bolumler: Record<string, boolean> = { kroki: true }) => { const all = evaluateAll(c, S); return raporModeli(c, { ...buildSummary([...all.values()].map((k) => ({ def: k.def, result: k.result, muteala: '' }))), etken: 0, incelenmeli: 0 }, all, S, { bolumler, haricKartlar: new Set() }) }

describe('kayıttan okuma', () => {
  it('kroki yoksa boş; bozuk ve tanınmayan öğeler atılır, sayılar sınırlanır', () => {
    expect(krokiOku({})).toMatchObject({ kaynak: 'cizim', alan: 60, ogeler: [] })
    for (const k of [null, 'x', [], { ogeler: 'x' }, { ogeler: [null, 5, {}, { tur: 'yok', x: 0, y: 0 }, { tur: 'arac', x: NaN, y: 0 }, { tur: 'constructor', x: 0, y: 0 }] }]) expect(krokiOku({ kroki: k }).ogeler).toEqual([])
    const [o] = krokiOku({ kroki: { ogeler: [{ tur: 'yol', x: 9999, y: 0, boy: -5, serit: 99, aci: -90, renk: 'red;}', cizgi: 'zz' }] } }).ogeler
    expect(o).toMatchObject({ x: 500, boy: 4, serit: 8, aci: 270, cizgi: 'kesik' }); expect(o.renk).toBeUndefined()
  })
  it('metinler çizimde kaçışlanır', () => {
    const svg = krokiSvg(krokiOku({ kroki: { ogeler: [{ tur: 'yazi', x: 0, y: 0, yazi: '<script>alert(1)</script>"&' }, { tur: 'arac', x: 0, y: 0, yazi: '<b>', aile: '"><x' }] } }))
    expect(svg).not.toMatch(/<script|<b>|"><x/); expect(svg).toContain('&#60;script')
  })
})

describe('çizim', () => {
  it('her öğe, araç türü ve levha geçerli çizilir; sınır kutusu vardır', () => {
    const hepsi: Oge[] = [...TURLER.map((t) => yeniOge(t, 60, [])), ...AILELER.map((a) => yeniOge('arac', 60, [], { aile: a.id, boy: ARAC_BOYUTU[a.id][0], en: ARAC_BOYUTU[a.id][1] })), ...Object.keys(LEVHALAR).map((levha) => yeniOge('levha', 60, [], { levha: levha as never })),
      ...(['kavsak-t', 'kavsak-4', 'donel', 'yol', 'viraj'] as const).flatMap((t) => [1, 2, 3, 6].map((serit) => yeniOge(t, 60, [], { serit, refuj: true, gecit: true, boy: TANIM[t].enAz })))]
    for (const o of hepsi) {
      const s = ogeSvg(o), k = sinir(o)
      expect(s, o.tur).not.toMatch(/NaN|undefined|Infinity|width="-|height="-| r="-/); expect(s.length).toBeGreaterThan(80); expect(k.w).toBeGreaterThan(0); expect(k.h).toBeGreaterThan(0)
    }
  })
  it('ölçü yazısı: sayıya m eklenir, metin aynen kalır, boşken uzunluk; sığmayan yazı çizginin yanına geçer', () => {
    const y = (yazi?: string) => olcuYazisi(yeniOge('olcu', 60, [], { boy: 12.5, yazi }))
    expect([y('12'), y('7,5'), y('Fren izi 12 m'), y(' '), y()]).toEqual(['12 m', '7,5 m', 'Fren izi 12 m', '12,5 m', '12,5 m'])
    const yer = (boy: number, aci: number) => /<text x="([-\d.]+)" y="([-\d.]+)"/.exec(ogeSvg(yeniOge('olcu', 60, [], { boy, aci, yazi: '12' })))!.slice(1).map(Number)
    expect(yer(20, 90)).toEqual([0, 0]); expect(yer(2, 90)[1]).toBeLessThan(-1); expect(yer(2, 270)[1]).toBeLessThan(-1); expect(yer(1, 0)[0]).toBeGreaterThan(1); expect(yer(1, 180)[0]).toBeGreaterThan(1)
  })
  it('sonradan eklenen yol aracı örtmez', () => { expect(cizimSirasi(CIZIM.ogeler).map((o) => o.tur)).toEqual(['kavsak-4', 'arac']) })
})

describe('düzenleme', () => {
  it('uç çekilince öteki uç yerinde kalır; dik yöne oturur', () => {
    for (const uc of [0, 1] as const) {
      const o = yeniOge('ok', 60, [], { x: 0, y: 0, boy: 10 }), sabit = uclar(o)[uc ? 0 : 1]
      const y = ucCek(o, uc, 14, 3), s = uclar(y)[uc ? 0 : 1]
      expect(s[0]).toBeCloseTo(sabit[0], 0); expect(s[1]).toBeCloseTo(sabit[1], 0); const u = uclar(y)[uc]; expect(Math.hypot(u[0] - 14, u[1] - 3)).toBeLessThan(0.3)
    }
    expect(ucCek(yeniOge('yol', 60, [], { x: 0, y: 0, boy: 20, aci: 90 }), 0, 30, 0.5).aci).toBe(90)
  })
  it('araç oranıyla büyür, bina kenarları ayrı değişir, sınır aşılmaz', () => {
    const a = boyutla(yeniOge('arac', 60, []), [1, 2], [2, 4]); expect([a.boy, a.en]).toEqual([9, 3.6])
    expect(boyutla(yeniOge('bina', 60, []), [6, 4], [10, 3])).toMatchObject({ en: 20, boy: 6 })
    expect(boyutla(yeniOge('arac', 60, []), [1, 1], [900, 900]).boy).toBe(40)
  })
  it('Veri Girişi araçları türüyle ve numarasıyla gelir; çekici + yarı römork iki parçadır; belirsiz cins bildirilir', () => {
    const h = dosyaAraclari({ araclar: [{ cinsi: 'Kamyon' }, { cinsi: 'Çekici + yarı römork' }, {}] })
    expect(h.map((x) => x.ad)).toEqual(['1. Araç — Kamyon', '2. Araç — Çekici + yarı römork', '3. Araç']); expect(h[2].parcalar).toEqual([{ aile: 'otomobil', belirsiz: true }])
    const o = aracOgeleri(h[1], 60, []); expect(o.map((x) => x.aile)).toEqual(['cekici', 'romork']); expect(o.map((x) => x.yazi)).toEqual(['2', undefined])
    const ilk = yeniOge('arac', 60, []); expect(yeniOge('arac', 60, [ilk]).x).not.toBe(ilk.x)
  })
})

describe('rapor, tutanak ve çıktılar', () => {
  const sira = (c: CaseData, b?: Record<string, boolean>) => plan(c, b).map((x) => x.tur)
  it('seçilmedikçe ya da boşken hiçbir düzende yoktur; seçilince eklerden hemen öncedir', () => {
    for (const ek of [{}, TUTANAK, { mahkemeAdi: 'ANKARA 1. ASLİYE CEZA MAHKEMESİ' }]) {
      const c = dosya(CIZIM, ek); if ('mahkemeAdi' in ek) c.rapor!.sablon = 'mahkeme'
      expect(sira(c, {})).not.toContain('kroki'); expect(sira({ ...c, kroki: undefined })).not.toContain('kroki')
      expect(sira({ ...c, kroki: { ...CIZIM, kaynak: 'dosya' } })).not.toContain('kroki')
      const s = sira(c); expect(s.filter((x) => x === 'kroki')).toHaveLength(1); expect(s[s.indexOf('kroki') + 1]).toBe('ekler')
    }
    // Krokiden başka eki olmayan mahkeme şablonunda "belge bulunmamaktadır" yazılmaz
    const m = dosya(CIZIM); m.rapor!.sablon = 'mahkeme'; m.ekler = []
    expect(JSON.stringify(model(m))).not.toContain('Rapora eklenen belge bulunmamaktadır'); expect(JSON.stringify(model(m, {}))).toContain('Rapora eklenen belge bulunmamaktadır')
  })
  it('kroki kapalıyken çıktı, krokisi olmayan dosyayla aynıdır', () => {
    for (const ek of [{}, TUTANAK]) expect(plan(dosya(CIZIM, ek), {}).map((x) => JSON.stringify({ ...x, m: undefined }))).toEqual(plan(dosya(undefined, ek), {}).map((x) => JSON.stringify({ ...x, m: undefined })))
  })
  it('tutanakta bölüm numarası alır, başlık yinelenmez; altında açıklama, gösterim ve ölçeksiz notu vardır', () => {
    const m = model(dosya(CIZIM, TUTANAK)), t = JSON.stringify(m)
    expect(t).toMatch(/\d+\. KAZA KROKİSİ/); expect(t.match(/KAZA KROKİSİ/g)).toHaveLength(1)
    for (const x of ['Çarpma anı', 'Gösterim: (1) 1. Araç — Otomobil.', OLCEKSIZ]) expect(t).toContain(x)
    expect(krokiNotlari(krokiOku({ kroki: DOSYA }))).toEqual([]); expect(gosterim(krokiOku({}))).toBe('')
  })
  it('Word ve UYAP’a tek ve büyük görsel olarak gömülür; PDF dosyanın adı yazılır', async () => {
    const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (x) => x.charCodeAt(0))
    new DataView(png.buffer).setUint32(16, 1800); new DataView(png.buffer).setUint32(20, 1350)
    const g = model(dosya(CIZIM)).filter((b) => b.tur === 'gorseller' && b.tek), h = new Map([[KROKI_GORSEL_ID, png]])
    expect(g).toHaveLength(1)
    const zip = await JSZip.loadAsync(await Packer.toBuffer(new Document({ sections: [{ children: docxOgeleri(g, h) }] })))
    expect(await zip.file('word/document.xml')!.async('string')).toContain(`cx="${590 * 9525}"`)
    const w = Number(/<image [^>]*width="([\d.]+)"/.exec(udfIcerigi(g, h))![1]); expect(w).toBeGreaterThan(400)
    expect(JSON.stringify(model(dosya({ ...DOSYA, dosya: { ...DOSYA.dosya, name: 'k.pdf', type: 'application/pdf' } })))).toContain('Kroki dosyası: k.pdf')
  })
  it('yüklenen kroki ek olarak korunur ve taşınır; sayfa veri girişi rolüne açıktır', () => {
    expect([...ekIdleri(dosya(DOSYA))].sort()).toEqual(['f1', 'kr1']); expect(yolIzinli({ role: 'kullanici', rol: 'veri-girisi' } as never, '/dosya/kroki')).toBe(true)
  })
})
