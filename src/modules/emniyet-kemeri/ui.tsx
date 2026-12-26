/** Emniyet Kemeri İncelemesi arayüzü: kişi başına form (Veri Girişi ve modül sayfasında aynı), sonuç özeti, rapor blokları. */
import { DolduranYazisi } from '@/components/DolduranYazisi'
import { Link } from 'react-router-dom'
import type { CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { Badge, Field, Segmented, Select, TextArea } from '@/ui/primitives'
import type { RaporBlok } from '../types'
import { BULGULAR, CEVAPLAR, COCUK_GRUPLARI, DURUMLAR, KANAATLER, KEMER_MODUL_ID, KOLTUKLAR, KONTROL_YONTEMLERI, type KisiTuru, type KemerVeri, type Soru } from './alanlar'
import { basamak, cevap, kemerHesapla, kemerKisileri, koltukMetni, type KemerSonucu } from './compute'
import { BULGU_METNI, kemerGruplari, kemerMetni, SISTEM_METNI } from './rapor'

const SISTEM_TON = { kusurlu: 'kirmizi', saglam: 'yesil', eksik: 'altin', bos: 'gri' } as const
const BULGU_TON = { kullanilmis: 'yesil', kullanilmamis: 'kirmizi', celiskili: 'altin', yok: 'gri' } as const

function SoruSatiri({ metin, risk, deger, onChange }: { metin: string; risk?: Soru['risk']; deger: string | undefined; onChange: (v: string) => void }) {
  const kusurlu = !!risk && cevap(deger) === risk
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded px-2 py-1 text-xs ${kusurlu ? 'bg-red-50' : ''}`} role="group" aria-label={metin}>
      <span className="min-w-0 flex-1 basis-64">{metin}{kusurlu && <b className="ml-1 text-red-700">kusur</b>}</span>
      <Segmented options={[...CEVAPLAR]} value={cevap(deger) ?? ''} onChange={onChange} size="xs" />
    </div>
  )
}

export function KemerFormu({ tur, idx, sayfada = false }: { tur: KisiTuru; idx: number; sayfada?: boolean }) {
  const acik = useSettingsStore((s) => s.settings.enabledModules.includes(KEMER_MODUL_ID))
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  if (!acik || !c[tur][idx]) return null
  const s = kemerHesapla(c, tur, idx), yol = `${tur}[${idx}].kemer`
  const yaz = (p: Partial<KemerVeri>) => setField(yol, { ...s.veri, ...p })
  const cevapla = (p: Record<string, string | undefined>) => yaz({ cevaplar: { ...(s.veri.cevaplar ?? {}), ...p } })
  return (
    <section id="kemer-veri" className="mt-6 rounded-lg border border-camgobegi/40 bg-white p-4" data-testid="kemer-formu">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-lacivert">Emniyet Kemeri İncelemesi <Badge tone="cam" className="ml-1">modül</Badge></h3>
          <p className="text-[11px] text-gri">Cevaplanmayan soru raporda yer almaz. Kemerin sağlamlığı ile takılıp takılmadığı ayrı değerlendirilir.</p>
        </div>
        {!sayfada && <Link to={`/modul/${KEMER_MODUL_ID}`} className="btn-outline !py-1 text-xs">Modül sayfası →</Link>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tur === 'yolcular' && <>
          <Field label="Kişi"><Select options={DURUMLAR.map((d) => ({ value: d.id, label: d.ad }))} value={s.durum} onChange={(v) => yaz({ durum: (v || undefined) as KemerVeri['durum'] })} aria-label="Kişi" /></Field>
          <Field label="Oturduğu koltuk"><Select options={KOLTUKLAR.filter((k) => k.id !== 'surucu').map((k) => ({ value: k.id, label: k.ad }))} value={s.veri.koltuk ?? ''} placeholder={s.koltukBelli && !s.veri.koltuk ? `Veri Girişi'nden: ${s.koltuk.ad}` : undefined} onChange={(v) => yaz({ koltuk: (v || undefined) as KemerVeri['koltuk'] })} aria-label="Oturduğu koltuk" /></Field>
          {s.durum === 'cocuk' && <Field label="Çocuk koltuğu grubu"><Select options={[...COCUK_GRUPLARI]} value={s.veri.cocukGrubu ?? ''} onChange={(v) => yaz({ cocukGrubu: v || undefined })} aria-label="Çocuk koltuğu grubu" /></Field>}
        </>}
        <Field label="İnceleme yöntemi"><Select options={[...KONTROL_YONTEMLERI]} value={s.veri.yontem ?? ''} onChange={(v) => yaz({ yontem: v || undefined })} aria-label="İnceleme yöntemi" /></Field>
      </div>
      {s.bolumler.map((b) => (
        <details key={`${s.durum}-${b.id}`} open={sayfada || undefined} className="mt-3 rounded border border-krem-200 p-2" data-testid={`kemer-${b.id}`}>
          <summary className="cursor-pointer text-xs font-semibold text-lacivert">{b.baslik} <span className="font-normal text-gri">{b.cevaplanan}/{b.sorular.length} cevaplandı{b.puan !== null && ` · ${b.kusurlar.length} kusur · risk puanı ${b.puan.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} (${basamak(b.puan)})`}</span></summary>
          {b.tur === 'bicim' && <p className="mt-1 text-[11px] text-gri">Yalnız kemer takılıysa cevaplayın.</p>}
          <div className="mt-1 space-y-0.5">{b.sorular.map(({ soru, cevap: x }) => <SoruSatiri key={soru.id} metin={soru.metin} risk={soru.risk} deger={x} onChange={(v) => cevapla({ [soru.id]: v || undefined })} />)}</div>
          {b.cevaplanan < b.sorular.length && <button type="button" className="btn-ghost mt-1 !py-0.5 text-[11px]" onClick={() => cevapla(Object.fromEntries(b.sorular.filter((x) => !x.cevap).map((x) => [x.soru.id, x.soru.risk === 'Evet' ? 'Hayır' : 'Evet'])))}>Boş kalanları “uygun” işaretle</button>}
        </details>
      ))}
      <details open className="mt-3 rounded border border-krem-200 p-2" data-testid="kemer-bulgular">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Kemer takılı mıydı? — bulgular</summary>
        <div className="mt-1 grid gap-3 lg:grid-cols-2">
          {([['kullanilmis', 'Kullanıldığını destekler'], ['kullanilmamis', 'Kullanılmadığını destekler']] as const).map(([yon, ad]) => (
            <div key={yon}><div className="etiket mb-1">{ad}</div>{BULGULAR.filter((x) => x.yon === yon).map((x) => <SoruSatiri key={x.id} metin={koltukMetni(x.metin, s.koltuk)} deger={s.veri.cevaplar?.[x.id]} onChange={(v) => cevapla({ [x.id]: v || undefined })} />)}</div>))}
        </div>
      </details>
      <div className="mt-3 grid gap-3 sm:grid-cols-[16rem_1fr]" data-rehber="kemer-kanaat">
        <Field label={<DolduranYazisi>Bilirkişi kanaati</DolduranYazisi>} hint="Siz seçersiniz; cevaplardan kendiliğinden seçilmez."><Select options={[...KANAATLER]} value={s.kanaat ?? ''} onChange={(v) => yaz({ kanaat: v || undefined })} aria-label="Bilirkişi kanaati" /></Field>
        <Field label="Gerekçe / not"><TextArea rows={2} value={s.veri.not ?? ''} onChange={(v) => yaz({ not: v })} aria-label="Gerekçe / not" /></Field>
      </div>
      {s.veriVar && <KemerOzeti s={s} kisa={kemerKisileri(c).find((k) => k.tur === tur && k.index === idx)!.kisa} />}
    </section>
  )
}

function KemerOzeti({ s, kisa }: { s: KemerSonucu; kisa: string }) {
  return (
    <div className="mt-3 rounded-lg bg-krem/60 p-3 text-xs" data-testid="kemer-sonuc">
      <div className="flex flex-wrap gap-2"><Badge tone={SISTEM_TON[s.sistem]}>Sistem: {SISTEM_METNI[s.sistem]}</Badge><Badge tone={BULGU_TON[s.bulgu]}>Bulgular: {BULGU_METNI[s.bulgu]}</Badge><Badge tone="cam">Kanaat: {s.kanaat ?? 'bildirilmedi'}</Badge></div>
      {s.uyarilar.map((u) => <p key={u} className="mt-1 rounded bg-amber-50 px-2 py-1 text-amber-900" data-testid="kemer-uyari">⚠ {u}</p>)}
      <p className="mt-2 leading-relaxed"><b>Rapora giden metin:</b> {kemerMetni(s, kisa)}</p>
    </div>
  )
}

function Blok({ b }: { b: RaporBlok }) {
  if (b.tur === 'baslik') return <h2 className="my-2 text-center text-sm font-bold">{b.metin}</h2>
  if (b.tur === 'altbaslik') return <div className="mt-3 font-bold">{b.metin}</div>
  if (b.tur === 'paragraf') return <p className={`mt-1 text-justify ${b.italik ? 'italic' : ''} ${b.kucuk ? 'text-[9px]' : ''}`}>{typeof b.metin === 'string' ? b.metin : b.metin.map((x) => x.metin).join('')}</p>
  return (
    <div className="tablo-kap"><table className="mt-1 w-full border-collapse">
      {b.basliklar && <thead><tr>{b.basliklar.map((h) => <th key={h} className="border border-black bg-gray-100 px-1 py-0.5 text-left">{h}</th>)}</tr></thead>}
      <tbody>{b.satirlar.map((r, j) => <tr key={j}>{r.map((x, m) => <td key={m} className={`border border-black px-1 py-0.5 align-top ${b.etiketSutunu && m === 0 ? 'w-1/3 font-semibold' : ''}`}>{x}</td>)}</tr>)}</tbody>
    </table></div>
  )
}
/** Blok listesini A4 önizleme biçiminde basar (başka modüller de kullanır) */
export const RaporBloklari = ({ bloklar }: { bloklar: RaporBlok[] }) => <div className="text-[11px]">{bloklar.map((b, n) => <Blok key={n} b={b} />)}</div>
/** Sayfa bölünebilir parçalar: her kişinin tabloları ayrı parça (uzun soru tablosu başka sayfaya geçebilir) */
export const kemerRaporParcalari = (c: CaseData) => kemerGruplari(c).flatMap((g, i) => {
  const ilk = g.slice(0, 3), kalan = g.slice(3)
  return [ilk, ...kalan.map((b) => [b])].filter((x) => x.length).map((bloklar, j) => <div key={`${i}-${j}`} className="text-[11px]">{bloklar.map((b, n) => <Blok key={n} b={b} />)}</div>)
})
export const KemerRaporu = ({ caseData }: { caseData: CaseData }) => <div data-testid="rapor-kemer">{kemerRaporParcalari(caseData)}</div>
