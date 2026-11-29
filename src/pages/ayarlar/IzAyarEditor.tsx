/**
 * Ayarlar › Katsayılar › İz Analizi: katsayılar, eşikler, tablolar (motosiklet, yaya zemini, fırlatma modelleri),
 * çarpma noktası kanıt sırası, öneri eşlemesi, hedef kartlar, etiketler, rapor metinleri ve kaynakça.
 * Değişiklikler taslaktır; merkezi Yayın akışıyla herkese uygulanır. μ tablosu ve g: Görüş – Fren İzi – Hız (ortak).
 */
import type { ReactNode } from 'react'
import type { Settings } from '@/store/settingsStore'
import { IZ_TURLERI, IZ_VARSAYILAN, IZ_HOOK_KARTLARI, type FirlatmaModeli, type IzAyar, type IzTur, type OneriDurumu, type YayaGrubu } from '@/modules/iz-analizi/ayar'
import { INCELEME_DURUMLARI } from '@/engine/types'
import { Badge, Field, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const sayi = (v: string) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0 }
const bosSayi = (v: string): number | null => (String(v).trim() === '' ? null : sayi(v))
const degisti = (a: unknown, b: unknown) => (JSON.stringify(a) !== JSON.stringify(b) ? 'bg-altin-100' : '')

function Bolum({ baslik, children, not }: { baslik: string; children: ReactNode; not?: string }) {
  return <div className="rounded-lg border border-krem-200 p-3"><h4 className="etiket mb-2">{baslik}</h4>{not && <p className="mb-2 text-[11px] text-gri">{not}</p>}{children}</div>
}

export function IzAyarEditor({ settings, update }: { settings: Settings; update: U }) {
  const a = settings.iz
  const d = IZ_VARSAYILAN
  const set = (p: Partial<IzAyar>) => update((s) => ({ iz: { ...s.iz, ...p } }))
  const sayiAlan = ({ k, label, step = '0.01', not }: { k: keyof IzAyar; label: string; step?: string; not?: string }) => (
    <Field key={k} label={label} hint={not}><TextInput type="number" step={step} value={a[k] as number} onChange={(v) => set({ [k]: sayi(v) } as Partial<IzAyar>)} className={degisti(a[k], d[k])} /></Field>
  )
  const ciftAlan = ({ deger, varsayilan, onChange, label }: { deger: [number, number]; varsayilan: [number, number]; onChange: (v: [number, number]) => void; label: string }) => (
    <Field key={label} label={label}><div className="flex gap-1"><TextInput type="number" step="0.01" value={deger[0]} onChange={(v) => onChange([sayi(v), deger[1]])} className={degisti(deger[0], varsayilan[0])} aria-label={`${label} en az`} /><TextInput type="number" step="0.01" value={deger[1]} onChange={(v) => onChange([deger[0], sayi(v)])} className={degisti(deger[1], varsayilan[1])} aria-label={`${label} en çok`} /></div></Field>
  )
  const setModel = (i: number, p: Partial<FirlatmaModeli>) => set({ firlatmaModelleri: a.firlatmaModelleri.map((m, j) => (j === i ? { ...m, ...p } : m)) })
  const setKat = (i: number, g: YayaGrubu, uc: 0 | 1, v: string) => {
    const m = a.firlatmaModelleri[i]; const eski = m.katsayilar[g] ?? [0, 0]
    const n = bosSayi(v)
    const yeni: [number, number] | null = n === null && (uc === 0 ? !eski[1] : !eski[0]) ? null : (uc === 0 ? [n ?? 0, eski[1]] : [eski[0], n ?? 0])
    setModel(i, { katsayilar: { ...m.katsayilar, [g]: yeni } })
  }
  const tasi = (i: number, y: number) => { const n = [...a.poiSirasi]; const j = i + y; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; set({ poiSirasi: n }) }
  return (
    <div className="kart p-4 lg:col-span-2" id="iz-ayar">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-lacivert">İz Analizi — katsayılar, tablolar ve metinler</h3>
        <div className="flex items-center gap-2">
          <Toggle checked={a.taslak} onChange={(v) => set({ taslak: v })} label={<span className="text-xs">Katsayılar doğrulanmamış (taslak uyarısı)</span>} />
          <button className="btn-ghost !py-0.5 text-xs" onClick={() => update({ iz: IZ_VARSAYILAN })}>Varsayılana dön</button>
        </div>
      </div>
      <p className="mb-3 text-[11px] text-gri">Kaynaklar: docs/moduller/iz-analizi-literatur.md §6. "varsayım" notlu değerlerin kaynaklı karşılığı bulunamamıştır. μ tablosu ve g yukarıdaki Görüş – Fren İzi – Hız ayarlarından ortak kullanılır. Varsayılandan farklı hücreler sarı.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        <Bolum baslik="Belirsizlik ve toleranslar">
          <div className="grid gap-2 sm:grid-cols-2">
            {sayiAlan({ k: 'muBandi', label: 'μ bandı (oran, ±)', not: 'varsayım: 0,10' })}
            {sayiAlan({ k: 'uzunlukToleransOrani', label: 'Uzunluk toleransı (oran)', not: 'varsayım: 0,02' })}
            {sayiAlan({ k: 'uzunlukToleransMin', label: 'Uzunluk toleransı en az (m)', not: 'varsayım: 0,10' })}
            {sayiAlan({ k: 'ordinatTolerans', label: 'Orta ordinat toleransı (m)', not: 'varsayım: 0,02' })}
          </div>
        </Bolum>
        <Bolum baslik="Savrulma (kritik hız)">
          <div className="grid gap-2 sm:grid-cols-3">
            {sayiAlan({ k: 'lambournBandi', label: 'Yöntem bandı (±)', not: 'Lambourn 1989: 0,10' })}
            {sayiAlan({ k: 'kirisMin', label: 'Kiriş en az (m)', step: '1', not: 'Lambourn ~15 m' })}
            {sayiAlan({ k: 'kirisMax', label: 'Kiriş en çok (m)', step: '1', not: 'Amirault 2009: 20 m' })}
            {sayiAlan({ k: 'mcMin', label: 'M/C alt eşik', not: 'varsayım' })}
            {sayiAlan({ k: 'mcMax', label: 'M/C üst eşik', not: 'varsayım' })}
            {sayiAlan({ k: 'izGenisligi', label: 'Varsayılan iz genişliği t (m)', not: 'varsayım: 1,50' })}
            {sayiAlan({ k: 'dever', label: 'Varsayılan dever (%)', step: '0.5', not: 'varsayım: 0' })}
          </div>
        </Bolum>
        <Bolum baslik="Sürüklenme ve motosiklet" not="Çarpma sonrası f = [k_min ; k_max]·μ (varsayım). Motosiklet: Bartlett 2007 / Peck vd., ortalama ±1 SS.">
          <div className="grid gap-2 sm:grid-cols-3">
            {ciftAlan({ label: 'Çarpma sonrası k', deger: a.carpmaSonrasiK, varsayilan: d.carpmaSonrasiK, onChange: (v) => set({ carpmaSonrasiK: v }) })}
            {ciftAlan({ label: 'Motosiklet f (genel)', deger: a.motosiklet.genel, varsayilan: d.motosiklet.genel, onChange: (v) => set({ motosiklet: { ...a.motosiklet, genel: v } }) })}
            {ciftAlan({ label: 'Motosiklet f (spor)', deger: a.motosiklet.spor, varsayilan: d.motosiklet.spor, onChange: (v) => set({ motosiklet: { ...a.motosiklet, spor: v } }) })}
          </div>
        </Bolum>
        <Bolum baslik="Yaya zemini ve Searle" not="Searle ve Searle 1983: asfalt 0,66, çim 0,79. Boş μ: o zeminde Searle hesaplanmaz.">
          <div className="tablo-kap"><table className="w-full text-xs"><thead><tr className="text-left text-gri"><th>Zemin</th><th>μ</th><th>Kaynak</th></tr></thead><tbody>
            {a.yayaZeminleri.map((z, i) => <tr key={z.id} className="border-t border-krem-200"><td><TextInput value={z.ad} onChange={(v) => set({ yayaZeminleri: a.yayaZeminleri.map((x, j) => (j === i ? { ...x, ad: v } : x)) })} className="!py-0.5 !text-xs" /></td><td className="w-20"><TextInput type="number" step="0.01" value={z.mu ?? ''} onChange={(v) => set({ yayaZeminleri: a.yayaZeminleri.map((x, j) => (j === i ? { ...x, mu: bosSayi(v) } : x)) })} className="!py-0.5 !text-xs" aria-label={`${z.ad} μ`} /></td><td><TextInput value={z.kaynak} onChange={(v) => set({ yayaZeminleri: a.yayaZeminleri.map((x, j) => (j === i ? { ...x, kaynak: v } : x)) })} className="!py-0.5 !text-xs" /></td></tr>)}
          </tbody></table></div>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {sayiAlan({ k: 'yayaMuBandi', label: 'Yaya μ bandı (±)', not: 'varsayım: 0,10' })}
            {sayiAlan({ k: 'cocukYasi', label: 'Çocuk yaş eşiği', step: '1', not: 'varsayım: 15' })}
            {sayiAlan({ k: 'yayaH', label: 'Kütle merkezi H (m)', not: 'varsayım: 1,0' })}
          </div>
          <div className="mt-2"><Toggle checked={a.searleYukseklik} onChange={(v) => set({ searleYukseklik: v })} label={<span className="text-xs">Searle yükseklik terimi (S − μH) — orijinalden doğrulanmalı</span>} /></div>
        </Bolum>
        <div className="lg:col-span-2"><Bolum baslik="Yaya fırlatma modelleri" not="v [km/sa] = a · S^üs. Katsayısı ya da üssü boş model hesaba girmez (Toor / Appleby: makaleden girilene kadar pasif). Searle fizik modelidir; katsayı kullanmaz.">
          <div className="tablo-kap"><table className="w-full text-xs"><thead><tr className="text-left text-gri"><th>Aktif</th><th>Model</th><th>Üs</th><th>Yetişkin a (en az / en çok)</th><th>Çocuk a</th><th>Yuvarlanmalı a</th><th>Kaynak</th></tr></thead><tbody>
            {a.firlatmaModelleri.map((m, i) => (
              <tr key={m.id} className="border-t border-krem-200 align-top">
                <td><input type="checkbox" checked={m.aktif} onChange={(e) => setModel(i, { aktif: e.target.checked })} aria-label={`${m.ad} aktif`} /></td>
                <td className="w-40"><TextInput value={m.ad} onChange={(v) => setModel(i, { ad: v })} className="!py-0.5 !text-xs" /></td>
                <td className="w-16">{m.id === 'searle' ? '—' : <TextInput type="number" step="0.01" value={m.us ?? ''} onChange={(v) => setModel(i, { us: bosSayi(v) })} className="!py-0.5 !text-xs" aria-label={`${m.ad} üs`} />}</td>
                {(['yetiskin', 'cocuk', 'yuvarlanma'] as YayaGrubu[]).map((g) => <td key={g}>{m.id === 'searle' ? '—' : <div className="flex gap-0.5">{([0, 1] as const).map((uc) => <TextInput key={uc} type="number" step="0.01" value={m.katsayilar[g]?.[uc] ?? ''} onChange={(v) => setKat(i, g, uc, v)} className="!w-16 !py-0.5 !text-xs" aria-label={`${m.ad} ${g} ${uc ? 'en çok' : 'en az'}`} />)}</div>}</td>)}
                <td><TextInput value={m.kaynak} onChange={(v) => setModel(i, { kaynak: v })} className="!py-0.5 !text-xs" /></td>
              </tr>
            ))}
          </tbody></table></div>
        </Bolum></div>
        <Bolum baslik="Çarpma noktası kanıt sırası" not="En güçlüden zayıfa (Fricke 1990'a dayanan uygulama sıralaması).">
          <ol className="space-y-0.5 text-xs">{a.poiSirasi.map((t, i) => <li key={t} className="flex items-center justify-between gap-2"><span>{i + 1}. {a.etiketler.turler[t]}</span><span><button className="btn-ghost !px-1.5 !py-0 text-xs" onClick={() => tasi(i, -1)} disabled={i === 0}>↑</button><button className="btn-ghost !px-1.5 !py-0 text-xs" onClick={() => tasi(i, 1)} disabled={i === a.poiSirasi.length - 1}>↓</button></span></li>)}</ol>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {sayiAlan({ k: 'dokuntuEsigi', label: 'Döküntü–ÇN eşiği (m)', step: '1', not: 'varsayım: 10' })}
            <Field label="Diş derinliği 4+ tekerlek (mm)"><TextInput type="number" step="0.1" value={a.disDerinligi.dortVeFazla} onChange={(v) => set({ disDerinligi: { ...a.disDerinligi, dortVeFazla: sayi(v) } })} /></Field>
            <Field label="Diş derinliği <4 tekerlek (mm)"><TextInput type="number" step="0.1" value={a.disDerinligi.dorttenAz} onChange={(v) => set({ disDerinligi: { ...a.disDerinligi, dorttenAz: sayi(v) } })} /></Field>
          </div>
        </Bolum>
        <Bolum baslik="Öneri → İnceleme Durumu (onay bekler)" not="Öneri yalnız görünen (taslak olmayan ya da taslaklar açıkken) kartlarda gösterilir; bilirkişi Uygula demeden karta yazılmaz.">
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(d.oneriEslemesi) as OneriDurumu[]).map((k) => <Field key={k} label={{ 'hesaplandi': 'Hesaplandı', 'eksik-veri': 'Eksik veri', 'kosul-saglanmadi': 'Koşul sağlanmadı', 'dusuk-guven': 'Kaynak güveni düşük' }[k]}><Select options={INCELEME_DURUMLARI} value={a.oneriEslemesi[k]} onChange={(v) => set({ oneriEslemesi: { ...a.oneriEslemesi, [k]: v } })} /></Field>)}
          </div>
        </Bolum>
        <div className="lg:col-span-2"><Bolum baslik="İz türleri: ad ve hedef kartlar" not={`Hedef kart kimlikleri virgülle; yalnız şu kartlar öneri alabilir: ${IZ_HOOK_KARTLARI.join(', ')}`}>
          <div className="tablo-kap"><table className="w-full text-xs"><tbody>{IZ_TURLERI.map((t: IzTur) => (
            <tr key={t} className="border-t border-krem-200"><td className="w-28 font-mono text-[10px] text-gri">{t}</td>
              <td className="w-64"><TextInput value={a.etiketler.turler[t]} onChange={(v) => set({ etiketler: { ...a.etiketler, turler: { ...a.etiketler.turler, [t]: v } } })} className="!py-0.5 !text-xs" aria-label={`${t} adı`} /></td>
              <td><TextInput value={(a.hedefKartlar[t] ?? []).join(', ')} onChange={(v) => set({ hedefKartlar: { ...a.hedefKartlar, [t]: v.split(/\s*,\s*/).filter(Boolean) } })} className={`!py-0.5 !text-xs ${degisti(a.hedefKartlar[t], d.hedefKartlar[t])}`} aria-label={`${t} hedef kartlar`} />
                {(a.hedefKartlar[t] ?? []).filter((x) => !IZ_HOOK_KARTLARI.includes(x)).map((x) => <Badge key={x} tone="kirmizi">{x}: öneri alamaz</Badge>)}</td></tr>
          ))}</tbody></table></div>
        </Bolum></div>
        <Bolum baslik="Seçenek listeleri (satır başına bir değer)">
          {(['kaynakBelgeleri', 'olcumYontemleri', 'guvenDuzeyleri'] as const).map((k) => <Field key={k} label={{ kaynakBelgeleri: 'Kaynak belgeler', olcumYontemleri: 'Ölçüm yöntemleri', guvenDuzeyleri: 'Güven düzeyleri' }[k]} className="mb-2"><TextArea rows={3} value={a.etiketler[k].join('\n')} onChange={(v) => set({ etiketler: { ...a.etiketler, [k]: v.split('\n').map((x) => x.trim()).filter(Boolean) } })} /></Field>)}
        </Bolum>
        <Bolum baslik="Kaynakça (raporda; satır başına bir kaynak)">
          <TextArea rows={10} value={a.kaynakca.join('\n')} onChange={(v) => set({ kaynakca: v.split('\n').map((x) => x.trim()).filter(Boolean) })} />
        </Bolum>
        <div className="lg:col-span-2"><Bolum baslik="Rapor ve öneri metinleri" not="Öneri şablonu: {sahip} {iz} {olcu} {kaynak} {aralik} {uyari}. Azami hız cümleleri: {limit}.">
          <div className="grid gap-2 md:grid-cols-2">
            {(Object.keys(d.metinler) as (keyof IzAyar['metinler'])[]).map((k) => (
              <Field key={k} label={{ baslik: 'Bölüm başlığı', yontem: 'Yöntem paragrafı', sinirlar: 'Sınırlar paragrafı', taslakUyari: 'Taslak (doğrulanmamış) uyarısı', oneriSablonu: 'Öneri şablonu', azamiAlti: 'Azami hız: altında', azamiKapsar: 'Azami hız: kapsıyor', azamiUstu: 'Azami hız: üzerinde', asgariNotu: 'Asgari hız notu' }[k]}>
                <TextArea rows={k === 'yontem' || k === 'sinirlar' ? 4 : 2} value={a.metinler[k]} onChange={(v) => set({ metinler: { ...a.metinler, [k]: v } })} className={degisti(a.metinler[k], d.metinler[k])} />
              </Field>
            ))}
          </div>
        </Bolum></div>
      </div>
    </div>
  )
}
