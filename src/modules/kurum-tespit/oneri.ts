/**
 * Öneriler: Veri Girişi (kavşak kolları dâhil) ve 2. Yol ve Çevre Elemanları kartlarında kaydedilenlerden kesim / tesis türü ve saha durumu.
 * Hiçbiri kendiliğinden yazılmaz; bilirkişi uygular. Kartın hangi işarete ait olduğu belli değilse (ör. "levha hasarlı") kalemi bilirkişi seçer.
 */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { EvaluatedCard } from '@/engine/selectors'
import { aranmadiMi } from '@/engine/aranma'
import { kavsakHesapla, kavsakVeri } from '@/modules/kavsak/compute'
import { DURUMLAR, type Durum, type TespitTarafi } from './veri'

const Y = 'yol-elemanlari.'
const KONUM = `${Y}kazanin-meydana-geldigi-yerin-konumu`, KAVSAK = `${Y}kavsak-yapisi-ve-kavsak-kontrolu`, GECIT = `${Y}gecitler`, VIRAJ = `${Y}virajli-yol`, ISIK = `${Y}isikli-kontrollu-yol-alan`,
  LEVHA = `${Y}trafik-isaret-levhalari`, YATAY = `${Y}dur-cizgisi-yol-ver-cizgisi-diger-yatay-isaretlemeler`, SERIT = `${Y}yolun-serit-cizgisi`, CALISMA = `${Y}yolda-calisma`, CALISMA_ISARET = `${Y}yolda-calisma-isaretleme`,
  KOR = `${Y}kor-nokta-ve-gorus-engelleri`, YUZEY = `${Y}kazaya-etki-eden-yol-yuzey-hatalari`, KENAR = `${Y}yol-kenari-guvenlik-alani`, AYDINLATMA = `${Y}yolda-aydinlatma-durumu`, DIKEY = `${Y}yolun-dikey-egimi`, EGIM = `${Y}egimli-yol`, KARAKTER = `${Y}karakteristik-yol-yapisi`

/** Kartlarda kaydedilenler: seçilen sınıflar ve somut tespit kodları; "Aranmadı" kart sayılmaz */
function okuyucu(c: CaseData, all: Map<string, EvaluatedCard>) {
  const kart = (id: string) => { const k = all.get(`${id}#0`), yol = (k?.def.valueSource as { path?: string } | undefined)?.path; return k?.result.st02 && !(yol && aranmadiMi(c, yol)) ? k : undefined }
  const parca = (t?: string) => String(t ?? '').split(/[;,]\s*/).map((x) => x.trim()).filter(Boolean)
  return {
    ad: (id: string) => kart(id)?.def.title ?? '',
    /** eşleşen ilk sınıf */
    sinif: (id: string, re: RegExp) => String(kart(id)?.result.st02?.sinifAd ?? '').split(/;\s*/).find((x) => re.test(x)),
    somut: (id: string, kod: string) => { const st = kart(id)?.result.st02; const i = parca(st?.somutKod).indexOf(kod); if (i < 0) return undefined; return kart(id)!.def.st02!.somutTespitler.find((x) => x.kod === kod)?.metin ?? kod },
  }
}

export interface TurOnerisi { tur: string; kaynak: string }
/** Kesim / tesis türü önerileri; en uygunu başta */
export function turOnerileri(c: CaseData, all: Map<string, EvaluatedCard>, settings: Pick<Settings, 'gfh' | 'kavsak'>, taraf: TespitTarafi): TurOnerisi[] {
  const o = okuyucu(c, all), out: TurOnerisi[] = []
  const ekle = (tur: string, ...kaynak: (string | undefined)[]) => { const k = kaynak.filter(Boolean).join(' + '); if (k && !out.some((x) => x.tur === tur)) out.push({ tur, kaynak: k }) }
  const bul = (id: string, re: RegExp) => { const s = o.sinif(id, re); return s && `${o.ad(id)}: ${s}` }
  if (taraf === 'kurulus') {
    const yok = /bulunmuyor|^Diğer|belirlenemedi/i
    ekle('kazi', bul(CALISMA, /./) && !o.sinif(CALISMA, yok) ? bul(CALISMA, /./) : undefined)
    ekle('kapak', bul(YUZEY, /^(Rögar|Bozuk yama)/))
    ekle('direk', bul(KENAR, /^Aydınlatma\/enerji/) ?? bul(AYDINLATMA, /çalışmıyor|arızalı/))
    ekle('sabit-unsur', bul(KOR, /^Reklam/))
    return out
  }
  const kv = kavsakHesapla(c, settings), kol = (re: RegExp) => { const s = kv.sinif.find((x) => re.test(x)); return s && `Veri Girişi › Kavşak kolları: ${s}` }
  const isik = bul(KAVSAK, /^Işıklı/) ?? kol(/^Işıklı/) ?? bul(ISIK, /^Kavşak sinyal/)
  const donel = bul(KAVSAK, /^Dönel/) ?? bul(KONUM, /^Dönel/) ?? kol(/^Dönel/)
  const t = bul(KAVSAK, /^(Üç kollu|Y kavşak)/) ?? bul(KONUM, /^T kavşak/) ?? kol(/^Üç kollu/)
  const dort = bul(KAVSAK, /^(Dört kollu|Kontrolsüz|Eşdeğer|Ana yol|Levhayla|Çok kollu)/) ?? kol(/^(Dört|Çok) kollu/)
  const kavsak = t ?? dort ?? bul(KONUM, /^Kavşak/)
  const viraj = bul(KONUM, /^Viraj/) ?? (o.sinif(VIRAJ, /^(Diğer|Belirlenemedi)/) ? undefined : bul(VIRAJ, /./)) ?? bul(KARAKTER, /^Viraj/)
  const tepe = bul(KONUM, /^Tepe/) ?? bul(DIKEY, /^Tepe/) ?? bul(EGIM, /^Tepe/) ?? bul(KOR, /tepe kaynaklı/)
  ekle('sinyalize', isik)
  ekle('donel', donel)
  if (kavsak && viraj) ekle('virajli-kavsak', kavsak, viraj)
  if (kavsak && tepe) ekle('tepe-kavsak', kavsak, tepe)
  ekle('t-kavsak', t)
  ekle('kontrolsuz', isik || donel || t ? undefined : dort)
  ekle('gecit', bul(KONUM, /^(Yaya|Okul)/) ?? bul(GECIT, /^(Yaya|Sinyal|Kontrolsüz yaya|Okul)/) ?? bul(KARAKTER, /^Yaya geçidi/))
  ekle('tepe', kavsak ? undefined : tepe)
  ekle('viraj', kavsak ? undefined : viraj)
  return out
}

/** kalemler: aday kalem kimlikleri; tekse doğrudan uygulanır */
export interface DurumOnerisi { anahtar: string; kaynak: string; durum: Durum; kalemler: string[] }
/** Kart, sınıf (ad) ya da somut tespit (kod) → durum. kalem yoksa ilgili türdeki bütün kalemler adaydır. */
type Kural = [kart: string, eslesen: RegExp | string, durum: Durum, kalem: string[]]
const DUR_LEVHASI = ['tt-2'], YOLVER = ['tt-1'], TUM_LEVHA = ['*Dikey'], TUM_CIZGI = ['*Yatay'], CALISMA_ALANI = ['kr-08', 'kr-09', 'kr-10', 'kr-11']
const KURALLAR: Record<TespitTarafi, Kural[]> = {
  kurum: [
    [LEVHA, /^Dur işareti/, 'mevcut', DUR_LEVHASI], [LEVHA, /^Yol ver işareti/, 'mevcut', YOLVER], [LEVHA, /^Hız düzenleme/, 'mevcut', ['tt-29a']],
    [LEVHA, /görünürlüğü sınırlı/, 'gorunmez', TUM_LEVHA], [LEVHA, 'ST-İŞL-08', 'gorunmez', TUM_LEVHA], [LEVHA, /^Levha hasarlı/, 'hasarli', TUM_LEVHA], [LEVHA, 'ST-İŞL-10', 'hasarli', TUM_LEVHA],
    [LEVHA, /^Levha yanlış/, 'hatali', TUM_LEVHA], [LEVHA, 'ST-İŞL-11', 'hatali', TUM_LEVHA], [LEVHA, /^Gerekli işaretleme/, 'eksik', TUM_LEVHA], [LEVHA, 'ST-İŞL-13', 'eksik', TUM_LEVHA],
    [YATAY, /^Dur çizgisi/, 'mevcut', ['yat-01']], [YATAY, /^Yol ver çizgisi/, 'mevcut', ['yat-02']], [YATAY, /^(Yön oku|Şerit kullanım)/, 'mevcut', ['yat-04']], [YATAY, /^Taralı/, 'mevcut', ['yat-08']],
    [YATAY, /^Yaya geçidi/, 'mevcut', ['yat-03']], [YATAY, /^Hız azaltıcı/, 'mevcut', ['yat-10']],
    [YATAY, /^Aşınmış/, 'asinmis', TUM_CIZGI], [YATAY, 'ST-YİŞ-09', 'asinmis', TUM_CIZGI], [YATAY, 'ST-YİŞ-10', 'silik', TUM_CIZGI], [YATAY, /^Görünürlüğü yetersiz/, 'gorunmez', TUM_CIZGI],
    [YATAY, /^Yanlış/, 'hatali', TUM_CIZGI], [YATAY, /^Gerekli işaretleme/, 'eksik', TUM_CIZGI], [YATAY, 'ST-YİŞ-15', 'eksik', TUM_CIZGI],
    [SERIT, /^(Devamlı çizgi|Çift devamlı)/, 'mevcut', ['yat-05']], [SERIT, /^Şerit çizgisi yok/, 'eksik', ['yat-05']], [SERIT, 'ST-ŞÇZ-02', 'eksik', ['yat-05']], [SERIT, /^Silinmiş/, 'silik', ['yat-05']],
    [SERIT, 'ST-ŞÇZ-06', 'asinmis', ['yat-05']], [SERIT, /^Görünürlüğü yetersiz/, 'gorunmez', ['yat-05']], [SERIT, /^Hatalı/, 'hatali', ['yat-05']],
    [GECIT, 'ST-GÇT-05', 'mevcut', ['yat-03']], [GECIT, 'ST-GÇT-06', 'mevcut', ['b-14a-b', 't-11-t-12']], [GECIT, 'ST-GÇT-07', 'eksik', ['yat-03', 'b-14a-b', 't-11-t-12']],
  ],
  kurulus: [
    [CALISMA_ISARET, /ön uyarısı mevcut/, 'mevcut', ['kr-08']], [CALISMA_ISARET, /^(Koni|Bariyer)/, 'mevcut', ['kr-09']], [CALISMA_ISARET, /^Işıklı/, 'mevcut', ['kr-10']], [CALISMA_ISARET, /^(Hız azaltma|Şerit (daralma|aktarım))/, 'mevcut', ['kr-11']],
    [CALISMA_ISARET, 'ST-YÇİ-12', 'hasarli', ['kr-10']], [CALISMA_ISARET, /^İşaretleme (eksik|yetersiz|bulunmuyor)/, 'eksik', CALISMA_ALANI], [CALISMA, 'ST-YÇL-10', 'eksik', CALISMA_ALANI],
    [CALISMA_ISARET, /yanlış konum/, 'hatali', CALISMA_ALANI], [CALISMA_ISARET, /görünürlüğü yetersiz/, 'gorunmez', CALISMA_ALANI],
    [YUZEY, /^Rögar/, 'hatali', ['kr-13']], [YUZEY, /^Bozuk yama/, 'hatali', ['kr-12']], [CALISMA, /etkileri devam/, 'eksik', ['kr-12']],
    [KOR, /^(Reklam|Trafik levhası)/, 'hatali', ['kr-04']], [AYDINLATMA, /^Aydınlatma mevcut ve/, 'mevcut', ['kr-14']], [AYDINLATMA, /çalışmıyor|arızalı/, 'hasarli', ['kr-14']],
    [KENAR, /^Aydınlatma\/enerji/, 'hatali', ['kr-15']],
  ],
}
export function durumOnerileri(c: CaseData, all: Map<string, EvaluatedCard>, taraf: TespitTarafi, kapsam: { id: string; tur: string }[]): DurumOnerisi[] {
  const o = okuyucu(c, all), out: DurumOnerisi[] = []
  const ekle = (kaynak: string, durum: Durum, istenen: string[]) => {
    const kalemler = kapsam.filter((k) => istenen.includes(k.id) || istenen.includes(`*${k.tur}`)).map((k) => k.id)
    const onceki = out.find((x) => x.durum === durum && x.kalemler.join() === kalemler.join())
    if (!kalemler.length || onceki) return
    out.push({ anahtar: `${kaynak}|${durum}`, kaynak, durum, kalemler })
  }
  for (const [kart, e, durum, kalem] of KURALLAR[taraf]) {
    const bulunan = typeof e === 'string' ? o.somut(kart, e) : o.sinif(kart, e)
    if (bulunan) ekle(`${o.ad(kart)}: ${bulunan}`, durum, kalem)
  }
  if (taraf === 'kurum') for (const [ad, kalem] of [['DUR levhası', DUR_LEVHASI], ['YOL VER levhası', YOLVER]] as const)
    if ((kavsakVeri(c).kollar ?? []).some((k) => String(k.kontrol ?? '') === ad)) ekle(`Veri Girişi › Kavşak kolları: ${ad}`, 'mevcut', [...kalem])
  // Aynı kalem için kartlar çelişirse ikisi de gösterilir; uygun olmayan önce gelir
  return out.sort((a, b) => DURUMLAR.findIndex((d) => d.id === b.durum) - DURUMLAR.findIndex((d) => d.id === a.durum))
}
