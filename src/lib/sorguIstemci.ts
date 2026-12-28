/** Vatandaş sorgusunun istemcisi ve bilirkişinin yayımlayacağı oranlar (sunucu ve kurallar: netlify/functions/_sorguCore.ts) */
import type { CaseData } from '@/model/case'
import type { Settings } from '@/store/settingsStore'
import { sorumlulukHesapla } from '@/modules/sorumluluk/compute'
import { sorguOranlariOku, type SorguOranlari, type SorguYaniti, type TarafSorguDurumu } from './sorguOrtak'

export const SORGU_YOLU = '/sorgu'
type Yanit<T> = { ok: true; veri: T } | { ok: false; message: string; kod?: string; cevrimdisi?: boolean }

async function istek<T>(query: string, init: RequestInit): Promise<Yanit<T>> {
  try {
    const r = await fetch(`/api/sorgu${query}`, { ...init, cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı.' }
    const j = (await r.json()) as T & { error?: string; kod?: string }
    return r.ok ? { ok: true, veri: j } : { ok: false, message: j.error ?? `HTTP ${r.status}`, kod: j.kod }
  } catch { return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin.' } }
}

/* sorgulayan */
export const sorguHizmeti = () => istek<{ acik: boolean; aydinlatma: string }>('', {})
export const sorgula = (kod: string) => istek<SorguYaniti>('', { headers: { 'x-sorgu-kodu': kod } })
export const notGonder = (kod: string, metin: string) => istek<SorguYaniti>('?islem=not', { method: 'POST', headers: { 'x-sorgu-kodu': kod, 'content-type': 'application/json' }, body: JSON.stringify({ metin }) })
export const dosyaGonder = (kod: string, ad: string, blob: Blob) => istek<SorguYaniti>(`?islem=dosya&ad=${encodeURIComponent(ad)}`, { method: 'POST', headers: { 'x-sorgu-kodu': kod, 'content-type': blob.type || 'application/octet-stream' }, body: blob })

/* bilirkişi */
const yetkili = <T,>(token: string, query: string, govde?: unknown): Promise<Yanit<T>> => (token.startsWith('local.')
  ? Promise.resolve({ ok: false, cevrimdisi: true, message: 'Sunucu bağlantısı gerekir.' })
  : istek<T>(query, { method: govde ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, ...(govde ? { 'content-type': 'application/json' } : {}) }, body: govde ? JSON.stringify(govde) : undefined }))
export const tarafKodlari = (token: string, caseId: string) => yetkili<TarafSorguDurumu>(token, `?islem=kodlar&caseId=${encodeURIComponent(caseId)}`)
export const bekleyenGonderiler = (token: string) => yetkili<Record<string, number>>(token, '?islem=bekleyen')
export const kodVer = (token: string, caseId: string, taraf: string) => yetkili<TarafSorguDurumu & { kod: string }>(token, '?islem=kod-ver', { caseId, taraf })
export const kodIptal = (token: string, caseId: string, taraf: string) => yetkili<TarafSorguDurumu>(token, '?islem=kod-iptal', { caseId, taraf })
export const gonderiKarari = (token: string, caseId: string, id: string, karar: 'alindi' | 'alinmadi') => yetkili<TarafSorguDurumu>(token, '?islem=karar', { caseId, id, karar })

/** Bilirkişinin son oranları, adsız etiketlerle; oranlar tamamlanmamışsa null */
export function sonOranlar(c: CaseData, settings: Settings, tarih = new Date().toISOString()): SorguOranlari | null {
  const r = sorumlulukHesapla(c, settings)
  if (!r.sonOranTamam) return null
  const dahil = r.taraflar.filter((t) => t.dahil), tur = (t: (typeof dahil)[number]) => (t.cins === 'kurulus' ? 'kuruluş' : t.cins === 'kurum' ? 'kurum' : 'taraf')
  const say: Record<string, number> = {}
  return sorguOranlariOku({
    tarih,
    taraflar: dahil.map((t) => {
      const kisi = /^(surucu|yaya)-(\d+)$/.exec(t.key), ortak = { key: t.key, oran: t.sonOran ?? 0 }
      if (kisi) return { ...ortak, ad: t.ad, etiket: `${Number(kisi[2]) + 1}. ${kisi[1] === 'yaya' ? 'yaya' : 'sürücü'}` }
      const ad = tur(t), cok = dahil.filter((x) => !/^(surucu|yaya)-/.test(x.key) && tur(x) === ad).length > 1
      return { ...ortak, etiket: cok ? `${(say[ad] = (say[ad] ?? 0) + 1)}. ${ad}` : ad }
    }),
  })
}
/** Yayımlanan ile bugünkü oranlar aynı mı */
export const ayniOranlar = (a: SorguOranlari | null, b: SorguOranlari | null) => JSON.stringify(a?.taraflar.map((t) => [t.key, t.etiket, t.oran, t.ad]) ?? null) === JSON.stringify(b?.taraflar.map((t) => [t.key, t.etiket, t.oran, t.ad]) ?? null)
