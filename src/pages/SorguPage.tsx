/** Vatandaş sorgusu (oturumsuz): kodla dosyanın durumu ve kusur oranları; isteğe bağlı bilgi, fotoğraf ve belge gönderme */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { boyutMetni, ekHazirla } from '@/lib/ekler'
import { dosyaGonder, notGonder, sorguHizmeti, sorgula } from '@/lib/sorguIstemci'
import { kodBicimle, kodDuzelt, kodGecerli, NOT_SINIRI, SORGU_DOSYA_SINIRI, type SorguYaniti } from '@/lib/sorguOrtak'
import { formatDateTR } from '@/engine/excel-compat'
import { Field, TextArea, TextInput } from '@/ui/primitives'

const gun = (t: string | null) => (t ? formatDateTR(t.slice(0, 10)) : '')
const yuzde = (n: number) => `%${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`

export function SorguPage() {
  const [hizmet, setHizmet] = useState<{ acik: boolean; aydinlatma: string } | 'yok' | null>(null)
  const [kod, setKod] = useState(''), [sonuc, setSonuc] = useState<SorguYaniti | null>(null)
  const [hata, setHata] = useState<string | null>(null), [mesgul, setMesgul] = useState(false)

  const sor = async (k: string) => {
    if (!kodGecerli(kodDuzelt(k))) { setHata('Kod 16 harf ve rakamdan oluşur. Eksik ya da yanlış yazılmış olabilir.'); return }
    setMesgul(true); setHata(null)
    const r = await sorgula(kodDuzelt(k))
    setMesgul(false)
    if (r.ok) setSonuc(r.veri); else setHata(r.message)
  }
  useEffect(() => {
    // Bağlantıyla gelen kod adresin # kısmındadır (sunucuya gitmez); okununca tarayıcı geçmişinde de kalmasın
    const k = decodeURIComponent(window.location.hash.slice(1))
    if (k) { window.history.replaceState(window.history.state, '', window.location.pathname); setKod(kodBicimle(k)) }
    void sorguHizmeti().then((r) => { setHizmet(r.ok ? r.veri : 'yok'); if (r.ok && r.veri.acik && k) void sor(k) })
  }, [])

  return (
    <div className="min-h-full bg-gradient-to-br from-krem via-kagit to-altin-100/60 px-4 py-6 sm:py-10">
      <main className="mx-auto w-full max-w-xl space-y-4">
        <header className="flex items-center gap-3">
          <img src="/brand/logo.jpg" alt="" className="h-12 w-12 rounded-md object-contain" />
          <div><h1 className="font-display text-2xl font-semibold leading-tight text-lacivert">Kaza sorgulama</h1><p className="text-xs text-gri">SERESLER Bilirkişilik</p></div>
        </header>
        {hizmet === null && <p className="kart p-5 text-sm text-gri">Yükleniyor…</p>}
        {hizmet === 'yok' && <p className="kart p-5 text-sm" role="alert">Sunucuya ulaşılamadı. Sayfayı yenileyip yeniden deneyin.</p>}
        {hizmet && hizmet !== 'yok' && !hizmet.acik && <p className="kart p-5 text-sm" data-testid="sorgu-kapali">Kaza sorgulama hizmeti şu anda kapalı.</p>}
        {hizmet && hizmet !== 'yok' && hizmet.acik && <>
          {!sonuc && <form className="kart space-y-3 p-5" onSubmit={(e: FormEvent) => { e.preventDefault(); void sor(kod) }} noValidate>
            <p className="text-sm">Bilirkişinin size verdiği sorgu kodunu yazın. Kod kişiye özeldir; başkasıyla paylaşmayın.</p>
            <Field label="Sorgu kodu"><TextInput value={kod} onChange={(v) => setKod(kodBicimle(v))} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="font-mono tracking-wider" /></Field>
            {hata && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{hata}</p>}
            <button type="submit" className="btn-primary w-full justify-center" disabled={mesgul}>{mesgul ? 'Sorgulanıyor…' : 'Sorgula'}</button>
          </form>}
          {sonuc && <Sonuc s={sonuc} />}
          {sonuc && <Ekleme key={sonuc.kisi.etiket} s={sonuc} kod={kodDuzelt(kod)} guncelle={setSonuc} />}
          {sonuc && <button className="btn-outline" onClick={() => { setSonuc(null); setKod(''); setHata(null) }}>Sorguyu kapat</button>}
          <details className="kart p-5 text-sm"><summary className="cursor-pointer font-semibold text-lacivert">Kişisel verilerin korunması aydınlatma metni</summary><p className="mt-2 whitespace-pre-line break-words text-xs leading-relaxed">{hizmet.aydinlatma}</p></details>
        </>}
        <p className="text-center text-xs"><Link to="/giris" className="text-gri underline-offset-2 hover:underline">Bilirkişilik sistemine giriş</Link></p>
      </main>
    </div>
  )
}

function Sonuc({ s }: { s: SorguYaniti }) {
  const yer = [gun(s.kaza.tarih), [s.kaza.il, s.kaza.ilce].filter(Boolean).join(' / ')].filter(Boolean).join(' · ')
  return (
    <section className="kart space-y-4 p-5" data-testid="sorgu-sonucu">
      <div><h2 className="text-lg font-semibold text-lacivert">{s.kisi.ad}</h2><p className="text-sm text-gri">{s.kisi.etiket}{yer && ` · ${yer}`}</p></div>
      <div><div className="etiket">Dosyanın durumu</div><p className="mt-1 font-semibold">{s.asama.ad}{s.asama.tarih && <span className="font-normal text-gri"> · {gun(s.asama.tarih)}</span>}</p></div>
      <div>
        <div className="etiket">Kusur oranları</div>
        {s.oranlar ? <>
          <ul className="mt-2 space-y-2">{s.oranlar.taraflar.map((t, i) => (
            <li key={i} className="text-sm">
              <div className="flex justify-between gap-3"><span className={`inline-block first-letter:uppercase ${t.siz ? 'font-semibold text-lacivert' : ''}`}>{t.etiket}{t.siz && ' (siz)'}</span><b className="tabular-nums">{yuzde(t.oran)}</b></div>
              <div className="mt-1 h-2 rounded-full bg-krem-200" aria-hidden><div className={`h-2 rounded-full ${t.siz ? 'bg-lacivert' : 'bg-altin'}`} style={{ width: `${t.oran}%` }} /></div>
            </li>
          ))}</ul>
          {!s.oranlar.taraflar.some((t) => t.siz) && <p className="mt-2 text-xs text-gri">Sizin için ayrı bir kusur oranı belirtilmemiş.</p>}
          <p className="mt-3 rounded-md bg-altin-100 px-3 py-2 text-xs text-bronz">Bu oranlar bilirkişi görüşüdür. Kesin kararı mahkeme verir.</p>
        </> : <p className="mt-1 text-sm">{s.raporHazir ? 'Bilirkişi kusur oranlarını burada yayımlamadı.' : 'Oranlar, bilirkişi raporu tamamlayınca görünür.'}</p>}
      </div>
    </section>
  )
}

function Ekleme({ s, kod, guncelle }: { s: SorguYaniti; kod: string; guncelle: (s: SorguYaniti) => void }) {
  const [metin, setMetin] = useState(''), [onay, setOnay] = useState(false), [mesgul, setMesgul] = useState<string | null>(null)
  const [hatalar, setHatalar] = useState<string[]>([]), [bilgi, setBilgi] = useState<string | null>(null), dosya = useRef<HTMLInputElement>(null)
  const basla = (m: string) => { setMesgul(m); setHatalar([]); setBilgi(null) }
  const yaz = async () => {
    basla('Gönderiliyor…')
    const r = await notGonder(kod, metin.trim())
    setMesgul(null)
    if (r.ok) { setMetin(''); setBilgi('Açıklamanız bilirkişiye iletildi.'); guncelle(r.veri) } else setHatalar([r.message])
  }
  const yukle = async (l: File[]) => {
    const h: string[] = []; let n = 0
    for (const [i, f] of l.entries()) {
      basla(`Dosya gönderiliyor (${i + 1}/${l.length})…`)
      try {
        const e = await ekHazirla(f)
        if (e.size > SORGU_DOSYA_SINIRI) throw new Error(`"${f.name}" çok büyük (${boyutMetni(e.size)}); sınır ${boyutMetni(SORGU_DOSYA_SINIRI)}.`)
        const r = await dosyaGonder(kod, f.name, e.blob)
        if (r.ok) { n++; guncelle(r.veri) } else h.push(`"${f.name}": ${r.message}`)
      } catch (x) { h.push(x instanceof Error ? x.message : `"${f.name}" gönderilemedi.`) }
    }
    setMesgul(null); setHatalar(h); if (n) setBilgi(`${n} dosya bilirkişiye iletildi.`)
    if (dosya.current) dosya.current.value = ''
  }
  const kapali = !onay || !!mesgul
  return (
    <section className="kart space-y-3 p-5" data-testid="sorgu-ekleme">
      <h2 className="font-semibold text-lacivert">Bilgi ya da belge ekleyin</h2>
      {!s.eklemeAcik ? <p className="text-sm text-gri">Rapor tamamlandığı için ekleme kapandı.</p> : <>
        <p className="text-sm">İsterseniz kazayla ilgili açıklama, fotoğraf ya da PDF belge gönderebilirsiniz. Bilirkişi inceler ve uygun görürse dosyaya alır. Gönderdiğinizi sonradan silemez ya da değiştiremezsiniz.</p>
        <label className="flex cursor-pointer items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={onay} onChange={(e) => setOnay(e.target.checked)} /><span>Aşağıdaki aydınlatma metnini okudum.</span></label>
        <Field label="Açıklama" hint={`${metin.length}/${NOT_SINIRI} karakter · ${s.kalan.not} açıklama hakkınız kaldı`}><TextArea value={metin} onChange={(v) => setMetin(v.slice(0, NOT_SINIRI))} rows={4} disabled={s.kalan.not === 0} /></Field>
        <button type="button" className="btn-primary" disabled={kapali || !metin.trim() || s.kalan.not === 0} onClick={() => void yaz()}>Açıklamayı gönder</button>
        <Field label="Fotoğraf ya da PDF" hint={`Dosya başına en çok ${boyutMetni(SORGU_DOSYA_SINIRI)} · ${s.kalan.dosya} dosya hakkınız kaldı`}>
          <input ref={dosya} type="file" multiple accept="image/*,application/pdf" className="block w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-lacivert/30 file:bg-white file:px-3 file:font-semibold file:text-lacivert disabled:opacity-50" disabled={kapali || s.kalan.dosya === 0} onChange={(e) => { const l = Array.from(e.target.files ?? []); if (l.length) void yukle(l) }} />
        </Field>
      </>}
      {mesgul && <p role="status" className="text-sm text-camgobegi">{mesgul}</p>}
      {bilgi && <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{bilgi}</p>}
      {hatalar.length > 0 && <ul role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{hatalar.map((h, i) => <li key={i}>{h}</li>)}</ul>}
      {s.gonderiler.length > 0 && <div><div className="etiket">Gönderdikleriniz</div><ul className="mt-1 divide-y divide-krem-200 text-sm">{s.gonderiler.map((g, i) => (
        <li key={i} className="py-1.5"><span className="text-xs text-gri">{gun(g.tarih)}</span><p className="whitespace-pre-line break-words">{g.metin ?? g.ad}</p></li>
      ))}</ul></div>}
    </section>
  )
}
