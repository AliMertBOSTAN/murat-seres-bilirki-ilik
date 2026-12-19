import { useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { Link } from 'react-router-dom'
import { LEGAL_TEXTS, PARTY_LABELS } from '@/content'
import { cumleDuzeni } from '@/content/alanEtiketleri'
import { mahkemeTamAdi } from '@/lib/mahkeme'
import { formatDateTR } from '@/engine/excel-compat'
import type { CaseData } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { PageHeader, Badge } from '@/ui/primitives'
import { ReportHeader } from '@/components/ReportHeader'

export function legalVariant(raporTuru: string | undefined): number {
  const rt = String(raporTuru ?? '')
  return /UZMAN/i.test(rt) ? 0 : /İTİRAZ/i.test(rt) ? 1 : 2
}

export function legalParagraphs(variant: number, overrides: Record<string, string>): string[] {
  const lt = LEGAL_TEXTS as { blocks: { paragraphs: string[] }[] }
  const block = lt.blocks[variant === 0 ? 1 : 0]
  return block.paragraphs.map((p, i) => overrides[`legal.${variant}.${i}`] ?? p)
}

export function AciklamalarPage() {
  const sonraki = useSonrakiRaporBolumu('/rapor/aciklamalar')
  const c = useCaseStore((s) => s.caseData)
  const settings = useSettingsStore((s) => s.settings)
  const lt = LEGAL_TEXTS as { variants: string[] }
  const variant = legalVariant(c.dosya.raporTuru)
  const paragraphs = legalParagraphs(variant, settings.textOverrides)
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader sheet="1." title="Açıklamalar" subtitle="Yargıtay 15. HD 10.11.2016, 2015/5127 E. – 2016/4635 K.; HMK 27, Anayasa 36, AİHS 6 atıflı dayanak metni. Varyant rapor türünden seçilir, metinler Ayarlar › Hukuki Metinler'den düzenlenir." next={sonraki} />
      <MahkemeBilgisi c={c} />
      <div className="belge-kaydir">
      <div className="a4 belge !min-h-0">
        <ReportHeader pageNo={1} />
        <h2 className="mt-6 text-center text-lg font-bold">AÇIKLAMALAR</h2>
        <div className="mb-2 text-right text-[10px]"><Badge tone="altin">{lt.variants[variant]}</Badge></div>
        {paragraphs.map((p, i) => <p key={i} className="mb-3 indent-8 text-justify text-[13px] leading-relaxed">{p.trim()}</p>)}
      </div>
      </div>
    </div>
  )
}

/** Seçilen mahkeme türünün başlıklarıyla dosya bilgileri (Tanımlar.xlsx C24:F39). Raporda "Taraflar ve Görevlendirme" bölümünde yazılır. */
function MahkemeBilgisi({ c }: { c: CaseData }) {
  const sets = (PARTY_LABELS as { sets: { id: string; title: string; labels: string[] }[] }).sets
  const set = sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza')) ?? sets[0]
  const bilirkisi = [['ad', c.bilirkisi.ad], ['uzmanlik', c.bilirkisi.uzmanlik], ['sicilNo', c.bilirkisi.sicilNo]] as const
  const satirlar = set.labels.map((etiket, i) => {
    if (i >= 12) return { etiket, yol: `/dosya/veri#bilirkisi.${bilirkisi[i - 12][0]}`, deger: String(bilirkisi[i - 12][1] ?? '') }
    const ham = [c.taraflar[`slot${i + 1}`] ?? (i === 0 ? c.dosya.dosyaNo : ''), ...((c.taraflar[`slot${i + 1}_ek`] as unknown[] | undefined) ?? [])].map((x) => String(x ?? '').trim()).filter(Boolean)
    return { etiket, yol: `/dosya/veri#taraflar.slot${i + 1}`, deger: ham.map((x) => (/TARİH/i.test(etiket) ? formatDateTR(x) || x : x)).join(', ') }
  })
  const sakli = (c.taraflar.sakli ?? {}) as { katilan?: string; konu?: string }
  const saklanan = [['Katılan', sakli.katilan], ['Dava / takip / soruşturma konusu', sakli.konu]].filter(([, v]) => v)
  return (
    <section className="kart mb-4 p-4" data-testid="mahkeme-bilgisi">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-lacivert">{mahkemeTamAdi(c.dosya) || 'Mahkeme seçilmedi'} <Badge tone="altin">{set.title.trim()}</Badge></h2>
        <Link to="/dosya/giris" className="text-xs text-camgobegi hover:underline">Mahkemeyi değiştir</Link>
      </div>
      <dl className="grid gap-x-6 sm:grid-cols-2">
        {satirlar.map((s, i) => (
          <div key={i} className="flex gap-2 border-t border-krem-200 py-1 text-sm">
            <dt className="w-40 shrink-0 text-gri">{cumleDuzeni(s.etiket.replace(/^\/|[:…\s]+$/g, ''))}</dt>
            <dd className="min-w-0 break-words">{s.deger || <Link to={s.yol} className="text-xs text-camgobegi hover:underline">Doldur</Link>}</dd>
          </div>
        ))}
      </dl>
      {saklanan.length > 0 && <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Bu dosya türünde karşılığı olmayan bilgi saklanıyor, rapora yazılmaz: {saklanan.map(([a, v]) => `${a}: ${v}`).join(' · ')}</p>}
      <p className="mt-2 text-[11px] text-gri">Başlıklar Giriş sayfasında seçilen mahkemeye göre değişir. Bu bilgiler raporda «Taraflar ve Görevlendirme» bölümünde yer alır.</p>
    </section>
  )
}
