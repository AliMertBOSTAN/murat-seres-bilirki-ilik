import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { raporEngeli, useAuthStore } from '@/store/authStore'
import { oturumBilgisi, raporIzni } from '@/lib/central'
import { konumMetni, konumOku } from '@/engine/konum'
import { useAllResults, useSummary, keyOf, groupTitle } from '@/engine/selectors'
import { PARTY_LABELS, CONTENT_VERSION, GROUP_META, INPUT_FIELDS } from '@/content'
import { cardRoute } from '@/engine/routes'
import { ReportHeader, ReportFooter } from '@/components/ReportHeader'
import { PageHeader, Toggle, Tabs, Badge } from '@/ui/primitives'
import { StatusChip } from '@/ui/StatusChip'
import { cn } from '@/ui/cn'
import { formatDateTR, weekdayTR, formatTimeTR, eqTR, parseNumberTR } from '@/engine/excel-compat'
import { legalParagraphs, legalVariant } from './AciklamalarPage'
import { ENTITY_KIND_BY_FACTOR, ENTITY_KINDS, type CaseData } from '@/model/case'
import { MODULE_DEFS } from '@/modules/registry'
import type { ModuleDefinition } from '@/modules/types'
import { exportDocx, bolumDahil, DURUM_KATEGORILERI, durumKategori } from '@/lib/docx'
import { NormatifRaporBlok, normatifRaporVar } from '@/components/NormatifPanel'
import type { EvaluatedCard } from '@/engine/selectors'

/** Rapor bölüm sırası = Excel sayfa sırası ('3.' ST-02 → v1 3 → 4 → ST-02 araç → 5 → 6 → 9Y → taslak gruplar). */
const ORDER = ['yol-elemanlari', 'yol-cevre', 'arac-st02', 'arac', 'surucu', 'yolcu', 'yaya', ...GROUP_META.map((g) => g.group).filter((g) => !['yer-zaman', 'yol-elemanlari', 'yol-cevre', 'arac', 'arac-st02', 'surucu', 'yolcu', 'yaya'].includes(g))]
const LOGO: Record<string, string> = {}
const YER_ZAMAN_LABEL: Record<string, string> = Object.fromEntries((INPUT_FIELDS.grs1 as { path: string; label: string; section: string }[]).filter((f) => f.section === 'yer-zaman').map((f) => [f.path, f.label]))
/** Sabit rapor bölümleri (etken grupları ve modül bölümleri dinamik eklenir). */
const SABIT_BOLUMLER: { id: string; label: string }[] = [
  { id: 'kapak', label: 'Kapak' }, { id: 'taraflar', label: 'Taraflar ve Görevlendirme' }, { id: 'aciklamalar', label: 'Açıklamalar' }, { id: 'yer-zaman', label: '1. Kazanın Yeri ve Zamanı' },
]
const modulBolumId = (m: ModuleDefinition) => `modul-${m.manifest.id}`
const kartRotasi = (k: EvaluatedCard) => cardRoute(k.def.group, k.def.id, k.entityIndex)
const bos = (v: unknown) => v === null || v === undefined || String(v).trim() === ''

interface Eksik { id: string; level: 'hata' | 'uyari'; label: string; to: string }

export function RaporOnizlemePage() {
  // Rapor çıktısı yetkisi (Ayarlar › Kullanıcılar): personel rolü ve PDF sınırı. Düğmeler önce sunucudan izin alır (sayaç orada artar);
  // Ctrl+P engellenemez: sınır doluysa beforeprint'te gövdeye `yazdirma-engelli` eklenir, yazdırma CSS'i raporu gizleyip uyarı basar.
  const user = useAuthStore((s) => s.user)
  const engel = raporEngeli(user)
  const [uyari, setUyari] = useState<string | null>(null)
  const onayli = useRef(0)
  useEffect(() => {
    const u = useAuthStore.getState().user
    if (u) void oturumBilgisi(u.token).then((r) => { if (r.gecerli && r.bilgi) useAuthStore.getState().sinirlariGuncelle(r.bilgi) })
  }, [])
  useEffect(() => {
    let son = 0
    const once = () => {
      const st = useAuthStore.getState()
      const u = st.user
      if (Date.now() - onayli.current < 5000) { onayli.current = 0; return } // düğmeyle izin alınmış, sayaç artmış
      const e = raporEngeli(u)
      if (e) { document.body.classList.add('yazdirma-engelli'); setUyari(e); return }
      if (!u || Date.now() - son < 2000) return
      son = Date.now()
      // Ctrl+P: bekletilemez; sayılır, sunucu reddederse bir sonraki yazdırma engellenir
      void raporIzni(u.token, 'pdf').then((r) => { if (r.kalanPdf !== undefined) st.sinirlariGuncelle({ kalanPdf: r.kalanPdf }); if (!r.izin) setUyari(r.mesaj ?? null) })
    }
    const sonra = () => document.body.classList.remove('yazdirma-engelli')
    window.addEventListener('beforeprint', once)
    window.addEventListener('afterprint', sonra)
    return () => { window.removeEventListener('beforeprint', once); window.removeEventListener('afterprint', sonra); sonra() }
  }, [])
  /** Düğmeyle çıktı: önce yerel engel, sonra sunucu izni (personel / sınır / pasif / süre). */
  const ciktiIzni = async (olay: 'pdf' | 'docx'): Promise<boolean> => {
    const st = useAuthStore.getState()
    const e = raporEngeli(st.user)
    if (e) { setUyari(e); return false }
    if (!st.user) return true
    const r = await raporIzni(st.user.token, olay)
    if (r.kalanPdf !== undefined) st.sinirlariGuncelle({ kalanPdf: r.kalanPdf })
    if (!r.izin) { setUyari(r.mesaj ?? 'Rapor çıktısı alınamadı.'); if (r.oturumBitti) st.logout(r.mesaj ?? null); return false }
    setUyari(null)
    return true
  }
  const yazdir = async () => { if (await ciktiIzni('pdf')) { onayli.current = Date.now(); window.print() } }
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const setFields = useCaseStore((s) => s.setFields)
  const settings = useSettingsStore((s) => s.settings)
  const order = useMemo(() => [...ORDER, ...settings.customGroups.map((g) => g.id).filter((g) => !ORDER.includes(g))], [settings.customGroups])
  const all = useAllResults()
  const summary = useSummary()
  const [showProv, setShowProv] = useState(false)
  const [vurgula, setVurgula] = useState(true)
  const [panel, setPanel] = useState<'icerik' | 'eksikler'>('icerik')
  const generatedAt = useMemo(() => new Date().toISOString(), [])
  const labelSet = (PARTY_LABELS as { sets: { id: string; labels: string[] }[] }).sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza'))!
  const groups = order.map((g) => ({ g, cards: [...all.values()].filter((k) => k.def.group === g && (settings.reportShowDrafts || !k.def.draft) && k.def.showInReport !== false || (k.def.group === g && settings.reportShowDrafts && k.def.draft)) })).filter((x) => x.cards.length)
  const visible = (k: EvaluatedCard) => settings.reportAranmadi === 'gizle' ? !eqTR(k.result.incelemeDurumu, 'Aranmadı') : true
  const title = [c.dosya.mahkemeNo, c.dosya.mahkemeAdi, c.dosya.raporTuru].filter(Boolean).join(' ')

  // --- Rapor içeriği seçimi (Dosya'da saklanır: caseData.rapor) ---
  const bolumler = c.rapor?.bolumler ?? {}
  const haric = useMemo(() => new Set(c.rapor?.haricKartlar ?? []), [c.rapor?.haricKartlar])
  const dahil = (id: string) => bolumDahil(bolumler, id)
  const haricDurum = useMemo(() => new Set(c.rapor?.haricDurumlar ?? []), [c.rapor?.haricDurumlar])
  /** Kart durum filtresiyle mi dışarıda? (tek tek seçimden bağımsız; durum değişince kendiliğinden girer/çıkar) */
  const durumDisi = (k: EvaluatedCard) => haricDurum.has(durumKategori(k.result.durum, k.result.durumDefined))
  const kartDahil = (k: EvaluatedCard) => !haric.has(keyOf(k.def.id, k.entityIndex)) && !durumDisi(k)
  const toggleDurum = (id: string, on: boolean) => { const next = new Set(haricDurum); if (on) next.delete(id); else next.add(id); setField('rapor.haricDurumlar', [...next]) }
  const yalnizDurum = (id: string) => setField('rapor.haricDurumlar', DURUM_KATEGORILERI.map((d) => d.id).filter((x) => x !== id))
  /** Sorumluluk bölümü yalnız bilirkişi modülde "Rapora ekle" dediyse girer */
  const modulRapordaMi = (m: ModuleDefinition) => m.manifest.id !== 'sorumluluk' || !!(c.modules.sorumluluk as { raporaEkle?: boolean } | undefined)?.raporaEkle
  const etkinModuller = MODULE_DEFS.filter((m) => settings.enabledModules.includes(m.manifest.id) && m.ReportSection && m.manifest.reportSections?.length)
  const tumBolumIdleri = [...SABIT_BOLUMLER.map((b) => b.id), ...groups.map((x) => x.g), ...etkinModuller.map(modulBolumId), 'sonuc']
  const tumKartAnahtarlari = groups.flatMap((x) => x.cards.map((k) => keyOf(k.def.id, k.entityIndex)))
  const setHaric = (next: Set<string>) => setField('rapor.haricKartlar', [...next])
  const toggleKart = (k: EvaluatedCard, on: boolean) => { const next = new Set(haric); const key = keyOf(k.def.id, k.entityIndex); if (on) next.delete(key); else next.add(key); setHaric(next) }
  const tumunuSec = () => setFields({ 'rapor.bolumler': {}, 'rapor.haricKartlar': [], 'rapor.haricDurumlar': [] })
  const hicbiriniSecme = () => setFields({ 'rapor.bolumler': Object.fromEntries(tumBolumIdleri.map((id) => [id, false])), 'rapor.haricKartlar': tumKartAnahtarlari })

  const pages: { title: string; logo?: string; body: React.ReactNode }[] = []

  // Kapak
  if (dahil('kapak')) pages.push({ title: 'Kapak', body: (
    <div className="flex h-[250mm] flex-col items-center justify-between py-10 text-center">
      <img src="/brand/logo.jpg" alt="" className="h-60 object-contain" />
      <div><div className="text-3xl font-bold">{c.dosya.firma}</div><div className="mt-2 text-xl">{c.dosya.raporTuru}</div><div className="mt-8 text-lg">{title}</div><div className="mt-2 text-sm">Dosya No: {c.dosya.dosyaNo || '—'} · {c.dosya.suc}</div><div className="mt-1 text-sm">{[c.dosya.il, c.dosya.ilce, c.dosya.mahalle].filter(Boolean).join(' / ')}</div></div>
      <img src="/brand/tubir.png" alt="" className="h-24 object-contain" />
    </div>) })
  // Taraflar
  if (dahil('taraflar')) pages.push({ title: 'Taraflar ve Görevlendirme', body: (
    <div className="text-[12px]">
      <h2 className="my-3 text-center text-base font-bold">{title}</h2>
      <table className="w-full border-collapse"><tbody>
        {labelSet.labels.slice(0, 12).flatMap((l, i) => { const v = c.taraflar[`slot${i + 1}`]; const ek = (c.taraflar[`slot${i + 1}_ek`] as string[] | undefined) ?? []; const vals = [v, ...ek].filter((x) => x !== undefined && x !== null && String(x).trim() !== ''); return vals.map((x, j) => <tr key={`${i}-${j}`}><td className="w-56 border border-black px-2 py-0.5 font-bold">{vals.length > 1 ? `${l} ${j + 1}` : l}</td><td className="border border-black px-2 py-0.5">{/TARİH/i.test(l) ? formatDateTR(String(x)) || String(x) : String(x)}</td></tr>) })}
        {[['Bilirkişi Ad Soyadı', c.bilirkisi.ad], ['Uzmanlık Alanı', c.bilirkisi.uzmanlik], ['Bilirkişi Sicil No', c.bilirkisi.sicilNo], ['İnceleme Türü', c.gorevlendirme.incelemeTuru], ['Görevlendirme / Talep Dayanağı', c.gorevlendirme.dayanak], ['İnceleme Konusu', c.gorevlendirme.konu], ['Bilirkişiye Yöneltilen Sorular', c.gorevlendirme.sorular]].map(([l, v]) => v ? <tr key={String(l)}><td className="border border-black px-2 py-0.5 font-bold">{String(l)}</td><td className="border border-black px-2 py-0.5">{String(v)}</td></tr> : null)}
      </tbody></table>
    </div>) })
  // Açıklamalar
  if (dahil('aciklamalar')) pages.push({ title: 'Açıklamalar', body: <div><h2 className="my-3 text-center text-base font-bold">AÇIKLAMALAR</h2>{legalParagraphs(legalVariant(c.dosya.raporTuru), settings.textOverrides).map((p, i) => <p key={i} className="mb-2 indent-8 text-justify text-[12px] leading-relaxed">{p.trim()}</p>)}</div> })
  // 1. Yer zaman
  if (dahil('yer-zaman')) pages.push({ title: '1. Kazanın Yeri ve Zamanı', body: (
    <table className="w-full text-[12px]"><tbody>
      {([['kazaYeri.tarih', formatDateTR(c.kazaYeri.tarih)], ['kazaYeri.haftaninGunu', weekdayTR(c.kazaYeri.tarih)], ['kazaYeri.saat', formatTimeTR(c.kazaYeri.saat)], ['dosya.il', c.dosya.il], ['dosya.ilce', c.dosya.ilce], ['kazaYeri.mahalle', c.dosya.mahalle || c.kazaYeri.mahalle], ['kazaYeri.adres', c.kazaYeri.adres], ['kazaYeri.konum', konumMetni(c.kazaYeri.konum)], ['kazaYeri.daireNo', c.kazaYeri.daireNo], ['kazaYeri.istikametinden', c.kazaYeri.istikametinden], ['kazaYeri.istikametine', c.kazaYeri.istikametine], ['kazaYeri.onunde', c.kazaYeri.onunde]] as [string, unknown][]).filter(([p, v], i) => (i < 7 && p !== 'kazaYeri.konum') || !bos(v)).map(([p, v]) => <tr key={p}><td className="w-56 border border-black px-2 py-0.5 font-bold">{p === 'kazaYeri.konum' ? 'KONUM (ENLEM / BOYLAM)' : (YER_ZAMAN_LABEL[p] ?? p)}</td><td className="border border-black px-2 py-0.5">{String(v ?? '')}</td></tr>)}
    </tbody></table>) })
  // 1. bölüme bağlı modüller (ör. Görüş – Fren izi – Hız)
  for (const m of etkinModuller) if (m.ReportSection && m.manifest.reportSections?.some((s) => s.after === 'yer-zaman') && dahil(modulBolumId(m))) {
    const Sec = m.ReportSection
    pages.push({ title: m.manifest.reportSections![0].title, body: <Sec caseData={c} settings={settings} /> })
  }
  // Kart grupları (grup sırası ORDER; modül bölümleri ilgili grubun ardına gelir)
  const raporKartlari: EvaluatedCard[] = []
  for (const g of order) {
    const grp = groups.find((x) => x.g === g)
    if (grp && dahil(g)) {
      const cards = grp.cards
      const perEntity = cards[0]?.def.perEntity
      const kind = perEntity ? ENTITY_KIND_BY_FACTOR[perEntity] : null
      const ek = ENTITY_KINDS.find((e) => e.kind === kind)
      const idxs = kind ? Array.from(new Set(cards.map((k) => k.entityIndex ?? 0))) : [null]
      for (const idx of idxs) {
        const list = cards.filter((k) => (k.entityIndex ?? 0) === (idx ?? 0) && visible(k) && kartDahil(k))
        raporKartlari.push(...list)
        for (let i = 0; i < list.length; i += 3) {
          pages.push({ title: `${groupTitle(settings, g)}${idx !== null ? ` — ${ek?.singular} ${idx + 1}` : ''}`, logo: LOGO[g], body: (
            <div className="text-[11px]">
              {i === 0 && <h2 className="my-2 text-center text-sm font-bold">{title}{idx !== null ? ` — ${(ek?.singular ?? '').toLocaleUpperCase('tr-TR')} ${idx + 1}` : ''}</h2>}
              {list.slice(i, i + 3).map((k) => <KartBlok key={k.def.id} k={k} kisa={settings.reportAranmadi === 'kisa' && eqTR(k.result.incelemeDurumu, 'Aranmadı')} showProv={showProv} vurgula={vurgula} />)}
            </div>) })
        }
        // Normatif kurallar (SRNK / YYNK01): ilgili sürücü / yayanın kartlarının ardından
        if ((g === 'surucu' || g === 'yaya' || g === 'yolcu') && idx !== null) {
          const ent = (g === 'surucu' ? c.suruculer : g === 'yaya' ? c.yayalar : c.yolcular)[idx] as Record<string, unknown> | undefined
          if (ent && normatifRaporVar(g, ent.normatif)) pages.push({ title: `${groupTitle(settings, g)} — ${ek?.singular} ${idx + 1} · Normatif kurallar`, logo: LOGO[g], body: <NormatifRaporBlok kapsam={g} veri={ent.normatif} yolHizi={(c.kazaYeri as Record<string, unknown>).azamiHiz} overrides={settings.normatifOverrides} /> })
        }
      }
    }
    // Yol ve çevre normatif kuralları (dosya düzeyi): 2. Yol Elemanları'nın ardından
    if (g === 'yol-elemanlari' && dahil(g) && normatifRaporVar('dosya', c.normatif)) pages.push({ title: `${groupTitle(settings, g)} · Yol ve çevre normatif kuralları`, logo: LOGO[g], body: <NormatifRaporBlok kapsam="dosya" veri={c.normatif} yolHizi={(c.kazaYeri as Record<string, unknown>).azamiHiz} overrides={settings.normatifOverrides} /> })
    // modül bölümleri
    for (const m of etkinModuller) if (m.ReportSection && m.manifest.reportSections?.some((s) => s.after === g) && dahil(modulBolumId(m))) {
      const Sec = m.ReportSection
      pages.push({ title: m.manifest.reportSections[0].title, body: <Sec caseData={c} settings={settings} /> })
    }
  }
  // Sonuçtan önce gelen modül bölümleri (ör. Sorumluluk ve Kusur Oranları — yalnız modülde "Rapora ekle" açıksa)
  for (const m of etkinModuller) if (m.ReportSection && m.manifest.reportSections?.some((s) => s.after === 'sonuc-oncesi') && dahil(modulBolumId(m)) && modulRapordaMi(m)) {
    const Sec = m.ReportSection
    pages.push({ title: m.manifest.reportSections![0].title, body: <Sec caseData={c} settings={settings} /> })
  }
  // Sonuç
  if (dahil('sonuc')) pages.push({ title: 'Sonuç', body: (
    <div className="text-[12px]">
      <h2 className="my-3 text-center text-base font-bold">SONUÇ</h2>
      <p className="mb-2">Yapılan incelemede <b>{summary.etken}</b> etken, <b>{summary.incelenmeli}</b> incelenmeli başlık tespit edilmiştir (toplam {summary.count}).</p>
      <table className="w-full border-collapse"><thead><tr><th className="border border-black px-2 py-0.5 text-left">Başlık</th><th className="border border-black px-2 py-0.5 text-left">Durum</th><th className="border border-black px-2 py-0.5 text-left">Müteala</th></tr></thead><tbody>
        {summary.rows.map((r) => <tr key={`${r.factorId}-${r.entityIndex ?? 0}`}><td className="border border-black px-2 py-0.5">{r.title}{r.entityIndex !== null && r.entityIndex !== undefined ? ` (#${r.entityIndex + 1})` : ''}</td><td className="border border-black px-2 py-0.5">{r.durum}</td><td className="border border-black px-2 py-0.5">{r.muteala}</td></tr>)}
      </tbody></table>
      <div className="mt-10 grid grid-cols-2 gap-8 text-center"><div><div className="border-t border-black pt-1">{c.bilirkisi.ad || 'Bilirkişi'}</div><div className="text-[10px]">{c.bilirkisi.uzmanlik} · Sicil {c.bilirkisi.sicilNo}</div></div><div><div className="border-t border-black pt-1">İmza</div></div></div>
      <div className="mt-8 text-[9px] text-gray-700">Bu rapor SERESLER BİLİRKİŞİLİK sistemi ile üretilmiştir. İçerik v{CONTENT_VERSION} · Ayar sürümü {settings.version} (#{c.settingsVersionHash || settings.lastHash}) · Üretim zamanı {new Date(generatedAt).toLocaleString('tr-TR')}.</div>
    </div>) })

  // --- Eksikler: rapora dahil bölümler için doldurulmamış alanlar ---
  const eksikler = eksikleriBul(c, labelSet.labels, dahil, raporKartlari, etkinModuller.filter((m) => dahil(modulBolumId(m))))
  const hataSayisi = eksikler.filter((e) => e.level === 'hata').length

  return (
    <div>
      <PageHeader title="Rapor Önizleme — A4 Belge Modu" subtitle={`${pages.length} sayfa. Excel sayfa sırası: Kapak → Taraflar → 1. → 2. → 3. (ST-02) → 4 → 5 → 6 → 9Y → modüller → Sonuç.`}
        actions={<><Toggle checked={vurgula} onChange={setVurgula} label={<span className="text-xs">Eksikleri vurgula</span>} /><Toggle checked={showProv} onChange={setShowProv} label={<span className="text-xs">Kaynak notları</span>} /><button className="btn-outline" disabled={!!engel} title={engel ?? undefined} onClick={() => void ciktiIzni('docx').then((ok) => { if (ok) return exportDocx(c, pages.map((p) => p.title), summary, all, settings, { bolumler, haricKartlar: haric, haricDurumlar: haricDurum }) })}>DOCX</button><button className="btn-primary" disabled={!!engel} title={engel ?? undefined} onClick={() => void yazdir()}>PDF / Yazdır</button></>} />
      {(uyari ?? engel) && <div role="alert" data-testid="rapor-engel" className="no-print -mt-2 mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{uyari ?? engel}</div>}
      {!engel && typeof user?.kalanPdf === 'number' && <p className="no-print -mt-2 mb-3 text-xs text-gri">Kalan rapor çıktısı hakkı (PDF + DOCX): <b>{user.kalanPdf}</b>{user.pdfSiniri != null ? ` / ${user.pdfSiniri}` : ''}</p>}
      <div className="no-print -mt-3 mb-4 flex flex-wrap items-center gap-2">
        {eksikler.length ? <Badge tone={hataSayisi ? 'kirmizi' : 'altin'} title={`${hataSayisi} zorunlu, ${eksikler.length - hataSayisi} öneri`}>{eksikler.length} eksik alan</Badge> : <Badge tone="yesil">Tüm alanlar dolu</Badge>}
        {eksikler.length > 0 && <button className="text-xs text-lacivert underline-offset-2 hover:underline" onClick={() => setPanel('eksikler')}>Eksikleri gör</button>}
      </div>

      <div className="print-block grid gap-4 lg:grid-cols-[320px_1fr]">
        <aside className="no-print kart self-start p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto scroll-thin">
          <Tabs value={panel} onChange={setPanel} tabs={[{ id: 'icerik', label: 'İçerik' }, { id: 'eksikler', label: 'Eksikler', count: eksikler.length }]} />
          {panel === 'icerik' ? (
            <div className="mt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="etiket">Rapor İçeriği</span>
                <span className="flex gap-1"><button className="btn-outline !px-2 !py-0.5 text-[11px]" onClick={tumunuSec}>Tümünü seç</button><button className="btn-outline !px-2 !py-0.5 text-[11px]" onClick={hicbiriniSecme}>Hiçbirini seçme</button></span>
              </div>
              <DurumFiltresi cards={groups.flatMap((x) => x.cards)} haric={haricDurum} onToggle={toggleDurum} onYalniz={yalnizDurum} onHepsi={() => setField('rapor.haricDurumlar', [])} />
              <ul className="space-y-1 text-sm">
                {SABIT_BOLUMLER.map((b) => <li key={b.id} className="space-y-1"><BolumKutusu checked={dahil(b.id)} onChange={(v) => setField(`rapor.bolumler.${b.id}`, v)} label={b.label} />
                  {etkinModuller.filter((m) => m.manifest.reportSections?.some((s) => s.after === b.id)).map((m) => <BolumKutusu key={m.manifest.id} checked={dahil(modulBolumId(m))} onChange={(v) => setField(`rapor.bolumler.${modulBolumId(m)}`, v)} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} />)}</li>)}
                {order.map((g) => {
                  const grp = groups.find((x) => x.g === g)
                  const moduller = etkinModuller.filter((m) => m.manifest.reportSections?.some((s) => s.after === g))
                  if (!grp && !moduller.length) return null
                  return (
                    <li key={g} className="space-y-1">
                      {grp && <GrupSecimi g={g} cards={grp.cards} dahil={dahil(g)} onGrup={(v) => setField(`rapor.bolumler.${g}`, v)} kartDahil={kartDahil} durumDisi={durumDisi} onKart={toggleKart} />}
                      {moduller.map((m) => <BolumKutusu key={m.manifest.id} checked={dahil(modulBolumId(m))} onChange={(v) => setField(`rapor.bolumler.${modulBolumId(m)}`, v)} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} />)}
                    </li>
                  )
                })}
                {etkinModuller.filter((m) => m.manifest.reportSections?.some((x) => x.after === 'sonuc-oncesi')).map((m) => <li key={m.manifest.id}><BolumKutusu checked={dahil(modulBolumId(m)) && modulRapordaMi(m)} onChange={(v) => { setField(`rapor.bolumler.${modulBolumId(m)}`, v); if (m.manifest.id === 'sorumluluk') setField('modules.sorumluluk.raporaEkle', v) }} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} /></li>)}
                <li><BolumKutusu checked={dahil('sonuc')} onChange={(v) => setField('rapor.bolumler.sonuc', v)} label="Sonuç ve imza" /></li>
              </ul>
              <p className="mt-3 text-[11px] text-gri">Seçimler Dosya ile birlikte saklanır; DOCX ve yazdırma aynı içeriği kullanır. Hariç tutulan kart: {haric.size}.</p>
            </div>
          ) : (
            <div className="mt-3">
              {eksikler.length === 0 ? <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">Tüm alanlar dolu.</p> : (
                <>
                  <p className="mb-2 text-[11px] text-gri">{hataSayisi} zorunlu · {eksikler.length - hataSayisi} öneri. Bağlantı ilgili alana götürür.</p>
                  <ul className="space-y-1 text-sm">
                    {eksikler.map((e) => (
                      <li key={e.id} className={cn('flex items-start gap-2 rounded-md px-2 py-1', e.level === 'hata' ? 'bg-red-50' : 'bg-altin-100/60')}>
                        <Badge tone={e.level === 'hata' ? 'kirmizi' : 'altin'} className="mt-0.5 shrink-0">{e.level === 'hata' ? 'Zorunlu' : 'Öneri'}</Badge>
                        <Link to={e.to} className="text-lacivert underline-offset-2 hover:underline">{e.label}</Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </aside>

        <div className="belge min-w-0">
          {pages.map((p, i) => (
            <div key={i} className="a4">
              <ReportHeader pageNo={i + 1} total={pages.length} logo={p.logo} frozenDate={generatedAt} />
              <div className="mt-2 flex items-center justify-between text-[9px] text-gray-600"><span>{p.title}</span><span>{c.dosya.dosyaNo}</span></div>
              {p.body}
              <div className="absolute inset-x-[14mm] bottom-[8mm]"><ReportFooter /></div>
            </div>
          ))}
          {pages.length === 0 && <div className="kart p-8 text-center text-sm text-gri">Hiçbir bölüm seçilmedi. Soldaki "Rapor İçeriği" panelinden bölüm seçin.</div>}
        </div>
      </div>
    </div>
  )
}

/** Rapora dahil bölümlerdeki boş alanları toplar; her satır ilgili sayfaya bağlanır. */
function eksikleriBul(c: CaseData, labels: string[], dahil: (id: string) => boolean, kartlar: EvaluatedCard[], moduller: ModuleDefinition[]): Eksik[] {
  const out: Eksik[] = []
  const ekle = (id: string, level: Eksik['level'], label: string, to: string, v: unknown) => { if (bos(v)) out.push({ id, level, label, to }) }
  if (dahil('kapak') || dahil('taraflar') || dahil('yer-zaman')) {
    ekle('dosya.dosyaNo', 'hata', 'Dosya no', '/dosya/giris', c.dosya.dosyaNo)
    ekle('dosya.mahkemeAdi', 'hata', 'Mahkeme adı', '/dosya/giris', c.dosya.mahkemeAdi)
    ekle('dosya.il', 'hata', 'İl', '/dosya/giris', c.dosya.il)
    ekle('dosya.ilce', 'uyari', 'İlçe', '/dosya/giris', c.dosya.ilce)
    ekle('dosya.suc', 'uyari', 'Suç / kaza türü', '/dosya/giris', c.dosya.suc)
  }
  if (dahil('yer-zaman')) {
    ekle('kazaYeri.tarih', 'hata', 'Kaza tarihi', '/dosya/veri#kazaYeri.tarih', c.kazaYeri.tarih)
    ekle('kazaYeri.saat', 'hata', 'Kaza saati', '/dosya/veri#kazaYeri.saat', c.kazaYeri.saat)
    ekle('kazaYeri.adres', 'uyari', 'Kaza adresi', '/dosya/veri#kazaYeri.adres', c.kazaYeri.adres)
  }
  if (dahil('taraflar')) {
    labels.slice(0, 6).forEach((l, i) => ekle(`taraflar.slot${i + 1}`, 'uyari', `Taraf: ${l.trim()}`, `/dosya/veri#taraflar.slot${i + 1}`, c.taraflar[`slot${i + 1}`]))
  }
  if (dahil('taraflar') || dahil('sonuc')) {
    ekle('bilirkisi.ad', 'hata', 'Bilirkişi adı', '/dosya/veri#bilirkisi.ad', c.bilirkisi.ad)
    ekle('bilirkisi.uzmanlik', 'uyari', 'Bilirkişi uzmanlık alanı', '/dosya/veri#bilirkisi.uzmanlik', c.bilirkisi.uzmanlik)
    ekle('bilirkisi.sicilNo', 'uyari', 'Bilirkişi sicil no', '/dosya/veri#bilirkisi.sicilNo', c.bilirkisi.sicilNo)
  }
  for (const k of kartlar) {
    const ad = `${k.def.displayCode ? k.def.displayCode + ' ' : ''}${k.def.title}${k.entityIndex !== null ? ` — ${ENTITY_KINDS.find((e) => e.factorKind === k.def.perEntity)?.singular ?? ''} ${k.entityIndex + 1}` : ''}`
    const key = keyOf(k.def.id, k.entityIndex), to = kartRotasi(k), e = k.entry, r = k.result
    ekle(`${key}:inceleme`, 'hata', `${ad}: İnceleme Durumu`, to, r.incelemeDurumu)
    if (r.durum === 'ETKEN' || r.durum === 'İNCELENMELİ') ekle(`${key}:muteala`, 'hata', `${ad}: Müteala (${r.durum})`, to, e?.muteala)
    if (!(e?.tespit?.yontemler ?? []).some(Boolean)) out.push({ id: `${key}:tespit`, level: 'uyari', label: `${ad}: Tespit yöntemi`, to })
    ekle(`${key}:sorumlu`, 'uyari', `${ad}: Sorumlu`, to, e?.sorumlu)
  }
  for (const m of moduller) {
    if (m.manifest.id === 'gunes-etkenligi') {
      const md = (c.modules['gunes-etkenligi'] ?? {}) as { konum?: { lat?: number; lon?: number } }
      if (!konumOku(c.kazaYeri.konum) && !konumOku(md.konum)) out.push({ id: 'gunes:konum', level: 'hata', label: 'Güneş modülü: kaza yeri konumu (enlem / boylam — Veri Girişi, 1.7 Adres yanında)', to: '/dosya/veri#alan-kazaYeri.konum' })
      c.araclar.forEach((a, i) => { if (parseNumberTR(a.seyirYonu) === undefined) out.push({ id: `gunes:heading${i}`, level: 'hata', label: `Güneş modülü: Araç ${i + 1} seyir yönü (heading)`, to: '/modul/gunes/vaka' }) })
    }
    if (m.manifest.id === 'kacinma-mutalaa') {
      const md = (c.modules['kacinma-mutalaa'] ?? {}) as { suruculer?: { aldigiYol?: unknown; yolunZamani?: unknown; temelKusurPuani?: unknown }[] }
      c.suruculer.forEach((_, i) => {
        const s = md.suruculer?.[i] ?? {}
        ekle(`kacinma:y${i}`, 'hata', `Kaçınma: Sürücü ${i + 1} aldığı yol (y)`, '/modul/kacinma', s.aldigiYol)
        ekle(`kacinma:t${i}`, 'hata', `Kaçınma: Sürücü ${i + 1} yolun zamanı (t)`, '/modul/kacinma', s.yolunZamani)
        ekle(`kacinma:kusur${i}`, 'hata', `Kaçınma: Sürücü ${i + 1} temel kusur puanı`, '/modul/kacinma', s.temelKusurPuani)
      })
    }
  }
  return out
}

/** ST-02 kartının rapor bloğu ('3.' sayfası düzeni: 1. Tanım … 8. Tedbir, Mütalaa, Sorumlu). */
function St02Blok({ k, kisa, showProv, vurgula }: { k: EvaluatedCard; kisa: boolean; showProv: boolean; vurgula: boolean }) {
  const r = k.result, d = k.def, e = k.entry, s = r.st02!
  const dereceBos = !s.derece
  const mutealaBos = (r.durum === 'ETKEN' || r.durum === 'İNCELENMELİ') && !e?.muteala
  const eksikSinif = 'bg-amber-100 text-amber-900 print:bg-transparent print:text-inherit'
  const Row = ({ l, v, span = true, cls }: { l: string; v: React.ReactNode; span?: boolean; cls?: string }) => <tr><td className="w-44 border-t border-black px-2 py-0.5 font-bold">{l}</td><td colSpan={span ? 3 : 1} className={cn('border-t border-black px-2 py-0.5 text-justify', cls)}>{v}</td></tr>
  return (
    <div className="mb-3 break-inside-avoid border border-black">
      <div className="flex items-center justify-between bg-gray-100 px-2 py-0.5"><b>{d.title}</b><span className="flex items-center gap-2">{r.ekDosyaBayragi && <span className="text-[10px]">📎 {r.ekDosyaBayragi}</span>}<StatusChip value={r.durum} defined={r.durumDefined} size="sm" /></span></div>
      <table className="w-full"><tbody>
        {!kisa && <Row l="1. Tanım" v={r.aciklama} />}
        {!kisa && r.nedensellik && <Row l="3. Nedensellik tanımı" v={r.nedensellik} />}
        <tr><td className="w-44 border-t border-black px-2 py-0.5 font-bold">5. Durum sınıflandırması</td><td className="border-t border-black px-2 py-0.5">{r.valueText || '—'}</td><td className="w-40 border-t border-l border-black px-2 py-0.5 font-bold">4. Nedensellik derecesi</td><td className={cn('border-t border-black px-2 py-0.5', vurgula && dereceBos && eksikSinif)}>{vurgula && dereceBos ? '— seçilmedi —' : s.derece}</td></tr>
        {!kisa && s.sinifAciklama && <Row l="Sınıf açıklaması" v={s.sinifAciklama} />}
        {!kisa && (s.teknikTanim || s.uygulama) && <Row l="Teknik tanım / uygulama" v={[s.teknikTanim, s.uygulama].filter(Boolean).join(' · ')} />}
        <tr><td className="border-t border-black px-2 py-0.5 font-bold">Durum</td><td className="border-t border-black px-2 py-0.5">{r.durumDefined ? r.durum : '⚠ Kural tanımsız'}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">6. Somut tespit</td><td className="border-t border-black px-2 py-0.5">{[s.somutKod, s.somutTespit].filter(Boolean).join(' — ')}</td></tr>
        {!kisa && <>
          <tr><td className="border-t border-black px-2 py-0.5 font-bold">7. İnceleme durumu</td><td className="border-t border-black px-2 py-0.5">{[s.incelemeKod, s.incelemeDurumu].filter(Boolean).join(' — ')}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">8. Tedbir alma durumu</td><td className="border-t border-black px-2 py-0.5">{[s.tedbirKod, s.tedbir].filter(Boolean).join(' — ')}</td></tr>
          {s.delilKodlari && <Row l="Delil kodları" v={s.delilKodlari} />}
          {(s.tamamlayici ?? []).map((t, i) => <Row key={`tm${i}`} l={`Tamamlayıcı açıklama${t.ad ? ` (${t.ad})` : ''}`} v={<>{t.aciklama && <p>{t.aciklama}</p>}{t.nedensellik && <p><b>Nedensellik:</b> {t.nedensellik}</p>}{t.sorun && <p><b>Sorun:</b> {t.sorun}</p>}{t.sonuc && <p><b>Sonuç:</b> {t.sonuc}</p>}</>} />)}
          {e?.muteala && <Row l="Mütalaa" v={<span className="whitespace-pre-wrap">{e.muteala}</span>} />}
          {vurgula && mutealaBos && <Row l="Mütalaa" v="— doldurulmadı —" cls={eksikSinif} />}
          <tr><td className="border-t border-black px-2 py-0.5 font-bold">Sorumlu Tespiti</td><td className="border-t border-black px-2 py-0.5">{e?.sorumlu}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">Hâkim / Savcı Tespit</td><td className="border-t border-black px-2 py-0.5">{e?.hakimSavciTespit}</td></tr>
        </>}
        {showProv && <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[9px] text-gray-600">{r.provenance.map((p) => `${p.step}: ${p.detail}${p.source ? ` [${p.source}]` : ''}`).join(' · ')}</td></tr>}
      </tbody></table>
    </div>
  )
}

function BolumKutusu({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode }) {
  return <label className="flex items-start gap-2 rounded px-1 py-0.5 hover:bg-krem"><input type="checkbox" className="mt-1" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span className={cn(!checked && 'text-gri line-through')}>{label}</span></label>
}

const DURUM_RENK: Record<string, string> = { ETKEN: 'bg-red-600', 'İNCELENMELİ': 'bg-sky-500', 'ETKEN DEĞİL': 'bg-emerald-600', diger: 'bg-amber-500', bos: 'bg-gray-300' }
function DurumNokta({ durum, defined }: { durum: string; defined: boolean }) {
  return <span className={cn('mr-1 inline-block h-2 w-2 rounded-full align-middle', DURUM_RENK[durumKategori(durum, defined)])} title={durum || 'durum yok'} />
}

/** Durum filtresi: işareti kaldırılan durumdaki kartlar raporda, DOCX'te ve yazdırmada yer almaz (Dosya ile saklanır). */
function DurumFiltresi({ cards, haric, onToggle, onYalniz, onHepsi }: { cards: EvaluatedCard[]; haric: Set<string>; onToggle: (id: string, on: boolean) => void; onYalniz: (id: string) => void; onHepsi: () => void }) {
  const sayi = (id: string) => cards.filter((k) => durumKategori(k.result.durum, k.result.durumDefined) === id).length
  return (
    <div role="group" aria-label="Durum filtresi" className="mb-3 rounded-lg border border-krem-200 bg-white/70 p-2">
      <div className="mb-1 flex items-center justify-between"><span className="etiket">Durum filtresi</span>{haric.size > 0 && <button className="text-[11px] text-camgobegi hover:underline" onClick={onHepsi}>tümü</button>}</div>
      <ul className="space-y-0.5 text-xs">
        {DURUM_KATEGORILERI.map((d) => (
          <li key={d.id} className="flex items-center gap-2">
            <label className="flex flex-1 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={!haric.has(d.id)} onChange={(e) => onToggle(d.id, e.target.checked)} />
              <span className={cn('inline-block h-2 w-2 rounded-full', DURUM_RENK[d.id])} />
              <span className={haric.has(d.id) ? 'text-gri line-through' : ''}>{d.label}</span>
            </label>
            <span className="font-mono text-[11px] text-gri">{sayi(d.id)}</span>
            <button className="text-[10px] text-camgobegi hover:underline" onClick={() => onYalniz(d.id)} title={`Yalnız ${d.label} kartlarını rapora al`}>yalnız</button>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] text-gri">Filtre kartın güncel durumuna göre çalışır: durum değişirse kart kendiliğinden girer/çıkar.</p>
    </div>
  )
}

/** Etken grubu: grup onay kutusu + açılır kart listesi (varlık başına). */
function GrupSecimi({ g, cards, dahil, onGrup, kartDahil, durumDisi, onKart }: { g: string; cards: EvaluatedCard[]; dahil: boolean; onGrup: (v: boolean) => void; kartDahil: (k: EvaluatedCard) => boolean; durumDisi: (k: EvaluatedCard) => boolean; onKart: (k: EvaluatedCard, on: boolean) => void }) {
  const secili = cards.filter(kartDahil).length
  const settings = useSettingsStore((s) => s.settings)
  return (
    <details className="group">
      <summary className="flex cursor-pointer items-start gap-2 rounded px-1 py-0.5 hover:bg-krem [&::-webkit-details-marker]:hidden">
        <input type="checkbox" className="mt-1" checked={dahil} onChange={(e) => onGrup(e.target.checked)} onClick={(e) => e.stopPropagation()} />
        <span className={cn('flex-1', !dahil && 'text-gri line-through')}>{groupTitle(settings, g)}</span>
        <span className="text-[11px] text-gri">{secili}/{cards.length} <span className="inline-block transition-transform group-open:rotate-90">▸</span></span>
      </summary>
      <ul className="ml-6 mt-1 space-y-0.5 border-l border-krem-200 pl-2 text-xs">
        {cards.map((k) => {
          const ek = ENTITY_KINDS.find((e) => e.factorKind === k.def.perEntity)
          return <li key={keyOf(k.def.id, k.entityIndex)} className={durumDisi(k) ? 'opacity-50' : undefined} title={durumDisi(k) ? `Durum filtresiyle hariç (${k.result.durum || 'boş'})` : undefined}><BolumKutusu checked={dahil && kartDahil(k)} onChange={(v) => !durumDisi(k) && onKart(k, v)} label={<><DurumNokta durum={k.result.durum} defined={k.result.durumDefined} />{k.def.displayCode && <span className="font-mono text-gri">{k.def.displayCode} </span>}{k.def.title}{k.entityIndex !== null && <span className="text-gri"> — {ek?.singular} {k.entityIndex + 1}</span>}</>} /></li>
        })}
      </ul>
    </details>
  )
}

function KartBlok({ k, kisa, showProv, vurgula }: { k: EvaluatedCard; kisa: boolean; showProv: boolean; vurgula: boolean }) {
  const r = k.result, d = k.def, e = k.entry
  if (r.st02) return <St02Blok k={k} kisa={kisa} showProv={showProv} vurgula={vurgula} />
  // Eksik alan vurgusu: ekranda sarı arka plan, yazdırmada arka plan kalkar ama metin kalır
  const incelemeBos = !r.incelemeDurumu
  const mutealaBos = (r.durum === 'ETKEN' || r.durum === 'İNCELENMELİ') && !e?.muteala
  const eksikSinif = 'bg-amber-100 text-amber-900 print:bg-transparent print:text-inherit'
  return (
    <div className="mb-3 break-inside-avoid border border-black">
      <div className="flex items-center justify-between bg-gray-100 px-2 py-0.5"><b>{d.title}</b><span className="flex items-center gap-2">{r.ekDosyaBayragi && <span className="text-[10px]">{r.ekDosyaBayragi}</span>}<StatusChip value={r.durum} defined={r.durumDefined} size="sm" /></span></div>
      <table className="w-full"><tbody>
        <tr><td className="w-32 border-t border-black px-2 py-0.5 font-bold">{d.subTitle || 'Değer'}</td><td className="border-t border-black px-2 py-0.5">{r.valueText}</td><td className="w-40 border-t border-l border-black px-2 py-0.5 font-bold">Kazada Durumu</td><td className="border-t border-black px-2 py-0.5">{r.kazadaDurumu}</td></tr>
        <tr><td className="border-t border-black px-2 py-0.5 font-bold">İnceleme Durumu</td><td className={cn('border-t border-black px-2 py-0.5', vurgula && incelemeBos && eksikSinif)}>{vurgula && incelemeBos ? '— doldurulmadı —' : r.incelemeDurumu}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">Durum</td><td className="border-t border-black px-2 py-0.5">{r.durumDefined ? r.durum : '⚠ Kural tanımsız'}</td></tr>
        {!kisa && <>
          {r.aciklama && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Açıklama</td><td colSpan={3} className="border-t border-black px-2 py-0.5 text-justify">{r.aciklama}</td></tr>}
          {r.nedensellik && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Nedensellik</td><td colSpan={3} className="border-t border-black px-2 py-0.5 text-justify">{r.nedensellik}</td></tr>}
          {e?.muteala && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Müteala</td><td colSpan={3} className="border-t border-black px-2 py-0.5 whitespace-pre-wrap">{e.muteala}</td></tr>}
          {vurgula && mutealaBos && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Müteala</td><td colSpan={3} className={cn('border-t border-black px-2 py-0.5', eksikSinif)}>— doldurulmadı —</td></tr>}
          {r.sorunAciklama && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Sorun açıklama</td><td colSpan={3} className="border-t border-black px-2 py-0.5">{r.sorunAciklama}</td></tr>}
          <tr><td className="border-t border-black px-2 py-0.5 font-bold">Tespit Yöntemi</td><td className="border-t border-black px-2 py-0.5">{(e?.tespit?.yontemler ?? []).filter(Boolean).join(', ')} {e?.tespit?.delilKodu && <>· Delil Kodu <b>{e.tespit.delilKodu}</b></>} {e?.tespit?.puanlar?.filter((p) => p !== null && p !== undefined).length ? `· Puan ${e.tespit.puanlar.join('/')}` : ''} {e?.tespit?.dogrulama && `· ${e.tespit.dogrulama}`}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">Sorumlu</td><td className="border-t border-black px-2 py-0.5">{e?.sorumlu} {e?.hakimSavciTespit && <span className="text-[10px]">· {e.hakimSavciTespit}</span>}</td></tr>
        </>}
        {showProv && <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[9px] text-gray-600">{r.provenance.map((p) => `${p.step}: ${p.detail}${p.source ? ` [${p.source}]` : ''}`).join(' · ')}</td></tr>}
      </tbody></table>
    </div>
  )
}
