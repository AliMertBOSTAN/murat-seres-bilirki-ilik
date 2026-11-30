import { describe, it, expect } from 'vitest'
import { anahtar, mrtOzeti, mrtOzetiniGuncelle, mrtSablonAlanlari, mrtYapisi, MRT_KART } from '@/lib/markaRenkTip'
import { FACTOR_BY_ID, INPUT_FIELDS } from '@/content'
import { varlikAlanlari } from '@/lib/veriSablonu'

describe('5.3 Marka – Renk – Tip (ST.02 vtbn1 yan yana tablolar)', () => {
  it('kart sınıfları: RNK-01 Beyaz … RNK-14 ve ATP-01 Sedan … ATP-18; başlık / "Alan" satırı sınıf değil', () => {
    const st = FACTOR_BY_ID.get(MRT_KART)!.st02!
    const rnk = st.siniflar.filter((s) => s.kod.startsWith('RNK-'))
    const atp = st.siniflar.filter((s) => s.kod.startsWith('ATP-'))
    expect(rnk).toHaveLength(14); expect(atp).toHaveLength(18)
    expect(rnk[0]).toMatchObject({ kod: 'RNK-01', ad: 'Beyaz', grup: '5.2 — Renk' })
    expect(atp[0]).toMatchObject({ kod: 'ATP-01', ad: 'Sedan' })
    expect(st.siniflar.map((s) => s.ad)).not.toContain('Marka')
    expect(st.siniflar.map((s) => s.ad)).not.toContain('5.1 — Marka / Model')
    expect(st.kademeli).toBeTruthy()
  })
  it('iki form: kayıt alanları (5.1 Marka/Model + renk kayıtları) ve seçimler (renk, araç tipi)', () => {
    const y = mrtYapisi()
    expect(y.metinGruplari[0].alanlar.map((a) => a.key)).toEqual(['marka', 'model', 'modelYili', 'versiyon', 'uretici', 'ticariTanim'])
    expect(y.metinGruplari[1].alanlar.map((a) => a.label)).toEqual(['Ruhsat rengi', 'Fiilî renk', 'Görüntüde algılanan renk'])
    expect(y.secimler.map((s) => s.key)).toEqual(['renk', 'aracTipiGovdeTipi'])
    expect(anahtar('Görüntüde algılanan renk')).toBe('goruntudeAlgilananRenk')
  })
  it('Veri Girişi alan seçenekleri yalnız renk ve tip adları', () => {
    const f = (INPUT_FIELDS as unknown as { grs1: { path: string; options: string[] }[] }).grs1.find((x) => x.path === 'araclar[].markaRenkTip')!
    expect(f.options).toContain('Beyaz'); expect(f.options).toContain('Sedan')
    expect(f.options).not.toContain('Alan'); expect(f.options.some((o) => /^ATP-|^5\.\d/.test(o))).toBe(false)
  })
  it('özet ayrıntıdan oluşur; ayrıntı boşsa eski değer korunur', () => {
    expect(mrtOzeti({ marka: 'Renault', model: 'Clio', modelYili: '2018', renk: 'Beyaz', ruhsatRengi: 'Beyaz', aracTipiGovdeTipi: 'Hatchback' }))
      .toBe('Renault Clio (2018) · Renk: Beyaz (ruhsat rengi: Beyaz) · Araç Tipi / Gövde Tipi: Hatchback')
    const eski: Record<string, unknown> = { markaRenkTip: 'Sarı' }
    mrtOzetiniGuncelle(eski); expect(eski.markaRenkTip).toBe('Sarı')
    const yeni: Record<string, unknown> = { markaRenkTip: 'Sarı', markaRenkTipAyrinti: { renk: 'Siyah' } }
    mrtOzetiniGuncelle(yeni); expect(yeni.markaRenkTip).toBe('Renk: Siyah')
  })
  it('Excel şablonu: özet satırının altında ayrıntı satırları; seçimler listeli', () => {
    const al = varlikAlanlari('araclar')
    const i = al.findIndex((a) => a.path === 'araclar[].markaRenkTip')
    expect(al[i].options).toEqual([])
    expect(al.slice(i + 1, i + 1 + mrtSablonAlanlari().length).map((a) => a.path)).toEqual(mrtSablonAlanlari().map((a) => a.path))
    expect(al.find((a) => a.path === 'araclar[].markaRenkTipAyrinti.renk')!.options).toContain('Beyaz')
  })
})
