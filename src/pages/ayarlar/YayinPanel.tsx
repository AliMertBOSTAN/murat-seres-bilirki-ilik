/**
 * Yayın: yöneticinin taslağını (bu tarayıcıdaki değişiklikler) merkezi depoya yazar; tüm kullanıcılar ve tarayıcılar
 * bir sonraki açılışta / sekmeye dönüşte bu sürümü alır. Her değişikliğe ayrı not, yayına genel not yazılır.
 */
import { useMemo, useState } from 'react'
import { DEFAULT_SETTINGS, useSettingsStore } from '@/store/settingsStore'
import { diffSettings, type ChangeItem } from '@/lib/settingsDiff'
import { pullCentral, pushCentral } from '@/lib/central'
import { Badge, Field, TextArea, TextInput } from '@/ui/primitives'

const KIND_TONE: Record<ChangeItem['kind'], 'yesil' | 'altin' | 'kirmizi'> = { eklendi: 'yesil', değişti: 'altin', kaldırıldı: 'kirmizi' }
const fmt = (s?: string | null) => (s ? new Date(s).toLocaleString('tr-TR') : '—')

/** Değişiklik notunu yazar; notlar ayar hash'ine girmez, taslak durumunu da değiştirmez. */
export function setChangeNote(key: string, text: string) {
  useSettingsStore.setState((st) => {
    const notes = { ...st.settings.changeNotes }
    if (text.trim()) notes[key] = text; else delete notes[key]
    return { settings: { ...st.settings, changeNotes: notes } }
  })
}

export function usePendingChanges(): ChangeItem[] {
  const settings = useSettingsStore((s) => s.settings)
  const base = useSettingsStore((s) => s.sync.base)
  return useMemo(() => diffSettings(base ?? DEFAULT_SETTINGS, settings), [base, settings])
}

export function YayinPanel({ token, username }: { token: string; username: string }) {
  const settings = useSettingsStore((s) => s.settings)
  const sync = useSettingsStore((s) => s.sync)
  const { prepareVersion, applyPublished, applyCentral } = useSettingsStore.getState()
  const changes = usePendingChanges()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [conflict, setConflict] = useState<{ version?: string; publishedBy?: string; publishedAt?: string } | null>(null)

  const publish = async (force = false) => {
    if (!note.trim()) { setMsg({ tone: 'err', text: 'Yayın notu zorunludur: bu sürümde neyi neden değiştirdiğinizi kısaca yazın.' }); return }
    setBusy(true); setMsg(null)
    try {
      const withNotes = changes.map((c) => ({ ...c, not: settings.changeNotes[c.key] || undefined }))
      const next = await prepareVersion(note.trim(), username, withNotes)
      const r = await pushCentral(next, token, sync.publishedHash, force)
      if (r.ok) {
        applyPublished(next, { publishedAt: r.publishedAt, publishedBy: r.publishedBy ?? username })
        setNote(''); setConflict(null)
        setMsg({ tone: 'ok', text: `v${next.version} yayınlandı (#${next.lastHash}). Diğer tarayıcılar sayfayı açtığında ya da sekmeye döndüğünde bu sürümü alır.` })
      } else if (r.reason === 'conflict') {
        setConflict(r.current ?? {})
        setMsg({ tone: 'err', text: 'Siz düzenlerken merkezde başka bir yayın yapılmış. Aşağıdan nasıl ilerleyeceğinizi seçin.' })
      } else setMsg({ tone: 'err', text: r.message })
    } finally { setBusy(false) }
  }

  const discard = async () => {
    if (!confirm('Bu tarayıcıdaki yayınlanmamış değişiklikler silinip merkezdeki yayımlı sürüm yüklensin mi?')) return
    const r = await pullCentral()
    if (!r) { setMsg({ tone: 'err', text: 'Merkezi depoya ulaşılamadı.' }); return }
    if (r.settings) applyCentral(r.settings, r)
    else applyCentral(DEFAULT_SETTINGS, {})
    setConflict(null); setMsg({ tone: 'ok', text: r.settings ? 'Merkezdeki yayımlı sürüm yüklendi.' : 'Merkezde yayın yok; paket varsayılanı yüklendi.' })
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="kart p-4 text-sm">
          <div className="etiket mb-1">Yayındaki sürüm (herkes bunu görür)</div>
          {sync.publishedHash ? <>
            <div className="font-mono text-lacivert">#{sync.publishedHash}</div>
            <div className="text-xs text-gri">{fmt(sync.publishedAt)}{sync.publishedBy ? ` · ${sync.publishedBy}` : ''}</div>
          </> : <div className="text-xs text-gri">Merkezde henüz yayın yok ya da merkeze ulaşılamadı; herkes paket varsayılanını görüyor.</div>}
          <div className="mt-2 text-[11px] text-gri">Son kontrol: {fmt(sync.lastCheck)}</div>
        </div>
        <div className="kart p-4 text-sm lg:col-span-2">
          <div className="etiket mb-1">Bu tarayıcıdaki taslak</div>
          {changes.length ? <p><b>{changes.length}</b> yayınlanmamış değişiklik. Yayınlanana kadar yalnız bu tarayıcıda görünür; diğer kullanıcılar etkilenmez.</p>
            : <p className="text-gri">Yayınlanmamış değişiklik yok.</p>}
          {sync.centralAhead && <p className="mt-2 rounded bg-altin-100 px-2 py-1 text-xs">Merkezde daha yeni bir sürüm var (v{sync.centralAhead.version}{sync.centralAhead.publishedBy ? `, ${sync.centralAhead.publishedBy}` : ''}). Taslağınızı yayınlarsanız onun üzerine yazılır; önce taslağı atıp güncel sürümü almanız önerilir.</p>}
        </div>
      </div>

      {msg && <div className={`rounded-lg px-3 py-2 text-sm ${msg.tone === 'ok' ? 'bg-camgobegi-100 text-lacivert' : 'bg-red-50 text-red-800'}`}>{msg.text}</div>}
      {conflict && (
        <div className="kart flex flex-wrap items-center gap-2 border-altin p-3 text-sm">
          <span>Merkezdeki sürüm: v{conflict.version ?? '?'}{conflict.publishedBy ? ` · ${conflict.publishedBy}` : ''} · {fmt(conflict.publishedAt)}</span>
          <button className="btn-outline !py-1 text-xs" onClick={() => void discard()}>Taslağı at, merkezdekini al</button>
          <button className="btn-ghost !py-1 text-xs text-red-700" onClick={() => { if (confirm('Merkezdeki daha yeni sürümün üzerine yazılsın mı? O sürümdeki değişiklikler kaybolur.')) void publish(true) }}>Yine de üzerine yaz</button>
        </div>
      )}

      <div className="kart overflow-hidden">
        <div className="flex items-center justify-between bg-krem px-3 py-2"><h3 className="font-semibold text-lacivert">Yayınlanacak değişiklikler</h3><span className="text-xs text-gri">Her satıra neyi neden değiştirdiğinizi yazabilirsiniz; notlar sürüm geçmişinde saklanır.</span></div>
        {changes.length ? (
          <table className="w-full text-xs"><thead className="text-left uppercase tracking-wider text-gri"><tr><th className="w-24 px-3 py-2">Tür</th><th className="px-3 py-2">Değişiklik</th><th className="w-[45%] px-3 py-2">Açıklama / gerekçe</th></tr></thead><tbody>
            {changes.map((c) => <tr key={c.key} className="border-t border-krem-200 align-top">
              <td className="px-3 py-1.5"><Badge tone={KIND_TONE[c.kind]}>{c.kind}</Badge></td>
              <td className="px-3 py-1.5"><div className="font-medium text-lacivert">{c.label}</div><div className="font-mono text-[10px] text-gri">{c.key}</div></td>
              <td className="px-3 py-1.5"><TextInput value={settings.changeNotes[c.key] ?? ''} onChange={(v) => setChangeNote(c.key, v)} placeholder="ör. Yargıtay kararı doğrultusunda metin güncellendi" className="!py-0.5 !text-xs" /></td>
            </tr>)}
          </tbody></table>
        ) : <p className="p-4 text-sm text-gri">Değişiklik yok.</p>}
      </div>

      <div className="kart space-y-3 p-4">
        <Field label="Yayın notu (zorunlu)" hint="Sürüm geçmişinde görünür; kim, ne zaman, neden."><TextArea value={note} onChange={setNote} placeholder="ör. 3.3 Yolun tipi seçenekleri ve mahkeme listesi güncellendi" className="!min-h-[56px]" /></Field>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary" disabled={busy || !changes.length} onClick={() => void publish()}>{busy ? 'Yayınlanıyor…' : `Yayınla (${changes.length})`}</button>
          <button className="btn-ghost text-red-700" disabled={busy} onClick={() => void discard()}>Taslağı at (merkezdekini yükle)</button>
        </div>
      </div>
    </div>
  )
}
