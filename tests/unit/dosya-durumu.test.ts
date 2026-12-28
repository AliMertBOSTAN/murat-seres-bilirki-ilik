import { describe, expect, it } from 'vitest'
import { newCase, normalizeCase, type CaseData } from '@/model/case'
import { asamaAdi, asamaSecebilir, asamaTarihi, asamayaAl, dosyaAsamasi, surecBirlestir } from '@/lib/dosyaDurumu'

const c = (ek: object = {}): CaseData => ({ ...newCase('t', 'p'), ...ek }) as CaseData
const kart = { factorEntries: [{ factorId: 'x' }] }, atama = { atayan: 'a', atanan: 'b', atanmaTarihi: '2026-12-10T00:00:00Z', durum: 'atandi' }

describe('dosya durumu', () => {
  it('seçilmemişse dosyadan anlaşılır', () => {
    expect(dosyaAsamasi(c())).toMatchObject({ asama: 'veri', otomatik: true }); expect(dosyaAsamasi(c(kart)).asama).toBe('inceleme')
    expect(dosyaAsamasi(c({ atama }))).toMatchObject({ asama: 'inceleme', tarih: atama.atanmaTarihi })
    const t = c(kart); t.dosya.raporTuru = 'KAZA TUTANAĞI'; expect(dosyaAsamasi(t).asama).toBe('veri'); expect(asamaAdi(t, 'tutanak')).toBe('Tutanak hazırlandı'); expect(asamaAdi(c(), 'tutanak')).toBe('Veri girişi tamamlandı')
  })
  it('seçim geçmişiyle saklanır ve dosya yeniden açılınca kalır; atama önceki veri girişi aşamasını ilerletir', () => {
    const a = c({ surec: asamayaAl(c(), 'tutanak', 'veri1', '2026-12-01T00:00:00Z') }); expect(dosyaAsamasi(a).asama).toBe('tutanak')
    const b = { ...a, atama } as CaseData; expect(dosyaAsamasi(b).asama).toBe('inceleme')
    const d = normalizeCase(JSON.parse(JSON.stringify({ ...b, surec: asamayaAl(b, 'hazir', 'x', '2026-12-20T00:00:00Z') }))); expect(dosyaAsamasi(d)).toEqual({ asama: 'hazir', tarih: '2026-12-20T00:00:00Z', otomatik: false }); expect(asamaTarihi(d, 'tutanak')).toBe('2026-12-01T00:00:00Z')
  })
  it('bozuk kayıt sayfayı düşürmez', () => { expect(dosyaAsamasi(c({ surec: { gecmis: [{ asama: 'yok', tarih: '' }, null] } })).asama).toBe('veri') })
  it('rapor hazır ve sonrasını yalnız bilirkişi ve yönetici seçer', () => {
    const f = (u: object) => (['veri', 'tutanak', 'inceleme', 'hazir', 'mahkemede', 'ek-rapor'] as const).filter((x) => asamaSecebilir(u as never, x)).length
    expect([f({ role: 'admin' }), f({ role: 'kullanici', rol: 'bilirkisi' }), f({ role: 'kullanici', rol: 'personel' }), f({ role: 'kullanici', rol: 'veri-girisi' })]).toEqual([6, 6, 3, 2])
  })
  it('sunucu birleştirmesi: geçmiş silinemez, yetkisiz, bozuk ve ileri tarihli aşama alınmaz', () => {
    const simdi = Date.parse('2026-12-28T12:00:00Z'), k = (asama: string, tarih: string, kim?: string) => ({ asama, tarih, ...(kim ? { kim } : {}) })
    const memur = { username: 'm', role: 'kullanici', rol: 'veri-girisi' }, bil = { username: 'b', role: 'kullanici', rol: 'bilirkisi' }
    const eski = { gecmis: [k('tutanak', '2026-12-01T00:00:00Z', 'm')] }
    expect(surecBirlestir(eski, undefined, bil, simdi)).toEqual(eski)
    expect(surecBirlestir(eski, { gecmis: [k('hazir', '2026-12-02T00:00:00Z', 'm'), k('veri', '2026-12-03T00:00:00Z', 'm')] }, memur, simdi)!.gecmis.map((x) => x.asama)).toEqual(['tutanak', 'veri'])
    expect(surecBirlestir(eski, { gecmis: [k('hazir', '2026-12-05T00:00:00Z', 'baskasi'), k('inceleme', '2026-12-04T00:00:00Z', 'b')] }, bil, simdi)!.gecmis.slice(1)).toEqual([k('inceleme', '2026-12-04T00:00:00Z', 'b'), k('hazir', '2026-12-05T00:00:00Z')])
    expect(surecBirlestir(undefined, { gecmis: [k('hazir', '2030-01-01T00:00:00Z'), k('hazir', 'dün'), k('yok', '2026-12-01T00:00:00Z'), null] }, bil, simdi)).toBeUndefined()
  })
})
