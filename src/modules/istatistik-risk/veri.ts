/**
 * Referans veri önbelleği: KGM trafik sayımı ve il istatistikleri büyük JSON'lardır (sayfa 2 ile aynı yükleyici,
 * dinamik içe aktarma). Rapor modeli ve kart önerileri eşzamanlıdır; önbellek yüklenmemişse YOGT yalnız elle
 * girilen değerden okunur. Modül sayfası, Veri Girişi bloğu ve rapor bölümü yüklemeyi tetikler.
 */
import { useEffect, useState } from 'react'
import { loadIstatistikRef } from '@/data/reference'
import type { IrReferans } from './compute'

let ref: IrReferans | null = null
let bekleyen: Promise<IrReferans> | null = null

export function irRefYukle(): Promise<IrReferans> {
  bekleyen ??= loadIstatistikRef().then((r) => { ref = r as unknown as IrReferans; return ref })
  return bekleyen
}
export const irRef = () => ref
/** Testler için. */
export function irRefAyarla(r: IrReferans | null) { ref = r; bekleyen = r ? Promise.resolve(r) : null }

export function useIrRef(): IrReferans | null {
  const [r, setR] = useState<IrReferans | null>(ref)
  useEffect(() => { if (!r) void irRefYukle().then(setR).catch(() => undefined) }, [r])
  return r
}
