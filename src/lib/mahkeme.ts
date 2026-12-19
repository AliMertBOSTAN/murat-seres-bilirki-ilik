import type { CaseData, DosyaTuru } from '@/model/case'

/** Görevlendiren mahkemenin tam adı: "ANKARA 3 AĞIR CEZA MAHKEMESİ". İl seçilmemişse yazılmaz (kaza ilinden alınmaz). */
export const mahkemeTamAdi = (d: CaseData['dosya'] | undefined): string =>
  [String(d?.mahkemeIli ?? '').trim().toLocaleUpperCase('tr-TR'), d?.mahkemeNo, d?.mahkemeAdi].filter(Boolean).join(' ')

/** Kapak / rapor başlığı: mahkeme + rapor türü. "… İSTEMİ ÜZERİNE …" türleri çizgiyle ayrılır (yoksa "MAHKEMESİ MAHKEME İSTEMİ" okunur). */
export const raporBasligi = (d: CaseData['dosya'] | undefined): string =>
  [mahkemeTamAdi(d), d?.raporTuru].filter(Boolean).join(/İSTEMİ ÜZERİNE/.test(d?.raporTuru ?? '') ? ' – ' : ' ')

/** Seçilen mahkemenin dosya türü (Tanımlar.xlsx C24:F24 sütunları). Addan anlaşılamıyorsa null: tür değiştirilmez. */
export function mahkemeTuru(ad: string | null | undefined): DosyaTuru | null {
  const a = String(ad ?? '').toLocaleUpperCase('tr-TR')
  if (/SAVCI/.test(a)) return 'savcilik'
  if (/İCRA/.test(a)) return 'icra'
  if (/CEZA|ÇOCUK/.test(a)) return 'ceza'
  return /HUKUK|İŞ MAHKEMESİ|AİLE|TİCARET|TÜKETİCİ|KADASTRO|FİKRİ|SINA[İY]|İDARE|VERGİ/.test(a) ? 'hukuk' : null
}

/** Ceza listesinde fazladan "/KATILAN" (slot3) var, dava konusu satırı yok; öteki üç tür aynı sırada. ceza slotu → öteki türlerin slotu */
const CEZADAN: Record<number, number> = { 4: 3, 5: 4, 6: 5 }
const CEZAYA: Record<number, number> = { 3: 4, 4: 5, 5: 6 }

/** Dosya türü değişince yazılmış taraf bilgileri aynı role taşınır (sanık → davalı); karşılığı olmayan alan `sakli`da durur, geri dönünce gelir. */
export function taraflariTasi(c: CaseData, onceki: DosyaTuru, yeni: DosyaTuru): void {
  if ((onceki === 'ceza') === (yeni === 'ceza')) return
  const esleme = yeni === 'ceza' ? CEZAYA : CEZADAN
  const karsiliksiz = yeni === 'ceza' ? 6 : 3 // dava konusu / katılan
  const donen = yeni === 'ceza' ? 3 : 6
  const t = c.taraflar
  const eski = { ...t }
  const sakli = { ...((t.sakli as Record<string, unknown> | undefined) ?? {}) }
  for (const ek of ['', '_ek']) {
    const oku = (n: number) => eski[`slot${n}${ek}`]
    for (let n = 3; n <= 6; n++) delete t[`slot${n}${ek}`]
    for (const [a, b] of Object.entries(esleme)) if (oku(+a) !== undefined) t[`slot${b}${ek}`] = oku(+a)
    const geri = sakli[`${yeni === 'ceza' ? 'katilan' : 'konu'}${ek}`]
    if (geri !== undefined) t[`slot${donen}${ek}`] = geri
    const ad = `${yeni === 'ceza' ? 'konu' : 'katilan'}${ek}`
    if (oku(karsiliksiz) !== undefined) sakli[ad] = oku(karsiliksiz); else delete sakli[ad]
    delete sakli[`${yeni === 'ceza' ? 'katilan' : 'konu'}${ek}`]
  }
  if (Object.keys(sakli).length) t.sakli = sakli; else delete t.sakli
  // Alanlara bağlı işaretler de adla birlikte taşınır
  const yol = (p: string): string | null => {
    const m = /^taraflar\.slot([3-6])$/.exec(p)
    return !m ? p : esleme[+m[1]] ? `taraflar.slot${esleme[+m[1]]}` : null
  }
  if (c.aranmadi) c.aranmadi = c.aranmadi.map(yol).filter((x): x is string => !!x)
  if (c.etkili) c.etkili = c.etkili.map(yol).filter((x): x is string => !!x)
  if (c.aranmadiNeden) c.aranmadiNeden = Object.fromEntries(Object.entries(c.aranmadiNeden).flatMap(([k, v]) => { const y = yol(k); return y ? [[y, v]] : [] }))
}
