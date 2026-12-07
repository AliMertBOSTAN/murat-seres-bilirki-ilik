import { useEffect, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { listItems, PARTY_LABELS, REPORT_META } from '@/content'
import { ILLER, IL_ILCE_VERSION, getIlceler, getMahalleler } from '@/data/reference'
import { Field, Select, TextInput, ComboInput, PageHeader } from '@/ui/primitives'
import { AramaliSecim } from '@/ui/AramaliSecim'
import { Link } from 'react-router-dom'
import type { DosyaTuru } from '@/model/case'
import { importCaseJson } from '@/lib/io'
import { KayitliDosyalar } from '@/components/KayitliDosyalar'
import { jsonYedeginiYukle } from '@/lib/caseSync'
import { importFromExcel } from '@/lib/excelImport'
import { exportVeriSablonu } from '@/lib/veriSablonu'
import { effectiveFactors } from '@/engine/selectors'
import { download } from '@/lib/io'
import { useSettingsStore } from '@/store/settingsStore'
import { useAuthStore } from '@/store/authStore'
import { veriGirisiMi } from '@/lib/yetki'
import { DURUM_ETIKETI, type AtamaBilgisi } from '@/lib/atama'

export function GirisPage() {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const loadSample = useCaseStore((s) => s.loadSample)
  const newCase = useCaseStore((s) => s.newCase)
  const loadCase = useCaseStore((s) => s.loadCase)
  const setTitle = useCaseStore((s) => s.setTitle)
  const [mahalleler, setMahalleler] = useState<string[]>([])
  useEffect(() => { void getMahalleler(c.dosya.il, c.dosya.ilce).then(setMahalleler) }, [c.dosya.il, c.dosya.ilce])
  const settings = useSettingsStore((s) => s.settings)
  const setField2 = setField
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const sets = (PARTY_LABELS as { sets: { id: string; title: string }[] }).sets
  const meta = REPORT_META as unknown as Record<string, string>
  const veriGirisi = veriGirisiMi(useAuthStore((s) => s.user))
  const atama = c.atama as AtamaBilgisi | undefined

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader sheet="Giriş" title="Kapak ve Dosya Kimliği" subtitle="Excel'deki Giriş sayfasının karşılığı. İl → ilçe → mahalle/köy bağımlı listeleri Tanım'daki COUNTIF/VLOOKUP motoru yerine güncel yerleşim listesinden (81 il, 973 ilçe, 74 bin mahalle/köy) gelir; nüfus ve taşıt tabloları Excel'den."
        actions={<>
          {!veriGirisi && <button className="btn-primary" onClick={() => loadSample()} title="Excel v2 örnek verisini (Ankara / Ayaş / Şeyhmuhittin, 01.09.2025 17:45 …) tek tıkla yükle">★ Örnek dosyayı yükle</button>}
          <button className="btn-outline" onClick={() => newCase()}>{veriGirisi ? 'Yeni veri girişi' : 'Yeni dosya'}</button>
          <label className="btn-outline cursor-pointer" title="Tek dosya (.seres.json) ya da 'Tümünü JSON olarak indir' yedeği">İçe aktar<input type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void jsonYedeginiYukle(f).then((y) => y ? setImportMsg(`Yedekten ${y.eklenen} dosya alındı${y.atlanan ? `, ${y.atlanan} dosya atlandı (bu cihazdaki daha yeni ya da geçersiz)` : ''}.`) : importCaseJson(f).then((cc) => { if (cc) loadCase(cc) })) }} /></label>
          <label className="btn-outline cursor-pointer" title="SERES veri şablonu (dosyanın tamamı: alanlar, araç/sürücü/yaya/yolcu, tüm kartlar, normatif) ya da EĞİTİM 001.xlsx (v1/v2 düzeni; Giriş, Grş 1 ve 8 ST-02 kartı) — biçim otomatik tanınır">Excel'den içe aktar<input type="file" accept=".xlsx,.xlsm" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = '' /* aynı dosya yeniden seçilebilsin */; if (f) void importFromExcel(f, settings.lastHash).then(({ caseData, report }) => { loadCase(caseData); setImportMsg(`${report.fields} alan, ${report.entries} kart girişi${report.normatif ? `, ${report.normatif} normatif cevap` : ''} alındı.${report.warnings.length ? ' Uyarılar: ' + report.warnings.join(' ') : ''}`) }).catch((err) => setImportMsg(`Excel okunamadı: ${String(err)}`)) }} /></label>
          {!veriGirisi && <button className="btn-outline" title="Bu dosyanın tamamını SERES veri şablonu olarak indirir; Excel'de düzenleyip 'Excel'den içe aktar' ile geri yükleyebilirsiniz" onClick={() => void exportVeriSablonu(c, effectiveFactors(settings).filter((d) => !d.draft || c.factorEntries.some((e) => e.factorId === d.id)), settings.normatifOverrides).then((b) => download(`${(c.title || 'dosya').replace(/[^\p{L}\p{N}]+/gu, '_')}.xlsx`, b))}>Excel'e aktar</button>}
        </>} />
      {veriGirisi && <div className="mb-4 rounded-lg border border-camgobegi/40 bg-camgobegi-100 px-3 py-2 text-sm text-lacivert" data-testid="veri-girisi-bilgi"><b>Veri girişi rolü:</b> dosya kimliğini, <Link to="/dosya/veri" className="underline">Veri Girişi</Link> bölümlerini ve <Link to="/dosya/ekler" className="underline">fotoğraf / belgeleri</Link> doldurun; bitince <Link to="/atama" className="font-semibold underline">Bilirkişiye Ata</Link>. Analiz ve rapor bilirkişi tarafından yapılır.</div>}
      {atama && !veriGirisi && <div className="mb-4 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm text-bronz" data-testid="atama-notu">Bu dosya <b>{atama.atayan}</b> tarafından {new Date(atama.atanmaTarihi).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })} tarihinde <b>{atama.atanan}</b> bilirkişisine atandı ({DURUM_ETIKETI[atama.durum] ?? atama.durum}).{atama.not && <> Not: <i>{atama.not}</i></>}</div>}
      {importMsg && <div className="mb-4 rounded-lg bg-camgobegi-100 px-3 py-2 text-sm text-lacivert">{importMsg} <button className="ml-2 text-xs underline" onClick={() => setImportMsg(null)}>kapat</button></div>}
      {c.settingsVersionHash && c.settingsVersionHash !== settings.lastHash && <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm text-bronz">Bu dosya ayar sürümü <b>#{c.settingsVersionHash}</b> ile oluşturuldu; yürürlükteki sürüm <b>#{settings.lastHash}</b>. Dosya kendi dondurulmuş sürümüyle gösteriliyor.<button className="btn-outline !py-1 text-xs" onClick={() => setField2('settingsVersionHash', settings.lastHash)}>Yeni sürüme yükselt</button></div>}

      <section className="kart mb-6 overflow-hidden">
        {/* Telefonda kapak daha alçak: logolar küçülür, iç boşluk azalır (form ekranın üstüne yakın başlar) */}
        <div className="grid items-center justify-items-center gap-4 bg-gradient-to-br from-kagit via-krem to-altin-100/60 p-4 sm:gap-6 sm:p-8 md:grid-cols-[auto_1fr_auto] md:justify-items-stretch">
          <img src="/brand/logo.jpg" alt="ST Bilirkişilik — Adaletin Güvencesi" className="h-28 w-auto object-contain drop-shadow sm:h-44" />
          <div className="w-full text-center">
            <ComboInput options={listItems('firma', settings.listOverrides)} value={c.dosya.firma ?? ''} onChange={(v) => setField('dosya.firma', v)} className="yazi-serbest !border-0 !bg-transparent text-center !font-display !text-2xl !font-semibold sm:!text-3xl !text-lacivert !shadow-none" aria-label="Kurum / firma" />
            <div className="hr-altin my-2" />
            <Select options={listItems('rapor-turu', settings.listOverrides)} value={c.dosya.raporTuru ?? ''} onChange={(v) => setField('dosya.raporTuru', v)} className="yazi-serbest !border-0 !bg-transparent text-center !font-display !text-xl !text-bronz !shadow-none" aria-label="Rapor türü" />
            <div className="mt-3 text-xs text-gri">Dok.No {meta.dokNo} · Rev. {meta.revizyonNo}</div>
          </div>
          <img src="/brand/tubir.png" alt="TÜBİR" className="h-16 w-auto object-contain sm:h-28" />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="kart p-5">
          <h2 className="mb-4 text-xl font-semibold text-lacivert">Dosya kimliği</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dosya başlığı (uygulama içi)"><TextInput value={c.title} onChange={setTitle} /></Field>
            <Field label="Personel adı (bilirkişi)" source="Giriş!M7 ← 'Bil List'!C2:C4" hint="Grş 1!D19 bu alandan beslenir (=Giriş!M7): bilirkişi adı boşsa personel adı kullanılır."><ComboInput options={listItems('personel', settings.listOverrides)} value={c.dosya.personel ?? ''} onChange={(v) => setField('dosya.personel', v)} /></Field>
            <Field label="İl" source={`Giriş!M8 ← Tanım!DS4:DS85 (liste: güncel il/ilçe/mahalle verisi ${IL_ILCE_VERSION})`}><AramaliSecim options={ILLER} value={c.dosya.il ?? ''} onChange={(v) => { if (v !== (c.dosya.il ?? '')) setField('dosya.il', v) }} placeholder="İl yazın / seçin" aria-label="İl" /></Field>
            <Field label="İlçe (bağımlı)" source="Giriş!M9 ← Tanım!BX3:BX150 (liste: güncel 973 ilçe; nüfus eşlemesi il+ilçe)"><AramaliSecim options={getIlceler(c.dosya.il)} value={c.dosya.ilce ?? ''} onChange={(v) => { if (v !== (c.dosya.ilce ?? '')) setField('dosya.ilce', v) }} disabled={!c.dosya.il} placeholder={c.dosya.il ? 'İlçe yazın / seçin' : 'Önce il'} aria-label="İlçe" /></Field>
            <Field label="Mahalle / köy (bağımlı)" source="Giriş!M10 ← Tanım!BZ3:BZ200 (liste: güncel mahalle/köy/mezra verisi)" hint={mahalleler.length ? `${mahalleler.length} kayıt (mahalle, köy, mezra); listede yoksa elle yazılabilir` : c.dosya.ilce ? 'Bu ilçe için mahalle verisi yok; elle yazın.' : undefined}><AramaliSecim serbest options={mahalleler} value={c.dosya.mahalle ?? ''} onChange={(v) => setField('dosya.mahalle', v)} disabled={!c.dosya.ilce} aria-label="Mahalle / köy" /></Field>
            <p className="text-[11px] text-gri sm:col-span-2">İl / ilçe / mahalle kaza yerinin adresidir. Cadde / sokak, no / km, koordinat ve harita: <Link to="/dosya/veri#kazaYeri.adres" className="text-camgobegi hover:underline">Veri Girişi › 1. Kaza Yer ve Zamanı</Link>.</p>
            <div className="grid grid-cols-[88px_1fr] gap-2">
              <Field label="Mahkeme no" source="Giriş!M11"><TextInput type="number" min={1} value={c.dosya.mahkemeNo ?? ''} onChange={(v) => setField('dosya.mahkemeNo', v === '' ? null : Number(v))} /></Field>
              <Field label="Mahkeme" source="Giriş!N11 ← Tanım!C41:C55"><Select options={listItems('mahkeme', settings.listOverrides)} value={c.dosya.mahkemeAdi ?? ''} onChange={(v) => setField('dosya.mahkemeAdi', v)} /></Field>
            </div>
            <Field label="Dosya türü (taraf etiket seti)" source="'Grş 1'!B1 ← Tanım!C64:F79" hint="Yeni Excel'de dosya türü Grş 1!B1'e ayrıldı (1 Ceza, 2 Hukuk, 3 Savcılık, 4 İcra); Giriş!M11 yalnız mahkeme numarası (tutarsızlık #4 çözüldü).">
              <Select options={sets.map((s) => ({ value: s.id, label: s.title }))} value={c.dosya.dosyaTuru ?? 'ceza'} onChange={(v) => setField('dosya.dosyaTuru', v as DosyaTuru)} placeholder="Dosya türü" />
            </Field>
            <Field label="Dosya no" source="Giriş!M12"><TextInput value={c.dosya.dosyaNo ?? ''} onChange={(v) => setField('dosya.dosyaNo', v)} placeholder="2025/216 ESAS" /></Field>
            <Field label="Suçun konusu" source="Giriş!M13 ← 'Bil List'!Y1:Y39" hint="Yeni Excel'in hiyerarşik suç listesi (1. Kişilere karşı … 5. Diğer). Başlık satırları da seçilebilir.">
              <Select options={listItems('suc-turu', settings.listOverrides).map((s) => ({ value: s, label: /^\d\./.test(s) ? `▸ ${s}` : `   ${s}` }))} value={c.dosya.suc ?? ''} onChange={(v) => setField('dosya.suc', v)} />
            </Field>
          </div>
          <div className="mt-4 rounded-lg bg-krem p-3 text-sm">
            <span className="etiket">Rapor başlığı (3!B8)</span>
            <div className="font-display text-lg text-lacivert">{[c.dosya.mahkemeNo, c.dosya.mahkemeAdi, c.dosya.raporTuru].filter(Boolean).join(' ') || '—'}</div>
          </div>
        </section>
        <aside className="space-y-4">
          <KayitliDosyalar />
          <section className="kart p-4 text-xs text-gri">
            <div className="etiket mb-1">Sürüm bilgisi</div>
            İçerik v{c.contentVersion} · Ayar hash <b>{c.settingsVersionHash}</b><br />Oluşturma {new Date(c.createdAt).toLocaleDateString('tr-TR')}
          </section>
        </aside>
      </div>
    </div>
  )
}
