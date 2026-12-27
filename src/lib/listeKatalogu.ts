/**
 * Ayarlar › Listeler'in kataloğu: seçenek listeleri, ekranda göründükleri yere göre. Excel'den gelen 260'tan fazla listenin çoğu
 * hiçbir yerde kullanılmaz ya da kullanılan bir listenin kopyasıdır; burada yalnız gerçekten ekrana gelenler bulunur.
 *  - liste: seçenekler LISTS'ten (yönetici değişikliği settings.listOverrides)
 *  - sinif: ST-02 kartının sınıfları; hem kartta hem Veri Girişi'ndeki alanda (değişiklik contentOverrides[kart].st02.siniflar)
 *  - kartListesi: bir kartın tespit / inceleme / tedbir / delil listeleri (lib/kartListeleri); aramada hep en sondadır
 *  - kusur: raporun Kurumlar'dan Kusur Oranları'na kadarki bölümlerinin metinleri; tarafa göre ayrı (lib/kusurMetinleri)
 *  - kart / sekme: başka ekranda düzenlenir; aramada bulunup oraya götürür
 */
import { INPUT_FIELDS, ISTATISTIK_METINLERI, listIdForCell, listItems, LISTS, effectiveEvidenceCodes } from '@/content'
import { alanEtiketi } from '@/content/alanEtiketleri'
import { applyOverride } from '@/engine/overrides'
import { effectiveFactors, groupTitle } from '@/engine/selectors'
import type { FactorDef } from '@/engine/types'
import { numarasiz } from '@/lib/etiket'
import { KART_BOLUMLERI, kartListesiDegisti, kartSecenekleri } from '@/lib/kartListeleri'
import { baslikAnahtari, blokBasligi, istatistikBloklari, type IstatistikBlok } from '@/lib/istatistikMetinleri'
import { gecerliMetinler, KUSUR_LISTELERI, type KusurListesi } from '@/lib/kusurMetinleri'
import { BIRLESEN_ALANLAR } from '@/model/case'
import type { Settings } from '@/store/settingsStore'

export interface ListeYeri { ad: string; to?: string }
export interface ListeKaydi {
  /** liste kimliği ya da kart kimliği (adres: /ayarlar/listeler?liste=…) */
  id: string
  tur: 'liste' | 'sinif' | 'kart' | 'sekme' | 'kartListesi' | 'kusur'
  /** kartListesi: kart kimliği */
  kart?: string
  ad: string; bolum: string; yerler: ListeYeri[]
  ogeler: string[]; degisti: boolean
  /** kart / sekme: düzenlendiği ekran */
  to?: string
  uyari?: string
  /** İstatistik metin bloğu: başlığı da buradan düzenlenir (settings.textOverrides[istatistik.baslik.<kimlik>]) */
  blok?: IstatistikBlok
  kusur?: KusurListesi
}

type Alan = { path: string; section: string; label: string; listId: string | null; options?: string[] | null; localOptions?: string[] | null; st02FactorId?: string | null; kind: string }
const ALANLAR = [...(INPUT_FIELDS.grs1 as Alan[]), ...((INPUT_FIELDS as unknown as { legacy?: Alan[] }).legacy ?? [])]
const BOLUMLER = new Map((INPUT_FIELDS.sections as { id: string; title: string }[]).map((s) => [s.id, `Veri Girişi › ${numarasiz(s.title)}`]))
/** Listeden değil tarih / saat kutusundan doldurulan alanlar */
const LISTESIZ = /saat|dogumTarihi|Bitis$/i
export const etkenAdresi = (id: string) => `/ayarlar/bilgi-bankasi?etken=${encodeURIComponent(id)}`
const baslik = (s: string) => { const t = numarasiz(s).toLocaleLowerCase('tr-TR'); return t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1) }

/** Kodda adıyla kullanılan listeler: [kimlik, ad, bölüm, yerler] */
const ADLI: [string, string, string, ListeYeri[], string?][] = [
  ['mahkeme', 'Mahkeme', 'Giriş ve Kapak', [{ ad: 'Giriş ve Kapak › Mahkeme', to: '/dosya/giris' }], 'Dosya türü mahkemenin adından anlaşılır (ceza, hukuk, savcılık, icra sözcükleri).'],
  ['rapor-turu', 'Rapor türü', 'Giriş ve Kapak', [{ ad: 'Giriş ve Kapak › Rapor türü', to: '/dosya/giris' }]],
  ['trafik-buro', 'Trafik büro müdürlüğü (kaza tutanağı)', 'Giriş ve Kapak', [{ ad: 'Giriş ve Kapak › Trafik büro müdürlüğü', to: '/dosya/giris' }], '{İL} ve {İLÇE} seçilen yerin adıyla doldurulur; sabit bir ad da yazabilirsiniz.'],
  ['personel', 'Personel / bilirkişi adı', 'Giriş ve Kapak', [{ ad: 'Giriş ve Kapak › Personel adı', to: '/dosya/giris' }, { ad: 'Veri Girişi › Bilirkişi adı', to: '/dosya/veri#bilirkisi.ad' }]],
  ['firma', 'Firma', 'Giriş ve Kapak', [{ ad: 'Giriş ve Kapak › Firma', to: '/dosya/giris' }]],
  ['suc-turu', 'Suçun konusu', 'Giriş ve Kapak', [{ ad: 'Giriş ve Kapak › Suçun konusu', to: '/dosya/giris' }]],
  ['st02-derece', 'Nedensellik derecesi', 'Kartlarda ortak', [{ ad: 'Bütün kartlar › 4. Nedensellik derecesi' }], 'Kartın durumu (ETKEN, İNCELENMELİ…) bu adlara göre hesaplanır. Bir adı değiştirirseniz Kural Profilleri\'nde karşılığını da tanımlayın.'],
  ['uzmanlik-alani', 'Mühendislik alanı', 'Kartlarda ortak', [{ ad: 'Bütün kartlar › Ek bilirkişi gerekli' }, { ad: 'Ek Bilirkişiler › Uzmanlık alanı', to: '/rapor/bilirkisiler' }], 'Biçim: «Ad: neleri kapsadığı». Seçeneklerde yalnız ad (iki noktadan öncesi) görünür.'],
  ['ek-bilirkisi-turu', 'Ek bilirkişi türü', 'Kartlarda ortak', [{ ad: 'Bütün kartlar › Ek bilirkişi gerekli' }, { ad: 'Ek Bilirkişiler › Uzmanlık alanı', to: '/rapor/bilirkisiler' }], 'Mühendislik alanları bu listeye kendiliğinden eklenir (Mühendislik alanı listesi).'],
  ['bilirkisi-gorevi', 'Bilirkişinin görevi (ihtiyaç)', 'Kartlarda ortak', [{ ad: 'Ek Bilirkişiler › Görevi', to: '/rapor/bilirkisiler' }]],
  ['sorumlu', 'Sorumlu tespiti', 'Kartlarda ortak', [{ ad: 'Bütün kartlar › Sorumlu Tespiti' }]],
  ['hakim-savci-tespit', 'Hâkim / savcı tespiti', 'Kartlarda ortak', [{ ad: 'Bütün kartlar › Hâkim / Savcı Tespit' }]],
  ['tespit-yontemi', 'Tespit yöntemi', 'Kartlarda ortak', [{ ad: 'Sürücü, yolcu ve yaya kartları › Tespit Yöntemi' }]],
  ['tespit-dogrulama', 'Tespit doğrulama', 'Kartlarda ortak', [{ ad: 'Sürücü, yolcu ve yaya kartları › Tespit doğrulama' }]],
  ['yol-kesim', 'KGM yol / kesim no', 'İstatistik', [{ ad: 'Kazanın Yeri, Zamanı ve İstatistik', to: '/analiz/yer-istatistik' }]],
]
/** İstatistik sayfasındaki metin blokları (paket içeriği) */
export const ISTATISTIK_BLOKLARI: IstatistikBlok[] = istatistikBloklari(ISTATISTIK_METINLERI)
export const ISTATISTIK_BOLUMU = 'İstatistik › Metin blokları'
export const blokAdresi = (id: string) => `/analiz/yer-istatistik#blok-${id}`
const sinifAdlari = (f: FactorDef | undefined) => [...new Set((f?.st02?.siniflar ?? []).map((s) => s.ad.trim()).filter(Boolean))]

/** Veri Girişi alanının seçenekleri: liste, kartın yöneticice düzenlenmiş sınıfları ya da paketteki seçenekler */
export function girdiSecenekleri(f: Pick<Alan, 'listId' | 'options' | 'localOptions' | 'st02FactorId'>, settings: Pick<Settings, 'listOverrides' | 'contentOverrides'>): string[] {
  if (f.listId) return listItems(f.listId, settings.listOverrides)
  const ov = f.st02FactorId ? settings.contentOverrides[f.st02FactorId]?.st02?.siniflar : undefined
  return ov ? [...new Set(ov.map((s) => s.ad.trim()).filter(Boolean))] : (f.options ?? f.localOptions ?? [])
}
/** Alanın listesini düzenleyecek katalog kaydı (yoksa null) */
export const alanListesi = (f: Pick<Alan, 'path' | 'listId' | 'st02FactorId'> & { options?: string[] | null }): string | null => (LISTESIZ.test(f.path) ? null : f.listId ?? (f.options?.length ? f.st02FactorId ?? null : null))

export function listeKatalogu(settings: Settings): ListeKaydi[] {
  const out = new Map<string, ListeKaydi>()
  const listeEkle = (id: string, ad: string, bolum: string, yerler: ListeYeri[], uyari?: string) => {
    const v = out.get(id)
    if (v) { v.yerler.push(...yerler); return }
    out.set(id, { id, tur: 'liste', ad, bolum, yerler: [...yerler], ogeler: listItems(id, settings.listOverrides), degisti: !!settings.listOverrides[id], uyari })
  }
  for (const [id, ad, bolum, yerler, uyari] of ADLI.filter((x) => x[2] === 'Giriş ve Kapak')) listeEkle(id, ad, bolum, yerler, uyari)
  const kartlar = effectiveFactors(settings).filter((f) => !f.legacy && !f.draft)
  const kart = new Map(kartlar.map((f) => [f.id, f]))
  for (const f of ALANLAR) {
    if (BIRLESEN_ALANLAR[f.path] || f.kind === 'mirror') continue
    const id = alanListesi(f)
    if (!id) continue
    const ad = alanEtiketi(f.path, f.label), bolum = BOLUMLER.get(f.section) ?? 'Veri Girişi'
    const yer = { ad: `${bolum} › ${ad}`, to: `/dosya/veri#${f.path.replace('[]', '[0]')}` }
    if (f.listId) listeEkle(id, ad, bolum, [yer])
    else if (kart.has(id) && !out.has(id)) {
      const k = kart.get(id)!
      out.set(id, { id, tur: 'sinif', ad, bolum, yerler: [yer, { ad: `Kart ${k.title} › 5. Durum sınıflandırması` }], ogeler: sinifAdlari(k), degisti: !!settings.contentOverrides[id]?.st02?.siniflar })
    }
  }
  for (const [id, ad, bolum, yerler, uyari] of ADLI.filter((x) => x[2] !== 'Giriş ve Kapak')) listeEkle(id, ad, bolum, yerler, uyari)
  for (const b of ISTATISTIK_BLOKLARI) {
    const ad = blokBasligi(b, settings.textOverrides)
    out.set(b.liste, { id: b.liste, tur: 'liste', ad, bolum: ISTATISTIK_BOLUMU, yerler: [{ ad: `Kazanın Yeri, Zamanı ve İstatistik › Metin blokları › ${ad}`, to: blokAdresi(b.id) }], ogeler: listItems(b.liste, settings.listOverrides), degisti: !!settings.listOverrides[b.liste] || settings.textOverrides[baslikAnahtari(b.id)] !== undefined, blok: b,
      uyari: 'Sonu iki noktayla (:) biten seçenek grup başlığı gibi koyu görünür. Silinen ya da adı değişen seçenek, seçildiği dosyalarda «listede yok» notuyla kalır.' })
  }
  for (const l of KUSUR_LISTELERI) out.set(l.id, { id: l.id, tur: 'kusur', kusur: l, ad: l.ad, bolum: l.bolum, yerler: [l.yer], ogeler: gecerliMetinler(l, settings.listOverrides), degisti: !!settings.listOverrides[l.id], uyari: l.uyari })
  for (const k of kartlar) {
    if (out.has(k.id)) continue
    const bolum = `Kartlar › ${numarasiz(groupTitle(settings, k.group))}`, ad = baslik(k.title)
    if (k.st02) { out.set(k.id, { id: k.id, tur: 'sinif', ad, bolum, yerler: [{ ad: `Kart ${k.title} › 5. Durum sınıflandırması` }], ogeler: sinifAdlari(k), degisti: !!settings.contentOverrides[k.id]?.st02?.siniflar }); continue }
    const vs = k.valueSource as { kind: string; listId?: string }
    if (vs.kind === 'input') continue
    const secenekler = [...new Set(k.options.filter((o) => !/[:：]\s*$/.test(o.label) && o.label.trim() !== k.subTitle.trim()).map((o) => o.label.trim()))]
    const listId = vs.listId ?? (!secenekler.length && k.sourceRef.sheet ? listIdForCell(k.sourceRef.sheet, `E${(k.sourceRef.statusRow ?? 0) - 1}`) : undefined)
    if (listId && LISTS[listId]) listeEkle(listId, ad, bolum, [{ ad: `Kart ${k.title} › ${k.subTitle || 'Değer'}` }])
    else if (secenekler.length) out.set(k.id, { id: k.id, tur: 'kart', ad, bolum, yerler: [{ ad: `Kart ${k.title} › ${k.subTitle || 'Değer'}` }], ogeler: secenekler, degisti: !!settings.contentOverrides[k.id]?.options, to: etkenAdresi(k.id) })
  }
  const sekme = (id: string, ad: string, yer: string, ogeler: string[]) => out.set(id, { id, tur: 'sekme', ad, bolum: 'Başka sekmede düzenlenenler', yerler: [{ ad: yer }], ogeler, degisti: false, to: `/ayarlar/${id}` })
  sekme('delil', 'Delil kodları', 'Kartlar › 9. Delil kodlaması (delil kodu seçimi)', effectiveEvidenceCodes(settings).map((c) => `${c.kod} — ${c.ad}`))
  sekme('hukuki', 'Açıklamalar hazır metinleri', 'Açıklamalar sayfası', [])
  for (const k of kartlar) out.set(kartListeKimligi(k.id), {
    id: kartListeKimligi(k.id), kart: k.id, tur: 'kartListesi', ad: `${baslik(k.title)}: kart listeleri`, bolum: `Kart listeleri › ${numarasiz(groupTitle(settings, k.group))}`,
    yerler: [{ ad: `Kart ${k.title} › 6–9. bölümler` }], ogeler: KART_BOLUMLERI.flatMap((b) => kartSecenekleri(k, b).map((x) => x.metin)), degisti: KART_BOLUMLERI.some((b) => kartListesiDegisti(settings, k.id, b)),
  })
  return [...out.values()]
}
export const kartListeKimligi = (id: string) => `kart:${id}`

/** Türkçe karakter ve büyük/küçük harf duyarsız; bütün sözcükler aranır */
export const aramaAnahtari = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/i̇/g, 'i')
export interface AramaSonucu { kayit: ListeKaydi; /** aranan bir seçenekse hangisi */ oge?: string }
/** Önce adı uyanlar (kısa, yani en isabetli ad başta), sonra yeri uyanlar, sonra içinde aranan seçenek geçenler */
export function listeAra(katalog: ListeKaydi[], q: string): AramaSonucu[] {
  const r = ara(katalog, q)
  return [...r.filter((x) => x.kayit.tur !== 'kartListesi'), ...r.filter((x) => x.kayit.tur === 'kartListesi')]
}
function ara(katalog: ListeKaydi[], q: string): AramaSonucu[] {
  const s = aramaAnahtari(q.trim()).split(/\s+/).filter(Boolean)
  if (!s.length) return katalog.map((kayit) => ({ kayit }))
  // Ek alınca yumuşayan son harf: "meslek" → "mesleği", "kitap" → "kitabı", "kanat" → "kanadı"
  const bicimler = s.map((w) => { const y = ({ k: 'g', p: 'b', t: 'd' } as Record<string, string>)[w.slice(-1)]; return w.length > 3 && y ? [w, w.slice(0, -1) + y] : [w] })
  const uyar = (t: string) => { const a = aramaAnahtari(t); return bicimler.every((ws) => ws.some((w) => a.includes(w))) }
  const ada = katalog.filter((k) => uyar(k.ad)).sort((a, b) => a.ad.length - b.ad.length)
  const adla = [...ada, ...katalog.filter((k) => !ada.includes(k) && uyar(`${k.ad} ${k.bolum} ${k.yerler.map((y) => y.ad).join(' ')}`))]
  return [...adla.map((kayit) => ({ kayit })), ...katalog.filter((k) => !adla.includes(k)).flatMap((kayit) => { const oge = kayit.ogeler.find(uyar); return oge ? [{ kayit, oge }] : [] })]
}

/** Hiçbir ekranda kullanılmayan listelerde yapılmış değişiklikler; varsa kullanılan ikizi (aynı seçeneklerin asıl listesi) */
export function etkisizDegisiklikler(settings: Settings, katalog: ListeKaydi[]): { id: string; ogeler: string[]; ikiz?: ListeKaydi }[] {
  const kullanilan = new Set(katalog.map((k) => k.id))
  return Object.keys(settings.listOverrides).filter((id) => !kullanilan.has(id)).map((id) => {
    const asil = new Set((LISTS[id]?.items ?? []).map((x) => aramaAnahtari(String(x).trim())))
    const ikiz = katalog.filter((k) => k.tur === 'liste').map((k) => { const x = (LISTS[k.id]?.items ?? []).map((y) => aramaAnahtari(String(y).trim())); return { k, oran: x.length && asil.size ? x.filter((y) => asil.has(y)).length / Math.max(x.length, asil.size) : 0 } }).sort((a, b) => b.oran - a.oran)[0]
    return { id, ogeler: settings.listOverrides[id], ikiz: ikiz?.oran >= 0.6 ? ikiz.k : undefined }
  })
}

/** Sınıf satırlarını kartın yönetici katmanına yazar */
export const siniflariYaz = (settings: Settings, factorId: string, siniflar: NonNullable<FactorDef['st02']>['siniflar'] | undefined): Pick<Settings, 'contentOverrides'> => {
  const o = { ...settings.contentOverrides }
  const ov = { ...o[factorId] }, st = { ...ov.st02 } as Partial<NonNullable<FactorDef['st02']>>
  if (siniflar) st.siniflar = siniflar; else delete st.siniflar
  if (Object.keys(st).length) ov.st02 = st as NonNullable<FactorDef['st02']>; else delete ov.st02
  if (Object.keys(ov).length) o[factorId] = ov; else delete o[factorId]
  return { contentOverrides: o }
}
export const duzenliKart = (settings: Settings, f: FactorDef): FactorDef => applyOverride(f, settings.contentOverrides[f.id])
