/** Mütalaanın yanındaki puan hesabı: O ve Ş burada da değiştirilir; toplam × katsayı = kusur puanı → hesaplanan oran.
 *  Kurumlar / Kuruluşlar ile Tespit, Kanaat ve Kusur Oranları sayfaları aynı kaydı kullanır. */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useAuthStore } from '@/store/authStore'
import type { CaseData } from '@/model/case'
import { Select } from '@/ui/primitives'
import { sorumlulukHesapla } from '../sorumluluk/compute'
import { hesapCumlesi, kayitlari, puanHesabi, tespitHesapla, type KalemKaydi, type TespitKaydi } from './compute'
import { TARAF_AYARI, type TespitTarafi } from './veri'

/** Güncel kayda yazar: art arda gelen değişiklikler birbirini ezmesin */
export function tespitYaz(taraf: TespitTarafi, id: string, p: (r: TespitKaydi) => Partial<TespitKaydi>) {
  const st = useCaseStore.getState(), c = st.caseData as CaseData, modul = TARAF_AYARI[taraf].modul
  st.setModuleData(modul, { ...((c.modules[modul] as object | undefined) ?? {}), kayitlar: kayitlari(c, taraf).map((k) => (k.id === id ? { ...k, ...p(k) } : k)) })
}
const f = (n: number, b = 2) => n.toLocaleString('tr-TR', { maximumFractionDigits: b })

export function PuanHesabi({ taraf, id, metneEkle }: { taraf: TespitTarafi; id: string; /** verilirse "Hesabı mütalaaya ekle" düğmesi çıkar */ metneEkle?: (cumle: string) => void }) {
  const c = useCaseStore((s) => s.caseData), settings = useSettingsStore((s) => s.settings), yonetici = useAuthStore((s) => s.user?.role === 'admin')
  const sonuc = useMemo(() => sorumlulukHesapla(c, settings), [c, settings])
  const r = kayitlari(c, taraf).find((k) => k.id === id)
  if (!r) return null
  const x = tespitHesapla(r, settings, taraf), h = puanHesabi(x, settings, taraf), satir = x.satirlar.filter((y) => y.uygunsuz)
  const t = sonuc.taraflar.find((y) => y.tespit?.ids.includes(id))
  const yaz = (kalem: string, k: 'o' | 's', v: string) => tespitYaz(taraf, id, (e) => {
    const y: KalemKaydi = { ...(e.kalemler?.[kalem] ?? {}) }
    if (v) y[k] = Number(v); else delete y[k]
    return { kalemler: { ...(e.kalemler ?? {}), [kalem]: y } }
  })
  return (
    <div className="rounded-lg border border-krem-200 p-3 text-xs" data-testid="puan-hesabi">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><b className="text-lacivert">Puan hesabı</b>
        {metneEkle && h.toplam > 0 && <button type="button" className="btn-ghost !py-0.5 text-xs" onClick={() => metneEkle(hesapCumlesi(x, settings, taraf))}>Hesabı mütalaaya ekle</button>}</div>
      {!satir.length ? <p className="text-gri">Eksik ya da uygunsuz kalem yok.</p> : <div className="tablo-kap"><table className="w-full">
        <thead className="text-left text-gri"><tr><th className="py-1">Kalem</th><th>Olasılık</th><th>Şiddet</th><th className="text-right">Puan</th></tr></thead>
        <tbody>{satir.map((y) => <tr key={y.k.id} className="border-t border-krem-200"><td className="py-1 pr-2">{y.k.kod} {y.k.ad}</td>
          {(['o', 's'] as const).map((k) => <td key={k} className="pr-1"><Select className="!w-14 !px-1 !py-0.5 !text-xs" aria-label={`Hesap ${k === 'o' ? 'olasılık' : 'şiddet'}: ${y.k.kod} ${y.k.ad}`} placeholder="—" options={['1', '2', '3', '4', '5']} value={y.kayit[k]} onChange={(v) => yaz(y.k.id, k, v)} /></td>)}
          <td className="text-right font-semibold">{y.puan ?? '—'}</td></tr>)}</tbody></table></div>}
      <p className="mt-2 border-t border-krem-200 pt-2">Toplam {f(h.toplam)} × katsayı {f(h.katsayi)} = <b>kusur puanı {f(h.kusur)}</b>{yonetici && <Link className="no-print ml-2 text-camgobegi hover:underline" to="/ayarlar/katsayilar#sorumluluk-ayar">✎ katsayılar</Link>}</p>
      {settings.enabledModules.includes('sorumluluk') && <p className="mt-1" data-testid="hesaplanan-oran">{t ? <>Hesaplanan kusur oranı: <b>%{f(t.hesaplananOran, 1)}</b></> : <span className="text-gri">Suçun Nevi ve Kaza Hareketleri doldurulunca hesaplanan oran burada görünür.</span>}</p>}
    </div>
  )
}
