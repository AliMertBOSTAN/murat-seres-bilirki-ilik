/** Koordinattan yaklaşık boyuna eğim: Veri Girişi › Yolun dikey eğimi alanında ve 2.14.2 kartında aynı kutu (engine/egim, lib/egimVeri). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { aracaGore, egimCumlesi, egimGuncel, egimOku, EGIM_KAYNAGI, EGIM_UYARISI, type EgimTahmini as Tahmin } from '@/engine/egim'
import { adresAyarBirlestir } from '@/engine/adres'
import { parseNumberTR } from '@/engine/excel-compat'
import { konumMetni, konumOku } from '@/engine/konum'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Toggle } from '@/ui/primitives'

export function EgimTahmini() {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const acik = useSettingsStore((s) => adresAyarBirlestir(s.settings.adres).egimHesabi)
  const konum = konumOku(c.kazaYeri.konum), e = egimOku(c)
  const [mesgul, setMesgul] = useState(false)
  const [hata, setHata] = useState('')
  const [adaylar, setAdaylar] = useState<{ ad: string; uzaklik: number }[]>([])
  const [yon, setYon] = useState<string | null>(null)
  if (!acik && !e) return null
  const yaz = (x: Tahmin | null) => setField('kazaYeri.egimTahmini', x && e?.rapora ? { ...x, rapora: true } : x)
  const calistir = async (is: (v: typeof import('@/lib/egimVeri'), k: NonNullable<typeof konum>) => Promise<void>) => {
    if (!konum) return
    setMesgul(true); setHata('')
    try { await is(await import('@/lib/egimVeri'), konum) } catch (x) { setHata(`Eğim hesaplanamadı: ${(x as Error).name === 'TimeoutError' ? 'sunucu zamanında yanıt vermedi' : (x as Error).message}.`); setYon((y) => y ?? ilkYon) } finally { setMesgul(false) }
  }
  // Hesap sürerken koordinat değiştiyse sonuç yazılmaz
  const ayniMi = (k: { lat: number; lon: number }) => { const s = konumOku(useCaseStore.getState().caseData.kazaYeri.konum); return !!s && s.lat === k.lat && s.lon === k.lon }
  const yoldan = (ad?: string) => calistir(async (v, k) => {
    const r = await v.yoldanEgim(k, ad)
    if (!ayniMi(k)) return
    setAdaylar(r.adaylar)
    if (r.sonuc) { yaz(r.sonuc); setYon(null) } else { setHata('Bu noktanın 60 m çevresinde haritada yol bulunamadı.'); setYon((y) => y ?? ilkYon) }
  })
  const yonden = (az: number) => calistir(async (v, k) => { const r = await v.yondenEgim(k, az); if (ayniMi(k)) { yaz(r); setAdaylar([]) } })
  const ilkYon = String(parseNumberTR(c.araclar[0]?.seyirYonu) ?? ''), az = yon === null ? undefined : parseNumberTR(yon)
  const azGecerli = az !== undefined && az >= 0 && az <= 360
  const eski = !!e && !egimGuncel(c, e)
  return (
    <div className="rounded-lg border border-krem-200 bg-kagit/40 p-3 text-sm" data-testid="egim-tahmini">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="etiket">Koordinattan yaklaşık boyuna eğim</span>
        {acik && <button type="button" className="btn-outline !py-1 text-xs" disabled={!konum || mesgul} onClick={() => void yoldan()}>{mesgul ? 'Hesaplanıyor…' : e ? 'Yeniden hesapla' : 'Koordinattan hesapla'}</button>}
      </div>
      {!konum && <p className="mt-1 text-xs text-gri">Önce <Link className="text-camgobegi hover:underline" to="/dosya/veri#kazaYeri.konum">kaza yerinin koordinatını</Link> girin.</p>}
      {konum && !e && !hata && <p className="mt-1 text-xs text-gri">Kayıtlı koordinat: {konumMetni(konum)}</p>}
      {hata && <p role="alert" className="mt-2 text-xs text-red-700">{hata}</p>}
      {acik && konum && yon !== null && (
        <div className="mt-2 flex flex-wrap items-end gap-2 text-xs">
          <label><span className="etiket">Yolun yönü (pusula °)</span><input className="input !w-28 !py-1 !text-xs" inputMode="decimal" aria-label="Yolun yönü" placeholder="0–360" value={yon} onChange={(x) => setYon(x.target.value)} /></label>
          <button type="button" className="btn-outline !py-1 text-xs" disabled={!azGecerli || mesgul} onClick={() => void yonden(az!)}>Bu yönde hesapla</button>
          <span className="text-gri">0 = kuzey, 90 = doğu, 180 = güney, 270 = batı</span>
        </div>
      )}
      {e && (
        <div className={`mt-2 ${eski ? 'opacity-60' : ''}`} data-testid="egim-sonuc">
          <p className="font-semibold text-lacivert">{egimCumlesi(e).replace(/^y/, 'Y')}</p>
          <p className="text-xs text-gri">{e.yol ? <>Yol: <b>{e.yol}</b></> : <>Doğrultu: {e.yon}°</>} · kesim {e.uzunluk} m · kot {e.kotBas.toLocaleString('tr-TR')} m → {e.kotSon.toLocaleString('tr-TR')} m</p>
          {c.araclar.map((a, i) => { const y = aracaGore(e, parseNumberTR(a.seyirYonu)); return y && <p key={i} className="text-xs">{i + 1}. aracın seyir yönüne göre: <b>{y}</b></p> })}
        </div>
      )}
      {eski && <p className="mt-1 text-xs text-amber-800">⚠ Koordinat bu hesaptan sonra değişti; yeniden hesaplayın. Eski sonuç rapora girmez.</p>}
      {e && !eski && e.uyarilar.map((u) => <p key={u} className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">⚠ {u}</p>)}
      {acik && adaylar.length > 1 && !eski && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs"><span className="text-gri">Yol doğru değilse seçin:</span>
          {adaylar.map((a) => <button key={a.ad} type="button" aria-pressed={e?.yol === a.ad} disabled={mesgul} onClick={() => void yoldan(a.ad)} className={`rounded-full border px-2.5 py-1 text-[11px] max-sm:min-h-11 ${e?.yol === a.ad ? 'border-lacivert bg-lacivert text-white' : 'border-krem-200 bg-white text-lacivert'}`}>{a.ad} ({Math.round(a.uzaklik)} m)</button>)}
        </div>
      )}
      {e && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Toggle checked={!!e.rapora} onChange={(v) => setField('kazaYeri.egimTahmini', { ...e, rapora: v })} label={<span className="text-xs">Rapora not olarak ekle (dikey eğim kartına)</span>} />
          <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => { setField('kazaYeri.egimTahmini', null); setAdaylar([]) }}>Sonucu sil</button>
        </div>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-gri"><b>Not:</b> {EGIM_UYARISI} Sınıfı ve dereceyi siz seçersiniz; bu sonuç hiçbir seçimi kendiliğinden değiştirmez.</p>
      <details className="mt-1 text-[11px] text-gri"><summary className="cursor-pointer text-camgobegi max-sm:min-h-11 max-sm:content-center">Nasıl hesaplanıyor?</summary>
        <ol className="mt-1 list-decimal space-y-0.5 pl-4">
          <li>Koordinata en yakın yolun hattı açık haritadan alınır ve iki yana en çok 150’şer metre izlenir.</li>
          <li>Hat boyunca yaklaşık 25 metrede bir, açık yükseklik verisinden kot okunur.</li>
          <li>Kotlara en uygun doğru geçirilir; eğim (%) = yükseklik farkı ÷ yatay mesafe × 100.</li>
        </ol>
        <p className="mt-1">Hesap için açık yükseklik verisi ve internet gerekir. Veri yaklaşık 25–30 metrelik karelerden oluşur ve birkaç metre yanılabilir; kısa kesimlerde ve küçük eğimlerde hata payı büyüktür. Kesin değer için yerinde ölçüm (eğimölçer, total station, GNSS) ya da yol projesi kullanın.</p>
        <p className="mt-1">Sunuculara kesin koordinat değil, yalnız kaza yerinin bulunduğu harita karesi (birkaç km) bildirilir. {EGIM_KAYNAGI}</p>
      </details>
    </div>
  )
}
