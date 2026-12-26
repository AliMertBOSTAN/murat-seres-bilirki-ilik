/** Bu kaza ile sistem istatistiğinin karşılaştırması: tek A4 sayfa. Rapordan ve tutanaktan bağımsızdır; rapor sayfaları (lib/rapor) bunu içermez. */
import { cn } from '@/ui/cn'
import type { CaseData } from '@/model/case'
import { formatDateTR, formatTimeTR } from '@/engine/excel-compat'
import { tutanakMi } from '@/lib/raporTuru'
import { KISI_ESIGI, type IstatistikYaniti, type KarsilastirmaSatiri, type Pay, type TabanSatiri } from '@/lib/sistemIstatistigi'
import { TABAN_NOTU, TabanTablosu } from './TabanTablosu'

export const payMetni = (p: Pay | null) => (p ? `%${p.yuzde} (${p.sayi}/${p.n})` : '—')
const kisa = (s: string, n = 44) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)
/** Tek sayfaya sığması için satır başına en çok bu kadar değer yazılır */
const EN_COK = 3

export function KarsilastirmaSayfasi({ c, veri, satirlar, taban, yer, className }: { c: CaseData; taban: TabanSatiri[]; veri: IstatistikYaniti; satirlar: KarsilastirmaSatiri[]; /** seçili konum; boşsa yalnız sistem geneli */ yer: string; className?: string }) {
  const tutanak = tutanakMi(c)
  const no = String((tutanak ? c.dosya.tutanakNo : c.dosya.dosyaNo) ?? '').trim()
  const s = veri.secili
  const h = 'border border-black px-1 py-[3px] text-left align-top'
  const EnSik = ({ x }: { x: KarsilastirmaSatiri['enSikGenel'] }) => <>{x ? `${kisa(x.deger, 34)} — %${x.pay.yuzde}` : '—'}</>
  return (
    <div className={cn('a4 a4-tek belge text-black', className)} data-testid="karsilastirma-sayfasi">
      <div className="flex items-center gap-3 border-b-2 border-black pb-2">
        <img src="/brand/logo.jpg" alt="" className="h-12 object-contain" />
        <div><div className="text-[14px] font-bold">KAZA İSTATİSTİK KARŞILAŞTIRMASI</div><div className="text-[10px]">Bu kazanın, sistemde kayıtlı öteki kazalarla karşılaştırması</div></div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 text-[10px] leading-snug">
        <div><b>{tutanak ? 'Tutanak no' : 'Dosya no'}:</b> {no || '—'}</div>
        <div><b>Kaza yeri:</b> {[c.dosya.il, c.dosya.ilce, c.dosya.mahalle || c.kazaYeri.mahalle].filter(Boolean).join(' / ') || '—'}</div>
        <div><b>Kaza tarihi ve saati:</b> {[formatDateTR(c.kazaYeri.tarih), formatTimeTR(c.kazaYeri.saat)].filter(Boolean).join(' ') || '—'}</div>
        <div><b>Hazırlanma tarihi:</b> {formatDateTR(new Date())}</div>
        <div><b>Sistem geneli:</b> {veri.genel.kaza} kaza ({veri.genel.rapor} rapor, {veri.genel.tutanak} tutanak)</div>
        <div><b>Seçilen konum:</b> {s ? `${yer}: ${s.kaza} kaza` : 'seçilmedi'}</div>
      </div>
      {taban.length > 0 && <TabanTablosu satirlar={taban} baski />}
      <table className="mt-2 w-full border-collapse text-[9px] leading-[1.25]">
        <thead>
          <tr className="bg-gray-100"><th rowSpan={2} className={cn(h, 'w-[17%]')}>Özellik</th><th rowSpan={2} className={h}>Bu kaza</th>{s && <th colSpan={2} className={h}>{kisa(yer, 60)}</th>}<th colSpan={2} className={h}>Sistem geneli</th></tr>
          <tr className="bg-gray-100">{s && <><th className={h}>Aynı özellik</th><th className={h}>En sık görülen</th></>}<th className={h}>Aynı özellik</th><th className={h}>En sık görülen</th></tr>
        </thead>
        <tbody>
          {satirlar.map((r) => {
            const l = r.buKaza.slice(0, EN_COK), n = Math.max(1, l.length)
            return Array.from({ length: n }, (_, i) => (
              <tr key={`${r.alan.id}-${i}`}>
                {i === 0 && <td rowSpan={n} className={cn(h, 'font-semibold')}>{r.alan.ad}</td>}
                <td className={h}>{l[i] ? kisa(l[i].deger) : '—'}{i === n - 1 && r.buKaza.length > EN_COK && ` (+${r.buKaza.length - EN_COK} değer)`}</td>
                {s && <><td className={cn(h, 'whitespace-nowrap')}>{payMetni(l[i]?.secili ?? null)}</td>{i === 0 && <td rowSpan={n} className={h}><EnSik x={r.enSikSecili} /></td>}</>}
                <td className={cn(h, 'whitespace-nowrap')}>{payMetni(l[i]?.genel ?? null)}</td>{i === 0 && <td rowSpan={n} className={h}><EnSik x={r.enSikGenel} /></td>}
              </tr>
            ))
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[9px] leading-snug">
        {taban.length > 0 && `${TABAN_NOTU} `}Alttaki tabloda oranlar, bu kaza dışındaki kayıtlardan o özelliği girilmiş olanlar içindeki paydır; araç ve sürücü satırlarında her araç ve sürücü ayrı sayılır. «—»: karşılaştırılacak kayıt ya da değer yok.
        {(veri.genel.kisiGizli || s?.kisiGizli) && ` Sürücü dağılımları, kişilerin tanınmaması için ${KISI_ESIGI} kazadan az kayıt bulunan grupta gösterilmez.`}
        {' '}Kayıt sayısı azsa oranlar genelleme için yeterli değildir. Bu sayfa bilgi amaçlıdır; bilirkişi raporundan ve kaza tutanağından bağımsız hazırlanmıştır, kusur değerlendirmesi içermez.
      </p>
    </div>
  )
}
