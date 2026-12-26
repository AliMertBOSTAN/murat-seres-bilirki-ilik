/** Kavşak Analizi arayüzü: Veri Girişi blokları (dosya / araç / yaya), kavşak önizlemesi (SVG), modül sayfası, rapor bölümü. */
import { DolduranYazisi } from '@/components/DolduranYazisi'
import { modulAlanAciklamasi } from '@/content/modulAlanAciklamalari'
import { AranmaKutusu } from '@/components/AranmaDurumu'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { getPath } from '@/engine/path'
import { parseNumberTR } from '@/engine/excel-compat'
import { Badge, Field, PageHeader, Select, TextArea, TextInput, Bilgi } from '@/ui/primitives'
import { ARAC_ALANLARI, DOSYA_ALANLARI, INCELEME_ALANLARI, KAVSAK_MODUL_ID, KOL_ALANLARI, YAYA_ALANLARI, type KavsakAlan, type KavsakKol, type KavsakVeri } from './alanlar'
import { kavsakHesapla, kavsakVeri, type KavsakSonuc } from './compute'
import { kavsakRaporModeli, sayiTR } from './rapor'

export const useKavsakAcik = () => useSettingsStore((s) => s.settings.enabledModules.includes(KAVSAK_MODUL_ID))
export function useKavsakSonuc(): KavsakSonuc {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  return useMemo(() => kavsakHesapla(c, settings), [c, settings])
}

/** Tek alan: seçimli ise liste, değilse metin / sayı. Sayılar sayı olarak saklanır. */
function Alan({ a, path, compact }: { a: KavsakAlan; path: string; compact?: boolean }) {
  const v = useCaseStore((s) => getPath(s.caseData, path)) as string | number | undefined
  const setField = useCaseStore((s) => s.setField)
  const set = (x: string) => setField(path, x === '' ? undefined : a.sayi ? (parseNumberTR(x) ?? x) : x)
  const input = a.secenekler
    ? <Select options={[...a.secenekler]} value={v === undefined ? '' : String(v)} onChange={set} className={compact ? '!py-0.5 !text-xs' : ''} aria-label={a.label} />
    : <TextInput inputMode={a.sayi ? 'decimal' : undefined} value={v ?? ''} onChange={set} className={compact ? '!py-0.5 !text-xs' : ''} aria-label={a.label} placeholder={compact ? a.ipucu : undefined} />
  if (compact) return input
  return <AranmaKutusu id={`alan-${path.replace(/\[\d+\]/, '[]')}`} path={path}><Field label={a.label} bilgi={modulAlanAciklamasi('kavsak', a.key)} hint={a.ipucu} source={path.replace(/\[\d+\]/, '[]')}>{input}</Field></AranmaKutusu>
}

/** Kavşak önizlemesi: kollar azimutlarına göre, araçların geldiği kollar işaretli (kuzey yukarı). */
export function KavsakSvg({ kollar, araclar = [], boyut = 220 }: { kollar: KavsakKol[]; araclar?: { kol: number | null; ad: string }[]; boyut?: number }) {
  const uc = (deg: number, r: number) => [Math.sin((deg * Math.PI) / 180) * r, -Math.cos((deg * Math.PI) / 180) * r] as const
  return (
    <svg viewBox="-110 -110 220 220" width={boyut} height={boyut} role="img" aria-label="Kavşak önizlemesi" className="shrink-0 rounded-lg border border-krem-200 bg-white text-lacivert">
      <circle r="104" fill="none" stroke="currentColor" strokeOpacity="0.15" />
      {[0, 90, 180, 270].map((d) => { const [x, y] = uc(d, 100); return <text key={d} x={x} y={y + 4} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">{['K', 'D', 'G', 'B'][d / 90]}</text> })}
      {kollar.map((k, i) => {
        const yon = parseNumberTR(k.yon)
        if (yon === undefined) return null
        const [x, y] = uc(yon, 82), [lx, ly] = uc(yon, 92)
        const kontrol = String(k.kontrol ?? '')
        return (
          <g key={i}>
            <line x1="0" y1="0" x2={x} y2={y} stroke="#9aa5b1" strokeWidth={/^Ana yol/.test(String(k.yolTuru ?? '')) ? 22 : 16} strokeLinecap="butt" />
            <line x1="0" y1="0" x2={x} y2={y} stroke="#fff" strokeWidth="1" strokeDasharray="5 5" />
            {kontrol && kontrol !== 'Kontrol yok' && (() => { const [cx, cy] = uc(yon, 30); return <circle cx={cx} cy={cy} r="6" fill={kontrol === 'Işık' ? '#2f855a' : kontrol === 'Görevli' ? '#2b6cb0' : '#c53030'}><title>{kontrol}</title></circle> })()}
            <text x={lx} y={ly + 3} textAnchor="middle" fontSize="11" fontWeight="bold" fill="currentColor">{i + 1}</text>
          </g>
        )
      })}
      <circle r="12" fill="#9aa5b1" />
      {araclar.filter((a) => a.kol !== null).map((a, j) => {
        const yon = parseNumberTR(kollar[(a.kol as number) - 1]?.yon)
        if (yon === undefined) return null
        const [x, y] = uc(yon, 58)
        return <g key={j}><rect x={x - 9} y={y - 7} width="18" height="14" rx="3" fill="#b7791f" /><text x={x} y={y + 4} textAnchor="middle" fontSize="9" fill="#fff">{a.ad}</text></g>
      })}
    </svg>
  )
}

/** Veri Girişi › Gün, Hava ve Yol Elemanları: kavşak ayrıntısı (kollar, kontrol, sinyal). */
export function KavsakDosyaGirisi() {
  const acik = useKavsakAcik()
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  if (!acik) return null
  const v = kavsakVeri(c)
  const kollar = v.kollar ?? []
  const setKollar = (k: KavsakKol[]) => setField('modules.kavsak.kollar', k)
  return (
    <section id="kavsak-veri" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">Kavşak ayrıntısı <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="text-[11px] text-gri">Kavşak Analizi modülü için: kollar (azimut), kontrol düzeni ve sinyal süreleri. 2.27 Kavşak yapısı ve kontrolü seçimiyle birlikte değerlendirilir.</p>
        </div>
        <Link to="/modul/kavsak" className="btn-outline !py-1 text-xs">Kavşak Analizi →</Link>
      </div>
      <div className="flex flex-col gap-4 lg:flex-row">
        <KavsakSvg kollar={kollar} araclar={c.araclar.map((a, i) => ({ kol: parseNumberTR((a.kavsak as { kol?: unknown } | undefined)?.kol) ?? null, ad: `${i + 1}` }))} />
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="tablo-kap"><table className="w-full text-xs" aria-label="Kavşak kolları">
            <thead><tr className="text-left text-gri"><th className="pr-1">Kol</th>{KOL_ALANLARI.map((a) => <th key={a.key} className="pr-1 font-normal" title={a.ipucu}><span className="inline-flex items-center gap-1">{a.label}<Bilgi>{modulAlanAciklamasi('kavsak', a.key)}</Bilgi></span></th>)}<th /></tr></thead>
            <tbody>{kollar.map((_, k) => (
              <tr key={k} className="border-t border-krem-200 align-top">
                <td className="py-1 pr-1 font-semibold">{k + 1}</td>
                {KOL_ALANLARI.map((a) => <td key={a.key} className="py-1 pr-1"><Alan a={a} path={`modules.kavsak.kollar[${k}].${a.key}`} compact /></td>)}
                <td><button type="button" className="btn-ghost !px-1 !py-0 text-xs text-red-700" title="Kolu sil" onClick={() => setKollar(kollar.filter((_, j) => j !== k))}>×</button></td>
              </tr>))}</tbody>
          </table></div>
          <button type="button" className="btn-outline mt-2 !py-0.5 text-xs" onClick={() => setKollar([...kollar, { kontrol: 'Kontrol yok' }])}>+ Kol ekle</button>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {DOSYA_ALANLARI.map((a) => <Alan key={a.key} a={a} path={`modules.kavsak.${a.path}`} />)}
      </div>
    </section>
  )
}

/** Veri Girişi › Araçlar: seçili aracın kavşaktaki durumu. */
export function KavsakAracGirisi({ idx }: { idx: number }) {
  const acik = useKavsakAcik()
  if (!acik) return null
  return (
    <section id="kavsak-arac" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <h3 className="mb-1 font-semibold text-lacivert">Kavşak Analizi — {idx + 1}. araç <Badge tone="cam" className="ml-1">modül</Badge></h3>
      <p className="mb-3 text-[11px] text-gri">Kollar Gün, Hava ve Yol Elemanları sekmesindeki "Kavşak ayrıntısı"nda tanımlanır. Hız ve durma mesafesi Görüş – Fren İzi – Hız modülünden alınır.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{ARAC_ALANLARI.map((a) => <Alan key={a.key} a={a} path={`araclar[${idx}].kavsak.${a.key}`} />)}</div>
    </section>
  )
}

/** Veri Girişi › Yayalar */
export function KavsakYayaGirisi({ idx }: { idx: number }) {
  const acik = useKavsakAcik()
  if (!acik) return null
  return (
    <section id="kavsak-yaya" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <h3 className="mb-3 font-semibold text-lacivert">Kavşak Analizi — {idx + 1}. yaya <Badge tone="cam" className="ml-1">modül</Badge></h3>
      <div className="grid gap-3 sm:grid-cols-3">{YAYA_ALANLARI.map((a) => <Alan key={a.key} a={a} path={`yayalar[${idx}].kavsak.${a.key}`} />)}</div>
    </section>
  )
}

/** Rapor blokları (A4 önizleme). */
export function RaporBloklari({ bloklar }: { bloklar: RaporBlok[] }) {
  const td = 'border border-black px-1 py-0.5 align-top'
  const metin = (m: RaporBlok & { tur: 'paragraf' }) => (typeof m.metin === 'string' ? m.metin : m.metin.map((x, i) => <span key={i} className={`${x.kalin ? 'font-bold' : ''} ${x.italik ? 'italic' : ''}`}>{x.metin}</span>))
  return (
    <div className="text-[11px]">
      {bloklar.map((b, i) => b.tur === 'baslik' ? <h2 key={i} className="my-2 text-center text-sm font-bold">{b.metin}</h2>
        : b.tur === 'altbaslik' ? <h3 key={i} className="mt-2 mb-1 font-bold">{b.metin}</h3>
        : b.tur === 'paragraf' ? <p key={i} className={`my-1 ${b.italik ? 'italic' : ''} ${b.kucuk ? 'text-[9px]' : ''}`}>{metin(b)}</p>
        : <div key={i} className="tablo-kap"><table className="my-1 w-full border-collapse">{b.basliklar && <thead><tr>{b.basliklar.map((h) => <th key={h} className={`${td} text-left`}>{h}</th>)}</tr></thead>}
            <tbody>{b.satirlar.map((r, j) => <tr key={j}>{r.map((x, k) => <td key={k} className={`${td} ${b.etiketSutunu && k === 0 ? 'w-1/3 font-semibold' : ''}`}>{x}</td>)}</tr>)}</tbody></table></div>)}
    </div>
  )
}

export function KavsakReportSection({ caseData, settings }: { caseData: CaseData; settings: Settings }) {
  return <RaporBloklari bloklar={kavsakRaporModeli(caseData, settings)} />
}

/** Modül sayfası: sonuçlar ve detay inceleme. */
export function KavsakSayfasi({ manifestAd, aciklama }: { manifestAd: string; aciklama: string }) {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const s = useSettingsStore((st) => st.settings.kavsak)
  const r = useKavsakSonuc()
  const v: KavsakVeri = kavsakVeri(c)
  const hak = (x: KavsakSonuc['ciftler'][number]) => (x.hak ? (x.hak === 'a' ? x.aAd : x.bAd) : s.etiketler.belirlenemedi)
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={manifestAd} subtitle={aciklama} next={{ to: '/dosya/veri#kavsak-veri', label: 'Kavşak girdileri' }} />
      {!r.veriVar && <div className="kart mb-4 p-4 text-sm text-gri">Kavşak verisi yok. <Link className="text-camgobegi hover:underline" to="/dosya/veri#kavsak-veri">Veri Girişi › Gün, Hava ve Yol Elemanları › Kavşak ayrıntısı</Link> bölümünde kolları, <Link className="text-camgobegi hover:underline" to="/dosya/veri#kavsak-arac">Araçlar</Link> sekmesinde araçların kolunu ve hareketini girin.</div>}
      <section className="kart mb-4 flex flex-col gap-4 p-4 md:flex-row" data-testid="kavsak-sonuc">
        <KavsakSvg kollar={v.kollar ?? []} araclar={r.araclar.map((a) => ({ kol: a.kolNo, ad: String(a.index + 1) }))} boyut={240} />
        <div className="min-w-0 flex-1 space-y-3">
          <div><span className="etiket">Kavşak</span><div className="mt-1 flex flex-wrap gap-1">{r.sinif.length ? r.sinif.map((x) => <Badge key={x} tone="lacivert">{x}</Badge>) : <span className="text-sm text-gri">—</span>}</div></div>
          {r.celiskiler.map((x) => <p key={x} className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">⚠ {x}</p>)}
          <div>
            <span className="etiket">Geçiş hakkı (öncelik)</span>
            <div className="tablo-kap"><table className="mt-1 w-full text-sm"><thead className="text-left text-[11px] uppercase tracking-wider text-gri"><tr><th>Taraflar</th><th>İlk geçiş hakkı</th><th>Kural</th><th>Dayanak</th></tr></thead>
              <tbody>{r.ciftler.map((x, i) => (
                <tr key={i} className="border-t border-krem-200 align-top"><td className="py-1 pr-2">{x.aAd} – {x.bAd}</td><td className="pr-2 font-semibold">{hak(x)}</td><td className="pr-2">{x.etiket}</td><td className="text-xs">{x.dayanak || '—'}{x.notlar.map((n) => <div key={n} className="text-[11px] italic text-gri">{n}</div>)}</td></tr>))}
                {!r.ciftler.length && <tr><td colSpan={4} className="py-1 text-xs text-gri">En az iki aracın kolu veya hareketi girilmeli.</td></tr>}</tbody></table></div>
          </div>
        </div>
      </section>
      <section className="kart mb-4 p-4">
        <h3 className="mb-2 font-semibold text-lacivert">Görüş ve durma imkânı <span className="text-xs font-normal text-gri">(Görüş – Fren İzi – Hız modülünün durma mesafesi ve görüşe göre azami hızı)</span></h3>
        <div className="tablo-kap"><table className="w-full text-sm"><thead className="text-left text-[11px] uppercase tracking-wider text-gri"><tr><th>Araç</th><th>Hız</th><th>Görüş (m)</th><th>Durma (m)</th><th>Sonuç</th><th>Azami hız (görüş)</th><th>Görüş üçgeni</th></tr></thead>
          <tbody>{r.araclar.map((a) => (
            <tr key={a.index} className="border-t border-krem-200"><td className="py-1">{a.ad}</td><td>{sayiTR(a.hiz, 1)}{a.hizKaynagi === 'kamera' ? ' (kamera)' : ''}</td><td>{sayiTR(a.gorus?.gorus)}</td><td>{sayiTR(a.gorus?.durma)}</td>
              <td className={a.gorus?.durabilirdi === false ? 'text-red-700' : ''}>{a.gorus?.durabilirdi === null || !a.gorus ? '—' : a.gorus.durabilirdi ? s.etiketler.durabilirdi : s.etiketler.duramazdi}</td><td>{sayiTR(a.gorus?.vMax, 1)}</td>
              <td className="text-xs">{a.ucgen ? `${a.ucgen.yeterli ? s.etiketler.ucgenYeterli : s.etiketler.ucgenYetersiz} (Case ${a.ucgen.durum}: ${sayiTR(a.ucgen.gerekli)} / ${sayiTR(a.ucgen.olculen)} m)` : '—'}</td></tr>))}</tbody></table></div>
      </section>
      {r.sinyal && (
        <section className="kart mb-4 p-4" data-testid="kavsak-sinyal">
          <h3 className="mb-2 font-semibold text-lacivert">Sinyal süreleri (ITE 2020) ve ikilem bölgesi</h3>
          <div className="grid gap-2 text-sm sm:grid-cols-4">
            <div className="rounded bg-krem px-2 py-1">Kurulu sarı: <b>{sayiTR(r.sinyal.yKurulu, 1)} s</b>{r.sinyal.yVarsayilan && <Badge tone="altin" className="ml-1">varsayım</Badge>}</div>
            <div className={`rounded px-2 py-1 ${r.sinyal.sariYeterli ? 'bg-green-50' : 'bg-red-50'}`}>ITE en az sarı: <b>{sayiTR(r.sinyal.yMin)} s</b></div>
            <div className="rounded bg-krem px-2 py-1">Tüm kırmızı (kurulu / gereken): <b>{r.sinyal.rKurulu === null ? '—' : sayiTR(r.sinyal.rKurulu, 1)} / {sayiTR(r.sinyal.rMin)} s</b></div>
            <div className="rounded bg-krem px-2 py-1">Yaklaşım hızı: <b>{sayiTR(r.sinyal.vKmh, 0)} km/sa</b></div>
          </div>
          <div className="tablo-kap"><table className="mt-3 w-full text-sm"><thead className="text-left text-[11px] uppercase tracking-wider text-gri"><tr><th>Araç</th><th>x (m)</th><th>Konforlu durma (m)</th><th>Sarıda ulaşılan (m)</th><th>ITE merceği</th><th>Sürücü merceği (tam fren)</th><th>Giriş</th></tr></thead>
            <tbody>{r.araclar.filter((a) => a.ikilem || a.giris).map((a) => (
              <tr key={a.index} className="border-t border-krem-200"><td className="py-1">{a.ad}</td><td>{sayiTR(a.ikilem?.x, 1)}</td><td>{sayiTR(a.ikilem?.xDur)}</td><td>{sayiTR(a.ikilem?.xGec)}</td>
                <td className={a.ikilem?.sinif === 'ikilem' ? 'font-semibold text-red-700' : ''}>{a.ikilem ? s.etiketler[a.ikilem.sinif] : '—'}{a.ikilem?.tipII ? <span className="block text-[11px] text-gri">Tip II (τ = {sayiTR(a.ikilem.tau)} s)</span> : null}</td>
                <td>{a.ikilemSurucu ? `${sayiTR(a.ikilemSurucu.xDur)} m — ${a.ikilemSurucu.durabilirdi ? 'durabilirdi' : 'duramazdı'}` : '—'}</td>
                <td>{a.giris === 'kirmizi' ? s.etiketler.kirmizidaGiris : a.giris === 'sari' ? s.etiketler.saridaGiris : '—'}</td></tr>))}</tbody></table></div>
          <p className="mt-2 text-[11px] text-gri">İki mercek yan yana gösterilir; hiçbiri esas ilan edilmez. Yasal ölçüt: "emniyetle durulamayacak kadar yaklaşılmış ise normal geçiş yapılır" (Trafik İşaretleri Hakkında Yönetmelik md. 9).</p>
        </section>
      )}
      {r.uyarilar.map((u) => <p key={u} className="mb-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">⚠ {u}</p>)}
      <section className="kart p-4">
        <h3 className="mb-2 font-semibold text-lacivert">Detay inceleme kayıtları</h3>
        <div className="grid gap-3 md:grid-cols-2">{INCELEME_ALANLARI.map((f) => (
          <Field key={f.key} label={<DolduranYazisi>{f.label}</DolduranYazisi>} bilgi={modulAlanAciklamasi('kavsak', f.key)} hint={f.ipucu}><TextArea rows={f.key === 'degerlendirme' ? 4 : 2} value={String(v.inceleme?.[f.key] ?? '')} onChange={(x) => setField(`modules.kavsak.inceleme.${f.key}`, x)} placeholder={f.ipucu} /></Field>))}</div>
        <p className="mt-2 text-[11px] text-gri">Öneriler 2.27 Kavşak yapısı, 2.23.5 Işıklı kontrollü yol ve 2.17 Kör nokta kartlarında ve sürücü normatif kurallarında görünür; bilirkişi onayı olmadan yazılmaz.</p>
      </section>
    </div>
  )
}
