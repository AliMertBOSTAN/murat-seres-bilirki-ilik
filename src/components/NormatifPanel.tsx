/**
 * Normatif kurallar paneli (Trafik Kazası Bilirkişiliği 001.xlsb). Tek bileşen, dört kapsam:
 *   surucu → suruculer[i].normatif · yaya → yayalar[i].normatif · yolcu → yolcular[i].normatif · dosya → normatif (yol ve çevre)
 * Sürücü ve dosya kapsamında birden çok liste seçilebilir (ör. Kavşak + Park); yaya ve yolcuda tek liste otomatik açıktır.
 */
import { cn } from '@/ui/cn'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { getPath } from '@/engine/path'
import { aracHizi } from '@/engine/aracOlcu'
import { surucununAraci } from '@/engine/aracSurucu'
import { aranmadiMi } from '@/engine/aranma'
import { Badge, Field, Segmented, Select, TextArea, TextInput } from '@/ui/primitives'
import type { RaporBlok } from '@/modules/types'
import { ListeBaglantisi, NormatifBaglantisi } from '@/components/ListeBaglantisi'
import { kusurKimligi, kusurMetni, kusurSozleri, type TarafCinsi } from '@/lib/kusurMetinleri'
import { normatifOnerileri, type NormatifOneri } from '@/modules/normatifOneri'
import { HIZ_BANTLARI, hizBandi, NORMATIF, hesaplaListe, listelerOf, normalizeVeri, seciliListeler, cevapVar, type ListeSonuc, type NormatifCevap, type NormatifKapsam, type NormatifKayit, type NormatifListe, type NormatifVeri } from '@/engine/normatif'

const CEVAPLAR = ['Evet', 'Hayır', 'Belirsiz', 'Aranmadı'] as const
const fmt = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const KD_UYGULAMA: Record<string, string> = { toplam1: 'Toplam = Σ × (1 + KD)', toplam: 'Toplam = Σ × KD', madde: 'Her madde puanı × KD', grup: 'Kavşak kuralları toplamı × KD' }

export const normatifYolu = (kapsam: NormatifKapsam, index: number | null) =>
  kapsam === 'dosya' ? 'normatif' : `${kapsam === 'surucu' ? 'suruculer' : kapsam === 'yaya' ? 'yayalar' : 'yolcular'}[${index ?? 0}].normatif`

function Ozet({ r }: { r: ListeSonuc }) {
  const items: [string, string | number, boolean?][] = [['İşlem yapılan madde', r.islem], ['Kurala aykırı', r.aykiri], ['Kurala uyma', r.uyma],
    [r.liste.toplam === 'ortalama' ? 'Ortalama' : 'Ara toplam', fmt(r.araToplam)], ['Toplam ceza', fmt(r.toplam), true]]
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {items.map(([k, v, vurgu]) => <div key={k} className={`rounded-lg border px-2 py-1.5 ${vurgu ? 'border-altin/60 bg-altin-100' : 'border-krem-200 bg-white'}`}><dt className="text-[10px] uppercase tracking-wider text-gri">{k}</dt><dd className="font-mono text-base font-semibold text-lacivert">{v}</dd></div>)}
    </dl>
  )
}

/** Modül önerisi (ör. Kavşak Analizi): bilirkişi "Uygula" demeden cevaba yazılmaz. */
function OneriCipi({ o, uygulandi, onUygula }: { o: NormatifOneri; uygulandi: boolean; onUygula: () => void }) {
  return (
    <div data-normatif-oneri className="mt-1 flex flex-wrap items-center gap-1 text-[10px]" title={o.gerekce}>
      <span className="rounded-full border border-camgobegi/50 bg-camgobegi-100 px-1.5 py-0.5 text-lacivert">{o.kaynak} önerisi: <b>{o.cevap}</b></span>
      {uygulandi ? <span className="text-green-700">✓</span> : <button type="button" className="btn-ghost !px-1 !py-0 text-[10px]" onClick={onUygula}>Uygula</button>}
      <span className="basis-full text-gri">{o.gerekce}</span>
    </div>
  )
}

function ListeBolumu({ cins, liste, kayit, yolHizi, aracHiz, onChange, onRemove, oneriler = {} }: { cins: TarafCinsi; liste: NormatifListe; kayit: NormatifKayit; yolHizi: unknown; /** Veri Girişi › Araçlar'daki hız; düğmeyle yazılır (hız bandı kusur puanını değiştirir) */ aracHiz?: number; onChange: (k: NormatifKayit) => void; onRemove?: () => void; oneriler?: Record<string, NormatifOneri> }) {
  const ov = useSettingsStore((s) => s.settings.listOverrides)
  const seviyeAdlari = kusurMetni(ov, 'normatif-seviye')
  const showRefs = false // kaynak hücre izleri gösterilmez
  const r = hesaplaListe(liste, kayit, yolHizi)
  const set = (patch: Partial<NormatifKayit>) => onChange({ ...kayit, ...patch })
  const setCevap = (key: string, v: NormatifCevap) => set({ cevaplar: { ...(kayit.cevaplar ?? {}), [key]: v } })
  const setSeviye = (key: string, v: string) => set({ seviyeler: { ...(kayit.seviyeler ?? {}), [key]: Number(v) } })
  const kdOps = useMemo(() => { const s = new Set([...NORMATIF.kusurDegerleri, liste.kd?.varsayilan ?? 1]); return [...s].sort((a, b) => a - b).map((x) => ({ value: String(x), label: x.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) })) }, [liste.kd?.varsayilan])
  let sira = 0
  let grup = ''
  return (
    <div className="space-y-3 rounded-lg border border-krem-200 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="font-semibold text-lacivert">{liste.ad}<NormatifBaglantisi liste={liste.id} metin="kuralları düzenle" /></h4>
        {showRefs && <Badge tone="gri">{liste.kaynak}</Badge>}
        {r.islem > 0 && <span className="rounded-full border border-altin/60 bg-altin-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-bronz">Toplam {fmt(r.toplam)}</span>}
        {onRemove && <button className="btn-ghost ml-auto !py-0.5 text-xs text-red-700" onClick={onRemove} title="Listeyi bu kayıttan çıkar (cevaplar silinmez)">Çıkar</button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {liste.kd && <Field label={liste.kd.etiket ?? 'Kusur değeri (KD)'} hint={`${KD_UYGULAMA[liste.kd.uygulama]}. Kusurun ağırlığını gösteren katsayı; listeden seçilir.`}>
          <Select options={kdOps} value={String(kayit.kd ?? liste.kd.varsayilan)} onChange={(v) => set({ kd: v === '' ? undefined : Number(v) })} />
        </Field>}
        {liste.bant.tur === 'hiz' ? (
          <Field label={liste.hizKaynagi === 'arac' ? 'Araç hızı (km/s)' : 'Yolun azami hızı (km/s)'} hint={<>Bant: <b>{HIZ_BANTLARI[r.band]}</b>. {liste.hizKaynagi === 'arac' ? "Aracın kaza anındaki hızı; boş bırakılırsa yolun azami hızı kullanılır." : <>Veri Girişi › kaza yeri azami hızı; burada ayrıca girilebilir. <Link to="/dosya/veri#kazaYeri.azamiHiz" className="text-camgobegi hover:underline">Veri Girişi</Link></>}</>}>
            <TextInput type="number" value={kayit.hiz ?? ''} onChange={(v) => set({ hiz: v === '' ? undefined : Number(v) })} placeholder={yolHizi === undefined || yolHizi === '' ? '—' : `${String(yolHizi)} (yol)`} />
            {liste.hizKaynagi === 'arac' && aracHiz !== undefined && kayit.hiz !== aracHiz && <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]" data-testid="normatif-arac-hizi">
              <span>Veri Girişi'ndeki araç hızı: <b>{fmt(aracHiz)} km/s</b>{hizBandi(aracHiz) !== r.band ? ` — bant ${HIZ_BANTLARI[r.band]} → ${HIZ_BANTLARI[hizBandi(aracHiz)]}, puan değişir` : ' — bant aynı kalır'}</span>
              <button type="button" className="btn-outline !px-2 !py-0.5 text-[11px]" onClick={() => set({ hiz: aracHiz })}>Bu hızı yaz</button>
            </div>}
          </Field>
        ) : <div className="text-xs text-gri sm:pt-5">Puan sabit sütundan: <b>{HIZ_BANTLARI[liste.bant.indeks ?? 2]}</b></div>}
        {liste.sorumluKurum && <Field label="Sorumlu kurum"><TextInput value={kayit.sorumluKurum ?? ''} onChange={(v) => set({ sorumluKurum: v })} placeholder="ör. … Belediyesi" /></Field>}
      </div>
      <p className="text-xs text-gri">{liste.dayanak.filter((d) => d.metin || d.kod).map((d) => <span key={d.kod + d.metin} className="mr-2"><b>{d.kod}</b>{d.kod && d.metin ? ' — ' : ''}{d.metin}</span>)}
        {liste.not && <span className="block text-bronz">{liste.not}</span>}
        <span className="block">"{liste.ihlal}" cevabı puan doğurur{liste.tur === 'olcekli' ? '; puan = seviye (1 Çok iyi … 5 Çok kötü) × ağırlık' : ''}.</span></p>
      <div className="scroll-thin overflow-x-auto rounded border border-krem-200">
        <table className="w-full"><thead className="bg-krem text-left text-[10px] uppercase tracking-wider text-gri"><tr><th className="px-2 py-1">#</th><th className="px-2 py-1">Kural</th>{liste.tur === 'olcekli' && <th className="px-2 py-1">Seviye<ListeBaglantisi liste={kusurKimligi('normatif-seviye')} /></th>}<th className="px-2 py-1">Cevap</th><th className="px-2 py-1 text-right">Puan</th></tr></thead>
          <tbody>
            {liste.maddeler.map((m) => {
              const grupBas = m.grup && m.grup !== grup ? (grup = m.grup, liste.gruplar?.find((g) => g.id === m.grup)) : undefined
              if (m.baslik) return <tr key={m.key} className="border-t border-krem-200 bg-krem/50"><td /><td colSpan={liste.tur === 'olcekli' ? 4 : 3} className="px-2 py-1 text-xs font-semibold text-lacivert">{m.metin}</td></tr>
              const c = (kayit.cevaplar ?? {})[m.key] ?? ''
              return [
                grupBas && <tr key={`g-${m.grup}`} className="border-t border-krem-200 bg-krem/50"><td /><td colSpan={liste.tur === 'olcekli' ? 4 : 3} className="px-2 py-1 text-xs font-semibold text-lacivert">{grupBas.ad}{grupBas.kd ? ' (× KD)' : ''}</td></tr>,
                <tr key={m.key} className={`border-t border-krem-200 align-top ${c === liste.ihlal ? 'bg-red-50/60' : ''}`}>
                  <td className="w-8 px-2 py-1 font-mono text-[11px] text-gri">{m.no || ++sira}</td>
                  <td className="px-2 py-1 text-xs leading-snug">{m.metin}{m.aciklama && <span className="block text-[10px] text-gri">{m.aciklama}</span>}{showRefs && <span className="ml-1 font-mono text-[9px] text-gri">{m.kaynak}</span>}</td>
                  {liste.tur === 'olcekli' && <td className="w-32 px-2 py-1"><Select options={NORMATIF.seviyeler.map((s, i) => ({ value: String(s.deger), label: `${s.deger} — ${seviyeAdlari[i]}` }))} value={String((kayit.seviyeler ?? {})[m.key] ?? '')} onChange={(v) => setSeviye(m.key, v)} placeholder="—" className="!py-0.5 !text-xs" /></td>}
                  <td className="w-[19rem] px-2 py-1"><Segmented options={[...CEVAPLAR]} value={c} onChange={(v) => setCevap(m.key, v as NormatifCevap)} size="xs" />
                    {oneriler[m.key] && <OneriCipi o={oneriler[m.key]} uygulandi={c === oneriler[m.key].cevap} onUygula={() => setCevap(m.key, oneriler[m.key].cevap)} />}</td>
                  <td className="w-14 px-2 py-1 text-right font-mono text-xs">{r.puanlar[m.key] ? fmt(r.puanlar[m.key]) : ''}</td>
                </tr>,
              ]
            })}
          </tbody>
        </table>
      </div>
      <Ozet r={r} />
      <Field label="Mütalaa"><TextArea value={kayit.mutalaa ?? ''} onChange={(v) => set({ mutalaa: v })} placeholder={kusurSozleri(ov, 'normatif', cins).ornek} /></Field>
    </div>
  )
}

/** Normatif Kurallar'ın alt modülleri (menü sırası). Kurum ve kuruluş, yol ve çevre listelerini paylaşır: pano sahibi kuruluşlar (elektrik, PTT) ayrı, gerisi kurum. */
export const NORMATIF_ALT = [
  { id: 'surucu', ad: 'Sürücü' }, { id: 'yaya', ad: 'Yaya' }, { id: 'yolcu', ad: 'Yolcu' }, { id: 'kurum', ad: 'Kurum' }, { id: 'kurulus', ad: 'Kuruluş' },
] as const
export type NormatifAlt = (typeof NORMATIF_ALT)[number]['id']
const KURULUS_LISTELERI = new Set(['cvnk-elektrik-panosu', 'cvnk-ptt-panosu'])

/** kurum: yalnız dosya kapsamında; listelerin kurum ya da kuruluş bölümünü gösterir (veri ortak durur) */
export function NormatifPanel({ kapsam, index, kurum }: { kapsam: NormatifKapsam; index: number | null; kurum?: 'kurum' | 'kurulus' }) {
  const bizim = (l: NormatifListe) => !kurum || KURULUS_LISTELERI.has(l.id) === (kurum === 'kurulus')
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const ov = useSettingsStore((s) => s.settings.normatifOverrides)
  const settings = useSettingsStore((s) => s.settings)
  const oneriler = useMemo(() => normatifOnerileri(c, settings, kapsam, index), [c, settings, kapsam, index])
  const [acik, setAcik] = useState(true)
  const cins: TarafCinsi = kurum ?? (kapsam === 'dosya' ? 'kurum' : kapsam), sozler = kusurSozleri(settings.listOverrides, 'normatif', cins)
  const yol = normatifYolu(kapsam, index)
  const veri = normalizeVeri(kapsam, getPath(c, yol))
  const tum = listelerOf(kapsam, ov).filter(bizim)
  const secili = seciliListeler(kapsam, veri, ov).filter(bizim)
  const save = (v: NormatifVeri) => setField(yol, v)
  const yolHizi = (c.kazaYeri as Record<string, unknown>).azamiHiz
  const aracNo = kapsam === 'surucu' ? surucununAraci(c, index ?? 0) : null
  const aracHiz = aracNo !== null && !aranmadiMi(c, `araclar[${aracNo}].hiz`) ? aracHizi(c.araclar[aracNo]) : undefined
  const ent = kapsam === 'dosya' ? null : (getPath(c, yol.replace(/\.normatif$/, '')) as Record<string, unknown> | undefined)
  const ad = String(ent?.adi ?? ent?.adSoyad ?? '') || (index !== null ? `${index + 1}. ${NORMATIF.kapsamlar[kapsam].toLocaleLowerCase('tr-TR')}` : '')
  const toplamlar = secili.map((l) => hesaplaListe(l, veri.kayit?.[l.id], yolHizi)).filter((r) => r.islem > 0)
  const eklenebilir = tum.filter((l) => !secili.some((s) => s.id === l.id))
  return (
    <section className="kart mt-6 overflow-hidden" id={`normatif-${kurum ?? kapsam}-${index ?? 0}`}>
      <header className={cn('bg-white/60', acik && 'border-b border-krem-200')}>
        <button type="button" aria-expanded={acik} onClick={() => setAcik((v) => !v)}
          className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left hover:bg-krem/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-camgobegi/40">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span role="heading" aria-level={3} className="font-display text-lg font-semibold leading-tight text-lacivert">{sozler.baslik}</span>
              {secili.length > 1 && <Badge tone="gri">{secili.length} liste</Badge>}
            </span>
            <span className="mt-0.5 block text-xs text-gri">{ad ? <><b className="font-medium text-lacivert/80">{ad}</b> · </> : ''}{sozler.aciklama}</span>
          </span>
          {toplamlar.length > 0 && (
            <span className="flex flex-wrap items-center gap-1.5">
              {toplamlar.map((r) => <span key={r.liste.id} className="rounded-full border border-altin/60 bg-altin-100 px-2.5 py-0.5 text-xs text-bronz" title={r.liste.ad}>{r.liste.ad.length > 22 ? `${r.liste.ad.slice(0, 21)}…` : r.liste.ad}: <b className="font-mono">{fmt(r.toplam)}</b></span>)}
            </span>
          )}
          <span aria-hidden className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border border-krem-200 bg-white text-lacivert transition-transform', !acik && '-rotate-90')}><svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8l5 5 5-5" /></svg></span>
        </button>
      </header>
      {acik && (
        <div className="space-y-4 px-4 py-4">
          <ListeBaglantisi liste={kusurKimligi('normatif', cins)} metin="başlık ve açıklama" />
          {tum.length > 1 && (
            <div className="flex flex-wrap items-center gap-2" data-rehber="normatif-liste-ekle">
              <span className="etiket">Kural listeleri</span>
              {eklenebilir.length ? <Select options={eklenebilir.map((l) => ({ value: l.id, label: l.ad }))} value="" onChange={(id) => id && save({ ...veri, listeler: [...(veri.listeler ?? []), id] })} placeholder="+ liste ekle…" className="!w-80 !py-1 !text-xs" /> : <span className="text-xs text-gri">Tüm listeler ekli.</span>}
            </div>
          )}
          {!secili.length && <p className="rounded-lg bg-krem/60 p-3 text-sm text-gri">Olaya uyan kural listesini ekleyin{kapsam === 'surucu' ? ' (ör. Kavşaklarda sürücü normatif kuralları; motosiklet ya da park gerekiyorsa onları da)' : ''}.</p>}
          {secili.map((l) => (
            <ListeBolumu key={l.id} cins={cins} liste={l} kayit={veri.kayit?.[l.id] ?? {}} yolHizi={yolHizi} aracHiz={aracHiz} oneriler={oneriler[l.id]}
              onChange={(k) => save({ ...veri, listeler: veri.listeler ?? secili.map((x) => x.id), kayit: { ...(veri.kayit ?? {}), [l.id]: k } })}
              onRemove={tum.length > 1 ? () => save({ ...veri, listeler: (veri.listeler ?? []).filter((x) => x !== l.id) }) : undefined} />
          ))}
        </div>
      )}
    </section>
  )
}

/* ───────────── Rapor (A4) ───────────── */

export function normatifRaporVar(kapsam: NormatifKapsam, v: unknown): boolean {
  return cevapVar(normalizeVeri(kapsam, v))
}

const seviyeAdlariyla = (listOverrides?: Record<string, string[]>) => { const adlar = kusurMetni(listOverrides, 'normatif-seviye'); return (deger: number | undefined) => { const i = NORMATIF.seviyeler.findIndex((s) => s.deger === deger); return i < 0 ? '' : adlar[i] } }

/** Normatif kurallar rapor bloğunun biçimden bağımsız modeli (DOCX): NormatifRaporBlok ile aynı içerik. */
export function normatifRaporModeli(kapsam: NormatifKapsam, veri: unknown, yolHizi?: unknown, overrides?: Record<string, { ad?: string }>, listOverrides?: Record<string, string[]>): RaporBlok[] {
  const seviyeAdi = seviyeAdlariyla(listOverrides)
  const v = normalizeVeri(kapsam, veri)
  const out: RaporBlok[] = []
  for (const l of seciliListeler(kapsam, v, overrides as never).filter((l) => Object.values(v.kayit?.[l.id]?.cevaplar ?? {}).some(Boolean))) {
    const k = v.kayit?.[l.id] ?? {}
    const r = hesaplaListe(l, k, yolHizi)
    const rows = l.maddeler.filter((m) => !m.baslik && (k.cevaplar ?? {})[m.key])
    out.push({ tur: 'altbaslik', metin: `${l.baslik ? `${l.baslik} — ` : ''}${l.ad}` })
    if (k.sorumluKurum) out.push({ tur: 'paragraf', metin: [{ metin: 'Sorumlu kurum: ' }, { metin: String(k.sorumluKurum), kalin: true }] })
    out.push({ tur: 'tablo', basliklar: ['Normatif kural', ...(l.tur === 'olcekli' ? ['Seviye'] : []), 'Cevap', 'Puan'],
      satirlar: rows.map((m) => [m.metin, ...(l.tur === 'olcekli' ? [seviyeAdi((k.seviyeler ?? {})[m.key])] : []), String((k.cevaplar ?? {})[m.key] ?? ''), r.puanlar[m.key] ? fmt(r.puanlar[m.key]) : '']) })
    out.push({ tur: 'paragraf', metin: [{ metin: 'İşlem yapılan madde: ' }, { metin: String(r.islem), kalin: true }, { metin: ' · Kurala aykırı: ' }, { metin: String(r.aykiri), kalin: true }, { metin: ' · Kurala uyma: ' }, { metin: String(r.uyma), kalin: true },
      { metin: `${l.bant.tur === 'hiz' ? ` · Hız bandı: ${HIZ_BANTLARI[r.band]} km/s` : ''}${r.kd !== null ? ` · ${l.kd?.etiket ?? 'Kusur değeri'}: ${fmt(r.kd)}` : ''} · ` }, { metin: `Toplam ceza: ${fmt(r.toplam)}`, kalin: true }] })
    if (k.mutalaa) out.push({ tur: 'paragraf', metin: [{ metin: 'Mütalaa:', kalin: true }, { metin: ` ${k.mutalaa}` }] })
  }
  return out
}

export function NormatifRaporBlok({ kapsam, veri, yolHizi, overrides, listOverrides }: { listOverrides?: Record<string, string[]>; kapsam: NormatifKapsam; veri: unknown; yolHizi?: unknown; overrides?: Record<string, { ad?: string }> }) {
  const v = normalizeVeri(kapsam, veri)
  const seviyeAdi = seviyeAdlariyla(listOverrides)
  const cell = 'border border-black px-2 py-0.5'
  const listeler = seciliListeler(kapsam, v, overrides as never).filter((l) => Object.values(v.kayit?.[l.id]?.cevaplar ?? {}).some(Boolean))
  return (
    <div className="space-y-3 text-[11px]">
      {listeler.map((l) => {
        const k = v.kayit?.[l.id] ?? {}
        const r = hesaplaListe(l, k, yolHizi)
        const rows = l.maddeler.filter((m) => !m.baslik && (k.cevaplar ?? {})[m.key])
        return (
          <div key={l.id}>
            <h3 className="my-2 text-center text-xs font-bold">{l.baslik ? `${l.baslik} — ` : ''}{l.ad}</h3>
            {k.sorumluKurum && <p className="mb-1">Sorumlu kurum: <b>{k.sorumluKurum}</b></p>}
            <table className="w-full border-collapse"><thead><tr><th className={`${cell} text-left`}>Normatif kural</th>{l.tur === 'olcekli' && <th className={`${cell} w-20`}>Seviye</th>}<th className={`${cell} w-20`}>Cevap</th><th className={`${cell} w-14 text-right`}>Puan</th></tr></thead>
              <tbody>{rows.map((m) => <tr key={m.key}><td className={cell}>{m.metin}</td>{l.tur === 'olcekli' && <td className={`${cell} text-center`}>{seviyeAdi((k.seviyeler ?? {})[m.key])}</td>}<td className={`${cell} text-center`}>{(k.cevaplar ?? {})[m.key]}</td><td className={`${cell} text-right`}>{r.puanlar[m.key] ? fmt(r.puanlar[m.key]) : ''}</td></tr>)}</tbody></table>
            <p className="mt-1">İşlem yapılan madde: <b>{r.islem}</b> · Kurala aykırı: <b>{r.aykiri}</b> · Kurala uyma: <b>{r.uyma}</b>{l.bant.tur === 'hiz' ? ` · Hız bandı: ${HIZ_BANTLARI[r.band]} km/s` : ''}{r.kd !== null ? ` · ${l.kd?.etiket ?? 'Kusur değeri'}: ${fmt(r.kd)}` : ''} · <b>Toplam ceza: {fmt(r.toplam)}</b></p>
            {k.mutalaa && <p className="mt-1 whitespace-pre-line"><b>Mütalaa:</b> {k.mutalaa}</p>}
          </div>
        )
      })}
    </div>
  )
}
