import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import * as merkez from '@/lib/central'
import { Field, TextInput } from '@/ui/primitives'
import { WhatsappIletisim, useIletisim } from '@/ui/WhatsappIletisim'
import { hesapEngeliMi } from '@/lib/iletisim'
import { sorguHizmeti, SORGU_YOLU } from '@/lib/sorguIstemci'

/** Tam ekran giriş kapısı: krem zemin, ortada kart, SB logosu üstte, TÜBİR altta. */
export function LoginPage() {
  const user = useAuthStore((s) => s.user)
  const login = useAuthStore((s) => s.login)
  const navigate = useNavigate()
  const loc = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const cikisNedeni = useAuthStore((s) => s.cikisNedeni)
  const [err, setErr] = useState<string | null>(null)
  const iletisim = useIletisim()
  const [sorgu, setSorgu] = useState(false)
  useEffect(() => { void sorguHizmeti().then((r) => setSorgu(r.ok && r.veri.acik)) }, [])
  // Pasif / süresi dolmuş / PDF hakkı bitmiş hesap: hatanın yanında "yeniden etkinleştir" iletişimi
  const engelli = hesapEngeliMi(err ?? cikisNedeni)
  const from = (loc.state as { from?: string } | null)?.from
  const target = from && from !== '/giris' ? from : '/dosya/giris'

  if (user) return <Navigate to={target} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) { setErr('Kullanıcı adı ve parola gerekli.'); return }
    setBusy(true); setErr(null)
    const ok = await login(username, password)
    setBusy(false)
    if (ok) navigate(target, { replace: true })
    // Sunucu gerekçesi: "Hesap pasif", "Hesabın süresi doldu" ya da parola hatası
    else setErr(merkez.sonGirisHatasi ?? 'Kullanıcı adı veya parola hatalı.')
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-krem via-kagit to-altin-100/60 px-4 py-6 sm:py-10">
      <div className="w-full max-w-md">
        <div className="kart overflow-hidden">
          <div className="flex flex-col items-center gap-3 border-b border-krem-200 bg-kagit px-5 pt-6 pb-5 text-center sm:px-8 sm:pt-8 sm:pb-6">
            <img src="/brand/logo.jpg" alt="ST Bilirkişilik — Adaletin Güvencesi" className="h-24 w-auto sm:h-32 object-contain drop-shadow" />
            <div>
              <div className="font-display text-2xl font-semibold leading-none tracking-wide text-lacivert">SERESLER</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-altin">Bilirkişilik Sistemi</div>
            </div>
            <div className="hr-altin w-full" />
            <p className="text-xs text-gri">Devam etmek için kullanıcı adı ve parolanızla giriş yapın.</p>
          </div>
          <form className="space-y-4 px-5 py-5 sm:px-8 sm:py-6" onSubmit={(e) => void submit(e)} noValidate>
            <Field label="Kullanıcı adı"><TextInput name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus value={username} onChange={setUsername} /></Field>
            <Field label="Parola"><TextInput name="password" type="password" autoComplete="current-password" value={password} onChange={setPassword} /></Field>
            {!err && cikisNedeni && <p role="status" className="rounded-md bg-altin-100 px-3 py-2 text-sm text-bronz">Oturum kapatıldı: {cikisNedeni}</p>}
            {err && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
            {engelli && <WhatsappIletisim ayar={iletisim} tur="yeniden" className="rounded-md border border-altin/50 bg-altin-100/60 px-3 py-3" />}
            <button type="submit" className="btn-primary w-full justify-center" disabled={busy}>{busy ? 'Doğrulanıyor…' : 'Giriş'}</button>
          </form>
          {sorgu && <p className="border-t border-krem-200 px-5 py-4 text-center text-sm"><Link to={SORGU_YOLU} className="font-semibold text-lacivert underline underline-offset-2">Sorgu kodunuz varsa kazanızın durumunu görün</Link></p>}
          {!engelli && <WhatsappIletisim ayar={iletisim} className="border-t border-krem-200 bg-kagit px-5 py-5 sm:px-8" />}
          <div className="flex items-center justify-center gap-2 border-t border-krem-200 bg-krem/60 px-8 py-3">
            <img src="/brand/tubir.png" alt="TÜBİR" className="h-9 w-auto object-contain" />
            <span className="etiket">TÜBİR üyesi</span>
          </div>
        </div>
      </div>
    </div>
  )
}
