/** Hakim / hakime ekranının istemcisi ve bilirkişiye sunuş durumu (sunucu ve kurallar: netlify/functions/_mahkemeCore.ts) */
import type { CaseData } from '@/model/case'
import type { KutukYaniti, RaporKaydi } from '@/lib/raporKayitlari'
import type { MahkemeDosyasi, SunusDurumu } from '../../netlify/functions/_mahkemeCore'

export type { MahkemeDosyasi, SunusDurumu }
export interface DosyaKimligi { sahip: string; caseId: string }
export const GEREKCE_SINIRI = 2000
export const MAHKEME_YOLU = '/mahkeme'
export const raporYolu = (d: DosyaKimligi) => `${MAHKEME_YOLU}/rapor/${encodeURIComponent(d.sahip)}/${encodeURIComponent(d.caseId)}`

const API = '/api/mahkeme'
const sorgu = (d: DosyaKimligi) => `sahip=${encodeURIComponent(d.sahip)}&caseId=${encodeURIComponent(d.caseId)}`

async function istek<T>(token: string, query = '', govde?: unknown, method = govde === undefined ? 'GET' : 'POST'): Promise<KutukYaniti<T>> {
  if (token.startsWith('local.')) return { ok: false, cevrimdisi: true, message: 'Mahkeme ekranı sunucu bağlantısı gerektirir.' }
  try {
    const r = await fetch(`${API}${query}`, { method, headers: { authorization: `Bearer ${token}`, ...(govde === undefined ? {} : { 'content-type': 'application/json' }) }, body: govde === undefined ? undefined : JSON.stringify(govde), cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı.' }
    const j = (await r.json()) as T & { error?: string }
    return r.ok ? { ok: true, veri: j } : { ok: false, yetki: r.status === 401, yok: r.status === 404, message: j.error ?? `HTTP ${r.status}` }
  } catch { return { ok: false, cevrimdisi: true, message: 'Sunucuya ulaşılamadı.' } }
}

export const mahkemeDosyalari = (token: string) => istek<{ mahkeme: string; dosyalar: MahkemeDosyasi[] }>(token)
export const mahkemeRaporu = (token: string, d: DosyaKimligi) => istek<{ dosya: MahkemeDosyasi; kayit: RaporKaydi; case: CaseData }>(token, `?${sorgu(d)}`)
export const mahkemeSureti = (token: string, d: DosyaKimligi) => istek<{ ok: true; kayit: RaporKaydi; suret: { sira: number; tarih: string } }>(token, `?islem=suret&${sorgu(d)}`, undefined, 'POST')
export const ekRaporIste = (token: string, d: DosyaKimligi, gerekce: string) => istek<{ ok: true; dosya: MahkemeDosyasi }>(token, '?islem=ek-rapor', { ...d, gerekce })
export const sunusDurumu = (token: string, caseId: string) => istek<SunusDurumu>(token, `?islem=durum&caseId=${encodeURIComponent(caseId)}`)

/** Sunulan rapordaki ek; bulunamazsa null. Bu bilgisayarda saklanmaz. */
export async function mahkemeEki(token: string, d: DosyaKimligi, ek: string): Promise<Blob | null> {
  try {
    const r = await fetch(`${API}?${sorgu(d)}&ek=${encodeURIComponent(ek)}`, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' })
    if (r.status !== 200 || (r.headers.get('content-type') ?? '').includes('text/html')) return null
    const b = await r.blob(), type = (r.headers.get('content-type') ?? '').split(';')[0]
    return b.type === type ? b : new Blob([b], { type })
  } catch { return null }
}
