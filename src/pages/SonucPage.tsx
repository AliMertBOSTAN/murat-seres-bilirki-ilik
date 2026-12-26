import { useState } from 'react'
import { useSonrakiRaporBolumu } from '@/layout/raporMenusu'
import { Link } from 'react-router-dom'
import { useAllResults, useSummary, groupTitle } from '@/engine/selectors'
import { useSettingsStore } from '@/store/settingsStore'
import { PageHeader, Segmented, Toggle } from '@/ui/primitives'
import { StatusChip } from '@/ui/StatusChip'
import { cardRoute } from '@/engine/routes'

export function SonucPage() {
  const sonraki = useSonrakiRaporBolumu('/sonuc')
  const summary = useSummary()
  const all = useAllResults()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const [filter, setFilter] = useState<'hepsi' | 'ETKEN' | 'İNCELENMELİ' | 'ÖZEL İNCELEMELİ' | 'ÖZEL İSTEMLİ'>('hepsi')
  const [showAll, setShowAll] = useState(false)
  // Özet yalnız ETKEN ve İNCELENMELİ kartları sayar; özel durumlar süzülünce bütün kartlardan alınır
  const rows = showAll || filter.startsWith('ÖZEL')
    ? [...all.values()].filter((k) => k.result.durum).map((k) => ({ factorId: k.def.id, title: k.def.title, durum: k.result.durum, muteala: String(k.entry?.muteala ?? ''), group: k.def.group, entityIndex: k.entityIndex }))
    : summary.rows
  const shown = rows.filter((r) => filter === 'hepsi' || r.durum === filter)
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader sheet="sonuç1" title="Sonuç Özeti" subtitle="İncelenen kartların durum özeti: kaç madde ETKEN, İNCELENMELİ ya da ETKEN DEĞİL. Kapsamı yalnız yol elemanları ya da tüm gruplar olarak seçebilirsiniz; bir karta tıklayarak ayrıntısına gidin." next={sonraki}
        actions={<>
          <Segmented options={['excel', 'all'] as const} value={settings.summaryScope} onChange={(v) => v && update({ summaryScope: v })} labels={{ excel: 'Yol elemanları', all: 'Tüm gruplar' }} />
          <Toggle checked={showAll} onChange={setShowAll} label={<span className="text-xs">Tüm durumları göster</span>} />
        </>} />
      {/* Telefonda sayaçlar 2×2 */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4" data-rehber="sonuc-sayaclari">
        <Stat label="ETKEN" value={summary.etken} color="#FF0000" />
        <Stat label="İNCELENMELİ" value={summary.incelenmeli} color="#00B0F0" />
        <Stat label="Toplam (sonuç1!A1)" value={summary.count} color="#0E2A47" />
        <Stat label="Özel incelemeli / istemli / tanımsız" value={summary.ozel + summary.tanimsiz} color="#8497B0" />
      </div>
      <div className="seg mb-3" data-rehber="sonuc-filtresi">{(['hepsi', 'ETKEN', 'İNCELENMELİ', 'ÖZEL İNCELEMELİ', 'ÖZEL İSTEMLİ'] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}</div>
      <div className="kart overflow-hidden">
        {/* Telefonda tablo kart listesine döner (index.css › .kart-tablo) */}
        <table className="kart-tablo w-full text-sm">
          <thead className="bg-krem text-left text-xs uppercase tracking-wider text-gri"><tr><th className="px-4 py-2">Grup</th><th className="px-4 py-2">Kart</th><th className="px-4 py-2">Durum</th><th className="px-4 py-2">Müteala</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={`${r.factorId}-${r.entityIndex ?? 0}`} className="border-t border-krem-200 hover:bg-krem/50 max-sm:px-4">
                <td className="px-4 py-2 text-xs text-gri">{groupTitle(settings, r.group)}</td>
                <td className="px-4 py-2"><Link className="text-lacivert hover:underline max-sm:inline-block max-sm:py-2 max-sm:font-medium" to={cardRoute(r.group, r.factorId, r.entityIndex)}>{r.title}</Link>{r.entityIndex !== null && r.entityIndex !== undefined && <span className="ml-1 text-xs text-gri">#{r.entityIndex + 1}</span>}</td>
                <td className="px-4 py-2"><StatusChip value={r.durum} size="sm" /></td>
                <td className="px-4 py-2 text-xs text-gri" data-etiket="Müteala">{r.muteala || '—'}</td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-gri">Kayıt yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return <div className="kart flex items-center gap-3 p-3 sm:p-4"><span className="h-10 w-1.5 rounded-full" style={{ background: color }} /><div><div className="etiket">{label}</div><div className="font-display text-3xl font-semibold text-lacivert">{value}</div></div></div>
}
