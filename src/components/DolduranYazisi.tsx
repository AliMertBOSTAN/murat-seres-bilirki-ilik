import { dolduranMetni, tutanakMi } from '@/lib/raporTuru'
import { useCaseStore } from '@/store/caseStore'

/** Modül formlarındaki "Bilirkişi notu / kanaati / değerlendirmesi" etiketi; kaza tutanağında "Personel …" */
export function DolduranYazisi({ children }: { children: string }) {
  const tutanak = useCaseStore((s) => tutanakMi(s.caseData))
  return <>{tutanak ? dolduranMetni(children) : children}</>
}
