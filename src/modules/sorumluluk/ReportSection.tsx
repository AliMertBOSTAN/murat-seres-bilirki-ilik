/** Rapor bölümü: Sorumluluk ve Kusur Oranları (yalnız modülde "Rapora ekle" açıksa). */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { computeSurucuKacinma } from '@/modules/kacinma-mutalaa/compute'
import type { KacinmaData } from '@/modules/kacinma-mutalaa'
import { SR, kacinmaTemel, sorumlulukHesapla, type SorumlulukVeri } from './compute'

const f = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString('tr-TR', { maximumFractionDigits: d }))
const td = 'border border-black px-1.5 py-0.5'

/** Kaçınma cümlesi (SKKİ F18 kalıbı; sayılar hesaptan — Excel'de elle yazılmıştı, #61) */
export function kacinmaCumlesi(c: CaseData, i: number, settings: Settings): string | null {
  const ks = ((c.modules['kacinma-mutalaa'] ?? {}) as KacinmaData).suruculer?.[i]
  if (!ks?.senaryoPuanlari?.some((x) => x !== null && x !== undefined && Number(x) !== 0)) return null
  const r = computeSurucuKacinma({ aldigiYol: null, yolunZamani: null, temelKusurPuani: kacinmaTemel(c, i, settings), senaryoPuanlari: ks.senaryoPuanlari }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })
  const say = (d: string) => r.senaryolar.filter((s) => s.durum === d).length
  const parca = [['KAZADAN KAÇINAMAZ', say('KAZADAN KAÇINAMAZ')], ['KAZADAN KAÇINABİLİRDİ', say('KAZADAN KAÇINABİLİRDİ')], ['KAZADAN KAÇINMA', say('KAZADAN KAÇINMA')]].filter(([, n]) => (n as number) > 0).map(([d, n]) => `${n} tanesinde ${d}`)
  return `Yapılan incelemeye göre 5 senaryodan ${parca.join(', ')} durumu mevcuttur. Bu durumda sürücünün kazadan kaçınabilecek hareketi ${say('KAZADAN KAÇINABİLİRDİ') > 0 ? 'vardır' : 'olmadığının tespiti vardır'}.`
}

export function SorumlulukReportSection({ caseData: c, settings }: { caseData: CaseData; settings: Settings }) {
  const veri = (c.modules.sorumluluk ?? {}) as SorumlulukVeri
  const r = sorumlulukHesapla(c, settings)
  const taraflar = r.taraflar.filter((t) => t.dahil)
  const oranSon = r.sonOranTamam
  return (
    <div className="text-[11px]">
      <h2 className="my-2 text-center text-sm font-bold">SORUMLULUK VE KUSUR ORANLARI</h2>
      {(r.ulkeEtiket || r.olusumEtiket) && <p className="mb-2"><b>{SR.siddet.ulkeBaslik}:</b> {r.ulkeEtiket || '—'} · <b>{SR.siddet.olusumBaslik}:</b> {r.olusumEtiket || '—'}{r.karsilastirma ? ` · ${r.karsilastirma}` : ''}</p>}
      {!taraflar.length ? <p>Değerlendirmeye alınan taraf yoktur.</p> : (
        <table className="w-full border-collapse">
          <thead><tr className="text-left"><th className={td}>Sorumlu taraf</th><th className={td}>Suçun nevi</th><th className={`${td} text-right`}>Kanaat puanı</th><th className={`${td} text-right`}>Kusur oranı</th><th className={td}>Kusur durumu</th></tr></thead>
          <tbody>{taraflar.map((t) => (
            <tr key={t.key}><td className={td}><b>{t.ad}</b> <span className="text-[9px]">({t.altBilgi})</span></td><td className={td}>{t.sinif ?? '—'}{t.sn !== null ? ` (${t.sn})` : ''}</td><td className={`${td} text-right`}>{f(t.AA)}</td>
              <td className={`${td} text-right font-bold`}>%{f(oranSon ? t.sonOran : t.hesaplananOran)}</td><td className={`${td} font-bold`}>{oranSon ? t.sonEtiket : t.etiket}</td></tr>
          ))}</tbody>
        </table>
      )}
      {!oranSon && taraflar.length > 0 && <p className="mt-1 italic">Oranlar hesaplanan değerlerdir; bilirkişi son oranları girilmemiştir.</p>}
      {taraflar.map((t) => {
        const kac = t.tur === 'surucu' ? kacinmaCumlesi(c, Number(t.key.split('-')[1]), settings) : null
        return (kac || t.girdi.muteala) ? <div key={t.key} className="mt-2"><b>{t.ad}:</b> {kac}{kac && t.girdi.muteala ? ' ' : ''}{t.girdi.muteala}</div> : null
      })}
      {veri.genelMuteala && <p className="mt-2 whitespace-pre-wrap">{veri.genelMuteala}</p>}
      <p className="mt-2 text-[9px] italic">{SR.kanaat.hakimNotu} Bu değerlendirme bilgi amaçlıdır; kusur oranının takdiri mahkemeye aittir.</p>
    </div>
  )
}
