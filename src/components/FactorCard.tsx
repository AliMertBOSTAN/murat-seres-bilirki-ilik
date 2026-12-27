import { MutalaaAlani } from '@/components/MutalaaAlani'
import { EkBilirkisiIste } from '@/components/EkBilirkisiIste'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { FactorDef, FactorEntry, FactorResult } from '@/engine/types'
import { kartSecenekleri } from '@/lib/kartListeleri'
import { effectiveProfiles, listItems, listIdForCell, loadLibraryRows } from '@/content'
import { findEntry, useCaseStore } from '@/store/caseStore'
import type { EkMeta } from '@/model/ek'
import { EkListesi } from './EkListesi'
import { useSettingsStore } from '@/store/settingsStore'
import { StatusChip } from '@/ui/StatusChip'
import { Badge, ComboInput, Drawer, Modal, Segmented, Select, TextArea, TextInput } from '@/ui/primitives'
import { cn } from '@/ui/cn'
import { OrtakListeSecimi } from './OrtakListeSecimi'
import { somutListesi, tedbirListesi } from '@/engine/st02'
import { kartVerisi, kisiTuruMu } from '@/lib/kisiVerisi'
import type { St02Entry } from '@/engine/types'
import { KartEtkiliUyari } from './EtkiliUyari'
import { ProvenancePanel } from './ProvenancePanel'
import { ModuleSuggestionStrip } from './ModuleSuggestionStrip'
import { excelText } from '@/engine/excel-compat'
import { INPUT_FIELDS, INPUT_FIELDS_V1 } from '@/content'
import { St02Card } from './St02Card'
import { DereceSecimi, IncelemeSecimi, KART_GOVDE, KART_SIRASI, KART_SUTUN } from './DurumSecimi'
import { dereceBekliyor, dereceSecenekleri, gecerliProfil } from '@/engine/durumKurali'
import { YontemSecimi } from './TespitSecimi'
import { DelilSecici } from './DelilSecici'
import { yontemleriOku } from '@/lib/tespit'
import { delilKodlariOku, delilKodlariYaz } from '@/lib/delil'

const INPUT_LABELS: Record<string, string> = Object.fromEntries([...(INPUT_FIELDS_V1.grs1 as { path: string; label: string }[]), ...(INPUT_FIELDS.grs1 as { path: string; label: string }[])].map((f) => [f.path, f.label]))

export function FactorCard(props: { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined; result: FactorResult; compact?: boolean }) {
  if (props.def.template === 'st02' && props.def.st02 && props.result.st02) return <St02Card {...props} />
  return <V1Card {...props} />
}

function V1Card({ def, entityIndex, entry, result, compact = false }: { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined; result: FactorResult; compact?: boolean }) {
  const updateEntry = useCaseStore((s) => s.updateEntry)
  const settings = useSettingsStore((s) => s.settings)
  const [why, setWhy] = useState(false)
  const [openAciklama, setOpenAciklama] = useState(!compact)
  const [openLib, setOpenLib] = useState(false)
  const [libRows, setLibRows] = useState<{ row: number; cells: Record<string, unknown> }[] | null>(null)
  const openLibrary = () => { setOpenLib(true); if (!libRows) void loadLibraryRows(def).then(setLibRows) }
  const patch = (p: Partial<FactorEntry>) => updateEntry(def.id, entityIndex, p)
  const tespit = { yontemler: entry?.tespit?.yontemler ?? [], puanlar: entry?.tespit?.puanlar ?? [], delilKodu: entry?.tespit?.delilKodu ?? null, dogrulama: entry?.tespit?.dogrulama ?? null }
  const vs = def.valueSource as { kind: string; path?: string; cell?: string; listId?: string }
  const isInput = vs.kind === 'input'
  const inputPath = isInput && vs.path ? vs.path.replace('[]', `[${entityIndex ?? 0}]`) : null
  const valueOptions = useMemo(() => {
    // Ayarlarda değer kaynağı listesi (valueSource.listId) seçilmişse önce o kullanılır.
    if (vs.listId) return listItems(vs.listId, settings.listOverrides)
    const fromOptions = def.options.filter((o) => !/[:：]\s*$/.test(o.label) && o.label.trim() !== def.subTitle.trim()).map((o) => o.label.trim())
    if (fromOptions.length) return Array.from(new Set(fromOptions))
    const lid = def.sourceRef.sheet ? listIdForCell(def.sourceRef.sheet, `E${(def.sourceRef.statusRow ?? 0) - 1}`) : undefined
    return listItems(lid, settings.listOverrides)
  }, [def, vs.listId, settings.listOverrides])
  const yontemList = listItems('tespit-yontemi', settings.listOverrides)
  const sorumluList = listItems('sorumlu', settings.listOverrides)
  const hakimList = listItems('hakim-savci-tespit', settings.listOverrides)
  const dogrulamaList = listItems('tespit-dogrulama', settings.listOverrides)
  const warnings: string[] = []
  if (!result.durumDefined) warnings.push(`Bu ${result.durumGirdisi === 'derece' ? 'nedensellik derecesi' : 'İnceleme Durumu'} için durum kuralı tanımlı değil; durumu belirlemek için başka bir seçenek seçin ya da yöneticiye bildirin.`)
  const ek = def.ekDosya as { on?: string }
  if (ek.on === 'sorumlu') warnings.push('Ek dosya işareti bu kartta Sorumlu alanına göre açılır.')
  const draft = def.draft
  // Sürücü / yolcu / yaya, araç ek ve 2.2 kartları: ST-02 kartlarıyla aynı bölümler ve sıra; durumu nedensellik derecesi belirler (22.12.2026).
  // Yönetici kartı İnceleme Durumu profilinde bıraktıysa o belirler; kişi kartında derece yine kayda girer.
  const derece = result.durumGirdisi === 'derece'
  const numarali = derece || kisiTuruMu(def.perEntity)
  // Listeden sonradan çıkarılmış ama bu dosyada seçili madde görünür kalır
  const incelemeler = [...new Set([...kartSecenekleri(def, 'inceleme').map((x) => x.metin), String(entry?.incelemeDurumu ?? '')])].filter(Boolean)
  const profilAdi = useMemo(() => gecerliProfil(def, effectiveProfiles(settings), settings.engine)?.id ?? def.statusProfile, [def, settings])
  const dereceler = dereceSecenekleri(listItems('st02-derece', settings.listOverrides))
  const st: St02Entry = entry?.st02 ?? {}
  const patchSt = (p: Partial<St02Entry>) => patch({ st02: { ...st, ...p } })
  const code = def.displayCode || ''

  const dereceSecimi = <DereceSecimi deger={st.derece ?? ''} dereceler={dereceler} onChange={(v) => patchSt({ derece: v })} isaret="v1-derece" belirler={derece} bekleyen={dereceBekliyor(result) ? result.incelemeDurumu : undefined} />

  return (
    <article id={`kart-${def.id}-${entityIndex ?? 0}`} className={cn('kart overflow-hidden', draft && 'border-dashed')}>
      <KartEtkiliUyari def={def} entityIndex={entityIndex} />
      {/* Üst şerit */}
      {/* Telefonda başlık tam satır (kırpılmadan sarar); durum çipi ve "Neden?" alt satırda */}
      <header data-rehber="kart-baslik" className="flex flex-wrap items-center gap-3 border-b border-krem-200 bg-white/60 px-4 py-3">
        <div className="min-w-0 flex-1 max-sm:basis-full">
          <div className="flex flex-wrap items-center gap-2">
            {code && <span className="font-mono text-xs font-semibold text-camgobegi">{code}</span>}
            <h3 className="text-lg font-semibold text-lacivert sm:truncate" title={def.title}>{def.title.replace(/^\s*[\d.]+\s*/, '')}</h3>
            {draft && <Badge tone="altin" title="Henüz rapor şablonuna bağlanmamış bilgi bankası başlığı">taslak</Badge>}
            {def.perEntity && <Badge tone="gri">{def.perEntity} {(entityIndex ?? 0) + 1}</Badge>}
          </div>
          {def.aranan && <p className="mt-0.5 truncate text-xs text-gri" title={def.aranan}>{def.aranan}</p>}
        </div>
        <EkDugmesi def={def} entityIndex={entityIndex} entry={entry} bayrak={result.ekDosyaBayragi ? result.ekDosyaBayragi.trim() || 'Ek dosya gerekli' : ''} />
        <StatusChip value={result.durum} defined={result.durumDefined} size="lg" />
        <button data-rehber="neden-nasil" className="btn-outline !py-1 text-xs" onClick={() => setWhy(true)} title="Bu sonuç hangi girdi ve kuraldan geldi?">Neden / Nasıl?</button>
      </header>

      <div className={cn(KART_GOVDE, 'lg:grid-cols-[1.1fr_1fr]')}>
        {/* Sol: tanım, değer, kazada durumu, mütalaa */}
        <div className={KART_SUTUN}>
          <KartVerisi def={def} entityIndex={entityIndex} />
          <div data-rehber="v1-tanim" className={KART_SIRASI.tanim}>
            <button className="flex w-full items-center justify-between text-left max-sm:min-h-11" onClick={() => setOpenAciklama((v) => !v)} aria-expanded={openAciklama}>
              <span className="etiket">{numarali ? '1. Tanım' : 'Açıklama ve Nedensellik'} <span className="ml-1 font-normal normal-case tracking-normal text-gri">(kütüphaneden{def.textLevel === 'option' ? ', seçeneğe özel' : def.textLevel === 'factor' ? ', etkene özel' : ''})</span></span>
              <span className="text-xs text-gri">{openAciklama ? '▾' : '▸'}</span>
            </button>
            {openAciklama && <div className="mt-2 text-sm leading-relaxed"><TextBlock label={numarali ? 'Tanım' : 'Açıklama'} text={result.aciklama} /></div>}
          </div>
          {openAciklama && (
            <div className="space-y-2 text-sm leading-relaxed lg:-mt-2">
              <TextBlock label={numarali ? '3. Nedensellik tanımı' : 'Nedensellik'} text={result.nedensellik} />
              {result.extra.map((e, i) => <TextBlock key={i} label={e.label} text={e.text} />)}
            </div>
          )}
          <div className="rounded-lg border border-krem-200 bg-white p-3" data-rehber="v1-deger-inceleme">
              <div className="mb-1 flex items-center justify-between"><span className="etiket">{numarali ? `5. Durum sınıflandırması${def.subTitle ? ` — ${def.subTitle}` : ''}` : def.subTitle || 'Değer'}</span>{isInput && <Badge tone="cam" title={settings.showExcelRefs ? `Kaynak: ${vs.cell}` : 'Veri Girişi sayfasından gelir'}>{settings.showExcelRefs ? "Grş 1'den" : 'Veri Girişi'}</Badge>}</div>
              {isInput ? (
                <Link to={`/dosya/veri#${inputPath}`} className="input block truncate bg-krem text-left hover:border-camgobegi" title={`${INPUT_LABELS[vs.path ?? ''] ?? vs.path} alanına git`}>{result.valueText || <span className="text-gri">— Veri Girişi'nde doldurulmamış —</span>}</Link>
              ) : valueOptions.length ? (
                <ComboInput options={valueOptions} value={entry?.selectedValue ?? ''} onChange={(v) => patch({ selectedValue: v })} placeholder="Seçin veya yazın" />
              ) : (
                <TextInput value={entry?.selectedValue ?? ''} onChange={(v) => patch({ selectedValue: v })} placeholder="Değer" />
              )}
            {def.ekDosya.kind === 'manual' && <div className="mt-2"><span className="etiket">Alt seçim</span><TextInput value={entry?.altSecim ?? ''} onChange={(v) => patch({ altSecim: v })} placeholder={excelText(def.ekDosya.value)} /></div>}
          </div>

          <div className="rounded-lg border border-krem-200 bg-white px-3 py-2" data-rehber="v1-kazada">
            <div className="flex items-center justify-between"><span className="etiket">Kazada Durumu</span>{result.degerDurumMetni && <span className="text-[11px] text-gri">{result.degerDurumMetni}</span>}</div>
            <p className="mt-1 text-sm">{result.kazadaDurumu || <span className="text-gri">—</span>}</p>
          </div>

          {numarali && !derece && dereceSecimi}

          <MutalaaAlani def={def} entityIndex={entityIndex} entry={entry} result={result} />

          <TextBlock label="Sorun açıklama" text={result.sorunAciklama} auto />
        </div>

        {/* Sağ: tespit, sorumlu, ekler, uyarılar */}
        <div className={KART_SUTUN}>
          {derece ? dereceSecimi : <IncelemeSecimi baslik={numarali ? '7. İnceleme Durumu' : 'İnceleme Durumu'} deger={String(entry?.incelemeDurumu ?? '')} onChange={(v) => patch({ incelemeDurumu: v })} />}
          <ModuleSuggestionStrip def={def} entityIndex={entityIndex} result={result} entry={entry} />
          {numarali && (
            <div className="rounded-lg border border-krem-200 bg-white p-3" data-rehber="v1-somut-tedbir">
              <OrtakListeSecimi kart={def.id} kartAdi={def.title} tur="tespit" label="6. Somut tespitler" items={kartSecenekleri(def, 'tespit')} value={somutListesi(st)} onChange={(l) => patchSt({ somutTespitler: l, somutTespit: l.join('; ') })} />
              {derece && (
                <div className="mb-2" data-rehber="v1-inceleme">
                  <span className="mb-1 flex items-center"><span className="etiket">7. İnceleme Durumu</span><ListeBaglantisi kart={{ id: def.id, bolum: 'inceleme' }} /></span>
                  <Segmented options={incelemeler} value={String(entry?.incelemeDurumu ?? '')} onChange={(v) => patch({ incelemeDurumu: v as FactorEntry['incelemeDurumu'] })} size="xs" />
                </div>
              )}
              <OrtakListeSecimi kart={def.id} kartAdi={def.title} tur="tedbir" label="8. Tedbir alma durumu" items={kartSecenekleri(def, 'tedbir')} value={tedbirListesi(st)} onChange={(l) => patchSt({ tedbirler: l, tedbir: l.join('; ') })} />
            </div>
          )}
          <div className="rounded-lg border border-krem-200 bg-white p-3" data-rehber="v1-tespit">
            <span className="etiket mb-2 block">Tespit Yöntemi<ListeBaglantisi liste="tespit-yontemi" /></span>
            <YontemSecimi secenekler={yontemList} value={yontemleriOku(tespit.yontemler)} onChange={(y) => patch({ tespit: { ...tespit, yontemler: y } })} />
            <div className="mt-3">
              <DelilSecici def={def} label={numarali ? '9. Delil kodlaması' : 'Delil kodu'} value={delilKodlariOku(tespit.delilKodu)} onChange={(list) => patch({ tespit: { ...tespit, delilKodu: delilKodlariYaz(list) } })} />
            </div>
            <div className="mt-2">
              <span className="etiket">Puan</span>
              <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <input key={i} type="number" min={0} max={5} className="input !w-11 !px-1 text-center !text-xs" value={tespit.puanlar[i] ?? ''} onChange={(e) => { const p = [...tespit.puanlar]; p[i] = e.target.value === '' ? null : Number(e.target.value); patch({ tespit: { ...tespit, puanlar: p } }) }} />)}</div>
            </div>
            <div className="mt-2">
              <span className="etiket">Tespit doğrulama</span>
              <Segmented options={dogrulamaList as string[]} value={tespit.dogrulama ?? ''} onChange={(v) => patch({ tespit: { ...tespit, dogrulama: v } })} size="xs" />
            </div>
          </div>
          <EkBilirkisiIste def={def} entityIndex={entityIndex} entry={entry} />
          <div className="grid gap-2 sm:grid-cols-2" data-rehber="kart-sorumlu">
            <div><span className="etiket">Sorumlu Tespiti<ListeBaglantisi liste="sorumlu" /></span><Select options={sorumluList} value={entry?.sorumlu ?? ''} onChange={(v) => patch({ sorumlu: v })} className="!text-xs" /></div>
            <div><span className="etiket">Hâkim / Savcı Tespit<ListeBaglantisi liste="hakim-savci-tespit" /></span><Select options={hakimList} value={entry?.hakimSavciTespit ?? ''} onChange={(v) => patch({ hakimSavciTespit: v })} className="!text-xs" /></div>
          </div>
          {warnings.length > 0 && <ul className="space-y-1 text-[11px] text-amber-800">{warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}</ul>}
          <div className="text-[10px] text-gri">
            {settings.showExcelRefs && <>Kaynak: {def.sourceRef.sheet ? `Sayfa ${def.sourceRef.sheet} satır ${def.sourceRef.titleRow}` : 'Tanım kütüphanesi'} ← {def.sourceRef.library.sheet}!{def.sourceRef.library.cell} · profil <b>{profilAdi}</b>
            {(def.libraryRowCount ?? 0) > 0 && <button className="ml-2 text-camgobegi hover:underline" onClick={openLibrary}>kütüphane satırları ({def.libraryRowCount})</button>}</>}
            {!settings.showExcelRefs && <>Bilgi bankası: {def.id} · profil <b>{profilAdi}</b></>}
          </div>
        </div>
      </div>

      <Drawer open={why} onClose={() => setWhy(false)} title={`Neden / Nasıl? — ${def.title}`}><ProvenancePanel def={def} result={result} /></Drawer>
      <Drawer open={openLib} onClose={() => setOpenLib(false)} title={`Kütüphane satırları — ${def.sourceRef.library.sheet}!${def.sourceRef.library.cell}`} width="lg">
        <table className="w-full text-xs"><tbody>
          {(libRows ?? []).map((r) => <tr key={r.row} className="border-b border-krem-200 align-top"><td className="py-1 pr-2 font-mono text-gri">{r.row}</td><td className="py-1">{Object.entries(r.cells).map(([c, v]) => <div key={c}><span className="font-mono text-camgobegi">{c}</span> {String(v)}</div>)}</td></tr>)}
        </tbody></table>
        {!libRows && <p className="text-sm text-gri">Yükleniyor…</p>}
      </Drawer>
    </article>
  )
}

/** Kartın ilk bölümü: Veri Girişi'nden gelen bilgi (değiştirmek için alana gidilir) */
function KartVerisi({ def, entityIndex }: { def: FactorDef; entityIndex: number | null }) {
  const c = useCaseStore((s) => s.caseData)
  const alanlar = useMemo(() => kartVerisi(c, def, entityIndex), [c, def, entityIndex])
  if (!alanlar.length) return null
  return (
    <div className="rounded-lg border border-camgobegi/30 bg-camgobegi-100/40 px-3 py-2 max-lg:-order-2" data-testid="kart-verisi">
      <span className="etiket">Veri Girişi'nden gelen bilgi</span>
      <dl className="mt-1 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        {alanlar.map((a) => <div key={a.yol} className="min-w-0"><dt className="text-[11px] text-gri">{a.etiket}</dt>
          <dd><Link to={`/dosya/veri#${a.yol}`} className="text-lacivert underline-offset-2 hover:underline" title="Veri Girişi'ndeki alana git">{a.metin || <span className="text-gri">— girilmemiş —</span>}</Link></dd></div>)}
      </dl>
    </div>
  )
}

function TextBlock({ label, text, auto }: { label: string; text: string; auto?: boolean }) {
  if (!text && auto) return null
  return (
    <div className="rounded-lg bg-krem/60 px-3 py-2">
      <span className="etiket">{label}{auto && <span className="ml-1 font-normal normal-case tracking-normal text-gri">(otomatik)</span>}</span>
      <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed">{text || <span className="text-gri">—</span>}</p>
    </div>
  )
}

/**
 * Kartın ekleri (FactorEntry.ekler): başlıktaki 📎 düğmesi ekleme penceresini açar. `bayrak` doluysa (ek dosya hazırlanmalı)
 * düğme vurgulanır; boşken de durur ki her karta dosya eklenebilsin. Rapora eklenen görseller EKLER — FOTOĞRAFLAR bölümünde.
 */
export function EkDugmesi({ def, entityIndex, entry, bayrak }: { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined; bayrak: string }) {
  const [acik, setAcik] = useState(false)
  const updateEntry = useCaseStore((s) => s.updateEntry)
  const guncelle = (f: (onceki: EkMeta[]) => EkMeta[]) => {
    const cur = findEntry(useCaseStore.getState().caseData.factorEntries, def.id, entityIndex)?.ekler ?? []
    updateEntry(def.id, entityIndex, { ekler: f(cur) })
  }
  const adet = entry?.ekler?.length ?? 0
  return (
    <>
      <button type="button" data-testid="ek-dugmesi" aria-haspopup="dialog" onClick={() => setAcik(true)}
        title={bayrak ? 'Bu madde için ek dosya / kanıt hazırlanmalıdır; dosya eklemek için tıklayın' : 'Bu karta fotoğraf, kroki ya da tutanak ekleyin'}
        className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold max-sm:min-h-11', bayrak ? 'border-altin/60 bg-altin-100 text-bronz hover:bg-altin/30' : 'border-krem-200 bg-white text-gri hover:border-camgobegi hover:text-lacivert')}>
        📎 {bayrak || (adet ? 'Ekler' : 'Ek ekle')}{adet > 0 && ` (${adet})`}
      </button>
      {acik && (
        <Modal title={def.title} onClose={() => setAcik(false)}>
          <EkListesi ekler={entry?.ekler ?? []} guncelle={guncelle} baslik="Ekler / kanıt" bosMetin={'Bu kartla ilgili fotoğraf, kroki ya da tutanak ekleyin. Görseller küçültülür; "rapora ekle" işaretliyse raporun ekler bölümünde gösterilir.'} />
        </Modal>
      )}
    </>
  )
}
