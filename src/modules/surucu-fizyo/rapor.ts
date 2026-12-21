/** Sürücü Yaşı, Cinsiyeti ve Boyu rapor bölümü: A4 önizleme, DOCX ve UYAP aynı bloklardan. Yalnız açık ve "rapora ekle" işaretli bölümler girer. */
import type { CaseData } from '@/model/case'
import type { RaporBlok } from '../types'
import { BOLUMLER } from './alanlar'
import { fizyoHesapla, fizyoSuruculeri, type BolumSonucu } from './compute'

export const FIZYO_BASLIK = 'SÜRÜCÜ YAŞI, CİNSİYETİ VE BOYU'

function bolumBloklari(s: BolumSonucu): RaporBlok[] {
  const t = BOLUMLER[s.bolum], d = s.veri.degerler ?? {}
  const tarih = (x: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(x); return m ? `${m[3]}.${m[2]}.${m[1]}` : x }
  const girdi = [...t.girdiler, ...t.degerlendirme].filter((a) => String(d[a.id] ?? '').trim()).map((a) => [a.etiket, a.tur === 'tarih' ? tarih(String(d[a.id]).trim()) : String(d[a.id]).trim()])
  const satirlar = [...s.profil.filter((p) => p.deger !== '—').map((p) => [p.etiket, p.deger]), ...girdi]
  if (s.ceklist.cevaplanan) satirlar.push(['Kapanış çeklisti', `${s.ceklist.evet} / ${s.ceklist.toplam} EVET — ${s.ceklist.durum}`])
  return [
    { tur: 'altbaslik', metin: t.raporBasligi, duzey: 3 },
    ...(satirlar.length ? [{ tur: 'tablo', etiketSutunu: true, satirlar } as RaporBlok] : []),
    { tur: 'paragraf', metin: s.mutalaa },
  ]
}

/** Sayfaya bölünebilir gruplar: giriş, sürücü × bölüm bloklar */
export function fizyoGruplari(c: CaseData): RaporBlok[][] {
  const suruculer = fizyoSuruculeri(c).map((k) => ({ k, bolumler: fizyoHesapla(c, k.index).filter((b) => b.raporda) })).filter((x) => x.bolumler.length)
  if (!suruculer.length) return []
  return [
    [{ tur: 'baslik', metin: FIZYO_BASLIK }, { tur: 'paragraf', metin: 'Sürücünün yaşı, cinsiyeti ve boyu tek başına kusur üretmez; bu bölümde yalnız reaksiyon, ergonomi, kokpit uyumu ve biyomekanik yönünden değerlendirilmiştir.' }],
    ...suruculer.flatMap(({ k, bolumler }) => bolumler.map((b, j) => [...(j === 0 ? [{ tur: 'altbaslik', metin: k.ad } as RaporBlok] : []), ...bolumBloklari(b)])),
  ]
}
export const fizyoRaporModeli = (c: CaseData): RaporBlok[] => fizyoGruplari(c).flat()
export const fizyoRapordaMi = (c: CaseData) => fizyoGruplari(c).length > 0
