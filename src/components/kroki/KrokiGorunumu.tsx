/** Krokinin çıktıdaki görünümü (A4 önizleme / PDF) ve çizimin PNG'ye çevrilmesi (Word / UYAP) */
import { useMemo } from 'react'
import { useEkUrl } from '@/components/EkListesi'
import { ekBlobu } from '@/lib/ekDepo'
import { gorselMi } from '@/lib/ekler'
import { krokiSvg } from '@/lib/kroki/cizim'
import { KROKI_GORSEL_ID, KROKI_BOLUMU, krokiNotlari, type Kroki } from '@/lib/kroki/model'

export function KrokiDosyasi({ caseId, kroki, sinif }: { caseId: string; kroki: Kroki; sinif: string }) {
  const d = kroki.dosya!, gorsel = gorselMi(d.type, d.name)
  const { url, durum } = useEkUrl(caseId, gorsel ? d : undefined)
  if (!gorsel) return <p className="text-[12px]">Kroki dosyası: <b>{d.name}</b></p>
  return url ? <img src={url} alt={KROKI_BOLUMU.label} className={sinif} /> : <p className="py-10 text-center text-[11px] italic text-gray-500">{durum === 'yok' ? 'Kroki görseli bu cihazda bulunamadı' : 'Yükleniyor…'}</p>
}
export function KrokiGorunumu({ caseId, kroki, baslik }: { caseId: string; kroki: Kroki; baslik: string | null }) {
  const svg = useMemo(() => (kroki.kaynak === 'cizim' ? krokiSvg(kroki) : ''), [kroki])
  return (
    <figure data-testid="rapor-kroki" className="break-inside-avoid">
      {baslik && <h2 className="my-3 text-center text-base font-bold">{baslik}</h2>}
      {kroki.kaynak === 'cizim'
        ? <div className="border border-black [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label={KROKI_BOLUMU.label} dangerouslySetInnerHTML={{ __html: svg }} />
        : <KrokiDosyasi caseId={caseId} kroki={kroki} sinif="mx-auto max-h-[200mm] max-w-full border border-black object-contain" />}
      <figcaption className="mt-2 space-y-1 text-[11px]">{krokiNotlari(kroki).map((x, i) => <p key={i} className="whitespace-pre-line">{x}</p>)}</figcaption>
    </figure>
  )
}

/** Word / UYAP için krokinin baytları: çizim o an PNG'ye çevrilir, yüklenen görsel depodan okunur. Okunamazsa boş (çıktıya yer tutucu yazılır) */
export async function krokiGorseli(caseId: string, kroki: Kroki): Promise<Map<string, ArrayBuffer>> {
  const out = new Map<string, ArrayBuffer>()
  const b = kroki.kaynak === 'dosya' ? (kroki.dosya && gorselMi(kroki.dosya.type, kroki.dosya.name) ? await ekBlobu(caseId, kroki.dosya) : null) : await svgPng(krokiSvg(kroki, 1800)).catch(() => null)
  if (b) out.set(kroki.kaynak === 'dosya' ? kroki.dosya!.id : KROKI_GORSEL_ID, await b.arrayBuffer())
  return out
}
async function svgPng(svg: string): Promise<Blob | null> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    await new Promise<void>((ok, hata) => { img.onload = () => ok(); img.onerror = () => hata(new Error('kroki')); img.src = url })
    const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0)
    return await new Promise((ok) => canvas.toBlob(ok, 'image/png'))
  } finally { URL.revokeObjectURL(url) }
}
