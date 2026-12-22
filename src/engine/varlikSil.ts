/**
 * Araç / sürücü / yaya / yolcu silme. Kayıtlar sıra numarasıyla bağlıdır; biri silinince sonrakilerin kartları, mütalaaları, analiz
 * girdileri ve rapor düzeltmeleri de yeni sıraya taşınır, silinenin verileri kalkar.
 */
import type { CaseData, EntityKind } from '@/model/case'
import { nedenAnahtarlariniKaydir } from './aranma'
import { eslesmeyiSabitle, SECILMEDI, SURUCU_ALANI } from './aracSurucu'
import { varlikSilindi } from './etkili'

const TUR: Record<EntityKind, 'arac' | 'surucu' | 'yaya' | 'yolcu'> = { araclar: 'arac', suruculer: 'surucu', yayalar: 'yaya', yolcular: 'yolcu' }
type Nesne = Record<string, unknown>

/** perEntity: kart kimliği → bağlı olduğu varlık türü. Verilen dosya (immer taslağı ya da kopya) yerinde değişir. */
export function varlikSil(c: CaseData, kind: EntityKind, index: number, perEntity: (factorId: string) => string | null | undefined): void {
  if (index < 0 || index >= c[kind].length) return
  const tur = TUR[kind]
  /** Yeni sıra; silinen kayıtsa null */
  const kay = (i: number): number | null => (i === index ? null : i > index ? i - 1 : i)
  const bagli = (id: string) => perEntity(id) === tur

  if (kind === 'araclar' || kind === 'suruculer') eslesmeyiSabitle(c as unknown as { araclar: Nesne[]; suruculer: Nesne[] })
  c[kind].splice(index, 1)
  if (kind === 'suruculer') for (const a of c.araclar as Nesne[]) {
    const n = Number(a[SURUCU_ALANI] || NaN)
    if (Number.isInteger(n)) { const y = kay(n - 1); a[SURUCU_ALANI] = y === null ? SECILMEDI : y + 1 }
  }

  if (c.etkili?.length) c.etkili = varlikSilindi(c.etkili, kind, index)
  if (c.aranmadi?.length) c.aranmadi = varlikSilindi(c.aranmadi, kind, index)
  if (c.aranmadiNeden) c.aranmadiNeden = nedenAnahtarlariniKaydir(c.aranmadiNeden, kind, index)

  c.factorEntries = c.factorEntries.flatMap((e) => {
    if (!bagli(e.factorId)) return [e]
    const y = kay(e.entityIndex ?? 0)
    return y === null ? [] : [{ ...e, entityIndex: y }]
  })

  /** "<kart>#<sıra>" → yeni anahtar; silinen kartta null */
  const kartAnahtari = (key: string): string | null => {
    const m = /^(.+)#(\d+)$/.exec(key)
    if (!m || !bagli(m[1])) return key
    const y = kay(Number(m[2]))
    return y === null ? null : `${m[1]}#${y}`
  }
  /** Önizleme yeri: kart|…, muteala|…, satir|arac-<no>|…, bolum|normatif-<grup>-<sıra> */
  const yer = (s: string): string | null => {
    const [t, a, ...kalan] = s.split('|')
    const yeni = (x: string | null) => (x === null ? null : [t, x, ...kalan].join('|'))
    if (t === 'kart' || t === 'muteala') return yeni(kartAnahtari(a))
    const satir = t === 'satir' && kind === 'araclar' ? /^arac-(\d+)$/.exec(a) : null
    if (satir) { const y = kay(Number(satir[1]) - 1); return yeni(y === null ? null : `arac-${y + 1}`) }
    const norm = t === 'bolum' ? /^normatif-(\w+)-(\d+)$/.exec(a) : null
    if (norm && norm[1] === tur) { const y = kay(Number(norm[2])); return yeni(y === null ? null : `normatif-${tur}-${y}`) }
    return s
  }
  const anahtarlar = <T,>(o: Record<string, T>, f: (k: string) => string | null): Record<string, T> =>
    Object.fromEntries(Object.entries(o).flatMap(([k, v]) => { const y = f(k); return y === null ? [] : [[y, v] as [string, T]] }))
  const r = c.rapor
  if (r) {
    if (r.haricKartlar?.length) r.haricKartlar = r.haricKartlar.flatMap((k) => kartAnahtari(k) ?? [])
    if (r.duzeltmeler) r.duzeltmeler = anahtarlar(r.duzeltmeler, yer)
    if (r.bicimler) r.bicimler = anahtarlar(r.bicimler, yer)
    if (r.ekYazilar?.length) r.ekYazilar = r.ekYazilar.flatMap((x) => { const y = yer(x.yer); return y === null ? [] : [{ ...x, yer: y }] })
  }

  const m = c.modules as Record<string, Nesne | undefined>
  const kacinma = m['kacinma-mutalaa'], sor = m.sorumluluk, iz = m['iz-analizi']
  // Kaçınma senaryoları: suruculer / yayalar / yolcular dizileri aynı sırayla tutulur
  if (kacinma && Array.isArray(kacinma[kind])) m['kacinma-mutalaa'] = { ...kacinma, [kind]: (kacinma[kind] as unknown[]).filter((_, i) => i !== index) }
  if (sor && (tur === 'surucu' || tur === 'yaya')) {
    const taraf = (k: string) => { const x = new RegExp(`^${tur}-(\\d+)$`).exec(k); if (!x) return k; const y = kay(Number(x[1])); return y === null ? null : `${tur}-${y}` }
    m.sorumluluk = { ...sor, ...(sor.taraflar ? { taraflar: anahtarlar(sor.taraflar as Nesne, taraf) } : {}), ...(Array.isArray(sor.cikarilanlar) ? { cikarilanlar: (sor.cikarilanlar as string[]).flatMap((k) => taraf(k) ?? []) } : {}) }
  }
  if (Array.isArray(iz?.izler) && (tur === 'arac' || tur === 'yaya')) m['iz-analizi'] = { ...iz, izler: (iz.izler as Nesne[]).map((z) => {
    if (z.sahipTur !== tur || !z.sahipNo) return z
    const y = kay(Number(z.sahipNo) - 1)
    if (y !== null) return { ...z, sahipNo: y + 1 }
    // Ölçülen iz silinmez; sahibi belirsiz olur
    const { sahipNo: _no, ...kalan } = z
    return { ...kalan, sahipTur: 'belirsiz' }
  }) }
}
