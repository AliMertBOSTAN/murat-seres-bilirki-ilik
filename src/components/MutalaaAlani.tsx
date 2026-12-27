/** Kartın mütalaa kutusu: seçimlerden kurulan hazır metinle dolar, bilirkişi üstüne yazınca kendi metni olur (lib/mutalaaTaslagi). */
import type { FactorDef, FactorEntry, FactorResult } from '@/engine/types'
import { mutalaaTaslagi, takdirCumlesi, type TaslakTuru } from '@/lib/mutalaaTaslagi'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, TextArea } from '@/ui/primitives'

export function MutalaaAlani({ def, entityIndex, entry, result }: { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined; result: FactorResult }) {
  const updateEntry = useCaseStore((s) => s.updateEntry)
  // Dosyanın tamamı: metindeki ad / plaka ve karta bağlı Veri Girişi bilgileri değişince metin de değişir
  const c = useCaseStore((s) => s.caseData)
  const takdir = takdirCumlesi(c.dosya, useSettingsStore((s) => s.settings.textOverrides))
  const patch = (p: Partial<FactorEntry>) => updateEntry(def.id, entityIndex, p)
  const isaret = entry?.mutalaaTaslak ?? null
  const k = { def, entityIndex, entry, result }
  const taslak = mutalaaTaslagi(k, isaret ?? 'kisa', takdir, c)
  const kendi = isaret ? '' : entry?.muteala ?? ''
  const metin = isaret ? taslak.metin : kendi
  const yedek = entry?.mutalaaYedek ?? ''
  /** Kartta seçim yok (değer yalnız Veri Girişi'nden): uyarı yerine metnin nasıl geleceği söylenir */
  const dokunulmadi = !entry
  // Bilirkişinin yazdığı metin silinmez: yedeğe alınır, "Yazdığım metne dön" ile geri gelir
  const getir = (tur: TaslakTuru) => patch({ muteala: '', mutalaaTaslak: tur, ...(kendi.trim() ? { mutalaaYedek: kendi } : {}) })
  const bag = (tur: TaslakTuru, ad: string) => <button type="button" aria-pressed={isaret === tur} className={isaret === tur ? 'font-semibold text-lacivert' : 'text-camgobegi hover:underline'} onClick={() => isaret !== tur && getir(tur)}>{ad}</button>
  return (
    <div data-testid="mutalaa">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="etiket">Mütalaa <span className="font-normal normal-case tracking-normal text-gri">(bilirkişi)</span>{isaret && metin && <Badge tone="altin" className="ml-1.5">hazır metin</Badge>}</span>
        {(taslak.metin || isaret) && <span className="flex items-center gap-2 text-[11px] text-gri max-sm:min-h-11">{kendi.trim() ? 'Hazır metne dön:' : 'Hazır metin:'} {bag('kisa', 'kısa')} · {bag('ayrintili', 'ayrıntılı')}</span>}
      </div>
      <TextArea value={metin} rows={isaret === 'ayrintili' ? 10 : 5} onChange={(v) => patch({ muteala: v, mutalaaTaslak: null })} placeholder="Bilirkişi mütalaası…" aria-label="Mütalaa" />
      {isaret && yedek && <button type="button" className="mt-1 text-[11px] font-semibold text-camgobegi hover:underline" onClick={() => patch({ muteala: yedek, mutalaaTaslak: null, mutalaaYedek: undefined })}>↩ Yazdığım metne dön: “{yedek.slice(0, 60)}{yedek.length > 60 ? '…' : ''}”</button>}
      {isaret && metin && <p className="mt-1 text-[11px] text-gri">Seçimlerinizden kuruldu, seçim değişince güncellenir. Üstüne yazınca sizin metniniz olur ve değişmez. Rapora girer; okuyup onaylamadan bırakmayın.</p>}
      {!kendi.trim() && taslak.uyari && !dokunulmadi && <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900" data-testid="mutalaa-uyari">⚠ {taslak.uyari}</p>}
      {!metin && !isaret && (dokunulmadi || !taslak.uyari) && !taslak.metin && entry?.mutalaaTaslak === undefined && <p className="mt-1 text-[11px] text-gri" data-testid="mutalaa-ipucu">Hazır metin, bu kartta {def.st02 ? 'nedensellik derecesi, durum sınıfı, somut tespit ya da inceleme durumu' : 'İnceleme Durumu ya da nedensellik derecesi'} seçince kendiliğinden gelir.</p>}
      {!metin && !isaret && taslak.metin && <p className="mt-1 text-[11px] text-gri" data-testid="mutalaa-ipucu">Seçimler hazır metne yetiyor: yukarıdan “kısa” ya da “ayrıntılı”ya basın{entry?.mutalaaTaslak === undefined ? ' ya da kartta bir seçim yapın' : ''}.</p>}
      {entry?.excelMuteala && !metin && <button className="mt-1 text-[11px] text-camgobegi hover:underline" onClick={() => patch({ muteala: String(entry.excelMuteala), mutalaaTaslak: null })}>Örnek dosyadaki metni al: “{String(entry.excelMuteala).slice(0, 60)}”</button>}
    </div>
  )
}
