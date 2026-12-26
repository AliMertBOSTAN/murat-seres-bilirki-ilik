/** Sistem İstatistiği (/istatistik): bütün rapor ve tutanakların anonim istatistiği + açık kazayla karşılaştırma. Yönetici deneme kayıtlarını çıkarabilir. */
import { useEffect, useState } from 'react'
import { SistemIstatistigi } from '@/components/istatistik/SistemIstatistigi'
import { istatistikKayitlari, kaydiHaricTut, type YoneticiSatiri } from '@/lib/sistemIstatistikApi'
import { useAuthStore } from '@/store/authStore'
import { Badge, PageHeader } from '@/ui/primitives'

function Kayitlar({ degisti }: { degisti: () => void }) {
  const [acik, setAcik] = useState(false)
  const [l, setL] = useState<YoneticiSatiri[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  useEffect(() => { if (acik) void istatistikKayitlari().then((r) => { if (r.ok) setL(r.veri.kayitlar); else setHata(r.mesaj) }) }, [acik])
  const degistir = async (k: YoneticiSatiri) => {
    setHata(null)
    const r = await kaydiHaricTut(k.id, !k.haric)
    if (!r.ok) return setHata(r.mesaj)
    setL((x) => x?.map((y) => (y.id === k.id ? { ...y, haric: !k.haric } : y)) ?? null)
    degisti()
  }
  return (
    <details className="kart mt-5 p-4" data-testid="istatistik-kayitlari" onToggle={(e) => setAcik(e.currentTarget.open)}>
      <summary className="cursor-pointer text-base font-semibold text-lacivert">Kayıtlar (yönetici)</summary>
      <p className="mt-1 text-xs text-gri">Deneme amaçlı girilmiş kayıtları istatistikten çıkarabilirsiniz; dosyanın kendisi etkilenmez. Silinen dosyaların anonim kaydı istatistikte kalır.</p>
      {hata && <p role="alert" className="mt-2 text-sm text-red-700">{hata}</p>}
      {!l && !hata && <p className="mt-2 text-sm text-gri">Okunuyor…</p>}
      {l && !l.length && <p className="mt-2 text-sm text-gri">Kayıt yok.</p>}
      <ul className="mt-2 divide-y divide-krem-200">
        {l?.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
            <Badge tone={k.tur === 'tutanak' ? 'cam' : 'gri'}>{k.tur === 'tutanak' ? 'Tutanak' : 'Rapor'}</Badge>
            <span className={k.haric ? 'min-w-0 flex-1 text-gri line-through' : 'min-w-0 flex-1'}>{k.yer || 'Yer girilmemiş'}{k.ozet && <span className="text-gri"> · {k.ozet}</span>}</span>
            <span className="text-xs text-gri">{new Date(k.guncelleme).toLocaleDateString('tr-TR')}</span>
            <button type="button" className="btn-outline !px-2 !py-1 text-xs" onClick={() => void degistir(k)}>{k.haric ? 'Geri al' : 'İstatistikten çıkar'}</button>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function SistemIstatistikPage() {
  const yonetici = useAuthStore((s) => s.user?.role === 'admin')
  const [surum, setSurum] = useState(0)
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Sistem İstatistiği" subtitle="Sisteme girilen bütün rapor ve tutanakların anonim istatistiği. Konuma göre süzebilir, açık olan kazayla karşılaştırabilir ve karşılaştırmayı tek sayfalık ayrı bir PDF olarak alabilirsiniz." />
      <SistemIstatistigi yenile={surum} />
      {yonetici && <Kayitlar degisti={() => setSurum((s) => s + 1)} />}
    </div>
  )
}
