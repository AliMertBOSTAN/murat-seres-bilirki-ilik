/**
 * Kartın "Somut tespitler" ve "Tedbir alma durumu" seçimi: kartın kendi listesi + bilirkişilerin eklediği ortak liste (lib/ortakListe).
 * Kartta ortak listenin en çok kullanılan üç kaydı durur; "+" bütün listeyi açar, orada olmayan elle yazılıp eklenir.
 */
import { useState } from 'react'
import { CokluSecim, type KodluOge } from '@/ui/CokluSecim'
import { Modal } from '@/ui/primitives'
import { useAuthStore } from '@/store/authStore'
import { useCaseStore } from '@/store/caseStore'
import { ListeBaglantisi } from './ListeBaglantisi'
import { kisiselBilgiVar, metinAnahtari, metinDuzelt, ortakListedenSil, ortakListeyeIsle, ortakOgeler, ozelMi, useOrtakListe, type OrtakOge, type OrtakTur } from '@/lib/ortakListe'

const ONDEKI = 3
const ADLAR: Record<OrtakTur, { ad: string; Ad: string; i: string }> = { tespit: { ad: 'tespit', Ad: 'Tespit', i: 'tespiti' }, tedbir: { ad: 'tedbir', Ad: 'Tedbir', i: 'tedbiri' } }

export function OrtakListeSecimi({ kart, kartAdi, tur, label, items = [], value, onChange, source }: { kart: string; kartAdi: string; tur: OrtakTur; label: string; items?: KodluOge[]; value: string[]; onChange: (v: string[]) => void; source?: string }) {
  const [acik, setAcik] = useState(false)
  const caseId = useCaseStore((s) => s.caseData.id)
  const listeler = useOrtakListe((s) => s.listeler)
  const a = ADLAR[tur]
  // Kartın kendi listesinde olan kayıt ortak listede yinelenmez
  const kendi = new Set(items.flatMap((i) => [metinAnahtari(i.metin), metinAnahtari(i.kod)]))
  const ortak = ortakOgeler(listeler, kart, tur).filter((o) => !kendi.has(metinAnahtari(o.m)))
  const ondeki = ortak.slice(0, ONDEKI)
  /** Yeni seçilen ortak kayıt kullanım sayısına işlenir */
  const degistir = (v: string[]) => {
    const yeni = v.find((x) => !value.includes(x))
    onChange(v)
    if (yeni && ortak.some((o) => o.m === yeni)) ortakListeyeIsle(caseId, kart, tur, yeni)
  }
  return (
    <>
      <CokluSecim label={label} kalem={<ListeBaglantisi kart={{ id: kart, bolum: tur }} />} items={[...items, ...ondeki.map((o) => ({ kod: '', metin: o.m }))]} value={value} onChange={degistir} source={source}
        emptyText={`Henüz kayıtlı ${a.ad} yok; “+ ${a.Ad} ekle” ile yazın.`} unitLabel={`${a.ad} seçili`}
        ekleAlani={
          <button type="button" className="btn-outline mt-1.5 !px-2.5 !py-1 text-xs max-sm:min-h-11" data-testid={`ortak-${tur}-ac`} onClick={() => setAcik(true)}>
            + {a.Ad} ekle{ortak.length > ondeki.length && <span className="font-normal text-gri">(listede {ortak.length - ondeki.length} kayıt daha)</span>}
          </button>
        } />
      {acik && <OrtakListePenceresi kart={kart} kartAdi={kartAdi} tur={tur} items={items} value={value} onSec={degistir} onEkle={(v) => onChange(v)} onKapat={() => setAcik(false)} />}
    </>
  )
}

function OrtakListePenceresi({ kart, kartAdi, tur, items, value, onSec, onEkle, onKapat }: { kart: string; kartAdi: string; tur: OrtakTur; items: KodluOge[]; value: string[]; onSec: (v: string[]) => void; onEkle: (v: string[]) => void; onKapat: () => void }) {
  const a = ADLAR[tur]
  const c = useCaseStore((s) => s.caseData)
  const yonetici = useAuthStore((s) => s.user?.role === 'admin')
  const ortak = ortakOgeler(useOrtakListe((s) => s.listeler), kart, tur)
  const ozel = useOrtakListe(ozelMi)
  const [metin, setMetin] = useState('')
  const [paylas, setPaylas] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const yazilan = metinDuzelt(metin), aranan = metinAnahtari(metin)
  const kendi = items.filter((i) => i.metin.trim()).map((i) => i.metin), kendiAnahtar = new Set(kendi.map(metinAnahtari))
  const satirlar: OrtakOge[] = [...ortak.filter((o) => !kendiAnahtar.has(metinAnahtari(o.m))), ...kendi.map((m) => ({ m, n: 0, s: '', benim: false }))]
  const gorunen = satirlar.filter((o) => !aranan || o.m.toLocaleLowerCase('tr-TR').includes(aranan))
  const kisisel = !!yazilan && kisiselBilgiVar(yazilan, c)
  const isaretle = (m: string, on: boolean) => onSec(on ? [...value.filter((v) => v !== m), m] : value.filter((v) => v !== m))
  const ekle = () => {
    if (aranan.length < 2) return
    // Listede zaten varsa yazılan değil listedeki metin seçilir
    const varolan = satirlar.find((o) => metinAnahtari(o.m) === aranan)
    if (varolan) { if (!value.includes(varolan.m)) isaretle(varolan.m, true); onKapat(); return }
    if (!value.includes(yazilan)) onEkle([...value, yazilan])
    if (paylas && !kisisel) ortakListeyeIsle(c.id, kart, tur, yazilan)
    onKapat()
  }
  const sil = async (m: string) => {
    if (!window.confirm(`“${m}” listeden silinsin mi? Dosyalarda seçilmiş olanlar değişmez.`)) return
    setHata(await ortakListedenSil(kart, tur, m))
  }
  return (
    <Modal title={`${a.Ad} seç ya da ekle — ${kartAdi}`} onClose={onKapat}>
      <div data-testid="ortak-liste">
        <p className="mb-2 text-xs text-gri">Bu kart için kayıtlı {a.ad} listesi, en çok kullanılandan başlar. Aradığınız yoksa yazıp <b>+ Ekle</b>’ye basın.</p>
        <div className="flex gap-1.5">
          <input className="input" maxLength={300} placeholder={`Listede ara ya da yeni ${a.ad} yaz…`} aria-label={`Listede ara ya da yeni ${a.ad} yaz`} value={metin} onChange={(e) => setMetin(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ekle() } }} />
          <button type="button" className="btn-primary shrink-0" disabled={aranan.length < 2} onClick={ekle}>+ Ekle</button>
        </div>
        {yazilan && (kisisel
          ? <p data-testid="ortak-kisisel" className="mt-1.5 text-xs text-amber-800">Metinde kişi adı, plaka, telefon ya da kimlik numarası var gibi görünüyor. Yalnız bu dosyaya eklenir, ortak listeye kaydedilmez.</p>
          : <label className="mt-1.5 flex items-center gap-2 text-xs max-sm:min-h-11"><input type="checkbox" className="accent-lacivert" checked={paylas} onChange={(e) => setPaylas(e.target.checked)} />{ozel ? 'Sonraki dosyalarımda da çıksın (başka bilirkişiler görmez; yönetici görür ve sisteme ekleyebilir)' : 'Listeye de kaydet (bütün bilirkişiler görür; kişi adı ya da dosyaya özel bilgi yazmayın)'}</label>)}
        {hata && <p role="alert" className="mt-1.5 text-xs text-red-700">⚠ {hata}</p>}
        <ul className="scroll-thin mt-3 max-h-[50vh] space-y-0.5 overflow-y-auto">
          {gorunen.map((o) => (
            <li key={o.m} className="flex items-start gap-1">
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 rounded-md px-1.5 py-1.5 text-sm leading-snug hover:bg-krem/70 max-sm:min-h-11">
                <input type="checkbox" className="mt-1 shrink-0 accent-lacivert" checked={value.includes(o.m)} onChange={(e) => isaretle(o.m, e.target.checked)} />
                <span className="min-w-0 break-words">{o.m}{o.n > 0 && <span className="ml-1.5 whitespace-nowrap text-[11px] text-gri">{o.n} kez{o.ozel && ' · yalnız siz görürsünüz'}</span>}</span>
              </label>
              {o.n > 0 && (o.benim || yonetici) && <button type="button" className="shrink-0 px-2 py-1 text-xs text-gri hover:text-red-600 max-sm:min-h-11" aria-label={`“${o.m}” kaydını listeden sil`} onClick={() => void sil(o.m)}>sil</button>}
            </li>
          ))}
        </ul>
        {!gorunen.length && <p className="mt-2 text-sm text-gri">{satirlar.length ? 'Listede yok. Yazdığınızı + Ekle ile ekleyebilirsiniz.' : `Bu kart için henüz kayıtlı ${a.ad} yok. İlk ${a.i} siz ekleyin.`}</p>}
        <div className="mt-3 flex justify-end"><button type="button" className="btn-outline" onClick={onKapat}>Tamam</button></div>
      </div>
    </Modal>
  )
}
