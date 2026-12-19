/** Mahkeme rapor şablonunun A4 parçaları ve Rapor Önizleme'deki metin paneli (düzen: lib/mahkemeSablonu). */
import { Link } from 'react-router-dom'
import { kurumSatiri, mahkemeRaporAdi, MAHKEME_METINLERI, sayfaBasi } from '@/lib/mahkemeSablonu'
import type { CaseData } from '@/model/case'
import type { RaporBlok } from '@/modules/types'
import { cn } from '@/ui/cn'
import { satirYeri } from '@/lib/onizlemeDuzeni'
import { Bicimli, Yazi } from './OnizlemeDuzenle'
import { TextArea } from '@/ui/primitives'

const td = 'border border-black px-2 py-0.5 align-top whitespace-pre-wrap'

export function MahkemeKapagi({ c, kapak, satirlar }: { c: CaseData; kapak: boolean; satirlar: [string, string][] }) {
  return (
    <div className="text-[13px]" data-testid="mahkeme-kapak">
      {kapak && <div className="mb-12 mt-14 text-center font-bold">
        <div className="text-lg">T.C.</div>
        <div className="mt-1 text-lg">{kurumSatiri(c) || '…………………………'}</div>
        <div className="mt-16 text-2xl">{mahkemeRaporAdi(c)}</div>
      </div>}
      {satirlar.length > 0 && <table className="w-full border-collapse"><tbody>
        {satirlar.map(([l, v]) => <tr key={l}><td className={cn(td, 'w-60 py-1 font-bold')}>{l}</td><td className={cn(td, 'py-1')}><Yazi yer={satirYeri('kapak', l)} metin={v} satirli /></td></tr>)}
      </tbody></table>}
    </div>
  )
}

/** sayfa: ana bölüm kimliği → sayfa no (sayfa başındaki "Sayfa n / N" ile aynı) */
export function Icindekiler({ basliklar, sayfa }: { basliklar: { id: string; baslik: string }[]; sayfa: Record<string, number> }) {
  return (
    <div className="mt-8 text-[13px]" data-testid="icindekiler">
      <h2 className="mb-6 text-center text-base font-bold">İÇİNDEKİLER</h2>
      <ol className="space-y-3">
        {basliklar.map((b) => <li key={b.id} className="flex items-end gap-1 font-bold"><span className="max-w-[85%]">{b.baslik}</span><span className="mb-1 min-w-4 flex-1 border-b border-dotted border-black" /><span>{sayfa[b.id] ?? ''}</span></li>)}
      </ol>
    </div>
  )
}

export const AnaBaslik = ({ baslik }: { baslik: string }) => <h2 className="pb-2 pt-4 text-[13px] font-bold" data-ana-bolum>{baslik}</h2>

/** Metin blokları (DOCX / UYAP modeliyle aynı içerik) */
export function RaporBlokGorunumu({ b }: { b: RaporBlok }) {
  if (b.tur === 'baslik' || b.tur === 'altbaslik') return <h3 className="pb-1 pt-2 text-[12px] font-bold">{b.metin}</h3>
  if (b.tur === 'paragraf') return <p className={cn('pb-2 text-[12px] leading-relaxed', b.italik && 'italic', b.hiza === 'sag' ? 'pt-4 text-right' : 'text-justify')}>{typeof b.metin === 'string' ? (b.yer ? <Yazi yer={b.yer} metin={b.metin} /> : <Bicimli metin={b.metin} />) : b.metin.map((m, i) => <span key={i} className={cn(m.kalin && 'font-bold', m.italik && 'italic')}>{m.metin}</span>)}</p>
  return (
    <div className="pb-3"><table className="w-full border-collapse text-[12px]">
      {b.basliklar && <thead><tr>{b.basliklar.map((h) => <th key={h} className={cn(td, 'text-left')}>{h}</th>)}</tr></thead>}
      <tbody>{b.satirlar.map((r, i) => <tr key={i}>{r.map((h, j) => <td key={j} className={cn(td, b.etiketSutunu && j === 0 && 'w-56 font-bold')}>{b.yerler?.[i]?.[j] ? <Yazi yer={b.yerler[i][j]!} metin={h} satirli /> : b.yer && j === 1 ? <Yazi yer={satirYeri(b.yer, r[0])} metin={h} satirli /> : <Bicimli metin={h} />}</td>)}</tr>)}</tbody>
    </table></div>
  )
}

export const MahkemeSayfaBasi = ({ c }: { c: CaseData }) => <div className="pb-2 text-right text-[11px] font-bold" data-testid="mahkeme-sayfa-basi">{sayfaBasi(c)}</div>
export const MahkemeSayfaAlti = ({ no, toplam }: { no: number; toplam: number }) => <div className="pt-1 text-center text-[11px]">Sayfa {no} / {toplam}</div>

/** Ana bölümlere yazılacak metinler: konu ve sorular Veri Girişi'nden gelir, ötekiler burada yazılır. */
export function MahkemeMetinleri({ c, setField }: { c: CaseData; setField: (yol: string, v: unknown) => void }) {
  return (
    <div className="mt-3 space-y-3" data-testid="mahkeme-metinleri">
      <p className="text-[11px] text-gri">1. bölümdeki inceleme konusu ve 2. bölümdeki sorular <Link className="text-camgobegi hover:underline" to="/dosya/veri#gorevlendirme.konu">Veri Girişi › Görevlendirme</Link>'den gelir (her soru ayrı satıra). Diğer bölümlerin metnini burada yazın.</p>
      {MAHKEME_METINLERI.map((m) => (
        <label key={m.id} className="block text-sm">
          <span className="etiket">{m.bolum}. bölüm — {m.label}</span>
          <TextArea rows={m.id === 'sonuc' ? 6 : 3} value={c.rapor?.metinler?.[m.id] ?? ''} onChange={(v) => setField(`rapor.metinler.${m.id}`, v)} placeholder={m.ipucu} />
        </label>
      ))}
    </div>
  )
}
