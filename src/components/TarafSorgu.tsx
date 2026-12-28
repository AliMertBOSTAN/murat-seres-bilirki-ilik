/** Fotoğraflar ve Ekler › Taraf sorgusu: bilirkişi taraflara kod verir, oranları yayımlar, taraftan gelenleri dosyaya alır. Hizmet kapalıysa görünmez. */
import { useEffect, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useCaseSyncStore } from '@/lib/caseSync'
import type { EkMeta } from '@/model/ek'
import { boyutMetni } from '@/lib/ekler'
import { ekBlobu, ekKaydet } from '@/lib/ekDepo'
import { dosyaAsamasi } from '@/lib/dosyaDurumu'
import { ayniOranlar, gonderiKarari, kodIptal, kodVer, sonOranlar, SORGU_YOLU, tarafKodlari } from '@/lib/sorguIstemci'
import { kodBicimle, sorguOranlariOku, type Gonderi, type TarafSorguDurumu } from '@/lib/sorguOrtak'
import { formatDateTR } from '@/engine/excel-compat'
import { Badge } from '@/ui/primitives'

const gun = (t: string) => formatDateTR(t.slice(0, 10))

export function TarafSorgu() {
  const c = useCaseStore((s) => s.caseData), setField = useCaseStore((s) => s.setField), settings = useSettingsStore((s) => s.settings)
  const token = useAuthStore((s) => s.user?.token ?? ''), sonBasari = useCaseSyncStore((s) => s.sonBasari)
  const [d, setD] = useState<(TarafSorguDurumu & { id: string }) | null>(null), [yeni, setYeni] = useState<{ ad: string; kod: string } | null>(null)
  const [mesaj, setMesaj] = useState<string | null>(null), [mesgul, setMesgul] = useState(false)
  useEffect(() => { setYeni(null); setMesaj(null) }, [c.id])
  useEffect(() => {
    let iptal = false
    if (token) void tarafKodlari(token, c.id).then((r) => { if (!iptal && r.ok) setD({ ...r.veri, id: c.id }) })
    return () => { iptal = true }
  }, [c.id, token, sonBasari])
  if (!d || d.id !== c.id || (!d.acik && !d.gonderiler.length)) return null

  const al = async <T extends TarafSorguDurumu>(p: Promise<{ ok: true; veri: T } | { ok: false; message: string }>): Promise<T | null> => {
    setMesgul(true); setMesaj(null)
    const r = await p
    setMesgul(false)
    if (!r.ok) { setMesaj(r.message); return null }
    setD({ ...r.veri, id: c.id }); return r.veri
  }
  const ver = async (k: TarafSorguDurumu['kisiler'][number]) => {
    if (k.kod && !window.confirm(`${k.ad} için yeni kod verilsin mi? Önceki kod çalışmaz olur.`)) return
    const r = await al(kodVer(token, c.id, k.key))
    if (r) setYeni({ ad: r.kisiler.find((x) => x.key === k.key)?.ad ?? k.ad, kod: kodBicimle(r.kod) })
  }
  const iptalEt = async (k: TarafSorguDurumu['kisiler'][number]) => { if (window.confirm(`${k.ad || k.etiket} için verilen kod iptal edilsin mi?`)) { await al(kodIptal(token, c.id, k.key)); setYeni(null) } }
  const kopyala = (metin: string, ne: string) => void navigator.clipboard.writeText(metin).then(() => setMesaj(`${ne} kopyalandı.`), () => setMesaj('Kopyalanamadı; elle seçip kopyalayın.'))
  const kabul = async (g: Gonderi) => {
    // Dosya zaten bu hesabın ek alanındadır; açıklama metin belgesi olarak eklenir. İkisi de rapora kendiliğinden girmez.
    const meta: EkMeta = { id: g.id, name: g.ad ?? `Taraf beyanı - ${g.etiket}.txt`, type: g.type ?? 'text/plain', size: g.size ?? new Blob([g.metin ?? '']).size, aciklama: `Taraftan gelen (${g.etiket}, ${gun(g.tarih)})`, raporaEkle: false }
    if (g.tur === 'not') await ekKaydet(c.id, meta, new Blob([g.metin ?? ''], { type: 'text/plain;charset=utf-8' }))
    const ekler = useCaseStore.getState().caseData.ekler ?? []
    if (!ekler.some((e) => e.id === g.id)) setField('ekler', [...ekler, meta])
    await al(gonderiKarari(token, c.id, g.id, 'alindi'))
  }
  const ac = async (g: Gonderi) => {
    const b = await ekBlobu(c.id, { id: g.id, name: g.ad ?? 'dosya', type: g.type ?? '' })
    if (!b) { setMesaj('Dosya indirilemedi.'); return }
    const url = URL.createObjectURL(b); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const asama = dosyaAsamasi(c).asama, hazir = asama === 'hazir' || asama === 'mahkemede', yayin = sorguOranlariOku(c.sorguOranlari), simdiki = sonOranlar(c, settings)
  const bekleyen = d.gonderiler.filter((g) => g.durum === 'bekliyor'), biten = d.gonderiler.filter((g) => g.durum !== 'bekliyor')
  return (
    <section className="kart mt-4 space-y-4 p-5" data-testid="taraf-sorgu">
      <div><h2 className="font-semibold text-lacivert">Taraf sorgusu</h2><p className="mt-1 text-xs text-gri">Kod verdiğiniz kişi, sisteme girmeden dosyanın durumunu ve kusur oranlarını görür. Yalnız kendi adını görür; öteki taraflar adsız yazılır.</p></div>
      {mesaj && <p role="status" className="rounded-md bg-camgobegi-100 px-3 py-2 text-xs text-lacivert">{mesaj}</p>}
      {d.acik && <>
        <ul className="divide-y divide-krem-200 text-sm">{d.kisiler.map((k) => (
          <li key={k.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2" data-kisi={k.key}>
            <span className="min-w-0 flex-1 basis-40"><b className="break-words">{k.ad || 'Adı yazılmamış'}</b><span className="block text-xs text-gri">{k.etiket}{k.kod && ` · kod ${gun(k.kod.tarih)} tarihinde verildi`}</span>
              {k.kod?.degisti && <span className="block text-xs text-red-700">Ad, kod verildikten sonra değişti; kod çalışmıyor. Yeni kod verin.</span>}</span>
            <button className="btn-outline !py-1 text-xs max-sm:min-h-11" disabled={mesgul || !k.ad} title={k.ad ? undefined : 'Önce Veri Girişi sayfasında adını yazın'} onClick={() => void ver(k)}>{k.kod ? 'Yeni kod' : 'Kod ver'}</button>
            {k.kod && <button className="btn-ghost !py-1 text-xs max-sm:min-h-11" disabled={mesgul} onClick={() => void iptalEt(k)}>İptal et</button>}
          </li>
        ))}</ul>
        {yeni && <div className="rounded-md border border-altin/60 bg-altin-100 p-3 text-sm" data-testid="yeni-kod">
          <p><b>{yeni.ad}</b> için sorgu kodu:</p><p className="my-1 select-all break-all font-mono text-lg font-semibold tracking-wider text-lacivert">{yeni.kod}</p>
          <div className="flex flex-wrap gap-2"><button className="btn-outline !py-1 text-xs" onClick={() => kopyala(yeni.kod, 'Kod')}>Kodu kopyala</button><button className="btn-outline !py-1 text-xs" onClick={() => kopyala(`${window.location.origin}${SORGU_YOLU}#${yeni.kod}`, 'Bağlantı')}>Bağlantıyı kopyala</button></div>
          <p className="mt-2 text-xs text-bronz">Kod yalnız şimdi görünür, sistemde saklanmaz. Kaybolursa yeni kod verin.</p>
        </div>}
        <div className="text-sm" data-testid="yayimlanan-oranlar"><div className="etiket">Tarafların göreceği oranlar</div>
          {yayin ? <p className="mt-1">{yayin.taraflar.map((t) => `${t.etiket} %${t.oran.toLocaleString('tr-TR')}`).join(' · ')}</p> : <p className="mt-1 text-gri">Henüz yayımlanmadı.</p>}
          {!hazir ? <p className="mt-1 text-xs text-gri">Dosya durumu «Rapor hazır» olunca görünür.</p>
            : !simdiki ? <p className="mt-1 text-xs text-gri">{yayin ? 'Bugünkü oranlar tamamlanmamış; yukarıdakiler görünmeyi sürdürüyor.' : 'Tespit, Kanaat ve Kusur Oranları sayfasında bütün tarafların son oranını girin (toplam %100).'}</p>
              : !ayniOranlar(yayin, simdiki) && <button className="btn-outline mt-2 !py-1 text-xs" onClick={() => setField('sorguOranlari', simdiki)}>{yayin ? 'Değişen oranları yayımla' : 'Son oranları yayımla'}</button>}
        </div>
      </>}
      {d.gonderiler.length > 0 && <div><div className="etiket">Taraftan gelen{bekleyen.length > 0 && ` (${bekleyen.length} yeni)`}</div>
        <ul className="mt-1 divide-y divide-krem-200 text-sm">{[...bekleyen, ...biten].map((g) => (
          <li key={g.id} className="py-2" data-gonderi={g.id}>
            <p className="text-xs text-gri">{g.etiket} · {gun(g.tarih)}{g.size ? ` · ${boyutMetni(g.size)}` : ''}</p>
            <p className="max-h-60 overflow-y-auto whitespace-pre-line break-words">{g.metin ?? g.ad}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {g.tur === 'dosya' && <button className="btn-ghost !py-1 text-xs max-sm:min-h-11" onClick={() => void ac(g)}>Aç</button>}
              {g.durum === 'bekliyor' ? <><button className="btn-outline !py-1 text-xs max-sm:min-h-11" disabled={mesgul} onClick={() => void kabul(g)}>Dosyaya al</button><button className="btn-ghost !py-1 text-xs max-sm:min-h-11" disabled={mesgul} onClick={() => void al(gonderiKarari(token, c.id, g.id, 'alinmadi'))}>Alma</button></>
                : <Badge tone={g.durum === 'alindi' ? 'yesil' : 'gri'}>{g.durum === 'alindi' ? 'Dosyaya alındı' : 'Alınmadı'}</Badge>}
            </div>
          </li>
        ))}</ul>
      </div>}
    </section>
  )
}
