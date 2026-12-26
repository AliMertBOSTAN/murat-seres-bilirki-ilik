/** İstatistik ve Risk modülü arayüzü: Veri Girişi bloğu, modül sayfası, rapor bölümü (A4). */
import { DolduranYazisi } from '@/components/DolduranYazisi'
import { modulAlanAciklamasi } from '@/content/modulAlanAciklamalari'
import { AranmaKutusu } from '@/components/AranmaDurumu'
import { useMemo, useState } from 'react'
import { useRaporBolumu } from '@/layout/raporMenusu'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { getPath } from '@/engine/path'
import { Badge, Drawer, Field, PageHeader, Select, TextInput, Toggle } from '@/ui/primitives'
import { IR_MODUL_ID } from './ayar'
import { IR_ALANLARI, IR_KISA, IR_KARA_NOKTA_ALANLARI, IR_KARA_NOKTA_KEYS, karaNoktaAciklamasi } from './alanlar'
import { donemSuresiMetni, fmt, sureMetni, AYLAR, GUNLER, olasilikDuzeyi, riskBandi } from './compute'
import { irCozumle, irParagraflar, irRaporVar, irTablo, irAyar, riskVerisi, IR_RAPOR_BOS } from './rapor'
import { useIrRef } from './veri'

/** Sayfa 2 "Olası sıklık" seçenekleri ↔ modülün sıklık etiketleri */
const SAYFA2_SIKLIK: Record<string, string> = { 'Günlük': '1 Gün', '1 Haftalık': '1 Hafta', '1 Aylık': '1 Ay', '3 Aylık': '3 Ay', '6 Aylık': '6 Ay', '1 Yıllık': '1 Yıl', '5 Yıllık': '5 Yıl', '10 Yıllık': '10 Yıl' }

export const useIrAcik = () => useSettingsStore((s) => s.settings.enabledModules.includes(IR_MODUL_ID))

function useIr() {
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const ref = useIrRef()
  return { c, settings, ref, ...useMemo(() => irCozumle(c, settings, ref), [c, settings, ref]) }
}

/** Veri Girişi › Kaza Yer ve Zamanı ana alanları: "KGM kara nokta listesinde mi?" (Evet / Hayır / Belirlenemedi …) ve dayanak belge.
 *  Modül kapalı olsa da görünür; rapor cümlesi İstatistik ve Risk bölümünde kurulur. */
export function KgmKaraNoktaGirisi() {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  return (
    <div id="kgm-kara-nokta" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {IR_KARA_NOKTA_ALANLARI.map((a) => {
        const v = getPath(c, a.path) as string | undefined
        return (
          <AranmaKutusu key={a.key} id={`alan-${a.path}`} path={a.path}>
            <Field label={a.label} bilgi={modulAlanAciklamasi('ir', a.key)} hint={(a.key === 'kgmKaraNokta' && karaNoktaAciklamasi(v)) || a.ipucu} source={a.path}>
              {a.tur === 'secim' ? <Select options={a.secenekler ?? []} value={v ?? ''} onChange={(x) => setField(a.path, x)} aria-label={a.label} />
                : <TextInput value={v ?? ''} onChange={(x) => setField(a.path, x)} aria-label={a.label} />}
            </Field>
          </AranmaKutusu>
        )
      })}
    </div>
  )
}

/** Veri Girişi › Kaza Yer ve Zamanı: kesim kaza verisi (İstatistik ve Risk modülü). */
export function IrVeriGirisi() {
  return useIrAcik() ? <IrVeriBlogu /> : null
}

function IrVeriBlogu() {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const { r, g } = useIr()
  const risk = riskVerisi(c)
  const [tarihHatasi, setTarihHatasi] = useState<Record<string, string>>({})
  return (
    <section id="ir-veri" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">{IR_KISA} — kesim kaza verisi <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="text-[11px] text-gri">Kaza yeri kesiminde geçmiş dönemde meydana gelen kazalar (EGM / JGK / KGM yazısı). Boş bırakılırsa yalnız referans beklenti hesaplanır; hiçbir değer varsayılmaz. KGM kesimi "1. Kazanın Yeri" sayfasında seçilir{g.kesimKey ? ` (seçili: ${g.kesimKey})` : ''}.</p>
        </div>
        <Link to={`/modul/${IR_MODUL_ID}`} className="btn-outline !py-1 text-xs">Sonuçlar →</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {IR_ALANLARI.filter((a) => !IR_KARA_NOKTA_KEYS.has(a.key)).map((a) => {
          const v = getPath(c, a.path) as string | number | undefined
          // Dönem uzunluğu: tarihlerden hesaplanan, salt okunur ("1 yıl 2 ay 4 gün")
          if (a.key === 'yilSayisi') return (
            <div key={a.key} id={`alan-${a.path}`}>
              <Field label={<DolduranYazisi>{a.label}</DolduranYazisi>} bilgi={modulAlanAciklamasi('ir', a.key)} hint={a.ipucu}>
                <div className="input bg-krem" data-testid="donem-suresi">{donemSuresiMetni(risk.donemBaslangic, risk.donemBitis) ?? '—'}</div>
              </Field>
            </div>
          )
          if (a.key === 'donemBaslangic' || a.key === 'donemBitis') {
            const bit = a.key === 'donemBitis'
            return (
              <AranmaKutusu key={a.key} id={`alan-${a.path}`} path={a.path}>
                <Field label={a.label} bilgi={modulAlanAciklamasi('ir', a.key)} hint={tarihHatasi[a.key] ? <span className="font-semibold text-red-700" role="alert">{tarihHatasi[a.key]}</span> : a.ipucu}>
                  <TextInput type="date" value={String(v ?? '').slice(0, 10)} aria-label={a.label}
                    min={bit ? String(risk.donemBaslangic ?? '').slice(0, 10) || undefined : undefined}
                    max={!bit ? String(risk.donemBitis ?? '').slice(0, 10) || undefined : undefined}
                    onChange={(x) => {
                      // Bitiş başlangıçtan önce olamaz: hatalı tarih kaydedilmez
                      const bas = bit ? String(risk.donemBaslangic ?? '') : x, son = bit ? x : String(risk.donemBitis ?? '')
                      if (x && bas && son && son.slice(0, 10) < bas.slice(0, 10)) {
                        setTarihHatasi({ [a.key]: bit ? 'Bitiş tarihi başlangıç tarihinden önce olamaz.' : 'Başlangıç tarihi bitiş tarihinden sonra olamaz.' })
                        return
                      }
                      setTarihHatasi({})
                      setField(a.path, x)
                    }} />
                </Field>
              </AranmaKutusu>
            )
          }
          return (
            <AranmaKutusu key={a.key} id={`alan-${a.path}`} path={a.path}>
              <Field label={<DolduranYazisi>{a.label}</DolduranYazisi>} bilgi={modulAlanAciklamasi('ir', a.key)} hint={a.ipucu}>
                {a.tur === 'secim' ? <Select options={a.secenekler ?? []} value={v ?? ''} onChange={(x) => setField(a.path, x)} aria-label={a.label} />
                  : <TextInput type={a.tur === 'tarih' ? 'date' : 'text'} inputMode={a.tur === 'sayi' ? 'decimal' : undefined} value={v ?? ''} onChange={(x) => setField(a.path, x)} aria-label={a.label} />}
              </Field>
            </AranmaKutusu>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs" data-ir-ozet>
        <span className="rounded bg-krem px-2 py-1">YOGT: <b>{g.yogt !== null ? fmt(g.yogt, 0) : '—'}</b></span>
        {r.oran && <span className="rounded bg-krem px-2 py-1">Kaza oranı: <b>{fmt(r.oran.R)}</b> / 10⁸ taşıt-km</span>}
        {r.siklik && Number.isFinite(r.siklik.T) && <span className="rounded bg-krem px-2 py-1">Tekrarlanma: <b>{sureMetni(r.siklik.T)}</b> ({r.siklik.etiket})</span>}
      </div>
    </section>
  )
}

function Kutu({ baslik, deger, alt, ton }: { baslik: string; deger: string; alt?: string; ton?: 'uyari' | 'iyi' }) {
  return (
    <div className={`rounded-lg p-3 ${ton === 'uyari' ? 'bg-amber-50' : ton === 'iyi' ? 'bg-green-50' : 'bg-krem'}`}>
      <div className="etiket">{baslik}</div>
      <div className="font-mono text-lg font-semibold text-lacivert">{deger}</div>
      {alt && <div className="text-[11px] text-gri">{alt}</div>}
    </div>
  )
}

/** 5×5 risk matrisi (yalnız ekranda; rapora bilirkişi açarsa girer). */
function Matris({ olasilik, siddet }: { olasilik: number | null; siddet: number | null }) {
  const ayar = irAyar(useSettingsStore((s) => s.settings))
  return (
    <div className="overflow-x-auto">
      <table className="border-collapse text-[11px]" data-ir-matris>
        <thead><tr><th className="p-1 text-left text-gri">Olasılık ↓ / Şiddet →</th>{[1, 2, 3, 4, 5].map((s) => <th key={s} className="p-1 text-center font-semibold" title={ayar.matris.siddetEtiketleri[s - 1]}>{s}<div className="font-normal text-gri">{ayar.matris.siddetEtiketleri[s - 1]}</div></th>)}</tr></thead>
        <tbody>{[5, 4, 3, 2, 1].map((o) => (
          <tr key={o}><th className="p-1 text-left font-semibold">{o}</th>{[1, 2, 3, 4, 5].map((s) => {
            const b = riskBandi(o * s, ayar)
            const sec = o === olasilik && s === siddet
            return <td key={s} className={`h-9 w-16 border border-white text-center font-mono ${sec ? 'ring-2 ring-lacivert ring-offset-1' : ''}`} style={{ background: b.renk, opacity: sec ? 1 : 0.55 }} title={b.etiket}>{o * s}</td>
          })}</tr>
        ))}</tbody>
      </table>
    </div>
  )
}

export function IrPage() {
  const yerBolumu = useRaporBolumu('/analiz/yer-istatistik')
  const { c, settings, r, g, ayar, ref } = useIr()
  const setField = useCaseStore((s) => s.setField)
  const [neden, setNeden] = useState(false)
  const risk = riskVerisi(c)
  const ist = (c.istatistik ?? {}) as Record<string, unknown>
  const sayfa2 = r.siklik ? SAYFA2_SIKLIK[r.siklik.etiket] : undefined
  const paragraflar = useMemo(() => irParagraflar(c, settings, ref), [c, settings, ref])
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader sheet="Kesim istatistiği" title="İstatistik ve Risk Modülü" subtitle="KGM trafik sayımı ve kesim kaza verisinden etkilenime dayalı kaza oranı, KGM Oran–Kalite–Kontrol kritik değerleri, Poisson / ampirik Bayes, tekrarlanma süresi ve zaman bağlamı. İstatistik bağlam bilgisidir; nedensellik veya kusur sonucu doğurmaz."
        next={yerBolumu} actions={<button className="btn-outline" onClick={() => setNeden(true)}>Neden?</button>} />
      {!ref && <p className="mb-3 text-xs text-gri">KGM sayım ve il istatistikleri yükleniyor…</p>}
      {r.uyarilar.length > 0 && <ul className="mb-4 space-y-1 text-[11px]">{r.uyarilar.map((u) => <li key={u} className="rounded bg-amber-50 px-2 py-1 text-amber-900">⚠ {u}</li>)}</ul>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-ir-sonuc>
        <Kutu baslik="YOGT (taşıt/gün)" deger={g.yogt !== null ? fmt(g.yogt, 0) : '—'} alt={g.yogtKaynagi || 'KGM kesimi seçin veya elle girin'} />
        <Kutu baslik="Etkilenim (milyon taşıt-km)" deger={r.etkilenim ? fmt(r.etkilenim.m, 3) : '—'} alt={`L ${fmt(g.L)} km × Y ${fmt(g.Y)} yıl`} />
        <Kutu baslik="Kaza oranı R (ÖY / 10⁸ taşıt-km)" deger={r.oran ? fmt(r.oran.R) : 'veri yok'} alt={`Referans R̄ ${fmt(r.referans.oran)} · ${r.referans.kaynak}`} ton={r.rqc?.oranAsildi ? 'uyari' : undefined} />
        <Kutu baslik="Beklenen ÖY kaza λ" deger={r.poisson ? fmt(r.poisson.lambda, 2) : '—'} alt={r.poisson?.p !== null && r.poisson ? `P(N ≥ ${r.sayilar?.n}) = ${fmt(r.poisson.p, 3)} — ${r.poisson.anlamli ? 'anlamlı' : 'anlamlı değil'} (α ${fmt(ayar.alfa, 3)})` : 'Kaza sayısı girilmedi'} />
      </div>

      <section className="kart mt-5 p-4" data-rehber="ir-rqc">
        <h3 className="mb-2 text-base font-semibold text-lacivert">KGM Oran–Kalite–Kontrol ölçütleri <span className="text-xs font-normal text-gri">(k = {fmt(ayar.k, 3)}, süreklilik düzeltmesi “{ayar.sureklilikIsareti === '-' ? '−' : '+'}”)</span></h3>
        {!r.rqc ? <p className="text-sm text-gri" data-ir-rqc="veri-yok">Veri yok — kesim kaza sayıları ve YOGT girilince hesaplanır.</p> : (
          <div className="grid gap-3 sm:grid-cols-3" data-ir-rqc="var">
            <Kutu baslik="Oran: R / R_c" deger={`${fmt(r.oran?.R)} / ${fmt(r.rqc.Rc)}`} alt={r.rqc.oranAsildi ? 'kritik değer aşılıyor' : 'aşılmıyor'} ton={r.rqc.oranAsildi ? 'uyari' : 'iyi'} />
            <Kutu baslik="Sıklık: n / A_c" deger={`${r.sayilar?.n} / ${fmt(r.rqc.Ac, 2)}`} alt={`F̄ ${fmt(r.rqc.Fbar, 4)} ÖY/km·yıl — ${r.rqc.siklikAsildi ? 'aşılıyor' : 'aşılmıyor'}`} ton={r.rqc.siklikAsildi ? 'uyari' : 'iyi'} />
            <Kutu baslik="Şiddet: Q_j / Q_c" deger={r.rqc.Qc !== null ? `${fmt(r.rqc.Qj, 2)} / ${fmt(r.rqc.Qc, 2)}` : 'kapalı'} alt={r.rqc.Qc !== null ? `${r.rqc.siddetAsildi ? 'aşılıyor' : 'aşılmıyor'} · ${r.rqc.qcYontem === 'uyarlama' ? 'uyarlama — varsayım' : 'SweRoad σ̂'}` : 'Ayarlar\'da kapatılmış'} ton={r.rqc.siddetAsildi ? 'uyari' : r.rqc.siddetAsildi === false ? 'iyi' : undefined} />
          </div>
        )}
        <p className="mt-2 text-[11px] text-gri">Sonuç bir istatistiksel göstergedir. "Kara nokta" ifadesi yalnız KGM kaydı girilmişse kullanılır (KGM kaydı: <b>{risk.kgmKaraNokta || 'Girilmedi'}</b>).</p>
        {r.eb && <p className="mt-1 text-xs">Ampirik Bayes: w = {fmt(r.eb.w, 3)}, N_EB = <b>{fmt(r.eb.N, 2)}</b> (k = {fmt(r.eb.kod, 4)}; HSM Denk. 10-7 — Türkiye'ye kalibre değil).</p>}
        {r.epdo && <p className="mt-1 text-xs">EPDO ({ayar.agirlik.olumlu}:{ayar.agirlik.yaralanmali}:{ayar.agirlik.maddi}): <b>{fmt(r.epdo.toplam, 0)}</b> · yılda {fmt(r.epdo.yillik, 2)} · km-yıl başına {fmt(r.epdo.kmYillik, 2)}</p>}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="kart p-4">
          <h3 className="mb-2 text-base font-semibold text-lacivert">Olası sıklık ve risk matrisi</h3>
          {r.siklik && Number.isFinite(r.siklik.T) ? (
            <p className="text-sm" data-ir-siklik>Tekrarlanma süresi <b>{sureMetni(r.siklik.T)}</b> → <Badge tone="altin">{r.siklik.etiket}</Badge> <span className="text-[11px] text-gri">(dayanak: {r.siklik.kaynak === 'eb' ? 'ampirik Bayes N_EB / Y' : r.siklik.kaynak === 'gozlem' ? 'gözlenen n / Y' : 'referans λ (kaza sayısı yok)'})</span></p>
          ) : <p className="text-sm text-gri">YOGT veya kaza sayısı yok.</p>}
          {sayfa2 && <p className="mt-1 text-xs">Sayfa 2 "Olası sıklık (araç)": {String(ist.siklikArac ?? '—')} · Veriye göre <b>{sayfa2}</b> {ist.siklikArac !== sayfa2 && <button className="btn-ghost !py-0 text-xs" onClick={() => setField('istatistik.siklikArac', sayfa2)}>uygula</button>}</p>}
          <div className="mt-3"><Matris olasilik={r.matris?.olasilik ?? (r.siklik ? olasilikDuzeyi(r.siklik.T, ayar) : null)} siddet={r.matris?.siddet ?? null} /></div>
          <p className="mt-2 text-xs">{r.matris ? <>Puan <b>{r.matris.puan}</b> — <span className="rounded px-1" style={{ background: r.matris.renk }}>{r.matris.bant}</span> (şiddet: {g.buKazaSiddetKaynagi === 'elle' ? 'elle' : 'kişilerin kaza sonucundan'})</> : 'Bu kazanın şiddeti belirlenemedi (kişilerin kaza sonucu veya elle şiddet).'}</p>
          <p className="mt-1 text-[11px] text-gri">Risk matrisleri sıralı ölçekli kaba araçlardır; risk çiftlerinin yalnız küçük bir kısmını doğru sıralayabilir (Cox 2008, Risk Analysis 28(2)). Rapor sayısal değerleri esas alır.</p>
          <div className="mt-2"><Toggle checked={risk.matrisRapora === 'Evet'} onChange={(v) => setField('istatistik.risk.matrisRapora', v ? 'Evet' : 'Hayır')} label={<span className="text-xs">Risk matrisini rapora ekle (varsayılan kapalı)</span>} /></div>
        </section>
        <section className="kart p-4">
          <h3 className="mb-2 text-base font-semibold text-lacivert">Zaman, hız ve il bağlamı</h3>
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-gri">Ay</dt><dd>{r.zaman.ay ? `${r.zaman.ay.ad}: %${fmt(r.zaman.ay.pay)} (endeks ${fmt(r.zaman.ay.endeks, 2)})` : '—'}</dd>
            <dt className="text-gri">Haftanın günü</dt><dd>{r.zaman.gun ? `${r.zaman.gun.ad}: %${fmt(r.zaman.gun.pay)} (endeks ${fmt(r.zaman.gun.endeks, 2)})` : '—'}</dd>
            <dt className="text-gri">Gün ışığı</dt><dd>{r.zaman.gunIsigi ? `${r.zaman.gunIsigi.ad}: %${fmt(r.zaman.gunIsigi.pay)}; ölü/kaza ${fmt(r.zaman.gunIsigi.oluOran, 3)}` : '—'}</dd>
            <dt className="text-gri">Saat</dt><dd>{ayar.zaman.saat.length ? 'tablo var' : <span className="text-gri">kaynak yok</span>}</dd>
            <dt className="text-gri">V85 / azami hız</dt><dd>{r.hiz ? `${fmt(r.hiz.v85, 0)} / ${fmt(r.hiz.azami, 0)} km/s (fark ${r.hiz.fark > 0 ? '+' : ''}${fmt(r.hiz.fark, 0)}; sınıf ${r.hiz.sinif})` : '—'}</dd>
            <dt className="text-gri">İl ÖY / 100 000 kişi</dt><dd>{r.il ? `${r.il.ad}: ${fmt(r.il.deger, 1)} (TR ${fmt(r.il.tr, 1)}; endeks ${fmt(r.il.endeks, 2)})` : '—'}</dd>
          </dl>
          <p className="mt-2 text-[11px] text-gri">Kaynak: {ayar.zaman.kaynak}; {ayar.il.kaynak}. Bağlam bilgisidir — tek bir kazadaki davranış hakkında çıkarım için kullanılamaz.</p>
        </section>
      </div>

      <section className="kart mt-5 p-4" data-ir-rapor>
        <h3 className="mb-2 text-base font-semibold text-lacivert">Rapor metni (önizleme)</h3>
        {irRaporVar(c) ? <>{paragraflar.map((p, i) => <p key={i} className="mb-1.5 text-sm">{p}</p>)}<p className="text-[11px] italic text-gri">{ayar.metinler.sinirlama}</p></> : <p className="text-sm text-gri">Bu dosyada kesim verisi girilmediği için bölüm rapora girmez.</p>}
        <p className="mt-2 text-[11px] text-gri">Metin şablonları: Ayarlar › Katsayılar ve Sabitler › İstatistik ve Risk. Veri: <Link className="text-camgobegi hover:underline" to="/dosya/veri#ir-veri">Veri Girişi › Kaza Yer ve Zamanı</Link>.</p>
      </section>

      <Drawer open={neden} onClose={() => setNeden(false)} title="Neden? — İstatistik ve Risk hesapları">
        <ol className="space-y-2 text-sm">{r.adimlar.map((a, i) => <li key={i}><b>{a.adim}:</b> {a.detay}{a.kaynak && <div className="text-[11px] text-camgobegi">{a.kaynak}</div>}</li>)}</ol>
        <p className="mt-3 text-[11px] text-gri">Ayrıntı: docs/moduller/istatistik-risk-literatur.md · Aylar {AYLAR.length}, günler {GUNLER.length} (KGM tabloları).</p>
      </Drawer>
    </div>
  )
}

const td = 'border border-black px-1.5 py-0.5'

/** Rapor bölümü (A4) — DOCX ile aynı içerik (rapor.ts). */
export function IrReportSection({ caseData: c, settings }: { caseData: CaseData; settings: Settings }) {
  const ref = useIrRef()
  const ayar = irAyar(settings)
  const tablo = useMemo(() => irTablo(c, settings, ref), [c, settings, ref])
  const paragraflar = useMemo(() => irParagraflar(c, settings, ref), [c, settings, ref])
  return (
    <div className="text-[11px]" data-ir-rapor-bolumu>
      <h2 className="my-2 text-center text-sm font-bold">{ayar.metinler.baslik}</h2>
      {!irRaporVar(c) ? <p>{IR_RAPOR_BOS}</p> : (
        <>
          {tablo.length > 0 && <div className="tablo-kap"><table className="mb-2 w-full border-collapse"><tbody>{tablo.map(([k, v]) => <tr key={k}><td className={`${td} w-1/3 font-bold`}>{k}</td><td className={td}>{v}</td></tr>)}</tbody></table></div>}
          {paragraflar.map((p, i) => <p key={i} className="mb-1">{p}</p>)}
        </>
      )}
      <p className="mt-2 text-[9px] italic">{ayar.metinler.sinirlama}</p>
    </div>
  )
}
