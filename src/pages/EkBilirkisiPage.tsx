/** Ek Bilirkişiler (Excel: "23. Bu kazanın bilirkişileri"): kartlardan istenen uzmanlıklar ve elle eklenen satırlar (lib/ekBilirkisi). */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useBilirkisiTurleri } from '@/components/EkBilirkisiIste'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { RaporBlokGorunumu } from '@/components/MahkemeRapor'
import { listItems } from '@/content'
import { cardRoute } from '@/engine/routes'
import { evaluateAll, keyOf } from '@/engine/selectors'
import { useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { bicimi, BICIMLER, bilirkisiSatirlari, ekBilirkisiBloklari, EK_BILIRKISI_BOLUMU, EK_BILIRKISI_YOLU, girisMetni, RAPOR_BASLIGI, satirYaz, TEMEL_SATIRLAR, type Bicim, type BilirkisiKaydi, type SatirAlani } from '@/lib/ekBilirkisi'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ComboInput, PageHeader, Segmented, TextArea, Toggle } from '@/ui/primitives'

export function EkBilirkisiPage() {
  const sonraki = useSonrakiRaporBolumu(EK_BILIRKISI_YOLU)
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const updateEntry = useCaseStore((s) => s.updateEntry)
  const settings = useSettingsStore((s) => s.settings)
  const all = useMemo(() => evaluateAll(c, settings), [c, settings])
  const turler = useBilirkisiTurleri()
  const gorevler = listItems('bilirkisi-gorevi', settings.listOverrides)
  const satirlar = bilirkisiSatirlari(c, all)
  const gorunen = satirlar.filter((r) => !r.cikarildi), cikan = satirlar.filter((r) => r.cikarildi)
  const bicim = bicimi(c)
  const raporda = c.rapor?.bolumler?.[EK_BILIRKISI_BOLUMU.id] !== false
  const bloklar = ekBilirkisiBloklari(c, all)
  const kaydet = (x: BilirkisiKaydi[]) => setField('ekBilirkisi.satirlar', x)
  const yaz = (id: string, p: Partial<BilirkisiKaydi>) => kaydet(satirYaz(c, id, p))
  const ekle = (xs: Partial<BilirkisiKaydi>[]) => kaydet([...(c.ekBilirkisi?.satirlar ?? []), ...xs.map((x, i) => ({ id: `el:${Date.now().toString(36)}${i}`, gorev: 'Komisyon', ...x }))])
  const sil = (id: string) => (id.startsWith('el:') ? kaydet((c.ekBilirkisi?.satirlar ?? []).filter((s) => s.id !== id)) : yaz(id, { cikarildi: true }))
  const eksikTemel = TEMEL_SATIRLAR.filter((t) => !satirlar.some((r) => r.uzmanlik === t.uzmanlik))
  const metin = (id: string, alan: SatirAlani, v: string, ad: string, ipucu = '') => <TextArea rows={2} className="!min-h-0 !px-2 !py-1 !text-xs" aria-label={ad} placeholder={ipucu} value={v} onChange={(x) => yaz(id, { [alan]: x })} />
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Ek Bilirkişiler" next={sonraki}
        subtitle="Uzmanlık alanınız dışında kalan konular için gereken bilirkişiler. Kartlarda «Bu konu için ek bilirkişi gerekli» dediğiniz bölümler burada toplanır; satırları düzenleyebilir, çıkarabilir, elle ekleyebilirsiniz."
        actions={<Toggle checked={raporda} onChange={(v) => setField(`rapor.bolumler.${EK_BILIRKISI_BOLUMU.id}`, v)} label={<span className="text-sm font-semibold">Raporda yer alsın</span>} />} />
      <section className="kart mb-4 p-4" data-rehber="bilirkisi-bicim">
        <div className="flex flex-wrap items-center gap-3"><span className="etiket">Rapordaki biçimi</span><Segmented options={['ihtiyac', 'heyet'] as Bicim[]} value={bicim} onChange={(v) => v && setField('ekBilirkisi.bicim', v)} labels={BICIMLER} /></div>
        <p className="mt-1.5 text-xs text-gri">{bicim === 'ihtiyac' ? 'Henüz görevlendirilmemiş uzmanlar için. Bilirkişiyi siz atamazsınız; rapor ihtiyacı bildirir, takdiri görevlendiren mercie bırakır. İsim ve imza yer almaz.' : 'Yalnız merciin zaten görevlendirdiği bilirkişiler için. Raporu birlikte düzenleyenlerin adı, incelediği bölüm ve imza yeri yazılır.'}</p>
      </section>
      <section className="kart mb-4 p-4" data-testid="bilirkisi-tablosu">
        {gorunen.length ? <div className="space-y-3">
          {gorunen.map((r, i) => (
            <div key={r.id} className="rounded-lg border border-krem-200 bg-white p-3" data-satir={r.id}>
              <div className="flex flex-wrap items-start gap-2">
                <span className="pt-2 text-xs text-gri">{i + 1}.</span>
                <label className="min-w-56 flex-1 text-xs"><span className="etiket">Uzmanlık alanı<ListeBaglantisi liste="ek-bilirkisi-turu" /></span><ComboInput options={turler} value={r.uzmanlik} onChange={(v) => yaz(r.id, { uzmanlik: v })} placeholder="Seçin veya yazın" /></label>
                <label className="w-44 text-xs"><span className="etiket">Görevi (ihtiyaç)<ListeBaglantisi liste="bilirkisi-gorevi" /></span><ComboInput options={gorevler} value={r.gorev} onChange={(v) => yaz(r.id, { gorev: v })} /></label>
                {bicim === 'heyet' && <label className="min-w-48 flex-1 text-xs"><span className="etiket">Bilirkişi adı soyadı</span><input className="input" value={r.ad} onChange={(e) => yaz(r.id, { ad: e.target.value })} /></label>}
                <button type="button" className="btn-ghost mt-4 !px-2 text-xs text-red-700" aria-label={`${r.uzmanlik || 'Satır'} çıkar`} onClick={() => sil(r.id)}>Çıkar ×</button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="text-xs"><span className="etiket">İlgili bölüm</span>{metin(r.id, 'bolum', r.bolum, 'İlgili bölüm', 'Hangi bölüm / husus?')}</label>
                <label className="text-xs"><span className="etiket">Gerekçe</span>{metin(r.id, 'gerekce', r.gerekce, 'Gerekçe', 'Bu uzmanlık neden gerekli?')}</label>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gri">
                {r.kaynaklar.length ? <span>İstendiği kart: {r.kaynaklar.map((k, j) => <span key={keyOf(k.def.id, k.entityIndex)}>{j > 0 && ' · '}<Link className="text-camgobegi hover:underline" to={cardRoute(k.def.group, k.def.id, k.entityIndex)}>{k.def.title}{k.entityIndex !== null ? ` (#${k.entityIndex + 1})` : ''}</Link></span>)}</span> : <span>Elle eklendi</span>}
                {r.kaynaklar.length > 0 && r.duzenlendi && <button type="button" className="text-camgobegi hover:underline" onClick={() => kaydet((c.ekBilirkisi?.satirlar ?? []).map((s) => (s.id === r.id ? { id: s.id, ad: s.ad } : s)))}>Karttaki hâline dön</button>}
              </div>
            </div>
          ))}
        </div> : <p className="py-4 text-center text-sm text-gri">Ek bilirkişi istenmedi. Bir kartta «Bu konu için ek bilirkişi gerekli» kutusunu işaretleyin ya da aşağıdan ekleyin.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary text-xs" onClick={() => ekle([{}])}>+ Satır ekle</button>
          {eksikTemel.length > 0 && <button type="button" className="btn-outline text-xs" onClick={() => ekle(eksikTemel)}>+ {eksikTemel.map((x) => x.uzmanlik.replace(' Bilirkişisi', '')).join(', ')} bilirkişisi</button>}
        </div>
        {cikan.length > 0 && <div className="mt-3 border-t border-krem-200 pt-2 text-xs text-gri">Çıkarılanlar (raporda yer almaz): {cikan.map((r) => <span key={r.id} className="mr-3">{r.uzmanlik} <button type="button" className="text-camgobegi hover:underline" onClick={() => yaz(r.id, { cikarildi: false })}>geri getir</button> · <button type="button" className="hover:underline" title="Kartlardaki isteği de kaldırır" onClick={() => { for (const k of r.kaynaklar) { const e = c.factorEntries.find((x) => keyOf(x.factorId, x.entityIndex) === keyOf(k.def.id, k.entityIndex)); updateEntry(k.def.id, k.entityIndex, { ekBilirkisi: (e?.ekBilirkisi ?? []).filter((u) => `oto:${u}` !== r.id) }) } kaydet((useCaseStore.getState().caseData.ekBilirkisi?.satirlar ?? []).filter((s) => s.id !== r.id)) }}>kartlardan da kaldır</button></span>)}</div>}
      </section>
      {bloklar.length > 0 && <section className="kart p-4">
        <label className="block"><span className="etiket">Rapordaki giriş cümlesi</span><TextArea rows={4} aria-label="Rapordaki giriş cümlesi" value={girisMetni(c)} onChange={(v) => setField(`ekBilirkisi.giris.${bicim}`, v)} /></label>
        {c.ekBilirkisi?.giris?.[bicim] !== undefined && <button type="button" className="mt-1 text-[11px] text-camgobegi hover:underline" onClick={() => setField(`ekBilirkisi.giris.${bicim}`, undefined)}>Hazır cümleye dön</button>}
        <div className="etiket mb-1 mt-4">Raporda böyle görünür{!raporda && ' (şu an kapalı)'}</div>
        <div className="belge rounded border border-krem-200 bg-white p-6" data-testid="bilirkisi-onizleme"><h3 className="mb-3 text-center text-sm font-bold" style={{ fontFamily: 'inherit' }}>{RAPOR_BASLIGI[bicim]}</h3>{bloklar.map((b, i) => <RaporBlokGorunumu key={i} b={b} />)}</div>
      </section>}
    </div>
  )
}
