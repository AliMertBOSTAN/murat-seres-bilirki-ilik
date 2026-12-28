/**
 * İki ayar durumu arasındaki farkı okunur maddelere çevirir (yayın öncesi "neler değişti?" ve sürüm geçmişi).
 * Anahtarlar kararlıdır (ör. `contentOverrides.yol-cevre.gun-durumu`); yöneticinin notları `changeNotes[anahtar]`da tutulur.
 */
import { FACTOR_BY_ID, GROUP_TITLES, ISTATISTIK_METINLERI } from '@/content'
import { baslikKimligi, istatistikBloklari } from '@/lib/istatistikMetinleri'
import { kusurListesi } from '@/lib/kusurMetinleri'
import type { Settings } from '@/store/settingsStore'

export interface ChangeItem { key: string; label: string; kind: 'eklendi' | 'değişti' | 'kaldırıldı' }

const SKIP = new Set(['history', 'lastHash', 'version', 'changeNotes', 'overrideBase'])
const SECTION: Record<string, string> = {
  engine: 'Genel › Motor', summaryScope: 'Genel › Sonuç özeti kapsamı', showDrafts: 'Genel › Taslakları göster', showLegacy: 'Genel › v1 kartları', showExcelRefs: 'Genel › Excel izleri',
  entityLimit: 'Genel › Varlık üst sınırı', enabledModules: 'Modüller', reportAranmadi: 'Genel › Aranmadı kartları', reportShowDrafts: 'Genel › Taslak kartlar raporda', numberingScheme: 'Numaralandırma', iletisim: 'Genel › İletişim (giriş ekranı)', adres: 'Genel › Kaza yeri adresi ve konum',
  duzeltmeler: 'Tutarsızlık düzeltmeleri', gunes: 'Katsayılar › Güneş modülü', gfh: 'Katsayılar › Görüş – Fren izi – Hız modülü', sorumluluk: 'Katsayılar › Kusur Oranları ve Mütalaa', istatistikRisk: 'Katsayılar › İstatistik ve Risk', iz: 'Katsayılar › İz Analizi', kavsak: 'Katsayılar › Kavşak Analizi', kacinmaEslesme: 'Katsayılar › Kazadan Kaçınma normatif eşlemesi', ayna: 'Katsayılar › Ayna Görüş Analizi', knownModules: 'Modüller (görülen)', contentOverrides: 'Etken', listOverrides: 'Liste', textOverrides: 'Hukuki metin', reportMetaOverrides: 'Rapor meta',
  hasar: 'Katsayılar › Araç Hasar Şeması', kurumTespit: 'Katsayılar › Kurumlar ve Kuruluşlar tespiti', vatandasSorgu: 'Genel › Vatandaş sorgu sayfası', elleEklenenler: 'Listeler › Elle eklenen tespit ve tedbirleri kim görür',
  evidenceOverrides: 'Delil kodu', profileOverrides: 'Kural profili', customFactors: 'Yeni etken', removedFactors: 'Kaldırılan etken', customGroups: 'Yeni bölüm', normatifOverrides: 'Normatif kurallar',
}

const BLOKLAR = istatistikBloklari(ISTATISTIK_METINLERI)
/** İstatistik metin bloğunun başlığı (textOverrides) ya da seçenek listesi (listOverrides) ise okunur adı */
const blokEtiketi = (k: string, sub: string): string | null => {
  const kusur = k === 'listOverrides' ? kusurListesi(sub) : undefined
  if (kusur) return `${kusur.bolum} › ${kusur.ad}`
  const b = k === 'textOverrides' ? BLOKLAR.find((x) => x.id === baslikKimligi(sub)) : k === 'listOverrides' ? BLOKLAR.find((x) => x.liste === sub) : undefined
  return b ? `İstatistik › Metin bloğu ${k === 'textOverrides' ? 'başlığı' : 'seçenekleri'}: ${b.title}` : null
}

const eq = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export function diffSettings(base: Settings, next: Settings): ChangeItem[] {
  const out: ChangeItem[] = []
  const factorTitle = (id: string) => next.customFactors.find((f) => f.id === id)?.title ?? base.customFactors.find((f) => f.id === id)?.title ?? FACTOR_BY_ID.get(id)?.title ?? id
  const kindOf = (a: unknown, b: unknown): ChangeItem['kind'] => (a === undefined ? 'eklendi' : b === undefined ? 'kaldırıldı' : 'değişti')
  const keys = new Set([...Object.keys(base), ...Object.keys(next)])
  for (const k of keys) {
    if (SKIP.has(k)) continue
    const a = (base as unknown as Record<string, unknown>)[k], b = (next as unknown as Record<string, unknown>)[k]
    if (eq(a, b)) continue
    const sec = SECTION[k] ?? k
    if (k === 'customFactors' || k === 'customGroups') {
      const am = new Map(((a ?? []) as { id: string }[]).map((x) => [x.id, x])), bm = new Map(((b ?? []) as { id: string }[]).map((x) => [x.id, x]))
      for (const id of new Set([...am.keys(), ...bm.keys()])) {
        if (eq(am.get(id), bm.get(id))) continue
        const t = k === 'customFactors' ? factorTitle(id) : ((bm.get(id) ?? am.get(id)) as { title?: string }).title ?? id
        out.push({ key: `${k}.${id}`, label: `${sec}: ${t}`, kind: kindOf(am.get(id), bm.get(id)) })
      }
      continue
    }
    if (k === 'removedFactors' || k === 'enabledModules') {
      const as = new Set((a ?? []) as string[]), bs = new Set((b ?? []) as string[])
      for (const id of bs) if (!as.has(id)) out.push({ key: `${k}.${id}`, label: k === 'removedFactors' ? `Etken kaldırıldı: ${factorTitle(id)}` : `Modül açıldı: ${id}`, kind: k === 'removedFactors' ? 'kaldırıldı' : 'eklendi' })
      for (const id of as) if (!bs.has(id)) out.push({ key: `${k}.${id}`, label: k === 'removedFactors' ? `Etken geri getirildi: ${factorTitle(id)}` : `Modül kapatıldı: ${id}`, kind: k === 'removedFactors' ? 'eklendi' : 'kaldırıldı' })
      continue
    }
    if (k === 'evidenceOverrides') {
      const ae = (a ?? {}) as Settings['evidenceOverrides'], be = (b ?? {}) as Settings['evidenceOverrides']
      const addA = new Map((ae.added ?? []).map((x) => [x.kod, x])), addB = new Map((be.added ?? []).map((x) => [x.kod, x]))
      for (const kod of new Set([...addA.keys(), ...addB.keys()])) if (!eq(addA.get(kod), addB.get(kod))) out.push({ key: `${k}.added.${kod}`, label: `${sec}: ${kod}`, kind: kindOf(addA.get(kod), addB.get(kod)) })
      for (const kod of new Set([...Object.keys(ae.edited ?? {}), ...Object.keys(be.edited ?? {})])) if (!eq(ae.edited?.[kod], be.edited?.[kod])) out.push({ key: `${k}.edited.${kod}`, label: `${sec}: ${kod} (düzenleme)`, kind: 'değişti' })
      const ra = new Set(ae.removed ?? []), rb = new Set(be.removed ?? [])
      for (const kod of rb) if (!ra.has(kod)) out.push({ key: `${k}.removed.${kod}`, label: `${sec} gizlendi: ${kod}`, kind: 'kaldırıldı' })
      for (const kod of ra) if (!rb.has(kod)) out.push({ key: `${k}.removed.${kod}`, label: `${sec} geri getirildi: ${kod}`, kind: 'eklendi' })
      continue
    }
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      const ao = a as Record<string, unknown>, bo = b as Record<string, unknown>
      for (const sub of new Set([...Object.keys(ao), ...Object.keys(bo)])) {
        if (eq(ao[sub], bo[sub])) continue
        const name = k === 'contentOverrides' ? factorTitle(sub) : k === 'profileOverrides' ? sub : k === 'hasar' ? (sub === 'pay' ? 'parça payları' : 'hasar ağırlıkları') : k === 'vatandasSorgu' ? (sub === 'acik' ? 'açık / kapalı' : 'aydınlatma metni'): k === 'kurumTespit' ? ({ kurum: 'kurum kalemleri', kurulus: 'kuruluş kalemleri', esik: 'proje eşikleri' }[sub] ?? sub) : (GROUP_TITLES[sub] ?? sub)
        out.push({ key: `${k}.${sub}`, label: blokEtiketi(k, sub) ?? `${sec}: ${name}`, kind: k.endsWith('Overrides') ? 'değişti' : kindOf(ao[sub], bo[sub]) })
      }
      continue
    }
    out.push({ key: k, label: sec, kind: 'değişti' })
  }
  // Paket güncellemesi kararları: düzenlemenin kendisi değişmeden tabanı yenilendiyse ("benimkini koru")
  const ba = base.overrideBase ?? {}, bb = next.overrideBase ?? {}
  const changedKeys = new Set(out.map((o) => o.key))
  for (const k of Object.keys(bb)) {
    if (ba[k] && ba[k] !== bb[k]) {
      const id = k.startsWith('l:') ? k.slice(2) : k.split(':')[1]
      const owner = k.startsWith('l:') ? `listOverrides.${id}` : `contentOverrides.${id}`
      if (!changedKeys.has(owner)) out.push({ key: `overrideBase.${k}`, label: `Paket güncellemesine rağmen düzenleme korundu: ${k.startsWith('l:') ? `liste ${id}` : factorTitle(id)} › ${k.split(':').slice(2).join(':') || 'öğeler'}`, kind: 'değişti' })
    }
  }
  return out
}
