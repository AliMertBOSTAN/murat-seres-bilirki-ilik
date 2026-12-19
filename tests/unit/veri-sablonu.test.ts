import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { effectiveFactors, evaluateAll } from '@/engine/selectors'
import { caseToSheets, isVeriSablonu, sheetsToCase } from '@/lib/veriSablonu'
import { NORMATIF, normalizeVeri } from '@/engine/normatif'

/** ornek-dosyalar/SERES_ornek_dolu.xlsx (scripts/sablon/ornek-dolu.ts + bicimle.py) sisteme kayıpsız girer. */
const defs = effectiveFactors({ ...DEFAULT_SETTINGS, showLegacy: true })
const oku = (p: string) => XLSX.read(readFileSync(p), { type: 'buffer', cellDates: true })

describe('SERES veri şablonu', () => {
  const wb = oku('ornek-dosyalar/SERES_ornek_dolu.xlsx')
  const { caseData: c, report } = sheetsToCase(XLSX, wb, 'paket', defs)

  it('örnek dolu dosya tanınır ve tamamı içeri alınır', () => {
    expect(isVeriSablonu(wb)).toBe(true)
    expect([c.araclar.length, c.suruculer.length, c.yayalar.length, c.yolcular.length]).toEqual([3, 3, 3, 3])
    expect(report.entries).toBe(305) // 19.12.2026: aynı başlıklı ikinci "Yolun yüzeyi" kartı birleşti
    expect(c.kazaYeri.tarih).toBe('2025-06-14'); expect(c.kazaYeri.saat).toBe('18:35'); expect(c.kazaYeri.azamiHiz).toBe(50)
    expect(c.dosya.il).toBe('Ankara'); expect(c.dosya.mahkemeNo).toBe(2)
    expect([c.kazaYeri.caddeSokak, c.kazaYeri.noKmMevki, c.kazaYeri.adres]).toEqual(['Atatürk Bulvarı', '120', 'Atatürk Bulvarı No: 120']) // yapısal adres parçaları
    expect(c.suruculer[1].adi).toBeTruthy(); expect(c.araclar[2].cinsi).toBeTruthy()
  })

  it('örnek dosyada boş hücre yok (uygulanmayan hücreler "—")', () => {
    for (const name of wb.SheetNames.filter((n) => n !== 'Bilgi' && n !== 'Listeler')) {
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: '' })
      const w = (aoa[0] as unknown[]).length
      const bos = aoa.slice(1).flatMap((row, r) => Array.from({ length: w }, (_, k) => [r + 2, k, String((row as unknown[])[k] ?? '').trim()] as const)).filter(([, , v]) => v === '')
      expect(bos, `${name} sayfasında boş hücre`).toEqual([])
    }
    expect(wb.SheetNames).toEqual(expect.arrayContaining(['Kartlar ST-02', 'Kartlar v1']))
  })

  it('her kart bir sonuç üretir; kural tanımsız yok; ETKEN / İNCELENMELİ / ETKEN DEĞİL karışık', () => {
    const all = evaluateAll(c, DEFAULT_SETTINGS)
    const dur: Record<string, number> = {}
    for (const k of all.values()) dur[k.result.durum || '(boş)'] = (dur[k.result.durum || '(boş)'] ?? 0) + 1
    expect([...all.values()].filter((k) => !k.result.durumDefined)).toEqual([])
    expect(dur.ETKEN).toBeGreaterThan(20); expect(dur['İNCELENMELİ']).toBeGreaterThan(20); expect(dur['ETKEN DEĞİL']).toBeGreaterThan(20)
  })

  it('normatif: tüm listeler ve maddeler cevaplı (sürücü, yaya, yolcu, yol ve çevre)', () => {
    const maddeSayisi = (id: string) => NORMATIF.listeler.find((l) => l.id === id)!.maddeler.filter((m) => !m.baslik).length
    const s1 = normalizeVeri('surucu', c.suruculer[0].normatif)
    expect(s1.listeler).toEqual(['srnk-4', 'prkn'])
    expect(Object.keys(s1.kayit!['srnk-4'].cevaplar!).length).toBe(maddeSayisi('srnk-4'))
    expect(Object.keys(s1.kayit!.prkn.seviyeler!).length).toBe(maddeSayisi('prkn'))
    expect(normalizeVeri('yaya', c.yayalar[1].normatif).kayit!.yynk.cevaplar).toBeTruthy()
    expect(normalizeVeri('yolcu', c.yolcular[0].normatif).kayit!.ylc.cevaplar).toBeTruthy()
    const d = normalizeVeri('dosya', c.normatif)
    expect(d.listeler!.length).toBe(NORMATIF.listeler.filter((l) => l.kapsam === 'dosya').length)
    expect(d.kayit!['cvnk-cop-konteyner'].sorumluKurum).toBe('Çankaya Belediyesi')
    expect(report.normatif).toBeGreaterThan(250)
  })

  it('dışa aktar → içe aktar döngüsü veriyi korur', () => {
    const wb2 = XLSX.utils.book_new()
    for (const [name, aoa] of Object.entries(caseToSheets(c, defs.filter((x) => !x.draft)))) XLSX.utils.book_append_sheet(wb2, XLSX.utils.aoa_to_sheet(aoa), name)
    const back = sheetsToCase(XLSX, XLSX.read(XLSX.write(wb2, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer', cellDates: true }), 'paket', defs).caseData
    const sade = (x: typeof c) => ({ etkili: x.etkili, dosya: x.dosya, kazaYeri: x.kazaYeri, araclar: x.araclar, suruculer: x.suruculer, yayalar: x.yayalar, yolcular: x.yolcular, normatif: x.normatif,
      entries: [...x.factorEntries].sort((a, b) => `${a.factorId}#${a.entityIndex}`.localeCompare(`${b.factorId}#${b.entityIndex}`)) })
    expect(sade(back)).toEqual(sade(c))
  })

  it('seçime bağlı ayrıntı kartları: örnekte Birleşik → hepsi açık; üst seçim silinirse uyarı ve kartlar rapora girmez', () => {
    expect(c.guzergah.yatayDikey).toBe('Birleşik karakteristik yapı')
    const acik = [...evaluateAll(c, DEFAULT_SETTINGS).keys()].filter((k) => /duz-yol|egimli-yol|virajli-yol/.test(k))
    expect(acik.length).toBe(3)
    const kopya = oku('ornek-dosyalar/SERES_ornek_dolu.xlsx')
    const ws = kopya.Sheets['Dosya']
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' })
    const i = rows.findIndex((r) => r['Alan Kodu'] === 'guzergah.yatayDikey')
    ws[`D${i + 2}`] = { t: 's', v: '' }
    // Kartlar ST-02 sayfasında üst kartın (2.23.1) kart düzeyi seçimi de boşaltılır
    const ks = kopya.Sheets['Kartlar ST-02']
    const krows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ks, { defval: '' })
    const ki = krows.findIndex((r) => r['Kart Kimliği'] === 'yol-elemanlari.karakteristik-yol-yapisi')
    const kol = XLSX.utils.encode_col(Object.keys(krows[0]).indexOf('Değer / Sınıf'))
    ks[`${kol}${ki + 2}`] = { t: 's', v: '' }
    const r = sheetsToCase(XLSX, kopya, 'paket', defs)
    expect(r.report.warnings.join(' ')).toMatch(/ayrıntı kartları raporda görünmez.*Düz Yol/i)
    expect([...evaluateAll(r.caseData, DEFAULT_SETTINGS).keys()].some((k) => /duz-yol|egimli-yol/.test(k))).toBe(false)
  })

  it('etkili olabilir işaretleri okunur ve ilgili kartta / bölümde görünür', async () => {
    const { kartIsaretleri, bolumIsaretleri } = await import('@/engine/etkili')
    expect(c.etkili).toEqual(expect.arrayContaining(['yolCevre.gunDurumu', 'suruculer[0].alkol', 'yayalar[1].kazaSonucu']))
    const gun = defs.find((d) => d.id === 'yol-elemanlari.gun-durumu')!
    expect(kartIsaretleri(c, gun, null)).toEqual(['yolCevre.gunDurumu'])
    const cins = defs.find((d) => d.id === 'arac-st02.arac-cinsi')!
    expect(kartIsaretleri(c, cins, 0)).toEqual(['araclar[0].cinsi']); expect(kartIsaretleri(c, cins, 1)).toEqual([])
    expect(bolumIsaretleri(c, ['suruculer'], 0)).toEqual(['suruculer[0].alkol'])
  })

  it('Görüş – Fren izi – Hız modül verisi sürücü sayfasından okunur; Excel ile aynı hesap', async () => {
    const { cozumle, GFH_VARSAYILAN } = await import('@/modules/gorus-fren-hiz/compute')
    const { cozumleHepsi } = await import('@/modules/gorus-fren-hiz/compute')
    const h = cozumleHepsi(c as never, GFH_VARSAYILAN)
    expect(h.every((x) => x.kaynak.mu === 'tablo')).toBe(true) // μ şablonda yok; sistem belirler
    expect(h[2].sonuc.onDegerlendirme).toBe('Durma mesafesi görüşü aşıyor')
    expect(cozumle(c.suruculer[0], 0, GFH_VARSAYILAN).girdi.gorusMesafesi).toBe(50)
    expect((c.suruculer[1].gfh as { inceleme: Record<string, string> }).inceleme.frenIziNitelik).toBe('Kesintili / kısmi iz')
  })

  it('Güneş Etkenliği verisi Veri Girişi alanlarından: konum (Dosya) + araç sayısı, seyir yönü, hız (Araçlar)', async () => {
    const { computeGunes } = await import('@/modules/gunes-etkenligi/compute')
    expect(c.kazaYeri.konum).toEqual({ lat: 39.9255, lon: 32.8597 })
    expect(c.araclar.map((a) => [a.seyirYonu, a.hiz])).toEqual([[265, 62], [85, 48], [180, 35]])
    const r = computeGunes(c, DEFAULT_SETTINGS)
    expect(r.ok).toBe(true)
    expect(r.araclar.length).toBe(3)
    expect(r.araclar.every((a) => a.g)).toBe(true)
  })

  it('boş şablon da tanınır; içe aktarınca boş dosya olur', () => {
    const b = oku('ornek-dosyalar/SERES_veri_sablonu_bos.xlsx')
    expect(isVeriSablonu(b)).toBe(true)
    const r = sheetsToCase(XLSX, b, 'paket', defs)
    expect(r.report.entries).toBe(0); expect(r.report.normatif).toBe(0)
  })
})

describe('etkili işaretleri: varlık silinince kayar', () => {
  it('silinen varlığın işareti gider, sonrakiler bir azalır', async () => {
    const { varlikSilindi } = await import('@/engine/etkili')
    expect(varlikSilindi(['suruculer[0].alkol', 'suruculer[1].alkol', 'suruculer[2].kilo', 'yolCevre.gunDurumu'], 'suruculer', 1))
      .toEqual(['suruculer[0].alkol', 'suruculer[1].kilo', 'yolCevre.gunDurumu'])
  })
})
