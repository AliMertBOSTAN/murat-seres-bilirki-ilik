/** Aynı kurumun farklı yazılmış kayıtlarını tek tarafta birleştirme (kimlik.ts). Kurumlar, Kuruluşlar, Suçun Nevi ve Kusur Oranları sayfalarında. */
import { useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import type { CaseData } from '@/model/case'
import { Select } from '@/ui/primitives'
import { bagla, benzerler, ciftAnahtari, kurumAdlari, kurumAnahtari, type KurumBaglari } from './kimlik'

export function AyniKurum() {
  const c = useCaseStore((s) => s.caseData)
  const [a, setA] = useState(''), [b, setB] = useState('')
  const adlar = kurumAdlari(c), sorular = benzerler(c), v = (c.modules.sorumluluk ?? {}) as KurumBaglari
  const yaz = (f: (x: KurumBaglari) => KurumBaglari) => { const st = useCaseStore.getState(), son = ((st.caseData as CaseData).modules.sorumluluk ?? {}) as KurumBaglari; st.setModuleData('sorumluluk', { ...son, ...f(son) }) }
  const birlestir = (ad: string, ana: string) => yaz((x) => ({ ayniKurum: bagla(x, ad, ana) }))
  const tek = adlar.filter((x) => x.kaynaklar.length > 1), bagli = Object.keys(v.ayniKurum ?? {})
  if (adlar.length < 2 && !tek.length) return null
  // Uzun yazılan ad ana ad olur ("Kayseri" → "Kayseri Büyükşehir Belediyesi")
  const sirala = (x: string, y: string) => (x.length >= y.length ? [y, x] : [x, y]) as [string, string]
  const secenek = (haric: string) => adlar.filter((x) => x.anahtar !== haric).map((x) => ({ value: x.anahtar, label: x.ad }))
  const adi = (k: string) => adlar.find((x) => x.anahtar === k)?.ad
  return (
    <section className="kart mb-4 p-3 text-xs" data-testid="ayni-kurum">
      {sorular.map(([x, y]) => { const [ad, ana] = sirala(x.ad, y.ad); return (
        <p key={`${x.anahtar}|${y.anahtar}`} className="mb-2 flex flex-wrap items-center gap-2 rounded bg-amber-50 px-2 py-1.5 text-amber-900"><span><b>{ad}</b> ile <b>{ana}</b> aynı kurum mu?</span>
          <button type="button" className="btn-outline !py-0.5 text-xs" onClick={() => birlestir(ad, ana)}>Aynı, birleştir</button>
          <button type="button" className="btn-ghost !py-0.5 text-xs" onClick={() => yaz((z) => ({ farkliKurum: [...(z.farkliKurum ?? []), ciftAnahtari(x.anahtar, y.anahtar)] }))}>Farklı kurumlar</button></p>) })}
      {tek.map((x) => { const oteki = x.adlar.filter((n) => bagli.includes(kurumAnahtari(n))); return (
        <p key={x.anahtar} className="mb-1 flex flex-wrap items-center gap-2"><span><b>{x.ad}</b> tek taraf sayılıyor: {[...new Set(x.kaynaklar)].join(', ')}{x.adlar.length > 1 ? ` (${x.adlar.join(' = ')})` : ''}</span>
          {oteki.map((n) => <button key={n} type="button" className="btn-ghost !py-0.5 text-xs" onClick={() => yaz((z) => { const y = { ...z.ayniKurum }; delete y[kurumAnahtari(n)]; return { ayniKurum: y } })}>{n}: ayır</button>)}</p>) })}
      {adlar.length > 1 && <details><summary className="cursor-pointer font-semibold text-lacivert">Aynı kurumları elle birleştir</summary>
        <div className="mt-2 flex flex-wrap items-center gap-2"><Select className="!w-auto max-w-full !py-1 !text-xs" aria-label="Birleştirilecek kurum" placeholder="bu kurum" options={secenek(b)} value={a} onChange={setA} /><span>aslında</span>
          <Select className="!w-auto max-w-full !py-1 !text-xs" aria-label="Ana kurum" placeholder="şu kurum" options={secenek(a)} value={b} onChange={setB} />
          <button type="button" className="btn-outline !py-1 text-xs" disabled={!adi(a) || !adi(b)} onClick={() => { birlestir(adi(a)!, adi(b)!); setA(''); setB('') }}>Birleştir</button></div></details>}
    </section>
  )
}
