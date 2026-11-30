import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { raporEngeli, useAuthStore } from '@/store/authStore'
import { oturumBilgisi, raporIzni } from '@/lib/central'
import { konumOku } from '@/engine/konum'
import { evaluateAll, ozetHesapla, keyOf, groupTitle } from '@/engine/selectors'
import { GECMIS_RAPOR_CIKTI_IZNI, raporIstegi, raporNoMetni, type RaporKaydi } from '@/lib/raporKayitlari'
import { PARTY_LABELS, CONTENT_VERSION } from '@/content'
import { cardRoute } from '@/engine/routes'
import { ReportHeader, ReportFooter } from '@/components/ReportHeader'
import { PageHeader, Toggle, Tabs, Badge } from '@/ui/primitives'
import { StatusChip } from '@/ui/StatusChip'
import { cn } from '@/ui/cn'
import { formatDateTR, parseNumberTR, eqTR } from '@/engine/excel-compat'
import { legalParagraphs, legalVariant } from './AciklamalarPage'
import { ENTITY_KINDS, type CaseData } from '@/model/case'
import type { ModuleDefinition } from '@/modules/types'
import { bolumDahil, DURUM_KATEGORILERI, durumKategori, SABIT_BOLUMLER, modulBolumId, modulRapordaMi, modulYeri, raporModulleri, raporSirasi, raporGruplari, raporPlani, tarafSatirlari, yerZamanSatirlari, EKLER_BOLUMU, fotoEtiketi, fotoNoMetni, raporEkleri, type RaporEkOgesi } from '@/lib/rapor'
import { useEkUrl } from '@/components/EkListesi'
import { boyutMetni } from '@/lib/ekler'
import { raporGorselleri } from '@/lib/ekDepo'
import { NormatifRaporBlok } from '@/components/NormatifPanel'
import type { EvaluatedCard } from '@/engine/selectors'

const LOGO: Record<string, string> = {}
const kartRotasi = (k: EvaluatedCard) => cardRoute(k.def.group, k.def.id, k.entityIndex)
const bos = (v: unknown) => v === null || v === undefined || String(v).trim() === ''

interface Eksik { id: string; level: 'hata' | 'uyari'; label: string; to: string }

/** Açık dosyanın rapor önizlemesi: içerik seçimi, eksikler, PDF / DOCX çıktısı. */
export function RaporOnizlemePage() {
  const c = useCaseStore((s) => s.caseData)
  return <RaporOnizleme c={c} />
}

/** Salt okunur görünüm: geçmiş raporun dondurulmuş kopyası (Hesabım › Raporlarım). */
export interface SaltOkunur { kayit: RaporKaydi }
const hicbirSey = () => {}

/**
 * Rapor belgesi. `salt` verilirse `c` dondurulmuş bir kopyadır: düzenlenen dosya deposuna dokunulmaz (seçim değiştirilemez),
 * çıktı düğmeleri yoktur, sayaç işlemez; yazdırma `GECMIS_RAPOR_CIKTI_IZNI` kapalıyken boş uyarı basar.
 */
export function RaporOnizleme({ c, salt }: { c: CaseData; salt?: SaltOkunur }) {
  // Rapor çıktısı yetkisi (Ayarlar › Kullanıcılar): personel rolü ve PDF sınırı. Düğmeler önce sunucudan izin alır (sayaç orada artar);
  // Ctrl+P engellenemez: sınır doluysa beforeprint'te gövdeye `yazdirma-engelli` eklenir, yazdırma CSS'i raporu gizleyip uyarı basar.
  const user = useAuthStore((s) => s.user)
  const engel = raporEngeli(user)
  const [uyari, setUyari] = useState<string | null>(null)
  const onayli = useRef(0)
  const yol = useLocation().pathname
  // Çıktıyla birlikte sunucuya gönderilen kopya hep güncel dosya olsun (beforeprint dinleyicisi bir kez kurulur)
  const cRef = useRef(c)
  useEffect(() => { cRef.current = c }, [c])
  useEffect(() => {
    if (salt) return
    const u = useAuthStore.getState().user
    if (u) void oturumBilgisi(u.token).then((r) => { if (r.gecerli && r.bilgi) useAuthStore.getState().sinirlariGuncelle(r.bilgi) })
  }, [salt])
  /** Sunucu yanıtını oturuma işler; son hak kullanıldıysa hesap kapandı uyarısı (çıkış sayfa değişince). */
  const yanitiIsle = (r: Awaited<ReturnType<typeof raporIzni>>) => {
    const st = useAuthStore.getState()
    if (r.kalanPdf !== undefined) st.sinirlariGuncelle({ kalanPdf: r.kalanPdf })
    if (r.izin && r.hesapPasif) st.cikisiBeklet(r.mesaj ?? 'Rapor hakkınız doldu. Hesabınız pasif duruma alındı.', yol)
  }
  useEffect(() => {
    const sinif = salt ? 'gecmis-rapor-engelli' : 'yazdirma-engelli'
    let son = 0
    const once = () => {
      if (salt) { if (!GECMIS_RAPOR_CIKTI_IZNI) document.body.classList.add(sinif); return }
      const st = useAuthStore.getState()
      const u = st.user
      if (Date.now() - onayli.current < 5000) { onayli.current = 0; return } // düğmeyle izin alınmış, sayaç artmış
      const e = raporEngeli(u)
      if (e) { document.body.classList.add(sinif); setUyari(e); return }
      if (!u || Date.now() - son < 2000) return
      son = Date.now()
      // Ctrl+P: bekletilemez; sayılır, sunucu reddederse bir sonraki yazdırma engellenir
      void raporIzni(u.token, 'pdf', raporIstegi(cRef.current)).then((r) => { yanitiIsle(r); if (!r.izin) setUyari(r.mesaj ?? null); else if (r.hesapPasif) setUyari(null) })
    }
    const sonra = () => document.body.classList.remove(sinif)
    window.addEventListener('beforeprint', once)
    window.addEventListener('afterprint', sonra)
    return () => { window.removeEventListener('beforeprint', once); window.removeEventListener('afterprint', sonra); sonra() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salt])
  /** Düğmeyle çıktı: önce yerel engel, sonra sunucu izni (personel / sınır / pasif / süre). Dosyanın kopyası kütüğe yazılır. */
  const ciktiIzni = async (olay: 'pdf' | 'docx'): Promise<boolean> => {
    if (salt) return false
    const st = useAuthStore.getState()
    const e = raporEngeli(st.user)
    if (e) { setUyari(e); return false }
    if (!st.user) return true
    const r = await raporIzni(st.user.token, olay, raporIstegi(cRef.current))
    yanitiIsle(r)
    if (!r.izin) { setUyari(r.mesaj ?? 'Rapor çıktısı alınamadı.'); if (r.oturumBitti) st.logout(r.mesaj ?? null); return false }
    setUyari(null)
    return true
  }
  const yazdir = async () => { if (await ciktiIzni('pdf')) { onayli.current = Date.now(); window.print() } }
  const storeSetField = useCaseStore((s) => s.setField)
  const storeSetFields = useCaseStore((s) => s.setFields)
  // Salt okunur kopyada içerik seçimi değiştirilemez (düzenlenen dosyaya hiçbir şey yazılmaz)
  const setField: typeof storeSetField = salt ? hicbirSey : storeSetField
  const setFields: typeof storeSetFields = salt ? hicbirSey : storeSetFields
  const settings = useSettingsStore((s) => s.settings)
  const order = useMemo(() => raporSirasi({ customGroups: settings.customGroups }), [settings.customGroups])
  const all = useMemo(() => evaluateAll(c, settings), [c, settings])
  const summary = useMemo(() => ozetHesapla(all, settings.summaryScope), [all, settings.summaryScope])
  const [showProv, setShowProv] = useState(false)
  const [vurgula, setVurgula] = useState(!salt)
  const [panel, setPanel] = useState<'icerik' | 'eksikler'>('icerik')
  const simdi = useMemo(() => new Date().toISOString(), [])
  const generatedAt = salt?.kayit.tarih ?? simdi
  const labelSet = (PARTY_LABELS as { sets: { id: string; labels: string[] }[] }).sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza'))!
  const groups = raporGruplari(all, settings, order)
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
  const etkinModuller = raporModulleri(settings)
  const tumBolumIdleri = [...SABIT_BOLUMLER.map((b) => b.id), ...groups.map((x) => x.g), ...etkinModuller.map(modulBolumId), EKLER_BOLUMU.id, 'sonuc']
  const tumKartAnahtarlari = groups.flatMap((x) => x.cards.map((k) => keyOf(k.def.id, k.entityIndex)))
  const setHaric = (next: Set<string>) => setField('rapor.haricKartlar', [...next])
  const toggleKart = (k: EvaluatedCard, on: boolean) => { const next = new Set(haric); const key = keyOf(k.def.id, k.entityIndex); if (on) next.delete(key); else next.add(key); setHaric(next) }
  const tumunuSec = () => setFields({ 'rapor.bolumler': {}, 'rapor.haricKartlar': [], 'rapor.haricDurumlar': [] })
  const hicbiriniSecme = () => setFields({ 'rapor.bolumler': Object.fromEntries(tumBolumIdleri.map((id) => [id, false])), 'rapor.haricKartlar': tumKartAnahtarlari })

  const pages: { title: string; logo?: string; body: React.ReactNode }[] = []

  const plan = raporPlani(c, settings, all, { bolumler, haricKartlar: haric, haricDurumlar: haricDurum })
  const raporKartlari: EvaluatedCard[] = plan.flatMap((b) => b.tur === 'kartlar' ? b.list : [])
  // Ekler — Fotoğraflar: seçim panelinde kutu yalnız rapora eklenecek ek varken; kartlarda "Ek: Fotoğraf n"
  const ekBolumu = plan.find((b): b is Extract<typeof b, { tur: 'ekler' }> => b.tur === 'ekler')
  const ekAdayVar = raporEkleri(c, raporKartlari).ogeler.length > 0
  const fotoNo = (k: EvaluatedCard) => ekBolumu?.kartFoto[keyOf(k.def.id, k.entityIndex)]
  for (const b of plan) {
    // Kapak
    if (b.tur === 'kapak') pages.push({ title: 'Kapak', body: (
      <div className="flex h-[250mm] flex-col items-center justify-between py-10 text-center">
        <img src="/brand/logo.jpg" alt="" className="h-60 object-contain" />
        <div><div className="text-3xl font-bold">{c.dosya.firma}</div><div className="mt-2 text-xl">{c.dosya.raporTuru}</div><div className="mt-8 text-lg">{title}</div><div className="mt-2 text-sm">Dosya No: {c.dosya.dosyaNo || '—'} · {c.dosya.suc}</div><div className="mt-1 text-sm">{[c.dosya.il, c.dosya.ilce, c.dosya.mahalle].filter(Boolean).join(' / ')}</div></div>
        <img src="/brand/tubir.png" alt="" className="h-24 object-contain" />
      </div>) })
    // Taraflar
    else if (b.tur === 'taraflar') pages.push({ title: 'Taraflar ve Görevlendirme', body: (
      <div className="text-[12px]">
        <h2 className="my-3 text-center text-base font-bold">{title}</h2>
        <table className="w-full border-collapse"><tbody>
          {tarafSatirlari(c).map(([l, v], i) => <tr key={`${i}-${l}`}><td className="w-56 border border-black px-2 py-0.5 font-bold">{l}</td><td className="border border-black px-2 py-0.5">{v}</td></tr>)}
        </tbody></table>
      </div>) })
    // Açıklamalar
    else if (b.tur === 'aciklamalar') pages.push({ title: 'Açıklamalar', body: <div><h2 className="my-3 text-center text-base font-bold">AÇIKLAMALAR</h2>{legalParagraphs(legalVariant(c.dosya.raporTuru), settings.textOverrides).map((p, i) => <p key={i} className="mb-2 indent-8 text-justify text-[12px] leading-relaxed">{p.trim()}</p>)}</div> })
    // 1. Yer zaman
    else if (b.tur === 'yer-zaman') pages.push({ title: '1. Kazanın Yeri ve Zamanı', body: (
      <table className="w-full text-[12px]"><tbody>
        {yerZamanSatirlari(c).map(([l, v]) => <tr key={l}><td className="w-56 border border-black px-2 py-0.5 font-bold">{l}</td><td className="border border-black px-2 py-0.5">{v}</td></tr>)}
      </tbody></table>) })
    // Modül bölümleri (1. bölüme / ilgili gruba bağlı ya da sonuçtan önce)
    else if (b.tur === 'modul') { const Sec = b.m.ReportSection!; pages.push({ title: b.baslik, body: <Sec caseData={c} settings={settings} /> }) }
    // Kart grupları (3'er kart bir sayfa)
    else if (b.tur === 'kartlar') {
      const { g, idx, ek, list } = b
      for (let i = 0; i < list.length; i += 3) {
        pages.push({ title: `${groupTitle(settings, g)}${idx !== null ? ` — ${ek?.singular} ${idx + 1}` : ''}`, logo: LOGO[g], body: (
          <div className="text-[11px]">
            {i === 0 && <h2 className="my-2 text-center text-sm font-bold">{title}{idx !== null ? ` — ${(ek?.singular ?? '').toLocaleUpperCase('tr-TR')} ${idx + 1}` : ''}</h2>}
            {list.slice(i, i + 3).map((k) => <KartBlok key={k.def.id} k={k} kisa={settings.reportAranmadi === 'kisa' && eqTR(k.result.incelemeDurumu, 'Aranmadı')} showProv={showProv} vurgula={vurgula} fotoNo={fotoNo(k)} />)}
          </div>) })
      }
    }
    // Normatif kurallar: sürücü / yaya / yolcu kartlarının ardından; yol ve çevre (dosya) 2. Yol Elemanları'nın ardından
    // Ekler — Fotoğraflar: sayfa başına 4 görsel (2 × 2); diğer dosyalar son sayfada adıyla
    else if (b.tur === 'ekler') {
      const foto = b.ogeler.filter((o) => o.no), diger = b.ogeler.filter((o) => !o.no)
      const parca = Math.max(1, Math.ceil(foto.length / 4))
      for (let i = 0; i < parca; i++) pages.push({ title: 'Ekler — Fotoğraflar', body: (
        <div className="text-[11px]" data-testid="rapor-ekler">
          {i === 0 && <h2 className="my-3 text-center text-base font-bold">EKLER — FOTOĞRAFLAR</h2>}
          {foto.length > 0 && <div className="grid grid-cols-2 gap-4">{foto.slice(i * 4, i * 4 + 4).map((o) => <RaporFoto key={o.meta.id} caseId={c.id} o={o} />)}</div>}
          {i === parca - 1 && diger.length > 0 && <div className="mt-4 break-inside-avoid"><div className="mb-1 font-bold">Diğer ekler</div><table className="w-full border-collapse"><thead><tr><th className="border border-black px-2 py-0.5 text-left">Ek</th><th className="border border-black px-2 py-0.5 text-left">Bölüm</th><th className="border border-black px-2 py-0.5 text-left">Açıklama</th></tr></thead><tbody>
            {diger.map((o) => <tr key={o.meta.id}><td className="border border-black px-2 py-0.5">{o.meta.name} ({boyutMetni(o.meta.size)})</td><td className="border border-black px-2 py-0.5">{o.grup}</td><td className="border border-black px-2 py-0.5">{o.meta.aciklama}</td></tr>)}
          </tbody></table></div>}
        </div>) })
    }
    else if (b.tur === 'normatif') pages.push({ title: b.kapsam === 'dosya' ? `${groupTitle(settings, b.g)} · Yol ve çevre normatif kuralları` : `${groupTitle(settings, b.g)} — ${b.ek?.singular} ${b.idx! + 1} · Normatif kurallar`, logo: LOGO[b.g], body: <NormatifRaporBlok kapsam={b.kapsam} veri={b.veri} yolHizi={(c.kazaYeri as Record<string, unknown>).azamiHiz} overrides={settings.normatifOverrides} /> })
  }
  // Sonuç
  if (plan.some((b) => b.tur === 'sonuc')) pages.push({ title: 'Sonuç', body: (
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
      {salt ? <>
        <PageHeader title={`Geçmiş Rapor ${raporNoMetni(salt.kayit.no)}`} subtitle={`${new Date(salt.kayit.tarih).toLocaleString('tr-TR')} tarihinde ${salt.kayit.olay.toUpperCase()} olarak üretilen raporun dondurulmuş kopyası · ${pages.length} sayfa`}
          actions={<><Badge tone="gri">Salt okunur</Badge><Toggle checked={showProv} onChange={setShowProv} label={<span className="text-xs">Kaynak notları</span>} /><Link to="/hesabim" className="btn-outline">← Hesabım</Link></>} />
        <div className="no-print -mt-2 mb-4 rounded-lg border border-krem-200 bg-white/70 px-3 py-2 text-xs text-gri" data-testid="salt-okunur">
          Bu görünüm raporun üretildiği andaki dosya verisini gösterir; açık dosyanız değişmez. Metinler güncel içerik paketi ve ayarlarla yeniden dizilir.
          {salt.kayit.hash && <> Özet (SHA-256): <span className="break-all font-mono">{salt.kayit.hash}</span></>}
        </div>
      </> : <>
      <PageHeader title="Rapor Önizleme — A4 Belge Modu" subtitle={`${pages.length} sayfa. Excel sayfa sırası: Kapak → Taraflar → 1. → 2. → 3. (ST-02) → 4 → 5 → 6 → 9Y → modüller → Sonuç.`}
        actions={<><Toggle checked={vurgula} onChange={setVurgula} label={<span className="text-xs">Eksikleri vurgula</span>} /><Toggle checked={showProv} onChange={setShowProv} label={<span className="text-xs">Kaynak notları</span>} /><button className="btn-outline" disabled={!!engel} title={engel ?? undefined} onClick={() => void ciktiIzni('docx').then((ok) => { if (ok) return Promise.all([import('@/lib/docx'), ekBolumu ? raporGorselleri(c.id, ekBolumu.ogeler.filter((o) => o.no).map((o) => o.meta)) : undefined]).then(([m, gorseller]) => m.exportDocx(c, summary, all, settings, { bolumler, haricKartlar: haric, haricDurumlar: haricDurum }, gorseller)) })}>DOCX</button><button className="btn-primary" disabled={!!engel} title={engel ?? undefined} onClick={() => void yazdir()}>PDF / Yazdır</button></>} />
      {(uyari ?? engel) && <div role="alert" data-testid="rapor-engel" className="no-print -mt-2 mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{uyari ?? engel}</div>}
      {!engel && typeof user?.kalanPdf === 'number' && <p className="no-print -mt-2 mb-3 text-xs text-gri">Kalan rapor çıktısı hakkı (PDF + DOCX): <b>{user.kalanPdf}</b>{user.pdfSiniri != null ? ` / ${user.pdfSiniri}` : ''}</p>}
      <div className="no-print -mt-3 mb-4 flex flex-wrap items-center gap-2">
        {eksikler.length ? <Badge tone={hataSayisi ? 'kirmizi' : 'altin'} title={`${hataSayisi} zorunlu, ${eksikler.length - hataSayisi} öneri`}>{eksikler.length} eksik alan</Badge> : <Badge tone="yesil">Tüm alanlar dolu</Badge>}
        {eksikler.length > 0 && <button className="text-xs text-lacivert underline-offset-2 hover:underline" onClick={() => setPanel('eksikler')}>Eksikleri gör</button>}
      </div>
      </>}

      <div className={cn('print-block grid gap-4', !salt && 'lg:grid-cols-[320px_1fr]')}>
        {!salt && <aside className="no-print kart self-start p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto scroll-thin">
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
                  {etkinModuller.filter((m) => modulYeri(m, order) === b.id).map((m) => <BolumKutusu key={m.manifest.id} checked={dahil(modulBolumId(m))} onChange={(v) => setField(`rapor.bolumler.${modulBolumId(m)}`, v)} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} />)}</li>)}
                {order.map((g) => {
                  const grp = groups.find((x) => x.g === g)
                  const moduller = etkinModuller.filter((m) => modulYeri(m, order) === g)
                  if (!grp && !moduller.length) return null
                  return (
                    <li key={g} className="space-y-1">
                      {grp && <GrupSecimi g={g} cards={grp.cards} dahil={dahil(g)} onGrup={(v) => setField(`rapor.bolumler.${g}`, v)} kartDahil={kartDahil} durumDisi={durumDisi} onKart={toggleKart} />}
                      {moduller.map((m) => <BolumKutusu key={m.manifest.id} checked={dahil(modulBolumId(m))} onChange={(v) => setField(`rapor.bolumler.${modulBolumId(m)}`, v)} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} />)}
                    </li>
                  )
                })}
                {etkinModuller.filter((m) => modulYeri(m, order) === 'sonuc-oncesi').map((m) => <li key={m.manifest.id}><BolumKutusu checked={dahil(modulBolumId(m)) && modulRapordaMi(c, m)} onChange={(v) => { setField(`rapor.bolumler.${modulBolumId(m)}`, v); if (m.manifest.id === 'sorumluluk') setField('modules.sorumluluk.raporaEkle', v) }} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} /></li>)}
                {ekAdayVar && <li><BolumKutusu checked={dahil(EKLER_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${EKLER_BOLUMU.id}`, v)} label={EKLER_BOLUMU.label} /></li>}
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
        </aside>}

        <div className="belge belge-kaydir min-w-0">
          {pages.map((p, i) => (
            <div key={i} className="a4">
              <ReportHeader pageNo={i + 1} total={pages.length} logo={p.logo} frozenDate={generatedAt} caseData={c} />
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
function St02Blok({ k, kisa, showProv, vurgula, fotoNo }: { k: EvaluatedCard; kisa: boolean; showProv: boolean; vurgula: boolean; fotoNo?: number[] }) {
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
        {fotoNo?.length ? <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[10px]">{fotoNoMetni(fotoNo)}</td></tr> : null}
      </tbody></table>
    </div>
  )
}

/** Rapordaki ek görseli (A4 ızgarasında; içerik IndexedDB'den / gerekirse sunucudan) */
function RaporFoto({ caseId, o }: { caseId: string; o: RaporEkOgesi }) {
  const { url, durum } = useEkUrl(caseId, o.meta)
  return (
    <figure className="break-inside-avoid text-center">
      <div className="flex h-[95mm] items-center justify-center border border-gray-300 bg-white">
        {url ? <img src={url} alt={fotoEtiketi(o)} className="max-h-full max-w-full object-contain" /> : <span className="text-[10px] italic text-gray-500">{durum === 'yok' ? 'Görsel bu cihazda bulunamadı' : 'Yükleniyor…'}</span>}
      </div>
      <figcaption className="mt-1 text-[10px]">{fotoEtiketi(o)}</figcaption>
    </figure>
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

function KartBlok({ k, kisa, showProv, vurgula, fotoNo }: { k: EvaluatedCard; kisa: boolean; showProv: boolean; vurgula: boolean; fotoNo?: number[] }) {
  const r = k.result, d = k.def, e = k.entry
  if (r.st02) return <St02Blok k={k} kisa={kisa} showProv={showProv} vurgula={vurgula} fotoNo={fotoNo} />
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
        {fotoNo?.length ? <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[10px]">{fotoNoMetni(fotoNo)}</td></tr> : null}
      </tbody></table>
    </div>
  )
}
