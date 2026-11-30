import { useEffect, useState } from 'react'
import { useSettingsStore } from '@/store/settingsStore'
import { pullCentral } from '@/lib/central'
import { iletisimBirlestir, waNumara, whatsappBaglanti, type IletisimAyar } from '@/lib/iletisim'

/** WhatsApp tarzı konuşma balonu + ahize (harici dosya yok). */
export function WhatsappSimgesi({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.4 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2Zm0 1.8a8 8 0 1 1-4.2 14.8l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 0 1 12 4Z" />
      <path d="M8.6 7.4c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.1-.2.3-.1.5.3.6.8 1.3 1.4 1.8.7.6 1.3.9 1.9 1.1.2.1.4 0 .5-.1l.7-.8c.2-.2.3-.2.5-.1l1.7.8c.2.1.4.2.4.3.1.2.1.8-.2 1.4-.3.6-1.3 1.1-1.8 1.2-.5 0-1 .2-3.2-.7-2.7-1.1-4.3-3.8-4.5-4-.1-.2-1-1.4-1-2.6s.6-1.9.9-2.1Z" />
    </svg>
  )
}

/**
 * Giriş ekranı iletişim ayarı: önce bu tarayıcının son eşitlenen ayarı (yoksa paket varsayılanı), ardından yayımlı merkezi
 * ayar (`settings-get` kimlik istemez). Merkez okunamazsa (çevrimdışı / statik önizleme) yerel değer kalır. Taslağa dokunmaz.
 */
export function useIletisim(): IletisimAyar {
  const yerel = useSettingsStore((s) => s.settings.iletisim)
  const [merkez, setMerkez] = useState<IletisimAyar | null>(null)
  useEffect(() => {
    let iptal = false
    void pullCentral().then((r) => { if (!iptal && r?.settings?.iletisim) setMerkez(iletisimBirlestir(r.settings.iletisim)) })
    return () => { iptal = true }
  }, [])
  return merkez ?? iletisimBirlestir(yerel)
}

/** "Hesabınız yok mu?" (varsayılan) ya da hesap engeli (pasif / süre / PDF hakkı) için WhatsApp iletişim kutusu. */
export function WhatsappIletisim({ ayar, tur = 'yeni', className = '' }: { ayar: IletisimAyar; tur?: 'yeni' | 'yeniden'; className?: string }) {
  const yeniden = tur === 'yeniden'
  const href = whatsappBaglanti(ayar.telefon, yeniden ? ayar.yenidenMesaj : ayar.mesaj)
  return (
    <div className={`text-center ${className}`} data-testid={yeniden ? 'iletisim-yeniden' : 'iletisim'}>
      {!yeniden && <div className="font-display text-base font-semibold text-lacivert">Hesabınız yok mu?</div>}
      <p className={`text-xs leading-relaxed ${yeniden ? 'text-bronz' : 'mt-1 text-gri'}`}>{yeniden ? 'Hesabınızı yeniden etkinleştirmek / ek rapor hakkı almak için iletişime geçin.' : 'Hesap açmak, fiyatlandırma ve paketler için bizimle iletişime geçin.'}</p>
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ile yazın: ${ayar.telefon}`}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#14833F] px-3 py-2.5 text-sm font-semibold text-white shadow-sm ring-1 ring-[#25D366]/40 transition-colors hover:bg-[#0F6E34] focus:outline-none focus:ring-2 focus:ring-camgobegi/40">
        <WhatsappSimgesi className="h-5 w-5 shrink-0" /><span>WhatsApp ile yazın</span>
      </a>
      <div className="mt-2 text-xs text-gri">veya arayın: <a href={`tel:+${waNumara(ayar.telefon)}`} className="whitespace-nowrap font-semibold text-lacivert underline-offset-2 hover:underline">{ayar.telefon}</a></div>
    </div>
  )
}
