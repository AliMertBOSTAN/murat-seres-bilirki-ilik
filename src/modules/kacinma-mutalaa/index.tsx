import { surucununAraci } from '@/engine/aracSurucu'
import { useMemo } from 'react'
import { KACINMA_ANAHTAR, normatifOzeti, type KacinmaKisi } from '@/modules/sorumluluk/compute'
import { useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import type { ModuleDefinition, ModuleManifest } from '../types'
import { aracFrenIzi, aracHizi } from '@/engine/aracOlcu'
import { kacinmaTespitleri, kurumTemeli, tespitKusurlari } from '../kurum-tespit/kusur'
import { kacinmaOlcusu, computeSurucuKacinma, computeKurumKacinma, kurumCarpanlari, KURUM_CARPANLARI } from './compute'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { PageHeader, Field, TextInput, TextArea, Select, Badge, Segmented } from '@/ui/primitives'
import { formatNumberTR } from '@/engine/excel-compat'
import { CONSTANTS } from '@/content'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { kusurKimligi, kusurMetni, kusurSozleri } from '@/lib/kusurMetinleri'
import { Link, useParams } from 'react-router-dom'
import { surucuNormatifBagi, kisaMadde } from './normatifBag'
import { KacinmaReportSection, kacinmaRaporBloklari, kacinmaRaporModeli } from './ReportSection'

export const manifest: ModuleManifest = {
  id: 'kacinma-mutalaa', name: 'Kazadan Kaçınma ve Kusur', version: '1.0.0', kind: 'compute',
  description: 'Sürücü hız hesabı (V = ((y×3600)/t)/1000), 5 kaçınma senaryosu puanlaması, kurum/kuruluş kaçınma çarpanları.',
  inputs: [
    { key: 'suruculer[].aldigiYol', from: 'modules.kacinma-mutalaa.suruculer[].aldigiYol', required: true, fallback: 'manual' },
    { key: 'suruculer[].yolunZamani', from: 'modules.kacinma-mutalaa.suruculer[].yolunZamani', required: true, fallback: 'manual' },
    { key: 'suruculer[].temelKusurPuani', from: 'modules.sorumluluk.surucu[].puan', required: true, fallback: 'manual' },
    { key: 'plaka[]', from: 'araclar[].plaka', required: false }, { key: 'surucuAdi[]', from: 'suruculer[].adi', required: false },
  ],
  outputs: [{ key: 'suruculer[].hizKmS', label: 'Aracın hızı', unit: 'km/s' }, { key: 'suruculer[].hizMS', label: 'Saniyede aldığı yol', unit: 'm/s' }, { key: 'suruculer[].senaryolar[].durum', label: 'Kaçınma durumu' }, { key: 'suruculer[].toplamKusur', label: 'Kusur puanı' }, { key: 'kurumlar[].kusur', label: 'Kurum kusur puanı' }],
  pages: [{ route: '/modul/kacinma', title: 'Kazadan Kaçınma', sheetName: '19' }],
  reportSections: [{ id: 'kacinma', title: 'Kazadan Kaçınma Hesaplaması (Mütalaa)', after: 'yaya' }],
  goldenTests: 'tests/golden/core-sample.test.ts',
}

export interface SurucuK { aldigiYol?: number | string; yolunZamani?: number | string; temelKusurPuani?: number | string; senaryoPuanlari?: (number | null)[]; senaryoMutealalari?: string[]; muteala?: string; sonucMuteala?: string; frenIzi?: string }
interface KurumK { /** yoksa kurum */ tur?: 'kurum' | 'kurulus'; kurum?: string; sube?: string; zilyetlik?: string; temelKusur?: number | string; bilgiSuresi?: string; senaryoPuani?: number | null; senaryoIndex?: number; muteala?: string }
export interface KacinmaData { yolHizi?: number | string; kavsakHizi?: number | string; suruculer?: SurucuK[]; yayalar?: SurucuK[]; yolcular?: SurucuK[]; kurumlar?: KurumK[] }

/** Kurum senaryolarının puanları (adları ve açıklamaları lib/kusurMetinleri'nden, kurum ve kuruluş için ayrı) */
const KURUM_PUANLARI = (CONSTANTS as { kacinma: { kurumSenaryolar: { puan: number | string }[] } }).kacinma.kurumSenaryolar.map((s) => s.puan)

const ALT_AD: Record<string, string> = { surucu: 'Sürücü', yaya: 'Yaya', yolcu: 'Yolcu', kurum: 'Kurum', kurulus: 'Kuruluş' }

function KacinmaPage() {
  // Alt sayfa (/modul/kacinma/yaya …); yoksa bütün taraflar
  const { kisi } = useParams()
  const alt = kisi && kisi in ALT_AD ? kisi : null
  const goster = (t: string) => !alt || alt === t
  const sonraki = useSonrakiRaporBolumu(alt ? `/modul/kacinma/${alt}` : '/modul/kacinma')
  const c = useCaseStore((s) => s.caseData)
  const setModuleData = useCaseStore((s) => s.setModuleData)
  const settings = useSettingsStore((s) => s.settings)
  const ov = settings.listOverrides, sozler = kusurSozleri(ov, 'kacinma-sayfa')
  const data = (c.modules['kacinma-mutalaa'] ?? {}) as KacinmaData
  const suruculer: SurucuK[] = data.suruculer?.length ? data.suruculer : c.suruculer.map(() => ({}))
  const kurumlar: KurumK[] = data.kurumlar ?? []
  const tespitler = useMemo(() => kacinmaTespitleri(kurumlar, tespitKusurlari(c, settings), c), [c, settings]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (patch: Partial<KacinmaData>) => setModuleData('kacinma-mutalaa', { ...data, suruculer, kurumlar, ...patch })
  const setS = (i: number, p: Partial<SurucuK>) => { const next = suruculer.map((s, j) => (j === i ? { ...s, ...p } : s)); save({ suruculer: next }) }
  const setK = (i: number, p: Partial<KurumK>) => { const next = kurumlar.map((k, j) => (j === i ? { ...k, ...p } : k)); save({ kurumlar: next }) }
  // Temel kusur puanı (19!AR12 ← SRNK!AS47): boşsa sürücünün uygulamadaki normatif kural toplamı
  const normatifTemel = useMemo(() => c.suruculer.map((_, i) => normatifOzeti(c, 'surucu', i, settings).toplam), [c, settings])
  const temelOf = (s: SurucuK, i: number) => (s.temelKusurPuani === undefined || s.temelKusurPuani === '' || s.temelKusurPuani === null ? normatifTemel[i] : Number(s.temelKusurPuani))
  // Normatif kurallar ↔ kaçınma senaryoları (normatifBag.ts): ihlal puanlarının senaryolara dağılımı ve puan önerisi
  const baglar = useMemo(() => c.suruculer.map((_, i) => surucuNormatifBagi(c, i, settings)), [c, settings])
  const olculer = useMemo(() => suruculer.map((s, i) => kacinmaOlcusu(s, c.suruculer[i])), [suruculer, c.suruculer])
  const results = useMemo(() => suruculer.map((s, i) => computeSurucuKacinma({ aldigiYol: olculer[i].y, yolunZamani: olculer[i].t, temelKusurPuani: temelOf(s, i), senaryoPuanlari: s.senaryoPuanlari ?? [] }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })), [suruculer, olculer, settings.duzeltmeler.kacinmaCarpan, normatifTemel]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader sheet="19" title={`Kazadan Kaçınma Senaryoları${alt ? ` — ${ALT_AD[alt]}` : ''}`} subtitle={<>{sozler.aciklama}<ListeBaglantisi liste={kusurKimligi('kacinma-sayfa')} /></>} next={sonraki} />
      <div className="mb-4 grid gap-3 sm:grid-cols-4" data-rehber="kacinma-hizlar">
        <Field label="Yolun hızı (mahal) km" source="19!M8"><TextInput type="number" value={data.yolHizi ?? ''} onChange={(v) => save({ yolHizi: v })} placeholder={String(c.kazaYeri.azamiHiz ?? '')} /></Field>
        <Field label="Yolun kavşak hızı km" source="19!AB8"><TextInput type="number" value={data.kavsakHizi ?? ''} onChange={(v) => save({ kavsakHizi: v })} /></Field>
        <div className="sm:col-span-2 text-xs text-gri self-end">Formül: <code>V = ((Tt × y) / t) / m</code>, Tt=3600 s, m=1000. Senaryo kusuru: temel kusur puanı / 5 × çarpan {settings.duzeltmeler.kacinmaCarpan ? '(düzeltilmiş: puan)' : '(eşleme: 1→5, 2→2, 3→3, 4→4)'}.</div>
      </div>

      {goster('surucu') && suruculer.map((s, i) => {
        const r = results[i], o = olculer[i], arac = c.araclar[surucununAraci(c, i) ?? -1], hiz = aracHizi(arac), fren = aracFrenIzi(arac)
        return (
          <section key={i} className="kart mb-5 p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-lacivert">{i + 1}. Sürücü <span className="text-sm font-normal text-gri">{String(c.suruculer[i]?.adi ?? '')} · {String(c.araclar[surucununAraci(c, i) ?? -1]?.plaka ?? '')}</span></h3>
              <div className="flex items-center gap-3 text-sm"><Badge tone="cam">V = {r.hizKmS === '' ? '—' : formatNumberTR(r.hizKmS, 2)} km/s</Badge>{hiz !== undefined && <Badge tone="gri">Veri Girişi'ndeki hız: {formatNumberTR(hiz, 1)} km/s</Badge>}<Badge tone="cam">{r.hizMS === '' ? '—' : formatNumberTR(r.hizMS, 2)} m/s</Badge><Badge tone="altin">Kusur: {formatNumberTR(r.toplamKusur, 2)}</Badge></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Aldığı yol y (m)" source="19!R10 ← ZMN5"><TextInput type="number" step="0.01" value={s.aldigiYol ?? ''} onChange={(v) => setS(i, { aldigiYol: v })} placeholder={o.kamera ? `kameradan: ${formatNumberTR(o.y!, 2)}` : ''} /></Field>
              <Field label="Yolun zamanı t (s)" source="19!V10 ← ZMN5"><TextInput type="number" step="0.01" value={s.yolunZamani ?? ''} onChange={(v) => setS(i, { yolunZamani: v })} placeholder={o.kamera ? `kameradan: ${formatNumberTR(o.t!, 2)}` : ''} /></Field>
              <Field label="Temel kusur puanı AR12" source="19!AR12 ← SRNK!AS47" hint={normatifTemel[i] !== null ? `Boşsa normatif kurallardan: ${normatifTemel[i]!.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}` : 'Normatif kurallar doldurulunca otomatik gelir'}><TextInput type="number" value={s.temelKusurPuani ?? ''} onChange={(v) => setS(i, { temelKusurPuani: v })} placeholder={normatifTemel[i] !== null ? String(normatifTemel[i]) : ''} /></Field>
              <Field label="Fren izi" source="19!AN10"><TextInput value={s.frenIzi ?? ''} onChange={(v) => setS(i, { frenIzi: v })} placeholder={fren ? `Veri Girişi: ${formatNumberTR(fren, 2)} m` : 'Fren izi yok'} /></Field>
            </div>
            <Field label="Sürücü mütalaası" className="mt-3" source="19!G11"><TextArea value={s.muteala ?? ''} onChange={(v) => setS(i, { muteala: v })} /></Field>
            <NormatifOzet bag={baglar[i]} index={i} puanlar={s.senaryoPuanlari ?? []} onUygula={(p) => setS(i, { senaryoPuanlari: p })} />
            <div className="tablo-kap"><table className="mt-3 w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-gri"><tr><th className="py-1 pr-2">SN</th><th className="pr-2">Kaçınma manevrası<ListeBaglantisi liste={kusurKimligi('senaryo', 'surucu')} /></th><th className="pr-2">Puan (0–5)</th><th className="pr-2">Durum</th><th className="pr-2 text-right">Kusur</th><th className="pr-2">Normatif dayanak</th><th>Mütalaa</th></tr></thead>
              <tbody>{kusurMetni(settings.listOverrides, 'senaryo', 'surucu').map((ad, k) => (
                <tr key={k} className="border-t border-krem-200 align-top">
                  <td className="py-1 pr-2">{k + 1}</td><td className="pr-2">{ad}</td>
                  <td className="pr-2"><Segmented options={['0', '1', '2', '3', '4', '5']} value={String(s.senaryoPuanlari?.[k] ?? 0)} onChange={(v) => { const p = [...(s.senaryoPuanlari ?? [0, 0, 0, 0, 0])]; p[k] = v === '' ? 0 : Number(v); setS(i, { senaryoPuanlari: p }) }} size="xs" /></td>
                  <td className="pr-2 text-xs font-semibold">{r.senaryolar[k]?.durum}</td>
                  <td className="pr-2 text-right font-mono text-xs">{formatNumberTR(Number(r.senaryolar[k]?.kusur || 0), 1)}</td>
                  <td className="pr-2 text-xs" data-testid={`kacinma-normatif-${i}-${k}`}>{(() => {
                    const n = baglar[i]?.senaryolar[k]
                    if (!n?.maddeler.length) return <span className="text-gri">—</span>
                    const mevcut = Number(s.senaryoPuanlari?.[k] ?? 0)
                    return <span className="block min-w-[9rem]" title={n.maddeler.map((m) => `• ${kisaMadde(m.metin, 110)} (${formatNumberTR(m.puan / m.senaryolar.length, 1)})`).join('\n')}>
                      <b>{n.maddeler.length} madde</b> · {formatNumberTR(n.puan, 1)} puan <span className="text-gri">(%{formatNumberTR(n.pay * 100, 0)})</span>
                      {n.oneri !== null && n.oneri !== mevcut && <button type="button" className="ml-1 rounded border border-camgobegi/50 px-1.5 text-[11px] text-camgobegi hover:bg-camgobegi-100" onClick={() => { const p = [...(s.senaryoPuanlari ?? [0, 0, 0, 0, 0])]; p[k] = n.oneri!; setS(i, { senaryoPuanlari: p }) }}>öneri {n.oneri} · uygula</button>}
                    </span>
                  })()}</td>
                  <td><TextInput value={s.senaryoMutealalari?.[k] ?? ''} onChange={(v) => { const m = [...(s.senaryoMutealalari ?? ['', '', '', '', ''])]; m[k] = v; setS(i, { senaryoMutealalari: m }) }} className="!py-1 !text-xs" /></td>
                </tr>
              ))}</tbody>
            </table></div>
            <Field label="Sonuç mütalaası" className="mt-3" source="19!F18"><TextArea value={s.sonucMuteala ?? ''} onChange={(v) => setS(i, { sonucMuteala: v })} /></Field>
            <p className="mt-2 text-[11px] text-gri">{r.provenance.map((p) => `${p.step}: ${p.detail}`).join(' · ')}</p>
          </section>
        )
      })}

      {(['yaya', 'yolcu'] as const).filter(goster).map((tur) => c[KACINMA_ANAHTAR[tur]].length
        ? c[KACINMA_ANAHTAR[tur]].map((_, i) => <KisiKacinma key={`${tur}-${i}`} tur={tur} i={i} data={data} save={save} />)
        : alt && <p key={tur} className="kart mb-5 p-5 text-sm text-gri">Dosyada {ALT_AD[tur].toLocaleLowerCase('tr-TR')} kaydı yok; Veri Girişi'nden ekleyince senaryoları burada açılır.</p>)}

      {(goster('kurum') || goster('kurulus')) && <section className="kart p-5" data-rehber="kacinma-kurum">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-semibold text-lacivert">Sorumlu {alt === 'kurum' ? 'kurum' : alt === 'kurulus' ? 'kuruluş' : 'kurum / kuruluş'} kaçınmaları</h3>
          <div className="flex gap-2">{(['kurum', 'kurulus'] as const).filter(goster).map((t) => <button key={t} className="btn-outline !py-1 text-xs" onClick={() => save({ kurumlar: [...kurumlar, { tur: t, bilgiSuresi: 'Belirsiz' }] })}>+ {ALT_AD[t]} ekle</button>)}</div></div>
        {!kurumlar.some((k) => goster(k.tur ?? 'kurum')) && <p className="text-sm text-gri">{sozler.kurumBos}</p>}
        {kurumlar.map((k, i) => {
          if (!goster(k.tur ?? 'kurum')) return null
          const r = computeKurumKacinma({ temelKusur: kurumTemeli(k, tespitler[i]), bilgiSuresi: k.bilgiSuresi, senaryoPuani: k.senaryoPuani ?? null, carpanlar: kurumCarpanlari(settings) }, { duzeltilmisAnlam: settings.duzeltmeler.kurumAnlam })
          return (
            <div key={i} className="mb-3 rounded-lg border border-krem-200 p-3">
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label={k.tur === 'kurulus' ? 'Sorumlu kuruluş' : 'Sorumlu kurum'} source="19!J85"><TextInput value={k.kurum ?? ''} onChange={(v) => setK(i, { kurum: v })} /></Field>
                <Field label="Şube / zilyetlik" source="19!J86, B87"><TextInput value={k.sube ?? ''} onChange={(v) => setK(i, { sube: v })} /></Field>
                <Field label="Temel kusur O" source="19!O87 ← İŞRNK/BRYR" hint={tespitler[i] ? `Boşsa ${tespitler[i]!.taraf === 'kurulus' ? 'Kuruluşlar' : 'Kurumlar'} tespitinden: ${formatNumberTR(tespitler[i]!.puan, 1)}` : undefined}><TextInput type="number" placeholder={tespitler[i] ? formatNumberTR(tespitler[i]!.puan, 1) : undefined} value={k.temelKusur ?? ''} onChange={(v) => setK(i, { temelKusur: v })} /></Field>
                <Field label="Bilgi süresi" source="19!AQ86"><Select options={['Belirsiz', ...Object.keys(KURUM_CARPANLARI)]} value={k.bilgiSuresi ?? 'Belirsiz'} onChange={(v) => setK(i, { bilgiSuresi: v })} /></Field>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-[9rem_1fr_auto]">
                <Select aria-label="Kurum / kuruluş türü" options={[{ value: 'kurum', label: 'Kurum' }, { value: 'kurulus', label: 'Kuruluş' }]} value={k.tur ?? 'kurum'} onChange={(v) => setK(i, { tur: v === 'kurulus' ? 'kurulus' : 'kurum' })} />
                <Select options={kusurMetni(ov, 'kurum-senaryo', k.tur ?? 'kurum').map((ad, j) => ({ value: String(j), label: `${KURUM_PUANLARI[j]} — ${ad}` }))} value={k.senaryoIndex !== undefined ? String(k.senaryoIndex) : ''} onChange={(v) => { const j = v === '' ? undefined : Number(v); setK(i, { senaryoIndex: j, senaryoPuani: j === undefined ? null : Number(KURUM_PUANLARI[j]) || 0 }) }} placeholder="Kaçınma senaryosu" />
                <div className="flex items-center gap-2 text-sm"><Badge tone="altin">AR = {formatNumberTR(r.AR, 1)}</Badge><Badge tone={r.durum === 'KAZADAN KAÇINMA' ? 'kirmizi' : 'gri'}>{r.durum || '—'}</Badge><Badge tone="cam">Kusur {formatNumberTR(r.kusur, 1)}</Badge></div>
              </div>
              <p className="mt-1 text-[11px] text-gri" data-testid={`kurum-senaryo-${i}`}>{k.senaryoIndex !== undefined && kusurMetni(ov, 'kurum-senaryo-aciklama', k.tur ?? 'kurum')[k.senaryoIndex]}<ListeBaglantisi liste={kusurKimligi('kurum-senaryo', k.tur ?? 'kurum')} metin="senaryolar" /><ListeBaglantisi liste={kusurKimligi('kurum-senaryo-aciklama', k.tur ?? 'kurum')} metin="açıklamalar" /></p>
              <TextArea className="mt-2" value={k.muteala ?? ''} onChange={(v) => setK(i, { muteala: v })} placeholder={sozler.kurumOrnek} />
              <p className="mt-1 text-[11px] text-amber-800">⚠ Kurum satırlarında puan anlamı sürücünün tersidir (0 = kaçınabilirdi, 5 = kaçınamazdı). {settings.duzeltmeler.kurumAnlam ? 'Düzeltilmiş anlam uygulanıyor.' : 'Kaynak tablodaki anlam uygulanıyor.'}</p>
            </div>
          )
        })}
      </section>}
    </div>
  )
}

/** Yaya / yolcu kaçınma senaryoları: sürücüyle aynı hesap; temel puan boşsa kişinin normatif kural toplamı */
function KisiKacinma({ tur, i, data, save }: { tur: Exclude<KacinmaKisi, 'surucu'>; i: number; data: KacinmaData; save: (p: Partial<KacinmaData>) => void }) {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const anahtar = KACINMA_ANAHTAR[tur]
  const s = data[anahtar]?.[i] ?? {}
  const set = (p: Partial<SurucuK>) => save({ [anahtar]: c[anahtar].map((_, j) => ({ ...(data[anahtar]?.[j] ?? {}), ...(j === i ? p : {}) })) })
  const normatif = useMemo(() => normatifOzeti(c, tur, i, settings).toplam, [c, tur, i, settings])
  const temel = s.temelKusurPuani === undefined || s.temelKusurPuani === '' ? normatif : Number(s.temelKusurPuani)
  const r = computeSurucuKacinma({ aldigiYol: Number(s.aldigiYol), yolunZamani: Number(s.yolunZamani), temelKusurPuani: temel, senaryoPuanlari: s.senaryoPuanlari ?? [] }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })
  const dizi = <T,>(a: T[] | undefined, k: number, v: T, bos: T): T[] => Array.from({ length: 5 }, (_, j) => (j === k ? v : a?.[j] ?? bos))
  return (
    <section className="kart mb-5 p-5" data-testid={`kacinma-${tur}-${i}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-lacivert">{i + 1}. {ALT_AD[tur]} <span className="text-sm font-normal text-gri">{String((c[anahtar][i] as Record<string, unknown> | undefined)?.adSoyad ?? '')}</span></h3>
        <div className="flex items-center gap-3 text-sm"><Badge tone="cam">V = {r.hizKmS === '' ? '—' : formatNumberTR(r.hizKmS, 2)} km/s</Badge><Badge tone="altin">Kusur: {formatNumberTR(r.toplamKusur, 2)}</Badge></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Aldığı yol y (m)"><TextInput type="number" step="0.01" value={s.aldigiYol ?? ''} onChange={(v) => set({ aldigiYol: v })} /></Field>
        <Field label="Yolun zamanı t (s)"><TextInput type="number" step="0.01" value={s.yolunZamani ?? ''} onChange={(v) => set({ yolunZamani: v })} /></Field>
        <Field label="Temel kusur puanı" hint={normatif !== null ? `Boşsa normatif kurallardan: ${formatNumberTR(normatif, 1)}` : 'Normatif kurallar doldurulunca otomatik gelir'}><TextInput type="number" value={s.temelKusurPuani ?? ''} onChange={(v) => set({ temelKusurPuani: v })} placeholder={normatif !== null ? String(normatif) : ''} /></Field>
      </div>
      <Field label={`${ALT_AD[tur]} mütalaası`} className="mt-3"><TextArea value={s.muteala ?? ''} onChange={(v) => set({ muteala: v })} /></Field>
      <div className="tablo-kap"><table className="mt-3 w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wider text-gri"><tr><th className="py-1 pr-2">SN</th><th className="pr-2">Kaçınma manevrası<ListeBaglantisi liste={kusurKimligi('senaryo', tur)} /></th><th className="pr-2">Puan (0–5)</th><th className="pr-2">Durum</th><th className="pr-2 text-right">Kusur</th><th>Mütalaa</th></tr></thead>
        <tbody>{kusurMetni(settings.listOverrides, 'senaryo', tur).map((ad, k) => (
          <tr key={k} className="border-t border-krem-200 align-top">
            <td className="py-1 pr-2">{k + 1}</td><td className="pr-2">{ad}</td>
            <td className="pr-2"><Segmented options={['0', '1', '2', '3', '4', '5']} value={String(s.senaryoPuanlari?.[k] ?? 0)} onChange={(v) => set({ senaryoPuanlari: dizi<number | null>(s.senaryoPuanlari, k, Number(v) || 0, 0) })} size="xs" /></td>
            <td className="pr-2 text-xs font-semibold">{r.senaryolar[k]?.durum ?? 'KAZADAN KAÇINAMAZ'}</td>
            <td className="pr-2 text-right font-mono text-xs">{formatNumberTR(Number(r.senaryolar[k]?.kusur || 0), 1)}</td>
            <td><TextInput value={s.senaryoMutealalari?.[k] ?? ''} onChange={(v) => set({ senaryoMutealalari: dizi(s.senaryoMutealalari, k, v, '') })} className="!py-1 !text-xs" /></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Field label="Sonuç mütalaası" className="mt-3"><TextArea value={s.sonucMuteala ?? ''} onChange={(v) => set({ sonucMuteala: v })} /></Field>
    </section>
  )
}


/** Sürücünün normatif ihlalleri ve kaçınma senaryolarına dağılımı (öneri bilirkişi onayıyla uygulanır) */
function NormatifOzet({ bag, index, puanlar, onUygula }: { bag: ReturnType<typeof surucuNormatifBagi> | undefined; index: number; puanlar: (number | null)[]; onUygula: (p: number[]) => void }) {
  if (!bag || !bag.ihlaller.length) return (
    <p className="mt-3 rounded-lg bg-krem/60 px-3 py-2 text-xs text-gri" data-testid={`kacinma-normatif-yok-${index}`}>Bu sürücü için normatif kural ihlali işaretlenmemiş. <Link className="text-camgobegi underline" to={`/analiz/normatif/surucu#normatif-surucu-${index}`}>Normatif Kurallar › Sürücü</Link> doldurulunca ihlal puanları kaçınma senaryolarına dağıtılır ve senaryo puanı önerilir.</p>
  )
  const oneriler = bag.senaryolar.map((s, k) => s.oneri ?? Number(puanlar[k] ?? 0))
  const farkli = bag.senaryolar.some((s, k) => s.oneri !== null && s.oneri !== Number(puanlar[k] ?? 0))
  return (
    <div className="mt-3 rounded-lg border border-camgobegi/30 bg-camgobegi-100/30 px-3 py-2 text-xs" data-testid={`kacinma-normatif-ozet-${index}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span><b className="text-lacivert">Normatif kurallar:</b> {bag.ihlaller.length} madde ihlal, {formatNumberTR(bag.toplam, 1)} ihlal puanı (listelerin kusur dereceli toplamı temel kusur puanına gelir). Puanlar maddenin eşlendiği kaçınma senaryolarına dağıtılır; tablodaki "Normatif dayanak" sütunu payı ve önerilen senaryo puanını gösterir.{bag.eslesmeyen.length > 0 && ` Senaryoya bağlanmayan ${bag.eslesmeyen.length} madde (genel davranış) yalnız temel puanda kalır.`}</span>
        {farkli && <button type="button" className="btn-outline !py-0.5 text-xs" onClick={() => onUygula(oneriler)}>Önerileri uygula</button>}
      </div>
    </div>
  )
}

export const kacinmaModule: ModuleDefinition = { manifest, Page: KacinmaPage, ReportSection: KacinmaReportSection, reportBloklari: kacinmaRaporBloklari, raporModeli: kacinmaRaporModeli }
