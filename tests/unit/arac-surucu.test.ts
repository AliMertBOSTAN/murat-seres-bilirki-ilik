import { describe, it, expect, beforeEach } from 'vitest'
import { aracinSurucusu, eslesmeUyarilari, surucununAraci, surucusuzMu } from '@/engine/aracSurucu'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { caseToSheets } from '@/lib/veriSablonu'
import { ALL_FACTORS } from '@/content'
import { suretIcin, veriTablolari } from '@/lib/veriTablolari'
import { raporIstegi } from '@/lib/raporKayitlari'
import { normalizeCase, type CaseData } from '@/model/case'
import { cozumleHepsi } from '@/modules/gorus-fren-hiz/compute'
import { aynaAnalizi } from '@/modules/ayna/compute'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'
import { useCaseStore } from '@/store/caseStore'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'

const dosya = (araclar: object[], suruculer: object[], ek: object = {}) => normalizeCase({ araclar, suruculer, ...ek } as never)
const es = (c: CaseData) => c.araclar.map((_, i) => aracinSurucusu(c, i))
const uc = [{ adi: 'A' }, { adi: 'B' }, { adi: 'C' }]

describe('Araç – sürücü eşleşmesi', () => {
  it('eski dosyada sıraya göre; açık seçim önceliklidir; sürücüsüz araç', () => {
    expect(es(dosya([{}, {}, {}], uc))).toEqual([0, 1, 2])
    const c = dosya([{ surucu: 2 }, { surucu: 1 }, { surucu: 'yok' }], uc)
    expect(es(c)).toEqual([1, 0, null]); expect(surucusuzMu(c, 2)).toBe(true)
    expect([0, 1, 2].map((i) => surucununAraci(c, i))).toEqual([1, 0, null])
    // Başka araçta seçilen sürücü sıradaki araca ikinci kez verilmez
    expect(es(dosya([{}, { surucu: 1 }], uc.slice(0, 2)))).toEqual([null, 0])
    // Excel'den metin gelir; geçersiz sıra eşleşmez
    expect(es(dosya([{ surucu: '2' }, { surucu: '9' }, { surucu: 'YOK' }], uc))).toEqual([1, null, null])
  })
  it('uyarılar: çift seçim, araçsız sürücü, sürücüsü seçilmemiş araç; doğru eşleşmede ve tek taraflı dosyada uyarı yok', () => {
    const m = (c: CaseData) => eslesmeUyarilari(c).map((u) => u.metin).join(' | ')
    expect(m(dosya([{}, {}], uc.slice(0, 2)))).toBe(''); expect(m(dosya([{}], []))).toBe(''); expect(m(dosya([{}, { surucu: 'yok' }], uc.slice(0, 1)))).toBe('')
    expect(m(dosya([{ surucu: 1 }, { surucu: 1 }], uc.slice(0, 2)))).toMatch(/1\. Sürücü — A birden fazla.*2\. Sürücü — B hiçbir araçta/)
    expect(m(dosya([{}, {}], uc.slice(0, 1)))).toContain('2. Araç için sürücü seçilmedi')
  })
  it('analizler seçilen eşleşmeyi kullanır', () => {
    const c = dosya([{ surucu: 2, cinsi: 'Motosiklet', plaka: 'MOTO' }, { surucu: 1, cinsi: 'Kamyon', plaka: 'KAMYON' }], [{ adi: 'A', gfh: { frenIzi: 20 } }, { adi: 'B', gfh: { frenIzi: 20, tepkiSuresi: 2.7 } }])
    const t = dosya([{ cinsi: 'Kamyon' }, { cinsi: 'Motosiklet' }], c.suruculer)
    expect(cozumleHepsi(c as never, S.gfh).map((x) => x.girdi.mu)).toEqual(cozumleHepsi(t as never, S.gfh).map((x) => x.girdi.mu))
    expect(aynaAnalizi(c, 0, S.ayna, 1.5).tepki).toBe(2.7); expect(aynaAnalizi(c, 1, S.ayna, 1.5).tepki).toBe(1.5)
    expect(sorumlulukHesapla(c, S).taraflar.filter((x) => x.tur === 'surucu').map((x) => x.altBilgi)).toEqual(['1. sürücü · KAMYON', '2. sürücü · MOTO'])
  })
  it('raporda "Sürücüsü" satırı; Excel şablonunda sütun; daha önce dondurulmuş kopyaya girmez', () => {
    const c = dosya([{ plaka: 'P1', surucu: 2 }, { plaka: 'P2', surucu: 'yok' }, {}], uc)
    const t = (x: CaseData) => veriTablolari(x).map((y) => y.satirlar)
    expect(t(c)).toEqual([[['Plaka', 'P1'], ['Sürücüsü', '2. Sürücü — B']], [['Plaka', 'P2'], ['Sürücüsü', 'Sürücüsüz']]])
    expect(JSON.stringify(t(suretIcin({ ...c, rapor: { bolumler: {}, haricKartlar: [], veriTablolari: true } })))).not.toContain('Sürücüsü')
    expect(JSON.stringify(t(suretIcin(normalizeCase(raporIstegi(c).snapshot as never))))).toContain('Sürücüsü')
    expect(JSON.stringify(caseToSheets(c, ALL_FACTORS)['Araçlar'])).toContain('Sürücüsü')
  })
})

describe('Varlık silme: bağlı bütün veriler doğru sıraya taşınır', () => {
  const st = () => useCaseStore.getState(), FREN = 'arac-st02.arac-fren-sistemleri', KAMERA = 'arac.arac-ici-kamera', KEMER = 'surucu.emniyet-kemeri', YAYA = 'yaya.yayanin-giysi-rengi'
  const kart = (factorId: string, entityIndex: number, muteala: string) => ({ factorId, entityIndex, muteala })
  const kur = () => {
    const uclu = (id: string, on: string) => [0, 1, 2].map((i) => kart(id, i, `${on}${i + 1}`))
    const duz = (metin: string) => ({ asil: 'x', metin })
    useCaseStore.setState({ caseData: dosya([{ plaka: 'P1' }, { plaka: 'P2' }, { plaka: 'P3' }], uc, {
      yayalar: [{ adSoyad: 'Y1' }, { adSoyad: 'Y2' }, { adSoyad: 'Y3' }], aranmadi: ['araclar[0].hiz', 'araclar[2].hiz', 'suruculer[2].boy'], etkili: ['araclar[1].plaka'],
      factorEntries: [...uclu(FREN, 'fren'), ...uclu(KAMERA, 'kamera'), ...uclu(KEMER, 'kemer'), ...uclu(YAYA, 'yaya'), { factorId: 'yol-elemanlari.yolun-tipi', entityIndex: null, muteala: 'yol' }],
      rapor: { bolumler: {}, haricKartlar: [`${FREN}#0`, `${FREN}#2`, `${KEMER}#1`], duzeltmeler: { 'satir|arac-1|Plaka': duz('1'), 'satir|arac-3|Plaka': duz('3'), [`kart|${FREN}#2|aciklama`]: duz('f3'), [`kart|${KEMER}#2|aciklama`]: duz('k3'), 'satir|kapak|X': duz('kapak') },
        bicimler: { [`muteala|${FREN}#1`]: [] }, ekYazilar: [{ id: 'a', yer: `kart|${FREN}#0`, metin: '' }, { id: 'b', yer: `kart|${FREN}#1`, metin: '' }, { id: 'c', yer: 'bolum|normatif-surucu-2', metin: '' }] },
      modules: { 'kacinma-mutalaa': { suruculer: [{ aldigiYol: 1 }, { aldigiYol: 2 }, { aldigiYol: 3 }], kavsakHizi: 5 }, sorumluluk: { taraflar: { 'surucu-0': { kd: 1 }, 'surucu-2': { kd: 3 }, 'yaya-2': { kd: 9 }, 'kurum-0': { kd: 7 } }, cikarilanlar: ['surucu-1', 'yaya-1'] },
        'iz-analizi': { izler: [{ id: 'z1', tur: 'fren', sahipTur: 'arac', sahipNo: 1 }, { id: 'z3', tur: 'fren', sahipTur: 'arac', sahipNo: 3 }, { id: 'y2', tur: 'suruklenme', sahipTur: 'yaya', sahipNo: 2 }] } },
    }) })
  }
  const mut = (id: string) => st().caseData.factorEntries.filter((e) => e.factorId === id).map((e) => `${e.entityIndex}:${e.muteala}`)
  beforeEach(kur)

  it('1. araç silinince', () => {
    st().removeEntity('araclar', 0); const c = st().caseData, r = c.rapor!
    expect(mut(FREN)).toEqual(['0:fren2', '1:fren3']); expect(mut(KAMERA)).toEqual(['0:kamera2', '1:kamera3'])
    expect(mut(KEMER)).toHaveLength(3); expect(mut(YAYA)).toHaveLength(3); expect(mut('yol-elemanlari.yolun-tipi')).toEqual(['null:yol'])
    expect(evaluateAll(c, S).get(keyOf(FREN, 0))!.entry!.muteala).toBe('fren2')
    // Sürücü eşleşmesi korunur: P2 hâlâ B'nin, P3 C'nin aracı
    expect(es(c)).toEqual([1, 2]); expect(surucununAraci(c, 0)).toBeNull()
    expect(c.aranmadi).toEqual(['araclar[1].hiz', 'suruculer[2].boy']); expect(c.etkili).toEqual(['araclar[0].plaka'])
    expect(r.haricKartlar).toEqual([`${FREN}#1`, `${KEMER}#1`])
    expect(Object.keys(r.duzeltmeler!).sort()).toEqual([`kart|${FREN}#1|aciklama`, `kart|${KEMER}#2|aciklama`, 'satir|arac-2|Plaka', 'satir|kapak|X'].sort())
    expect(Object.keys(r.bicimler!)).toEqual([`muteala|${FREN}#0`]); expect(r.ekYazilar!.map((x) => x.yer)).toEqual([`kart|${FREN}#0`, 'bolum|normatif-surucu-2'])
    expect((c.modules['iz-analizi'] as { izler: unknown[] }).izler).toEqual([{ id: 'z1', tur: 'fren', sahipTur: 'belirsiz' }, { id: 'z3', tur: 'fren', sahipTur: 'arac', sahipNo: 2 }, { id: 'y2', tur: 'suruklenme', sahipTur: 'yaya', sahipNo: 2 }])
    expect((c.modules['kacinma-mutalaa'] as { suruculer: unknown[] }).suruculer).toHaveLength(3)
  })
  it('2. sürücü silinince', () => {
    st().removeEntity('suruculer', 1); const c = st().caseData
    expect(mut(KEMER)).toEqual(['0:kemer1', '1:kemer3']); expect(mut(FREN)).toHaveLength(3)
    expect(es(c)).toEqual([0, null, 1]); expect(surucusuzMu(c, 1)).toBe(false)
    expect(c.modules['kacinma-mutalaa']).toEqual({ suruculer: [{ aldigiYol: 1 }, { aldigiYol: 3 }], kavsakHizi: 5 })
    expect(c.modules.sorumluluk).toEqual({ taraflar: { 'surucu-0': { kd: 1 }, 'surucu-1': { kd: 3 }, 'yaya-2': { kd: 9 }, 'kurum-0': { kd: 7 } }, cikarilanlar: ['yaya-1'] })
    expect(c.rapor!.ekYazilar!.map((x) => x.yer)).toContain('bolum|normatif-surucu-1')
    expect(c.aranmadi).toContain('suruculer[1].boy')
  })
  it('1. yaya silinince; sondaki silinince öncekilere dokunulmaz', () => {
    st().removeEntity('yayalar', 0); let c = st().caseData
    expect(mut(YAYA)).toEqual(['0:yaya2', '1:yaya3']); expect(es(c)).toEqual([0, 1, 2])
    expect((c.modules.sorumluluk as { cikarilanlar: string[] }).cikarilanlar).toEqual(['surucu-1', 'yaya-0'])
    expect((c.modules['iz-analizi'] as { izler: { sahipNo?: number }[] }).izler[2].sahipNo).toBe(1)
    kur(); st().removeEntity('araclar', 2); c = st().caseData
    expect(mut(FREN)).toEqual(['0:fren1', '1:fren2']); expect(es(c)).toEqual([0, 1])
  })
  it('eşleşmesi farklı seçilmiş dosyada silme seçimi bozmaz; sonra eklenen araç sıradan eşlenir', () => {
    useCaseStore.setState({ caseData: dosya([{ plaka: 'P1', surucu: 3 }, { plaka: 'P2', surucu: 1 }, { plaka: 'P3', surucu: 2 }], uc) })
    st().removeEntity('suruculer', 0)
    expect(es(st().caseData)).toEqual([1, null, 0])
    st().removeEntity('araclar', 0)
    expect(es(st().caseData)).toEqual([null, 0])
    st().addEntity('suruculer'); st().addEntity('araclar')
    expect(es(st().caseData)).toEqual([null, 0, 2])
  })
})
