/**
 * Güneş Etkenliği verileri Veri Girişi'nde:
 *  - 1. Kaza Yer ve Zamanı: güneş özeti; konum (kazaYeri.konum) ortak adres / harita bloğunda girilir
 *  - Araçlar: seyir yönü (°) ve hız (km/sa) → araclar[i].seyirYonu / araclar[i].hiz
 * Araç sayısı, tarih ve saat zaten Veri Girişi'nden gelir. Modül sayfası aynı alanları okur (tek kaynak).
 */
import { modulAlanAciklamasi } from '@/content/modulAlanAciklamalari'
import { AranmaKutusu } from '@/components/AranmaDurumu'
import { useMemo } from 'react'
import { okunamayanHiz } from '@/engine/aracOlcu'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, Field, TextInput } from '@/ui/primitives'
import { parseNumberTR, formatNumberTR } from '@/engine/excel-compat'
import { konumMetni } from '@/engine/konum'
import { computeGunes, gunesHizi } from './compute'

const MODUL = 'gunes-etkenligi'

/**
 * Veri Girişi › 1. Kaza Yer ve Zamanı: Güneş Etkenliği özeti (modül açıksa). Konum, adres bloğundaki koordinat /
 * harita alanından girilir (components/adres/KazaYeriGirisi; araç yön okları da o haritada sürüklenir).
 */
export function GunesKonumGirisi() {
  const acik = useSettingsStore((s) => s.settings.enabledModules.includes(MODUL))
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const res = useMemo(() => (acik ? computeGunes(c, settings) : null), [acik, c, settings])
  if (!acik) return null
  const konum = c.kazaYeri.konum ?? undefined
  return (
    <section id="gunes-konum" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-lacivert">Güneş Etkenliği — kaza yeri {konumMetni(konum) ? <span className="ml-2 font-mono text-xs font-normal text-gri">{konumMetni(konum)}</span> : <span className="ml-2 text-xs font-normal text-amber-800">konum yok</span>}</h3>
        <Link to="/modul/gunes/hesap" className="btn-outline !py-1 text-xs">Güneş hesabı →</Link>
      </div>
      <p className="text-[11px] text-gri">Konum yukarıdaki “Kaza yeri adresi ve konumu” bölümünden (enlem / boylam, harita, cihaz konumu) girilir; haritada araçların seyir yönü okları da sürüklenebilir.</p>
      <p className="mt-2 text-xs">{res?.ok
        ? <>Güneş: elevasyon <b>{formatNumberTR(res.sun!.elevation, 1)}°</b>, azimut <b>{formatNumberTR(res.sun!.azimuth, 1)}°</b> · {res.araclar.filter((a) => a.g).length} / {c.araclar.length} araçta seyir yönü var{res.araclar.some((a) => !a.g) ? ' (eksik yönleri Araçlar sekmesinde girin)' : ''}.</>
        : <span className="text-amber-800">Güneş hesabı için: {res?.reason}</span>}</p>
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
  const hiz = gunesHizi(c, idx, settings)
  return (
    <section id="gunes-arac" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <h3 className="mb-3 font-semibold text-lacivert">{idx + 1}. araç — seyir bilgisi <Badge tone="cam" className="ml-1">Güneş Etkenliği</Badge></h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <AranmaKutusu id="alan-araclar[].seyirYonu" path={`araclar[${idx}].seyirYonu`}><Field label="Seyir yönü (°)" bilgi={modulAlanAciklamasi('gunes', 'seyirYonu')} source="araclar[].seyirYonu" hint="0 = Kuzey, 90 = Doğu, 180 = Güney, 270 = Batı (haritada okla da seçilir)">
          <TextInput inputMode="decimal" value={(a.seyirYonu as number | string | undefined) ?? ''} onChange={(v) => setField(`araclar[${idx}].seyirYonu`, v || undefined)} aria-label="Seyir yönü" /></Field></AranmaKutusu>
        <div className="rounded-lg bg-krem p-2 text-xs">{g
          ? <>θ <b>{formatNumberTR(g.theta, 1)}°</b> · {g.sinif} · K = {g.K}</>
          : <span className="text-gri">{res?.ok ? 'Seyir yönü girilince güneş etkisi hesaplanır.' : `Güneş hesabı için: ${res?.reason ?? ''}`}</span>}
          {/* Hız tek alandır (bu sekmedeki “Aracın hızı”); güneş hesabı oradan okur (19.12.2026, aynı başlıklar birleşti) */}
          <span className="mt-1 block text-gri" data-testid="gunes-hiz">Reaksiyon mesafesi için hız: <a href="#alan-araclar[].hiz" className="text-camgobegi hover:underline">{hiz.kaynak === 'arac' ? `${formatNumberTR(hiz.hiz, 1)} km/sa` : `${okunamayanHiz(a) ? `“${okunamayanHiz(a)}” okunamadı` : 'girilmemiş'} (${hiz.kaynak === 'kamera' ? `kamera hızı ${formatNumberTR(hiz.hiz, 1)}` : '50'} km/sa alınır)`}</a></span></div>
      </div>
    </section>
  )
}
