/** Emniyet Kemeri İncelemesi rapor bölümü: A4 önizleme, DOCX ve UYAP aynı bloklardan. Kanun atfı ve kusur tayini yapılmaz. */
import type { CaseData } from '@/model/case'
import type { RaporBlok } from '../types'
import { DURUMLAR } from './alanlar'
import { basamak, kemerHesapla, kemerKisileri, koltukMetni, type KemerSonucu, type Kisi } from './compute'

export const KEMER_BASLIK = 'EMNİYET KEMERİ İNCELEMESİ'
const sirala = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ve ${xs.at(-1)}`)
const sayi = (x: number) => x.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
export const SISTEM_METNI: Record<KemerSonucu['sistem'], string> = { kusurlu: 'Kusur kaydedildi', saglam: 'Kusur kaydedilmedi', eksik: 'İnceleme tamamlanmadı', bos: 'İncelenmedi' }
export const BULGU_METNI: Record<KemerSonucu['bulgu'], string> = { kullanilmis: 'Kullanıldığını destekliyor', kullanilmamis: 'Kullanılmadığını destekliyor', celiskili: 'Çelişkili', yok: 'Bulgu kaydedilmedi' }
export const SONUC_NOTU = 'Emniyet kemeri kazanın oluşumunu değil, yaralanma veya ölüm sonucunun ağırlığını etkiler. Sonuca etkisi tıbbi bulgularla birlikte değerlendirilmelidir.'

/** Değerlendirme paragrafı: yalnız işaretlenen cevaplardan */
export function kemerMetni(s: KemerSonucu, kisa: string): string {
  const bulgular = (xs: KemerSonucu['lehte']) => sirala(xs.map((b) => koltukMetni(b.rapor, s.koltuk)))
  const out = [
    s.sistem === 'kusurlu' ? `${kisa} yönünden incelenen emniyet kemeri sisteminde şu hususlar kaydedilmiştir: ${sirala(s.sistemKusurlari.map((q) => q.kusur))}. Bu hususların kazadan önce mi yoksa kaza sırasında mı oluştuğu ayrıca belirlenmelidir.`
      : s.sistem === 'saglam' ? `${kisa} yönünden incelenen emniyet kemeri sisteminde kusur kaydedilmemiştir.` : `${kisa} yönünden emniyet kemeri sisteminin incelemesi tamamlanmamıştır.`,
  ]
  if (s.lehte.length) out.push(`Kemerin kullanıldığını destekleyen bulgular: ${bulgular(s.lehte)}.`)
  if (s.aleyhte.length) out.push(`Kemerin kullanılmadığını destekleyen bulgular: ${bulgular(s.aleyhte)}.`)
  if (s.bicimKusurlari.length && s.kanaat !== 'Kullanılmadı') out.push(`Kullanım biçimine ilişkin kaydedilen hususlar: ${sirala(s.bicimKusurlari.map((q) => q.kusur))}.`)
  out.push(s.kanaat === 'Kullanıldı' ? 'Kaza anında emniyet kemerinin kullanıldığı değerlendirilmiştir.' : s.kanaat === 'Hatalı kullanıldı' ? 'Kaza anında emniyet kemerinin kullanıldığı, ancak uygun biçimde kullanılmadığı değerlendirilmiştir.'
    : s.kanaat === 'Kullanılmadı' ? 'Kaza anında emniyet kemerinin kullanılmadığı değerlendirilmiştir.' : 'Kaza anında emniyet kemerinin kullanılıp kullanılmadığı konusunda kesin kanaat bildirilememiştir.')
  return out.join(' ')
}

function kisiBloklari(k: Kisi, s: KemerSonucu): RaporBlok[] {
  const cevapli = s.bolumler.filter((b) => b.cevaplanan)
  const out: RaporBlok[] = [{ tur: 'altbaslik', metin: k.ad }, { tur: 'tablo', etiketSutunu: true, satirlar: ([
    ['Koltuk', s.koltuk.ad + (k.tur === 'yolcular' && !s.veri.koltuk ? ' (seçilmedi)' : '')], ...(s.durum !== 'yetiskin' ? [['Kişi', DURUMLAR.find((d) => d.id === s.durum)!.ad]] : []),
    ...(s.durum === 'cocuk' && s.veri.cocukGrubu ? [['Çocuk koltuğu', s.veri.cocukGrubu]] : []), ...(s.veri.yontem ? [['İnceleme yöntemi', s.veri.yontem]] : []),
    ['Kemer sistemi', SISTEM_METNI[s.sistem]], ['Kullanım bulguları', BULGU_METNI[s.bulgu]], ['Bilirkişi kanaati', s.kanaat ?? 'Bildirilmedi'],
  ] as string[][]) }]
  if (cevapli.length) {
    out.push({ tur: 'tablo', basliklar: ['İncelenen bölüm', 'Cevaplanan', 'Kusur kaydedilen', 'Risk puanı'], satirlar: cevapli.map((b) => [b.baslik, `${b.cevaplanan} / ${b.sorular.length}`, String(b.kusurlar.length), b.puan === null ? '—' : `${sayi(b.puan)} (${basamak(b.puan)})`]) })
    out.push({ tur: 'tablo', basliklar: ['Husus', 'Cevap', 'Değerlendirme'], satirlar: cevapli.flatMap((b) => b.sorular.filter((x) => x.cevap).map((x) => [x.soru.metin, x.cevap!, x.kusurlu ? 'Kusur' : x.cevap === 'Belirlenemedi' ? '—' : 'Uygun'])) })
  }
  out.push({ tur: 'paragraf', metin: kemerMetni(s, k.kisa) })
  if (String(s.veri.not ?? '').trim()) out.push({ tur: 'paragraf', metin: `Gerekçe / not: ${String(s.veri.not).trim()}` })
  return out
}
/** Sayfaya bölünebilir gruplar: giriş, kişi başına bloklar, kapanış */
export function kemerGruplari(c: CaseData): RaporBlok[][] {
  const kisiler = kemerKisileri(c).map((k) => ({ k, s: kemerHesapla(c, k.tur, k.index) })).filter((x) => x.s.veriVar)
  if (!kisiler.length) return []
  return [
    [{ tur: 'baslik', metin: KEMER_BASLIK }, { tur: 'paragraf', metin: 'Emniyet kemeri sisteminin teknik durumu, kemerin kullanıldığına veya kullanılmadığına ilişkin bulgular ve bilirkişi kanaati ayrı ayrı gösterilmiştir.' }],
    ...kisiler.map(({ k, s }) => kisiBloklari(k, s)),
    [{ tur: 'paragraf', metin: SONUC_NOTU }, { tur: 'paragraf', metin: 'Risk puanı, kusur kaydedilen hususların inceleme formundaki ağırlıklarının ortalamasıdır; ölçüm sonucu veya kusur oranı değildir.', italik: true, kucuk: true }],
  ]
}
export const kemerRaporModeli = (c: CaseData): RaporBlok[] => kemerGruplari(c).flat()
