/**
 * Güneş Etkenliği verileri Veri Girişi'nde:
 *  - 1. Kaza Yer ve Zamanı: kaza yeri konumu (enlem / boylam, harita) → kazaYeri.konum
 *  - Araçlar: seyir yönü (°) ve hız (km/sa) → araclar[i].seyirYonu / araclar[i].hiz
 * Araç sayısı, tarih ve saat zaten Veri Girişi'nden gelir. Modül sayfası aynı alanları okur (tek kaynak).
 */
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, Field, TextInput } from '@/ui/primitives'
import { parseNumberTR, formatNumberTR } from '@/engine/excel-compat'
import { konumMetni } from '@/engine/konum'
import { ilceMerkezi as ilceMerkeziYerel } from '@/engine/ilceKoordinat'
import { computeGunes } from './compute'

const KonumSecici = lazy(() => import('./KonumSecici').then((m) => ({ default: m.KonumSecici })))
const MODUL = 'gunes-etkenligi'

/** Veri Girişi › 1. Kaza Yer ve Zamanı: konum haritası (enlem / boylam adresin yanında girilir; Güneş modülü açıksa özet) */
export function GunesKonumGirisi() {
  const acik = useSettingsStore((s) => s.settings.enabledModules.includes(MODUL))
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const settings = useSettingsStore((s) => s.settings)
  const [durum, setDurum] = useState<string | null>(null)
  const [harita, setHarita] = useState(false)
  const konum = c.kazaYeri.konum ?? undefined
  const res = useMemo(() => (acik ? computeGunes(c, settings) : null), [acik, c, settings])
  const set = (lat: number | undefined, lon: number | undefined) => setField('kazaYeri.konum', lat === undefined && lon === undefined ? null : { lat: lat ?? 0, lon: lon ?? 0 })
  // Önce yerel tablo (data/reference/ilce-koordinat.json, Wikidata; dış istek yok). Bulunamazsa OpenStreetMap
  // Nominatim'e yalnız il ve ilçe adı gönderilir (adres / kişisel veri gönderilmez); sonuç yaklaşıktır, kaza noktası haritadan seçilmelidir
  const ilceMerkezi = async () => {
    if (!c.dosya.il) { setDurum('Önce il / ilçe seçin.'); return }
    setDurum('Aranıyor…')
    const yerel = await ilceMerkeziYerel(String(c.dosya.il), c.dosya.ilce ? String(c.dosya.ilce) : undefined).catch(() => null)
    const yerelYaz = (m: NonNullable<typeof yerel>) => {
      set(m.lat, m.lon); setHarita(true)
      setDurum(`${m.duzey === 'ilce' ? `${c.dosya.ilce} / ` : ''}${c.dosya.il} (${m.duzey === 'ilce' ? 'ilçe' : 'il'} merkezi, yerel tablo) — yaklaşık; kaza noktasını haritada tıklayarak düzeltin.`)
    }
    // İlçe tabloda yoksa (ör. eski / serbest yazılmış ad) çevrimiçi aramayı dene; o da olmazsa il merkezi
    if (yerel && (yerel.duzey === 'ilce' || !c.dosya.ilce)) { yerelYaz(yerel); return }
    try {
      const q = new URLSearchParams({ format: 'json', limit: '1', country: 'Türkiye', state: String(c.dosya.il), ...(c.dosya.ilce ? { county: String(c.dosya.ilce) } : {}) })
      const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'accept-language': 'tr' } })
      const j = (await r.json()) as { lat: string; lon: string; display_name: string }[]
      if (!j[0]) { if (yerel) yerelYaz(yerel); else setDurum('İl / ilçe bulunamadı; haritadan seçin.'); return }
      set(+(+j[0].lat).toFixed(6), +(+j[0].lon).toFixed(6)); setHarita(true)
      setDurum(`${c.dosya.ilce ? `${c.dosya.ilce} / ` : ''}${c.dosya.il} merkezi (yaklaşık) — kaza noktasını haritada tıklayarak düzeltin.`)
    } catch { if (yerel) yerelYaz(yerel); else setDurum('Konum servisine ulaşılamadı; enlem / boylamı elle girin ya da haritadan seçin.') }
  }
  return (
    <section id="gunes-konum" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-lacivert">Kaza yeri konumu — harita {konumMetni(konum) && <span className="ml-2 font-mono text-xs font-normal text-gri">{konumMetni(konum)}</span>}</h3>
        {acik && <Link to="/modul/gunes/hesap" className="btn-outline !py-1 text-xs">Güneş hesabı →</Link>}
      </div>
      <p className="mb-2 text-[11px] text-gri">Enlem / boylam 1.7 Adres'in yanında yazılır; burada haritadan seçilebilir. Konum Güneş modülüne, 1. Kazanın Yeri sayfasına ve rapora aktarılır.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-outline" onClick={() => void ilceMerkezi()} title="Yerel il / ilçe merkez tablosundan (Wikidata); bulunamazsa yalnız il ve ilçe adı OpenStreetMap'e gönderilir">İl / ilçe merkezine git</button>
        <button type="button" className="btn-ghost" onClick={() => setHarita((v) => !v)}>{harita ? 'Haritayı gizle' : 'Haritadan seç'}</button>
      </div>
      {durum && <p className="mt-1 text-[11px] text-gri">{durum}</p>}
      {harita && <div className="mt-3"><Suspense fallback={<div className="h-80 rounded-lg bg-krem" />}>
        <KonumSecici konum={konum && konum.lat !== undefined ? (konum as { lat: number; lon: number }) : undefined} headings={c.araclar.map((a) => parseNumberTR(a.seyirYonu))} sunAzimuth={res?.sun?.azimuth}
          il={c.dosya.il ? String(c.dosya.il) : undefined} ilce={c.dosya.ilce ? String(c.dosya.ilce) : undefined} onKonum={(lat, lon) => set(lat, lon)} onHeading={(i, h) => setField(`araclar[${i}].seyirYonu`, h)} />
      </Suspense><p className="mt-1 text-[11px] text-gri">Haritaya tıklayınca kaza yeri, okları sürükleyince araçların seyir yönü değişir.</p></div>}
      {acik && <p className="mt-2 text-xs">{res?.ok
        ? <>Güneş: elevasyon <b>{formatNumberTR(res.sun!.elevation, 1)}°</b>, azimut <b>{formatNumberTR(res.sun!.azimuth, 1)}°</b> · {res.araclar.filter((a) => a.g).length} / {c.araclar.length} araçta seyir yönü var{res.araclar.some((a) => !a.g) ? ' (eksik yönleri Araçlar sekmesinde girin)' : ''}.</>
        : <span className="text-amber-800">Güneş hesabı için: {res?.reason}</span>}</p>}
    </section>
  )
}

/** Veri Girişi › Araçlar: seçili aracın seyir yönü ve hızı */
export function GunesAracGirisi({ idx }: { idx: number }) {
  const acik = useSettingsStore((s) => s.settings.enabledModules.includes(MODUL))
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const settings = useSettingsStore((s) => s.settings)
  const res = useMemo(() => (acik ? computeGunes(c, settings) : null), [acik, c, settings])
  if (!acik) return null
  const a = c.araclar[idx] ?? {}
  const g = res?.araclar.find((x) => x.index === idx)?.g
  return (
    <section id="gunes-arac" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <h3 className="mb-3 font-semibold text-lacivert">{idx + 1}. araç — seyir bilgisi <Badge tone="cam" className="ml-1">Güneş Etkenliği</Badge></h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <div id="alan-araclar[].seyirYonu"><Field label="Seyir yönü (°)" source="araclar[].seyirYonu" hint="0 = Kuzey, 90 = Doğu, 180 = Güney, 270 = Batı (haritada okla da seçilir)">
          <TextInput inputMode="decimal" value={(a.seyirYonu as number | string | undefined) ?? ''} onChange={(v) => setField(`araclar[${idx}].seyirYonu`, v === '' ? undefined : parseNumberTR(v) ?? v)} aria-label="Seyir yönü" /></Field></div>
        <div id="alan-araclar[].hiz"><Field label="Aracın hızı (km/sa)" source="araclar[].hiz" hint="Reaksiyon mesafesi hesabında; boşsa 50 km/sa">
          <TextInput inputMode="decimal" value={(a.hiz as number | string | undefined) ?? ''} onChange={(v) => setField(`araclar[${idx}].hiz`, v === '' ? undefined : parseNumberTR(v) ?? v)} aria-label="Aracın hızı" /></Field></div>
        <div className="rounded-lg bg-krem p-2 text-xs">{g
          ? <>θ <b>{formatNumberTR(g.theta, 1)}°</b> · {g.sinif} · K = {g.K}</>
          : <span className="text-gri">{res?.ok ? 'Seyir yönü girilince güneş etkisi hesaplanır.' : `Güneş hesabı için: ${res?.reason ?? ''}`}</span>}</div>
      </div>
    </section>
  )
}
