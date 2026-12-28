/**
 * Bilirkişiye Ata (trafik memuru): açık kaydı seçilen bilirkişiye atar; "Atadığım dosyalar" salt okunur listesi.
 * Bilirkişi / yönetici bu sayfada kendisine atanan dosyaları görür. Sunucu: /api/atama (netlify/functions/_atamaCore.ts).
 */
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useCaseStore } from '@/store/caseStore'
import { veriGirisiMi } from '@/lib/yetki'
import { tutanakMi } from '@/lib/raporTuru'
import { atamaEngeli, atamalariGetir, bilirkisileriGetir, dosyayiAta, atamaDurumu, type BilirkisiSecenegi, type Gelen, type Giden } from '@/lib/atama'
import { Badge, Field, PageHeader, Select, TextArea } from '@/ui/primitives'

const tarihSaat = (s: string) => new Date(s).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })

export function AtamaPage() {
  const user = useAuthStore((s) => s.user)
  const c = useCaseStore((s) => s.caseData)
  const veriGirisi = veriGirisiMi(user)
  const [bilirkisiler, setBilirkisiler] = useState<BilirkisiSecenegi[] | null>(null)
  const [atadiklarim, setAtadiklarim] = useState<Giden[] | null>(null)
  const [gelenler, setGelenler] = useState<Gelen[] | null>(null)
  const [hedef, setHedef] = useState('')
  const [not, setNot] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [bilgi, setBilgi] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)

  const listeleriYukle = useCallback(async () => {
    const r = await atamalariGetir()
    if (r.ok) { setAtadiklarim(r.veri.atadiklarim); setGelenler(r.veri.gelenler) } else { setAtadiklarim([]); setGelenler([]); setHata(r.message) }
  }, [])
  useEffect(() => {
    void listeleriYukle()
    if (veriGirisi) void bilirkisileriGetir().then((r) => { if (r.ok) setBilirkisiler(r.veri.bilirkisiler); else { setBilirkisiler([]); setHata(r.message) } })
  }, [veriGirisi, listeleriYukle])

  const engel = atamaEngeli(c)
  const ata = async () => {
    const secilen = bilirkisiler?.find((b) => b.username === hedef)
    if (!secilen) return
    if (!confirm(`"${c.title}" ${secilen.ad} bilirkişisine atansın mı?\n\nDosya ve ekleri bilirkişiye geçer; bu kaydı artık düzenleyemezsiniz.`)) return
    setMesgul(true); setHata(null); setBilgi(null)
    const r = await dosyayiAta(hedef, not.trim(), (m) => confirm(m))
    setMesgul(false)
    if (!r.ok) { setHata(r.mesaj); return }
    setBilgi(r.mesaj); setHedef(''); setNot('')
    void listeleriYukle()
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader title={veriGirisi ? 'Bilirkişiye Ata' : 'Bana Atanan Dosyalar'} subtitle={veriGirisi
        ? 'Veri girişi, fotoğraf ve belgeler tamamlanınca dosyayı inceleyecek bilirkişiyi seçin. Atanan dosya ve ekleri bilirkişinin hesabına geçer; bilirkişi ayrıntıları ve analizi tamamlayıp raporu üretir.'
        : 'Trafik memurunun size atadığı dosyalar. Dosyalar Giriş sayfasındaki "Kayıtlı dosyalar" listesinde "Yeni atanan" rozetiyle görünür.'} />

      {bilgi && <div role="status" className="rounded-lg bg-camgobegi-100 px-3 py-2 text-sm text-lacivert" data-testid="atama-bilgi">{bilgi}</div>}
      {hata && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="atama-hata">{hata}</div>}

      {veriGirisi && (
        <section className="kart p-4" aria-labelledby="ata-baslik" data-testid="atama-formu">
          <h2 id="ata-baslik" className="mb-3 font-semibold text-lacivert">Açık kayıt</h2>
          <dl className="mb-4 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            <dt className="text-gri">Dosya</dt><dd className="break-words font-medium" data-testid="atama-dosya">{c.title || '—'}</dd>
            <dt className="text-gri">{tutanakMi(c) ? 'Tutanak no' : 'Dosya no'}</dt><dd className="break-words">{String((tutanakMi(c) ? c.dosya.tutanakNo : c.dosya.dosyaNo) ?? '') || '—'}</dd>
            <dt className="text-gri">Yer</dt><dd className="break-words">{[c.dosya.il, c.dosya.ilce].filter(Boolean).join(' / ') || '—'}</dd>
            <dt className="text-gri">Taraflar</dt><dd>{c.araclar.length} araç · {c.suruculer.length} sürücü · {c.yayalar.length} yaya · {c.yolcular.length} yolcu</dd>
            <dt className="text-gri">Ekler</dt><dd>{c.ekler?.length ?? 0} <Link to="/dosya/ekler" className="ml-1 text-xs text-camgobegi hover:underline">fotoğraf / belge ekle</Link></dd>
          </dl>
          {engel ? <p className="rounded-md bg-krem px-3 py-2 text-sm text-bronz" data-testid="atama-engel">{engel} <Link to="/dosya/giris" className="underline">Giriş sayfası</Link></p> : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void ata() }}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Bilirkişi">
                  <Select options={(bilirkisiler ?? []).map((b) => ({ value: b.username, label: b.ad === b.username ? b.username : `${b.ad} (${b.username})` }))} value={hedef} onChange={setHedef} placeholder={bilirkisiler === null ? 'Yükleniyor…' : bilirkisiler.length ? '— bilirkişi seçin —' : 'Atanabilir bilirkişi yok'} aria-label="Bilirkişi" disabled={!bilirkisiler?.length} />
                </Field>
                <Field label="Not (isteğe bağlı)" hint="Bilirkişiye iletilecek kısa açıklama">
                  <TextArea value={not} onChange={setNot} rows={2} maxLength={1000} aria-label="Atama notu" />
                </Field>
              </div>
              <button type="submit" className="btn-primary" disabled={mesgul || !hedef}>{mesgul ? 'Atanıyor…' : 'Bilirkişiye ata'}</button>
            </form>
          )}
        </section>
      )}

      {veriGirisi ? (
        <section className="kart p-4" aria-labelledby="atadiklarim-baslik">
          <h2 id="atadiklarim-baslik" className="mb-2 font-semibold text-lacivert">Atadığım dosyalar {atadiklarim && <Badge tone="gri">{atadiklarim.length}</Badge>}</h2>
          {!atadiklarim ? <p className="text-sm text-gri">Yükleniyor…</p> : !atadiklarim.length ? <p className="text-sm text-gri">Henüz atadığınız dosya yok.</p> : (
            <div className="tablo-kap"><table className="kart-tablo w-full text-sm [&_td]:pr-3 [&_th]:pr-3" aria-label="Atadığım dosyalar">
              <thead><tr className="text-left text-xs text-gri"><th className="py-1">Dosya</th><th>Bilirkişi</th><th>Tarih</th><th>Durum</th></tr></thead>
              <tbody>{atadiklarim.map((a) => (
                <tr key={a.caseId} className="border-t border-krem-200 align-top" data-atama={a.caseId}>
                  <td className="min-w-[8rem] py-1.5 max-sm:font-medium">{a.title || '(başlıksız)'}{a.not && <div className="text-[11px] text-gri">{a.not}</div>}</td>
                  <td data-etiket="Bilirkişi">{a.atanan}</td>
                  <td className="whitespace-nowrap text-xs" data-etiket="Tarih">{tarihSaat(a.atanmaTarihi)}</td>
                  <td><Badge tone={a.durum === 'atandi' ? 'altin' : 'cam'}>{atamaDurumu(a)}{a.asamaTarihi && a.asama !== 'inceleme' ? ` · ${new Date(a.asamaTarihi).toLocaleDateString('tr-TR')}` : ''}</Badge></td>
                </tr>))}</tbody>
            </table></div>
          )}
          <p className="mt-2 text-[11px] text-gri">Atanan dosya bilirkişidedir; burada yalnız aşaması görünür, kusur oranı ve rapor görünmez. Değişiklik gerekiyorsa bilirkişiyle görüşün.</p>
        </section>
      ) : (
        <section className="kart p-4" aria-labelledby="gelenler-baslik">
          <h2 id="gelenler-baslik" className="mb-2 font-semibold text-lacivert">Bana atanan dosyalar {gelenler && <Badge tone="gri">{gelenler.length}</Badge>}</h2>
          {!gelenler ? <p className="text-sm text-gri">Yükleniyor…</p> : !gelenler.length ? <p className="text-sm text-gri">Size atanmış dosya yok.</p> : (
            <div className="tablo-kap"><table className="kart-tablo w-full text-sm [&_td]:pr-3 [&_th]:pr-3" aria-label="Bana atanan dosyalar">
              <thead><tr className="text-left text-xs text-gri"><th className="py-1">Dosya</th><th>Atayan</th><th>Tarih</th><th>Durum</th></tr></thead>
              <tbody>{gelenler.map((a) => (
                <tr key={a.caseId} className="border-t border-krem-200 align-top">
                  <td className="min-w-[8rem] py-1.5 max-sm:font-medium">{a.title || '(başlıksız)'}{a.not && <div className="text-[11px] text-gri">{a.not}</div>}</td>
                  <td data-etiket="Atayan">{a.atayan}</td>
                  <td className="whitespace-nowrap text-xs" data-etiket="Tarih">{tarihSaat(a.atanmaTarihi)}</td>
                  <td><Badge tone={a.durum === 'atandi' ? 'altin' : 'cam'}>{a.asama && a.asama !== 'inceleme' ? atamaDurumu(a) : a.durum === 'atandi' ? 'Yeni' : 'İnceleniyor'}</Badge></td>
                </tr>))}</tbody>
            </table></div>
          )}
        </section>
      )}
    </div>
  )
}
