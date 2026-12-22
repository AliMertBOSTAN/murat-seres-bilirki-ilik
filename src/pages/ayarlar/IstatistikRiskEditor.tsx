/**
 * Ayarlar › Katsayılar ve Sabitler › İstatistik ve Risk modülü.
 * Referans oranlar, KGM Oran–Kalite–Kontrol sabitleri, ağırlıklar, EB, sıklık eşikleri, risk matrisi,
 * zaman tabloları, gün durumu eşlemesi, öneri ve rapor metinleri. Değişiklikler taslaktır; Yayın sekmesinden yayınlanır.
 */
import type { ReactNode } from 'react'
import type { Settings } from '@/store/settingsStore'
import { effectiveProfiles, STATUS_INPUTS } from '@/content'
import { decideStatus } from '@/engine/status'
import { parseNumberTR } from '@/engine/excel-compat'
import { ALFA_SECENEKLERI, IR_METIN_ETIKETLERI, IR_METIN_VARSAYILAN, IR_VARSAYILAN, mergeIrAyar, type IrMetinAnahtari, type IstatistikRiskAyar } from '@/modules/istatistik-risk/ayar'
import { AYLAR, GUNLER } from '@/modules/istatistik-risk/compute'
import { Field, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void

function Sayi({ value, onChange, className, aria }: { value: number | null | undefined; onChange: (v: number | null) => void; className?: string; aria?: string }) {
  return <TextInput inputMode="decimal" aria-label={aria} className={className ?? '!py-0.5 !text-xs'} value={value === null || value === undefined ? '' : String(value).replace('.', ',')} onChange={(v) => { const n = parseNumberTR(v); onChange(n === undefined ? null : n) }} />
}
const Kart = ({ baslik, children, aciklama }: { baslik: string; children: ReactNode; aciklama?: ReactNode }) => (
  <div className="rounded-lg border border-krem-200 p-3"><h4 className="mb-1 text-sm font-semibold text-lacivert">{baslik}</h4>{aciklama && <p className="mb-2 text-[11px] text-gri">{aciklama}</p>}{children}</div>
)
const sil = 'btn-ghost !px-1 !py-0 text-[11px] text-red-700'

export function IstatistikRiskEditor({ settings, update }: { settings: Settings; update: U }) {
  const a = mergeIrAyar(settings.istatistikRisk)
  const kaydet = (p: Partial<IstatistikRiskAyar> | ((x: IstatistikRiskAyar) => Partial<IstatistikRiskAyar>)) => update((s) => { const cur = mergeIrAyar(s.istatistikRisk); return { istatistikRisk: { ...cur, ...(typeof p === 'function' ? p(cur) : p) } } })
  const ycProfil = effectiveProfiles(settings).get('yol-cevre')
  const v1Secenekler = STATUS_INPUTS.filter((x) => x && ycProfil && ['İNCELENMELİ', 'ETKEN DEĞİL'].includes(decideStatus(ycProfil, x).durum))
  const degisti = JSON.stringify(a) !== JSON.stringify(IR_VARSAYILAN)
  return (
    <div className="kart p-4 lg:col-span-2" id="istatistik-risk-ayar">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-lacivert">İstatistik ve Risk modülü — referanslar, eşikler ve rapor metinleri</h3>
        <button className="btn-ghost !py-0.5 text-xs" disabled={!degisti} onClick={() => update({ istatistikRisk: IR_VARSAYILAN })}>Tümünü varsayılana dön</button>
      </div>
      <p className="mb-3 text-xs text-gri">Kaynaklar: KGM/SweRoad Black Spot Manual (2001), KGM 2025 Trafik Kazalarına Ait Özet Bilgiler, HSM (2010). "Varsayım" olarak işaretli değerler kaynaksızdır. Ayrıntı: docs/moduller/istatistik-risk-literatur.md.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        <Kart baslik="Referans kaza oranları (ÖY kaza / 10⁸ taşıt-km)" aciklama="İlk satır geneldir; diğer satırlar Veri Girişi 3.1 Yolun sınıfı ile eşleşirse kullanılır.">
          <div className="tablo-kap"><table className="w-full text-xs"><thead><tr className="text-left text-gri"><th>Yol sınıfı</th><th>Oran</th><th>Ölü</th><th>Yıl</th><th>Kaynak</th><th /></tr></thead><tbody>
            {a.referansOranlar.map((r, i) => {
              const set = (p: Partial<typeof r>) => kaydet((x) => ({ referansOranlar: x.referansOranlar.map((y, j) => (j === i ? { ...y, ...p } : y)) }))
              return <tr key={i} className="border-t border-krem-200"><td><TextInput className="!py-0.5 !text-xs" value={r.yolSinifi} onChange={(v) => set({ yolSinifi: v })} /></td><td className="w-20"><Sayi value={r.oran} onChange={(v) => set({ oran: v ?? 0 })} aria={`Referans oran ${i + 1}`} /></td><td className="w-16"><Sayi value={r.olu} onChange={(v) => set({ olu: v ?? 0 })} /></td><td className="w-16"><Sayi value={r.yil} onChange={(v) => set({ yil: v ?? 0 })} /></td><td><TextInput className="!py-0.5 !text-xs" value={r.kaynak} onChange={(v) => set({ kaynak: v })} /></td><td>{i > 0 && <button className={sil} onClick={() => kaydet((x) => ({ referansOranlar: x.referansOranlar.filter((_, j) => j !== i) }))}>sil</button>}</td></tr>
            })}
          </tbody></table></div>
          <button className="btn-ghost mt-1 !py-0.5 text-xs" onClick={() => kaydet((x) => ({ referansOranlar: [...x.referansOranlar, { yolSinifi: 'Devlet yolu', oran: x.referansOranlar[0].oran, olu: x.referansOranlar[0].olu, yil: x.referansOranlar[0].yil, kaynak: '' }] }))}>+ satır</button>
        </Kart>
        <Kart baslik="KGM Oran–Kalite–Kontrol sabitleri" aciklama="Kritik değerler: R_c = r̄ + k√(r̄/m) ∓ 0,5/m · A_c = F̄YL + k√(F̄YL) ∓ 0,5 · Q_c (uyarlama — varsayım).">
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label="Anlamlılık α / k"><Select value={String(ALFA_SECENEKLERI.find((o) => o.k === a.k && o.alfa === a.alfa)?.alfa ?? '')} options={ALFA_SECENEKLERI.map((o) => ({ value: String(o.alfa), label: o.etiket }))} onChange={(v) => { const o = ALFA_SECENEKLERI.find((x) => String(x.alfa) === v); if (o) kaydet({ alfa: o.alfa, k: o.k }) }} placeholder="— özel —" /></Field>
            <Field label="k (elle)"><Sayi value={a.k} onChange={(v) => v !== null && kaydet({ k: v })} className="" /></Field>
            <Field label="α (elle)"><Sayi value={a.alfa} onChange={(v) => v !== null && kaydet({ alfa: v })} className="" /></Field>
            <Field label="Süreklilik düzeltmesi"><Select value={a.sureklilikIsareti} options={[{ value: '-', label: '− (SweRoad; Stokes & Mutabazi)' }, { value: '+', label: '+ (KGM\'nin uyguladığı)' }]} onChange={(v) => kaydet({ sureklilikIsareti: v === '+' ? '+' : '-' })} /></Field>
            <Field label="Kesim uzunluğu L (km)"><Sayi value={a.kesimUzunlukKm} onChange={(v) => v && kaydet({ kesimUzunlukKm: v })} className="" /></Field>
            <Field label="Varsayılan dönem Y (yıl)"><Sayi value={a.varsayilanYil} onChange={(v) => v && kaydet({ varsayilanYil: v })} className="" /></Field>
            <Field label="Ağ uzunluğu (km)"><Sayi value={a.agUzunlukKm} onChange={(v) => v && kaydet({ agUzunlukKm: v })} className="" /></Field>
            <Field label="Ağ ÖY kaza sayısı (yıl)"><Sayi value={a.agOYKaza} onChange={(v) => v && kaydet({ agOYKaza: v })} className="" /></Field>
            <Field label="Ağ ölümlü kaza sayısı"><Sayi value={a.agOlumluKaza} onChange={(v) => v !== null && kaydet({ agOlumluKaza: v })} className="" /></Field>
          </div>
          <Field label="Ağ verisi kaynağı" className="mt-2"><TextInput value={a.agKaynak} onChange={(v) => kaydet({ agKaynak: v })} /></Field>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 sm:items-end">
            <Toggle checked={a.qcKullan} onChange={(v) => kaydet({ qcKullan: v })} label={<span className="text-xs">Şiddet kritik değeri Q_c (uyarlama — varsayım)</span>} />
            <Field label="SweRoad σ̂ (boş → uyarlama σₓ/√n)"><Sayi value={a.sigmaQ} onChange={(v) => kaydet({ sigmaQ: v })} className="" /></Field>
          </div>
        </Kart>
        <Kart baslik="Şiddet ağırlıkları (EPDO, kaza başına)" aciklama="KGM/SweRoad 9:3:1 (Black Spot Manual §2.7.3).">
          <div className="grid grid-cols-3 gap-2">
            <Field label="Ölümlü"><Sayi value={a.agirlik.olumlu} onChange={(v) => v !== null && kaydet({ agirlik: { ...a.agirlik, olumlu: v } })} className="" /></Field>
            <Field label="Yaralanmalı"><Sayi value={a.agirlik.yaralanmali} onChange={(v) => v !== null && kaydet({ agirlik: { ...a.agirlik, yaralanmali: v } })} className="" /></Field>
            <Field label="Maddi hasarlı"><Sayi value={a.agirlik.maddi} onChange={(v) => v !== null && kaydet({ agirlik: { ...a.agirlik, maddi: v } })} className="" /></Field>
          </div>
          <h4 className="etiket mt-3 mb-1">Ampirik Bayes</h4>
          <div className="grid grid-cols-2 gap-2 sm:items-end">
            <Toggle checked={a.ebKullan} onChange={(v) => kaydet({ ebKullan: v })} label={<span className="text-xs">Varsayılan olarak uygula</span>} />
            <Field label="k₀ (k = k₀ / L mil; HSM 10-7 — varsayım)"><Sayi value={a.ebK0} onChange={(v) => v !== null && kaydet({ ebK0: v })} className="" /></Field>
          </div>
          <h4 className="etiket mt-3 mb-1">Öneri ve hız</h4>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Eski şablon kartlarına önerilen İnceleme Durumu"><Select value={a.oneriV1Durum} options={v1Secenekler} onChange={(v) => kaydet({ oneriV1Durum: v })} placeholder="— önerme —" /></Field>
            <Field label="V85 − azami hız eşiği (km/s; varsayım)"><Sayi value={a.hizFarkEsigi} onChange={(v) => v !== null && kaydet({ hizFarkEsigi: v })} className="" /></Field>
          </div>
          <p className="mt-1 text-[11px] text-gri">ETKEN'e eşlenen durumlar listelenmez. Durumu nedensellik derecesinin belirlediği kartlarda durum önerilmez; dereceyi bilirkişi seçer.</p>
        </Kart>
        <Kart baslik="Olası sıklık (tekrarlanma süresi T → etiket)" aciklama="İstatistik ve Risk sıklık ölçeği. T yıl cinsinden üst sınır (varsayım).">
          <div className="tablo-kap"><table className="w-full text-xs"><tbody>
            {a.siklikEsikleri.map((e, i) => <tr key={i} className="border-t border-krem-200"><td className="w-28"><Sayi value={+e.T.toFixed(6)} onChange={(v) => v !== null && kaydet((x) => ({ siklikEsikleri: x.siklikEsikleri.map((y, j) => (j === i ? { ...y, T: v } : y)) }))} /></td><td><TextInput className="!py-0.5 !text-xs" value={e.etiket} onChange={(v) => kaydet((x) => ({ siklikEsikleri: x.siklikEsikleri.map((y, j) => (j === i ? { ...y, etiket: v } : y)) }))} /></td></tr>)}
            <tr className="border-t border-krem-200"><td className="text-gri">üstü</td><td><TextInput className="!py-0.5 !text-xs" value={a.siklikSeyrekEtiket} onChange={(v) => kaydet({ siklikSeyrekEtiket: v })} /></td></tr>
          </tbody></table></div>
        </Kart>
        <Kart baslik="Risk matrisi (5×5; varsayım)" aciklama="Olasılık: T ≤ eşik → 5 … 2, aksi 1. Puan = olasılık × şiddet. Bantlar sayfa 2 renk ölçeğiyle aynı. Rapora girmesi varsayılan kapalıdır.">
          <div className="grid grid-cols-4 gap-2">{a.matris.olasilikEsikleri.map((e, i) => <Field key={i} label={`Düzey ${5 - i} için T ≤ (yıl)`}><Sayi value={+e.toFixed(6)} onChange={(v) => { if (v === null) return; const n = [...a.matris.olasilikEsikleri] as IstatistikRiskAyar['matris']['olasilikEsikleri']; n[i] = v; kaydet({ matris: { ...a.matris, olasilikEsikleri: n } }) }} className="" /></Field>)}</div>
          <h4 className="etiket mt-2 mb-1">Kaza sonucu → şiddet düzeyi</h4>
          <div className="grid grid-cols-3 gap-1 text-xs">{Object.entries(a.matris.siddetEslemesi).map(([k, v]) => <label key={k} className="flex items-center gap-1"><span className="w-28 truncate">{k}</span><Sayi value={v} onChange={(n) => n !== null && kaydet({ matris: { ...a.matris, siddetEslemesi: { ...a.matris.siddetEslemesi, [k]: Math.max(1, Math.min(5, Math.round(n))) } } })} className="!w-14 !py-0.5 !text-xs" /></label>)}</div>
          <h4 className="etiket mt-2 mb-1">Şiddet etiketleri (1 … 5)</h4>
          <div className="grid grid-cols-5 gap-1">{a.matris.siddetEtiketleri.map((e, i) => <TextInput key={i} className="!py-0.5 !text-xs" value={e} onChange={(v) => { const n = [...a.matris.siddetEtiketleri] as IstatistikRiskAyar['matris']['siddetEtiketleri']; n[i] = v; kaydet({ matris: { ...a.matris, siddetEtiketleri: n } }) }} />)}</div>
          <h4 className="etiket mt-2 mb-1">Bantlar (puan üst sınırı · etiket · renk)</h4>
          {a.matris.bantlar.map((b, i) => {
            const set = (p: Partial<typeof b>) => kaydet({ matris: { ...a.matris, bantlar: a.matris.bantlar.map((y, j) => (j === i ? { ...y, ...p } : y)) } })
            return <div key={i} className="mb-1 grid grid-cols-[4rem_1fr_6rem] gap-1"><Sayi value={b.max} onChange={(v) => v !== null && set({ max: v })} /><TextInput className="!py-0.5 !text-xs" value={b.etiket} onChange={(v) => set({ etiket: v })} /><input type="color" aria-label={`${b.etiket} rengi`} value={b.renk} onChange={(e) => set({ renk: e.target.value })} className="h-7 w-full" /></div>
          })}
        </Kart>
        <Kart baslik="Zaman dağılımları (ÖY kaza payı %)" aciklama={<>Kaynak: <TextInput className="!inline !w-2/3 !py-0 !text-[11px]" value={a.zaman.kaynak} onChange={(v) => kaydet({ zaman: { ...a.zaman, kaynak: v } })} /> · yıl <Sayi value={a.zaman.yil} onChange={(v) => v && kaydet({ zaman: { ...a.zaman, yil: v } })} className="!inline !w-16 !py-0 !text-[11px]" /></>}>
          <div className="grid grid-cols-6 gap-1 text-[11px]">{AYLAR.map((ad, i) => <label key={ad}>{ad.slice(0, 3)}<Sayi value={a.zaman.ay[i]} onChange={(v) => v !== null && kaydet({ zaman: { ...a.zaman, ay: a.zaman.ay.map((x, j) => (j === i ? v : x)) } })} /></label>)}</div>
          <div className="mt-2 grid grid-cols-7 gap-1 text-[11px]">{GUNLER.map((ad, i) => <label key={ad}>{ad.slice(0, 3)}<Sayi value={a.zaman.gun[i]} onChange={(v) => v !== null && kaydet({ zaman: { ...a.zaman, gun: a.zaman.gun.map((x, j) => (j === i ? v : x)) } })} /></label>)}</div>
          <div className="tablo-kap"><table className="mt-2 w-full text-xs"><thead><tr className="text-left text-gri"><th>Gün ışığı</th><th>Kaza</th><th>Ölü</th></tr></thead><tbody>
            {a.zaman.gunIsigi.map((g, i) => <tr key={g.ad}><td>{g.ad}</td><td><Sayi value={g.kaza} onChange={(v) => v !== null && kaydet({ zaman: { ...a.zaman, gunIsigi: a.zaman.gunIsigi.map((x, j) => (j === i ? { ...x, kaza: v } : x)) } })} /></td><td><Sayi value={g.olu} onChange={(v) => v !== null && kaydet({ zaman: { ...a.zaman, gunIsigi: a.zaman.gunIsigi.map((x, j) => (j === i ? { ...x, olu: v } : x)) } })} /></td></tr>)}
          </tbody></table></div>
          <h4 className="etiket mt-2 mb-1">Saat dağılımı {!a.zaman.saat.length && <span className="font-normal normal-case text-gri">— kaynak yok (boş)</span>}</h4>
          {a.zaman.saat.map((s, i) => <div key={i} className="mb-1 grid grid-cols-[1fr_5rem_auto] gap-1"><TextInput className="!py-0.5 !text-xs" value={s.aralik} onChange={(v) => kaydet({ zaman: { ...a.zaman, saat: a.zaman.saat.map((x, j) => (j === i ? { ...x, aralik: v } : x)) } })} /><Sayi value={s.pay} onChange={(v) => v !== null && kaydet({ zaman: { ...a.zaman, saat: a.zaman.saat.map((x, j) => (j === i ? { ...x, pay: v } : x)) } })} /><button className={sil} onClick={() => kaydet({ zaman: { ...a.zaman, saat: a.zaman.saat.filter((_, j) => j !== i) } })}>sil</button></div>)}
          <button className="btn-ghost !py-0.5 text-xs" onClick={() => kaydet({ zaman: { ...a.zaman, saat: [...a.zaman.saat, { aralik: '00:00–02:59', pay: 0 }] } })}>+ saat aralığı</button>
        </Kart>
        <Kart baslik="Gün durumu → gün ışığı eşlemesi" aciklama="Veri Girişi 2.1 Gün durumu değerleri KGM Tablo 2.8 sınıflarına eşlenir.">
          {Object.entries(a.gunDurumuEslemesi).map(([k, v]) => <div key={k} className="mb-1 grid grid-cols-[1fr_9rem] items-center gap-1 text-xs"><span>{k}</span><Select className="!py-0.5 !text-xs" value={v} options={['Gündüz', 'Gece', 'Alacakaranlık']} placeholder="— eşleme yok —" onChange={(x) => kaydet({ gunDurumuEslemesi: { ...a.gunDurumuEslemesi, [k]: x as IstatistikRiskAyar['gunDurumuEslemesi'][string] } })} /></div>)}
          <div className="mt-2 grid grid-cols-2 gap-2"><Field label="İl verisi yılı"><TextInput value={a.il.yil} onChange={(v) => kaydet({ il: { ...a.il, yil: v } })} /></Field><Field label="İl verisi kaynağı"><TextInput value={a.il.kaynak} onChange={(v) => kaydet({ il: { ...a.il, kaynak: v } })} /></Field></div>
        </Kart>
      </div>
      <Kart baslik="Rapor metinleri (PDF ve DOCX)" aciklama="{yer tutucu} değeri olmayan paragraf rapora yazılmaz. 'Kara nokta' ifadesi yalnız KGM kaydı paragraflarında kullanılmalıdır.">
        <div className="grid gap-2 lg:grid-cols-2">{(Object.keys(IR_METIN_ETIKETLERI) as IrMetinAnahtari[]).map((k) => (
          <Field key={k} label={<span>{IR_METIN_ETIKETLERI[k]} {a.metinler[k] !== IR_METIN_VARSAYILAN[k] && <button type="button" className="btn-ghost !px-1 !py-0 text-[10px]" onClick={() => kaydet({ metinler: { ...a.metinler, [k]: IR_METIN_VARSAYILAN[k] } })}>varsayılan</button>}</span>}>
            {k === 'baslik' ? <TextInput value={a.metinler[k]} onChange={(v) => kaydet({ metinler: { ...a.metinler, [k]: v } })} aria-label={`Metin ${k}`} /> : <TextArea rows={3} className="!text-xs" value={a.metinler[k]} onChange={(v) => kaydet({ metinler: { ...a.metinler, [k]: v } })} aria-label={`Metin ${k}`} />}
          </Field>
        ))}</div>
      </Kart>
    </div>
  )
}
