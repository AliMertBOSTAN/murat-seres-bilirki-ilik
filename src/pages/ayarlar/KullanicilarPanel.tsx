/**
 * Ayarlar › Kullanıcılar: test kullanıcısı ekle / düzenle / sil; tanımlanma tarihi, son giriş, PDF (yazdırma) sayısı ve
 * sınırlar: geçerlilik süresi, PDF sınırı, aktif / pasif, rol (bilirkişi · personel). Yerleşik hesaplar sınırlanmaz.
 * Denetim: her test kullanıcısının (silinmiş olanlar dahil) ürettiği raporlar — tarih, rapor no, dosya, özet — ve
 * dondurulmuş kopyanın salt okunur görünümü (GET /api/raporlar?user=, yalnız yönetici).
 */
import { Fragment, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cihazKimligi, kullaniciDuzenle, kullaniciEkleSinirli, kullanicilariGetir, kullaniciSil, type GirisKaydi, type KullaniciRolu, type KullaniciSatiri, type KullaniciSinirlari, type SilinenKullanici } from '@/lib/central'
import { kullaniciRaporlari, raporNoMetni, type RaporKaydi } from '@/lib/raporKayitlari'
import { Badge, Field, Select, TextInput } from '@/ui/primitives'
import { useSettingsStore } from '@/store/settingsStore'
import { listItems } from '@/content'
import { ILLER } from '@/data/reference'
import { AramaliSecim } from '@/ui/AramaliSecim'
import { bagAdi } from '@/lib/mahkemeAdi'
import { atamaDurumu, tumAtamalar, type Kutuk } from '@/lib/atama'

const tarih = (s: string | null) => (s ? new Date(s).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const gunTarih = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('tr-TR')
const ROL_SECENEK = [{ value: 'bilirkisi', label: 'Bilirkişi (tam kullanıcı)' }, { value: 'veri-girisi', label: 'Trafik Memuru (kaza tutanağını girer ve yazdırır, dosyayı bilirkişiye atar)' }, { value: 'hakim', label: 'Hakim / Hakime (kendi mahkemesine sunulan raporları okur, ek rapor ister)' }]
/** Eski rol: yalnız bu rolü taşıyan hesabın düzenleme formunda görünür (docs/aktorler-ve-dosya-asamalari.md) */
const PERSONEL_SECENEK = { value: 'personel', label: 'Personel (eski rol: analiz eder, yalnız kaza tutanağı çıktısı alır)' }
const ROL_ROZET: Record<KullaniciRolu, { metin: string; ton: 'altin' | 'cam' | 'yesil' | 'lacivert' }> = { bilirkisi: { metin: 'bilirkişi', ton: 'cam' }, personel: { metin: 'personel', ton: 'altin' }, 'veri-girisi': { metin: 'trafik memuru', ton: 'yesil' }, hakim: { metin: 'hakim / hakime', ton: 'lacivert' } }
/** Form: boş metin = sınırsız / süresiz */
interface SinirFormu { bitis: string; pdfSiniri: string; rol: KullaniciRolu; pasif: boolean; note: string; mahkemeIl: string; mahkemeNo: string; mahkemeAd: string }
const bosSinir: SinirFormu = { bitis: '', pdfSiniri: '', rol: 'bilirkisi', pasif: false, note: '', mahkemeIl: '', mahkemeNo: '', mahkemeAd: '' }
const formdan = (f: SinirFormu): KullaniciSinirlari => ({ bitis: f.bitis || null, pdfSiniri: f.pdfSiniri.trim() === '' ? null : Number(f.pdfSiniri), rol: f.rol, pasif: f.pasif, note: f.note, ...(f.rol === 'hakim' ? { mahkeme: { il: f.mahkemeIl, ad: f.mahkemeAd, ...(f.mahkemeNo.trim() ? { no: Number(f.mahkemeNo) } : {}) } } : {}) })
const mahkemeEksik = (f: SinirFormu) => f.rol === 'hakim' && (!f.mahkemeIl || !f.mahkemeAd)
const satirdan = (u: KullaniciSatiri): SinirFormu => ({ bitis: u.bitis ?? '', pdfSiniri: u.pdfSiniri == null ? '' : String(u.pdfSiniri), rol: u.yetki === 'personel' || u.yetki === 'veri-girisi' || u.yetki === 'hakim' ? u.yetki : 'bilirkisi', pasif: !!u.pasif, note: u.note ?? '', mahkemeIl: u.mahkeme?.il ?? '', mahkemeNo: u.mahkeme?.no ? String(u.mahkeme.no) : '', mahkemeAd: u.mahkeme?.ad ?? '' })

export function KullanicilarPanel({ token }: { token: string }) {
  const [users, setUsers] = useState<KullaniciSatiri[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [bilgi, setBilgi] = useState<string | null>(null)
  const [form, setForm] = useState({ username: '', password: '', ...bosSinir })
  const [mesgul, setMesgul] = useState(false)
  const [acik, setAcik] = useState<string | null>(null)
  const [duzen, setDuzen] = useState<string | null>(null)
  const [silinenler, setSilinenler] = useState<SilinenKullanici[]>([])
  const [raporAcik, setRaporAcik] = useState<string | null>(null)

  const yukle = useCallback(async () => {
    const r = await kullanicilariGetir(token)
    if (r.ok) { setUsers(r.users); setSilinenler(r.silinenler); setHata(null) } else { setUsers(null); setHata(r.message) }
  }, [token])
  useEffect(() => { void yukle() }, [yukle])

  const ekle = async () => {
    setMesgul(true); setBilgi(null)
    const r = await kullaniciEkleSinirli(token, form.username, form.password, formdan(form))
    setMesgul(false)
    if (!r.ok) { setHata(r.message); return }
    setUsers(r.users); setHata(null)
    setBilgi(`"${form.username.trim().toLowerCase()}" eklendi. Parolayı kullanıcıya iletin — güvenlik için sistemde yalnız özeti saklanır, sonradan görüntülenemez.`)
    setForm({ username: '', password: '', ...bosSinir })
  }
  const sil = async (u: string) => {
    if (!confirm(`"${u}" test kullanıcısı silinsin mi? Açık oturumu da kapanır. Rapor kayıtları denetim için saklanır; "${u}" adı bir daha kullanılamaz.`)) return
    const r = await kullaniciSil(token, u)
    if (r.ok) { setUsers(r.users); setSilinenler(r.silinenler); setBilgi(`"${u}" silindi. Rapor kayıtları aşağıdaki "Silinmiş kullanıcılar" listesinden görülebilir.`) } else setHata(r.message)
  }
  /** PATCH; başarıda listeyi tazeler ve bilgi iletisi gösterir. */
  const duzenle = async (u: string, d: Parameters<typeof kullaniciDuzenle>[2], ileti: string) => {
    setBilgi(null)
    const r = await kullaniciDuzenle(token, u, d)
    if (!r.ok) { setHata(r.message); return false }
    setUsers(r.users); setHata(null); setBilgi(ileti)
    return true
  }
  const testler = users?.filter((u) => !u.yerlesik) ?? []

  return (
    <div className="space-y-4">
      <div className="kart p-4" data-rehber="kullanici-ekle">
        <h3 className="font-semibold text-lacivert">Test kullanıcısı ekle</h3>
        <p className="mb-3 text-xs text-gri">Test kullanıcıları Ayarlar'a erişemez. Liste merkezi depoda tutulur, tüm tarayıcılarda geçerlidir. Süre, PDF sınırı ve rol isteğe bağlıdır; boş bırakılırsa sınırsız.</p>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void ekle() }}>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr] sm:items-end">
            <Field label="Kullanıcı adı"><TextInput value={form.username} onChange={(v) => setForm({ ...form, username: v })} placeholder="ornek.kullanici" autoComplete="off" aria-label="Yeni kullanıcı adı" /></Field>
            <Field label="Parola (en az 6 karakter)"><TextInput type="text" value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete="new-password" aria-label="Yeni kullanıcı parolası" /></Field>
            <Field label="Not (isteğe bağlı)"><TextInput value={form.note} onChange={(v) => setForm({ ...form, note: v })} placeholder="ör. deneme bilirkişi, Ankara" aria-label="Kullanıcı notu" /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
            <SinirAlanlari f={form} set={(p) => setForm({ ...form, ...p })} onek="Yeni" />
            <button type="submit" className="btn-primary sm:justify-self-start" disabled={mesgul || !form.username.trim() || form.password.length < 6 || mahkemeEksik(form)}>{mesgul ? 'Ekleniyor…' : 'Ekle'}</button>
          </div>
          <MahkemeAlanlari f={form} set={(p) => setForm({ ...form, ...p })} onek="Yeni" />
        </form>
        <p className="mt-1 text-[11px] text-gri">Kullanıcı adı: küçük harf, rakam, nokta, tire, alt çizgi (3–32 karakter, Türkçe karakter yok).</p>
        {bilgi && <div className="mt-2 rounded bg-camgobegi-100 px-3 py-2 text-sm text-lacivert">{bilgi}</div>}
        {hata && <div role="alert" className="mt-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{hata}</div>}
      </div>

      <div className="kart overflow-x-auto p-4" data-rehber="kullanici-listesi">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold text-lacivert">Kullanıcılar {users && <Badge tone="gri">{testler.length} test</Badge>}</h3>
          <button className="btn-ghost !py-0.5 text-xs" onClick={() => void yukle()}>Yenile</button>
        </div>
        {!users ? <p className="text-sm text-gri">{hata ? 'Liste alınamadı.' : 'Yükleniyor…'}</p> : (
          <div className="tablo-kap"><table className="w-full text-sm [&_td]:pr-4 [&_th]:pr-4" aria-label="Kullanıcı listesi">
            <thead><tr className="text-left text-xs text-gri"><th className="py-1">Kullanıcı</th><th>Rol</th><th>Durum</th><th>Süre</th><th className="text-right">PDF rapor</th><th>Tanımlanma</th><th>Son giriş</th><th>Son PDF</th><th>Giriş / cihaz</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <Fragment key={u.username}>
                <tr className={`border-t border-krem-200 align-top ${u.pasif ? 'opacity-70' : ''}`} data-kullanici={u.username}>
                  <td className="py-1.5"><b>{u.username}</b>{u.mahkeme && <div className="text-[11px]">{bagAdi(u.mahkeme)}</div>}{u.note && <div className="text-[11px] text-gri">{u.note}</div>}</td>
                  <td data-rol>{u.yerlesik ? <Badge tone="lacivert">{u.rol === 'admin' ? 'yönetici' : 'bilirkişi'} · yerleşik</Badge> : <span className="flex flex-wrap gap-1">{(() => { const r = ROL_ROZET[(u.yetki === 'yonetici' ? undefined : u.yetki) ?? 'bilirkisi'] ?? ROL_ROZET.bilirkisi; return <Badge tone={r.ton}>{r.metin}</Badge> })()}<Badge tone="gri">test</Badge></span>}</td>
                  <td data-durum>{u.yerlesik ? <span className="text-xs text-gri">—</span> : u.pasif ? <PasifDurumu u={u} /> : u.kalanGun === 0 ? <Badge tone="kirmizi">süresi doldu</Badge> : <Badge tone="yesil">aktif</Badge>}</td>
                  <td className="text-xs" data-sure>{u.yerlesik || !u.bitis ? <span className="text-gri">süresiz</span> : u.kalanGun === 0 ? <span className="font-semibold text-red-700" title={`Son gün: ${gunTarih(u.bitis)}`}>doldu</span> : <span className={u.kalanGun != null && u.kalanGun <= 7 ? 'font-semibold text-amber-700' : ''} title={`Son gün: ${gunTarih(u.bitis)}`}>{u.kalanGun} gün kaldı<div className="text-[11px] text-gri">son gün {gunTarih(u.bitis)}</div></span>}</td>
                  <td className="text-right font-mono" data-pdf title={u.docxCount ? `${u.pdfCount} PDF + ${u.docxCount} DOCX` : undefined}>
                    <span className={u.kalanPdf === 0 ? 'font-semibold text-red-700' : ''}>{u.pdfCount + (u.docxCount ?? 0)}{u.pdfSiniri != null && ` / ${u.pdfSiniri}`}</span>
                    {u.kalanPdf === 0 && <div className="font-sans text-[10px] text-red-700">sınır doldu</div>}
                  </td>
                  <td className="text-xs">{u.yerlesik ? 'ortam değişkeni' : <>{tarih(u.createdAt)}{u.createdBy && <div className="text-[11px] text-gri">ekleyen: {u.createdBy}</div>}</>}</td>
                  <td className="text-xs">{u.yerlesik ? '—' : tarih(u.lastLoginAt)}</td>
                  <td className="text-xs">{tarih(u.lastPdfAt)}</td>
                  <td className="text-xs">
                    <button className="btn-ghost !px-1.5 !py-0.5 text-xs" aria-expanded={acik === u.username} onClick={() => setAcik(acik === u.username ? null : u.username)} data-detay>
                      {(u.girisler?.length ?? 0)} giriş · {u.cihazSayisi ?? 0} cihaz {acik === u.username ? '▴' : '▾'}
                    </button>
                  </td>
                  <td className="whitespace-nowrap text-right">{!u.yerlesik && <>
                    <button className="btn-ghost !py-0.5 text-xs" aria-expanded={raporAcik === u.username} onClick={() => setRaporAcik(raporAcik === u.username ? null : u.username)} data-raporlar-dugme>Raporlar</button>
                    <button className="btn-ghost !py-0.5 text-xs" aria-expanded={duzen === u.username} onClick={() => setDuzen(duzen === u.username ? null : u.username)} data-duzenle>Düzenle</button>
                    <button className="btn-ghost !py-0.5 text-xs" onClick={() => void duzenle(u.username, { pasif: !u.pasif }, `"${u.username}" ${u.pasif ? 'aktif edildi' : 'pasifleştirildi; açık oturumu kapanır'}.`)} data-pasif-dugme>{u.pasif ? 'Aktif et' : 'Pasif yap'}</button>
                    <button className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => void sil(u.username)}>Sil</button>
                  </>}</td>
                </tr>
                {duzen === u.username && !u.yerlesik && <tr data-duzen={u.username}><td colSpan={10} className="pb-3"><DuzenFormu u={u} onKaydet={(d, ileti) => duzenle(u.username, d, ileti).then((ok) => { if (ok) setDuzen(null) })} onSifirla={() => { if (confirm(`"${u.username}" PDF / DOCX sayacı sıfırlansın mı?`)) void duzenle(u.username, { pdfSifirla: true }, `"${u.username}" PDF sayacı sıfırlandı.`) }} onVazgec={() => setDuzen(null)} /></td></tr>}
                {acik === u.username && <tr data-gecmis={u.username}><td colSpan={10} className="pb-3"><GirisGecmisi girisler={u.girisler ?? []} /></td></tr>}
                {raporAcik === u.username && !u.yerlesik && <tr data-raporlar={u.username}><td colSpan={10} className="pb-3"><KullaniciRaporListesi token={token} username={u.username} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table></div>
        )}
        {silinenler.length > 0 && (
          <div className="mt-4" data-testid="silinen-kullanicilar">
            <h4 className="text-sm font-semibold text-lacivert">Silinmiş kullanıcılar <Badge tone="gri">{silinenler.length}</Badge></h4>
            <p className="mb-1 text-[11px] text-gri">Bu adlar yeniden kullanılamaz (yeni hesap eski kayıtları göremesin); rapor kayıtları denetim / uyuşmazlık için saklanır.</p>
            <ul className="space-y-1 text-sm">
              {silinenler.map((x) => (
                <li key={x.username}>
                  <b>{x.username}</b> <span className="text-xs text-gri">silindi {tarih(x.silindi)} · {x.by}</span>
                  <button className="btn-ghost ml-1 !py-0.5 text-xs" aria-expanded={raporAcik === x.username} onClick={() => setRaporAcik(raporAcik === x.username ? null : x.username)}>Raporlar</button>
                  {raporAcik === x.username && <KullaniciRaporListesi token={token} username={x.username} />}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-2 text-[11px] text-gri">Giriş geçmişi: her başarılı girişte tarih, IP adresi, yaklaşık konum (Netlify), işletim sistemi / tarayıcı ve cihaz kimliği kaydedilir (kullanıcı başına son 100). MAC adresi web tarayıcılarından okunamaz; aynı cihaz, tarayıcıda saklanan cihaz kimliğiyle tanınır (tarayıcı verisi silinirse ya da başka tarayıcı kullanılırsa yeni cihaz görünür). IP ve konum kişisel veridir; kullanıcıları bilgilendirin (KVKK).</p>
        <p className="mt-1 text-[11px] text-gri">PDF rapor: Rapor Önizleme'de "PDF / Yazdır" ile alınan her baskı ve her DOCX çıktısı bir rapor sayılır (içerik aynı olsa bile yeni numara); PDF sınırı bu toplama uygulanır. Her onaylı çıktının altbilgisinde rapor kayıt no basılır; "Raporlar" ile kullanıcının kayıtları ve dondurulmuş kopyaları denetlenir. Test kullanıcısının Ctrl+P / tarayıcı yazdırması raporu basmaz (yalnız uyarı, sayılmaz). Geçmiş rapor yalnız "SURET" işaretiyle, salt okunur kopyadan, hak düşmeden yeniden basılır. Sınır dolunca ya da rol "personel" ise düğmeler kapanır, sunucu da reddeder. Son hakkını kullanan test kullanıcısının o raporu verilir, hesabı kendiliğinden pasif olur ("Pasif — PDF hakkı doldu"); sınırı artırmak, kaldırmak ya da sayacı sıfırlamak hesabı yeniden açar.</p>
        <p className="mt-1 text-[11px] text-gri">Süre: son gün dahil (Türkiye saati). Süresi dolan ya da pasifleştirilen kullanıcı giriş yapamaz; açık oturumu bir sonraki denetimde (sekmeye dönüş / sayfa açılışı) kapanır. Trafik Memuru: kaza tutanağını, fotoğrafları ve krokiyi girer, tutanağı yazdırır, dosyayı bir bilirkişiye atar; analiz, kusur ve rapor kapalıdır. Personel (eski rol): veri girer ve analiz eder, raporu yazdıramaz / dışa aktaramaz; yeni hesaplarda sunulmaz.</p>
      </div>
      <AtamaKutugu />
    </div>
  )
}

const SURE_UZAT: [string, number][] = [['+1 ay', 1], ['+3 ay', 3], ['+6 ay', 6], ['+1 yıl', 12]]
/** Son günü `ay` ay ileri alır: bugünden ya da mevcut son günden (hangisi ilerideyse) itibaren. Yerel tarih (YYYY-MM-DD). */
export function sureUzat(bitis: string, ay: number, bugun = new Date()): string {
  const b = /^\d{4}-\d{2}-\d{2}$/.test(bitis) ? new Date(+bitis.slice(0, 4), +bitis.slice(5, 7) - 1, +bitis.slice(8, 10)) : null
  const t = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate())
  const bas = b && b > t ? b : t
  const gun = bas.getDate()
  const d = new Date(bas.getFullYear(), bas.getMonth() + ay, 1)
  d.setDate(Math.min(gun, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())) // 31 Ocak + 1 ay → 28/29 Şubat
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Süre (son gün), PDF sınırı, rol alanları — ekleme ve düzenleme formunda ortak. */
function SinirAlanlari({ f, set, onek, eskiPersonel }: { f: SinirFormu; set: (p: Partial<SinirFormu>) => void; onek: string; /** hesap bugün Personel rolünde */ eskiPersonel?: boolean }) {
  return (
    <>
      <Field label="Son geçerli gün (boş = süresiz)">
        <TextInput type="date" value={f.bitis} onChange={(v) => set({ bitis: v })} aria-label={`${onek} son geçerli gün`} />
        <div className="mt-1 flex flex-wrap gap-1" data-sure-uzat>
          {SURE_UZAT.map(([ad, ay]) => <button key={ad} type="button" className="btn-outline !px-2 !py-0.5 text-[11px]" title="Bugünden ya da mevcut son günden (hangisi ilerideyse) itibaren uzatır" onClick={() => set({ bitis: sureUzat(f.bitis, ay) })}>{ad}</button>)}
          {f.bitis && <button type="button" className="btn-ghost !px-2 !py-0.5 text-[11px]" onClick={() => set({ bitis: '' })}>süresiz</button>}
        </div>
      </Field>
      {f.rol !== 'hakim' && <Field label="PDF sınırı (boş = sınırsız)"><TextInput type="number" min={0} step={1} value={f.pdfSiniri} onChange={(v) => set({ pdfSiniri: v })} placeholder="sınırsız" aria-label={`${onek} PDF sınırı`} /></Field>}
      <Field label="Rol"><Select options={eskiPersonel ? [...ROL_SECENEK, PERSONEL_SECENEK] : ROL_SECENEK} value={f.rol} onChange={(v) => set({ rol: (v || 'bilirkisi') as KullaniciRolu })} placeholder="— rol —" aria-label={`${onek} rol`} /></Field>
    </>
  )
}

/** Hakim / hakime hesabının mahkemesi: yalnız bu mahkeme adıyla sunulan raporlar görünür */
function MahkemeAlanlari({ f, set, onek }: { f: SinirFormu; set: (p: Partial<SinirFormu>) => void; onek: string }) {
  const listeler = useSettingsStore((s) => s.settings.listOverrides)
  if (f.rol !== 'hakim') return null
  return (
    <div data-testid="mahkeme-alanlari">
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem_2fr] sm:items-end">
        <Field label="Mahkemenin ili"><AramaliSecim options={ILLER} value={f.mahkemeIl} onChange={(v) => set({ mahkemeIl: v })} placeholder="İl yazın / seçin" aria-label={`${onek} mahkemenin ili`} /></Field>
        <Field label="Mahkeme no"><TextInput type="number" min={1} step={1} value={f.mahkemeNo} onChange={(v) => set({ mahkemeNo: v })} aria-label={`${onek} mahkeme no`} /></Field>
        <Field label="Mahkeme"><Select options={listItems('mahkeme', listeler)} value={f.mahkemeAd} onChange={(v) => set({ mahkemeAd: v })} aria-label={`${onek} mahkeme`} /></Field>
      </div>
      <p className="mt-1 text-[11px] text-gri">Hesap yalnız bu mahkemeye sunulan raporları görür. İl, no ve ad, dosyanın Giriş ve Kapak sayfasındakiyle aynı olmalıdır; mahkemenin numarası yoksa boş bırakın.</p>
    </div>
  )
}

/** Mevcut test kullanıcısını düzenle: süre, PDF sınırı, rol, durum, not, yeni parola; PDF sayacını sıfırla. */
function DuzenFormu({ u, onKaydet, onSifirla, onVazgec }: { u: KullaniciSatiri; onKaydet: (d: KullaniciSinirlari & { yeniParola?: string }, ileti: string) => Promise<void>; onSifirla: () => void; onVazgec: () => void }) {
  const [f, setF] = useState<SinirFormu>(() => satirdan(u))
  const [parola, setParola] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const kaydet = async () => {
    setMesgul(true)
    await onKaydet({ ...formdan(f), ...(parola ? { yeniParola: parola } : {}) }, `"${u.username}" güncellendi${parola ? ' (yeni parolayı kullanıcıya iletin)' : ''}.`)
    setMesgul(false)
  }
  return (
    <form className="space-y-3 rounded-lg bg-krem/60 p-3" onSubmit={(e) => { e.preventDefault(); void kaydet() }} aria-label={`${u.username} düzenle`}>
      <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
        <SinirAlanlari f={f} set={(p) => setF({ ...f, ...p })} onek={u.username} eskiPersonel={u.yetki === 'personel'} />
      </div>
      <MahkemeAlanlari f={f} set={(p) => setF({ ...f, ...p })} onek={u.username} />
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
        <Field label="Not"><TextInput value={f.note} onChange={(v) => setF({ ...f, note: v })} aria-label={`${u.username} not`} /></Field>
        <Field label="Yeni parola (boş = değişmez)"><TextInput type="text" value={parola} onChange={setParola} autoComplete="new-password" aria-label={`${u.username} yeni parola`} /></Field>
        <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={f.pasif} onChange={(e) => setF({ ...f, pasif: e.target.checked })} aria-label={`${u.username} pasif`} /> Pasif</label>
      </div>
      {u.pasif && u.pasifNedeni === 'pdf-siniri' && <p className="text-xs text-bronz" data-otomatik-pasif>Bu hesap son rapor hakkını kullandığı için kendiliğinden pasif oldu. PDF sınırını kullanımın ({u.pdfCount + (u.docxCount ?? 0)}) üstüne çıkarırsanız, sınırı kaldırırsanız ya da sayacı sıfırlarsanız hesap kendiliğinden aktifleşir. Elle verilen pasif böyle kalkmaz.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary !py-1 text-xs" disabled={mesgul || (parola !== '' && parola.length < 6) || mahkemeEksik(f)}>{mesgul ? 'Kaydediliyor…' : 'Kaydet'}</button>
        <button type="button" className="btn-outline !py-1 text-xs" onClick={onSifirla} data-sifirla>PDF sayacını sıfırla ({u.pdfCount + (u.docxCount ?? 0)})</button>
        <button type="button" className="btn-ghost !py-1 text-xs" onClick={onVazgec}>Vazgeç</button>
        {parola !== '' && parola.length < 6 && <span className="text-xs text-amber-700">Parola en az 6 karakter.</span>}
      </div>
    </form>
  )
}

/** Yönetici denetimi: kullanıcının ürettiği raporlar (yeniden eskiye); "Görüntüle" dondurulmuş kopyayı salt okunur açar. */
function KullaniciRaporListesi({ token, username }: { token: string; username: string }) {
  const [liste, setListe] = useState<RaporKaydi[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  useEffect(() => {
    let iptal = false
    void kullaniciRaporlari(token, username).then((r) => { if (iptal) return; if (r.ok) setListe(r.veri.raporlar); else setHata(r.message) })
    return () => { iptal = true }
  }, [token, username])
  if (hata) return <p className="rounded bg-krem px-3 py-2 text-xs text-gri">{hata}</p>
  if (!liste) return <p className="text-xs text-gri">Yükleniyor…</p>
  if (!liste.length) return <p className="rounded bg-krem px-3 py-2 text-xs text-gri">Bu kullanıcı henüz rapor çıktısı almadı.</p>
  return (
    <div className="rounded-lg bg-krem/60 p-3">
      <div className="tablo-kap"><table className="w-full text-xs [&_td]:pr-3 [&_th]:pr-3" aria-label={`${username} raporları`}>
        <thead><tr className="text-left text-gri"><th>Tarih</th><th>Rapor no</th><th>Kayıt kimliği</th><th>Dosya</th><th>Dosya no</th><th>Tür</th><th>Özet (SHA-256)</th><th>Suret</th><th /></tr></thead>
        <tbody>{liste.map((r) => (
          <tr key={r.id} className="border-t border-krem-200 align-top" data-rapor={r.id}>
            <td className="whitespace-nowrap">{tarih(r.tarih)}</td>
            <td className="whitespace-nowrap font-mono">{raporNoMetni(r.no)}</td>
            <td className="whitespace-nowrap font-mono">{r.id}</td>
            <td>{r.dosyaAdi ?? '—'}{r.mahkeme && <div className="text-[11px] text-gri">{r.mahkeme}</div>}</td>
            <td className="whitespace-nowrap">{r.dosyaNo ?? '—'}</td>
            <td>{r.olay.toUpperCase()}</td>
            <td className="font-mono" title={r.hash ?? undefined}>{r.hash ? `${r.hash.slice(0, 12)}…` : '—'}</td>
            <td>{r.suretSayisi ?? 0}</td>
            <td className="whitespace-nowrap text-right">{r.kopya ? <Link to={`/ayarlar/rapor/${encodeURIComponent(username)}/${encodeURIComponent(r.id)}`} className="btn-outline !px-2 !py-0.5 text-xs">Görüntüle</Link> : <span className="text-[11px] text-gri">kopya yok</span>}</td>
          </tr>))}</tbody>
      </table></div>
    </div>
  )
}

/** Pasif rozeti + nedeni: "Pasif — PDF hakkı doldu (tarih)" ya da yönetici kararı. */
function PasifDurumu({ u }: { u: KullaniciSatiri }) {
  const pdf = u.pasifNedeni === 'pdf-siniri'
  return (
    <span className="flex flex-col items-start gap-0.5" data-pasif-nedeni={u.pasifNedeni ?? 'yonetici'}>
      <Badge tone="kirmizi" title={pdf ? 'Son rapor hakkı kullanılınca otomatik pasif. Sınırı artırın ya da sayacı sıfırlayın.' : 'Yönetici tarafından pasifleştirildi.'}>{pdf ? 'Pasif — PDF hakkı doldu' : 'pasif'}</Badge>
      {u.pasifTarihi && <span className="text-[11px] text-gri">{tarih(u.pasifTarihi)}</span>}
    </span>
  )
}

/** Kullanıcının giriş kayıtları: cihaz özeti + tarih sırasıyla liste. */
function GirisGecmisi({ girisler }: { girisler: GirisKaydi[] }) {
  if (!girisler.length) return <p className="rounded bg-krem px-3 py-2 text-xs text-gri">Henüz kayıtlı giriş yok (kayıt bu özellikten sonraki girişlerle başlar).</p>
  const buCihaz = cihazKimligi()
  const anahtar = (g: GirisKaydi) => g.cihazId ?? `${g.cihaz}|${g.tarayici}|${g.ip}`
  const cihazlar = new Map<string, { g: GirisKaydi; n: number; son: string; ipler: Set<string> }>()
  for (const g of girisler) {
    const k = anahtar(g)
    const c = cihazlar.get(k)
    if (c) { c.n++; if (g.ip) c.ipler.add(g.ip) } else cihazlar.set(k, { g, n: 1, son: g.at, ipler: new Set(g.ip ? [g.ip] : []) })
  }
  const kisa = (id: string | null) => (id ? id.slice(0, 8) : '—')
  return (
    <div className="space-y-2 rounded-lg bg-krem/60 p-3">
      <div>
        <div className="etiket mb-1">Cihazlar ({cihazlar.size})</div>
        <div className="tablo-kap"><table className="w-full text-xs [&_td]:pr-3 [&_th]:pr-3" aria-label="Cihazlar">
          <thead><tr className="text-left text-gri"><th>Cihaz kimliği</th><th>Sistem / tarayıcı</th><th>IP adresleri</th><th className="text-right">Giriş</th><th>Son giriş</th></tr></thead>
          <tbody>{[...cihazlar.values()].map(({ g, n, son, ipler }) => (
            <tr key={anahtar(g)} className="border-t border-krem-200">
              <td className="font-mono">{kisa(g.cihazId)}{g.cihazId && g.cihazId === buCihaz && <span className="ml-1 rounded bg-camgobegi-100 px-1 font-sans text-[10px] text-lacivert">bu tarayıcı</span>}</td>
              <td>{g.cihaz} · {g.tarayici}</td><td className="font-mono">{[...ipler].join(', ') || '—'}</td><td className="text-right">{n}</td><td>{tarih(son)}</td>
            </tr>))}</tbody>
        </table></div>
      </div>
      <details>
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Tüm girişler ({girisler.length})</summary>
        <div className="tablo-kap"><table className="mt-1 w-full text-xs [&_td]:pr-3 [&_th]:pr-3" aria-label="Giriş geçmişi">
          <thead><tr className="text-left text-gri"><th>Tarih</th><th>IP adresi</th><th>Konum</th><th>Sistem / tarayıcı</th><th>Cihaz kimliği</th></tr></thead>
          <tbody>{girisler.map((g, i) => <tr key={i} className="border-t border-krem-200"><td>{tarih(g.at)}</td><td className="font-mono">{g.ip ?? '—'}</td><td>{g.konum ?? '—'}</td><td>{g.cihaz} · {g.tarayici}</td><td className="font-mono">{kisa(g.cihazId)}</td></tr>)}</tbody>
        </table></div>
      </details>
    </div>
  )
}

/** Dosya atamaları (veri girişi → bilirkişi): kim, kime, ne zaman, durum. Dosya adı / içerik gösterilmez (gizlilik: yönetici dosya okuyamaz). */
function AtamaKutugu() {
  const [kayitlar, setKayitlar] = useState<Kutuk[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const yukle = useCallback(() => void tumAtamalar().then((r) => { if (r.ok) { setKayitlar(r.veri.kayitlar); setHata(null) } else { setKayitlar(null); setHata(r.message) } }), [])
  useEffect(yukle, [yukle])
  return (
    <div className="kart p-4" data-testid="atama-kutugu">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-semibold text-lacivert">Dosya atamaları {kayitlar && <Badge tone="gri">{kayitlar.length}</Badge>}</h3>
        <button className="btn-ghost !py-0.5 text-xs" onClick={yukle}>Yenile</button>
      </div>
      {hata ? <p className="text-sm text-gri">{hata}</p> : !kayitlar ? <p className="text-sm text-gri">Yükleniyor…</p> : !kayitlar.length ? <p className="text-sm text-gri">Henüz atama yok.</p> : (
        <div className="tablo-kap"><table className="w-full text-sm [&_td]:pr-4 [&_th]:pr-4" aria-label="Dosya atamaları">
          <thead><tr className="text-left text-xs text-gri"><th className="py-1">Tarih</th><th>Atayan</th><th>Bilirkişi</th><th>Durum</th><th>Dosya kimliği</th></tr></thead>
          <tbody>{kayitlar.map((k) => (
            <tr key={`${k.caseId}|${k.atanmaTarihi}`} className="border-t border-krem-200">
              <td className="whitespace-nowrap py-1 text-xs">{tarih(k.atanmaTarihi)}</td><td>{k.atayan}</td><td>{k.atanan}</td>
              <td><Badge tone={k.durum === 'atandi' ? 'altin' : 'cam'}>{atamaDurumu(k)}</Badge>{k.acilmaTarihi && <div className="text-[11px] text-gri">açıldı {tarih(k.acilmaTarihi)}</div>}</td>
              <td className="font-mono text-[11px] text-gri">{k.caseId}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      <p className="mt-2 text-[11px] text-gri">Trafik memuru dosyayı atayınca dosya ve ekleri bilirkişinin hesabına taşınır; memur artık düzenleyemez, yalnız dosyanın aşamasını görür. Rapor çıktısı bilirkişinin hakkından düşer. Dosya adları ve notlar burada gösterilmez.</p>
    </div>
  )
}
