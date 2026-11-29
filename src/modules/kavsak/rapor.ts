/** Kavşak Analizi rapor bölümü: biçimden bağımsız model (DOCX) — A4 önizleme aynı blokları çizer. Kusur nitelendirmesi içermez. */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import { kavsakHesapla, kavsakVeri, type AracAnaliz, type CiftSonuc, type KavsakSonuc } from './compute'
import { INCELEME_ALANLARI } from './alanlar'

export const sayiTR = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }))
/** {anahtar} yer tutucularını doldurur. */
export const doldur = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m)

const tarafAdi = (r: CiftSonuc, t: 'a' | 'b') => (t === 'a' ? r.aAd : r.bAd)
/** Çift için rapor cümlesi (hak belirlendiyse). */
export function ciftCumlesi(r: CiftSonuc, s: Settings['kavsak']): string | null {
  if (!r.hak) return null
  const hak = tarafAdi(r, r.hak), yolVeren = tarafAdi(r, r.hak === 'a' ? 'b' : 'a')
  const v = { a: r.aAd, b: r.bAd, hak, yolVeren, dayanak: r.dayanak, kural: r.etiket }
  return [doldur(s.metinler.hak, v), doldur(s.metinler.ekYukumluluk, v), s.kusurAtfi ? doldur(s.metinler.kusurAtfi, v) : ''].filter(Boolean).join(' ')
}

export const gorusSonucMetni = (a: AracAnaliz, s: Settings['kavsak']) =>
  !a.gorus ? '—' : a.gorus.durabilirdi === null ? 'görüş mesafesi yok' : a.gorus.durabilirdi ? s.etiketler.durabilirdi : s.etiketler.duramazdi

export function kavsakRaporModeli(c: CaseData, settings: Settings, r: KavsakSonuc = kavsakHesapla(c, settings)): RaporBlok[] {
  const s = settings.kavsak
  const v = kavsakVeri(c)
  const out: RaporBlok[] = [{ tur: 'baslik', metin: s.metinler.baslik }]
  if (!r.veriVar) { out.push({ tur: 'paragraf', metin: s.metinler.bos }); return out }
  // Kavşak ve kollar
  out.push({ tur: 'altbaslik', metin: 'Kavşak yapısı ve kontrolü' })
  if (r.sinif.length) out.push({ tur: 'paragraf', metin: [{ metin: 'Kavşak: ', kalin: true }, { metin: r.sinif.join(' · ') }] })
  const kollar = v.kollar ?? []
  if (kollar.length) out.push({ tur: 'tablo', basliklar: ['Kol', 'Ad', 'Yön (°)', 'Yol türü', 'Bölünmüş', 'Kontrol'], satirlar: kollar.map((k, i) => [String(i + 1), String(k.ad ?? ''), String(k.yon ?? ''), String(k.yolTuru ?? ''), String(k.bolunmus ?? ''), String(k.kontrol ?? '')]) })
  for (const x of r.celiskiler) out.push({ tur: 'paragraf', metin: `Not: ${x}`, italik: true })
  // Geçiş hakkı
  if (r.ciftler.length) {
    out.push({ tur: 'altbaslik', metin: 'Geçiş hakkı (öncelik) sırası' })
    out.push({ tur: 'tablo', basliklar: ['Taraflar', 'İlk geçiş hakkı', 'Kural', 'Dayanak'], satirlar: r.ciftler.map((x) => [`${x.aAd} – ${x.bAd}`, x.hak ? tarafAdi(x, x.hak) : s.etiketler.belirlenemedi, x.etiket, x.dayanak || '—']) })
    for (const x of r.ciftler) {
      const cumle = ciftCumlesi(x, s)
      if (cumle) out.push({ tur: 'paragraf', metin: cumle })
      for (const n of x.notlar) out.push({ tur: 'paragraf', metin: `${x.aAd} – ${x.bAd}: ${n}`, italik: true, kucuk: true })
    }
  }
  // Görüş ve kaçınma
  const gorus = r.araclar.filter((a) => a.gorus || a.ucgen)
  if (gorus.length) {
    out.push({ tur: 'altbaslik', metin: 'Görüş ve durma imkânı' })
    out.push({ tur: 'tablo', basliklar: ['Araç', 'Hız (km/sa)', 'Görüş (m)', 'Durma mesafesi (m)', 'Sonuç', 'Görüşe göre azami hız (km/sa)'],
      satirlar: gorus.filter((a) => a.gorus).map((a) => [a.ad, `${sayiTR(a.hiz, 1)}${a.hizKaynagi === 'kamera' ? ' (kamera)' : ''}`, sayiTR(a.gorus!.gorus), sayiTR(a.gorus!.durma), gorusSonucMetni(a, s), sayiTR(a.gorus!.vMax, 1)]) })
    for (const a of gorus.filter((x) => x.ucgen)) {
      const u = a.ucgen!
      out.push({ tur: 'paragraf', metin: `${a.ad} görüş üçgeni (AASHTO Case ${u.durum}, t_g = ${sayiTR(u.tg, 1)} s): azami hız ${sayiTR(u.V, 0)} km/sa için gerekli ${sayiTR(u.gerekli)} m, ölçülen ${sayiTR(u.olculen)} m → ${u.yeterli ? s.etiketler.ucgenYeterli : s.etiketler.ucgenYetersiz}; ölçülen görüş ${sayiTR(u.vIzin, 1)} km/sa ana yol hızını karşılar.${a.ucgenOlculen ? ` Karşı tarafın ölçülen hızı (${sayiTR(a.ucgenOlculen.V, 1)} km/sa) için gerekli ${sayiTR(a.ucgenOlculen.gerekli)} m.` : ''}` })
    }
  }
  // Sinyal
  if (r.sinyal) {
    const y = r.sinyal
    out.push({ tur: 'altbaslik', metin: 'Sinyalizasyon: sarı ve tüm kırmızı süreleri' })
    out.push({ tur: 'paragraf', metin: `Kurulu sarı ${sayiTR(y.yKurulu, 1)} s${y.yVarsayilan ? ' (girilmedi; varsayım)' : ''}; ITE kinematik en az sarı ${sayiTR(y.yMin)} s (t = ${sayiTR(s.ite.t, 1)} s, a = ${sayiTR(s.ite.a)} m/s², eğim %${sayiTR(y.G * 100, 1)}, v = ${sayiTR(y.vKmh, 0)} km/sa) → ${y.sariYeterli ? s.etiketler.sariYeterli : s.etiketler.sariYetersiz}.`
      + (y.rMin !== null ? ` Tüm kırmızı: gereken ${sayiTR(y.rMin)} s (W = ${sayiTR(y.W, 1)} m, L = ${sayiTR(s.ite.L, 1)} m), kurulu ${y.rKurulu === null ? '—' : `${sayiTR(y.rKurulu, 1)} s`} → ${y.kirmiziYeterli === null ? s.etiketler.sureYok : y.kirmiziYeterli ? s.etiketler.kirmiziYeterli : s.etiketler.kirmiziYetersiz}.` : '') })
    const ik = r.araclar.filter((a) => a.ikilem || a.giris)
    if (ik.length) out.push({ tur: 'tablo', basliklar: ['Araç', 'Sarıda dur çizgisine (m)', 'Konforlu durma (m)', 'Sarıda ulaşılabilen (m)', 'Sonuç (ITE)', 'Tam frenle durma (m)', 'Giriş'],
      satirlar: ik.map((a) => [a.ad, sayiTR(a.ikilem?.x, 1), sayiTR(a.ikilem?.xDur), sayiTR(a.ikilem?.xGec), a.ikilem ? `${s.etiketler[a.ikilem.sinif]}${a.ikilem.tipII ? ` · Tip II (τ = ${sayiTR(a.ikilem.tau)} s)` : ''}` : '—',
        a.ikilemSurucu ? `${sayiTR(a.ikilemSurucu.xDur)} (${a.ikilemSurucu.durabilirdi ? 'durabilirdi' : 'duramazdı'})` : '—', a.giris === 'kirmizi' ? s.etiketler.kirmizidaGiris : a.giris === 'sari' ? s.etiketler.saridaGiris : '—']) })
  }
  // İnceleme kayıtları
  const inc = INCELEME_ALANLARI.map((f): [string, string] => [f.label, String(v.inceleme?.[f.key] ?? '').trim()]).filter(([, x]) => x)
  if (inc.length) out.push({ tur: 'tablo', satirlar: inc, etiketSutunu: true })
  for (const u of r.uyarilar) out.push({ tur: 'paragraf', metin: `Not: ${u}`, italik: true })
  out.push({ tur: 'paragraf', metin: s.metinler.dipnot, italik: true, kucuk: true })
  return out
}
