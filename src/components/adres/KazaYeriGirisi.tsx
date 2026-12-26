/**
 * Veri Girişi › 1. Kaza Yer ve Zamanı: yapısal kaza yeri adresi + koordinat + harita (tek blok).
 *  - İl / ilçe (aramalı, yerel liste) → dosya.il / dosya.ilce; mahalle / köy → dosya.mahalle (Excel Grş 1 1.4–1.6 = Giriş!M8–M10)
 *  - Cadde / sokak, no / km / mevki → kazaYeri.caddeSokak / kazaYeri.noKmMevki; 1.7 Adres (kazaYeri.adres) bunlardan
 *    kendiliğinden oluşur, elle düzeltilebilir (elle yazılmış / eski adres korunur)
 *  - Koordinat → kazaYeri.konum (Güneş modülü, rapor, 1. Kazanın Yeri sayfası buradan okur)
 *  - "Konumumu kullan": cihazın şu anki konumu (isteğe bağlı); harita: tıkla / sürükle; il / ilçe seçimi haritayı yerel tablodan ortalar
 *  - Çevrimiçi adres arama (Nominatim) yalnız yönetici izin verdiyse ve yalnız düğmeyle (Ayarlar › Genel)
 */
import { alanEtiketi } from '@/content/alanEtiketleri'
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ILLER, getIlceler, getMahalleler } from '@/data/reference'
import { INPUT_FIELDS } from '@/content'
import { Field, TextInput } from '@/ui/primitives'
import { AramaliSecim } from '@/ui/AramaliSecim'
import { adresAyarBirlestir, adresBirlestir, adresElleMi, adresGuncelle, aramaSorgusu, dereceCoz, derece6, koordinatCiftiCoz, koordinatDenetle, mahalleEslestir, nominatimAdresCoz, type AdresOnerisi } from '@/engine/adres'
import { haritaBaglantisi, konumMetni, konumOku } from '@/engine/konum'
import { ilceMerkezi } from '@/engine/ilceKoordinat'
import { parseNumberTR } from '@/engine/excel-compat'
import { cihazKonumuAl } from '@/lib/cihazKonumu'
import { computeGunes } from '@/modules/gunes-etkenligi/compute'
import type { HaritaMerkezi } from '@/components/harita/KonumHaritasi'

const KonumHaritasi = lazy(() => import('@/components/harita/KonumHaritasi'))
const LABEL: Record<string, string> = Object.fromEntries((INPUT_FIELDS.grs1 as { path: string; label: string }[]).map((f) => [f.path, alanEtiketi(f.path, f.label)]))
const GUNES = 'gunes-etkenligi'

type Kutu = (path: string, node: ReactNode) => ReactNode

export function KazaYeriGirisi({ kutu }: { kutu: Kutu }) {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const setFields = useCaseStore((s) => s.setFields)
  const settings = useSettingsStore((s) => s.settings)
  const cevrimici = adresAyarBirlestir(settings.adres).cevrimiciArama
  const gunesAcik = settings.enabledModules.includes(GUNES)

  const il = c.dosya.il ? String(c.dosya.il) : ''
  const ilce = c.dosya.ilce ? String(c.dosya.ilce) : ''
  const mahalle = String(c.dosya.mahalle ?? '')
  const eskiMahalle = String(c.kazaYeri.mahalle ?? '').trim()
  const parcalar = { caddeSokak: c.kazaYeri.caddeSokak, noKmMevki: c.kazaYeri.noKmMevki }
  const konum = konumOku(c.kazaYeri.konum) ?? undefined

  const [mahalleler, setMahalleler] = useState<string[]>([])
  useEffect(() => { let iptal = false; void getMahalleler(il, ilce).then((m) => { if (!iptal) setMahalleler(m) }); return () => { iptal = true } }, [il, ilce])

  const [harita, setHarita] = useState(false)
  const [merkez, setMerkez] = useState<HaritaMerkezi | null>(null)
  const [durum, setDurum] = useState<{ metin: string; tur?: 'hata' | 'uyari' } | null>(null)
  const [mesgul, setMesgul] = useState<'gps' | 'ters' | 'ara' | null>(null)
  const [oneri, setOneri] = useState<AdresOnerisi | null>(null)
  const [sonuclar, setSonuclar] = useState<{ lat: number; lon: number; ad: string }[] | null>(null)
  const ortala = (lat: number, lon: number, zoom: number) => setMerkez((m) => ({ lat, lon, zoom, n: (m?.n ?? 0) + 1 }))

  // İl / ilçe seçilince harita yerel tablodan ortalanır (dış istek yok)
  const ilceyeOrtala = async (yeniIl: string, yeniIlce?: string) => {
    const m = await ilceMerkezi(yeniIl, yeniIlce).catch(() => null)
    if (m) ortala(m.lat, m.lon, m.duzey === 'ilce' ? 13 : 9)
    return m
  }
  const ilSec = (v: string) => { if (v === il) return; setField('dosya.il', v); if (v) void ilceyeOrtala(v) }
  const ilceSec = (v: string) => { if (v === ilce) return; setField('dosya.ilce', v); if (il) void ilceyeOrtala(il, v || undefined) }

  const parcaYaz = (k: 'caddeSokak' | 'noKmMevki', v: string) => {
    const yeni = { ...parcalar, [k]: v }
    const a = adresGuncelle(c.kazaYeri.adres, parcalar, yeni)
    setFields({ [`kazaYeri.${k}`]: v, ...(a !== undefined ? { 'kazaYeri.adres': a } : {}) })
  }
  const elle = adresElleMi(c.kazaYeri.adres, parcalar)

  const konumYaz = (lat: number, lon: number) => { setField('kazaYeri.konum', { lat, lon }); setSonuclar(null) }

  const cihazKonumu = async () => {
    if (konum && !window.confirm('Kayıtlı kaza yeri koordinatı, bu cihazın şu anki konumuyla değiştirilsin mi?')) return
    setMesgul('gps'); setDurum({ metin: 'Cihaz konumu alınıyor…' })
    try {
      const k = await cihazKonumuAl()
      konumYaz(k.lat, k.lon); setHarita(true); ortala(k.lat, k.lon, 17)
      setDurum({ metin: `Cihazın şu anki konumu alındı (yaklaşık ±${k.dogruluk} m). Kaza yeri değilse haritada düzeltin.`, tur: k.dogruluk > 100 ? 'uyari' : undefined })
    } catch (e) { setDurum({ metin: (e as Error).message, tur: 'hata' }) } finally { setMesgul(null) }
  }

  const merkezeGit = async () => {
    if (!il) { setDurum({ metin: 'Önce il (ve ilçe) seçin.', tur: 'uyari' }); return }
    setHarita(true)
    const m = await ilceyeOrtala(il, ilce || undefined)
    setDurum(m ? { metin: `${m.duzey === 'ilce' ? `${ilce} / ` : ''}${il} merkezi (yerel tablo, yaklaşık). Kaza noktasını haritaya tıklayarak işaretleyin.` } : { metin: 'İl / ilçe merkezi bulunamadı; haritadan seçin.', tur: 'uyari' })
  }

  // ---- Çevrimiçi (yalnız izinliyse, yalnız düğmeyle) ----
  const tersAramaYap = async () => {
    if (!konum) return
    setMesgul('ters'); setOneri(null); setDurum({ metin: 'Adres aranıyor (OpenStreetMap Nominatim)…' })
    try {
      const { tersArama } = await import('@/lib/nominatim')
      const r = await tersArama(konum.lat, konum.lon)
      if (r.error || !r.address) { setDurum({ metin: 'Bu koordinat için adres bulunamadı.', tur: 'uyari' }); return }
      const o = nominatimAdresCoz(r.address, ILLER, getIlceler)
      if (o.mahalle && o.il && o.ilce) o.mahalle = mahalleEslestir(await getMahalleler(o.il, o.ilce), o.mahalle) ?? o.mahalle
      setOneri(o); setDurum({ metin: `Bulunan: ${r.display_name}` })
    } catch (e) { setDurum({ metin: `Adres servisine ulaşılamadı: ${(e as Error).message}`, tur: 'hata' }) } finally { setMesgul(null) }
  }
  const oneriUygula = () => {
    if (!oneri) return
    const yeniParca = { caddeSokak: oneri.caddeSokak ?? parcalar.caddeSokak, noKmMevki: oneri.noKmMevki ?? parcalar.noKmMevki }
    const a = adresGuncelle(c.kazaYeri.adres, parcalar, yeniParca)
    const ilDegisti = !!oneri.il && oneri.il !== il
    const ilceDegisti = ilDegisti || (!!oneri.ilce && oneri.ilce !== ilce)
    setFields({
      ...(oneri.il ? { 'dosya.il': oneri.il } : {}),
      ...(oneri.ilce ? { 'dosya.ilce': oneri.ilce } : ilDegisti ? { 'dosya.ilce': '' } : {}),
      ...(oneri.mahalle ? { 'dosya.mahalle': oneri.mahalle } : ilceDegisti ? { 'dosya.mahalle': '' } : {}),
      ...(oneri.caddeSokak ? { 'kazaYeri.caddeSokak': oneri.caddeSokak } : {}),
      ...(oneri.noKmMevki ? { 'kazaYeri.noKmMevki': oneri.noKmMevki } : {}),
      ...(a !== undefined ? { 'kazaYeri.adres': a } : {}),
    })
    setOneri(null); setDurum({ metin: elle ? 'Adres parçaları yazıldı. Adres elle düzeltilmiş olduğu için değiştirilmedi.' : 'Adres parçaları yazıldı; lütfen denetleyin.' })
  }
  const sorgu = aramaSorgusu({ ...parcalar, mahalle: mahalle || eskiMahalle, ilce, il, serbest: parcalar.caddeSokak || parcalar.noKmMevki ? '' : c.kazaYeri.adres })
  const ileriAramaYap = async () => {
    if (!sorgu) return
    setMesgul('ara'); setSonuclar(null); setDurum({ metin: 'Adres haritada aranıyor (OpenStreetMap Nominatim)…' })
    try {
      const { adresAra } = await import('@/lib/nominatim')
      const r = await adresAra(sorgu)
      const s = r.map((x) => ({ lat: +(+x.lat).toFixed(6), lon: +(+x.lon).toFixed(6), ad: x.display_name })).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon))
      setSonuclar(s); setDurum(s.length ? { metin: `${s.length} sonuç — kaza yerine en uygun olanı seçin, sonra haritada düzeltin.` } : { metin: 'Sonuç bulunamadı; il / ilçe merkezine gidip haritadan işaretleyin.', tur: 'uyari' })
    } catch (e) { setDurum({ metin: `Adres servisine ulaşılamadı: ${(e as Error).message}`, tur: 'hata' }) } finally { setMesgul(null) }
  }

  // Güneş modülü açıksa haritada araç yön okları ve güneş azimutu
  const gunes = useMemo(() => (gunesAcik && harita ? computeGunes(c, settings) : null), [gunesAcik, harita, c, settings])

  return (
    <div id="kaza-yeri-adres" className="rounded-lg border border-krem-200 bg-kagit/40 p-3 sm:col-span-2 lg:col-span-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="etiket">Kaza yeri adresi ve konumu</span>
        <span className="text-[11px] text-gri">İl / ilçe / mahalle Giriş sayfasıyla ortaktır.</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {kutu('dosya.il', <Field label={LABEL['dosya.il'] ?? 'İl'} ><AramaliSecim options={ILLER} value={il} onChange={ilSec} placeholder="İl yazın / seçin" aria-label="İl" /></Field>)}
        {kutu('dosya.ilce', <Field label={LABEL['dosya.ilce'] ?? 'İlçe'} ><AramaliSecim options={getIlceler(il)} value={ilce} onChange={ilceSec} disabled={!il} placeholder={il ? 'İlçe yazın / seçin' : 'Önce il'} aria-label="İlçe" /></Field>)}
        {kutu('kazaYeri.mahalle', <Field label={LABEL['kazaYeri.mahalle'] ?? 'Mahalle / köy'} 
          hint={!mahalle && eskiMahalle ? <>Eski kayıt (1.6): <b>{eskiMahalle}</b> <button type="button" className="text-camgobegi hover:underline" onClick={() => setField('dosya.mahalle', eskiMahalle)}>Bunu kullan</button></> : mahalleler.length ? `${mahalleler.length} mahalle / köy; listede yoksa elle yazın` : undefined}>
          <AramaliSecim serbest options={mahalleler} value={mahalle} onChange={(v) => setField('dosya.mahalle', v)} placeholder={eskiMahalle || 'Mahalle / köy'} aria-label="Mahalle / köy" />
        </Field>)}
        {kutu('kazaYeri.caddeSokak', <Field label="Cadde / sokak / yol" source="kazaYeri.caddeSokak"><TextInput value={String(parcalar.caddeSokak ?? '')} onChange={(v) => parcaYaz('caddeSokak', v)} placeholder="Atatürk Bulvarı · Ankara–Konya yolu" aria-label="Cadde / sokak" autoComplete="off" /></Field>)}
        {kutu('kazaYeri.noKmMevki', <Field label="No / km / mevki" source="kazaYeri.noKmMevki" hint="Sayı yazılırsa “No:” eklenir."><TextInput value={String(parcalar.noKmMevki ?? '')} onChange={(v) => parcaYaz('noKmMevki', v)} placeholder="120 · km 12+300 · Kırkpınar mevkii" aria-label="No / km / mevki" autoComplete="off" /></Field>)}
        {kutu('kazaYeri.adres', <Field label={LABEL['kazaYeri.adres'] ?? 'Adres'} 
          hint={elle ? <>Elle düzeltildi; parçalar değişince korunur. <button type="button" className="text-camgobegi hover:underline" onClick={() => setField('kazaYeri.adres', adresBirlestir(parcalar))}>Parçalardan yeniden oluştur</button></> : 'Cadde / sokak ve no / km / mevkiden oluşur; elle düzeltilebilir.'}>
          <TextInput value={String(c.kazaYeri.adres ?? '')} onChange={(v) => setField('kazaYeri.adres', v)} aria-label="Adres" />
        </Field>)}
        {kutu('kazaYeri.konum', <KoordinatAlani konum={konum} onKonum={(k) => { if (k) { konumYaz(k.lat, k.lon); if (harita) ortala(k.lat, k.lon, 16) } else setField('kazaYeri.konum', null) }} />)}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 max-sm:[&>button]:min-w-[45%] max-sm:[&>button]:flex-1 max-sm:[&>button]:justify-center">
        <button type="button" className="btn-outline" disabled={mesgul === 'gps'} onClick={() => void cihazKonumu()} title="Tarayıcı konum izni ister; konum yalnız bu dosyaya yazılır, hiçbir sunucuya gönderilmez">
          {mesgul === 'gps' ? 'Konum alınıyor…' : '⌖ Konumumu kullan'}
        </button>
        <button type="button" className="btn-outline" onClick={() => void merkezeGit()} title="Yerel il / ilçe merkez tablosu (Wikidata); dış istek yok">İl / ilçe merkezine git</button>
        <button type="button" className="btn-ghost" aria-expanded={harita} onClick={() => setHarita((v) => !v)}>{harita ? 'Haritayı gizle' : 'Haritada işaretle'}</button>
      </div>
      <p className="mt-1 text-[11px] text-gri">“Konumumu kullan”: <b>cihazın şu anki konumu alınır</b> — yalnız kaza yerindeyseniz (keşif) kullanın; değilseniz haritada tıklayarak işaretleyin.</p>

      {cevrimici ? (
        <div className="mt-2 rounded-md border border-dashed border-altin/60 bg-altin-100/40 p-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline !py-1 text-xs" disabled={!konum || mesgul === 'ters'} onClick={() => void tersAramaYap()}>{mesgul === 'ters' ? 'Aranıyor…' : 'Koordinattan adresi doldur'}</button>
            <button type="button" className="btn-outline !py-1 text-xs" disabled={!sorgu || mesgul === 'ara'} onClick={() => void ileriAramaYap()}>{mesgul === 'ara' ? 'Aranıyor…' : 'Adresi haritada bul'}</button>
          </div>
          <p className="mt-1 text-[11px] text-bronz">Çevrimiçi arama: “Koordinattan adresi doldur” ile <b>koordinat</b>, “Adresi haritada bul” ile <b>adres metni</b> ({sorgu || '—'}) OpenStreetMap Nominatim hizmetine gönderilir. Yalnız düğmeye basınca.</p>
          {oneri && (
            <div className="mt-2 rounded-md bg-white p-2 text-xs" role="region" aria-label="Adres önerisi">
              <div className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[auto_1fr]">
                {([['İl', oneri.il], ['İlçe', oneri.ilce], ['Mahalle / köy', oneri.mahalle], ['Cadde / sokak', oneri.caddeSokak], ['No', oneri.noKmMevki]] as const).map(([k, v]) => <div key={k} className="contents"><span className="text-gri">{k}</span><span>{v || '—'}</span></div>)}
              </div>
              <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn-primary !py-1 text-xs" onClick={oneriUygula}>Adres alanlarına yaz</button><button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setOneri(null)}>Vazgeç</button></div>
            </div>
          )}
          {sonuclar && sonuclar.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs" aria-label="Adres arama sonuçları">
              {sonuclar.map((s, i) => <li key={i}><button type="button" className="w-full rounded-md bg-white px-2 py-1 text-left hover:bg-camgobegi-100" onClick={() => { konumYaz(s.lat, s.lon); setHarita(true); ortala(s.lat, s.lon, 17); setDurum({ metin: 'Arama sonucu işaretlendi (yaklaşık) — kaza noktasını haritada sürükleyerek düzeltin.' }) }}>{s.ad} <span className="font-mono text-gri">({derece6(s.lat)}, {derece6(s.lon)})</span></button></li>)}
            </ul>
          )}
        </div>
      ) : <p className="mt-1 text-[11px] text-gri">Çevrimiçi adres arama (koordinattan adres / adresten koordinat) yönetici ayarlarında kapalı.</p>}

      {durum && <p role="status" className={`mt-2 text-xs ${durum.tur === 'hata' ? 'text-red-700' : durum.tur === 'uyari' ? 'text-amber-800' : 'text-lacivert'}`}>{durum.metin}</p>}

      {harita && (
        <div className="mt-3">
          <Suspense fallback={<div className="h-[45vh] max-h-[420px] min-h-64 rounded-lg bg-krem sm:h-80 sm:max-h-none" />}>
            <KonumHaritasi konum={konum} onKonum={(lat, lon) => konumYaz(lat, lon)} merkez={merkez} il={il || undefined} ilce={ilce || undefined}
              yonler={gunes ? c.araclar.map((a) => parseNumberTR(a.seyirYonu)) : undefined} aracAdlari={c.araclar.map((a) => (a.cinsi ? String(a.cinsi) : undefined))} onYon={gunes ? (i, h) => setField(`araclar[${i}].seyirYonu`, h) : undefined} gunesAzimut={gunes?.sun?.azimuth} />
          </Suspense>
          <p className="mt-1 text-[11px] text-gri">Haritaya tıklayınca kaza yeri işaretlenir; kırmızı işaretçi sürüklenerek düzeltilir.{gunes ? ' Numaralı okların ucu aracın gittiği yönü gösterir; oku sürükleyince o aracın seyir yönü değişir (Güneş Etkenliği).' : ''} Harita altlığı © OpenStreetMap katkıcıları.</p>
        </div>
      )}
    </div>
  )
}

/** Enlem / boylam: yazarken taslak tutulur (",", "." kabul), geçerli çift kaydedilir; "40.0186, 32.3404" yapıştırılabilir. */
function KoordinatAlani({ konum, onKonum }: { konum?: { lat: number; lon: number }; onKonum: (k: { lat: number; lon: number } | null) => void }) {
  const [lat, setLat] = useState(derece6(konum?.lat))
  const [lon, setLon] = useState(derece6(konum?.lon))
  // Dışarıdan (harita, cihaz, arama) gelen değişiklikte taslağı güncelle; yazılan değer aynıysa dokunma
  useEffect(() => { if (dereceCoz(lat) !== konum?.lat) setLat(derece6(konum?.lat)) }, [konum?.lat]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (dereceCoz(lon) !== konum?.lon) setLon(derece6(konum?.lon)) }, [konum?.lon]) // eslint-disable-line react-hooks/exhaustive-deps
  const la = dereceCoz(lat), lo = dereceCoz(lon)
  const bicim = (lat.trim() && la === undefined) || (lon.trim() && lo === undefined)
  const d = koordinatDenetle(la, lo)
  const yaz = (a: string, b: string) => {
    const cift = koordinatCiftiCoz(a) ?? koordinatCiftiCoz(b)
    if (cift) { setLat(derece6(cift.lat)); setLon(derece6(cift.lon)); onKonum(cift); return }
    setLat(a); setLon(b)
    const x = dereceCoz(a), y = dereceCoz(b)
    if (!a.trim() && !b.trim()) onKonum(null)
    else if (x !== undefined && y !== undefined && !koordinatDenetle(x, y).hata) onKonum({ lat: x, lon: y })
  }
  return (
    <Field label="Konum (enlem / boylam)" source="kazaYeri.konum"
      hint={bicim ? <span className="text-red-700">Ondalık derece yazın (ör. 40,018600). Derece-dakika-saniye kabul edilmez.</span>
        : d.hata ? <span className="text-red-700">{d.hata}</span>
        : d.uyari ? <span className="text-amber-800">{d.uyari}</span>
        : (la !== undefined) !== (lo !== undefined) ? 'Enlem ve boylamın ikisi de gerekli.'
        : konum ? <>{konumMetni(konum)} · <a className="text-camgobegi hover:underline" href={haritaBaglantisi(konum)} target="_blank" rel="noreferrer">Haritada aç</a></> : 'Ondalık derece; “40,0186, 32,3404” biçiminde yapıştırılabilir. Güneş modülü ve raporda kullanılır.'}>
      <div className="grid grid-cols-2 gap-2">
        <TextInput inputMode="decimal" value={lat} onChange={(v) => yaz(v, lon)} placeholder="Enlem" aria-label="Enlem" aria-invalid={!!(bicim || d.hata) || undefined} autoComplete="off" />
        <TextInput inputMode="decimal" value={lon} onChange={(v) => yaz(lat, v)} placeholder="Boylam" aria-label="Boylam" aria-invalid={!!(bicim || d.hata) || undefined} autoComplete="off" />
      </div>
    </Field>
  )
}
