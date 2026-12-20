/** Veri Girişi: aracın sürücüsü (Araçlar sekmesinde seçilir) ve sürücünün kullandığı araç (Sürücüler sekmesinde bilgi). */
import { aracAdi, aracinSurucusu, eslesmeUyarilari, SECILMEDI, siradanMi, SURUCU_ALANI, surucuAdi, surucununAraci, SURUCUSUZ, surucusuzMu } from '@/engine/aracSurucu'
import { useCaseStore } from '@/store/caseStore'
import { Field, Select } from '@/ui/primitives'

const Uyari = ({ xs }: { xs: { metin: string }[] }) => <>{xs.map((u) => <p key={u.metin} className="mt-1 text-xs text-amber-800" data-testid="eslesme-uyarisi">⚠ {u.metin}</p>)}</>

export function AracSurucusu({ idx }: { idx: number }) {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  if (!c.araclar[idx]) return null
  const s = aracinSurucusu(c, idx)
  return (
    <div id="alan-araclar[].surucu" className="mb-5 rounded-lg border border-camgobegi/40 bg-camgobegi-100/40 p-3" data-testid="arac-surucusu">
      <Field label="Bu aracın sürücüsü" bilgi="Kaza anında bu aracı kullanan kişi. Hız, ayna, güneş, kavşak, iz ve kaçınma analizleri ile rapor bu eşleşmeyi kullanır."
        hint={!c.suruculer.length ? 'Önce Sürücüler sekmesinden sürücü ekleyin.' : s !== null && siradanMi(c, idx) ? 'Sıraya göre eşlendi; yanlışsa değiştirin.' : undefined}>
        <Select aria-label="Bu aracın sürücüsü" className="sm:max-w-md" placeholder="— sürücü seçin —" value={surucusuzMu(c, idx) ? SURUCUSUZ : s === null ? '' : String(s + 1)}
          options={[...c.suruculer.map((_, i) => ({ value: String(i + 1), label: surucuAdi(c, i) })), { value: SURUCUSUZ, label: 'Sürücüsüz (park hâlinde vb.)' }]}
          onChange={(v) => setField(`araclar[${idx}].${SURUCU_ALANI}`, v === SURUCUSUZ ? v : v ? Number(v) : SECILMEDI)} />
      </Field>
      {/* Bir araçta yapılan seçim ötekini sürücüsüz bırakabilir: bütün uyarılar burada görünür */}
      <Uyari xs={eslesmeUyarilari(c)} />
    </div>
  )
}

export function SurucununAraci({ idx }: { idx: number }) {
  const c = useCaseStore((s) => s.caseData)
  if (!c.suruculer[idx] || !c.araclar.length) return null
  const a = surucununAraci(c, idx)
  return (
    <div className="mb-4 text-sm" data-testid="surucunun-araci">
      Kullandığı araç: <b className="text-lacivert">{a === null ? 'seçilmedi' : aracAdi(c, a)}</b> <span className="text-xs text-gri">(Araçlar sekmesinden seçilir)</span>
      <Uyari xs={eslesmeUyarilari(c).filter((u) => u.surucu === idx)} />
    </div>
  )
}
