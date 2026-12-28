/**
 * Dosyanın süreçteki aşaması (sağ üstteki durum). Aktörler, aşamalar ve gelecek roller: docs/aktorler-ve-dosya-asamalari.md
 *  - Aşama seçilmemişse dosyadan anlaşılır: bilirkişiye atanmış ya da inceleme kartı doldurulmuşsa "Bilirkişi incelemesinde", değilse "Veri girişi".
 *  - "Rapor hazır" ve sonrası kendiliğinden gelmez: çıktı almak raporun bittiğini göstermez, kararı bilirkişi verir.
 *  - Seçim dosyanın içinde durur (case.surec); rapora ve hesaba girmez.
 *  - Sunucu her kayıtta denetler (surecBirlestir; netlify/functions/_atamaCore.ts): bu dosya sunucuda da çalışır, `@/` yolu içermemeli.
 */
import { tutanakMi } from './raporTuru.ts'

export type Asama = 'veri' | 'tutanak' | 'inceleme' | 'hazir' | 'mahkemede' | 'ek-rapor'
export interface SurecKaydi { asama: Asama; tarih: string; kim?: string; /** Hakimin ek rapor gerekçesi; yalnız sunucu yazar (_mahkemeCore.ts) */ not?: string }
/** Eskiden yeniye; son kayıt geçerli aşamadır */
export interface Surec { gecmis: SurecKaydi[] }

export const ASAMALAR: { id: Asama; ad: string; kisa: string; aciklama: string }[] = [
  { id: 'veri', ad: 'Veri girişi', kisa: '1/5', aciklama: 'Kaza bilgileri, fotoğraflar ve kroki giriliyor.' },
  { id: 'tutanak', ad: 'Tutanak hazırlandı', kisa: '2/5', aciklama: 'Veri girişi bitti; dosya bilirkişiye gönderilebilir.' },
  { id: 'inceleme', ad: 'Bilirkişi incelemesinde', kisa: '3/5', aciklama: 'Bilirkişi kartları, hesapları ve kusur oranlarını dolduruyor.' },
  { id: 'hazir', ad: 'Rapor hazır', kisa: '4/5', aciklama: 'Bilirkişi raporu tamamladı.' },
  { id: 'mahkemede', ad: 'Mahkemede', kisa: '5/5', aciklama: 'Rapor mahkemeye sunuldu.' },
  { id: 'ek-rapor', ad: 'Ek rapor bekleniyor', kisa: 'Ek', aciklama: 'Mahkeme ek rapor istedi; dosya yeniden bilirkişide.' },
]
/** CaseData'nın ve oturumdaki kullanıcının yalnız gereken alanları */
type Dosya = Parameters<typeof tutanakMi>[0] & { factorEntries?: unknown[] }
interface Ekler { surec?: unknown; atama?: { atanmaTarihi?: string } }
type Kim = { role?: string; rol?: string } | null | undefined

export const asamaAdi = (c: Dosya, id: Asama) => (id === 'tutanak' && !tutanakMi(c) ? 'Veri girişi tamamlandı' : ASAMALAR.find((a) => a.id === id)!.ad)

const gecerli = (surec: unknown): SurecKaydi[] => { const g = (surec as Surec | null | undefined)?.gecmis; return Array.isArray(g) ? g.filter((k) => ASAMALAR.some((a) => a.id === k?.asama)) : [] }
const gecmisi = (c: Dosya): SurecKaydi[] => gecerli((c as Ekler).surec)

export function dosyaAsamasi(c: Dosya): { asama: Asama; tarih?: string; otomatik: boolean } {
  const son = gecmisi(c).at(-1), atama = (c as Ekler).atama
  if (atama && (!son || son.asama === 'veri' || son.asama === 'tutanak') && !(son && atama.atanmaTarihi && son.tarih > atama.atanmaTarihi)) return { asama: 'inceleme', tarih: atama.atanmaTarihi, otomatik: true }
  if (son) return { asama: son.asama, tarih: son.tarih, otomatik: false }
  return { asama: !tutanakMi(c) && (c.factorEntries?.length ?? 0) > 0 ? 'inceleme' : 'veri', otomatik: true }
}
/** Aşamaya en son ne zaman geçildi */
export const asamaTarihi = (c: Dosya, id: Asama): string | undefined => gecmisi(c).findLast((k) => k.asama === id)?.tarih ?? (id === 'inceleme' ? (c as Ekler).atama?.atanmaTarihi : undefined)
/** Cihaz saati geri kalmışsa yeni kayıt son kaydın önüne düşmesin (geçmiş tarihe göre sıralanır) */
export const asamayaAl = (c: Dosya, asama: Asama, kim?: string, tarih = new Date().toISOString()): Surec => {
  const g = gecmisi(c), son = g.length ? Date.parse(g.at(-1)!.tarih) : NaN
  return { gecmis: [...g, { asama, tarih: Date.parse(tarih) <= son ? new Date(son + 1).toISOString() : tarih, ...(kim ? { kim } : {}) }] }
}

/** Raporu tamamlama ve sonrası bilirkişinin ve yöneticinindir; trafik memuru yalnız kendi aşamalarını seçer */
export function asamaSecebilir(u: Kim, asama: Asama): boolean {
  if (!u || u.rol === 'hakim') return false
  if (asama === 'veri' || asama === 'tutanak') return true
  if (u.role === 'admin') return true
  return u.rol !== 'veri-girisi' && (u.rol !== 'personel' || asama === 'inceleme')
}

/**
 * Dosya mahkemeye sunulmuş mu: hakimin göreceği son sunuş ve ondan sonraki aşama. "Mahkemede"den ek rapor istenmeden geri alınan sunuş
 * (yanlış seçim) sayılmaz; ek rapor hazırlanırken önceki sunuş geçerliliğini korur.
 */
export function sonSunus(c: Dosya): { tarih: string; asama: Asama; ekRapor?: SurecKaydi } | null {
  if (tutanakMi(c)) return null
  const g = gecmisi(c)
  for (let i = g.length - 1; i >= 0; i--) {
    if (g[i].asama !== 'mahkemede' || (g[i + 1] && g[i + 1].asama !== 'ek-rapor' && g[i + 1].asama !== 'mahkemede')) continue
    const ekRapor = g.slice(i + 1).findLast((k) => k.asama === 'ek-rapor')
    return { tarih: g[i].tarih, asama: g.at(-1)!.asama, ...(ekRapor ? { ekRapor } : {}) }
  }
  return null
}
/** Mahkemenin son ek rapor isteği (gerekçesiyle); dosya yeniden sunulunca kapanır */
export function acikEkRapor(c: Dosya): SurecKaydi | null {
  const g = gecmisi(c), i = g.findLastIndex((k) => k.asama === 'ek-rapor')
  return i >= 0 && !g.slice(i + 1).some((k) => k.asama === 'mahkemede') ? g[i] : null
}

/** Sunucudaki ek rapor isteklerinden bu cihazdaki geçmişte olmayanları ekler; eklenecek yoksa null */
export function istekleriEkle(c: Dosya, sunucu: unknown): Surec | null {
  const g = gecmisi(c), yeni = gecerli(sunucu).filter((k) => k.asama === 'ek-rapor' && !g.some((x) => x.asama === k.asama && x.tarih === k.tarih))
  return yeni.length ? { gecmis: [...g, ...yeni].sort((a, b) => Date.parse(a.tarih) - Date.parse(b.tarih)) } : null
}

const GUN = 86_400_000, GECMIS_SINIRI = 200
/**
 * Sunucudaki geçmiş + istemciden gelen yeni kayıtlar. Kayıtlı geçmiş silinemez ve değiştirilemez; kullanıcının seçemeyeceği aşama,
 * bozuk ya da ileri tarihli kayıt alınmaz (cihaz saati farkı için 1 gün pay). Dosyanın geri kalanı yine kaydedilir.
 */
export function surecBirlestir(kayitli: unknown, gelen: unknown, u: NonNullable<Kim> & { username: string }, simdi = Date.now()): Surec | undefined {
  const eski = gecerli(kayitli), anahtar = (k: SurecKaydi) => `${k.asama}|${k.tarih}`, var_ = new Set(eski.map(anahtar))
  const yeni = gecerli(gelen).filter((k) => {
    const t = typeof k.tarih === 'string' && k.tarih.length <= 30 ? Date.parse(k.tarih) : NaN
    if (var_.has(anahtar(k)) || !(t <= simdi + GUN) || !asamaSecebilir(u, k.asama)) return false
    var_.add(anahtar(k)); return true
  }).map(({ asama, tarih, kim }) => ({ asama, tarih, ...(kim === u.username ? { kim } : {}) }))
  const l = yeni.length ? [...eski, ...yeni].sort((a, b) => Date.parse(a.tarih) - Date.parse(b.tarih)).slice(-GECMIS_SINIRI) : eski
  return l.length ? { gecmis: l } : undefined
}
