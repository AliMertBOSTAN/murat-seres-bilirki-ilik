import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Navigate, useParams } from 'react-router-dom'
import { AppShell } from '@/layout/AppShell'
import { HakimKabuk } from '@/layout/HakimKabuk'
import { hakimMi } from '@/lib/yetki'
import { useAuthStore } from '@/store/authStore'
import { RequireAuth, RequireAdmin } from '@/layout/RequireAuth'
import { LoginPage } from '@/pages/LoginPage'
import { SORGU_YOLU } from '@/lib/sorguIstemci'
import { GirisPage } from '@/pages/GirisPage'
import { VeriPage } from '@/pages/VeriPage'
import { AciklamalarPage } from '@/pages/AciklamalarPage'
import { EkBilirkisiPage } from '@/pages/EkBilirkisiPage'
import { FactorGroupPage } from '@/pages/FactorGroupPage'
import { NormatifPage } from '@/pages/NormatifPage'
import { sucunNeviModule } from '@/modules/sorumluluk'
import { SonucPage } from '@/pages/SonucPage'
import { MODULE_BY_ID } from '@/modules/registry'
import { ModulePage } from '@/pages/ModulePage'
import { HataSayfasi } from '@/layout/HataSayfasi'
import { parcaHatasi, surumYenile } from '@/lib/surumYenile'

// Modül başka dışa aktarımlar da içerebilir (ör. RaporOnizleme bileşeni, sabitler); yalnız `name` sayfa bileşeni olarak kullanılır
const L = <M extends object>(f: () => Promise<M>, name: keyof M & string) => { const C = lazy(() => f().then((m) => ({ default: m[name] as ComponentType })).catch((e) => { if (parcaHatasi(e) && surumYenile()) return new Promise<never>(() => {}); throw e })); return () => <Suspense fallback={<div className="p-8 text-sm text-gri">Yükleniyor…</div>}><C /></Suspense> }
const YerIstatistikPage = L(() => import('@/pages/YerIstatistikPage'), 'YerIstatistikPage')
const BagHaritasiPage = L(() => import('@/pages/BagHaritasiPage'), 'BagHaritasiPage')
const RaporOnizlemePage = L(() => import('@/pages/RaporOnizlemePage'), 'RaporOnizlemePage')
const AyarlarPage = L(() => import('@/pages/AyarlarPage'), 'AyarlarPage')
const EklerPage = L(() => import('@/pages/EklerPage'), 'EklerPage')
const KrokiPage = L(() => import('@/pages/KrokiPage'), 'KrokiPage')
const AtamaPage = L(() => import('@/pages/AtamaPage'), 'AtamaPage')
const SistemIstatistikPage = L(() => import('@/pages/SistemIstatistikPage'), 'SistemIstatistikPage')
const HesabimPage = L(() => import('@/pages/HesabimPage'), 'HesabimPage')
const RaporKaydiPage = L(() => import('@/pages/RaporKaydiPage'), 'RaporKaydiPage')

const SorguPage = L(() => import('@/pages/SorguPage'), 'SorguPage')
const MahkemePage = L(() => import('@/pages/MahkemePage'), 'MahkemePage')
const MahkemeRaporPage = L(() => import('@/pages/MahkemeRaporPage'), 'MahkemeRaporPage')

/** Hakim / hakime kendi çerçevesini görür; ötekilerin çerçevesi değişmez */
function Kabuk() { const hakim = hakimMi(useAuthStore((s) => s.user)); return hakim ? <HakimKabuk /> : <AppShell /> }
function GroupRoute({ group }: { group: string }) { return <FactorGroupPage group={group} /> }
function ModuleRoute() { const { id } = useParams(); const m = MODULE_BY_ID.get(id ?? ''); return <ModulePage module={m} /> }

export const router = createBrowserRouter([
  { path: '/giris', element: <LoginPage />, errorElement: <HataSayfasi /> },
  { path: SORGU_YOLU, element: <Suspense fallback={null}><SorguPage /></Suspense>, errorElement: <HataSayfasi /> },
  {
    path: '/', element: <RequireAuth><Kabuk /></RequireAuth>, errorElement: <HataSayfasi />,
    children: [
      { index: true, element: <Navigate to="/dosya/giris" replace /> },
      { path: 'dosya/giris', element: <GirisPage /> },
      { path: 'dosya/veri', element: <VeriPage /> },
      { path: 'dosya/ekler', element: <EklerPage /> },
      { path: 'dosya/kroki', element: <KrokiPage /> },
      { path: 'atama', element: <AtamaPage /> },
      { path: 'istatistik', element: <SistemIstatistikPage /> },
      { path: 'rapor/aciklamalar', element: <AciklamalarPage /> },
      { path: 'rapor/bilirkisiler', element: <EkBilirkisiPage /> },
      { path: 'analiz/yer-istatistik', element: <YerIstatistikPage /> },
      { path: 'analiz/yol-elemanlari', element: <GroupRoute group="yol-elemanlari" /> },
      // Eski "Yol ve Çevre" bölümü 2. Yol ve Çevre Elemanları ile birleşti
      { path: 'analiz/yol-cevre', element: <Navigate to="/analiz/yol-elemanlari" replace /> },
      { path: 'sonuc', element: <SonucPage /> },
      { path: 'analiz/arac/:n', element: <GroupRoute group="arac" /> },
      { path: 'analiz/surucu/:n', element: <GroupRoute group="surucu" /> },
      { path: 'analiz/yolcu/:n', element: <GroupRoute group="yolcu" /> },
      { path: 'analiz/yaya/:n', element: <GroupRoute group="yaya" /> },
      { path: 'analiz/normatif', element: <NormatifPage /> },
      { path: 'analiz/normatif/:kisi', element: <NormatifPage /> },
      { path: 'analiz/grup/:group', element: <FactorGroupPage /> },
      { path: 'analiz/grup/:group/:n', element: <FactorGroupPage /> },
      { path: 'modul/kacinma', element: <ModulePage module={MODULE_BY_ID.get('kacinma-mutalaa')} /> },
      { path: 'modul/kacinma/:kisi', element: <ModulePage module={MODULE_BY_ID.get('kacinma-mutalaa')} /> },
      { path: 'modul/sucun-nevi', element: <ModulePage module={sucunNeviModule} /> },
      { path: 'modul/gunes', element: <ModulePage module={MODULE_BY_ID.get('gunes-etkenligi')} /> },
      { path: 'modul/gunes/:alt', element: <ModulePage module={MODULE_BY_ID.get('gunes-etkenligi')} /> },
      // eski bağlantı: Zaman–Mesafe Analizi → Görüş – Fren İzi – Hız (1. Kazanın Yeri sayfası)
      { path: 'modul/zaman-mesafe', element: <Navigate to="/analiz/yer-istatistik#gfh" replace /> },
      { path: 'modul/:id', element: <ModuleRoute /> },
      { path: 'bag-haritasi', element: <BagHaritasiPage /> },
      { path: 'rapor/onizleme', element: <RaporOnizlemePage /> },
      { path: 'mahkeme', element: <MahkemePage /> },
      { path: 'mahkeme/rapor/:sahip/:caseId', element: <MahkemeRaporPage /> },
      // Hesabım: bilgiler, rapor hakkı, üretilen raporlar; geçmiş raporun salt okunur kopyası
      { path: 'hesabim', element: <HesabimPage /> },
      { path: 'hesabim/rapor/:id', element: <RaporKaydiPage /> },
      // Yönetici denetimi: test kullanıcısının (silinmiş olsa da) rapor kaydının salt okunur kopyası
      { path: 'ayarlar/rapor/:kullanici/:id', element: <RequireAdmin><RaporKaydiPage /></RequireAdmin> },
      { path: 'ayarlar', element: <RequireAdmin><AyarlarPage /></RequireAdmin> },
      { path: 'ayarlar/:section', element: <RequireAdmin><AyarlarPage /></RequireAdmin> },
      { path: '*', element: <Navigate to="/dosya/giris" replace /> },
    ],
  },
])
