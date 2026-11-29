/**
 * Kavşak Analizi önerileri: ST-02 kartları (suggest) ve sürücü normatif kural maddeleri (öneri çipi).
 * Hiçbiri bilirkişi onayı olmadan yazılmaz.
 *
 * ST-02 alanları (sınıf / inceleme / somut tespit kodları) genel `ModuleSuggestion.st02` alanıyla taşınır; "Uygula"
 * (engine/oneri.ts) kodları kartın listelerinden metne çevirip entry.st02'ye yazar. Kart tek durum sınıfı aldığından
 * birden çok sınıf varsa ilki önerilir, diğerleri `sinifKodlari` olarak bilgi amaçlı ayrıca taşınır.
 */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import type { FactorDef } from '@/engine/types'
import type { ModuleSuggestion } from '../types'
import { NORMATIF, type NormatifCevap } from '@/engine/normatif'
import { kavsakHesapla, kavsakVeri, type KavsakSonuc } from './compute'
import { ciftCumlesi, gorusSonucMetni, sayiTR } from './rapor'
import { KAVSAK_MODUL_ID } from './alanlar'

/** ST-02 öneri içeriği (kodlar kartın kendi listelerinden). */
export interface KavsakSt02Oneri { sinifKodlari?: string[]; incelemeKodu?: string; somutKodlari?: string[] }
export type KavsakOnerisi = ModuleSuggestion & { kavsakSt02?: KavsakSt02Oneri }
export const st02Ekle = (s: ModuleSuggestion, k: KavsakSt02Oneri): KavsakOnerisi => ({
  ...s,
  st02: { sinif: k.sinifKodlari?.[0], incelemeKod: k.incelemeKodu, somutKodlar: k.somutKodlari?.length ? k.somutKodlari : undefined },
  kavsakSt02: k,
})

export const KART_KAVSAK = 'yol-elemanlari.kavsak-yapisi-ve-kavsak-kontrolu'
export const KART_ISIKLI = 'yol-elemanlari.isikli-kontrollu-yol-alan'
export const KART_GORUS = 'yol-elemanlari.kor-nokta-ve-gorus-engelleri'
export const KAVSAK_HEDEFLERI = [KART_KAVSAK, KART_ISIKLI, KART_GORUS]

const sinifKodu = (def: FactorDef, ad: string) => def.st02?.siniflar.find((s) => s.ad === ad)?.kod
const somutKodu = (def: FactorDef, metin: string) => def.st02?.somutTespitler.find((s) => s.metin === metin)?.kod

export function kavsakOnerisi(c: CaseData, settings: Settings, def: FactorDef, r: KavsakSonuc = kavsakHesapla(c, settings)): KavsakOnerisi | null {
  if (!r.veriVar) return null
  const s = settings.kavsak
  const temel = { moduleId: KAVSAK_MODUL_ID, moduleVersion: '1.0.0', title: 'Kavşak Analizi önerisi' }
  const gorusYetersiz = r.araclar.some((a) => a.gorus?.durabilirdi === false || a.ucgen?.yeterli === false)
  const gorusVar = r.araclar.some((a) => (a.gorus !== null && a.gorus.durabilirdi !== null) || a.ucgen !== null)
  if (def.id === KART_KAVSAK) {
    const hak = r.ciftler.filter((x) => x.hak)
    const cumleler = r.ciftler.map((x) => ciftCumlesi(x, s)).filter(Boolean) as string[]
    const somut = ['Olay kavşak alanında meydana geldi', 'Kavşak türü tespit edildi', 'Kavşak kontrol sistemi tespit edildi', ...(hak.length ? ['Geçiş önceliği düzeni tespit edildi'] : []),
      ...(r.sinif.includes('Levhayla kontrollü kavşak') ? ['Dur/yol ver düzeni mevcut'] : []), ...(r.sinif.includes('Işıklı kontrollü kavşak') ? ['Işıklı kontrol mevcut'] : []),
      ...(gorusVar ? ['Kavşak görüş mesafeleri ölçüldü'] : [])]
    const inc = hak.length ? s.oneri.hakBelirlendi : s.oneri.belirsiz
    return st02Ekle({ ...temel, muteala: cumleler.join('\n') || undefined, summary: cumleler[0] ?? `Geçiş hakkı ${s.etiketler.belirlenemedi.toLocaleLowerCase('tr-TR')}: ${r.ciftler[0]?.notlar[0] ?? 'taraf verisi eksik'}`,
      details: [{ label: 'Kavşak', value: r.sinif.join(' · ') || '—' }, ...r.ciftler.slice(0, 3).map((x) => ({ label: `${x.aAd} – ${x.bAd}`, value: x.hak ? `${x.hak === 'a' ? x.aAd : x.bAd} · ${x.dayanak}` : s.etiketler.belirlenemedi })),
        ...(gorusVar ? [{ label: 'Görüş', value: gorusYetersiz ? s.etiketler.ucgenYetersiz : s.etiketler.ucgenYeterli }] : [])] },
      { sinifKodlari: r.sinif.map((x) => sinifKodu(def, x)).filter(Boolean) as string[], incelemeKodu: inc, somutKodlari: somut.map((x) => somutKodu(def, x)).filter(Boolean) as string[] })
  }
  if (def.id === KART_ISIKLI && r.sinyal) {
    const y = r.sinyal
    const metin = `Kurulu sarı ${sayiTR(y.yKurulu, 1)} s${y.yVarsayilan ? ' (varsayım)' : ''}, ITE en az sarı ${sayiTR(y.yMin)} s → ${y.sariYeterli ? s.etiketler.sariYeterli : s.etiketler.sariYetersiz}.`
      + r.araclar.filter((a) => a.ikilem).map((a) => ` ${a.ad}: ${s.etiketler[a.ikilem!.sinif]}.`).join('')
    return st02Ekle({ ...temel, muteala: metin, summary: metin, details: [{ label: 'Sarı (kurulu / ITE)', value: `${sayiTR(y.yKurulu, 1)} / ${sayiTR(y.yMin)} s` }, { label: 'Tüm kırmızı (kurulu / ITE)', value: `${y.rKurulu === null ? '—' : sayiTR(y.rKurulu, 1)} / ${sayiTR(y.rMin)} s` }] },
      { sinifKodlari: [s.oneri.isikliKontrol] })
  }
  if (def.id === KART_GORUS && gorusYetersiz) {
    const satir = r.araclar.filter((a) => a.gorus?.durabilirdi === false || a.ucgen?.yeterli === false)
      .map((a) => `${a.ad}: ${a.gorus ? `${gorusSonucMetni(a, s)} (görüş ${sayiTR(a.gorus.gorus)} m, durma ${sayiTR(a.gorus.durma)} m)` : ''}${a.ucgen && !a.ucgen.yeterli ? ` ${s.etiketler.ucgenYetersiz} (gerekli ${sayiTR(a.ucgen.gerekli)} m, ölçülen ${sayiTR(a.ucgen.olculen)} m)` : ''}`)
    return st02Ekle({ ...temel, muteala: satir.join('\n'), summary: satir[0], details: [{ label: 'Kavşak görüşü', value: s.etiketler.ucgenYetersiz }] }, { incelemeKodu: s.oneri.gorusYetersiz })
  }
  return null
}

/* ───────────── Normatif kural öneri çipleri ───────────── */

export interface NormatifOneri { listeId: string; maddeKey: string; cevap: NormatifCevap; gerekce: string; kaynak: string }

const maddeVar = (listeId: string, key: string) => !!NORMATIF.listeler.find((l) => l.id === listeId)?.maddeler.some((m) => m.key === key && !m.baslik)

/** Sürücü i (araç i) için SRNK-4 / SRNK-5 madde önerileri. */
export function kavsakNormatifOnerileri(c: CaseData, settings: Settings, i: number, r: KavsakSonuc = kavsakHesapla(c, settings)): NormatifOneri[] {
  if (!r.veriVar) return []
  const v = kavsakVeri(c)
  const out: NormatifOneri[] = []
  const ekle = (listeId: string, maddeKey: string, cevap: NormatifCevap, gerekce: string) => { if (maddeVar(listeId, maddeKey) && !out.some((o) => o.listeId === listeId && o.maddeKey === maddeKey)) out.push({ listeId, maddeKey, cevap, gerekce, kaynak: 'Kavşak Analizi' }) }
  const a = r.araclar[i]
  const isikli = r.sinif.includes('Işıklı kontrollü kavşak')
  for (const x of r.ciftler) {
    if (!x.hak || !x.kural) continue
    // yaya çiftinde a araç, b yaya: araç yalnız yaya hak sahibiyse yol veren olur
    const yolVeren = x.yaya ? (x.hak === 'b' ? x.a : null) : x.hak === 'a' ? x.b : x.a
    if (yolVeren !== i) continue
    const neden = `${x.etiket} (${x.dayanak})`
    if (x.kural === 'b5-tali') ekle('srnk-4', '8', 'Hayır', neden)
    if (x.kural === 'b6-donel') ekle('srnk-4', '10', 'Hayır', neden)
    if (x.kural === 'levha') { ekle('srnk-5', '19', 'Hayır', neden); if (/Flaşör/i.test(String(v.isikDurumu ?? ''))) ekle('srnk-5', '20', 'Hayır', neden) }
    if (!isikli && x.kural !== 'levha' && x.kural !== 'gorevli' && x.kural !== 'yaya' && x.kural !== 'yaya-uymayan') ekle('srnk-4', '11', 'Hayır', neden)
    if (x.kural === 'c3-sagdan' && /Çalışmıyor/i.test(String(v.isikDurumu ?? ''))) ekle('srnk-5', '21', 'Hayır', neden)
    if (x.kural === 'isik' && a?.isik === 'yasak') ekle('srnk-4', '29', 'Evet', `${a.isikNot ?? 'Işık beyanı kırmızı'} — madde olumsuz kurgulu ("Kırmızı ışıkta geçmiş mi?"): Evet = ihlal (tutarsızlık #64).`)
  }
  if (a?.gorus?.vMax !== null && a?.gorus?.vMax !== undefined && a.hiz !== null && a.hiz > a.gorus.vMax) {
    const neden = `Hız ${sayiTR(a.hiz, 1)} km/sa, görüşe göre azami hız ${sayiTR(a.gorus.vMax, 1)} km/sa (KTK md. 52/1-a-b)`
    ekle('srnk-4', '4', 'Hayır', neden); ekle('srnk-5', '5', 'Hayır', neden)
  }
  return out
}
