/** Ayarlar › Kullanıcılar: test kullanıcısı ekle / sil; tanımlanma tarihi, son giriş ve PDF (yazdırma) sayısı. */
import { useCallback, useEffect, useState } from 'react'
import { kullaniciEkle, kullanicilariGetir, kullaniciSil, type KullaniciSatiri } from '@/lib/central'
import { Badge, Field, TextInput } from '@/ui/primitives'

const tarih = (s: string | null) => (s ? new Date(s).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

export function KullanicilarPanel({ token }: { token: string }) {
  const [users, setUsers] = useState<KullaniciSatiri[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [bilgi, setBilgi] = useState<string | null>(null)
  const [form, setForm] = useState({ username: '', password: '', note: '' })
  const [mesgul, setMesgul] = useState(false)

  const yukle = useCallback(async () => {
    const r = await kullanicilariGetir(token)
    if (r.ok) { setUsers(r.users); setHata(null) } else { setUsers(null); setHata(r.message) }
  }, [token])
  useEffect(() => { void yukle() }, [yukle])

  const ekle = async () => {
    setMesgul(true); setBilgi(null)
    const r = await kullaniciEkle(token, form.username, form.password, form.note)
    setMesgul(false)
    if (!r.ok) { setHata(r.message); return }
    setUsers(r.users); setHata(null)
    setBilgi(`"${form.username.trim().toLowerCase()}" eklendi. Parolayı kullanıcıya iletin — güvenlik için sistemde yalnız özeti saklanır, sonradan görüntülenemez.`)
    setForm({ username: '', password: '', note: '' })
  }
  const sil = async (u: string) => {
    if (!confirm(`"${u}" test kullanıcısı silinsin mi? Açık oturumu da kapanır; yazdırma sayısı kaydı korunur.`)) return
    const r = await kullaniciSil(token, u)
    if (r.ok) { setUsers(r.users); setBilgi(`"${u}" silindi.`) } else setHata(r.message)
  }
  const testler = users?.filter((u) => !u.yerlesik) ?? []

  return (
    <div className="space-y-4">
      <div className="kart p-4">
        <h3 className="font-semibold text-lacivert">Test kullanıcısı ekle</h3>
        <p className="mb-3 text-xs text-gri">Test kullanıcıları "bilirkişi" (kullanıcı) rolüyle girer; Ayarlar'a erişemez. Liste merkezi depoda tutulur, tüm tarayıcılarda geçerlidir.</p>
        <form className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); void ekle() }}>
          <Field label="Kullanıcı adı"><TextInput value={form.username} onChange={(v) => setForm({ ...form, username: v })} placeholder="ornek.kullanici" autoComplete="off" aria-label="Yeni kullanıcı adı" /></Field>
          <Field label="Parola (en az 6 karakter)"><TextInput type="text" value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete="new-password" aria-label="Yeni kullanıcı parolası" /></Field>
          <Field label="Not (isteğe bağlı)"><TextInput value={form.note} onChange={(v) => setForm({ ...form, note: v })} placeholder="ör. deneme bilirkişi, Ankara" aria-label="Kullanıcı notu" /></Field>
          <button type="submit" className="btn-primary" disabled={mesgul || !form.username.trim() || form.password.length < 6}>{mesgul ? 'Ekleniyor…' : 'Ekle'}</button>
        </form>
        <p className="mt-1 text-[11px] text-gri">Kullanıcı adı: küçük harf, rakam, nokta, tire, alt çizgi (3–32 karakter, Türkçe karakter yok).</p>
        {bilgi && <div className="mt-2 rounded bg-camgobegi-100 px-3 py-2 text-sm text-lacivert">{bilgi}</div>}
        {hata && <div role="alert" className="mt-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{hata}</div>}
      </div>

      <div className="kart overflow-x-auto p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold text-lacivert">Kullanıcılar {users && <Badge tone="gri">{testler.length} test</Badge>}</h3>
          <button className="btn-ghost !py-0.5 text-xs" onClick={() => void yukle()}>Yenile</button>
        </div>
        {!users ? <p className="text-sm text-gri">{hata ? 'Liste alınamadı.' : 'Yükleniyor…'}</p> : (
          <table className="w-full text-sm [&_td]:pr-4 [&_th]:pr-4" aria-label="Kullanıcı listesi">
            <thead><tr className="text-left text-xs text-gri"><th className="py-1">Kullanıcı</th><th>Rol</th><th>Tanımlanma</th><th>Son giriş</th><th className="text-right">PDF rapor</th><th>Son PDF</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.username} className="border-t border-krem-200 align-top" data-kullanici={u.username}>
                  <td className="py-1.5"><b>{u.username}</b>{u.note && <div className="text-[11px] text-gri">{u.note}</div>}</td>
                  <td>{u.yerlesik ? <Badge tone="lacivert">{u.rol === 'admin' ? 'yönetici' : 'bilirkişi'} · yerleşik</Badge> : <Badge tone="cam">test</Badge>}</td>
                  <td className="text-xs">{u.yerlesik ? 'ortam değişkeni' : <>{tarih(u.createdAt)}{u.createdBy && <div className="text-[11px] text-gri">ekleyen: {u.createdBy}</div>}</>}</td>
                  <td className="text-xs">{u.yerlesik ? '—' : tarih(u.lastLoginAt)}</td>
                  <td className="text-right font-mono" data-pdf>{u.pdfCount}</td>
                  <td className="text-xs">{tarih(u.lastPdfAt)}</td>
                  <td className="text-right">{!u.yerlesik && <button className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => void sil(u.username)}>Sil</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-[11px] text-gri">PDF rapor: Rapor Önizleme'de "PDF / Yazdır" ya da Ctrl+P ile açılan her yazdırma penceresi bir kez sayılır (DOCX sayılmaz).</p>
      </div>
    </div>
  )
}
