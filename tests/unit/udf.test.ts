import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { UdfYazici, udfIcerigi, udfPaketle, uzunluk } from '@/lib/udf'
import { raporModeli } from '@/lib/raporModeli'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { evaluateAll } from '@/engine/selectors'
import { buildSummary } from '@/engine/summary'
import { normalizeCase } from '@/model/case'

/** content.xml'deki metin havuzu (bölünmüş CDATA birleştirilir) */
const havuz = (xml: string) => {
  const m = /<template format_id="1\.8">\n<content>([\s\S]*?)<\/content>\n<properties>/.exec(xml)
  expect(m).toBeTruthy()
  return m![1].replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').split(']]]]><![CDATA[>').join(']]>')
}
/** startOffset/length taşıyan elemanlar (belge sırasıyla) */
const referanslar = (xml: string) => [...xml.matchAll(/<(content|image|tab|space) startOffset="(\d+)" length="(\d+)"/g)].map((m) => ({ tag: m[1], bas: +m[2], uz: +m[3] }))

/** Her referans havuz içinde, sırayla artan ve çakışmasız; havuzda referanssız yalnız ayırıcı '\n' kalır. */
function ofsetlerTutarli(xml: string) {
  const kp = [...havuz(xml)]
  const refs = referanslar(xml)
  let son = 0
  const kapsanan = new Array(kp.length).fill(false)
  for (const r of refs) {
    expect(r.uz).toBeGreaterThan(0)
    expect(r.bas).toBeGreaterThanOrEqual(son)
    expect(r.bas + r.uz).toBeLessThanOrEqual(kp.length)
    for (let i = r.bas; i < r.bas + r.uz; i++) kapsanan[i] = true
    if (r.tag === 'image') expect(kp[r.bas]).toBe('￼')
    son = r.bas + r.uz
  }
  const bos = kp.filter((ch, i) => !kapsanan[i])
  expect(bos.every((ch) => ch === '\n')).toBe(true)
  return { kp, refs }
}

describe('UYAP .udf (content.xml)', () => {
  it('kök, sayfa biçimi, stiller; Türkçe karakter ve emoji kod noktası sayılır', () => {
    const xml = new UdfYazici().paragraf([{ metin: 'Şoför ığdır 🚗 ', kalin: true }, { metin: 'çğü' }], { hiza: 'iki-yana' }).xml()
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8" ?>\n<template format_id="1.8">')).toBe(true)
    expect(xml).toContain('<pageFormat mediaSizeName="1"')
    expect(xml).toContain('paperOrientation="1"')
    expect(xml).toContain('<elements resolver="hvl-default">')
    expect(xml).toContain('<style name="hvl-default" family="Times New Roman"')
    const { refs, kp } = ofsetlerTutarli(xml)
    expect(refs).toEqual([{ tag: 'content', bas: 0, uz: uzunluk('Şoför ığdır 🚗 ') }, { tag: 'content', bas: uzunluk('Şoför ığdır 🚗 '), uz: 3 }])
    expect(kp.join('')).toBe('Şoför ığdır 🚗 çğü')
    expect(xml).toContain('Alignment="3"')
    expect(xml).toContain('bold="true"')
  })

  it('özel karakterler: "]]>" CDATA\'yı bozmaz, öznitelik kaçışları, yasak denetim karakterleri atılır', () => {
    const xml = new UdfYazici().paragraf('a ]]> b <c> & "d"\u0007').xml()
    expect(havuz(xml)).toBe('a ]]> b <c> & "d"')
    ofsetlerTutarli(xml)
  })

  it('boş paragraf U+200B, tablo hücreleri arasında ayırıcı yok, hücre içi satırlar "\\n" ile', () => {
    const y = new UdfYazici().paragraf('').tablo([[{ paragraflar: [[{ metin: 'Etiket', kalin: true }]] }, { paragraflar: [[{ metin: 'satır 1' }], [{ metin: 'satır 2' }]] }]], { genislikler: [100, 368] })
    const xml = y.xml()
    const { kp } = ofsetlerTutarli(xml)
    expect(kp.join('')).toBe('​Etiketsatır 1\nsatır 2')
    expect(xml).toMatch(/<table tableName="Tablo" columnCount="2" columnSpans="100\.0,368\.0" border="borderCell"><row rowName="row1" rowType="dataRow"><cell>/)
  })

  it('resim: U+FFFC, base64, punto boyutu; altbilgi (rapor kayıt no) havuzun sonunda', () => {
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'))
    const xml = udfIcerigi([{ tur: 'baslik', metin: 'EKLER — FOTOĞRAFLAR' }, { tur: 'gorseller', ogeler: [{ id: 'f1', etiket: 'Fotoğraf 1' }] }], new Map([['f1', png]]), 'Rapor kayıt no R-0007')
    const { kp } = ofsetlerTutarli(xml)
    expect(xml).toMatch(/<image startOffset="\d+" length="1" imageData="iVBORw0KGgo[^"]+" width="[\d.]+" height="[\d.]+" \/>/)
    expect(xml).toContain('border="borderNone"')
    expect(kp.join('').endsWith('Rapor kayıt no R-0007')).toBe(true)
    expect(xml.indexOf('<footer>')).toBeGreaterThan(xml.lastIndexOf('<table'))
  })

  it('örnek dosyanın tam raporu: tüm bloklar yazılır, ofsetler tutarlı, metin rapor modeliyle aynı', async () => {
    const s = JSON.parse(readFileSync('content/core/sample-case.json', 'utf8'))
    const c = normalizeCase(s.case ?? s)
    const settings = { ...DEFAULT_SETTINGS, enabledModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk'] }
    const all = evaluateAll(c, settings)
    const sm = buildSummary([...all.values()].map((k) => ({ def: k.def, result: k.result, muteala: String(k.entry?.muteala ?? '') })))
    const bloklar = raporModeli(c, { ...sm, etken: sm.rows.filter((r) => r.durum === 'ETKEN').length, incelenmeli: sm.rows.filter((r) => r.durum === 'İNCELENMELİ').length }, all, settings)
    const xml = udfIcerigi(bloklar)
    const { kp } = ofsetlerTutarli(xml)
    const metin = kp.join('')
    expect(metin).toContain('SONUÇ')
    for (const b of bloklar) if (b.tur === 'baslik') expect(metin).toContain(b.metin)
    expect((xml.match(/<table /g) ?? []).length).toBe(bloklar.filter((b) => b.tur === 'tablo').length)
    // .udf: ZIP içinde yalnız content.xml, UTF-8
    const blob = await udfPaketle(xml)
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(Object.keys(zip.files)).toEqual(['content.xml'])
    expect(await zip.file('content.xml')!.async('string')).toBe(xml)
  })
})
