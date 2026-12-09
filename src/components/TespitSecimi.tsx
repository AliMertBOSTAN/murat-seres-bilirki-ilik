/** Etken kartı "Tespit" bölümü seçicileri:
 *  - YontemSecimi: tespit yöntemleri işaretlenir; "Tespit edilemedi" ötekileri temizler.
 *  - DelilKoduSecici: açıklamalı, gruplu, aranabilir delil kodu listesi; bu dosyada kullanılan kodlar başta. */
import { useMemo, useState } from 'react'
import { DELIL_GRUP_ADI, delilGrubu, type EvidenceCode } from '@/content'
import { TESPIT_EDILEMEDI, YONTEM_BELIRSIZ, yontemTemiz } from '@/lib/tespit'
import { cn } from '@/ui/cn'

export function YontemSecimi({ secenekler, value, onChange }: { secenekler: string[]; value: string[]; onChange: (v: string[]) => void }) {
  const liste = useMemo(() => {
    const out: string[] = []
    for (const s of secenekler) { const t = yontemTemiz(s); if (t && t !== YONTEM_BELIRSIZ && !out.includes(t)) out.push(t) }
    // Kayıtta olup listede olmayan (eski "Belirsiz" ya da yönetici listesinden çıkarılmış) değerler de görünür kalır.
    for (const v of value) if (!out.includes(v)) out.push(v)
    return out
  }, [secenekler, value])
  const yontemler = liste.filter((y) => y !== TESPIT_EDILEMEDI)
  const edilemedi = value.includes(TESPIT_EDILEMEDI)
  const toggle = (y: string, on: boolean) => {
    if (y === TESPIT_EDILEMEDI) return onChange(on ? [TESPIT_EDILEMEDI] : [])
    onChange(on ? [...value.filter((v) => v !== y && v !== TESPIT_EDILEMEDI), y] : value.filter((v) => v !== y))
  }
  const kutu = (y: string, on: boolean) => (
    <label key={y} className={cn('inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs max-sm:min-h-11', on ? 'border-lacivert bg-camgobegi-100 text-lacivert' : 'border-krem-200 bg-white text-murekkep hover:bg-krem/70')}>
      <input type="checkbox" className="accent-lacivert" checked={on} onChange={(ev) => toggle(y, ev.target.checked)} />{y}
    </label>
  )
  return (
    <div data-testid="tespit-yontemi">
      <div className="flex flex-wrap gap-1.5">{yontemler.map((y) => kutu(y, value.includes(y)))}</div>
      {liste.includes(TESPIT_EDILEMEDI) && <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{kutu(TESPIT_EDILEMEDI, edilemedi)}<span className="text-[10px] text-gri">işaretlenirse öteki yöntemler kaldırılır</span></div>}
    </div>
  )
}

/** Türkçe karakter ve büyük/küçük harf duyarsız arama anahtarı */
const anahtar = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')

export function DelilKoduSecici({ kodlar, value, onChange, dosyadaKullanilan = [] }: { kodlar: EvidenceCode[]; value: string[]; onChange: (v: string[]) => void; dosyadaKullanilan?: string[] }) {
  const [ara, setAra] = useState('')
  const [acik, setAcik] = useState(false)
  const ad = useMemo(() => new Map(kodlar.map((k) => [k.kod, k.ad])), [kodlar])
  const gruplar = useMemo(() => {
    // Her sözcük ayrı aranır ("gorus kesen" → "Görüşü kesen …")
    const q = anahtar(ara.trim()), sozcukler = q.split(/\s+/).filter(Boolean)
    const uygun = kodlar.filter((k) => { const m = anahtar(`${k.kod} ${k.ad} ${DELIL_GRUP_ADI[delilGrubu(k.kod)] ?? ''}`); return sozcukler.every((w) => m.includes(w)) })
    const out: { baslik: string; ogeler: EvidenceCode[] }[] = []
    const kullanilan = uygun.filter((k) => dosyadaKullanilan.includes(k.kod))
    if (kullanilan.length && !q) out.push({ baslik: 'Bu dosyada kullanılanlar', ogeler: kullanilan })
    const m = new Map<string, EvidenceCode[]>()
    for (const k of uygun) { const g = delilGrubu(k.kod); m.set(g, [...(m.get(g) ?? []), k]) }
    for (const [g, ogeler] of m) out.push({ baslik: DELIL_GRUP_ADI[g] ? `${DELIL_GRUP_ADI[g]} (${g})` : g, ogeler })
    return out
  }, [kodlar, ara, dosyadaKullanilan])
  const toggle = (kod: string, on: boolean) => onChange(on ? [...value.filter((v) => v !== kod), kod] : value.filter((v) => v !== kod))
  const elleEkle = () => { const t = ara.replace(/\s+/g, ' ').trim().toLocaleUpperCase('tr-TR'); if (!t) return; if (!value.includes(t)) onChange([...value, t]); setAra('') }
  const listeAcik = acik || !!ara.trim()
  const eslesmeYok = !!ara.trim() && gruplar.length === 0
  return (
    <div data-testid="delil-kodu">
      <span className="etiket">Delil Kodu</span>
      {value.length > 0 && (
        <ul className="mt-1 space-y-1">
          {value.map((k) => (
            <li key={k} className="flex items-start gap-2 rounded-md bg-camgobegi-100 px-2 py-1 text-xs text-lacivert">
              <span className="shrink-0 font-mono text-[11px] font-semibold">{k}</span>
              <span className="flex-1">{ad.get(k) || <span className="text-gri">elle eklenen kod</span>}</span>
              <button type="button" className="shrink-0 px-1 text-gri hover:text-d-etken max-sm:min-h-11 max-sm:min-w-11" title="Kaldır" aria-label={`${k} kaldır`} onClick={() => toggle(k, false)}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1.5 flex gap-1.5">
        <input className="input !py-1 !text-xs" placeholder="Kod ya da konu ara (ör. görüş, fren izi, kamera)…" value={ara} onChange={(ev) => setAra(ev.target.value)}
          onKeyDown={(ev) => { if (ev.key === 'Enter' && eslesmeYok) { ev.preventDefault(); elleEkle() } }} aria-label="Delil kodu ara" />
        {!ara.trim() && <button type="button" className="btn-outline shrink-0 !px-2.5 !py-1 text-xs" aria-expanded={acik} onClick={() => setAcik(!acik)}>{acik ? 'Listeyi kapat' : `Listeden seç (${kodlar.length})`}</button>}
        {eslesmeYok && <button type="button" className="btn-outline shrink-0 !px-2.5 !py-1 text-xs" onClick={elleEkle}>+ Elle ekle</button>}
      </div>
      {listeAcik && (
        <div className="mt-1.5 max-h-72 overflow-y-auto rounded-md border border-krem-200 bg-white p-1 scroll-thin">
          {eslesmeYok && <p className="px-1.5 py-1 text-[11px] text-gri">Eşleşen kod yok. Yazdığınızı kod olarak eklemek için «+ Elle ekle».</p>}
          {gruplar.map((g) => (
            <div key={g.baslik} className="mb-1 last:mb-0">
              <div className="sticky top-0 bg-white px-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-gri">{g.baslik}</div>
              {g.ogeler.map((k) => {
                const on = value.includes(k.kod)
                return (
                  <label key={`${g.baslik}|${k.kod}`} className={cn('flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-xs leading-snug hover:bg-krem/70 max-sm:min-h-11 max-sm:items-center', on && 'bg-camgobegi-100 text-lacivert')}>
                    <input type="checkbox" className="mt-0.5 shrink-0 accent-lacivert" checked={on} onChange={(ev) => toggle(k.kod, ev.target.checked)} />
                    <span><span className="mr-1.5 font-mono text-[10px] font-semibold">{k.kod}</span>{k.ad || <span className="text-gri">açıklama yok</span>}</span>
                  </label>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
