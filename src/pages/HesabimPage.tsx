/**
 * Hesabım / Bilgilerim: oturumdaki kullanıcının hesap bilgileri, rapor çıktısı hakkı ve ürettiği raporlar.
 * Raporlar sunucudaki kütükten gelir (GET /api/raporlar); "Görüntüle" dondurulmuş kopyayı salt okunur açar
 * (/hesabim/rapor/:id — düzenlenen dosyaya yüklenmez).
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { oturumBilgisi } from '@/lib/central'
import { raporlariGetir, raporNoMetni, type RaporKaydi } from '@/lib/raporKayitlari'
import { Badge, PageHeader } from '@/ui/primitives'
import { cn } from '@/ui/cn'
import { hakimMi } from '@/lib/yetki'

const tarihSaat = (s: string) => new Date(s).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
const gunTarih = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('tr-TR')
/** Kalan hak bu sayıya inince uyarı */
export const AZ_HAK = 2

export function HesabimPage() {
  const user = useAuthStore((s) => s.user)
  const [raporlar, setRaporlar] = useState<RaporKaydi[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const token = user?.token, hakim = hakimMi(user)

  useEffect(() => {
    if (!token) return
    let iptal = false
    void oturumBilgisi(token).then((r) => {
      const st = useAuthStore.getState()
      if (!r.gecerli) { if (!st.bekleyenCikis) st.logout(r.hata ?? 'Oturum sona erdi.') }
      else if (r.bilgi) st.sinirlariGuncelle(r.bilgi)
    })
    if (!hakim) void raporlariGetir(token).then((r) => {
      if (iptal) return
      setYukleniyor(false)
      if (r.ok) { setRaporlar(r.veri.raporlar); setHata(null) } else { setRaporlar(null); setHata(r.message) }
    })
    return () => { iptal = true }
  }, [token, hakim])

  if (!user) return null
  const isAdmin = user.role === 'admin'
  const veriGirisi = user.rol === 'veri-girisi' && !isAdmin
  const rolAdi = isAdmin ? 'Yönetici' : user.rol === 'personel' ? 'Personel (yalnız kaza tutanağı çıktısı alır)' : veriGirisi ? 'Trafik Memuru (kaza tutanağını hazırlar, dosyayı bilirkişiye atar)' : hakim ? 'Hakim / Hakime' : 'Bilirkişi'
  const sinir = typeof user.pdfSiniri === 'number' ? user.pdfSiniri : null
  const kalan = typeof user.kalanPdf === 'number' ? user.kalanPdf : null
  const kullanilan = typeof user.pdfCount === 'number' ? user.pdfCount : sinir !== null && kalan !== null ? sinir - kalan : null
  const oran = sinir ? Math.min(100, Math.round(((kullanilan ?? 0) / sinir) * 100)) : 0

  return (
    <div className="space-y-4">
      <PageHeader title="Hesabım" subtitle={hakim ? 'Hesap bilgileriniz.' : 'Hesap bilgileriniz, rapor çıktısı hakkınız ve ürettiğiniz raporlar.'} />

      <div className="grid gap-4 md:grid-cols-2">
        <section className="kart p-4" aria-labelledby="hesap-baslik" data-testid="hesap-bilgileri">
          <h2 id="hesap-baslik" className="mb-3 font-semibold text-lacivert">Bilgilerim</h2>
          <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-gri">Kullanıcı adı</dt><dd className="break-all font-medium" data-testid="hesap-kullanici">{user.username}</dd>
            <dt className="text-gri">Rol</dt><dd>{rolAdi}{user.test && <Badge tone="gri" className="ml-1">test</Badge>}</dd>
            {hakim && <><dt className="text-gri">Mahkeme</dt><dd data-testid="hesap-mahkeme">{user.mahkeme || '—'}</dd></>}
            <dt className="text-gri">Hesap bitişi</dt>
            <dd data-testid="hesap-bitis">{user.bitis
              ? <>{gunTarih(user.bitis)} <span className={cn('text-xs', typeof user.kalanGun === 'number' && user.kalanGun <= 7 ? 'font-semibold text-amber-700' : 'text-gri')}>({user.kalanGun === 0 ? 'süresi doldu' : `${user.kalanGun} gün kaldı`})</span></>
              : <span className="text-gri">süresiz</span>}</dd>
            <dt className="text-gri">Bu oturum</dt><dd className="text-xs">{tarihSaat(user.loginAt)}</dd>
          </dl>
        </section>

        {!hakim && <section className="kart p-4" aria-labelledby="hak-baslik" data-testid="rapor-hakki">
          <h2 id="hak-baslik" className="mb-3 font-semibold text-lacivert">Rapor çıktısı hakkı <span className="text-xs font-normal text-gri">(PDF + DOCX)</span></h2>
          {veriGirisi ? (
            <p className="text-sm text-gri" data-testid="veri-girisi-hak">Trafik memuru yalnız kaza tutanağının çıktısını alır{kalan !== null && <> (kalan hak: <b>{kalan}</b>)</>}; rapor çıktısı almaz. Tamamladığınız dosyaları <Link to="/atama" className="text-camgobegi hover:underline">Bilirkişiye Ata</Link> sayfasından atayın; raporu bilirkişi kendi hakkından üretir.</p>
          ) : sinir === null ? (
            <p className="text-sm"><b>Sınırsız</b>{kullanilan !== null && <span className="text-gri"> · şimdiye kadar {kullanilan} çıktı</span>}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span>Kullanılan <b data-testid="hak-kullanilan">{kullanilan ?? '—'}</b> / {sinir}</span>
                <span className={cn(kalan === 0 ? 'font-semibold text-red-700' : kalan !== null && kalan <= AZ_HAK ? 'font-semibold text-amber-700' : '')}>Kalan <b data-testid="hak-kalan">{kalan ?? '—'}</b></span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-krem-200" role="progressbar" aria-label="Kullanılan rapor hakkı" aria-valuemin={0} aria-valuemax={sinir} aria-valuenow={kullanilan ?? 0}>
                <div className={cn('h-full rounded-full transition-all', kalan === 0 ? 'bg-red-600' : kalan !== null && kalan <= AZ_HAK ? 'bg-amber-500' : 'bg-camgobegi')} style={{ width: `${oran}%` }} />
              </div>
              {kalan !== null && kalan <= AZ_HAK && (
                <p role="status" data-testid="hak-uyari" className={cn('mt-3 rounded-md px-3 py-2 text-xs', kalan === 0 ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900')}>
                  {kalan === 0 ? 'Rapor hakkınız doldu. Ek hak için yöneticiyle iletişime geçin.' : `Yalnız ${kalan} rapor çıktısı hakkınız kaldı. Son hakkınızı kullandığınızda hesabınız pasif duruma alınır; ek hak için yöneticiyle iletişime geçin.`}
                </p>
              )}
            </>
          )}
          {user.rol === 'personel' && <p className="mt-2 text-xs text-gri">Personel rolü yalnız kaza tutanağının çıktısını alır; rapor yazdıramaz / dışa aktaramaz.</p>}
        </section>}
      </div>

      {!hakim && (!veriGirisi || !!raporlar?.length) && <section className="kart p-4" aria-labelledby="raporlar-baslik" data-testid="raporlarim">
        <h2 id="raporlar-baslik" className="mb-1 font-semibold text-lacivert">Ürettiğim raporlar {raporlar && <Badge tone="gri">{raporlar.length}</Badge>}</h2>
        <p className="mb-3 text-xs text-gri">Her PDF / DOCX çıktısı, raporun üretildiği andaki dosya verisiyle birlikte kaydedilir. "Görüntüle" bu kopyayı salt okunur açar; açık dosyanız değişmez. Aynı raporun yeniden baskısı oradan <b>Suret yazdır</b> ile alınır: her sayfasında «SURET — rapor no» yazar, rapor hakkınızdan düşmez. Dosyayı değiştirip yeniden çıktı almak ise yeni bir rapordur (yeni numara, 1 hak).</p>
        {yukleniyor ? <p className="text-sm text-gri">Yükleniyor…</p>
          : hata ? <p className="rounded-md bg-krem px-3 py-2 text-sm text-gri" data-testid="raporlar-hata">{hata}</p>
          : !raporlar?.length ? <p className="text-sm text-gri">Henüz rapor çıktısı almadınız.</p>
          : (
            <div className="tablo-kap"><table className="kart-tablo w-full text-sm [&_td]:pr-3 [&_th]:pr-3" aria-label="Ürettiğim raporlar">
              <thead><tr className="text-left text-xs text-gri"><th className="py-1">Tarih</th><th>Rapor no</th><th>Dosya</th><th>Dosya no</th><th>Tür</th><th /></tr></thead>
              <tbody>
                {raporlar.map((r) => (
                  <tr key={r.id} className="border-t border-krem-200 align-top" data-rapor={r.id}>
                    <td className="whitespace-nowrap py-1.5 text-xs" data-etiket="Tarih">{tarihSaat(r.tarih)}</td>
                    <td className="whitespace-nowrap font-mono text-xs" data-etiket="Rapor no" title={r.hash ? `SHA-256 ${r.hash}` : undefined}>{raporNoMetni(r.no)}</td>
                    <td className="min-w-[8rem] max-sm:font-medium">{r.dosyaAdi ?? '—'}{r.mahkeme && <div className="text-[11px] text-gri">{r.mahkeme}</div>}</td>
                    <td className="whitespace-nowrap text-xs" data-etiket="Dosya no">{r.dosyaNo ?? '—'}</td>
                    <td><Badge tone={r.olay === 'pdf' ? 'kirmizi' : 'cam'}>{r.olay.toUpperCase()}</Badge></td>
                    <td className="whitespace-nowrap text-right max-sm:pt-1">{r.kopya
                      ? <><Link to={`/hesabim/rapor/${encodeURIComponent(r.id)}`} className="btn-outline !px-2 !py-0.5 text-xs">Görüntüle</Link>{(r.suretSayisi ?? 0) > 0 && <div className="mt-0.5 text-[11px] text-gri" data-suret-sayisi>{r.suretSayisi} suret</div>}</>
                      : <span className="text-[11px] text-gri" title="Bu çıktı eski sürümle alındı; dosya kopyası yok.">kopya yok</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
      </section>}
    </div>
  )
}
