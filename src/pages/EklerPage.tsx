/**
 * Fotoğraflar / Kroki / Ekler: dosya düzeyi ekler (CaseData.ekler — olay yeri fotoğrafları, kroki, tutanak) ve
 * kartlara eklenmiş eklerin özeti. Excel'deki "Resimler Dosyasına Git" köprüsünün karşılığı (docs/acik-sorular.md #19).
 */
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useAllResults, keyOf } from '@/engine/selectors'
import { cardRoute } from '@/engine/routes'
import type { EkMeta } from '@/model/ek'
import { PageHeader } from '@/ui/primitives'
import { EkListesi } from '@/components/EkListesi'
import { gorselMi, rapordaMi } from '@/lib/ekler'
import { kartEkBasligi } from '@/lib/rapor'
import { TarafSorgu } from '@/components/TarafSorgu'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { kusurKimligi, kusurMetni } from '@/lib/kusurMetinleri'
import { useSettingsStore } from '@/store/settingsStore'
import { useAuthStore } from '@/store/authStore'
import { veriGirisiMi } from '@/lib/yetki'

export function EklerPage() {
  const ekler = useCaseStore((s) => s.caseData.ekler) ?? []
  const entries = useCaseStore((s) => s.caseData.factorEntries)
  const [cekimOzeti, ...cekim] = kusurMetni(useSettingsStore((s) => s.settings.listOverrides), 'foto-cekim')
  const setField = useCaseStore((s) => s.setField)
  const all = useAllResults()
  const veriGirisi = veriGirisiMi(useAuthStore((s) => s.user))
  const guncelle = (f: (onceki: EkMeta[]) => EkMeta[]) => setField('ekler', f(useCaseStore.getState().caseData.ekler ?? []))
  const kartlar = entries.filter((e) => e.ekler?.length).map((e) => ({ e, k: all.get(keyOf(e.factorId, e.entityIndex)) })).filter((x) => x.k)
  const sayi = (l: EkMeta[]) => ({ gorsel: l.filter((x) => gorselMi(x.type, x.name)).length, rapor: l.filter(rapordaMi).length })

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Fotoğraflar ve Ekler" subtitle="Olay yeri fotoğrafları, kroki, tutanak ve diğer belgeler. Görseller yüklenirken küçültülür (uzun kenar 1600 px, JPEG). 'Rapora ekle' işaretli görseller raporun EKLER — FOTOĞRAFLAR bölümünde açıklamalarıyla yer alır; diğer dosyalar adıyla listelenir." />
      <p className="mb-3 text-sm text-gri">Kaza krokisini çizmek ya da kendi bölümünde sayfa genişliğinde bastırmak için <Link to="/dosya/kroki" className="text-camgobegi hover:underline">Kaza Krokisi</Link> sayfasını kullanın.</p>
      <div className="kart p-5" data-rehber="genel-ekler">
        {cekimOzeti && <div className="mb-3 rounded-lg bg-krem/60 px-3 py-2 text-xs" data-testid="foto-cekim">
          <p><b className="text-lacivert">Fotoğraf çekerken:</b> {cekimOzeti}<ListeBaglantisi liste={kusurKimligi('foto-cekim')} /></p>
          {cekim.length > 0 && <details className="mt-1"><summary className="cursor-pointer font-semibold text-lacivert max-sm:py-2">Neyi, hangi yönden çekmeli?</summary><ul className="mt-1 list-disc space-y-1 pl-4">{cekim.map((x) => <li key={x}>{x}</li>)}</ul></details>}
        </div>}
        <EkListesi ekler={ekler} guncelle={guncelle} baslik="Genel ekler (olay yeri, kroki, tutanak)" genis bosMetin="Henüz ek yok. '+ Dosya' ile seçin ya da dosyaları bu alana sürükleyin." />
      </div>
      {!veriGirisi && <TarafSorgu />}
      {/* Kart ekleri analiz sayfalarındadır; veri girişi rolünde gizli */}
      {!veriGirisi && <div className="kart mt-4 p-5" data-rehber="kart-ekleri">
        <div className="etiket mb-2">Kartlardaki ekler</div>
        {kartlar.length === 0 ? <p className="text-sm text-gri">Hiçbir karta ek eklenmedi. Kart başlığındaki 📎 düğmesinden eklenir; raporda kartın altına "Ek: Fotoğraf n" satırı yazılır.</p> : (
          <ul className="space-y-1 text-sm">
            {kartlar.map(({ e, k }) => {
              const n = sayi(e.ekler ?? [])
              return <li key={keyOf(e.factorId, e.entityIndex)} className="flex flex-wrap items-center gap-2"><Link className="text-lacivert underline-offset-2 hover:underline" to={cardRoute(k!.def.group, k!.def.id, k!.entityIndex)}>{kartEkBasligi(k!)}</Link><span className="text-xs text-gri">{e.ekler!.length} ek · {n.gorsel} görsel · {n.rapor} rapora</span></li>
            })}
          </ul>
        )}
      </div>}
    </div>
  )
}
