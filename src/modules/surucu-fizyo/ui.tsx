/** Sürücü Yaşı, Cinsiyeti ve Boyu arayüzü: sürücü başına üç bölüm (Veri Girişi › Sürücüler ve modül sayfasında aynı form). Bölümler kapalı başlar; doldurmadan kapatılabilir. */
import { DolduranYazisi } from '@/components/DolduranYazisi'
import { Link } from 'react-router-dom'
import type { CaseData } from '@/model/case'
import { listItems } from '@/content'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, Field, Segmented, Select, TextArea, TextInput, Toggle } from '@/ui/primitives'
import { RaporBloklari } from '../emniyet-kemeri/ui'
import { BOLUMLER, BOLUM_IDLERI, CEKLIST_CEVAPLARI, FIZYO_MODUL_ID, type Alan, type BolumId, type BolumVeri } from './alanlar'
import { bolumHesapla, type BolumSonucu } from './compute'
import { fizyoGruplari } from './rapor'

const CINSIYET_LISTESI = 'grs-1-i137-m137'
const CEKLIST_TON = { TAMAMLANDI: 'yesil', 'EKSİK / KONTROL GEREKLİ': 'kirmizi', 'KOŞULLU TAMAMLANDI': 'altin', Doldurulmadı: 'gri' } as const

function AlanGirdisi({ a, deger, onChange }: { a: Alan; deger: string | undefined; onChange: (v: string | undefined) => void }) {
  const set = (v: string) => onChange(v.trim() ? v : undefined)
  return (
    <Field label={a.etiket} hint={a.ipucu}>
      {a.tur === 'liste' ? <Select options={a.secenekler!} value={deger ?? ''} onChange={set} aria-label={a.etiket} />
        : a.tur === 'tarih' ? <TextInput type="date" value={String(deger ?? '').slice(0, 10)} onChange={set} aria-label={a.etiket} />
          : <TextInput value={deger ?? ''} onChange={(v) => onChange(v || undefined)} aria-label={a.etiket} />}
    </Field>
  )
}

/** Veri Girişi'ndeki ortak alanlar (aynı yola yazar) */
function OrtakAlanlar({ b, idx }: { b: BolumId; idx: number }) {
  const c = useCaseStore((s) => s.caseData), setField = useCaseStore((s) => s.setField)
  const overrides = useSettingsStore((s) => s.settings.listOverrides)
  const s = c.suruculer[idx] ?? {}, yol = (k: string) => `suruculer[${idx}].${k}`
  const ipucu = 'Veri Girişi › Sürücüler ile aynı alan'
  if (b === 'yas') return <>
    <Field label="Doğum tarihi" hint={ipucu}><TextInput type="date" value={String(s.dogumTarihi ?? '').slice(0, 10)} onChange={(v) => setField(yol('dogumTarihi'), v || undefined)} aria-label="Doğum tarihi" /></Field>
    <Field label="Kaza tarihi" hint="Veri Girişi › 1. Kaza Yer ve Zamanı"><TextInput type="date" value={String(c.kazaYeri?.tarih ?? '').slice(0, 10)} onChange={(v) => setField('kazaYeri.tarih', v || undefined)} aria-label="Kaza tarihi" /></Field>
  </>
  if (b === 'cinsiyet') return <Field label="Cinsiyet" hint={ipucu}><Select options={listItems(CINSIYET_LISTESI, overrides)} value={String(s.cinsiyet ?? '')} onChange={(v) => setField(yol('cinsiyet'), v || undefined)} aria-label="Cinsiyet" /></Field>
  return <Field label="Boy (cm)" hint={ipucu}><TextInput value={String(s.boy ?? '')} onChange={(v) => setField(yol('boy'), v || undefined)} aria-label="Boy (cm)" inputMode="decimal" /></Field>
}

function Bolum({ b, idx, s, sayfada }: { b: BolumId; idx: number; s: BolumSonucu; sayfada: boolean }) {
  const setField = useCaseStore((st) => st.setField)
  const t = BOLUMLER[b], v = s.veri
  const yaz = (p: Partial<BolumVeri>) => setField(`suruculer[${idx}].fizyo.${b}`, { ...v, ...p })
  const deger = (id: string, x: string | undefined) => yaz({ degerler: { ...(v.degerler ?? {}), [id]: x } })
  const cevapla = (p: Record<string, string | undefined>) => yaz({ ceklist: { ...(v.ceklist ?? {}), ...p } })
  if (!s.acik) return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-dashed border-krem-200 px-3 py-2" data-testid={`fizyo-${b}`}>
      <div className="min-w-0 flex-1 basis-60">
        <div className="text-sm font-semibold text-lacivert">{t.kod} · {t.baslik} {s.doldurulmus && <Badge tone="gri" className="ml-1">kapalı — veri saklı</Badge>}</div>
        <p className="text-[11px] text-gri">{t.ilke}</p>
      </div>
      <button type="button" className="btn-outline !py-1 text-xs" onClick={() => yaz({ acik: true })}>İncele</button>
    </div>
  )
  return (
    <div className="rounded border border-camgobegi/40 p-3" data-testid={`fizyo-${b}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <div className="text-sm font-semibold text-lacivert">{t.kod} · {t.baslik}</div>
          <p className="text-[11px] text-gri">{t.ilke}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Toggle checked={s.raporda} onChange={(x) => yaz({ raporaEkle: x })} label={<span className="text-xs font-semibold">Rapora ekle</span>} />
          <button type="button" className="btn-ghost !py-1 text-xs" title="Doldurmadan kapatır; girilenler saklanır, rapora girmez." onClick={() => yaz({ acik: false })}>Kapat</button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <OrtakAlanlar b={b} idx={idx} />
        {t.girdiler.map((a) => <AlanGirdisi key={a.id} a={a} deger={v.degerler?.[a.id]} onChange={(x) => deger(a.id, x)} />)}
      </div>
      <div className="mt-3 rounded-lg bg-krem/60 p-3 text-xs" data-testid={`fizyo-${b}-profil`}>
        <div className="etiket mb-1">Otomatik profil</div>
        <dl className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">{s.profil.map((p) => <div key={p.etiket} className="flex justify-between gap-2"><dt className="text-gri">{p.etiket}</dt><dd className="text-right font-semibold">{p.deger}</dd></div>)}</dl>
        {s.uyarilar.map((u) => <p key={u} className="mt-1 rounded bg-amber-50 px-2 py-1 text-amber-900" data-testid="fizyo-uyari">⚠ {u}</p>)}
      </div>
      <div className="mt-3 etiket"><DolduranYazisi>Bilirkişi değerlendirmesi</DolduranYazisi> <span className="font-normal normal-case text-gri">— siz seçersiniz; hesaplardan kendiliğinden seçilmez.</span></div>
      <div className="mt-1 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {t.degerlendirme.map((a) => <AlanGirdisi key={a.id} a={a} deger={v.degerler?.[a.id]} onChange={(x) => deger(a.id, x)} />)}
      </div>
      <details open={sayfada || undefined} className="mt-3 rounded border border-krem-200 p-2" data-testid={`fizyo-${b}-ceklist`}>
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Bölüm kapanış çeklisti <Badge tone={CEKLIST_TON[s.ceklist.durum]} className="ml-1">{s.ceklist.evet} / {s.ceklist.toplam} · {s.ceklist.durum}</Badge></summary>
        <div className="mt-1 space-y-0.5">
          {t.ceklist.map((m) => (
            <div key={m.no} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded px-2 py-1 text-xs" role="group" aria-label={m.soru}>
              <span className="min-w-0 flex-1 basis-64" title={m.aciklama}>{m.no}. {m.soru}</span>
              <Segmented options={[...CEKLIST_CEVAPLARI]} value={(v.ceklist?.[m.no] as (typeof CEKLIST_CEVAPLARI)[number]) ?? ''} onChange={(x) => cevapla({ [m.no]: x || undefined })} size="xs" />
            </div>
          ))}
        </div>
        {s.ceklist.cevaplanan < s.ceklist.toplam && <button type="button" className="btn-ghost mt-1 !py-0.5 text-[11px]" onClick={() => cevapla(Object.fromEntries(t.ceklist.filter((m) => !v.ceklist?.[m.no]).map((m) => [m.no, 'EVET'])))}>Boş kalanları “EVET” işaretle</button>}
      </details>
      <Field label={<DolduranYazisi>Bilirkişi notu</DolduranYazisi>} hint="Mütalaanın sonuna eklenir." className="mt-3"><TextArea rows={2} value={v.not ?? ''} onChange={(x) => yaz({ not: x || undefined })} aria-label="Bilirkişi notu" /></Field>
      <p className="mt-3 rounded-lg bg-krem/60 p-3 text-xs leading-relaxed" data-testid={`fizyo-${b}-metin`}>
        <b>{s.raporda ? 'Rapora giden metin' : 'Mütalaa (rapora eklenmedi)'}:</b> {!s.veriYeterli && <Badge tone="altin" className="mr-1">veri yetersiz</Badge>}{s.mutalaa}
      </p>
    </div>
  )
}

export function FizyoFormu({ idx, sayfada = false }: { idx: number; sayfada?: boolean }) {
  const acik = useSettingsStore((s) => s.settings.enabledModules.includes(FIZYO_MODUL_ID))
  const c = useCaseStore((s) => s.caseData)
  if (!acik || !c.suruculer[idx]) return null
  const sonuclar = BOLUM_IDLERI.map((b) => bolumHesapla(c, idx, b))
  return (
    <section id="fizyo-veri" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4" data-testid="fizyo-formu">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">Sürücü Yaşı, Cinsiyeti ve Boyu <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="text-[11px] text-gri">İsteğe bağlı. İncelemek istediğiniz bölümü açın; doldurmadan kapatabilirsiniz. Yalnız “Rapora ekle” açık bölümler rapora girer.</p>
        </div>
        {!sayfada && <Link to={`/modul/${FIZYO_MODUL_ID}`} className="btn-outline !py-1 text-xs">Modül sayfası →</Link>}
      </div>
      <div className="space-y-3">{sonuclar.map((s) => <Bolum key={s.bolum} b={s.bolum} idx={idx} s={s} sayfada={sayfada} />)}</div>
    </section>
  )
}

export const fizyoRaporParcalari = (c: CaseData) => fizyoGruplari(c).map((g, i) => <RaporBloklari key={i} bloklar={g} />)
export const FizyoRaporu = ({ caseData }: { caseData: CaseData }) => <div data-testid="rapor-fizyo">{fizyoRaporParcalari(caseData)}</div>
