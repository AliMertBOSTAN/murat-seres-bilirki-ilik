/** İz Analizi rapor bölümü: A4 (IzReportSection) ve DOCX aynı modeli (RaporBlok[]) kullanır. */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { RaporBlok } from '../types'
import type { IzAyar } from './ayar'
import { hizYaz, izAnalizi, izVerisi, type IzKaydi, type IzSonuc } from './compute'
import { hesapliMi, hucreYaz, sahipEtiketi, turAdi, turAlanlari } from './alanlar'

const f2 = (v: number) => v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const ETIKET_ADI: Record<IzSonuc['etiket'], string> = { 'asgari-hiz': 'asgari hız', 'yaklasik-hiz': 'yaklaşık hız aralığı', 'carpma-sonrasi-hiz': 'çarpma sonrası hız', 'nitel': 'nitel değerlendirme' }
export const DURUM_ADI: Record<IzSonuc['durum'], string> = { 'hesaplandi': 'hesaplandı', 'eksik-veri': 'eksik veri', 'kosul-saglanmadi': 'ön değerlendirme — koşullar sağlanmadı', 'nitel': 'nitel' }

/** Dosyadaki ek adları (genel ekler + kart ekleri): id → ad */
export function ekAdlari(c: CaseData): Map<string, string> {
  const m = new Map<string, string>()
  for (const e of c.ekler ?? []) m.set(e.id, e.name)
  for (const fe of c.factorEntries ?? []) for (const e of fe.ekler ?? []) m.set(e.id, e.name)
  return m
}

/** Kaydın ölçü özeti (türe özgü ölçüm alanları) */
export function olcuMetni(k: IzKaydi, ayar: IzAyar, mt?: Settings['gfh']['muTablosu']): string {
  const atla = new Set(['sahipTur', 'sahipNo', 'kaynakBelge', 'kaynakRef', 'olcumYontemi', 'guven', 'ekIds', 'not', 'poiMesafe', 'referans', 'vSonKaynak', 'fGerekce'])
  return turAlanlari(k.tur).filter((a) => !atla.has(a.key as string)).map((a) => { const v = hucreYaz(k, a, ayar, mt); return v === '' ? '' : `${a.label.replace(/\s*\(.*\)$/, '')}: ${typeof v === 'number' ? String(v).replace('.', ',') : v}${a.birim && a.tip !== 'secim' ? ` ${a.birim}` : ''}` }).filter(Boolean).join('; ')
}
export const kaynakMetni = (k: IzKaydi) => [k.kaynakBelge, k.kaynakRef].filter(Boolean).join(' — ') || 'belirtilmemiş'

export function azamiCumlesi(s: IzSonuc, ayar: IzAyar, limit: unknown): string {
  if (!s.azami) return ''
  const t = s.azami === 'alti' ? ayar.metinler.azamiAlti : s.azami === 'ustu' ? ayar.metinler.azamiUstu : ayar.metinler.azamiKapsar
  return t.replace('{limit}', String(limit))
}

/** Sonucun tek cümlelik özeti: "53,70 – 59,37 km/sa (asgari hız)." */
export function sonucCumlesi(s: IzSonuc): string {
  if (s.durum === 'nitel') return 'Nitel kayıt (hız hesabı yapılmaz).'
  if (!s.kapsayici) return 'Hesap için gerekli ölçüm eksik.'
  const ek = s.yontemBandi ? ` (ölçüm ve μ aralığı ${hizYaz(s.aralik)}; yöntem bandı ${hizYaz(s.yontemBandi)})` : s.ortak !== undefined ? ` (ortak aralık ${s.ortak ? hizYaz(s.ortak) : 'yok'})` : ''
  return `${hizYaz(s.kapsayici)} — ${ETIKET_ADI[s.etiket]}${s.nominal != null ? `, nominal ${f2(s.nominal)} km/sa` : ''}${ek}.${s.durum === 'kosul-saglanmadi' ? ` [${DURUM_ADI[s.durum]}]` : ''}`
}

/** İz Analizi raporda yer alır mı (en az bir iz kaydı) */
export const izRaporaGirer = (c: CaseData) => izVerisi(c).izler.length > 0

export function izRaporModeli(c: CaseData, settings: Settings): RaporBlok[] {
  const ayar = settings.iz, mt = settings.gfh.muTablosu
  const { izler } = izVerisi(c)
  const out: RaporBlok[] = [{ tur: 'baslik', metin: ayar.metinler.baslik }]
  if (ayar.taslak) out.push({ tur: 'paragraf', metin: ayar.metinler.taslakUyari, italik: true })
  out.push({ tur: 'paragraf', metin: ayar.metinler.yontem })
  if (!izler.length) { out.push({ tur: 'paragraf', metin: 'Bu dosyada iz kaydı girilmemiştir.' }); return out }
  const a = izAnalizi(c as never, settings.gfh, ayar)
  const ekler = ekAdlari(c)
  out.push({ tur: 'altbaslik', metin: 'İz kayıtları' }, {
    tur: 'tablo', basliklar: ['No', 'İz', 'Sahip', 'Ölçü', 'Kaynak belge', 'Ölçüm yöntemi', 'Güven', 'Ek'],
    satirlar: izler.map((k, i) => [String(i + 1), turAdi(k.tur, ayar), sahipEtiketi(c, k), olcuMetni(k, ayar, mt), kaynakMetni(k), k.olcumYontemi ?? '', k.guven ?? '', (k.ekIds ?? []).map((id) => ekler.get(id) ?? id).join(', ')]),
  })
  const limit = (c.kazaYeri as Record<string, unknown>).azamiHiz
  for (const s of a.sonuclar) {
    const k = izler[s.no - 1]
    if (!hesapliMi(k.tur)) continue
    out.push({ tur: 'altbaslik', metin: `${s.no}. ${turAdi(k.tur, ayar)} — ${sahipEtiketi(c, k)}` })
    if (s.adimlar.length) out.push({ tur: 'tablo', satirlar: s.adimlar.map((x) => [x.step, `${x.detail}${x.source ? ` [${x.source}]` : ''}`]), etiketSutunu: true })
    if (s.modeller?.length) out.push({ tur: 'tablo', basliklar: ['Model', 'En az (km/sa)', 'En çok (km/sa)', 'Durum'], satirlar: s.modeller.map((m) => [m.ad, m.min === null ? '—' : f2(m.min), m.max === null ? '—' : f2(m.max), m.durum === 'ok' ? (m.not ?? '') : m.durum === 'devre-disi' ? `devre dışı${m.not ? ` (${m.not})` : ''}` : `girdi eksik${m.not ? ` (${m.not})` : ''}`]) })
    if (s.senaryolar?.length) out.push({ tur: 'tablo', basliklar: ['Senaryo', 'Hız'], satirlar: s.senaryolar.map((x) => [x.ad, hizYaz(x.hiz)]) })
    out.push({ tur: 'paragraf', metin: [{ metin: 'Sonuç: ', kalin: true }, { metin: sonucCumlesi(s) }] })
    const az = azamiCumlesi(s, ayar, limit)
    if (az) out.push({ tur: 'paragraf', metin: az })
    for (const u of s.uyarilar) out.push({ tur: 'paragraf', metin: `Not: ${u.metin}`, italik: true, kucuk: true })
  }
  if (a.poi.length) {
    out.push({ tur: 'altbaslik', metin: 'Çarpma noktası kanıtları (güvenilirlik sırasıyla)' }, {
      tur: 'tablo', basliklar: ['Sıra', 'Kayıt', 'İz', 'ÇN\'ye uzaklık (m)', 'Referans', 'Kaynak'],
      satirlar: a.poi.map((p, i) => [String(i + 1), String(p.no), turAdi(p.kayit.tur, ayar), String(p.kayit.poiMesafe).replace('.', ','), p.kayit.referans ?? '', kaynakMetni(p.kayit)]),
    })
    out.push({ tur: 'paragraf', metin: 'Sıralama niteldir; çarpma noktası için koordinat hesaplanmamıştır.', italik: true, kucuk: true })
  }
  if (a.gfh.length) out.push({ tur: 'paragraf', metin: `Düz fren izinden hız Görüş Mesafesi – Fren İzi – Hız bölümünde hesaplanmıştır: ${a.gfh.map((x) => `${x.surucu}. sürücü ${f2(x.hiz)} km/sa`).join(', ')}.`, kucuk: true })
  for (const u of a.genelUyarilar) out.push({ tur: 'paragraf', metin: `Not: ${u.metin}`, italik: true, kucuk: true })
  out.push({ tur: 'paragraf', metin: ayar.metinler.sinirlar, italik: true, kucuk: true })
  if (ayar.kaynakca.length) { out.push({ tur: 'altbaslik', metin: 'Kaynaklar' }); for (const x of ayar.kaynakca) out.push({ tur: 'paragraf', metin: x, kucuk: true }) }
  if (ayar.taslak) out.push({ tur: 'paragraf', metin: `* ${ayar.metinler.taslakUyari}`, italik: true, kucuk: true })
  return out
}

/** Öneri metni (şablon: {sahip} {iz} {olcu} {kaynak} {aralik} {uyari}) */
export function oneriMetni(c: CaseData, k: IzKaydi, s: IzSonuc, ayar: IzAyar, mt?: Settings['gfh']['muTablosu']): string {
  const uyari = s.uyarilar.filter((u) => u.tur === 'uyari').map((u) => u.metin).join(' ')
  return ayar.metinler.oneriSablonu
    .replace('{sahip}', sahipEtiketi(c, k)).replace('{iz}', turAdi(k.tur, ayar)).replace('{olcu}', olcuMetni(k, ayar, mt) || 'ölçü girilmemiş')
    .replace('{kaynak}', kaynakMetni(k)).replace('{aralik}', hesapliMi(k.tur) ? sonucCumlesi(s) : '').replace('{uyari}', uyari).replace(/\s+/g, ' ').trim()
}
