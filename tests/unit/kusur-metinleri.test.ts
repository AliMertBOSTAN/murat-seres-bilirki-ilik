import { describe, it, expect } from 'vitest'
import icerik from '@content/modules/sorumluluk/content.json'
import sabitler from '@content/core/rules/constants.json'
import { HAREKET_GRUPLARI, KUSUR_LISTELERI, TARAF_CINSLERI, kardesListeler, kusurKimligi, kusurListesi, kusurMetni, kusurSozleri, kusurYaz } from '@/lib/kusurMetinleri'
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from '@/store/settingsStore'
import { listeKatalogu, etkisizDegisiklikler } from '@/lib/listeKatalogu'
import { diffSettings } from '@/lib/settingsDiff'
import { findConflicts } from '@/engine/overrides'
import { effectiveListeler } from '@/engine/normatif'
import { newCase, type CaseData } from '@/model/case'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'
import { sorumlulukRaporModeli } from '@/modules/sorumluluk/ReportSection'
import { kacinmaRaporVerisi } from '@/modules/kacinma-mutalaa/ReportSection'

const S = DEFAULT_SETTINGS
const ile = (listOverrides: Record<string, string[]>): Settings => mergeSettings({ ...S, listOverrides })
const dosya = (): CaseData => {
  const c = newCase('t', 't')
  c.suruculer = [{ adi: 'A' }] as never; c.yayalar = [{ adSoyad: 'Y' }] as never
  c.modules = {
    'kacinma-mutalaa': { suruculer: [{ temelKusurPuani: 50, senaryoPuanlari: [2, 0, 3, 0, 0] }], yayalar: [{ temelKusurPuani: 20, senaryoPuanlari: [3, 0, 0, 0, 0] }], kurumlar: [{ tur: 'kurum', kurum: 'K', temelKusur: 10 }, { tur: 'kurulus', kurum: 'L', temelKusur: 10 }] },
    sorumluluk: { ulkeSiddet: 1, olusumSiddet: 2, taraflar: { 'surucu-0': { sucunNevi: [2, 2, 2, 2, 2, 2, 2], kazaHareketi: { '1.1': 5, '2.3': 4 } } }, ekTaraflar: [{ id: 'd', ad: 'D', tur: 'diger' }, { id: 'y', ad: 'Yo', tur: 'yolcu' }] },
  } as never
  return c
}

describe('7–10. bölüm metinleri', () => {
  it('kimlikler tekil; satırlı listelerin satır sayısı metin sayısına eşit; bölümde beş tarafın hepsi var', () => {
    expect(new Set(KUSUR_LISTELERI.map((l) => l.id)).size).toBe(KUSUR_LISTELERI.length)
    for (const l of KUSUR_LISTELERI) { expect(l.varsayilan.every((x) => x.trim()), l.id).toBe(true); if (l.satirlar) expect(l.satirlar.length, l.id).toBe(l.varsayilan.length) }
    for (const g of ['normatif', 'nevi-soru', 'hareket', 'hareket-olcek', 'delil', 'nevi-metin']) expect(kardesListeler(kusurListesi(kusurKimligi(g, 'surucu'))!).map((x) => x.taraf)).toEqual(TARAF_CINSLERI.map((t) => t.id))
  })
  it('varsayılanlar: sürücü ve kurum metinleri paketteki gibi; yaya ve yolcu sorusunda özne değişir', () => {
    expect(kusurMetni({}, 'nevi-soru', 'surucu')).toEqual(icerik.sucunNevi.surucuSorulari)
    expect(kusurMetni({}, 'nevi-soru', 'kurum')).toEqual(icerik.sucunNevi.zilyetSorulari)
    for (const t of ['surucu', 'yaya', 'yolcu'] as const) expect(kusurMetni({}, 'senaryo', t)).toEqual(sabitler.kacinma.senaryolar)
    for (const t of ['yaya', 'yolcu'] as const) { const q = kusurMetni({}, 'nevi-soru', t); expect(q).toHaveLength(7); expect(q.join(' ')).not.toMatch(/sürüc/i) }
    expect(kusurMetni({}, 'nevi-soru', 'yaya')[1]).toMatch(/^Yayanın maksadı/)
  })
  it('kaza hareketi kodları her tarafta aynı ve tekil (kurum listesindeki yinelenen 1.1 düzeldi)', () => {
    expect(HAREKET_GRUPLARI.flatMap((g) => g.kodlar)).toEqual(['1.1', '1.2', '2.1', '2.2', '2.3'])
    const k = kusurSozleri({}, 'hareket', 'kurum')
    expect(k['1.2']).toBe(icerik.kazaHareketi.kurumGruplari[0].maddeler[1].metin); expect(k['2.3']).toBe(icerik.kazaHareketi.kurumGruplari[1].maddeler[2].metin)
  })
  it('satırlı liste: boş satır varsayılana döner, eksik ya da fazla satır sayıyı bozmaz; serbest listede boşlar atılır', () => {
    const v = kusurMetni({}, 'senaryo', 'yaya'), id = kusurKimligi('senaryo', 'yaya')
    expect(kusurMetni({ [id]: ['Geri çekilerek', '  '] }, 'senaryo', 'yaya')).toEqual(['Geri çekilerek', ...v.slice(1)])
    expect(kusurMetni({ [id]: [...v, 'fazla'] }, 'senaryo', 'yaya')).toEqual(v)
    expect(kusurMetni({ [kusurKimligi('delil', 'kurum')]: ['Yazışma', '', 'Yazışma'] }, 'delil', 'kurum')).toEqual(['Yazışma'])
    expect(kusurYaz({ [id]: ['x'] }, id, [...v])).toEqual({})
  })
  it('tarafların cinsi: kuruluş kurumdan ayrı, diğer taraf sürücü metinlerini kullanır', () => {
    expect(Object.fromEntries(sorumlulukHesapla({ ...dosya() }, S).taraflar.map((t) => [t.key, t.cins]))).toMatchObject({ 'surucu-0': 'surucu', 'yaya-0': 'yaya', 'kurum-0': 'kurum', 'kurum-1': 'kurulus', 'ek-d': 'surucu', 'ek-y': 'yolcu' })
  })
  it('düzenleme yalnız kendi tarafının raporuna girer, puanlar değişmez', () => {
    const v = kusurMetni({}, 'senaryo', 'yaya'), s = ile({ [kusurKimligi('senaryo', 'yaya')]: ['Geri çekilerek', ...v.slice(1)] })
    const a = kacinmaRaporVerisi(dosya(), S), b = kacinmaRaporVerisi(dosya(), s)
    expect(b.kisiler[1].senaryolar[0][0]).toBe('1- Geri çekilerek'); expect(b.kisiler[0]).toEqual(a.kisiler[0])
    expect(b.kisiler.map((x) => x.kusur)).toEqual(a.kisiler.map((x) => x.kusur))
  })
  it('sınıf, şiddet ve rapor başlığı düzenlenince rapor değişir, hesap değişmez', () => {
    const sinif = kusurMetni({}, 'nevi-sinif'), r = kusurMetni({}, 'kanaat-rapor'), sid = kusurMetni({}, 'siddet')
    const s = ile({ 'kusur:nevi-sinif': [sinif[0], 'YENİ SINIF', sinif[2], sinif[3]], 'kusur:kanaat-rapor': ['YENİ BAŞLIK', ...r.slice(1)], 'kusur:siddet': ['Can kayıplı', ...sid.slice(1)] })
    const x = JSON.stringify(sorumlulukRaporModeli(dosya(), s)), eski = JSON.stringify(sorumlulukRaporModeli(dosya(), S))
    expect(x).toContain('YENİ BAŞLIK'); expect(x).toContain('YENİ SINIF (14)'); expect(x).toContain('Can kayıplı')
    expect(eski).toContain('KUSUR ORANLARI VE MÜTALAA'); expect(eski).toContain('Yükseltici Taksir (14)')
    expect(sorumlulukHesapla(dosya(), s).taraflar.map((t) => t.AA)).toEqual(sorumlulukHesapla(dosya(), S).taraflar.map((t) => t.AA))
  })
  it('katalogda bölümüyle bulunur; değişiklik adı okunur, sahipsiz ya da etkisiz sayılmaz', () => {
    const id = kusurKimligi('delil', 'kurulus'), s = ile({ [id]: ['Bakım kaydı'] })
    expect(listeKatalogu(s).find((k) => k.id === id)).toMatchObject({ tur: 'kusur', degisti: true, ogeler: ['Bakım kaydı'] })
    expect(etkisizDegisiklikler(s, listeKatalogu(s))).toEqual([]); expect(findConflicts(s)).toEqual([])
    expect(diffSettings(S, s).map((x) => x.label)).toEqual(['9. Suçun Nevi ve Kaza Hareketleri › İnceleme delilleri — Kuruluş'])
  })
  it('normatif listenin üst başlığı, dayanağı ve notu düzenlenir; pakete eşitse düzenleme kalmaz', () => {
    const l = effectiveListeler().find((x) => x.id === 'yynk')!
    const s = mergeSettings({ ...S, normatifOverrides: { yynk: { baslik: 'YAYA KURALLARI', not: 'Not', dayanak: l.dayanak, gruplar: l.gruplar } } })
    expect(s.normatifOverrides.yynk).toEqual({ baslik: 'YAYA KURALLARI', not: 'Not' }); expect(findConflicts(s)).toEqual([])
    expect(effectiveListeler(s.normatifOverrides).find((x) => x.id === 'yynk')).toMatchObject({ baslik: 'YAYA KURALLARI', not: 'Not', ad: l.ad })
    expect(mergeSettings({ ...S, normatifOverrides: { yynk: { not: '', baslik: l.baslik } } }).normatifOverrides).toEqual({})
  })
})
