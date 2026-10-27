/**
 * ST-02 Etken Kartı (EĞİTİM 001 v2, '3.' sayfası düzeni).
 * Bölümler Excel'deki sırayla: 1. Tanım · 2. Kaç nedenselliği var · 3. Nedensellik tanımı · 4. Nedensellik derecesi (→ durum) ·
 * 5. Durum sınıflandırması · 6. Somut tespitler · 7. İnceleme durumu · 8. Tedbir alma durumu · Mütalaa · Sorumlu / Hâkim-Savcı tespiti.
 */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { FactorDef, FactorEntry, FactorResult, St02Entry } from '@/engine/types'
import { listItems, loadLibraryRows } from '@/content'
import { somutListesi, tedbirListesi, delilListesi } from '@/engine/st02'
import { CokluSecim } from '@/ui/CokluSecim'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { StatusChip } from '@/ui/StatusChip'
import { Badge, ComboInput, Drawer, Select, TextArea } from '@/ui/primitives'
import { cn } from '@/ui/cn'
import { ProvenancePanel } from './ProvenancePanel'
import { ModuleSuggestionStrip } from './ModuleSuggestionStrip'
import { Ekler } from './FactorCard'
import { INPUT_FIELDS } from '@/content'

const INPUT_LABELS: Record<string, string> = Object.fromEntries((INPUT_FIELDS.grs1 as { path: string; label: string }[]).map((f) => [f.path, f.label]))
const DERECE_RENK: Record<string, string> = { 'Bağ yok': '#92D050', 'Ortam belirleyici': '#00B0F0', 'Katkı sağlayıcı': '#00B0F0', 'Doğrudan etkili': '#FF0000', 'Kritik / zorunlu bağ': '#00B0F0', 'Belirlenemedi': '#92D050' }

export function St02Card({ def, entityIndex, entry, result, compact = false }: { def: FactorDef; entityIndex: number | null; entry: FactorEntry | undefined; result: FactorResult; compact?: boolean }) {
  const updateEntry = useCaseStore((s) => s.updateEntry)
  const settings = useSettingsStore((s) => s.settings)
  const st = def.st02!
  const r = result.st02!
  const [why, setWhy] = useState(false)
  const [openTanim, setOpenTanim] = useState(!compact)
  const [openRehber, setOpenRehber] = useState(false)
  const [openLib, setOpenLib] = useState(false)
  const [libRows, setLibRows] = useState<{ row: number; cells: Record<string, unknown> }[] | null>(null)
  const openLibrary = () => { setOpenLib(true); if (!libRows) void loadLibraryRows(def).then(setLibRows) }
  const e: St02Entry = entry?.st02 ?? {}
  const patch = (p: Partial<FactorEntry>) => updateEntry(def.id, entityIndex, p)
  const patchSt = (p: Partial<St02Entry>) => patch({ st02: { ...e, ...p } })
  const vs = def.valueSource as { kind: string; path?: string; cell?: string }
  const inputPath = vs.kind === 'input' && vs.path ? vs.path.replace('[]', `[${entityIndex ?? 0}]`) : null
  const sinifOptions = useMemo(() => st.siniflar.map((s) => ({ value: s.ad || s.kod, label: `${s.kod ? s.kod + ' — ' : ''}${s.ad}${s.grup ? `  (${s.grup})` : ''}` })), [st])
  const dereceler = st.dereceler.length >= 4 ? st.dereceler.map((d) => d.ad) : listItems('st02-derece')
  const sorumluList = listItems('sorumlu')
  const hakimList = listItems('hakim-savci-tespit')
  const code = def.displayCode || ''
  const t = def.sourceRef.titleRow
  const src = (col: string, off: number) => (settings.showExcelRefs && def.sourceRef.sheet && t ? `${def.sourceRef.sheet}!${col}${t + off}` : undefined)
  const bosDerece = !r.derece
  const secilenSinif = e.sinif ?? (entry?.selectedValue as string | undefined) ?? result.value

  return (
    <article id={`kart-${def.id}-${entityIndex ?? 0}`} className={cn('kart overflow-hidden', def.draft && 'border-dashed')}>
      <header className="flex flex-wrap items-center gap-3 border-b border-krem-200 bg-white/60 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {code && <span className="font-mono text-xs font-semibold text-camgobegi">{code}</span>}
            <h3 className="truncate text-lg font-semibold text-lacivert" title={def.title}>{def.title.replace(/^\s*[\d.]+\s*/, '')}</h3>
            <Badge tone="cam" title="SERES TEKNİK ST-02 şablonu (Tanım 40 satırlık blok)">ST-02</Badge>
            {def.draft && <Badge tone="altin" title="Tanım bloğu eksik (derece/sınıf listesi tamamlanmamış)">taslak</Badge>}
            {!def.sourceRef.sheet && !def.draft && <Badge tone="gri" title="'3.' sayfasında bu blok için henüz hizalı kart yok; içerik Tanım bloğundan">yalnız Tanım</Badge>}
            {def.perEntity && <Badge tone="gri">{def.perEntity} {(entityIndex ?? 0) + 1}</Badge>}
          </div>
          {st.aranan && <p className="mt-0.5 truncate text-xs text-gri" title={st.aranan}>{st.aranan}</p>}
        </div>
        {result.ekDosyaBayragi && <span className="rounded-full border border-altin/60 bg-altin-100 px-2.5 py-1 text-[11px] font-semibold text-bronz" title="Ek dosya bayrağı ('3.'!V başlık satırı)">📎 Ek dosya: {result.ekDosyaBayragi}</span>}
        <StatusChip value={result.durum} defined={result.durumDefined} size="lg" />
        <button className="btn-outline !py-1 text-xs" onClick={() => setWhy(true)} title="Bu sonuç hangi seçim ve kuraldan geldi?">Neden?</button>
      </header>

      <div className="grid gap-4 px-4 py-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          {/* 1. TANIM */}
          <div>
            <button className="flex w-full items-center justify-between text-left" onClick={() => setOpenTanim((v) => !v)}>
              <span className="etiket">1. Tanım <span className="ml-1 font-normal normal-case tracking-normal text-gri">(Tanım bloğu C{def.sourceRef.block})</span></span>
              <span className="text-xs text-gri">{openTanim ? '▾' : '▸'}</span>
            </button>
            {openTanim && (
              <div className="mt-2 space-y-2 text-sm leading-relaxed">
                <TextBlock label="Tanım" text={st.tanim} source={src('F', 2)} />
                {st.nedensellikAdedi.metin && <TextBlock label="2. Kaç nedenselliği var" text={st.nedensellikAdedi.metin} />}
                {st.nedensellikAdedi.maddeler.length > 0 && (
                  <details className="rounded-lg bg-krem/60 px-3 py-2 text-xs"><summary className="cursor-pointer font-semibold text-lacivert">Nedensellik maddeleri ({st.nedensellikAdedi.maddeler.length})</summary>
                    <ul className="mt-1 space-y-0.5">{st.nedensellikAdedi.maddeler.map((m, i) => <li key={i}>{m.kod && <span className="font-mono text-camgobegi">{m.kod} </span>}{m.ad && <b>{m.ad}</b>}{m.ad && m.metin ? ' — ' : ''}{m.metin}</li>)}</ul></details>
                )}
                <TextBlock label="3. Nedensellik tanımı" text={st.nedensellikTanimi} source={src('F', 5)} />
                {st.nedensellikBagi && <TextBlock label="Nedensellik bağı" text={st.nedensellikBagi} />}
              </div>
            )}
          </div>

          {/* 5. DURUM SINIFLANDIRMASI */}
          <div className="rounded-lg border border-krem-200 bg-white p-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="etiket">5. Durum sınıflandırması</span>
              {inputPath && <Link to={`/dosya/veri#${inputPath}`} className="text-[11px] text-camgobegi hover:underline" title={`${INPUT_LABELS[vs.path ?? ''] ?? vs.path} alanına git`}>{settings.showExcelRefs ? `Grş 1 ${vs.cell?.replace("'Grş 1'!", '')}` : 'Veri Girişi'}: {String(result.value ?? '') || '—'}</Link>}
            </div>
            <Select options={sinifOptions} value={String(secilenSinif ?? '')} onChange={(v) => patchSt({ sinif: v })} placeholder="— sınıf seçin (Grş 1 değeri varsayılan) —" />
            <div className="mt-2 flex items-start justify-between gap-2 text-sm">
              <p className="leading-relaxed">{r.sinifAciklama || <span className="text-gri">Seçilen sınıfın açıklaması burada görünür (Excel F{t ? t + 13 : '…'} VLOOKUP).</span>}</p>
              {r.sinifKod && <span className="shrink-0 rounded bg-krem px-2 py-0.5 font-mono text-[11px] text-lacivert" title="Sınıf kodu">{r.sinifKod}</span>}
            </div>
          </div>

          {/* 4. NEDENSELLİK DERECESİ */}
          <div className={cn('rounded-lg border p-3', bosDerece ? 'border-amber-300 bg-amber-50/60' : 'border-krem-200 bg-white')}>
            <div className="mb-1 flex items-center justify-between"><span className="etiket">4. Nedensellik derecesi <span className="font-normal normal-case tracking-normal text-gri">(durumu belirler)</span></span>{settings.showExcelRefs && src('V', 5) && <span className="font-mono text-[10px] text-gri">{src('V', 5)}</span>}</div>
            <div className="flex flex-wrap gap-1.5">
              {dereceler.map((d) => <button key={d} type="button" aria-pressed={r.derece === d} onClick={() => patchSt({ derece: r.derece === d ? '' : d })}
                className={cn('rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors', r.derece === d ? 'border-transparent text-white shadow' : 'border-krem-200 bg-white text-lacivert hover:border-camgobegi')}
                style={r.derece === d ? { background: DERECE_RENK[d] ?? '#0E2A47', color: ['#92D050', '#00B0F0'].includes(DERECE_RENK[d] ?? '') ? '#1d2430' : '#fff' } : undefined}>{d}</button>)}
            </div>
            {(r.teknikTanim || r.uygulama) && (
              <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded bg-krem/60 px-2 py-1"><dt className="etiket">Teknik tanım</dt><dd className="mt-0.5 leading-relaxed">{r.teknikTanim}</dd></div>
                <div className="rounded bg-krem/60 px-2 py-1"><dt className="etiket">{st.uygulamaBasligi || 'Uygulama'}</dt><dd className="mt-0.5 leading-relaxed">{r.uygulama}</dd></div>
              </dl>
            )}
          </div>

          {/* Mütalaa */}
          <div>
            <span className="etiket mb-1 block">Mütalaa <span className="font-normal normal-case tracking-normal text-gri">(bilirkişi)</span></span>
            <TextArea value={entry?.muteala ?? ''} onChange={(v) => patch({ muteala: v })} placeholder="Bilirkişi mütalaası…" />
            {entry?.excelMuteala && !entry.muteala && <button className="mt-1 text-[11px] text-camgobegi hover:underline" onClick={() => patch({ muteala: String(entry.excelMuteala) })}>Excel örneğindeki metni al: “{String(entry.excelMuteala).slice(0, 60)}”</button>}
          </div>
        </div>

        <div className="space-y-4">
          <ModuleSuggestionStrip def={def} entityIndex={entityIndex} result={result} entry={entry} />
          {/* 6 / 7 / 8 */}
          <div className="rounded-lg border border-krem-200 bg-white p-3">
            <CokluSecim label="6. Somut tespitler" items={st.somutTespitler} value={somutListesi(e)} onChange={(list) => patchSt({ somutTespitler: list, somutTespit: list.join('; ') })} source={src('F', 16)} placeholder="Elle tespit ekle…" emptyText="Bu blokta liste yok; tespiti elle ekleyin." unitLabel="tespit seçili" />
            <KodluSecim label="7. İnceleme durumu" items={st.incelemeDurumlari} value={e.incelemeDurumu} onChange={(v) => patchSt({ incelemeDurumu: v })} source={src('F', 18)} />
            <CokluSecim label="8. Tedbir alma durumu" items={st.tedbirler} value={tedbirListesi(e)} onChange={(list) => patchSt({ tedbirler: list, tedbir: list.join('; ') })} source={src('F', 20)} placeholder="Elle tedbir ekle…" emptyText="Bu blokta liste yok; tedbiri elle ekleyin." unitLabel="tedbir seçili" />
          </div>
          {/* 8. Delil kodlaması: seçilen kodlar rapora/PDF'e girer; 9. Örnek uygulama yalnız rehberdir, kart bazında kaldırılabilir */}
          <div className="rounded-lg border border-krem-200 bg-white p-3">
            <CokluSecim label="8. Delil kodlaması" source={settings.showExcelRefs ? `Tanım bloğu · ${st.delilKodlama.length} kod` : undefined}
              items={st.delilKodlama.filter((d) => d.kod || d.alan).map((d) => ({ kod: d.kod, metin: d.alan || d.kod, ek: d.kaynak }))}
              value={delilListesi(e)}
              onChange={(list) => patchSt({ delilKodlari: list.map((v) => { const hit = st.delilKodlama.find((d) => d.alan === v || d.kod === v); return hit ? (hit.kod || hit.alan) : v }) })}
              placeholder="Elle delil kodu ekle (ör. D-012 / KMR-03 — kamera kaydı)…" emptyText="Bu blokta delil kodu listesi yok; elle ekleyin." manualTag="kod" unitLabel="delil kodu seçili · rapora eklenir" />
          </div>
          {st.ornekUygulama.length > 0 && (
            e.ornekGizli
              ? <button type="button" className="text-[11px] text-gri hover:text-camgobegi hover:underline" onClick={() => patchSt({ ornekGizli: false })}>9. Örnek uygulama kaldırıldı — geri getir</button>
              : (
                <div className="rounded-lg border border-krem-200 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <button type="button" className="flex flex-1 items-center justify-between text-left" onClick={() => setOpenRehber((v) => !v)}>
                      <span className="etiket">9. Örnek uygulama <span className="font-normal normal-case tracking-normal text-gri">(rehber; rapora girmez)</span></span><span className="text-xs text-gri">{openRehber ? '▾' : '▸'}</span>
                    </button>
                    <button type="button" className="ml-2 text-[11px] text-gri hover:text-d-etken" title="Bu karttan örnek uygulamayı kaldır" onClick={() => patchSt({ ornekGizli: true })}>Kaldır ×</button>
                  </div>
                  {openRehber && <dl className="mt-2 text-xs">{st.ornekUygulama.map((o, i) => <div key={i} className="border-t border-krem-200 py-0.5"><dt className="text-gri">{o.alan}</dt><dd>{o.kayit}</dd></div>)}</dl>}
                </div>
              )
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <div><span className="etiket">Sorumlu Tespiti</span><Select options={sorumluList} value={entry?.sorumlu ?? ''} onChange={(v) => patch({ sorumlu: v })} className="!text-xs" /></div>
            <div><span className="etiket">Hâkim / Savcı Tespit</span><Select options={hakimList} value={entry?.hakimSavciTespit ?? ''} onChange={(v) => patch({ hakimSavciTespit: v })} className="!text-xs" /></div>
          </div>
          {(st.sonuc || st.sorumlular || st.tespitYontemi) && (
            <details className="rounded-lg bg-krem/60 px-3 py-2 text-xs"><summary className="cursor-pointer font-semibold text-lacivert">Blok notları: sonuç, sorumlular, tespit yöntemi</summary>
              {st.sonuc && <p className="mt-1">{st.sonuc}</p>}{st.sorumlular && <p className="mt-1">{st.sorumlular}</p>}{st.tespitYontemi && <p className="mt-1">{st.tespitYontemi}</p>}
            </details>
          )}
          <Ekler def={def} entityIndex={entityIndex} entry={entry} />
          <div className="text-[10px] text-gri">
            {settings.showExcelRefs ? <>Kaynak: Tanım!{def.sourceRef.library.cell} bloğu{def.sourceRef.sheet ? ` · '3.' satır ${def.sourceRef.titleRow}` : ' · \'3.\' sayfasında kart yok (hizasız)'} · profil <b>{def.statusProfile}</b></> : <>Bilgi bankası: {def.id} · profil <b>{def.statusProfile}</b></>}
            {(def.libraryRowCount ?? 0) > 0 && <button className="ml-2 text-camgobegi hover:underline" onClick={openLibrary}>blok satırları ({def.libraryRowCount})</button>}
          </div>
        </div>
      </div>

      <Drawer open={why} onClose={() => setWhy(false)} title={`Neden? — ${def.title}`}><ProvenancePanel def={def} result={result} /></Drawer>
      <Drawer open={openLib} onClose={() => setOpenLib(false)} title={`Tanım bloğu — ${def.sourceRef.library.cell} (40 satır)`} width="lg">
        <table className="w-full text-xs"><tbody>
          {(libRows ?? []).map((row) => <tr key={row.row} className="border-b border-krem-200 align-top"><td className="py-1 pr-2 font-mono text-gri">{row.row}</td><td className="py-1">{Object.entries(row.cells).map(([c, v]) => <div key={c}><span className="font-mono text-camgobegi">{c}</span> {String(v)}</div>)}</td></tr>)}
        </tbody></table>
        {!libRows && <p className="text-sm text-gri">Yükleniyor…</p>}
      </Drawer>
    </article>
  )
}

function KodluSecim({ label, items, value, onChange, source }: { label: string; items: { kod: string; metin: string }[]; value: string | undefined; onChange: (v: string) => void; source?: string }) {
  const options = items.filter((i) => i.metin).map((i) => `${i.kod ? i.kod + ' — ' : ''}${i.metin}`)
  const cur = value ? (items.find((i) => i.metin === value || i.kod === value) ?? null) : null
  const curLabel = cur ? `${cur.kod ? cur.kod + ' — ' : ''}${cur.metin}` : (value ?? '')
  return (
    <div className="mb-2 last:mb-0">
      <div className="flex items-center justify-between"><span className="etiket">{label}</span>{source && <span className="font-mono text-[10px] text-gri">{source}</span>}</div>
      {items.length > 0 ? (
        <ComboInput options={options} value={curLabel} onChange={(v) => { const hit = items.find((i) => `${i.kod ? i.kod + ' — ' : ''}${i.metin}` === v); onChange(hit ? hit.metin : v) }} placeholder="Listeden seçin veya yazın" className="!text-xs" />
      ) : <p className="text-[11px] text-gri">Bu blokta liste yok.</p>}
    </div>
  )
}

function TextBlock({ label, text, source }: { label: string; text: string; source?: string }) {
  return (
    <div className="rounded-lg bg-krem/60 px-3 py-2">
      <div className="flex items-center justify-between"><span className="etiket">{label}</span>{source && <span className="font-mono text-[10px] text-gri">{source}</span>}</div>
      <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed">{text || <span className="text-gri">—</span>}</p>
    </div>
  )
}

