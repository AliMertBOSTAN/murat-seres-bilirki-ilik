/**
 * Delil kodu seçicisi (ST-02 ve eski şablonlu kartlarda ortak).
 * Kartta yalnız o başlığın kodları görünür. "+ Delil kodu ekle": önce sistemde aranıp eklenir; yoksa bilirkişi kendi
 * kodunu yazar — yalnız bu rapora eklenir, Ayarlar'daki listeye yazılmaz.
 */
import { useMemo, useState } from 'react'
import type { FactorDef } from '@/engine/types'
import { effectiveFactors } from '@/engine/selectors'
import { delilCoz, delilYaz } from '@/lib/delilMetni'
import { delilAra, delilAyni, kartDelilleri, sistemDelilleri, type DelilOge } from '@/lib/delil'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { cn } from '@/ui/cn'
import { ListeBaglantisi } from './ListeBaglantisi'

const EN_COK = 60

export function DelilSecici({ def, label, value, onChange }: { def: FactorDef; label: string; value: string[]; onChange: (v: string[]) => void }) {
  const settings = useSettingsStore((s) => s.settings)
  const entries = useCaseStore((s) => s.caseData.factorEntries)
  const [acik, setAcik] = useState(false)
  const [ara, setAra] = useState('')
  const [kendi, setKendi] = useState(false)
  const [form, setForm] = useState({ kod: '', ad: '' })
  const ilgili = useMemo(() => kartDelilleri(def, settings, effectiveFactors(settings)), [def, settings])
  const sistem = useMemo(() => (acik ? sistemDelilleri(def, settings, entries, effectiveFactors(settings)) : []), [acik, def, settings, entries])
  const sonuc = useMemo(() => delilAra(sistem, ara), [sistem, ara])
  const toplam = sonuc.reduce((a, g) => a + g.ogeler.length, 0)
  const disaridan = value.filter((v) => !ilgili.some((o) => delilAyni(v, o)))
  // Listede adı bilinen ama kartın başlığında olmayan eski kayıt (yalnız kod) için açıklama
  const adi = (v: string) => delilCoz(v).ad || sistemAd.get(v) || ''
  const sistemAd = useMemo(() => new Map((disaridan.some((v) => !delilCoz(v).ad) ? sistemDelilleri(def, settings, [], effectiveFactors(settings)) : []).flatMap((g) => g.ogeler.map((o) => [o.kod, o.ad] as const))), [def, settings, disaridan.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (o: DelilOge, on: boolean) => { const kalan = value.filter((v) => !delilAyni(v, o)); onChange(on ? [...kalan, o.deger] : kalan) }
  const kod = form.kod.trim().toLocaleUpperCase('tr-TR')
  const ayniKod = kod ? sistem.flatMap((g) => g.ogeler).concat(ilgili).find((o) => o.kod === kod) : undefined
  const kendiEkle = () => {
    if (!kod || !form.ad.trim()) return
    const v = delilYaz(kod, form.ad)
    if (!value.includes(v)) onChange([...value, v])
    setForm({ kod: '', ad: '' }); setKendi(false); setAcik(false); setAra('')
  }
  const kapat = () => { setAcik(false); setAra(''); setKendi(false) }
  let kalan = EN_COK
  return (
    <div className="mb-2 last:mb-0" data-testid="delil-kodu">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center"><span className="etiket">{label}</span><ListeBaglantisi kart={{ id: def.id, bolum: 'delil' }} /></span>
        <button type="button" aria-expanded={acik} className="btn-outline shrink-0 !px-2.5 !py-1 text-xs" onClick={() => (acik ? kapat() : setAcik(true))}>{acik ? 'Kapat' : '+ Delil kodu ekle'}</button>
      </div>
      {ilgili.length > 0 ? (
        <div className={cn('mt-1 grid gap-0.5 sm:grid-cols-2', ilgili.length > 12 && 'scroll-thin max-h-72 overflow-y-auto')} data-testid="delil-ilgili">
          {ilgili.map((o) => {
            const on = value.some((v) => delilAyni(v, o))
            return (
              <label key={o.deger} className={cn('flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-xs leading-snug hover:bg-krem/70 max-sm:min-h-11', on && 'bg-camgobegi-100 text-lacivert')}>
                <input type="checkbox" className="mt-0.5 shrink-0 accent-lacivert" checked={on} onChange={(ev) => toggle(o, ev.target.checked)} />
                <span>{o.kod && <span className="mr-1 font-mono text-[10px] text-gri">{o.kod}</span>}{o.ad}{o.ek && <span className="ml-1 text-[10px] text-gri">· {o.ek}</span>}</span>
              </label>
            )
          })}
        </div>
      ) : <p className="mt-1 text-[11px] text-gri">Bu başlığa bağlı delil kodu yok. «+ Delil kodu ekle» ile sistemden seçebilir ya da bu rapora özel yazabilirsiniz.</p>}
      {disaridan.length > 0 && (
        <ul className="mt-1.5 space-y-0.5" data-testid="delil-eklenen">
          {disaridan.map((v) => (
            <li key={v} className="flex items-start gap-2 rounded-md bg-altin-100/70 px-2 py-1 text-xs text-bronz">
              <span className="shrink-0 font-mono text-[10px] font-semibold">{delilCoz(v).kod}</span>
              <span className="flex-1">{adi(v) || <span className="text-gri">açıklama yok</span>}</span>
              <button type="button" className="shrink-0 px-1 text-gri hover:text-d-etken max-sm:min-h-11 max-sm:min-w-11" title="Kaldır" aria-label={`${delilCoz(v).kod} kaldır`} onClick={() => onChange(value.filter((x) => x !== v))}>×</button>
            </li>
          ))}
        </ul>
      )}
      {acik && (
        <div className="mt-2 rounded-md border border-camgobegi/40 bg-white p-2" data-testid="delil-ekle">
          <input autoFocus className="input !py-1 !text-xs" placeholder="Sistemde ara: kod, konu ya da başlık (ör. fren izi, kamera, lastik)…" value={ara} onChange={(ev) => setAra(ev.target.value)} aria-label="Delil kodu ara" />
          <div className="scroll-thin mt-1.5 max-h-64 overflow-y-auto">
            {sonuc.map((g) => {
              const xs = g.ogeler.slice(0, Math.max(0, kalan)); kalan -= xs.length
              return xs.length > 0 && (
                <div key={g.baslik} className="mb-1">
                  <div className="sticky top-0 bg-white px-1.5 pt-1 text-[10px] font-semibold tracking-wide text-gri">{g.baslik}</div>
                  {xs.map((o) => {
                    const on = value.some((v) => v === o.deger)
                    return (
                      <div key={o.deger} className="flex items-start gap-2 rounded-md px-1.5 py-1 text-xs leading-snug hover:bg-krem/70">
                        <span className="flex-1">{o.kod && <span className="mr-1.5 font-mono text-[10px] font-semibold">{o.kod}</span>}{o.ad}{o.ek && <span className="ml-1 text-[10px] text-gri">· {o.ek}</span>}</span>
                        <button type="button" className={cn('shrink-0 rounded border px-2 py-0.5 text-[11px] max-sm:min-h-11', on ? 'border-krem-200 text-gri' : 'border-camgobegi/50 text-camgobegi hover:bg-camgobegi-100')} onClick={() => toggle(o, !on)} aria-label={`${o.kod || o.ad} ${on ? 'çıkar' : 'ekle'}`}>{on ? 'Eklendi ✓' : 'Ekle'}</button>
                      </div>
                    )
                  })}
                </div>
              )
            })}
            {!toplam && <p className="px-1.5 py-1 text-[11px] text-gri">Sistemde eşleşen delil kodu yok; aşağıdan kendiniz yazabilirsiniz.</p>}
            {toplam > EN_COK && <p className="px-1.5 py-1 text-[11px] text-gri">{toplam} koddan ilk {EN_COK} tanesi gösteriliyor; daraltmak için arayın.</p>}
          </div>
          {kendi || !toplam ? (
            <div className="mt-2 border-t border-krem-200 pt-2" data-testid="delil-ozel">
              <div className="grid gap-1.5 sm:grid-cols-[9rem_1fr_auto]">
                <input className="input !py-1 font-mono !text-xs" placeholder="Kod (ör. FOT-12)" aria-label="Yeni delil kodu" value={form.kod} onChange={(ev) => setForm({ ...form, kod: ev.target.value })} />
                <input className="input !py-1 !text-xs" placeholder="Açıklaması" aria-label="Yeni delil açıklaması" value={form.ad} onChange={(ev) => setForm({ ...form, ad: ev.target.value })} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); kendiEkle() } }} />
                <button type="button" className="btn-primary !px-2.5 !py-1 text-xs" disabled={!kod || !form.ad.trim()} onClick={kendiEkle}>Bu rapora ekle</button>
              </div>
              <p className="mt-1 text-[10px] text-gri">Yalnız bu raporda kullanılır; sistemdeki listeye eklenmez.{ayniKod && <span className="text-amber-800"> Bu kod sistemde var: {ayniKod.ad}. Aynı delilse yukarıdan ekleyin, değilse başka kod verin.</span>}</p>
            </div>
          ) : <button type="button" className="mt-1.5 text-[11px] text-camgobegi hover:underline" onClick={() => setKendi(true)}>Listede yok, kendim yazacağım</button>}
        </div>
      )}
      {value.length > 0 && <p className="mt-1 text-[10px] text-gri">{value.length} delil kodu seçili · rapora eklenir</p>}
    </div>
  )
}
