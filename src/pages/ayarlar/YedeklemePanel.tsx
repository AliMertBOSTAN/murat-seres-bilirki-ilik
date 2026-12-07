/**
 * Ayarlar › Yedekleme (yalnız yönetici): tüm kalıcı verinin tek JSON yedeği ve yedekten geri yükleme.
 * Sunucu: /api/yedek (netlify/functions/_yedekCore.ts); istemci: src/lib/yedek.ts.
 * Tarayıcı confirm/alert kullanılmaz: geri yükleme önce özet + sayfa içi onay kutusu gösterir.
 */
import { useRef, useState } from 'react'
import { Badge } from '@/ui/primitives'
import { download } from '@/lib/io'
import {
  EK_TOPLAM_SINIRI, HATIRLATMA_GUN, SAYI_ETIKETLERI, sonYedekOku, sonYedekYaz, yedekAl, yedekDogrula, yedekDosyaAdi, yedekGeriYukle, yedekHatirlat, yedekYasi,
  type GeriYuklemeKipi, type GeriYuklemeSonucu, type YedekDosyasi,
} from '@/lib/yedek'

const tarihSaat = (s: string) => new Date(s).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })
const mb = (n: number) => `${(n / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB`

export function YedeklemePanel({ token }: { token: string }) {
  const [sonYedek, setSonYedek] = useState<string | null>(() => sonYedekOku())
  const [ekleriAl, setEkleriAl] = useState(true)
  const [mesgul, setMesgul] = useState(false)
  const [ilerleme, setIlerleme] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [bilgi, setBilgi] = useState<string | null>(null)
  // geri yükleme
  const [aday, setAday] = useState<{ ad: string; yedek: YedekDosyasi } | null>(null)
  const [kip, setKip] = useState<GeriYuklemeKipi>('birlestir')
  const [degistirOnay, setDegistirOnay] = useState(false)
  const [sonuc, setSonuc] = useState<GeriYuklemeSonucu | null>(null)
  const dosyaGirdisi = useRef<HTMLInputElement>(null)

  const yas = yedekYasi(sonYedek)
  const hatirlat = yedekHatirlat(sonYedek)

  const indir = async () => {
    setMesgul(true); setHata(null); setBilgi(null); setSonuc(null)
    const r = await yedekAl(token, { ekler: ekleriAl, ilerleme: setIlerleme })
    setMesgul(false); setIlerleme(null)
    if (!r.ok) { setHata(r.message); return }
    const y = r.deger
    download(yedekDosyaAdi(y.olusturma), new Blob([JSON.stringify(y)], { type: 'application/json' }))
    sonYedekYaz(y.olusturma); setSonYedek(y.olusturma)
    setBilgi(`Yedek indirildi: ${y.sayilar.kazaDosyasi} kaza dosyası, ${y.sayilar.kullanici} kullanıcı, ${y.sayilar.rapor} rapor kaydı${y.eklerDahil ? `, ${y.sayilar.ek} ek (${mb(y.sayilar.ekBoyutu)})` : ` — ekler dahil değil (${y.ekAnahtarlari?.length ?? 0} ek sunucuda)`}. Dosyayı güvenli bir yerde saklayın.`)
  }

  const dosyaSec = async (f: File | undefined) => {
    setHata(null); setBilgi(null); setSonuc(null); setAday(null); setKip('birlestir'); setDegistirOnay(false)
    if (!f) return
    const metin = await f.text().catch(() => null)
    if (metin === null) { setHata('Dosya okunamadı.'); return }
    const d = yedekDogrula(metin)
    if (!d.ok) { setHata(`Yedek dosyası reddedildi: ${d.hata}`); return }
    setAday({ ad: f.name, yedek: d.yedek })
  }
  const vazgec = () => { setAday(null); setDegistirOnay(false); setKip('birlestir'); if (dosyaGirdisi.current) dosyaGirdisi.current.value = '' }

  const geriYukle = async () => {
    if (!aday) return
    setMesgul(true); setHata(null); setBilgi(null)
    const r = await yedekGeriYukle(token, aday.yedek, kip, { ilerleme: setIlerleme })
    setMesgul(false); setIlerleme(null)
    if (!r.ok) { setHata(r.message); return }
    setSonuc(r.deger); setAday(null); setDegistirOnay(false)
    if (dosyaGirdisi.current) dosyaGirdisi.current.value = ''
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="note" data-testid="yedek-gizlilik">
        <strong>Gizli tutun.</strong> Yedek dosyası tüm kaza dosyalarını (kişisel veri), ekleri, rapor kopyalarını ve kullanıcıların parola özetlerini (PBKDF2) içerir.
        Yalnız şifreli / erişimi kısıtlı bir yerde saklayın; e-postayla ya da paylaşılan klasörde göndermeyin.
      </div>

      <section className="kart p-4" aria-labelledby="yedek-al-baslik">
        <h3 id="yedek-al-baslik" className="font-semibold text-lacivert">Yedek al</h3>
        <p className="mb-2 text-xs text-gri">Netlify tarafında veri kaybına karşı: ayarlar ve yayın geçmişi, kullanıcılar ve kullanım istatistikleri, kaza dosyaları (çöp kutusu dahil), dosya atamaları, raporlar kütüğü ve dondurulmuş rapor kopyaları tek bir .json dosyasına alınır.</p>
        <p className="mb-3 text-sm" data-testid="son-yedek">
          Son yedek (bu tarayıcıda): {sonYedek ? <><strong>{tarihSaat(sonYedek)}</strong> <span className="text-gri">({yas === 0 ? 'bugün' : `${yas} gün önce`})</span></> : <strong>hiç alınmadı</strong>}
        </p>
        {hatirlat && <div className="mb-3 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm" role="status" data-testid="yedek-hatirlatma">{sonYedek ? `Son yedeğin üzerinden ${HATIRLATMA_GUN} günden fazla geçti.` : 'Bu tarayıcıdan henüz yedek alınmadı.'} Yeni bir yedek almanız önerilir.</div>}
        <label className="mb-1 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={ekleriAl} onChange={(e) => setEkleriAl(e.target.checked)} />
          <span>Ekleri ve fotoğrafları da dahil et (base64)</span>
        </label>
        <p className="mb-3 pl-6 text-xs text-gri">Ekler tek tek indirilir (ek başına en çok 5 MB). Tarayıcıda tek dosyada toplandığı için eklerin toplamı en çok {EK_TOPLAM_SINIRI / 1024 / 1024} MB olabilir; aşılırsa yedek eksiz alınmalıdır. Eksiz yedekte ek listesi yine kaydedilir, ama içerik sunucuda kalır.</p>
        <button className="btn-primary" disabled={mesgul} onClick={() => void indir()}>Yedeği indir (.json)</button>
      </section>

      <section className="kart p-4" aria-labelledby="yedek-yukle-baslik">
        <h3 id="yedek-yukle-baslik" className="font-semibold text-lacivert">Yedekten geri yükle</h3>
        <p className="mb-3 text-xs text-gri">Dosya önce bu tarayıcıda denetlenir ve özeti gösterilir; onay vermeden sunucuya hiçbir şey yazılmaz. Bozuk, değiştirilmiş ya da başka biçimdeki dosyalar reddedilir.</p>
        <label className="btn-outline cursor-pointer">
          Yedek dosyası seç…
          <input ref={dosyaGirdisi} type="file" accept=".json,application/json" className="sr-only" aria-label="Yedek dosyası" disabled={mesgul} onChange={(e) => void dosyaSec(e.target.files?.[0])} />
        </label>

        {aday && (
          <div className="mt-4 rounded-lg border border-lacivert/30 bg-krem p-3" role="region" aria-label="Geri yükleme özeti" data-testid="yedek-ozet">
            <p className="text-sm"><strong>{aday.ad}</strong> · {tarihSaat(aday.yedek.olusturma)}{aday.yedek.olusturan ? ` · ${aday.yedek.olusturan}` : ''} · sürüm {aday.yedek.surum}</p>
            <div className="tablo-kap mt-2"><table className="w-full text-xs" aria-label="Yedek içeriği">
              <tbody>
                {SAYI_ETIKETLERI.map(({ alan, etiket }) => (
                  <tr key={alan} className="border-t border-krem-200" data-sayi={alan}><td className="py-1 pr-2">{etiket}</td><td className="py-1 text-right font-mono">{aday.yedek.sayilar[alan]}</td></tr>
                ))}
              </tbody>
            </table></div>
            {!aday.yedek.eklerDahil && <p className="mt-2 text-xs text-bronz">Bu yedek ekleri içermiyor ({aday.yedek.ekAnahtarlari?.length ?? 0} ek listelenmiş); mevcut eklere dokunulmaz.</p>}

            <fieldset className="mt-3 space-y-2 text-sm">
              <legend className="etiket mb-1">Geri yükleme kipi</legend>
              <label className="flex items-start gap-2"><input type="radio" name="yedek-kip" className="mt-1" checked={kip === 'birlestir'} onChange={() => { setKip('birlestir'); setDegistirOnay(false) }} />
                <span><strong>Eksikleri ekle, mevcutları ezme</strong> (önerilen) — yalnız sunucuda olmayan kayıtlar eklenir; dizinler ve kütükler birleştirilir.</span></label>
              <label className="flex items-start gap-2"><input type="radio" name="yedek-kip" className="mt-1" checked={kip === 'degistir'} onChange={() => setKip('degistir')} />
                <span><strong>Tamamen değiştir</strong> — sunucudaki veri yedekteki hâline döner; yedekte olmayan dosyalar, kullanıcılar ve ayarlar silinir.</span></label>
            </fieldset>
            {kip === 'degistir' && (
              <label className="mt-2 flex items-start gap-2 rounded border border-red-200 bg-red-50 p-2 text-sm text-red-800">
                <input type="checkbox" className="mt-1" checked={degistirOnay} onChange={(e) => setDegistirOnay(e.target.checked)} />
                <span>Yedekten sonra eklenen kaza dosyalarının, kullanıcıların ve ayarların silineceğini anlıyorum.</span>
              </label>
            )}
            <p className="mt-2 text-xs text-gri">Her iki kipte: rapor numaraları ve dondurulmuş rapor kopyaları değişmez, rapor sıra sayacı ve kullanım sayaçları geri gitmez, silinmiş kullanıcı adları kilitli kalır.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-primary" disabled={mesgul || (kip === 'degistir' && !degistirOnay)} onClick={() => void geriYukle()}>{kip === 'degistir' ? 'Onayla: tamamen değiştir' : 'Onayla: eksikleri ekle'}</button>
              <button className="btn-ghost" disabled={mesgul} onClick={vazgec}>Vazgeç</button>
            </div>
          </div>
        )}
      </section>

      {ilerleme && <p className="text-sm text-gri" role="status" aria-live="polite">{ilerleme}</p>}
      {hata && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert" data-testid="yedek-hata">{hata}</p>}
      {bilgi && <p className="rounded-lg bg-camgobegi-100 px-3 py-2 text-sm text-lacivert" role="status" data-testid="yedek-bilgi">{bilgi}</p>}
      {sonuc && (
        <div className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800" role="status" data-testid="yedek-sonuc">
          Geri yükleme tamamlandı: {sonuc.eklenen} kayıt eklendi, {sonuc.birlestirilen} birleştirildi, {sonuc.guncellenen} güncellendi, {sonuc.atlanan} mevcut olduğu için atlandı;
          {' '}{sonuc.ekYazilan} ek yazıldı, {sonuc.ekAtlanan} ek atlandı{sonuc.silinen ? `; ${sonuc.silinen} fazla kayıt silindi` : ''}.
          {sonuc.cakisanRaporNo > 0 && <> <Badge tone="altin">{sonuc.cakisanRaporNo} rapor numarası iki farklı kayıtta</Badge> Numaralar değiştirilmedi; Kullanıcılar › Raporlar listesinden denetleyin.</>}
          {' '}Açık oturumlar ayarları ve dosya listesini bir sonraki eşitlemede alır.
        </div>
      )}
    </div>
  )
}
