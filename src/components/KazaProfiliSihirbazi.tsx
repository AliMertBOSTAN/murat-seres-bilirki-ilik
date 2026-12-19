/**
 * Kaza Profili sihirbazı (Veri Girişi › "Kaza Profili" düğmesi). Sorular ve kurallar: src/engine/kazaProfili.ts.
 * Cevaplar seçilirken altta "uygulanacaklar" özeti canlı güncellenir; "Uygula" tek adımda dosyaya yazar.
 */
import { alanEtiketi } from '@/content/alanEtiketleri'
import { useEffect, useMemo, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { listItems, INPUT_FIELDS } from '@/content'
import { SORULAR, baslangicProfili, profilPlani, modulOnerisi, modulRapordaMi, type EH, type KazaProfili, type Soru } from '@/engine/kazaProfili'
import { MODULE_DEFS } from '@/modules/registry'
import { cn } from '@/ui/cn'

const ETIKET: Record<string, string> = Object.fromEntries(
  [...(INPUT_FIELDS as unknown as { grs1: { path: string; label: string }[] }).grs1, ...(INPUT_FIELDS as unknown as { legacy: { path: string; label: string }[] }).legacy]
    .map((f) => [f.path, alanEtiketi(f.path, f.label)]),
)
const VARLIK_ADI: Record<string, [string, string]> = { araclar: ['araç', 'Araç'], suruculer: ['sürücü', 'Sürücü'], yayalar: ['yaya', 'Yaya'], yolcular: ['yolcu', 'Yolcu'] }
const ek = { istatistik: 'Ambulans geliş saati', ilkYardim: 'İlk yardım' }
function alanAdi(yol: string): string {
  const sablon = yol.replace(/\[\d+\]/, '[]')
  const m = /^(araclar|suruculer|yayalar|yolcular)\[(\d+)\]/.exec(yol)
  const ad = ETIKET[sablon] ?? (sablon === 'istatistik.saatler.ambulans' ? ek.istatistik : sablon === 'kaza.ilkYardim' ? ek.ilkYardim : sablon)
  return m ? `${VARLIK_ADI[m[1]][1]} ${+m[2] + 1} › ${ad}` : ad
}

export function KazaProfiliSihirbazi({ acik, onKapat }: { acik: boolean; onKapat: () => void }) {
  // Her açılışta yeniden kurulur: başlangıç cevapları ilk çizimde hazır (sonradan ezilmez)
  return acik ? <Pencere onKapat={onKapat} /> : null
}

function Pencere({ onKapat }: { onKapat: () => void }) {
  const c = useCaseStore((s) => s.caseData)
  const uygula = useCaseStore((s) => s.kazaProfiliUygula)
  const sinir = useSettingsStore((s) => s.settings.entityLimit)
  const enabled = useSettingsStore((s) => s.settings.enabledModules)
  const moduller = MODULE_DEFS.filter((m) => enabled.includes(m.manifest.id) && (m.manifest.status ?? 'hazir') === 'hazir')
  const [p, setP] = useState<KazaProfili>(() => baslangicProfili(c))
  const [bitti, setBitti] = useState<string | null>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onKapat() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onKapat])
  const plan = useMemo(() => profilPlani(c, p, sinir), [c, p, sinir])

  const set = (id: keyof KazaProfili, v: unknown) => setP((x) => {
    const y = { ...x, [id]: v } as KazaProfili
    if (id === 'arac' || id === 'surucu' || id === 'yaya' || id === 'yolcu') y.sayilarCevaplandi = true
    // Sürücü sayısı araç sayısını izler (kullanıcı ayrıca değiştirmediyse)
    if (id === 'arac' && (x.surucu === undefined || x.surucu === x.arac)) y.surucu = v as number
    return y
  })
  const gruplar = [...new Set(SORULAR.map((s) => s.grup))]
  const degisiklikSayisi = plan.varliklar.reduce((a, v) => a + v.eklenecek + v.silinecek, 0) + plan.kapatilacak.length + plan.acilacak.length + plan.doldurulacak.length + plan.moduller.length
  const modulAdi = (id: string) => moduller.find((m) => m.manifest.id === id)?.manifest.name ?? id
  const setModul = (id: string, v: EH | undefined) => setP((x) => ({ ...x, moduller: { ...(x.moduller ?? {}), [id]: v } as Record<string, EH> }))
  const oneriler = moduller.map((m) => ({ id: m.manifest.id, o: modulOnerisi(m.manifest.id, p) })).filter((x) => x.o && x.o.deger !== p.moduller?.[x.id])

  const uygulaVeKapat = () => {
    uygula(p, plan)
    setBitti(`Uygulandı: ${plan.kapatilacak.length} kutucuk "Aranmadı", ${plan.acilacak.length} kutucuk açıldı${plan.varliklar.some((v) => v.eklenecek) ? `, ${plan.varliklar.filter((v) => v.eklenecek).map((v) => `${v.eklenecek} ${VARLIK_ADI[v.kind][0]}`).join(', ')} eklendi` : ''}.`)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Kaza Profili" className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-lacivert-900/50 p-3 sm:p-6" onClick={onKapat}>
      <div className="kart w-full max-w-3xl bg-kagit" onClick={(e) => e.stopPropagation()} data-testid="kaza-profili">
        <header className="flex items-start justify-between gap-3 border-b border-krem-200 px-5 py-4">
          <div>
            <h2 className="text-xl font-semibold text-lacivert">Kaza Profili</h2>
            <p className="mt-0.5 text-xs text-gri">Birkaç soruyu cevaplayın; araç ve kişiler hazırlanır, bu kazada gerekmeyen kutucuklar "Aranmadı" olarak kapatılır. Bilmediğiniz soruyu boş bırakın — o soruya bağlı kutucuklara dokunulmaz. Kapatılan kutucuk Veri Girişi'nde istenince yeniden açılabilir.</p>
          </div>
          <button className="btn-ghost !px-2" onClick={onKapat} aria-label="Kapat">✕</button>
        </header>

        {bitti ? (
          <div className="space-y-4 px-5 py-6">
            <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800" data-testid="profil-sonuc">{bitti}</p>
            <div className="flex justify-end"><button className="btn-primary" onClick={onKapat}>Devam et</button></div>
          </div>
        ) : <>
          <div className="space-y-5 px-5 py-4">
            {gruplar.map((g) => (
              <section key={g}>
                <h3 className="etiket mb-2">{g}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SORULAR.filter((s) => s.grup === g).map((s) => <SoruKutusu key={s.id} s={s} deger={p[s.id]} onChange={(v) => set(s.id, v)} sinir={sinir} />)}
                </div>
              </section>
            ))}
            {moduller.length > 0 && (
              <section data-testid="profil-moduller">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="etiket">Rapora girecek modüller</h3>
                  {oneriler.length > 0 && <button type="button" className="btn-outline !py-0.5 text-xs" onClick={() => setP((x) => ({ ...x, moduller: { ...(x.moduller ?? {}), ...Object.fromEntries(oneriler.map((o) => [o.id, o.o!.deger])) } }))}>Önerileri uygula ({oneriler.length})</button>}
                </div>
                <p className="mb-2 text-[11px] text-gri">Modül kapatılmaz; yalnız bu dosyanın raporunda bölüm olarak yer alıp almayacağı seçilir (Rapor Önizleme › İçerik'te de değiştirilebilir). Verisi girilmemiş modül zaten rapora girmez.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {moduller.map((m) => {
                    const id = m.manifest.id, deger = p.moduller?.[id], o = modulOnerisi(id, p), simdi = modulRapordaMi(c, id)
                    return (
                      <div key={id} className="rounded-lg border border-krem-200 bg-white p-3" data-modul={id}>
                        <div className="text-sm font-semibold text-lacivert">{m.manifest.name}</div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={`${m.manifest.name} raporda`}>
                          {(['evet', 'hayir'] as const).map((v) => (
                            <button key={v} type="button" role="radio" aria-checked={deger === v}
                              className={cn('rounded-md border px-2.5 py-1 text-xs max-sm:min-h-11', deger === v ? 'border-lacivert bg-lacivert text-white' : 'border-krem-200 bg-white text-lacivert hover:bg-krem')}
                              onClick={() => setModul(id, deger === v ? undefined : v)}>{v === 'evet' ? 'Raporda olsun' : 'Raporda olmasın'}</button>
                          ))}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-snug text-gri">Şu an: {simdi ? 'raporda' : 'raporda değil'}{o && <> · <span className="text-camgobegi">Önerilen: {o.deger === 'evet' ? 'raporda olsun' : 'raporda olmasın'}</span> ({o.neden})</>}</p>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}
          </div>

          <div className="border-t border-krem-200 bg-white/60 px-5 py-3 text-xs" data-testid="profil-ozet">
            <div className="etiket mb-1">Uygulanacaklar</div>
            {degisiklikSayisi === 0 && !plan.varliklar.some((v) => v.korunan) ? <p className="text-gri">Değişiklik yok.</p> : (
              <ul className="space-y-1">
                {plan.varliklar.filter((v) => v.eklenecek || v.silinecek || v.korunan).map((v) => (
                  <li key={v.kind}>
                    <b>{VARLIK_ADI[v.kind][1]}:</b> {v.mevcut} → {v.mevcut + v.eklenecek - v.silinecek}
                    {v.korunan > 0 && <span className="ml-1 text-amber-800">({v.korunan} {VARLIK_ADI[v.kind][0]} kaydı dolu olduğu için silinmez — gerekirse sekmesinden silin)</span>}
                  </li>
                ))}
                {plan.kapatilacak.length > 0 && <li><b>Aranmadı yapılacak ({plan.kapatilacak.length}):</b> <span className="text-gri">{plan.kapatilacak.map((k) => alanAdi(k.yol)).join(' · ')}</span></li>}
                {plan.acilacak.length > 0 && <li><b>Yeniden açılacak ({plan.acilacak.length}):</b> <span className="text-gri">{plan.acilacak.map(alanAdi).join(' · ')}</span></li>}
                {plan.moduller.some((m) => m.dahil) && <li><b>Rapora eklenecek modül:</b> <span className="text-gri">{plan.moduller.filter((m) => m.dahil).map((m) => modulAdi(m.id)).join(' · ')}</span></li>}
                {plan.moduller.some((m) => !m.dahil) && <li><b>Rapordan çıkarılacak modül:</b> <span className="text-gri">{plan.moduller.filter((m) => !m.dahil).map((m) => modulAdi(m.id)).join(' · ')}</span></li>}
                {plan.doldurulacak.length > 0 && <li><b>Doldurulacak:</b> <span className="text-gri">{plan.doldurulacak.map((d) => `${alanAdi(d.yol)} = ${d.deger}`).join(' · ')}</span></li>}
              </ul>
            )}
          </div>
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-krem-200 px-5 py-3">
            <button className="btn-ghost" onClick={onKapat}>Vazgeç</button>
            <button className="btn-primary" onClick={uygulaVeKapat} disabled={degisiklikSayisi === 0 && JSON.stringify(p) === JSON.stringify(baslangicProfili(c))}>Uygula</button>
          </footer>
        </>}
      </div>
    </div>
  )
}

function SoruKutusu({ s, deger, onChange, sinir }: { s: Soru; deger: unknown; onChange: (v: unknown) => void; sinir: number }) {
  const listeler = useSettingsStore((x) => x.settings.listOverrides)
  const secenekler = s.tur === 'liste' ? listItems(s.listId, listeler).map((x) => ({ deger: String(x), ad: String(x) })) : s.secenekler ?? []
  return (
    <div className="rounded-lg border border-krem-200 bg-white p-3" data-soru={s.id}>
      <div className="text-sm font-semibold text-lacivert">{s.baslik}</div>
      {s.tur === 'sayi' ? (
        <div className="mt-2 flex items-center gap-2">
          <button type="button" className="btn-outline !px-3 !py-1" aria-label={`${s.baslik} azalt`} onClick={() => onChange(Math.max(s.en ?? 0, (Number(deger) || 0) - 1))}>−</button>
          <span className="w-8 text-center font-mono text-lg" data-testid={`sayi-${s.id}`}>{Number(deger) || 0}</span>
          <button type="button" className="btn-outline !px-3 !py-1" aria-label={`${s.baslik} artır`} onClick={() => onChange(Math.min(Math.min(s.enCok ?? sinir, sinir), (Number(deger) || 0) + 1))}>+</button>
        </div>
      ) : s.tur === 'liste' ? (
        <select className="input mt-2 !py-1.5 text-sm" value={String(deger ?? '')} onChange={(e) => onChange(e.target.value || undefined)} aria-label={s.baslik}>
          <option value="">— bilinmiyor / boş bırak —</option>
          {secenekler.map((o) => <option key={o.deger} value={o.deger}>{o.ad}</option>)}
        </select>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={s.baslik}>
          {secenekler.map((o) => (
            <button key={o.deger} type="button" role="radio" aria-checked={deger === o.deger}
              className={cn('rounded-md border px-2.5 py-1 text-xs max-sm:min-h-11', deger === o.deger ? 'border-lacivert bg-lacivert text-white' : 'border-krem-200 bg-white text-lacivert hover:bg-krem')}
              onClick={() => onChange(deger === o.deger ? undefined : o.deger)}>{o.ad}</button>
          ))}
        </div>
      )}
      {s.ipucu && <p className="mt-1.5 text-[11px] leading-snug text-gri">{s.ipucu}</p>}
    </div>
  )
}
