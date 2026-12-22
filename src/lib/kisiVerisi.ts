/**
 * Sürücü / yolcu / yaya kartlarının başında gösterilen Veri Girişi bilgileri (22.12.2026, test geri bildirimi).
 * Hangi kartın hangi alanlardan beslendiği içerikte yazılıdır (FactorDef.veriAlanlari); kartın değerini değiştirmez.
 */
import { INPUT_FIELDS } from '@/content'
import { alanEtiketi } from '@/content/alanEtiketleri'
import { excelText, formatDateTR } from '@/engine/excel-compat'
import { getPath, withEntity } from '@/engine/path'
import type { FactorDef } from '@/engine/types'
import type { CaseData } from '@/model/case'

const ALANLAR = INPUT_FIELDS.grs1 as { path: string; label: string }[]
const ETIKET = new Map(ALANLAR.map((f) => [f.path, f.label]))
const KOK = { surucu: 'suruculer', yolcu: 'yolcular', yaya: 'yayalar' } as const
export type KisiTuru = keyof typeof KOK
export const kisiTuruMu = (t: unknown): t is KisiTuru => typeof t === 'string' && t in KOK

export interface KisiBilgisi { /** Veri Girişi yolu (bağlantı için) */ yol: string; etiket: string; metin: string }

/** Kaza günündeki yaş; tarihlerden biri yoksa ya da anlamsızsa null */
export function kazaGunuYasi(dogum: unknown, kaza: unknown): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dogum ?? '')), k = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(kaza ?? ''))
  if (!d || !k) return null
  const yas = Number(k[1]) - Number(d[1]) - (`${k[2]}${k[3]}` < `${d[2]}${d[3]}` ? 1 : 0)
  return yas >= 0 && yas < 130 ? yas : null
}

function bilgi(c: CaseData, sablon: string, idx: number): KisiBilgisi {
  const yol = withEntity(sablon, idx)
  const v = getPath(c as unknown as Record<string, unknown>, yol)
  let metin = excelText(v).trim()
  if (metin && sablon.endsWith('.dogumTarihi')) {
    const yas = kazaGunuYasi(v, c.kazaYeri.tarih)
    metin = `${formatDateTR(metin) || metin}${yas === null ? '' : ` (kaza günü ${yas} yaşında)`}`
  }
  return { yol, etiket: alanEtiketi(sablon, ETIKET.get(sablon) ?? sablon), metin }
}

/** Karta bağlı alanlar (boş olanlar dahil) */
export const kartVerisi = (c: CaseData, def: Pick<FactorDef, 'veriAlanlari'>, idx: number | null): KisiBilgisi[] => (def.veriAlanlari ?? []).map((p) => bilgi(c, p, idx ?? 0))

/** Kişinin Veri Girişi'ndeki tüm alanları (boş olanlar dahil) */
export const kisiBilgileri = (c: CaseData, tur: KisiTuru, idx: number): KisiBilgisi[] => ALANLAR.filter((f) => f.path?.startsWith(`${KOK[tur]}[].`)).map((f) => bilgi(c, f.path, idx))
