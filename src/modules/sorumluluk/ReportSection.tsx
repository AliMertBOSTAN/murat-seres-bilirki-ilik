/** Rapor bölümü: Kusur Oranları ve Mütalaa (yalnız modülde "Rapora ekle" açıksa). */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { computeSurucuKacinma } from '@/modules/kacinma-mutalaa/compute'
import type { KacinmaData } from '@/modules/kacinma-mutalaa'
import { kusurSozleri } from '@/lib/kusurMetinleri'
import { kacinmaTemel, sorumlulukHesapla, type SorumlulukVeri } from './compute'

const f = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString('tr-TR', { maximumFractionDigits: d }))
const td = 'border border-black px-1.5 py-0.5'
/** Bölümün yöneticinin düzenleyebildiği metinleri (Tespit, Kanaat ve Kusur Oranları › Rapor metinleri) */
const raporSozleri = (settings: Settings) => { const m = kusurSozleri(settings.listOverrides, 'kanaat-rapor'); return { ...m, sutunlar: [m.s1, m.s2, m.s3, m.s4, m.s5], son: `${m.hakim} ${m.takdir}` } as { baslik: string; ulke: string; olusum: string; hesaplanan: string; sutunlar: string[]; son: string } }

/** Kaçınma cümlesi (SKKİ F18 kalıbı; sayılar hesaptan — Excel'de elle yazılmıştı, #61) */
export function kacinmaCumlesi(c: CaseData, i: number, settings: Settings): string | null {
  const ks = ((c.modules['kacinma-mutalaa'] ?? {}) as KacinmaData).suruculer?.[i]
  if (!ks?.senaryoPuanlari?.some((x) => x !== null && x !== undefined && Number(x) !== 0)) return null
  const r = computeSurucuKacinma({ aldigiYol: null, yolunZamani: null, temelKusurPuani: kacinmaTemel(c, i, settings), senaryoPuanlari: ks.senaryoPuanlari }, { duzeltilmisCarpan: settings.duzeltmeler.kacinmaCarpan })
  const say = (d: string) => r.senaryolar.filter((s) => s.durum === d).length
  const parca = [['KAZADAN KAÇINAMAZ', say('KAZADAN KAÇINAMAZ')], ['KAZADAN KAÇINABİLİRDİ', say('KAZADAN KAÇINABİLİRDİ')], ['KAZADAN KAÇINMA', say('KAZADAN KAÇINMA')]].filter(([, n]) => (n as number) > 0).map(([d, n]) => `${n} tanesinde ${d}`)
  return `Yapılan incelemeye göre 5 senaryodan ${parca.join(', ')} durumu mevcuttur. Bu durumda sürücünün kazadan kaçınabilecek hareketi ${say('KAZADAN KAÇINABİLİRDİ') > 0 ? 'vardır' : 'olmadığının tespiti vardır'}.`
}

/** Rapor bölümünün verisi (A4 ve DOCX ortak). */
export function sorumlulukRaporVerisi(c: CaseData, settings: Settings) {
  const veri = (c.modules.sorumluluk ?? {}) as SorumlulukVeri
  const r = sorumlulukHesapla(c, settings)
  const oranSon = r.sonOranTamam
  const taraflar = r.taraflar.filter((t) => t.dahil).map((t) => ({
    t, nevi: `${t.sinif ?? '—'}${t.sn !== null ? ` (${t.sn})` : ''}`, kanaat: f(t.AA),
    oran: `%${f(oranSon ? t.sonOran : t.hesaplananOran)}`, durum: oranSon ? t.sonEtiket : t.etiket,
  }))
  const notlar = taraflar.map(({ t }) => {
    const kac = t.tur === 'surucu' ? kacinmaCumlesi(c, Number(t.key.split('-')[1]), settings) : null
    return { key: t.key, ad: t.ad, kac, muteala: t.girdi.muteala, metin: (kac || t.girdi.muteala) ? `${kac ?? ''}${kac && t.girdi.muteala ? ' ' : ''}${t.girdi.muteala ?? ''}` : null }
  })
  const siddet = (r.ulkeEtiket || r.olusumEtiket) ? { ulke: r.ulkeEtiket || '—', olusum: r.olusumEtiket || '—', ek: r.karsilastirma ? ` · ${r.karsilastirma}` : '' } : null
  return { veri, r, oranSon, taraflar, notlar, siddet, m: raporSozleri(settings) }
}

export function SorumlulukReportSection({ caseData: c, settings }: { caseData: CaseData; settings: Settings }) {
  const { veri, oranSon, taraflar, notlar, siddet, m } = sorumlulukRaporVerisi(c, settings)
  return (
    <div className="text-[11px]">
      <h2 className="my-2 text-center text-sm font-bold">{m.baslik}</h2>
      {siddet && <p className="mb-2"><b>{m.ulke}:</b> {siddet.ulke} · <b>{m.olusum}:</b> {siddet.olusum}{siddet.ek}</p>}
      {!taraflar.length ? <p>Değerlendirmeye alınan taraf yoktur.</p> : (
        <table className="w-full border-collapse">
          <thead><tr className="text-left"><th className={td}>{m.sutunlar[0]}</th><th className={td}>{m.sutunlar[1]}</th><th className={`${td} text-right`}>{m.sutunlar[2]}</th><th className={`${td} text-right`}>{m.sutunlar[3]}</th><th className={td}>{m.sutunlar[4]}</th></tr></thead>
          <tbody>{taraflar.map(({ t, nevi, kanaat, oran, durum }) => (
            <tr key={t.key}><td className={td}><b>{t.ad}</b> <span className="text-[9px]">({t.altBilgi})</span></td><td className={td}>{nevi}</td><td className={`${td} text-right`}>{kanaat}</td>
              <td className={`${td} text-right font-bold`}>{oran}</td><td className={`${td} font-bold`}>{durum}</td></tr>
          ))}</tbody>
        </table>
      )}
      {!oranSon && taraflar.length > 0 && <p className="mt-1 italic">{m.hesaplanan}</p>}
      {notlar.map((n) => n.metin ? <div key={n.key} className="mt-2"><b>{n.ad}:</b> {n.kac}{n.kac && n.muteala ? ' ' : ''}{n.muteala}</div> : null)}
      {veri.genelMuteala && <p className="mt-2 whitespace-pre-wrap">{veri.genelMuteala}</p>}
      <p className="mt-2 text-[9px] italic">{m.son}</p>
    </div>
  )
}

/** Rapor modeli (DOCX): SorumlulukReportSection ile aynı içerik. */
export function sorumlulukRaporModeli(c: CaseData, settings: Settings): RaporBlok[] {
  const { veri, oranSon, taraflar, notlar, siddet, m } = sorumlulukRaporVerisi(c, settings)
  const out: RaporBlok[] = [{ tur: 'baslik', metin: m.baslik }]
  if (siddet) out.push({ tur: 'paragraf', metin: [{ metin: `${m.ulke}:`, kalin: true }, { metin: ` ${siddet.ulke} · ` }, { metin: `${m.olusum}:`, kalin: true }, { metin: ` ${siddet.olusum}${siddet.ek}` }] })
  if (!taraflar.length) out.push({ tur: 'paragraf', metin: 'Değerlendirmeye alınan taraf yoktur.' })
  else out.push({ tur: 'tablo', basliklar: m.sutunlar, satirlar: taraflar.map(({ t, nevi, kanaat, oran, durum }) => [`${t.ad} (${t.altBilgi})`, nevi, kanaat, oran, durum]) })
  if (!oranSon && taraflar.length > 0) out.push({ tur: 'paragraf', metin: m.hesaplanan, italik: true })
  for (const n of notlar) if (n.metin) out.push({ tur: 'paragraf', metin: [{ metin: `${n.ad}:`, kalin: true }, { metin: ` ${n.metin}` }] })
  if (veri.genelMuteala) out.push({ tur: 'paragraf', metin: veri.genelMuteala })
  out.push({ tur: 'paragraf', metin: m.son, italik: true, kucuk: true })
  return out
}
