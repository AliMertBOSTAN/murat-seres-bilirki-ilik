/**
 * Modül önerisinin karta uygulanması ("Uygula"). Saf işlev; ModuleSuggestionStrip kullanır.
 *  - v1 kartı: üst düzey incelemeDurumu + mütalaa eklenir. Öneri derece getiriyorsa (bilirkişi modülde kendisi seçmişse) o da
 *    yazılır; getirmiyorsa derece uydurulmaz: durumu derecenin belirlediği kartta durum, bilirkişi derece seçene dek boştur.
 *  - ST-02 kartı: durum `st02.derece`'den, inceleme durumu `st02.incelemeDurumu`'ndan, somut tespitler
 *    `st02.somutTespitler`'den okunur (engine/st02.ts) — öneri bu alanlara yazılır; üst düzey incelemeDurumu değişmez.
 */
import type { FactorDef, FactorEntry, St02Entry } from './types'
import type { ModuleSuggestion } from '@/modules/types'
import { eqTR } from './excel-compat'

const kodMetin = (items: { kod: string; metin: string }[] | undefined, v: string) => items?.find((i) => (i.kod && eqTR(i.kod, v)) || eqTR(i.metin, v))?.metin ?? v
const birlestir = (a: string[] | undefined, b: string[]) => { const out = [...(a ?? [])]; for (const x of b) if (x && !out.some((y) => eqTR(y, x))) out.push(x); return out }

export function oneriYamasi(def: FactorDef, entry: FactorEntry | undefined, s: ModuleSuggestion, now = new Date()): Partial<FactorEntry> {
  // Hazır mütalaa (seçimlerden kurulan) bilirkişinin metni değildir: önerinin metnine eklenip sabitlenmez
  const muteala = [entry?.mutalaaTaslak ? '' : entry?.muteala, s.muteala].filter(Boolean).join('\n')
  const kayit = { moduleId: s.moduleId, version: s.moduleVersion, appliedAt: now.toISOString(), incelemeDurumu: s.st02?.derece ?? s.incelemeDurumu, note: s.summary }
  const moduleSuggestions = [...(entry?.moduleSuggestions ?? []), kayit]
  if (def.template !== 'st02') return { incelemeDurumu: s.incelemeDurumu ?? entry?.incelemeDurumu, ...(s.st02?.derece ? { st02: { ...entry?.st02, derece: s.st02.derece } } : {}), muteala, moduleSuggestions }
  const st = def.st02
  const e: St02Entry = { ...(entry?.st02 ?? {}) }
  const o = s.st02 ?? {}
  if (o.derece) e.derece = st?.dereceler.find((d) => eqTR(d.ad, o.derece!))?.ad ?? o.derece
  if (o.sinif) e.sinif = st?.siniflar.find((x) => (x.kod && eqTR(x.kod, o.sinif!)) || eqTR(x.ad, o.sinif!))?.ad ?? o.sinif
  const inc = o.incelemeKod ? kodMetin(st?.incelemeDurumlari, o.incelemeKod) : s.incelemeDurumu
  if (inc) e.incelemeDurumu = inc
  if (o.somutKodlar?.length) {
    const mevcut = e.somutTespitler ?? (e.somutTespit ? e.somutTespit.split(/\s*;\s*/).filter(Boolean) : [])
    e.somutTespitler = birlestir(mevcut, o.somutKodlar.map((k) => kodMetin(st?.somutTespitler, k)))
    e.somutTespit = e.somutTespitler.join('; ')
  }
  if (o.tedbirKodlar?.length) {
    const mevcut = e.tedbirler ?? (e.tedbir ? e.tedbir.split(/\s*;\s*/).filter(Boolean) : [])
    e.tedbirler = birlestir(mevcut, o.tedbirKodlar.map((k) => kodMetin(st?.tedbirler, k)))
    e.tedbir = e.tedbirler.join('; ')
  }
  return { st02: e, muteala, moduleSuggestions }
}
