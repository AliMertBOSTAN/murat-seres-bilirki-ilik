import { useNavigate } from 'react-router-dom'
import { listItems } from '@/content'
import { tutanakMi } from '@/lib/raporTuru'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'

/** Kaza tutanağını bilirkişi raporuna çevirir: aynı dosya sürer, tutanakta gizli olan Taraflar ve Görevlendirme sekmesi açılır. */
export function RaporaCevir() {
  const tutanak = useCaseStore((s) => tutanakMi(s.caseData))
  const setField = useCaseStore((s) => s.setField)
  const listeler = useSettingsStore((s) => s.settings.listOverrides)
  const git = useNavigate()
  const tur = listItems('rapor-turu', listeler).find((raporTuru) => !tutanakMi({ dosya: { raporTuru } }))
  if (!tutanak || !tur) return null
  // Önce sayfa, sonra tür: önizleme raporda veri girişi rolüne kapalıdır, tür önce değişirse yetki yönlendirmesi Giriş'e atar
  const cevir = async () => {
    await git('/dosya/veri', { flushSync: true })
    setField('dosya.raporTuru', tur)
    await git('/dosya/veri#taraflar.slot1', { replace: true })
  }
  return <button type="button" className="btn-outline" data-testid="rapora-cevir" title="Aynı bilgilerle bilirkişi raporuna geçer; Taraflar ve Görevlendirme bölümü doldurulmak üzere açılır. Rapor türünü yeniden değiştirerek tutanağa dönebilirsiniz."
    onClick={() => void cevir()}>Rapora çevir</button>
}
