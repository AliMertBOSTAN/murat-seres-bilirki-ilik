/**
 * Sürtünme katsayısı μ — sistem belirler (veri girişinde yazılmaz).
 *
 *   μ = tablo[araç grubu][yüzey koşulu]
 *   araç grubu  ← sürücünün aracı (araclar[i].cinsi, 5.1 Araç cinsi; sürücü i ↔ araç i)
 *   yüzey koşulu ← 3.5 Yol yüzeyi (yolCevre.yolYuzeyi); boşsa / eşlenemezse 2.3 Hava durumu (yolCevre.havaDurumu)
 *
 * Varsayılan değerler kaza rekonstrüksiyonu literatüründeki yaygın değerlerden alınmış TASLAKtır (Karayolları
 * standardı değildir); yönetici Ayarlar › Katsayılar'dan araç gruplarını, eşlemeleri ve değerleri günceller.
 * Kaynağı dosyada bulunan tek değer: Trafik Kazası Bilirkişiliği 001.xlsb › HZD4 "eğimsiz ve kuru asfalt f = 0,60".
 */
export interface MuKosul { id: string; ad: string; yuzeyler: string[]; havalar: string[] }
export interface MuAracGrubu { id: string; ad: string; cinsler: string[]; degerler: Record<string, number | null> }
export interface MuTablosu { kaynak: string; taslak: boolean; kosullar: MuKosul[]; gruplar: MuAracGrubu[] }

const K = (id: string, ad: string, yuzeyler: string[], havalar: string[]): MuKosul => ({ id, ad, yuzeyler, havalar })
const KOSULLAR: MuKosul[] = [
  K('kuru', 'Kuru', ['Kuru'], ['Açık / Yağışsız', 'Bulutlu / Kapalı', 'Kuvvetli rüzgâr', 'Toz / Kum / Meteorolojik taşınım']),
  K('nemli', 'Nemli', ['Nemli'], ['Sis / Pus', 'Hafif yağmur / Çiseleme']),
  K('islak', 'Islak', ['Islak'], ['Yağmur']),
  K('su', 'Su birikintili', ['Su birikintili'], ['Şiddetli yağmur / Sağanak']),
  K('kar', 'Karlı', ['Karlı'], ['Kar yağışı', 'Yoğun kar / Tipi']),
  K('sulukar', 'Sulu kar', ['Sulu kar'], []),
  K('buz', 'Buzlu', ['Buzlu'], ['Dolu / Donan yağış', 'Don / Düşük sıcaklık']),
  K('camur', 'Çamurlu', ['Çamurlu', 'Toprak / malzeme taşınımı mevcut'], []),
  K('gevsek', 'Gevşek malzeme / kaygan madde', ['Kum / mıcır / gevşek malzeme mevcut', 'Yağ / akaryakıt / kaygan madde mevcut'], []),
]
const KOSUL_SIRA = KOSULLAR.map((k) => k.id)
const G = (id: string, ad: string, cinsler: string[], d: number[]): MuAracGrubu => ({ id, ad, cinsler, degerler: Object.fromEntries(KOSUL_SIRA.map((k, i) => [k, d[i]])) })

//                                                   kuru  nemli ıslak  su   kar  sulukar buz  çamur gevşek
export const MU_VARSAYILAN: MuTablosu = {
  kaynak: 'Literatür (kaza rekonstrüksiyonu) — taslak; Karayolları tablosuyla doğrulanmalı',
  taslak: true,
  kosullar: KOSULLAR,
  gruplar: [
    G('otomobil', 'Otomobil / hafif ticari', ['Otomobil', 'Taksi', 'Kamyonet', 'Servis aracı', 'Kolluk/görev aracı', 'Ambulans/acil yardım aracı', 'Özel amaçlı araç'], [0.7, 0.6, 0.5, 0.35, 0.25, 0.2, 0.1, 0.3, 0.4]),
    G('otobus', 'Otobüs / minibüs', ['Otobüs', 'Minibüs', 'Toplu taşıma aracı'], [0.6, 0.5, 0.42, 0.3, 0.22, 0.18, 0.08, 0.25, 0.35]),
    G('agir', 'Kamyon / çekici (ağır vasıta)', ['Kamyon', 'Çekici', 'Çekici + yarı römork', 'Römorklu araç', 'Yük taşıma aracı', 'Tehlikeli madde taşıyan araç', 'İtfaiye aracı'], [0.55, 0.45, 0.4, 0.28, 0.2, 0.16, 0.08, 0.25, 0.33]),
    G('motosiklet', 'Motosiklet / motorlu bisiklet', ['Motosiklet', 'Motorlu bisiklet'], [0.6, 0.5, 0.4, 0.28, 0.15, 0.12, 0.05, 0.2, 0.3]),
    G('bisiklet', 'Bisiklet / e-scooter', ['Bisiklet', 'Elektrikli kişisel ulaşım aracı'], [0.5, 0.42, 0.35, 0.25, 0.15, 0.12, 0.05, 0.2, 0.25]),
    G('is', 'Traktör / tarım / iş makinesi', ['Traktör', 'Tarım aracı/makinesi', 'İş makinesi'], [0.45, 0.4, 0.35, 0.25, 0.18, 0.15, 0.08, 0.25, 0.3]),
  ],
}

/** "1. Kuru", "KYY-04 — Kuru", "kuru " → "kuru" (Türkçe küçük harf) */
export const sade = (v: unknown) => String(v ?? '').replace(/^\s*[\d.]+\s+/, '').replace(/^\s*[A-ZÇĞİÖŞÜ]{2,5}-\d+\s*[—-]?\s*/, '').trim().toLocaleLowerCase('tr-TR')
const parcala = (v: unknown): string[] => (Array.isArray(v) ? v : String(v ?? '').split(/\s*[;|]\s*/)).map(sade).filter(Boolean)

export function kosulBul(t: MuTablosu, yolYuzeyi: unknown, havaDurumu: unknown): { kosul: MuKosul; kaynak: 'yuzey' | 'hava'; deger: string } | null {
  for (const y of parcala(yolYuzeyi)) { const k = t.kosullar.find((x) => x.yuzeyler.some((s) => sade(s) === y)); if (k) return { kosul: k, kaynak: 'yuzey', deger: y } }
  for (const h of parcala(havaDurumu)) { const k = t.kosullar.find((x) => x.havalar.some((s) => sade(s) === h)); if (k) return { kosul: k, kaynak: 'hava', deger: h } }
  return null
}
export const grupBul = (t: MuTablosu, cinsi: unknown) => { const c = sade(cinsi); return c ? t.gruplar.find((g) => g.cinsler.some((x) => sade(x) === c)) ?? null : null }

export interface MuSonuc { mu: number | null; grup: MuAracGrubu | null; kosul: MuKosul | null; kosulKaynak: 'yuzey' | 'hava' | null; aracCinsi: string; aciklama: string; eksik: string[] }

export function muBelirle(t: MuTablosu, ortam: { aracCinsi?: unknown; yolYuzeyi?: unknown; havaDurumu?: unknown }): MuSonuc {
  const grup = grupBul(t, ortam.aracCinsi)
  const k = kosulBul(t, ortam.yolYuzeyi, ortam.havaDurumu)
  const eksik: string[] = []
  if (!grup) eksik.push(ortam.aracCinsi ? `araç cinsi "${String(ortam.aracCinsi)}" hiçbir araç grubuna eşlenmemiş` : 'araç cinsi (5.1) girilmemiş')
  if (!k) eksik.push(ortam.yolYuzeyi || ortam.havaDurumu ? `yol yüzeyi / hava durumu ("${String(ortam.yolYuzeyi || ortam.havaDurumu)}") bir yüzey koşuluna eşlenmemiş` : 'yol yüzeyi (3.5) ve hava durumu (2.3) girilmemiş')
  const v = grup && k ? grup.degerler[k.kosul.id] : null
  if (grup && k && (v === null || v === undefined)) eksik.push(`tabloda "${grup.ad} × ${k.kosul.ad}" değeri boş`)
  const mu = typeof v === 'number' && Number.isFinite(v) ? v : null
  const aciklama = grup && k ? `${grup.ad} × ${k.kosul.ad} (${k.kaynak === 'yuzey' ? '3.5 Yol yüzeyi' : '2.3 Hava durumu'}: ${k.deger})` : ''
  return { mu, grup, kosul: k?.kosul ?? null, kosulKaynak: k?.kaynak ?? null, aracCinsi: String(ortam.aracCinsi ?? ''), aciklama, eksik }
}
