/** İz Analizi arayüzü: Veri Girişi › İzler (kayıt girişi), modül sayfası (sonuçlar), rapor bölümü (A4). */
import { modulAlanAciklamasi } from '@/content/modulAlanAciklamalari'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore, type Settings } from '@/store/settingsStore'
import type { CaseData } from '@/model/case'
import type { RaporBlok } from '../types'
import { Badge, Field, Select, TextInput, Bilgi } from '@/ui/primitives'
import { IZ_MODUL_ID, IZ_TURLERI, type IzAyar, type IzTur } from './ayar'
import { aralikOku, aralikYaz, hizYaz, izAnalizi, izVerisi, type Aralik, type IzBolumu, type IzKaydi, type IzSonuc } from './compute'
import { hesapliMi, sahipEtiketi, secenekler, turAdi, turAlanlari, type IzAlani } from './alanlar'
import { azamiCumlesi, DURUM_ADI, ekAdlari, izRaporModeli, kaynakMetni, sonucCumlesi } from './rapor'

export const useIzAcik = () => useSettingsStore((s) => s.settings.enabledModules.includes(IZ_MODUL_ID))

function useIzler() {
  const c = useCaseStore((s) => s.caseData)
  const setModuleData = useCaseStore((s) => s.setModuleData)
  const veri = izVerisi(c)
  const yaz = (izler: IzKaydi[]) => setModuleData(IZ_MODUL_ID, { ...((c.modules[IZ_MODUL_ID] as object | undefined) ?? {}), izler })
  return { c, izler: veri.izler, yaz }
}

const yeniId = () => `iz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
const KISI_TURLERI: IzTur[] = ['yaya-firlatma', 'kan-doku', 'suruklenme-kisi', 'esya']

/** Yazarken bozulmayan sayı / aralık girişi (odak kaybında ya da Enter'da kaydedilir). */
function OlcuInput({ value, onCommit, aralik, ...rest }: { value: Aralik | number | undefined; onCommit: (v: unknown) => void; aralik: boolean; placeholder?: string; 'aria-label'?: string }) {
  const dis = aralik ? aralikYaz(value as Aralik | undefined, 3) : value === undefined ? '' : String(value).replace('.', ',')
  const [t, setT] = useState(dis)
  useEffect(() => setT(dis), [dis])
  const kaydet = () => { const a = aralikOku(t); onCommit(aralik ? a : a?.deger ?? a?.min) }
  return <TextInput inputMode="decimal" value={t} onChange={setT} onBlur={kaydet} onKeyDown={(e) => { if (e.key === 'Enter') kaydet() }} {...rest} />
}

function BolumEditoru({ k, onChange }: { k: IzKaydi; onChange: (b: IzBolumu[] | undefined) => void }) {
  const mt = useSettingsStore((s) => s.settings.gfh.muTablosu)
  const bs = k.bolumler ?? []
  const set = (i: number, p: Partial<IzBolumu>) => onChange(bs.map((b, j) => (j === i ? { ...b, ...p } : b)))
  const secim = (b: IzBolumu) => (b.frenVar === false ? '_bosluk' : b.kosulId ? b.kosulId : b.mu ? '_mu' : '')
  return (
    <div className="space-y-1.5">
      {bs.map((b, i) => (
        <div key={i} className="flex flex-wrap items-center gap-1.5">
          <span className="w-14 text-[11px] text-gri">{i + 1}. bölüm</span>
          <div className="w-32"><OlcuInput aralik value={b.uzunluk} onCommit={(v) => set(i, { uzunluk: (v as Aralik) ?? {} })} placeholder="uzunluk (m)" aria-label={`${i + 1}. bölüm uzunluğu`} /></div>
          <div className="w-52"><Select aria-label={`${i + 1}. bölüm yüzeyi`} options={[...mt.kosullar.map((x) => ({ value: x.id, label: `Yüzey: ${x.ad}` })), { value: '_mu', label: 'μ elle' }, ...(k.tur === 'fren-kesintili' ? [{ value: '_bosluk', label: 'Boşluk (iz yok)' }] : [])]} value={secim(b)} placeholder="yüzey: dosyadaki"
            onChange={(v) => set(i, v === '_bosluk' ? { frenVar: false, kosulId: undefined, mu: undefined } : v === '_mu' ? { frenVar: undefined, kosulId: undefined, mu: b.mu ?? { deger: 0.7 } } : { frenVar: undefined, kosulId: v || undefined, mu: undefined })} /></div>
          {secim(b) === '_mu' && <div className="w-24"><OlcuInput aralik value={b.mu} onCommit={(v) => set(i, { mu: v as Aralik | undefined })} placeholder="μ" aria-label={`${i + 1}. bölüm μ`} /></div>}
          <button type="button" className="btn-ghost !px-2 !py-0.5 text-xs text-red-700" onClick={() => onChange(bs.filter((_, j) => j !== i).length ? bs.filter((_, j) => j !== i) : undefined)}>✕</button>
        </div>
      ))}
      <button type="button" className="btn-outline !py-0.5 text-xs" onClick={() => onChange([...bs, { uzunluk: {} }])}>+ Bölüm</button>
    </div>
  )
}

function EkSecici({ c, value, onChange }: { c: CaseData; value: string[] | undefined; onChange: (v: string[] | undefined) => void }) {
  const ekler = [...ekAdlari(c).entries()]
  const sec = new Set(value ?? [])
  if (!ekler.length) return <p className="text-[11px] text-gri">Dosyada ek yok. <Link to="/dosya/ekler" className="text-camgobegi hover:underline">Fotoğraflar · Ekler</Link> sayfasından ya da kartlardan yüklenen ekler burada seçilir.</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {ekler.map(([id, ad]) => (
        <label key={id} className={`cursor-pointer rounded-full border px-2 py-0.5 text-[11px] ${sec.has(id) ? 'border-camgobegi bg-camgobegi-100' : 'border-krem-200'}`}>
          <input type="checkbox" className="mr-1 align-middle" checked={sec.has(id)} onChange={(e) => { const n = new Set(sec); if (e.target.checked) n.add(id); else n.delete(id); onChange(n.size ? [...n] : undefined) }} />{ad}
        </label>
      ))}
      {[...sec].filter((id) => !ekler.some(([x]) => x === id)).map((id) => <Badge key={id} tone="kirmizi" title="Bu ek dosyada yok">{id} (yok)</Badge>)}
    </div>
  )
}

function AlanGirisi({ a, k, c, ayar, set }: { a: IzAlani; k: IzKaydi; c: CaseData; ayar: IzAyar; set: (p: Partial<IzKaydi>) => void }) {
  const v = k[a.key]
  const lbl = `${a.label}${a.birim ? ` (${a.birim})` : ''}`
  const p = (x: unknown) => set({ [a.key]: x === '' ? undefined : x } as Partial<IzKaydi>)
  if (a.tip === 'bolumler') return <div className="sm:col-span-2 lg:col-span-3"><span className="mb-1 flex items-center gap-1 text-xs font-semibold text-lacivert">{lbl}<Bilgi>{modulAlanAciklamasi('iz', a.key)}</Bilgi></span><BolumEditoru k={k} onChange={p} />{a.ipucu && <span className="mt-1 block text-[11px] text-gri">{a.ipucu}</span>}</div>
  if (a.tip === 'ekler') return <div className="sm:col-span-2 lg:col-span-3"><span className="mb-1 flex items-center gap-1 text-xs font-semibold text-lacivert">{lbl}<Bilgi>{modulAlanAciklamasi('iz', a.key)}</Bilgi></span><EkSecici c={c} value={v as string[] | undefined} onChange={p} /></div>
  return (
    <Field label={lbl} bilgi={modulAlanAciklamasi('iz', a.key)} hint={a.ipucu} className={a.key === 'not' ? 'sm:col-span-2 lg:col-span-3' : ''}>
      {a.tip === 'secim' ? <Select options={secenekler(a, ayar).map(([value, label]) => ({ value, label }))} value={(v as string) ?? ''} onChange={p} />
        : a.tip === 'metin' ? <TextInput value={(v as string) ?? ''} onChange={p} />
        : <OlcuInput aralik={a.tip === 'aralik'} value={v as Aralik | number | undefined} onCommit={p} placeholder={a.tip === 'aralik' ? 'ör. 20 ya da 19,8 – 20,2' : ''} />}
    </Field>
  )
}

/** Veri Girişi › İzler: iz kayıtları (tür, sahip, ölçüler, kaynak belge, ekler). */
export function IzVeriGirisi() {
  const acik = useIzAcik()
  const ayar = useSettingsStore((s) => s.settings.iz)
  const { c, izler, yaz } = useIzler()
  const [tur, setTur] = useState<IzTur | ''>('')
  const [acikKayit, setAcikKayit] = useState<string | null>(null)
  if (!acik) return <p className="text-sm text-gri">İz Analizi modülü Ayarlar › Modüller'den kapatılmış.</p>
  const ekle = () => {
    if (!tur) return
    const k: IzKaydi = { id: yeniId(), tur, sahipTur: KISI_TURLERI.includes(tur) ? 'yaya' : 'arac', sahipNo: 1 }
    yaz([...izler, k]); setAcikKayit(k.id); setTur('')
  }
  const set = (id: string, p: Partial<IzKaydi>) => yaz(izler.map((k) => (k.id === id ? { ...k, ...p } : k)))
  return (
    <section id="iz-veri" data-testid="iz-veri">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">İz kayıtları <Badge tone="cam" className="ml-1">İz Analizi modülü</Badge></h3>
          <p className="max-w-3xl text-[11px] text-gri">Kaza yerindeki her iz ayrı kayıttır: türü, sahibi, ölçüsü (tek değer ya da "en az – en çok"), kaynak belgesi ve bağlı fotoğrafları. Düz, tek yüzeyli fren izi Sürücüler sekmesindeki Görüş – Fren İzi – Hız alanlarına girilir.</p>
        </div>
        <Link to={`/modul/${IZ_MODUL_ID}`} className="btn-outline !py-1 text-xs">Sonuçlar (İz Analizi) →</Link>
      </div>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <Field label="Yeni iz türü" className="w-72"><Select options={IZ_TURLERI.map((t) => ({ value: t, label: turAdi(t, ayar) }))} value={tur} onChange={(v) => setTur(v as IzTur)} /></Field>
        <button className="btn-primary !py-1.5 text-xs" disabled={!tur} onClick={ekle}>+ İz ekle</button>
      </div>
      {!izler.length ? <p className="text-sm text-gri">Henüz iz kaydı yok.</p> : (
        <ol className="space-y-2">
          {izler.map((k, i) => {
            const ac = acikKayit === k.id || izler.length === 1
            return (
              <li key={k.id} className="rounded-lg border border-krem-200" data-testid="iz-kayit">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <button type="button" className="text-left text-sm font-semibold text-lacivert" onClick={() => setAcikKayit(ac ? null : k.id)}>{i + 1}. {turAdi(k.tur, ayar)} <span className="font-normal text-gri">· {sahipEtiketi(c, k)} · {kaynakMetni(k)}</span></button>
                  <span className="flex gap-1">
                    <button type="button" className="btn-ghost !px-2 !py-0.5 text-xs" disabled={i === 0} onClick={() => { const n = [...izler]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; yaz(n) }} title="Yukarı">↑</button>
                    <button type="button" className="btn-ghost !px-2 !py-0.5 text-xs" onClick={() => yaz([...izler.slice(0, i + 1), { ...k, id: yeniId() }, ...izler.slice(i + 1)])}>Çoğalt</button>
                    <button type="button" className="btn-ghost !px-2 !py-0.5 text-xs text-red-700" onClick={() => yaz(izler.filter((x) => x.id !== k.id))}>Sil</button>
                  </span>
                </div>
                {ac && (
                  <div className="grid gap-3 border-t border-krem-200 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {turAlanlari(k.tur).map((a) => <AlanGirisi key={a.key as string} a={a} k={k} c={c} ayar={ayar} set={(p) => set(k.id, p)} />)}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

const azamiTon = { alti: 'yesil', kapsar: 'altin', ustu: 'kirmizi' } as const

function SonucKarti({ k, s, c, ayar }: { k: IzKaydi; s: IzSonuc; c: CaseData; ayar: IzAyar }) {
  return (
    <div className="rounded-lg border border-krem-200 p-3" data-testid="iz-sonuc">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-lacivert">{s.no}. {turAdi(k.tur, ayar)} <span className="font-normal text-gri">· {sahipEtiketi(c, k)}</span></span>
        <span className="flex gap-1"><Badge tone={s.durum === 'hesaplandi' ? 'yesil' : s.durum === 'nitel' ? 'gri' : 'altin'}>{DURUM_ADI[s.durum]}</Badge>{s.azami && <Badge tone={azamiTon[s.azami]}>{s.azami === 'alti' ? 'azami hızın altında' : s.azami === 'ustu' ? 'azami hızın üzerinde' : 'azami hızı kapsıyor'}</Badge>}</span>
      </div>
      <p className="mt-1 text-sm"><b>{sonucCumlesi(s)}</b></p>
      {s.azami && <p className="text-xs text-gri">{azamiCumlesi(s, ayar, (c.kazaYeri as Record<string, unknown>).azamiHiz)}</p>}
      {s.modeller && (
        <div className="tablo-kap"><table className="mt-2 w-full text-xs"><thead><tr className="text-left text-gri"><th>Model</th><th className="text-right">En az</th><th className="text-right">En çok</th><th className="pl-2">Not</th></tr></thead><tbody>
          {s.modeller.map((m) => <tr key={m.id} className="border-t border-krem-200"><td className="py-0.5">{m.ad}</td><td className="text-right font-mono">{m.min === null ? '—' : m.min.toFixed(2).replace('.', ',')}</td><td className="text-right font-mono">{m.max === null ? '—' : m.max.toFixed(2).replace('.', ',')}</td><td className="pl-2 text-gri">{m.durum === 'ok' ? m.not : m.durum === 'devre-disi' ? `devre dışı — ${m.not ?? ''}` : `girdi eksik — ${m.not ?? ''}`}</td></tr>)}
          <tr className="border-t border-krem-200 font-semibold"><td>Kapsayıcı / ortak</td><td colSpan={3}>{hizYaz(s.kapsayici)} · ortak {s.ortak ? hizYaz(s.ortak) : 'yok'}</td></tr>
        </tbody></table></div>
      )}
      {s.senaryolar && <ul className="mt-1 text-xs">{s.senaryolar.map((x) => <li key={x.ad}>{x.ad}: <b>{hizYaz(x.hiz)}</b></li>)}</ul>}
      {s.adimlar.length > 0 && (
        <details className="mt-2"><summary className="cursor-pointer text-xs text-camgobegi">Hesap adımları ({s.adimlar.length})</summary>
          <div className="tablo-kap"><table className="mt-1 w-full text-xs"><tbody>{s.adimlar.map((a, i) => <tr key={i} className="border-t border-krem-200"><td className="w-40 py-0.5 align-top font-semibold">{a.step}</td><td className="py-0.5">{a.detail}{a.source && <span className="text-gri"> [{a.source}]</span>}</td></tr>)}</tbody></table></div>
        </details>
      )}
      {s.uyarilar.length > 0 && <ul className="mt-2 space-y-0.5 text-[11px]">{s.uyarilar.map((u, i) => <li key={i} className={u.tur === 'uyari' ? 'text-amber-800' : 'text-gri'}>{u.tur === 'uyari' ? '⚠ ' : 'ℹ '}{u.metin}</li>)}</ul>}
    </div>
  )
}

/** Modül sayfası: sonuçlar, çarpma noktası kanıtları, uyarılar. */
export function IzSonucPaneli() {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const ayar = settings.iz
  const a = useMemo(() => izAnalizi(c as never, settings.gfh, ayar), [c, settings.gfh, ayar])
  const { izler } = izVerisi(c)
  return (
    <div className="space-y-4">
      {ayar.taslak && <div className="rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-xs" data-testid="iz-taslak">⚠ {ayar.metinler.taslakUyari} <Link to="/ayarlar/katsayilar#iz-ayar" className="underline">Ayarlar › Katsayılar › İz Analizi</Link></div>}
      <div className="kart p-4" data-rehber="iz-sonuclar">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-lacivert">İz kayıtları ve hız aralıkları</h3>
          <Link to="/dosya/veri#iz-veri" className="btn-outline !py-1 text-xs">İz kayıtlarını düzenle (Veri Girişi › İzler) →</Link>
        </div>
        <p className="mb-3 text-[11px] text-gri">{ayar.metinler.yontem}</p>
        {!izler.length ? <p className="text-sm text-gri">Henüz iz kaydı yok. Kayıtlar Veri Girişi › İzler sekmesinde girilir.</p>
          : <div className="space-y-2">{a.sonuclar.map((s) => <SonucKarti key={s.izId} k={izler[s.no - 1]} s={s} c={c} ayar={ayar} />)}</div>}
        {a.gfh.length > 0 && <p className="mt-3 text-xs text-gri">Düz fren izi (Görüş – Fren İzi – Hız): {a.gfh.map((x) => `${x.surucu}. sürücü ${x.hiz.toFixed(2).replace('.', ',')} km/sa`).join(' · ')} — <Link to="/analiz/yer-istatistik#gfh" className="text-camgobegi hover:underline">ayrıntı</Link></p>}
      </div>
      {a.poi.length > 0 && (
        <div className="kart p-4">
          <h3 className="mb-2 font-semibold text-lacivert">Çarpma noktası kanıtları <span className="text-xs font-normal text-gri">(güvenilirlik sırası — nitel)</span></h3>
          <div className="tablo-kap"><table className="w-full text-xs"><thead><tr className="text-left text-gri"><th>Sıra</th><th>Kayıt</th><th>İz</th><th className="text-right">ÇN'ye uzaklık (m)</th><th className="pl-2">Referans</th><th>Kaynak</th></tr></thead><tbody>
            {a.poi.map((p, i) => <tr key={p.kayit.id} className="border-t border-krem-200"><td className="py-0.5">{i + 1}</td><td>{p.no}</td><td>{turAdi(p.kayit.tur, ayar)}</td><td className="text-right font-mono">{String(p.kayit.poiMesafe).replace('.', ',')}</td><td className="pl-2">{p.kayit.referans}</td><td>{kaynakMetni(p.kayit)}</td></tr>)}
          </tbody></table></div>
        </div>
      )}
      {a.genelUyarilar.length > 0 && <div className="kart p-4 text-xs"><h3 className="mb-1 font-semibold text-lacivert">Genel uyarılar</h3><ul className="space-y-0.5">{a.genelUyarilar.map((u, i) => <li key={i} className={u.tur === 'uyari' ? 'text-amber-800' : 'text-gri'}>{u.metin}</li>)}</ul></div>}
      <p className="text-[11px] italic text-gri">{ayar.metinler.sinirlar}</p>
      <p className="text-[11px] text-gri">Hesaplı türler: {IZ_TURLERI.filter(hesapliMi).map((t) => turAdi(t, ayar)).join(', ')}. Diğer türler çarpma noktası ve iz kaydı içindir.</p>
    </div>
  )
}

/** RaporBlok[] → A4 (DOCX ile aynı model) */
export function RaporBloklari({ bloklar }: { bloklar: RaporBlok[] }) {
  return (
    <>
      {bloklar.map((b, i) => {
        if (b.tur === 'baslik') return <h2 key={i} className="my-2 text-center text-sm font-bold">{b.metin}</h2>
        if (b.tur === 'altbaslik') return <div key={i} className="mt-2 font-bold">{b.metin}</div>
        if (b.tur === 'paragraf') return <p key={i} className={`mt-1 ${b.italik ? 'italic' : ''} ${b.kucuk ? 'text-[9px]' : ''}`}>{typeof b.metin === 'string' ? b.metin : b.metin.map((m, j) => <span key={j} className={`${m.kalin ? 'font-bold' : ''} ${m.italik ? 'italic' : ''}`}>{m.metin}</span>)}</p>
        return (
          <div key={i} className="tablo-kap"><table className="mt-1 w-full border-collapse">
            {b.basliklar && <thead><tr>{b.basliklar.map((h) => <th key={h} className="border border-black px-1 py-0.5 text-left">{h}</th>)}</tr></thead>}
            <tbody>{b.satirlar.map((r, j) => <tr key={j}>{r.map((x, k) => <td key={k} className={`border border-black px-1 py-0.5 align-top ${b.etiketSutunu && k === 0 ? 'w-1/4 font-semibold' : ''}`}>{x}</td>)}</tr>)}</tbody>
          </table></div>
        )
      })}
    </>
  )
}

export function IzReportSection({ caseData, settings }: { caseData: CaseData; settings: Settings }) {
  return <div className="text-[11px]" data-testid="rapor-iz-analizi"><RaporBloklari bloklar={izRaporModeli(caseData, settings)} /></div>
}
