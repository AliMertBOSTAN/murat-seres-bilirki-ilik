/** Araç Hasar Şeması arayüzü: araç türünün şemasında parçaya tıklanır, hasar türü ve derecesi seçilir (Veri Girişi › Araçlar ve modül sayfasında aynı). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/ui/cn'
import type { CaseData } from '@/model/case'
import { tutanakMi } from '@/lib/raporTuru'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore, type Settings } from '@/store/settingsStore'
import { Badge, Field, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'
import { RaporBloklari } from '../emniyet-kemeri/ui'
import { aracSemalari, cinstenSema, HASAR_MODUL_ID, hasarVerisi, kademeliMi, parcaTurleri, semaHesapla, yuzdeMetni, type HasarVeri, type Isaret, type SemaSonucu } from './compute'
import { cizilenParcalar, gorunusler, type Gorunus } from './sema'
import { AILE, AILELER, DERECELER, MALZEMELER, type AileId, type HasarTuru } from './veri'
import { degerKarsiligi, hasarGruplari, kritikMetni, tutar } from './rapor'

export const hasarBolumId = (c: CaseData) => (tutanakMi(c) ? `tut-modul-${HASAR_MODUL_ID}` : `modul-${HASAR_MODUL_ID}`)
/** Hasar ağırlığı → renk; renk tek başına kullanılmaz, işaretli parçalar listede yazıyla da vardır */
const renk = (g: number) => (g <= 0.3 ? '#FCD34D' : g <= 0.65 ? '#F97316' : '#DC2626')

function GorunusCizimi({ g, aile, sonuc, secili, onSec }: { g: Gorunus; aile: AileId; sonuc: SemaSonucu; secili: string | null; onSec: (p: string) => void }) {
  const ad = (id: string) => AILE[aile].parcalar.find((p) => p.id === id)!.ad
  return (
    <figure className={cn('m-0 flex min-w-0 flex-col justify-end', (g.id === 'sag' || g.id === 'sol') && 'col-span-3')} data-gorunus={g.id}>
      <svg viewBox={`-4 -4 ${g.en + 8} ${g.boy + 8}`} className="mx-auto max-h-64 w-full" role="group" aria-label={`${AILE[aile].ad} — ${g.ad}`}>
        {g.sekiller.map((s, i) => {
          const donus = s.ayna ? `translate(${g.en} 0) scale(-1 1)` : undefined
          if (!s.p) return <path key={i} d={s.d} transform={donus} fill="none" stroke="#0E2A47" strokeOpacity={0.45} strokeWidth={0.8} pointerEvents="none" />
          const x = sonuc.satirlar.find((r) => r.parca.id === s.p), etiket = `${ad(s.p)}${x ? `: ${x.turler}` : ''}`
          return (
            <path key={i} d={s.d} transform={donus} data-parca={s.p} role="button" tabIndex={0} aria-label={etiket} aria-pressed={secili === s.p} fill={x ? renk(x.agirlik) : '#EAF0F6'}
              stroke={secili === s.p ? '#0F766E' : '#0E2A47'} strokeWidth={secili === s.p ? 3.2 : 1.2} strokeLinejoin="round" className="cursor-pointer outline-none hover:brightness-90 focus-visible:brightness-75"
              onClick={() => onSec(s.p)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSec(s.p) } }}><title>{etiket}</title></path>
          )
        })}
      </svg>
      <figcaption className="text-center text-[11px] text-gri">{g.ad}</figcaption>
    </figure>
  )
}

function SemaPaneli({ aile, veri, yaz, settings }: { aile: AileId; veri: HasarVeri; yaz: (p: Partial<HasarVeri>) => void; settings: Settings }) {
  const [secili, setSecili] = useState<string | null>(null)
  const isaretler = veri.isaretler?.[aile] ?? {}
  const s = semaHesapla(aile, isaretler, settings.hasar)
  const parca = AILE[aile].parcalar.find((p) => p.id === secili), satir = s.satirlar.find((x) => x.parca.id === secili)
  const cizilen = cizilenParcalar(aile), listedekiler = AILE[aile].parcalar.filter((p) => !cizilen.has(p.id))
  const isaretle = (id: string, i: Isaret | null) => {
    const yeni = { ...isaretler }
    if (i?.t.length) yeni[id] = { t: i.t, ...(i.d && kademeliMi(i.t) ? { d: i.d } : {}) }; else delete yeni[id]
    yaz({ isaretler: { ...veri.isaretler, [aile]: yeni } })
  }
  const turDegistir = (t: HasarTuru) => { const l = satir?.isaret.t ?? []; isaretle(secili!, { ...satir?.isaret, t: l.includes(t) ? l.filter((x) => x !== t) : [...l, t] }) }
  return (
    <div className="mt-3 rounded-lg border border-krem-200 p-3" data-testid={`hasar-sema-${aile}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-lacivert">{s.ad}</h4>
        <Badge tone={s.satirlar.length ? 'altin' : 'gri'}><span data-testid="hasar-orani">{s.satirlar.length ? `Yaklaşık hasar payı ${yuzdeMetni(s.oran)}` : 'Hasar işaretlenmedi'}</span></Badge>
      </div>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div>
          <div className="grid grid-cols-3 items-end gap-x-3 gap-y-3" data-testid="hasar-cizim">{gorunusler(aile).map((g) => <GorunusCizimi key={g.id} g={g} aile={aile} sonuc={s} secili={secili} onSec={setSecili} />)}</div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gri" aria-hidden="true">{([['#FCD34D', 'hafif'], ['#F97316', 'orta'], ['#DC2626', 'ağır']] as const).map(([r, a]) => <span key={a} className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-lacivert/40" style={{ background: r }} />{a} hasar</span>)}</div>
          {listedekiler.length > 0 && <div className="mt-3"><div className="etiket mb-1">Şemada görünmeyen parçalar</div><div className="flex flex-wrap gap-1.5">{listedekiler.map((p) => { const x = s.satirlar.find((r) => r.parca.id === p.id); return (
            <button key={p.id} type="button" data-parca={p.id} aria-pressed={secili === p.id} onClick={() => setSecili(p.id)} className={cn('rounded-full border px-2.5 py-1 text-left text-xs', secili === p.id ? 'border-camgobegi bg-camgobegi/10' : 'border-krem-200', x && 'font-semibold')}>{x && <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: renk(x.agirlik) }} />}{p.ad}{x ? `: ${x.turler}` : ''}</button>) })}</div></div>}
        </div>
        {/* Seçim kutusu, tıklanan görünüş aşağıda olsa da ekranda kalır */}
        <div className="contents lg:block lg:space-y-3">
          <div className="sticky top-16 z-10 order-first rounded-lg border border-krem-200 bg-krem p-3 shadow-sm lg:order-none" data-testid="hasar-secim">
            {!parca ? <p className="text-xs text-gri">Hasarlı parçaya şemadan tıklayın; sonra hasarın türünü seçin.</p> : <>
              <div className="text-sm font-semibold text-lacivert">{parca.ad}</div><div className="text-[11px] text-gri">{MALZEMELER[parca.malzeme]}</div>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`${parca.ad}: hasar türleri`}>{parcaTurleri(parca).map((t) => { const on = !!satir?.isaret.t.includes(t.id); return <button key={t.id} type="button" aria-pressed={on} onClick={() => turDegistir(t.id)} className={cn('min-h-8 rounded-full border px-2.5 text-xs', on ? 'border-lacivert bg-lacivert text-white' : 'border-krem-200 bg-white')}>{t.ad}</button> })}</div>
              {satir && kademeliMi(satir.isaret.t) && <Field label="Hasarın derecesi" className="mt-2" hint="Boşsa orta sayılır."><Select aria-label="Hasarın derecesi" options={DERECELER.map((d) => ({ value: d.id, label: d.ad }))} value={satir.isaret.d ?? ''} onChange={(v) => isaretle(parca.id, { ...satir.isaret, d: (v || undefined) as Isaret['d'] })} /></Field>}
              {satir && <div className="mt-2 flex items-center justify-between text-xs"><span>Bu parçanın payı: <b>{yuzdeMetni(satir.yuzde)}</b></span><button type="button" className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => isaretle(parca.id, null)}>İşareti kaldır</button></div>}
            </>}
          </div>
          {s.satirlar.length > 0 && <table className="w-full text-xs" data-testid="hasar-listesi"><thead className="text-left text-gri"><tr><th>Hasarlı parça</th><th className="text-right">Pay</th></tr></thead><tbody>
            {s.satirlar.map((x) => <tr key={x.parca.id} className="border-t border-krem-200 align-top"><td className="py-1 pr-2"><button type="button" className="text-left hover:underline" onClick={() => setSecili(x.parca.id)}><b className="font-medium">{x.parca.ad}</b>: {x.turler}</button></td><td className="whitespace-nowrap py-1 text-right">{yuzdeMetni(x.yuzde)}</td></tr>)}
          </tbody></table>}
          {s.kritik.length > 0 && <p className="rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900" data-testid="hasar-kritik">{kritikMetni(s)}</p>}
        </div>
      </div>
    </div>
  )
}

export function HasarFormu({ idx, sayfada = false }: { idx: number; sayfada?: boolean }) {
  const settings = useSettingsStore((s) => s.settings)
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const arac = c.araclar[idx]
  if (!settings.enabledModules.includes(HASAR_MODUL_ID) || !arac) return null
  const veri = hasarVerisi(arac), cins = cinstenSema(arac.cinsi), semalar = aracSemalari(arac)
  const yaz = (p: Partial<HasarVeri>) => setField(`araclar[${idx}].hasar`, { ...veri, ...p })
  const sonuclar = semalar.map((a) => semaHesapla(a, veri.isaretler?.[a], settings.hasar)), varMi = sonuclar.some((s) => s.satirlar.length)
  // Araç cinsi ya da şema değişince başka şemada kalan işaretler silinmez, ama sayılmaz
  const kalan = AILELER.filter((a) => !semalar.includes(a.id) && semaHesapla(a.id, veri.isaretler?.[a.id]).satirlar.length)
  const bolum = hasarBolumId(c), karsilik = degerKarsiligi(arac, sonuclar)
  return (
    <section id="hasar-veri" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4" data-testid="hasar-formu">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">Araç Hasar Şeması <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="text-[11px] text-gri">Hasar payı yaklaşıktır: araç türüne göre tahminî parça paylarından hesaplanır, onarım bedeli tespiti değildir.</p>
        </div>
        {!sayfada && <Link to={`/modul/${HASAR_MODUL_ID}`} className="btn-outline !py-1 text-xs">Modül sayfası →</Link>}
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Araç şeması" hint={veri.sema ? 'Elle seçildi.' : cins.aile ? 'Araç cinsinden geldi; gerekirse değiştirin.' : 'Araç cinsinden belirlenemedi; seçin.'}><Select aria-label="Araç şeması" options={AILELER.map((a) => ({ value: a.id, label: a.ad }))} value={veri.sema ?? cins.aile ?? ''} onChange={(v) => yaz({ sema: (v && v !== cins.aile ? v : undefined) as AileId | undefined })} /></Field>
        <div className="pb-5"><Toggle checked={semalar.includes('romork')} onChange={(v) => yaz({ romork: v === cins.romork ? undefined : v })} label="Römork / yarı römork da var" /></div>
      </div>
      {kalan.length > 0 && <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900" data-testid="hasar-kalan">Başka şemada işaretler duruyor ({kalan.map((a) => a.ad).join(', ')}); hesaba ve rapora girmez. Görmek için o şemayı seçin.</p>}
      {semalar.map((a) => <SemaPaneli key={`${idx}-${a}`} aile={a} veri={veri} yaz={yaz} settings={settings} />)}
      {semalar.length > 0 && <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Aracın değeri (TL)" hint={veri.deger && tutar(veri.deger) === undefined ? 'Tutar okunamadı; örnek: 1.250.000' : karsilik ? `Hasar payının karşılığı yaklaşık ${karsilik}; onarım bedeli değildir.` : semalar.length > 1 ? 'Tutar yalnız tek gövdeli araçta hesaplanır.' : 'İsteğe bağlı; yazılırsa payın yaklaşık karşılığı gösterilir.'}><TextInput inputMode="decimal" aria-label="Aracın değeri (TL)" value={veri.deger ?? ''} onChange={(v) => yaz({ deger: v || undefined })} /></Field>
        <Field label="Hasar notu"><TextArea rows={2} aria-label="Hasar notu" value={veri.not ?? ''} onChange={(v) => yaz({ not: v || undefined })} /></Field>
      </div>}
      {varMi && <div className="mt-3 rounded-lg bg-krem/60 p-3" data-testid="hasar-rapora-ekle"><Toggle checked={c.rapor?.bolumler[bolum] === true} onChange={(v) => setField(`rapor.bolumler.${bolum}`, v)} label={tutanakMi(c) ? 'Araç hasarını tutanağa ekle' : 'Araç hasarını rapora ekle'} /><p className="mt-1 text-[11px] text-gri">Bütün araçlar için geçerlidir. Kapalıyken hasar yalnız sistem istatistiğinde kullanılır.</p></div>}
    </section>
  )
}

export const hasarRaporParcalari = (c: CaseData, s: Settings) => hasarGruplari(c, s).map((g, i) => <RaporBloklari key={i} bloklar={g} />)
export const HasarRaporu = ({ caseData, settings }: { caseData: CaseData; settings: Settings }) => <div data-testid="rapor-hasar">{hasarRaporParcalari(caseData, settings)}</div>
