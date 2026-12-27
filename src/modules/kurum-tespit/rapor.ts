/** Kurumlar / Kuruluşlar rapor bölümü: A4 önizleme, PDF ve DOCX aynı modeli kullanır. Başlığı rapor yazar (lib/raporNumara). */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { kusurSozleri } from '@/lib/kusurMetinleri'
import { bantlar, durumAdlari, gereklilikAdlari, kademeler, kayitlari, mutalaaMetni, tespitHesapla, tespitVar, turler, yerlesimDisiMi } from './compute'
import { suretAyari } from '@/modules/sorumluluk/ayar'
import { TARAF_AYARI, type TespitTarafi } from './veri'

export const raporaGirenler = (c: CaseData, s: Settings, taraf: TespitTarafi) =>
  kayitlari(c, taraf).map((r) => ({ r, x: tespitHesapla(r, s, taraf, yerlesimDisiMi(c)) })).filter(({ r, x }) => tespitVar(r, x))

/** Kayıt başına bloklar; tablo satırları sayfalara bölünebilsin diye ayrı ayrı verilir */
export function tespitRaporModeli(c: CaseData, ayar: Settings, taraf: TespitTarafi): RaporBlok[] {
  const s = suretAyari(c, ayar)
  const liste = raporaGirenler(c, s, taraf)
  if (!liste.length) return []
  const durum = durumAdlari(s), ger = gereklilikAdlari(s), b = bantlar(s), kd = kademeler(s), t = turler(s, taraf), out: RaporBlok[] = []
  liste.forEach(({ r, x }, i) => {
    const ad = [r.ad, r.birim].map((y) => String(y ?? '').trim()).filter(Boolean).join(' / ')
    out.push({ tur: 'altbaslik', metin: ad || `${i + 1}. ${TARAF_AYARI[taraf].kisi}` })
    out.push({ tur: 'tablo', etiketSutunu: true, satirlar: [
      [TARAF_AYARI[taraf].secim, t.find((y) => y.id === r.tur)?.ad ?? ''],
      ['Kaydedilen kalem', `${x.incelenen} / ${x.kapsam} (uygun ${x.uygun}, eksik ya da uygunsuz ${x.uygunsuz})`],
      ...(x.enYuksek ? [['Güvenlik istem şiddeti', `en yüksek ${x.enYuksek}, ortalama ${x.ort!.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} — ${b[x.bant].ad}`]] : []),
      ...(x.kademe ? [['Müdahale kademesi', kd.find((y) => y.no === x.kademe)!.ad]] : []),
      ...(x.proje.length ? [['Proje değerlendirmesi', `${kd[3].ad}: ${x.proje.join('; ')}`]] : []),
    ] })
    const satir = x.satirlar.filter((y) => y.uygun || y.uygunsuz)
    if (satir.length) out.push({ tur: 'tablo', basliklar: ['Kod', 'İşaret / unsur', 'Gereklilik', 'Saha durumu', 'O × Ş = Puan', 'Tespit notu'], satirlar: satir.map((y) => [
      y.k.kod, y.k.ad, ger[y.gereklilik], durum[y.kayit.durum!], y.puan ? `${y.kayit.o} × ${y.kayit.s} = ${y.puan}` : '—', String(y.kayit.not ?? '').trim() || '—']) })
    for (const p of mutalaaMetni(r, x, s, taraf).split('\n')) if (p.trim()) out.push({ tur: 'paragraf', metin: p.trim() })
  })
  const not = kusurSozleri(s.listOverrides, 'tespit-sayfa', taraf).not
  if (not && liste.some(({ x }) => x.enYuksek)) out.push({ tur: 'paragraf', metin: not, italik: true, kucuk: true })
  return out
}
