import { eslesmeUyarilari } from '@/engine/aracSurucu'
import { VERI_BOLUMLERI, veriTablolari, type VeriTablosu } from '@/lib/veriTablolari'
import { doldurulabilir } from '@/lib/mutalaaYaz'
import { BicimCubugu } from '@/components/BicimCubugu'
import { bicimYaz, type Parca } from '@/lib/yaziBicimi'
import { bicimi, bilirkisiSatirlari, EK_BILIRKISI_BOLUMU, EK_BILIRKISI_YOLU, satirYaz } from '@/lib/ekBilirkisi'
import { BELGE_BASLIGI, belgeBasligiVar } from '@/lib/belgeBasligi'
import { raporBasligi } from '@/lib/mahkeme'
import { kacinmaOlcusu } from '@/modules/kacinma-mutalaa/compute'
import { kusurGirildi, type SorumlulukVeri } from '@/modules/sorumluluk/compute'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { kartSayfalari, type SayfaOlcumu } from '@/lib/sayfalama'
import { ARANMADI_BOLUMU, raporaGirenAranmadilar } from '@/engine/aranma'
import { aranmadiMi, kartAranmadi } from '@/engine/aranma'
import { flushSync } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { useCaseStore } from '@/store/caseStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ciktiKorumali, raporEngeli, useAuthStore, yalnizTutanakRolu } from '@/store/authStore'
import { onayliMi, onayliYazdir } from '@/lib/baskiKorumasi'
import { oturumBilgisi, raporIzni } from '@/lib/central'
import { konumOku } from '@/engine/konum'
import { evaluateAll, ozetHesapla, keyOf, groupTitle } from '@/engine/selectors'
import { damgaMetni, raporIstegi, raporlariGetir, raporNoMetni, suretIzni, suretMetni, type RaporKaydi } from '@/lib/raporKayitlari'
import { PARTY_LABELS, CONTENT_VERSION, effectiveEvidenceCodes } from '@/content'
import { tespitCumlesi } from '@/lib/tespit'
import { cardRoute } from '@/engine/routes'
import { ReportHeader, ReportFooter } from '@/components/ReportHeader'
import { PageHeader, Toggle, Tabs, Badge, Segmented } from '@/ui/primitives'
import { StatusChip } from '@/ui/StatusChip'
import { cn } from '@/ui/cn'
import { aranmadiKarti, OZEL_INCELEMELI } from '@/engine/durumKurali'
import { formatDateTR, parseNumberTR } from '@/engine/excel-compat'
import { aciklamaKaydi, aciklamaParagraflari, bicimliAciklama } from '@/lib/aciklamaMetinleri'
import { ENTITY_KINDS, type CaseData } from '@/model/case'
import type { ModuleDefinition } from '@/modules/types'
import { kisiKartiSatirlari } from '@/lib/raporModeli'
import { raporKartAdi } from '@/lib/raporNumara'
import { bolumNumarali, normatifBasligi, bolumDahil, DURUM_KATEGORILERI, durumKategori, SABIT_BOLUMLER, modulBolumId, modulRapordaMi, modulYeri, raporModulleri, raporSirasi, raporGruplari, tarafSatirlari, yerZamanSatirlari, EKLER_BOLUMU, fotoEtiketi, fotoNoMetni, raporEkleri, SECILINCE_GIREN, type RaporEkOgesi } from '@/lib/rapor'
import { ANA_BOLUMLER, GIRIS_YAZISI, girisYazisiVar, ICINDEKILER_BOLUMU, mahkemeSablonuMu, mahkemeYerZaman, RAPOR_DUZENI, sablonluRaporPlani, satirlar, soruListesi } from '@/lib/mahkemeSablonu'
import { AnaBaslik, Icindekiler, MahkemeKapagi, MahkemeMetinleri, MahkemeSayfaAlti, MahkemeSayfaBasi, RaporBlokGorunumu } from '@/components/MahkemeRapor'
import { DuzenBaglami, EkYazilar, useYerindeYaz, Yazi, YaziEkle } from '@/components/OnizlemeDuzenle'
import { bolumYeri, gorunen, kartYeri, satirlariDuzelt, satirYeri, yaziHaritasi, yerAdi, type Duzeltme, type EkYazi } from '@/lib/onizlemeDuzeni'
import { useEkUrl } from '@/components/EkListesi'
import { boyutMetni } from '@/lib/ekler'
import { tutanakMi } from '@/lib/raporTuru'
import { MAHKEME_YOLU, mahkemeSureti, type DosyaKimligi } from '@/lib/mahkemeEkrani'
import { RaporaCevir } from '@/components/RaporaCevir'
import { TUTANAK_BOLUMLERI, tutanakEksikleri, tutanakModulleri, tutanakSayfaBasi } from '@/lib/tutanak'
import { raporGorselleri } from '@/lib/ekDepo'
import { KROKI_BOLUMU, krokiOku, krokiVar } from '@/lib/kroki/model'
import { KrokiGorunumu, krokiGorseli } from '@/components/kroki/KrokiGorunumu'
import { NormatifRaporBlok } from '@/components/NormatifPanel'
import type { EvaluatedCard } from '@/engine/selectors'

const LOGO: Record<string, string> = {}
const BOS_DUZEN: Record<string, Duzeltme> = {}
const kartRotasi = (k: EvaluatedCard) => cardRoute(k.def.group, k.def.id, k.entityIndex)
const bos = (v: unknown) => v === null || v === undefined || String(v).trim() === ''

interface Eksik { id: string; level: 'hata' | 'uyari'; label: string; to: string }

/** Açık dosyanın rapor önizlemesi: içerik seçimi, eksikler, PDF / DOCX çıktısı. */
export function RaporOnizlemePage() {
  const c = useCaseStore((s) => s.caseData)
  return <RaporOnizleme c={c} />
}

/**
 * Salt okunur görünüm: geçmiş raporun dondurulmuş kopyası (Hesabım › Raporlarım ya da yönetici denetimi).
 * `user` verilirse yönetici başka kullanıcının kaydını görüntüler (`token` yönetici token'ı).
 */
export interface SaltOkunur { kayit: RaporKaydi; user?: string | null; token?: string; /** Hakim / hakime: mahkemeye sunulan rapor (suret izni /api/mahkeme'den) */ mahkeme?: DosyaKimligi; /** Belgenin üstünde gösterilecek içerik */ ust?: React.ReactNode }
const hicbirSey = () => {}
type RaporKaydiOzu = Pick<RaporKaydi, 'id' | 'no' | 'hash' | 'kopya'>
/** Korumalı oturumda tarayıcı yazdırması (Ctrl+P) denenince ekrandaki açıklama */
export const KORUMA_UYARISI = 'Tarayıcının yazdırma komutuyla rapor basılmaz. Rapor çıktısı için «PDF / Yazdır» düğmesini kullanın; her çıktı sunucuda numaralanır ve rapor hakkınızdan düşer.'

/**
 * Rapor belgesi. `salt` verilirse `c` sunucudaki dondurulmuş bir kopyadır: düzenlenen dosya deposuna dokunulmaz (seçim
 * değiştirilemez), DOCX yoktur; "Suret yazdır" sunucudan SURET izni alır (hak düşmez), her sayfada SURET işareti bulunur.
 * Yazdırma koruması (test kullanıcısı / personel): bkz. src/lib/baskiKorumasi.ts.
 */
export function RaporOnizleme({ c, salt }: { c: CaseData; salt?: SaltOkunur }) {
  // Rapor çıktısı yetkisi (Ayarlar › Kullanıcılar): personel rolü ve PDF sınırı. Düğmeler önce sunucudan izin alır (sayaç orada artar);
  // korumalı oturumda Ctrl+P raporu basmaz (yalnız uyarı), sayaç da işlemez. Sınırsız kullanıcıda Ctrl+P eskisi gibi sayılır.
  const user = useAuthStore((s) => s.user)
  const engel = raporEngeli(user, tutanakMi(c))
  const korumali = ciktiKorumali(user)
  const suretEngeli = yalnizTutanakRolu(user) && !tutanakMi(c) ? 'Bu rol rapor yazdıramaz (suret dahil); yalnız kaza tutanağı yazdırabilir.' : null
  const [uyari, setUyari] = useState<string | null>(null)
  /** Onaylı çıktının damgası (sunucunun verdiği rapor kayıt no); yalnız baskı süresince DOM'da */
  const [damga, setDamga] = useState<string | null>(null)
  /** Bu dosyadan daha önce üretilen raporlar (test kullanıcısı; uyarı bandı) */
  const [oncekiler, setOncekiler] = useState<RaporKaydi[]>([])
  const yol = useLocation().pathname
  // Çıktıyla birlikte sunucuya gönderilen kopya hep güncel dosya olsun (beforeprint dinleyicisi bir kez kurulur)
  const cRef = useRef(c)
  useEffect(() => { cRef.current = c }, [c])
  useEffect(() => {
    if (salt) return
    const u = useAuthStore.getState().user
    if (u) void oturumBilgisi(u.token).then((r) => { if (r.gecerli && r.bilgi) useAuthStore.getState().sinirlariGuncelle(r.bilgi) })
  }, [salt])
  const oncekileriOku = () => {
    const u = useAuthStore.getState().user
    if (salt || !u?.test) return
    void raporlariGetir(u.token).then((r) => { if (r.ok) setOncekiler(r.veri.raporlar.filter((x) => x.caseId === cRef.current.id)) })
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(oncekileriOku, [salt, c.id, user?.test])
  /** Sunucu yanıtını oturuma işler; son hak kullanıldıysa hesap kapandı uyarısı (çıkış sayfa değişince). */
  const yanitiIsle = (r: Awaited<ReturnType<typeof raporIzni>>) => {
    const st = useAuthStore.getState()
    if (r.kalanPdf !== undefined) st.sinirlariGuncelle({ kalanPdf: r.kalanPdf })
    if (r.izin && r.hesapPasif) st.cikisiBeklet(r.mesaj ?? 'Rapor hakkınız doldu. Hesabınız pasif duruma alındı.', yol)
  }
  useEffect(() => {
    let son = 0
    const once = () => {
      if (onayliMi()) return // düğmeyle sunucu onayı alınmış (sayaç artmış ya da suret izni verilmiş)
      const u = useAuthStore.getState().user
      if (ciktiKorumali(u)) {
        // Korumalı oturum: yazdırma CSS'i raporu gizleyip uyarı basar; sayılmaz
        const e = raporEngeli(u, tutanakMi(cRef.current))
        if (e) document.body.classList.add('yazdirma-engelli')
        setUyari(e ?? KORUMA_UYARISI)
        return
      }
      if (salt || !u || Date.now() - son < 2000) return
      son = Date.now()
      // Sınırsız kullanıcının Ctrl+P'si: bekletilemez; kayda geçer (numara basılamaz)
      void raporIzni(u.token, 'pdf', raporIstegi(cRef.current)).then((r) => { yanitiIsle(r); if (!r.izin) setUyari(r.mesaj ?? null); else if (r.hesapPasif) setUyari(null) })
    }
    const sonra = () => document.body.classList.remove('yazdirma-engelli')
    window.addEventListener('beforeprint', once)
    window.addEventListener('afterprint', sonra)
    return () => { window.removeEventListener('beforeprint', once); window.removeEventListener('afterprint', sonra); sonra() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salt])
  /** Düğmeyle çıktı: önce yerel engel, sonra sunucu izni (personel / sınır / pasif / süre). Dosyanın kopyası kütüğe yazılır. */
  const ciktiIzni = async (olay: 'pdf' | 'docx' | 'udf'): Promise<{ kayit: RaporKaydiOzu | null } | null> => {
    if (salt) return null
    const st = useAuthStore.getState()
    const e = raporEngeli(st.user, tutanakMi(cRef.current))
    if (e) { setUyari(e); return null }
    if (!st.user) return { kayit: null }
    const r = await raporIzni(st.user.token, olay, raporIstegi(cRef.current), ciktiKorumali(st.user))
    yanitiIsle(r)
    if (!r.izin) { setUyari(r.mesaj ?? 'Rapor çıktısı alınamadı.'); if (r.oturumBitti) st.logout(r.mesaj ?? null); return null }
    setUyari(null)
    if (r.kayit) oncekileriOku()
    return { kayit: r.kayit ?? null }
  }
  const damgaYap = (k: RaporKaydiOzu | null) => (k ? damgaMetni(k, useAuthStore.getState().user?.username) : null)
  /** Damga DOM'a işlenir, onaylı yazdırma; bitince damga kalkar. */
  const bas = (d: string | null) => { flushSync(() => setDamga(d)); onayliYazdir(() => setDamga(null)) }
  const yazdir = async () => { const r = await ciktiIzni('pdf'); if (r) bas(damgaYap(r.kayit)) }
  /** SURET: sunucudaki dondurulmuş kopyanın yeniden baskısı (hak düşmez; sunucu sayısını kaydeder). DOCX verilmez. */
  const suretYazdir = async () => {
    if (!salt) return
    if (suretEngeli) { setUyari(suretEngeli); return }
    const token = salt.token ?? useAuthStore.getState().user?.token
    if (!token) return
    const r = await (salt.mahkeme ? mahkemeSureti(token, salt.mahkeme) : suretIzni(token, salt.kayit.id, salt.user))
    if (!r.ok) { setUyari(r.message); return }
    if (r.veri.kayit.hash !== salt.kayit.hash) { setUyari('Kayıt özeti sunucudakiyle uyuşmuyor; sayfayı yenileyip yeniden deneyin.'); return }
    setUyari(null)
    bas(`${r.veri.suret.sira}. suret · ${damgaMetni(r.veri.kayit, salt.user ?? useAuthStore.getState().user?.username)}`)
  }
  const storeSetField = useCaseStore((s) => s.setField)
  const storeSetFields = useCaseStore((s) => s.setFields)
  // Salt okunur kopyada içerik seçimi değiştirilemez (düzenlenen dosyaya hiçbir şey yazılmaz)
  const setField: typeof storeSetField = salt ? hicbirSey : storeSetField
  const setFields: typeof storeSetFields = salt ? hicbirSey : storeSetFields
  const settings = useSettingsStore((s) => s.settings)
  const order = useMemo(() => raporSirasi({ customGroups: settings.customGroups }), [settings.customGroups])
  const all = useMemo(() => evaluateAll(c, settings), [c, settings])
  const summary = useMemo(() => ozetHesapla(all, settings.summaryScope), [all, settings.summaryScope])
  const [showProv, setShowProv] = useState(false)
  const [vurgula, setVurgula] = useState(!salt)
  const [panel, setPanel] = useState<'icerik' | 'metinler' | 'duzenler' | 'eksikler'>('icerik')
  const simdi = useMemo(() => new Date().toISOString(), [])
  const generatedAt = salt?.kayit.tarih ?? simdi
  const labelSet = (PARTY_LABELS as { sets: { id: string; title: string; labels: string[] }[] }).sets.find((s) => s.id === (c.dosya.dosyaTuru ?? 'ceza'))!
  const groups = raporGruplari(all, settings, order)
  const title = raporBasligi(c.dosya)

  // --- Rapor içeriği seçimi (Dosya'da saklanır: caseData.rapor) ---
  const bolumler = c.rapor?.bolumler ?? {}
  const haric = useMemo(() => new Set(c.rapor?.haricKartlar ?? []), [c.rapor?.haricKartlar])
  const dahil = (id: string) => bolumDahil(bolumler, id)
  const haricDurum = useMemo(() => new Set(c.rapor?.haricDurumlar ?? []), [c.rapor?.haricDurumlar])
  /** Kart durum filtresiyle mi dışarıda? (tek tek seçimden bağımsız; durum değişince kendiliğinden girer/çıkar) */
  const durumDisi = (k: EvaluatedCard) => haricDurum.has(durumKategori(k.result.durum, k.result.durumDefined))
  const kartDahil = (k: EvaluatedCard) => !haric.has(keyOf(k.def.id, k.entityIndex)) && !durumDisi(k)
  const toggleDurum = (id: string, on: boolean) => { const next = new Set(haricDurum); if (on) next.delete(id); else next.add(id); setField('rapor.haricDurumlar', [...next]) }
  const yalnizDurum = (id: string) => setField('rapor.haricDurumlar', DURUM_KATEGORILERI.map((d) => d.id).filter((x) => x !== id))
  const etkinModuller = raporModulleri(settings)
  /** Mahkeme şablonu mu, mahkemeden bağımsız kendi düzeni mi (dosyada saklanır: rapor.sablon) */
  const mahkeme = mahkemeSablonuMu(c)
  /** Kaza tutanağı: kendi bölümleri ve eksik listesi vardır; kart ve mütalaa yoktur, modüller istenirse eklenir (lib/tutanak) */
  const tutanak = tutanakMi(c)
  const tutanakEkModul = tutanak ? tutanakModulleri(c, settings) : []
  const baslikVar = belgeBasligiVar(c)
  const tumBolumIdleri = tutanak ? [...TUTANAK_BOLUMLERI.map((b) => b.id as string), ...tutanakEkModul.map((m) => m.id), KROKI_BOLUMU.id, EKLER_BOLUMU.id, ARANMADI_BOLUMU.id] : [...SABIT_BOLUMLER.map((b) => b.id), ...VERI_BOLUMLERI.map((b) => b.id), ...groups.map((x) => x.g), ...etkinModuller.map(modulBolumId), KROKI_BOLUMU.id, EKLER_BOLUMU.id, ARANMADI_BOLUMU.id, EK_BILIRKISI_BOLUMU.id, 'sonuc', ...(mahkeme ? [ICINDEKILER_BOLUMU.id, ...ANA_BOLUMLER.map((b) => b.id)] : [])]
  const tumKartAnahtarlari = groups.flatMap((x) => x.cards.map((k) => keyOf(k.def.id, k.entityIndex)))
  const setHaric = (next: Set<string>) => setField('rapor.haricKartlar', [...next])
  const toggleKart = (k: EvaluatedCard, on: boolean) => { const next = new Set(haric); const key = keyOf(k.def.id, k.entityIndex); if (on) next.delete(key); else next.add(key); setHaric(next) }
  // Bunlar içerik seçimi değildir: toplu seçim düğmeleri belge başlığını, "Tümünü seç" ayrıca açılmış giriş yazısını değiştirmez
  const korunan = (idler: string[]) => Object.fromEntries(Object.entries(bolumler).filter(([id]) => idler.includes(id)))
  // Tutanakta yalnız tutanağın bölümleri değişir: rapor düzeninin seçimi olduğu gibi kalır
  const tutanakSec = (v: boolean) => setField('rapor.bolumler', { ...bolumler, ...Object.fromEntries(tumBolumIdleri.map((id) => [id, v])) })
  const tumunuSec = () => tutanak ? tutanakSec(true) : setFields({ 'rapor.bolumler': { ...korunan([BELGE_BASLIGI.id, GIRIS_YAZISI.id]), ...Object.fromEntries([...SECILINCE_GIREN].map((id) => [id, true])) }, 'rapor.haricKartlar': [], 'rapor.haricDurumlar': [] })
  const hicbiriniSecme = () => tutanak ? tutanakSec(false) : setFields({ 'rapor.bolumler': { ...korunan([BELGE_BASLIGI.id]), ...Object.fromEntries(tumBolumIdleri.map((id) => [id, false])) }, 'rapor.haricKartlar': tumKartAnahtarlari })

  // Kart sayfaları ölçülerek doldurulur: her kart bloğunun yüksekliği ekranda ölçülür (A4 içerik genişliği yazdırmayla
  // aynı: 182 mm), kartlar yazdırılabilir alana sığdığı kadar aynı sayfaya konur (bkz. lib/sayfalama). Ölçüm gelene kadar 3'er kart.
  const belgeRef = useRef<HTMLDivElement>(null)
  const [olcum, setOlcum] = useState<SayfaOlcumu | null>(null)
  const olc = () => {
    const kok = belgeRef.current
    if (!kok) return
    const kart: Record<string, number> = {}
    kok.querySelectorAll<HTMLElement>('[data-olc]').forEach((e) => { kart[e.dataset.olc!] = e.offsetHeight })
    const ust = kok.querySelector<HTMLElement>('[data-sayfa-ust]')?.offsetHeight ?? 0
    const alt = kok.querySelector<HTMLElement>('.a4 > .absolute')?.offsetHeight ?? 0
    const baslik = kok.querySelector<HTMLElement>('[data-grup-baslik]')?.offsetHeight ?? 0
    if (!ust || !Object.keys(kart).length) return
    setOlcum((o) => (o && o.ust === ust && o.alt === alt && o.baslik === baslik && Object.keys(kart).every((k) => Math.abs((o.kart[k] ?? -9) - kart[k]) < 1) ? o : { kart: { ...o?.kart, ...kart }, ust, alt, baslik }))
  }
  useLayoutEffect(olc)
  useEffect(() => { void document.fonts?.ready.then(olc) }, [])

  /** tekSayfa: içerik tek A4'e sığacak biçimde esner (kapak); yazdırmada bir sonraki sayfaya taşmaz */
  const pages: { title: string; logo?: string; body: React.ReactNode; tekSayfa?: boolean }[] = []
  // Mahkeme şablonu: ana bölüm başlıkları sonraki içerikle aynı sayfada başlar; kısa metin blokları ölçülüp aynı sayfada akar
  const anaSayfa: Record<string, number> = {}
  let bekleyen: { id: string; baslik: string }[] = []
  let akis: { id: string; ana: string[]; node: React.ReactNode }[] = []
  const ANA_YUKSEKLIK = 46
  const basliklariAl = () => { const b = bekleyen; bekleyen = []; return { ana: b.map((x) => x.id), node: b.map((x) => <div key={x.id}><AnaBaslik baslik={x.baslik} /><YaziEkle yer={`ana|${x.id}`} /></div>) } }
  const akisaEkle = (id: string, node: React.ReactNode) => { const b = basliklariAl(); akis.push({ id, ana: b.ana, node: <>{b.node}{node}</> }) }
  const akisiBas = () => {
    const xs = akis; akis = []
    kartSayfalari(xs.map((x) => x.id), olcum, xs.length || 1, 0).forEach(([bas, son]) => {
      for (const x of xs.slice(bas, son)) for (const id of x.ana) anaSayfa[id] = pages.length + 1
      pages.push({ title: '', body: <div>{xs.slice(bas, son).map((x) => <div key={x.id} data-olc={x.id} className="rapor-kart flow-root">{x.node}</div>)}</div> })
    })
  }
  /** Kendi sayfalarını kuran bölüm: önce akış basılır, bekleyen ana başlıklar bölümün ilk sayfasının üstüne gelir */
  const bolumSayfalari = (kur: () => void) => {
    akisiBas()
    const b = basliklariAl(), ilk = pages.length
    kur()
    if (b.ana.length && pages[ilk]) { for (const id of b.ana) anaSayfa[id] = ilk + 1; pages[ilk] = { ...pages[ilk], body: <>{b.node}{pages[ilk].body}</> } }
    else if (b.ana.length) akis.push({ id: `ana-${b.ana[0]}`, ana: b.ana, node: b.node })
  }
  let icindekilerSayfasi = -1
  let anaBekliyor = 0

  const plan = sablonluRaporPlani(c, settings, all, { bolumler, haricKartlar: haric, haricDurumlar: haricDurum }, new Date(generatedAt))
  const kartAdi = raporKartAdi(plan, c)
  const raporKartlari: EvaluatedCard[] = plan.flatMap((b) => b.tur === 'kartlar' ? b.list : [])
  // Ekler — Fotoğraflar: seçim panelinde kutu yalnız rapora eklenecek ek varken; kartlarda "Ek: Fotoğraf n"
  const ekBolumu = plan.find((b): b is Extract<typeof b, { tur: 'ekler' }> => b.tur === 'ekler')
  const krokiBol = plan.find((b): b is Extract<typeof b, { tur: 'kroki' }> => b.tur === 'kroki'), krokiAdayi = krokiVar(krokiOku(c))
  /** Word / UYAP: rapordaki fotoğraflar ve kroki */
  const ciktiGorselleri = async () => new Map([...(ekBolumu ? await raporGorselleri(c.id, ekBolumu.ogeler.filter((o) => o.no).map((o) => o.meta)) : []), ...(krokiBol ? await krokiGorseli(c.id, krokiBol.kroki) : [])])
  const ekAdayVar = raporEkleri(c, raporKartlari).ogeler.length > 0
  const fotoNo = (k: EvaluatedCard) => ekBolumu?.kartFoto[keyOf(k.def.id, k.entityIndex)]
  const bolumuBas = (b: (typeof plan)[number]) => {
    /** Ana başlık bekliyorsa ölçülen ilk sayfada ona yer ayrılır */
    const anaEk = anaBekliyor * ANA_YUKSEKLIK
    if (b.tur === 'mahkeme-kapak') pages.push({ title: '', tekSayfa: b.satirlar.reduce((a, [, v]) => a + v.length, 0) < 1200, body: <MahkemeKapagi c={c} kapak={b.kapak} satirlar={b.satirlar} /> })
    else if (b.tur === 'icindekiler') { icindekilerSayfasi = pages.length; pages.push({ title: '', body: null }) }
    // Kapak
    else if (b.tur === 'kapak') pages.push({ title: 'Kapak', tekSayfa: true, body: (
      <div className="kapak-govde flex min-h-0 flex-1 flex-col items-center justify-between gap-6 py-8 text-center">
        <img src="/brand/logo.jpg" alt="" className="h-60 max-h-[38%] min-h-0 object-contain" />
        <div><div className="text-3xl font-bold">{c.dosya.firma}</div><div className="mt-2 text-xl">{c.dosya.raporTuru}</div><div className="mt-8 text-lg">{title}</div><div className="mt-2 text-sm">Dosya No: {c.dosya.dosyaNo || '—'} · {c.dosya.suc}</div><div className="mt-1 text-sm">{[c.dosya.il, c.dosya.ilce, c.dosya.mahalle].filter(Boolean).join(' / ')}</div></div>
        <img src="/brand/tubir.png" alt="" className="h-24 min-h-0 object-contain" />
      </div>) })
    // Taraflar
    else if (b.tur === 'taraflar') pages.push({ title: 'Taraflar ve Görevlendirme', body: (
      <div className="text-[12px]">
        <h2 className="my-3 text-center text-base font-bold">{title}</h2>
        <table className="w-full border-collapse"><tbody>
          {satirlariDuzelt(c, 'taraflar', tarafSatirlari(c)).map(([l, v], i) => <tr key={`${i}-${l}`}><td className="w-56 border border-black px-2 py-0.5 font-bold">{l}</td><td className="border border-black px-2 py-0.5"><Yazi yer={satirYeri('taraflar', l)} metin={v} /></td></tr>)}
        </tbody></table>
      </div>) })
    // Açıklamalar
    else if (b.tur === 'aciklamalar') pages.push({ title: 'Açıklamalar', body: <div><h2 className="my-3 text-center text-base font-bold">AÇIKLAMALAR</h2>{bicimliAciklama(c, settings.textOverrides).map((p, i) => <p key={i} className="mb-2 indent-8 text-justify text-[12px] leading-relaxed"><Yazi yer={`aciklama|${i}`} metin={p.trim()} /></p>)}</div> })
    // 1. Yer zaman
    else if (b.tur === 'yer-zaman') pages.push({ title: '1. Kazanın Yeri ve Zamanı', body: (
      <table className="w-full text-[12px]"><tbody>
        {satirlariDuzelt(c, 'yer-zaman', yerZamanSatirlari(c)).map(([l, v]) => <tr key={l}><td className="w-56 border border-black px-2 py-0.5 font-bold">{l}</td><td className="border border-black px-2 py-0.5"><Yazi yer={satirYeri('yer-zaman', l)} metin={v} /></td></tr>)}
      </tbody></table>) })
    // Veri Girişi tabloları: ölçülerek sayfalara bölünür; tablo sayfa ortasında bölünmez
    else if (b.tur === 'veri') {
      const anahtar = (n: number) => `veri-${b.tablolar[n].yer}`
      kartSayfalari(b.tablolar.map((_, n) => anahtar(n)), olcum, 2, anaEk).forEach(([bas, son]) => pages.push({ title: 'Kazaya ve Araçlara İlişkin Bilgiler', body: (
        <div data-testid="rapor-veri">{b.tablolar.slice(bas, son).map((t, n) => <div key={t.yer} data-olc={anahtar(bas + n)} className="rapor-kart flow-root"><VeriTablosuBlok t={t} c={c} /></div>)}</div>) }))
    }
    // Modül bölümleri (1. bölüme / ilgili gruba bağlı ya da sonuçtan önce)
    else if (b.tur === 'modul') {
      const ham = b.m.reportBloklari?.(c, settings)
      // Numaralı bölümün (Kurumlar, Kuruluşlar) başlığını rapor yazar; ilk blokla aynı sayfada kalır
      const bloklar = ham?.length && bolumNumarali(b.m) ? [<div key="b0"><h2 className="my-2 text-center text-sm font-bold">{b.baslik}</h2>{ham[0]}</div>, ...ham.slice(1)] : ham
      if (bloklar?.length) {
        // Uzun modül bölümü: bloklar ölçülerek sayfalara bölünür (ölçüm gelene kadar tek sayfa)
        const anahtar = (n: number) => `modul-${b.m.manifest.id}-${n}`
        kartSayfalari(bloklar.map((_, n) => anahtar(n)), olcum, bloklar.length, anaEk).forEach(([bas, son]) => pages.push({ title: b.baslik, body: (
          <div>{bloklar.slice(bas, son).map((x, n) => <div key={anahtar(bas + n)} data-olc={anahtar(bas + n)} className="rapor-kart flow-root">{x}</div>)}</div>) }))
      } else { const Sec = b.m.ReportSection!; pages.push({ title: b.baslik, body: <Sec caseData={c} settings={settings} /> }) }
    }
    // Kart grupları (3'er kart bir sayfa)
    else if (b.tur === 'kartlar') {
      const { g, idx, ek, list } = b
      const kartKey = (k: EvaluatedCard) => keyOf(k.def.id, k.entityIndex)
      kartSayfalari(list.map(kartKey), olcum, 3, anaEk ? anaEk + (olcum?.baslik ?? 0) : undefined).forEach(([bas, son], i) => {
        pages.push({ title: `${b.ad ?? groupTitle(settings, g)}${idx !== null ? ` — ${ek?.singular} ${idx + 1}` : ''}`, logo: LOGO[g], body: (
          <div className="text-[11px]">
            {i === 0 && <h2 data-grup-baslik className="my-2 text-center text-sm font-bold">{b.baslik ?? title}{!b.baslik && idx !== null ? ` — ${(ek?.singular ?? '').toLocaleUpperCase('tr-TR')} ${idx + 1}` : ''}</h2>}
            {list.slice(bas, son).map((k) => <div key={k.def.id} data-olc={kartKey(k)} className="rapor-kart flow-root"><KartBlok k={k} kisa={settings.reportAranmadi === 'kisa' && aranmadiKarti(k.result)} showProv={showProv} vurgula={vurgula} fotoNo={fotoNo(k)} /><EkYazilar liste={b.kartEk?.[kartKey(k)]} /><YaziEkle yer={`kart|${kartKey(k)}`} /></div>)}
          </div>) })
      })
    }
    // Normatif kurallar: sürücü / yaya / yolcu kartlarının ardından; yol ve çevre (dosya) 2. Yol Elemanları'nın ardından
    // Ekler — Fotoğraflar: sayfa başına 4 görsel (2 × 2); diğer dosyalar son sayfada adıyla
    else if (b.tur === 'kroki') pages.push({ title: KROKI_BOLUMU.label, body: <KrokiGorunumu caseId={c.id} kroki={b.kroki} baslik={b.basliksiz ? null : mahkeme ? KROKI_BOLUMU.label : KROKI_BOLUMU.baslik} /> })
    else if (b.tur === 'ekler') {
      const foto = b.ogeler.filter((o) => o.no), diger = b.ogeler.filter((o) => !o.no)
      const parca = Math.max(1, Math.ceil(foto.length / 4))
      for (let i = 0; i < parca; i++) pages.push({ title: 'Ekler — Fotoğraflar', body: (
        <div className="text-[11px]" data-testid="rapor-ekler">
          {i === 0 && !mahkeme && <h2 className="my-3 text-center text-base font-bold">EKLER — FOTOĞRAFLAR</h2>}
          {foto.length > 0 && <div className="grid grid-cols-2 gap-4">{foto.slice(i * 4, i * 4 + 4).map((o) => <RaporFoto key={o.meta.id} caseId={c.id} o={o} />)}</div>}
          {i === parca - 1 && diger.length > 0 && <div className="mt-4 break-inside-avoid"><div className="mb-1 font-bold">Diğer ekler</div><table className="w-full border-collapse"><thead><tr><th className="border border-black px-2 py-0.5 text-left">Ek</th><th className="border border-black px-2 py-0.5 text-left">Bölüm</th><th className="border border-black px-2 py-0.5 text-left">Açıklama</th></tr></thead><tbody>
            {diger.map((o) => <tr key={o.meta.id}><td className="border border-black px-2 py-0.5">{o.meta.name} ({boyutMetni(o.meta.size)})</td><td className="border border-black px-2 py-0.5">{o.grup}</td><td className="border border-black px-2 py-0.5">{o.meta.aciklama}</td></tr>)}
          </tbody></table></div>}
        </div>) })
    }
    else if (b.tur === 'ek-bilirkisi') pages.push({ title: EK_BILIRKISI_BOLUMU.label, body: <div data-testid="rapor-ek-bilirkisi"><h2 className="my-3 text-center text-base font-bold">{b.baslik}</h2>{b.bloklar.map((x, i) => <RaporBlokGorunumu key={i} b={x} />)}</div> })
    else if (b.tur === 'aranmadi') pages.push({ title: ARANMADI_BOLUMU.label, body: (
      <div className="text-[12px]" data-testid="rapor-aranmadi">
        <h2 className="my-3 text-center text-base font-bold">ARAŞTIRILAMAYAN / TESPİT EDİLEMEYEN HUSUSLAR</h2>
        <p className="mb-2 text-justify">Aşağıdaki hususlar dosya kapsamında araştırılamamış, tespit veya belirlenememiş ya da inceleme konusu dışında kalmış olup değerlendirmede bu durum dikkate alınmıştır:</p>
        <ol className="list-decimal space-y-1 pl-6 text-justify">{b.satirlar.map((s) => <li key={s.yol}>{s.cumle}</li>)}</ol>
      </div>) })
    else if (b.tur === 'normatif') pages.push({ title: normatifBasligi(b), logo: LOGO[b.g], body: <>{b.baslik && <h3 className="pb-1 text-[12px] font-bold">{b.baslik}</h3>}<NormatifRaporBlok kapsam={b.kapsam} veri={b.veri} yolHizi={(c.kazaYeri as Record<string, unknown>).azamiHiz} overrides={settings.normatifOverrides} listOverrides={settings.listOverrides} /></> })
  }
  plan.forEach((b, n) => {
    const yer = bolumYeri(b)
    if (mahkeme && b.tur === 'ek-bilirkisi') {
      b.bloklar.forEach((x, i) => akisaEkle(`ekb-${i}`, <>{i === 0 && <RaporBlokGorunumu b={{ tur: 'altbaslik', metin: b.baslik }} />}<RaporBlokGorunumu b={x} />{i === b.bloklar.length - 1 && <><EkYazilar liste={b.ekYazi} /><YaziEkle yer={yer!} /></>}</>))
      return
    }
    if (b.tur === 'tutanak-baslik') { akisaEkle('tutanak-baslik', <div className="pb-4 pt-2 text-center font-bold" data-testid="tutanak-baslik">{b.satirlar.map((x, i) => <div key={i} className={i === b.satirlar.length - 1 ? 'mt-3 text-lg' : 'text-[13px]'}>{x}</div>)}</div>); return }
    if (b.tur === 'ana') { bekleyen.push(b); if (b.ekYazi) akisaEkle(`ek-${b.id}`, <EkYazilar liste={b.ekYazi} />) }
    else if (b.tur === 'blok') b.bloklar.forEach((x, i) => {
      // Alt başlık kendinden sonraki blokla birlikte taşınır (sayfa sonunda yalnız kalmaz)
      if (i > 0 && b.bloklar[i - 1].tur === 'altbaslik') return
      akisaEkle(`blok-${n}-${i}`, <><RaporBlokGorunumu b={x} />{x.tur === 'altbaslik' && b.bloklar[i + 1] && <RaporBlokGorunumu b={b.bloklar[i + 1]} />}</>)
    })
    else if (mahkeme && b.tur === 'yer-zaman') akisaEkle('yer-zaman', <><RaporBlokGorunumu b={{ tur: 'altbaslik', metin: b.baslik ?? '' }} /><RaporBlokGorunumu b={{ tur: 'tablo', satirlar: satirlariDuzelt(c, 'yer-zaman', mahkemeYerZaman(c)), etiketSutunu: true, yer: 'yer-zaman' }} /><EkYazilar liste={b.ekYazi} /><YaziEkle yer={yer!} /></>)
    else if (mahkeme && b.tur === 'veri') b.tablolar.forEach((t, i) => akisaEkle(`veri-${t.yer}`, <div data-testid="rapor-veri"><VeriTablosuBlok t={t} c={c} />{i === b.tablolar.length - 1 && <><EkYazilar liste={b.ekYazi} /><YaziEkle yer={yer!} /></>}</div>))
    else { anaBekliyor = bekleyen.length; bolumSayfalari(() => { const ilk = pages.length; bolumuBas(b); const son = pages.length - 1; if (yer && son >= ilk) pages[son] = { ...pages[son], body: <>{pages[son].body}<EkYazilar liste={b.ekYazi} /><YaziEkle yer={yer} /></> } }) }
  })
  if (bekleyen.length) akisaEkle('ana-son', null)
  akisiBas()
  const icindekiler = plan.find((b): b is Extract<typeof b, { tur: 'icindekiler' }> => b.tur === 'icindekiler')
  if (icindekiler && icindekilerSayfasi >= 0) pages[icindekilerSayfasi].body = <Icindekiler basliklar={icindekiler.basliklar} sayfa={anaSayfa} />
  // Sonuç
  const sonucBolumu = plan.find((b) => b.tur === 'sonuc')
  if (sonucBolumu) pages.push({ title: 'Sonuç', body: (
    <div className="text-[12px]">
      <h2 className="my-3 text-center text-base font-bold">SONUÇ</h2>
      <p className="mb-2">Yapılan incelemede <b>{summary.etken}</b> etken, <b>{summary.incelenmeli}</b> incelenmeli başlık tespit edilmiştir (toplam {summary.count}).</p>
      <table className="w-full border-collapse"><thead><tr><th className="border border-black px-2 py-0.5 text-left">Başlık</th><th className="border border-black px-2 py-0.5 text-left">Durum</th><th className="border border-black px-2 py-0.5 text-left">Müteala</th></tr></thead><tbody>
        {summary.rows.map((r) => <tr key={`${r.factorId}-${r.entityIndex ?? 0}`}><td className="border border-black px-2 py-0.5">{kartAdi(r)}{r.entityIndex !== null && r.entityIndex !== undefined ? ` (#${r.entityIndex + 1})` : ''}</td><td className="border border-black px-2 py-0.5">{r.durum}</td><td className="border border-black px-2 py-0.5">{r.muteala}</td></tr>)}
      </tbody></table>
      <div className="pt-2"><EkYazilar liste={sonucBolumu.ekYazi} /><YaziEkle yer="bolum|sonuc" /></div>
      <div className="mt-8 grid grid-cols-2 gap-8 text-center"><div><div className="border-t border-black pt-1">{c.bilirkisi.ad || 'Bilirkişi'}</div><div className="text-[10px]">{c.bilirkisi.uzmanlik} · Sicil {c.bilirkisi.sicilNo}</div></div><div><div className="border-t border-black pt-1">İmza</div></div></div>
      <div className="mt-8 text-[9px] text-gray-700">Bu rapor SERESLER BİLİRKİŞİLİK sistemi ile üretilmiştir. İçerik v{CONTENT_VERSION} · Ayar sürümü {settings.version} (#{c.settingsVersionHash || settings.lastHash}) · Üretim zamanı {new Date(generatedAt).toLocaleString('tr-TR')}.</div>
    </div>) })

  // --- Eksikler: rapora dahil bölümler için doldurulmamış alanlar ---
  const eksikler: Eksik[] = tutanak ? tutanakEksikleri(c) : eksikleriBul(c, labelSet.labels, dahil, raporKartlari, etkinModuller.filter((m) => dahil(modulBolumId(m))))
  // Oran / mütalaa yazılmış ama bölüm rapora alınmamış
  const kusurModulu = etkinModuller.find((m) => m.manifest.id === 'sorumluluk')
  if (!tutanak && kusurModulu && !(dahil(modulBolumId(kusurModulu)) && modulRapordaMi(c, kusurModulu)) && kusurGirildi(c.modules.sorumluluk as SorumlulukVeri | undefined)) eksikler.unshift({ id: 'kusur:raporda-degil', level: 'uyari', label: 'Kusur oranı / mütalaa girildi ama «Rapora ekle» kapalı', to: '/modul/sorumluluk' })
  // Mahkeme şablonunun beklediği ama boş ya da kapalı olanlar
  if (mahkeme) {
    const acik = (id: string, v: unknown) => dahil(id) && bos(v) && !c.rapor?.ekYazilar?.some((x) => x.yer === `ana|${id}` && x.metin)
    const ekle = (id: string, label: string, to: string, level: Eksik['level'] = 'hata') => eksikler.unshift({ id: `sablon:${id}`, level, label, to })
    for (const b of [...ANA_BOLUMLER].reverse()) if (!dahil(b.id)) ekle(`kapali-${b.id}`, `Şablonun beklediği bölüm kapalı: ${b.baslik}`, '/rapor/onizleme', 'uyari')
    if (acik('sonuc', c.rapor?.metinler?.sonuc)) ekle('sonuc', '6. Gerekçeli sonuç metni («Metinler» sekmesi)', '/rapor/onizleme#metinler')
    if (acik('mb-yontem', c.rapor?.metinler?.yontem)) ekle('yontem', '4. İnceleme yöntemi ve dayanaklar metni («Metinler» sekmesi)', '/rapor/onizleme#metinler')
    if (dahil('mb-sorular') && !soruListesi(c).length) ekle('sorular', '2. Bilirkişiye yöneltilen sorular', '/dosya/veri#gorevlendirme.sorular')
    if (acik('mb-konu', c.gorevlendirme.konu)) ekle('konu', '1. İnceleme konusu', '/dosya/veri#gorevlendirme.konu')
  }
  const veriBolumleri = useMemo(() => new Set<string>(veriTablolari(c).map((t) => t.bolum)), [c])
  const bosMutalaa = useMemo(() => (salt || tutanak ? [] : doldurulabilir(all.values(), c)), [salt, tutanak, all, c])
  const ekBilirkisiler = useMemo(() => bilirkisiSatirlari(c, all).filter((r) => !r.cikarildi && r.uzmanlik.trim()), [c, all])
  const ekBilirkisiSayisi = ekBilirkisiler.length
  if (!tutanak && dahil(EK_BILIRKISI_BOLUMU.id)) for (const r of ekBilirkisiler) {
    if (bicimi(c) === 'heyet' ? !r.ad.trim() : !r.gerekce.trim()) eksikler.push({ id: `ekb:${r.id}`, level: 'uyari', label: `Ek bilirkişi (${r.uzmanlik}): ${bicimi(c) === 'heyet' ? 'adı soyadı' : 'gerekçe'}`, to: EK_BILIRKISI_YOLU })
  }
  const hataSayisi = eksikler.filter((e) => e.level === 'hata').length

  // --- Önizlemede yerinde yazma (lib/onizlemeDuzeni) ---
  const duzeltmeler = c.rapor?.duzeltmeler ?? BOS_DUZEN
  const ekYazilar = c.rapor?.ekYazilar ?? []
  const updateEntry = useCaseStore((s) => s.updateEntry)
  const duzeltmeYaz = (d: Record<string, Duzeltme>) => setField('rapor.duzeltmeler', Object.keys(d).length ? d : undefined)
  const ekYaz = (x: EkYazi[]) => setField('rapor.ekYazilar', x.length ? x : undefined)
  const yaziKaydet = (yer: string, onceki: string, yeni: string, parcalar: Parca[] | null) => {
    if (parcalar || !yeni) setField('rapor.bicimler', bicimYaz(c.rapor?.bicimler, yer, onceki, parcalar ?? []))
    if (yeni === onceki && yeni) return // yalnız biçim değişti
    const [tur, a, n] = yer.split('|')
    /** Çok paragraflı kaynağın i. paragrafı değişir (satır eklenirse yeni paragraf, boşaltılırsa silinir) */
    const degistir = (l: string[], i: number) => [...l.slice(0, i), ...yeni.split('\n').filter(Boolean), ...l.slice(i + 1)]
    if (tur === 'ek') ekYaz(yeni ? ekYazilar.map((x) => (x.id === a ? { ...x, metin: yeni } : x)) : ekYazilar.filter((x) => x.id !== a))
    else if (tur === 'muteala') { const k = all.get(a); if (k) updateEntry(k.def.id, k.entityIndex, { muteala: yeni, mutalaaTaslak: null }) }
    else if (tur === 'metin') setField(`rapor.metinler.${a}`, degistir(satirlar(c.rapor?.metinler?.[a]), Number(n)).join('\n'))
    else if (tur === 'ekb-giris') setField(`ekBilirkisi.giris.${bicimi(c)}`, yeni)
    else if (tur === 'ekb') setField('ekBilirkisi.satirlar', satirYaz(c, a, { [n]: yeni }))
    else if (tur === 'soru') setField('gorevlendirme.sorular', degistir(soruListesi(c), Number(a)).map((x) => x.replace(/^\s*\d+\s*[.)]\s*/, '')).join('\n'))
    else if (tur === 'aciklama') { const x = aciklamaKaydi(c, degistir(aciklamaParagraflari(c, settings.textOverrides), Number(a)).join('\n\n')); setField(x.yol, x.metin) }
    else {
      const asil = duzeltmeler[yer]?.asil ?? onceki
      const d = { ...duzeltmeler }
      if (gorunen(yeni) === gorunen(asil) && !yeni.includes('\n')) delete d[yer]; else d[yer] = { asil, metin: yeni }
      duzeltmeYaz(d)
    }
  }
  const yaziEkle = (yer: string) => { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); ekYaz([...ekYazilar, { id, yer, metin: '' }]); return `ek|${id}` }
  const [yazmaAcik, setYazmaAcik] = useState(true)
  const duzenle = !salt && yazmaAcik
  const belgeTikla = useYerindeYaz({ acik: duzenle, kaydet: yaziKaydet, ekle: yaziEkle })
  const duzenBaglami = useMemo(() => ({ acik: duzenle, duzeltmeler, suret: !!salt }), [duzenle, duzeltmeler, salt])
  /** Düzeltmelerin güncel asılları: kaynağı sonradan değişen düzeltme işaretlenir */
  const asillar = useMemo(() => {
    if (salt || duzeltmeler === BOS_DUZEN) return null
    const yalin: CaseData = { ...c, rapor: { ...c.rapor!, duzeltmeler: undefined, bicimler: undefined } }
    const hepsi = { bolumler: {}, haricKartlar: new Set<string>() }
    return yaziHaritasi(sablonluRaporPlani(yalin, settings, all, hepsi), { taraflar: tarafSatirlari(c), 'yer-zaman': [...yerZamanSatirlari(c), ...mahkemeYerZaman(c)] }, settings)
  }, [salt, c, settings, all, duzeltmeler])
  const duzenSayisi = Object.keys(duzeltmeler).length + ekYazilar.filter((x) => x.metin).length

  return (
    <div>
      {salt?.mahkeme ? <>
        <PageHeader title={c.dosya.dosyaNo ? `Dosya no ${c.dosya.dosyaNo}` : 'Bilirkişi raporu'} subtitle={`Rapor ${raporNoMetni(salt.kayit.no)} · ${new Date(salt.kayit.tarih).toLocaleDateString('tr-TR')} · ${pages.length} sayfa`}
          actions={<><button type="button" className="btn-primary" title="Her sayfasında SURET yazan kopya; yazdırma penceresinden PDF olarak da kaydedilir." onClick={() => void suretYazdir()}>Yazdır / PDF indir</button><Link to={MAHKEME_YOLU} className="btn-outline">← Dosyalar</Link></>} />
        {uyari && <div role="alert" data-testid="rapor-engel" className="no-print -mt-2 mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{uyari}</div>}
        {salt.ust}
      </> : salt ? <>
        <PageHeader title={`Geçmiş Rapor ${raporNoMetni(salt.kayit.no)}`} subtitle={`${salt.user ? `${salt.user} · ` : ''}${new Date(salt.kayit.tarih).toLocaleString('tr-TR')} tarihinde ${salt.kayit.olay.toUpperCase()} olarak üretilen raporun dondurulmuş kopyası · ${pages.length} sayfa`}
          actions={<><Badge tone="gri">Salt okunur</Badge><Toggle checked={showProv} onChange={setShowProv} label={<span className="text-xs">Kaynak notları</span>} />
            <button className="btn-primary" disabled={!!suretEngeli} title={suretEngeli ?? 'Aynı raporun SURET işaretli yeniden baskısı; rapor hakkınızdan düşmez.'} onClick={() => void suretYazdir()}>Suret yazdır</button>
            {salt.user ? <Link to="/ayarlar/kullanicilar" className="btn-outline">← Kullanıcılar</Link> : <Link to="/hesabim" className="btn-outline">← Hesabım</Link>}</>} />
        <div className="no-print -mt-2 mb-4 rounded-lg border border-krem-200 bg-white/70 px-3 py-2 text-xs text-gri" data-testid="salt-okunur">
          Bu görünüm raporun üretildiği andaki, sunucuda saklanan dosya verisini gösterir; düzenlenemez, açık dosyanız değişmez. Metinler güncel içerik paketi ve ayarlarla yeniden dizilir.
          {' '}<b>Suret yazdır</b> aynı raporu her sayfasında «SURET — {raporNoMetni(salt.kayit.no)}» işaretiyle yeniden basar; rapor hakkından düşmez, DOCX verilmez.
          {(salt.kayit.suretSayisi ?? 0) > 0 && <> Bu kayıttan {salt.kayit.suretSayisi} suret alındı.</>}
          {salt.kayit.hash && <> Özet (SHA-256): <span className="break-all font-mono">{salt.kayit.hash}</span></>}
        </div>
        {uyari && <div role="alert" data-testid="rapor-engel" className="no-print -mt-2 mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{uyari}</div>}
      </> : <>
      <PageHeader title={tutanak ? 'Tutanak Önizleme — A4 Belge Modu' : 'Rapor Önizleme — A4 Belge Modu'} subtitle={tutanak ? `${pages.length} sayfa. Tutanağın çıktıdaki hâli: soldan bölümleri seçin, eksikleri tamamlayın, ardından PDF / DOCX / UYAP olarak alın.` : `${pages.length} sayfa. Raporun çıktıdaki hâli: soldan bölüm ve kart seçin, eksikleri tamamlayın, ardından PDF / DOCX / UYAP olarak alın.`}
        actions={<><RaporaCevir /><Toggle checked={yazmaAcik} onChange={setYazmaAcik} label={<span className="text-xs" title="Rapordaki yazıya tıklayıp üstüne yazın; araya yazı eklemek için yazıların arasındaki + işaretine basın. Hesaplanan değerler kilitlidir.">Üstüne yazarak düzenle</span>} /><Toggle checked={vurgula} onChange={setVurgula} label={<span className="text-xs">Eksikleri vurgula</span>} /><Toggle checked={showProv} onChange={setShowProv} label={<span className="text-xs">Kaynak notları</span>} /><button className="btn-outline" disabled={!!engel} title={engel ?? undefined} onClick={() => void ciktiIzni('docx').then((ok) => { if (ok) return Promise.all([import('@/lib/docx'), ciktiGorselleri()]).then(([m, gorseller]) => m.exportDocx(c, summary, all, settings, { bolumler, haricKartlar: haric, haricDurumlar: haricDurum }, gorseller, damgaYap(ok.kayit) ?? undefined)) })}>DOCX</button><button className="btn-outline" disabled={!!engel} title={engel ?? 'UYAP Doküman Editörü dosyası (.udf): UYAP Editör\'de açıp e-imza / m-imza ile imzalayın, Bilirkişi Portalı › Mahkemeye Evrak Gönder › Bilirkişi Raporu ile gönderin. Bir rapor hakkı düşer.'} data-testid="udf-indir" onClick={() => void ciktiIzni('udf').then((ok) => { if (ok) return Promise.all([import('@/lib/udf'), ciktiGorselleri()]).then(([m, gorseller]) => m.exportUdf(c, summary, all, settings, { bolumler, haricKartlar: haric, haricDurumlar: haricDurum }, gorseller, damgaYap(ok.kayit) ?? undefined)) })}>UYAP (.udf)</button><button className="btn-primary" disabled={!!engel} title={engel ?? undefined} onClick={() => void yazdir()}>PDF / Yazdır</button></>} />
      {(uyari ?? engel) && <div role="alert" data-testid="rapor-engel" className="no-print -mt-2 mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{uyari ?? engel}</div>}
      {!engel && typeof user?.kalanPdf === 'number' && <p className="no-print -mt-2 mb-3 text-xs text-gri">Kalan rapor çıktısı hakkı (PDF + DOCX + UYAP): <b>{user.kalanPdf}</b>{user.pdfSiniri != null ? ` / ${user.pdfSiniri}` : ''}</p>}
      {user?.role !== 'admin' && (
        <div role="note" data-testid="uyap-geri-bildirim" className="no-print -mt-1 mb-3 rounded-lg border border-altin/50 bg-altin-100/60 px-3 py-2 text-sm text-bronz">
          <b>UYAP Editör'ünüz varsa bize yardım edin:</b> «UYAP (.udf)» düğmesiyle indirdiğiniz raporu UYAP Editör'de açın ve sonucu
          {' '}(sorunsuz açıldı mı; bozuk görünen yer varsa ekran görüntüsüyle) yöneticiye bildirin. Geri bildirim yapan kullanıcıya <b>5 ücretsiz rapor hakkı</b> tanımlanır.
        </div>
      )}
      {oncekiler.length > 0 && (
        <div role="status" data-testid="dosya-rapor-uyari" className="no-print -mt-1 mb-3 rounded-lg border border-camgobegi/40 bg-camgobegi-100/60 px-3 py-2 text-sm text-lacivert">
          Bu dosyadan daha önce <b>{oncekiler.length}</b> rapor üretildi (son: <b>{raporNoMetni(oncekiler[0].no)}</b>, {new Date(oncekiler[0].tarih).toLocaleString('tr-TR')}).
          {' '}Dosyada değişiklik yapıp yeniden çıktı alırsanız bu <b>yeni bir rapor</b> sayılır: yeni rapor numarası verilir ve rapor hakkınızdan 1 düşer.
          {' '}Aynı raporun bir kopyası gerekiyorsa <Link to={`/hesabim/rapor/${encodeURIComponent(oncekiler[0].id)}`} className="underline">Hesabım › Suret yazdır</Link> (ücretsiz). Başka bir kaza için Dosya › Yeni dosya açın.
        </div>
      )}
      <div className="no-print -mt-3 mb-4 flex flex-wrap items-center gap-2" data-rehber="eksik-ozeti">
        {eksikler.length ? <Badge tone={hataSayisi ? 'kirmizi' : 'altin'} title={`${hataSayisi} zorunlu, ${eksikler.length - hataSayisi} öneri`}>{eksikler.length} eksik alan</Badge> : <Badge tone="yesil">Tüm alanlar dolu</Badge>}
        {eksikler.length > 0 && <button className="inline-flex items-center text-xs text-lacivert underline-offset-2 hover:underline max-sm:min-h-11 max-sm:px-2" onClick={() => setPanel('eksikler')}>Eksikleri gör</button>}
      </div>
      </>}

      <div className={cn('print-block grid gap-4', !salt && 'lg:grid-cols-[320px_1fr]')}>
        {!salt && <aside className="no-print kart self-start p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto scroll-thin">
          <Tabs value={panel} onChange={setPanel} tabs={[{ id: 'icerik', label: 'İçerik' }, ...(mahkeme ? [{ id: 'metinler' as const, label: 'Metinler' }] : []), ...(duzenSayisi ? [{ id: 'duzenler' as const, label: 'Düzenlemeler', count: duzenSayisi }] : []), { id: 'eksikler', label: 'Eksikler', count: eksikler.length }]} />
          {panel === 'metinler' && mahkeme ? <MahkemeMetinleri c={c} setField={setField} /> : panel === 'duzenler' && duzenSayisi ? (
            <DuzenListesi duzeltmeler={duzeltmeler} ekYazilar={ekYazilar} asillar={asillar} all={all} onDuzeltme={duzeltmeYaz} onEk={ekYaz} />
          ) : panel !== 'eksikler' ? (
            <div className="mt-3">
              {!tutanak && <div className="mb-3 rounded-lg border border-krem-200 bg-white/70 p-2" data-testid="rapor-duzeni">
                <div className="etiket mb-1">Rapor düzeni</div>
                <Segmented options={['mahkeme', 'serbest'] as ('mahkeme' | 'serbest')[]} value={mahkeme ? 'mahkeme' : 'serbest'} onChange={(v) => { if (v) setField('rapor.sablon', v) }} labels={RAPOR_DUZENI} size="xs" />
                <p className="mt-1 text-[11px] text-gri">{mahkeme ? `${labelSet.title.trim()} şablonu: kapak, içindekiler ve 7 ana bölüm. Aşağıda seçtikleriniz ilgili bölüme yerleşir.` : 'Mahkemeden bağımsız: SERESLER kendi rapor düzeni.'}</p>
                <div className="mt-2"><Toggle checked={baslikVar} onChange={(v) => setField(`rapor.bolumler.${BELGE_BASLIGI.id}`, v)} label={<span className="text-xs">{BELGE_BASLIGI.label}</span>} /></div>
              </div>}
              <div className="mb-2 flex items-center justify-between gap-2" data-rehber="rapor-icerigi">
                <span className="etiket">{tutanak ? 'Tutanak İçeriği' : 'Rapor İçeriği'}</span>
                <span className="flex gap-1"><button className="btn-outline !px-2 !py-0.5 text-[11px]" onClick={tumunuSec}>Tümünü seç</button><button className="btn-outline !px-2 !py-0.5 text-[11px]" onClick={hicbiriniSecme}>Hiçbirini seçme</button></span>
              </div>
              {tutanak ? <>
                <ul className="space-y-1 text-sm" data-testid="tutanak-icerigi">
                  {TUTANAK_BOLUMLERI.map((b) => <li key={b.id}><BolumKutusu checked={dahil(b.id)} onChange={(v) => setField(`rapor.bolumler.${b.id}`, v)} label={b.baslik} /></li>)}
                  {raporaGirenAranmadilar(c).length > 0 && <li><BolumKutusu checked={dahil(ARANMADI_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${ARANMADI_BOLUMU.id}`, v)} label={ARANMADI_BOLUMU.label} /></li>}
                  {krokiAdayi && <li><BolumKutusu checked={dahil(KROKI_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${KROKI_BOLUMU.id}`, v)} label={KROKI_BOLUMU.label} /></li>}
                  {ekAdayVar && <li><BolumKutusu checked={dahil(EKLER_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${EKLER_BOLUMU.id}`, v)} label={EKLER_BOLUMU.label} /></li>}
                </ul>
                {tutanakEkModul.length > 0 && <div className="mt-3" data-testid="tutanak-modulleri">
                  <div className="etiket mb-1">Modül sonuçları (isteğe bağlı)</div>
                  <ul className="space-y-1 text-sm">{tutanakEkModul.map((m) => <li key={m.id}><BolumKutusu checked={bolumler[m.id] === true} onChange={(v) => setField(`rapor.bolumler.${m.id}`, v)} label={m.baslik} /></li>)}</ul>
                  <p className="mt-1 text-[11px] text-gri">İşaretlemediğiniz modül sonucu tutanağa yazılmaz.</p>
                </div>}
                <p className="mt-3 text-[11px] text-gri">Boş bölümler tutanağa yazılmaz. Kazanın oluşunu, başlığının altındaki + ile önizlemede yazabilirsiniz.</p>
              </> : <>
              <DurumFiltresi cards={groups.flatMap((x) => x.cards)} haric={haricDurum} onToggle={toggleDurum} onYalniz={yalnizDurum} onHepsi={() => setField('rapor.haricDurumlar', [])} />
              <ul className="space-y-1 text-sm">
                {mahkeme && <>
                  <li><BolumKutusu checked={dahil('kapak')} onChange={(v) => setField('rapor.bolumler.kapak', v)} label="Kapak" /></li>
                  <li><BolumKutusu checked={dahil('taraflar')} onChange={(v) => setField('rapor.bolumler.taraflar', v)} label="Taraf ve görevlendirme bilgileri" /></li>
                  <li><BolumKutusu checked={dahil(ICINDEKILER_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${ICINDEKILER_BOLUMU.id}`, v)} label={ICINDEKILER_BOLUMU.label} /></li>
                  <li><BolumKutusu checked={girisYazisiVar(bolumler)} onChange={(v) => setField(`rapor.bolumler.${GIRIS_YAZISI.id}`, v)} label={<>{GIRIS_YAZISI.label} <Link to="/rapor/aciklamalar" className="text-[11px] text-camgobegi hover:underline">metni seç / düzenle</Link></>} /></li>
                  {ANA_BOLUMLER.map((b, i) => <li key={b.id}><BolumKutusu checked={dahil(b.id)} onChange={(v) => setField(`rapor.bolumler.${b.id}`, v)} label={<b className="text-xs">{i + 1}. {b.baslik}</b>} /></li>)}
                  <li className="etiket pt-2">3. ve 5. bölümün içeriği</li>
                </>}
                {SABIT_BOLUMLER.filter((b) => !mahkeme || b.id === 'yer-zaman').map((b) => <li key={b.id} className="space-y-1"><BolumKutusu checked={dahil(b.id)} onChange={(v) => setField(`rapor.bolumler.${b.id}`, v)} label={b.label} />
                  {b.id === 'yer-zaman' && VERI_BOLUMLERI.filter((x) => veriBolumleri.has(x.id)).map((x) => <BolumKutusu key={x.id} checked={dahil(x.id)} onChange={(v) => setField(`rapor.bolumler.${x.id}`, v)} label={x.label} />)}
                  {etkinModuller.filter((m) => modulYeri(m, order) === b.id).map((m) => <BolumKutusu key={m.manifest.id} checked={dahil(modulBolumId(m))} onChange={(v) => setField(`rapor.bolumler.${modulBolumId(m)}`, v)} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} />)}</li>)}
                {order.map((g) => {
                  const grp = groups.find((x) => x.g === g)
                  const moduller = etkinModuller.filter((m) => modulYeri(m, order) === g)
                  if (!grp && !moduller.length) return null
                  return (
                    <li key={g} className="space-y-1">
                      {grp && <GrupSecimi g={g} cards={grp.cards} dahil={dahil(g)} onGrup={(v) => setField(`rapor.bolumler.${g}`, v)} kartDahil={kartDahil} durumDisi={durumDisi} onKart={toggleKart} />}
                      {moduller.map((m) => <BolumKutusu key={m.manifest.id} checked={dahil(modulBolumId(m))} onChange={(v) => setField(`rapor.bolumler.${modulBolumId(m)}`, v)} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} />)}
                    </li>
                  )
                })}
                {etkinModuller.filter((m) => modulYeri(m, order) === 'sonuc-oncesi').map((m) => <li key={m.manifest.id}><BolumKutusu checked={dahil(modulBolumId(m)) && modulRapordaMi(c, m)} onChange={(v) => { setField(`rapor.bolumler.${modulBolumId(m)}`, v); if (m.manifest.id === 'sorumluluk') setField('modules.sorumluluk.raporaEkle', v) }} label={<span>{m.manifest.reportSections![0].title} <Badge tone="cam" className="ml-1">modül</Badge></span>} /></li>)}
                {raporaGirenAranmadilar(c).length > 0 && <li><BolumKutusu checked={dahil(ARANMADI_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${ARANMADI_BOLUMU.id}`, v)} label={`${ARANMADI_BOLUMU.label} (${raporaGirenAranmadilar(c).length})`} /></li>}
                {(ekBilirkisiSayisi > 0) && <li><BolumKutusu checked={dahil(EK_BILIRKISI_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${EK_BILIRKISI_BOLUMU.id}`, v)} label={<>{EK_BILIRKISI_BOLUMU.label} ({ekBilirkisiSayisi}) <Link to={EK_BILIRKISI_YOLU} className="text-[11px] text-camgobegi hover:underline">düzenle</Link></>} /></li>}
                {krokiAdayi && <li><BolumKutusu checked={dahil(KROKI_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${KROKI_BOLUMU.id}`, v)} label={KROKI_BOLUMU.label} /></li>}
                {ekAdayVar && !mahkeme && <li><BolumKutusu checked={dahil(EKLER_BOLUMU.id)} onChange={(v) => setField(`rapor.bolumler.${EKLER_BOLUMU.id}`, v)} label={EKLER_BOLUMU.label} /></li>}
                {!mahkeme && <li><BolumKutusu checked={dahil('sonuc')} onChange={(v) => setField('rapor.bolumler.sonuc', v)} label="Sonuç ve imza" /></li>}
              </ul>
              <p className="mt-3 text-[11px] text-gri">Seçimler Dosya ile birlikte saklanır; DOCX ve yazdırma aynı içeriği kullanır. Hariç tutulan kart: {haric.size}.</p>
              </>}
            </div>
          ) : (
            <div className="mt-3">
              {bosMutalaa.length > 0 && <div className="mb-2 rounded-md border border-camgobegi/40 bg-camgobegi-100/50 p-2 text-xs" data-testid="mutalaa-doldur"><p><b>{bosMutalaa.length}</b> kartın mütalaası boş ama seçimleri hazır metne yetiyor.</p><button type="button" className="btn-outline mt-1.5 !py-1 text-xs" onClick={() => bosMutalaa.forEach((k) => updateEntry(k.def.id, k.entityIndex, { mutalaaTaslak: 'kisa' }))}>Boş mütalaaları seçimlere göre doldur</button></div>}
              {eksikler.length === 0 ? <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">Tüm alanlar dolu.</p> : (
                <>
                  <p className="mb-2 text-[11px] text-gri">{hataSayisi} zorunlu · {eksikler.length - hataSayisi} öneri. Bağlantı ilgili alana götürür.</p>
                  <ul className="space-y-1 text-sm">
                    {eksikler.map((e) => (
                      <li key={e.id} className={cn('flex items-start gap-2 rounded-md px-2 py-1', e.level === 'hata' ? 'bg-red-50' : 'bg-altin-100/60')}>
                        <Badge tone={e.level === 'hata' ? 'kirmizi' : 'altin'} className="mt-0.5 shrink-0">{e.level === 'hata' ? 'Zorunlu' : 'Öneri'}</Badge>
                        <Link to={e.to} onClick={() => { if (e.to.startsWith('/rapor/onizleme')) setPanel(e.to.endsWith('#metinler') ? 'metinler' : 'icerik') }} className="text-lacivert underline-offset-2 hover:underline">{e.label}</Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </aside>}

        <DuzenBaglami.Provider value={duzenBaglami}>{duzenle && <BicimCubugu />}<div ref={belgeRef} data-rehber="rapor-belgesi" onClick={belgeTikla} className={cn('belge belge-kaydir min-w-0', duzenle && 'belge-duzenle', (mahkeme || tutanak) && 'belge-mahkeme', !salt && 'belge-onizleme')} onCopy={korumali ? (e) => e.preventDefault() : undefined} onCut={korumali ? (e) => e.preventDefault() : undefined}>
          {pages.map((p, i) => (
            <div key={i} className={cn('a4', p.tekSayfa && 'a4-tek')}>
              {salt && <div className="suret-isaret mb-1 border-2 border-black px-2 py-0.5 text-center text-[11px] font-bold tracking-wide" data-testid="suret-isaret">{suretMetni(salt.kayit)}</div>}
              <div data-sayfa-ust className="flow-root">
                {baslikVar && <ReportHeader pageNo={i + 1} total={pages.length} logo={p.logo} frozenDate={generatedAt} caseData={c} />}
                {tutanak ? <div className="pb-2 text-right text-[11px] font-bold">{tutanakSayfaBasi(c)}</div>
                  : mahkeme ? <div className={cn(baslikVar && 'mt-2')}><MahkemeSayfaBasi c={c} /></div>
                  : <div className={cn('mt-2 flex items-center justify-between text-[9px] text-gray-600', !baslikVar && 'mb-2')}><span>{p.title}</span><span>{c.dosya.dosyaNo}{!baslikVar && ` · Sayfa ${i + 1} / ${pages.length}`}</span></div>}
              </div>
              {p.body}
              <div className="absolute inset-x-[14mm] bottom-[8mm]">{mahkeme || tutanak ? <MahkemeSayfaAlti no={i + 1} toplam={pages.length} /> : <ReportFooter />}{damga && <div className="rapor-damga mt-0.5 text-center font-mono text-[7.5px]" data-testid="rapor-damga">{damga}</div>}</div>
            </div>
          ))}
          {pages.length === 0 && <div className="kart p-8 text-center text-sm text-gri">Hiçbir bölüm seçilmedi. Soldaki "Rapor İçeriği" panelinden bölüm seçin.</div>}
        </div></DuzenBaglami.Provider>
      </div>
    </div>
  )
}

/** Önizlemede yapılan düzenlemelerin listesi: yerine git, geri al; aslı sonradan değişenler işaretli */
function DuzenListesi({ duzeltmeler, ekYazilar, asillar, all, onDuzeltme, onEk }: { duzeltmeler: Record<string, Duzeltme>; ekYazilar: EkYazi[]; asillar: Map<string, string> | null; all: Map<string, EvaluatedCard>; onDuzeltme: (d: Record<string, Duzeltme>) => void; onEk: (x: EkYazi[]) => void }) {
  const git = (yer: string) => document.querySelector(`.belge [data-yer="${CSS.escape(yer)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  const kisa = (s: string) => (s.length > 110 ? `${s.slice(0, 110)}…` : s)
  return (
    <div className="mt-3 space-y-2 text-sm" data-testid="duzen-listesi">
      <p className="text-[11px] text-gri">Önizlemede değiştirdiğiniz ve eklediğiniz yazılar yalnız bu rapordadır; PDF, Word ve UYAP çıktısına aynen girer. Mütalaa, soru, açıklama ve ana bölüm metinleri burada listelenmez: onlar kendi yerinde değişir.</p>
      {Object.entries(duzeltmeler).map(([yer, d]) => {
        const simdi = asillar?.get(yer), eskidi = simdi !== undefined && simdi !== gorunen(d.asil)
        return (
          <div key={yer} className="rounded-md border border-krem-200 bg-white p-2">
            <button type="button" className="text-left font-medium text-lacivert hover:underline" onClick={() => git(yer)}>{yerAdi(yer, all)}</button>
            <p className="text-xs text-gri">{d.metin ? kisa(d.metin) : <i>silindi</i>}</p>
            {eskidi && <p className="mt-1 rounded bg-amber-50 px-1.5 py-1 text-[11px] text-amber-900">Bu yazının aslı değişti, kontrol edin. Yeni hâli: {simdi ? kisa(simdi) : '(boş)'}</p>}
            <div className="mt-1 flex gap-2 text-xs"><button type="button" className="text-red-700 hover:underline" onClick={() => { const x = { ...duzeltmeler }; delete x[yer]; onDuzeltme(x) }}>Geri al</button>
              {eskidi && <button type="button" className="text-camgobegi hover:underline" onClick={() => onDuzeltme({ ...duzeltmeler, [yer]: { ...d, asil: simdi! } })}>Benimki kalsın</button>}</div>
          </div>)
      })}
      {ekYazilar.filter((x) => x.metin).map((x) => (
        <div key={x.id} className="rounded-md border border-krem-200 bg-white p-2">
          <button type="button" className="text-left font-medium text-lacivert hover:underline" onClick={() => git(`ek|${x.id}`)}>Eklenen yazı — {yerAdi(x.yer, all)}</button>
          <p className="text-xs text-gri">{kisa(x.metin)}</p>
          <button type="button" className="mt-1 text-xs text-red-700 hover:underline" onClick={() => onEk(ekYazilar.filter((y) => y.id !== x.id))}>Sil</button>
        </div>
      ))}
    </div>
  )
}

/** Rapora dahil bölümlerdeki boş alanları toplar; her satır ilgili sayfaya bağlanır. */
function eksikleriBul(c: CaseData, labels: string[], dahil: (id: string) => boolean, kartlar: EvaluatedCard[], moduller: ModuleDefinition[]): Eksik[] {
  const out: Eksik[] = []
  // Veri Girişi'nde "Aranmadı" yapılan alan eksik sayılmaz (src/engine/aranma.ts)
  const ekle = (id: string, level: Eksik['level'], label: string, to: string, v: unknown) => { if (bos(v) && !aranmadiMi(c, id)) out.push({ id, level, label, to }) }
  if (dahil('kapak') || dahil('taraflar') || dahil('yer-zaman')) {
    ekle('dosya.dosyaNo', 'hata', 'Dosya no', '/dosya/giris', c.dosya.dosyaNo)
    ekle('dosya.mahkemeAdi', 'hata', 'Mahkeme adı', '/dosya/giris', c.dosya.mahkemeAdi)
    ekle('dosya.il', 'hata', 'İl', '/dosya/giris', c.dosya.il)
    ekle('dosya.ilce', 'uyari', 'İlçe', '/dosya/giris', c.dosya.ilce)
    ekle('dosya.suc', 'uyari', 'Suç / kaza türü', '/dosya/giris', c.dosya.suc)
  }
  if (dahil('yer-zaman')) {
    ekle('kazaYeri.tarih', 'hata', 'Kaza tarihi', '/dosya/veri#kazaYeri.tarih', c.kazaYeri.tarih)
    ekle('kazaYeri.saat', 'hata', 'Kaza saati', '/dosya/veri#kazaYeri.saat', c.kazaYeri.saat)
    ekle('kazaYeri.adres', 'uyari', 'Kaza adresi', '/dosya/veri#kazaYeri.adres', c.kazaYeri.adres)
  }
  if (dahil('taraflar')) {
    labels.slice(0, 6).forEach((l, i) => ekle(`taraflar.slot${i + 1}`, 'uyari', `Taraf: ${l.trim()}`, `/dosya/veri#taraflar.slot${i + 1}`, c.taraflar[`slot${i + 1}`]))
  }
  if (dahil('taraflar') || dahil('sonuc')) {
    ekle('bilirkisi.ad', 'hata', 'Bilirkişi adı', '/dosya/veri#bilirkisi.ad', c.bilirkisi.ad)
    ekle('bilirkisi.uzmanlik', 'uyari', 'Bilirkişi uzmanlık alanı', '/dosya/veri#bilirkisi.uzmanlik', c.bilirkisi.uzmanlik)
    ekle('bilirkisi.sicilNo', 'uyari', 'Bilirkişi sicil no', '/dosya/veri#bilirkisi.sicilNo', c.bilirkisi.sicilNo)
  }
  for (const k of kartlar) {
    if (kartAranmadi(c, k.def, k.entityIndex)) continue
    const ad = `${k.def.title}${k.entityIndex !== null ? ` — ${ENTITY_KINDS.find((e) => e.factorKind === k.def.perEntity)?.singular ?? ''} ${k.entityIndex + 1}` : ''}`
    const key = keyOf(k.def.id, k.entityIndex), to = kartRotasi(k), e = k.entry, r = k.result
    ekle(`${key}:inceleme`, 'hata', `${ad}: ${r.durumGirdisi === 'derece' ? 'Nedensellik derecesi' : 'İnceleme Durumu'}`, to, r.durumSecimi)
    if (r.durum === 'ETKEN' || r.durum === 'İNCELENMELİ') ekle(`${key}:muteala`, 'hata', `${ad}: Müteala (${r.durum})`, to, e?.muteala)
    if (e?.mutalaaTaslak && e.muteala) out.push({ id: `${key}:taslak`, level: 'uyari', label: `${ad}: hazır mütalaayı gözden geçirin`, to })
    // Araştırılmayan husus: tespit yöntemi ve sorumlu istenmez, yalnız gerekçesi (mütalaa) hatırlatılır
    if (r.durum === OZEL_INCELEMELI) { ekle(`${key}:muteala`, 'uyari', `${ad}: Müteala (${r.durum})`, to, e?.muteala); continue }
    if (!(e?.tespit?.yontemler ?? []).some(Boolean)) out.push({ id: `${key}:tespit`, level: 'uyari', label: `${ad}: Tespit yöntemi`, to })
    ekle(`${key}:sorumlu`, 'uyari', `${ad}: Sorumlu`, to, e?.sorumlu)
  }
  for (const m of moduller) {
    if (m.manifest.id === 'gunes-etkenligi') {
      const md = (c.modules['gunes-etkenligi'] ?? {}) as { konum?: { lat?: number; lon?: number } }
      if (!konumOku(c.kazaYeri.konum) && !konumOku(md.konum) && !aranmadiMi(c, 'kazaYeri.konum')) out.push({ id: 'gunes:konum', level: 'hata', label: 'Güneş modülü: kaza yeri konumu (enlem / boylam — Veri Girişi, 1.7 Adres yanında)', to: '/dosya/veri#alan-kazaYeri.konum' })
      c.araclar.forEach((a, i) => { if (parseNumberTR(a.seyirYonu) === undefined && !aranmadiMi(c, `araclar[${i}].seyirYonu`)) out.push({ id: `gunes:heading${i}`, level: 'hata', label: `Güneş modülü: Araç ${i + 1} seyir yönü (heading)`, to: '/modul/gunes/vaka' }) })
    }
    if (m.manifest.id === 'kacinma-mutalaa') {
      const md = (c.modules['kacinma-mutalaa'] ?? {}) as { suruculer?: { aldigiYol?: unknown; yolunZamani?: unknown; temelKusurPuani?: unknown }[] }
      c.suruculer.forEach((_, i) => {
        const s = md.suruculer?.[i] ?? {}, o = kacinmaOlcusu(s, c.suruculer[i])
        ekle(`kacinma:y${i}`, 'hata', `Kaçınma: Sürücü ${i + 1} aldığı yol (y)`, '/modul/kacinma', o.kamera ? o.y : s.aldigiYol)
        ekle(`kacinma:t${i}`, 'hata', `Kaçınma: Sürücü ${i + 1} yolun zamanı (t)`, '/modul/kacinma', o.kamera ? o.t : s.yolunZamani)
        ekle(`kacinma:kusur${i}`, 'hata', `Kaçınma: Sürücü ${i + 1} temel kusur puanı`, '/modul/kacinma', s.temelKusurPuani)
      })
    }
  }
  // Sürücü – araç eşleşmesi
  if (dahil('arac-bilgileri') || dahil('surucu')) eslesmeUyarilari(c).forEach((u, i) => out.push({ id: `eslesme:${i}`, level: 'uyari', label: u.metin, to: `/dosya/veri#araclar[${u.arac ?? 0}].surucu` }))
  return out
}

/** ST-02 kartının rapor bloğu ('3.' sayfası düzeni: 1. Tanım … 8. Tedbir, Mütalaa, Sorumlu). */
function St02Blok({ k, kisa, showProv, vurgula, fotoNo }: { k: EvaluatedCard; kisa: boolean; showProv: boolean; vurgula: boolean; fotoNo?: number[] }) {
  const r = k.result, d = k.def, e = k.entry, s = r.st02!
  const { acik, duzeltmeler, suret } = useContext(DuzenBaglami)
  const Y = (alan: string, metin: string) => <Yazi yer={kartYeri(k, alan)} metin={metin} />
  const degisti = (alan: string) => kartYeri(k, alan) in duzeltmeler
  const dereceBos = !s.derece
  const mutealaBos = (r.durum === 'ETKEN' || r.durum === 'İNCELENMELİ') && !e?.muteala
  const eksikSinif = 'bg-amber-100 text-amber-900 print:bg-transparent print:text-inherit'
  const Row = ({ l, v, span = true, cls }: { l: string; v: React.ReactNode; span?: boolean; cls?: string }) => <tr><td className="w-44 border-t border-black px-2 py-0.5 font-bold">{l}</td><td colSpan={span ? 3 : 1} className={cn('border-t border-black px-2 py-0.5 text-justify', cls)}>{v}</td></tr>
  return (
    <div className="mb-3 break-inside-avoid border border-black">
      <div className="flex items-center justify-between bg-gray-100 px-2 py-0.5"><b>{d.title}</b><span className="flex items-center gap-2">{r.ekDosyaBayragi && <span className="text-[10px]">📎 {r.ekDosyaBayragi}</span>}<StatusChip value={r.durum} defined={r.durumDefined} size="sm" /></span></div>
      <table className="w-full"><tbody>
        {!kisa && (r.aciklama || !degisti('aciklama')) && <Row l="1. Tanım" v={Y('aciklama', r.aciklama)} />}
        {!kisa && r.nedensellik && <Row l="3. Nedensellik tanımı" v={Y('nedensellik', r.nedensellik)} />}
        <tr><td className="w-44 border-t border-black px-2 py-0.5 font-bold">5. Durum sınıflandırması</td><td className="border-t border-black px-2 py-0.5">{r.valueText || '—'}</td><td className="w-40 border-t border-l border-black px-2 py-0.5 font-bold">4. Nedensellik derecesi</td><td className={cn('border-t border-black px-2 py-0.5', vurgula && dereceBos && eksikSinif)}>{vurgula && dereceBos ? '— seçilmedi —' : s.derece}</td></tr>
        {!kisa && s.sinifAciklama && <Row l="Sınıf açıklaması" v={Y('st02.sinifAciklama', s.sinifAciklama)} />}
        {!kisa && (s.teknikTanim || s.uygulama) && <Row l="Teknik tanım / uygulama" v={<>{s.teknikTanim && Y('st02.teknikTanim', s.teknikTanim)}{s.teknikTanim && s.uygulama && ' · '}{s.uygulama && Y('st02.uygulama', s.uygulama)}</>} />}
        <tr><td className="border-t border-black px-2 py-0.5 font-bold">Durum</td><td className="border-t border-black px-2 py-0.5">{r.durumDefined ? r.durum : '⚠ Kural tanımsız'}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">6. Somut tespit</td><td className="border-t border-black px-2 py-0.5">{s.somutKod}{s.somutKod && s.somutTespit && ' — '}{Y('st02.somutTespit', s.somutTespit)}</td></tr>
        {!kisa && <>
          <tr><td className="border-t border-black px-2 py-0.5 font-bold">7. İnceleme durumu</td><td className="border-t border-black px-2 py-0.5">{[s.incelemeKod, s.incelemeDurumu].filter(Boolean).join(' — ')}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">8. Tedbir alma durumu</td><td className="border-t border-black px-2 py-0.5">{s.tedbirKod}{s.tedbirKod && s.tedbir && ' — '}{Y('st02.tedbir', s.tedbir)}</td></tr>
          {s.delilKodlari && <Row l="Delil kodları" v={Y('st02.delilKodlari', s.delilKodlari)} />}
          {s.egimNotu && <Row l="Yaklaşık eğim (not)" v={Y('st02.egimNotu', s.egimNotu)} />}
          {/* Karttan kaldırılan eski seçim: yalnız üretildiği gün bu satırı taşıyan dondurulmuş kopyada görünür */}
          {suret && s.uzmanlik && <Row l="9. İlgili mühendislik alanı" v={Y('st02.uzmanlik', s.uzmanlik)} />}
          {(s.tamamlayici ?? []).map((t, i) => <Row key={`tm${i}`} l={`Tamamlayıcı açıklama${t.ad ? ` (${t.ad})` : ''}`} v={<>{t.aciklama && <p>{Y(`st02.tamamlayici[${i}].aciklama`, t.aciklama)}</p>}{t.nedensellik && <p><b>Nedensellik:</b> {Y(`st02.tamamlayici[${i}].nedensellik`, t.nedensellik)}</p>}{t.sorun && <p><b>Sorun:</b> {Y(`st02.tamamlayici[${i}].sorun`, t.sorun)}</p>}{t.sonuc && <p><b>Sonuç:</b> {Y(`st02.tamamlayici[${i}].sonuc`, t.sonuc)}</p>}</>} />)}
          {e?.muteala && <Row l="Mütalaa" v={<Yazi yer={`muteala|${keyOf(d.id, k.entityIndex)}`} metin={e?.muteala ?? ''} bos="— doldurulmadı, yazmak için tıklayın —" satirli />} />}
          {vurgula && mutealaBos && <Row l="Mütalaa" v={acik ? <Yazi yer={`muteala|${keyOf(d.id, k.entityIndex)}`} metin={e?.muteala ?? ''} bos="— doldurulmadı, yazmak için tıklayın —" satirli /> : <span className="print:hidden">— doldurulmadı —</span>} cls={eksikSinif} />}
          <tr><td className="border-t border-black px-2 py-0.5 font-bold">Sorumlu Tespiti</td><td className="border-t border-black px-2 py-0.5">{e?.sorumlu}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">Hâkim / Savcı Tespit</td><td className="border-t border-black px-2 py-0.5">{e?.hakimSavciTespit}</td></tr>
        </>}
        {showProv && <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[9px] text-gray-600">{r.provenance.map((p) => `${p.step}: ${p.detail}${p.source ? ` [${p.source}]` : ''}`).join(' · ')}</td></tr>}
        {fotoNo?.length ? <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[10px]">{fotoNoMetni(fotoNo)}</td></tr> : null}
      </tbody></table>
    </div>
  )
}

const VeriTablosuBlok = ({ t, c }: { t: VeriTablosu; c: CaseData }) => <div className="veri-tablosu"><RaporBlokGorunumu b={{ tur: 'altbaslik', metin: t.baslik }} /><RaporBlokGorunumu b={{ tur: 'tablo', satirlar: satirlariDuzelt(c, t.yer, t.satirlar), etiketSutunu: true, yer: t.yer }} /></div>

/** Rapordaki ek görseli (A4 ızgarasında; içerik IndexedDB'den / gerekirse sunucudan) */
function RaporFoto({ caseId, o }: { caseId: string; o: RaporEkOgesi }) {
  const { url, durum } = useEkUrl(caseId, o.meta)
  return (
    <figure className="break-inside-avoid text-center">
      <div className="flex h-[95mm] items-center justify-center border border-gray-300 bg-white">
        {url ? <img src={url} alt={fotoEtiketi(o)} className="max-h-full max-w-full object-contain" /> : <span className="text-[10px] italic text-gray-500">{durum === 'yok' ? 'Görsel bu cihazda bulunamadı' : 'Yükleniyor…'}</span>}
      </div>
      <figcaption className="mt-1 text-[10px]">{fotoEtiketi(o)}</figcaption>
    </figure>
  )
}

function BolumKutusu({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode }) {
  return <label className="flex items-start gap-2 rounded px-1 py-0.5 hover:bg-krem"><input type="checkbox" className="mt-1" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span className={cn(!checked && 'text-gri line-through')}>{label}</span></label>
}

const DURUM_RENK: Record<string, string> = { ETKEN: 'bg-red-600', 'İNCELENMELİ': 'bg-sky-500', 'ETKEN DEĞİL': 'bg-emerald-600', 'ÖZEL İNCELEMELİ': 'bg-d-ozel', diger: 'bg-amber-500', bos: 'bg-gray-300' }
function DurumNokta({ durum, defined }: { durum: string; defined: boolean }) {
  return <span className={cn('mr-1 inline-block h-2 w-2 rounded-full align-middle', DURUM_RENK[durumKategori(durum, defined)])} title={durum || 'durum yok'} />
}

/** Durum filtresi: işareti kaldırılan durumdaki kartlar raporda, DOCX'te ve yazdırmada yer almaz (Dosya ile saklanır). */
function DurumFiltresi({ cards, haric, onToggle, onYalniz, onHepsi }: { cards: EvaluatedCard[]; haric: Set<string>; onToggle: (id: string, on: boolean) => void; onYalniz: (id: string) => void; onHepsi: () => void }) {
  const sayi = (id: string) => cards.filter((k) => durumKategori(k.result.durum, k.result.durumDefined) === id).length
  return (
    <div role="group" aria-label="Durum filtresi" className="mb-3 rounded-lg border border-krem-200 bg-white/70 p-2">
      <div className="mb-1 flex items-center justify-between"><span className="etiket">Durum filtresi</span>{haric.size > 0 && <button className="text-[11px] text-camgobegi hover:underline" onClick={onHepsi}>tümü</button>}</div>
      <ul className="space-y-0.5 text-xs">
        {DURUM_KATEGORILERI.map((d) => (
          <li key={d.id} className="flex items-center gap-2">
            <label className="flex flex-1 cursor-pointer items-center gap-2">
              <input type="checkbox" checked={!haric.has(d.id)} onChange={(e) => onToggle(d.id, e.target.checked)} />
              <span className={cn('inline-block h-2 w-2 rounded-full', DURUM_RENK[d.id])} />
              <span className={haric.has(d.id) ? 'text-gri line-through' : ''}>{d.label}</span>
            </label>
            <span className="font-mono text-[11px] text-gri">{sayi(d.id)}</span>
            <button className="inline-flex items-center text-[10px] text-camgobegi hover:underline max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center max-sm:text-xs" onClick={() => onYalniz(d.id)} title={`Yalnız ${d.label} kartlarını rapora al`}>yalnız</button>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] text-gri">Filtre kartın güncel durumuna göre çalışır: durum değişirse kart kendiliğinden girer/çıkar.</p>
    </div>
  )
}

/** Etken grubu: grup onay kutusu + açılır kart listesi (varlık başına). */
function GrupSecimi({ g, cards, dahil, onGrup, kartDahil, durumDisi, onKart }: { g: string; cards: EvaluatedCard[]; dahil: boolean; onGrup: (v: boolean) => void; kartDahil: (k: EvaluatedCard) => boolean; durumDisi: (k: EvaluatedCard) => boolean; onKart: (k: EvaluatedCard, on: boolean) => void }) {
  const secili = cards.filter(kartDahil).length
  const settings = useSettingsStore((s) => s.settings)
  return (
    <details className="group">
      <summary className="flex cursor-pointer items-start gap-2 rounded px-1 py-0.5 hover:bg-krem [&::-webkit-details-marker]:hidden">
        <input type="checkbox" className="mt-1" checked={dahil} onChange={(e) => onGrup(e.target.checked)} onClick={(e) => e.stopPropagation()} />
        <span className={cn('flex-1', !dahil && 'text-gri line-through')}>{groupTitle(settings, g)}</span>
        <span className="text-[11px] text-gri">{secili}/{cards.length} <span className="inline-block transition-transform group-open:rotate-90">▸</span></span>
      </summary>
      <ul className="ml-6 mt-1 space-y-0.5 border-l border-krem-200 pl-2 text-xs">
        {cards.map((k) => {
          const ek = ENTITY_KINDS.find((e) => e.factorKind === k.def.perEntity)
          return <li key={keyOf(k.def.id, k.entityIndex)} className={durumDisi(k) ? 'opacity-50' : undefined} title={durumDisi(k) ? `Durum filtresiyle hariç (${k.result.durum || 'boş'})` : undefined}><BolumKutusu checked={dahil && kartDahil(k)} onChange={(v) => !durumDisi(k) && onKart(k, v)} label={<><DurumNokta durum={k.result.durum} defined={k.result.durumDefined} />{k.def.displayCode && <span className="font-mono text-gri">{k.def.displayCode.replace(/\.$/, '')} </span>}{k.def.title.replace(/^\s*[\d.]+\s*/, '')}{k.entityIndex !== null && <span className="text-gri"> — {ek?.singular} {k.entityIndex + 1}</span>}</>} /></li>
        })}
      </ul>
    </details>
  )
}

function KartBlok({ k, kisa, showProv, vurgula, fotoNo }: { k: EvaluatedCard; kisa: boolean; showProv: boolean; vurgula: boolean; fotoNo?: number[] }) {
  const r = k.result, d = k.def, e = k.entry
  const { acik } = useContext(DuzenBaglami)
  const Y = (alan: string, metin: string) => <Yazi yer={kartYeri(k, alan)} metin={metin} />
  const ayarlar = useSettingsStore((s) => s.settings)
  const delilKodlari = useMemo(() => effectiveEvidenceCodes(ayarlar), [ayarlar])
  if (r.st02) return <St02Blok k={k} kisa={kisa} showProv={showProv} vurgula={vurgula} fotoNo={fotoNo} />
  // Eksik alan vurgusu: ekranda sarı arka plan, yazdırmada arka plan kalkar ama metin kalır
  const secimBos = !r.durumSecimi, derece = r.durumGirdisi === 'derece'
  const mutealaBos = (r.durum === 'ETKEN' || r.durum === 'İNCELENMELİ') && !e?.muteala
  const eksikSinif = 'bg-amber-100 text-amber-900 print:bg-transparent print:text-inherit'
  const kisi = kisiKartiSatirlari(k)
  const satir = ([l, v]: [string, string]) => <tr key={l}><td className="w-32 border-t border-black px-2 py-0.5 font-bold">{l}</td><td colSpan={3} className="border-t border-black px-2 py-0.5">{v}</td></tr>
  return (
    <div className="mb-3 break-inside-avoid border border-black">
      <div className="flex items-center justify-between bg-gray-100 px-2 py-0.5"><b>{d.title}</b><span className="flex items-center gap-2">{r.ekDosyaBayragi && <span className="text-[10px]">{r.ekDosyaBayragi}</span>}<StatusChip value={r.durum} defined={r.durumDefined} size="sm" /></span></div>
      <table className="w-full"><tbody>
        {kisi.bas.map(satir)}
        <tr><td className="w-32 border-t border-black px-2 py-0.5 font-bold">{d.subTitle || 'Değer'}</td><td className="border-t border-black px-2 py-0.5">{r.valueText}</td><td className="w-40 border-t border-l border-black px-2 py-0.5 font-bold">Kazada Durumu</td><td className="border-t border-black px-2 py-0.5">{Y('kazadaDurumu', r.kazadaDurumu)}</td></tr>
        <tr><td className="border-t border-black px-2 py-0.5 font-bold">{derece ? 'Nedensellik derecesi' : 'İnceleme Durumu'}</td><td className={cn('border-t border-black px-2 py-0.5', vurgula && secimBos && eksikSinif)}>{vurgula && secimBos ? <span className="print:hidden">— doldurulmadı —</span> : r.durumSecimi}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">Durum</td><td className="border-t border-black px-2 py-0.5">{r.durumDefined ? r.durum : '⚠ Kural tanımsız'}</td></tr>
        {derece && r.incelemeDurumu && satir(['İnceleme Durumu', r.incelemeDurumu])}
        {!kisa && <>
          {r.aciklama && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Açıklama</td><td colSpan={3} className="border-t border-black px-2 py-0.5 text-justify">{Y('aciklama', r.aciklama)}</td></tr>}
          {r.nedensellik && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Nedensellik</td><td colSpan={3} className="border-t border-black px-2 py-0.5 text-justify">{Y('nedensellik', r.nedensellik)}</td></tr>}
          {e?.muteala && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Müteala</td><td colSpan={3} className="border-t border-black px-2 py-0.5 whitespace-pre-wrap"><Yazi yer={`muteala|${keyOf(d.id, k.entityIndex)}`} metin={e?.muteala ?? ''} bos="— doldurulmadı, yazmak için tıklayın —" satirli /></td></tr>}
          {vurgula && mutealaBos && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Müteala</td><td colSpan={3} className={cn('border-t border-black px-2 py-0.5', eksikSinif)}>{acik ? <Yazi yer={`muteala|${keyOf(d.id, k.entityIndex)}`} metin={e?.muteala ?? ''} bos="— doldurulmadı, yazmak için tıklayın —" satirli /> : <span className="print:hidden">— doldurulmadı —</span>}</td></tr>}
          {r.sorunAciklama && <tr><td className="border-t border-black px-2 py-0.5 font-bold">Sorun açıklama</td><td colSpan={3} className="border-t border-black px-2 py-0.5">{Y('sorunAciklama', r.sorunAciklama)}</td></tr>}
          {kisi.son.map(satir)}
          <tr><td className="border-t border-black px-2 py-0.5 font-bold">Tespit Yöntemi</td><td className="border-t border-black px-2 py-0.5">{Y('tespit', k.tespitMetni ?? tespitCumlesi(e?.tespit, delilKodlari))}</td><td className="border-t border-l border-black px-2 py-0.5 font-bold">Sorumlu</td><td className="border-t border-black px-2 py-0.5">{e?.sorumlu} {e?.hakimSavciTespit && <span className="text-[10px]">· {e.hakimSavciTespit}</span>}</td></tr>
        </>}
        {showProv && <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[9px] text-gray-600">{r.provenance.map((p) => `${p.step}: ${p.detail}${p.source ? ` [${p.source}]` : ''}`).join(' · ')}</td></tr>}
        {fotoNo?.length ? <tr><td colSpan={4} className="border-t border-black px-2 py-0.5 text-[10px]">{fotoNoMetni(fotoNo)}</td></tr> : null}
      </tbody></table>
    </div>
  )
}
