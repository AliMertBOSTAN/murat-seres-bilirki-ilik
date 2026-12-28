/**
 * İl çarpanı — 'İllere göre kaza tehlikesi.xlsx' yöntemi (kullanıcı kararı 28.12.2026):
 *   tehlike değeri = kaza sayısı × ölü (ya da yaralı) ÷ motorlu taşıt sayısı   (km!AH, km!AN)
 *   çarpan         = ilin değeri ÷ 81 ilin ortalaması                         (km!AH10, km!AN10)
 * Kaza sayısı ölü sayısıyla çarpıldığından ilin toplam yükünü gösterir, tek bir aracın riskini değil: büyük iller yüksek çıkar.
 * Yalnız istatistik sayfasında gösterilir; rapora, risk hesabına ve kusur oranına girmez.
 */
import { degerAnahtari } from './sistemIstatistigi'

export interface IlTehlikesi { il: string; kaza: number; arac: number; olu: number; yarali: number }
export interface IlCarpani { il: string; olum: number; yaralanma: number; olumDegeri: number; yaralanmaDegeri: number; /** ölüm çarpanına göre, 1 en yüksek */ sira: number }

export function ilCarpanlari(veri: IlTehlikesi[]): IlCarpani[] {
  if (!veri.length) return []
  const l = veri.map((v) => ({ il: v.il, olumDegeri: v.kaza * v.olu / v.arac, yaralanmaDegeri: v.kaza * v.yarali / v.arac }))
  const ort = (k: 'olumDegeri' | 'yaralanmaDegeri') => l.reduce((t, x) => t + x[k], 0) / l.length
  const o = ort('olumDegeri'), y = ort('yaralanmaDegeri')
  return l.map((x) => ({ ...x, olum: x.olumDegeri / o, yaralanma: x.yaralanmaDegeri / y })).sort((a, b) => b.olum - a.olum).map((x, i) => ({ ...x, sira: i + 1 }))
}
export const ilinCarpani = (l: IlCarpani[], il?: string): IlCarpani | undefined => (il ? l.find((x) => degerAnahtari(x.il) === degerAnahtari(il)) : undefined)
