/**
 * Ayarlar › Bilgi Bankası › Normatif kurallar: liste adı ve maddeler (metin, ara başlık, ağırlıklar) yönetici tarafından
 * düzenlenir. Düzenleme settings.normatifOverrides'a yazılır; yayınlanınca herkes için geçerlidir. Yeni bir Excel sürümü
 * aynı listeyi değiştirirse Yayın sekmesinde "paket güncellemesi sonrası kontrol" olarak görünür (engine/overrides).
 */
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSettingsStore, type Settings } from '@/store/settingsStore'
import { NORMATIF, effectiveListeler, type NormatifMadde, type NormatifOverride } from '@/engine/normatif'
import { setChangeNote } from '@/pages/ayarlar/YayinPanel'
import { Badge, Field, TextInput } from '@/ui/primitives'

type Update = (p: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void
const BANT = ['91>', '51–90', '0–50']
const inp = 'input !px-1.5 !py-0.5 !text-xs'

export function NormatifEditor({ settings, update }: { settings: Settings; update: Update }) {
  // Seçili liste adreste durur: Normatif Kurallar'daki ✎ doğrudan listesini açar
  const [sp, setSp] = useSearchParams()
  const sel = NORMATIF.listeler.some((l) => l.id === sp.get('normatif')) ? sp.get('normatif')! : NORMATIF.listeler[0]?.id ?? ''
  const setSel = (id: string) => setSp({ normatif: id }, { replace: true })
  const listeler = useMemo(() => effectiveListeler(settings.normatifOverrides), [settings.normatifOverrides])
  const liste = listeler.find((l) => l.id === sel)
  const ov = settings.normatifOverrides[sel]
  const noteKey = `normatifOverrides.${sel}`
  if (!liste) return null

  const setListe = (patch: NormatifOverride) => update((s) => ({ normatifOverrides: { ...s.normatifOverrides, [sel]: { ...s.normatifOverrides[sel], ...patch } } }))
  const setMadde = (i: number, patch: Partial<NormatifMadde>) => { const m = [...liste.maddeler]; m[i] = { ...m[i], ...patch }; setListe({ maddeler: m }) }
  const setW = (i: number, alan: 'tehlike' | 'risk', b: number, v: string) => { const arr = [...liste.maddeler[i][alan]]; arr[b] = Number(v) || 0; setMadde(i, { [alan]: arr }) }
  const ekle = (baslik: boolean) => {
    const son = liste.maddeler.filter((m) => !m.baslik).at(-1)
    const yeni: NormatifMadde = { key: `y-${Date.now().toString(36)}`, metin: baslik ? 'Yeni ara başlık' : 'Yeni kural', baslik, tehlike: baslik ? [0, 0, 0] : [...(son?.tehlike ?? [0, 0, 0])], risk: baslik ? [0, 0, 0] : [...(son?.risk ?? [0, 0, 0])], kaynak: 'yönetici', ...(son?.grup ? { grup: son.grup } : {}) }
    setListe({ maddeler: [...liste.maddeler, yeni] })
  }
  const sil = (i: number) => { if (confirm('Madde silinsin mi? Bu maddeye verilmiş cevaplar dosyalarda kalır ama hesaba girmez.')) setListe({ maddeler: liste.maddeler.filter((_, j) => j !== i) }) }
  const tasi = (i: number, d: -1 | 1) => { const m = [...liste.maddeler]; const j = i + d; if (j < 0 || j >= m.length) return; [m[i], m[j]] = [m[j], m[i]]; setListe({ maddeler: m }) }
  const sifirla = () => update((s) => { const o = { ...s.normatifOverrides }; delete o[sel]; return { normatifOverrides: o } })
  const kapsamlar = Object.keys(NORMATIF.kapsamlar) as (keyof typeof NORMATIF.kapsamlar)[]

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <aside className="kart scroll-thin max-h-[75vh] overflow-y-auto p-2 text-sm">
        {kapsamlar.map((k) => (
          <div key={k} className="mb-2">
            <div className="etiket px-2 py-1">{NORMATIF.kapsamlar[k]}</div>
            {listeler.filter((l) => l.kapsam === k).map((l) => (
              <button key={l.id} onClick={() => setSel(l.id)} className={`block w-full rounded px-2 py-1 text-left ${sel === l.id ? 'bg-camgobegi-100' : 'hover:bg-krem'}`}>
                {l.ad} {settings.normatifOverrides[l.id] && <Badge tone="cam">düzenli</Badge>}
                <span className="block text-[10px] text-gri">{l.maddeler.filter((m) => !m.baslik).length} madde · {l.kaynak}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>
      <section className="kart space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold text-lacivert">{liste.ad}</h3>
          <Badge tone="gri">{liste.tur === 'olcekli' ? 'ölçekli (seviye × ağırlık)' : 'ikili (tehlike × risk)'}</Badge>
          <Badge tone="gri">ihlal: {liste.ihlal}</Badge>
          {ov && <button className="btn-ghost ml-auto !py-0.5 text-xs" onClick={sifirla}>Paketteki hâline dön</button>}
        </div>
        <p className="rounded-lg border border-camgobegi/40 bg-camgobegi-100/60 p-2 text-xs">{liste.formul}. Değişiklikler taslaktır; <b>Yayın</b> sekmesinden yayınlanınca tüm kullanıcılarda geçerli olur. Dosyalardaki cevaplar madde anahtarına bağlıdır; metni değiştirmek eski cevapları bozmaz.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Liste adı"><TextInput value={liste.ad} onChange={(v) => setListe({ ad: v })} /></Field>
          <Field label="Bu listedeki değişikliğin açıklaması" hint="Yayın sekmesinde ve sürüm geçmişinde görünür."><TextInput value={settings.changeNotes[noteKey] ?? ''} onChange={(v) => setChangeNote(noteKey, v)} placeholder="ör. 2025 yönetmelik değişikliğine göre güncellendi" /></Field>
        </div>
        <details className="rounded-lg border border-krem-200 p-3" data-testid="normatif-ust-metin">
          <summary className="cursor-pointer text-sm font-semibold text-lacivert">Üst başlık, dayanak ve not</summary>
          <div className="mt-2 space-y-3">
            <Field label="Rapordaki üst başlık" hint="Raporda liste adının önüne yazılır; boş bırakılabilir."><TextInput value={liste.baslik} onChange={(v) => setListe({ baslik: v })} /></Field>
            {liste.dayanak.map((d, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[9rem_1fr_auto] sm:items-start">
                <TextInput aria-label={`${i + 1}. dayanak: madde`} value={d.kod} placeholder="ör. KTK 52" onChange={(v) => setListe({ dayanak: liste.dayanak.map((x, j) => (j === i ? { ...x, kod: v } : x)) })} />
                <textarea className="input !text-sm" rows={2} aria-label={`${i + 1}. dayanak: metin`} value={d.metin} onChange={(e) => setListe({ dayanak: liste.dayanak.map((x, j) => (j === i ? { ...x, metin: e.target.value } : x)) })} />
                <button type="button" className="text-gri hover:text-red-600" aria-label={`${i + 1}. dayanağı sil`} onClick={() => setListe({ dayanak: liste.dayanak.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
            <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setListe({ dayanak: [...liste.dayanak, { kod: '', metin: '' }] })}>+ Dayanak</button>
            <Field label="Not" hint="Listenin üstünde görünen açıklama; rapora girmez."><TextInput value={liste.not ?? ''} onChange={(v) => setListe({ not: v })} /></Field>
            {liste.gruplar?.map((g, i) => <Field key={g.id} label={`${i + 1}. grup başlığı`}><TextInput value={g.ad} onChange={(v) => setListe({ gruplar: liste.gruplar!.map((x) => (x.id === g.id ? { ...x, ad: v } : x)) })} /></Field>)}
          </div>
        </details>
        <div className="scroll-thin max-h-[60vh] overflow-auto rounded border border-krem-200">
          <table className="w-full text-xs"><thead className="sticky top-0 bg-krem text-left text-[10px] uppercase tracking-wider text-gri"><tr>
            <th className="px-1 py-1" /><th className="px-2 py-1">Kural / ara başlık</th>
            {liste.tur === 'ikili' && <th className="px-1 py-1 text-center" colSpan={3}>Tehlike ({BANT.join(' · ')})</th>}
            <th className="px-1 py-1 text-center" colSpan={3}>{liste.tur === 'ikili' ? 'Olası risk' : 'Ağırlık'} ({BANT.join(' · ')})</th><th />
          </tr></thead><tbody>
            {liste.maddeler.map((m, i) => (
              <tr key={m.key} className={`border-t border-krem-200 align-top ${m.baslik ? 'bg-krem/50' : ''}`}>
                <td className="whitespace-nowrap px-1 py-1"><button className="text-gri hover:text-lacivert" title="Yukarı" onClick={() => tasi(i, -1)}>↑</button><button className="text-gri hover:text-lacivert" title="Aşağı" onClick={() => tasi(i, 1)}>↓</button></td>
                <td className="px-1 py-1">
                  <textarea className={`${inp} min-h-[34px] w-full ${m.baslik ? 'font-semibold' : ''}`} value={m.metin} onChange={(e) => setMadde(i, { metin: e.target.value })} />
                  <label className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-gri"><input type="checkbox" checked={m.baslik} onChange={(e) => setMadde(i, { baslik: e.target.checked })} /> ara başlık</label>
                  <span className="ml-2 font-mono text-[9px] text-gri">{m.kaynak}</span>
                </td>
                {!m.baslik && liste.tur === 'ikili' && [0, 1, 2].map((b) => <td key={`t${b}`} className="w-14 px-0.5 py-1"><input className={`${inp} w-14 text-right`} type="number" step="0.5" value={m.tehlike[b] ?? 0} onChange={(e) => setW(i, 'tehlike', b, e.target.value)} /></td>)}
                {!m.baslik && [0, 1, 2].map((b) => <td key={`r${b}`} className="w-14 px-0.5 py-1"><input className={`${inp} w-14 text-right`} type="number" step="0.5" value={m.risk[b] ?? 0} onChange={(e) => setW(i, 'risk', b, e.target.value)} /></td>)}
                {m.baslik && <td colSpan={liste.tur === 'ikili' ? 6 : 3} />}
                <td className="px-1 py-1"><button className="text-gri hover:text-red-600" title="Sil" onClick={() => sil(i)}>✕</button></td>
              </tr>
            ))}
          </tbody></table>
        </div>
        <div className="flex gap-2"><button className="btn-outline !py-1 text-xs" onClick={() => ekle(false)}>+ Kural</button><button className="btn-ghost !py-1 text-xs" onClick={() => ekle(true)}>+ Ara başlık</button></div>
      </section>
    </div>
  )
}
