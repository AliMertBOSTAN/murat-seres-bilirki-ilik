import { RehberDugmesi } from '@/components/Rehber'
import { taslaklariYaz } from '@/lib/mutalaaYaz'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { raporBasligi } from '@/lib/mahkeme'
import { mahkemeSablonuMu, RAPOR_DUZENI } from '@/lib/mahkemeSablonu'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { trafikBuroSecenekleri, tutanakMi } from '@/lib/raporTuru'
import { tutanakBasligi } from '@/lib/tutanak'
import { RaporaCevir } from '@/components/RaporaCevir'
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
import { DURUM_ETIKETI, yeniDosyaAc, type AtamaBilgisi } from '@/lib/atama'

const TutanakOku = lazy(() => import('@/components/TutanakOku'))

export function GirisPage() {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const loadSample = useCaseStore((s) => s.loadSample)
  const profilAc = useCaseStore((s) => s.profilSihirbaziAc)
  const loadCase = useCaseStore((s) => s.loadCase)
  const setTitle = useCaseStore((s) => s.setTitle)
  const [mahalleler, setMahalleler] = useState<string[]>([])
  useEffect(() => { void getMahalleler(c.dosya.il, c.dosya.ilce).then(setMahalleler) }, [c.dosya.il, c.dosya.ilce])
  const settings = useSettingsStore((s) => s.settings)
  const setField2 = setField
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const [tutanakAc, setTutanakAc] = useState(false)
  const sets = (PARTY_LABELS as { sets: { id: string; title: string }[] }).sets
  const meta = REPORT_META as unknown as Record<string, string>
  const veriGirisi = veriGirisiMi(useAuthStore((s) => s.user))
  /** Rapor türü kaza tutanağı: mahkeme / bilirkişi alanları yerine kolluk alanları (öteki alanların kaydı durur) */
  const tutanak = tutanakMi(c)
  const atama = c.atama as AtamaBilgisi | undefined

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Kapak ve Dosya Kimliği" subtitle={tutanak ? <>Kaza tutanağını düzenleyen birim ve personel buradan girilir. Ardından <b>Veri Girişi</b>'nde kaza yeri, yol, araç ve kişileri doldurup <b>Tutanak Önizleme</b>'den çıktı alın. Mahkeme ve bilirkişi raporu için aşağıdan rapor türünü değiştirin.</> : <>Raporun kapağı ve dosya kimliği buradan girilir. Yeni bir kaza için <b>Yeni dosya</b>'ya basın: önce birkaç soru (Kaza Profili) gelir, ardından dosya kimliğini (mahkeme, dosya no, il / ilçe) doldurup <b>Veri Girişi</b>'ne geçin. Örnek dosyayla sistemi deneyebilir, mevcut bir dosyayı içe aktarabilirsiniz.</>}
        actions={<>
          {!veriGirisi && <button className="btn-primary" onClick={() => loadSample()} title="Doldurulmuş örnek bir kaza dosyası açar (Ankara / Ayaş, 01.09.2025); sistemi denemek için">★ Örnek dosyayı yükle</button>}
          <button className="btn-outline" onClick={() => { yeniDosyaAc(); profilAc(true) }} title="Boş bir dosya açar; önce Kaza Profili soruları gelir">{veriGirisi ? 'Yeni kaza tutanağı' : 'Yeni dosya'}</button>
          <button className="btn-outline" data-rehber="tutanaktan-doldur" onClick={() => setTutanakAc(true)} title="Resmî kaza tespit tutanağının PDF'ini, taramasını ya da fotoğrafını okuyup bu dosyayı doldurur">Tutanaktan doldur</button>
          <label className="btn-outline cursor-pointer" title="Tek dosya (.seres.json) ya da 'Tümünü JSON olarak indir' yedeği">İçe aktar<input type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void jsonYedeginiYukle(f).then((y) => y ? setImportMsg(`Yedekten ${y.eklenen} dosya alındı${y.atlanan ? `, ${y.atlanan} dosya atlandı (bu cihazdaki daha yeni ya da geçersiz)` : ''}.`) : importCaseJson(f).then((cc) => { if (cc) loadCase(cc) })) }} /></label>
          <label className="btn-outline cursor-pointer" title="Daha önce indirilen SERES veri şablonunu (.xlsx) ya da eski Excel dosyasını açar; biçim kendiliğinden tanınır">Excel'den içe aktar<input type="file" accept=".xlsx,.xlsm" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = '' /* aynı dosya yeniden seçilebilsin */; if (f) void importFromExcel(f, settings.lastHash).then(({ caseData, report }) => { loadCase(caseData); setImportMsg(`${report.fields} alan, ${report.entries} kart girişi${report.normatif ? `, ${report.normatif} normatif cevap` : ''} alındı.${report.warnings.length ? ' Uyarılar: ' + report.warnings.join(' ') : ''}`) }).catch((err) => setImportMsg(`Excel okunamadı: ${String(err)}`)) }} /></label>
          {!veriGirisi && <button className="btn-outline" title="Bu dosyanın tamamını SERES veri şablonu olarak indirir; Excel'de düzenleyip 'Excel'den içe aktar' ile geri yükleyebilirsiniz" onClick={() => void exportVeriSablonu(taslaklariYaz(c, settings), effectiveFactors(settings).filter((d) => !d.draft || c.factorEntries.some((e) => e.factorId === d.id)), settings.normatifOverrides).then((b) => download(`${(c.title || 'dosya').replace(/[^\p{L}\p{N}]+/gu, '_')}.xlsx`, b))}>Excel'e aktar</button>}
        </>} />
      <RehberDugmesi />
      {tutanakAc && <Suspense fallback={null}><TutanakOku onClose={() => setTutanakAc(false)} bitti={(m) => { setTutanakAc(false); setImportMsg(m) }} /></Suspense>}
      {veriGirisi && !tutanak && <div className="mb-4 rounded-lg border border-camgobegi/40 bg-camgobegi-100 px-3 py-2 text-sm text-lacivert" data-testid="veri-girisi-bilgi"><b>Trafik memuru:</b> <b>Yeni kaza tutanağı</b> ile başlayın; dosya kimliğini, <Link to="/dosya/veri" className="underline">Veri Girişi</Link> bölümlerini ve <Link to="/dosya/ekler" className="underline">fotoğraf / belgeleri</Link> doldurun; bitince <Link to="/atama" className="font-semibold underline">Bilirkişiye Ata</Link>. Analiz ve rapor bilirkişi tarafından yapılır.</div>}
      {atama && !veriGirisi && <div className="mb-4 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm text-bronz" data-testid="atama-notu">Bu dosya <b>{atama.atayan}</b> tarafından {new Date(atama.atanmaTarihi).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })} tarihinde <b>{atama.atanan}</b> bilirkişisine atandı ({DURUM_ETIKETI[atama.durum] ?? atama.durum}).{atama.not && <> Not: <i>{atama.not}</i></>}</div>}
      {importMsg && <div className="mb-4 rounded-lg bg-camgobegi-100 px-3 py-2 text-sm text-lacivert">{importMsg} <button className="ml-2 text-xs underline" onClick={() => setImportMsg(null)}>kapat</button></div>}
      {c.settingsVersionHash && c.settingsVersionHash !== settings.lastHash && <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm text-bronz">Bu dosya ayar sürümü <b>#{c.settingsVersionHash}</b> ile oluşturuldu; yürürlükteki sürüm <b>#{settings.lastHash}</b>. Dosya kendi dondurulmuş sürümüyle gösteriliyor.<button className="btn-outline !py-1 text-xs" onClick={() => setField2('settingsVersionHash', settings.lastHash)}>Yeni sürüme yükselt</button></div>}

      <section className="kart mb-6 overflow-hidden" data-rehber="kapak">
        {/* Telefonda kapak daha alçak: logolar küçülür, iç boşluk azalır (form ekranın üstüne yakın başlar) */}
        <div className="grid items-center justify-items-center gap-4 bg-gradient-to-br from-kagit via-krem to-altin-100/60 p-4 sm:gap-6 sm:p-8 md:grid-cols-[auto_1fr_auto] md:justify-items-stretch">
          <img src="/brand/logo.jpg" alt="ST Bilirkişilik — Adaletin Güvencesi" className="h-28 w-auto object-contain drop-shadow sm:h-44" />
          <div className="w-full text-center">
            <ComboInput options={listItems('firma', settings.listOverrides)} value={c.dosya.firma ?? ''} onChange={(v) => setField('dosya.firma', v)} className="yazi-serbest !border-0 !bg-transparent text-center !font-display !text-2xl !font-semibold sm:!text-3xl !text-lacivert !shadow-none" aria-label="Kurum / firma" />
            <div className="hr-altin my-2" />
            {/* Uzun türler tek satırlık kutuda kesilmesin: metin sarılarak yazılır, seçim kutusu üstünde saydam durur */}
            <div className="relative rounded-md px-7 py-1 focus-within:ring-2 focus-within:ring-camgobegi hover:bg-krem/60">
              <div aria-hidden className="text-balance font-display text-xl leading-snug text-bronz">{c.dosya.raporTuru || 'Rapor türünü seçin'}</div>
              <span aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-bronz">▾</span>
              <Select options={listItems('rapor-turu', settings.listOverrides)} value={c.dosya.raporTuru ?? ''} onChange={(v) => setField('dosya.raporTuru', v)} className="absolute inset-0 !h-full !w-full cursor-pointer opacity-0" aria-label="Rapor türü" />
            </div>
            <div className="mt-1"><ListeBaglantisi liste="rapor-turu" metin="Rapor türü seçenekleri" /> <ListeBaglantisi liste="firma" metin="Firma seçenekleri" /></div>
            <div className="mt-3 text-xs text-gri">Dok.No {meta.dokNo} · Rev. {meta.revizyonNo}</div>
          </div>
          <img src="/brand/tubir.png" alt="TÜBİR" className="h-16 w-auto object-contain sm:h-28" />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="kart p-5" data-rehber="dosya-kimligi">
          <h2 className="mb-4 text-xl font-semibold text-lacivert">Dosya kimliği</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dosya başlığı (uygulama içi)"><TextInput value={c.title} onChange={setTitle} /></Field>
            {tutanak ? <Field label="Tutanak no" bilgi="Kaza tutanağının numarası; tutanağın başlığında ve her sayfanın üstünde yazılır."><TextInput value={c.dosya.tutanakNo ?? ''} onChange={(v) => setField('dosya.tutanakNo', v)} aria-label="Tutanak no" /></Field>
              : <Field liste="personel" label="Personel adı (bilirkişi)" bilgi="Raporu hazırlayan kişi. Veri Girişi'ndeki bilirkişi adı boş bırakılırsa raporda bu ad kullanılır." hint="Bilirkişi adı ayrıca girilmezse raporda bu ad kullanılır."><ComboInput options={listItems('personel', settings.listOverrides)} value={c.dosya.personel ?? ''} onChange={(v) => setField('dosya.personel', v)} /></Field>}
            <Field label="İl" bilgi={`Kazanın olduğu il. İlçe ve mahalle listeleri buna göre gelir (güncel il / ilçe / mahalle verisi, ${IL_ILCE_VERSION}).`}><AramaliSecim options={ILLER} value={c.dosya.il ?? ''} onChange={(v) => { if (v !== (c.dosya.il ?? '')) setField('dosya.il', v) }} placeholder="İl yazın / seçin" aria-label="İl" /></Field>
            <Field label="İlçe" bilgi="Önce ili seçin; ilçe listesi seçilen ile göre gelir. İlçe nüfusu istatistik bölümünde kullanılır."><AramaliSecim options={getIlceler(c.dosya.il)} value={c.dosya.ilce ?? ''} onChange={(v) => { if (v !== (c.dosya.ilce ?? '')) setField('dosya.ilce', v) }} disabled={!c.dosya.il} placeholder={c.dosya.il ? 'İlçe yazın / seçin' : 'Önce il'} aria-label="İlçe" /></Field>
            {tutanak ? <Field liste="trafik-buro" label="Trafik büro müdürlüğü" bilgi="Tutanağı düzenleyen trafik birimi; tutanağın başlığında yazılır. Öneriler seçilen il ve ilçeye göre gelir; listede yoksa elle yazın." hint={c.dosya.il ? 'Listede yoksa elle yazılabilir.' : 'Önce ili seçin.'}><AramaliSecim serbest options={trafikBuroSecenekleri(listItems('trafik-buro', settings.listOverrides), c.dosya.il, c.dosya.ilce)} value={c.dosya.trafikBuro ?? ''} onChange={(v) => setField('dosya.trafikBuro', v)} placeholder="Büro yazın / seçin" aria-label="Trafik büro müdürlüğü" /></Field>
              : <Field label="Mahalle / köy" bilgi="Seçilen ilçenin mahalle, köy ve mezraları listelenir; listede yoksa elle yazabilirsiniz." hint={mahalleler.length ? `${mahalleler.length} kayıt (mahalle, köy, mezra); listede yoksa elle yazılabilir` : c.dosya.ilce ? 'Bu ilçe için mahalle verisi yok; elle yazın.' : undefined}><AramaliSecim serbest options={mahalleler} value={c.dosya.mahalle ?? ''} onChange={(v) => setField('dosya.mahalle', v)} disabled={!c.dosya.ilce} aria-label="Mahalle / köy" /></Field>}
            <p className="text-[11px] text-gri sm:col-span-2">{tutanak ? 'İl / ilçe kaza yerinin adresidir. Mahalle / köy, cadde / sokak,' : 'İl / ilçe / mahalle kaza yerinin adresidir. Cadde / sokak,'} no / km, koordinat ve harita: <Link to="/dosya/veri#kazaYeri.adres" className="text-camgobegi hover:underline">Veri Girişi › Kaza Yer ve Zamanı</Link>.</p>
            {tutanak ? <>
              <Field label="Tutanağı dolduran personel" bilgi="Tutanağı düzenleyen kolluk personelinin adı soyadı; tutanağın sonunda imza bölümünde yazılır."><TextInput value={c.dosya.tutanakPersoneli ?? ''} onChange={(v) => setField('dosya.tutanakPersoneli', v)} aria-label="Tutanağı dolduran personel" /></Field>
              <Field label="Personel sicil no" bilgi="İmza bölümünde personelin adının altında yazılır."><TextInput value={c.dosya.tutanakSicilNo ?? ''} onChange={(v) => setField('dosya.tutanakSicilNo', v)} aria-label="Personel sicil no" /></Field>
            </> : <>
            <div className="grid grid-cols-[120px_1fr] gap-2 sm:col-span-2 sm:grid-cols-[1fr_120px_1.6fr]">
              <div className="max-sm:col-span-2"><Field label="Mahkemenin ili" bilgi="Görevlendiren mahkemenin bulunduğu il; kaza ilinden farklı olabilir. Seçerseniz rapor başlığında mahkemeden önce yazılır, boş bırakırsanız raporda yer almaz. Hakim / hakime hesabının sunulan raporu görebilmesi için seçilmelidir."><AramaliSecim options={ILLER} value={c.dosya.mahkemeIli ?? ''} onChange={(v) => { if (v !== (c.dosya.mahkemeIli ?? '')) setField('dosya.mahkemeIli', v) }} placeholder="İsteğe bağlı" aria-label="Mahkemenin ili" /></Field></div>
              <Field label="Mahkeme no" bilgi="Mahkemenin numarası (ör. 1. Ağır Ceza için 1)."><TextInput type="number" min={1} value={c.dosya.mahkemeNo ?? ''} onChange={(v) => setField('dosya.mahkemeNo', v === '' ? null : Number(v))} /></Field>
              <Field liste="mahkeme" label="Mahkeme" bilgi="Görevlendiren mahkeme veya savcılık; raporun kapağında yazılır."><Select options={listItems('mahkeme', settings.listOverrides)} value={c.dosya.mahkemeAdi ?? ''} onChange={(v) => setField('dosya.mahkemeAdi', v)} /></Field>
            </div>
            <Field label="Dosya türü" bilgi="Ceza, hukuk, savcılık ya da icra. Taraf başlıkları buna göre değişir (ör. ceza: sanık / müşteki, hukuk: davacı / davalı); hukuk dosyasında sigorta incelemesi önerilir." hint="Mahkeme seçilince kendiliğinden gelir; gerekirse değiştirin. Taraf başlıkları ve Açıklamalar sayfası buna göre değişir.">
              <Select options={sets.map((s) => ({ value: s.id, label: s.title }))} value={c.dosya.dosyaTuru ?? 'ceza'} onChange={(v) => setField('dosya.dosyaTuru', v as DosyaTuru)} placeholder="Dosya türü" />
            </Field>
            <Field label="Rapor düzeni" bilgi="Mahkeme şablonu: seçilen mahkeme türünün beklediği kapak, içindekiler ve 7 ana bölüm. Mahkemeden bağımsız: SERESLER'in kendi rapor düzeni. Rapora girecek bölüm ve kartları iki düzende de Rapor Önizleme'den seçersiniz." hint="Mahkeme seçilince mahkeme şablonu gelir; istediğiniz an değiştirebilirsiniz.">
              <Select options={[{ value: 'mahkeme', label: `${RAPOR_DUZENI.mahkeme} — ${(sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza')) ?? sets[0]).title.trim()}` }, { value: 'serbest', label: RAPOR_DUZENI.serbest }]} value={mahkemeSablonuMu(c) ? 'mahkeme' : 'serbest'} onChange={(v) => { if (v) setField('rapor.sablon', v) }} />
            </Field>
            <Field label="Dosya no" bilgi="Mahkeme / savcılık dosya numarası (ör. 2025/216 Esas). Kapakta ve her sayfanın başlığında yazılır."><TextInput value={c.dosya.dosyaNo ?? ''} onChange={(v) => setField('dosya.dosyaNo', v)} placeholder="2025/216 ESAS" /></Field>
            </>}
            <Field liste="suc-turu" label="Suçun konusu" bilgi="Dosyadaki suç ya da uyuşmazlık konusu (ör. taksirle yaralama). Rapor girişinde yazılır." hint="Listeden seçin; ana başlıklar da seçilebilir.">
              <Select options={listItems('suc-turu', settings.listOverrides).map((s) => ({ value: s, label: /^\d\./.test(s) ? `▸ ${s}` : `   ${s}` }))} value={c.dosya.suc ?? ''} onChange={(v) => setField('dosya.suc', v)} />
            </Field>
          </div>
          <div className="mt-4 rounded-lg bg-krem p-3 text-sm">
            <span className="etiket">{tutanak ? 'Tutanak başlığı' : 'Rapor başlığı (3!B8)'}</span>
            <div className="font-display text-lg text-lacivert">{(tutanak ? tutanakBasligi(c).slice(1).join(' – ') : raporBasligi(c.dosya)) || '—'}</div>
            {tutanak && <div className="mt-3 flex flex-wrap items-center gap-3"><RaporaCevir /><span className="text-xs text-gri">Bilgiler korunur; Taraflar ve Görevlendirme bölümü açılır.</span></div>}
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
