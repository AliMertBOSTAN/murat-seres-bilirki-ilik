/**
 * Ek listesi (kart "Ekler / kanıt" alanı ve Fotoğraflar / Kroki / Ekler sayfası): yükleme (görseller tarayıcıda
 * küçültülür), küçük resimler, büyük önizleme, alt yazı (açıklama), "rapora ekle" ve silme. İçerik lib/ekDepo'da.
 */
import { useEffect, useState } from 'react'
import type { EkMeta } from '@/model/ek'
import { useCaseStore } from '@/store/caseStore'
import { cn } from '@/ui/cn'
import { boyutMetni, ekHazirla, gorselMi, rapordaMi, yeniEkId } from '@/lib/ekler'
import { EK_YEDEK_OLAYI, ekBlobu, ekKaydet, ekSil, ekYedekDurumu } from '@/lib/ekDepo'

/** Ekin nesne URL'si (yerelde yoksa sunucudan indirilir); bileşen kalkınca URL bırakılır. */
export function useEkUrl(caseId: string, meta: Pick<EkMeta, 'id' | 'name' | 'type'> | undefined): { url: string | null; durum: 'yukleniyor' | 'hazir' | 'yok' } {
  const [s, setS] = useState<{ id?: string; url: string | null; durum: 'yukleniyor' | 'hazir' | 'yok' }>({ url: null, durum: 'yukleniyor' })
  const id = meta?.id
  useEffect(() => {
    if (!meta) return
    let iptal = false, url: string | null = null
    void ekBlobu(caseId, meta).then((b) => {
      if (iptal) return
      if (!b) { setS({ id: meta.id, url: null, durum: 'yok' }); return }
      url = URL.createObjectURL(b)
      setS({ id: meta.id, url, durum: 'hazir' })
    })
    return () => { iptal = true; if (url) URL.revokeObjectURL(url) }
  }, [caseId, id])
  return s.id === id ? s : { url: null, durum: 'yukleniyor' }
}

const YEDEK_ROZET: Record<string, { t: string; title: string; cls: string }> = {
  yedekli: { t: '☁', title: 'Sunucuda yedekli', cls: 'text-green-700' },
  bekliyor: { t: '⟳', title: 'Sunucu yedeği bekliyor', cls: 'text-gri' },
  buyuk: { t: '⚠', title: 'Sunucu sınırını (5 MB) aşıyor — yalnız bu cihazda', cls: 'text-amber-700' },
}
function YedekRozeti({ id }: { id: string }) {
  const [d, setD] = useState<string | null>(null)
  useEffect(() => {
    let iptal = false
    const oku = () => void ekYedekDurumu(id).then((x) => { if (!iptal) setD(x) })
    const dinle = (ev: Event) => { if ((ev as CustomEvent<string>).detail === id) oku() }
    oku()
    window.addEventListener(EK_YEDEK_OLAYI, dinle)
    return () => { iptal = true; window.removeEventListener(EK_YEDEK_OLAYI, dinle) }
  }, [id])
  const r = d ? YEDEK_ROZET[d] : undefined
  return r ? <span className={cn('text-[11px]', r.cls)} title={r.title}>{r.t}</span> : null
}

function Kucuk({ caseId, e, onAc }: { caseId: string; e: EkMeta; onAc: () => void }) {
  const gorsel = gorselMi(e.type, e.name)
  const { url, durum } = useEkUrl(caseId, gorsel ? e : undefined)
  return (
    <button type="button" onClick={onAc} className="flex h-24 w-full items-center justify-center overflow-hidden rounded-md border border-krem-200 bg-krem/60 hover:border-camgobegi" title={gorsel ? 'Büyük önizleme' : 'Dosyayı aç'}>
      {!gorsel ? <span className="text-center text-xs text-gri"><span className="block text-2xl">📄</span>{(e.name.split('.').pop() ?? '').toUpperCase()}</span>
        : url ? <img src={url} alt={e.aciklama || e.name} className="h-full w-full object-cover" loading="lazy" />
          : <span className="text-[11px] text-gri">{durum === 'yok' ? 'bulunamadı' : 'yükleniyor…'}</span>}
    </button>
  )
}

/** Büyük önizleme (görseller arasında ← → ile gezilir, Esc kapatır). */
function Onizleme({ caseId, liste, index, onIndex, onKapat }: { caseId: string; liste: EkMeta[]; index: number; onIndex: (i: number) => void; onKapat: () => void }) {
  const e = liste[index]
  const { url, durum } = useEkUrl(caseId, e)
  useEffect(() => {
    const tus = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onKapat()
      else if (ev.key === 'ArrowRight' && index < liste.length - 1) onIndex(index + 1)
      else if (ev.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [index, liste.length, onIndex, onKapat])
  if (!e) return null
  return (
    <div role="dialog" aria-modal="true" aria-label="Fotoğraf önizleme" className="no-print fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4" onClick={onKapat}>
      <div className="flex max-h-full max-w-full flex-col items-center" onClick={(ev) => ev.stopPropagation()}>
        {url ? <img src={url} alt={e.aciklama || e.name} className="max-h-[80vh] max-w-[92vw] rounded object-contain shadow-2xl" /> : <div className="p-10 text-white/80">{durum === 'yok' ? 'Görsel bulunamadı (bu cihazda yok, sunucudan da indirilemedi).' : 'Yükleniyor…'}</div>}
        <div className="mt-3 max-w-[92vw] text-center text-sm text-white">
          <b>{e.name}</b>{e.aciklama ? <> — {e.aciklama}</> : null} <span className="text-white/60">({index + 1}/{liste.length}{e.w ? ` · ${e.w}×${e.h}` : ''} · {boyutMetni(e.size)})</span>
        </div>
      </div>
      <button type="button" className="absolute right-4 top-4 flex h-11 min-w-11 items-center justify-center rounded-full bg-white/15 px-3 py-1 text-lg sm:h-auto sm:min-w-0 text-white hover:bg-white/30" onClick={onKapat} aria-label="Kapat">✕</button>
      {index > 0 && <button type="button" className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 px-3 py-2 text-2xl text-white hover:bg-white/30" onClick={(ev) => { ev.stopPropagation(); onIndex(index - 1) }} aria-label="Önceki">‹</button>}
      {index < liste.length - 1 && <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 px-3 py-2 text-2xl text-white hover:bg-white/30" onClick={(ev) => { ev.stopPropagation(); onIndex(index + 1) }} aria-label="Sonraki">›</button>}
    </div>
  )
}

export function EkListesi({ ekler, guncelle, baslik, bosMetin, genis = false }: {
  ekler: EkMeta[]
  /** Güncel listeyi (store'dan taze okunmuş) alıp yenisini döndüren güncelleyici */
  guncelle: (f: (onceki: EkMeta[]) => EkMeta[]) => void
  baslik: string
  bosMetin?: string
  /** Sayfa düzeni (daha çok sütun) */
  genis?: boolean
}) {
  const caseId = useCaseStore((s) => s.caseData.id)
  const [hatalar, setHatalar] = useState<string[]>([])
  const [isleniyor, setIsleniyor] = useState(0)
  const [onizleme, setOnizleme] = useState<number | null>(null)
  const [surukle, setSurukle] = useState(false)
  const gorseller = ekler.filter((e) => gorselMi(e.type, e.name))

  const ekle = async (files: FileList | File[] | null) => {
    const liste = Array.from(files ?? [])
    if (!liste.length) return
    setHatalar([])
    setIsleniyor((n) => n + liste.length)
    const yeniHatalar: string[] = []
    for (const f of liste) {
      try {
        const h = await ekHazirla(f)
        const meta: EkMeta = { id: yeniEkId(), name: f.name || 'dosya', type: h.type, size: h.size, ...(h.w ? { w: h.w, h: h.h } : {}) }
        await ekKaydet(caseId, meta, h.blob)
        guncelle((o) => [...o, meta])
      } catch (e) {
        yeniHatalar.push(e instanceof Error ? e.message : `"${f.name}" eklenemedi.`)
      } finally { setIsleniyor((n) => n - 1) }
    }
    setHatalar(yeniHatalar)
  }
  const sil = (e: EkMeta) => {
    if (!window.confirm(`"${e.name}" silinsin mi? (Bu cihazdan ve sunucu yedeğinden kaldırılır.)`)) return
    guncelle((o) => o.filter((x) => x.id !== e.id))
    void ekSil(caseId, e.id)
  }
  const degistir = (id: string, p: Partial<EkMeta>) => guncelle((o) => o.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const ac = async (e: EkMeta) => {
    if (gorselMi(e.type, e.name)) { setOnizleme(gorseller.findIndex((x) => x.id === e.id)); return }
    const b = await ekBlobu(caseId, e)
    if (!b) { setHatalar([`"${e.name}" bulunamadı (bu cihazda yok, sunucudan da indirilemedi).`]); return }
    const url = URL.createObjectURL(b)
    window.open(url, '_blank', 'noopener')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <div className={cn('rounded-lg border border-dashed p-3 transition-colors', surukle ? 'border-camgobegi bg-camgobegi-100/40' : 'border-krem-200')}
      onDragOver={(ev) => { if (ev.dataTransfer.types.includes('Files')) { ev.preventDefault(); setSurukle(true) } }} onDragLeave={() => setSurukle(false)}
      onDrop={(ev) => { ev.preventDefault(); setSurukle(false); void ekle(ev.dataTransfer.files) }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="etiket">{baslik}{ekler.length > 0 && <span className="ml-1 font-normal normal-case tracking-normal text-gri">({ekler.length})</span>}</span>
        {/* Yükleme: "+ Dosya" her tür dosya (kroki, tutanak PDF…); "Galeriden" yalnız görsel seçer (galeri ya da kamera; telefon kendisi sorar);
            "Kamerayla çek" doğrudan arka kamerayı açar (capture) — galeri seçeneği diğer düğmelerde kalır. Kamera ve fotoğraf düğmeleri yalnız telefonda (masaüstünde "+ Dosya"). */}
        <div className="flex flex-wrap items-center gap-1 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:gap-2" data-rehber="ek-yukle">
          <label className="btn-primary col-span-2 cursor-pointer justify-center whitespace-nowrap text-sm sm:hidden">📷 Kamerayla çek<input type="file" accept="image/*" capture="environment" className="hidden" aria-label="Kamerayla fotoğraf çek" onChange={(ev) => { void ekle(ev.target.files); ev.target.value = '' }} /></label>
          <label className="btn-ghost cursor-pointer !py-0.5 text-xs max-sm:justify-center max-sm:whitespace-nowrap max-sm:border max-sm:border-lacivert/30 max-sm:bg-white sm:hidden">🖼 Galeriden<input type="file" accept="image/*" multiple className="hidden" aria-label="Fotoğraf seç (galeri ya da kamera)" onChange={(ev) => { void ekle(ev.target.files); ev.target.value = '' }} /></label>
          <label className="btn-ghost cursor-pointer !py-0.5 text-xs max-sm:justify-center max-sm:whitespace-nowrap max-sm:border max-sm:border-lacivert/30 max-sm:bg-white">+ Dosya<input type="file" multiple className="hidden" onChange={(ev) => { void ekle(ev.target.files); ev.target.value = '' }} /></label>
        </div>
      </div>
      {isleniyor > 0 && <p className="mt-1 text-[11px] text-camgobegi">{isleniyor} dosya işleniyor (görseller küçültülüyor)…</p>}
      {hatalar.length > 0 && <ul role="alert" className="mt-1 space-y-0.5 text-[11px] text-red-700">{hatalar.map((h, i) => <li key={i}>⚠ {h}</li>)}</ul>}
      {ekler.length === 0 ? <p className="mt-1 text-[11px] text-gri">{bosMetin ?? 'Fotoğraf, kroki, tutanak… Dosyaları buraya sürükleyebilirsiniz.'}</p> : (
        <ul className={cn('mt-2 grid gap-2', genis ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2')}>
          {ekler.map((e) => (
            <li key={e.id} className="min-w-0 rounded-md border border-krem-200 bg-white p-1.5" data-testid="ek-oge">
              <Kucuk caseId={caseId} e={e} onAc={() => void ac(e)} />
              <div className="mt-1 flex items-center gap-1 text-[11px]">
                <span className="min-w-0 flex-1 truncate" title={e.name}>{e.name}</span>
                <YedekRozeti id={e.id} />
                <span className="shrink-0 text-gri">{boyutMetni(e.size)}</span>
              </div>
              <input className="input mt-1 !px-1.5 !py-1 sm:!text-[11px]" value={e.aciklama ?? ''} onChange={(ev) => degistir(e.id, { aciklama: ev.target.value })} placeholder="Açıklama (rapordaki alt yazı)" aria-label={`${e.name} açıklaması`} />
              <div className="mt-1 flex items-center justify-between text-[11px] max-sm:text-xs">
                <label className="flex cursor-pointer items-center gap-1 max-sm:min-h-11" title={gorselMi(e.type, e.name) ? 'Rapordaki EKLER — FOTOĞRAFLAR bölümünde gösterilir' : 'Raporda adıyla listelenir'}>
                  <input type="checkbox" checked={rapordaMi(e)} onChange={(ev) => degistir(e.id, { raporaEkle: ev.target.checked })} />rapora ekle
                </label>
                <button type="button" className="text-gri hover:text-red-600 max-sm:min-h-11 max-sm:px-2" onClick={() => sil(e)}>sil</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {onizleme !== null && onizleme >= 0 && <Onizleme caseId={caseId} liste={gorseller} index={onizleme} onIndex={setOnizleme} onKapat={() => setOnizleme(null)} />}
    </div>
  )
}
