/** Kaza Krokisi: sistemde çizim ya da dosya yükleme; çıktıya (rapor / tutanak) yalnız istenirse girer. Veri: CaseData.kroki (lib/kroki) */
import { useMemo, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import type { EkMeta } from '@/model/ek'
import { Field, PageHeader, Segmented, TextArea, Toggle } from '@/ui/primitives'
import { KrokiCizici } from '@/components/kroki/KrokiCizici'
import { KrokiDosyasi } from '@/components/kroki/KrokiGorunumu'
import { ekKaydet, ekSil } from '@/lib/ekDepo'
import { boyutMetni, ekHazirla, gorselMi, yeniEkId } from '@/lib/ekler'
import { bolumDahil } from '@/lib/rapor'
import { KROKI_BOLUMU, krokiOku, krokiVar, type Kroki } from '@/lib/kroki/model'
import { tutanakMi } from '@/lib/raporTuru'

export function KrokiPage() {
  const c = useCaseStore((s) => s.caseData), setField = useCaseStore((s) => s.setField)
  const k = useMemo(() => krokiOku({ kroki: c.kroki }), [c.kroki])
  const [hata, setHata] = useState(''), [isleniyor, setIsleniyor] = useState(false)
  // Depodaki son hâlin üstüne yazılır: dosya yüklenirken yapılan değişiklik kaybolmaz
  const yaz = (p: Partial<Kroki>) => setField('kroki', { ...krokiOku(useCaseStore.getState().caseData), ...p })
  const tutanak = tutanakMi(c), dahil = bolumDahil(c.rapor?.bolumler ?? {}, KROKI_BOLUMU.id), var_ = krokiVar(k)

  const yukle = async (f: File | undefined) => {
    if (!f) return
    const caseId = c.id
    setHata(''); setIsleniyor(true)
    try {
      if (!gorselMi(f.type, f.name) && !/pdf/i.test(f.type) && !/\.pdf$/i.test(f.name)) throw new Error('Kroki için JPG, PNG gibi bir görsel ya da PDF seçin.')
      const h = await ekHazirla(f)
      const meta: EkMeta = { id: yeniEkId(), name: f.name || 'kroki', type: h.type, size: h.size, ...(h.w ? { w: h.w, h: h.h } : {}) }
      await ekKaydet(caseId, meta, h.blob)
      // Bu arada başka dosya açıldıysa kroki o dosyaya yazılmaz
      if (useCaseStore.getState().caseData.id !== caseId) { void ekSil(caseId, meta.id); return }
      const eski = krokiOku(useCaseStore.getState().caseData).dosya
      yaz({ dosya: meta, kaynak: 'dosya' })
      if (eski) void ekSil(caseId, eski.id)
    } catch (e) { setHata(e instanceof Error ? e.message : 'Dosya eklenemedi.') } finally { setIsleniyor(false) }
  }
  const kaldir = () => { if (!k.dosya || !window.confirm(`"${k.dosya.name}" silinsin mi? (Bu cihazdan ve sunucu yedeğinden kaldırılır.)`)) return; const id = k.dosya.id; yaz({ dosya: undefined }); void ekSil(c.id, id) }

  return (
    <div className="mx-auto max-w-[100rem]">
      <PageHeader title="Kaza Krokisi" subtitle="Krokiyi burada çizin ya da hazır krokiyi dosya olarak yükleyin. Rapora ve tutanağa yalnız siz isterseniz eklenir." />
      <div className="kart p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Segmented options={['cizim', 'dosya']} value={k.kaynak} onChange={(v) => v && yaz({ kaynak: v })} labels={{ cizim: 'Kendim çizeyim', dosya: 'Dosya yükle' }} />
          {(k.kaynak === 'cizim' ? !!k.dosya : k.ogeler.length > 0) && <span className="text-xs text-gri">{k.kaynak === 'cizim' ? 'Yüklenen dosya da saklanıyor.' : 'Çizim de saklanıyor.'} Çıktıya seçili olan girer.</span>}
        </div>
        {k.kaynak === 'cizim' ? <KrokiCizici key={c.id} c={c} ogeler={k.ogeler} alan={k.alan} yaz={(ogeler) => yaz({ ogeler })} alanYaz={(alan) => yaz({ alan })} /> : (
          <div data-testid="kroki-dosya" className="rounded-lg border border-dashed border-krem-200 p-4" onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() }} onDrop={(e) => { e.preventDefault(); void yukle(e.dataTransfer.files[0]) }}>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-primary cursor-pointer">{k.dosya ? 'Dosyayı değiştir' : 'Kroki dosyası seç'}<input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { void yukle(e.target.files?.[0]); e.target.value = '' }} /></label>
              {k.dosya && <><span className="text-sm">{k.dosya.name} <span className="text-gri">({boyutMetni(k.dosya.size)})</span></span><button type="button" className="btn-ghost !text-red-700" onClick={kaldir}>Sil</button></>}
              {isleniyor && <span className="text-xs text-camgobegi">Yükleniyor…</span>}
            </div>
            {hata && <p role="alert" className="mt-2 text-sm text-red-700">{hata}</p>}
            {k.dosya ? <div className="mt-3"><KrokiDosyasi caseId={c.id} kroki={k} sinif="max-h-[70vh] max-w-full rounded border border-krem-200" />{!gorselMi(k.dosya.type, k.dosya.name) && <p className="mt-1 text-xs text-amber-800">PDF sayfası çıktıya görsel olarak basılamaz, yalnız adı yazılır. Krokinin görünmesi için JPG ya da PNG yükleyin.</p>}</div>
              : <p className="mt-2 text-sm text-gri">JPG, PNG ya da PDF seçin veya dosyayı buraya sürükleyin.</p>}
          </div>
        )}
        <div className="mt-5 grid gap-4 border-t border-krem-200 pt-4 md:grid-cols-2">
          <Field label="Krokinin açıklaması" hint="Çıktıda krokinin altına yazılır."><TextArea value={k.aciklama} rows={2} maxLength={500} onChange={(v) => yaz({ aciklama: v })} /></Field>
          <div data-testid="kroki-rapora-ekle"><Toggle checked={dahil} onChange={(v) => setField(`rapor.bolumler.${KROKI_BOLUMU.id}`, v)} label={tutanak ? 'Krokiyi tutanağa ekle' : 'Krokiyi rapora ekle'} />
            <p className="mt-1 text-xs text-gri">{dahil && !var_ ? (k.kaynak === 'cizim' ? 'Henüz bir şey çizilmedi; kroki boşken çıktıya girmez.' : 'Henüz dosya yüklenmedi; kroki boşken çıktıya girmez.') : 'Eklerden hemen önce, kendi bölümünde yer alır.'}</p></div>
        </div>
      </div>
    </div>
  )
}
