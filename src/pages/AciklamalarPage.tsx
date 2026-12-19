import { useState } from 'react'
import { BELGE_BASLIGI, belgeBasligiVar } from '@/lib/belgeBasligi'
import { useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { Link } from 'react-router-dom'
import { PARTY_LABELS } from '@/content'
import { ACIKLAMA_SECENEKLERI, aciklamaParagraflari, aciklamaSecimi, alanDegeri, bicimliAciklama, duzenAnahtari, duzenlendiMi, duzenlenecekMetin, kayitMetni, METIN_TURLERI, metinTuru, VERI_ALANLARI, type AciklamaSecimi } from '@/lib/aciklamaMetinleri'
import { GIRIS_YAZISI, girisYazisiVar, mahkemeSablonuMu } from '@/lib/mahkemeSablonu'
import { Bicimli } from '@/components/OnizlemeDuzenle'
import { MahkemeSayfaBasi } from '@/components/MahkemeRapor'
import { cn } from '@/ui/cn'
import { cumleDuzeni } from '@/content/alanEtiketleri'
import { mahkemeTamAdi } from '@/lib/mahkeme'
import { formatDateTR } from '@/engine/excel-compat'
import type { CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { PageHeader, Badge, TextArea, Toggle } from '@/ui/primitives'
import { ReportHeader } from '@/components/ReportHeader'

export function AciklamalarPage() {
  const sonraki = useSonrakiRaporBolumu('/rapor/aciklamalar')
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const ov = useSettingsStore((s) => s.settings.textOverrides)
  const mahkeme = mahkemeSablonuMu(c)
  const baslikVar = belgeBasligiVar(c)
  const secim = aciklamaSecimi(c)
  const paragraflar = aciklamaParagraflari(c, ov)
  const raporda = mahkeme ? girisYazisiVar(c.rapor?.bolumler ?? {}) : c.rapor?.bolumler?.aciklamalar !== false
  const [duzenle, setDuzenle] = useState(false)
  const duzenlendi = duzenlendiMi(c, secim)
  const kutuAcik = secim === 'ozel' || duzenle
  const yaz = (v: string) => setField(secim === 'ozel' ? 'rapor.aciklama.metin' : `rapor.aciklama.duzen.${duzenAnahtari(c, secim)}`, kayitMetni(c, v))
  const metin = duzenlenecekMetin(c, ov, secim)
  const sec = (id: AciklamaSecimi) => {
    // Kendi metni ilk kez açılırken ekrandaki metinden başlar; daha önce yazdığı varsa o gelir
    if (id === 'ozel' && !c.rapor?.aciklama?.metin?.trim()) setField('rapor.aciklama.metin', kayitMetni(c, metin))
    setField('rapor.aciklama.secim', id)
  }
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader sheet="1." title="Açıklamalar" subtitle="Raporun giriş yazısı. Seçilen mahkemeden ve Veri Girişi'ndeki bilgilerden dolan hazır metinlerden birini kullanın ya da metni kendiniz yazın." next={sonraki}
        actions={<><Toggle checked={baslikVar} onChange={(v) => setField(`rapor.bolumler.${BELGE_BASLIGI.id}`, v)} label={<span className="text-sm" title="Firma, Dok.No, revizyon… tablosu; bütün rapor sayfalarına uygulanır">Belge başlığı (tüm sayfalar)</span>} /><Toggle checked={raporda} onChange={(v) => setField(`rapor.bolumler.${mahkeme ? GIRIS_YAZISI.id : 'aciklamalar'}`, v)} label={<span className="text-sm font-semibold">Raporda yer alsın</span>} /></>} />
      <MahkemeBilgisi c={c} />
      <section className="kart mb-4 p-4" data-testid="aciklama-secimi">
        <h2 className="mb-2 text-lg font-semibold text-lacivert">Giriş yazısı <Badge tone="altin">{METIN_TURLERI.find((t) => t.id === metinTuru(c))?.ad}</Badge></h2>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Giriş yazısı">
          {ACIKLAMA_SECENEKLERI.map((s) => (
            <label key={s.id} className={cn('flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm', secim === s.id ? 'border-lacivert bg-camgobegi-100/50' : 'border-krem-200 bg-white hover:bg-krem/60')}>
              <input type="radio" name="aciklama" className="mt-1 accent-lacivert" checked={secim === s.id} onChange={() => sec(s.id)} />
              <span><b className="text-lacivert">{s.ad}</b>{duzenlendiMi(c, s.id) && <Badge tone="yesil" className="ml-1.5">düzenlendi</Badge>}<span className="block text-xs text-gri">{s.aciklama}</span></span>
            </label>
          ))}
        </div>
        {secim !== 'ozel' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-outline text-xs" aria-expanded={duzenle} onClick={() => setDuzenle((v) => !v)}>{duzenle ? 'Düzenlemeyi kapat' : duzenlendi ? 'Düzenlemeye devam et' : 'Bu metni düzenle'}</button>
            {duzenlendi && <button type="button" className="btn-ghost text-xs text-red-700" onClick={() => { if (confirm('Bu metinde yaptığınız değişiklikler silinip hazır hâline dönülsün mü?')) setField(`rapor.aciklama.duzen.${duzenAnahtari(c, secim)}`, undefined) }}>Hazır hâline dön</button>}
          </div>
        )}
        {kutuAcik && (
          <div className="mt-2">
            <TextArea rows={14} value={metin} onChange={yaz} aria-label="Açıklama metni" />
            <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]"><span className="text-gri">Dosyadan gelen bilgi ekle:</span>
              {VERI_ALANLARI.map((a) => { const d = alanDegeri(c, a.id); return <button key={a.id} type="button" disabled={!d} title={d || "Veri Girişi'nde bu bilgi girilmemiş"} className="rounded-full border border-krem-200 bg-white px-2 py-0.5 hover:border-camgobegi disabled:cursor-not-allowed disabled:opacity-40" onClick={() => yaz(`${metin.trimEnd()} ${d}`.trimStart())}>{a.ad}</button> })}
            </div>
            <p className="mt-1 text-[11px] text-gri">Değişiklikler kendiliğinden kaydedilir ve yalnız bu raporda geçerlidir. Dokunmadığınız mahkeme, olay ve konu cümleleri, dosyadaki bilgiler değişince güncellenir. Her satır sonu yeni paragraftır.</p>
          </div>
        )}
        {!raporda && <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900" data-testid="aciklama-raporda-degil">Bu yazı şu an raporda yer almıyor{mahkeme ? ' (mahkeme şablonunda giriş yazısı isteğe bağlıdır)' : ''}. Eklemek için yukarıdaki «Raporda yer alsın» anahtarını açın.</p>}
      </section>
      <div className="belge-kaydir">
      <div className={cn('a4 belge !min-h-0', mahkeme && 'belge-mahkeme')} data-testid="aciklama-onizleme">
        {baslikVar && <ReportHeader pageNo={1} />}{mahkeme && <div className={cn(baslikVar && 'mt-2')}><MahkemeSayfaBasi c={c} /></div>}
        <h2 className="mb-4 mt-6 text-center text-lg font-bold">AÇIKLAMALAR</h2>
        {bicimliAciklama(c, ov).map((p, i) => <p key={i} className="mb-3 indent-8 text-justify text-[13px] leading-relaxed"><Bicimli metin={p} /></p>)}
      </div>
      </div>
    </div>
  )
}

/** Seçilen mahkeme türünün başlıklarıyla dosya bilgileri (Tanımlar.xlsx C24:F39). Raporda "Taraflar ve Görevlendirme" bölümünde yazılır. */
function MahkemeBilgisi({ c }: { c: CaseData }) {
  const sets = (PARTY_LABELS as { sets: { id: string; title: string; labels: string[] }[] }).sets
  const set = sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza')) ?? sets[0]
  const bilirkisi = [['ad', c.bilirkisi.ad], ['uzmanlik', c.bilirkisi.uzmanlik], ['sicilNo', c.bilirkisi.sicilNo]] as const
  const satirlar = set.labels.map((etiket, i) => {
    if (i >= 12) return { etiket, yol: `/dosya/veri#bilirkisi.${bilirkisi[i - 12][0]}`, deger: String(bilirkisi[i - 12][1] ?? '') }
    const ham = [c.taraflar[`slot${i + 1}`] ?? (i === 0 ? c.dosya.dosyaNo : ''), ...((c.taraflar[`slot${i + 1}_ek`] as unknown[] | undefined) ?? [])].map((x) => String(x ?? '').trim()).filter(Boolean)
    return { etiket, yol: `/dosya/veri#taraflar.slot${i + 1}`, deger: ham.map((x) => (/TARİH/i.test(etiket) ? formatDateTR(x) || x : x)).join(', ') }
  })
  const sakli = (c.taraflar.sakli ?? {}) as { katilan?: string; konu?: string }
  const saklanan = [['Katılan', sakli.katilan], ['Dava / takip / soruşturma konusu', sakli.konu]].filter(([, v]) => v)
  return (
    <section className="kart mb-4 p-4" data-testid="mahkeme-bilgisi">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-lacivert">{mahkemeTamAdi(c.dosya) || 'Mahkeme seçilmedi'} <Badge tone="altin">{set.title.trim()}</Badge></h2>
        <Link to="/dosya/giris" className="text-xs text-camgobegi hover:underline">Mahkemeyi değiştir</Link>
      </div>
      <dl className="grid gap-x-6 sm:grid-cols-2">
        {satirlar.map((s, i) => (
          <div key={i} className="flex gap-2 border-t border-krem-200 py-1 text-sm">
            <dt className="w-40 shrink-0 text-gri">{cumleDuzeni(s.etiket.replace(/^\/|[:…\s]+$/g, ''))}</dt>
            <dd className="min-w-0 break-words">{s.deger || <Link to={s.yol} className="text-xs text-camgobegi hover:underline">Doldur</Link>}</dd>
          </div>
        ))}
      </dl>
      {saklanan.length > 0 && <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Bu dosya türünde karşılığı olmayan bilgi saklanıyor, rapora yazılmaz: {saklanan.map(([a, v]) => `${a}: ${v}`).join(' · ')}</p>}
      <p className="mt-2 text-[11px] text-gri">Başlıklar Giriş sayfasında seçilen mahkemeye göre değişir. Bu bilgiler raporda «Taraflar ve Görevlendirme» bölümünde yer alır.</p>
    </section>
  )
}
