/** Ayarlar › Katsayılar › Kurumlar ve Kuruluşlar tespiti: kalemler, gereklilik matrisi, proje eşikleri. Yalnız paketten farklı olanlar saklanır. */
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Settings } from '@/store/settingsStore'
import { newId } from '@/model/case'
import { parseNumberTR } from '@/engine/excel-compat'
import { esikler, gereklilikAdlari, kalemler, turler } from '@/modules/kurum-tespit/compute'
import { ESIKLER, GEREKLILIKLER, KALEMLER, TARAF_AYARI, type Esikler, type Gereklilik, type KalemTanimi, type KurumTespitAyar, type TarafAyari, type TespitTarafi } from '@/modules/kurum-tespit/veri'
import { Field, Segmented, Select, TextInput } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const ALANLAR = [['kod', 'Kod'], ['ad', 'Ad'], ['tur', 'Tür'], ['konum', 'Konum'], ['es', 'Bütünlük eşi'], ['risk', 'Risk ipucu']] as const
const ESIK_ADI: Record<keyof Esikler, string> = { toplam: 'Toplam araç/saat', tali: 'Tali yol araç/saat', yaya: 'Yaya/saat', yayaArac: 'Yaya eşiğindeki araç/saat', kaza: 'Yıllık kaza' }
const bosAt = (a: TarafAyari): TarafAyari => ({ ...(a.kalem && Object.keys(a.kalem).length ? { kalem: a.kalem } : {}), ...(a.eklenen?.length ? { eklenen: a.eklenen } : {}), ...(a.gizli?.length ? { gizli: a.gizli } : {}) })

export function KurumTespitEditor({ settings, update }: { settings: Settings; update: U }) {
  const [sp] = useSearchParams(), istenen = sp.get('tespit'), kutu = useRef<HTMLDivElement>(null)
  const [taraf, setTaraf] = useState<TespitTarafi>(istenen === 'kurulus' ? 'kurulus' : 'kurum')
  const [acik, setAcik] = useState<string | null>(null)
  useEffect(() => { if (istenen) kutu.current?.scrollIntoView({ block: 'start' }) }, [istenen])
  const a = settings.kurumTespit, t = turler(settings, taraf), liste = kalemler(settings, taraf), ger = gereklilikAdlari(settings), e = esikler(settings)
  const tarafYaz = (f: (x: TarafAyari) => TarafAyari) => update((s) => {
    const { [taraf]: eski, ...oteki } = s.kurumTespit, y = bosAt(f(eski ?? {}))
    return { kurumTespit: (Object.keys(y).length ? { ...oteki, [taraf]: y } : oteki) as KurumTespitAyar }
  })
  /** Paket kaleminde yalnız fark, eklenen kalemde kalemin kendisi yazılır */
  const kalemYaz = (id: string, p: Partial<KalemTanimi>) => tarafYaz((x) => {
    const paket = KALEMLER[taraf].find((k) => k.id === id)
    if (!paket) return { ...x, eklenen: (x.eklenen ?? []).map((k) => (k.id === id ? { ...k, ...p, gereklilik: { ...k.gereklilik, ...p.gereklilik } } : k)) }
    const d: Partial<KalemTanimi> = { ...x.kalem?.[id], ...p }
    if (p.gereklilik) d.gereklilik = { ...x.kalem?.[id]?.gereklilik, ...p.gereklilik }
    for (const [k] of ALANLAR) if (d[k] === paket[k] || (d[k] !== undefined && k !== 'es' && k !== 'risk' && !String(d[k]).trim())) delete d[k]
    if (d.gereklilik) { const g = Object.fromEntries(Object.entries(d.gereklilik).filter(([k, v]) => paket.gereklilik[k] !== v)); if (Object.keys(g).length) d.gereklilik = g; else delete d.gereklilik }
    const kalem = { ...x.kalem, [id]: d }
    if (!Object.keys(d).length) delete kalem[id]
    return { ...x, kalem }
  })
  const gizle = (id: string, g: boolean) => tarafYaz((x) => ({ ...x, gizli: [...(x.gizli ?? []).filter((y) => y !== id), ...(g ? [id] : [])] }))
  const ekle = () => { const id = `ek-${newId()}`; tarafYaz((x) => ({ ...x, eklenen: [...(x.eklenen ?? []), { id, kod: 'YENİ', ad: 'Yeni kalem', tur: liste[0].tur, konum: 'Diğer', es: '', risk: '', gereklilik: Object.fromEntries(t.map((y) => [y.id, 'O' as Gereklilik])) }] })); setAcik(id) }
  const esikYaz = (k: keyof Esikler, v: string) => { const n = parseNumberTR(v); update((s) => {
    const esik = { ...s.kurumTespit.esik }
    if (n === undefined || n <= 0 || n === ESIKLER[k]) delete esik[k]; else esik[k] = n
    const { esik: _, ...oteki } = s.kurumTespit
    return { kurumTespit: Object.keys(esik).length ? { ...oteki, esik } : oteki }
  }) }
  return (
    <div className="kart p-4 lg:col-span-2" id="kurum-tespit-ayar" data-testid="kurum-tespit-ayar" ref={kutu}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-lacivert">Kurumlar ve Kuruluşlar tespiti — kalemler ve gereklilik</h3>
        <button type="button" className="btn-ghost !py-0.5 text-xs" disabled={!Object.keys(a).length} onClick={() => { if (window.confirm('Eklenen kalemler dahil bütün değişiklikler silinip varsayılana dönülsün mü?')) update({ kurumTespit: {} }) }}>Tümünü varsayılana dön</button>
      </div>
      <p className="mb-3 text-xs text-gri">{taraf === 'kurum' ? 'Kalemler ve gereklilik ST02.04.33.02 Excel’inden gelir.' : 'Kuruluş kalemleri ve gereklilikleri başlangıç önerisidir; uygulamanıza göre düzeltin.'} Gizlenen kalem yeni dosyalarda görünmez, durumu girilmiş dosyada kalır. Saha durumu, kademe ve mütalaa yazıları Listeler sekmesindedir.</p>
      <div className="mb-3 flex flex-wrap items-center gap-2"><Segmented options={['kurum', 'kurulus'] as TespitTarafi[]} value={taraf} onChange={(v) => { if (v) { setTaraf(v); setAcik(null) } }} labels={{ kurum: TARAF_AYARI.kurum.menu, kurulus: TARAF_AYARI.kurulus.menu }} /><button type="button" className="btn-outline !py-1 text-xs" onClick={ekle}>+ Kalem ekle</button></div>
      <ul className="max-h-[32rem] divide-y divide-krem-200 overflow-y-auto">{liste.map((k) => {
        const fark = a[taraf]?.kalem?.[k.id], ad = `${k.kod} ${k.ad}`
        return <li key={k.id} className="py-1.5 text-sm" data-testid={`ayar-kalem-${k.id}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" aria-expanded={acik === k.id} className={`min-w-0 text-left hover:text-camgobegi ${k.gizli ? 'text-gri line-through' : ''}`} onClick={() => setAcik(acik === k.id ? null : k.id)}><span className="mr-2 font-mono text-xs">{k.kod}</span>{k.ad}{(fark || k.eklendi) && <span className="ml-2 rounded bg-altin-100 px-1 text-[10px]">{k.eklendi ? 'eklendi' : 'değişti'}</span>}</button>
            <span className="flex gap-1">
              {fark && <button type="button" className="btn-ghost !py-0.5 text-xs" aria-label={`Varsayılana dön: ${ad}`} onClick={() => tarafYaz((x) => { const kalem = { ...x.kalem }; delete kalem[k.id]; return { ...x, kalem } })}>Varsayılana dön</button>}
              {k.eklendi ? <button type="button" className="btn-ghost !py-0.5 text-xs" aria-label={`Sil: ${ad}`} onClick={() => { if (window.confirm(`${ad} silinsin mi? Bu kaleme girilmiş kayıtlar dosyalarda görünmez.`)) tarafYaz((x) => ({ ...x, eklenen: (x.eklenen ?? []).filter((y) => y.id !== k.id) })) }}>Sil</button>
                : <button type="button" className="btn-ghost !py-0.5 text-xs" aria-label={`${k.gizli ? 'Göster' : 'Gizle'}: ${ad}`} onClick={() => gizle(k.id, !k.gizli)}>{k.gizli ? 'Göster' : 'Gizle'}</button>}</span>
          </div>
          {acik === k.id && <div className="mt-2 rounded-lg bg-krem/60 p-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{ALANLAR.map(([f, l]) => <Field key={f} label={l}><Metin aria={`${l}: ${k.id}`} deger={k[f]} onYaz={(v) => kalemYaz(k.id, { [f]: v })} /></Field>)}</div>
            <div className="etiket mb-1 mt-3">{TARAF_AYARI[taraf].secim} → gereklilik</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{t.map((y) => <label key={y.id} className="flex items-center justify-between gap-2 text-xs"><span>{y.ad}</span><Select className={`!w-32 !py-0.5 !text-xs ${fark?.gereklilik?.[y.id] ? '!bg-altin-100' : ''}`} aria-label={`Gereklilik ${k.id}: ${y.ad}`} placeholder="" options={GEREKLILIKLER.map((g) => ({ value: g.id, label: ger[g.id] }))} value={k.gereklilik[y.id] ?? 'O'} onChange={(v) => v && kalemYaz(k.id, { gereklilik: { [y.id]: v as Gereklilik } })} /></label>)}</div>
          </div>}
        </li>
      })}</ul>
      <div className="etiket mb-1 mt-4">Proje kapsamına alma eşikleri (4. kademe)</div>
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">{(Object.keys(ESIKLER) as (keyof Esikler)[]).map((k) => <Field key={k} label={ESIK_ADI[k]}><Metin aria={`Eşik: ${ESIK_ADI[k]}`} deger={String(e[k])} farkli={a.esik?.[k] !== undefined} onYaz={(v) => esikYaz(k, v)} /></Field>)}</div>
    </div>
  )
}
/** Yazarken yerel tutar, çıkınca kaydeder: boş ya da yarım değer ayara geçmez */
function Metin({ deger, aria, farkli, onYaz }: { deger: string; aria: string; farkli?: boolean; onYaz: (v: string) => void }) {
  const [m, setM] = useState<string | null>(null)
  return <TextInput aria-label={aria} className={`!py-1 !text-xs ${farkli ? '!bg-altin-100' : ''}`} value={m ?? deger} onChange={setM} onBlur={() => { if (m !== null) { if (m !== deger) onYaz(m); setM(null) } }} />
}
