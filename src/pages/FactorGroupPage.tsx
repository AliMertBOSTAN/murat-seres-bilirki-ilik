import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { GROUP_META_BY_ID, GROUP_META } from '@/content'
import { groupBase } from '@/engine/routes'
import { useAllResults, keyOf, effectiveFactors, groupTitle } from '@/engine/selectors'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { FactorCard } from '@/components/FactorCard'
import { KisiVeriOzeti } from '@/components/KisiVeriOzeti'
import { Link } from 'react-router-dom'
import { useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { PageHeader, Badge, Toggle, Empty } from '@/ui/primitives'
import { BolumEtkiliOzet } from '@/components/EtkiliUyari'
import { grupBolumleri, kartIsaretleri } from '@/engine/etkili'
import { dereceBekliyor } from '@/engine/durumKurali'
import { ENTITY_KIND_BY_FACTOR, ENTITY_KINDS, type EntityKind } from '@/model/case'

/** "2.3. HAVA DURUMU" → "Hava Durumu" */
export function kisaBaslik(title: string): string {
  const t = title.replace(/^\s*[\d.]+\s*/, '').replace(/\s+/g, ' ').trim()
  const words = t.split(' ')
  const cased = words.map((w) => (w.length > 2 && w === w.toLocaleUpperCase('tr-TR') ? w.charAt(0) + w.slice(1).toLocaleLowerCase('tr-TR') : w)).join(' ')
  return cased.length > 34 ? cased.slice(0, 32) + '…' : cased
}

export function FactorGroupPage({ group: groupProp }: { group?: string }) {
  const params = useParams()
  const navigate = useNavigate()
  const group = groupProp ?? params.group ?? 'yol-elemanlari'
  const c = useCaseStore((s) => s.caseData)
  const addEntity = useCaseStore((s) => s.addEntity)
  const settings = useSettingsStore((s) => s.settings)
  const all = useAllResults()
  const sonraki = useSonrakiRaporBolumu(groupBase(group))
  const defs = useMemo(() => effectiveFactors(settings).filter((d) => d.group === group && (!d.draft || settings.showDrafts)), [group, settings])
  const custom = settings.customGroups.find((g) => g.id === group)
  const meta = GROUP_META_BY_ID.get(group) ?? (custom ? { group, file: '', count: 0, drafts: 0, template: 'v1' as const, legacy: false, sheet: 'Yönetici bölümü', perEntity: custom.perEntity } : GROUP_META[0])
  const perEntity = defs.find((d) => d.perEntity)?.perEntity ?? meta?.perEntity ?? null
  const kind = perEntity ? (ENTITY_KIND_BY_FACTOR[perEntity] as EntityKind) : null
  const count = kind ? Math.max(1, c[kind].length) : 1
  const n = Math.min(count, Math.max(1, Number(params.n ?? 1)))
  const idx = kind ? n - 1 : null
  const [compare, setCompare] = useState(false)
  const [filter, setFilter] = useState<'hepsi' | 'ETKEN' | 'İNCELENMELİ' | 'ÖZEL İNCELEMELİ' | 'bos'>('hepsi')
  const [compact, setCompact] = useState(false)
  // Üst şeritten seçilen kart: yalnız o kart görünür, diğerleri gizlenir (DOM'da kalır; veri akışı değişmez)
  const [selected, setSelected] = useState<string | null>(null)
  useEffect(() => { setSelected(null) }, [group, idx])

  const cards = defs.map((def) => all.get(keyOf(def.id, def.perEntity ? idx : null))).filter((x): x is NonNullable<typeof x> => !!x)
  // Boş filtresi açıldığında boş olan kart, derecesi seçilince ekrandan kaybolmaz; bilirkişi kalan bölümleri doldurabilsin
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const acilistaBos = useMemo(() => new Set(filter === 'bos' ? cards.filter((k) => !k.result.durumSecimi).map((k) => k.def.id) : []), [filter, group, idx])
  const passes = (k: (typeof cards)[number]) => filter === 'hepsi' ? true : filter === 'bos' ? !k.result.durumSecimi || acilistaBos.has(k.def.id) : k.result.durum === filter
  const isVisible = (k: (typeof cards)[number]) => selected ? k.def.id === selected : passes(k)
  const shown = cards.filter(isVisible)
  const selIdx = selected ? cards.findIndex((k) => k.def.id === selected) : -1
  const select = (id: string | null) => { setSelected(id); if (id) window.scrollTo({ top: 0, behavior: 'smooth' }) }
  /** Şerit rengi: doldurulmuş (derece seçilmiş) kart → durumuna göre yeşil / kırmızı / mavi; boş → açık */
  const chipTone = (k: (typeof cards)[number]) => {
    if (!k.result.durumSecimi) return 'border-krem-200 bg-white text-lacivert hover:border-camgobegi'
    if (k.result.durum === 'ETKEN') return 'border-[#c40000] bg-d-etken text-white'
    if (k.result.durum === 'İNCELENMELİ') return 'border-[#0088c0] bg-d-incelenmeli text-white'
    if (k.result.durum === 'ETKEN DEĞİL') return 'border-[#6fae2e] bg-d-degil text-lacivert'
    if (k.result.durum === 'ÖZEL İNCELEMELİ') return 'border-[#66799a] bg-d-ozel text-white'
    return 'border-krem-200 bg-krem text-lacivert'
  }
  const stats = { etken: cards.filter((k) => k.result.durum === 'ETKEN').length, inc: cards.filter((k) => k.result.durum === 'İNCELENMELİ').length, ozel: cards.filter((k) => k.result.durum === 'ÖZEL İNCELEMELİ').length, bos: cards.filter((k) => !k.result.durumSecimi).length }
  // İnceleme Durumu seçilmiş, derecesi seçilmemiş kartlar: 22.12.2026'dan önce doldurulan dosyalarda durum derece seçilene dek boştur
  const bekleyen = cards.filter((k) => dereceBekliyor(k.result)).length
  const dereceli = meta?.template === 'st02' || (cards.length > 0 && cards.every((k) => k.result.durumGirdisi === 'derece'))
  const ek = ENTITY_KINDS.find((e) => e.kind === kind)

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader sheet={meta?.sheet ?? 'Tanım'} title={groupTitle(settings, group)} next={sonraki}
        subtitle={dereceli
          ? `${defs.length} inceleme kartı${perEntity ? ` · ${ek?.singular} ${n} / ${count}` : ''}. Her kartta Veri Girişi'nden gelen durumu kontrol edin, nedensellik derecesini seçin (kartın durumu buna göre ETKEN / İNCELENMELİ / ETKEN DEĞİL olur), gerekirse tespit, mütalaa ve sorumlu ekleyin.`
          : `${defs.length} etken kartı${perEntity ? ` · ${ek?.singular} ${n} / ${count}` : ''}. Her kart tek şablondan, kütüphane verisiyle üretilir.`}
        actions={<>
          <div className="seg" data-rehber="kart-filtresi">{(['hepsi', 'ETKEN', 'İNCELENMELİ', 'ÖZEL İNCELEMELİ', 'bos'] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === 'hepsi' ? `Hepsi ${cards.length}` : f === 'bos' ? `Boş ${stats.bos}` : `${f} ${f === 'ETKEN' ? stats.etken : f === 'İNCELENMELİ' ? stats.inc : stats.ozel}`}</button>)}</div>
          <Toggle checked={compact} onChange={setCompact} label={<span className="text-xs">Sıkışık</span>} />
          {kind === 'araclar' && count > 1 && <Toggle checked={compare} onChange={setCompare} label={<span className="text-xs">Yan yana (Araç 1 / Araç 2)</span>} />}
        </>} />

      {kind && (
        <div className="mb-4 flex flex-wrap items-center gap-2" data-rehber="varlik-secimi">
          <div className="seg">{Array.from({ length: count }).map((_, i) => <button key={i} aria-pressed={i === idx} onClick={() => navigate(`${groupBase(group)}/${i + 1}`)}>{i + 1}. {ek?.singular}</button>)}</div>
          <button className="btn-outline !py-1 text-xs" disabled={c[kind].length >= settings.entityLimit} onClick={() => { addEntity(kind); navigate(`${groupBase(group)}/${c[kind].length + 1}`) }}>+ {ek?.singular} ekle</button>
          <span className="text-xs text-gri">{c[kind][idx ?? 0] ? Object.values(c[kind][idx ?? 0]).filter((v) => typeof v === 'string' || typeof v === 'number').slice(0, 3).join(' · ') : ''}</span>
        </div>
      )}

      {(group === 'surucu' || group === 'yaya' || group === 'yolcu') && idx !== null && <KisiVeriOzeti key={`${group}-${idx}`} tur={group} index={idx} />}

      {bekleyen > 0 && (
        <div data-testid="derece-bekleyen-uyari" className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span className="min-w-0 flex-1 basis-64">{bekleyen} kartta İnceleme Durumu seçili, nedensellik derecesi seçilmemiş. Durumu derece belirlediği için bu kartların durumu boş; girdiğiniz bilgiler yerinde duruyor.</span>
          {filter !== 'bos' && <button type="button" className="btn-outline !py-1 text-xs max-sm:min-h-11" onClick={() => { select(null); setFilter('bos') }}>Boş kartları göster</button>}
        </div>
      )}

      {/* Kart atlama çipleri: telefonda tek satır, yatay kaydırılır (40+ çip ekranı kaplamasın); dokunma yüksekliği 44 px */}
      <div data-rehber="kart-cipleri" className="mb-4 flex flex-wrap items-center gap-1.5 max-sm:-mx-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:px-4 max-sm:py-1 max-sm:[&>button]:min-h-11 max-sm:[&>button]:shrink-0">
        <button type="button" aria-pressed={!selected} onClick={() => select(null)} className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${selected ? 'border-krem-200 bg-white text-lacivert hover:border-camgobegi' : 'border-lacivert bg-lacivert text-white'}`}>Tümü {cards.length}</button>
        {cards.map((k) => (
          <button key={k.def.id} type="button" aria-pressed={selected === k.def.id} onClick={() => select(selected === k.def.id ? null : k.def.id)}
            title={`${k.def.title} — ${k.result.durum || 'durum seçilmedi'}`}
            className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-2 pr-2.5 text-[11px] font-medium transition-colors ${chipTone(k)} ${selected === k.def.id ? 'ring-2 ring-lacivert ring-offset-1' : ''}`}>
            {kartIsaretleri(c, k.def, k.entityIndex).length > 0 && <span title="Veri girişinde etkili olabilir işaretli" className="text-amber-600">⚠</span>}<span className="font-mono text-[10px] opacity-80">{k.def.displayCode?.replace(/\.$/, '') || '•'}</span><span className="max-w-[12rem] truncate">{kisaBaslik(k.def.title)}</span>
          </button>
        ))}
      </div>
      <BolumEtkiliOzet bolumler={grupBolumleri(group, kind)} entityIndex={idx} />
      {selected && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-gri">
          <button className="btn-outline !py-1 text-xs" disabled={selIdx <= 0} onClick={() => select(cards[selIdx - 1]?.def.id ?? null)}>← Önceki</button>
          <span>{selIdx + 1} / {cards.length} · yalnız seçili kart gösteriliyor</span>
          <button className="btn-outline !py-1 text-xs" disabled={selIdx < 0 || selIdx >= cards.length - 1} onClick={() => select(cards[selIdx + 1]?.def.id ?? null)}>Sonraki →</button>
          <button className="btn-ghost !py-1 text-xs" onClick={() => select(null)}>Tümünü göster</button>
        </div>
      )}

      {shown.length === 0 && <Empty>{defs.length === 0 && meta?.legacy ? 'Bu grup eski şablona aitti ve kaldırıldı; içeriği "2. Yol ve Çevre Elemanları" kartlarındadır.' : 'Bu filtrede kart yok.'}</Empty>}
      <div className={compare && kind === 'araclar' ? 'grid gap-4 xl:grid-cols-2' : 'space-y-4'}>
        {cards.map((k) => (
          // Seçili/filtre dışı kartlar yalnız gizlenir (DOM'da kalır): girilen veriler ve hesap akışı değişmez
          <div key={k.def.id} className={isVisible(k) ? (compare && kind === 'araclar' ? 'contents' : '') : 'hidden'}>
            {compare && kind === 'araclar'
              ? [0, 1].map((i) => { const x = all.get(keyOf(k.def.id, i)); return x ? <FactorCard key={`${k.def.id}-${i}`} def={x.def} entityIndex={i} entry={x.entry} result={x.result} compact /> : <div key={`${k.def.id}-${i}`} className="kart p-4 text-sm text-gri">Araç {i + 1} yok</div> })
              : <FactorCard def={k.def} entityIndex={k.entityIndex} entry={k.entry} result={k.result} compact={compact} />}
          </div>
        ))}
      </div>
      {(group === 'surucu' || group === 'yaya' || group === 'yolcu') && idx !== null && <p className="mt-4 text-sm text-gri" data-rehber="normatif-baglantisi">Normatif kurallar ayrı bölümdedir: <Link className="text-camgobegi underline" to={`/analiz/normatif/${group}#normatif-${group}-${idx}`}>7. Normatif Kurallar</Link></p>}
      {group === 'yol-elemanlari' && <p className="mt-4 text-sm text-gri">Yol ve çevre normatif kuralları ayrı bölümdedir: <Link className="text-camgobegi underline" to="/analiz/normatif/kurum">7. Normatif Kurallar › Kurum</Link> · <Link className="text-camgobegi underline" to="/analiz/normatif/kurulus">Kuruluş</Link></p>}
      {group === 'arac' && <p className="mt-4 text-xs text-gri"><Badge tone="altin">Not</Badge> Her araç aynı şablondan, kendi Veri Girişi bilgileriyle değerlendirilir; araç değiştirmek için üstteki araç seçimini kullanın.</p>}
    </div>
  )
}
