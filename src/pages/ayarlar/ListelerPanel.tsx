/** Ayarlar › Listeler: seçenek listeleri ekranda göründükleri yere göre; alan adıyla ya da içindeki seçenekle aranır (lib/listeKatalogu). */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FACTOR_BY_ID } from '@/content'
import { aramaAnahtari, duzenliKart, etkisizDegisiklikler, listeAra, kartListeKimligi, listeKatalogu, siniflariYaz, type ListeKaydi } from '@/lib/listeKatalogu'
import { baslikAnahtari, baslikYaz, blokBasligi } from '@/lib/istatistikMetinleri'
import { kardesListeler, kusurYaz } from '@/lib/kusurMetinleri'
import type { Settings } from '@/store/settingsStore'
import { cn } from '@/ui/cn'
import { ElleEklenenlerPaneli, KartListeleri } from './KartListeleri'
import { Badge, TextArea } from '@/ui/primitives'

type Guncelle = (p: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
interface Satir { ad: string; kod?: string; aciklama?: string; grup?: string; row?: number }

export function ListelerPanel({ settings, update }: { settings: Settings; update: Guncelle }) {
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState('')
  const [yalnizDegisen, setYalnizDegisen] = useState(false)
  const katalog = useMemo(() => listeKatalogu(settings), [settings])
  const etkisiz = useMemo(() => etkisizDegisiklikler(settings, katalog), [settings, katalog])
  const sonuc = useMemo(() => listeAra(yalnizDegisen ? katalog.filter((k) => k.degisti) : katalog, q), [katalog, q, yalnizDegisen])
  const secili = katalog.find((k) => k.id === sp.get('liste'))
  const sec = (id: string) => setSp({ liste: id }, { replace: true })
  const bolumler = [...new Set(sonuc.map((x) => x.kayit.bolum))]
  const degisen = katalog.filter((k) => k.degisti).length
  const ara = useRef<HTMLInputElement>(null)
  const sag = useRef<HTMLElement>(null)
  useEffect(() => { if (!sp.get('liste')) ara.current?.focus(); else sag.current?.scrollIntoView({ block: 'nearest' }) }, [sp])
  return (
    <div className="space-y-3" data-testid="listeler">
      <div className="kart p-4">
        <label className="block"><span className="mb-1 block text-sm font-semibold text-lacivert">Hangi seçenekleri değiştirmek istiyorsunuz?</span>
          <input ref={ara} className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Alanın adını ya da içindeki bir seçeneği yazın: meslek, yol tipi, Ortaokul, asfalt…" aria-label="Liste ara" /></label>
        <p className="mt-1.5 text-[11px] text-gri">Daha kısa yol: formda ya da kartta değiştirmek istediğiniz alanın yanındaki <b>✎</b> işaretine basın, doğrudan o liste açılır.
          {degisen > 0 && <> · <button type="button" aria-pressed={yalnizDegisen} className="text-camgobegi hover:underline" onClick={() => setYalnizDegisen((v) => !v)}>{yalnizDegisen ? 'Hepsini göster' : `Yalnız değiştirdiklerim (${degisen})`}</button></>}</p>
      </div>
      {etkisiz.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" data-testid="etkisiz-listeler">
          <b>Hiçbir ekranda görünmeyen {etkisiz.length} değişikliğiniz var.</b> Bunlar eskiden burada duran, ama formların kullanmadığı kopya listelerde yapılmış.
          {etkisiz.map((x) => (
            <div key={x.id} className="mt-2 flex flex-wrap items-center gap-2 border-t border-amber-200 pt-2 text-xs">
              <span className="min-w-0 flex-1">{x.ogeler.filter((o) => o.trim()).slice(0, 5).join(', ')}{x.ogeler.length > 5 ? `… (${x.ogeler.length} öğe)` : ''}{x.ikiz && <> → asıl liste: <b>{x.ikiz.ad}</b></>}</span>
              {x.ikiz && <button type="button" className="btn-primary !py-1 text-xs" onClick={() => { if (x.ikiz!.degisti && !confirm(`«${x.ikiz!.ad}» listesinde de değişikliğiniz var; üzerine yazılsın mı?`)) return; update((s) => { const o = { ...s.listOverrides, [x.ikiz!.id]: x.ogeler }; delete o[x.id]; return { listOverrides: o } }); sec(x.ikiz!.id) }}>Asıl listeye aktar</button>}
              <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => update((s) => { const o = { ...s.listOverrides }; delete o[x.id]; return { listOverrides: o } })}>Bu değişikliği sil</button>
            </div>
          ))}
        </div>
      )}
      <ElleEklenenlerPaneli settings={settings} update={update} />
      <div className="grid items-start gap-4 lg:grid-cols-[340px_1fr]">
        <aside className="kart scroll-thin max-h-[70vh] overflow-y-auto p-2 text-sm max-lg:max-h-[45vh]" data-testid="liste-katalogu">
          {bolumler.map((b) => {
            const xs = sonuc.filter((x) => x.kayit.bolum === b)
            return (
              <details key={`${b}|${q ? 1 : 0}`} open={!!q || yalnizDegisen || xs.some((x) => x.kayit.id === secili?.id) || b === 'Giriş ve Kapak'} className="mb-1">
                <summary className="etiket cursor-pointer rounded px-1.5 py-1.5 hover:bg-krem">{b} <span className="font-normal">({xs.length})</span></summary>
                {xs.map(({ kayit: k, oge }) => (
                  <button key={k.id} type="button" aria-current={secili?.id === k.id} onClick={() => sec(k.id)} className={cn('block w-full rounded px-2 py-1.5 text-left max-sm:min-h-11', secili?.id === k.id ? 'bg-camgobegi-100' : 'hover:bg-krem')}>
                    <span className="font-medium text-lacivert">{k.ad}</span>{k.degisti && <Badge tone="altin" className="ml-1.5">değişti</Badge>}
                    <span className="block truncate text-[11px] text-gri">{oge ? <>içinde: <b className="text-lacivert">{oge}</b></> : k.ogeler.slice(0, 4).join(', ') || '—'}</span>
                  </button>
                ))}
              </details>
            )
          })}
          {!sonuc.length && <p className="p-2 text-sm text-gri">«{q}» hiçbir alanda ya da seçenekte geçmiyor. Daha kısa yazmayı deneyin. Kart metinleri Bilgi Bankası sekmesindedir.</p>}
        </aside>
        <section ref={sag} className="kart p-4" data-testid="liste-duzenle">
          {secili?.kart ? <KartListeleri key={secili.id} k={secili} settings={settings} update={update} /> : secili ? <ListeDuzenle key={secili.id} k={secili} settings={settings} update={update} /> : <p className="py-10 text-center text-sm text-gri">Yukarıya yazarak arayın ya da soldan bir alan seçin.</p>}
        </section>
      </div>
    </div>
  )
}

function ListeDuzenle({ k, settings, update }: { k: ListeKaydi; settings: Settings; update: Guncelle }) {
  const [toplu, setToplu] = useState(false)
  const [suz, setSuz] = useState('')
  const [yeni, setYeni] = useState('')
  const kart = FACTOR_BY_ID.get(k.id) ?? settings.customFactors.find((f) => f.id === k.id)
  const st = k.tur === 'sinif' && kart ? duzenliKart(settings, kart).st02! : null
  const satirlar: Satir[] = st ? st.siniflar : (settings.listOverrides[k.id] ?? k.ogeler).map((ad) => ({ ad }))
  const yaz = (xs: Satir[]) => update((s) => st
    ? siniflariYaz(s, k.id, xs.map((x) => ({ kod: x.kod ?? '', ad: x.ad, aciklama: x.aciklama ?? '', grup: x.grup ?? '', row: x.row ?? 0 })) as typeof st.siniflar)
    : k.kusur ? { listOverrides: kusurYaz(s.listOverrides, k.id, xs.map((x) => x.ad)) }
    : { listOverrides: { ...s.listOverrides, [k.id]: xs.map((x) => x.ad) } })
  const degis = (i: number, p: Partial<Satir>) => yaz(satirlar.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const tasi = (i: number, y: number) => { const xs = [...satirlar]; [xs[i], xs[y]] = [xs[y], xs[i]]; yaz(xs) }
  const tekrar = !!yeni.trim() && satirlar.some((x) => aramaAnahtari(x.ad.trim()) === aramaAnahtari(yeni.trim()))
  const ekle = () => { if (!yeni.trim() || tekrar) return; yaz([...satirlar, { ad: yeni.trim(), grup: st?.kademeli ? satirlar.at(-1)?.grup : '' }]); setYeni(''); setSuz('') }
  const sifirla = () => { if (confirm(`«${k.ad}» listesindeki değişiklikleriniz silinip ilk hâline dönülsün mü?`)) update((s) => { if (st) return siniflariYaz(s, k.id, undefined); const o = { ...s.listOverrides }; delete o[k.id]; if (!k.blok) return { listOverrides: o }; const t = { ...s.textOverrides }; delete t[baslikAnahtari(k.blok.id)]; return { listOverrides: o, textOverrides: t } }) }
  const gorunen = satirlar.map((x, i) => ({ x, i })).filter(({ x }) => !suz.trim() || aramaAnahtari(x.ad).includes(aramaAnahtari(suz.trim())))
  const inp = 'input !px-2 !py-1 !text-sm'
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="text-lg font-semibold text-lacivert">{k.ad} {k.degisti && <Badge tone="altin">değişti</Badge>}</h3>
          <p className="text-xs text-gri">Göründüğü yer: {k.yerler.map((y, i) => <span key={i}>{i > 0 && ' · '}{y.to ? <Link className="text-camgobegi hover:underline" to={y.to}>{y.ad}</Link> : y.ad}</span>)}</p></div>
        {k.degisti && !k.to && <button type="button" className="btn-ghost !py-1 text-xs text-red-700" onClick={sifirla}>Varsayılana dön</button>}
      </div>
      {k.kusur?.taraf && <TarafSekmeleri k={k} settings={settings} />}
      {k.blok && <BlokBasligi k={k} settings={settings} update={update} />}
      {k.uyari && <p className="mt-2 rounded bg-amber-50 px-2 py-1.5 text-xs text-amber-900">{k.uyari}</p>}
      {k.to ? <>
        <p className="mt-3 text-sm">{k.tur === 'kart' ? 'Bu kartın seçeneklerine açıklama ve durum metinleri bağlıdır; birlikte düzenlenir.' : 'Bunlar kendi sekmesinde düzenlenir.'}</p>
        <Link className="btn-primary mt-2 inline-flex" to={k.to}>Düzenlemeye git →</Link>
        {k.ogeler.length > 0 && <ul className="scroll-thin mt-3 max-h-[45vh] list-disc overflow-y-auto pl-5 text-sm text-gri">{k.ogeler.map((o) => <li key={o}>{o}</li>)}</ul>}
      </> : k.kusur?.satirlar ? <SatirliMetinler k={k} settings={settings} update={update} /> : toplu ? <>
        <TextArea aria-label="Toplu düzenleme" value={satirlar.map((x) => x.ad).join('\n')} onChange={(v) => yaz(v.split('\n').map((ad) => ({ ad })))} className="mt-3 !min-h-[45vh] !text-sm" />
        <div className="mt-1 flex justify-between text-[11px] text-gri"><span>Her satır bir seçenek. Excel'den kopyalayıp yapıştırabilirsiniz.</span><button type="button" className="text-camgobegi hover:underline" onClick={() => { yaz(satirlar.filter((x) => x.ad.trim())); setToplu(false) }}>Tek tek düzenlemeye dön</button></div>
      </> : <>
        <div className="mt-3 flex gap-2">
          <input className={inp} value={yeni} onChange={(e) => setYeni(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ekle() } }} placeholder="Yeni seçenek yazın…" aria-label="Yeni seçenek" />
          <button type="button" className="btn-primary shrink-0 whitespace-nowrap !py-1" disabled={!yeni.trim() || tekrar} onClick={ekle}>+ Ekle</button>
        </div>
        {tekrar && <p className="mt-1 text-xs text-amber-800">Bu seçenek listede zaten var.</p>}
        <div className="mb-1 mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gri">
          <span>{satirlar.length} seçenek{satirlar.length > 12 && <input className="input ml-2 !inline-block !w-44 !px-2 !py-0.5 !text-xs" value={suz} onChange={(e) => setSuz(e.target.value)} placeholder="Bu listede ara…" aria-label="Bu listede ara" />}</span>
          {!st && <button type="button" className="text-camgobegi hover:underline" onClick={() => setToplu(true)}>Toplu düzenle / yapıştır</button>}
        </div>
        <ol className="scroll-thin max-h-[52vh] overflow-y-auto rounded-lg border border-krem-200" data-testid="liste-satirlari">
          {gorunen.map(({ x, i }) => (
            <li key={i} className="flex items-start gap-1.5 border-t border-krem-200 p-1.5 first:border-t-0">
              <span className="w-6 shrink-0 pt-1.5 text-right text-[11px] text-gri">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex gap-1.5"><input className={cn(inp, !x.ad.trim() && '!border-amber-400')} value={x.ad} onChange={(e) => degis(i, { ad: e.target.value })} aria-label={`${i + 1}. seçenek`} placeholder="(boş — listede görünmez)" />
                  {st?.kademeli && <input className={cn(inp, '!w-32')} value={x.grup ?? ''} onChange={(e) => degis(i, { grup: e.target.value })} aria-label={`${i + 1}. seçeneğin grubu`} placeholder={st.kademeli} title={st.kademeli} />}</div>
                {st && <textarea className="input !px-2 !py-1 !text-xs" rows={x.aciklama && x.aciklama.length > 110 ? 3 : 1} value={x.aciklama ?? ''} onChange={(e) => degis(i, { aciklama: e.target.value })} aria-label={`${i + 1}. seçeneğin açıklaması`} placeholder="Seçilince kartta ve raporda çıkan açıklama" />}
              </div>
              <div className="flex shrink-0 text-gri"><button type="button" className="px-1.5 py-1 hover:text-lacivert disabled:opacity-25 max-sm:min-h-11" disabled={i === 0} aria-label="Yukarı taşı" onClick={() => tasi(i, i - 1)}>↑</button><button type="button" className="px-1.5 py-1 hover:text-lacivert disabled:opacity-25 max-sm:min-h-11" disabled={i === satirlar.length - 1} aria-label="Aşağı taşı" onClick={() => tasi(i, i + 1)}>↓</button><button type="button" className="px-1.5 py-1 hover:text-red-700 max-sm:min-h-11" aria-label={`${x.ad || 'Boş satır'} sil`} onClick={() => yaz(satirlar.filter((_, j) => j !== i))}>×</button></div>
            </li>
          ))}
          {!gorunen.length && <li className="p-3 text-center text-sm text-gri">{satirlar.length ? 'Eşleşen seçenek yok.' : 'Liste boş.'}</li>}
        </ol>
      </>}
      {!k.to && <p className="mt-2 text-[11px] text-gri">Değişiklik bu tarayıcıda hemen görünür; bütün kullanıcılara gitmesi için yukarıdan <b>Yayınla</b>.{!k.kusur?.satirlar && ' Silinen ya da adı değişen bir seçenek, daha önce seçildiği dosyalarda olduğu gibi kalır.'}{st && <> Bu kartın <Link className="text-camgobegi hover:underline" to={`/ayarlar/listeler?liste=${encodeURIComponent(kartListeKimligi(k.id))}`}>tespit, inceleme, tedbir ve delil listeleri</Link>.</>}</p>}
    </div>
  )
}

/** Kurumlar'dan Kusur Oranları'na kadarki bölüm metinleri: aynı listenin sürücü, yaya, yolcu, kurum ve kuruluş karşılıkları arasında geçiş */
function TarafSekmeleri({ k, settings }: { k: ListeKaydi; settings: Settings }) {
  return (
    <div className="seg mt-3 !flex-wrap" role="tablist" aria-label="Taraf" data-testid="taraf-sekmeleri">
      {kardesListeler(k.kusur!).map((x) => <Link key={x.id} role="tab" aria-selected={x.id === k.id} to={`/ayarlar/listeler?liste=${encodeURIComponent(x.id)}`} replace
        className={cn('rounded px-2.5 py-1 text-xs max-sm:py-2', x.id === k.id ? 'bg-lacivert text-white' : 'text-lacivert hover:bg-krem')}>{x.ad.split(' — ').at(-1)}{settings.listOverrides[x.id] && ' •'}</Link>)}
    </div>
  )
}

/** Satır sayısı sabit metinler (soru, manevra, puan adı, başlık): yalnız yazı değişir, boş satır varsayılana döner */
function SatirliMetinler({ k, settings, update }: { k: ListeKaydi; settings: Settings; update: Guncelle }) {
  const l = k.kusur!, satirlar = l.satirlar!
  const metinler = l.varsayilan.map((v, i) => settings.listOverrides[l.id]?.[i] ?? v)
  const yaz = (i: number, v: string) => update((s) => ({ listOverrides: kusurYaz(s.listOverrides, l.id, l.varsayilan.map((d, j) => (j === i ? v.replace(/\s*\n\s*/g, ' ') : s.listOverrides[l.id]?.[j] ?? d))) }))
  return (
    <ol className="mt-3 space-y-2" data-testid="liste-satirlari">
      {satirlar.map((x, i) => {
        const farkli = metinler[i] !== l.varsayilan[i], uzun = Math.max(metinler[i].length, l.varsayilan[i].length)
        return (
          <li key={x.anahtar} className="rounded-lg border border-krem-200 p-2">
            <div className="mb-1 flex items-center justify-between gap-2 text-xs"><b className="text-lacivert">{x.etiket}</b>
              {farkli && <button type="button" className="text-camgobegi hover:underline" onClick={() => yaz(i, l.varsayilan[i])}>Varsayılan metin</button>}</div>
            <textarea className="input !px-2 !py-1 !text-sm" rows={Math.min(8, Math.ceil(uzun / 65))} value={metinler[i]} placeholder={l.varsayilan[i]} onChange={(e) => yaz(i, e.target.value)} aria-label={x.etiket} />
          </li>
        )
      })}
    </ol>
  )
}

/** İstatistik metin bloğunun başlığı: boş ya da varsayılanla aynı bırakılırsa değişiklik kalkar */
function BlokBasligi({ k, settings, update }: { k: ListeKaydi; settings: Settings; update: Guncelle }) {
  const b = k.blok!
  const [v, setV] = useState(() => blokBasligi(b, settings.textOverrides))
  const ozel = settings.textOverrides[baslikAnahtari(b.id)] !== undefined
  const kutu = useRef<HTMLInputElement>(null)
  // "Varsayılana dön" ya da geri alma: yazı kutusu varsayılan ada döner (yazarken kutuya dokunulmaz)
  useEffect(() => { if (!ozel && document.activeElement !== kutu.current) setV(b.title) }, [ozel, b.title])
  return (
    <label className="mt-3 block" data-testid="blok-basligi">
      <span className="etiket">Blok başlığı</span>
      <input ref={kutu} className="input mt-0.5 !px-2 !py-1 !text-sm" value={v} placeholder={b.title} aria-label="Blok başlığı"
        onChange={(e) => { setV(e.target.value); update((s) => ({ textOverrides: baslikYaz(s.textOverrides, b, e.target.value) })) }}
        onBlur={() => setV(blokBasligi(b, settings.textOverrides))} />
      <span className="mt-0.5 block text-[11px] text-gri">İstatistik sayfasında bloğun üstünde görünen ad.{ozel ? <> Varsayılan: <b>{b.title}</b>. Boş bırakırsanız varsayılana döner.</> : ' Boş bırakırsanız varsayılan ad kalır.'}</span>
    </label>
  )
}
