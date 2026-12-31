/**
 * "Tutanaktan doldur": resmî kaza tespit tutanağını (PDF, taranmış PDF ya da fotoğraf) okur, bulduklarını listeler, yalnız
 * işaretlenenleri açık dosyaya yazar. Okuma tarayıcıda yapılır; belge sunucuya gitmez (lib/tutanakOku).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Modal, TextInput } from '@/ui/primitives'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ekHazirla, yeniEkId } from '@/lib/ekler'
import { ekKaydet } from '@/lib/ekDepo'
import { krokiOku, krokiVar } from '@/lib/kroki/model'
import type { EkMeta } from '@/model/ek'
import { aktarim, degerMetni, planla, type Satir } from '@/lib/tutanakOku/aktar'
import type { OkumaSonucu } from '@/lib/tutanakOku/oku'

const adet = (n: number, ad: string) => (n ? `${n} ${ad}` : '')

export default function TutanakOku({ onClose, bitti }: { onClose: () => void; bitti: (mesaj: string) => void }) {
  const c = useCaseStore((s) => s.caseData), sinir = useSettingsStore((s) => s.settings.entityLimit)
  const [ilerleme, setIlerleme] = useState<{ yazi: string; oran: number } | null>(null)
  const [hata, setHata] = useState('')
  const [sonuc, setSonuc] = useState<OkumaSonucu | null>(null)
  const [yaziliyor, setYaziliyor] = useState(false)
  const iptal = useRef<AbortController | null>(null)
  useEffect(() => () => iptal.current?.abort(), [])

  const oku = async (dosyalar: File[]) => {
    if (!dosyalar.length || ilerleme) return
    const k = new AbortController()
    iptal.current = k; setHata(''); setIlerleme({ yazi: 'Hazırlanıyor…', oran: 0 })
    try {
      const { tutanakOku } = await import('@/lib/tutanakOku/oku')
      const r = await tutanakOku(dosyalar, (yazi, oran) => { if (!k.signal.aborted) setIlerleme({ yazi, oran }) }, k.signal)
      if (!k.signal.aborted) setSonuc(r)
    } catch (e) { if (!k.signal.aborted) setHata(e instanceof Error && e.message ? e.message : 'Belge okunamadı.') } finally { if (iptal.current === k) setIlerleme(null) }
  }
  const kapat = () => {
    if (yaziliyor || (sonuc && !window.confirm('Okunan bilgiler aktarılmadan kapatılsın mı?'))) return
    iptal.current?.abort(); onClose()
  }
  return (
    <Modal title="Tutanaktan doldur" onClose={kapat} genis={!!sonuc}>
      {sonuc ? <Liste sonuc={sonuc} c={c} sinir={sinir} yaziliyor={yaziliyor} setYaziliyor={setYaziliyor} vazgec={kapat} bitti={bitti} /> : ilerleme ? (
        <div className="space-y-3" data-testid="tutanak-okunuyor">
          <p className="text-sm text-lacivert" role="status">{ilerleme.yazi}</p>
          <div className="h-2 overflow-hidden rounded-full bg-krem-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ilerleme.oran * 100)} aria-label="Okuma ilerlemesi"><div className="h-full bg-camgobegi transition-[width]" style={{ width: `${Math.max(2, ilerleme.oran * 100)}%` }} /></div>
          <p className="text-xs text-gri">Taranmış belge ve fotoğrafta her sayfa 5–20 saniye sürebilir. Pencereyi kapatmayın.</p>
          <button type="button" className="btn-outline" onClick={() => { iptal.current?.abort(); setIlerleme(null) }}>İptal</button>
        </div>
      ) : (
        <div className="space-y-4 text-sm" onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() }} onDrop={(e) => { e.preventDefault(); void oku(Array.from(e.dataTransfer.files)) }}>
          <p>Resmî <b>Ölümlü / Yaralanmalı Trafik Kazası Tespit Tutanağı</b>'nı seçin. Bulunan bilgiler önce liste olarak gösterilir; yalnız işaretledikleriniz <b>açık olan dosyaya</b> yazılır.</p>
          <label className="btn-primary cursor-pointer">PDF ya da fotoğraf seç<input type="file" accept="application/pdf,image/*" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; void oku(f) }} /></label>
          {hata && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{hata}</p>}
          <ul className="list-disc space-y-1 pl-5 text-xs text-gri">
            <li>Belge bu bilgisayarda okunur, internete gönderilmez.</li>
            <li>Bilgisayarda doldurulmuş PDF kesin okunur. Taranmış PDF ve fotoğrafta yazılar görüntüden tanınır; karşılaştırma için kutunun resmi de gösterilir.</li>
            <li>Sayfaları ayrı ayrı çektiyseniz fotoğrafların hepsini birden seçin. Sayfanın tamamı görünsün, düz ve aydınlık olsun.</li>
            <li>El yazısı güvenilir okunmaz. Tutanaktaki kusur kanaati aktarılmaz.</li>
          </ul>
        </div>
      )}
    </Modal>
  )
}

function Liste({ sonuc, c, sinir, yaziliyor, setYaziliyor, vazgec, bitti }: { sonuc: OkumaSonucu; c: ReturnType<typeof useCaseStore.getState>['caseData']; sinir: number; yaziliyor: boolean; setYaziliyor: (v: boolean) => void; vazgec: () => void; bitti: (m: string) => void }) {
  const { cozum: z, ekler } = sonuc
  // Plan pencere açıldığındaki dosyaya göre bir kez kurulur (yazarken değişmesin)
  const plan = useMemo(() => planla(c, z, sinir), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [secili, setSecili] = useState(() => new Set(plan.satirlar.filter((s) => s.secili).map((s) => s.o.id)))
  const [duzeltme, setDuzeltme] = useState<Record<string, string>>({})
  const [ekSecili, setEkSecili] = useState(() => new Set(ekler.map((e) => e.id)))
  const gruplar = useMemo(() => { const m = new Map<string, Satir[]>(); for (const s of plan.satirlar) { const g = m.get(s.o.grup) ?? []; g.push(s); m.set(s.o.grup, g) } return [...m] }, [plan])
  const sec = (ids: string[], v: boolean) => setSecili((o) => { const y = new Set(o); for (const i of ids) if (v) y.add(i); else y.delete(i); return y })
  const secilebilir = (s: Satir) => s.durum === 'yeni' || s.durum === 'degisir'
  const supheli = plan.satirlar.filter((s) => secilebilir(s) && s.o.suphe).length, degisen = plan.satirlar.filter((s) => s.durum === 'degisir').length, krokiDolu = krokiVar(krokiOku(c))

  const aktar = async () => {
    setYaziliyor(true)
    const id = c.id, notlar: string[] = []
    const secilen = plan.satirlar.filter((s) => secili.has(s.o.id) && secilebilir(s)).map(({ o }) => (duzeltme[o.id] !== undefined ? { ...o, deger: duzeltme[o.id].trim() } : o)).filter((o) => o.deger !== '')
    const simdi = useCaseStore.getState()
    if (secilen.length) simdi.setFields(aktarim(simdi.caseData, z, plan, secilen))
    let ek = 0
    for (const e of ekler.filter((x) => ekSecili.has(x.id))) {
      try {
        const h = await ekHazirla(await e.dosya()), meta: EkMeta = { id: yeniEkId(), name: e.ad, type: h.type, size: h.size, aciklama: e.aciklama, ...(h.w ? { w: h.w, h: h.h } : {}) }
        if (useCaseStore.getState().caseData.id !== id) break
        await ekKaydet(id, meta, h.blob)
        const s = useCaseStore.getState()
        // Kroki sayfası boşsa kroki oraya, doluysa eklere gider
        if (e.tur === 'kroki' && !krokiVar(krokiOku(s.caseData))) s.setField('kroki', { ...krokiOku(s.caseData), dosya: meta, kaynak: 'dosya' })
        else s.setField('ekler', [...(s.caseData.ekler ?? []), meta])
        ek++
      } catch (x) { notlar.push(x instanceof Error ? x.message : `"${e.ad}" eklenemedi.`) }
    }
    bitti(`Tutanaktan ${secilen.length} bilgi${ek ? ` ve ${ek} ek` : ''} aktarıldı. Veri Girişi'nde gözden geçirin.${notlar.length ? ` ${notlar.join(' ')}` : ''}`)
  }

  return (
    <div className="space-y-4 text-sm" data-testid="tutanak-listesi">
      <p><b>{[adet(z.sayi.araclar, 'araç'), adet(z.sayi.suruculer, 'sürücü'), adet(z.sayi.yolcular, 'yolcu'), adet(z.sayi.yayalar, 'yaya')].filter(Boolean).join(', ') || 'Form sayfası'}</b> okundu ({sonuc.sayfalar.filter((s) => s.tur).length} form sayfası). İşaretli bilgiler açık olan <b>«{c.title}»</b> dosyasına yazılır.</p>
      {sonuc.yontem === 'goruntu' && <p className="rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-bronz" data-testid="goruntuden">Bu belge görüntüden okundu; harf ve rakam hatası olabilir. Aktarmadan önce her satırı yanındaki kutu resmiyle karşılaştırın.</p>}
      {(supheli > 0 || degisen > 0) && <p className="text-xs text-gri">{supheli > 0 && <>{supheli} bilgi emin olunamadığı için işaretlenmedi. </>}{degisen > 0 && <>{degisen} alan dosyada başka bir bilgiyle dolu; işaretlerseniz yenisi yazılır.</>}</p>}
      {plan.sigmayan.length > 0 && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{plan.sigmayan.join(', ')} aktarılamaz: dosyada en çok {sinir} kayıt olabilir. Sınırı yönetici Ayarlar'dan artırabilir.</p>}
      {z.uyarilar.length > 0 && <Kutu baslik={`Kontrol edin (${z.uyarilar.length})`} acik testId="tutanak-uyarilar"><ul className="list-disc space-y-1 pl-5 text-bronz">{z.uyarilar.map((u) => <li key={u}>{u}</li>)}</ul></Kutu>}

      {gruplar.map(([ad, l]) => {
        const uygun = l.filter(secilebilir), ids = uygun.map((s) => s.o.id), n = ids.filter((i) => secili.has(i)).length, ayni = l.filter((s) => s.durum === 'ayni').length
        if (!uygun.length && !ayni) return null
        return (
          <section key={ad} className="rounded-lg border border-krem-200" data-testid={`grup-${ad}`}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-krem-200 bg-krem px-3 py-2">
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-lacivert"><input type="checkbox" checked={n > 0 && n === ids.length} ref={(x) => { if (x) x.indeterminate = n > 0 && n < ids.length }} disabled={!ids.length} onChange={(e) => sec(ids, e.target.checked)} />{ad}</label>
              <span className="text-xs text-gri">{n} / {ids.length} seçili{ayni > 0 && ` · ${ayni} alan zaten aynı`}</span>
            </header>
            <ul className="divide-y divide-krem-200">
              {uygun.map(({ o, eski }) => (
                <li key={o.id} className={`grid gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[13rem_1fr_auto] ${o.suphe ? 'bg-altin-100/50' : ''}`}>
                  <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-0.5" checked={secili.has(o.id)} onChange={(e) => sec([o.id], e.target.checked)} /><span>{o.etiket}</span></label>
                  <div className="min-w-0">
                    {o.serbest ? <TextInput value={duzeltme[o.id] ?? degerMetni(o.deger)} onChange={(v) => { setDuzeltme((d) => ({ ...d, [o.id]: v })); sec([o.id], !!v.trim()) }} aria-label={`${ad} ${o.etiket}`} /> : <b className="break-words">{degerMetni(o.deger)}</b>}
                    {!o.serbest && degerMetni(o.belgede).toLocaleLowerCase('tr-TR') !== degerMetni(o.deger).toLocaleLowerCase('tr-TR') && <span className="ml-2 text-xs text-gri">belgede: {o.belgede}</span>}
                    {eski && <div className="text-xs text-red-700">Dosyada şu an: <b>{eski}</b></div>}
                    {o.suphe && <div className="text-xs text-bronz">{o.suphe}</div>}
                  </div>
                  {o.resim && <span className="flex flex-wrap items-center gap-1">{o.resim.map((r, i) => <img key={i} src={r} alt="Belgedeki kutu" className="max-h-9 max-w-56 rounded border border-krem-200 bg-white object-contain" />)}</span>}
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      {ekler.length > 0 && <Kutu baslik="Eklenecek belgeler" acik testId="tutanak-ekler">
        <ul className="grid gap-2 sm:grid-cols-3">{ekler.map((e) => (
          <li key={e.id}><label className="flex cursor-pointer items-center gap-2 rounded border border-krem-200 p-2">
            <input type="checkbox" checked={ekSecili.has(e.id)} onChange={(x) => setEkSecili((o) => { const y = new Set(o); if (x.target.checked) y.add(e.id); else y.delete(e.id); return y })} />
            {e.onizleme && <img src={e.onizleme} alt="" className="h-14 w-14 rounded bg-white object-contain" />}
            <span className="min-w-0 break-words text-xs"><b>{e.ad}</b><br /><span className="text-gri">{e.tur === 'kroki' ? (krokiDolu ? 'Fotoğraflar ve Ekler sayfasına' : 'Kaza Krokisi sayfasına') : 'Fotoğraflar ve Ekler sayfasına'}</span></span>
          </label></li>))}</ul>
      </Kutu>}
      {z.ozet && <Kutu baslik="Kazanın özeti (tutanaktaki metin)" testId="tutanak-ozet" kopya={z.ozet}><p className="mb-2 text-xs text-gri">Kolluğun anlatımıdır; kendiliğinden hiçbir alana yazılmaz.</p><p className="whitespace-pre-wrap">{z.ozet}</p></Kutu>}
      {z.bilgiler.length > 0 && <Kutu baslik={`Aktarılmayan diğer bilgiler (${z.bilgiler.length})`} testId="tutanak-bilgiler" kopya={z.bilgiler.map((b) => `${b.grup} — ${b.etiket}: ${b.deger}`).join('\n')}>
        <p className="mb-2 text-xs text-gri">Sistemde karşılığı olmayan ya da sizin karar vermeniz gereken bilgiler.</p>
        <ul className="space-y-1">{z.bilgiler.map((b, i) => <li key={i}><span className="text-gri">{b.grup} · {b.etiket}:</span> {b.deger}{b.not && <span className="text-xs text-bronz"> — {b.not}</span>}</li>)}</ul>
      </Kutu>}

      <footer className="sticky -bottom-5 -mx-5 -mb-5 flex flex-wrap items-center gap-2 border-t border-krem-200 bg-kagit px-5 py-3">
        <button type="button" className="btn-primary" disabled={yaziliyor || (!secili.size && !ekSecili.size)} onClick={() => void aktar()}>{yaziliyor ? 'Aktarılıyor…' : `Dosyaya aktar (${secili.size} bilgi${ekSecili.size ? `, ${ekSecili.size} ek` : ''})`}</button>
        <button type="button" className="btn-ghost" disabled={yaziliyor} onClick={vazgec}>Vazgeç</button>
      </footer>
    </div>
  )
}

function Kutu({ baslik, acik = false, testId, kopya, children }: { baslik: string; acik?: boolean; testId: string; kopya?: string; children: ReactNode }) {
  const [kopyalandi, setKopyalandi] = useState(false)
  return (
    <details open={acik || undefined} className="rounded-lg border border-krem-200 px-3 py-2" data-testid={testId}>
      <summary className="cursor-pointer font-semibold text-lacivert">{baslik}</summary>
      <div className="mt-2">
        {kopya && <button type="button" className="btn-ghost mb-1 !py-0.5 text-xs" onClick={() => { void navigator.clipboard.writeText(kopya).then(() => { setKopyalandi(true); setTimeout(() => setKopyalandi(false), 2000) }, () => {}) }}>{kopyalandi ? 'Kopyalandı' : 'Kopyala'}</button>}
        {children}
      </div>
    </details>
  )
}
