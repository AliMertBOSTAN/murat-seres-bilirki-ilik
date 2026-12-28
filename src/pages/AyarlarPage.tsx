import { TAKDIR, TAKDIR_TURLERI, takdirAnahtari } from '@/lib/mutalaaTaslagi'
import { KURUM_KD, TESPIT_OLCEGI } from '@/modules/sorumluluk/ayar'
import { KURUM_CARPANLARI } from '@/modules/kacinma-mutalaa/compute'
import { hazirAnahtar, hazirHam, METIN_TURLERI, VERI_ALANLARI, type MetinTuru } from '@/lib/aciklamaMetinleri'
import { useEffect, useMemo, useState } from 'react'
import { GFH, GFH_VARSAYILAN } from '@/modules/gorus-fren-hiz/compute'
import { KacinmaEslesmeEditor } from './ayarlar/KacinmaEslesmeEditor'
import { MuTablosuEditor } from './ayarlar/MuTablosuEditor'
import { KurumTespitEditor } from './ayarlar/KurumTespitEditor'
import { HasarAyarEditor } from './ayarlar/HasarAyarEditor'
import { AynaAyarEditor } from './ayarlar/AynaAyarEditor'
import { KavsakAyarEditor } from './ayarlar/KavsakAyarEditor'
import { IzAyarEditor } from './ayarlar/IzAyarEditor'
import { IstatistikRiskEditor } from './ayarlar/IstatistikRiskEditor'
import { AdresAyarEditor } from './ayarlar/AdresAyarEditor'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ListelerPanel } from './ayarlar/ListelerPanel'
import { ISTATISTIK_BLOKLARI } from '@/lib/listeKatalogu'
import { baslikKimligi } from '@/lib/istatistikMetinleri'
import { useSettingsStore, DEFAULT_SETTINGS, type Settings, type EvidenceOverrides, type CustomGroup } from '@/store/settingsStore'
import { bilinenGirdiYollari } from '@/lib/girdiYollari'
import { alanEtiketi, cumleDuzeni } from '@/content/alanEtiketleri'
import { numarasiz } from '@/lib/etiket'
import { ALL_FACTORS, INPUT_FIELDS, FACTOR_BY_ID, LISTS, STATUS_PROFILES, STATUS_PROFILE_BY_ID, STATUS_INPUTS, CONSTANTS, EVIDENCE_CODES, LEGAL_TEXTS, REPORT_META, CONTENT_VERSION, effectiveEvidenceCodes, packageEvidenceCodes, evidenceGroupOf, effectiveProfileList, listItems, type EvidenceCode } from '@/content'
import { MODULES, MODULE_DEFS, validateRegistry } from '@/modules/registry'
import { INCONSISTENCIES } from '@/data/inconsistencies'
import { PageHeader, Tabs, Field, TextInput, TextArea, Toggle, Badge, Select, Segmented } from '@/ui/primitives'
import { StatusChip } from '@/ui/StatusChip'
import { download } from '@/lib/io'
import { INCELEME_DURUMLARI, type FactorDef } from '@/engine/types'
import { countsForSummary } from '@/engine/status'
import { gecerliProfil, profilGirdisi } from '@/engine/durumKurali'
import { PACKAGE_ORDER } from '@/engine/selectors'
import { adminLogin } from '@/lib/central'
import { effectiveFactors, effectiveGroups, groupTitle } from '@/engine/selectors'
import { applyOverride } from '@/engine/overrides'
import { blankFactor, copyFactor, newGroupId, withOptionTables, withoutOption } from '@/lib/newFactor'
import { YayinPanel, usePendingChanges, setChangeNote } from '@/pages/ayarlar/YayinPanel'
import { kusurListesi } from '@/lib/kusurMetinleri'
import { NormatifEditor } from '@/pages/ayarlar/NormatifEditor'
import { useAuthStore } from '@/store/authStore'
import { KullanicilarPanel } from './ayarlar/KullanicilarPanel'
import { YedeklemePanel } from './ayarlar/YedeklemePanel'
import { sonYedekOku, yedekHatirlat } from '@/lib/yedek'
import { WhatsappIletisim } from '@/ui/WhatsappIletisim'
import { ILETISIM_VARSAYILAN, iletisimBirlestir, whatsappBaglanti } from '@/lib/iletisim'
import { sorguAcik } from '@/lib/sorguOrtak'
import inputFields from '@content/core/input-fields.json'

const INPUT_LABELS: Record<string, string> = Object.fromEntries((inputFields.grs1 as { path: string; label: string }[]).map((f) => [f.path, f.label]))

const SECTIONS = [
  { id: 'yayin', label: 'Yayın' }, { id: 'genel', label: 'Genel' }, { id: 'bilgi-bankasi', label: 'Bilgi Bankası' }, { id: 'listeler', label: 'Listeler' }, { id: 'kurallar', label: 'Kural Profilleri' }, { id: 'katsayilar', label: 'Katsayılar ve Sabitler' },
  { id: 'referans', label: 'Referans Veriler' }, { id: 'delil', label: 'Delil Kodları' }, { id: 'hukuki', label: 'Hukuki Metinler' }, { id: 'meta', label: 'Rapor Meta ve Kimlik' },
  { id: 'numaralandirma', label: 'Numaralandırma' }, { id: 'moduller', label: 'Modüller' }, { id: 'kullanicilar', label: 'Kullanıcılar' }, { id: 'yedekleme', label: 'Yedekleme' }, { id: 'surum', label: 'Sürüm Geçmişi' }, { id: 'tutarsizlik', label: 'Tutarsızlık Raporu' },
] as const
type SectionId = (typeof SECTIONS)[number]['id']

export function AyarlarPage() {
  const { section } = useParams()
  const navigate = useNavigate()
  const { settings, update, reset, adminToken, setAdminToken, importSettings } = useSettingsStore()
  const sync = useSettingsStore((s) => s.sync)
  const pending = usePendingChanges()
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const tab = (SECTIONS.find((s) => s.id === section)?.id ?? 'bilgi-bankasi') as SectionId
  // Yönetici rolüyle oturum açılmışsa parola ekranı atlanır; adminToken oturum token'ından beslenir.
  const authUser = useAuthStore((s) => s.user)
  const isAdminUser = authUser?.role === 'admin'
  useEffect(() => { if (isAdminUser && !adminToken && authUser) setAdminToken(authUser.token) }, [isAdminUser, adminToken, authUser, setAdminToken])
  const unlocked = !!adminToken || isAdminUser
  const token = adminToken ?? authUser?.token ?? ''

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md">
        <PageHeader title="Ayarlar — Yönetici" subtitle="Bilgi bankası, listeler, kurallar, katsayılar ve referans veriler yalnızca yönetici tarafından değiştirilir. Bilirkişi bu alana erişmez." />
        <div className="kart p-6">
          <Field label="Yönetici parolası" hint="Demo: Netlify ortam değişkeni ADMIN_PASSCODE ile doğrulanır; çevrimdışı demo için 'seres' parolası yerel modda kabul edilir."><TextInput type="password" value={pass} onChange={setPass} onKeyDown={(e) => { if (e.key === 'Enter') void adminLogin(pass).then((t) => t ? setAdminToken(t) : setMsg('Parola hatalı.')) }} /></Field>
          <button className="btn-primary mt-3" onClick={() => void adminLogin(pass).then((t) => t ? setAdminToken(t) : setMsg('Parola hatalı.'))}>Giriş</button>
          {msg && <p className="mt-2 text-sm text-red-700">{msg}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Ayarlar — Yönetici Paneli" subtitle={`İçerik v${CONTENT_VERSION} · ayar v${settings.version} #${settings.lastHash}. Katmanlar: paket varsayılanı → merkezi yayın (tüm kullanıcılar) → bu tarayıcıdaki taslak.`}
        actions={<>
          {pending.length
            ? <button className="btn-primary" onClick={() => navigate('/ayarlar/yayin')}>Yayınla ({pending.length})</button>
            : <Badge tone="yesil" title={sync.publishedAt ? new Date(sync.publishedAt).toLocaleString('tr-TR') : undefined}>{sync.publishedHash ? 'Yayındakiyle aynı' : 'Taslak yok'}</Badge>}
          <button className="btn-ghost" onClick={() => download(`seres-ayarlar-v${settings.version}.json`, new Blob([JSON.stringify(settings, null, 1)], { type: 'application/json' }))}>Dışa aktar</button>
          <label className="btn-ghost cursor-pointer" title="Yedekten geri yükler; yayınlanana kadar taslak olarak kalır">İçe aktar<input type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then((t) => { try { importSettings(JSON.parse(t)); setMsg('Ayarlar içe aktarıldı (taslak). Herkese uygulamak için Yayın sekmesinden yayınlayın.') } catch { setMsg('Geçersiz dosya.') } }) }} /></label>
          <button className="btn-ghost text-xs" onClick={() => setAdminToken(null)}>Çıkış</button>
        </>} />
      {sync.centralAhead && <div className="mb-3 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm">Merkezde daha yeni bir yayın var (v{sync.centralAhead.version}{sync.centralAhead.publishedBy ? `, ${sync.centralAhead.publishedBy}` : ''}). <button className="underline" onClick={() => navigate('/ayarlar/yayin')}>Yayın sekmesinde</button> taslağınızı atıp güncel sürümü alabilir ya da üzerine yazabilirsiniz.</div>}
      {msg && <div className="mb-3 rounded-lg bg-camgobegi-100 px-3 py-2 text-sm text-lacivert">{msg}</div>}
      {tab !== 'yedekleme' && yedekHatirlat(sonYedekOku()) && <div className="mb-3 rounded-lg border border-altin/60 bg-altin-100 px-3 py-2 text-sm" data-testid="yedek-hatirlatma-ust">Son 7 günde bu tarayıcıdan veri yedeği alınmadı. <button className="underline" onClick={() => navigate('/ayarlar/yedekleme')}>Yedekleme sekmesinden</button> yedek alın.</div>}
      <Tabs tabs={SECTIONS.map((s) => ({ id: s.id, label: s.label }))} value={tab} onChange={(t) => navigate(`/ayarlar/${t}`)} />
      <div className="mt-4">
        {tab === 'yayin' && <YayinPanel token={token} username={authUser?.username ?? 'admin'} />}
        {tab === 'genel' && <Genel settings={settings} update={update} />}
        {tab === 'bilgi-bankasi' && <BilgiBankasi settings={settings} update={update} />}
        {tab === 'listeler' && <ListelerPanel settings={settings} update={update} />}
        {tab === 'kurallar' && <Kurallar settings={settings} update={update} />}
        {tab === 'katsayilar' && <Katsayilar settings={settings} update={update} />}
        {tab === 'referans' && <Referans />}
        {tab === 'delil' && <Delil settings={settings} update={update} />}
        {tab === 'hukuki' && <Hukuki settings={settings} update={update} />}
        {tab === 'meta' && <Meta settings={settings} update={update} />}
        {tab === 'numaralandirma' && <Numaralandirma settings={settings} update={update} />}
        {tab === 'moduller' && <Moduller settings={settings} update={update} />}
        {tab === 'kullanicilar' && <KullanicilarPanel token={token} />}
        {tab === 'yedekleme' && <YedeklemePanel token={token} />}
        {tab === 'surum' && <Surum settings={settings} reset={reset} />}
        {tab === 'tutarsizlik' && <Tutarsizlik settings={settings} update={update} />}
      </div>
    </div>
  )
}

type P = { settings: Settings; update: (p: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void }

/** Giriş ekranındaki WhatsApp iletişimi: telefon + hazır mesajlar. Yayınlanınca oturumsuz giriş ekranı da merkezden okur. */
function IletisimKarti({ settings, update }: P) {
  const i = settings.iletisim
  const set = (p: Partial<typeof i>) => update({ iletisim: { ...i, ...p } })
  const gorunen = iletisimBirlestir(i)
  return (
    <div className="kart space-y-3 p-4 lg:col-span-2">
      <h3 className="font-semibold text-lacivert">İletişim (giriş ekranı · WhatsApp)</h3>
      <div className="grid gap-4 lg:grid-cols-[1fr_minmax(0,320px)]">
        <div className="space-y-3">
          <Field label="WhatsApp telefonu" hint={<>Bağlantı: <code className="break-all">{whatsappBaglanti(gorunen.telefon)}</code> · 0 ile başlayan yurt içi numara 90'lı biçime çevrilir.</>}><TextInput value={i.telefon} onChange={(v) => set({ telefon: v })} placeholder={ILETISIM_VARSAYILAN.telefon} inputMode="tel" /></Field>
          <Field label="Hazır mesaj — yeni hesap / fiyat bilgisi"><TextArea value={i.mesaj} onChange={(v) => set({ mesaj: v })} placeholder={ILETISIM_VARSAYILAN.mesaj} /></Field>
          <Field label="Hazır mesaj — pasif / süresi dolmuş / PDF hakkı bitmiş hesap"><TextArea value={i.yenidenMesaj} onChange={(v) => set({ yenidenMesaj: v })} placeholder={ILETISIM_VARSAYILAN.yenidenMesaj} /></Field>
          <div className="flex flex-wrap items-center gap-2"><button className="btn-ghost text-xs" onClick={() => update({ iletisim: ILETISIM_VARSAYILAN })}>Varsayılana döndür</button><span className="text-[11px] text-gri">Boş bırakılan alan varsayılanı kullanır. Değişiklik <b>Yayın</b> sekmesinden yayınlanınca giriş ekranında (oturum açmadan) görünür.</span></div>
        </div>
        <div className="rounded-lg border border-krem-200 bg-krem/40 p-4"><div className="etiket mb-2">Önizleme</div><WhatsappIletisim ayar={gorunen} /></div>
      </div>
    </div>
  )
}

/** Vatandaş sorgu sayfası: yayımlanana kadar kapalı; aydınlatma metni olmadan açılmaz (sunucu da denetler) */
function SorguKarti({ settings, update }: P) {
  const a = settings.vatandasSorgu, set = (p: Partial<typeof a>) => update({ vatandasSorgu: { ...a, ...p } })
  return (
    <div className="kart space-y-3 p-4 lg:col-span-2" data-testid="sorgu-ayari">
      <h3 className="font-semibold text-lacivert">Vatandaş sorgu sayfası</h3>
      <p className="text-xs text-gri">Açılınca bilirkişi, Fotoğraflar ve Ekler sayfasından taraflara sorgu kodu verebilir. Kapatılınca verilmiş kodlar da çalışmaz. Açmadan önce aydınlatma metnini KVKK yönünden bir hukukçuya gösterin.</p>
      <Field label="Aydınlatma metni (KVKK)" hint="Sorgu sayfasında herkese gösterilir. Boşsa sayfa açılmaz."><TextArea value={a.aydinlatma} onChange={(v) => set({ aydinlatma: v })} rows={6} /></Field>
      <Toggle checked={a.acik} onChange={(v) => set({ acik: v })} label="Sorgu sayfası açık" />
      {a.acik && <p className={`text-xs ${sorguAcik(a) ? 'text-gri' : 'text-red-700'}`}>{sorguAcik(a) ? <>Değişiklik <b>Yayın</b> sekmesinden yayınlayınca geçerli olur.</> : 'Aydınlatma metni boş olduğu için sayfa kapalı kalır.'}</p>}
    </div>
  )
}

/* ───────────── Genel: motor, kapsam, rapor ve görünüm anahtarları ───────────── */

function Genel({ settings, update }: P) {
  const profiles = effectiveProfileList(settings)
  const e = settings.engine
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="kart space-y-3 p-4">
        <h3 className="font-semibold text-lacivert">Motor</h3>
        <div><div className="etiket mb-1">Metin birleştirme</div><Segmented options={['excel', 'okunur'] as const} value={e.renderMode} onChange={(v) => v && update({ engine: { ...e, renderMode: v } })} labels={{ excel: 'Kaynak metin gibi (boşluksuz)', okunur: 'Okunur mod' }} /><p className="mt-1 text-[11px] text-gri">Kartlardaki "Kazada Durumu" cümlesi parçalardan kurulur. Okunur mod parçaların arasına boşluk koyar ve raporda düzgün cümle verir; diğer seçenek parçaları olduğu gibi yan yana ekler.</p></div>
        <Field label="Durum profili ön ayarı" hint="Boş bırakılırsa her kart kendi bölümünün kural profilini kullanır (önerilen). Bir profil seçilirse durumu aynı seçime (nedensellik derecesi ya da İnceleme Durumu) bakan bütün kartlar o profille hesaplanır; diğerleri kendi profilinde kalır.">
          <Select options={profiles.map((p) => ({ value: p.id, label: p.id === 'birlesik' ? 'birlesik — birleştirilmiş kural (onay bekler)' : p.id }))} value={e.statusProfileOverride ?? ''} onChange={(v) => update({ engine: { ...e, statusProfileOverride: v || null } })} placeholder="— her kart kendi bölümünün profili (önerilen) —" />
        </Field>
        <Toggle checked={e.vlookupExactAlways} onChange={(v) => update({ engine: { ...e, vlookupExactAlways: v } })} label="Seçenek tablolarında daima tam eşleşme (VLOOKUP exact)" />
      </div>
      <div className="kart space-y-3 p-4">
        <h3 className="font-semibold text-lacivert">Sonuç özeti ve varlıklar</h3>
        <div><div className="etiket mb-1">Sonuç özeti kapsamı</div><Segmented options={['excel', 'all'] as const} value={settings.summaryScope} onChange={(v) => v && update({ summaryScope: v })} labels={{ excel: 'Yalnız 2. Yol ve Çevre', all: 'Tüm gruplar' }} /><p className="mt-1 text-[11px] text-gri">Üst çubuktaki ETKEN / İNCELENMELİ sayaçlarının ve Sonuç Özeti sayfasının hangi bölümlerin kartlarından toplandığını belirler.</p></div>
        <Field label="Varlık üst sınırı (araç / sürücü / yaya / yolcu)"><TextInput type="number" min={1} max={20} value={settings.entityLimit} onChange={(v) => update({ entityLimit: Math.max(1, Number(v) || 6) })} className="!w-24" /></Field>
      </div>
      <div className="kart space-y-3 p-4">
        <h3 className="font-semibold text-lacivert">Rapor</h3>
        <div><div className="etiket mb-1">"Aranmadı" kartları raporda</div><Segmented options={['tam', 'kisa', 'gizle'] as const} value={settings.reportAranmadi} onChange={(v) => v && update({ reportAranmadi: v })} labels={{ tam: 'Tam göster', kisa: 'Kısa satır', gizle: 'Gizle' }} /></div>
        <Toggle checked={settings.reportShowDrafts} onChange={(v) => update({ reportShowDrafts: v })} label="Taslak kartları raporda göster" />
      </div>
      <div className="kart space-y-3 p-4">
        <h3 className="font-semibold text-lacivert">Görünüm</h3>
        <Toggle checked={settings.showDrafts} onChange={(v) => update({ showDrafts: v })} label="Taslak etken gruplarını ve kartlarını (İzler, Ölü-yaralıya ait izler, Kaza nedeni, Dorse; taslak araç / yolcu / yaya kartları) göster" />
        <p className="text-[11px] text-gri">"Yol Elemanları" ve eski "Yol ve Çevre" tek bölümdür (2. Yol ve Çevre Elemanları): eski kartların metinleri ST-02 kartlarında "tamamlayıcı açıklama" olarak görünür.</p>
        <p className="text-[11px] text-gri">Numaralandırma şeması ayrı sekmede; düzeltme anahtarları Katsayılar ve Tutarsızlık Raporu sekmelerinde.</p>
      </div>
      <IletisimKarti settings={settings} update={update} />
      <SorguKarti settings={settings} update={update} />
      <AdresAyarEditor settings={settings} update={update} />
    </div>
  )
}

/* ───────────── Bilgi Bankası: rehber, etken editörü, etki alanı, değişiklik günlüğü ───────────── */

const REHBER: { alan: string; ne: string; etki: string; yer: string[] }[] = [
  { alan: 'Başlık / Alt başlık', ne: 'Etkenin adı ("2.1. GÜN DURUMU") ve değer etiketi ("Gün/Gece Durumu:").', etki: 'Kart başlığı ve değer etiketi; rapor kart başlığı; sonuç özeti satırı; menüdeki etken çipi.', yer: ['Kart', 'Rapor', 'Sonuç özeti', 'Menü'] },
  { alan: 'Görünen numara', ne: 'Numaralandırma şeması "Özel" iken kullanılan kod.', etki: 'Kart başlığı önündeki kod, rapor ve DOCX başlıkları.', yer: ['Kart', 'Rapor'] },
  { alan: 'Aranan', ne: 'Etkende neyin arandığını anlatan kısa cümle.', etki: 'Kart üst satırı (başlığın altı) ve rapor kart bloğu.', yer: ['Kart', 'Rapor'] },
  { alan: 'Değer kaynağı', ne: 'Değer Veri Girişi alanından mı (input) kart üstündeki seçimden mi (cardSelect) gelir; cardSelect için seçenek listesi.', etki: 'Kart değer alanı (bağlantı ya da seçim kutusu), Kazada Durumu cümlesindeki değer, seçeneğe özel metinlerin anahtarı; Bağ haritasında girdi → kart oku.', yer: ['Kart', 'Rapor', 'Bağ haritası'] },
  { alan: 'Seçenekler', ne: 'Seçilebilir değerler ve her seçeneğe özel Açıklama / Nedensellik metni (VLOOKUP tablosu).', etki: 'Kart seçim kutusu; seçeneğe göre Açıklama ve Nedensellik gövdesi.', yer: ['Kart', 'Rapor'] },
  { alan: 'Açıklama / Nedensellik / Sorun açıklama', ne: 'Etken düzeyi sabit metinler (seçeneğe özel değilse).', etki: 'Kart gövdesi ("Açıklama ve Nedensellik", "Sorun açıklama") ve rapor kart bloğu.', yer: ['Kart', 'Rapor'] },
  { alan: 'Sonuç / Sorumlular / Tespit yöntemi metni', ne: 'Kütüphanedeki ek metin alanları (fields.sonuc, sorumlular, tespitYontemi).', etki: 'Raporda kartın ek satırları; kartta ek bloklar.', yer: ['Kart', 'Rapor'] },
  { alan: 'Önlem metni / Uygunluk metni', ne: 'Kazada Durumu cümlesinin parçaları.', etki: 'İnceleme Durumu Aranmadı/Var → uygunluk metni; aksi → değer + önlem metni ("Şafak Vakti" + "Yönetmeliğe uygun…").', yer: ['Kart', 'Rapor'] },
  { alan: 'Ek dosya kodu / metni / gizleme kuralı', ne: 'Kart üst şeridindeki "📎 Ek dosya hazırla" rozetinin metni ve hangi durumlarda gizleneceği; koşulun baktığı alan (kartın durumu / İnceleme Durumu / Sorumlu / Değer).', etki: 'Kart üst şerit rozeti ve Ekler alanına bağlantı.', yer: ['Kart'] },
  { alan: 'Durum profili', ne: 'Kartta durumu belirleyen seçimin (st02: nedensellik derecesi; diğer profiller: İnceleme Durumu) ETKEN / ETKEN DEĞİL / İNCELENMELİ karşılığı (Kural Profilleri sekmesi).', etki: 'Kart durum çipi, rapor durumu; ETKEN ve İNCELENMELİ sayaçlarını belirler.', yer: ['Kart', 'Rapor', 'Sonuç özeti'] },
  { alan: 'Varlık türü', ne: 'Kartın hangi varlık (araç, sürücü, yolcu, yaya) için tekrarlandığı.', etki: 'Her varlık için ayrı kart ve rapor sayfası; menü sekmeleri (1. Araç, 2. Araç…).', yer: ['Kart', 'Rapor', 'Menü'] },
  { alan: 'Grup / Sıra', ne: 'Etkenin bölümü (2. Yol ve Çevre Elemanları, 4. Araç…) ve grup içindeki sırası.', etki: 'Grup sayfasındaki kart sırası, rapor bölümü ve sırası.', yer: ['Kart', 'Rapor', 'Menü'] },
  { alan: 'Raporda göster', ne: 'Kart rapor ve DOCX çıktısına girer mi.', etki: 'Rapor Önizleme ve DOCX; kapalıysa kart yalnız analiz ekranında kalır.', yer: ['Rapor', 'DOCX'] },
  { alan: 'Taslak', ne: 'Raporun ana bölümlerinde yer almayan, henüz hazırlık aşamasındaki etken başlığı.', etki: 'Yalnız "Taslakları göster" açıkken menü ve analizde; "Taslak kartları raporda göster" açıkken raporda.', yer: ['Menü', 'Kart', 'Rapor'] },
]

const FIELD_LABELS: Record<'aciklama' | 'nedensellik' | 'sorun' | 'sonuc' | 'sorumlular' | 'tespitYontemi', string> = { aciklama: 'Açıklama', nedensellik: 'Nedensellik', sorun: 'Sorun açıklama', sonuc: 'Sonuç', sorumlular: 'Sorumlular', tespitYontemi: 'Tespit yöntemi (genel metin)' }

function short(v: unknown, n = 70): string {
  if (v === undefined) return '—'
  const s = typeof v === 'string' ? v : JSON.stringify(v)
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}

interface LogRow { kaynak: string; alan: string; eski: string; yeni: string; undo: () => void }

/** Tüm geçersiz kılma katmanlarını satır satır listeler. */
function buildChangeLog(settings: Settings, update: P['update']): LogRow[] {
  const rows: LogRow[] = []
  const lt = LEGAL_TEXTS as { blocks: { paragraphs: string[] }[] }
  const meta = REPORT_META as unknown as Record<string, string>
  for (const [id, ov] of Object.entries(settings.contentOverrides)) {
    const base = (FACTOR_BY_ID.get(id) ?? settings.customFactors.find((f) => f.id === id)) as unknown as Record<string, unknown> | undefined
    for (const key of Object.keys(ov)) {
      rows.push({ kaynak: 'Etken', alan: `${id} › ${key}`, eski: short(base?.[key]), yeni: short((ov as Record<string, unknown>)[key]), undo: () => update((s) => { const o = { ...s.contentOverrides }; const f = { ...o[id] } as Record<string, unknown>; delete f[key]; if (Object.keys(f).length) o[id] = f as Partial<FactorDef>; else delete o[id]; return { contentOverrides: o } }) })
    }
  }
  for (const f of settings.customFactors) rows.push({ kaynak: 'Yeni etken', alan: `${groupTitle(settings, f.group)} › ${f.title}`, eski: '—', yeni: 'eklendi', undo: () => update((s) => { const o = { ...s.contentOverrides }; delete o[f.id]; return { customFactors: s.customFactors.filter((x) => x.id !== f.id), contentOverrides: o } }) })
  for (const id of settings.removedFactors) rows.push({ kaynak: 'Kaldırılan etken', alan: FACTOR_BY_ID.get(id)?.title ?? id, eski: 'bilgi bankasında', yeni: 'kaldırıldı', undo: () => update((s) => ({ removedFactors: s.removedFactors.filter((x) => x !== id) })) })
  for (const g of settings.customGroups) rows.push({ kaynak: 'Yeni bölüm', alan: g.title, eski: '—', yeni: 'eklendi', undo: () => update((s) => ({ customGroups: s.customGroups.filter((x) => x.id !== g.id) })) })
  for (const [id, items] of Object.entries(settings.listOverrides)) {
    const kusur = kusurListesi(id)
    rows.push({ kaynak: kusur ? 'Bölüm metni' : 'Liste', alan: kusur ? `${kusur.bolum} › ${kusur.ad}` : listeAdi(id, LISTS[id]?.items ?? []), eski: short((kusur?.varsayilan ?? LISTS[id]?.items.map(String))?.join(' | ')), yeni: short(items.join(' | ')), undo: () => update((s) => { const o = { ...s.listOverrides }; delete o[id]; return { listOverrides: o } }) })
  }
  for (const [key, text] of Object.entries(settings.textOverrides)) {
    const m = /^legal\.(\d+)\.(\d+)$/.exec(key), h = /^aciklama\.(ceza|hukuk|savcilik|icra|uzman)\.(kisa|ayrintili)$/.exec(key)
    const def = m ? lt.blocks[Number(m[1]) === 0 ? 1 : 0]?.paragraphs[Number(m[2])] : h ? hazirHam(h[1] as MetinTuru, h[2] as 'kisa' | 'ayrintili') : TAKDIR_TURLERI.map((t) => [takdirAnahtari(t.id), TAKDIR[t.id]]).find(([a]) => a === key)?.[1]
    const blok = ISTATISTIK_BLOKLARI.find((b) => b.id === baslikKimligi(key))
    rows.push({ kaynak: blok ? 'İstatistik blok başlığı' : 'Hukuki metin', alan: blok ? blok.title : key, eski: short(blok ? blok.title : def), yeni: short(text), undo: () => update((s) => { const o = { ...s.textOverrides }; delete o[key]; return { textOverrides: o } }) })
  }
  for (const [key, text] of Object.entries(settings.reportMetaOverrides)) {
    rows.push({ kaynak: 'Rapor meta', alan: key, eski: short(meta[key]), yeni: short(text), undo: () => update((s) => { const o = { ...s.reportMetaOverrides }; delete o[key]; return { reportMetaOverrides: o } }) })
  }
  const pkg = new Map(packageEvidenceCodes().map((c) => [c.kod, c]))
  const ev = settings.evidenceOverrides
  for (const a of ev.added) rows.push({ kaynak: 'Delil kodu', alan: `${a.kod} (yeni)`, eski: '—', yeni: short(`${a.kod} — ${a.ad}`), undo: () => update((s) => ({ evidenceOverrides: { ...s.evidenceOverrides, added: s.evidenceOverrides.added.filter((x) => x.kod !== a.kod) } })) })
  for (const [kod, e] of Object.entries(ev.edited)) {
    const p = pkg.get(kod)
    for (const k of Object.keys(e) as ('ad' | 'not' | 'grup' | 'kartlar')[]) rows.push({ kaynak: 'Delil kodu', alan: `${kod} › ${k}`, eski: short(p?.[k]), yeni: short(e[k]), undo: () => update((s) => { const ed = { ...s.evidenceOverrides.edited }; const f = { ...ed[kod] }; delete f[k]; if (Object.keys(f).length) ed[kod] = f; else delete ed[kod]; return { evidenceOverrides: { ...s.evidenceOverrides, edited: ed } } }) })
  }
  for (const kod of ev.removed) rows.push({ kaynak: 'Delil kodu', alan: `${kod}`, eski: 'görünür', yeni: 'gizli', undo: () => update((s) => ({ evidenceOverrides: { ...s.evidenceOverrides, removed: s.evidenceOverrides.removed.filter((x) => x !== kod) } })) })
  for (const [pid, o] of Object.entries(settings.profileOverrides)) {
    const base = STATUS_PROFILE_BY_ID.get(pid)
    if (!base) { rows.push({ kaynak: 'Kural profili', alan: `${pid} (yeni profil)`, eski: '—', yeni: `kopya: ${o.copiedFrom ?? '?'} · ${Object.keys(o.mapping ?? {}).length} anahtar`, undo: () => update((s) => { const p = { ...s.profileOverrides }; delete p[pid]; return { profileOverrides: p } }) }); continue }
    for (const [k, v] of Object.entries(o.mapping ?? {})) rows.push({ kaynak: 'Kural profili', alan: `${pid} › ${k || '(boş)'}`, eski: base.mapping[k] ?? '⚠ tanımsız', yeni: v === 'FALSE' ? '⚠ tanımsız' : v || '""', undo: () => update((s) => { const p = { ...s.profileOverrides }; const m = { ...(p[pid]?.mapping ?? {}) }; delete m[k]; const next = { ...p[pid], mapping: m }; if (!Object.keys(m).length) delete (next as { mapping?: unknown }).mapping; if (!Object.keys(next).length) delete p[pid]; else p[pid] = next; return { profileOverrides: p } }) })
    if (o.else !== undefined) rows.push({ kaynak: 'Kural profili', alan: `${pid} › aksi`, eski: base.else === 'FALSE' ? '⚠ tanımsız' : base.else || '""', yeni: o.else === 'FALSE' ? '⚠ tanımsız' : o.else || '""', undo: () => update((s) => { const p = { ...s.profileOverrides }; const next = { ...p[pid] }; delete next.else; if (!Object.keys(next).length) delete p[pid]; else p[pid] = next; return { profileOverrides: p } }) })
  }
  return rows
}

function BilgiBankasi({ settings, update }: P) {
  const [sp] = useSearchParams()
  // Normatif Kurallar'daki ✎ işaretinden gelindiyse (?normatif=liste) doğrudan kural listesi açılır
  const [sub, setSub] = useState<'editor' | 'bolumler' | 'normatif' | 'gunluk'>(sp.get('normatif') ? 'normatif' : 'editor')
  const [rehber, setRehber] = useState(false)
  const log = useMemo(() => buildChangeLog(settings, update), [settings, update])
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2" data-rehber="bilgi-bankasi-alt">
        <Segmented options={['editor', 'bolumler', 'normatif', 'gunluk'] as const} value={sub} onChange={(v) => v && setSub(v)} labels={{ editor: 'Etken editörü', bolumler: `Bölümler (${effectiveGroups(settings).length})`, normatif: 'Normatif kurallar', gunluk: `Değişiklik günlüğü (${log.length})` }} />
        <button className="btn-outline !py-1 text-xs" onClick={() => setRehber((v) => !v)}>{rehber ? 'Rehberi kapat' : 'Rehber: alanlar ve etkileri'}</button>
      </div>
      {rehber && (
        <div className="kart overflow-hidden">
          <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem text-left uppercase tracking-wider text-gri"><tr><th className="px-3 py-2">Alan</th><th className="px-3 py-2">Ne</th><th className="px-3 py-2">Neyi etkiler</th><th className="px-3 py-2">Nerede görünür</th></tr></thead><tbody>
            {REHBER.map((r) => <tr key={r.alan} className="border-t border-krem-200 align-top"><td className="px-3 py-2 font-medium text-lacivert">{r.alan}</td><td className="px-3 py-2 text-gri">{r.ne}</td><td className="px-3 py-2">{r.etki}</td><td className="px-3 py-2"><div className="flex flex-wrap gap-1">{r.yer.map((y) => <Badge key={y} tone={y === 'Kart' ? 'cam' : y === 'Rapor' || y === 'DOCX' ? 'lacivert' : y === 'Sonuç özeti' ? 'altin' : 'gri'}>{y}</Badge>)}</div></td></tr>)}
          </tbody></table></div>
        </div>
      )}
      {sub === 'editor' ? <EtkenEditoru settings={settings} update={update} /> : sub === 'bolumler' ? <Bolumler settings={settings} update={update} /> : sub === 'normatif' ? <NormatifEditor settings={settings} update={update} /> : <DegisiklikGunlugu rows={log} />}
    </div>
  )
}

function DegisiklikGunlugu({ rows }: { rows: LogRow[] }) {
  if (!rows.length) return <div className="kart p-6 text-sm text-gri">Yerel katmanda değişiklik yok; tüm alanlar paket varsayılanında.</div>
  return (
    <div className="kart overflow-hidden">
      <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem text-left uppercase tracking-wider text-gri"><tr><th className="px-3 py-2">Kaynak</th><th className="px-3 py-2">Alan</th><th className="px-3 py-2">Varsayılan</th><th className="px-3 py-2">Yeni değer</th><th className="px-3 py-2"></th></tr></thead><tbody>
        {rows.map((r, i) => <tr key={i} className="border-t border-krem-200 align-top"><td className="px-3 py-1.5"><Badge tone="gri">{r.kaynak}</Badge></td><td className="px-3 py-1.5 font-mono">{r.alan}</td><td className="px-3 py-1.5 text-gri">{r.eski}</td><td className="px-3 py-1.5 text-lacivert">{r.yeni}</td><td className="px-3 py-1.5 text-right"><button className="btn-ghost !py-0.5 text-xs" onClick={r.undo}>Geri al</button></td></tr>)}
      </tbody></table></div>
    </div>
  )
}

/* ───────────── ST-02 kartı editörü: Tanım bloğundaki metin ve listeler (yerel katmana, contentOverrides[id].st02) ───────────── */
type St02 = NonNullable<FactorDef['st02']>
function St02Editor({ eff, setOv }: { eff: FactorDef; setOv: (p: Partial<FactorDef>) => void }) {
  const st = eff.st02 as St02
  const set = (patch: Partial<St02>) => setOv({ st02: { ...st, ...patch } })
  const setItem = <K extends 'dereceler' | 'siniflar' | 'somutTespitler' | 'incelemeDurumlari' | 'tedbirler' | 'delilKodlama'>(key: K, i: number, patch: Partial<St02[K][number]>) => {
    const arr = [...(st[key] as unknown[])] as St02[K]
    arr[i] = { ...(arr[i] as object), ...patch } as St02[K][number]
    set({ [key]: arr } as Partial<St02>)
  }
  const addItem = <K extends 'dereceler' | 'siniflar' | 'somutTespitler' | 'incelemeDurumlari' | 'tedbirler' | 'delilKodlama'>(key: K, blank: St02[K][number]) => set({ [key]: [...(st[key] as unknown[]), { ...(blank as object), row: 0 }] } as Partial<St02>)
  const delItem = (key: 'dereceler' | 'siniflar' | 'somutTespitler' | 'incelemeDurumlari' | 'tedbirler' | 'delilKodlama', i: number) => set({ [key]: (st[key] as unknown[]).filter((_, j) => j !== i) } as Partial<St02>)
  const inp = 'input !px-1.5 !py-0.5 !text-xs'
  // Not: bileşen değil düz fonksiyon olarak çağrılır ({liste(…)}). <Liste/> biçimi her tuş vuruşunda yeni bir bileşen türü
  // üretip tabloyu yeniden kurar ve yazılan kutudan odak kaçar.
  const liste = ({ title, keyName, cols, blank, hint }: { title: string; keyName: 'somutTespitler' | 'incelemeDurumlari' | 'tedbirler'; cols: [string, string]; blank: { kod: string; metin: string }; hint?: string }) => (
    <div>
      <div className="etiket mb-1">{title} <span className="font-normal normal-case tracking-normal text-gri">({st[keyName].length}){hint ? ` · ${hint}` : ''}</span></div>
      <div className="scroll-thin max-h-56 overflow-y-auto rounded border border-krem-200">
        <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem"><tr><th className="w-32 px-2 py-1 text-left">{cols[0]}</th><th className="px-2 py-1 text-left">{cols[1]}</th><th className="w-8" /></tr></thead><tbody>
          {st[keyName].map((x, i) => <tr key={i} className="border-t border-krem-200 align-top"><td className="p-1"><input className={inp} value={x.kod} onChange={(e) => setItem(keyName, i, { kod: e.target.value } as never)} /></td><td className="p-1"><input className={inp} value={x.metin} onChange={(e) => setItem(keyName, i, { metin: e.target.value } as never)} /></td><td className="p-1"><button className="text-gri hover:text-red-600" title="Sil" onClick={() => delItem(keyName, i)}>✕</button></td></tr>)}
        </tbody></table></div>
      </div>
      <button className="btn-ghost mt-1 !py-0.5 text-xs" onClick={() => addItem(keyName, blank as never)}>+ Satır</button>
    </div>
  )
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-camgobegi/40 bg-camgobegi-100/60 p-3 text-xs">
        <b>Kart içeriği</b> (tanım, nedensellik, sınıflar, dereceler, tespit ve tedbir listeleri). Buradaki değişiklikler önce taslaktır; <b>Yayın</b> sekmesinden yayınlanınca herkes için geçerli olur. Durum kuralı Kural Profilleri › <code>st02</code>.
      </div>
      <Field label="1. Tanım"><TextArea value={st.tanim} onChange={(v) => set({ tanim: v })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="2. Kaç nedenselliği var (özet)"><TextArea value={st.nedensellikAdedi.metin} onChange={(v) => set({ nedensellikAdedi: { ...st.nedensellikAdedi, metin: v } })} className="!min-h-[56px]" /></Field>
        <Field label="3. Nedensellik tanımı"><TextArea value={st.nedensellikTanimi} onChange={(v) => set({ nedensellikTanimi: v })} className="!min-h-[56px]" /></Field>
        <Field label="Nedensellik bağı"><TextArea value={st.nedensellikBagi} onChange={(v) => set({ nedensellikBagi: v })} className="!min-h-[48px]" /></Field>
        <Field label="Uygulama sütunu başlığı (4. bölüm)"><TextInput value={st.uygulamaBasligi} onChange={(v) => set({ uygulamaBasligi: v })} /></Field>
      </div>
      <div>
        <div className="etiket mb-1">4. Nedensellik derecesi <span className="font-normal normal-case tracking-normal text-gri">({st.dereceler.length}) · derece adları kural profilinin anahtarlarıdır</span></div>
        <div className="scroll-thin max-h-72 overflow-y-auto rounded border border-krem-200">
          <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem"><tr><th className="w-40 px-2 py-1 text-left">Derece</th><th className="px-2 py-1 text-left">Teknik tanım</th><th className="px-2 py-1 text-left">{st.uygulamaBasligi || 'Uygulama'}</th><th className="w-8" /></tr></thead><tbody>
            {st.dereceler.map((d, i) => <tr key={i} className="border-t border-krem-200 align-top"><td className="p-1"><input className={inp} value={d.ad} onChange={(e) => setItem('dereceler', i, { ad: e.target.value })} /></td><td className="p-1"><textarea className={inp + ' min-h-[40px] w-full'} value={d.teknikTanim} onChange={(e) => setItem('dereceler', i, { teknikTanim: e.target.value })} /></td><td className="p-1"><textarea className={inp + ' min-h-[40px] w-full'} value={d.uygulama} onChange={(e) => setItem('dereceler', i, { uygulama: e.target.value })} /></td><td className="p-1"><button className="text-gri hover:text-red-600" title="Sil" onClick={() => delItem('dereceler', i)}>✕</button></td></tr>)}
          </tbody></table></div>
        </div>
        <button className="btn-ghost mt-1 !py-0.5 text-xs" onClick={() => addItem('dereceler', { ad: '', teknikTanim: '', uygulama: '', row: 0 })}>+ Derece</button>
      </div>
      <div>
        <div className="etiket mb-1">5. Durum sınıflandırması <span className="font-normal normal-case tracking-normal text-gri">({st.siniflar.length}) · Veri Girişi seçenekleri ve kart sınıf listesi buradan gelir</span></div>
        <div className="scroll-thin max-h-80 overflow-y-auto rounded border border-krem-200">
          <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem"><tr><th className="w-28 px-2 py-1 text-left">Kod</th><th className="w-48 px-2 py-1 text-left">Ad</th><th className="px-2 py-1 text-left">Açıklama</th><th className="w-28 px-2 py-1 text-left">Grup</th><th className="w-8" /></tr></thead><tbody>
            {st.siniflar.map((x, i) => <tr key={i} className="border-t border-krem-200 align-top"><td className="p-1"><input className={inp} value={x.kod} onChange={(e) => setItem('siniflar', i, { kod: e.target.value })} /></td><td className="p-1"><input className={inp} value={x.ad} onChange={(e) => setItem('siniflar', i, { ad: e.target.value })} /></td><td className="p-1"><textarea className={inp + ' min-h-[40px] w-full'} value={x.aciklama} onChange={(e) => setItem('siniflar', i, { aciklama: e.target.value })} /></td><td className="p-1"><input className={inp} value={x.grup} onChange={(e) => setItem('siniflar', i, { grup: e.target.value })} /></td><td className="p-1"><button className="text-gri hover:text-red-600" title="Sil" onClick={() => delItem('siniflar', i)}>✕</button></td></tr>)}
          </tbody></table></div>
        </div>
        <button className="btn-ghost mt-1 !py-0.5 text-xs" onClick={() => setOv({ st02: { ...st, siniflar: [...st.siniflar, { kod: '', ad: 'Yeni sınıf', aciklama: '', grup: '', row: 0 }] }, options: [...eff.options, { label: 'Yeni sınıf' }] })}>+ Sınıf</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {liste({ title: '6. Somut tespitler', keyName: 'somutTespitler', cols: ['Kod', 'Tespit'], blank: { kod: '', metin: '' } })}
        {liste({ title: '7. İnceleme durumu', keyName: 'incelemeDurumlari', cols: ['Kod', 'Durum'], blank: { kod: '', metin: '' } })}
        {liste({ title: '8. Tedbir alma durumu', keyName: 'tedbirler', cols: ['Kod', 'Tedbir'], blank: { kod: '', metin: '' } })}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Sonuç"><TextArea value={st.sonuc} onChange={(v) => set({ sonuc: v })} className="!min-h-[48px]" /></Field>
        <Field label="Sorumlular"><TextArea value={st.sorumlular} onChange={(v) => set({ sorumlular: v })} className="!min-h-[48px]" /></Field>
        <Field label="Tespit yöntemi"><TextArea value={st.tespitYontemi} onChange={(v) => set({ tespitYontemi: v })} className="!min-h-[48px]" /></Field>
      </div>
      <div>
        <div className="etiket mb-1">9. Delil kodlaması <span className="font-normal normal-case tracking-normal text-gri">({st.delilKodlama.length}) · kartta işaretlenen maddeler</span></div>
        <div className="scroll-thin max-h-56 overflow-y-auto rounded border border-krem-200">
          <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem"><tr><th className="px-2 py-1 text-left">İnceleme alanı</th><th className="w-36 px-2 py-1 text-left">Delil kodu</th><th className="px-2 py-1 text-left">Kaynak</th><th className="w-8" /></tr></thead><tbody>
            {st.delilKodlama.map((x, i) => <tr key={i} className="border-t border-krem-200 align-top"><td className="p-1"><input className={inp} value={x.alan} onChange={(e) => setItem('delilKodlama', i, { alan: e.target.value })} /></td><td className="p-1"><input className={inp} value={x.kod} onChange={(e) => setItem('delilKodlama', i, { kod: e.target.value })} /></td><td className="p-1"><input className={inp} value={x.kaynak} onChange={(e) => setItem('delilKodlama', i, { kaynak: e.target.value })} /></td><td className="p-1"><button className="text-gri hover:text-red-600" title="Sil" onClick={() => delItem('delilKodlama', i)}>✕</button></td></tr>)}
          </tbody></table></div>
        </div>
        <button className="btn-ghost mt-1 !py-0.5 text-xs" onClick={() => addItem('delilKodlama', { alan: '', kod: '', kaynak: '', row: 0 })}>+ Satır</button>
      </div>
    </div>
  )
}

function EtkenEditoru({ settings, update }: P) {
  const [q, setQ] = useState('')
  // Adresten açılan etken (?etken=…): kartlardaki ve Listeler'deki "düzenle" bağlantıları
  const [sp] = useSearchParams()
  const ilk = sp.get('etken')
  const ilkDef = ilk ? ALL_FACTORS.find((f) => f.id === ilk) ?? settings.customFactors.find((f) => f.id === ilk) : undefined
  const [group, setGroup] = useState<string>(ilkDef ? settings.contentOverrides[ilkDef.id]?.group ?? ilkDef.group : 'yol-elemanlari')
  const [sel, setSel] = useState<string | null>(ilkDef?.id ?? null)
  const [yeni, setYeni] = useState(false)
  const groups = effectiveGroups(settings)
  const removed = useMemo(() => new Set(settings.removedFactors), [settings.removedFactors])
  // Eski şablon (kaldırılmış) kartlar listelenmez: hiçbir sayfada ve raporda kullanılmıyorlar
  const pool = useMemo(() => [...ALL_FACTORS.filter((f) => !f.legacy), ...settings.customFactors], [settings.customFactors])
  const isCustom = (id: string) => settings.customFactors.some((f) => f.id === id)
  const factors = useMemo(() => pool.filter((f) => (settings.contentOverrides[f.id]?.group ?? f.group) === group && (!q || (settings.contentOverrides[f.id]?.title ?? f.title).toLocaleLowerCase('tr-TR').includes(q.toLocaleLowerCase('tr-TR')))), [pool, group, q, settings.contentOverrides])
  const def = sel ? pool.find((f) => f.id === sel) : null
  const ov = (sel && settings.contentOverrides[sel]) || {}
  const eff = def ? applyOverride(def, ov) : null
  const profiles = effectiveProfileList(settings)
  const setOv = (patch: Partial<FactorDef>) => sel && update((s) => ({ contentOverrides: { ...s.contentOverrides, [sel]: { ...s.contentOverrides[sel], ...patch } } }))
  const noteKey = sel ? (isCustom(sel) ? `customFactors.${sel}` : `contentOverrides.${sel}`) : ''
  const removeFactor = (id: string) => {
    if (isCustom(id)) {
      if (!confirm('Bu yeni etken silinsin mi? Yayınlandıktan sonra kartı hiçbir dosyada görünmez (dosyalardaki girişler silinmez).')) return
      update((s) => { const o = { ...s.contentOverrides }; delete o[id]; return { customFactors: s.customFactors.filter((f) => f.id !== id), contentOverrides: o } })
      setSel(null)
    } else if (confirm('Bu etken bilgi bankasından kaldırılsın mı? Kart menüde, analizde ve raporda görünmez; istediğiniz zaman "Geri getir" ile döner. Mevcut dosyalardaki girişler korunur.')) {
      update((s) => ({ removedFactors: [...new Set([...s.removedFactors, id])] }))
    }
  }
  const setText = (key: string, text: string) => eff && setOv({ fields: { ...eff.fields, [key]: { ...(eff.fields as Record<string, { kind: string }>)[key], kind: 'text', text } } as FactorDef['fields'] })
  const toggleAll = (on: boolean) => update((s) => ({ contentOverrides: { ...s.contentOverrides, ...Object.fromEntries(ALL_FACTORS.filter((f) => f.draft).map((f) => [f.id, { ...s.contentOverrides[f.id], showInReport: on }])) }, showDrafts: on }))
  const vs = eff ? (eff.valueSource as { kind: string; path?: string; cell?: string; listId?: string }) : null
  const hideWhen = eff?.ekDosya.hideWhen ?? []
  const toggleHide = (d: string) => eff && setOv({ ekDosya: { ...eff.ekDosya, hideWhen: hideWhen.includes(d) ? hideWhen.filter((x) => x !== d) : [...hideWhen, d] } })
  const kazadaOn = eff?.kazadaDurumu.branches?.[0]?.on === 'value' || eff?.kazadaDurumu.branches?.[0]?.on === 'input' ? 'value' : 'incelemeDurumu'
  const optText = (k: 'aciklama' | 'nedensellik', label: string) => { const f = eff?.fields[k] as { kind: string; table?: { key: string; text: string }[] } | undefined; return f?.kind === 'option' ? (f.table?.find((r) => r.key.trim().toLocaleUpperCase('tr-TR') === label.trim().toLocaleUpperCase('tr-TR'))?.text ?? '') : '' }
  const setOpt = (i: number, patch: Partial<FactorDef['options'][number]>) => { if (!eff) return; const op = [...eff.options]; op[i] = { ...op[i], ...patch }; setOv(withOptionTables(eff, eff.options, op)) }
  const hooks = eff ? MODULE_DEFS.filter((m) => m.manifest.hooks?.some((h) => h.targetFactorId === eff.id)) : []
  const profile = eff ? gecerliProfil(eff, new Map(profiles.map((p) => [p.id, p])), settings.engine) : undefined
  const sayilanlar = profile ? Object.entries(profile.mapping).filter(([, v]) => countsForSummary(v)).map(([k, v]) => `${k || '(boş)'} → ${v}`) : []
  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <aside className="kart p-3">
        <TextInput value={q} onChange={setQ} placeholder="Etken ara…" className="mb-2" />
        <Select options={groups.map((g) => ({ value: g.group, label: `${g.title}${g.custom ? ' (yeni bölüm)' : ''}` }))} value={group} onChange={setGroup} placeholder="Grup" className="mb-2" />
        <button className="btn-primary mb-2 w-full !py-1 text-xs" onClick={() => setYeni((v) => !v)}>{yeni ? 'Vazgeç' : '+ Bu bölüme yeni etken'}</button>
        {yeni && <YeniEtken settings={settings} update={update} group={group} kaynak={eff} onDone={(id) => { setYeni(false); if (id) setSel(id) }} />}
        <div className="mb-2 flex gap-2 text-xs"><button className="btn-outline !py-0.5" onClick={() => toggleAll(true)}>Tüm taslakları aç</button><button className="btn-ghost !py-0.5" onClick={() => toggleAll(false)}>Kapat</button></div>
        <ul className="scroll-thin max-h-[60vh] space-y-0.5 overflow-y-auto text-sm">
          {factors.map((f) => <li key={f.id}><button onClick={() => setSel(f.id)} className={`w-full rounded px-2 py-1 text-left ${sel === f.id ? 'bg-camgobegi-100' : 'hover:bg-krem'}`}><span className="font-mono text-[10px] text-camgobegi">{settings.contentOverrides[f.id]?.displayCode ?? f.displayCode}</span> {(settings.contentOverrides[f.id]?.title ?? f.title).replace(/^\s*[\d.]+\s*/, '').slice(0, 40)} {f.draft && <Badge tone="altin">taslak</Badge>} {isCustom(f.id) && <Badge tone="yesil">yeni</Badge>} {removed.has(f.id) && <Badge tone="kirmizi">kaldırıldı</Badge>} {settings.contentOverrides[f.id] && <Badge tone="cam">düzenli</Badge>}</button></li>)}
          {!factors.length && <li className="px-2 py-1 text-xs text-gri">Bu bölümde etken yok.</li>}
        </ul>
      </aside>
      <section className="kart p-4">
        {!eff || !vs ? <p className="text-sm text-gri">Soldan bir etken seçin. Her metin alanı düzenlenebilir; değişiklikler yerel katmana yazılır, "Sürüm kaydet" ile hash alır.</p> : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-semibold text-lacivert">{eff.title}</h3><div className="flex items-center gap-3"><Toggle checked={eff.showInReport} onChange={(v) => setOv({ showInReport: v })} label="Raporda göster" /><Toggle checked={eff.draft} onChange={(v) => setOv({ draft: v })} label="Taslak" />{eff.sourceRef.library.sheet ? <Badge tone="gri">{eff.sourceRef.library.sheet}!{eff.sourceRef.library.cell}</Badge> : <Badge tone="yesil">yönetici etkeni</Badge>}{settings.contentOverrides[eff.id] && <button className="btn-ghost !py-0.5 text-xs" onClick={() => update((s) => { const o = { ...s.contentOverrides }; delete o[eff.id]; return { contentOverrides: o } })}>{isCustom(eff.id) ? 'Düzenlemeleri geri al' : 'Varsayılana dön'}</button>}
              {removed.has(eff.id) ? <button className="btn-outline !py-0.5 text-xs" onClick={() => update((s) => ({ removedFactors: s.removedFactors.filter((x) => x !== eff.id) }))}>Geri getir</button>
                : <button className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => removeFactor(eff.id)}>{isCustom(eff.id) ? 'Etkeni sil' : 'Bilgi bankasından kaldır'}</button>}</div></div>
            {removed.has(eff.id) && <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-800">Bu etken kaldırıldı: menüde, analizde ve raporda görünmez. Yayınlanınca tüm kullanıcılar için geçerli olur.</div>}
            <Field label="Bu etkendeki değişikliğin açıklaması" hint="Yayın sekmesinde ve sürüm geçmişinde bu etkenin satırına not olarak düşer."><TextInput value={settings.changeNotes[noteKey] ?? ''} onChange={(v) => setChangeNote(noteKey, v)} placeholder="ör. Açıklama metni yeni yönetmeliğe göre güncellendi" /></Field>

            {/* Etki alanı */}
            <div className="rounded-lg border border-camgobegi/40 bg-camgobegi-100/60 p-3 text-xs">
              <div className="etiket mb-1">Etki alanı</div>
              <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                <div><dt className="text-gri">Değer kaynağı</dt><dd className="font-medium">{vs.kind === 'input' ? `Veri Girişi › ${INPUT_LABELS[vs.path ?? ''] ?? vs.path}` : vs.kind === 'cardSelect' ? `Kart seçimi${vs.listId ? ` · liste: ${vs.listId}` : ` · ${eff.options.length} seçenek`}` : vs.kind === 'card' ? 'Alt başlık' : vs.kind}</dd></div>
                <div><dt className="text-gri">Varlık türü</dt><dd className="font-medium">{eff.perEntity ? `Her ${eff.perEntity} için ayrı kart` : 'Tek kart (dosya düzeyi)'}</dd></div>
                <div><dt className="text-gri">Öneri üreten modüller</dt><dd className="font-medium">{hooks.length ? hooks.map((m) => `${m.manifest.name}${settings.enabledModules.includes(m.manifest.id) ? '' : ' (kapalı)'}`).join(', ') : '—'}</dd></div>
                <div><dt className="text-gri">Rapor bölümü</dt><dd className="font-medium">{groupTitle(settings, eff.group)} · {eff.showInReport ? 'raporda' : 'raporda gizli'}{eff.draft ? ' · taslak' : ''}</dd></div>
                <div className="sm:col-span-2"><dt className="text-gri">Sonuç özeti</dt><dd className="font-medium">{settings.summaryScope === 'excel' && eff.group !== 'yol-elemanlari' ? 'Sonuç özeti yalnız 2. Yol ve Çevre bölümünü sayıyor — bu kart sayılmaz.' : `Sayılır; profil ${profile?.id ?? '?'}: ${sayilanlar.join(', ') || 'hiçbir durum ETKEN/İNCELENMELİ vermez'}`}</dd></div>
              </dl>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Başlık"><TextInput value={eff.title} onChange={(v) => setOv({ title: v })} /></Field>
              <Field label="Alt başlık"><TextInput value={eff.subTitle} onChange={(v) => setOv({ subTitle: v })} /></Field>
              <Field label="Görünen numara"><TextInput value={eff.displayCode} onChange={(v) => setOv({ displayCode: v })} /></Field>
              <Field label="Durum profili" hint={`Kartın durumunu ${profilGirdisi(profiles.find((p) => p.id === eff.statusProfile)) === 'derece' ? 'nedensellik derecesi' : 'İnceleme Durumu'} belirler. Derecenin belirlemesi için st02, İnceleme Durumu için diğer profillerden birini seçin.`}><Select options={profiles.map((p) => p.id)} value={eff.statusProfile} onChange={(v) => v && setOv({ statusProfile: v })} /></Field>
              <Field label="Grup / bölüm"><Select options={groups.map((g) => ({ value: g.group, label: g.title }))} value={eff.group} onChange={(v) => v && setOv({ group: v })} /></Field>
              <Field label="Sıra (grup içi)" hint={`Paket sırası: ${PACKAGE_ORDER.get(eff.id) ?? '—'}. Boş bırakılırsa paket sırası; ondalık (ör. 2.5) araya sokar.`}><TextInput type="number" step="0.5" value={eff.order ?? ''} onChange={(v) => { if (v === '') { const o = { ...ov } as Partial<FactorDef>; delete o.order; update((s) => ({ contentOverrides: { ...s.contentOverrides, [eff.id]: o } })) } else setOv({ order: Number(v) }) }} /></Field>
              <Field label="Varlık türü"><Select options={[{ value: 'arac', label: 'Araç' }, { value: 'surucu', label: 'Sürücü' }, { value: 'yolcu', label: 'Yolcu' }, { value: 'yaya', label: 'Yaya' }]} value={eff.perEntity ?? ''} onChange={(v) => setOv({ perEntity: (v || null) as FactorDef['perEntity'] })} placeholder="yok (tek kart)" /></Field>
              <Field label={`Değer kaynağı: ${vs.kind === 'input' ? 'Veri Girişi alanı' : 'kart seçimi'}`} hint={vs.kind === 'cardSelect' ? 'Liste seçilirse kart seçenekleri bu listeden gelir; boşsa etkenin kendi seçenekleri.' : `Alan: ${vs.path ?? '—'}`}>
                {vs.kind === 'cardSelect' ? <Select options={Object.values(LISTS).map((l) => ({ value: l.id, label: `${l.id} (${l.items.length} öğe)` }))} value={vs.listId ?? ''} onChange={(v) => setOv({ valueSource: { ...eff.valueSource, kind: 'cardSelect', listId: v || undefined } })} placeholder="— etkenin seçenekleri —" /> : <TextInput value={vs.path ?? ''} onChange={() => { /* Veri Girişi alanı paket sürümünde tanımlıdır */ }} disabled />}
              </Field>
            </div>
            <Field label="Aranan"><TextArea value={eff.aranan} onChange={(v) => setOv({ aranan: v })} /></Field>
            {eff.template === 'st02' && eff.st02 ? <St02Editor eff={eff} setOv={setOv} /> : (<>
            {(['aciklama', 'nedensellik', 'sorun', 'sonuc', 'sorumlular', 'tespitYontemi'] as const).map((k) => {
              const src = eff.fields[k] as { kind: string; text?: string; table?: { key: string; text: string }[] } | undefined
              return (
                <div key={k}>
                  <Field label={`${FIELD_LABELS[k]} ${src?.kind === 'option' ? '(seçeneğe özel tablo)' : '(etken düzeyi metin)'}`}>
                    {src?.kind === 'option' ? <div className="rounded border border-krem-200 bg-white p-2 text-xs"><p className="mb-1 text-gri">Seçenek tablosu ({src.table?.length} satır) aşağıda, seçenekler bölümünden düzenlenir.</p></div>
                      : <TextArea value={src?.text ?? ''} onChange={(v) => setText(k, v)} className={k === 'sonuc' || k === 'sorumlular' || k === 'tespitYontemi' ? '!min-h-[48px]' : undefined} />}
                  </Field>
                </div>
              )
            })}
            <div>
              <div className="etiket mb-1">Ek dosya / önlem / uygunluk metinleri</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Ek dosya kodu"><TextInput value={eff.ekDosya.kod ?? ''} onChange={(v) => setOv({ ekDosya: { ...eff.ekDosya, kod: v, parts: [{ kind: 'text', text: v }, { kind: 'text', text: eff.ekDosya.metin ?? '' }] } })} /></Field>
                <Field label="Ek dosya metni"><TextInput value={eff.ekDosya.metin ?? ''} onChange={(v) => setOv({ ekDosya: { ...eff.ekDosya, metin: v, parts: [{ kind: 'text', text: eff.ekDosya.kod ?? '' }, { kind: 'text', text: v }] } })} /></Field>
                <div><div className="mb-1 text-xs font-semibold text-lacivert">Ek dosya koşulunun baktığı alan</div><Segmented options={['durum', 'incelemeDurumu', 'sorumlu', 'value'] as const} value={((eff.ekDosya.on as string | undefined) ?? 'incelemeDurumu') as 'durum' | 'incelemeDurumu' | 'sorumlu' | 'value'} onChange={(v) => v && setOv({ ekDosya: { ...eff.ekDosya, kind: 'rule', on: v } })} labels={{ durum: 'Kartın durumu', incelemeDurumu: 'İnceleme Durumu', sorumlu: 'Sorumlu', value: 'Değer' }} size="xs" /></div>
                {eff.ekDosya.on === 'durum' ? <p className="text-xs text-gri">"Ek dosya hazırla" kart ETKEN ya da İNCELENMELİ olunca görünür.</p> : <div><div className="mb-1 text-xs font-semibold text-lacivert">Ek dosya gizleme kuralı (şu durumlarda gizle)</div><div className="flex flex-wrap gap-1">{INCELEME_DURUMLARI.map((d) => <button key={d} type="button" aria-pressed={hideWhen.includes(d)} className={`rounded-md border px-2 py-0.5 text-[11px] ${hideWhen.includes(d) ? 'border-camgobegi bg-camgobegi-100 text-lacivert' : 'border-krem-200 bg-white text-gri'}`} onClick={() => toggleHide(d)}>{d}</button>)}</div></div>}
              </div>
              {eff.kazadaDurumu.kind === 'rule' && (
                <div className="mt-2 space-y-1 text-xs">
                  <div className="flex items-center gap-2"><span className="font-semibold text-lacivert">Kazada durumu koşul alanı</span><Segmented options={['incelemeDurumu', 'value'] as const} value={kazadaOn} onChange={(v) => v && setOv({ kazadaDurumu: { ...eff.kazadaDurumu, branches: (eff.kazadaDurumu.branches ?? []).map((b) => ({ ...b, on: v })) } })} labels={{ incelemeDurumu: 'İnceleme Durumu', value: 'Değer' }} size="xs" /></div>
                  {(eff.kazadaDurumu.branches ?? []).map((b, i) => <div key={i} className="flex items-center gap-2"><Badge tone="gri">{b.on} = {b.when}</Badge><TextInput value={b.parts.map((p) => p.text ?? '').join('')} onChange={(v) => { const br = [...(eff.kazadaDurumu.branches ?? [])]; br[i] = { ...b, parts: [{ kind: 'text', text: v }] }; setOv({ kazadaDurumu: { ...eff.kazadaDurumu, branches: br } }) }} className="!py-1 !text-xs" /></div>)}
                  <div className="flex items-center gap-2"><Badge tone="gri">aksi: değer + önlem</Badge><TextInput value={(eff.kazadaDurumu.else ?? []).filter((p) => p.kind === 'text').map((p) => p.text).join('')} onChange={(v) => setOv({ kazadaDurumu: { ...eff.kazadaDurumu, else: [{ kind: 'value' }, { kind: 'literal', text: settings.engine.renderMode === 'excel' ? '' : ' ' }, { kind: 'text', text: v }] } })} className="!py-1 !text-xs" /></div>
                </div>
              )}
            </div>
            <div>
              <div className="etiket mb-1">Seçenekler ({eff.options.length})</div>
              <div className="scroll-thin max-h-72 overflow-y-auto rounded border border-krem-200">
                <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem"><tr><th className="px-2 py-1 text-left">Seçenek</th><th className="px-2 py-1 text-left">Açıklama</th><th className="px-2 py-1 text-left">Nedensellik</th><th className="w-8" /></tr></thead><tbody>
                  {eff.options.map((o, i) => <tr key={i} className="border-t border-krem-200 align-top"><td className="px-2 py-1"><TextInput value={o.label} onChange={(v) => setOpt(i, { label: v })} className="!py-0.5 !text-xs" /></td><td className="px-2 py-1"><TextArea value={o.aciklama ?? optText('aciklama', o.label)} onChange={(v) => setOpt(i, { aciklama: v })} className="!min-h-[40px] !py-0.5 !text-xs" /></td><td className="px-2 py-1"><TextArea value={o.nedensellik ?? optText('nedensellik', o.label)} onChange={(v) => setOpt(i, { nedensellik: v })} className="!min-h-[40px] !py-0.5 !text-xs" /></td><td className="p-1"><button className="text-gri hover:text-red-600" title="Seçeneği sil" onClick={() => setOv(withoutOption(eff, i))}>✕</button></td></tr>)}
                </tbody></table></div>
              </div>
              <button className="btn-ghost mt-1 !py-0.5 text-xs" onClick={() => setOv(withOptionTables(eff, eff.options, [...eff.options, { label: `Yeni seçenek ${eff.options.length + 1}` }]))}>+ Seçenek</button>
              <p className="mt-1 text-[10px] text-gri">Seçenek adı ve metinleri kartın seçim kutusuna ve seçeneğe özel Açıklama / Nedensellik tablosuna (VLOOKUP) birlikte işlenir; yayınlanınca tüm dosyalarda geçerli olur.</p>
            </div>
            </>)}
          </div>
        )}
      </section>
    </div>
  )
}

/* ───────────── Yeni etken: boş kart ya da mevcut etkenden kopya ───────────── */

function YeniEtken({ settings, update, group, kaynak, onDone }: P & { group: string; kaynak: FactorDef | null; onDone: (id: string | null) => void }) {
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<'bos' | 'kopya'>('bos')
  const [err, setErr] = useState<string | null>(null)
  const g = effectiveGroups(settings).find((x) => x.group === group)
  const sablon = effectiveFactors(settings).find((f) => f.group === group) ?? null
  const create = () => {
    const t = title.trim()
    if (!t) { setErr('Başlık zorunludur.'); return }
    if (mode === 'kopya' && !kaynak) { setErr('Kopyalamak için önce listeden bir etken seçin.'); return }
    const perEntity = g?.perEntity ?? null
    const def = mode === 'kopya' && kaynak ? copyFactor(kaynak, { group, title: t, perEntity }) : blankFactor({ group, title: t, perEntity, template: sablon ?? undefined, st02: g?.template === 'st02' })
    update((s) => ({ customFactors: [...s.customFactors, def] }))
    onDone(def.id)
  }
  return (
    <div className="mb-3 space-y-2 rounded-lg border border-camgobegi/40 bg-camgobegi-100/50 p-2 text-xs">
      <Field label="Başlık (ör. 2.35 YOL AYDINLATMASI)"><TextInput value={title} onChange={setTitle} autoFocus /></Field>
      <Segmented options={['bos', 'kopya'] as const} value={mode} onChange={(v) => v && setMode(v)} labels={{ bos: g?.template === 'st02' ? 'Boş ST-02 kartı' : 'Boş kart', kopya: 'Seçili etkenden kopyala' }} size="xs" />
      <p className="text-[10px] text-gri">{mode === 'kopya' ? (kaynak ? `Kaynak: ${kaynak.title} — tüm metinleri, seçenekleri ve kuralıyla kopyalanır.` : 'Önce listeden kopyalanacak etkeni seçin.') : g?.template === 'st02' ? 'Nedensellik dereceleri ve inceleme durumları bölümün ilk kartından alınır; tanım, sınıflar ve tespitler boş başlar.' : 'Kart üstünde seçim kutusu olan, seçeneğe özel Açıklama/Nedensellik metinli boş kart.'}</p>
      <div className="flex items-center gap-2"><button className="btn-primary !py-0.5 text-xs" onClick={create}>Ekle</button><button className="btn-ghost !py-0.5 text-xs" onClick={() => onDone(null)}>Vazgeç</button>{err && <span className="text-red-700">{err}</span>}</div>
    </div>
  )
}

/* ───────────── Bölümler: paket bölümleri + yöneticinin eklediği bölümler ───────────── */

function Bolumler({ settings, update }: P) {
  const groups = effectiveGroups(settings)
  const eff = useMemo(() => effectiveFactors({ ...settings, showLegacy: true }), [settings])
  const count = (g: string) => eff.filter((f) => f.group === g).length
  const [form, setForm] = useState<{ title: string; perEntity: string }>({ title: '', perEntity: '' })
  const [err, setErr] = useState<string | null>(null)
  const add = () => {
    const title = form.title.trim()
    if (!title) { setErr('Bölüm adı zorunludur.'); return }
    if (groups.some((g) => g.title.toLocaleLowerCase('tr-TR') === title.toLocaleLowerCase('tr-TR'))) { setErr('Bu adla bir bölüm zaten var.'); return }
    setErr(null)
    update((s) => ({ customGroups: [...s.customGroups, { id: newGroupId(title), title, perEntity: (form.perEntity || null) as CustomGroup['perEntity'] }] }))
    setForm({ title: '', perEntity: '' })
  }
  const setGroup = (id: string, patch: Partial<CustomGroup>) => update((s) => ({ customGroups: s.customGroups.map((g) => (g.id === id ? { ...g, ...patch } : g)) }))
  const del = (id: string) => {
    if (count(id)) { setErr('Bölümde etken var. Önce etkenleri silin ya da Etken editöründen başka bölüme taşıyın.'); return }
    if (confirm('Bölüm silinsin mi?')) update((s) => ({ customGroups: s.customGroups.filter((g) => g.id !== id) }))
  }
  const ENT = [{ value: '', label: 'Tek kart (dosya düzeyi)' }, { value: 'arac', label: 'Her araç için' }, { value: 'surucu', label: 'Her sürücü için' }, { value: 'yolcu', label: 'Her yolcu için' }, { value: 'yaya', label: 'Her yaya için' }]
  return (
    <div className="space-y-4">
      <div className="kart p-4">
        <h3 className="mb-2 font-semibold text-lacivert">Yeni bölüm ekle</h3>
        <div className="grid gap-2 sm:grid-cols-[1fr_220px_auto]">
          <Field label="Bölüm adı"><TextInput value={form.title} onChange={(v) => setForm({ ...form, title: v })} placeholder="ör. 12. Altyapı ve Bakım" /></Field>
          <Field label="Kart tekrarı"><Select options={ENT} value={form.perEntity} onChange={(v) => setForm({ ...form, perEntity: v })} placeholder="Tek kart (dosya düzeyi)" /></Field>
          <div className="flex items-end"><button className="btn-primary" onClick={add}>Ekle</button></div>
        </div>
        {err && <p className="mt-2 text-xs text-red-700">{err}</p>}
        <p className="mt-2 text-[11px] text-gri">Yeni bölüm menüde "Rapor" başlığı altında, raporda paket bölümlerinden sonra yer alır. Etkenleri <b>Etken editörü</b>nde bu bölümü seçip "+ Bu bölüme yeni etken" ile ekleyin.</p>
      </div>
      <div className="kart overflow-hidden">
        <div className="tablo-kap"><table className="w-full text-xs"><thead className="bg-krem text-left uppercase tracking-wider text-gri"><tr><th className="px-3 py-2">Bölüm</th><th className="px-3 py-2">Tür</th><th className="px-3 py-2">Kart tekrarı</th><th className="px-3 py-2 text-right">Etken</th><th className="px-3 py-2"></th></tr></thead><tbody>
          {groups.map((g) => {
            const cg = settings.customGroups.find((x) => x.id === g.group)
            return (
              <tr key={g.group} className="border-t border-krem-200 align-top">
                <td className="px-3 py-1.5">{cg ? <TextInput value={cg.title} onChange={(v) => setGroup(cg.id, { title: v })} className="!py-0.5 !text-xs" /> : <span className="font-medium text-lacivert">{g.title}</span>}<div className="font-mono text-[10px] text-gri">{g.group}</div></td>
                <td className="px-3 py-1.5">{cg ? <Badge tone="yesil">yönetici</Badge> : <Badge tone="gri">paket{g.legacy ? ' · kaldırıldı' : ''}</Badge>}</td>
                <td className="px-3 py-1.5">{cg ? <Select options={ENT} value={cg.perEntity ?? ''} onChange={(v) => setGroup(cg.id, { perEntity: (v || null) as CustomGroup['perEntity'] })} placeholder="Tek kart (dosya düzeyi)" className="!py-0.5 !text-xs" /> : (ENT.find((e) => e.value === (g.perEntity ?? ''))?.label)}</td>
                <td className="px-3 py-1.5 text-right font-mono">{count(g.group)}</td>
                <td className="px-3 py-1.5 text-right">{cg && <button className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => del(cg.id)}>Sil</button>}</td>
              </tr>
            )
          })}
        </tbody></table></div>
      </div>
      <p className="text-[11px] text-gri">Paket bölümleri sistemle birlikte gelir ve silinemez; içlerindeki etkenler tek tek "Bilgi bankasından kaldır" ile gizlenebilir.</p>
    </div>
  )
}

/** Kural profili kullanım bölümleri (eski Excel sayfa adı → menüdeki bölüm) */
/** İstatistik oran sabitleri: anahtar → okunur ad */
const oranSabitiAdi = (k: string) => ({ sabit1_D23: 'Oran çarpanı (×1)', sabit2_G23: 'Oran çarpanı (×10.000)', sabit3_K23: 'Oran çarpanı (×100.000)', sabit4_O23: 'Oran çarpanı (×10.000.000)' } as Record<string, string>)[k] ?? k.replace(/_[A-Z]+\d+$/, '')
/** Kodda adıyla kullanılan listelerin okunur adları */
const ADLI_LISTE: Record<string, string> = {
  'inceleme-durumu': 'İnceleme durumu', 'hakim-savci-tespit': 'Hâkim / savcı tespiti', sorumlu: 'Sorumlu', 'tespit-yontemi': 'Tespit yöntemi',
  'tespit-dogrulama': 'Tespit doğrulama', 'delil-kodu': 'Delil kodu', 'skala-5': 'Beşli skala', 'gun-skala': 'Gün skalası', siklik: 'Sıklık',
  'yol-kesim': 'KGM yol / kesim no', mahkeme: 'Mahkeme', 'uzmanlik-alani': 'Mühendislik alanı (Ad: kapsamı)', 'ek-bilirkisi-turu': 'Ek bilirkişi türü', 'bilirkisi-gorevi': 'Bilirkişinin görevi', 'rapor-turu': 'Rapor türü', 'trafik-buro': 'Trafik büro müdürlüğü', firma: 'Firma', personel: 'Personel', 'suc-turu': 'Suç türü',
  il: 'İl', 'inceleme-turu': 'İnceleme türü', 'gorevlendirme-dayanagi': 'Görevlendirme / talep dayanağı', 'st02-derece': 'Nedensellik derecesi', 'gun-durumu-v2': 'Gün durumu', 'surucu-belge-durumu': 'Sürücü belgesi durumu', 'grs-1-i137-m137': 'Cinsiyet',
}
/** Liste → kullanıldığı Veri Girişi alanları ve kartlar (okunur adlarla) */
const LISTE_KULLANIMI: Map<string, string[]> = (() => {
  const m = new Map<string, Set<string>>()
  const ekle = (id: unknown, ad: string) => { if (typeof id === 'string' && id) { const s = m.get(id) ?? new Set<string>(); s.add(ad); m.set(id, s) } }
  const gez = (o: unknown, ad: (x: Record<string, unknown>) => string | null) => {
    if (Array.isArray(o)) { for (const x of o) gez(x, ad); return }
    if (!o || typeof o !== 'object') return
    const r = o as Record<string, unknown>
    if (typeof r.listId === 'string') { const a = ad(r); if (a) ekle(r.listId, a) }
    for (const v of Object.values(r)) if (v && typeof v === 'object') gez(v, ad)
  }
  gez(INPUT_FIELDS, (r) => (typeof r.label === 'string' && r.label ? `Veri Girişi › ${typeof r.path === 'string' && r.path ? alanEtiketi(r.path, r.label) : cumleDuzeni(numarasiz(r.label))}` : null))
  for (const f of ALL_FACTORS) if (!f.legacy) gez(f, () => `Kart ${f.title}`)
  return new Map([...m].map(([k, v]) => [k, [...v]]))
})()
const listeKullanimi = (id: string): string[] => LISTE_KULLANIMI.get(id) ?? []
/** Listenin ekranda görünen adı: kod adı, ilk kullanıldığı alan ya da ilk öğeleri */
function listeAdi(id: string, items: (string | number)[]): string {
  if (ADLI_LISTE[id]) return ADLI_LISTE[id]
  const blok = ISTATISTIK_BLOKLARI.find((b) => b.liste === id)
  if (blok) return `İstatistik › ${blok.title}`
  const k = listeKullanimi(id)[0]
  if (k) return k.replace(/^Veri Girişi › /, '').replace(/^Kart /, '')
  const ilk = items.slice(0, 3).map(String).join(', ')
  return ilk ? `${ilk}${items.length > 3 ? '…' : ''}` : '(boş liste)'
}

/* ───────────── Kural profilleri: düzenlenebilir matris ───────────── */

function Kurallar({ settings, update }: P) {
  const outputs = ['', 'ETKEN', 'ETKEN DEĞİL', 'İNCELENMELİ', 'ÖZEL İSTEMLİ', 'ÖZEL İNCELEMELİ', 'FALSE']
  const profiles = effectiveProfileList(settings)
  const [err, setErr] = useState<string | null>(null)
  const defs = effectiveFactors(settings)
  const kullanan = (pid: string) => [...new Set(defs.filter((f) => f.statusProfile === pid).map((f) => groupTitle(settings, f.group)))]
  /** Derece profilinde satırlar nedensellik dereceleridir (listede adı değiştirilen derece de görünür), diğerlerinde İnceleme Durumu seçenekleri */
  const satirlar = (p: (typeof profiles)[number]) => (profilGirdisi(p) !== 'derece' ? STATUS_INPUTS
    : [...new Set(['', ...listItems('st02-derece', settings.listOverrides), ...Object.keys(STATUS_PROFILE_BY_ID.get(p.id)?.mapping ?? {}), ...Object.keys(p.mapping)])])
  const setCell = (pid: string, key: string, v: string) => update((s) => ({ profileOverrides: { ...s.profileOverrides, [pid]: { ...s.profileOverrides[pid], mapping: { ...(s.profileOverrides[pid]?.mapping ?? {}), [key]: v } } } }))
  const setElse = (pid: string, v: string) => update((s) => ({ profileOverrides: { ...s.profileOverrides, [pid]: { ...s.profileOverrides[pid], else: v } } }))
  const resetProfile = (pid: string) => update((s) => { const p = { ...s.profileOverrides }; delete p[pid]; return { profileOverrides: p } })
  const copyProfile = (src: (typeof profiles)[number]) => {
    const raw = prompt('Yeni profil kimliği (küçük harf, tire):', `${src.id}-kopya`)
    if (raw === null) return
    const id = raw.trim().toLocaleLowerCase('tr-TR').replace(/[^a-z0-9çğıöşü-]+/g, '-').replace(/^-+|-+$/g, '')
    if (!id) { setErr('Profil kimliği boş olamaz.'); return }
    if (profiles.some((p) => p.id === id)) { setErr(`"${id}" zaten var.`); return }
    setErr(null)
    update((s) => ({ profileOverrides: { ...s.profileOverrides, [id]: { copiedFrom: src.id, mapping: { ...src.mapping }, else: src.else } } }))
  }
  return (
    <div className="space-y-4">
      <div className="kart flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <div className="text-xs text-gri">Her hücre bir seçimin kartın durumundaki karşılığıdır. <b>st02</b> profilinde seçim nedensellik derecesidir: yol ve çevre, araç, araç ek, sürücü, yolcu ve yaya kartlarının durumunu o belirler. Diğer profiller İnceleme Durumu'na bakar; eski şablon kartlarında, o profilde bıraktığınız kartlarda ve 22.12.2026'dan önce alınmış raporların suretlerinde kullanılır. Değişiklikler yerel katmana (profileOverrides) yazılır; sarı hücreler paketten farklıdır. Motor ön ayarı (profil seçimi, metin modu) <b>Genel</b> sekmesinde.</div>
        {err && <span className="text-xs text-red-700">{err}</span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {profiles.map((p) => {
          const base = STATUS_PROFILE_BY_ID.get(p.id)
          const ov = settings.profileOverrides[p.id]
          const isNew = !base
          return (
            <div key={p.id} className="kart p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-lacivert">{p.id} {isNew && <Badge tone="cam">yeni (kopya: {ov?.copiedFrom})</Badge>}{!isNew && ov && <Badge tone="altin">düzenli</Badge>}</h3>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-gri">{profilGirdisi(p) === 'derece' ? 'girdi: nedensellik derecesi' : 'girdi: İnceleme Durumu'} · {kullanan(p.id).length ? `kullanan bölümler: ${kullanan(p.id).join(', ')}` : p.id === 'birlesik' ? 'öneri (onay bekler)' : 'şu an kullanan kart yok'}</span>
                  <button className="btn-ghost !py-0.5 text-xs" onClick={() => copyProfile(p)}>Yeni profil (kopyala)</button>
                  {ov && <button className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => { if (isNew ? confirm(`"${p.id}" profili silinsin mi? Bu profili kullanan etkenler kendi paket profiline düşer.`) : true) resetProfile(p.id) }}>{isNew ? 'Profili sil' : 'Varsayılana dön'}</button>}
                </div>
              </div>
              <div className="tablo-kap"><table className="w-full text-xs"><tbody>
                {satirlar(p).map((k) => {
                  const v = p.mapping[k]
                  const cur = v === undefined ? 'FALSE' : v
                  const baseV = base ? (base.mapping[k] === undefined ? 'FALSE' : base.mapping[k]) : cur
                  const changed = cur !== baseV
                  return <tr key={k} className="border-t border-krem-200"><td className="py-1 pr-2">{k || '(boş)'}</td><td className={`py-1 ${changed ? 'bg-altin-100' : ''}`}><select className="input !py-0.5 !text-xs" value={cur} onChange={(e) => setCell(p.id, k, e.target.value)}>{outputs.map((o) => <option key={o} value={o}>{o === 'FALSE' ? '⚠ tanımsız' : o || '""'}</option>)}</select></td><td className="py-1 pl-2">{v !== undefined && v !== 'FALSE' && v !== '' ? <StatusChip value={v} size="sm" /> : v === '' ? <Badge tone="gri">""</Badge> : <Badge tone="altin">tanımsız</Badge>}</td></tr>
                })}
                <tr className="border-t border-krem-200"><td className="py-1 pr-2 text-gri">aksi (diğer)</td><td className={`py-1 ${base && (ov?.else ?? base.else) !== base.else ? 'bg-altin-100' : ''}`}><select className="input !py-0.5 !text-xs" value={p.else ?? 'FALSE'} onChange={(e) => setElse(p.id, e.target.value)}>{outputs.map((o) => <option key={o} value={o}>{o === 'FALSE' ? '⚠ tanımsız (kural yok)' : o || '""'}</option>)}</select></td><td></td></tr>
              </tbody></table></div>
            </div>
          )
        })}
      </div>
      <p className="text-xs text-gri">Her satır, kartta seçilen inceleme durumunun / nedensellik derecesinin hangi sonuca (ETKEN, İNCELENMELİ, ETKEN DEĞİL …) karşılık geldiğini gösterir; değiştirilen hücre bütün dosyalarda o bölümün kartlarını etkiler. Paket profilleri {STATUS_PROFILES.map((p) => p.id).join(', ')}; "birleşik" profil ürün sahibi onayına tabidir (açık soru #1). Yeni profiller etken editöründeki "Durum profili" seçicisinde görünür.</p>
    </div>
  )
}

function Katsayilar({ settings, update }: P) {
  const c = CONSTANTS as { oranSabitleri: Record<string, number>; riskKatsayisi_AC12: number; siklikTablosu: { etiket: string; katsayi: number; cell: string }[]; kacinma: { puanTablosu: { durum: string; AF: number; AG: number }[]; kurumCarpanlari: { etiket: string; carpan: number }[]; senaryoCarpanlari: Record<string, number> }; onlenebilecekKazalar: { ad: string; agirlik: number }[] }
  const g = settings.gunes
  const setBand = (i: number, patch: Partial<{ max: number; sinif: string; K: number }>) => update({ gunes: { ...g, thetaBands: g.thetaBands.map((b, j) => (j === i ? { ...b, ...patch } : b)) } })
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="kart p-4"><h3 className="mb-2 font-semibold text-lacivert">İstatistik ve Risk — oran sabitleri</h3>
        <div className="tablo-kap"><table className="w-full text-xs"><tbody>{Object.entries(c.oranSabitleri).map(([k, v]) => <tr key={k} className="border-t border-krem-200"><td className="py-1">{oranSabitiAdi(k)}</td><td className="py-1 text-right font-mono">{v.toLocaleString('tr-TR')}</td></tr>)}<tr className="border-t border-krem-200"><td className="py-1">Risk katsayısı</td><td className="py-1 text-right font-mono">{c.riskKatsayisi_AC12}</td></tr></tbody></table></div>
        <h4 className="etiket mt-3 mb-1">Sıklık tablosu</h4>
        <div className="tablo-kap"><table className="w-full text-xs"><tbody>{c.siklikTablosu.map((r) => <tr key={r.cell} className="border-t border-krem-200"><td className="py-1">{r.etiket}</td><td className="py-1 text-right font-mono">{r.katsayi}</td></tr>)}</tbody></table></div>
        <div className="mt-3 space-y-2 text-sm">
          <Toggle checked={settings.duzeltmeler.siklikEslemesi} onChange={(v) => update({ duzeltmeler: { ...settings.duzeltmeler, siklikEslemesi: v } })} label="Düzeltilmiş sıklık eşlemesi (5 Yıl→5 Yıllık, 10 Yıl→10 Yıllık; yaya sıklığı da kullanılır) — tutarsızlık #5" />
          <Toggle checked={settings.duzeltmeler.rkEtiket} onChange={(v) => update({ duzeltmeler: { ...settings.duzeltmeler, rkEtiket: v } })} label="Rk etiket formülünü kullan (D×100×10 000 000 / S×M×365) — #6 (henüz yalnız işaret)" />
        </div>
      </div>
      <div className="kart p-4"><h3 className="mb-2 font-semibold text-lacivert">Kazadan Kaçınma — puanlama</h3>
        <div className="tablo-kap"><table className="w-full text-xs"><tbody>{c.kacinma.puanTablosu.map((r) => <tr key={r.durum} className="border-t border-krem-200"><td className="py-1">{r.durum}<span className="block text-[10px] text-gri">{(r as { aciklama?: string }).aciklama}</span></td><td className="py-1 text-right font-mono">kod {r.AF} · katsayı {r.AG}</td></tr>)}</tbody></table></div>
        <div className="mt-2 text-xs text-gri">Senaryo çarpanları: {Object.entries(c.kacinma.senaryoCarpanlari).map(([k, v]) => `${k}→×${v}`).join(', ')}</div>
        <div className="mt-2 text-xs text-gri">Kurum çarpanları: {c.kacinma.kurumCarpanlari.map((k) => `${k.etiket}: ${k.carpan}`).join(' · ')}</div>
        <div className="mt-3 space-y-2 text-sm">
          <Toggle checked={settings.duzeltmeler.kacinmaCarpan} onChange={(v) => update({ duzeltmeler: { ...settings.duzeltmeler, kacinmaCarpan: v } })} label="Düzeltilmiş senaryo çarpanı (senaryo puanıyla orantılı; 1 → ×1) — #7" />
          <Toggle checked={settings.duzeltmeler.kurumAnlam} onChange={(v) => update({ duzeltmeler: { ...settings.duzeltmeler, kurumAnlam: v } })} label="Kurum senaryolarında 0/5 anlamını sürücü ile aynı yap — #7" />
          <Toggle checked={settings.duzeltmeler.ekDosyaIncelemeDurumu} onChange={(v) => update({ duzeltmeler: { ...settings.duzeltmeler, ekDosyaIncelemeDurumu: v } })} label="Ek dosya bayrağı her kartta İnceleme Durumu'na baksın — #28 (yalnız işaret)" />
        </div>
        <h4 className="etiket mt-3 mb-1">Önlenebilecek kazalar ağırlıkları (2.!Z81:Z83)</h4>
        <div className="text-xs">{c.onlenebilecekKazalar.map((k) => `${k.ad}: ${k.agirlik}`).join(' · ')}</div>
      </div>
      <div className="kart p-4 lg:col-span-2"><h3 className="mb-1 font-semibold text-lacivert">Görüş – Fren izi – Hız modülü — varsayılanlar</h3>
        <p className="mb-2 text-xs text-gri">Veri Girişi'nde boş bırakılan parametre alanlarında ve Hız Kontrol Tablosu'nda kullanılır. Paket varsayılanları: μ {GFH_VARSAYILAN.mu} · tepki {GFH_VARSAYILAN.tepkiSuresi} sn · eğim %{GFH_VARSAYILAN.egim} · g {GFH_VARSAYILAN.g} · kontrol görüşü {GFH_VARSAYILAN.kontrolGorus} m.</p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {([['mu', 'Yedek μ (tablodan belirlenemezse)', '0.01'], ['tepkiSuresi', 'Tepki süresi (sn)', '0.1'], ['egim', 'Yol eğimi (%)', '0.5'], ['g', 'Yerçekimi g (m/sn²)', '0.01'], ['kontrolGorus', 'Kontrol tablosu görüş (m)', '1']] as const).map(([k, l, st]) => (
            <Field key={k} label={l}><TextInput type="number" step={st} value={settings.gfh[k]} onChange={(v) => update({ gfh: { ...settings.gfh, [k]: Number(v) } })} className={settings.gfh[k] !== GFH_VARSAYILAN[k] ? 'bg-altin-100' : ''} /></Field>
          ))}
          <Field label="Kontrol tablosu hızları (km/sa)"><TextInput value={settings.gfh.kontrolHizlar.join(', ')} onChange={(v) => { const a = v.split(/[;,\s]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0); if (a.length) update({ gfh: { ...settings.gfh, kontrolHizlar: a } }) }} /></Field>
        </div>
        <button className="btn-ghost mt-2 !py-0.5 text-xs" onClick={() => update({ gfh: { ...GFH_VARSAYILAN, muTablosu: settings.gfh.muTablosu } })}>Paket değerlerine dön</button>
      </div>
      <MuTablosuEditor settings={settings} update={update} />
      <KacinmaEslesmeEditor settings={settings} update={update} />
      <AynaAyarEditor settings={settings} update={update} />
      <KurumTespitEditor settings={settings} update={update} />
      <HasarAyarEditor settings={settings} update={update} />
      <KavsakAyarEditor settings={settings} update={update} />
      <IzAyarEditor settings={settings} update={update} />
      <IstatistikRiskEditor settings={settings} update={update} />
      <div className="kart p-4 lg:col-span-2" id="sorumluluk-ayar" ref={(el) => { if (el && !el.dataset.gidildi && window.location.hash === '#sorumluluk-ayar') { el.dataset.gidildi = '1'; el.scrollIntoView({ block: 'start' }) } }}><h3 className="mb-1 font-semibold text-lacivert">Kusur Oranları ve Mütalaa — hesap anahtarları (KNAT)</h3>
        <p className="mb-2 text-xs text-gri">Kusur oranı hesabındaki kanaat anahtarları. Kanaat puanı = S·(1 + KD·Ç) − S·W/100; Ç = ORTALAMA(suçun nevi, kaza hareketleri) × katsayı. Son oranı her zaman bilirkişi verir.</p>
        <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <Field label="Çarpan katsayısı (TKSR!Y148)"><TextInput type="number" step="0.01" value={settings.sorumluluk.carpanKatsayisi} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, carpanKatsayisi: Number(v) } })} /></Field>
          <Toggle checked={settings.sorumluluk.carpanKullan} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, carpanKullan: v } })} label={<span className="text-xs">Suçun nevi çarpanı (AP7)</span>} />
          <Toggle checked={settings.sorumluluk.kdKullan} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, kdKullan: v } })} label={<span className="text-xs">Kusur değeri KD (AQ7)</span>} />
          <Toggle checked={settings.sorumluluk.siddetAgirlikli} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, siddetAgirlikli: v } })} label={<span className="text-xs">Şiddet ağırlıklı oran (AO7)</span>} />
          <Field label="Kurum tespit katsayısı" hint="Tespit puanlarının toplamı bununla çarpılır; 0 yazılırsa orana etki etmez."><TextInput type="number" step="0.1" min={0} value={settings.sorumluluk.tespitKatsayisi} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, tespitKatsayisi: Math.max(0, Number(v) || 0) } })} /></Field>
          <Field label="Kuruluş tespit katsayısı" hint="Boşsa kurum katsayısı kullanılır."><TextInput type="number" step="0.1" min={0} placeholder={String(settings.sorumluluk.tespitKatsayisi)} value={settings.sorumluluk.kurulusKatsayisi ?? ''} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, kurulusKatsayisi: v === '' ? undefined : Math.max(0, Number(v) || 0) } })} /></Field>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4 sm:items-end">
          <Field label="Kurum kusur değeri (KD)" hint="Tarafta KD girilmemişse kullanılır; 0 yazılırsa Suçun Nevi kurumun puanını değiştirmez."><TextInput type="number" step="0.05" min={0} value={settings.sorumluluk.kurumKd} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, kurumKd: Math.max(0, Number(v) || 0) } })} /></Field>
          <Field label="Kuruluş kusur değeri (KD)" hint="Boşsa kurumunki kullanılır."><TextInput type="number" step="0.05" min={0} placeholder={String(settings.sorumluluk.kurumKd)} value={settings.sorumluluk.kurulusKd ?? ''} onChange={(v) => update({ sorumluluk: { ...settings.sorumluluk, kurulusKd: v === '' ? undefined : Math.max(0, Number(v) || 0) } })} /></Field>
          <div className="sm:col-span-2"><button type="button" className="btn-outline text-xs" onClick={() => update({ sorumluluk: { ...settings.sorumluluk, tespitKatsayisi: TESPIT_OLCEGI, kurulusKatsayisi: undefined, kurumKd: KURUM_KD, kurulusKd: undefined } })}>Sürücü ölçeğine eşitle (katsayı {TESPIT_OLCEGI.toLocaleString('tr-TR')}, KD {KURUM_KD})</button>
            <p className="mt-1 text-xs text-gri">Sürücü kurallarında en ağır madde 140, tespitte en ağır kalem 25 puandır; 140 ÷ 25 = 5,6.</p></div>
        </div>
        <h4 className="mb-1 mt-4 text-sm font-semibold text-lacivert">Kurumun bilgi süresi çarpanları</h4>
        <p className="mb-2 text-xs text-gri">Kazadan Kaçınma'da seçilen bilgi süresine göre kurumun temel puanı bununla çarpılır; kutu boşaltılırsa paketteki değere döner.</p>
        <div className="grid gap-3 sm:grid-cols-5">{Object.entries(KURUM_CARPANLARI).map(([ad, n]) => <Field key={ad} label={ad}><TextInput type="number" step="0.1" min={0} aria-label={`Bilgi süresi çarpanı: ${ad}`} placeholder={String(n)} value={settings.sorumluluk.bilgiSuresi?.[ad] ?? ''} onChange={(v) => { const b = { ...settings.sorumluluk.bilgiSuresi }; if (v === '') delete b[ad]; else b[ad] = Math.max(0, Number(v) || 0); update({ sorumluluk: { ...settings.sorumluluk, bilgiSuresi: b } }) }} /></Field>)}</div>
      </div>
      <div className="kart p-4 lg:col-span-2"><h3 className="mb-2 font-semibold text-lacivert">Güneş modülü — θ bantları ve varsayılanlar</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Varsayılan reaksiyon süresi t (s)"><TextInput type="number" step="0.1" value={g.varsayilanReaksiyon} onChange={(v) => update({ gunes: { ...g, varsayilanReaksiyon: Number(v) } })} /></Field>
          <Field label="Varsayılan pitch (°)"><TextInput type="number" value={g.varsayilanPitch} onChange={(v) => update({ gunes: { ...g, varsayilanPitch: Number(v) } })} /></Field>
          <Field label="Varsayılan UTC ofset"><TextInput type="number" value={g.varsayilanUtcOfset} onChange={(v) => update({ gunes: { ...g, varsayilanUtcOfset: Number(v) } })} /></Field>
        </div>
        <div className="tablo-kap"><table className="mt-3 w-full text-xs"><thead><tr className="text-left text-gri"><th>θ üst sınır</th><th>Sınıf</th><th>K</th><th>Öneri → İnceleme Durumu (onay bekler)</th></tr></thead><tbody>
          {g.thetaBands.map((b, i) => <tr key={i} className="border-t border-krem-200"><td><TextInput type="number" value={b.max} onChange={(v) => setBand(i, { max: Number(v) })} className="!w-24 !py-0.5 !text-xs" /></td><td><TextInput value={b.sinif} onChange={(v) => setBand(i, { sinif: v })} className="!py-0.5 !text-xs" /></td><td><TextInput type="number" step="0.1" value={b.K} onChange={(v) => setBand(i, { K: Number(v) })} className="!w-20 !py-0.5 !text-xs" /></td><td><Select options={STATUS_INPUTS.filter(Boolean)} value={g.oneriEslemesi[b.sinif] ?? ''} onChange={(v) => update({ gunes: { ...g, oneriEslemesi: { ...g.oneriEslemesi, [b.sinif]: v } } })} className="!py-0.5 !text-xs" /></td></tr>)}
        </tbody></table></div>
      </div>
    </div>
  )
}

function Referans() {
  const [info, setInfo] = useState<string | null>(null)
  const sets = [
    { id: 'il-ilce', title: 'İl → ilçe', file: 'data/reference/il-ilce.json', version: '2025', source: 'Türkiye il–ilçe–mahalle–köy listesi (güncel yerleşim verisi)', rows: '81 il, 973 ilçe' },
    { id: 'mahalle', title: 'İl > ilçe > mahalle / köy', file: 'data/reference/mahalle/*.json', version: '2025', source: 'Türkiye il–ilçe–mahalle–köy listesi (güncel yerleşim verisi)', rows: '74.389 mahalle/köy/mezra (il başına parça, gerektiğinde yüklenir)' },
    { id: 'il-istatistik', title: 'İl istatistikleri (nüfus, taşıt, kaza)', file: 'data/reference/il-istatistik-2023.json', version: '2023/2024', source: 'TÜİK il istatistikleri (nüfus, taşıt sayısı, trafik kazaları)', rows: '82 satır' },
    { id: 'ilce-nufus', title: 'İlçe nüfusu', file: 'data/reference/ilce-nufus-2023.json', version: '2023', source: 'TÜİK 2023 ilçe nüfusları; 973 ilçenin tamamı güncel ilçe listesiyle eşleşir', rows: '973 satır' },
    { id: 'kgm', title: 'KGM trafik sayımı', file: 'data/reference/kgm-trafik-sayim.json', version: 'KGM (yıl belirtilmemiş)', source: 'KGM trafik sayımı (kesim bazında yıllık ortalama günlük trafik ve hız)', rows: '4.097 kesim' },
    { id: 'ilce-koordinat', title: 'İl / ilçe merkez koordinatları (harita ortalama, güneş modülü)', file: 'data/reference/ilce-koordinat.json', version: '2026-11-29', source: 'Wikidata (CC0), scripts/extract/build_ilce_koordinat.py; yaklaşık merkez, dış istek yok', rows: '81 il, 973 ilçe' },
  ]
  const onUpload = async (id: string, f: File) => {
    const XLSX = await import('xlsx')
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json(ws) as Record<string, unknown>[]
    const { db } = await import('@/store/db')
    try { await (db as unknown as { table: (n: string) => { put: (x: unknown) => Promise<unknown> } }).table('blobs').put({ id: `ref-${id}`, caseId: 'ref', name: f.name, type: f.type, size: f.size, blob: new Blob([JSON.stringify(rows)]) }) } catch { /* yok say */ }
    setInfo(`${f.name}: ${rows.length} satır okundu, "${id}" için yerel geçersiz kılma olarak saklandı (tarayıcı). Üretimde içerik paketi sürümüne işlenir.`)
  }
  return (
    <div className="space-y-3">
      {info && <div className="rounded-lg bg-camgobegi-100 p-3 text-sm">{info}</div>}
      <div className="kart overflow-hidden"><div className="tablo-kap"><table className="w-full text-sm"><thead className="bg-krem text-left text-xs uppercase tracking-wider text-gri"><tr><th className="px-3 py-2">Veri seti</th><th className="px-3 py-2">Sürüm / yıl</th><th className="px-3 py-2">Kaynak</th><th className="px-3 py-2">Boyut</th><th className="px-3 py-2">Güncelle</th></tr></thead><tbody>
        {sets.map((s) => <tr key={s.id} className="border-t border-krem-200"><td className="px-3 py-2"><div className="font-medium">{s.title}</div><div className="font-mono text-[10px] text-gri">{s.file}</div></td><td className="px-3 py-2"><Badge tone="altin">{s.version}</Badge></td><td className="px-3 py-2 font-mono text-xs">{s.source}</td><td className="px-3 py-2 text-xs">{s.rows}</td><td className="px-3 py-2"><label className="btn-outline !py-1 text-xs cursor-pointer">CSV / XLSX yükle<input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onUpload(s.id, f) }} /></label></td></tr>)}
      </tbody></table></div></div>
      <p className="text-xs text-gri">Referans veriler sürüm/yıl etiketiyle saklanır. Yeni yıl verisi geldiğinde CSV/XLSX yüklenir; derleme zamanı paketine `scripts/extract` ile işlenir.</p>
    </div>
  )
}

/* ───────────── Delil kodları: ekle / düzenle / gizle ───────────── */

/** Delil kodunun ilgili olduğu kartlar: aranarak eklenir, × ile çıkarılır */
function BaslikSecimi({ basliklar, value, onChange }: { basliklar: { id: string; ad: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {value.map((id) => <button key={id} type="button" title="Çıkar" className="rounded-full border border-krem-200 bg-white px-2 py-0.5 text-left text-[11px] hover:border-camgobegi" onClick={() => onChange(value.filter((x) => x !== id))}>{basliklar.find((b) => b.id === id)?.ad.split(' › ').pop() ?? id} ×</button>)}
      <select aria-label="İlgili başlık ekle" className="input !w-44 !py-0.5 !text-xs" value="" onChange={(e) => { if (e.target.value) onChange([...value, e.target.value]) }}>
        <option value="">+ başlık ekle…</option>
        {basliklar.filter((b) => !value.includes(b.id)).map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
      </select>
    </div>
  )
}

function Delil({ settings, update }: P) {
  // Kartın ✎ işaretinden gelindiyse (?kart=…) yalnız o karta bağlı kodlar
  const [sp, setSp] = useSearchParams()
  const kart = sp.get('kart') ?? ''
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [form, setForm] = useState<{ kod: string; ad: string; not: string; grup: string; kartlar: string[] }>({ kod: '', ad: '', not: '', grup: '', kartlar: kart ? [kart] : [] })
  // Kodun bağlanabileceği başlıklar: sol menüdeki etkenler
  const basliklar = useMemo(() => effectiveFactors(settings).filter((f) => !f.legacy && !f.draft).map((f) => ({ id: f.id, ad: `${groupTitle(settings, f.group)} › ${f.title}` })), [settings])
  const [err, setErr] = useState<string | null>(null)
  const ov = settings.evidenceOverrides
  const all = useMemo(() => effectiveEvidenceCodes(settings), [settings])
  const pkg = useMemo(() => packageEvidenceCodes(), [])
  const rows = useMemo(() => { const n = q.trim().toLocaleLowerCase('tr-TR'), l = kart ? all.filter((c) => c.kartlar.includes(kart)) : all; return n ? l.filter((c) => [c.kod, c.ad, c.not, c.grup].some((x) => x.toLocaleLowerCase('tr-TR').includes(n))) : l }, [all, q, kart])
  const setEv = (fn: (e: EvidenceOverrides) => Partial<EvidenceOverrides>) => update((s) => ({ evidenceOverrides: { ...s.evidenceOverrides, ...fn(s.evidenceOverrides) } }))
  const editField = (c: EvidenceCode, patch: { ad?: string; not?: string; grup?: string; kartlar?: string[] }) => c.kaynak === 'eklendi'
    ? setEv((e) => ({ added: e.added.map((a) => (a.kod === c.kod ? { ...a, ...patch } : a)) }))
    : setEv((e) => ({ edited: { ...e.edited, [c.kod]: { ...e.edited[c.kod], ...patch } } }))
  const remove = (c: EvidenceCode) => c.kaynak === 'eklendi' ? setEv((e) => ({ added: e.added.filter((a) => a.kod !== c.kod) })) : setEv((e) => ({ removed: e.removed.includes(c.kod) ? e.removed : [...e.removed, c.kod] }))
  const restore = (kod: string) => setEv((e) => ({ removed: e.removed.filter((k) => k !== kod) }))
  const resetCode = (kod: string) => setEv((e) => { const ed = { ...e.edited }; delete ed[kod]; return { edited: ed } })
  const addNew = () => {
    const kod = form.kod.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, '-')
    if (!kod) { setErr('Kod zorunludur.'); return }
    if (!form.ad.trim()) { setErr('Ad zorunludur.'); return }
    if (ov.removed.includes(kod)) { setErr(`"${kod}" paket kodu gizlenmiş; eklemek yerine aşağıdan geri getirin.`); return }
    if (all.some((c) => c.kod === kod) || pkg.some((c) => c.kod === kod)) { setErr(`"${kod}" zaten var; kod benzersiz olmalı.`); return }
    setErr(null)
    setEv((e) => ({ added: [...e.added, { kod, ad: form.ad.trim(), not: form.not.trim() || undefined, grup: form.grup.trim() || evidenceGroupOf(kod), kartlar: form.kartlar }] }))
    setForm({ kod: '', ad: '', not: '', grup: '', kartlar: kart ? [kart] : [] }); setShowNew(false)
  }
  const ec = EVIDENCE_CODES as { mapping: { eskiKod: string; turkceKod: string; ad: string }[] }
  const tone = (k: EvidenceCode['kaynak']) => (k === 'paket' ? 'gri' : k === 'eklendi' ? 'yesil' : 'altin')
  return (
    <div className="space-y-4">
      <div className="kart p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-lacivert">Delil kodları <span className="text-xs font-normal text-gri">(paket + yönetici eklemeleri) · {all.length} kod</span></h3>
          <div className="flex flex-wrap items-center gap-2"><TextInput value={q} onChange={setQ} placeholder="Kod, ad, not, grup ara…" className="!w-full sm:!w-64" /><button className="btn-primary !py-1 text-xs" onClick={() => { setShowNew((v) => !v); setErr(null) }}>+ Yeni kod</button></div>
        </div>
        {kart && <p className="mb-3 rounded bg-camgobegi-100/60 px-2 py-1.5 text-xs" data-testid="delil-kart-suzgeci">Yalnız <b>{basliklar.find((b) => b.id === kart)?.ad ?? kart}</b> kartında görünen {rows.length} kod. Yeni kod bu karta bağlanır. <button type="button" className="text-camgobegi hover:underline" onClick={() => { setSp({}); setForm((f) => ({ ...f, kartlar: f.kartlar.filter((x) => x !== kart) })) }}>Bütün kodları göster</button></p>}
        {showNew && (
          <div className="mb-3 rounded-lg border border-camgobegi/40 bg-camgobegi-100/50 p-3">
            <div className="grid gap-2 sm:grid-cols-4">
              <Field label="Kod (zorunlu, büyük harf, benzersiz)"><TextInput value={form.kod} onChange={(v) => setForm({ ...form, kod: v.toLocaleUpperCase('tr-TR') })} placeholder="ÖR: YOL-12" className="font-mono" /></Field>
              <Field label="Ad (zorunlu)"><TextInput value={form.ad} onChange={(v) => setForm({ ...form, ad: v })} placeholder="Kısa açıklama" /></Field>
              <Field label="Not"><TextInput value={form.not} onChange={(v) => setForm({ ...form, not: v })} /></Field>
              <Field label="Grup / önek" hint={`Boşsa koddan türetilir (${evidenceGroupOf(form.kod.toLocaleUpperCase('tr-TR')) || '—'})`}><TextInput value={form.grup} onChange={(v) => setForm({ ...form, grup: v })} /></Field>
            </div>
            <Field label="İlgili başlıklar" hint="Kod yalnız bu kartlarda doğrudan görünür; boşsa «+ Delil kodu ekle» aramasından bulunur."><BaslikSecimi basliklar={basliklar} value={form.kartlar} onChange={(kartlar) => setForm({ ...form, kartlar })} /></Field>
            <div className="mt-2 flex items-center gap-2"><button className="btn-primary !py-1 text-xs" onClick={addNew}>Ekle</button><button className="btn-ghost !py-1 text-xs" onClick={() => { setShowNew(false); setErr(null) }}>Vazgeç</button>{err && <span className="text-xs text-red-700">{err}</span>}</div>
          </div>
        )}
        {!showNew && err && <p className="mb-2 text-xs text-red-700">{err}</p>}
        <div className="scroll-thin max-h-[60vh] overflow-y-auto">
          <div className="tablo-kap"><table className="w-full text-xs"><thead className="sticky top-0 bg-krem text-left uppercase tracking-wider text-gri"><tr><th className="px-2 py-1">Kod</th><th className="px-2 py-1">Ad</th><th className="px-2 py-1">Not</th><th className="px-2 py-1">Grup</th><th className="px-2 py-1">İlgili başlıklar</th><th className="px-2 py-1">Kaynak</th><th className="px-2 py-1"></th></tr></thead><tbody>
            {rows.map((c) => {
              const ed = editing === c.kod
              return (
                <tr key={c.kod} className="border-t border-krem-200 align-top">
                  <td className="px-2 py-1 font-mono font-semibold">{c.kod}</td>
                  <td className="px-2 py-1">{ed ? <TextInput value={c.ad} onChange={(v) => editField(c, { ad: v })} className="!py-0.5 !text-xs" /> : c.ad || <span className="text-gri">—</span>}</td>
                  <td className="px-2 py-1 text-gri">{ed ? <TextInput value={c.not} onChange={(v) => editField(c, { not: v })} className="!py-0.5 !text-xs" /> : <span title={c.not}>{c.not.slice(0, 60)}{c.not.length > 60 ? '…' : ''}</span>}</td>
                  <td className="px-2 py-1">{ed ? <TextInput value={c.grup} onChange={(v) => editField(c, { grup: v })} className="!w-28 !py-0.5 !text-xs" /> : <Badge tone="gri">{c.grup || '—'}</Badge>}</td>
                  <td className="px-2 py-1">{ed ? <BaslikSecimi basliklar={basliklar} value={c.kartlar} onChange={(kartlar) => editField(c, { kartlar })} /> : c.kartlar.length ? c.kartlar.map((id) => <div key={id}>{basliklar.find((b) => b.id === id)?.ad.split(' › ').pop() ?? id}</div>) : <span className="text-gri">yalnız aramada</span>}</td>
                  <td className="px-2 py-1"><Badge tone={tone(c.kaynak)}>{c.kaynak}</Badge></td>
                  <td className="px-2 py-1 text-right whitespace-nowrap">
                    <button className="btn-ghost !py-0.5 text-xs" onClick={() => setEditing(ed ? null : c.kod)}>{ed ? 'Bitti' : 'Düzenle'}</button>
                    {c.kaynak === 'düzenlendi' && <button className="btn-ghost !py-0.5 text-xs" onClick={() => resetCode(c.kod)}>Varsayılana dön</button>}
                    <button className="btn-ghost !py-0.5 text-xs text-red-700" onClick={() => remove(c)} title={c.kaynak === 'eklendi' ? 'Eklenen kodu sil' : 'Paket kodunu gizle (geri getirilebilir)'}>{c.kaynak === 'eklendi' ? 'Sil' : 'Gizle'}</button>
                  </td>
                </tr>
              )
            })}
            {!rows.length && <tr><td colSpan={7} className="px-2 py-3 text-center text-gri">Eşleşen kod yok.</td></tr>}
          </tbody></table></div>
        </div>
        {ov.removed.length > 0 && (
          <div className="mt-3 text-xs"><span className="etiket">Gizlenen paket kodları ({ov.removed.length})</span><div className="mt-1 flex flex-wrap gap-1">{ov.removed.map((k) => <button key={k} className="rounded-full border border-krem-200 bg-white px-2 py-0.5 font-mono text-[11px] text-gri hover:border-camgobegi hover:text-lacivert" onClick={() => restore(k)} title="Geri getir">{k} ↺</button>)}</div></div>
        )}
        <p className="mt-2 text-[11px] text-gri">Kod yalnız «İlgili başlıklar»daki kartlarda doğrudan görünür; öteki kartlarda «+ Delil kodu ekle» ile aranıp eklenir. Bilirkişinin kendi yazdığı kod bu listeye girmez, yalnız o raporda kalır. Gizlenen bir kod, seçili olduğu dosyalarda korunur.</p>
      </div>
      <div className="kart p-4"><h3 className="mb-2 font-semibold text-lacivert">Eşleme: eski kod → Türkçe kod</h3><div className="scroll-thin max-h-[40vh] overflow-y-auto"><div className="tablo-kap"><table className="w-full text-xs"><tbody>{ec.mapping.map((m) => <tr key={m.eskiKod} className="border-t border-krem-200"><td className="py-1 font-mono text-gri">{m.eskiKod}</td><td className="py-1 font-mono font-semibold">{m.turkceKod}</td><td className="py-1">{m.ad}</td></tr>)}</tbody></table></div></div></div>
    </div>
  )
}

function Hukuki({ settings, update }: P) {
  const lt = LEGAL_TEXTS as { variants: string[]; blocks: { paragraphs: string[] }[] }
  return (
    <div className="space-y-4">
      <div className="kart p-4"><h3 className="font-semibold text-lacivert">Açıklamalar — hazır tarafsız metinler</h3>
        <p className="mb-3 text-xs text-gri">Bilirkişi Açıklamalar sayfasında bunlardan birini seçer ya da kendi metnini yazar. Her satır bir paragraftır. Dosyadan dolan alanlar: {VERI_ALANLARI.map((a, i) => <span key={a.id}>{i > 0 && ' · '}<code>{`{${a.id}}`}</code> {a.ad}</span>)}. Verisi girilmemiş alan hiç yazılmaz.</p>
        {METIN_TURLERI.map((t) => <details key={t.id} className="mb-2 rounded-lg border border-krem-200 p-2"><summary className="cursor-pointer text-sm font-semibold text-lacivert">{t.ad}</summary>
          {(['kisa', 'ayrintili'] as const).map((s) => { const k = hazirAnahtar(t.id, s); return (
            <div key={s} className="mt-2"><div className="flex items-center justify-between"><span className="etiket">{s === 'kisa' ? 'Kısa' : 'Ayrıntılı'}</span>{settings.textOverrides[k] !== undefined && <button className="btn-ghost !py-0 text-xs" onClick={() => update((x) => { const o = { ...x.textOverrides }; delete o[k]; return { textOverrides: o } })}>Varsayılana dön</button>}</div>
              <TextArea className="!min-h-[120px] !text-xs" value={hazirHam(t.id, s, settings.textOverrides)} onChange={(v) => update((x) => ({ textOverrides: { ...x.textOverrides, [k]: v } }))} aria-label={`${t.ad} ${s === 'kisa' ? 'kısa' : 'ayrıntılı'} metin`} /></div>) })}
        </details>)}
      </div>
      <div className="kart p-4" data-testid="takdir-cumleleri"><h3 className="font-semibold text-lacivert">Hazır mütalaanın son cümlesi</h3>
        <p className="mb-2 text-xs text-gri">Dosya türü Giriş sayfasında seçilen mahkemeye göre belirlenir; kartlardaki her hazır mütalaa o türün cümlesiyle biter. Boş bırakılan türde cümle yazılmaz. Bilirkişinin kendi yazdığı mütalaalara dokunulmaz.</p>
        {TAKDIR_TURLERI.map((t) => { const k = takdirAnahtari(t.id); return (
          <div key={t.id} className="mt-2"><div className="flex items-center justify-between"><span className="etiket">{t.ad}</span>{settings.textOverrides[k] !== undefined && <button className="btn-ghost !py-0 text-xs" onClick={() => update((x) => { const o = { ...x.textOverrides }; delete o[k]; return { textOverrides: o } })}>Varsayılana dön</button>}</div>
            <TextArea className="!text-xs" rows={2} value={settings.textOverrides[k] ?? TAKDIR[t.id]} onChange={(v) => update((x) => ({ textOverrides: { ...x.textOverrides, [k]: v } }))} aria-label={`${t.ad} son cümlesi`} /></div>) })}
      </div>
      <h3 className="font-semibold text-lacivert">Rapora itiraz metni (rapor türüne göre)</h3>
      {lt.variants.map((v, vi) => (
        <div key={v} className="kart p-4"><h3 className="mb-2 font-semibold text-lacivert">{v}</h3>
          {lt.blocks[vi === 0 ? 1 : 0].paragraphs.map((p, i) => <TextArea key={i} className="mb-2 !min-h-[80px] !text-xs" value={settings.textOverrides[`legal.${vi}.${i}`] ?? p} onChange={(t) => update((s) => ({ textOverrides: { ...s.textOverrides, [`legal.${vi}.${i}`]: t } }))} />)}
        </div>
      ))}
    </div>
  )
}

function Meta({ settings, update }: P) {
  const m = REPORT_META as unknown as Record<string, string>
  const keys = ['firma', 'birimRapor', 'konu', 'dokNo', 'hazTarihi', 'isoBelge', 'revizyonNo', 'revizyonTarihi', 'klasorNo', 'arsivYeri', 'yenileyenRapor', 'yenileyen', 'onaylayan', 'altbilgiNotu']
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="kart grid gap-3 p-4 sm:grid-cols-2">{keys.map((k) => <Field key={k} label={k}><TextInput value={settings.reportMetaOverrides[k] ?? m[k] ?? ''} onChange={(v) => update((s) => ({ reportMetaOverrides: { ...s.reportMetaOverrides, [k]: v } }))} /></Field>)}</div>
      <div className="kart space-y-3 p-4"><h3 className="font-semibold text-lacivert">Logolar</h3>{['logo.jpg', 'logo-kucuk.jpg', 'tubir.png'].map((f) => <div key={f} className="flex items-center gap-3 text-xs"><img src={`/brand/${f}`} alt="" className="h-14 w-14 rounded bg-white object-contain p-1" /><div><div className="font-mono">{f}</div><div className="text-gri">public/brand/ — değiştirmek için dosyayı aynı adla yenileyin</div></div></div>)}</div>
    </div>
  )
}

/**
 * Numaralandırma: kartların başlığı önündeki görünen numaralar ("3.3.", "4.12."). Etkenin kimliği (ID) değişmez;
 * dosyalar ID'ye bağlıdır, numara yalnız görünümdür (kart başlığı, menü şeridi, rapor ve DOCX başlıkları).
 */
function Numaralandirma({ settings, update }: P) {
  const groups = effectiveGroups(settings)
  const [group, setGroup] = useState<string>('')
  const eff = useMemo(() => effectiveFactors(settings).filter((f) => !f.draft || settings.showDrafts), [settings])
  const pkg = useMemo(() => new Map([...ALL_FACTORS, ...settings.customFactors].map((f) => [f.id, f.displayCode])), [settings.customFactors])
  const dup = useMemo(() => { const m = new Map<string, number>(); for (const f of eff) { const k = `${f.group}|${(f.displayCode ?? '').trim()}`; if (f.displayCode?.trim()) m.set(k, (m.get(k) ?? 0) + 1) } return m }, [eff])
  const rows = eff.filter((f) => !group || f.group === group)
  const dupCount = [...dup.values()].filter((n) => n > 1).length
  const setCode = (id: string, v: string) => update((s) => {
    const o = { ...s.contentOverrides }
    const cur = { ...o[id] } as Partial<FactorDef>
    if (v === (pkg.get(id) ?? '')) delete cur.displayCode; else cur.displayCode = v
    if (Object.keys(cur).length) o[id] = cur; else delete o[id]
    return { contentOverrides: o }
  })
  return (
    <div className="space-y-3">
      <div className="kart space-y-2 p-4 text-sm">
        <p>Her etkenin değişmez bir <b>kimliği</b> (ör. <code>yol-elemanlari.yolun-tipi</code>) ve ekranda görünen bir <b>numarası</b> (ör. <code>2.5.1.</code>) vardır. Dosyalar kimliğe bağlıdır; numarayı değiştirmek mevcut dosyaları bozmaz, yalnız kart başlığındaki, menü şeridindeki, rapor ve DOCX başlıklarındaki numarayı değiştirir.</p>
        <p className="text-xs text-gri">Numaralar sol menüdeki bölüm numaralarıyla kendiliğinden verilir: 2. Yol ve Çevre Elemanları (2.x), 3. Araçlar (3.x; Araç Ek Tespitleri 3. bölümün devamı), 4. Sürücüler (4.x), 5. Yolcular (5.x), 6. Yayalar (6.x); taslak kartlar görünenlerden sonra numaralanır. Gerekirse bir kartın numarası burada elle değiştirilebilir (ör. 2.4, 4.12); bir numarayı düzeltince menüde, kartta ve raporda aynı numara görünür. Aynı bölümde tekrar eden numaralar kırmızıyla işaretlenir. Kartların sırası numaradan değil, Etken editöründeki "Sıra" alanından gelir.</p>
      </div>
      <div className="kart overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 bg-krem px-3 py-2">
          <Select options={groups.map((g) => ({ value: g.group, label: g.title }))} value={group} onChange={setGroup} placeholder="— tüm bölümler —" className="!w-72 !py-1 !text-xs" />
          {dupCount > 0 ? <Badge tone="kirmizi">{dupCount} tekrar eden numara</Badge> : <Badge tone="yesil">tekrar eden numara yok</Badge>}
          <span className="text-xs text-gri">{rows.length} etken</span>
        </div>
        <div className="scroll-thin max-h-[65vh] overflow-y-auto">
          <div className="tablo-kap"><table className="w-full text-xs"><thead className="sticky top-0 bg-white text-left text-gri"><tr><th className="px-3 py-1">Bölüm</th><th className="w-28 px-3 py-1">Paket no</th><th className="w-36 px-3 py-1">Görünen no</th><th className="px-3 py-1">Başlık</th><th className="px-3 py-1">Kimlik (ID)</th></tr></thead><tbody>
            {rows.map((f) => {
              const isDup = (dup.get(`${f.group}|${(f.displayCode ?? '').trim()}`) ?? 0) > 1
              const changed = settings.contentOverrides[f.id]?.displayCode !== undefined
              return <tr key={f.id} className="border-t border-krem-200">
                <td className="px-3 py-0.5 text-gri">{groupTitle(settings, f.group)}</td>
                <td className="px-3 py-0.5 font-mono text-gri">{pkg.get(f.id) || '—'}</td>
                <td className={`px-3 py-0.5 ${isDup ? 'bg-red-50' : changed ? 'bg-altin-100' : ''}`}><input className="input !px-1.5 !py-0.5 font-mono !text-xs" value={f.displayCode ?? ''} onChange={(e) => setCode(f.id, e.target.value)} /></td>
                <td className="px-3 py-0.5">{f.title}</td>
                <td className="px-3 py-0.5 font-mono text-[10px] text-gri">{f.id}</td>
              </tr>
            })}
          </tbody></table></div>
        </div>
      </div>
    </div>
  )
}

function Moduller({ settings, update }: P) {
  const checks = validateRegistry(settings.enabledModules, bilinenGirdiYollari())
  const onPack = async (f: File) => {
    try {
      const j = JSON.parse(await f.text()) as { id?: string; factors?: FactorDef[]; lists?: Record<string, string[]> }
      if (!j.factors && !j.lists) throw new Error('İçerik paketi factors[] veya lists{} içermeli')
      update((s) => ({ contentOverrides: { ...s.contentOverrides, ...Object.fromEntries((j.factors ?? []).map((x) => [x.id, { ...x, showInReport: true, draft: false }])) }, listOverrides: { ...s.listOverrides, ...(j.lists ?? {}) }, showDrafts: true }))
      alert(`Paket yüklendi: ${j.id ?? f.name} — ${j.factors?.length ?? 0} etken, ${Object.keys(j.lists ?? {}).length} liste.`)
    } catch (e) { alert(`Paket okunamadı: ${(e as Error).message}`) }
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3"><label className="btn-outline cursor-pointer">İçerik paketi yükle (.json)<input type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onPack(f) }} /></label><span className="text-xs text-gri">İçerik paketi (yalnız JSON): yeni etken grupları, listeler. Hesap modülleri kod + manifest ile derleme zamanında kaydedilir. Görünüm ve rapor anahtarları <b>Genel</b> sekmesinde.</span></div>
      {checks.map((c, i) => <div key={i} className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">{c.level}: {c.moduleId} — {c.message}</div>)}
      <div className="grid gap-3 lg:grid-cols-2">
        {MODULES.map((m) => {
          const on = settings.enabledModules.includes(m.id)
          return (
            <div key={m.id} className="kart p-4">
              <div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold text-lacivert">{m.name} <span className="font-mono text-xs text-gri">v{m.version}</span></h3><p className="text-xs text-gri">{m.description}</p></div>
                {m.status === 'gelistiriliyor' ? <Badge tone="altin">Modül geliştiriliyor</Badge> : <Toggle checked={on} onChange={(v) => update({ enabledModules: v ? [...settings.enabledModules, m.id] : settings.enabledModules.filter((x) => x !== m.id) })} label={on ? 'açık' : 'kapalı'} />}</div>
              <div className="mt-2 flex flex-wrap gap-1 text-[10px]">{m.inputs.map((i) => <Badge key={i.key} tone="gri">in: {i.from}{i.fallback ? ` (${i.fallback})` : ''}</Badge>)}{m.outputs.map((o) => <Badge key={o.key} tone="cam">out: {o.key}</Badge>)}{(m.hooks ?? []).map((h) => <Badge key={h.targetFactorId} tone="altin">hook: {h.targetFactorId}</Badge>)}</div>
              {(m.dependsOn ?? []).length > 0 && <div className="mt-1 text-[10px] text-gri">Bağımlılık: {m.dependsOn!.map((d) => `${d.id}@${d.version}`).join(', ')}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Surum({ settings, reset }: { settings: Settings; reset: () => void }) {
  const [a, setA] = useState<string>(''), [b, setB] = useState<string>('')
  const diff = useMemo(() => {
    if (!a || !b) return null
    const sa = settings.history.find((h) => h.version === a), sb = settings.history.find((h) => h.version === b)
    return sa && sb ? `v${sa.version} (#${sa.hash}) → v${sb.version} (#${sb.hash}): ${sb.note}` : null
  }, [a, b, settings.history])
  return (
    <div className="space-y-3">
      <div className="kart p-4"><div className="tablo-kap"><table className="w-full text-sm"><thead className="text-left text-xs uppercase tracking-wider text-gri"><tr><th>Sürüm</th><th>Hash</th><th>Tarih</th><th>Yayınlayan</th><th>Not ve değişiklikler</th></tr></thead><tbody>{[...settings.history].reverse().map((h) => <tr key={h.version + h.hash} className="border-t border-krem-200 align-top"><td className="py-1 font-mono">v{h.version}</td><td className="py-1 font-mono text-xs">#{h.hash}</td><td className="py-1 text-xs">{new Date(h.at).toLocaleString('tr-TR')}</td><td className="py-1 text-xs">{h.by ?? '—'}</td><td className="py-1"><div>{h.note}</div>{h.changes?.length ? <details className="mt-0.5 text-xs"><summary className="cursor-pointer text-gri">{h.changes.length} değişiklik</summary><ul className="mt-1 space-y-0.5">{h.changes.map((c) => <li key={c.key}><Badge tone={c.kind === 'eklendi' ? 'yesil' : c.kind === 'kaldırıldı' ? 'kirmizi' : 'altin'}>{c.kind}</Badge> {c.label}{c.not ? <span className="text-gri"> — {c.not}</span> : null}</li>)}</ul></details> : null}</td></tr>)}</tbody></table></div></div>
      <div className="kart flex flex-wrap items-center gap-3 p-4 text-sm"><span className="etiket">Fark</span><Select options={settings.history.map((h) => h.version)} value={a} onChange={setA} placeholder="eski" className="!w-32" /><span>→</span><Select options={settings.history.map((h) => h.version)} value={b} onChange={setB} placeholder="yeni" className="!w-32" />{diff && <span className="text-xs text-gri">{diff}</span>}</div>
      <div className="kart p-4 text-sm"><p className="text-gri">Her dosya oluşturulduğu andaki ayar hash'ini dondurur; eski dosya kendi sürümüyle gösterilir ve "yeni sürüme yükselt" seçeneği sunar (Giriş sayfası sürüm kutusu).</p><button className="btn-ghost mt-2 text-red-700" onClick={() => { if (confirm('Tüm ayar geçersiz kılmaları (etken düzenlemeleri, listeler, yeni etkenler…) taslakta silinsin mi? Yayınlayana kadar yalnız bu tarayıcıyı etkiler.')) reset() }}>Tüm ayarları paket varsayılanına döndür (taslak)</button></div>
    </div>
  )
}

function Tutarsizlik({ settings, update }: P) {
  const d = settings.duzeltmeler
  const toggles: Record<string, keyof typeof d> = { 'SIKLIK-ESLEME': 'siklikEslemesi', 'KACINMA-AM122': 'kurumAnlam', 'RK-ETIKET': 'rkEtiket', 'EKDOSYA-SORUMLU': 'ekDosyaIncelemeDurumu' }
  return (
    <div className="kart overflow-hidden">
      <div className="tablo-kap"><table className="w-full text-sm"><thead className="bg-krem text-left text-xs uppercase tracking-wider text-gri"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Kod</th><th className="px-3 py-2">Başlık</th><th className="px-3 py-2">Kaynaktaki durum</th><th className="px-3 py-2">Web / ayar</th><th className="px-3 py-2">Düzeltme</th></tr></thead><tbody>
        {INCONSISTENCIES.map((r) => <tr key={r.n} className="border-t border-krem-200 align-top text-xs"><td className="px-3 py-2">{r.n}</td><td className="px-3 py-2 font-mono">{r.code}</td><td className="px-3 py-2 font-medium">{r.title}</td><td className="px-3 py-2 text-gri">{r.excel}</td><td className="px-3 py-2">{r.web}</td><td className="px-3 py-2">{toggles[r.code] ? <Toggle checked={d[toggles[r.code]]} onChange={(v) => update({ duzeltmeler: { ...d, [toggles[r.code]]: v } })} label={d[toggles[r.code]] ? 'düzeltilmiş' : 'kaynaktaki gibi'} /> : r.code === 'DURUM-KURAL' ? <Toggle checked={!!settings.engine.statusProfileOverride} onChange={(v) => update({ engine: { ...settings.engine, statusProfileOverride: v ? 'birlesik' : null } })} label={settings.engine.statusProfileOverride ? 'birleşik' : 'kaynaktaki gibi'} /> : r.code === 'KAZADA-BOSLUK' ? <Toggle checked={settings.engine.renderMode === 'okunur'} onChange={(v) => update({ engine: { ...settings.engine, renderMode: v ? 'okunur' : 'excel' } })} label={settings.engine.renderMode === 'okunur' ? 'okunur' : 'kaynaktaki gibi'} /> : <span className="text-gri">{r.fixed ? 'webde yapısal olarak giderildi' : '—'}</span>}</td></tr>)}
      </tbody></table></div>
      <p className="p-3 text-xs text-gri">Her satır, kaynak içerikte bulunan bir hatayı ve uygulamanın bunu nasıl ele aldığını gösterir. Düzeltme anahtarları ürün sahibi kararına bağlıdır; varsayılan, kaynaktaki davranışı korumaktır. (Varsayılan ayarlar: {JSON.stringify(DEFAULT_SETTINGS.duzeltmeler)})</p>
    </div>
  )
}
