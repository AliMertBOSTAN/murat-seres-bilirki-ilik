/**
 * Kroki düzenleyicisi: soldan öğe eklenir, alanda sürüklenir, tutamaçlarla döndürülür / büyütülür, ayarları sağdan değişir.
 * Sürüklerken yalnız bileşenin kendi hâli değişir; bırakınca dosyaya yazılır (her hareket ayrı kayıt ve geri alma adımı olmasın).
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointer } from 'react'
import { Redo2, Ruler, Type, Undo2 } from 'lucide-react'
import type { CaseData } from '@/model/case'
import type { AileId } from '@/modules/arac-hasar/veri'
import { AILELER } from '@/modules/arac-hasar/veri'
import { cn } from '@/ui/cn'
import { Field, Select, TextInput, Toggle } from '@/ui/primitives'
import { cizimSirasi, gorusKutusu, ogeSvg, sinir, yolAgi, yolAltligi, zemin } from '@/lib/kroki/cizim'
import { dunyaya, yerele } from '@/lib/kroki/yolAgi'
import { HaritadanYol } from './HaritadanYol'
import { aciDuzelt, aciOturt, ALANLAR, aracOgeleri, ARAC_BOYUTU, ARAC_RENKLERI, boyutla, CIZGILER, dosyaAraclari, LEVHALAR, NOKTA_SINIRI, noktaEkle, noktaSil, noktaTasi, OGE_SINIRI, ogeId, ORAN, TANIM, uclar, ucCek, yeniOge, yon, type Cizgi, type Levha, type Oge, type OgeAlani, type OgeTuru } from '@/lib/kroki/model'

type Surukleme = { tip: 'tasi' | 'don' | 'boyut' | 'uc0' | 'uc1' | 'nokta'; /** noktalı yolda çekilen nokta */ i?: number; id: number; bas: [number, number]; oge: Oge; degisti: boolean; /** Ölç aracıyla çizilen, henüz listede olmayan öğe */ yeni?: boolean }
const GRUPLAR = ['Yol', 'Kaza', 'İşaret', 'Çevre'] as const
const ALAN_ADI: Record<OgeAlani, string> = { boy: 'Uzunluk (m)', en: 'Genişlik (m)', serit: 'Şerit sayısı (toplam)', seritEn: 'Şerit genişliği (m)', refuj: 'Bölünmüş yol (refüj)', kaldirim: 'Kaldırım', gecit: 'Yaya geçidi', cizgi: 'Orta çizgi', donus: 'Dönüş (derece)', egri: 'Eğrilik (m; eksi: öteki yana)', levha: 'Levha', renk: 'Renk', yazi: 'Yazı', soluk: 'Soluk göster (başka andaki konum)' }
const alanAdi = (o: Oge, a: OgeAlani) => (a === 'boy' ? TANIM[o.tur].boyAdi : a === 'en' && o.tur === 'donel' ? 'Orta ada çapı (m)' : a === 'yazi' && (o.tur === 'arac' || o.tur === 'yaya') ? 'Üzerindeki numara / yazı' : undefined) ?? ALAN_ADI[a]
const ogeAdi = (o: Oge) => o.ad ?? `${TANIM[o.tur].ad}${o.yazi && o.tur !== 'levha' ? ` — ${o.yazi}` : ''}`
const yuvarla = (v: number) => Math.round(v * 100) / 100

function Kucuk({ o }: { o: Oge }) {
  const s = sinir(o), b = Math.max(s.w, s.h) * 1.12
  return <svg viewBox={`${s.x + s.w / 2 - b / 2} ${s.y + s.h / 2 - b / 2} ${b} ${b}`} className="h-9 w-9 shrink-0 rounded bg-[#F1F4EA]" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ogeSvg({ ...o, x: 0, y: 0, aci: 0 }) }} />
}
/** Yazarken ara değerler (boş, "3,") kaybolmasın diye metin tutulur; geçerli sayı anında uygulanır */
function SayiGirdisi({ ad, deger, enAz, enCok, onChange }: { ad: string; deger: number; enAz: number; enCok: number; onChange: (v: number) => void }) {
  const [m, setM] = useState<string | null>(null)
  const goster = String(deger).replace('.', ',')
  return <Field label={ad}><TextInput inputMode="decimal" value={m ?? goster} onFocus={() => setM(goster)} onBlur={() => setM(null)}
    onChange={(v) => { setM(v); const s = Number(v.replace(',', '.')); if (v.trim() && Number.isFinite(s) && s >= enAz && s <= enCok) onChange(yuvarla(s)) }} /></Field>
}

export function KrokiCizici({ c, ogeler, alan, yaz, alanYaz }: { c: CaseData; ogeler: Oge[]; alan: number; yaz: (o: Oge[]) => void; alanYaz: (a: number) => void }) {
  const [secili, setSecili] = useState<string | null>(null)
  const [canli, setCanli] = useState<Oge | null>(null)
  const [grup, setGrup] = useState<(typeof GRUPLAR)[number]>('Yol')
  const [zum, setZum] = useState(1)
  const [en, setEn] = useState(700)
  const [mesaj, setMesaj] = useState('')
  /** Çizim aracı: ölçü iki nokta arasında çekilir, yazı tıklanan yere konur */
  const [arac, setArac] = useState<'olcu' | 'yazi' | null>(null)
  /** Artınca seçili öğenin yazı kutusuna geçilir */
  const [odak, setOdak] = useState(0), yaziKutusu = useRef<HTMLInputElement>(null)
  useEffect(() => { if (odak) { yaziKutusu.current?.focus(); yaziKutusu.current?.select() } }, [odak])
  const svg = useRef<SVGSVGElement>(null), surukle = useRef<Surukleme | null>(null)
  const gecmis = useRef<{ geri: Oge[][]; ileri: Oge[][] }>({ geri: [], ileri: [] }), sonAyar = useRef('')
  const [, tazele] = useState(0)
  /** Noktalı yolda son tutulan nokta */
  const [nokta1, setNokta1] = useState<{ id: string; i: number } | null>(null)
  useEffect(() => {
    const e = svg.current
    if (!e) return
    const g = new ResizeObserver(() => setEn(e.clientWidth || 700)); g.observe(e)
    // Dokunmatikte: öğe sürüklenirken sayfa kaymaz (React'in dokunma dinleyicisi bunu engelleyemez)
    const tut = (ev: TouchEvent) => { if (surukle.current && ev.cancelable) ev.preventDefault() }
    e.addEventListener('touchstart', tut, { passive: false }); e.addEventListener('touchmove', tut, { passive: false })
    return () => { g.disconnect(); e.removeEventListener('touchstart', tut); e.removeEventListener('touchmove', tut) }
  }, [])
  const dizi = !canli ? ogeler : ogeler.some((o) => o.id === canli.id) ? ogeler.map((o) => (o.id === canli.id ? canli : o)) : [...ogeler, canli]
  const o = dizi.find((x) => x.id === secili), mpp = alan / en
  const ag = yolAgi(dizi), seciliNokta = o?.tur === 'hat' && nokta1?.id === o.id && nokta1.i < o.noktalar!.length ? nokta1.i : null

  /** `ayar`: aynı ayarın art arda değişmesi (yazı yazmak) tek geri alma adımıdır */
  const uygula = (yeni: Oge[], ayar = '') => {
    if (!ayar || ayar !== sonAyar.current) gecmis.current.geri = [...gecmis.current.geri.slice(-59), ogeler]
    gecmis.current.ileri = []; sonAyar.current = ayar; yaz(yeni)
  }
  const gez = (nereden: 'geri' | 'ileri') => {
    const g = gecmis.current, x = g[nereden].at(-1)
    if (!x) return
    g[nereden] = g[nereden].slice(0, -1); const karsi = nereden === 'geri' ? 'ileri' : 'geri'; g[karsi] = [...g[karsi], ogeler]
    sonAyar.current = ''; yaz(x); tazele((v) => v + 1)
  }
  const dolu = (n: number) => { const d = ogeler.length + n > OGE_SINIRI; if (d) setMesaj(`Bir krokide en çok ${OGE_SINIRI} öğe olabilir.`); return d }
  const ekle = (yeni: Oge[]) => {
    if (dolu(yeni.length)) return
    setArac(null)
    uygula([...ogeler, ...yeni]); setSecili(yeni[0].id)
  }
  /** Haritadan gelenler: yalnız önceki harita öğelerinin yerine geçer; elle eklenenlere dokunulmaz. (İstek sürerken yapılan değişiklik kaybolmasın diye ref) */
  const haritaYaz = useRef<(yeni: Oge[]) => boolean>(() => false)
  haritaYaz.current = (yeni) => {
    const kalan = ogeler.filter((x) => !x.harita)
    if (kalan.length + yeni.length > OGE_SINIRI) return false
    uygula([...yeni, ...kalan]); setArac(null); setSecili(null)
    return true
  }
  const degistir = (p: Partial<Oge>, ayar: string) => { if (o) uygula(ogeler.map((x) => (x.id === o.id ? { ...x, ...p } : x)), `${o.id}:${ayar}`) }
  const sil = () => { if (!o) return; uygula(ogeler.filter((x) => x.id !== o.id)); setSecili(null) }
  const kopyala = () => { if (o) ekle([{ ...o, id: ogeId(), x: yuvarla(o.x + 3), y: yuvarla(o.y + 3), kilit: undefined }]) }
  /** Aynı katmanda öne ya da arkaya */
  const sirala = (one: boolean) => { if (!o) return; const k = ogeler.filter((x) => x.id !== o.id), asil = ogeler.find((x) => x.id === o.id)!; uygula(one ? [...k, asil] : [asil, ...k]) }

  const nokta = (e: { clientX: number; clientY: number }): [number, number] => { const m = svg.current!.getScreenCTM()!.inverse(); return [e.clientX * m.a + m.e, e.clientY * m.d + m.f] }
  const basla = (e: RPointer, x: Oge, tip: Surukleme['tip'], i?: number) => {
    if (e.button || surukle.current) return
    e.stopPropagation(); setSecili(x.id)
    svg.current?.focus({ preventScroll: true })
    if (x.kilit) return
    if (i !== undefined) setNokta1({ id: x.id, i })
    surukle.current = { tip, i, id: e.pointerId, bas: nokta(e), oge: x, degisti: false }
    svg.current?.setPointerCapture(e.pointerId)
  }
  /** Araç açıkken basılan yer: öğelerin üstünde de çalışır, onları oynatmaz */
  const aracBasla = (e: RPointer) => {
    if (!arac || e.button || surukle.current) return
    e.stopPropagation(); e.preventDefault()
    if (dolu(1)) return
    const [x, y] = nokta(e).map(yuvarla)
    if (arac === 'yazi') { ekle([yeniOge('yazi', alan, [], { x, y })]); setOdak((v) => v + 1); return }
    surukle.current = { tip: 'uc0', id: e.pointerId, bas: [x, y], oge: yeniOge('olcu', alan, [], { x, y: y - 0.25, aci: 0, boy: 0.5 }), degisti: false, yeni: true }
    svg.current?.setPointerCapture(e.pointerId)
  }
  const surdur = (e: RPointer) => {
    const s = surukle.current
    if (!s || s.id !== e.pointerId) return
    const [x, y] = nokta(e), b = s.oge, dx = x - s.bas[0], dy = y - s.bas[1]
    // Tıklarken elin titremesi öğeyi oynatmasın
    if (!s.degisti && Math.hypot(dx, dy) < 3 * mpp) return
    s.degisti = true
    const sinirla = (v: number, m: number) => yuvarla(Math.min(m, Math.max(-m, v)))
    // İşaretler alanın içinde bütün kalır; araç ve yol kenardan taşabilir
    const k = sinir(b), pay = TANIM[b.tur].grup === 'İşaret' && TANIM[b.tur].tutamac === 'boyut' && b.tur !== 'yazi' ? Math.min(Math.max(k.w, k.h) / 2, alan / 4) + alan / 100 : 0
    setCanli(s.tip === 'tasi' ? { ...b, x: sinirla(b.x + dx, alan / 2 - pay), y: sinirla(b.y + dy, (alan * ORAN) / 2 - pay) }
      : s.tip === 'nokta' ? noktaTasi(b, s.i!, yerele(b, [x, y]))
      : s.tip === 'don' ? { ...b, aci: aciOturt(yon(x - b.x, y - b.y)) }
        : s.tip === 'boyut' ? boyutla(b, [s.bas[0] - b.x, s.bas[1] - b.y], [x - b.x, y - b.y]) : ucCek(b, s.tip === 'uc0' ? 0 : 1, x, y))
  }
  const birak = (e: RPointer, iptal = false) => {
    const s = surukle.current
    if (!s || s.id !== e.pointerId) return
    surukle.current = null
    if (canli && s.degisti && !iptal) {
      if (s.yeni) { ekle([canli]); setOdak((v) => v + 1) } else uygula(ogeler.map((x) => (x.id === canli.id ? canli : x)))
    }
    setCanli(null)
  }
  const tus = (e: KeyboardEvent) => {
    const komut = e.ctrlKey || e.metaKey, t = e.key.toLowerCase()
    if (komut && t === 'z') { e.preventDefault(); gez(e.shiftKey ? 'ileri' : 'geri'); return }
    if (e.key === 'Escape' && arac) { setArac(null); return }
    if (komut && t === 'y') { e.preventDefault(); gez('ileri'); return }
    if (!o) return
    if (komut && t === 'd') { e.preventDefault(); kopyala(); return }
    if (komut || e.altKey) return
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); sil(); return }
    if (e.key === 'Escape') { setSecili(null); return }
    const yonler: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, y = yonler[e.key]
    if (y && !o.kilit) { e.preventDefault(); const a = e.shiftKey ? 2 : 0.25; degistir({ x: yuvarla(o.x + y[0] * a), y: yuvarla(o.y + y[1] * a) }, 'ok-tusu') }
  }

  const hazir = useMemo(() => dosyaAraclari(c), [c])
  const kurulu = (ad: string) => ogeler.some((x) => x.ad === ad)
  const belirsiz = hazir.filter((h) => h.parcalar.some((p) => p.belirsiz))
  const dugme = 'flex min-h-11 items-center gap-2 rounded-md border border-krem-200 bg-white px-1.5 py-1 text-left text-xs text-lacivert hover:border-camgobegi'

  const secimCercevesi = () => {
    if (!o) return null
    const s = sinir(o), pay = 4 * mpp, r = 7 * mpp, dokun = 15 * mpp
    const icerde = ([x, y]: [number, number]): [number, number] => { const mx = alan / 2 - 10 * mpp, my = (alan * ORAN) / 2 - 10 * mpp; return [Math.min(mx, Math.max(-mx, x)), Math.min(my, Math.max(-my, y))] }
    if (o.tur === 'hat') {
      const l = o.noktalar!, w = l.map((p) => dunyaya(o, p))
      return <>
        <polyline points={w.map((p) => p.join(',')).join(' ')} fill="none" stroke="#0E7490" strokeWidth={1.5 * mpp} strokeDasharray={`${5 * mpp} ${3 * mpp}`} pointerEvents="none" />
        {/* Aradaki küçük artı: basıp çekince oraya yeni nokta konur */}
        {!o.kilit && l.length < NOKTA_SINIRI && w.slice(1).map((q, i) => { const m: [number, number] = [(w[i][0] + q[0]) / 2, (w[i][1] + q[1]) / 2], [x, y] = icerde(m); return Math.hypot(q[0] - w[i][0], q[1] - w[i][1]) < 34 * mpp || Math.hypot(x - m[0], y - m[1]) > 0.01 ? null : (
          <g key={`a${i}`} data-tutamac="ara" style={{ cursor: 'copy', touchAction: 'none' }} onPointerDown={(e) => basla(e, noktaEkle(o, i + 1, yerele(o, m)), 'nokta', i + 1)}>
            <title>Çekince buraya nokta eklenir</title><circle cx={x} cy={y} r={11 * mpp} fill="transparent" /><circle cx={x} cy={y} r={5 * mpp} fill="#fff" stroke="#0E7490" strokeWidth={mpp} /><path d={`M${x - 3 * mpp} ${y}h${6 * mpp}M${x} ${y - 3 * mpp}v${6 * mpp}`} stroke="#0E7490" strokeWidth={1.2 * mpp} /></g>) })}
        {!o.kilit && w.map((p, i) => { const [x, y] = icerde(p); return (
          <g key={i} data-tutamac="nokta" style={{ cursor: 'move', touchAction: 'none' }} onPointerDown={(e) => basla(e, o, 'nokta', i)}>
            <title>Noktayı çekin</title><circle cx={x} cy={y} r={dokun} fill="transparent" /><circle cx={x} cy={y} r={r} fill={seciliNokta === i ? '#0E7490' : '#fff'} stroke="#0E7490" strokeWidth={2 * mpp} /></g>) })}
      </>
    }
    const tutamac = (x: number, y: number, tip: Surukleme['tip'], ad: string) => (
      <g key={tip} data-tutamac={tip} style={{ cursor: tip === 'don' ? 'grab' : 'nwse-resize', touchAction: 'none' }} onPointerDown={(e) => basla(e, o, tip)}>
        <title>{ad}</title><circle cx={x} cy={y} r={dokun} fill="transparent" /><circle cx={x} cy={y} r={r} fill={tip === 'don' ? '#0E7490' : '#fff'} stroke="#0E7490" strokeWidth={2 * mpp} />
      </g>)
    const [u0, u1] = uclar(o), uc = TANIM[o.tur].tutamac === 'uc'
    // Büyük öğede (kavşak) tutamaçlar görünen alanın içinde kalır
    const k = [s.x + s.w, s.y + s.h], olcek = Math.min(1, (alan * 0.32) / Math.hypot(k[0], k[1])), ust = -Math.min(-s.y + 24 * mpp, alan * 0.3)
    const don = (x: number, y: number): [number, number] => { const a = (o.aci * Math.PI) / 180; return [o.x + x * Math.cos(a) - y * Math.sin(a), o.y + x * Math.sin(a) + y * Math.cos(a)] }
    const ic = icerde
    const kose = don(k[0] * olcek + pay, k[1] * olcek + pay), tepe = don(0, ust)
    return <>
      <rect x={s.x - pay} y={s.y - pay} width={s.w + 2 * pay} height={s.h + 2 * pay} transform={`translate(${o.x} ${o.y}) rotate(${o.aci})`} fill="none" stroke="#0E7490" strokeWidth={1.5 * mpp} strokeDasharray={`${5 * mpp} ${3 * mpp}`} pointerEvents="none" />
      {!o.kilit && (uc ? <>{tutamac(...ic(u0), 'uc0', 'Ucu çekin')}{tutamac(...ic(u1), 'uc1', 'Ucu çekin')}</> : <>{o.tur !== 'yazi' || o.yazi ? tutamac(...tepe, 'don', 'Döndürün') : null}{tutamac(...kose, 'boyut', 'Büyütün / küçültün')}</>)}
    </>
  }

  const ayar = (a: OgeAlani) => {
    if (!o) return null
    const ad = alanAdi(o, a), t = TANIM[o.tur]
    switch (a) {
      case 'refuj': case 'kaldirim': case 'gecit': case 'soluk': return <Toggle key={a} checked={!!o[a]} onChange={(v) => degistir({ [a]: v || undefined }, a)} label={<span className="text-xs">{ad}</span>} />
      case 'cizgi': return o.refuj || (o.serit ?? 2) < 2 ? null : <Field key={a} label={ad}><Select options={Object.entries(CIZGILER).map(([value, label]) => ({ value, label }))} value={o.cizgi} onChange={(v) => v && degistir({ cizgi: v as Cizgi }, a)} /></Field>
      case 'levha': return <Field key={a} label={ad}><Select options={Object.entries(LEVHALAR).map(([value, label]) => ({ value, label }))} value={o.levha} onChange={(v) => v && degistir({ levha: v as Levha }, a)} /></Field>
      case 'serit': return <Field key={a} label={ad}><Select options={[1, 2, 3, 4, 5, 6, 7, 8]} value={o.serit} onChange={(v) => Number(v) && degistir({ serit: Number(v) }, a)} /></Field>
      case 'yazi': return o.tur === 'olcu' || o.tur === 'yazi' || o.tur === 'levha' && o.levha !== 'hiz' ? null : <Field key={a} label={ad}><TextInput value={o.yazi ?? ''} maxLength={o.tur === 'levha' ? 3 : 80} onChange={(v) => degistir({ yazi: v }, a)} /></Field>
      case 'renk': return <div key={a}><span className="mb-1 block text-xs font-semibold text-lacivert">{ad}</span><div className="flex flex-wrap gap-1.5">{ARAC_RENKLERI.map((r, i) => <button key={r} type="button" aria-label={`Renk ${i + 1}`} aria-pressed={o.renk === r} onClick={() => degistir({ renk: r }, '')} className={cn('h-8 w-8 rounded-full border-2', o.renk === r ? 'border-camgobegi ring-2 ring-camgobegi/40' : 'border-krem-200')} style={{ background: r }} />)}</div></div>
      default: { const [az, cok] = a === 'boy' ? [t.enAz, t.enCok] : a === 'en' ? [0.3, 150] : a === 'seritEn' ? [2, 6] : a === 'donus' ? [10, 180] : [-60, 60]; return <SayiGirdisi key={`${o.id}-${a}`} ad={ad} deger={(o[a] as number | undefined) ?? 0} enAz={az} enCok={cok} onChange={(v) => degistir({ [a]: v }, a)} /> }
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[12.5rem_minmax(0,1fr)_12.5rem]" data-testid="kroki-cizici">
      {/* Ekle */}
      <section aria-label="Öğe ekle" data-testid="kroki-palet" className="min-w-0">
        <div className="mb-2 flex flex-wrap gap-1" role="tablist">{GRUPLAR.map((g) => <button key={g} type="button" role="tab" aria-selected={grup === g} onClick={() => setGrup(g)} className={cn('min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8', grup === g ? 'bg-lacivert text-white' : 'bg-krem text-lacivert hover:bg-krem-200')}>{g}</button>)}</div>
        {grup === 'Kaza' && <div className="mb-3">
          <div className="etiket mb-1">Veri Girişi'ndeki araçlar ve yayalar</div>
          <div className="grid grid-cols-2 gap-1.5 xl:grid-cols-1">
            {hazir.map((h) => <button key={h.no} type="button" className={dugme} onClick={() => ekle(aracOgeleri(h, alan, ogeler))}><Kucuk o={aracOgeleri(h, alan, [])[0]} /><span className="min-w-0">{h.ad}{kurulu(h.ad) && <span className="block text-[11px] text-gri">krokide ✓</span>}</span></button>)}
            {c.yayalar.map((_, i) => { const ad = `${i + 1}. Yaya`; return <button key={ad} type="button" className={dugme} onClick={() => ekle([yeniOge('yaya', alan, ogeler, { yazi: `Y${i + 1}`, ad })])}><Kucuk o={yeniOge('yaya', alan, [])} /><span>{ad}{kurulu(ad) && <span className="block text-[11px] text-gri">krokide ✓</span>}</span></button> })}
          </div>
          {belirsiz.length > 0 && <p className="mt-1 text-[11px] text-gri">{belirsiz.map((h) => `${h.no}. araç`).join(', ')}: cinsi boş ya da belirsiz, otomobil olarak gelir. Aşağıdan başka tür ekleyebilirsiniz.</p>}
          <label className="mt-2 block text-xs font-semibold text-lacivert">Başka araç ekle
            <select className="input mt-1" value="" onChange={(e) => { const a = e.target.value as AileId; if (a) ekle([yeniOge('arac', alan, ogeler, { aile: a, boy: ARAC_BOYUTU[a][0], en: ARAC_BOYUTU[a][1], renk: ARAC_RENKLERI[5] })]) }}><option value="">— tür seçin —</option>{AILELER.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}</select>
          </label>
        </div>}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-1">
          {(Object.keys(TANIM) as OgeTuru[]).filter((t) => TANIM[t].grup === grup && t !== 'arac').map((t) => <button key={t} type="button" data-ekle={t} className={dugme} onClick={() => ekle([yeniOge(t, alan, ogeler)])}><Kucuk o={{ ...yeniOge(t, 30, []), ...(t === 'yol' ? { boy: 14 } : {}) }} />{TANIM[t].ad}</button>)}
        </div>
      </section>

      {/* Çizim alanı */}
      <section aria-label="Çizim alanı" className="min-w-0 max-xl:order-first">
        <HaritadanYol c={c} alan={alan} varMi={ogeler.some((x) => x.harita)} kuzeyVar={ogeler.some((x) => x.tur === 'kuzey' && !x.harita)} onYollar={(yeni) => haritaYaz.current(yeni)} />
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {([['olcu', 'Ölç', Ruler], ['yazi', 'Yazı', Type]] as const).map(([id, ad, Ikon]) => <button key={id} type="button" aria-pressed={arac === id} data-arac={id} className={cn('!px-2.5 !py-1 text-xs', arac === id ? 'btn-primary' : 'btn-outline')} onClick={() => { setArac((a) => (a === id ? null : id)); setSecili(null); svg.current?.focus({ preventScroll: true }) }}><Ikon className="h-3.5 w-3.5" aria-hidden /> {ad}</button>)}
          <button type="button" className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => gez('geri')} disabled={!gecmis.current.geri.length}><Undo2 className="h-3.5 w-3.5" aria-hidden /> Geri al</button>
          <button type="button" className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => gez('ileri')} disabled={!gecmis.current.ileri.length}><Redo2 className="h-3.5 w-3.5" aria-hidden /> Yinele</button>
          <button type="button" className="btn-ghost !px-2.5 !py-1 text-xs" onClick={() => { uygula([]); setSecili(null) }} disabled={!ogeler.length} title="Geri al ile dönebilirsiniz">Temizle</button>
          <label className="ml-auto flex items-center gap-1 text-xs text-gri">Alan genişliği<select className="input !w-auto !py-1 text-xs" aria-label="Alan genişliği" value={alan} onChange={(e) => alanYaz(Number(e.target.value))}>{[...new Set([...ALANLAR, alan])].sort((a, b) => a - b).map((a) => <option key={a} value={a}>{a} m</option>)}</select></label>
          <span className="flex items-center" role="group" aria-label="Yakınlaştırma"><button type="button" className="btn-outline !px-2.5 !py-1 text-xs" aria-label="Uzaklaştır" disabled={zum <= 1} onClick={() => setZum((z) => z - 0.5)}>−</button><span className="w-11 text-center text-xs text-gri">%{zum * 100}</span><button type="button" className="btn-outline !px-2.5 !py-1 text-xs" aria-label="Yakınlaştır" disabled={zum >= 3} onClick={() => setZum((z) => z + 0.5)}>+</button></span>
        </div>
        <div className="overflow-auto rounded-lg border border-krem-200 bg-krem/40" style={{ maxHeight: '80vh' }}>
          <svg ref={svg} viewBox={gorusKutusu(alan)} data-testid="kroki-alan" role="application" aria-label="Kroki çizim alanı. Öğeler ok tuşlarıyla taşınır, Delete ile silinir." tabIndex={0} className="block select-none outline-none focus-visible:ring-2 focus-visible:ring-camgobegi" style={{ width: `${zum * 100}%`, aspectRatio: `1 / ${ORAN}`, ...(arac ? { cursor: 'crosshair', touchAction: 'none' } : {}) }}
            onPointerDownCapture={aracBasla}
            onDoubleClick={() => { if (o?.tur === 'olcu' || o?.tur === 'yazi') setOdak((v) => v + 1) }}
            onPointerDown={() => { if (!surukle.current) setSecili(null) }} onPointerMove={surdur} onPointerUp={(e) => birak(e)} onPointerCancel={(e) => birak(e, true)} onKeyDown={tus}>
            <g dangerouslySetInnerHTML={{ __html: zemin(alan) + yolAltligi(ag) }} />
            {cizimSirasi(dizi).map((x) => {
              const s = sinir(x), yol = TANIM[x.tur].katman === 0, p = yol ? 0 : Math.max(0, 9 * mpp - Math.min(s.w, s.h) / 2)
              return <g key={x.id} data-oge={x.tur} data-secili={x.id === secili || undefined} style={{ cursor: arac ? 'crosshair' : x.kilit ? 'pointer' : 'move', touchAction: x.kilit || yol ? 'auto' : 'none' }} onPointerDown={(e) => basla(e, x, 'tasi')}>
                <g dangerouslySetInnerHTML={{ __html: ogeSvg(x, alan, ag) }} />
                {!yol && <rect x={s.x - p} y={s.y - p} width={s.w + 2 * p} height={s.h + 2 * p} transform={`translate(${x.x} ${x.y}) rotate(${x.aci})`} fill="transparent" />}
              </g>
            })}
            {secimCercevesi()}
          </svg>
        </div>
        {o && !canli && (o.tur === 'olcu' || o.tur === 'yazi') && <label className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-krem p-2 text-xs font-semibold text-lacivert" data-testid="kroki-yazi">{o.tur === 'olcu' ? 'Ölçünün yazısı' : 'Yazı'}
          <input ref={yaziKutusu} className="input min-w-0 flex-1 basis-40 font-normal" value={o.yazi ?? ''} maxLength={80} placeholder={o.tur === 'olcu' ? 'Örnek: 12 m ya da Fren izi 12 m' : 'Krokiye yazılacak metin'} onChange={(e) => degistir({ yazi: e.target.value }, 'yazi')}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); svg.current?.focus({ preventScroll: true }) } }} onBlur={() => { if (o.tur === 'yazi' && !o.yazi?.trim()) uygula(ogeler.filter((x) => x.id !== o.id)) }} />
          {o.tur === 'olcu' && <span className="basis-full text-[11px] font-normal text-gri">Yalnız sayı yazarsanız «m» eklenir. Boş bırakırsanız çizimdeki uzunluk yazılır; kroki ölçeksiz olduğundan gerçek ölçüyü siz yazın.</span>}</label>}
        <p className="mt-1 text-[11px] text-gri">{arac === 'olcu' ? 'Ölçünün başladığı yere basın, bittiği yere kadar çekip bırakın. Vazgeçmek için Esc ya da yeniden Ölç.' : arac === 'yazi' ? 'Yazının geleceği yere tıklayın.' : ogeler.length ? 'Sürükleyerek taşıyın; seçili öğeyi mavi tutamaçtan döndürün, beyaz tutamaçtan büyütün ya da uzatın. Klavye: ok tuşları, Delete, Ctrl/⌘ + Z.' : 'Başlamak için bir yol, ardından araçları ekleyin.'}</p>
        {mesaj && <p role="alert" className="text-xs text-red-700">{mesaj}</p>}
      </section>

      {/* Seçili öğe */}
      <section aria-label="Seçili öğe" data-testid="kroki-ayar" className="min-w-0 space-y-3">
        {o ? <>
          <div className="font-semibold text-lacivert">{ogeAdi(o)}</div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="btn-outline !px-2.5 !py-1 text-xs" onClick={kopyala}>Kopyala</button>
            <button type="button" className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => sirala(true)}>Öne</button>
            <button type="button" className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => sirala(false)}>Arkaya</button>
            <button type="button" className="btn-outline !px-2.5 !py-1 text-xs !text-red-700" onClick={sil}>Sil</button>
          </div>
          <Toggle checked={!!o.kilit} onChange={(v) => degistir({ kilit: v || undefined }, '')} label={<span className="text-xs">Sabitle (sürüklenmesin)</span>} />
          <SayiGirdisi key={`${o.id}-aci`} ad="Açı (derece, saat yönünde)" deger={o.aci} enAz={-360} enCok={360} onChange={(v) => degistir({ aci: aciDuzelt(v) }, 'aci')} />
          {TANIM[o.tur].alanlar.map(ayar)}
          {o.tur === 'hat' && <div><button type="button" className="btn-outline !px-2.5 !py-1 text-xs" disabled={seciliNokta === null || o.noktalar!.length < 3} onClick={() => { uygula(ogeler.map((x) => (x.id === o.id ? noktaSil(x, seciliNokta!) : x))); setNokta1(null) }}>Seçili noktayı sil</button>
            <p className="mt-1 text-[11px] text-gri">Yolun şekli beyaz noktalardan çekilerek düzeltilir; aradaki küçük + yeni nokta ekler.</p></div>}
        </> : <p className="text-sm text-gri">Ayarlarını görmek için krokide bir öğeye tıklayın.</p>}
        {ogeler.length > 0 && <details><summary className="cursor-pointer text-xs font-semibold text-lacivert">Krokideki öğeler ({ogeler.length})</summary><ul className="mt-1 max-h-56 overflow-auto text-xs">{ogeler.map((x) => <li key={x.id}><button type="button" className={cn('min-h-8 w-full truncate rounded px-2 py-1 text-left hover:bg-krem', x.id === secili && 'bg-camgobegi-100 font-semibold')} onClick={() => setSecili(x.id)}>{ogeAdi(x)}{x.kilit ? ' 🔒' : ''}</button></li>)}</ul></details>}
      </section>
    </div>
  )
}
