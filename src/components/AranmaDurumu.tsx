/**
 * Veri Girişi alanlarında "Arandı / Aranmadı" anahtarı.
 *
 * Bazı bilgiler dosyada bulunmaz ya da aranmaz; bilirkişi alanı "Aranmadı" yapınca kutu devre dışı kalır
 * (girdi kilitlenir, soluk görünür) ve Rapor Önizleme'nin "eksik alan" listesine girmez. Alanın kayıtlı değeri
 * silinmez; anahtar yeniden "Arandı" yapılınca kutu açılır. İşaret alanın somut yoluyla `caseData.aranmadi`
 * dizisinde tutulur (bkz. src/engine/aranma.ts).
 */
import type { ReactNode } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { cn } from '@/ui/cn'
import { EtkiliIsaret } from '@/components/EtkiliUyari'
import { ARANMADI_NEDENLERI, raporAlanAdi } from '@/engine/aranma'

/** Küçük anahtar: açık = Arandı (varsayılan), kapalı = Aranmadı */
export function AranmaAnahtari({ path }: { path: string }) {
  const aranmadi = useCaseStore((s) => (s.caseData.aranmadi ?? []).includes(path))
  const toggle = useCaseStore((s) => s.toggleAranmadi)
  const arandi = !aranmadi
  return (
    <button type="button" role="switch" aria-checked={arandi} data-testid="aranma-anahtari" data-path={path} onClick={() => toggle(path)}
      title={arandi ? 'Bu bilgi dosyada yoksa / aranmadıysa kapatın: kutu devre dışı kalır, eksik alan sayılmaz.' : 'Kutuyu yeniden açmak için tıklayın.'}
      className={cn('mt-1 inline-flex select-none items-center gap-1.5 rounded px-1 py-0.5 text-[11px] max-sm:min-h-11 max-sm:text-xs', arandi ? 'text-gri hover:text-lacivert' : 'bg-krem-200 font-semibold text-murekkep')}>
      <span aria-hidden="true" className={cn('relative h-3.5 w-6 shrink-0 rounded-full transition-colors', arandi ? 'bg-camgobegi' : 'bg-gri/50')}>
        <span className={cn('absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white shadow transition-all', arandi ? 'left-3' : 'left-0.5')} />
      </span>
      {arandi ? 'Arandı' : 'Aranmadı'}
    </button>
  )
}

/** Aranmadı alanın nedeni ve "rapora açıklama ekle" seçimi (rapordaki cümle: src/engine/aranma.ts) */
function AranmadiNeden({ path }: { path: string }) {
  const kayit = useCaseStore((s) => s.caseData.aranmadiNeden?.[path])
  const yaz = useCaseStore((s) => s.aranmadiNedenYaz)
  const neden = ARANMADI_NEDENLERI.find((n) => n.id === kayit?.neden) ?? ARANMADI_NEDENLERI[0]
  return (
    <div className="mt-1 rounded-md border border-dashed border-krem-200 bg-white/70 p-1.5 text-[11px]" data-testid="aranmadi-neden">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="inline-flex items-center gap-1 text-gri">Neden
          <select className="rounded border border-krem-200 bg-white px-1 py-0.5 text-[11px] text-murekkep max-sm:min-h-11" value={neden.id} onChange={(e) => yaz(path, { neden: e.target.value })} aria-label="Aranmama nedeni">
            {ARANMADI_NEDENLERI.map((n) => <option key={n.id} value={n.id}>{n.ad}</option>)}
          </select>
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1 text-gri max-sm:min-h-11" title="Raporda Sonuç'tan önce, araştırılamayan / tespit edilemeyen hususlar bölümünde hukuki açıklama olarak yer alır">
          <input type="checkbox" className="h-3.5 w-3.5 accent-lacivert" checked={!!kayit?.rapor} onChange={(e) => yaz(path, { rapor: e.target.checked })} />
          Rapora açıklama ekle
        </label>
      </div>
      {kayit?.rapor && <p className="mt-1 italic text-gri" data-testid="aranmadi-cumle">Raporda: {neden.cumle(raporAlanAdi(path))}</p>}
    </div>
  )
}

/**
 * Alanı saran kutu: üstte girdi (Aranmadı ise `fieldset disabled` ile kilitli), altta Arandı/Aranmadı anahtarı ve
 * (istenirse) "Etkili olabilir" işareti. Aranmadı alanda etkili işareti gösterilmez.
 */
/** kilitsiz: girdileri kutu değil içerik kilitler (içinde kendi anahtarı olan başka alan varsa; ör. marka formundaki plaka) */
export function AranmaKutusu({ path, etkili, id, className, kilitsiz, children }: { path: string; etkili?: boolean; kilitsiz?: boolean; id?: string; className?: string; children: ReactNode }) {
  const aranmadi = useCaseStore((s) => (s.caseData.aranmadi ?? []).includes(path))
  return (
    <div id={id} className={className} data-aranmadi={aranmadi || undefined}>
      {kilitsiz ? children : <fieldset disabled={aranmadi} aria-disabled={aranmadi || undefined} className={cn('m-0 min-w-0 border-0 p-0', aranmadi && 'pointer-events-none opacity-45')}>{children}</fieldset>}
      <div className="flex flex-wrap items-center gap-x-3">
        <AranmaAnahtari path={path} />
        {etkili && !aranmadi && <EtkiliIsaret path={path} />}
      </div>
      {aranmadi && <AranmadiNeden path={path} />}
    </div>
  )
}
