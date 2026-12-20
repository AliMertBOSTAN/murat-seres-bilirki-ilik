/**
 * Veri Girişi › Araçlar › Marka / renk / tip: iki form — kayıt alanları (plaka ve metin alanları) ve seçimler (renk durumu, araç tipi).
 * Plaka kendi alanıdır (araclar[].plaka) ve kendi Arandı / Aranmadı anahtarını taşır; marka "Aranmadı" yapılınca kilitlenmez.
 */
import type { ReactNode } from 'react'
import { cn } from '@/ui/cn'
import { numarasiz } from '@/lib/etiket'
import { useCaseStore } from '@/store/caseStore'
import { getPath } from '@/engine/path'
import { Select, TextInput } from '@/ui/primitives'
import { MRT_AYRINTI, mrtOzeti, mrtYapisi } from '@/lib/markaRenkTip'

export function MarkaRenkTipGirisi({ idx, label, source, plaka }: { idx: number; label: string; source?: string; plaka?: ReactNode }) {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const yapi = mrtYapisi()
  const kok = `araclar[${idx}]`
  const kilit = (c.aranmadi ?? []).includes(`${kok}.markaRenkTip`)
  const kayitliAyrinti = (getPath(c, `${kok}.${MRT_AYRINTI}`) as Record<string, string | number | undefined> | undefined) ?? {}
  // Eski "Model yılı" kutusuna yazılmış değer formda görünür; formda bir alan değişince buraya taşınır
  const eskiYil = getPath(c, `${kok}.modelYili`) as string | number | undefined
  const ayrinti = String(kayitliAyrinti.modelYili ?? '').trim() || !String(eskiYil ?? '').trim() ? kayitliAyrinti : { ...kayitliAyrinti, modelYili: eskiYil }
  const kayitli = String(getPath(c, `${kok}.markaRenkTip`) ?? '')
  const ayrintiBos = !Object.values(kayitliAyrinti).some((v) => String(v ?? '').trim())
  const yaz = (key: string, v: string) => {
    const yeni = { ...ayrinti, [key]: v }
    setField(`${kok}.${MRT_AYRINTI}`, yeni)
    setField(`${kok}.markaRenkTip`, mrtOzeti(yeni, yapi))
    if (eskiYil !== undefined) setField(`${kok}.modelYili`, undefined)
  }
  const ozet = mrtOzeti(kayitliAyrinti, yapi)
  return (
    <div role="group" aria-label={label} data-testid="marka-renk-tip">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-medium text-lacivert">
        <span>{label}</span>
        {source && <span className="font-mono text-[10px] font-normal text-gri">{source}</span>}
      </div>
      <div className="grid gap-3 rounded-lg border border-krem-200 bg-kagit p-3 md:grid-cols-2">
        <fieldset className="min-w-0 space-y-2">
          <legend className="etiket mb-1">A · Kayıt bilgileri (yazarak)</legend>
          {plaka}
          <fieldset disabled={kilit} className={cn('min-w-0 space-y-2', kilit && 'pointer-events-none opacity-45')}>{yapi.metinGruplari.map((g) => (
            <div key={g.grup}>
              <div className="mb-1 text-xs font-semibold text-bronz">{g.baslik}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {g.alanlar.map((a) => (
                  <label key={a.key} className="block min-w-0">
                    <span className="mb-0.5 block text-[11px] text-gri">{a.label}</span>
                    <TextInput name={`mrt-${a.key}`} value={String(ayrinti[a.key] ?? '')} onChange={(v) => yaz(a.key, v)} type={a.key === 'modelYili' ? 'number' : 'text'} />
                  </label>
                ))}
              </div>
            </div>
          ))}</fieldset>
        </fieldset>
        <fieldset disabled={kilit} className={cn('min-w-0 space-y-2', kilit && 'pointer-events-none opacity-45')}>
          <legend className="etiket mb-1">B · Sınıflandırma (listeden seçerek)</legend>
          {yapi.secimler.map((s) => (
            <label key={s.key} className="block min-w-0">
              <span className="mb-0.5 block text-xs font-semibold text-bronz">{numarasiz(s.grup.replace(/^\s*[\d.]+\s*—\s*/, ''))}</span>
              <Select name={`mrt-${s.key}`} className="max-w-full" options={s.secenekler.map((x) => ({ value: x.ad, label: `${x.kod} — ${x.ad}` }))} value={String(ayrinti[s.key] ?? '')} onChange={(v) => yaz(s.key, v)} />
            </label>
          ))}
          <div className="rounded-md bg-krem/60 px-2 py-1.5 text-[11px] text-gri">
            <b className="text-lacivert">Özet (rapora ve karta giden değer):</b> {ozet || (ayrintiBos && kayitli ? kayitli : '—')}
            {ayrintiBos && kayitli && <div className="mt-0.5 italic">Eski kayıt korunuyor; alanları doldurunca özet bunlardan oluşur.</div>}
          </div>
        </fieldset>
      </div>
    </div>
  )
}
