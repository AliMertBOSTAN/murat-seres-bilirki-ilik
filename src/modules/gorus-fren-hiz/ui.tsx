/** Görüş – Fren izi – Hız modülü arayüz parçaları: Veri Girişi bloğu, detay inceleme (1. Kazanın Yeri…), rapor bölümü. */
import { DolduranYazisi } from '@/components/DolduranYazisi'
import { modulAlanAciklamasi } from '@/content/modulAlanAciklamalari'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { getPath } from '@/engine/path'
import { tutanakMi } from '@/lib/raporTuru'
import { Badge, Field, Select, TextArea, TextInput } from '@/ui/primitives'
import { AranmaKutusu } from '@/components/AranmaDurumu'
import { CIKTI_SUTUNLARI, GFH, GIRDI_SUTUNLARI, cozumleHepsi, kontrolSatirlari, sayi, type Hucre, type SurucuAnalizi } from './compute'
import { GFH_GIRDI_ALANLARI, GFH_INCELEME_ALANLARI, GFH_MODUL_ID } from './alanlar'
import { GFH_RAPOR_BASLIK, GFH_RAPOR_BOS, gfhAracHizSatirlari, gfhBosMetni, gfhTabloNotu, gfhCiktiMetni, gfhDipnot, gfhGirdiMetni, gfhIncelemeSatirlari, gfhSurucuBasligi, incelemeVar, surucuAdi } from './rapor'

const TON = { olcum: '!bg-[#D9EAF7]', parametre: '!bg-[#FFF2CC]', hesap: '!bg-[#F2F2F2]' } as const
const marjTon = (v: Hucre) => (v === '' ? '' : v < 0 ? 'bg-[#FCE4D6] text-red-800' : 'bg-[#E2F0D9] text-green-900')

export function useGfhAcik() {
  return useSettingsStore((s) => s.settings.enabledModules.includes(GFH_MODUL_ID))
}

export function useGfhAnaliz(): SurucuAnalizi[] {
  const c = useCaseStore((s) => s.caseData)
  const ayar = useSettingsStore((s) => s.settings.gfh)
  return useMemo(() => cozumleHepsi(c as never, ayar), [c, ayar])
}

/** Veri Girişi › Sürücüler: seçili sürücünün ölçüm ve parametre girdileri (Excel mavi / sarı hücreler). */
export function GfhVeriGirisi({ idx }: { idx: number }) {
  const acik = useGfhAcik()
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const ayar = useSettingsStore((s) => s.settings.gfh)
  const analiz = useGfhAnaliz()[idx]
  if (!acik) return null
  const vars: Record<string, number> = { tepkiSuresi: ayar.tepkiSuresi, egim: ayar.egim }
  return (
    <section id="gfh-veri" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">{GFH.baslik.replace(/^\s*ST-02\s*\|\s*/, '')} <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="text-[11px] text-gri">{GFH.not}</p>
        </div>
        <Link to={tutanakMi(c) ? `/modul/${GFH_MODUL_ID}` : '/analiz/yer-istatistik#gfh'} className="btn-outline !py-1 text-xs">Sonuçlar ve detay inceleme →</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GFH_GIRDI_ALANLARI.map((a) => {
          const path = a.path.replace('[]', `[${idx}]`)
          const v = getPath(c, path) as string | number | undefined
          const s = GIRDI_SUTUNLARI.find((x) => x.key === a.key)!
          return (
            <AranmaKutusu key={a.key} id={`alan-${a.path}`} path={path} etkili>
              <Field label={<span>{a.label}</span>} bilgi={modulAlanAciklamasi('gfh', a.key)} source={`${s.kaynak.replace(/4$/, String(5 + idx))}${a.tur === 'parametre' ? ' · sarı (ayarlanabilir)' : ' · mavi (ölçüm)'}`}
                hint={s.yorum ?? (a.min !== null || a.max !== null ? `Geçerli aralık: ${a.min ?? '−∞'} – ${a.max ?? '∞'}` : undefined)}>
                <TextInput className={TON[a.tur]} inputMode="decimal" value={v ?? ''} onChange={(x) => setField(path, x)}
                  placeholder={a.tur === 'parametre' ? `varsayılan ${String(vars[a.key]).replace('.', ',')}${a.key === 'tepkiSuresi' && analiz?.kaynak.tepkiSuresi === 'surucu' ? ` (sürücü: ${String(analiz.girdi.tepkiSuresi).replace('.', ',')})` : ''}` : a.key === 'frenIzi' && analiz?.kaynak.frenIzi === 'arac' ? `Araçlar'dan: ${sayi(analiz.girdi.frenIzi)}` : 'boş'} />
              </Field>
            </AranmaKutusu>
          )
        })}
      </div>
      <MuKutusu a={analiz} idx={idx} />
      <AracHizKutusu a={analiz} />
      {analiz?.veriVar && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {(['kameraHiz', 'frenIziHiz', 'gorusAzamiHiz'] as const).map((k) => <span key={k} className="rounded bg-[#F2F2F2] px-2 py-1">{CIKTI_SUTUNLARI.find((s) => s.key === k)!.label}: <b>{sayi(analiz.sonuc[k], 1)}</b></span>)}
          <span className={`rounded px-2 py-1 ${marjTon(analiz.sonuc.gorusMarji)}`}>{analiz.sonuc.onDegerlendirme}</span>
        </div>
      )}
    </section>
  )
}

/** Veri Girişi: μ yazılmaz, sistemin belirlediği değer ve dayanağı gösterilir. */
function MuKutusu({ a, idx }: { a: SurucuAnalizi | undefined; idx: number }) {
  const tablo = useSettingsStore((s) => s.settings.gfh.muTablosu)
  if (!a) return null
  const m = a.muBilgi
  return (
    <div data-mu className={`mt-3 rounded-lg border px-3 py-2 text-xs ${m.mu !== null ? 'border-[#e5d7a8] bg-[#FFF2CC]/60' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
      <b>Sürtünme katsayısı μ (sistem): {m.mu !== null ? m.mu.toLocaleString('tr-TR') : `belirlenemedi — yedek ${a.girdi.mu?.toLocaleString('tr-TR')}`}</b>
      {m.mu !== null ? <span> · {m.aciklama}</span> : <span> · {m.eksik.join('; ')}</span>}
      <div className="mt-0.5 text-[11px] text-gri">Veri girişinde yazılmaz: {idx + 1}. aracın cinsi ve yolun yüzeyi (boşsa hava durumu) ile Ayarlar › Katsayılar tablosundan belirlenir.{tablo?.taslak ? ' Tablo şu an literatür değerli taslaktır.' : ''}</div>
    </div>
  )
}

/** Veri Girişi › Araçlar'daki hızla durma mesafesi */
function AracHizKutusu({ a }: { a: SurucuAnalizi | undefined }) {
  const l = gfhAracHizSatirlari(a)
  if (!l.length) return null
  return <div data-testid="gfh-arac-hizi" className="mt-3 rounded-lg border border-krem-200 bg-krem px-3 py-2 text-xs">{l.map(([k, v]) => <div key={k}>{k}: <b>{v}</b></div>)}<div className="mt-0.5 text-[11px] text-gri">Hız Veri Girişi › Araçlar'dan gelir; kamera hızından ayrı gösterilir.</div></div>
}

function Uyarilar({ a }: { a: SurucuAnalizi }) {
  if (!a.uyarilar.length) return null
  return (
    <ul className="mt-2 space-y-1 text-[11px]">
      {a.uyarilar.map((u, i) => <li key={i} className={`rounded px-2 py-1 ${u.tur === 'uyari' ? 'bg-amber-50 text-amber-900' : 'bg-krem text-lacivert'}`}>{u.tur === 'uyari' ? '⚠ ' : 'ℹ '}{u.aciklamaNo ? <b>Açıklama {u.aciklamaNo}: </b> : null}{u.metin}</li>)}
    </ul>
  )
}

/** Excel 'Sürücü Analizi' tablosu: tüm sürücüler, I–Q hesap sütunları. */
export function GfhTablo({ analiz, c, yazdir = false }: { analiz: SurucuAnalizi[]; c: CaseData; yazdir?: boolean }) {
  const satir = analiz.filter((a) => a.veriVar)
  const th = yazdir ? 'border border-black px-0.5 py-0.5 text-left align-bottom' : 'border border-krem-200 bg-lacivert px-1.5 py-1 text-left align-bottom text-[10px] font-semibold text-white'
  const td = yazdir ? 'border border-black px-0.5 py-0.5' : 'border border-krem-200 px-1.5 py-1'
  if (!satir.length) return <p className="text-sm text-gri">{gfhBosMetni()}</p>
  return (
    <div className="overflow-x-auto">
      <div className="tablo-kap"><table className={`w-full border-collapse ${yazdir ? 'text-[7.5px] leading-tight' : 'text-[11px]'}`}>
        <thead><tr><th className={th}>Sürücü</th>{[...GIRDI_SUTUNLARI, ...CIKTI_SUTUNLARI].map((s) => <th key={s.key} className={th} title={s.yorum ?? s.excelFormul ?? ''}>{s.label}</th>)}</tr></thead>
        <tbody>
          {satir.map((a) => (
            <tr key={a.index}>
              <td className={`${td} ${yazdir ? '' : 'whitespace-nowrap'} font-semibold`}>{a.index + 1}. Sürücü{surucuAdi(c, a.index) ? <div className="font-normal">{surucuAdi(c, a.index)}</div> : null}</td>
              {GIRDI_SUTUNLARI.map((s) => <td key={s.key} className={`${td} text-right ${yazdir ? '' : TON[s.tur]}`}>{gfhGirdiMetni(a, s.key)}</td>)}
              {CIKTI_SUTUNLARI.map((s) => { const v = a.sonuc[s.key as keyof typeof a.sonuc]; return <td key={s.key} className={`${td} ${typeof v === 'string' && s.key === 'onDegerlendirme' ? '' : 'text-right'} ${s.key === 'gorusMarji' ? marjTon(v as Hucre) : yazdir ? '' : TON.hesap}`}>{gfhCiktiMetni(a, s.key)}</td> })}
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="mt-1 text-[10px] text-gri">{gfhTabloNotu(satir)}</p>
    </div>
  )
}

/** Hız Kontrol Tablosu: varsayılan parametrelerle (Excel) ya da seçilen sürücünün parametreleriyle; yolun azami hızına ve görüşe göre marj. */
function KontrolTablosu({ analiz }: { analiz: SurucuAnalizi[] }) {
  const ayar = useSettingsStore((s) => s.settings.gfh)
  const azamiHiz = useCaseStore((s) => (s.caseData.kazaYeri as Record<string, unknown>).azamiHiz)
  const tavsiyeHiz = useCaseStore((s) => (s.caseData.kazaYeri as Record<string, unknown>).azamiHizOnerisi)
  const [kaynak, setKaynak] = useState('')
  const sec = kaynak ? analiz[Number(kaynak)] : undefined
  const p = sec
    ? { mu: sec.girdi.mu ?? ayar.mu, tepkiSuresi: sec.girdi.tepkiSuresi ?? ayar.tepkiSuresi, egim: sec.girdi.egim ?? 0, gorusMesafesi: sec.girdi.gorusMesafesi ?? ayar.kontrolGorus, g: ayar.g }
    : { mu: ayar.mu, tepkiSuresi: ayar.tepkiSuresi, gorusMesafesi: ayar.kontrolGorus, g: ayar.g }
  const b = GFH.kontrolTablosu.basliklar
  const { azami, tavsiye, satirlar } = kontrolSatirlari(ayar.kontrolHizlar, p, azamiHiz, tavsiyeHiz)
  const th = 'border border-krem-200 bg-krem px-1.5 py-1 text-left', td = 'border border-krem-200 px-1.5 py-0.5 text-right'
  return (
    <details className="rounded-lg border border-krem-200 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-lacivert">{GFH.kontrolTablosu.baslik}</summary>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gri">
        <span>Parametreler:</span>
        <Select className="!w-auto max-w-full !py-0.5 !text-xs" value={kaynak} onChange={setKaynak} placeholder={`Varsayılan (μ ${p.mu}, ${p.tepkiSuresi} sn, ${ayar.kontrolGorus} m)`}
          options={analiz.filter((a) => a.veriVar).map((a) => ({ value: String(a.index), label: `${a.index + 1}. Sürücü (μ ${a.girdi.mu}, ${a.girdi.tepkiSuresi} sn, eğim %${a.girdi.egim ?? 0}, görüş ${a.girdi.gorusMesafesi ?? ayar.kontrolGorus} m)` }))} />
        <span>{kaynak ? 'Sürücü parametreleri (eğim dahil)' : GFH.kontrolTablosu.not}</span>
      </div>
      {azami
        ? <p data-testid="gfh-azami" className="mt-2 rounded bg-krem px-2 py-1 text-xs text-lacivert">Yolun azami hızı <b>{sayi(azami.hiz, 0)} km/sa</b> (Veri Girişi): durma mesafesi <b>{sayi(azami.durmaMesafesi)} m</b> (tepki {sayi(azami.tepkiMesafesi)} m + fren {sayi(azami.frenMesafesi)} m). Azami hız marjı, bu mesafe ile satırdaki hızın durma mesafesi arasındaki farktır; eksi değer, sınırın üstündeki hızda duruşun o kadar uzadığını gösterir.</p>
        : <p data-testid="gfh-azami" className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Yolun azami hızı girilmediği için tablo yalnız görüş mesafesine göre gösteriliyor. <Link className="underline" to="/dosya/veri#kazaYeri.azamiHiz">Azami hızı girin →</Link></p>}
      {tavsiye
        ? <p data-testid="gfh-tavsiye" className="mt-1 rounded bg-[#D9EAF7] px-2 py-1 text-xs text-lacivert">Tavsiye hız <b>{sayi(tavsiye.hiz, 0)} km/sa</b> (Veri Girişi, azami hız önerisi): durma mesafesi <b>{sayi(tavsiye.durmaMesafesi)} m</b> (tepki {sayi(tavsiye.tepkiMesafesi)} m + fren {sayi(tavsiye.frenMesafesi)} m).</p>
        : <p data-testid="gfh-tavsiye" className="mt-1 px-2 text-[11px] text-gri">Tavsiye hız girilmedi. <Link className="text-camgobegi hover:underline" to="/dosya/veri#kazaYeri.azamiHizOnerisi">Azami hız önerisini girin →</Link></p>}
      <div className="tablo-kap"><table data-testid="gfh-kontrol" className="mt-2 w-full border-collapse text-[11px]">
        <thead><tr>{b.slice(0, 7).map((h, i) => <th key={i} className={th}>{h}</th>)}{azami && <th className={th}>Azami hıza ({sayi(azami.hiz, 0)} km/sa) göre marj (m)</th>}<th className={th}>{p.gorusMesafesi} m görüşte marj (m)</th></tr></thead>
        <tbody>{satirlar.map((r) => (
          <tr key={r.hiz} className={r.azamiMi ? 'bg-[#FFF2CC] font-semibold' : r.tavsiyeMi ? 'bg-[#D9EAF7] font-semibold' : ''}>{[r.hiz, r.hizMs, r.tepkiSuresi, r.tepkiMesafesi, r.etkinYavaslama, r.frenMesafesi, r.durmaMesafesi].map((v, i) => <td key={i} className={td}>{i === 0 ? <>{v}{(r.azamiMi || r.tavsiyeMi) && <span className="block text-[10px] font-normal">{[r.azamiMi && 'azami hız', r.tavsiyeMi && 'tavsiye hız'].filter(Boolean).join(' · ')}</span>}</> : sayi(v)}</td>)}{r.azamiMarj !== undefined && <td className={`${td} ${marjTon(r.azamiMarj)}`}>{sayi(r.azamiMarj)}</td>}<td className={`${td} ${marjTon(r.marj)}`}>{sayi(r.marj)}</td></tr>))}</tbody>
      </table></div>
    </details>
  )
}

/** 1. Kazanın Yeri, Zamanı ve İstatistik › Görüş – Fren İzi – Hız: açıklamalar, sonuçlar, detay inceleme. */
export function GfhDetay() {
  const acik = useGfhAcik()
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const analiz = useGfhAnaliz()
  const dolu = analiz.filter((a) => a.veriVar)
  const [sec, setSec] = useState(0)
  const loc = useLocation()
  useEffect(() => { if (loc.hash === '#gfh') setTimeout(() => document.getElementById('gfh')?.scrollIntoView({ behavior: 'smooth' }), 80) }, [loc.hash])
  if (!acik) return null
  const n = Math.max(1, c.suruculer.length)
  const idx = Math.min(sec, n - 1)
  const a = analiz[idx]
  return (
    <section id="gfh" className="kart mt-5 scroll-mt-20 p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-lacivert">{GFH.baslik.replace(/^\s*ST-02\s*\|\s*/, '')} <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="max-w-4xl text-[11px] text-gri">{GFH.not}</p>
        </div>
        <Link to="/dosya/veri#gfh-veri" className="btn-outline !py-1 text-xs">Ölçüm girdileri (Veri Girişi) →</Link>
      </div>

      <details className="mb-3 rounded-lg border border-krem-200 p-3" open={!dolu.length}>
        <summary className="cursor-pointer text-sm font-semibold text-lacivert">{GFH.aciklamaBaslik} <span className="font-normal text-gri">({GFH.aciklamalar.length} madde)</span></summary>
        <ol className="mt-2 grid gap-2 text-xs md:grid-cols-2">{GFH.aciklamalar.map((x) => <li key={x.no} className="rounded bg-krem p-2"><b>{x.no}. {x.baslik}</b><div className="mt-0.5 text-lacivert/90">{x.metin}</div></li>)}</ol>
      </details>

      <GfhTablo analiz={analiz} c={c} />

      <div className="mt-4 rounded-lg border border-krem-200 p-3" data-rehber="gfh-detay">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="etiket">Detay inceleme</span>
          <div className="seg">{Array.from({ length: n }).map((_, i) => <button key={i} aria-pressed={i === idx} onClick={() => setSec(i)}>{i + 1}. Sürücü{analiz[i]?.veriVar ? '' : ' ·'}</button>)}</div>
          {surucuAdi(c, idx) && <span className="text-xs text-gri">{surucuAdi(c, idx)}</span>}
        </div>
        {!a?.veriVar && <p className="mb-2 text-xs text-gri">Bu sürücü için ölçüm girilmedi; inceleme kayıtları yine de tutulabilir.</p>}
        <AracHizKutusu a={a} />
        {a && <Uyarilar a={a} />}
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {GFH_INCELEME_ALANLARI.map((f) => {
            const path = f.path.replace('[]', `[${idx}]`)
            const v = getPath(c, path) as string | undefined
            const ac = GFH.aciklamalar.filter((x) => f.aciklama.includes(x.no))
            return (
              <div key={f.key} className={f.key === 'degerlendirme' || f.key === 'hizKarsilastirma' ? 'md:col-span-2' : ''}>
                <Field label={<DolduranYazisi>{f.label}</DolduranYazisi>} bilgi={modulAlanAciklamasi('gfh', f.key)} source={`Açıklama ${f.aciklama.join(', ')}`} hint={<span title={ac.map((x) => `${x.no}. ${x.metin}`).join('\n')}>{f.ipucu ?? ac[0]?.baslik}</span>}>
                  {f.tur === 'secim' ? <Select options={f.secenekler!} value={v ?? ''} onChange={(x) => setField(path, x)} />
                    : <TextArea rows={f.key === 'degerlendirme' ? 4 : 2} value={v ?? ''} onChange={(x) => setField(path, x)} placeholder={f.ipucu} />}
                </Field>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4"><KontrolTablosu analiz={analiz} /></div>
    </section>
  )
}

/** Rapor bölümü (A4): sonuç tablosu + sürücü başına inceleme kayıtları ve uyarılar. */
export function GfhReportSection({ caseData: c, settings }: { caseData: CaseData; settings: Settings }) {
  const analiz = cozumleHepsi(c as never, settings.gfh)
  const idx = analiz.filter((a) => a.veriVar || a.aracHiz || incelemeVar(c, a.index))
  return (
    <div className="text-[11px]">
      <h2 className="my-2 text-center text-sm font-bold">{GFH_RAPOR_BASLIK}</h2>
      {!idx.length ? <p>{GFH_RAPOR_BOS}</p> : <>
        <GfhTablo analiz={analiz} c={c} yazdir />
        {idx.map((a) => (
          <div key={a.index} className="mt-2">
            <div className="font-bold">{gfhSurucuBasligi(c, a)}</div>
            <div className="tablo-kap"><table className="w-full border-collapse"><tbody>
              {gfhIncelemeSatirlari(c, a).map(([l, v]) => <tr key={l}><td className="w-1/3 border border-black px-1 py-0.5 align-top font-semibold">{l}</td><td className="border border-black px-1 py-0.5 whitespace-pre-wrap">{v}</td></tr>)}
            </tbody></table></div>
            {a.uyarilar.filter((u) => u.tur === 'uyari').map((u, i) => <div key={i} className="mt-0.5 italic">Not: {u.metin}</div>)}
          </div>
        ))}
      </>}
      <p className="mt-2 text-[9px] italic">{gfhDipnot()}</p>
    </div>
  )
}
