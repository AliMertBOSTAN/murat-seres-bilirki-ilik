import { describe, expect, it } from 'vitest'
import { ALL_FACTORS, FACTOR_BY_ID } from '@/content'

const st = (id: string) => FACTOR_BY_ID.get(id)!.st02!
const aciklama = (id: string, ad: string) => st(id).siniflar.find((s) => s.ad === ad)?.aciklama ?? ''
const kartlar = ALL_FACTORS.filter((f) => f.st02 && !f.legacy)

describe('bilgi bankası — Tanımlar.xlsx aktarımı', () => {
  it('kaymış satırlar doğru seçenekte: araç cinsi tedbirleri', () => {
    const t = (ad: string) => st('arac-st02.arac-cinsi').tedbirler.find((x) => x.metin.startsWith(`${ad} —`))?.metin
    expect(t('Tehlikeli madde taşıyan araç')).toMatch(/Turuncu levha/)
    expect(t('Yük taşıma aracı')).toMatch(/İstihap haddi/)
    expect(t('Toplu taşıma aracı')).toMatch(/Durak yaklaşım/)
    expect(t('Taksi')).toMatch(/indirme-bindirme/)
  })
  it('yer değiştirmiş bloklar doğru kartta: çevre tanımları Çevre özelliği kartında, Konum kartında değil', () => {
    expect(aciklama('yol-elemanlari.yolun-cevre-ozelligi', 'Okul / eğitim alanı')).toMatch(/^Okul, üniversite/)
    expect(st('yol-elemanlari.kazanin-meydana-geldigi-yerin-konumu').siniflar.every((s) => !/^Okul, üniversite|^Hastane/.test(s.aciklama))).toBe(true)
    expect(st('yol-elemanlari.yolun-serit-sayisi').aranan).toBe('')
    expect(st('yol-elemanlari.yolun-serit-cizgisi').aranan).toMatch(/şerit çizgilerinin/)
  })
  it('gabari tanımları sınıflara değil nedensellik maddelerine bağlı', () => {
    expect(aciklama('arac-st02.gabari-ve-yukleme', 'Gabari sınırları içerisinde')).toBe('')
    const t = st('arac-st02.gabari-ve-yukleme').ekTablolar!.find((x) => /Nedensellik maddelerine/.test(x.baslik))!
    expect(t.satirlar).toHaveLength(20)
    expect(t.satirlar[0][0]).toBe('Araç genişliği')
    expect(t.satirlar[19][1]).toMatch(/birden fazla risk faktörünün/)
  })
  it('çakışan açıklama: geçici trafik düzeni kendi tanımını taşır', () => {
    expect(aciklama('yol-elemanlari.yolun-akis-yonu', 'Geçici trafik düzenine bağlı yön')).toMatch(/^Yol çalışması, kaza/)
  })
  it('dolgu, sohbet artığı, formül kodu ve başka olayın verisi bankada yok', () => {
    const hepsi = JSON.stringify(kartlar.map((f) => f.st02))
    expect(hepsi).not.toMatch(/ister misiniz|Let me know|Sunmuş olduğunuz|Geliştirdiğimiz|Sürücü M\.A\.|Sürücü H\.T\.|\\\\mu|#REF/)
    expect(kartlar.filter((f) => f.st02!.tedbirler.some((t) => t.metin === 'Güneş gözlüğü')).map((f) => f.id)).toEqual(['yol-elemanlari.gun-durumu'])
  })
  it('bir kartta sınıf kodu tekrar etmez (kod ile seçim belirsiz kalmasın)', () => {
    const cift = kartlar.flatMap((f) => { const k = f.st02!.siniflar.map((s) => s.kod).filter(Boolean); return k.filter((x, i) => k.indexOf(x) !== i).map((x) => `${f.id} ${x}`) })
    expect(cift).toEqual([])
  })
})
