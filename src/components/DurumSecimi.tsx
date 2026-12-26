/**
 * Kartın durumunu belirleyen seçim. Bütün kartlarda aynı yerdedir: geniş ekranda Tanım'ın yanında (ikinci sütunun başı),
 * telefonda Tanım'ın hemen altında (sıra: KART_SIRASI). Seçim boşken vurgulanır.
 */
import type { ReactNode } from 'react'
import { INCELEME_DURUMLARI } from '@/engine/types'
import { Segmented } from '@/ui/primitives'
import { cn } from '@/ui/cn'

/** Telefonda tek sütun: önce Tanım, sonra durumu belirleyen seçim, sonra kalanı. Geniş ekranda sütunlar kendi sırasındadır. */
export const KART_SIRASI = { tanim: 'max-lg:-order-2', secim: 'max-lg:-order-1' }
/** Kart gövdesi ve sütunları: telefonda sütun sarmalayıcıları kalkar, bölümler tek sırada dizilir */
export const KART_GOVDE = 'flex flex-col gap-4 px-4 py-4 lg:grid lg:items-start'
export const KART_SUTUN = 'contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4'

const DERECE_RENK: Record<string, string> = { 'Bağ yok': '#92D050', 'Ortam belirleyici': '#00B0F0', 'Katkı sağlayıcı': '#00B0F0', 'Doğrudan etkili': '#FF0000', 'Kritik / zorunlu bağ': '#00B0F0', 'Belirlenemedi': '#92D050', 'Aranmadı': '#8497B0' }

function Cerceve({ baslik, bos, kaynak, isaret, belirler = true, children }: { baslik: string; bos: boolean; kaynak?: string; isaret: string; belirler?: boolean; children: ReactNode }) {
  return (
    <div data-rehber={isaret} data-testid={belirler ? 'durum-secimi' : undefined} className={cn('rounded-lg border p-3', belirler && KART_SIRASI.secim, belirler && bos ? 'border-amber-300 bg-amber-50/60' : 'border-krem-200 bg-white')}>
      <div className="mb-1 flex items-center justify-between"><span className="etiket">{baslik} <span className="font-normal normal-case tracking-normal text-gri">{belirler ? '(durumu belirler)' : '(rapora yazılır, durumu değiştirmez)'}</span></span>{kaynak && <span className="font-mono text-[10px] text-gri">{kaynak}</span>}</div>
      {children}
    </div>
  )
}

/** 4. Nedensellik derecesi. `belirler` false: yöneticinin İnceleme Durumu kuralında bıraktığı kişi kartı; derece yalnız kayda girer. */
export function DereceSecimi({ deger, dereceler, onChange, isaret, kaynak, belirler = true, bekleyen, children }: { deger: string; dereceler: readonly string[]; onChange: (v: string) => void; isaret: string; kaynak?: string; belirler?: boolean; /** Seçili İnceleme Durumu: derece boşken durumun neden boş olduğu yazılır */ bekleyen?: string; children?: ReactNode }) {
  return (
    <Cerceve baslik="4. Nedensellik derecesi" bos={!deger} kaynak={kaynak} isaret={isaret} belirler={belirler}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nedensellik derecesi">
        {dereceler.map((d) => <button key={d} type="button" aria-pressed={deger === d} onClick={() => onChange(deger === d ? '' : d)}
          className={cn('rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors max-sm:min-h-11 max-sm:px-3.5 max-sm:text-xs', deger === d ? 'border-transparent text-white shadow' : 'border-krem-200 bg-white text-lacivert hover:border-camgobegi')}
          style={deger === d ? { background: DERECE_RENK[d] ?? '#0E2A47', color: ['#92D050', '#00B0F0'].includes(DERECE_RENK[d] ?? '') ? '#1d2430' : '#fff' } : undefined}>{d}</button>)}
      </div>
      {belirler && !deger && bekleyen && <p data-testid="derece-bekliyor" className="mt-2 text-xs text-amber-800">İnceleme Durumu “{bekleyen}” seçili. Kartın durumu için nedensellik derecesini seçin.</p>}
      {children}
    </Cerceve>
  )
}

/** Durumu İnceleme Durumu'nun belirlediği kartlar (eski şablon kartları ve yöneticinin bu kuralda bıraktığı kartlar) */
export function IncelemeSecimi({ deger, onChange, baslik }: { deger: string; onChange: (v: string) => void; baslik: string }) {
  return (
    <Cerceve baslik={baslik} bos={!deger} isaret="v1-inceleme">
      <Segmented options={INCELEME_DURUMLARI} value={deger as typeof INCELEME_DURUMLARI[number]} onChange={onChange} size="xs" />
    </Cerceve>
  )
}
