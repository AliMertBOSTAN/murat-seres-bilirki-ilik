/**
 * Rapor bölüm numaraları sol menüyle aynıdır (18.12.2026): 1. Kazanın Yeri ve Zamanı, 2. Yol ve Çevre Elemanları,
 * 3. Araçlar (alt: Araç Ek Tespitleri), 4. Sürücüler, 5. Yolcular, 6. Yayalar.
 *
 * Kaynak içerik eski Excel sayfa numaralarını taşır (araç 4.x, sürücü 5.x, yolcu 8.x, yaya 9.x; boşluklu ve kimi
 * kartlar numarasız). Kart kodları ve başlıkları burada yeniden üretilir:
 *  - Görünen (taslak olmayan) kartlar bölüm numarasıyla, içerikteki sırayla ardışık numaralanır (3.1, 3.2 …).
 *  - Alt kırılım korunur: aynı üst maddenin alt kartları x.y.1, x.y.2 … olur (sigorta kartları 3.12.1 …).
 *  - Araç Ek Tespitleri, Araçlar'ın devamıdır (3. bölümün son numarasından sonra gelir).
 *  - Taslak kartlar görünenlerden sonra numara alır (taslaklar açılınca da çakışma olmaz).
 *  - 7–13 menüde kurumlar, kuruluşlar, normatif kurallar, kaçınma senaryoları, suçun nevi, kusur oranları ve ek bilirkişilerdir;
 *    raporda yer almayan taslak gruplar (izler, ölü-yaralı izleri, kaza nedeni) bu yüzden 14'ten başlar.
 * Rapordaki numara ayrıca lib/raporNumara'da verilir: yalnız rapora giren bölümler ve kartlar sayılır.
 * Kart kimlikleri değişmez; kayıtlı dosyalar etkilenmez. Eski (legacy) kartlara dokunulmaz.
 */
import type { FactorDef } from '@/engine/types'

/** Grup → bölüm numarası. Aynı numaralı gruplar (araçlar + ek tespitler + dorse) tek sayaçla sürer. */
const BOLUM_NO: Record<string, string> = {
  'yol-elemanlari': '2', 'arac-st02': '3', arac: '3', dorse: '3', surucu: '4', yolcu: '5', yaya: '6',
  iz: '14', 'olu-yarali': '15', 'kaza-nedeni': '16',
}
/** Kart sırası: görünenler önce (gruplar bu sırayla), sonra taslaklar */
const SIRA = ['yol-elemanlari', 'arac-st02', 'arac', 'dorse', 'surucu', 'yolcu', 'yaya', 'iz', 'olu-yarali', 'kaza-nedeni']

/** Rapor ve sayfa başlıkları (menüdeki adlarla aynı) */
export const BOLUM_BASLIKLARI: Record<string, string> = {
  'yer-zaman': '1. Kazanın Yeri ve Zamanı',
  'yol-elemanlari': '2. Yol ve Çevre Elemanları',
  'arac-st02': '3. Araçlar',
  arac: 'Araç Ek Tespitleri',
  dorse: 'Dorse (taslak)',
  surucu: '4. Sürücüler',
  yolcu: '5. Yolcular',
  yaya: '6. Yayalar',
  iz: '14. İzler',
  'olu-yarali': '15. Ölü-Yaralıya Ait İzler',
  'kaza-nedeni': '16. Kaza Nedeni Mütalaası',
}

const BAS_NUMARA = /^\s*\d+(?:\s*\.+\s*\d+)*\s*\.*\s*/
const parcalar = (kod: string | undefined) => (kod ?? '').split('.').map((x) => x.trim()).filter((x) => /^\d+$/.test(x))

/**
 * Tüm grupları yeniden numaralar. Dönüş: kart kimliği → yeni kod (sonunda nokta, ör. "3.12.1.").
 * Üst madde değişimi eski kodun ilk iki parçasına (sayfa.madde) bakılarak anlaşılır.
 */
export function yeniKodlar(gruplar: Record<string, FactorDef[]>): Map<string, string> {
  const out = new Map<string, string>()
  const sayac: Record<string, { ust: number; alt: number; sonAnahtar: string | null }> = {}
  const isle = (taslak: boolean) => {
    const liste = SIRA.flatMap((g) => (gruplar[g] ?? []).filter((f) => !f.legacy && !!f.draft === taslak).map((f) => ({ g, f, p: parcalar(f.displayCode) })))
    // Üst madde anahtarı: grup + eski "sayfa.madde"
    const anahtarOf = (x: (typeof liste)[number]) => (x.p.length >= 2 ? `${x.g}|${x.p[0]}.${x.p[1]}` : `${x.g}|#${x.f.id}`)
    const adet = new Map<string, number>()
    for (const x of liste) adet.set(anahtarOf(x), (adet.get(anahtarOf(x)) ?? 0) + 1)
    for (const x of liste) {
      const no = BOLUM_NO[x.g]
      const s = (sayac[no] ??= { ust: 0, alt: 0, sonAnahtar: null })
      const anahtar = anahtarOf(x)
      // Alt kart: 3+ parçalı kod ve aynı üst maddede başka kart da var (tek başına kalan alt kart üst madde olur)
      const altMi = x.p.length >= 3 && (adet.get(anahtar) ?? 0) > 1
      if (altMi) {
        if (anahtar !== s.sonAnahtar) { s.ust++; s.alt = 0 }
        s.alt++
        out.set(x.f.id, `${no}.${s.ust}.${s.alt}.`)
      } else {
        s.ust++; s.alt = 0
        out.set(x.f.id, `${no}.${s.ust}.`)
      }
      s.sonAnahtar = anahtar
    }
  }
  isle(false)
  isle(true)
  return out
}

/**
 * Kartın kodunu, başlığındaki numarayı, "Ek dosya hazırla" önekini (Excel'de başlığın ilk 5 karakteri: "5.1.S") ve
 * değer etiketindeki eski numarayı yeni koda çevirir.
 */
export function numaraUygula(f: FactorDef, kod: string | undefined): FactorDef {
  if (!kod || f.legacy) return f
  const ad = f.title.replace(BAS_NUMARA, '').trim()
  const out: FactorDef = { ...f, displayCode: kod, title: `${kod.replace(/\.$/, '')} ${ad}` }
  const ek = f.ekDosya as { kod?: string; parts?: { kind: string; text?: string }[] } | undefined
  if (ek?.kod && /^\s*\d/.test(ek.kod)) {
    const eski = ek.kod
    out.ekDosya = { ...ek, kod: `${kod} `, parts: ek.parts?.map((p) => (p.kind === 'text' && p.text === eski ? { ...p, text: `${kod} ` } : p)) } as FactorDef['ekDosya']
  }
  if (typeof f.subTitle === 'string' && BAS_NUMARA.test(f.subTitle) && /^\s*\d+\.\d/.test(f.subTitle)) out.subTitle = f.subTitle.replace(BAS_NUMARA, '').trim()
  return out
}
