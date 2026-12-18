/**
 * Veri Girişi'nde girilebilen tüm alan yolları (modül girdi denetimi için): ana alanlar, varlık alanları ve modül
 * veri girişi blokları (veri şablonundaki alanlarla aynı liste). Bir yolun üst yolları da sayılır
 * (ör. "yolCevre.kavsak.kollar" varsa "yolCevre.kavsak" girdisi sahiplidir). Diziler "[0]" biçimindedir.
 */
import inputFields from '@content/core/input-fields.json'
import { dosyaAlanlari, varlikAlanlari } from '@/lib/veriSablonu'
import { ENTITY_KINDS } from '@/model/case'

let onbellek: Set<string> | null = null
export function bilinenGirdiYollari(): Set<string> {
  if (onbellek) return onbellek
  const ham = [
    ...(inputFields.grs1 as { path: string }[]).map((f) => f.path),
    ...((inputFields as { legacy?: { path: string }[] }).legacy ?? []).map((f) => f.path),
    ...dosyaAlanlari().map((f) => f.path),
    ...ENTITY_KINDS.flatMap((e) => varlikAlanlari(e.kind).map((f) => f.path)),
    'kazaYeri.konum', 'araclar[].seyirYonu', 'araclar[].hiz', 'suruculer[].bakisEgimi', 'suruculer[].reaksiyonSuresi',
  ].filter(Boolean)
  const out = new Set<string>()
  for (const p of ham) {
    const n = p.replace(/\[\d*\]/g, '[0]')
    const parca = n.split('.')
    for (let i = 1; i <= parca.length; i++) out.add(parca.slice(0, i).join('.'))
  }
  return (onbellek = out)
}
