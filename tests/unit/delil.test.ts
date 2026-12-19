import { describe, it, expect } from 'vitest'
import { ALL_FACTORS, FACTOR_BY_ID, packageEvidenceCodes } from '@/content'
import { DELIL_ES_KART, DELIL_KARTLARI } from '@/content/delilBasliklari'
import { delilAra, delilAyni, delilKodlariOku, delilKodlariYaz, kartDelilleri, sistemDelilleri, st02Delilleri } from '@/lib/delil'
import { delilMetni, delilYaz } from '@/lib/delilMetni'
import { tespitCumlesi } from '@/lib/tespit'

const kart = (id: string) => FACTOR_BY_ID.get(id)!
const ayar = { evidenceOverrides: { added: [{ kod: 'KMR-90', ad: 'Drone kaydı', kartlar: ['yol-elemanlari.yolun-tipi'] }, { kod: 'KMR-91', ad: 'Başlıksız' }], edited: { 'HIZ-01': { kartlar: ['yol-elemanlari.yolun-tipi'] } }, removed: [] } }

describe('Delil kodları başlığa göre', () => {
  it('eşleme geçerli: her kart var, her paket kodunun en az bir başlığı var', () => {
    for (const id of [...Object.values(DELIL_KARTLARI).flat(), ...Object.entries(DELIL_ES_KART).flat()]) expect(FACTOR_BY_ID.has(id), id).toBe(true)
    expect(packageEvidenceCodes().filter((c) => !c.kartlar.length).map((c) => c.kod)).toEqual([])
    const kodlar = new Set(packageEvidenceCodes().map((c) => c.kod))
    expect(Object.keys(DELIL_KARTLARI).filter((k) => !kodlar.has(k))).toEqual([])
  })
  it('kart yalnız kendi kodlarını gösterir; yönetici kodu ve başlık değişikliği uygulanır', () => {
    const k = kartDelilleri(kart('yol-elemanlari.yolun-tipi'), ayar).map((o) => o.kod)
    expect(k).toEqual(expect.arrayContaining(['YOL-02', 'KMR-90', 'HIZ-01']))
    for (const x of ['YOL-03', 'KMR-91']) expect(k).not.toContain(x)
    expect(kartDelilleri(kart('yol-elemanlari.hiz-siniri-ve-hiz-rejimi'), ayar).map((o) => o.kod)).not.toContain('HIZ-01')
  })
  it('açıklama satırları delil maddesi değildir', () => {
    expect(st02Delilleri(kart('arac-st02.guvence-hesabi'))).toHaveLength(10)
    expect(st02Delilleri(kart('yol-elemanlari.gun-durumu'))).toHaveLength(8)
    for (const f of ALL_FACTORS.filter((x) => x.st02 && !x.legacy)) { const d = st02Delilleri(f).map((o) => o.deger); expect(new Set(d).size, f.id).toBe(d.length) }
  })
  it('arama bütün sistemi kapsar, kartta görüneni tekrar etmez', () => {
    const def = kart('yol-elemanlari.yolun-tipi')
    const g = sistemDelilleri(def, ayar, [{ factorId: 'x', st02: { delilKodlari: ['DRN-01 — Drone çekimi'] } }])
    expect(g[0]).toMatchObject({ baslik: 'Bu rapora özel eklenenler', ogeler: [{ kod: 'DRN-01', ad: 'Drone çekimi' }] })
    const hepsi = g.flatMap((x) => x.ogeler.map((o) => o.deger))
    expect(new Set(hepsi).size).toBe(hepsi.length)
    for (const o of kartDelilleri(def, ayar)) expect(hepsi).not.toContain(o.deger)
    expect(delilAra(g, 'gorus kesen').flatMap((x) => x.ogeler).some((o) => o.kod === 'GRŞ-01')).toBe(true)
    // Başka kartın "D-001 / FOT-01" kodu açıklamasıyla taşınır: bu kartın aynı numaralı koduyla karışmaz
    const lastik = delilAra(g, 'DOT üretim').flatMap((x) => x.ogeler)[0]
    expect(lastik.deger).toBe('D-003 / FOT-03 — DOT/üretim bilgisi (Fotoğraf)')
    expect(st02Delilleri(def).some((o) => delilAyni(lastik.deger, o))).toBe(false)
  })
  it('kayıt biçimi gidiş-dönüş ve rapor yazımı', () => {
    const ozel = delilYaz('DRN-01', 'Drone çekimi; kuzey, güney | batı')
    expect(ozel).toBe('DRN-01 — Drone çekimi, kuzey, güney, batı')
    for (const l of [['GRŞ-01', 'ÇEV-02'], ['GRŞ-01', ozel], [ozel]]) expect(delilKodlariOku(delilKodlariYaz(l))).toEqual(l)
    expect(delilKodlariYaz([])).toBeNull()
    expect(delilMetni(ozel)).toBe('DRN-01 (Drone çekimi, kuzey, güney, batı)')
    expect(tespitCumlesi({ delilKodu: delilKodlariYaz(['GRŞ-01', 'DRN-02 — Drone']), yontemler: [] }, packageEvidenceCodes())).toContain('GRŞ-01 (Görüşü kesen unsurun türü, yeri, boyutu ve tarafı), DRN-02 (Drone).')
  })
})
