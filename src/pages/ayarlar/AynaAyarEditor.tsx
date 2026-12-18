/**
 * Ayarlar › Katsayılar › Ayna Görüş Analizi: eşikler, R46 alan tablosu (T1), kategori × sınıf tablosu (T2, "doğrulandı"
 * anahtarı), araç cinsi → kategori (T3), seri / atıf tablosu, etiketler, öneri eşlemesi, rapor metinleri ve mevzuat atıfları.
 * Değişiklikler taslaktır; Yayın sekmesinden yayınlanınca herkese uygulanır.
 */
import { FACTOR_BY_ID, INPUT_FIELDS } from '@/content'
import type { Settings } from '@/store/settingsStore'
import { AYNA_VARSAYILAN, aynaAyarBirlestir, ETIKETLER, HUCRE_ETIKET, KATEGORILER, SINIFLAR, type AynaAyar, type Etiket, type HucreKod, type Sinif } from '@/modules/ayna/ayar'
import { AYNA_KART_ID } from '@/modules/ayna/alanlar'
import { Badge, Field, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const ARAC_CINSLERI = ((INPUT_FIELDS as unknown as { grs1: { path: string; options?: string[] | null }[] }).grs1.find((f) => f.path === 'araclar[].cinsi')?.options ?? []).filter((x) => x && !['Diğer', 'Belirlenemedi'].includes(x))
const sayi = (v: string) => Number(v.replace(',', '.'))
const KART = FACTOR_BY_ID.get(AYNA_KART_ID)?.st02

export function AynaAyarEditor({ settings, update }: { settings: Settings; update: U }) {
  const a = aynaAyarBirlestir(settings.ayna)
  const kaydet = (p: Partial<AynaAyar>) => update((s) => ({ ayna: { ...aynaAyarBirlestir(s.ayna), ...p } }))
  const farkli = (k: keyof AynaAyar) => JSON.stringify(a[k]) !== JSON.stringify(AYNA_VARSAYILAN[k]) ? '!bg-altin-100' : ''
  const sk = a.kategoriTablosu
  const hucre = (kat: string, s: Sinif, v: HucreKod) => kaydet({ kategoriTablosu: { ...sk, hucreler: { ...sk.hucreler, [kat]: { ...sk.hucreler[kat], [s]: v } } } })
  const alan = (i: number, j: number, p: Partial<{ genislik: number; basla: number; bitis: number | null }>) => kaydet({ alanlar: { ...a.alanlar, siniflar: a.alanlar.siniflar.map((x, m) => (m !== i ? x : { ...x, dikdortgenler: x.dikdortgenler.map((r, n) => (n === j ? { ...r, ...p } : r)) })) } })
  const met = a.metinler
  return (
    <div className="kart p-4 lg:col-span-2" id="ayna-ayar">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-lacivert">Ayna Görüş Analizi</h3>
        {sk.dogrulandi ? <Badge tone="yesil">kategori tablosu doğrulandı</Badge> : <Badge tone="altin">kategori tablosu doğrulanmadı</Badge>}
      </div>
      <p className="mb-3 text-xs text-gri">Kaynaklar ve gerekçeler: docs/moduller/ayna-literatur.md. Sarı alanlar paket değerinden farklıdır.</p>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Field label="Kontrol aralığı (s)" hint="Lee ve ark. 2004; Mourant & Donohue 1974"><TextInput type="number" step="0.1" value={a.pencere} onChange={(v) => kaydet({ pencere: sayi(v) })} className={farkli('pencere')} /></Field>
        <Field label="Asgari ayna bakışı (s)" hint="Taoka 1990, %5'lik değer"><TextInput type="number" step="0.01" value={a.bakisMin} onChange={(v) => kaydet({ bakisMin: sayi(v) })} className={farkli('bakisMin')} /></Field>
        <Field label="Ön doğrudan görüş yarı açısı (°)" hint="UN R125: 180° ön görüş (M1)"><TextInput type="number" value={a.thetaOn} onChange={(v) => kaydet({ thetaOn: sayi(v) })} className={farkli('thetaOn')} /></Field>
        <Field label={<span>Omuz kontrolü sınırı (°) <Badge tone="altin">varsayım</Badge></span>} hint="Kaynak bulunamadı; değiştirilebilir"><TextInput type="number" value={a.thetaOmuz} onChange={(v) => kaydet({ thetaOmuz: sayi(v) })} className={farkli('thetaOmuz')} /></Field>
        <Field label="A sütunu sınırı (°)" hint="UN R125 §5.1.2 (rapor notu)"><TextInput type="number" value={a.aSutunuSinir} onChange={(v) => kaydet({ aSutunuSinir: sayi(v) })} className={farkli('aSutunuSinir')} /></Field>
        <Field label={<span>Sayısal tolerans (s) <Badge tone="altin">varsayım</Badge></span>}><TextInput type="number" step="0.01" value={a.epsilon} onChange={(v) => kaydet({ epsilon: sayi(v) })} className={farkli('epsilon')} /></Field>
      </div>

      <details className="mt-3 rounded-lg border border-krem-200 p-2" open>
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">T1 — R46 asgari görüş alanları (yer düzlemi, m)</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Field label="Sürüm etiketi"><TextInput value={a.alanlar.surum} onChange={(v) => kaydet({ alanlar: { ...a.alanlar, surum: v } })} /></Field>
          <Field label="Kaynak"><TextInput value={a.alanlar.kaynak} onChange={(v) => kaydet({ alanlar: { ...a.alanlar, kaynak: v } })} /></Field>
        </div>
        <div className="tablo-kap"><table className="mt-2 w-full text-xs" aria-label="R46 alan tablosu"><thead><tr className="text-left text-gri"><th>Sınıf</th><th>Genişlik</th><th>Başlangıç (göz gerisi)</th><th>Bitiş (boş = ufka)</th></tr></thead><tbody>
          {a.alanlar.siniflar.flatMap((x, i) => x.dikdortgenler.map((r, j) => (
            <tr key={`${i}-${j}`} className="border-t border-krem-200">
              <td>{j === 0 ? `${x.sinif} — ${x.ad}` : ''}</td>
              <td><TextInput type="number" step="0.1" value={r.genislik} onChange={(v) => alan(i, j, { genislik: sayi(v) })} className="!w-20 !py-0.5 !text-xs" aria-label={`Sınıf ${x.sinif} genişlik ${j + 1}`} /></td>
              <td><TextInput type="number" step="0.05" value={r.basla} onChange={(v) => alan(i, j, { basla: sayi(v) })} className="!w-20 !py-0.5 !text-xs" /></td>
              <td><TextInput type="number" step="0.05" value={r.bitis ?? ''} onChange={(v) => alan(i, j, { bitis: v === '' ? null : sayi(v) })} className="!w-20 !py-0.5 !text-xs" /></td>
            </tr>)))}
        </tbody></table></div>
        <p className="mt-1 text-[11px] text-gri">Ön ayna (VI): başlangıç / bitiş aracın en ön noktasından ileri; genişlik yolcu tarafı ötesine taşma. İç ayna (I): genişlik orta düzleme simetrik.</p>
      </details>

      <details className="mt-3 rounded-lg border border-krem-200 p-2" open={!sk.dogrulandi || undefined}>
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">T2 — Kategori × ayna sınıfı (R46 §15.2.1.1.1)</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Kaynak"><TextInput value={sk.kaynak} onChange={(v) => kaydet({ kategoriTablosu: { ...sk, kaynak: v } })} /></Field>
          <Toggle checked={sk.dogrulandi} onChange={(v) => kaydet({ kategoriTablosu: { ...sk, dogrulandi: v } })} label={<span className="text-xs">Resmî metinle doğrulandı (uyarıyı kaldır)</span>} />
        </div>
        <div className="overflow-x-auto"><table className="mt-2 w-full text-xs" aria-label="Kategori sınıf tablosu"><thead><tr className="text-left text-gri"><th>Kategori</th>{SINIFLAR.map((s) => <th key={s}>Sınıf {s}</th>)}</tr></thead><tbody>
          {Object.keys(sk.hucreler).map((kat) => <tr key={kat} className="border-t border-krem-200"><td className="font-semibold">{kat}</td>{SINIFLAR.map((s) => <td key={s}><Select className="!py-0 !text-[11px]" value={sk.hucreler[kat][s]} onChange={(v) => hucre(kat, s, (v || 'yok') as HucreKod)} options={Object.entries(HUCRE_ETIKET).map(([value, label]) => ({ value, label }))} placeholder="—" /></td>)}</tr>)}
        </tbody></table></div>
        <p className="mt-1 text-[11px] text-gri">İkame: zorunlu Sınıf III yerine Sınıf II kabul edilir (R46, M1 / N1).</p>
      </details>

      <details className="mt-3 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">T3 — Araç cinsi → UN kategorisi · R46 serisi / atıf</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ARAC_CINSLERI.map((c) => <Field key={c} label={c}><Select value={a.cinsKategori[c] ?? ''} onChange={(v) => kaydet({ cinsKategori: { ...a.cinsKategori, [c]: v } })} options={KATEGORILER.map((k) => ({ value: k.id, label: k.ad }))} placeholder="— elle seçim gerekli —" /></Field>)}
        </div>
        <div className="tablo-kap"><table className="mt-3 w-full text-xs" aria-label="Seri tablosu"><thead><tr className="text-left text-gri"><th>İlk tescil ≥ (YYYY-AA-GG; boş = en eski)</th><th>Seri</th><th>Rapordaki atıf</th><th /></tr></thead><tbody>
          {a.seriTablosu.map((r, i) => <tr key={i} className="border-t border-krem-200">
            <td><TextInput value={r.tescilBaslangic} onChange={(v) => kaydet({ seriTablosu: a.seriTablosu.map((x, j) => (j === i ? { ...x, tescilBaslangic: v } : x)) })} className="!py-0.5 !text-xs" /></td>
            <td><TextInput value={r.seri} onChange={(v) => kaydet({ seriTablosu: a.seriTablosu.map((x, j) => (j === i ? { ...x, seri: v } : x)) })} className="!w-16 !py-0.5 !text-xs" /></td>
            <td><TextInput value={r.atif} onChange={(v) => kaydet({ seriTablosu: a.seriTablosu.map((x, j) => (j === i ? { ...x, atif: v } : x)) })} className="!py-0.5 !text-xs" /></td>
            <td>{a.seriTablosu.length > 1 && <button className="btn-ghost !px-1 !py-0 text-xs text-red-700" onClick={() => kaydet({ seriTablosu: a.seriTablosu.filter((_, j) => j !== i) })}>×</button>}</td>
          </tr>)}
        </tbody></table></div>
        <button className="btn-outline mt-1 !py-0.5 text-xs" onClick={() => kaydet({ seriTablosu: [...a.seriTablosu, { tescilBaslangic: '', seri: '', atif: '' }] })}>+ Seri satırı</button>
      </details>

      <details className="mt-3 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Etiketler ve “Araç aynaları ve dolaylı görüş sistemleri” kartı öneri eşlemesi (bilirkişi "Uygula" demeden karta yazılmaz)</summary>
        <div className="tablo-kap"><table className="mt-2 w-full text-xs"><thead><tr className="text-left text-gri"><th>Kod</th><th>Etiket</th><th>Nedensellik derecesi</th><th>Durum sınıfı</th><th>İnceleme durumu</th><th>Somut tespit kodları</th></tr></thead><tbody>
          {ETIKETLER.map((e: Etiket) => { const m = a.oneriEslemesi[e]; const set = (p: Partial<typeof m>) => kaydet({ oneriEslemesi: { ...a.oneriEslemesi, [e]: { ...m, ...p } } }); return (
            <tr key={e} className="border-t border-krem-200 align-top">
              <td className="font-mono">{e}</td>
              <td><TextInput value={a.etiketler[e]} onChange={(v) => kaydet({ etiketler: { ...a.etiketler, [e]: v } })} className="!py-0.5 !text-xs" aria-label={`${e} etiketi`} /></td>
              <td><Select className="!py-0 !text-[11px]" value={m.derece} onChange={(v) => set({ derece: v })} options={(KART?.dereceler ?? []).map((d) => d.ad)} placeholder="— öneri yok —" /></td>
              <td><Select className="!py-0 !text-[11px]" value={m.sinif} onChange={(v) => set({ sinif: v })} options={(KART?.siniflar ?? []).map((s) => ({ value: s.kod, label: `${s.kod} ${s.ad}` }))} placeholder="—" /></td>
              <td><Select className="!py-0 !text-[11px]" value={m.incelemeKod} onChange={(v) => set({ incelemeKod: v })} options={(KART?.incelemeDurumlari ?? []).map((s) => ({ value: s.kod, label: `${s.kod} ${s.metin}` }))} placeholder="—" /></td>
              <td><TextInput value={m.somutKodlar.join(', ')} onChange={(v) => set({ somutKodlar: v.split(/[;,]\s*/).map((x) => x.trim()).filter(Boolean) })} className="!py-0.5 !text-xs" /></td>
            </tr>) })}
        </tbody></table></div>
      </details>

      <details className="mt-3 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Rapor metinleri ve mevzuat atıfları</summary>
        <div className="mt-2 grid gap-2">
          <Field label="Bölüm başlığı"><TextInput value={met.baslik} onChange={(v) => kaydet({ metinler: { ...met, baslik: v } })} /></Field>
          <Field label="Yöntem paragrafı" hint="Yer tutucu: {atif}"><TextArea value={met.yontem} onChange={(v) => kaydet({ metinler: { ...met, yontem: v } })} rows={4} /></Field>
          <Field label="Değerlendirme paragrafı" hint="{arac} {kategori} {manevra} {hedef} {x0} {konumX} {y0} {konumY} {P} {siniflar} {gorunurSure} {disindaSure} {etiketCumlesi}"><TextArea value={met.degerlendirme} onChange={(v) => kaydet({ metinler: { ...met, degerlendirme: v } })} rows={4} /></Field>
          {ETIKETLER.map((e) => <Field key={e} label={`Sonuç cümlesi ${e}`}><TextArea value={met.cumleler[e]} onChange={(v) => kaydet({ metinler: { ...met, cumleler: { ...met.cumleler, [e]: v } } })} rows={2} /></Field>)}
          {(Object.keys(met.bayraklar) as (keyof typeof met.bayraklar)[]).map((k) => <Field key={k} label={`Not: ${k}`} hint="Yer tutucular: {sure} {ilk} {tepki} {dg} {hgerek} {hh}"><TextArea value={met.bayraklar[k]} onChange={(v) => kaydet({ metinler: { ...met, bayraklar: { ...met.bayraklar, [k]: v } } })} rows={2} /></Field>)}
          <Field label="Dipnot"><TextArea value={met.dipnot} onChange={(v) => kaydet({ metinler: { ...met, dipnot: v } })} rows={2} /></Field>
          <Field label="Doğrulanmamış tablo notu"><TextArea value={met.dogrulanmadiNotu} onChange={(v) => kaydet({ metinler: { ...met, dogrulanmadiNotu: v } })} rows={2} /></Field>
        </div>
        <div className="tablo-kap"><table className="mt-3 w-full text-xs" aria-label="Mevzuat atıfları"><thead><tr className="text-left text-gri"><th>Mevzuat</th><th>Hüküm (özet)</th><th /></tr></thead><tbody>
          {a.atiflar.map((x, i) => <tr key={i} className="border-t border-krem-200 align-top">
            <td><TextInput value={x.kod} onChange={(v) => kaydet({ atiflar: a.atiflar.map((y, j) => (j === i ? { ...y, kod: v } : y)) })} className="!w-32 !py-0.5 !text-xs" /></td>
            <td><TextArea value={x.metin} onChange={(v) => kaydet({ atiflar: a.atiflar.map((y, j) => (j === i ? { ...y, metin: v } : y)) })} rows={2} /></td>
            <td><button className="btn-ghost !px-1 !py-0 text-xs text-red-700" onClick={() => kaydet({ atiflar: a.atiflar.filter((_, j) => j !== i) })}>×</button></td>
          </tr>)}
        </tbody></table></div>
        <button className="btn-outline mt-1 !py-0.5 text-xs" onClick={() => kaydet({ atiflar: [...a.atiflar, { kod: '', metin: '' }] })}>+ Atıf</button>
      </details>

      <button className="btn-ghost mt-3 !py-0.5 text-xs" onClick={() => { if (confirm('Ayna Görüş Analizi ayarları paket değerlerine dönsün mü?')) update({ ayna: AYNA_VARSAYILAN }) }}>Varsayılana dön</button>
    </div>
  )
}
