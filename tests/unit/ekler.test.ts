import { describe, expect, it, vi } from 'vitest'
// Harita bileşeni (leaflet) tarayıcı ister; rapor modeli onu kullanmaz
vi.mock('@/modules/gunes-etkenligi/KonumSecici', () => ({ KonumSecici: () => null }))
import { Document, Packer } from 'docx'
import JSZip from 'jszip'
import { SAMPLE_CASE } from '@/content'
import { normalizeCase, type CaseData } from '@/model/case'
import { DEFAULT_SETTINGS, type Settings } from '@/store/settingsStore'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { buildSummary } from '@/engine/summary'
import { raporPlani, raporEkleri, EKLER_BOLUMU, type RaporBolumu } from '@/lib/rapor'
import { raporModeli, type DocxBlok } from '@/lib/raporModeli'
import { buildDocxChildren } from '@/lib/docx'
import { olcekBoyutu, sigdir, gorselMi, rapordaMi, gorselBilgisi, ekIdleri, MAKS_KENAR } from '@/lib/ekler'
import { handleCaseFiles, EK_DOSYA_SINIRI, type FilesKV, type EkMetaVeri } from '../../netlify/functions/_caseFilesCore'
import { handleLogin, handleUsers } from '../../netlify/functions/_usersCore'
import type { KV } from '../../netlify/functions/_settingsCore'

const PNG_1x1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (ch) => ch.charCodeAt(0))

describe('Görsel küçültme boyut hesabı (olcekBoyutu)', () => {
  it('uzun kenar 1600 px’e iner, oran korunur', () => {
    expect(MAKS_KENAR).toBe(1600)
    expect(olcekBoyutu(4000, 3000)).toEqual({ w: 1600, h: 1200, olcek: 0.4 })
    expect(olcekBoyutu(3024, 4032)).toMatchObject({ w: 1200, h: 1600 })
    expect(olcekBoyutu(6000, 1000)).toMatchObject({ w: 1600, h: 267 })
  })
  it('küçük görsel büyütülmez; sınırda aynen kalır', () => {
    expect(olcekBoyutu(800, 600)).toEqual({ w: 800, h: 600, olcek: 1 })
    expect(olcekBoyutu(1600, 900)).toEqual({ w: 1600, h: 900, olcek: 1 })
  })
  it('çok ince görselde kısa kenar en az 1 px; geçersiz boyut 0', () => {
    expect(olcekBoyutu(100000, 10)).toMatchObject({ w: 1600, h: 1 })
    expect(olcekBoyutu(0, 100)).toMatchObject({ w: 0, h: 0 })
    expect(olcekBoyutu(NaN, 100)).toMatchObject({ w: 0, h: 0 })
  })
  it('DOCX kutusuna sığdırma (büyütmeden)', () => {
    expect(sigdir(1600, 1200, 280, 260)).toEqual({ w: 280, h: 210 })
    expect(sigdir(1200, 1600, 280, 260)).toEqual({ w: 195, h: 260 })
    expect(sigdir(100, 50, 280, 260)).toEqual({ w: 100, h: 50 })
  })
  it('tür tanıma ve rapora ekle varsayılanı', () => {
    expect(gorselMi('image/jpeg')).toBe(true)
    expect(gorselMi('', 'IMG_1.HEIC')).toBe(true)
    expect(gorselMi('application/pdf', 'tutanak.pdf')).toBe(false)
    expect(gorselMi('image/svg+xml', 'x.svg')).toBe(false)
    expect(rapordaMi({ type: 'image/jpeg', name: 'a.jpg' })).toBe(true)
    expect(rapordaMi({ type: 'application/pdf', name: 'a.pdf' })).toBe(false)
    expect(rapordaMi({ type: 'image/jpeg', name: 'a.jpg', raporaEkle: false })).toBe(false)
  })
  it('PNG / JPEG başlığından boyut okunur', () => {
    expect(gorselBilgisi(PNG_1x1)).toEqual({ tur: 'png', w: 1, h: 1 })
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x58, 0x03, 0x20, 0x03, 0x01, 0x22, 0x00])
    expect(gorselBilgisi(jpg)).toEqual({ tur: 'jpg', w: 800, h: 600 })
    expect(gorselBilgisi(new Uint8Array([1, 2, 3, 4]))).toBeNull()
  })
})

/* ---------------- rapor planı ---------------- */
const settings: Settings = { ...DEFAULT_SETTINGS, enabledModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk'] }
function ornek(): CaseData {
  const c = normalizeCase(JSON.parse(JSON.stringify(SAMPLE_CASE)) as Partial<CaseData>)
  c.kazaYeri.tarih = String(c.kazaYeri.tarih ?? '').slice(0, 10)
  return c
}
function hesapla(c: CaseData) {
  const all = evaluateAll(c, settings)
  const sm = buildSummary([...all.values()].map((k) => ({ def: k.def, result: k.result, muteala: String(k.entry?.muteala ?? '') })))
  return { all, summary: { ...sm, etken: 0, incelenmeli: 0 } }
}
const bos = { bolumler: {}, haricKartlar: new Set<string>() }
/** Örnek dosyaya: 1 genel fotoğraf + 1 PDF (rapora ekle) + 1 rapora eklenmeyen fotoğraf; rapordaki ilk karta 2 fotoğraf. */
function ekli() {
  const c = ornek()
  const { all } = hesapla(c)
  const ilkKart = raporPlani(c, settings, all, bos).find((b): b is Extract<RaporBolumu, { tur: 'kartlar' }> => b.tur === 'kartlar')!.list[0]
  c.ekler = [
    { id: 'g1', name: 'olay-yeri.jpg', type: 'image/jpeg', size: 1000, aciklama: 'Olay yeri genel görünüm', w: 1600, h: 1200 },
    { id: 'p1', name: 'tutanak.pdf', type: 'application/pdf', size: 2048, raporaEkle: true, aciklama: 'Kaza tespit tutanağı' },
    { id: 'g2', name: 'gizli.jpg', type: 'image/jpeg', size: 1000, raporaEkle: false },
    { id: 'p2', name: 'not.pdf', type: 'application/pdf', size: 10 },
  ]
  const e = c.factorEntries.find((x) => x.factorId === ilkKart.def.id && (x.entityIndex ?? 0) === (ilkKart.entityIndex ?? 0))
  const kartEkleri = [{ id: 'k1', name: 'iz.jpg', type: 'image/jpeg', size: 500 }, { id: 'k2', name: 'iz2.png', type: 'image/png', size: 500, aciklama: 'Fren izi' }]
  if (e) e.ekler = kartEkleri
  else c.factorEntries.push({ factorId: ilkKart.def.id, entityIndex: ilkKart.entityIndex, ekler: kartEkleri })
  return { c, kartAnahtari: keyOf(ilkKart.def.id, ilkKart.entityIndex), kartBasligi: ilkKart.def.title }
}
const metin = (b: DocxBlok): string => b.tur === 'bosluk' || b.tur === 'sayfa-sonu' ? '' : b.tur === 'icindekiler' ? b.basliklar.join(' | ') : b.tur === 'gorseller' ? b.ogeler.map((o) => o.etiket).join(' | ') : b.tur === 'tablo' ? [...(b.basliklar ?? []), ...b.satirlar.flat()].join(' | ') : typeof b.metin === 'string' ? b.metin : b.metin.map((m) => m.metin).join('')

describe('Rapor planı: EKLER — FOTOĞRAFLAR bölümü', () => {
  it('ek yoksa bölüm yok; rapor çıktısı değişmez', () => {
    const c = ornek()
    const { all, summary } = hesapla(c)
    expect(raporPlani(c, settings, all, bos).some((b) => b.tur === 'ekler')).toBe(false)
    const m = raporModeli(c, summary, all, settings, bos)
    expect(m.some((b) => b.tur === 'gorseller')).toBe(false)
    expect(m.map(metin).join('\n')).not.toContain('Ek: Fotoğraf')
  })

  it('rapora eklenecek ek varsa Sonuç’tan hemen önce; numaralar ve kart bağlantısı', () => {
    const { c, kartAnahtari } = ekli()
    const { all } = hesapla(c)
    const plan = raporPlani(c, settings, all, bos)
    const i = plan.findIndex((b) => b.tur === 'ekler'), j = plan.findIndex((b) => b.tur === 'sonuc')
    expect(i).toBeGreaterThan(0)
    expect(j).toBe(i + 1)
    const ek = plan[i] as Extract<RaporBolumu, { tur: 'ekler' }>
    // genel görseller önce, sonra kart; rapora eklenmeyenler (g2, varsayılanı kapalı PDF p2) yok
    expect(ek.ogeler.map((o) => [o.meta.id, o.no ?? null])).toEqual([['g1', 1], ['p1', null], ['k1', 2], ['k2', 3]])
    expect(ek.kartFoto).toEqual({ [kartAnahtari]: [2, 3] })
  })

  it('bölüm seçimde kapatılınca (ya da tüm ekler rapora eklenmeyince) yok', () => {
    const { c } = ekli()
    const { all } = hesapla(c)
    expect(raporPlani(c, settings, all, { bolumler: { [EKLER_BOLUMU.id]: false }, haricKartlar: new Set() }).some((b) => b.tur === 'ekler')).toBe(false)
    c.ekler = c.ekler!.map((e) => ({ ...e, raporaEkle: false }))
    for (const e of c.factorEntries) if (e.ekler) e.ekler = e.ekler.map((x) => ({ ...x, raporaEkle: false }))
    expect(raporPlani(c, settings, all, bos).some((b) => b.tur === 'ekler')).toBe(false)
  })

  it('hariç tutulan kartın ekleri rapora girmez', () => {
    const { c, kartAnahtari } = ekli()
    const { all } = hesapla(c)
    const plan = raporPlani(c, settings, all, { bolumler: {}, haricKartlar: new Set([kartAnahtari]) })
    const ek = plan.find((b): b is Extract<RaporBolumu, { tur: 'ekler' }> => b.tur === 'ekler')!
    expect(ek.ogeler.map((o) => o.meta.id)).toEqual(['g1', 'p1'])
    expect(raporEkleri(c, []).ogeler.map((o) => o.meta.id)).toEqual(['g1', 'p1'])
  })

  it('rapor modeli: başlık, alt yazılar, diğer ekler tablosu ve kartta "Ek: Fotoğraf n"', () => {
    const { c, kartBasligi } = ekli()
    const { all, summary } = hesapla(c)
    const m = raporModeli(c, summary, all, settings, bos)
    const basliklar = m.filter((b) => b.tur === 'baslik').map(metin)
    expect(basliklar.slice(-2)).toEqual(['EKLER — FOTOĞRAFLAR', 'SONUÇ'])
    const g = m.find((b): b is Extract<DocxBlok, { tur: 'gorseller' }> => b.tur === 'gorseller')!
    expect(g.ogeler.map((o) => o.etiket)).toEqual(['Fotoğraf 1 — Genel — Olay yeri genel görünüm', `Fotoğraf 2 — ${kartBasligi}`, `Fotoğraf 3 — ${kartBasligi} — Fren izi`])
    const tum = m.map(metin).join('\n')
    expect(tum).toContain('tutanak.pdf (2 KB) | Genel | Kaza tespit tutanağı')
    expect(tum).toContain('Ek: Fotoğraf 2, 3')
    // satır kartın altbaşlığından sonra, ekler bölümünden önce
    const satir = m.findIndex((b) => metin(b) === 'Ek: Fotoğraf 2, 3')
    expect(m.findIndex((b) => b.tur === 'altbaslik' && metin(b).startsWith(kartBasligi))).toBeLessThan(satir)
    expect(satir).toBeLessThan(m.findIndex((b) => metin(b) === 'EKLER — FOTOĞRAFLAR'))
  })

  it('ekIdleri dosya ve kart eklerini toplar', () => {
    const { c } = ekli()
    expect([...ekIdleri(c)].sort()).toEqual(['g1', 'g2', 'k1', 'k2', 'p1', 'p2'])
  })
})

describe('DOCX: gömülü görsel', () => {
  const docxZip = async (gorseller?: Map<string, Uint8Array>) => {
    const { c } = ekli()
    const { all, summary } = hesapla(c)
    const doc = new Document({ sections: [{ children: buildDocxChildren(c, summary, all, settings, bos, gorseller) }] })
    return JSZip.loadAsync(await Packer.toBuffer(doc))
  }
  it('önceden getirilen görsel word/media altına gömülür ve belgede çizim olarak yer alır', async () => {
    const zip = await docxZip(new Map([['g1', PNG_1x1], ['k2', PNG_1x1]]))
    const medya = Object.keys(zip.files).filter((f) => f.startsWith('word/media/'))
    expect(medya.length).toBeGreaterThanOrEqual(1)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<w:drawing>/g) ?? []).length).toBe(2)
    expect(xml).toContain('Fotoğraf 1 — Genel — Olay yeri genel görünüm')
    expect(xml).toContain('EKLER — FOTOĞRAFLAR')
    // bulunamayan görsel (k1) için yer tutucu
    expect(xml).toContain('(görsel bu cihazda bulunamadı)')
  })
  it('görsel haritası yoksa çizim yok, metinler yine var', async () => {
    const zip = await docxZip()
    expect(Object.keys(zip.files).some((f) => f.startsWith('word/media/'))).toBe(false)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).not.toContain('<w:drawing>')
    expect(xml).toContain('Ek: Fotoğraf 2, 3')
  })
})

/* ---------------- /api/case-files ---------------- */
const memFiles = (): FilesKV & { raw: Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }> } => {
  const raw = new Map<string, { data: ArrayBuffer; metadata: EkMetaVeri }>()
  return {
    raw,
    getBinary: async (k) => raw.get(k) ?? null,
    setBinary: async (k, data, metadata) => { raw.set(k, { data: data.slice(0), metadata }) },
    delete: async (k) => { raw.delete(k) },
    list: async (p) => [...raw.keys()].filter((k) => k.startsWith(p)),
  }
}
const memKV = (): KV => { const m = new Map<string, unknown>(); return { get: async (k) => (m.has(k) ? JSON.parse(JSON.stringify(m.get(k))) : null), set: async (k, v) => { m.set(k, v) } } }
const S = { admin: 'yonetici-sir', user: 'kullanici-sir' }
const giris = async (kv: KV, username: string, password: string) => ((await (await handleLogin(new Request('http://x/api/auth-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) }), kv, S)).json()) as { token: string }).token

async function kur() {
  const users = memKV(), files = memFiles()
  const admin = await giris(users, 'admin', S.admin)
  await handleUsers(new Request('http://x/api/users', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${admin}` }, body: JSON.stringify({ username: 'ayse', password: 'gizli123' }) }), users, S)
  const ayse = await giris(users, 'ayse', 'gizli123')
  const bil = await giris(users, 'bilirkisi', S.user)
  const api = (method: string, q: string, token?: string, body?: BodyInit, type = 'image/jpeg') =>
    handleCaseFiles(new Request(`http://x/api/case-files${q}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'content-type': type } : {}) }, body }), files, S, users)
  return { files, ayse, bil, api }
}
const tumBaytlar = () => Uint8Array.from({ length: 512 }, (_, i) => i % 256)

describe('Ek sunucu deposu (_caseFilesCore)', () => {
  it('oturum zorunlu; sahte token reddedilir', async () => {
    const { api } = await kur()
    expect((await api('GET', '?caseId=k1&id=e1')).status).toBe(401)
    expect((await api('PUT', '?caseId=k1&id=e1', 'local.kullanici.1', tumBaytlar())).status).toBe(401)
  })

  it('ikili içerik birebir geri gelir; tür korunur; silinir', async () => {
    const { api, ayse, files } = await kur()
    const veri = tumBaytlar()
    const p = await api('PUT', '?caseId=k-1&id=e-1', ayse, veri, 'image/png')
    expect(p.status).toBe(200)
    expect(await p.json()).toMatchObject({ ok: true, size: 512 })
    expect([...files.raw.keys()]).toEqual(['u/ayse/f/k-1/e-1'])
    const g = await api('GET', '?caseId=k-1&id=e-1', ayse)
    expect(g.status).toBe(200)
    expect(g.headers.get('content-type')).toBe('image/png')
    expect(g.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await g.arrayBuffer())).toEqual(veri)
    expect((await api('DELETE', '?caseId=k-1&id=e-1', ayse)).status).toBe(200)
    expect((await api('GET', '?caseId=k-1&id=e-1', ayse)).status).toBe(404)
    expect((await api('DELETE', '?caseId=k-1&id=e-1', ayse)).status).toBe(200) // yoksa da ok
  })

  it('kullanıcılar birbirinin ekine erişemez', async () => {
    const { api, ayse, bil } = await kur()
    await api('PUT', '?caseId=k-1&id=e-1', ayse, tumBaytlar())
    expect((await api('GET', '?caseId=k-1&id=e-1', bil)).status).toBe(404)
    await api('DELETE', '?caseId=k-1&id=e-1', bil)
    expect((await api('GET', '?caseId=k-1&id=e-1', ayse)).status).toBe(200)
  })

  it('boyut sınırı, boş gövde ve geçersiz kimlik', async () => {
    const { api, ayse, files } = await kur()
    const r = await api('PUT', '?caseId=k-1&id=e-1', ayse, new Uint8Array(EK_DOSYA_SINIRI + 1))
    expect(r.status).toBe(413)
    expect(await r.json()).toMatchObject({ tooLarge: true })
    expect((await api('PUT', '?caseId=k-1&id=e-1', ayse, new Uint8Array(EK_DOSYA_SINIRI))).status).toBe(200)
    expect((await api('PUT', '?caseId=k-1&id=e-2', ayse, new Uint8Array(0))).status).toBe(400)
    expect((await api('GET', '?caseId=../x&id=e-1', ayse)).status).toBe(400)
    expect((await api('GET', '?caseId=k-1&id=../../index', ayse)).status).toBe(400)
    expect((await api('GET', '?id=e-1', ayse)).status).toBe(400)
    expect([...files.raw.keys()]).toEqual(['u/ayse/f/k-1/e-1'])
  })

  it('tehlikeli tür (HTML) sunulurken octet-stream + attachment', async () => {
    const { api, ayse } = await kur()
    await api('PUT', '?caseId=k-1&id=e-1', ayse, '<script>alert(1)</script>', 'text/html')
    const g = await api('GET', '?caseId=k-1&id=e-1', ayse)
    expect(g.headers.get('content-type')).toBe('application/octet-stream')
    expect(g.headers.get('content-disposition')).toBe('attachment')
  })

  it('dosyanın tüm ekleri toplu silinir (yalnız o dosya, yalnız o kullanıcı)', async () => {
    const { api, ayse, bil, files } = await kur()
    await api('PUT', '?caseId=k-1&id=e-1', ayse, tumBaytlar())
    await api('PUT', '?caseId=k-1&id=e-2', ayse, tumBaytlar())
    await api('PUT', '?caseId=k-10&id=e-3', ayse, tumBaytlar())
    await api('PUT', '?caseId=k-1&id=e-1', bil, tumBaytlar())
    const r = await api('DELETE', '?caseId=k-1', ayse)
    expect(await r.json()).toMatchObject({ ok: true, silinen: 2 })
    expect([...files.raw.keys()].sort()).toEqual(['u/ayse/f/k-10/e-3', 'u/bilirkisi/f/k-1/e-1'])
  })
})

describe('Yerel geliştirme ek deposu (dirFilesKV)', () => {
  it('ikili yaz / oku / listele / sil', async () => {
    const { mkdtemp, rm } = await import('node:fs/promises')
    const { tmpdir } = await import('node:os')
    const path = await import('node:path')
    const { dirFilesKV } = await import('../../scripts/devCaseFilesKV')
    const dir = await mkdtemp(path.join(tmpdir(), 'seres-ek-'))
    try {
      const kv = dirFilesKV(dir)
      const veri = tumBaytlar()
      await kv.setBinary('u/ayse/f/k-1/e-1', veri.buffer.slice(0), { type: 'image/jpeg', size: 512, updatedAt: 'x' })
      const r = await kv.getBinary('u/ayse/f/k-1/e-1')
      expect(new Uint8Array(r!.data)).toEqual(veri)
      expect(r!.metadata.type).toBe('image/jpeg')
      expect(await kv.list!('u/ayse/f/k-1/')).toEqual(['u/ayse/f/k-1/e-1'])
      await kv.delete('u/ayse/f/k-1/e-1')
      expect(await kv.getBinary('u/ayse/f/k-1/e-1')).toBeNull()
      expect(await kv.list!('u/ayse/f/yok/')).toEqual([])
      await expect(kv.setBinary('u/../x', new ArrayBuffer(1), { type: 'a/b', size: 1, updatedAt: 'x' })).rejects.toThrow()
    } finally { await rm(dir, { recursive: true, force: true }) }
  })
})
