/**
 * Ortak konum haritası (Leaflet + OpenStreetMap altlığı). Her zaman React.lazy ile yüklenir; Leaflet ana pakete girmez.
 *  - tıklama: kaza yerini işaretler; işaretçi sürüklenerek düzeltilir (koordinat 6 ondalık)
 *  - `merkez`: il / ilçe seçimi, cihaz konumu, arama sonucu gibi dış olaylarla haritayı ortalar (`n` her istekte artar)
 *  - konum boşken başlangıç merkezi il / ilçe merkezi (yerel tablo, dış istek yok)
 *  - isteğe bağlı yön okları (araç seyir yönleri, sürüklenebilir) ve güneş azimutu — Güneş Etkenliği modülü
 * Not: altlık karoları tile.openstreetmap.org'dan yüklenir (görüntülenen bölge OSM'ye görünür; adres / kişisel veri gitmez).
 */
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ilceMerkezi } from '@/engine/ilceKoordinat'

export interface HaritaMerkezi { lat: number; lon: number; zoom: number; n: number }
export interface KonumHaritasiProps {
  konum?: { lat: number; lon: number }
  onKonum: (lat: number, lon: number) => void
  merkez?: HaritaMerkezi | null
  il?: string
  ilce?: string
  yonler?: (number | undefined)[]
  onYon?: (i: number, derece: number) => void
  gunesAzimut?: number
  className?: string
}

const PIN = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="40" viewBox="0 0 28 40" aria-hidden="true"><path d="M14 1C7 1 1.5 6.4 1.5 13.3 1.5 22.6 14 39 14 39s12.5-16.4 12.5-25.7C26.5 6.4 21 1 14 1z" fill="#C0392B" stroke="#0E2A47" stroke-width="2"/><circle cx="14" cy="13.5" r="5" fill="#fff"/></svg>'
const r6 = (x: number) => +x.toFixed(6)

export function KonumHaritasi({ konum, onKonum, merkez, il, ilce, yonler, onYon, gunesAzimut, className }: KonumHaritasiProps) {
  const ref = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  // Leaflet olay dinleyicileri bir kez bağlanır; güncel geri çağrılar ref'ten okunur
  const cb = useRef({ onKonum, onYon })
  cb.current = { onKonum, onYon }

  useEffect(() => {
    if (!ref.current || map.current) return
    const m = L.map(ref.current, { center: [konum?.lat ?? 39.0, konum?.lon ?? 35.0], zoom: konum ? 16 : 6 })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => cb.current.onKonum(r6(e.latlng.lat), r6(e.latlng.lng)))
    map.current = m
    // Kap boyutu sonradan değişirse (sekme / akordeon / döndürme) karoları yeniden hesapla
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => m.invalidateSize()) : null
    ro?.observe(ref.current)
    return () => { ro?.disconnect(); m.remove(); map.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Konum yokken başlangıç merkezi: il / ilçe merkezi (yerel tablo, dış servis yok)
  const bos = !konum
  useEffect(() => {
    if (!bos || !il) return
    let iptal = false
    void ilceMerkezi(il, ilce).then((m) => { if (!iptal && m && map.current) map.current.setView([m.lat, m.lon], m.duzey === 'ilce' ? 12 : 9) }).catch(() => undefined)
    return () => { iptal = true }
  }, [bos, il, ilce])

  // Dış ortalama isteği (il / ilçe seçimi, cihaz konumu, arama sonucu)
  useEffect(() => {
    if (merkez && map.current) map.current.setView([merkez.lat, merkez.lon], merkez.zoom)
  }, [merkez?.n]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current, g = layer.current
    if (!m || !g) return
    g.clearLayers()
    if (!konum) return
    const p = L.latLng(konum.lat, konum.lon)
    const pin = L.marker(p, { draggable: true, keyboard: true, title: 'Kaza yeri', alt: 'Kaza yeri işaretçisi', icon: L.divIcon({ className: 'konum-pin', html: PIN, iconSize: [28, 40], iconAnchor: [14, 39] }) }).addTo(g)
    pin.bindTooltip('Kaza yeri — sürükleyerek düzeltin', { direction: 'top', offset: [0, -36] })
    pin.on('dragend', () => { const q = pin.getLatLng(); cb.current.onKonum(r6(q.lat), r6(q.lng)) })
    const dest = (deg: number, dist: number) => { const d = dist / 111320; const r = (deg * Math.PI) / 180; return L.latLng(p.lat + d * Math.cos(r), p.lng + (d * Math.sin(r)) / Math.cos((p.lat * Math.PI) / 180)) }
    yonler?.forEach((h, i) => {
      if (h === undefined || !Number.isFinite(h)) return
      const e = dest(h, 120)
      const renk = i === 0 ? '#C9A24A' : '#4A3426'
      L.polyline([p, e], { color: renk, weight: 4 }).addTo(g).bindTooltip(`${i + 1}. Araç seyir yönü ${h}°`)
      const mk = L.marker(e, { draggable: !!cb.current.onYon, icon: L.divIcon({ className: '', html: `<div style="background:${renk};color:#fff;border-radius:999px;width:22px;height:22px;display:flex;align-items:center;justify-content:center;font:600 11px Inter">${i + 1}</div>`, iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(g)
      mk.on('dragend', () => { const q = mk.getLatLng(); const dy = q.lat - p.lat; const dx = (q.lng - p.lng) * Math.cos((p.lat * Math.PI) / 180); cb.current.onYon?.(i, Math.round(((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360)) })
    })
    if (gunesAzimut !== undefined) L.polyline([p, dest(gunesAzimut, 200)], { color: '#f59e0b', weight: 2, dashArray: '6 6' }).addTo(g).bindTooltip(`Güneş azimut ${gunesAzimut.toFixed(1)}°`)
    if (m.getZoom() < 10) m.setView(p, 16)
    else if (!m.getBounds().contains(p)) m.panTo(p)
  }, [konum?.lat, konum?.lon, JSON.stringify(yonler ?? []), gunesAzimut]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={ref} data-testid="konum-haritasi" role="application" aria-label="Kaza yeri haritası: tıklayarak işaretleyin, işaretçiyi sürükleyerek düzeltin" className={className ?? 'h-[45vh] max-h-[420px] min-h-64 w-full rounded-lg border border-krem-200 sm:h-80 sm:max-h-none'} />
}

export default KonumHaritasi
