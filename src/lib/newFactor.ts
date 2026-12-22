/** Yönetici panelinden bilgi bankasına yeni etken / bölüm eklemek için yardımcılar. */
import type { FactorDef, FactorOption, St02Content, Source } from '@/engine/types'

export function slugTR(s: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u' }
  return s.toLocaleLowerCase('tr-TR').replace(/[çğıiöşü]/g, (c) => map[c] ?? c).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'etken'
}

/** Başlığın başındaki numara ("12.1 YOL BAKIMI" → "12.1."); kartta görünen numara olarak kullanılır. */
export function codeFromTitle(title: string): string {
  const m = /^\s*(\d+(?:\.\d+)*)\.?(?=\s|$)/.exec(title)
  return m ? `${m[1]}.` : ''
}

const rand = () => Math.random().toString(36).slice(2, 6)
export const newFactorId = (group: string, title: string) => `ozel.${group}.${slugTR(title)}-${rand()}`
export const newGroupId = (title: string) => `ozel-${slugTR(title)}-${rand()}`

/** Option tablolu metin alanı (VLOOKUP): seçilen değer → metin. */
const optionField = (): Source => ({ kind: 'option', keyFrom: { kind: 'cardSelect' }, table: [], exact: true })

/**
 * Boş etken. ST-02 bölümlerinde şablon olarak bölümün ilk kartının nedensellik dereceleri ve inceleme durumları alınır
 * (derece adları kural profilinin anahtarlarıdır); diğer bölümlerde v1 kartı: kart üstü seçim + seçeneğe özel metinler.
 */
export function blankFactor(opts: { group: string; title: string; perEntity: FactorDef['perEntity']; template?: FactorDef; st02?: boolean }): FactorDef {
  const t = opts.template
  const base: FactorDef = {
    id: newFactorId(opts.group, opts.title), group: opts.group, template: 'v1', displayCode: codeFromTitle(opts.title), title: opts.title, subTitle: 'Değer:', aranan: '',
    perEntity: opts.perEntity, sourceRef: { sheet: null, library: {} }, valueSource: { kind: 'cardSelect' }, degerDurum: null,
    statusProfile: t?.statusProfile && t.template !== 'st02' ? t.statusProfile : 'yol-cevre',
    // Bölümün kartlarında durumu derece belirliyorsa (sürücü, yolcu, yaya, araç ek) yeni kart da öyledir
    ekDosya: t?.template !== 'st02' && t?.ekDosya?.on === 'durum' ? { kind: 'rule', hideWhen: [], showWhen: ['ETKEN', 'İNCELENMELİ'], on: 'durum', kod: '', metin: '' } : { kind: 'rule', hideWhen: ['Aranmadı'], on: 'incelemeDurumu', kod: '', metin: '' },
    kazadaDurumu: { kind: 'none' }, textLevel: 'option',
    fields: { aciklama: optionField(), nedensellik: optionField(), sorun: { kind: 'text', text: '' } },
    options: [], extraBlocks: [], showInReport: true, draft: false,
  }
  if (!opts.st02) return base
  const src = t?.st02
  const st02: St02Content = {
    tanim: '', tanimEk: [], aranan: '', secenekler: [], nedensellikAdedi: { metin: '', maddeler: [] }, nedensellikTanimi: '', nedensellikBagi: '',
    dereceler: (src?.dereceler ?? []).map((d) => ({ ...d, row: 0 })), uygulamaBasligi: src?.uygulamaBasligi ?? 'Uygulama',
    siniflar: [], somutTespitler: [], incelemeDurumlari: (src?.incelemeDurumlari ?? []).map((d) => ({ ...d, row: 0 })), tedbirler: [],
    delilKodlama: [], ornekUygulama: [], sonuc: '', sorumlular: '', tespitYontemi: '', ekDosyaMetinleri: {}, headers: { ...(src?.headers ?? {}) }, tamlik: {},
  }
  return { ...base, template: 'st02', st02, subTitle: 'Durum sınıflandırması', statusProfile: t?.statusProfile ?? 'st02', textLevel: 'factor', fields: {},
    ekDosya: t?.ekDosya ? { ...t.ekDosya } : { kind: 'rule', on: 'durum', showWhen: ['ETKEN', 'İNCELENMELİ'], hideWhen: [], parts: [{ kind: 'title' }] } }
}

/** Mevcut bir etkeni (geçersiz kılmalarıyla birlikte) yeni etken olarak kopyalar. */
export function copyFactor(src: FactorDef, opts: { group: string; title: string; perEntity: FactorDef['perEntity'] }): FactorDef {
  const c = JSON.parse(JSON.stringify(src)) as FactorDef
  delete c.libraryRows; delete c.order; delete c.legacy; delete c.oncekiKural
  return { ...c, id: newFactorId(opts.group, opts.title), group: opts.group, title: opts.title, displayCode: codeFromTitle(opts.title), perEntity: opts.perEntity, showInReport: true, draft: false, sourceRef: { ...c.sourceRef, library: { ...c.sourceRef.library } } }
}

type TextKey = 'aciklama' | 'nedensellik' | 'sorun'
/**
 * Seçenek düzenlemesini motorun okuduğu VLOOKUP tablolarına da işler (fields.*.table). Böylece Ayarlar'da bir seçeneğin
 * adı ya da metni değiştiğinde kart ve rapor metni de değişir. Satırlar seçenek sırasıyla eşleştirilir; seçeneğe
 * karşılık gelmeyen eski tablo satırları (ör. başlık satırı) korunur.
 */
export function withOptionTables(def: FactorDef, prev: FactorOption[], next: FactorOption[]): Partial<FactorDef> {
  const fields = { ...def.fields }
  for (const k of ['aciklama', 'nedensellik', 'sorun'] as TextKey[]) {
    const f = fields[k] as { kind: string; table?: { key: string; text: string; row?: number }[] } | undefined
    if (!f || f.kind !== 'option') continue
    const norm = (s: string) => s.trim().toLocaleUpperCase('tr-TR')
    const table = [...(f.table ?? [])]
    next.forEach((o, i) => {
      const old = prev[i]
      const at = table.findIndex((r) => norm(r.key) === norm(old?.label ?? o.label))
      const text = o[k] ?? (at >= 0 ? table[at].text : '')
      if (at >= 0) table[at] = { ...table[at], key: o.label, text }
      else table.push({ key: o.label, text })
    })
    // Silinen seçeneklerin satırları kaldırılır.
    const removed = prev.slice(next.length).map((o) => norm(o.label))
    fields[k] = { ...f, table: table.filter((r) => !removed.includes(norm(r.key))) } as Source
  }
  return { options: next, fields }
}

/** Bir seçeneği ve VLOOKUP tablolarındaki satırını siler. */
export function withoutOption(def: FactorDef, i: number): Partial<FactorDef> {
  const label = def.options[i]?.label ?? ''
  const norm = (s: string) => s.trim().toLocaleUpperCase('tr-TR')
  const fields = { ...def.fields }
  for (const k of ['aciklama', 'nedensellik', 'sorun'] as TextKey[]) {
    const f = fields[k] as { kind: string; table?: { key: string; text: string }[] } | undefined
    if (f?.kind === 'option') fields[k] = { ...f, table: (f.table ?? []).filter((r) => norm(r.key) !== norm(label)) } as Source
  }
  return { options: def.options.filter((_, j) => j !== i), fields }
}
