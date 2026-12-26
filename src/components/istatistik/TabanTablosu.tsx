/**
 * İstatistiğin ilk kısmı: başlangıç verisi (Kitap1.xlsx › İlin Toplam Nüfus / Araç / Kaza = TÜİK 2023, data/reference/il-istatistik-2023)
 * ve üzerine eklenen sistem kayıtları. İlçe ve yol kesimi sütunları Excel'de dolgu değerdir (her satırda 2 ve 1), başlangıç sayılmaz.
 */
import { cn } from '@/ui/cn'
import { TABAN_YILI, type TabanSatiri } from '@/lib/sistemIstatistigi'

const sayi = (n: number) => n.toLocaleString('tr-TR')
const oran = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
export const TABAN_NOTU = `Başlangıç: TÜİK ${TABAN_YILI} yıllık toplamı. ${TABAN_YILI} tarihli kazalar bu sayının içinde olduğundan yeniden eklenmez. Güncel toplam birikimlidir, yıllık kaza sayısı değildir. İlçe için başlangıç verisi yoktur.`

export function TabanTablosu({ satirlar, baski }: { satirlar: TabanSatiri[]; /** A4 sayfa biçimi */ baski?: boolean }) {
  const h = baski ? 'border border-black px-1 py-[3px] text-left' : 'py-1.5 pr-3 text-left'
  return (
    <table className={baski ? 'mt-2 w-full border-collapse text-[9px] leading-[1.25]' : 'w-full min-w-[36rem] text-xs'} data-testid="taban-tablosu">
      <thead className={baski ? 'bg-gray-100' : 'text-gri'}><tr>{['Yer', `Başlangıç (TÜİK ${TABAN_YILI})`, 'Sisteme girilen', 'Güncel toplam', '100 kişiye düşen kaza', '100 araca düşen kaza'].map((x) => <th key={x} className={h}>{x}</th>)}</tr></thead>
      <tbody>
        {satirlar.map((s) => (
          <tr key={s.yer} className={baski ? '' : 'border-t border-krem-200'} data-yer={s.yer}>
            <th scope="row" className={cn(h, 'font-semibold')}>{s.yer}</th><td className={h}>{sayi(s.taban)}</td><td className={h}>+{sayi(s.eklenen)}</td><td className={cn(h, 'font-semibold')}>{sayi(s.toplam)}</td>
            <td className={h}>{oran(s.nufusOrani)}</td><td className={h}>{oran(s.aracOrani)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
