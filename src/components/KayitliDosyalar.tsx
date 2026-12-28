/** Giriş sayfası › Kayıtlı dosyalar: yerel + sunucu listesi, eşitleme rozetleri, çakışma çözümü, çöp kutusu, yedek. */
import { useEffect, useMemo, useState } from 'react'
import { useCaseStore } from '@/store/caseStore'
import { listCases, deleteCase, loadCaseById, type CaseRow } from '@/store/db'
import { Badge } from '@/ui/primitives'
import { birlestir, copKutusu, sonYedek, uyarilar, type BirlesikSatir, type SunucuSatir, type SyncDurum } from '@/lib/caseSyncMerge'
import { useAuthStore } from '@/store/authStore'
import { veriGirisiMi } from '@/lib/yetki'
import { atamaGoruldu } from '@/lib/atama'
import { bekleyenGonderiler } from '@/lib/sorguIstemci'
import { DOSYALAR_DEGISTI, cakismaCoz, geriYukle, indir, kaliciSil, listeyiYenile, sunucudanSil, tumunuJsonIndir, useCaseSyncStore, yenidenDene, yereldenSilindi, yukle, type CakismaSecimi } from '@/lib/caseSync'

const ROZET: Record<SyncDurum, { metin: string; ton: 'gri' | 'altin' | 'cam' | 'kirmizi' | 'yesil'; title: string } | null> = {
  esit: { metin: '☁ eşitlendi', ton: 'yesil', title: 'Sunucudaki yedek bu cihazdakiyle aynı' },
  bekliyor: { metin: '⟳ bekliyor', ton: 'altin', title: 'Değişiklikler sunucuya yüklenmeyi bekliyor (çevrimdışıyken sonra yüklenir)' },
  cakisma: { metin: '⚠ çakışma', ton: 'kirmizi', title: 'Bu dosya hem bu cihazda hem başka bir cihazda değiştirildi' },
  hata: { metin: '⚠ yüklenemedi', ton: 'kirmizi', title: 'Sunucu dosyayı kabul etmedi' },
  yerel: { metin: 'yalnız bu cihazda', ton: 'gri', title: 'Sunucuda yedeği yok — tarayıcı verisi silinirse kaybolur' },
  sunucu: { metin: 'yalnız sunucuda', ton: 'cam', title: 'Bu cihazda yok; açınca indirilir' },
  sunucuYeni: { metin: '⇣ sunucuda daha yeni', ton: 'cam', title: 'Başka bir cihazda güncellendi' },
  baska: { metin: 'başka kullanıcının', ton: 'gri', title: 'Bu tarayıcıda başka bir kullanıcının oturumunda kaydedildi; sizin hesabınıza yüklenmez' },
  ornek: null,
  cevrimdisi: null,
}
const zaman = (s?: string | null) => (s ? new Date(s).toLocaleString('tr-TR') : '—')

export function KayitliDosyalar() {
  const c = useCaseStore((s) => s.caseData)
  const loadCase = useCaseStore((s) => s.loadCase)
  const { kullanici, cevrimdisi, sunucu, durum, sonBasari, calisiyor, yetkiHatasi } = useCaseSyncStore()
  const [yerel, setYerel] = useState<CaseRow[]>([])
  const [cop, setCop] = useState(false)
  const [mesaj, setMesaj] = useState<string | null>(null)
  const veriGirisi = veriGirisiMi(useAuthStore((s) => s.user))
  const token = useAuthStore((s) => s.user?.token), [gelen, setGelen] = useState<Record<string, number>>({})
  useEffect(() => { if (token && !veriGirisi) void bekleyenGonderiler(token).then((r) => setGelen(r.ok ? r.veri : {})) }, [token, veriGirisi])
  const yenile = () => void listCases().then(setYerel)
  useEffect(yenile, [c.updatedAt, durum])
  useEffect(() => { window.addEventListener(DOSYALAR_DEGISTI, yenile); return () => window.removeEventListener(DOSYALAR_DEGISTI, yenile) }, [])
  useEffect(() => { void listeyiYenile(useCaseStore.getState().caseData.id) }, [kullanici])

  const satirlar = useMemo(() => birlestir(yerel.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updatedAt, owner: r.owner })), cevrimdisi ? null : sunucu, durum, kullanici), [yerel, sunucu, durum, kullanici, cevrimdisi])
  const u = uyarilar(satirlar)
  const copte = copKutusu(sunucu)
  const sunucuVar = !!kullanici && !cevrimdisi && sunucu !== null

  const ac = async (r: BirlesikSatir) => {
    if (r.id === c.id) return
    const cc = r.yerel ? await loadCaseById(r.id) : await indir(r.id)
    if (cc) loadCase(cc); else { setMesaj('Dosya sunucudan indirilemedi.'); return }
    // Veri girişinden atanan dosya ilk kez açıldı: atayan tarafta durum "Bilirkişi inceliyor" olur
    if (r.sunucu?.atama?.durum === 'atandi') void atamaGoruldu(r.id).then(() => listeyiYenile(r.id))
  }
  const sil = async (r: BirlesikSatir) => {
    if (!r.yerel) {
      if (confirm(`"${r.title}" sunucudan silinsin mi? (${30} gün çöp kutusunda kalır)`)) { if (!(await sunucudanSil(r.id))) setMesaj('Sunucuya ulaşılamadı.') }
      return
    }
    if (!confirm(`"${r.title}" bu cihazdan silinsin mi?`)) return
    const sunucudanDa = !!r.sunucu && sunucuVar && confirm('Sunucudaki yedek de silinsin mi?\n\nTamam: sunucudan da sil (30 gün çöp kutusunda kalır)\nİptal: yalnız bu cihazdan sil, sunucu yedeği kalsın')
    await deleteCase(r.id)
    yereldenSilindi(r.id)
    if (sunucudanDa && !(await sunucudanSil(r.id))) setMesaj('Bu cihazdan silindi; sunucuya ulaşılamadı, sunucu yedeği duruyor.')
    yenile()
  }
  const coz = async (r: BirlesikSatir, s: CakismaSecimi) => {
    const { asil, kopya } = await cakismaCoz(r.id, s)
    if (asil && r.id === c.id) loadCase(asil)
    if (s !== 'benim' && !asil) setMesaj('Sunucu kopyası indirilemedi; çakışma sürüyor.')
    if (kopya) setMesaj(`Bu cihazdaki sürüm "${kopya.title}" adıyla ayrı dosya olarak tutuldu.`)
    yenile()
  }
  const guncelle = async (r: BirlesikSatir) => {
    const cc = await indir(r.id)
    if (cc && r.id === c.id) loadCase(cc)
    yenile()
  }

  return (
    <section className="kart p-4" data-rehber="kayitli-dosyalar">
      <h3 className="mb-1 flex items-center gap-2 text-base font-semibold text-lacivert">Kayıtlı dosyalar <Badge tone="gri">{satirlar.length}</Badge>{calisiyor && <span className="text-[11px] font-normal text-gri">eşitleniyor…</span>}</h3>
      <div className="mb-2 text-[11px] text-gri">
        {sunucuVar ? <>Son sunucu yedeği: <b>{zaman(sonYedek(sunucu, sonBasari))}</b></>
          : kullanici && cevrimdisi ? <>çevrimdışı — dosyalar bu tarayıcıda; bağlantı gelince yüklenir</>
            : <>çevrimdışı — dosyalar yalnız bu tarayıcıda (IndexedDB)</>}
        {yetkiHatasi && <div className="text-red-700">Oturum süresi doldu; eşitleme için yeniden giriş yapın.</div>}
      </div>
      {sunucuVar && (u.yalnizYerel > 0 || u.eskiBekleyen > 0 || u.cakisma > 0) && (
        <div className="mb-2 rounded border border-altin/60 bg-altin-100 px-2 py-1.5 text-[11px] text-bronz">
          {u.yalnizYerel > 0 && <div>{u.yalnizYerel} dosyanın sunucuda yedeği yok — tarayıcı verisi silinirse ya da bilgisayar değişirse kaybolur. "yükle" ile yedekleyin.</div>}
          {u.eskiBekleyen > 0 && <div>{u.eskiBekleyen} dosyada 24 saatten eski, sunucuya yüklenmemiş değişiklik var.</div>}
          {u.cakisma > 0 && <div>{u.cakisma} dosyada çakışma var — hangi sürümün kalacağını seçin.</div>}
        </div>
      )}
      {mesaj && <div className="mb-2 rounded bg-camgobegi-100 px-2 py-1 text-[11px] text-lacivert">{mesaj} <button className="underline" onClick={() => setMesaj(null)}>kapat</button></div>}
      {/* Telefonda satır düğmeleri (aç, indir, sil…) parmakla seçilebilecek yükseklikte */}
      <ul className="space-y-1 text-sm max-sm:[&_button]:min-h-11 max-sm:[&_button]:px-1">
        {satirlar.map((r) => {
          const rozet = sunucuVar || r.durum === 'bekliyor' || r.durum === 'cakisma' ? ROZET[r.durum] : null
          return (
            <li key={r.id} className={`rounded px-2 py-1 ${r.id === c.id ? 'bg-camgobegi-100' : 'hover:bg-krem'}`}>
              {gelen[r.id] > 0 && <div className="mb-0.5"><Badge tone="cam" title="Dosyayı açın, Fotoğraflar ve Ekler sayfasındaki Taraf sorgusu bölümüne bakın."><span data-testid="taraftan-gelen">Taraftan gelen: {gelen[r.id]}</span></Badge></div>}
              {r.sunucu?.ekRapor && <div className="mb-0.5"><Badge tone="altin" title={`Mahkeme ${zaman(r.sunucu.ekRapor)} tarihinde ek rapor istedi. Gerekçe: dosyayı açın, sağ üstteki dosya durumuna basın.`}><span data-testid="ek-rapor-rozeti">Ek rapor istendi</span></Badge></div>}
              <div className="flex items-center justify-between gap-2">
                <button className="min-w-0 truncate text-left" onClick={() => void ac(r)} title={r.durum === 'sunucu' ? 'Sunucudan indirip aç' : undefined}>{r.title}<span className="block text-[10px] text-gri">{zaman(r.updatedAt)}</span></button>
                <div className="flex shrink-0 items-center gap-1.5">
                  {r.sunucu?.atama && <AtamaRozeti a={r.sunucu.atama} />}
                  {rozet && <Badge tone={rozet.ton} title={r.error ?? rozet.title}>{rozet.metin}</Badge>}
                  {r.durum === 'sunucu' && <button className="text-[11px] text-camgobegi underline" onClick={() => void ac(r)}>indir</button>}
                  {r.durum === 'yerel' && <button className="text-[11px] text-camgobegi underline" onClick={() => void yukle(r.id)}>yükle</button>}
                  {r.durum === 'sunucuYeni' && <button className="text-[11px] text-camgobegi underline" onClick={() => void guncelle(r)}>güncelle</button>}
                  {r.durum === 'hata' && <button className="text-[11px] text-camgobegi underline" onClick={() => void yenidenDene(r.id)}>yeniden dene</button>}
                  {r.id !== c.id && <button className="text-[11px] text-gri hover:text-red-600" onClick={() => void sil(r)}>sil</button>}
                </div>
              </div>
              {r.durum === 'cakisma' && (
                <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                  <span className="text-gri">Hangisi kalsın?</span>
                  <button className="btn-outline !px-2 !py-0.5 !text-[11px]" onClick={() => void coz(r, 'benim')} title="Bu cihazdaki sürüm sunucudakinin üstüne yazılır">bu cihazdaki</button>
                  <button className="btn-outline !px-2 !py-0.5 !text-[11px]" onClick={() => void coz(r, 'sunucu')} title="Sunucudaki sürüm indirilir; bu cihazdaki değişiklikler bırakılır">sunucudaki</button>
                  <button className="btn-outline !px-2 !py-0.5 !text-[11px]" onClick={() => void coz(r, 'ikisi')} title="Bu cihazdaki sürüm ayrı bir kopya olarak tutulur">ikisi de (kopya)</button>
                </div>
              )}
            </li>
          )
        })}
        {satirlar.length === 0 && <li className="text-gri">Henüz kayıt yok. Veriler tarayıcıda (IndexedDB){kullanici ? ' ve oturum açıkken sunucuda' : ''} saklanır.</li>}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
        {!veriGirisi && <button className="btn-outline !px-2 !py-1 !text-[11px]" title="Bu tarayıcıdaki tüm dosyalar tek JSON dosyası (ekler hariç); 'İçe aktar' ile geri yüklenir" onClick={() => void tumunuJsonIndir().then((n) => setMesaj(`${n} dosya indirildi.`))}>Tümünü JSON olarak indir</button>}
        {sunucuVar && <button className="btn-outline !px-2 !py-1 !text-[11px]" onClick={() => setCop((x) => !x)}>Çöp kutusu ({copte.length})</button>}
      </div>
      {cop && sunucuVar && (
        <div className="mt-2 rounded border border-krem-200 p-2">
          <div className="etiket mb-1">Çöp kutusu — 30 gün sonra kalıcı silinir</div>
          <ul className="space-y-1 text-xs max-sm:[&_button]:min-h-11">
            {copte.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">{s.title || '(başlıksız)'}<span className="block text-[10px] text-gri">silindi {zaman(s.deletedAt)}</span></span>
                <span className="flex shrink-0 gap-2">
                  <button className="text-camgobegi underline" onClick={() => void geriYukle(s.id).then((cc) => { setMesaj(cc ? `"${cc.title}" geri alındı.` : 'Geri alınamadı.'); yenile() })}>geri al</button>
                  <button className="text-gri hover:text-red-600" onClick={() => { if (confirm(`"${s.title}" kalıcı olarak silinsin mi? Geri alınamaz.`)) void kaliciSil(s.id) }}>kalıcı sil</button>
                </span>
              </li>
            ))}
            {copte.length === 0 && <li className="text-gri">Çöp kutusu boş.</li>}
          </ul>
        </div>
      )}
    </section>
  )
}

/** Veri girişinden atanan dosya: "Yeni atanan — <atayan>" (açılmadı) ya da "Atanan — <atayan>" */
function AtamaRozeti({ a }: { a: NonNullable<SunucuSatir['atama']> }) {
  const baslik = `Veri girişinden atandı: ${new Date(a.atanmaTarihi).toLocaleString('tr-TR')}${a.not ? ` — Not: ${a.not}` : ''}`
  return <Badge tone={a.durum === 'atandi' ? 'altin' : 'gri'} title={baslik}><span data-testid="atama-rozeti">{a.durum === 'atandi' ? 'Yeni atanan' : 'Atanan'} — {a.atayan}</span></Badge>
}
