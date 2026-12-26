/** Ayna Görüş Analizi arayüzü: Veri Girişi bloğu, şematik plan (SVG), sonuç paneli, rapor bölümü. */
import { DolduranYazisi } from '@/components/DolduranYazisi'
import { modulAlanAciklamasi } from '@/content/modulAlanAciklamalari'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { getPath } from '@/engine/path'
import { Badge, Field, Select, TextInput } from '@/ui/primitives'
import { AranmaKutusu } from '@/components/AranmaDurumu'
import { KATEGORI_AD, type AynaAyar, type Etiket } from './ayar'
import { AYNA_ALANLARI, AYNA_GRUP_BASLIK, AYNA_MODUL_ID, type AynaAlan } from './alanlar'
import { aynaVerisi, bagilHizOnerisi, duzlemler, fmt, kategoriBelirle, sinifEtiketi, sinifKutulari, type AynaAnalizi, type Kutu } from './compute'
import { analizEt, aynaAyari, aynaRaporModeli } from './rapor'
import { parseNumberTR } from '@/engine/excel-compat'

export const ETIKET_TON: Record<Etiket, 'yesil' | 'altin' | 'kirmizi' | 'gri' | 'cam'> = { G1: 'yesil', G2: 'altin', G3: 'kirmizi', G4: 'kirmizi', G0: 'gri', GX: 'gri' }

export function useAynaAcik() { return useSettingsStore((s) => s.settings.enabledModules.includes(AYNA_MODUL_ID)) }
export function useAynaAnaliz(): AynaAnalizi[] {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  return useMemo(() => analizEt(c, settings), [c, settings])
}

function AlanGirdisi({ a, idx, placeholder }: { a: AynaAlan; idx: number; placeholder?: string }) {
  const path = a.path.replace('[]', `[${idx}]`)
  const v = useCaseStore((s) => getPath(s.caseData, path)) as string | number | undefined
  const setField = useCaseStore((s) => s.setField)
  return (
    <AranmaKutusu id={`alan-${a.path}`} path={path} etkili={a.key !== 'not'}>
      <Field label={<span><DolduranYazisi>{a.label}</DolduranYazisi>{a.birim ? <span className="font-normal text-gri"> ({a.birim})</span> : null}</span>} bilgi={modulAlanAciklamasi('ayna', a.key)} hint={a.ipucu}>
        {a.tur === 'secim'
          ? <Select options={[...(a.secenekler ?? [])]} value={v ?? ''} onChange={(x) => setField(path, x)} placeholder={placeholder ?? '— seçin —'} aria-label={a.label} />
          : <TextInput value={v ?? ''} onChange={(x) => setField(path, x)} inputMode={a.tur === 'sayi' ? 'decimal' : undefined} placeholder={placeholder} aria-label={a.label} />}
      </Field>
    </AranmaKutusu>
  )
}

/** Araçların Veri Girişi'ndeki hızlarından bağıl hız; kullanıcı düğmeye basınca yazılır */
function BagilHizOnerisi({ idx }: { idx: number }) {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const o = bagilHizOnerisi(c, idx), v = aynaVerisi(c, idx)
  if (!o || (parseNumberTR(v.vx) === o.vx && (parseNumberTR(v.vy) ?? 0) === o.vy)) return null
  const yaz = (n: number) => String(n).replace('.', ',')
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded bg-krem px-2 py-1.5 text-xs" data-testid="ayna-hiz-onerisi">
      <span>Veri Girişi'ndeki hızlardan: boyuna <b>{yaz(o.vx)}</b>, yanal <b>{yaz(o.vy)}</b> km/sa ({o.hedef + 1}. araç − {idx + 1}. araç; {o.yonlu ? 'seyir yönleri hesaba katıldı' : 'aynı yönde gittikleri varsayıldı'})</span>
      <button type="button" className="btn-outline !px-2 !py-0.5 text-xs" onClick={() => { setField(`araclar[${idx}].ayna.vx`, yaz(o.vx)); setField(`araclar[${idx}].ayna.vy`, yaz(o.vy)) }}>Bağıl hıza yaz</button>
    </div>
  )
}

/** Veri Girişi › Araçlar: seçili aracın ayna görüş girdileri (araclar[i].ayna.*) */
export function AynaVeriGirisi({ idx, sayfada = false }: { idx: number; sayfada?: boolean }) {
  const acik = useAynaAcik()
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const ayar = aynaAyari(settings)
  const analiz = useAynaAnaliz()[idx]
  if (!acik) return null
  const cinsi = (c.araclar[idx] as Record<string, unknown> | undefined)?.cinsi
  const kat = kategoriBelirle({}, cinsi, ayar)
  const ph: Record<string, string> = { kategori: kat.id ? `araç cinsinden: ${KATEGORI_AD(kat.id)}` : '— seçin —', pencere: `ayar: ${String(ayar.pencere).replace('.', ',')}`, direksiyon: 'Solda (varsayılan)' }
  return (
    <section id="ayna-veri" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">Ayna Görüş Analizi <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="text-[11px] text-gri">Bu aracın sürücüsü gözlemcidir. Konumlar sürücü göz noktasına göredir: x ileri (+), y sola (+). Bağıl hız = hedef − bu araç.</p>
        </div>
        {!sayfada && <Link to={`/modul/${AYNA_MODUL_ID}`} className="btn-outline !py-1 text-xs">Sonuç ve plan →</Link>}
      </div>
      {(['geometri', 'envanter', 'olay'] as const).map((g) => (
        <details key={g} open={g !== 'geometri' || sayfada || undefined} className="mb-3 rounded border border-krem-200 p-2">
          <summary className="cursor-pointer text-xs font-semibold text-lacivert">{AYNA_GRUP_BASLIK[g]}</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {AYNA_ALANLARI.filter((a) => a.grup === g).map((a) => <AlanGirdisi key={a.key} a={a} idx={idx} placeholder={ph[a.key]} />)}
          </div>
          {g === 'olay' && <BagilHizOnerisi idx={idx} />}
        </details>
      ))}
      {analiz?.veriVar && <div className="flex flex-wrap items-center gap-2 text-xs" data-testid="ayna-sonuc"><Badge tone={ETIKET_TON[analiz.etiket]}>{analiz.etiket}</Badge><span>{analiz.etiketMetni}</span>
        {analiz.senaryolar[0] && <span className="rounded bg-krem px-2 py-0.5">görülebilir {fmt(analiz.senaryolar[0].fiili.sureGorunur)} s · R46 asgari görüş alanı dışında {fmt(analiz.senaryolar[0].fiili.sureDisinda)} s</span>}</div>}
    </section>
  )
}

/* ───────────── şematik plan ───────────── */

const GORUNUM = { xmin: -35, xmax: 10, ymin: -12, ymax: 12 }
const RENK: Record<string, string> = { I: '#7c3aed', II: '#0e7490', III: '#0891b2', IV: '#d97706', V: '#16a34a', VI: '#be123c' }

/** Şematik plan: araç yukarı bakar (x ileri = yukarı, y sol = sola). Sürükle-bırak yok; elle girilen değerleri gösterir. */
export function AynaPlan({ c, a, ayar }: { c: CaseData; a: AynaAnalizi; ayar: AynaAyar }) {
  const v = aynaVerisi(c, a.index)
  const s = a.senaryolar[0]
  const genislik = parseNumberTR(v.genislik), gozYan = parseNumberTR(v.gozYan), gozOn = parseNumberTR(v.gozOn), uzunluk = parseNumberTR(v.uzunluk)
  if (!s || genislik === undefined || gozYan === undefined) return null
  const d = duzlemler({ genislik, gozYan, gozOn, direksiyonSolda: String(v.direksiyon ?? 'Solda') !== 'Sağda' })
  const k = 10
  const W = (GORUNUM.ymax - GORUNUM.ymin) * k, H = (GORUNUM.xmax - GORUNUM.xmin) * k
  const sx = (y: number) => (GORUNUM.ymax - Math.max(GORUNUM.ymin, Math.min(GORUNUM.ymax, y))) * k
  const sy = (x: number) => (GORUNUM.xmax - Math.max(GORUNUM.xmin, Math.min(GORUNUM.xmax, x))) * k
  const rect = (b: Kutu, key: string, fill: string, op = 0.18) => <rect key={key} x={sx(b.ymax)} y={sy(b.xmax)} width={Math.max(0, sx(b.ymin) - sx(b.ymax))} height={Math.max(0, sy(b.xmin) - sy(b.xmax))} fill={fill} fillOpacity={op} stroke={fill} strokeWidth={1} />
  const on = gozOn ?? 1.5, boy = uzunluk ?? 4.5
  const arac: Kutu = { xmin: on - boy, xmax: on, ymin: Math.min(d.surucu.y, d.yolcu.y), ymax: Math.max(d.surucu.y, d.yolcu.y) }
  const yol = Array.from({ length: 31 }, (_, j) => { const t = (s.P * j) / 30; return [s.x0 - s.vx * t, s.y0 - s.vy * t] as const })
  return (
    <figure className="rounded-lg border border-krem-200 bg-white p-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-xs" role="img" aria-label="Şematik plan: araç, R46 asgari görüş alanları ve hedefin yolu">
        <rect x={0} y={0} width={W} height={H} fill="#fafaf7" />
        {Array.from({ length: 10 }, (_, j) => GORUNUM.xmin + j * 5).map((x) => <g key={x}><line x1={0} x2={W} y1={sy(x)} y2={sy(x)} stroke="#e5e2d8" strokeWidth={0.5} /><text x={2} y={sy(x) - 2} fontSize={8} fill="#999">{x} m</text></g>)}
        {s.fiili.siniflar.flatMap((cl, j) => { const alan = ayar.alanlar.siniflar.find((x) => x.sinif === cl.kullanilan); return alan ? sinifKutulari(alan, d, cl.taraf).map((b, m) => rect(b, `${j}-${m}`, RENK[cl.kullanilan] ?? '#555')) : [] })}
        {rect(arac, 'arac', '#1e3a5f', 0.85)}
        <circle cx={sx(0)} cy={sy(0)} r={3} fill="#facc15" stroke="#000" strokeWidth={0.5} />
        <polyline points={yol.map(([x, y]) => `${sx(y)},${sy(x)}`).join(' ')} fill="none" stroke="#111" strokeDasharray="4 3" strokeWidth={1.2} />
        <circle cx={sx(yol[yol.length - 1][1])} cy={sy(yol[yol.length - 1][0])} r={3} fill="#fff" stroke="#111" />
        <circle cx={sx(s.y0)} cy={sy(s.x0)} r={4.5} fill="#dc2626" stroke="#fff" />
      </svg>
      <figcaption className="mt-1 text-[10px] text-gri">Kırmızı: hedefin t0 konumu · beyaz: {fmt(s.P, 1)} s önceki konumu · renkli alanlar: fiilen sağlanan R46 asgari ayna alanları ({s.fiili.siniflar.map((x) => sinifEtiketi(x)).join(', ') || 'yok'}) · sarı: göz noktası. Ölçek 1 kare = 5 m; görünüm dışı alanlar kenarda kesilir.</figcaption>
    </figure>
  )
}

/* ───────────── rapor blokları ───────────── */

export function RaporBloklari({ bloklar }: { bloklar: RaporBlok[] }) {
  return (
    <div className="text-[11px]">
      {bloklar.map((b, i) => {
        if (b.tur === 'baslik') return <h2 key={i} className="my-2 text-center text-sm font-bold">{b.metin}</h2>
        if (b.tur === 'altbaslik') return <div key={i} className="mt-3 font-bold">{b.metin}</div>
        if (b.tur === 'paragraf') { const m = typeof b.metin === 'string' ? b.metin : b.metin.map((x) => x.metin).join(''); return <p key={i} className={`mt-1 ${b.italik ? 'italic' : ''} ${b.kucuk ? 'text-[9px]' : ''}`}>{m}</p> }
        return (
          <div key={i} className="tablo-kap"><table className="mt-1 w-full border-collapse">
            {b.basliklar && <thead><tr>{b.basliklar.map((h) => <th key={h} className="border border-black bg-gray-100 px-1 py-0.5 text-left">{h}</th>)}</tr></thead>}
            <tbody>{b.satirlar.map((r, j) => <tr key={j}>{r.map((x, m) => <td key={m} className={`border border-black px-1 py-0.5 align-top ${b.etiketSutunu && m === 0 ? 'w-1/3 font-semibold' : ''}`}>{x}</td>)}</tr>)}</tbody>
          </table></div>
        )
      })}
    </div>
  )
}

export function AynaReportSection({ caseData, settings }: { caseData: CaseData; settings: Settings }) {
  return <RaporBloklari bloklar={aynaRaporModeli(caseData, settings)} />
}
