import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from '@/store/settingsStore'
import { SAMPLE_CASE } from '@/content'
import { evaluateAll } from '@/engine/selectors'
import { normalizeCase, type CaseData } from '@/model/case'
import { raporPlani, type RaporBolumu } from '@/lib/rapor'
import { raporModeli } from '@/lib/raporModeli'
import { raporIstegi } from '@/lib/raporKayitlari'
import { suretIcin } from '@/lib/veriTablolari'
import { diffSettings } from '@/lib/settingsDiff'
import { raporMenusu } from '@/layout/raporMenusu'
import { BANTLAR, KALEMLER, TURLER } from '@/modules/kurum-tespit/veri'
import { bantNo, hazirMutalaa, kademeNo, kalemler, tespitHesapla, yerlesimDisiMi, type TespitKaydi } from '@/modules/kurum-tespit/compute'
import { durumOnerileri, turOnerileri } from '@/modules/kurum-tespit/oneri'
import { tespitRaporModeli } from '@/modules/kurum-tespit/rapor'

const S = DEFAULT_SETTINGS
const sampleCase = (): CaseData => normalizeCase(structuredClone(SAMPLE_CASE) as never)
const kayit = (p: Partial<TespitKaydi> = {}): TespitKaydi => ({ id: 'k1', ad: 'Belediye', tur: 't-kavsak', ...p })
const dosya = (yc: Record<string, unknown> = {}, ye: Record<string, unknown> = {}): CaseData => { const c = structuredClone(sampleCase()); c.yolCevre = yc as never; c.yolEkipman = ye as never; c.factorEntries = c.factorEntries.filter((e) => !e.factorId.startsWith('yol-elemanlari')); c.modules = {}; c.guzergah = {}; return c }
const tespitli = (): CaseData => ({ ...sampleCase(), modules: { kurumlar: { kayitlar: [kayit({ kalemler: { 'tt-2': { durum: 'eksik', o: 4, s: 5 } } })] }, kuruluslar: { kayitlar: [kayit({ id: 'k2', ad: 'Dağıtım AŞ', tur: 'pano-elektrik', kalemler: { 'kr-01': { durum: 'mevcut' } } })] } } })
const ger = (id: string, tur: string) => KALEMLER.kurum.find((k) => k.id === id)!.gereklilik[tur]

describe('matris (ST02.04.33.02)', () => {
  it('26 Excel kalemi + rehberden 4 levha, 9 kesim türü; her kalemin her türde gerekliliği var, kimlikler tek', () => {
    expect(KALEMLER.kurum).toHaveLength(30); expect(TURLER.kurum).toHaveLength(9)
    for (const t of ['kurum', 'kurulus'] as const) {
      expect(new Set(KALEMLER[t].map((k) => k.id)).size).toBe(KALEMLER[t].length)
      for (const k of KALEMLER[t]) { expect(Object.keys(k.gereklilik)).toHaveLength(TURLER[t].length); expect(Object.values(k.gereklilik).every((g) => /^[ZOK]$/.test(g)), k.id).toBe(true); if (k.secenek) expect(KALEMLER[t].some((x) => x.id === k.secenek)).toBe(true) }
    }
  })
  it('örnek hücreler', () => { expect([ger('t-27', 'sinyalize'), ger('t-27', 'viraj'), ger('tt-37', 'donel'), ger('yat-09', 'donel'), ger('tt-2', 'donel')]).toEqual(['Z', 'K', 'Z', 'O', 'K']) })
})

describe('hesap', () => {
  it('1–25 arası her puanın bir düzeyi ve kademesi var; sınırlar skala sayfasıyla aynı', () => {
    for (let p = 1; p <= 25; p++) { expect(bantNo(p), String(p)).toBeGreaterThanOrEqual(0); expect(kademeNo(p), String(p)).not.toBeNull() }
    expect([4, 5, 10, 11, 16, 17, 20, 21].map((p) => BANTLAR[bantNo(p)].ad)).toEqual(['Düşük', 'Orta', 'Orta', 'Yüksek', 'Yüksek', 'Çok Yüksek', 'Çok Yüksek', 'Çok Kritik'])
    expect([4, 5, 10, 11, 16, 17].map(kademeNo)).toEqual([5, 3, 3, 2, 2, 1])
  })
  it('mevcut kalem puan almaz; aranmadı eksik sayılmaz; puan yalnız uygunsuzda', () => {
    const x = tespitHesapla(kayit({ kalemler: { 'b-38': { durum: 'mevcut', o: 5, s: 5 }, 'tt-27': { durum: 'aranmadi', o: 5, s: 5 }, 'yat-10': { durum: 'silik', o: 3, s: 4 } } }), S, 'kurum')
    expect([x.uygun, x.uygunsuz, x.enYuksek, x.kademe]).toEqual([1, 1, 12, 2]); expect(x.satirlar.find((y) => y.k.id === 'tt-27')!.belirsiz).toBe(true)
  })
  it('Dur ve Yol Ver birbirinin yerine geçer', () => {
    const k = { 'tt-1': { durum: 'mevcut' as const }, 'tt-2': { durum: 'eksik' as const, o: 5, s: 5 } }
    expect(tespitHesapla(kayit({ kalemler: k }), S, 'kurum')).toMatchObject({ uygunsuz: 0, enYuksek: null })
    expect(tespitHesapla(kayit({ kalemler: { 'tt-2': k['tt-2'] } }), S, 'kurum')).toMatchObject({ uygunsuz: 1, enYuksek: 25, kademe: 1 })
  })
  it('proje eşiği yalnız girilen sayımdan; yerleşim dışında araç eşiği uygulanmaz, kaza eşiği uygulanır', () => {
    const r = kayit({ sayim: { toplam: '800', tali: '180', kaza: '6' } })
    expect(tespitHesapla(kayit(), S, 'kurum').proje).toEqual([]); expect(tespitHesapla(r, S, 'kurum').proje).toHaveLength(2); expect(tespitHesapla(r, S, 'kurum', true).proje).toHaveLength(1)
    expect(yerlesimDisiMi(dosya({ hizRejimi: 'Yerleşim yeri dışı hız rejimi' }))).toBe(true); expect(yerlesimDisiMi(dosya({ hizRejimi: 'Yerleşim yeri hız rejimi' }))).toBe(false)
  })
  it('hazır mütalaa yalnız kaydı söyler; doldurulmamış yer tutucu kalmaz', () => {
    const r = kayit({ kalemler: { 'tt-2': { durum: 'eksik', o: 4, s: 5 } } }), m = hazirMutalaa(r, tespitHesapla(r, S, 'kurum'), S, 'kurum')
    expect(m).toContain('TT-2 Dur Levhası (eksik, zorunlu, 20 puan)'); expect(m).toContain('24–72 saat'); expect(m).not.toMatch(/[{}]|undefined|kusurlu/)
    expect(hazirMutalaa(kayit({ tur: undefined }), tespitHesapla(kayit({ tur: undefined }), S, 'kurum'), S, 'kurum')).toBe('')
  })
})

describe('öneriler', () => {
  const tur = (c: CaseData, t: 'kurum' | 'kurulus' = 'kurum') => turOnerileri(c, evaluateAll(c, S), S, t).map((x) => x.tur)
  it('kesim türü kartlardan; viraj + kavşak birleşir; belirlenemedi öneri vermez', () => {
    expect(tur(dosya({ kavsak: 'Işıklı kontrollü kavşak' }))[0]).toBe('sinyalize')
    expect(tur({ ...dosya({ kavsak: 'Üç kollu / T kavşak', virajliYol: 'Sağa viraj' }), guzergah: { yatayDikey: 'Viraj' } as never })).toEqual(['virajli-kavsak', 't-kavsak'])
    expect(tur({ ...dosya({ kavsak: 'Üç kollu / T kavşak' }), guzergah: { yatayDikey: 'Viraj' } as never })).toEqual(['virajli-kavsak', 't-kavsak'])
    expect(tur(dosya({ yerinKonumu: 'Viraj / kurp' }))).toEqual(['viraj']); expect(tur(dosya({ kavsak: 'Belirlenemedi', virajliYol: 'Belirlenemedi' }))).toEqual([])
  })
  it('tesis türü: çalışma yoksa kazı önerilmez; aranmadı işaretli kart sayılmaz', () => {
    expect(tur(dosya({ yoldaCalisma: 'Kazı çalışması' }), 'kurulus')).toEqual(['kazi']); expect(tur(dosya({ yoldaCalisma: 'Çalışma bulunmuyor' }), 'kurulus')).toEqual([])
    expect(tur({ ...dosya({ yoldaCalisma: 'Kazı çalışması' }), aranmadi: ['yolCevre.yoldaCalisma'] }, 'kurulus')).toEqual([])
  })
  it('levhanın türü belliyse tek kalem, değilse adaylar arasından seçilir', () => {
    const kapsam = KALEMLER.kurum.filter((k) => k.gereklilik['t-kavsak'] !== 'K')
    const o = (l: string) => { const c = dosya({}, { trafikIsaretLevhasi: l }); return durumOnerileri(c, evaluateAll(c, S), 'kurum', kapsam) }
    expect(o('Dur işareti')).toMatchObject([{ durum: 'mevcut', kalemler: ['tt-2'] }]); expect(o('Levha hasarlı/okunamaz')[0]).toMatchObject({ durum: 'hasarli' }); expect(o('Levha hasarlı/okunamaz')[0].kalemler.length).toBeGreaterThan(5)
  })
})

describe('raporda numara', () => {
  const plan = (c: CaseData, bolumler: Record<string, boolean>, s: Settings = S) => raporPlani(c, s, evaluateAll(c, s), { bolumler, haricKartlar: new Set() })
  const nolar = (p: RaporBolumu[]) => [...new Set(p.flatMap((b) => { const t = b.tur === 'yer-zaman' ? '1.' : b.tur === 'kartlar' ? b.ad : b.tur === 'modul' ? b.baslik : b.tur === 'normatif' ? `${b.no}.` : ''; const m = /^(\d+)\./.exec(t ?? ''); return m ? [Number(m[1])] : [] }))]
  const ACIK = { 'modul-kurumlar': true, 'modul-kuruluslar': true }
  const sirali = (p: RaporBolumu[]) => { const n = nolar(p); expect(n.length).toBeGreaterThan(2); expect(n).toEqual(n.map((_, i) => i + 1)) }
  const modulNo = (p: RaporBolumu[]) => p.flatMap((b) => (b.tur === 'modul' && /^\d/.test(b.baslik) ? [b.baslik] : []))
  it('varsayılan kapalı; açılınca yayalardan sonra, normatiften önce', () => {
    const c = tespitli(); expect(modulNo(plan(c, {}))).toEqual([]); sirali(plan(c, {}))
    const p = plan(c, ACIK); sirali(p); expect(modulNo(p)).toHaveLength(2)
    const i = p.findIndex((b) => b.tur === 'modul' && b.m.manifest.id === 'kurumlar'), n = p.findIndex((b) => b.tur === 'normatif'); if (n >= 0) expect(i).toBeLessThan(n)
  })
  it('hangi bölüm kapatılırsa kapatılsın atlama yok', () => {
    const c = tespitli()
    for (const kapali of ['modul-kurumlar', 'modul-kuruluslar', 'yol-elemanlari', 'arac-st02', 'arac', 'surucu', 'yaya', 'yolcu', 'yer-zaman']) { const p = plan(c, { ...ACIK, [kapali]: false }); const n = nolar(p).filter((x) => x); expect([...n].sort((a, b) => a - b), kapali).toEqual(n); if (kapali !== 'yer-zaman') sirali(p) }
  })
  it('kart çıkarılınca kodlar da atlamaz; bölümler tamsa kart adları değişmez', () => {
    const c = tespitli(), kart = (p: RaporBolumu[]) => p.flatMap((b) => (b.tur === 'kartlar' && b.g === 'yol-elemanlari' ? b.list : []))
    const ilk = kart(plan(c, {})); expect(ilk.length).toBeGreaterThan(3)
    const p = raporPlani(c, S, evaluateAll(c, S), { bolumler: {}, haricKartlar: new Set([`${ilk[0].def.id}#0`]) })
    const ust = [...new Set(kart(p).map((k) => Number(k.def.displayCode!.split('.')[1])))]; expect(ust).toEqual(ust.map((_, i) => i + 1))
    for (const k of kart(p)) expect(k.def.title.startsWith(k.def.displayCode!.replace(/\.$/, ''))).toBe(true)
  })
  it('dondurulmuş kopya: işaretsiz eski kopya eski numaralarda, yeni kopya sıralı', () => {
    const c = tespitli(), yeni = raporIstegi(c); expect(JSON.stringify(yeni)).toContain('"numaralama":"sirali"')
    const eski = suretIcin(c); expect(eski.rapor?.numaralama).toBe('eski')
    const ilk = (x: CaseData) => plan(x, { 'yol-elemanlari': false }).flatMap((b) => (b.tur === 'kartlar' && b.g === 'surucu' ? [b.list[0].def.displayCode] : []))[0]
    expect(ilk(eski)).toMatch(/^4\./); expect(ilk({ ...c, rapor: { bolumler: {}, haricKartlar: [], numaralama: 'sirali' } })).not.toMatch(/^4\./)
  })
  it('DOCX modeli aynı numaralı başlığı taşır', () => {
    const c = tespitli(), b = modulNo(plan(c, ACIK))[0]
    expect(tespitRaporModeli(c, S, 'kurum').length).toBeGreaterThan(3)
    expect(raporModeli(c, { rows: [], etken: 0, incelenmeli: 0 }, evaluateAll(c, S), S, { bolumler: ACIK, haricKartlar: new Set() }).filter((x) => x.tur === 'baslik').map((x) => (x as { metin: string }).metin)).toContain(b)
  })
})

describe('yönetici ve düzen', () => {
  it('kalem değişikliği, ekleme ve gizleme; gizli kalem durumu girilmiş dosyada kalır; fark listesinde görünür', () => {
    const s = mergeSettings({ kurumTespit: { kurum: { kalem: { 'tt-2': { ad: 'DUR', gereklilik: { 't-kavsak': 'O' } } }, gizli: ['b-38'], eklenen: [{ id: 'ek-1', kod: 'X', tur: 'Dikey', konum: 'Diğer', ad: 'Ayna', es: '', risk: '', gereklilik: { 't-kavsak': 'Z' } }] } } } as never)
    const k = kalemler(s, 'kurum'); expect(k.find((x) => x.id === 'tt-2')).toMatchObject({ ad: 'DUR', gereklilik: { 't-kavsak': 'O', kontrolsuz: 'Z' } }); expect(k).toHaveLength(31)
    const var_ = (r: TespitKaydi) => tespitHesapla(r, s, 'kurum').satirlar.some((x) => x.k.id === 'b-38'); expect(var_(kayit())).toBe(false); expect(var_(kayit({ kalemler: { 'b-38': { durum: 'eksik' } } }))).toBe(true)
    expect(diffSettings(S, s).some((x) => /Kurumlar ve Kuruluşlar/.test(x.label))).toBe(true)
  })
  it('modül kapatılınca menüde sonrakiler kayar; tutanakta görünmez', () => {
    const adlar = (s: Settings, c = sampleCase()) => raporMenusu(c, s).map((x) => x.label)
    expect(adlar({ ...S, enabledModules: S.enabledModules.filter((m) => m !== 'kurumlar') })).toEqual(expect.arrayContaining(['7. Kuruluşlar', '8. Normatif Kurallar']))
  })
})
