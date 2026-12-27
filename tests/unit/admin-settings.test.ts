import { describe, expect, it } from 'vitest'
import { ALL_FACTORS, listItems } from '@/content'
import { DEFAULT_SETTINGS, type Settings } from '@/store/settingsStore'
import { effectiveFactors, effectiveGroups, evaluateAll } from '@/engine/selectors'
import { diffSettings } from '@/lib/settingsDiff'
import { blankFactor, withOptionTables, withoutOption } from '@/lib/newFactor'
import { handleSettingsGet, handleSettingsPut, type KV } from '../../netlify/functions/_settingsCore'
import { issueToken } from '../../netlify/functions/_auth'
import { newCase } from '@/model/case'

const S = (p: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...p })

describe('bilgi bankası: etken ekleme / kaldırma', () => {
  it('kaldırılan paket etkeni görünmez, yeni etken kendi bölümünde görünür', () => {
    const victim = ALL_FACTORS.find((f) => f.group === 'yol-elemanlari')!
    const yeni = blankFactor({ group: 'yol-elemanlari', title: '3.99 DENEME', perEntity: null, template: victim, st02: true })
    const ids = effectiveFactors(S({ removedFactors: [victim.id], customFactors: [yeni] })).map((f) => f.id)
    expect(ids).not.toContain(victim.id)
    expect(ids).toContain(yeni.id)
  })

  it('yönetici bölümü grup listesine eklenir ve içindeki boş v1 kartı değerlendirilir', () => {
    const g = { id: 'ozel-altyapi', title: '12. Altyapı', perEntity: null }
    const f = blankFactor({ group: g.id, title: '12.1 BAKIM', perEntity: null })
    const next = withOptionTables(f, [], [{ label: 'Bakımsız', aciklama: 'Yol bakımsız.' }])
    const settings = S({ customGroups: [g], customFactors: [{ ...f, ...next }] })
    expect(effectiveGroups(settings).at(-1)).toMatchObject({ group: g.id, custom: true })
    const c = newCase('t', 'paket')
    c.factorEntries.push({ factorId: f.id, selectedValue: 'Bakımsız', incelemeDurumu: 'Yetersiz' })
    const card = evaluateAll(c, settings).get(`${f.id}#0`)!
    expect(card.result.aciklama).toBe('Yol bakımsız.')
    expect(card.result.durumDefined).toBe(true)
    expect(card.result.durum).toBe('İNCELENMELİ') // yol-cevre profili: Yetersiz → İNCELENMELİ
  })

  it('seçenek adı/metni değişince VLOOKUP tablosu da güncellenir; silinen seçeneğin satırı kalkar', () => {
    const def = ALL_FACTORS.find((f) => (f.fields.aciklama as { kind?: string } | undefined)?.kind === 'option' && f.options.length > 2)!
    const op = def.options.map((o, i) => (i === 1 ? { ...o, label: 'YENİ AD', aciklama: 'yeni metin' } : o))
    const p = withOptionTables(def, def.options, op)
    const table = (p.fields!.aciklama as { table: { key: string; text: string }[] }).table
    expect(table.find((r) => r.key === 'YENİ AD')?.text).toBe('yeni metin')
    expect(table.some((r) => r.key.trim() === def.options[1].label.trim())).toBe(false)
    const d = withoutOption({ ...def, ...p } as typeof def, 1)
    expect((d.fields!.aciklama as { table: { key: string }[] }).table.some((r) => r.key === 'YENİ AD')).toBe(false)
  })
})

describe('listeler', () => {
  it('yönetici listesi paket listesinin yerine geçer; boş satırlar atılır', () => {
    expect(listItems('mahkeme', { mahkeme: ['A Mahkemesi', '', '  B Mahkemesi  '] })).toEqual(['A Mahkemesi', 'B Mahkemesi'])
    expect(listItems('mahkeme', {}).length).toBeGreaterThan(0)
  })
})

describe('yayın farkı', () => {
  it('değişiklikleri okunur maddelere çevirir, notları saymaz', () => {
    const id = ALL_FACTORS[0].id
    const next = S({ contentOverrides: { [id]: { title: 'X' } }, listOverrides: { mahkeme: ['A'] }, removedFactors: [ALL_FACTORS[1].id], changeNotes: { a: 'b' } })
    const keys = diffSettings(DEFAULT_SETTINGS, next).map((c) => c.key)
    expect(keys).toEqual(expect.arrayContaining([`contentOverrides.${id}`, 'listOverrides.mahkeme', `removedFactors.${ALL_FACTORS[1].id}`]))
    expect(keys).not.toContain('changeNotes')
    expect(diffSettings(next, next)).toEqual([])
  })
})

describe('merkezi depo (yayın)', () => {
  const memKV = (): KV => { const m = new Map<string, unknown>(); return { get: async (k) => m.get(k) ?? null, set: async (k, v) => { m.set(k, v) } } }
  const put = async (kv: KV, token: string, body: unknown) => handleSettingsPut(new Request('http://x/api/settings-put', { method: 'PUT', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) }), kv, 'gizli')

  it('yetkisiz ve bilirkişi token\'ı reddedilir; yönetici yayınlar; eski taban 409 verir', async () => {
    const kv = memKV()
    expect((await put(kv, 'yok', { settings: { lastHash: 'a' } })).status).toBe(401)
    const user = await issueToken('gizli', 60_000, { role: 'kullanici', username: 'bilirkisi' })
    expect((await put(kv, user, { settings: { lastHash: 'a' } })).status).toBe(403)
    const admin = await issueToken('gizli', 60_000, { role: 'admin', username: 'admin' })
    expect((await put(kv, admin, { settings: { version: '1', lastHash: 'a' }, baseHash: 'paket' })).status).toBe(200)
    const got = await (await handleSettingsGet(kv)).json() as { settings: { lastHash: string }; publishedBy: string }
    expect(got.settings.lastHash).toBe('a')
    expect(got.publishedBy).toBe('admin')
    // Başka bir yönetici eski sürüme (paket) dayanarak yayınlamaya çalışırsa çakışma
    expect((await put(kv, admin, { settings: { lastHash: 'b' }, baseHash: 'paket' })).status).toBe(409)
    expect((await put(kv, admin, { settings: { lastHash: 'b' }, baseHash: 'a' })).status).toBe(200)
  })
})

describe('yeni kod/içerik sürümünde yönetici düzenlemeleri korunur', async () => {
  const { applyOverride, trimOverride, findConflicts, stampBases, hashOf } = await import('@/engine/overrides')
  const { mergeSettings } = await import('@/store/settingsStore')
  const def = ALL_FACTORS.find((f) => f.id === 'yol-elemanlari.gun-durumu')!

  it('yalnız değiştirilen ST-02 bölümü saklanır; diğer bölümler paketten gelir', () => {
    const eskiTamKopya = { st02: { ...def.st02!, tanim: 'Yöneticinin tanımı' } }
    const t = trimOverride(def, eskiTamKopya)!
    expect(Object.keys(t.st02!)).toEqual(['tanim'])
    // Paket sınıf listesini güncellemiş olsun → yönetici tanımı kalır, sınıflar yeni paketten
    const yeniPaket = { ...def, st02: { ...def.st02!, siniflar: [{ kod: 'YENİ', ad: 'Yeni sınıf', aciklama: '', grup: '', row: 0 }] } }
    const eff = applyOverride(yeniPaket, t)
    expect(eff.st02!.tanim).toBe('Yöneticinin tanımı')
    expect(eff.st02!.siniflar[0].kod).toBe('YENİ')
  })

  it('yüklenen eski ayarda tam ST-02 kopyası ayıklanır, taban yazılır', () => {
    const s = mergeSettings({ contentOverrides: { [def.id]: { st02: { ...def.st02!, sonuc: 'Düzenlenmiş sonuç' } } } })
    expect(Object.keys(s.contentOverrides[def.id].st02!)).toEqual(['sonuc'])
    expect(s.overrideBase[`c:${def.id}:st02.sonuc`]).toBe(hashOf(def.st02!.sonuc))
  })

  it('paket düzenlenen alanı sonradan değiştirirse çakışma; etken pakette yoksa sahipsiz', () => {
    const s = { contentOverrides: { [def.id]: { title: 'X' }, 'yok.olan-etken': { title: 'Y' } } as Record<string, Partial<typeof def>>, listOverrides: {}, overrideBase: { [`c:${def.id}:title`]: 'eski-paket-ozeti' } }
    const c = findConflicts(s)
    expect(c.find((x) => x.kind === 'paket-degisti')?.key).toBe(`c:${def.id}:title`)
    expect(c.find((x) => x.kind === 'sahipsiz')?.key).toBe('c:yok.olan-etken')
    // "Düzenlememi koru" → taban güncel paket özetine çekilince çakışma kalkar
    const kept = { ...s, overrideBase: stampBases({ ...s, overrideBase: {} }) }
    expect(findConflicts(kept).filter((x) => x.kind === 'paket-degisti')).toEqual([])
  })
})

describe('Yeni modül geçişi (knownModules)', () => {
  it('eski kayıtlı ayarlarda Görüş–Fren–Hız açılır; kapatılmış eski modül kapalı kalır; sonradan kapatılan yeni modül kapalı kalır', async () => {
    const { mergeSettings } = await import('@/store/settingsStore')
    const eski = mergeSettings({ enabledModules: ['kacinma-mutalaa'] } as never)
    expect(eski.enabledModules).toEqual(['kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk', 'istatistik-risk', 'iz-analizi', 'kavsak', 'ayna', 'emniyet-kemeri', 'surucu-fizyo', 'arac-hasar', 'kurumlar', 'kuruluslar'])
    const kapali = mergeSettings({ enabledModules: ['kacinma-mutalaa'], knownModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk', 'istatistik-risk'] } as never)
    // İz Analizi, Kavşak Analizi ve Ayna bu kayıtlı ayardan sonra eklendi (knownModules'ta yok) → açılır; kapatılmış olanlar kapalı kalır
    expect(kapali.enabledModules).toEqual(['kacinma-mutalaa', 'iz-analizi', 'kavsak', 'ayna', 'emniyet-kemeri', 'surucu-fizyo', 'arac-hasar', 'kurumlar', 'kuruluslar'])
    expect(mergeSettings({ enabledModules: ['kacinma-mutalaa'], knownModules: ['gunes-etkenligi', 'kacinma-mutalaa', 'gorus-fren-hiz', 'sorumluluk', 'istatistik-risk', 'iz-analizi', 'kavsak', 'ayna', 'emniyet-kemeri', 'surucu-fizyo', 'arac-hasar', 'kurumlar', 'kuruluslar'] } as never).enabledModules).toEqual(['kacinma-mutalaa'])
    expect(mergeSettings({ gfh: { mu: 0.7 } } as never).gfh).toMatchObject({ mu: 0.7, tepkiSuresi: 1.5, kontrolGorus: 50 })
  })
})
