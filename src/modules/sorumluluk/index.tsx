/** Kusur Oranları ve Mütalaa modülü (eski adı: Sorumluluk Puanlaması) — bilirkişi incelemesi ve oran (Trafik Kazası Bilirkişiliği 001.xlsb: TKSR / SKKİ / KŞDZ / KNAT). */
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AyniKurum } from '../kurum-tespit/AyniKurum'
import { PuanHesabi } from '../kurum-tespit/puan'
import { TARAF_AYARI } from '../kurum-tespit/veri'
import type { ModuleDefinition, ModuleManifest } from '../types'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, Field, PageHeader, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'
import { useAllResults } from '@/engine/selectors'
import { cardRoute } from '@/engine/routes'
import { SUCUN_NEVI_YOLU, useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { HAREKET_GRUPLARI, kusurKimligi, kusurMetni, kusurSozleri } from '@/lib/kusurMetinleri'
import { kusurGirildi, siniflar, sorumlulukHesapla, yuzdeYuvarla, type EkTaraf, type SorumlulukVeri, type Taraf, type TarafGirdi } from './compute'
import { SorumlulukReportSection, sorumlulukRaporModeli } from './ReportSection'

export const manifest: ModuleManifest = {
  id: 'sorumluluk', name: 'Tespit, Kanaat ve Kusur Oranları', version: '1.0.0', kind: 'compute',
  description: 'Normatif kural puanları ve kazadan kaçınma sonucundan taraf başına kusur puanı; suçun nevi ve kaza hareketleri çarpanı, şiddet düzeyi, bilirkişi kanaati ve kusur oranları (ASLİ / TALİ). Rapora eklenebilir.',
  inputs: [
    { key: 'normatif[]', from: 'suruculer[].normatif', required: false, fallback: 'manual' },
    { key: 'kacinma', from: 'modules.kacinma-mutalaa', required: false, fallback: 'manual' },
  ],
  outputs: [{ key: 'taraf[].AA', label: 'Kanaat puanı' }, { key: 'taraf[].oran', label: 'Kusur oranı', unit: '%' }, { key: 'taraf[].etiket', label: 'Kusur durumu' }],
  dependsOn: [{ id: 'kacinma-mutalaa', version: '1' }],
  pages: [{ route: '/modul/sorumluluk', title: 'Tespit, Kanaat ve Kusur Oranları', sheetName: 'TKSR · SKKİ · KŞDZ · KNAT' }],
  settingsSchema: 'sorumluluk{carpanKatsayisi, carpanKullan (AP7), kdKullan (AQ7), siddetAgirlikli (AO7)}',
  reportSections: [{ id: 'sorumluluk', title: 'Kusur Oranları ve Mütalaa', after: 'sonuc-oncesi' }],
  goldenTests: 'tests/golden/sorumluluk.test.ts',
}

const f = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString('tr-TR', { maximumFractionDigits: d }))
const ETIKET_TON: Record<string, 'kirmizi' | 'altin' | 'gri' | 'yesil'> = { 'ASLİ KUSUR': 'kirmizi', KUSURSUZ: 'yesil' }

function useVeri() {
  const c = useCaseStore((s) => s.caseData)
  const setModuleData = useCaseStore((s) => s.setModuleData)
  const veri = (c.modules.sorumluluk ?? {}) as SorumlulukVeri
  const kaydet = (p: Partial<SorumlulukVeri>) => setModuleData('sorumluluk', { ...veri, ...p })
  const tarafKaydet = (key: string, p: Partial<TarafGirdi>) => kaydet({ taraflar: { ...(veri.taraflar ?? {}), [key]: { ...(veri.taraflar?.[key] ?? {}), ...p } } })
  return { c, veri, kaydet, tarafKaydet }
}

function Olcek({ value, onChange, etiketler, aria }: { value: number | null | undefined; onChange: (v: number | null) => void; etiketler: string[]; aria: string }) {
  return (
    <div className="seg !flex-wrap" role="group" aria-label={aria}>
      {[5, 4, 3, 2, 1].map((p, i) => <button key={p} type="button" aria-pressed={value === p} title={etiketler[i]} onClick={() => onChange(value === p ? null : p)} className="!px-2 !py-0.5 text-[11px]">{p} · {etiketler[i]}</button>)}
    </div>
  )
}

function TarafDetay({ t }: { t: Taraf }) {
  const { tarafKaydet } = useVeri()
  const ov = useSettingsStore((s) => s.settings.listOverrides)
  const m = kusurSozleri(ov, 'kanaat-sayfa')
  const g = t.girdi
  const set = (p: Partial<TarafGirdi>) => tarafKaydet(t.key, p)
  return (
    <div className="space-y-4" data-taraf-detay={t.key}>
      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-lg bg-krem p-2 text-xs"><div className="etiket">Normatif toplam (N)</div><div className="font-mono text-base text-lacivert">{f(t.N)}</div><div className="text-[10px] text-gri">SRNK (1+KD)·ΣP</div></div>
        <div className="rounded-lg bg-krem p-2 text-xs"><div className="etiket">Kaçınma / taban puanı (S)</div><div className="font-mono text-base text-lacivert">{f(t.S)}</div><div className="text-[10px] text-gri">{t.Skaynak}</div></div>
        {t.tur === 'yaya' || t.tur === 'ek'
          ? <Field label="Puan S (elle)" hint={t.tur === 'yaya' ? 'Boşsa yaya normatif toplamı' : 'Bu taraf için hesap tabanı'}><TextInput inputMode="decimal" value={g.S ?? ''} onChange={(v) => set({ S: v === '' ? null : Number(v.replace(',', '.')) })} aria-label="Puan S" /></Field>
          : <div className="rounded-lg bg-krem p-2 text-xs"><div className="etiket">Çarpan (Ç)</div><div className="font-mono text-base text-lacivert">{f(t.carpan, 3)}</div><div className="text-[10px] text-gri">ORT(suçun nevi, kaza hareketleri) × katsayı</div></div>}
        <Field label="Kusur değeri KD" hint={`Kaynak: ${t.kdKaynak}`}><TextInput inputMode="decimal" value={g.kd ?? ''} onChange={(v) => set({ kd: v === '' ? null : Number(v.replace(',', '.')) })} placeholder={t.kd !== null ? String(t.kd).replace('.', ',') : '—'} aria-label="Kusur değeri" /></Field>
      </div>
      {t.uyarilar.map((u, i) => <p key={i} className="rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900">⚠ {u}</p>)}

      <p className="text-xs text-gri">Suçun nevi: <b>{t.sn ?? '—'}</b> puan{t.sinif ? ` (${t.sinif})` : ''} · Kaza hareketleri: <b>{t.kh ?? '—'}</b> puan. <Link className="text-camgobegi underline" to={SUCUN_NEVI_YOLU}>Suçun Nevi ve Kaza Hareketleri</Link> sayfasında doldurulur.</p>

      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Kanaat düzeltmesi W (−20 … +20 %)" hint={kusurSozleri(ov, 'kanaat-rapor').hakim + ' (+ puanı azaltır, − artırır)'} liste={kusurKimligi('kanaat-rapor')}>
          <TextInput type="number" min={-20} max={20} step={1} value={g.W ?? ''} onChange={(v) => set({ W: v === '' ? null : Math.max(-20, Math.min(20, Number(v))) })} aria-label="Kanaat düzeltmesi" />
        </Field>
        <Field label="Kazanın şiddet düzeyindeki etkenlik (KŞDZ)" hint={m.siddetIpucu} liste={kusurKimligi('kanaat-sayfa')}>
          <TextInput type="number" min={0} max={25} value={g.siddet ?? ''} onChange={(v) => set({ siddet: v === '' ? null : Number(v) })} placeholder="0–25" aria-label="Şiddet düzeyi" />
        </Field>
        <div className="self-end"><Toggle checked={g.dahil ?? true} onChange={(v) => set({ dahil: v })} label={<span className="text-xs">Bu taraf değerlendirmeye dahil</span>} /></div>
      </div>
      {t.tespit?.kayitlar.map(({ taraf, id }) => <PuanHesabi key={id} taraf={taraf} id={id} metneEkle={(cumle) => set({ muteala: [String(g.muteala ?? '').trim(), cumle].filter(Boolean).join(' ') })} />)}
      <Field label="Taraf mütalaası (rapora girer)" liste={kusurKimligi('mutalaa-ornek')}><TextArea rows={3} value={g.muteala ?? ''} onChange={(v) => set({ muteala: v })} placeholder={kusurSozleri(ov, 'mutalaa-ornek')[t.cins]} /></Field>
    </div>
  )
}

/** Taraf başına suçun nevi soruları ve kaza hareketleri */
function NeviDetay({ t }: { t: Taraf }) {
  const { tarafKaydet } = useVeri()
  const g = t.girdi
  const set = (p: Partial<TarafGirdi>) => tarafKaydet(t.key, p)
  // Metinler tarafa göre ayrıdır (lib/kusurMetinleri); cevaplar sıra ve kodla saklandığından yazı değişince bozulmaz
  const ov = useSettingsStore((s) => s.settings.listOverrides)
  const kalem = (grup: string, metin?: string) => <ListeBaglantisi liste={kusurKimligi(grup, t.cins)} metin={metin} />
  const sorular = kusurMetni(ov, 'nevi-soru', t.cins), hareket = kusurSozleri(ov, 'hareket', t.cins), m = kusurSozleri(ov, 'nevi-metin', t.cins)
  const olcekKH = kusurMetni(ov, 'hareket-olcek', t.cins), neviOlcek = kusurMetni(ov, 'nevi-olcek'), deliller = kusurMetni(ov, 'delil', t.cins)
  return (
    <div className="space-y-4" data-taraf-detay={t.key}>
      <details className="rounded-lg border border-krem-200 p-3" open>
        <summary className="cursor-pointer text-sm font-semibold text-lacivert">{m.nevi} — {t.sn ?? '—'} puan {t.sinif && <Badge tone="altin" className="ml-1">{t.sinif}</Badge>}</summary>
        <p className="mt-1 text-[11px] text-gri">{m.aciklama}{kalem('nevi-metin', 'başlık ve açıklama')}{kalem('nevi-soru', 'sorular')}<ListeBaglantisi liste={kusurKimligi('nevi-olcek')} metin="puan adları" /></p>
        <ol className="mt-2 space-y-1.5 text-xs">{sorular.map((q, i) => (
          <li key={i} className="grid gap-1 md:grid-cols-[1fr_auto] md:items-center"><span>{i + 1}. {q}</span>
            <Olcek aria={`Soru ${i + 1}`} value={g.sucunNevi?.[i] ?? null} etiketler={neviOlcek} onChange={(v) => { const a = [...(g.sucunNevi ?? Array(7).fill(null))]; a[i] = v; set({ sucunNevi: a }) }} /></li>
        ))}</ol>
        <p className="mt-2 text-[11px] text-gri">Sınıf bantları: {siniflar(kusurMetni(ov, 'nevi-sinif')).map((b) => `${b.ad} ${b.min}–${b.max}`).join(' · ')}<ListeBaglantisi liste={kusurKimligi('nevi-sinif')} /></p>
      </details>

      <details className="rounded-lg border border-krem-200 p-3" open>
        <summary className="cursor-pointer text-sm font-semibold text-lacivert">{m.hareket} — {t.kh ?? '—'} puan</summary>
        <p className="mt-1 text-[11px] text-gri">{m.talimat}{kalem('nevi-metin', 'başlık ve açıklama')}{kalem('hareket', 'hareketler')}{kalem('hareket-olcek', 'puan adları')}</p>
        {HAREKET_GRUPLARI.map((gr) => (
          <div key={gr.baslik} className="mt-2">
            <div className="text-xs font-semibold text-lacivert">{hareket[gr.baslik]}</div>
            {gr.kodlar.map((kod) => (
              <div key={kod} className="mt-1 grid gap-1 text-xs md:grid-cols-[1fr_auto] md:items-center"><span>{kod} {hareket[kod]}</span>
                <Olcek aria={`Madde ${kod}`} value={g.kazaHareketi?.[kod] ?? null} etiketler={olcekKH} onChange={(v) => set({ kazaHareketi: { ...(g.kazaHareketi ?? {}), [kod]: v } })} /></div>
            ))}
          </div>
        ))}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span className="text-gri">{m.delil}{kalem('delil')}:</span>
          {[...deliller, ...(g.delil ?? []).filter((d) => !deliller.includes(d))].map((d) => <label key={d} className="inline-flex items-center gap-1"><input type="checkbox" checked={(g.delil ?? []).includes(d)} onChange={(e) => set({ delil: e.target.checked ? [...(g.delil ?? []), d] : (g.delil ?? []).filter((x) => x !== d) })} />{d}{!deliller.includes(d) && <span className="text-gri"> (listede yok)</span>}</label>)}
        </div>
      </details>
    </div>
  )
}

const TARAF_SIRASI: Record<Taraf['tur'], number> = { surucu: 0, kurum: 1, yaya: 2, ek: 3 }
/** Kurumlar / Kuruluşlar sayfasında girilenlerin özeti */
function TespitBilgisi({ t }: { t: Taraf }) {
  const x = t.tespit!, a = TARAF_AYARI[x.taraf]
  return (
    <div className="mb-4 rounded-lg bg-krem/60 p-3 text-xs" data-testid="nevi-tespit">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><b className="text-lacivert">{a.menu} sayfasındaki tespit</b><Link className="text-camgobegi underline" to={a.yol}>Tespiti aç</Link></div>
      <p>{a.secim}: <b>{x.turler.join(', ') || 'seçilmedi'}</b>{x.birim ? ` · Birim: ${x.birim}` : ''} · Kusur puanı: <b>{f(x.puan)}</b></p>
      {x.kalemler.length > 0 && <p className="mt-1">Eksik ya da uygunsuz: {x.kalemler.join('; ')}</p>}
      <p className="mt-1 text-gri">{t.bekliyor ? <>Aşağıda en az bir cevap girilince bu {a.kisi.toLocaleLowerCase('tr-TR')} adıyla <b>Tespit, Kanaat ve Kusur Oranları</b> tablosuna geçer.</> : <><Link className="text-camgobegi underline" to="/modul/sorumluluk">Tespit, Kanaat ve Kusur Oranları</Link> tablosunda.</>}</p>
    </div>
  )
}

/** Suçun Nevi ve Kaza Hareketleri */
function SucunNeviPage() {
  const sonraki = useSonrakiRaporBolumu(SUCUN_NEVI_YOLU)
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const r = useMemo(() => sorumlulukHesapla(c, settings), [c, settings])
  // Kurumlar / Kuruluşlar sayfasından gelindiyse (?taraf=…) o taraf açılır; bekleyenler burada doldurulunca kusur tablosuna geçer
  const [sp] = useSearchParams()
  const [acik, setAcik] = useState<string | null>(sp.get('taraf'))
  const taraflar = [...r.taraflar, ...r.bekleyenler].sort((a, b) => TARAF_SIRASI[a.tur] - TARAF_SIRASI[b.tur])
  const t = taraflar.find((x) => x.key === acik || (!!x.tespit && x.tespit.ids.some((id) => `tespit-${id}` === acik))) ?? taraflar[0]
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader sheet="TKSR" title="Suçun Nevi ve Kaza Hareketleri" next={sonraki} subtitle={<>{kusurSozleri(settings.listOverrides, 'nevi-sayfa').aciklama}<ListeBaglantisi liste={kusurKimligi('nevi-sayfa')} /></>} />
      {!t ? <p className="kart p-4 text-sm text-gri">Taraf yok: Veri Girişi'nde sürücü ekleyin ya da Kurumlar / Kuruluşlar sayfasında kurum ekleyin.</p> : <>
        <AyniKurum />
        <div className="seg mb-4 !flex-wrap" role="group" aria-label="Taraf" data-rehber="nevi-taraflar">
          {taraflar.map((x) => <button key={x.key} type="button" aria-pressed={x.key === t.key} onClick={() => setAcik(x.key)}>{x.ad} <span className="text-[10px] opacity-70">{x.altBilgi}</span></button>)}
        </div>
        <section className="kart p-4" key={t.key}>
          <h3 className="mb-3 font-semibold text-lacivert">{t.ad} <span className="text-xs font-normal text-gri">{t.altBilgi}</span></h3>
          {t.tespit && <TespitBilgisi t={t} />}
          <NeviDetay t={t} />
        </section>
      </>}
    </div>
  )
}

/** Kartlardan gelen tespitler: ETKEN ve İNCELENMELİ olanlar, mütalaalarıyla */
function Tespitler() {
  const all = useAllResults()
  const satirlar = useMemo(() => [...all.values()].filter((k) => k.result.durum === 'ETKEN' || k.result.durum === 'İNCELENMELİ'), [all])
  return (
    <details className="kart mb-4 p-4" open={satirlar.length > 0} data-testid="kusur-tespitler">
      <summary className="cursor-pointer font-semibold text-lacivert">Tespitler <span className="text-xs font-normal text-gri">{satirlar.length} etken / incelenmeli kart</span></summary>
      {!satirlar.length ? <p className="mt-2 text-sm text-gri">Durumu ETKEN ya da İNCELENMELİ olan kart yok.</p> : (
        <div className="tablo-kap"><table className="mt-2 w-full text-xs"><thead><tr className="text-left text-gri"><th className="py-1 pr-2">Başlık</th><th className="pr-2">Durum</th><th>Mütalaa</th></tr></thead>
          <tbody>{satirlar.map((k) => <tr key={`${k.def.id}#${k.entityIndex ?? 0}`} className="border-t border-krem-200 align-top"><td className="py-1 pr-2"><Link className="text-camgobegi hover:underline" to={cardRoute(k.def.group, k.def.id, k.entityIndex)}>{k.def.title}</Link>{k.entityIndex !== null && ` (#${k.entityIndex + 1})`}</td><td className="pr-2"><Badge tone={k.result.durum === 'ETKEN' ? 'kirmizi' : 'cam'}>{k.result.durum}</Badge></td><td className="whitespace-pre-wrap">{k.entry?.muteala || <span className="text-gri">—</span>}</td></tr>)}</tbody></table></div>
      )}
    </details>
  )
}

function SorumlulukPage() {
  const sonraki = useSonrakiRaporBolumu('/modul/sorumluluk')
  const setField = useCaseStore((s) => s.setField)
  const { c, veri, kaydet, tarafKaydet } = useVeri()
  const settings = useSettingsStore((s) => s.settings)
  const r = useMemo(() => sorumlulukHesapla(c, settings), [c, settings])
  const [acik, setAcik] = useState<string | null>(r.taraflar[0]?.key ?? null)
  // Rapor Önizleme'deki bölüm kutusu ile aynı durum: ikisi birlikte açılıp kapanır
  const raporda = !!veri.raporaEkle && c.rapor?.bolumler?.['modul-sorumluluk'] !== false
  const raporaEkle = (v: boolean) => { kaydet({ raporaEkle: v }); setField('rapor.bolumler.modul-sorumluluk', v) }
  const aktarHesaplanan = () => {
    const dahil = r.taraflar.filter((t) => t.dahil)
    const y = yuzdeYuvarla(dahil.map((t) => t.hesaplananOran))
    const taraflar = { ...(veri.taraflar ?? {}) }
    dahil.forEach((t, i) => { taraflar[t.key] = { ...(taraflar[t.key] ?? {}), oran: y[i] } })
    kaydet({ taraflar })
  }
  const ekle = (tur: EkTaraf['tur']) => { const id = Date.now().toString(36); kaydet({ ekTaraflar: [...(veri.ekTaraflar ?? []), { id, ad: '', tur }] }); setAcik(`ek-${id}`) }
  /** Ek taraf silinir; sürücü / kurum / yaya yalnız değerlendirmeden çıkarılır (dosyadaki kayıt durur, geri eklenebilir). */
  const kaldir = (t: Taraf) => {
    if (t.tur === 'ek') {
      if (!confirm(`"${t.ad}" tarafı ve girdileri silinsin mi?`)) return
      const taraflar = { ...(veri.taraflar ?? {}) }; delete taraflar[t.key]
      kaydet({ ekTaraflar: (veri.ekTaraflar ?? []).filter((x) => `ek-${x.id}` !== t.key), taraflar })
    } else kaydet({ cikarilanlar: [...(veri.cikarilanlar ?? []), t.key] })
    if (acik === t.key) setAcik(null)
  }
  const geriEkle = (key: string) => { kaydet({ cikarilanlar: (veri.cikarilanlar ?? []).filter((k) => k !== key) }); setAcik(key) }
  const tarafSecenekleri = [
    ...r.cikarilanlar.map((x) => ({ value: `geri:${x.key}`, label: `↩ Geri ekle: ${x.ad} (${x.altBilgi})` })),
    { value: 'kurum', label: '+ Yeni kurum / kuruluş' }, { value: 'yaya', label: '+ Yeni yaya' }, { value: 'yolcu', label: '+ Yeni yolcu' }, { value: 'diger', label: '+ Diğer taraf' },
  ]
  const ov = settings.listOverrides, m = kusurSozleri(ov, 'kanaat-sayfa'), rm = kusurSozleri(ov, 'kanaat-rapor')
  const siddetSecenek = kusurMetni(ov, 'siddet').map((e, i) => ({ value: String(i + 1), label: `${i + 1} — ${e}` }))

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader sheet={manifest.pages[0].sheetName} title={manifest.name} subtitle={<>{m.aciklama}<ListeBaglantisi liste={kusurKimligi('kanaat-sayfa')} metin="sayfa metinleri" /><ListeBaglantisi liste={kusurKimligi('kanaat-rapor')} metin="rapor metinleri" /></>}
        actions={<Toggle checked={raporda} onChange={raporaEkle} label={<span className="text-sm font-semibold">Rapora ekle</span>} />} next={sonraki} />
      {!raporda && kusurGirildi(veri) && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="kusur-raporda-degil">
          <span>Kusur oranı ya da mütalaa girdiniz ama bu bölüm şu an <b>raporda yer almıyor</b>.</span>
          <button type="button" className="btn-primary !py-1 text-xs" onClick={() => raporaEkle(true)}>Rapora ekle</button>
        </div>
      )}

      <div className="mb-4 grid gap-3 rounded-lg border border-krem-200 bg-white p-3 md:grid-cols-[1fr_1fr_1.4fr]" data-rehber="kusur-siddet">
        <Field liste={kusurKimligi('siddet')} label={rm.ulke} source="KNAT!AR7"><Select options={siddetSecenek} value={veri.ulkeSiddet ? String(veri.ulkeSiddet) : ''} onChange={(v) => kaydet({ ulkeSiddet: v ? Number(v) : null })} /></Field>
        <Field liste={kusurKimligi('siddet')} label={rm.olusum} source="KNAT!AS7"><Select options={siddetSecenek} value={veri.olusumSiddet ? String(veri.olusumSiddet) : ''} onChange={(v) => kaydet({ olusumSiddet: v ? Number(v) : null })} /></Field>
        <div className="self-end text-xs">{r.karsilastirma ? <Badge tone={r.siddetEsit ? 'yesil' : 'altin'}>{r.karsilastirma}</Badge> : <span className="text-gri">İki şiddet düzeyi seçilince karşılaştırılır (KNAT!X20).</span>}<ListeBaglantisi liste={kusurKimligi('siddet-sonuc')} />
          <div className="mt-1 text-gri">Veriler: <Link className="text-camgobegi underline" to="/analiz/normatif">Normatif Kurallar</Link> · <Link className="text-camgobegi underline" to="/modul/kacinma">Kazadan Kaçınma</Link>{Object.values(TARAF_AYARI).filter((t) => settings.enabledModules.includes(t.modul)).map((t) => <span key={t.modul}> · <Link className="text-camgobegi underline" to={t.yol}>{t.menu}</Link></span>)}</div></div>
      </div>

      <Tespitler />
      <AyniKurum />

      <section className="kart mb-4 overflow-x-auto p-4" data-rehber="kusur-tablosu">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-lacivert">{m.kanaat}<ListeBaglantisi liste={kusurKimligi('kanaat-sayfa')} /></h3>
          <div className="flex flex-wrap gap-2">
            <button className="btn-outline !py-1 text-xs" onClick={aktarHesaplanan} disabled={!r.taraflar.some((t) => t.hesaplananOran > 0)}>Hesaplanan oranları bilirkişi oranına aktar</button>
            <Select className="!w-auto !py-1 !text-xs" value="" onChange={(v) => { if (!v) return; if (v.startsWith('geri:')) geriEkle(v.slice(5)); else ekle(v as EkTaraf['tur']) }} placeholder="+ Taraf ekle" options={tarafSecenekleri} aria-label="Taraf ekle" />
          </div>
        </div>
        {r.bekleyenler.length > 0 && <p className="mb-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900" data-testid="kusur-bekleyen">Suçun Nevi ve Kaza Hareketleri doldurulunca tabloya geçecek: {r.bekleyenler.map((t, i) => <span key={t.key}>{i ? ', ' : ''}<Link className="font-semibold underline" to={`${SUCUN_NEVI_YOLU}?taraf=${encodeURIComponent(t.key)}`}>{t.ad}</Link></span>)}</p>}
        {!r.taraflar.length ? <p className="text-sm text-gri">Taraf yok: Veri Girişi'nde sürücü ekleyin, Kurumlar ya da Kuruluşlar sayfasında tespit yapın ya da "+ Taraf ekle".</p> : (
          <div className="tablo-kap"><table className="w-full text-xs" aria-label="Sorumluluk tablosu">
            <thead><tr className="text-left text-gri [&>th]:px-1.5 [&>th]:py-1">
              <th>Taraf</th><th className="text-right">N</th><th className="text-right">S</th><th className="text-right">KD</th><th className="text-right">Suçun nevi</th><th className="text-right">Ç</th><th className="text-right">W</th><th className="text-right">Kanaat puanı</th><th className="text-right">Şiddet</th><th className="text-right">Hesaplanan %</th><th>Hesaplanan durum</th><th className="text-right">Bilirkişi %</th><th>Son durum</th><th />
            </tr></thead>
            <tbody>
              {r.taraflar.map((t) => (
                <tr key={t.key} className={`border-t border-krem-200 align-middle [&>td]:px-1.5 [&>td]:py-1 ${t.dahil ? '' : 'opacity-50'} ${acik === t.key ? 'bg-camgobegi-100/40' : ''}`} data-taraf={t.key}>
                  <td><button className="text-left hover:underline" onClick={() => setAcik(acik === t.key ? null : t.key)}>
                    {t.tur === 'ek' ? <input className="input !w-40 !py-0.5 !text-xs" value={veri.ekTaraflar?.find((e) => `ek-${e.id}` === t.key)?.ad ?? ''} onClick={(e) => e.stopPropagation()} onChange={(e) => kaydet({ ekTaraflar: (veri.ekTaraflar ?? []).map((x) => (`ek-${x.id}` === t.key ? { ...x, ad: e.target.value } : x)) })} placeholder="Taraf adı" aria-label="Taraf adı" /> : <b>{t.ad}</b>}
                    <div className="text-[10px] text-gri">{t.altBilgi}{t.uyarilar.length ? ' · ⚠' : ''}</div></button></td>
                  <td className="text-right font-mono">{f(t.N)}</td><td className="text-right font-mono">{f(t.S)}</td><td className="text-right font-mono">{f(t.kd, 2)}</td>
                  <td className="text-right">{t.sn ?? '—'}{t.sinif ? <div className="text-[10px] text-gri">{t.sinif}</div> : null}</td>
                  <td className="text-right font-mono">{f(t.carpan, 3)}</td><td className="text-right font-mono">{t.W || '—'}</td>
                  <td className="text-right font-mono font-semibold">{f(t.AA)}</td><td className="text-right font-mono">{t.siddet ?? '—'}</td>
                  <td className="text-right font-mono">{t.dahil ? `%${f(t.hesaplananOran)}` : '—'}</td>
                  <td><Badge tone={ETIKET_TON[t.etiket] ?? 'altin'}>{t.etiket}</Badge></td>
                  <td className="text-right"><input type="number" min={0} max={100} step={1} className="input !w-16 !px-1 !py-0.5 text-right !text-xs" value={t.girdi.oran ?? ''} disabled={!t.dahil} onChange={(e) => tarafKaydet(t.key, { oran: e.target.value === '' ? null : Number(e.target.value) })} aria-label={`${t.ad} bilirkişi oranı`} /></td>
                  <td>{r.sonOranTamam ? <Badge tone={ETIKET_TON[t.sonEtiket] ?? 'altin'}>{t.sonEtiket}</Badge> : <span className="text-[10px] text-gri">—</span>}</td>
                  <td className="text-right"><button type="button" className="btn-ghost !px-1.5 !py-0 text-sm text-red-700" title={t.tur === 'ek' ? 'Tarafı sil' : 'Değerlendirmeden kaldır (dosyadaki kayıt durur; "+ Taraf ekle" ile geri eklenir)'} aria-label={`${t.ad} tarafını kaldır`} onClick={() => kaldir(t)}>×</button></td>
                </tr>
              ))}
              <tr className="border-t-2 border-lacivert/30 font-semibold [&>td]:px-1.5 [&>td]:py-1"><td colSpan={9}>Toplam</td><td className="text-right">%{f(r.taraflar.reduce((a, t) => a + (t.dahil ? t.hesaplananOran : 0), 0))}</td><td /><td className={`text-right ${r.sonOranToplam !== null && !r.sonOranTamam ? 'text-red-700' : ''}`}>{r.sonOranToplam === null ? '—' : `%${f(r.sonOranToplam)}`}</td><td /><td /></tr>
            </tbody>
          </table></div>
        )}
        <p className="mt-2 text-[11px] text-gri">Hesaplanan oran {r.agirlikli ? 'şiddet ağırlıklı (kanaat puanı × şiddet; KNAT tablo 3)' : 'şiddet ağırlıksız (KNAT tablo 2)'}. Kanaat puanı = S·(1 + KD·Ç) − S·W/100 (KD yoksa S·(1 − W/100)). Durum sıraya göre verilir (en büyük ASLİ KUSUR). Bilirkişi oranları %100'e tamamlanınca son durum bu oranlara göre belirlenir ve raporda kullanılır.</p>
        {r.uyarilar.map((u, i) => <p key={i} className="mt-1 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900">⚠ {u}</p>)}
        {r.cikarilanlar.length > 0 && <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-gri" data-cikarilanlar>Değerlendirmeden kaldırılan: {r.cikarilanlar.map((x) => <button key={x.key} type="button" className="rounded-full bg-krem px-2 py-0.5 text-lacivert hover:bg-camgobegi-100" title="Geri ekle" onClick={() => geriEkle(x.key)}>↩ {x.ad}</button>)}</p>}
      </section>

      {r.taraflar.filter((t) => t.key === acik).map((t) => (
        <section key={t.key} className="kart mb-4 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-lacivert">{t.ad} <span className="text-xs font-normal text-gri">{t.altBilgi}</span></h3>
            <button className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => kaldir(t)}>{t.tur === 'ek' ? 'Tarafı sil' : 'Değerlendirmeden kaldır'}</button>
          </div>
          <TarafDetay t={t} />
        </section>
      ))}

      <section className="kart p-4" data-rehber="kusur-genel">
        <Field label="Genel kanaat / mütalaa (rapora girer)"><TextArea rows={4} value={veri.genelMuteala ?? ''} onChange={(v) => kaydet({ genelMuteala: v })} placeholder={m.genelOrnek} /></Field>
        <details className="mt-3 text-[11px] text-gri"><summary className="cursor-pointer font-semibold text-lacivert">Hukuki dayanak (TCK 22, TCK 137) ve notlar</summary>
          <div className="mt-1 space-y-1"><p><ListeBaglantisi liste={kusurKimligi('tck22')} metin="TCK 22" /><ListeBaglantisi liste={kusurKimligi('tck137')} metin="TCK 137" /><ListeBaglantisi liste={kusurKimligi('kanaat-sayfa')} metin="notlar" /></p>{kusurMetni(ov, 'tck22').map((x, i) => <p key={i}>{x}</p>)}<p className="font-semibold">{m.tck137Baslik}</p>{kusurMetni(ov, 'tck137').map((x, i) => <p key={`b${i}`}>{x}</p>)}<p>{m.riskNotu}</p><p>{m.neviNotu}</p></div>
        </details>
      </section>
    </div>
  )
}

export const sorumlulukModule: ModuleDefinition = { manifest, Page: SorumlulukPage, ReportSection: SorumlulukReportSection, raporModeli: sorumlulukRaporModeli }
/** Suçun Nevi: aynı modülün suçun nevi sayfası (veri ve açık / kapalı ayarı ortaktır) */
export const sucunNeviModule: ModuleDefinition = { ...sorumlulukModule, Page: SucunNeviPage }
