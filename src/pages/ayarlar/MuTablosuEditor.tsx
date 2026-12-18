/**
 * Ayarlar › Katsayılar › Sürtünme katsayısı μ tablosu (Görüş – Fren izi – Hız modülü).
 * Satır: araç grubu (5.1 Araç cinsi değerleri bu gruplara atanır) · Sütun: yüzey koşulu
 * (3.5 Yol yüzeyi ve 2.3 Hava durumu değerleri koşullara eşlenir) · Hücre: μ.
 */
import { INPUT_FIELDS } from '@/content'
import type { Settings } from '@/store/settingsStore'
import { MU_VARSAYILAN, type MuAracGrubu, type MuKosul, type MuTablosu } from '@/modules/gorus-fren-hiz/mu'
import { Badge, Select, TextInput, Toggle } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const secenek = (path: string) => ((INPUT_FIELDS as unknown as { grs1: { path: string; options?: string[] | null }[] }).grs1.find((f) => f.path === path)?.options ?? [])
const ARAC_CINSLERI = secenek('araclar[].cinsi')
const YUZEYLER = secenek('yolCevre.yolYuzeyi')
const HAVALAR = secenek('yolCevre.havaDurumu')

function Cipler({ secili, tum, onChange, bos }: { secili: string[]; tum: string[]; onChange: (v: string[]) => void; bos: string }) {
  const kalan = tum.filter((x) => !secili.includes(x))
  return (
    <div className="flex flex-wrap items-center gap-1">
      {secili.map((x) => <span key={x} className="inline-flex items-center gap-1 rounded-full bg-krem px-2 py-0.5 text-[11px]">{x}<button type="button" aria-label={`${x} kaldır`} className="text-gri hover:text-red-700" onClick={() => onChange(secili.filter((y) => y !== x))}>×</button></span>)}
      {!secili.length && <span className="text-[11px] italic text-gri">{bos}</span>}
      {kalan.length > 0 && <Select className="!w-auto !py-0 !text-[11px]" value="" onChange={(v) => v && onChange([...secili, v])} options={kalan} placeholder="+ ekle" />}
    </div>
  )
}

export function MuTablosuEditor({ settings, update }: { settings: Settings; update: U }) {
  const t: MuTablosu = settings.gfh.muTablosu ?? MU_VARSAYILAN
  const kaydet = (next: Partial<MuTablosu>) => update((s) => ({ gfh: { ...s.gfh, muTablosu: { ...(s.gfh.muTablosu ?? MU_VARSAYILAN), ...next } } }))
  const grup = (i: number, p: Partial<MuAracGrubu>) => kaydet({ gruplar: t.gruplar.map((g, j) => (j === i ? { ...g, ...p } : g)) })
  const kosul = (i: number, p: Partial<MuKosul>) => kaydet({ kosullar: t.kosullar.map((k, j) => (j === i ? { ...k, ...p } : k)) })
  const atanmamis = ARAC_CINSLERI.filter((c) => !['Diğer', 'Belirlenemedi'].includes(c) && !t.gruplar.some((g) => g.cinsler.includes(c)))
  const ikiKez = ARAC_CINSLERI.filter((c) => t.gruplar.filter((g) => g.cinsler.includes(c)).length > 1)
  const paketFarkli = (gi: number, k: string) => { const p = MU_VARSAYILAN.gruplar.find((g) => g.id === t.gruplar[gi].id); return !p || p.degerler[k] !== t.gruplar[gi].degerler[k] }

  return (
    <div className="kart p-4 lg:col-span-2" id="mu-tablosu">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-lacivert">Sürtünme katsayısı μ — araç grubu × yüzey koşulu</h3>
        {t.taslak ? <Badge tone="altin">taslak · literatür</Badge> : <Badge tone="yesil">doğrulandı</Badge>}
      </div>
      <p className="mb-3 text-xs text-gri">Görüş – Fren İzi – Hız modülünde μ veri girişinde yazılmaz: sürücünün aracının cinsi (Veri Girişi › Araçlar) hangi gruptaysa o satır, yolun yüzeyi (boşsa hava durumu; Veri Girişi › Gün, Hava ve Yol Elemanları) hangi koşula eşleniyorsa o sütun kullanılır. Eşlenemezse yedek μ ({settings.gfh.mu}) ile uyarı verilir. Sarı hücreler paket değerinden farklıdır.</p>
      <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="block text-xs"><span className="mb-1 block font-semibold text-lacivert">Kaynak</span><TextInput value={t.kaynak} onChange={(v) => kaydet({ kaynak: v })} placeholder="ör. KGM … tablosu (yıl)" /></label>
        <Toggle checked={!t.taslak} onChange={(v) => kaydet({ taslak: !v })} label={<span className="text-xs">Değerler doğrulandı (taslak uyarısını kaldır)</span>} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs" aria-label="Sürtünme katsayısı tablosu">
          <thead><tr className="text-left"><th className="border border-krem-200 bg-krem px-2 py-1">Araç grubu</th>{t.kosullar.map((k) => <th key={k.id} className="border border-krem-200 bg-krem px-1 py-1 text-center">{k.ad}</th>)}<th className="border border-krem-200 bg-krem px-1" /></tr></thead>
          <tbody>
            {t.gruplar.map((g, gi) => (
              <tr key={g.id} className="align-top">
                <td className="min-w-[16rem] border border-krem-200 px-2 py-1">
                  <TextInput value={g.ad} onChange={(v) => grup(gi, { ad: v })} className="!py-0.5 !text-xs font-semibold" aria-label="Grup adı" />
                  <div className="mt-1"><Cipler secili={g.cinsler} tum={ARAC_CINSLERI} onChange={(v) => grup(gi, { cinsler: v })} bos="araç cinsi atanmadı" /></div>
                </td>
                {t.kosullar.map((k) => (
                  <td key={k.id} className="border border-krem-200 p-0.5">
                    <input type="number" step="0.01" min="0.05" max="1.2" aria-label={`${g.ad} ${k.ad}`} className={`input !w-16 !px-1 !py-0.5 text-center !text-xs ${paketFarkli(gi, k.id) ? '!bg-altin-100' : ''}`}
                      value={g.degerler[k.id] ?? ''} onChange={(e) => grup(gi, { degerler: { ...g.degerler, [k.id]: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) } })} />
                  </td>
                ))}
                <td className="border border-krem-200 px-1"><button className="btn-ghost !px-1 !py-0 text-xs text-red-700" title="Grubu sil" onClick={() => { if (confirm(`"${g.ad}" grubu silinsin mi?`)) kaydet({ gruplar: t.gruplar.filter((_, j) => j !== gi) }) }}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="btn-outline !py-0.5 text-xs" onClick={() => kaydet({ gruplar: [...t.gruplar, { id: `grup-${Date.now().toString(36)}`, ad: 'Yeni araç grubu', cinsler: [], degerler: Object.fromEntries(t.kosullar.map((k) => [k.id, null])) }] })}>+ Araç grubu</button>
        <button className="btn-ghost !py-0.5 text-xs" onClick={() => { if (confirm('μ tablosu paket (literatür) değerlerine dönsün mü?')) kaydet(MU_VARSAYILAN) }}>Paket değerlerine dön</button>
        {atanmamis.length > 0 && <span className="text-[11px] text-amber-800">Gruba atanmamış araç cinsi: {atanmamis.join(', ')} (bu araçlarda yedek μ kullanılır)</span>}
        {ikiKez.length > 0 && <span className="text-[11px] text-red-700">Birden çok grupta: {ikiKez.join(', ')} (ilk grup kullanılır)</span>}
      </div>
      <details className="mt-3 rounded-lg border border-krem-200 p-2">
        <summary className="cursor-pointer text-xs font-semibold text-lacivert">Yüzey koşulu eşlemeleri (3.5 Yol yüzeyi / 2.3 Hava durumu → sütun)</summary>
        <div className="tablo-kap"><table className="mt-2 w-full text-xs"><thead><tr className="text-left text-gri"><th>Koşul</th><th>3.5 Yol yüzeyi değerleri</th><th>2.3 Hava durumu değerleri (yüzey boşsa)</th></tr></thead>
          <tbody>{t.kosullar.map((k, ki) => (
            <tr key={k.id} className="border-t border-krem-200 align-top">
              <td className="py-1 pr-2 font-semibold">{k.ad}</td>
              <td className="py-1 pr-2"><Cipler secili={k.yuzeyler} tum={YUZEYLER} onChange={(v) => kosul(ki, { yuzeyler: v })} bos="—" /></td>
              <td className="py-1"><Cipler secili={k.havalar} tum={HAVALAR} onChange={(v) => kosul(ki, { havalar: v })} bos="—" /></td>
            </tr>))}</tbody>
        </table></div>
      </details>
    </div>
  )
}
