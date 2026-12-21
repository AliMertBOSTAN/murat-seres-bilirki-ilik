import { describe, it, expect } from 'vitest'
import { ALL_FACTORS } from '@/content'
import { normalizeCase, type CaseData } from '@/model/case'
import { DEFAULT_SETTINGS as S } from '@/store/settingsStore'
import { caseToSheets, varlikAlanlari } from '@/lib/veriSablonu'
import { raporPlani } from '@/lib/rapor'
import { evaluateAll } from '@/engine/selectors'
import { varlikSil } from '@/engine/varlikSil'
import statusProfiles from '@content/core/rules/status-profiles.json'
import { BOLUMLER, BOLUM_IDLERI, KACINMA_KODLARI, OLUSUM_DERECELERI, SONUC_DERECELERI, type FizyoVeri } from '@/modules/surucu-fizyo/alanlar'
import { bolumHesapla, boyCm, caprazUyarilar, ceklistOzeti, isikKosulu, reaksiyonSuresi, tamYil } from '@/modules/surucu-fizyo/compute'
import { fizyoRaporModeli } from '@/modules/surucu-fizyo/rapor'
import { BOY_KARTI, fizyoOnerisi, YAS_CINSIYET_KARTI } from '@/modules/surucu-fizyo'

const dosya = (surucu: Record<string, unknown>, fizyo?: FizyoVeri, ek: Record<string, unknown> = {}) =>
  normalizeCase({ kazaYeri: { tarih: '2026-11-20' }, araclar: [{ plaka: 'P1', surucu: 1 }], suruculer: [{ ...surucu, fizyo }], ...ek } as never)
const raporda = (c: CaseData) => raporPlani(c, S, evaluateAll(c, S), { bolumler: {}, haricKartlar: new Set() }).some((b) => b.tur === 'modul' && b.m.manifest.id === 'surucu-fizyo')

describe('Sürücü Yaşı, Cinsiyeti ve Boyu — Excel formülleri', () => {
  it('4.14: DATEDIF "Y", yaş grubu sınırları, t_reak (Excel örneği 15.05.1954 → 20.11.2026: 72 yaş, 51 yıl kıdem, 1,10 sn)', () => {
    expect(tamYil('1954-05-15', '2026-11-20')!.yil).toBe(72)
    expect(tamYil('1975-06-10', '2026-11-20')!.yil).toBe(51)
    expect(tamYil('2005-11-21', '2026-11-20')!.yil).toBe(20) // doğum günü bir gün sonra
    expect(tamYil('21.11.2005', '2026-11-20T00:00:00')!.yil).toBe(20)
    expect(tamYil('1975', '2026-11-20')).toEqual({ yil: 51, yalnizYil: true })
    expect(reaksiyonSuresi(72)).toBeCloseTo(1.1, 10); expect(reaksiyonSuresi(40)).toBe(0.75); expect(reaksiyonSuresi(65)).toBe(0.75)
    const grup = (d: string) => bolumHesapla(dosya({ dogumTarihi: d }), 0, 'yas').profil.find((p) => p.etiket === 'Yaş grubu')!.deger
    expect(grup('2006-11-21')).toMatch(/^DS-AGE\.02/) // 19
    expect(grup('2005-11-20')).toMatch(/^DS-AGE\.01/) // 21
    expect(grup('1961-11-21')).toMatch(/^DS-AGE\.01/) // 64
    expect(grup('1961-11-20')).toMatch(/^DS-AGE\.03/) // 65
  })
  it('4.14: Excel örneğinin mütalaası; ışık koşulu gün durumundan', () => {
    const c = dosya({ dogumTarihi: '1954-05-15T00:00:00' }, { yas: { acik: true, degerler: { ehliyetTarihi: '1975-06-10', kisit: 'Kısıt Yok / Normal', olusum: 'Katkı sağlayıcı', sonuc: 'Katkı sağlayıcı', kacinma: 'KÇ-02 (Koşullu Kaçınılabilir)', delil: 'DEL-AGE-01 (Resmî / kurumsal)' } } }, { yolCevre: { gunDurumu: 'Gece – yapay aydınlatma yok' } })
    const s = bolumHesapla(c, 0, 'yas')
    expect(s.mutalaa).toContain('1. Araç Sürücüsü yönünden sürücünün kaza tarihinde 72 yaşında olduğu (İleri yaş sürücü (65 ve üzeri) – DS-AGE.03, reşit), ehliyet kıdeminin 51 yıl olduğu ve ehliyet kısıt/sağlık kodunun "Kısıt Yok / Normal" olduğu tespit edilmiştir.')
    expect(JSON.stringify(fizyoRaporModeli(dosya({ dogumTarihi: '1954-05-15' }, { yas: { acik: true, raporaEkle: true, degerler: { ehliyetTarihi: '1975-06-10' } } })))).toContain('["Ehliyet ilk veriliş tarihi","10.06.1975"]')
    expect(s.mutalaa).toContain('gece seyir koşulunda'); expect(s.mutalaa).toContain('(t_reak) 1,10 sn')
    expect(s.mutalaa).toContain('Mevcut deliller (DEL-AGE-01 (Resmî / kurumsal)) ışığında sürücünün yaş faktörünün kaza oluşumu nedensellik derecesi "Katkı sağlayıcı"')
    expect(isikKosulu('Gündüz')).toBe('Gündüz'); expect(isikKosulu('Gün batımı / alacakaranlık')).toBe('Alacakaranlık'); expect(isikKosulu('Gün durumu belirlenemedi')).toBeUndefined()
  })
  it('4.15: DS-GEN kodu, ergonomik risk, özel biyomekanik; cinsiyet tek başına etken değil uyarısı', () => {
    const h = (cinsiyet: string, degerler: Record<string, string> = {}) => bolumHesapla(dosya({ cinsiyet }, { cinsiyet: { acik: true, degerler } }), 0, 'cinsiyet')
    const p = (s: ReturnType<typeof h>, e: string) => s.profil.find((x) => x.etiket === e)!.deger
    expect(p(h('KADIN'), 'Durum sınıflandırma kodu')).toBe('DS-GEN.01'); expect(p(h('ERKEK'), 'Durum sınıflandırma kodu')).toBe('DS-GEN.02'); expect(p(h('EKS'), 'Durum sınıflandırma kodu')).toBe('DS-GEN.03')
    expect(p(h('KADIN', { koltukUyumu: 'Uygun', kemerUyumu: 'Uyumsuz' }), 'Ergonomik risk')).toMatch(/Risk mevcut/)
    expect(p(h('KADIN', { koltukUyumu: 'Uygun', kemerUyumu: 'Uygun' }), 'Ergonomik risk')).toBe('Uygun / risk yok')
    expect(p(h('KADIN', { koltukUyumu: 'Uygun', kemerUyumu: 'Tespit Edilemedi' }), 'Ergonomik risk')).toBe('Tam tespit edilemedi') // tutarsızlık #73
    expect(p(h('KADIN', { ozelDurum: 'Gebelik' }), 'Özel biyomekanik risk')).toMatch(/Özel/)
    expect(h('ERKEK', { olusum: 'Katkı sağlayıcı' }).uyarilar.join()).toContain('tek başına kusur üretmez')
    expect(h('ERKEK', { olusum: 'Katkı sağlayıcı', kemerUyumu: 'Uyumsuz' }).uyarilar).toEqual([])
    expect(h('EKS').mutalaa).toBe(BOLUMLER.cinsiyet.veriYokMetni)
    expect(h('KADIN', { koltukUyumu: 'Uygun' }).mutalaa).toContain('sürücü cinsiyeti "Kadın" (DS-GEN.01)')
  })
  it('4.16: boy okuma, sınıf sınırları, veri yeterliliği, airbag riski', () => {
    expect([boyCm('172'), boyCm('1,72'), boyCm('172 cm'), boyCm('1.80 m'), boyCm(''), boyCm('yok')]).toEqual([172, 172, 172, 180, null, null])
    const h = (boy: string, degerler: Record<string, string> = {}) => bolumHesapla(dosya({ boy }, { boy: { acik: true, degerler } }), 0, 'boy')
    const sinif = (b: string) => h(b).profil.find((x) => x.etiket === 'Boy sınıfı')!.deger
    expect([sinif('152'), sinif('155'), sinif('188'), sinif('189'), sinif('')].map((x) => x.slice(0, 8))).toEqual(['DS-HT.02', 'DS-HT.01', 'DS-HT.01', 'DS-HT.03', 'Veri yok'])
    // Excel örneği: 152 cm, koltuk / kemer belirtilmemiş → yetersiz veri, A22 metni
    expect(h('152', { koltukRay: 'Belirtilmemiş', kemerKolon: 'Belirtilmemiş' }).mutalaa).toBe(BOLUMLER.boy.veriYokMetni)
    const y = h('152', { koltukRay: 'En Ön', kemerKolon: 'Uyumsuz' })
    expect(y.veriYeterli).toBe(true); expect(y.profil.find((x) => x.etiket === 'Hava yastığı ve kemer riski')!.deger).toBe('Yüksek risk')
    expect(y.mutalaa).toContain('boyu 152 cm olup DS-HT.02')
    expect(h('17200').uyarilar.join()).toContain('olağan aralığın dışında')
  })
  it('çeklist özeti Excel E2 gibi', () => {
    const o = (cv: string[]) => ceklistOzeti('cinsiyet', { ceklist: Object.fromEntries(cv.map((x, i) => [String(i + 1).padStart(2, '0'), x])) })
    expect(o([]).durum).toBe('Doldurulmadı')
    expect(o(Array(15).fill('EVET'))).toMatchObject({ evet: 15, durum: 'TAMAMLANDI' })
    expect(o([...Array(14).fill('EVET'), 'BEKLİYOR'])).toMatchObject({ evet: 14, durum: 'KOŞULLU TAMAMLANDI' }) // Excel örneği "14 / 15"
    expect(o(['HAYIR']).durum).toBe('EKSİK / KONTROL GEREKLİ')
    expect(BOLUM_IDLERI.map((b) => BOLUMLER[b].ceklist.length)).toEqual([20, 15, 20])
  })
})

describe('Sürücü Yaşı, Cinsiyeti ve Boyu — isteğe bağlılık ve rapor', () => {
  const dolu = { dogumTarihi: '1954-05-15', cinsiyet: 'KADIN', boy: '172' }
  it('bölümler kapalı başlar; hiçbir şey doldurulmasa da rapora boş bölüm girmez', () => {
    expect(BOLUM_IDLERI.map((b) => bolumHesapla(dosya(dolu), 0, b).acik)).toEqual([false, false, false])
    expect(raporda(dosya(dolu))).toBe(false); expect(fizyoRaporModeli(dosya(dolu))).toEqual([])
  })
  it('açık ama "rapora ekle" kapalı → raporda yok; kapatılan bölüm veriyi saklar ama rapora girmez', () => {
    expect(raporda(dosya(dolu, { yas: { acik: true, degerler: { olusum: 'Bağ yok' } } }))).toBe(false)
    expect(raporda(dosya(dolu, { yas: { acik: false, raporaEkle: true, degerler: { olusum: 'Bağ yok' } } }))).toBe(false)
    const kapali = bolumHesapla(dosya(dolu, { yas: { acik: false, degerler: { olusum: 'Bağ yok' } } }), 0, 'yas')
    expect(kapali.doldurulmus).toBe(true); expect(kapali.raporda).toBe(false)
  })
  it('doldurulmadan rapora eklenirse "veri yok" metni basılır; Excel şablonundan gelen "Evet" de geçerli', () => {
    const c = dosya({}, { boy: { acik: true, raporaEkle: true } })
    expect(raporda(c)).toBe(true)
    const m = JSON.stringify(fizyoRaporModeli(c))
    expect(m).toContain('SÜRÜCÜ YAŞI, CİNSİYETİ VE BOYU'); expect(m).toContain('ST-02.4.16'); expect(m).toContain('yeterli, doğrulanabilir bilgi ve veri bulunmamaktadır')
    expect(m).not.toContain('ST-02.4.14')
    expect(raporda(dosya({}, { cinsiyet: { acik: 'Evet', raporaEkle: 'Evet' } as never }))).toBe(true)
  })
  it('rapor metni tüm seçim birleşimlerinde düzgün; kanun atfı / kusur tayini yok', () => {
    for (const b of BOLUM_IDLERI) for (const sec of [{}, Object.fromEntries([...BOLUMLER[b].girdiler, ...BOLUMLER[b].degerlendirme].map((a) => [a.id, a.secenekler?.[0] ?? (a.tur === 'tarih' ? '1990-01-01' : 'x')]))])
      for (const s of [{}, dolu, { dogumTarihi: '2010-01-01', cinsiyet: 'ERKEK', boy: '1,95' }]) {
        const m = JSON.stringify(fizyoRaporModeli(dosya(s, { [b]: { acik: true, raporaEkle: true, degerler: sec, not: 'Ek not' } })))
        expect(m).not.toMatch(/undefined|null|NaN|""|asli kusur|tali kusur|kusurlu bulun/)
        expect(m).toContain('Ek not.')
      }
  })
  it('kart önerisi: yalnız açık ve dolu bölümden, mütalaa olarak; durum önerilmez', () => {
    expect(fizyoOnerisi(dosya(dolu), YAS_CINSIYET_KARTI, 0)).toBeNull()
    const o = fizyoOnerisi(dosya(dolu, { yas: { acik: true }, cinsiyet: { acik: true } }), YAS_CINSIYET_KARTI, 0)!
    expect(o.muteala).toContain('72 yaşında'); expect(o.muteala).toContain('"Kadın"'); expect(o.incelemeDurumu).toBe('Var') // 5.1 kartı: Var = reşit
    expect(fizyoOnerisi(dosya({ dogumTarihi: '2010-01-01' }, { yas: { acik: true } }), YAS_CINSIYET_KARTI, 0)!.incelemeDurumu).toBe('Yok')
    expect(fizyoOnerisi(dosya({ cinsiyet: 'ERKEK' }, { cinsiyet: { acik: true } }), YAS_CINSIYET_KARTI, 0)!.incelemeDurumu).toBeUndefined()
    expect(fizyoOnerisi(dosya(dolu, { yas: { acik: true } }), BOY_KARTI, 0)).toBeNull()
    const b = fizyoOnerisi(dosya(dolu, { boy: { acik: true, degerler: { koltukRay: 'Orta' } } }), BOY_KARTI, 0)!
    expect(b.muteala).toBe(BOLUMLER.boy.veriYokMetni); expect(b.incelemeDurumu).toBeUndefined()
  })
  it('sürücü silinince veri kaymaz; Excel şablonunda sütunlar var ve gidip gelir', () => {
    const c = normalizeCase({ suruculer: [{ adi: 'A' }, { adi: 'B', fizyo: { yas: { acik: true, raporaEkle: true } } }] } as never)
    varlikSil(c, 'suruculer', 0, () => undefined); expect(bolumHesapla(c, 0, 'yas').raporda).toBe(true)
    const yollar = varlikAlanlari('suruculer').map((a) => a.path)
    expect(yollar).toContain('suruculer[].fizyo.boy.degerler.airbag'); expect(new Set(yollar).size).toBe(yollar.length)
    const sayfa = JSON.stringify(caseToSheets(c, ALL_FACTORS)['Sürücüler'])
    expect(sayfa).toContain('Sürücü Yaşı ve Fizyo-Risk · Rapora ekle'); expect(sayfa).not.toContain('true')
  })
})

describe('Sürücü Yaşı, Cinsiyeti ve Boyu — Excel tutarsızlıklarının çözümü (#71–81)', () => {
  const uyar = (s: Record<string, unknown>, f: FizyoVeri, b: 'yas' | 'cinsiyet' | 'boy', ek: Record<string, unknown> = {}) => bolumHesapla(dosya(s, f, ek), 0, b).uyarilar.join(' | ')
  it('#72: GRAFIK_YAS_REAKSIYON tablosu (18–85 yaş) birebir', () => {
    const tablo: [number, number, string][] = [[18, 0.75, '02'], [20, 0.75, '02'], [25, 0.75, '01'], [35, 0.75, '01'], [45, 0.75, '01'], [55, 0.75, '01'], [65, 0.75, '03'], [70, 1, '03'], [75, 1.25, '03'], [80, 1.5, '03'], [85, 1.75, '03']]
    for (const [yas, t, kod] of tablo) {
      expect(reaksiyonSuresi(yas)).toBeCloseTo(t, 10)
      const p = bolumHesapla(dosya({ dogumTarihi: `${2026 - yas}-01-01` }), 0, 'yas').profil
      expect(p.find((x) => x.etiket === 'Yaş grubu')!.deger).toMatch(new RegExp(`^DS-AGE\\.${kod}`))
    }
  })
  it('#77 / #78: üç bölümde aynı ölçekler; oluşum ölçeği sistemin ST-02 derece listesiyle aynı; KÇ kodları tek anlamda', () => {
    const st02 = (statusProfiles as unknown as { profiles: { id: string; mapping: Record<string, string> }[] }).profiles.find((p) => p.id === 'st02')!
    expect(OLUSUM_DERECELERI.every((d) => d in st02.mapping)).toBe(true)
    for (const b of BOLUM_IDLERI) {
      const d = Object.fromEntries(BOLUMLER[b].degerlendirme.map((a) => [a.id, a.secenekler]))
      expect(d.olusum).toEqual(OLUSUM_DERECELERI); expect(d.sonuc).toEqual(SONUC_DERECELERI); expect(d.kacinma).toEqual(KACINMA_KODLARI)
      expect(d.inceleme!.map((x) => x.slice(-0, x.indexOf(' ')).replace(/^ID-[A-Z]+/, 'ID'))).toEqual(['ID.01', 'ID.02', 'ID.03'])
      expect(d.delil).toHaveLength(4); expect(d.delil![3]).toMatch(/eksik$/)
    }
    expect(SONUC_DERECELERI).not.toContain('Ortam belirleyici')
    expect(new Set(KACINMA_KODLARI.map((k) => k.slice(0, 5))).size).toBe(4)
  })
  it('#77 / #78: cinsiyette dayanaksız KÇ-01 / KÇ-03 ve etkili / kritik derece uyarılır; ergonomi uyumsuzluğu ya da not varsa uyarı yok', () => {
    expect(uyar({ cinsiyet: 'KADIN' }, { cinsiyet: { acik: true, degerler: { kacinma: KACINMA_KODLARI[1] } } }, 'cinsiyet')).toContain('KÇ-00 seçin')
    expect(uyar({ cinsiyet: 'KADIN' }, { cinsiyet: { acik: true, degerler: { kacinma: KACINMA_KODLARI[0] } } }, 'cinsiyet')).toBe('')
    expect(uyar({ cinsiyet: 'KADIN' }, { cinsiyet: { acik: true, degerler: { olusum: 'Kritik / zorunlu bağ' } } }, 'cinsiyet')).toContain('tek başına kusur üretmez')
    expect(uyar({ cinsiyet: 'KADIN' }, { cinsiyet: { acik: true, not: 'Gerekçe', degerler: { olusum: 'Kritik / zorunlu bağ', kacinma: KACINMA_KODLARI[3] } } }, 'cinsiyet')).toBe('')
    expect(uyar({ cinsiyet: 'KADIN' }, { cinsiyet: { acik: true, degerler: { koltukUyumu: 'Uyumsuz', olusum: 'Katkı sağlayıcı', kacinma: KACINMA_KODLARI[1] } } }, 'cinsiyet')).toBe('')
  })
  it('#79: cinsiyet ve boy bölümlerinin kokpit cevapları çelişirse iki bölümde de uyarı', () => {
    const f: FizyoVeri = { cinsiyet: { degerler: { kemerUyumu: 'Uygun', koltukUyumu: 'Uygun' } }, boy: { degerler: { kemerKolon: 'Uyumsuz', koltukRay: 'Uyumsuz' } } }
    const c = dosya({ cinsiyet: 'KADIN', boy: '150' }, f)
    expect(caprazUyarilar(c, 0)).toHaveLength(2)
    expect(bolumHesapla(c, 0, 'cinsiyet').uyarilar.join()).toContain('Emniyet kemeri uyumu çelişiyor')
    expect(bolumHesapla(c, 0, 'boy').uyarilar.join()).toContain('Koltuk / pedal uyumu çelişiyor')
    expect(caprazUyarilar(dosya({}, { cinsiyet: { degerler: { kemerUyumu: 'Uygun' } }, boy: { degerler: { kemerKolon: 'Uygun' } } }), 0)).toEqual([])
    expect(caprazUyarilar(dosya({}, { cinsiyet: { degerler: { kemerUyumu: 'Tespit Edilemedi' } }, boy: { degerler: { kemerKolon: 'Uyumsuz' } } }), 0)).toEqual([])
    expect(caprazUyarilar(dosya({}, { cinsiyet: { degerler: { koltukUyumu: 'Uyumsuz' } }, boy: { degerler: { koltukRay: 'Orta', direksiyon: 'Uygun' } } }), 0)).toHaveLength(1)
  })
  it('#80: 65 yaş üstünde yaş eki ve Görüş – Fren – Hız tepki süresi birlikte gösterilir', () => {
    expect(uyar({ dogumTarihi: '1954-05-15' }, {}, 'yas')).toContain("+0,35 sn. Görüş – Fren İzi – Hız hesabı Ayarlar'daki varsayılan")
    expect(uyar({ dogumTarihi: '1954-05-15', gfh: { tepkiSuresi: '1,8' } }, {}, 'yas')).toContain('girilen 1,80 sn tepki süresini')
    expect(uyar({ dogumTarihi: '1980-05-15' }, {}, 'yas')).not.toContain('Görüş – Fren')
  })
  it('#81: ehliyet verildiğindeki yaş denetlenir', () => {
    expect(uyar({ dogumTarihi: '1990-05-15' }, { yas: { degerler: { ehliyetTarihi: '1985-01-01' } } }, 'yas')).toContain('0 yaşında görünüyor')
    expect(uyar({ dogumTarihi: '1990-05-15' }, { yas: { degerler: { ehliyetTarihi: '2005-06-01' } } }, 'yas')).toContain('15 yaşında görünüyor')
    expect(uyar({ dogumTarihi: '1990-05-15' }, { yas: { degerler: { ehliyetTarihi: '2007-06-01' } } }, 'yas')).toContain('yalnız M, A1 ve B1')
    expect(uyar({ dogumTarihi: '1990-05-15' }, { yas: { degerler: { ehliyetTarihi: '2008-06-01' } } }, 'yas')).not.toMatch(/Ehliyet (verildiğinde|\d+ yaşında)/)
  })
  it('#74: belge durumu ve kaza türü dosyadan gelir (sabit yazı değil; eski değer sistemin güncel adıyla)', () => {
    const p = bolumHesapla(dosya({ cinsiyet: 'ERKEK', belgeDurumu: '1. Yeterli Belge' }, {}, { kazaProfili: { sonuc: 'yaralanmali' } }), 0, 'cinsiyet').profil
    expect(p.find((x) => x.etiket === 'Sürücü belgesi durumu')!.deger).toBe('Belgesi var'); expect(p.find((x) => x.etiket === 'Kaza türü')!.deger).toBe('Yaralanmalı')
    expect(bolumHesapla(dosya({ cinsiyet: 'ERKEK' }), 0, 'cinsiyet').profil.find((x) => x.etiket === 'Kaza türü')!.deger).toBe('—')
  })
  it('bu modülün bütün tutarsızlık kayıtları çözüldü', async () => {
    const { INCONSISTENCIES } = await import('@/data/inconsistencies')
    const fizyo = INCONSISTENCIES.filter((x) => x.code.startsWith('FIZYO-'))
    expect(fizyo.map((x) => x.n)).toEqual([71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81]); expect(fizyo.every((x) => x.fixed)).toBe(true)
    expect(new Set(INCONSISTENCIES.map((x) => x.n)).size).toBe(INCONSISTENCIES.length)
  })
})
