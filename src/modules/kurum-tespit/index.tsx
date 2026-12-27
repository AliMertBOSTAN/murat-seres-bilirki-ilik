/** Kurumlar ve Kuruluşlar: aynı tespit sistemi, iki taraf. Kesim / tesis türü → gerekli kalemler → saha durumu, O × Ş → düzey ve kademe. */
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ModuleDefinition, ModuleManifest } from '../types'
import { newId, type CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore, type Settings } from '@/store/settingsStore'
import { useAuthStore } from '@/store/authStore'
import { useAllResults } from '@/engine/selectors'
import { useRaporBolumu, useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { kusurKimligi, kusurMetni, kusurSozleri } from '@/lib/kusurMetinleri'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { Badge, ComboInput, Empty, Field, PageHeader, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'
import { RaporBloklari } from '../kavsak/ui'
import { bantlar, durumAdlari, esikler, gereklilikAdlari, hesapCumlesi, kademeler, kayitlari, mutalaaMetni, puanHesabi, tespitHesapla, turler, yerlesimDisiMi, type KalemKaydi, type TespitKaydi } from './compute'
import { durumOnerileri, turOnerileri } from './oneri'
import { AyniKurum } from './AyniKurum'
import { kurumAdaylari, type KurumAdayi } from './kaynak'
import { PuanHesabi } from './puan'
import { raporaGirenler, tespitRaporModeli } from './rapor'
import { DURUMLAR, GEREKLILIKLER, TARAF_AYARI, type Durum, type Gereklilik, type TespitTarafi } from './veri'

const BANT_RENK = ['bg-green-50 text-green-800', 'bg-amber-50 text-amber-900', 'bg-orange-100 text-orange-900', 'bg-red-100 text-red-800', 'bg-red-700 text-white']
const DERECE = ['1', '2', '3', '4', '5']

function Kayit({ taraf, r, i, settings, onYaz, onSil }: { taraf: TespitTarafi; r: TespitKaydi; i: number; settings: Settings; onYaz: (p: Partial<TespitKaydi>) => void; onSil: () => void }) {
  const c = useCaseStore((s) => s.caseData), all = useAllResults()
  const [hepsi, setHepsi] = useState(false)
  const a = TARAF_AYARI[taraf], x = tespitHesapla(r, settings, taraf, yerlesimDisiMi(c)), t = turler(settings, taraf), durum = durumAdlari(settings), ger = gereklilikAdlari(settings), b = bantlar(settings), kd = kademeler(settings)
  const kusur = puanHesabi(x, settings, taraf).kusur
  const tur = t.find((y) => y.id === r.tur), e = esikler(settings)
  const yazKalem = (id: string, p: Partial<KalemKaydi>) => {
    const y = { ...(r.kalemler?.[id] ?? {}), ...p }
    for (const k of Object.keys(y) as (keyof KalemKaydi)[]) if (y[k] === undefined || y[k] === '') delete y[k]
    const next = { ...(r.kalemler ?? {}), [id]: y }
    if (!Object.keys(y).length) delete next[id]
    onYaz({ kalemler: next })
  }
  const turler_ = turOnerileri(c, all, settings, taraf).filter((y) => y.tur !== r.tur).slice(0, 3)
  const kapsamda = x.satirlar.filter((y) => y.kapsamda)
  // Durumu girilmiş kaleme öneri yapılmaz; o öneriyi bir kaleme uyguladıysa tamamdır
  const oneriler = tur ? durumOnerileri(c, all, taraf, kapsamda.map((y) => y.k))
    .filter((o) => !Object.values(r.kalemler ?? {}).some((y) => y.kaynak === o.kaynak && y.durum === o.durum))
    .map((o) => ({ ...o, kalemler: o.kalemler.filter((id) => !r.kalemler?.[id]?.durum) })).filter((o) => o.kalemler.length) : []
  const gorunen = hepsi ? x.satirlar : kapsamda
  const sayim = (k: 'toplam' | 'tali' | 'yaya' | 'kaza') => (v: string) => onYaz({ sayim: { ...r.sayim, [k]: v } })
  return (
    <section className="kart mb-5 p-4" data-testid={`tespit-${taraf}-${i}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-lacivert">{r.ad?.trim() || `${i + 1}. ${a.kisi}`}</h2>
        <button type="button" className="btn-ghost text-xs" onClick={onSil}>Sil</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={`${a.kisi} adı`} liste={kusurKimligi('tespit-ad', taraf)}><ComboInput aria-label={`${i + 1}. ${a.kisi} adı`} options={kusurMetni(settings.listOverrides, 'tespit-ad', taraf)} value={r.ad} onChange={(v) => onYaz({ ad: v })} /></Field>
        <Field label="Birim / şube (isteğe bağlı)"><TextInput value={r.birim} onChange={(v) => onYaz({ birim: v })} /></Field>
        <Field label={a.secim} liste={kusurKimligi('tespit-tur', taraf)} hint={tur?.not}><Select aria-label={`${i + 1}. ${a.kisi}: ${a.secim}`} options={t.map((y) => ({ value: y.id, label: y.ad }))} value={r.tur} onChange={(v) => onYaz({ tur: v || undefined })} /></Field>
      </div>
      {turler_.length > 0 && <div className="mt-2 space-y-1 text-xs" data-testid="tur-onerileri">{turler_.map((y) => (
        <p key={y.tur} className="flex flex-wrap items-center gap-2 text-gri"><button type="button" className="btn-outline !py-0.5 text-xs" onClick={() => onYaz({ tur: y.tur })}>{t.find((z) => z.id === y.tur)?.ad}</button><span>Kaynak: {y.kaynak}</span></p>))}</div>}

      {!tur ? <p className="mt-4 rounded-lg bg-krem/60 px-3 py-2 text-sm text-gri">Kalemler {a.secim.toLocaleLowerCase('tr-TR')} seçilince açılır.</p> : <>
        {oneriler.length > 0 && <div className="mt-4 rounded-lg border border-camgobegi/30 bg-camgobegi-100/40 p-3" data-testid="durum-onerileri">
          <h3 className="mb-1 text-sm font-semibold text-lacivert">Kartlardan gelen saha durumları</h3>
          <ul className="space-y-1.5 text-xs">{oneriler.map((o) => {
            const uygula = (id: string) => yazKalem(id, { durum: o.durum, kaynak: o.kaynak }), ad = (id: string) => { const k = kapsamda.find((y) => y.k.id === id)!.k; return `${k.kod} ${k.ad}` }
            return <li key={o.anahtar} className="flex flex-wrap items-center gap-2"><span>{o.kaynak} → <b>{durum[o.durum]}</b></span>
              {o.kalemler.length === 1 ? <button type="button" className="btn-outline !py-0.5 text-xs" onClick={() => uygula(o.kalemler[0])}>{ad(o.kalemler[0])} için uygula</button>
                : <Select className="!w-auto max-w-full !py-0.5 !text-xs" aria-label={`Hangi kalem: ${o.kaynak}`} placeholder="hangi kalem?" options={o.kalemler.map((id) => ({ value: id, label: ad(id) }))} value="" onChange={(v) => v && uygula(v)} />}</li>
          })}</ul>
        </div>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gri" data-testid="tespit-sayac">{x.incelenen} / {x.kapsam} kalem kaydedildi · uygun {x.uygun} · eksik ya da uygunsuz {x.uygunsuz}{x.zorunluBelirsiz ? ` · durumu girilmemiş zorunlu ${x.zorunluBelirsiz}` : ''}</p>
          <span className="flex flex-wrap items-center gap-2"><Toggle checked={hepsi} onChange={setHepsi} label={<span className="text-xs">Kapsam dışı kalemleri de göster</span>} /><ListeBaglantisi liste={kusurKimligi('tespit-durum')} metin="durumlar" /></span>
        </div>
        <div className="tablo-kap mt-2"><table className="w-full min-w-[56rem] text-sm">
          <thead className="text-left text-[11px] uppercase tracking-wider text-gri"><tr><th className="py-1 pr-2">Kod</th><th>İşaret / unsur</th><th>Gereklilik</th><th>Saha durumu</th><th title="Olasılık, 1–5">O</th><th title="Şiddet, 1–5">Ş</th><th className="pr-3">Puan</th><th>Tespit notu</th></tr></thead>
          <tbody>{gorunen.map((y, n) => {
            const paket: Gereklilik = y.k.gereklilik[r.tur!] ?? 'O', aria = `${y.k.kod} ${y.k.ad}`
            return <Fragment key={y.k.id}>
              {(n === 0 || gorunen[n - 1].k.konum !== y.k.konum) && <tr><td colSpan={8} className="bg-krem/60 px-2 py-1 text-[11px] font-semibold text-lacivert">{y.k.konum}</td></tr>}
              <tr className={`border-t border-krem-200 align-top ${y.kapsamda ? '' : 'opacity-60'}`} data-testid={`kalem-${y.k.id}`}>
                <td className="whitespace-nowrap py-1.5 pr-3 font-mono text-xs">{y.k.kod}</td>
                <td className="max-w-64 py-1.5 pr-2"><div>{y.k.ad}</div><div className="text-[11px] text-gri">{y.k.es ? `Eşi: ${y.k.es}` : ''}{y.k.risk ? ` · Risk: ${y.k.risk}` : ''}</div>
                  {y.karsilandi && <div className="text-[11px] text-green-700">Yerine geçen işaret mevcut; eksik sayılmaz.</div>}{y.kayit.kaynak && <div className="text-[11px] text-camgobegi">Kaynak: {y.kayit.kaynak}</div>}</td>
                <td className="py-1.5 pr-2"><Select className={`!w-32 !py-1 !text-xs ${y.kayit.gereklilik ? '!bg-altin-100' : ''}`} aria-label={`Gereklilik: ${aria}`} title="Bu dosya için değiştirilebilir" placeholder={ger[paket]} options={GEREKLILIKLER.filter((g) => g.id !== paket).map((g) => ({ value: g.id, label: ger[g.id] }))} value={y.kayit.gereklilik === paket ? '' : y.kayit.gereklilik} onChange={(v) => yazKalem(y.k.id, { gereklilik: (v || undefined) as Gereklilik | undefined })} /></td>
                <td className="py-1.5 pr-2"><Select className="!w-36 !py-1 !text-xs" aria-label={`Saha durumu: ${aria}`} placeholder="—" options={DURUMLAR.map((d) => ({ value: d.id, label: durum[d.id] }))} value={y.kayit.durum} onChange={(v) => yazKalem(y.k.id, { durum: (v || undefined) as Durum | undefined, kaynak: undefined })} /></td>
                {(['o', 's'] as const).map((k) => <td key={k} className="py-1.5 pr-1"><Select className="!w-14 !px-1 !py-1 !text-xs" aria-label={`${k === 'o' ? 'Olasılık' : 'Şiddet'}: ${aria}`} placeholder="—" disabled={!y.uygunsuz} options={DERECE} value={y.kayit[k]} onChange={(v) => yazKalem(y.k.id, { [k]: v ? Number(v) : undefined })} /></td>)}
                <td className="py-1.5 pr-3">{y.puan ? <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${BANT_RENK[y.bant]}`} title={b[y.bant].ad}>{y.puan}</span> : <span className="text-gri">—</span>}</td>
                <td className="py-1.5"><TextInput className="!min-w-36 !py-1 !text-xs" aria-label={`Not: ${aria}`} value={y.kayit.not} onChange={(v) => yazKalem(y.k.id, { not: v || undefined })} /></td>
              </tr></Fragment>
          })}</tbody></table></div>
        {x.puansiz > 0 && <p className="mt-2 text-xs text-amber-800">Eksik ya da uygunsuz {x.puansiz} kalemde olasılık ve şiddet girilmedi; bunlar puana katılmıyor.</p>}

        {taraf === 'kurum' && <details className="mt-4 rounded-lg border border-krem-200 p-3" open={!!x.proje.length || undefined}><summary className="cursor-pointer text-sm font-semibold text-lacivert">Trafik sayımı ve kaza sayısı (proje eşiği)</summary>
          <p className="mb-2 mt-1 text-xs text-gri">Toplam {e.toplam} araç/saat ile tali yolda {e.tali} araç/saat, ya da {e.yaya} yaya/saat ile {e.yayaArac} araç/saat, ya da yılda {e.kaza} kaza aşılırsa proje kapsamına alma önerilir. Araç ve yaya eşikleri yerleşim yeri içindir{yerlesimDisiMi(c) ? '; bu dosyada hız rejimi yerleşim yeri dışı olduğundan uygulanmıyor' : ''}.</p>
          <div className="grid gap-3 sm:grid-cols-4"><Field label="Toplam araç/saat"><TextInput inputMode="numeric" value={r.sayim?.toplam} onChange={sayim('toplam')} /></Field><Field label="Tali yol araç/saat"><TextInput inputMode="numeric" value={r.sayim?.tali} onChange={sayim('tali')} /></Field><Field label="Yaya/saat"><TextInput inputMode="numeric" value={r.sayim?.yaya} onChange={sayim('yaya')} /></Field><Field label="Yıllık kaza sayısı"><TextInput inputMode="numeric" value={r.sayim?.kaza} onChange={sayim('kaza')} /></Field></div></details>}

        <div className="mt-4 grid gap-4 lg:grid-cols-[18rem_1fr]">
          <div className="rounded-lg bg-krem/60 p-3 text-sm" data-testid="tespit-sonuc">
            <h3 className="mb-2 font-semibold text-lacivert">Sonuç</h3>
            {x.enYuksek ? <><p><span className={`mr-2 inline-block rounded px-2 py-0.5 font-semibold ${BANT_RENK[x.bant]}`}>{x.enYuksek}</span>{b[x.bant].ad}</p><p className="mt-1 text-xs text-gri">{b[x.bant].anlam} Ortalama puan {x.ort!.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}.</p></> : <p className="text-gri">Henüz puan yok.</p>}
            {x.kademe && <p className="mt-2 text-sm">{kd.find((y) => y.no === x.kademe)!.ad}</p>}
            {x.proje.length > 0 && <p className="mt-2 text-sm">{kd[3].ad}: {x.proje.join('; ')}</p>}
            <p className="mt-2 border-t border-krem-200 pt-2 text-sm" data-testid="tespit-kusur">Kusur puanı: <b>{kusur.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}</b> <span className="text-xs text-gri">(kalem puanlarının toplamı × katsayı)</span>{settings.enabledModules.includes('sorumluluk') && <Link className="btn-outline mt-2 !py-1 text-xs" to={`/modul/sucun-nevi?taraf=tespit-${r.id}`}>Suçun Nevi ve Kaza Hareketleri →</Link>}</p>
            <p className="mt-2 text-xs"><ListeBaglantisi liste={kusurKimligi('tespit-kademe')} metin="kademeler" /><ListeBaglantisi liste={kusurKimligi('tespit-bant')} metin="düzeyler" /></p>
          </div>
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold text-lacivert">Mütalaa <ListeBaglantisi liste={kusurKimligi('tespit-metin', taraf)} metin="hazır cümleler" /></span>
              {r.mutalaa ? <button type="button" className="btn-ghost !py-0.5 text-xs" onClick={() => onYaz({ mutalaa: undefined })}>Hazır metne dön</button> : <button type="button" className="btn-ghost !py-0.5 text-xs" onClick={() => onYaz({ mutalaa: mutalaaMetni(r, x, settings, taraf), hesapMetni: undefined })}>Metni düzenle</button>}</div>
            {r.mutalaa !== undefined && r.mutalaa !== '' ? <TextArea aria-label={`${i + 1}. ${a.kisi} mütalaası`} className="min-h-40" value={r.mutalaa} onChange={(v) => onYaz({ mutalaa: v || undefined })} /> : <p className="rounded-lg border border-krem-200 bg-white p-3 text-sm leading-relaxed" data-testid="hazir-mutalaa">{mutalaaMetni(r, x, settings, taraf)}</p>}
            {!!r.mutalaa && r.hesapMetni && <p className="mt-1 text-sm">{hesapCumlesi(x, settings, taraf)}</p>}
            <div className="mt-3 space-y-2"><PuanHesabi taraf={taraf} id={r.id} /><Toggle checked={!!r.hesapMetni} onChange={(v) => onYaz({ hesapMetni: v || undefined })} label={<span className="text-xs">Puan hesabını mütalaanın sonuna ekle</span>} /></div>
          </div>
        </div>
      </>}
    </section>
  )
}

function tarafModulu(taraf: TespitTarafi, name: string, description: string): ModuleDefinition {
  const a = TARAF_AYARI[taraf]
  const manifest: ModuleManifest = {
    id: a.modul, name, version: '1.0.0', kind: 'compute', description,
    inputs: [{ key: 'kavsak', from: 'yolCevre.kavsak', required: false }, { key: 'konum', from: 'yolCevre.yerinKonumu', required: false }],
    outputs: [{ key: 'puan', label: 'Güvenlik istem şiddeti (1–25)' }, { key: 'kademe', label: 'Müdahale kademesi' }],
    pages: [{ route: a.yol, title: name }],
    settingsSchema: 'kurumTespit',
    reportSections: [{ id: a.modul, title: a.menu, after: 'yaya', numarali: true }],
    goldenTests: 'tests/unit/kurum-tespit.test.ts',
  }
  function Page() {
    const c = useCaseStore((s) => s.caseData), settings = useSettingsStore((s) => s.settings), setModuleData = useCaseStore((s) => s.setModuleData)
    const yonetici = useAuthStore((s) => s.user?.role === 'admin')
    const bolum = useRaporBolumu(a.yol), sonraki = useSonrakiRaporBolumu(a.yol)
    const liste = kayitlari(c, taraf), m = kusurSozleri(settings.listOverrides, 'tespit-sayfa', taraf)
    const yaz = (kayitlar: TespitKaydi[]) => setModuleData(a.modul, { ...((c.modules[a.modul] as object | undefined) ?? {}), kayitlar })
    const ekle = (...xs: Partial<KurumAdayi>[]) => yaz([...liste, ...xs.map(({ ad, birim }) => ({ id: newId(), ...(ad ? { ad } : {}), ...(birim ? { birim } : {}) }))])
    // Yalnız öneri: tıklanmadan dosyaya yazılmaz; kaynak sayfanın kaydı değişmez
    const adaylar = kurumAdaylari(c, settings, taraf), dosyadan = adaylar.filter((k) => !k.yer), yerden = adaylar.filter((k) => k.yer)
    const giren = raporaGirenler(c, settings, taraf).length, raporda = !!c.rapor?.bolumler?.[`modul-${a.modul}`]
    const model = giren ? tespitRaporModeli(c, settings, taraf) : []
    return (
      <div className="mx-auto max-w-7xl">
        <PageHeader title={bolum.label} subtitle={<>{m.aciklama}<ListeBaglantisi liste={kusurKimligi('tespit-sayfa', taraf)} metin="sayfa metinleri" />{yonetici && <Link to={`/ayarlar/katsayilar?tespit=${taraf}`} className="no-print ml-1 text-[11px] text-camgobegi hover:underline">✎ kalemler ve gereklilik</Link>}</>} next={{ to: sonraki.to, label: sonraki.label }} />
        <div className="kart mb-4 flex flex-wrap items-center justify-between gap-3 p-3">
          <Toggle checked={raporda} onChange={(v) => useCaseStore.getState().setField(`rapor.bolumler.modul-${a.modul}`, v)} label="Bu bölümü rapora ekle" />
          <span className="text-xs text-gri">{raporda && !giren ? `${a.secim} seçilip en az bir kalemin durumu girilince rapora girer.` : raporda ? <Badge tone="yesil">Raporda</Badge> : 'Eklenmezse rapordaki numaralar atlamadan sürer.'}</span>
        </div>
        {!liste.length && <Empty>{m.bos}</Empty>}
        {liste.map((r, i) => <Kayit key={r.id} taraf={taraf} r={r} i={i} settings={settings} onYaz={(p) => {
          // Güncel kayda yazılır: art arda gelen değişiklikler birbirini ezmesin
          const son = kayitlari(useCaseStore.getState().caseData as CaseData, taraf)
          yaz(son.map((k) => (k.id === r.id ? { ...k, ...p } : k)))
        }} onSil={() => { if (window.confirm(`${r.ad?.trim() || `${i + 1}. ${a.kisi}`} kaydı silinsin mi?`)) yaz(liste.filter((k) => k.id !== r.id)) }} />)}
        <div className="my-4 flex flex-wrap gap-2"><button type="button" className="btn-outline" onClick={() => ekle({})}>+ {a.kisi} ekle</button></div>
        <AyniKurum />
        <section className="kart mb-4 p-4 text-sm" data-testid="kurum-getir">
          <h2 className="mb-2 font-semibold text-lacivert">Hazır {taraf === 'kurum' ? 'kurumlar' : 'kuruluşlar'} <ListeBaglantisi liste={kusurKimligi('tespit-yetkili', taraf)} metin="yer → yetkili listesi" /></h2>
          {dosyadan.length > 0 && <div className="mb-3"><p className="mb-1 text-xs text-gri">Dosyada adı geçenler</p><div className="flex flex-wrap gap-2">{dosyadan.map((k) => <button key={k.ad} type="button" className="btn-outline !py-1 text-xs" onClick={() => ekle(k)}>+ {k.ad} <span className="text-gri">({k.kaynak})</span></button>)}
            {dosyadan.length > 1 && <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => ekle(...dosyadan)}>Hepsini ekle</button>}</div></div>}
          {yerden.length > 0 ? <div><p className="mb-1 text-xs text-gri">Kaza yerine göre ({yerden[0].kaynak}); yolun ya da tesisin gerçek sorumlusunu siz seçin</p><div className="flex flex-wrap gap-2">{yerden.map((k) => <button key={k.ad} type="button" className="btn-outline !py-1 text-xs" onClick={() => ekle(k)}>+ {k.ad}{k.not ? ` (${k.not})` : ''}</button>)}</div></div>
            : !c.dosya.il && <p className="text-xs text-gri">Veri Girişi'nde kaza ili seçilince o yerin yetkilileri burada çıkar.</p>}
        </section>
        {model.length > 0 && <details className="mt-6 rounded-lg border border-krem-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-lacivert">Rapor bölümü önizlemesi</summary><RaporBloklari bloklar={model} /></details>}
      </div>
    )
  }
  const model = (c: CaseData, s: Settings) => tespitRaporModeli(c, s, taraf)
  return {
    manifest, Page, ReportSection: ({ caseData, settings }) => <RaporBloklari bloklar={model(caseData, settings)} />,
    reportBloklari: (c, s) => model(c, s).map((b, i) => <RaporBloklari key={i} bloklar={[b]} />), raporModeli: model,
    raporBasligi: (s) => kusurSozleri(s.listOverrides, 'tespit-sayfa', taraf).raporBaslik,
    rapordaMi: (c, s) => raporaGirenler(c, s, taraf).length > 0,
  }
}
export const kurumlarModule = tarafModulu('kurum', 'Kurumlar', 'Yoldan sorumlu kurum yönünden işaretleme ve donatı tespiti (ST-02 güvenlik istem şiddeti, 1–25). İstenirse rapora eklenir.')
export const kuruluslarModule = tarafModulu('kurulus', 'Kuruluşlar', 'Pano, kazı, kapak ve direk gibi tesislerin sahibi kuruluş yönünden tesis ve çalışma alanı tespiti (1–25). İstenirse rapora eklenir.')
