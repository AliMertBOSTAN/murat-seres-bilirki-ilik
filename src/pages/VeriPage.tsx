/**
 * Ana Veri Girişi (Grş 1, v2 düzeni). Etiketler 'Bil List' numaralı listesinden gelir (content/core/input-fields.json);
 * bölümler Excel'deki sırayla: Taraflar · 1. Kaza yer ve zamanı · 2–3. Gün, hava, yol elemanları · 4. Sürücüler · 5. Araçlar · 6. Yayalar · 7. Yolcular.
 * Yeni Excel'de bulunmayan v1 alanları (plaka, hız, oluş şekli…) EK_GRUPLAR'daki başlıklı gruplarda her zaman görünür: önemli olanlar sekmenin başında, ötekiler ana alanlardan hemen sonra.
 */
import { KemerFormu } from '@/modules/emniyet-kemeri/ui'
import { HasarFormu } from '@/modules/arac-hasar/ui'
import { FizyoFormu } from '@/modules/surucu-fizyo/ui'
import { AracSurucusu, SurucununAraci } from '@/components/AracSurucusu'
import { EK_GRUPLAR, KAYIT_BILGISI_ALANLARI } from '@/lib/veriTablolari'
import { alanListesi, girdiSecenekleri } from '@/lib/listeKatalogu'
import { ListeBaglantisi } from '@/components/ListeBaglantisi'
import { BIRLESEN_ALANLAR } from '@/model/case'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { veriGirisiMi } from '@/lib/yetki'
import { tutanakMi } from '@/lib/raporTuru'
import { tutanakDisiAlan } from '@/lib/tutanak'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { kosulSecimEslesir } from '@/engine/selectors'
import { isaretlenebilir } from '@/engine/etkili'
import { AranmaKutusu } from '@/components/AranmaDurumu'
import { CokluSecim } from '@/ui/CokluSecim'
import { coklaParcala, COKLU_AYRAC } from '@/engine/st02'
import { GfhVeriGirisi } from '@/modules/gorus-fren-hiz/ui'
import { IzVeriGirisi } from '@/modules/iz-analizi/ui'
import { IZ_MODUL_ID } from '@/modules/iz-analizi/ayar'
import { izVerisi } from '@/modules/iz-analizi/compute'
import { GunesAracGirisi, GunesKonumGirisi } from '@/modules/gunes-etkenligi/VeriGirisi'
import { AynaVeriGirisi } from '@/modules/ayna/ui'
import { KavsakAracGirisi, KavsakDosyaGirisi, KavsakYayaGirisi } from '@/modules/kavsak/ui'
import { IrVeriGirisi, KgmKaraNoktaGirisi } from '@/modules/istatistik-risk/ui'
import { EgimTahmini } from '@/components/EgimTahmini'
import { KazaYeriGirisi } from '@/components/adres/KazaYeriGirisi'
import { MarkaRenkTipGirisi } from '@/components/MarkaRenkTipGirisi'
import { tamAdresBirlestir } from '@/engine/adres'
import { listItems, PARTY_LABELS, INPUT_FIELDS, FACTOR_BY_ID } from '@/content'
import { getPath } from '@/engine/path'
import { weekdayTR, formatDateTR, formatTimeTR } from '@/engine/excel-compat'
import { Field, TextInput, ComboInput, Select, Tabs, PageHeader, Badge, Segmented, Bilgi } from '@/ui/primitives'
import { alanAciklamasi } from '@/content/alanAciklamalari'
import { alanEtiketi, cumleDuzeni } from '@/content/alanEtiketleri'
import { numarasiz } from '@/lib/etiket'
import { ENTITY_KINDS, type EntityKind } from '@/model/case'

interface FieldDef { row: number; path: string; kind: string; section: string; label: string; labelFromV1?: boolean; listId: string | null; options: string[] | null; st02FactorId?: string | null; entityCols?: string[] | null }
interface LegacyDef { path: string; section: string; v1Row: number; label: string; listId: string | null; localOptions: string[] | null; kind: string }
const FIELDS = INPUT_FIELDS.grs1 as FieldDef[]
const LEGACY = INPUT_FIELDS.legacy as LegacyDef[]
const SECTIONS = INPUT_FIELDS.sections as { id: string; title: string; excelHeader: string; rows: number[] }[]
const YER_ZAMAN_EK = INPUT_FIELDS.yerZamanEkEtiketleri as Record<string, string>
/** Birden fazla kişi girilebilen taraf etiketleri */
const TARAF_RE = /MAĞDUR|KATILAN|VEKİL|SANIK|DAVACI|DAVALI|ŞÜPHELİ|ALACAKLI|BORÇLU/i
const SECTION_KIND: Record<string, EntityKind | undefined> = { suruculer: 'suruculer', araclar: 'araclar', yayalar: 'yayalar', yolcular: 'yolcular' }
const ENTITY_COL = (f: { entityCols?: string[] | null }, idx: number) => f.entityCols?.[idx] ?? ['D', 'E', 'F'][idx] ?? 'D'

/** Yapısal adres bloğunda (KazaYeriGirisi) gösterilen alanlar; blok dosya.il satırının yerinde durur */
/** Eski şablondan kalan "ek bilgiler": yeni sorularla aynı işi gören alanlar gösterilmez (veri silinmez). */
const EK_GIZLI = new Set([
  'yolCevre.yatayDikeyEgim', // 3.13 / 3.14
  'yolEkipman.isikliSesliIsaret', // 3.16
  'yolEkipman.yolAydinlatmasi', // 3.21
  'yolEkipman.goruseEngelCisim', // 3.17 / 3.36
  'yolEkipman.yoldaCalisma', 'yolEkipman.yoldaCalismaIsaretleme', // 3.18 / 3.19
  'araclar[].aracNo', // araç sırası sekmeden gelir
  'yolcular[].adi', // 7.1
])
/** "10.1. OLUŞ ŞEKLİNE GÖRE KAZA TÜRLERİ" → "OLUŞ ŞEKLİNE GÖRE KAZA TÜRLERİ" (eski numaralar yeni numaralarla karışmasın) */
// Başlık biçimi: src/content/alanEtiketleri.ts (numarasız, cümle düzeni, yazım düzeltmeli)
/** Yan yana gösterilen alan çiftleri (ilk alanın yerinde ikisi birlikte): 3.1 Yolun sınıfı (idari) | 3.3 Yolun tipi */
const YAN_YANA: Record<string, string> = { 'yolCevre.yolSinifi': 'yolCevre.yolTipi' }
const YAN_YANA_IKINCI = new Set(Object.values(YAN_YANA))
/** Birden çok seçenek seçilebilen alanlar: değer "A; B; C" metni olarak saklanır (kart her parçayı ayrı sınıflar). */
const COKLU_SECIMLI = new Set(['yolCevre.havaDurumu'])
/** Yalnız listeden seçilen alanlar (serbest yazı yok; liste Ayarlar › Listeler'den düzenlenir) */
const LISTEDEN_SECIM = new Set(['suruculer[].belgeDurumu', 'suruculer[].cinsiyet', 'yayalar[].cinsiyet', 'yolcular[].cinsiyet'])
const MRT_YOLU = 'araclar[].markaRenkTip'
const ADRES_BLOGU = new Set(['dosya.ilce', 'kazaYeri.mahalle', 'kazaYeri.adres'])
const INPUT_LABELS_V: Record<string, string> = Object.fromEntries((INPUT_FIELDS as unknown as { grs1: { path: string; label: string }[] }).grs1.map((x) => [x.path, x.label]))

/** Alan + "Arandı / Aranmadı" anahtarı + "Etkili olabilir" işareti (taraf bilgileri hariç). İşaretli alan sarı çerçeveyle vurgulanır.
 *  Hesaplanan alanlarda (gün adı, saat yansıması) girdi olmadığından anahtar yoktur. */
function AlanKutusu({ f, path, kilitsiz, children }: { f: { path: string; kind?: string }; path: string; kilitsiz?: boolean; children: React.ReactNode }) {
  const on = useCaseStore((s) => (s.caseData.etkili ?? []).includes(path) && !(s.caseData.aranmadi ?? []).includes(path))
  const tutanak = useCaseStore((s) => tutanakMi(s.caseData))
  const cls = [on && !tutanak ? '-m-1.5 rounded-lg border border-amber-400 bg-amber-50/60 p-1.5' : '', COKLU_SECIMLI.has(f.path) ? 'sm:col-span-2' : ''].filter(Boolean).join(' ') || undefined
  if (f.kind === 'derived' || f.kind === 'mirror') return <div id={`alan-${f.path}`} className={cls}>{children}</div>
  return <AranmaKutusu id={`alan-${f.path}`} className={cls} path={path} etkili={!tutanak && isaretlenebilir(f.path)} kilitsiz={kilitsiz}>{children}</AranmaKutusu>
}

/** Virgüllü / birimli yazılabilen araç ölçüleri; sayı kutusu bu yazımları boş gösterirdi (engine/aracOlcu okur) */
const OLCU = /^araclar\[\d+\]\.(hiz|frenUzunlugu)$/

export function VeriPage() {
  const c = useCaseStore((s) => s.caseData)
  const setField = useCaseStore((s) => s.setField)
  const addEntity = useCaseStore((s) => s.addEntity)
  const removeEntity = useCaseStore((s) => s.removeEntity)
  const settings = useSettingsStore((s) => s.settings)
  // Veri girişi rolü: analiz kartlarına bağlantı yok; sonraki adım Bilirkişiye Ata
  const veriGirisi = veriGirisiMi(useAuthStore((s) => s.user))
  // Kaza tutanağı: taraflar ve görevlendirme sekmesi (rapora çevrilince açılır) ve kusur alanları yok; hesap modülleri isteğe bağlı (girilmiş veri silinmez)
  const tutanak = tutanakMi(c)
  const limit = settings.entityLimit
  const loc = useLocation()
  const [seciliTab, setTab] = useState<string>('taraflar')
  const tab = tutanak && seciliTab === 'taraflar' ? 'yer-zaman' : seciliTab
  const [entityIdx, setEntityIdx] = useState<Record<EntityKind, number>>({ araclar: 0, suruculer: 0, yayalar: 0, yolcular: 0 })
  const profilAc = useCaseStore((s) => s.profilSihirbaziAc)
  const izAcik = settings.enabledModules.includes(IZ_MODUL_ID)

  useEffect(() => {
    const h = decodeURIComponent(loc.hash.replace('#', ''))
    if (!h) return
    const base = h.replace(/^alan-/, '').replace(/\[\d+\]/, '[]')
    // Görüş – Fren izi – Hız modül alanları Sürücüler sekmesindedir
    if (base === 'kazaYeri.konum' || base.startsWith('kazaYeri.konum.') || base === 'kazaYeri.caddeSokak' || base === 'kazaYeri.noKmMevki') {
      setTab('yer-zaman')
      setTimeout(() => document.getElementById(base.startsWith('kazaYeri.konum') ? 'alan-kazaYeri.konum' : `alan-${base}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
      return
    }
    // İz Analizi kayıtları ayrı "İzler" sekmesinde
    if (h === 'iz-veri') {
      setTab('izler')
      setTimeout(() => document.getElementById('iz-veri')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
      return
    }
    // KGM kara nokta sorusu ana alanlarda (İstatistik ve Risk kutusunun dışında)
    if (base === 'istatistik.risk.kgmKaraNokta' || base === 'istatistik.risk.kgmKaraNoktaBelge') {
      setTab('yer-zaman')
      setTimeout(() => document.getElementById(`alan-${base}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
      return
    }
    if (h === 'gunes-konum' || h === 'gunes-arac' || h === 'ir-veri' || base.startsWith('istatistik.risk.')) {
      setTab(h === 'gunes-arac' ? 'araclar' : 'yer-zaman')
      setTimeout(() => document.getElementById(h)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
      return
    }
    // Ayna Görüş Analizi alanları Araçlar sekmesindedir
    if (h === 'ayna-veri' || base.startsWith('araclar[].ayna.')) {
      setTab('araclar')
      const mm = /\[(\d+)\]/.exec(h)
      if (mm) setEntityIdx((p) => ({ ...p, araclar: +mm[1] }))
      setTimeout(() => document.getElementById(h === 'ayna-veri' ? 'ayna-veri' : `alan-${base}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
      return
    }
    if (h === 'hasar-veri') {
      setTab('araclar')
      setTimeout(() => document.getElementById(h)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
      return
    }
    if (h === 'kavsak-veri' || h === 'kavsak-arac' || h === 'kavsak-yaya' || base.startsWith('modules.kavsak.') || base.startsWith('araclar[].kavsak.') || base.startsWith('yayalar[].kavsak.')) {
      const hedef = h === 'kavsak-arac' || base.startsWith('araclar[]') ? 'araclar' : h === 'kavsak-yaya' || base.startsWith('yayalar[]') ? 'yayalar' : 'yol-cevre'
      setTab(hedef)
      const mm = /\[(\d+)\]/.exec(h)
      if (mm && hedef !== 'yol-cevre') setEntityIdx((p) => ({ ...p, [hedef]: +mm[1] }))
      setTimeout(() => document.getElementById(h.startsWith('kavsak-') ? h : `alan-${base}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
      return
    }
    if (base === 'araclar[].surucu') {
      setTab('araclar')
      setEntityIdx((p) => ({ ...p, araclar: Number(/\[(\d+)\]/.exec(h)?.[1] ?? 0) }))
      setTimeout(() => document.getElementById(`alan-${base}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
      return
    }
    if (h === 'gfh-veri' || base.startsWith('suruculer[].gfh.')) {
      setTab('suruculer')
      const mm = /\[(\d+)\]/.exec(h)
      if (mm) setEntityIdx((p) => ({ ...p, suruculer: +mm[1] }))
      setTimeout(() => document.getElementById(h === 'gfh-veri' ? 'gfh-veri' : `alan-${base}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
      return
    }
    const f = FIELDS.find((x) => x.path === base) ?? LEGACY.find((x) => x.path === base)
    const m = /\[(\d+)\]/.exec(h)
    if (f) {
      setTab(f.section)
      const ek = ENTITY_KINDS.find((k) => f.path.startsWith(k.kind))
      if (ek && m) setEntityIdx((p) => ({ ...p, [ek.kind]: +m[1] }))
      setTimeout(() => document.getElementById(`alan-${f.path}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
    }
  }, [loc.hash]) // eslint-disable-line react-hooks/exhaustive-deps

  const labelSet = useMemo(() => {
    const sets = (PARTY_LABELS as { sets: { id: string; title: string; labels: string[] }[] }).sets
    return sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza')) ?? sets[0]
  }, [c.dosya.dosyaTuru])

  const section = SECTIONS.find((s) => s.id === tab) ?? SECTIONS[0]
  const kind = SECTION_KIND[tab]
  const entityKind = ENTITY_KINDS.find((k) => k.kind === kind)
  // Birleşen alanlar (19.12.2026): ayna alan (Saat / dakika tekrarı) ve başka alana katılan alanlar gösterilmez
  const rows = FIELDS.filter((f) => f.section === section.id && f.kind !== 'mirror' && !BIRLESEN_ALANLAR[f.path] && !(tutanak && tutanakDisiAlan(f.path)))
  const legacyRows = LEGACY.filter((f) => f.section === section.id && !EK_GIZLI.has(f.path) && !KAYIT_BILGISI_ALANLARI.includes(f.path))
  const idx = entityKind ? entityIdx[entityKind.kind] : 0

  const renderField = (f: { path: string; kind: string; label: string; listId: string | null; options?: string[] | null; localOptions?: string[] | null; row?: number; v1Row?: number; entityCols?: string[] | null; st02FactorId?: string | null }, path: string, legacy = false) => {
    const value = getPath(c, path) as string | number | undefined
    const set = (v: unknown) => setField(path, v)
    // Ham etiket (taraf türü / tarih tanıma için) ve ekranda gösterilen tek biçimli başlık
    let ham = f.label || path.split('.').pop() || ''
    const bilgi = alanAciklamasi(f.path)
    const slot = /^taraflar\.slot(\d+)$/.exec(path)
    if (slot) ham = labelSet.labels[+slot[1] - 1] || ham
    const label = slot ? cumleDuzeni(ham) : alanEtiketi(f.path, ham)
    const col = f.kind === 'scalar' || f.kind === 'derived' || f.kind === 'mirror' ? 'D' : ENTITY_COL(f, Number(/\[(\d+)\]/.exec(path)?.[1] ?? 0))
    const source = legacy ? `Tanım ek alanı (satır ${f.v1Row})` : f.row ? `Grş 1!${col}${f.row}` : undefined
    // Taraflar: tarih alanları takvimden; taraf alanlarına "+" ile birden fazla kişi
    if (slot) {
      if (/TARİH/i.test(ham)) return <Field label={label} bilgi={bilgi} source={source}><TextInput type="date" value={String(value ?? '').slice(0, 10)} onChange={set} /></Field>
      if (TARAF_RE.test(ham)) {
        const ekPath = `${path}_ek`
        const ekler = (getPath(c, ekPath) as string[] | undefined) ?? []
        const setEk = (arr: string[]) => setField(ekPath, arr)
        return (
          <Field label={<span className="inline-flex items-center gap-1.5">{label}<button type="button" className="relative inline-flex h-7 w-7 items-center justify-center rounded-full bg-camgobegi text-base font-bold leading-none text-white after:absolute after:-inset-2 after:content-[''] hover:bg-lacivert sm:h-4 sm:w-4 sm:text-[11px] sm:after:hidden" title={`Birden fazla ${label.toLocaleLowerCase('tr-TR')} ekle`} onClick={() => setEk([...ekler, ''])}>+</button></span>} source={source}>
            <TextInput value={value ?? ''} onChange={set} placeholder={`1. ${label.toLocaleLowerCase('tr-TR')}`} />
            {ekler.map((v, i) => (
              <div key={i} className="mt-1.5 flex gap-1">
                <TextInput value={v} onChange={(t) => setEk(ekler.map((x, j) => (j === i ? t : x)))} placeholder={`${i + 2}. ${label.toLocaleLowerCase('tr-TR')}`} />
                <button type="button" className="btn-ghost !px-2 !py-1 text-xs text-red-700 max-sm:min-w-11 max-sm:justify-center" title="Kaldır" aria-label="Kaldır" onClick={() => setEk(ekler.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
          </Field>
        )
      }
    }
    if (f.kind === 'derived') return <Field label={label} bilgi={bilgi} source={source}><div className="input bg-krem">{weekdayTR(c.kazaYeri.tarih) || '—'}</div></Field>
    if (f.kind === 'mirror') return <Field label={label} bilgi={bilgi} source={source} hint="Kaza Yer ve Zamanı sekmesindeki Saat / dakika alanından kendiliğinden gelir."><div className="input bg-krem">{formatTimeTR(c.kazaYeri.saat) || '—'}</div></Field>
    if (path === 'kazaYeri.tamAdres') {
      const oneri = tamAdresBirlestir({ il: c.dosya.il, ilce: c.dosya.ilce, mahalle: c.dosya.mahalle || c.kazaYeri.mahalle, adres: c.kazaYeri.adres })
      return <Field label={label} bilgi={bilgi} source={source} hint={oneri && oneri !== String(value ?? '') ? <>Öneri: {oneri} · <button type="button" className="text-camgobegi hover:underline" onClick={() => set(oneri)}>Bileşenlerden doldur</button></> : undefined}><TextInput value={value ?? ''} onChange={set} /></Field>
    }
    if (path === 'bilirkisi.ad') return <Field label={label} bilgi={bilgi} source={source} hint="Boş bırakılırsa Giriş sayfasındaki personel adı kullanılır."><ComboInput options={listItems('personel', settings.listOverrides)} value={value ?? ''} onChange={set} placeholder={c.dosya.personel ?? ''} /></Field>
    if (path === 'kazaYeri.tarih') return <Field label={label} bilgi={bilgi} source={source} hint={formatDateTR(c.kazaYeri.tarih)}><TextInput type="date" value={String(value ?? '').slice(0, 10)} onChange={set} /></Field>
    if (path === 'kazaYeri.saat' || /^istatistik\.saatler\./.test(path)) return <Field label={label} bilgi={bilgi} source={source}><TextInput type="time" value={String(value ?? '').slice(0, 5)} onChange={set} /></Field>
    if (/dogumTarihi|Bitis$|fenniMuayene/i.test(path)) return <Field label={label} bilgi={bilgi} source={source}><TextInput type="date" value={String(value ?? '').slice(0, 10)} onChange={set} /></Field>
    const options = girdiSecenekleri({ ...f, st02FactorId: f.st02FactorId ?? null }, settings)
    const liste = alanListesi({ ...f, st02FactorId: f.st02FactorId ?? null })
    const st02 = f.st02FactorId ? FACTOR_BY_ID.get(f.st02FactorId) : undefined
    // Seçime bağlı alan (ör. Düz yol / Eğimli yol / Virajlı yol): yalnız üst alandaki seçim gerektiriyorsa açılır
    if (st02?.kosul) {
      const ust = FACTOR_BY_ID.get(st02.kosul.ebeveyn)
      const ustYol = (ust?.valueSource as { path?: string } | undefined)?.path
      const ustDeger = ustYol ? getPath(c, ustYol) : undefined
      if (ustYol && !kosulSecimEslesir(st02, ustDeger)) {
        return <Field label={label} bilgi={bilgi} source={source} hint={<>Yalnız <a className="text-camgobegi hover:underline" href={`#${ustYol}`}>{INPUT_LABELS_V[ustYol] ? alanEtiketi(ustYol, INPUT_LABELS_V[ustYol]) : ust?.title}</a> alanında "{st02.kosul.siniflar.join(' / ')}" (ya da birleşik yapı) seçilince açılır.</>}>
          <div className="rounded-md border border-dashed border-krem-200 px-2 py-1.5 text-xs italic text-gri">{ustDeger ? `Üst seçim: ${String(ustDeger)} — bu alan gerekmiyor` : 'Üst seçim yapılmadı'}{value ? ` (kayıtlı değer korunuyor: ${String(value)})` : ''}</div>
        </Field>
      }
    }
    const hint = st02 && !veriGirisi && !tutanak ? <span>İnceleme kartı: <a className="text-camgobegi hover:underline" href={`/analiz/${st02.group === 'arac-st02' ? `grup/arac-st02/${idx + 1}` : 'yol-elemanlari'}#kart-${st02.id}-${idx}`}>{st02.displayCode ? `${st02.displayCode.replace(/\.$/, '')} ` : ''}{cumleDuzeni(numarasiz(st02.title))}</a></span> : undefined
    if (f.listId === 'inceleme-durumu' || f.listId === 'tanim-d23-d32' || f.listId === 'tanim-d23-d30') return <Field label={label} bilgi={bilgi} source={source} hint={hint}><Segmented options={listItems('inceleme-durumu', settings.listOverrides)} value={String(value ?? '')} onChange={set} size="xs" /></Field>
    if (COKLU_SECIMLI.has(f.path) && options.length > 0) {
      // ST-02 sınıf kodları (ÇEV-01.04 …): eski dosyalarda kod olarak saklanmış değer de işaretli görünür
      const items = options.map((o) => ({ kod: '', metin: String(o) }))
      const kodlar = st02?.st02?.siniflar ?? []
      const metne = (v: string) => kodlar.find((x) => x.kod && x.kod === v)?.ad ?? v
      const secili = coklaParcala(value).map(metne)
      // Field bir <label>; iç içe label kutucuk tıklamasını bozar → başlık ayrı
      return (
        <div>
          <span className="mb-1 flex items-baseline justify-between gap-2"><span className="inline-flex items-center gap-1 text-xs font-semibold text-lacivert">{label}{bilgi && <Bilgi>{bilgi}</Bilgi>}<ListeBaglantisi liste={liste} /></span>{settings.showExcelRefs && <span className="font-mono text-[10px] text-gri">{source} · çoklu seçim</span>}</span>
          <div className="rounded-md border border-krem-200 bg-white p-2" data-testid="coklu-secim" data-path={path}>
            <CokluSecim items={items} value={secili} cols={2} placeholder="Listede yoksa yazın…" unitLabel="seçili"
              onChange={(list) => { const t = [...new Set(list.map(metne))]; set(t.length ? t.join(COKLU_AYRAC) : undefined) }} />
          </div>
          <span className="mt-1 block text-[11px] text-gri">Birden çok koşul seçilebilir (ör. yağmur + kar + sis).{hint ? <> · {hint}</> : null}</span>
        </div>
      )
    }
    if (options.length > 0 && LISTEDEN_SECIM.has(f.path)) return <Field liste={liste} label={label} bilgi={bilgi} source={source} hint={hint}><Select options={options.map(String)} value={value ?? ''} onChange={(v) => set(v || undefined)} aria-label={label} /></Field>
    if (options.length > 0) return <Field liste={liste} label={label} bilgi={bilgi} source={`${source}${f.listId ? ' ← ' + f.listId : st02 ? ' ← Tanım bloğu' : ''}`} hint={hint}><ComboInput options={options} value={value ?? ''} onChange={set} /></Field>
    return <Field label={label} bilgi={bilgi} source={source} hint={hint}><TextInput value={value ?? ''} onChange={set} inputMode={OLCU.test(path) ? 'decimal' : undefined} type={!OLCU.test(path) && /modelYili|motorGucu|azamiHiz|daireNo|yolcuAdedi|belgeNo|boy$|kilo$/i.test(path) ? 'number' : 'text'} /></Field>
  }

  const withIdx = (path: string) => (entityKind ? path.replace('[]', `[${idx}]`) : path)

  /** Araçlar sekmesinin ilk kutusu: plaka, marka, model yılı (kayıt bilgileri) ile renk ve tip */
  const markaFormu = () => {
    const f = rows.find((x) => x.path === MRT_YOLU), p = LEGACY.find((x) => x.path === 'araclar[].plaka')
    if (!f) return null
    return <div className="mb-5"><AlanKutusu f={f} path={withIdx(f.path)} kilitsiz><MarkaRenkTipGirisi idx={idx} label={alanEtiketi(f.path, f.label)} source={settings.showExcelRefs ? `Grş 1!${ENTITY_COL(f, idx)}${f.row} ← ST.02 vtbn1 (5.1 / 5.2 / 5.3)` : undefined}
      plaka={p && <AlanKutusu f={p} path={withIdx(p.path)}>{renderField(p, withIdx(p.path), true)}</AlanKutusu>} /></AlanKutusu></div>
  }
  const ekGruplari = (basta: boolean) => {
    if (tab === 'yer-zaman') return null
    const gruplar = EK_GRUPLAR.filter((g) => g.sekme === tab && !!g.basta === basta).map((g) => ({ ...g, rows: g.alanlar.flatMap((p) => legacyRows.filter((f) => f.path === p)) }))
    const kalan = basta ? [] : legacyRows.filter((f) => !EK_GRUPLAR.some((g) => g.alanlar.includes(f.path)))
    return [...gruplar, ...(kalan.length ? [{ id: 'ek-bilgiler', baslik: 'Ek bilgiler', rows: kalan }] : [])].filter((g) => g.rows.length).map((g) => (
      <section key={g.id} className={`rounded-lg border border-krem-200 p-3 ${basta ? 'mb-5' : 'mt-5'}`} data-testid={g.id} aria-label={g.baslik}>
        <div className="etiket mb-2">{g.baslik}</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {g.rows.map((f) => <AlanKutusu key={f.path} f={f} path={withIdx(f.path)}>{renderField(f, withIdx(f.path), true)}</AlanKutusu>)}
        </div>
      </section>
    ))
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Ana Veri Girişi" subtitle={<>Kazaya ait bilgileri sekmeler hâlinde girin: {tutanak ? '' : 'taraflar, '}yer ve zaman, gün / hava / yol, sürücüler, araçlar, yayalar, yolcular. Yeni bir dosyada önce <b>Kaza Profili</b>'ni doldurun: araç ve kişileri hazırlar, bu kazada gerekmeyen kutucukları kapatır. Başlıkların yanındaki <b>i</b> işaretine gelince o maddenin ne olduğu görünür; dosyada bulunmayan bir bilgi için kutucuğun altındaki anahtarı <b>Aranmadı</b> yapın.</>} next={tutanak ? { to: '/rapor/onizleme', label: 'Tutanak Önizleme' } : veriGirisi ? { to: '/atama', label: 'Bilirkişiye Ata' } : { to: '/rapor/aciklamalar', label: 'Açıklamalar' }}
        actions={<><Link to="/dosya/ekler" className="btn-outline !py-1 text-xs" title="Olay yeri fotoğrafları, kroki, tutanak">Fotoğraflar · Ekler{c.ekler?.length ? ` (${c.ekler.length})` : ''}</Link><button type="button" className="btn-primary !py-1 text-xs" data-testid="kaza-profili-ac" onClick={() => profilAc(true)} title="Birkaç soruyla araç / kişi sayısını hazırlar, gerekmeyen kutucukları Aranmadı yapar">Kaza Profili{c.kazaProfili ? ' ✓' : ''}</button></>} />
      <Tabs tabs={[...SECTIONS.filter((s) => !tutanak || s.id !== 'taraflar').map((s) => ({ id: s.id, label: numarasiz(s.title), count: SECTION_KIND[s.id] ? c[SECTION_KIND[s.id]!].length : undefined })), ...(izAcik ? [{ id: 'izler', label: 'İzler', count: izVerisi(c).izler.length }] : [])]} value={tab} onChange={setTab} />
      {tab === 'izler' ? <div className="kart mt-4 p-5"><IzVeriGirisi /></div> : <div className="kart mt-4 p-5">
        {tab === 'taraflar' && <div className="mb-4 flex items-center gap-2 text-xs text-gri">Etiket seti: <Badge tone="altin">{labelSet.title}</Badge> <span>(Giriş sayfasındaki dosya türüne göre: ceza, hukuk, savcılık, icra)</span></div>}
        {entityKind && (
          <div className="mb-4 flex flex-wrap items-center gap-2" data-rehber="varlik-secimi">
            <span className="etiket">{entityKind.title}</span>
            <div className="seg">
              {c[entityKind.kind].map((_, i) => <button key={i} aria-pressed={idx === i} onClick={() => setEntityIdx((p) => ({ ...p, [entityKind.kind]: i }))}>{i + 1}. {entityKind.singular}</button>)}
            </div>
            <button className="btn-outline !py-1 text-xs" disabled={c[entityKind.kind].length >= limit} onClick={() => { addEntity(entityKind.kind); setEntityIdx((p) => ({ ...p, [entityKind.kind]: c[entityKind.kind].length })) }}>+ Ekle</button>
            {c[entityKind.kind].length > 0 && <button className="btn-ghost !py-1 text-xs text-red-700" onClick={() => { removeEntity(entityKind.kind, idx); setEntityIdx((p) => ({ ...p, [entityKind.kind]: 0 })) }}>Sil</button>}
            <span className="text-[11px] text-gri">en fazla {limit} kayıt · her {entityKind.singular.toLocaleLowerCase('tr-TR')} için bilgileri ayrı girin</span>
          </div>
        )}
        {entityKind && c[entityKind.kind].length === 0 ? <p className="text-sm text-gri">Henüz {entityKind.singular.toLocaleLowerCase('tr-TR')} yok. "+ Ekle" ile başlayın.</p> : (
          <>
            {tab === 'suruculer' && <SurucununAraci idx={idx} />}
            {tab === 'araclar' && <AracSurucusu idx={idx} />}
            {markaFormu()}
            {ekGruplari(true)}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rows.filter((f) => f.kind !== 'header' && f.path && !ADRES_BLOGU.has(f.path) && !YAN_YANA_IKINCI.has(f.path) && f.path !== MRT_YOLU).map((f) => YAN_YANA[f.path]
                // 3.1 Yolun sınıfı | 3.3 Yolun tipi yan yana (iki sütun)
                ? (() => { const g = rows.find((x) => x.path === YAN_YANA[f.path]); return (
                    <div key={f.path} className="grid gap-4 sm:col-span-2 sm:grid-cols-2" data-testid={`yan-yana-${f.path}`}>
                      <AlanKutusu f={f} path={withIdx(f.path)}>{renderField(f, withIdx(f.path))}</AlanKutusu>
                      {g && <AlanKutusu f={g} path={withIdx(g.path)}>{renderField(g, withIdx(g.path))}</AlanKutusu>}
                    </div>) })()
                : f.path === 'dosya.il'
                ? <KazaYeriGirisi key="kaza-yeri-adres" kutu={(p, node) => <AlanKutusu f={{ path: p }} path={p}>{node}</AlanKutusu>} />
                : f.path === 'guzergah.dikey'
                  ? <Fragment key={f.path}><AlanKutusu f={f} path={f.path}>{renderField(f, f.path)}</AlanKutusu><div className="sm:col-span-2 lg:col-span-3"><EgimTahmini /></div></Fragment>
                : <AlanKutusu key={f.path} f={f} path={withIdx(f.path)}>{renderField(f, withIdx(f.path))}</AlanKutusu>)}
            </div>
            {ekGruplari(false)}
            {/* Hesap modüllerinin girdileri (kaza tutanağında da açık, isteğe bağlı) */}
            {tab === 'yer-zaman' && <KgmKaraNoktaGirisi />}
            {tab === 'suruculer' && <GfhVeriGirisi idx={idx} />}
            {tab === 'suruculer' && <FizyoFormu key={`fizyo-${idx}`} idx={idx} />}
            {(tab === 'suruculer' || tab === 'yolcular') && <KemerFormu key={`${tab}-${idx}`} tur={tab} idx={idx} />}
            {tab === 'yer-zaman' && <GunesKonumGirisi />}
            {tab === 'yer-zaman' && <IrVeriGirisi />}
            {tab === 'araclar' && <HasarFormu key={`hasar-${idx}`} idx={idx} />}
            {tab === 'araclar' && <GunesAracGirisi idx={idx} />}
            {tab === 'araclar' && <AynaVeriGirisi idx={idx} />}
            {tab === 'araclar' && <KavsakAracGirisi idx={idx} />}
            {tab === 'yayalar' && <KavsakYayaGirisi idx={idx} />}
            {tab === 'yol-cevre' && <KavsakDosyaGirisi />}
            {tab === 'yer-zaman' && (
              <div className="mt-5">
                <div className="etiket mb-2">Yerleşim ve hız sınırı</div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {legacyRows.map((f) => <AlanKutusu key={f.path} f={f} path={f.path}>{renderField({ ...f, label: YER_ZAMAN_EK[`K${52 + ['kazaYeri.yerlesim', 'kazaYeri.azamiHiz', 'kazaYeri.azamiHizOnerisi'].indexOf(f.path)}`] || f.label }, f.path, true)}</AlanKutusu>)}
                </div>
              </div>
            )}
          </>
        )}
      </div>}
    </div>
  )
}
