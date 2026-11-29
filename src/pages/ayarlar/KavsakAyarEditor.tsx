/**
 * Ayarlar › Katsayılar › Kavşak Analizi: ITE parametreleri, AASHTO t_g tablosu, araç grubu eşlemesi, kural metinleri,
 * etiketler, rapor metinleri ve öneri eşlemesi. Değişiklikler taslaktır; Yayın sekmesinden yayınlanır.
 */
import { INPUT_FIELDS } from '@/content'
import type { Settings } from '@/store/settingsStore'
import { KAVSAK_VARSAYILAN, KURAL_IDLERI, type KavsakAyar, type ManevraDurumu, type TasarimTasiti } from '@/modules/kavsak/ayar'
import { Badge, Field, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const ARAC_CINSLERI = ((INPUT_FIELDS as unknown as { grs1: { path: string; options?: string[] | null }[] }).grs1.find((f) => f.path === 'araclar[].cinsi')?.options ?? [])
const num = (v: string) => Number(String(v).replace(',', '.'))
const farkli = (a: unknown, b: unknown) => (JSON.stringify(a) !== JSON.stringify(b) ? '!bg-altin-100' : '')

const GRUP_AD: Record<keyof KavsakAyar['aracGrubu'], string> = { tek: 'Tek gövdeli kamyon / otobüs (t_g)', kombine: 'Çekici / kombine (t_g)', motorsuz: 'Motorsuz araç (KTK 57/1-c-1)', traktor: 'Traktör / iş makinesi (Yön. 109/c-2)' }
const DURUM_AD: Record<ManevraDurumu, string> = { B1: 'B1 — DUR, sola dönüş', B2: 'B2 — DUR, sağa dönüş', B3: 'B3 — DUR, düz geçiş', C2: 'C2 — YOL VER, dönüş' }

export function KavsakAyarEditor({ settings, update }: { settings: Settings; update: U }) {
  const k = settings.kavsak ?? KAVSAK_VARSAYILAN
  const d = KAVSAK_VARSAYILAN
  const kaydet = (p: Partial<KavsakAyar>) => update((s) => ({ kavsak: { ...s.kavsak, ...p } }))
  const grupDeg = (g: keyof KavsakAyar['aracGrubu'], v: string[]) => kaydet({ aracGrubu: { ...k.aracGrubu, [g]: v } })
  return (
    <div className="kart p-4 lg:col-span-2" id="kavsak-ayar">
      <div className="mb-1 flex flex-wrap items-center gap-2"><h3 className="font-semibold text-lacivert">Kavşak Analizi — parametreler, kural metinleri ve rapor metinleri</h3><Badge tone="altin">literatür: ITE 2020 · AASHTO 2018 · KTK / Yönetmelik</Badge></div>
      <p className="mb-3 text-xs text-gri">Kaynaklar ve varsayımlar: docs/moduller/kavsak-literatur.md. Sarı hücreler paket değerinden farklıdır. Sarı süre varsayılanı (3 s) bir varsayımdır; Türk mevzuatında bağlayıcı süre bulunamamıştır.</p>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Field label="ITE algılama-tepki t (s)"><TextInput type="number" step="0.1" value={k.ite.t} className={farkli(k.ite.t, d.ite.t)} onChange={(v) => kaydet({ ite: { ...k.ite, t: num(v) } })} /></Field>
        <Field label="ITE yavaşlama a (m/s²)"><TextInput type="number" step="0.01" value={k.ite.a} className={farkli(k.ite.a, d.ite.a)} onChange={(v) => kaydet({ ite: { ...k.ite, a: num(v) } })} /></Field>
        <Field label="Taşıt boyu L (m)"><TextInput type="number" step="0.1" value={k.ite.L} className={farkli(k.ite.L, d.ite.L)} onChange={(v) => kaydet({ ite: { ...k.ite, L: num(v) } })} /></Field>
        <Field label="Varsayılan sarı (s) — varsayım"><TextInput type="number" step="0.1" value={k.sariVarsayilan} className={farkli(k.sariVarsayilan, d.sariVarsayilan)} onChange={(v) => kaydet({ sariVarsayilan: num(v) })} /></Field>
        <Field label="Sarı üst sınırı (s)"><TextInput type="number" step="0.1" value={k.sariUst} className={farkli(k.sariUst, d.sariUst)} onChange={(v) => kaydet({ sariUst: num(v) })} /></Field>
        <Field label="Tip II aralığı (s)"><TextInput value={k.tipII.join(' – ')} className={farkli(k.tipII, d.tipII)} onChange={(v) => { const a = v.split(/[–\-;\s]+/).map(num).filter(Number.isFinite); if (a.length === 2) kaydet({ tipII: [a[0], a[1]] }) }} /></Field>
        <Field label="Sinyal yaklaşım hızı"><Select options={[{ value: 'azami', label: 'Kaza yeri azami hızı' }, { value: 'kavsak', label: 'Kavşak hızı (Kaçınma modülü)' }]} value={k.tasarimHizi} onChange={(v) => v && kaydet({ tasarimHizi: v as KavsakAyar['tasarimHizi'] })} /></Field>
        <Field label="Sağdan gelen toleransı (°)"><TextInput type="number" value={k.sagdanTolerans} className={farkli(k.sagdanTolerans, d.sagdanTolerans)} onChange={(v) => kaydet({ sagdanTolerans: num(v) })} /></Field>
        <div className="sm:col-span-2 lg:col-span-4 self-end"><Toggle checked={k.kusurAtfi} onChange={(v) => kaydet({ kusurAtfi: v })} label={<span className="text-xs">Rapor cümlesine KTK md. 84/h atfını ekle (varsayılan kapalı; kusur nitelendirmesi mahkemeye aittir)</span>} /></div>
      </div>

      <h4 className="etiket mt-4 mb-1">Görüş üçgeni zaman aralıkları t_g (s) — AASHTO 2018 §9.5</h4>
      <div className="tablo-kap"><table className="w-full text-xs" aria-label="t_g tablosu"><thead><tr className="text-left text-gri"><th>Durum</th>{(['binek', 'tek', 'kombine'] as TasarimTasiti[]).map((t) => <th key={t}>{t === 'binek' ? 'Binek' : t === 'tek' ? 'Tek gövdeli' : 'Kombine'}</th>)}</tr></thead>
        <tbody>{(Object.keys(DURUM_AD) as ManevraDurumu[]).map((dm) => (
          <tr key={dm} className="border-t border-krem-200"><td className="py-1 pr-2">{DURUM_AD[dm]}</td>{(['binek', 'tek', 'kombine'] as TasarimTasiti[]).map((t) => (
            <td key={t} className="py-1 pr-2"><TextInput type="number" step="0.1" value={k.tg[dm][t]} className={`!w-20 !py-0.5 !text-xs ${farkli(k.tg[dm][t], d.tg[dm][t])}`} onChange={(v) => kaydet({ tg: { ...k.tg, [dm]: { ...k.tg[dm], [t]: num(v) } } })} aria-label={`${dm} ${t}`} /></td>))}</tr>))}</tbody></table></div>
      <div className="mt-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Field label="Ek şerit — binek (s)"><TextInput type="number" step="0.1" value={k.tgSeritEk.binek} onChange={(v) => kaydet({ tgSeritEk: { ...k.tgSeritEk, binek: num(v) } })} /></Field>
        <Field label="Ek şerit — kamyon (s)"><TextInput type="number" step="0.1" value={k.tgSeritEk.kamyon} onChange={(v) => kaydet({ tgSeritEk: { ...k.tgSeritEk, kamyon: num(v) } })} /></Field>
        {(['B1', 'B2', 'B3'] as const).map((x) => <Field key={x} label={`Eğim eki ${x} (s / %)`}><TextInput type="number" step="0.1" value={k.tgEgimEk[x]} onChange={(v) => kaydet({ tgEgimEk: { ...k.tgEgimEk, [x]: num(v) } })} /></Field>)}
        <Field label="Eğim eşiği (%)"><TextInput type="number" value={k.tgEgimEk.esik} onChange={(v) => kaydet({ tgEgimEk: { ...k.tgEgimEk, esik: num(v) } })} /></Field>
      </div>

      <h4 className="etiket mt-4 mb-1">Araç cinsi (5.1) grupları — kalanlar binek / motorlu sayılır</h4>
      <div className="grid gap-2 md:grid-cols-2">{(Object.keys(GRUP_AD) as (keyof KavsakAyar['aracGrubu'])[]).map((g) => (
        <div key={g} className="rounded border border-krem-200 p-2 text-xs"><div className="mb-1 font-semibold">{GRUP_AD[g]}</div>
          <div className="flex flex-wrap items-center gap-1">{k.aracGrubu[g].map((x) => <span key={x} className="inline-flex items-center gap-1 rounded-full bg-krem px-2 py-0.5">{x}<button type="button" aria-label={`${x} kaldır`} className="text-gri hover:text-red-700" onClick={() => grupDeg(g, k.aracGrubu[g].filter((y) => y !== x))}>×</button></span>)}
            <Select className="!w-auto !py-0 !text-[11px]" value="" placeholder="+ ekle" options={ARAC_CINSLERI.filter((x) => !k.aracGrubu[g].includes(x))} onChange={(v) => v && grupDeg(g, [...k.aracGrubu[g], v])} /></div></div>))}</div>

      <details className="mt-4 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Kural sırası: etiketler ve dayanak metinleri (sıra KTK md. 47 → 57 → Yön. 109)</summary>
        <div className="tablo-kap"><table className="mt-2 w-full text-xs"><thead><tr className="text-left text-gri"><th>#</th><th>Etiket</th><th>Dayanak</th></tr></thead>
          <tbody>{KURAL_IDLERI.map((id, i) => (
            <tr key={id} className="border-t border-krem-200"><td className="py-1 pr-2 text-gri">{i + 1}</td>
              <td className="py-1 pr-2"><TextInput value={k.kurallar[id].etiket} className={`!py-0.5 !text-xs ${farkli(k.kurallar[id].etiket, d.kurallar[id].etiket)}`} onChange={(v) => kaydet({ kurallar: { ...k.kurallar, [id]: { ...k.kurallar[id], etiket: v } } })} /></td>
              <td className="py-1"><TextInput value={k.kurallar[id].dayanak} className={`!py-0.5 !text-xs ${farkli(k.kurallar[id].dayanak, d.kurallar[id].dayanak)}`} onChange={(v) => kaydet({ kurallar: { ...k.kurallar, [id]: { ...k.kurallar[id], dayanak: v } } })} /></td></tr>))}</tbody></table></div>
      </details>
      <details className="mt-2 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Sonuç etiketleri</summary>
        <div className="mt-2 grid gap-2 md:grid-cols-2">{Object.keys(d.etiketler).map((key) => (
          <Field key={key} label={key}><TextInput value={k.etiketler[key] ?? ''} className={`!py-0.5 !text-xs ${farkli(k.etiketler[key], d.etiketler[key])}`} onChange={(v) => kaydet({ etiketler: { ...k.etiketler, [key]: v } })} /></Field>))}</div>
      </details>
      <details className="mt-2 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Rapor metinleri ({'{a}'}, {'{b}'}, {'{hak}'}, {'{yolVeren}'}, {'{dayanak}'}, {'{kural}'})</summary>
        <div className="mt-2 grid gap-2">{(Object.keys(d.metinler) as (keyof KavsakAyar['metinler'])[]).map((key) => (
          <Field key={key} label={key}><TextArea rows={key === 'baslik' || key === 'bos' ? 1 : 2} value={k.metinler[key]} className={farkli(k.metinler[key], d.metinler[key])} onChange={(v) => kaydet({ metinler: { ...k.metinler, [key]: v } })} /></Field>))}</div>
      </details>
      <details className="mt-2 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Öneri eşlemesi (ST-02 kart kodları)</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">{(Object.keys(d.oneri) as (keyof KavsakAyar['oneri'])[]).map((key) => (
          <Field key={key} label={key}><TextInput value={k.oneri[key]} onChange={(v) => kaydet({ oneri: { ...k.oneri, [key]: v } })} /></Field>))}</div>
      </details>
      <button className="btn-ghost mt-2 !py-0.5 text-xs" onClick={() => { if (confirm('Kavşak Analizi ayarları paket değerlerine dönsün mü?')) update({ kavsak: KAVSAK_VARSAYILAN }) }}>Paket değerlerine dön</button>
    </div>
  )
}
