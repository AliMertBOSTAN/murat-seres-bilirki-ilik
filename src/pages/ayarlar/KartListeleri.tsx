/** Ayarlar › Listeler: bir kartın 6–9. bölüm listeleri (tek tek ya da toplu) ve bilirkişilerin elle ekledikleri. */
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ALL_FACTORS, effectiveEvidenceCodes, FACTOR_BY_ID } from '@/content'
import { BOLUM_ADI, KART_BOLUMLERI, kartListesi, kartListesiDegisti, kartListesiYaz, topluMetin, topluOku, type KartBolumu, type KartSatiri } from '@/lib/kartListeleri'
import { aramaAnahtari, duzenliKart, type ListeKaydi } from '@/lib/listeKatalogu'
import { metinAnahtari, ortakListedenSil, tumKayitlar, type OrtakKayit } from '@/lib/ortakListe'
import type { FactorDef } from '@/engine/types'
import type { Settings } from '@/store/settingsStore'
import { cn } from '@/ui/cn'
import { Badge, Segmented, TextArea } from '@/ui/primitives'

type Guncelle = (p: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const inp = 'input !px-2 !py-1 !text-sm'
const kartBul = (settings: Settings, id: string): FactorDef | undefined => FACTOR_BY_ID.get(id) ?? ALL_FACTORS.find((f) => f.id === id) ?? settings.customFactors.find((f) => f.id === id)

export function KartListeleri({ k, settings, update }: { k: ListeKaydi; settings: Settings; update: Guncelle }) {
  const [sp, setSp] = useSearchParams()
  const id = k.kart!, paket = kartBul(settings, id)!
  const b = sp.get('bolum')
  const bolum: KartBolumu = KART_BOLUMLERI.find((x) => x === b) ?? 'tespit'
  return (
    <div data-testid="kart-listeleri">
      <h3 className="text-lg font-semibold text-lacivert">{k.ad} {k.degisti && <Badge tone="altin">değişti</Badge>}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5" role="tablist" aria-label="Kart bölümü">
        {KART_BOLUMLERI.map((x) => (
          <button key={x} type="button" role="tab" aria-selected={bolum === x} onClick={() => setSp({ liste: k.id, bolum: x }, { replace: true })}
            className={cn('rounded-full border px-3 py-1 text-xs font-medium', bolum === x ? 'border-lacivert bg-lacivert text-white' : 'border-krem-200 bg-white text-lacivert hover:border-camgobegi')}>
            {BOLUM_ADI[x]}{kartListesiDegisti(settings, id, x) && ' •'}
          </button>
        ))}
      </div>
      {bolum === 'delil' && !paket.st02
        ? <p className="mt-3 text-sm">Bu kartın kendi delil listesi yok; kodları aşağıdaki genel listeden gelir.</p>
        : <BolumListesi key={`${id}|${bolum}`} paket={paket} bolum={bolum} settings={settings} update={update} />}
      {bolum === 'delil' && <GenelKodlar id={id} settings={settings} />}
      {(bolum === 'tespit' || bolum === 'tedbir') && <ElleEklenenler settings={settings} update={update} kart={id} tur={bolum} />}
    </div>
  )
}

function BolumListesi({ paket, bolum, settings, update }: { paket: FactorDef; bolum: KartBolumu; settings: Settings; update: Guncelle }) {
  const delil = bolum === 'delil', kodlu = !!paket.st02
  const satirlar = kartListesi(duzenliKart(settings, paket), bolum)
  // ilk: açıldığı andaki liste; yazarken bozulup düzelen satır paketteki yerini korusun
  const [toplu, setToplu] = useState<{ metin: string; ilk: KartSatiri[] } | null>(null)
  const [yeni, setYeni] = useState<KartSatiri>({ kod: '', metin: '', kaynak: '', row: 0 })
  const yaz = (xs: KartSatiri[] | undefined) => update((s) => kartListesiYaz(s, paket, bolum, xs))
  const degis = (i: number, p: Partial<KartSatiri>) => yaz(satirlar.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const tasi = (i: number, y: number) => { const xs = [...satirlar]; [xs[i], xs[y]] = [xs[y], xs[i]]; yaz(xs) }
  const a = (s: string | undefined) => aramaAnahtari((s ?? '').trim())
  /** Aynı kod iki maddede olursa kartta birini işaretlemek ötekini de işaretler */
  const kodVar = (kod: string, haric = -1) => !!kod.trim() && satirlar.some((x, j) => j !== haric && a(x.kod) === a(kod))
  const tekrar = kodVar(yeni.kod) ? 'Bu kod listede zaten var.' : yeni.metin.trim() && !delil && satirlar.some((x) => a(x.metin) === a(yeni.metin)) ? 'Bu madde listede zaten var.' : ''
  const ekle = () => { if (!yeni.metin.trim() || tekrar) return; yaz([...satirlar, { kod: yeni.kod.trim(), metin: yeni.metin.trim(), kaynak: yeni.kaynak?.trim(), row: 0 }]); setYeni({ kod: '', metin: '', kaynak: '', row: 0 }) }
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); ekle() } }
  const metinAdi = delil ? 'İnceleme alanı' : 'Metin'
  const cakisan = satirlar.filter((x, i) => kodVar(x.kod, i)).map((x) => x.kod)
  return (
    <div className="mt-3">
      {bolum === 'inceleme' && <p className="rounded bg-amber-50 px-2 py-1.5 text-xs text-amber-900">{kodlu ? 'Bu seçim rapora yazılır, kartın durumunu değiştirmez. Modül önerileri maddeyi koduyla bulur; kodu değiştirmek yerine metni düzenleyin.' : 'Bu seçim rapora yazılır, kartın durumunu değiştirmez. «Aranmadı» maddesini silmeyin: kartın raporda kısa mı tam mı yazılacağı ona bakar.'}</p>}
      {toplu !== null ? <>
        <TextArea aria-label="Toplu düzenleme" value={toplu.metin} onChange={(v) => { setToplu({ ...toplu, metin: v }); yaz(topluOku(v, bolum, toplu.ilk)) }} className="mt-3 !min-h-[40vh] !text-sm" />
        <div className="mt-1 flex flex-wrap justify-between gap-2 text-[11px] text-gri"><span>Her satır bir madde. {delil ? 'Sütunlar: kod | inceleme alanı | kaynak.' : kodlu ? 'Kod varsa başa yazın: kod | metin.' : ''} Excel'den sütunlarıyla kopyalayıp yapıştırabilirsiniz.</span><button type="button" className="text-camgobegi hover:underline" onClick={() => setToplu(null)}>Tek tek düzenlemeye dön</button></div>
      </> : <>
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          {kodlu && <input className={cn(inp, 'sm:!w-36')} value={yeni.kod} onChange={(e) => setYeni({ ...yeni, kod: e.target.value })} onKeyDown={enter} placeholder="Kod (isteğe bağlı)" aria-label="Yeni maddenin kodu" />}
          <input className={inp} value={yeni.metin} onChange={(e) => setYeni({ ...yeni, metin: e.target.value })} onKeyDown={enter} placeholder={delil ? 'Yeni inceleme alanı yazın…' : 'Yeni madde yazın…'} aria-label="Yeni madde" />
          {delil && <input className={cn(inp, 'sm:!w-44')} value={yeni.kaynak} onChange={(e) => setYeni({ ...yeni, kaynak: e.target.value })} onKeyDown={enter} placeholder="Kaynak" aria-label="Yeni maddenin kaynağı" />}
          <button type="button" className="btn-primary shrink-0 whitespace-nowrap !py-1" disabled={!yeni.metin.trim() || !!tekrar} onClick={ekle}>+ Ekle</button>
        </div>
        {tekrar && <p className="mt-1 text-xs text-amber-800">{tekrar}</p>}
        <div className="mb-1 mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gri">
          <span>{satirlar.length} madde</span>
          <span className="flex gap-3">
            {kartListesiDegisti(settings, paket.id, bolum) && <button type="button" className="text-red-700 hover:underline" onClick={() => { if (confirm(`«${BOLUM_ADI[bolum]}» listesindeki değişiklikleriniz silinip ilk hâline dönülsün mü?`)) yaz(undefined) }}>Varsayılana dön</button>}
            <button type="button" className="text-camgobegi hover:underline" onClick={() => setToplu({ metin: topluMetin(satirlar, bolum), ilk: satirlar })}>Toplu düzenle / yapıştır</button>
          </span>
        </div>
        <ol className="scroll-thin max-h-[52vh] overflow-y-auto rounded-lg border border-krem-200" data-testid="kart-liste-satirlari">
          {satirlar.map((x, i) => (
            <li key={i} className="flex items-start gap-1.5 border-t border-krem-200 p-1.5 first:border-t-0">
              <span className="w-6 shrink-0 pt-1.5 text-right text-[11px] text-gri">{i + 1}</span>
              <div className="flex min-w-0 flex-1 flex-wrap gap-1.5 sm:flex-nowrap">
                {kodlu && <input className={cn(inp, 'font-mono !text-xs sm:!w-36', kodVar(x.kod, i) && '!border-amber-400')} value={x.kod} onChange={(e) => degis(i, { kod: e.target.value })} aria-label={`${i + 1}. maddenin kodu`} placeholder="kod" />}
                <input className={cn(inp, !x.metin.trim() && '!border-amber-400')} value={x.metin} onChange={(e) => degis(i, { metin: e.target.value })} aria-label={`${i + 1}. madde: ${metinAdi.toLocaleLowerCase('tr-TR')}`} title={x.metin} placeholder="(boş — kartta görünmez)" />
                {delil && <input className={cn(inp, 'sm:!w-44')} value={x.kaynak ?? ''} onChange={(e) => degis(i, { kaynak: e.target.value })} aria-label={`${i + 1}. maddenin kaynağı`} placeholder="kaynak" />}
              </div>
              <div className="flex shrink-0 text-gri">
                <button type="button" className="px-1.5 py-1 hover:text-lacivert disabled:opacity-25 max-sm:min-h-11" disabled={i === 0} aria-label={`${i + 1}. maddeyi yukarı taşı`} onClick={() => tasi(i, i - 1)}>↑</button>
                <button type="button" className="px-1.5 py-1 hover:text-lacivert disabled:opacity-25 max-sm:min-h-11" disabled={i === satirlar.length - 1} aria-label={`${i + 1}. maddeyi aşağı taşı`} onClick={() => tasi(i, i + 1)}>↓</button>
                <button type="button" className="px-1.5 py-1 hover:text-red-600 max-sm:min-h-11" aria-label={`${i + 1}. maddeyi sil`} onClick={() => yaz(satirlar.filter((_, j) => j !== i))}>✕</button>
              </div>
            </li>
          ))}
          {!satirlar.length && <li className="p-3 text-center text-sm text-gri">Bu kartta hazır madde yok.</li>}
        </ol>
      </>}
      {cakisan.length > 0 && <p className="mt-1 text-xs text-amber-800">Aynı kod birden çok maddede: {[...new Set(cakisan)].join(', ')}. Kartta biri işaretlenince öteki de işaretlenir; kodları ayırın.</p>}
      <p className="mt-2 text-[11px] text-gri">Değişiklik bu tarayıcıda hemen görünür; bütün kullanıcılara gitmesi için yukarıdan <b>Yayınla</b>. Silinen ya da adı değişen madde, daha önce seçildiği dosyalarda olduğu gibi kalır.</p>
    </div>
  )
}

/** Bu karta bağlı genel delil kodları (Ayarlar › Delil Kodları) */
function GenelKodlar({ id, settings }: { id: string; settings: Settings }) {
  const kodlar = effectiveEvidenceCodes(settings).filter((c) => c.kartlar.includes(id))
  return (
    <section className="mt-4 rounded-lg border border-krem-200 p-3" data-testid="genel-kodlar">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold text-lacivert">Bu kartta da görünen genel delil kodları ({kodlar.length})</h4>
        <Link className="btn-outline !py-1 text-xs" to={`/ayarlar/delil?kart=${encodeURIComponent(id)}`}>Genel kodları düzenle ya da ekle →</Link></div>
      {kodlar.length > 0 && <ul className="scroll-thin mt-2 max-h-48 space-y-0.5 overflow-y-auto text-xs">{kodlar.map((c) => <li key={c.kod}><span className="mr-1.5 font-mono text-gri">{c.kod}</span>{c.ad}</li>)}</ul>}
    </section>
  )
}

/** Elle eklenenleri kimin gördüğü (yönetici ayarı) ve bütün kartlardaki kayıtlar */
export function ElleEklenenlerPaneli({ settings, update }: { settings: Settings; update: Guncelle }) {
  const [acik, setAcik] = useState(false)
  const ozel = settings.elleEklenenler === 'ozel'
  return (
    <div className="kart p-4" data-testid="elle-eklenenler-ayari">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-lacivert">Kartlarda elle eklenen tespit ve tedbirleri kim görsün?</h3>
        <Segmented options={['ortak', 'ozel'] as ('ortak' | 'ozel')[]} value={settings.elleEklenenler} onChange={(v) => v && update({ elleEklenenler: v })} labels={{ ortak: 'Herkes', ozel: 'Yalnız ekleyen' }} />
      </div>
      <p className="mt-1.5 text-[11px] text-gri">{ozel
        ? 'Herkesin elle eklediği kendine özeldir: sonraki dosyalarında yalnız kendisi görür. Beğendiklerinizi aşağıdan sisteme ekleyebilirsiniz.'
        : 'Birinin eklediği kayıt o kartın listesinde bütün bilirkişilere çıkar. Kapalıyken eklenmiş özel kayıtlar yine yalnız ekleyenindir.'} Ayar <b>Yayınla</b> ile geçerli olur; dosyalardaki seçimleri değiştirmez.</p>
      <button type="button" className="mt-2 text-xs text-camgobegi hover:underline" aria-expanded={acik} onClick={() => setAcik((v) => !v)}>{acik ? '▾ Elle eklenenleri gizle' : '▸ Bütün kartlarda elle eklenenleri göster'}</button>
      {acik && <ElleEklenenler settings={settings} update={update} />}
    </div>
  )
}

export function ElleEklenenler({ settings, update, kart, tur }: { settings: Settings; update: Guncelle; kart?: string; tur?: 'tespit' | 'tedbir' }) {
  const [kayitlar, setKayitlar] = useState<OrtakKayit[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const yukle = async () => { const r = await tumKayitlar(); if (typeof r === 'string') setHata(r); else { setHata(null); setKayitlar(r) } }
  useEffect(() => { void yukle() }, [])
  const satirlar = useMemo(() => {
    const kartlar = new Map<string, { def: FactorDef; ad: string; var: Record<'tespit' | 'tedbir', Set<string>> } | null>()
    const bul = (id: string) => {
      if (!kartlar.has(id)) {
        const p = kartBul(settings, id), def = p && duzenliKart(settings, p)
        const kume = (b: 'tespit' | 'tedbir') => new Set(kartListesi(def!, b).map((x) => metinAnahtari(x.metin)))
        kartlar.set(id, p && def ? { def: p, ad: def.title, var: { tespit: kume('tespit'), tedbir: kume('tedbir') } } : null)
      }
      return kartlar.get(id)!
    }
    const s = aramaAnahtari(q.trim())
    return (kayitlar ?? []).filter((x) => (!kart || x.kart === kart) && (!tur || x.tur === tur)).map((x) => { const k = bul(x.kart); return { x, k, sistemde: !!k?.var[x.tur].has(metinAnahtari(x.m)) } })
      .filter(({ x, k }) => !s || aramaAnahtari(`${x.m} ${k?.ad ?? x.kart}`).includes(s))
  }, [kayitlar, settings, kart, tur, q])
  const eklenecek = satirlar.filter((r) => r.k && !r.sistemde)
  const sistemeEkle = (xs: typeof satirlar) => update((s) => xs.reduce((t, r) => {
    const l = kartListesi(duzenliKart(t, r.k!.def), r.x.tur)
    return l.some((y) => metinAnahtari(y.metin) === metinAnahtari(r.x.m)) ? t : { ...t, ...kartListesiYaz(t, r.k!.def, r.x.tur, [...l, { kod: '', metin: r.x.m, row: 0 }]) }
  }, s))
  const sil = async (x: OrtakKayit) => {
    if (!window.confirm(`“${x.m}” elle eklenenler listesinden silinsin mi? ${x.kisi > 1 ? `${x.kisi} kişinin kaydı silinir. ` : ''}Dosyalarda seçilmiş olanlar değişmez.`)) return
    const h = await ortakListedenSil(x.kart, x.tur, x.m, true)
    if (h) setHata(h); else await yukle()
  }
  return (
    <section className={cn('mt-4', kart && 'rounded-lg border border-krem-200 p-3')} data-testid="elle-eklenenler">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {kart && <h4 className="text-sm font-semibold text-lacivert">Bilirkişilerin bu kartta elle ekledikleri{kayitlar && ` (${satirlar.length})`}</h4>}
        {!kart && <input className="input !w-full !px-2 !py-1 !text-xs sm:!w-64" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Metin ya da kart adı ara…" aria-label="Elle eklenenlerde ara" />}
        {eklenecek.length > 1 && <button type="button" className="btn-outline !py-1 text-xs" onClick={() => { if (confirm(`Listelenen ${eklenecek.length} kayıt kartların kendi listesine eklensin mi?`)) sistemeEkle(eklenecek) }}>Hepsini sisteme ekle ({eklenecek.length})</button>}
      </div>
      {hata && <p role="alert" className="mt-2 text-xs text-red-700">⚠ {hata}</p>}
      {!kayitlar && !hata && <p className="mt-2 text-xs text-gri">Yükleniyor…</p>}
      {kayitlar && !satirlar.length && <p className="mt-2 text-xs text-gri">{q ? 'Eşleşen kayıt yok.' : 'Henüz elle eklenen kayıt yok.'}</p>}
      <ul className="scroll-thin mt-2 max-h-[45vh] overflow-y-auto">
        {satirlar.map((r) => (
          <li key={`${r.x.kart}|${r.x.tur}|${r.x.m}`} className="flex flex-wrap items-center gap-2 border-t border-krem-200 py-1.5 text-sm first:border-t-0">
            <div className="min-w-0 flex-1 max-sm:basis-full"><span className="break-words">{r.x.m}</span>
              <span className="block text-[11px] text-gri">{!kart && `${r.k?.ad ?? `${r.x.kart} (kart artık yok)`} › ${BOLUM_ADI[r.x.tur]} · `}{r.x.n} kez · {r.x.kisi} kişi{r.x.ozel && ' · özel'}</span></div>
            {r.sistemde ? <Badge tone="yesil">sistemde</Badge> : r.k && <button type="button" className="btn-outline shrink-0 !py-1 text-xs" onClick={() => sistemeEkle([r])}>Sisteme ekle</button>}
            <button type="button" className="shrink-0 px-2 py-1 text-xs text-gri hover:text-red-600 max-sm:min-h-11" aria-label={`“${r.x.m}” kaydını sil`} onClick={() => void sil(r.x)}>sil</button>
          </li>
        ))}
      </ul>
      {eklenecek.length > 0 && <p className="mt-1 text-[11px] text-gri"><b>Sisteme ekle</b>: kayıt kartın kendi listesine girer; <b>Yayınla</b> dediğinizde herkes görür.</p>}
    </section>
  )
}
