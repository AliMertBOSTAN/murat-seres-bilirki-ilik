/**
 * Yönetici düzenlemeleri (contentOverrides / listOverrides) ile paket içeriğinin birleşmesi.
 *
 * Amaç: yeni bir kod/içerik sürümü (Excel'den yeniden üretilen paket) yayınlandığında yöneticinin webde yaptığı
 * düzenlemeler kaybolmasın, ama dokunmadığı alanlar paketin yeni hâlini alsın.
 *  - Düzenleme yalnız değişen alanları tutar (ST-02'de bölüm bölüm: st02.tanim, st02.siniflar …). Pakete eşit kalan alan
 *    düzenleme sayılmaz ve ayıklanır.
 *  - Her düzenlenen alan için düzenlemenin yapıldığı andaki paket değerinin özeti ("taban") saklanır. Paket o alanda
 *    sonradan değişirse çakışma olarak gösterilir; yöneticinin düzenlemesi geçerli kalır, karar yöneticinindir.
 *  - Kimliği pakette artık bulunmayan etkene/listeye ait düzenlemeler "sahipsiz" olarak listelenir (silinmez).
 */
import { FACTOR_BY_ID, LISTS } from '@/content'
import type { FactorDef } from './types'
import { NORMATIF, NORMATIF_ALANLARI, type NormatifOverride } from './normatif'
import { kusurListesi } from '@/lib/kusurMetinleri'

/** Düzenlemeyi paket tanımına uygular; st02 bölüm bölüm birleşir. */
export function applyOverride(def: FactorDef, ov?: Partial<FactorDef>): FactorDef {
  if (!ov) return def
  const out = { ...def, ...ov } as FactorDef
  if (ov.st02 && def.st02) out.st02 = { ...def.st02, ...ov.st02 }
  return out
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Pakete eşit alanları ayıklar (ST-02'de alt alanlar dahil). Boş kalırsa undefined. */
export function trimOverride(pkg: FactorDef | undefined, ov: Partial<FactorDef> | undefined): Partial<FactorDef> | undefined {
  if (!ov) return undefined
  if (!pkg) return ov
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(ov)) {
    if (k === 'st02' && v && pkg.st02) {
      const st: Record<string, unknown> = {}
      for (const [sk, sv] of Object.entries(v as Record<string, unknown>)) if (!same(sv, (pkg.st02 as unknown as Record<string, unknown>)[sk])) st[sk] = sv
      if (Object.keys(st).length) out.st02 = st
      continue
    }
    if (!same(v, (pkg as unknown as Record<string, unknown>)[k])) out[k] = v
  }
  return Object.keys(out).length ? (out as Partial<FactorDef>) : undefined
}

export function trimAll(contentOverrides: Record<string, Partial<FactorDef>>): Record<string, Partial<FactorDef>> {
  const out: Record<string, Partial<FactorDef>> = {}
  for (const [id, ov] of Object.entries(contentOverrides)) {
    const t = trimOverride(FACTOR_BY_ID.get(id), ov)
    if (t) out[id] = t
  }
  return out
}

/** Kısa ve kararlı özet (FNV-1a). */
export function hashOf(v: unknown): string {
  const s = JSON.stringify(v ?? null)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return (h >>> 0).toString(36)
}

/** Normatif liste düzenlemelerinden pakete eşit alanları ayıklar. */
export function trimNormatif(ov: Record<string, NormatifOverride>): Record<string, NormatifOverride> {
  const out: Record<string, NormatifOverride> = {}
  for (const [id, o] of Object.entries(ov)) {
    const pkg = NORMATIF.listeler.find((l) => l.id === id)
    if (!pkg) { out[id] = o; continue }
    const t: NormatifOverride = {}
    for (const k of NORMATIF_ALANLARI) if (o[k] !== undefined && !same(o[k], pkg[k] ?? (typeof o[k] === 'string' ? '' : undefined))) (t as Record<string, unknown>)[k] = o[k]
    if (Object.keys(t).length) out[id] = t
  }
  return out
}

type OvState = { contentOverrides: Record<string, Partial<FactorDef>>; listOverrides: Record<string, string[]>; normatifOverrides?: Record<string, NormatifOverride> }

/** Düzenleme anahtarları: c:<etken>:<alan>, c:<etken>:st02.<bölüm>, l:<liste>, n:<normatif liste>:<alan>. */
export function overrideKeys(s: OvState): string[] {
  const keys: string[] = []
  for (const [id, ov] of Object.entries(s.contentOverrides)) {
    for (const [k, v] of Object.entries(ov)) {
      if (k === 'st02' && v) for (const sk of Object.keys(v as object)) keys.push(`c:${id}:st02.${sk}`)
      else keys.push(`c:${id}:${k}`)
    }
  }
  for (const id of Object.keys(s.listOverrides)) keys.push(`l:${id}`)
  for (const [id, o] of Object.entries(s.normatifOverrides ?? {})) for (const k of Object.keys(o)) keys.push(`n:${id}:${k}`)
  return keys
}

/** Anahtarın paketteki güncel değeri; paket o etkeni/listeyi artık içermiyorsa undefined. */
export function packageValueOf(key: string): { exists: boolean; value: unknown } {
  if (key.startsWith('l:')) { const kusur = kusurListesi(key.slice(2)); if (kusur) return { exists: true, value: kusur.varsayilan }; const l = LISTS[key.slice(2)]; return l ? { exists: true, value: l.items.map(String) } : { exists: false, value: undefined } }
  if (key.startsWith('n:')) {
    const [, id, field] = key.split(':')
    const l = NORMATIF.listeler.find((x) => x.id === id)
    return l ? { exists: true, value: (l as unknown as Record<string, unknown>)[field] } : { exists: false, value: undefined }
  }
  const m = /^c:(.+?):(st02\.)?([^:.]+)$/.exec(key)
  if (!m) return { exists: false, value: undefined }
  const def = FACTOR_BY_ID.get(m[1])
  if (!def) return { exists: false, value: undefined }
  const src = (m[2] ? def.st02 : def) as unknown as Record<string, unknown> | undefined
  return { exists: true, value: src?.[m[3]] }
}

/** Yeni/değişen düzenlemelere taban yazar, kaldırılanların tabanını siler (mevcut tabanlar korunur). */
export function stampBases(s: OvState & { overrideBase?: Record<string, string> }): Record<string, string> {
  const prev = s.overrideBase ?? {}
  const next: Record<string, string> = {}
  for (const k of overrideKeys(s)) {
    if (prev[k]) { next[k] = prev[k]; continue }
    const p = packageValueOf(k)
    if (p.exists) next[k] = hashOf(p.value)
  }
  return next
}

export interface OverrideConflict { key: string; etken: string; alan: string; kind: 'paket-degisti' | 'sahipsiz' }

const NORMATIF_ALAN_ADI: Record<string, string> = { ad: 'Liste adı', baslik: 'Rapor üst başlığı', dayanak: 'Dayanak', not: 'Not', gruplar: 'Grup başlıkları', maddeler: 'Maddeler' }
const kusurAdi = (id: string) => { const l = kusurListesi(id); return l ? `${l.bolum} › ${l.ad}` : id }

const KEY_LABEL: Record<string, string> = {
  title: 'Başlık', subTitle: 'Alt başlık', displayCode: 'Görünen numara', aranan: 'Aranan', options: 'Seçenekler', fields: 'Metinler', group: 'Bölüm', order: 'Sıra',
  'st02.tanim': '1. Tanım', 'st02.tanimEk': '1. Tanım (ek)', 'st02.nedensellikAdedi': '2. Kaç nedenselliği var', 'st02.nedensellikTanimi': '3. Nedensellik tanımı',
  'st02.dereceler': '4. Nedensellik derecesi', 'st02.siniflar': '5. Durum sınıflandırması', 'st02.somutTespitler': '6. Somut tespitler', 'st02.incelemeDurumlari': '7. İnceleme durumu',
  'st02.tedbirler': '8. Tedbirler', 'st02.delilKodlama': '9. Delil kodlaması', kartListeleri: '6-8. Tespit, inceleme ve tedbir listeleri', 'st02.sonuc': 'Sonuç', 'st02.sorumlular': 'Sorumlular', 'st02.tespitYontemi': 'Tespit yöntemi',
}

/** Paket güncellendiği için yeniden bakılması gereken düzenlemeler ve sahipsiz düzenlemeler. */
export function findConflicts(s: OvState & { overrideBase?: Record<string, string>; customFactors?: FactorDef[] }): OverrideConflict[] {
  const custom = new Set((s.customFactors ?? []).map((f) => f.id))
  const base = s.overrideBase ?? {}
  const out: OverrideConflict[] = []
  const seenOrphan = new Set<string>()
  for (const k of overrideKeys(s)) {
    const isList = k.startsWith('l:'), isNorm = k.startsWith('n:')
    const id = isList ? k.slice(2) : k.split(':')[1]
    if (!isList && !isNorm && custom.has(id)) continue
    const p = packageValueOf(k)
    const etken = isList ? `Liste: ${kusurAdi(id)}` : isNorm ? `Normatif: ${NORMATIF.listeler.find((l) => l.id === id)?.ad ?? id}` : (FACTOR_BY_ID.get(id)?.title ?? id)
    const alan = isList ? 'öğeler' : isNorm ? (NORMATIF_ALAN_ADI[k.split(':')[2]] ?? 'Maddeler') : (KEY_LABEL[k.split(':').slice(2).join(':')] ?? k.split(':').slice(2).join(':'))
    if (!p.exists) {
      const ok = isList ? k : isNorm ? `n:${id}` : `c:${id}`
      if (!seenOrphan.has(ok)) { seenOrphan.add(ok); out.push({ key: ok, etken, alan: isList ? 'öğeler' : 'tüm düzenlemeler', kind: 'sahipsiz' }) }
      continue
    }
    if (base[k] && base[k] !== hashOf(p.value)) out.push({ key: k, etken, alan, kind: 'paket-degisti' })
  }
  return out
}
