/** "Nasıl kullanılır?" rehberi: içerik bütünlüğü, role / modüle göre bölümler, menü adları */
import { describe, expect, it } from 'vitest'
import { gorunenBolumler, menuAdi, sayfaBolumu } from '@/lib/rehber/durum'
import { REHBER } from '@/lib/rehber/icerik'
import { raporMenusu } from '@/layout/raporMenusu'
import { newCase } from '@/model/case'
import { MODULES } from '@/modules/registry'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'

const c = newCase('', ''), S = DEFAULT_SETTINGS
const hepsiAcik = MODULES.map((m) => m.id)
const metinler = REHBER.flatMap((b) => [b.ozet, ...b.adimlar.flatMap((a) => [a.baslik, a.metin, a.ipucu ?? ''])])

describe('rehber içeriği', () => {
  it('kimlikler benzersiz, her bölümde adım ve metin var', () => {
    expect(new Set(REHBER.map((b) => b.id)).size).toBe(REHBER.length)
    for (const b of REHBER) { expect(b.adimlar.length, b.id).toBeGreaterThan(0); for (const a of b.adimlar) expect(a.baslik && a.metin, b.id).toBeTruthy() }
  })
  it('{menu:…} bağlantıları menüde karşılık bulur; bölüm numarası elle yazılmaz', () => {
    for (const t of metinler) {
      for (const m of t.matchAll(/\{menu:([^}]+)\}/g)) expect(menuAdi(m[1], c, S), m[0]).toBeTruthy()
      expect(t.replace(/\{menu:[^}]+\}/g, '')).not.toMatch(/\d+\. (Normatif Kurallar|Kazadan Kaçınma|Suçun Nevi|Tespit, Kanaat|Ek Bilirkişiler|Sürücüler|Yolcular|Yayalar|Araçlar|Yol ve Çevre)/)
    }
  })
  it('menüdeki her rapor sayfasını ve her modülü anlatan bölüm var', () => {
    for (const x of raporMenusu(c, S)) expect(sayfaBolumu(REHBER, x.to)?.id, x.label).toBeTruthy()
    for (const m of MODULES) expect(sayfaBolumu(REHBER, m.pages[0].route)?.id, m.name).toBeTruthy()
    for (const y of ['/dosya/giris', '/dosya/veri', '/dosya/ekler', '/bag-haritasi', '/rapor/onizleme', '/hesabim', '/ayarlar', '/atama', '/istatistik']) expect(sayfaBolumu(REHBER, y)?.id, y).toBeTruthy()
  })
  it('veri girişi rolü yalnız kendi sayfalarını, yönetici ayarları görür; kapalı modülün bölümü çıkmaz', () => {
    const veri = gorunenBolumler(REHBER, { role: 'kullanici', rol: 'veri-girisi' }, hepsiAcik)
    expect(veri.some((b) => b.yol.startsWith('/atama'))).toBe(true)
    expect(veri.every((b) => /^\/(dosya|atama|hesabim|istatistik)/.test(b.yol))).toBe(true)
    expect(veri.some((b) => b.adimlar.some((a) => a.veriGirisindeYok))).toBe(false)
    const tutanakta = gorunenBolumler(REHBER, { role: 'kullanici', rol: 'veri-girisi' }, hepsiAcik, true).map((b) => b.yol)
    expect(tutanakta.some((y) => y.startsWith('/rapor/onizleme'))).toBe(true)
    expect(tutanakta.some((y) => /^\/(analiz|sonuc|ayarlar|modul\/(kacinma|sorumluluk))/.test(y))).toBe(false)
    const bil = gorunenBolumler(REHBER, { role: 'kullanici', rol: 'bilirkisi' }, hepsiAcik)
    expect(bil.some((b) => /^\/(ayarlar|atama)/.test(b.yol))).toBe(false)
    expect(gorunenBolumler(REHBER, { role: 'admin' }, hepsiAcik).some((b) => b.yol.startsWith('/ayarlar'))).toBe(true)
    expect(gorunenBolumler(REHBER, { role: 'admin' }, []).some((b) => b.modul)).toBe(false)
  })
  it('taraf sorgusu adımları yalnız hizmet açıkken, kod verebilen role gösterilir', () => {
    const say = (rol: 'bilirkisi' | 'veri-girisi' | 'personel', tutanak: boolean, sorgu: boolean) => gorunenBolumler(REHBER, { role: 'kullanici', rol }, hepsiAcik, tutanak, sorgu).flatMap((b) => b.adimlar).filter((a) => a.sorguAcikken).length
    expect(say('bilirkisi', false, true)).toBe(3)
    expect([say('bilirkisi', false, false), say('bilirkisi', true, true), say('veri-girisi', false, true), say('personel', false, true)]).toEqual([0, 0, 0, 0])
  })
  it('alt sayfanın adı üst bölümle birlikte', () => {
    expect(menuAdi('/modul/kacinma/yaya', c, S)).toBe('10. Kazadan Kaçınma Senaryoları › Yaya')
  })
})
