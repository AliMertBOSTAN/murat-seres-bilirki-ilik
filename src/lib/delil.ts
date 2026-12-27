/**
 * Delil kodları: karta göre süzme, sistemde arama ve rapora özel kod.
 *
 * Kayıtta bir delil iki biçimde durur:
 *  - yalnız kod ("GRŞ-01", "D-001 / FOT-01"): kartın kendi listesinde ya da (eski şablonlu kartta) genel listede tanımlı
 *  - "KOD — açıklama": başka başlıktan eklenen ya da rapora özel yazılan. ST-02 kodları her kartta başka anlama geldiği
 *    ("D-001 / FOT-01") ve rapora özel kod sistemde olmadığı için açıklama kayıtla birlikte taşınır.
 * Rapora özel kod Ayarlar'a yazılmaz: yalnız bu dosyanın kart kayıtlarında yaşar, dosyanın öteki kartlarında önerilir.
 */
import { ALL_FACTORS, delilGrubu, delilKoduNormal, DELIL_GRUP_ADI, effectiveEvidenceCodes } from '@/content'
import { DELIL_ES_KART } from '@/content/delilBasliklari'
import { delilMaddeSayisi } from './kartListeleri'
import { DELIL_AYRAC, delilCoz, delilYaz } from './delilMetni'
import type { FactorDef, FactorEntry } from '@/engine/types'

export interface DelilOge { /** kayda yazılan değer */ deger: string; kod: string; ad: string; ek?: string }
export interface DelilGrup { baslik: string; ogeler: DelilOge[] }
type Ayar = Parameters<typeof effectiveEvidenceCodes>[0]

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')
const basliksiz = (t: string) => { const s = t.replace(/^\s*[\d.]+\s*/, ''); const k = kucuk(s); return k.charAt(0).toLocaleUpperCase('tr-TR') + k.slice(1) }

/** ST-02 kartının kendi delil maddeleri. Listenin sonundaki açıklama satırları (kodu ve kaynağı olmayan) madde değildir. */
export function st02Delilleri(def: FactorDef): DelilOge[] {
  const out: DelilOge[] = []
  const l = def.st02?.delilKodlama ?? []
  for (const d of l.slice(0, delilMaddeSayisi(l))) {
    if (d.kod || d.alan) out.push({ deger: d.kod || d.alan, kod: d.kod, ad: d.alan || d.kod, ek: d.kaynak })
  }
  return out
}
/** Başka karttan bakınca: açıklama kayıtla taşınır */
const tasinan = (o: DelilOge): DelilOge => { const ad = o.ek ? `${o.ad} (${o.ek})` : o.ad; return { ...o, deger: o.kod ? delilYaz(o.kod, ad) : delilYaz(ad, '') } }

/** Kartta doğrudan görünen delil kodları: kartın kendi listesi + bu başlığa bağlı genel kodlar */
export function kartDelilleri(def: FactorDef, settings: Ayar, kartlar: FactorDef[] = ALL_FACTORS): DelilOge[] {
  const es = DELIL_ES_KART[def.id] ? kartlar.find((f) => f.id === DELIL_ES_KART[def.id]) : undefined
  const genel = effectiveEvidenceCodes(settings).filter((c) => c.kartlar.includes(def.id))
  return [
    ...st02Delilleri(def),
    ...(es ? st02Delilleri(es).map(tasinan) : []),
    ...genel.map((c) => ({ deger: def.st02 ? delilYaz(c.kod, c.ad) : c.kod, kod: c.kod, ad: c.ad })),
  ]
}

/** Kayıttaki değer bu maddeyi mi gösteriyor? (eski kayıtta kod, alan adı ya da açıklamalı biçim olabilir) */
export const delilAyni = (v: string, o: DelilOge): boolean => v === o.deger || (!!o.kod && v === o.kod) || (!o.kod && v === o.ad)

/** Bu dosyada kullanılan açıklamalı / listede olmayan deliller (rapora özel olanlar dahil) */
export function dosyaDelilleri(entries: FactorEntry[]): string[] {
  return [...new Set(entries.flatMap((e) => [...(e.st02?.delilKodlari ?? []), ...delilKodlariOku(e.tespit?.delilKodu)]).filter((v) => v.includes(DELIL_AYRAC)))]
}

/** "+ Delil kodu ekle" araması (kartlar: yönetici düzenlemeleri uygulanmış etkenler): sistemdeki bütün kodlar başlık başlık (kartta zaten görünenler hariç) */
export function sistemDelilleri(def: FactorDef, settings: Ayar, entries: FactorEntry[] = [], kartlar: FactorDef[] = ALL_FACTORS): DelilGrup[] {
  const gorunen = kartDelilleri(def, settings, kartlar)
  const bilinen = new Set<string>(gorunen.map((o) => o.deger))
  const al = (xs: DelilOge[]) => xs.filter((o) => { if (bilinen.has(o.deger)) return false; bilinen.add(o.deger); return true })
  const genel = effectiveEvidenceCodes(settings)
  const oge = (c: (typeof genel)[number]): DelilOge => ({ deger: def.st02 ? delilYaz(c.kod, c.ad) : c.kod, kod: c.kod, ad: c.ad })
  const gruplar = new Map<string, DelilOge[]>()
  for (const c of genel.filter((x) => x.kaynak !== 'eklendi')) { const g = delilGrubu(c.kod); const b = DELIL_GRUP_ADI[g] ? `${DELIL_GRUP_ADI[g]} (${g})` : g; gruplar.set(b, [...(gruplar.get(b) ?? []), oge(c)]) }
  const sistem: DelilGrup[] = [
    { baslik: 'Yöneticinin eklediği kodlar', ogeler: al(genel.filter((x) => x.kaynak === 'eklendi').map(oge)) },
    ...[...gruplar].map(([baslik, xs]) => ({ baslik, ogeler: al(xs) })),
    ...kartlar.filter((f) => f.st02 && !f.legacy && !f.draft && f.id !== def.id).map((f) => ({ baslik: basliksiz(f.title), ogeler: al(st02Delilleri(f).map(tasinan)) })),
  ]
  const ozel = al(dosyaDelilleri(entries).map((v) => ({ deger: v, ...delilCoz(v) })))
  return [{ baslik: 'Bu rapora özel eklenenler', ogeler: ozel }, ...sistem].filter((g) => g.ogeler.length)
}

/** Türkçe karakter ve büyük/küçük harf duyarsız arama; her sözcük ayrı aranır ("gorus kesen" → "Görüşü kesen …") */
const anahtar = (s: string) => kucuk(s).replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
export function delilAra(gruplar: DelilGrup[], q: string): DelilGrup[] {
  const s = anahtar(q.trim()).split(/\s+/).filter(Boolean)
  if (!s.length) return gruplar
  return gruplar.map((g) => ({ ...g, ogeler: g.ogeler.filter((o) => { const m = anahtar(`${o.kod} ${o.ad} ${o.ek ?? ''} ${g.baslik}`); return s.every((w) => m.includes(w)) }) })).filter((g) => g.ogeler.length)
}

/** Eski şablonlu kart tek metin alanında saklar: "ÇEV-02, GRŞ-01" ya da (açıklamalı değer varsa) " | " ile ayrılmış */
export function delilKodlariOku(v: unknown): string[] {
  const t = String(v ?? '')
  const out: string[] = []
  for (const p of t.split(t.includes(DELIL_AYRAC) ? /\s*\|\s*/ : /\s*[,;]\s*/)) { const k = delilKoduNormal(p); if (k && !out.includes(k)) out.push(k) }
  return out
}
export const delilKodlariYaz = (l: string[]): string | null => (l.length ? l.join(l.some((x) => x.includes(DELIL_AYRAC)) ? ' | ' : ', ') : null)
