/** Sistem istatistiği istemcisi (/api/istatistik; sunucu: netlify/functions/_istatistikCore.ts). Yalnız anonim toplamlar gelir. */
import { useAuthStore } from '@/store/authStore'
import type { IstatistikYaniti, Konum } from './sistemIstatistigi'

export interface YoneticiSatiri { id: string; tur: 'rapor' | 'tutanak'; yer: string; ozet: string; guncelleme: string; haric: boolean }
type Sonuc<T> = { ok: true; veri: T } | { ok: false; mesaj: string }
const CEVRIMDISI = 'Sistem istatistiği için sunucu bağlantısı gerekir (çevrimdışı oturumda kullanılamaz).'

async function istek<T>(query: string, body?: unknown): Promise<Sonuc<T>> {
  const u = useAuthStore.getState().user
  if (!u || u.token.startsWith('local.')) return { ok: false, mesaj: CEVRIMDISI }
  try {
    const r = await fetch(`/api/istatistik${query}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${u.token}` }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' })
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, mesaj: CEVRIMDISI }
    const j = (await r.json()) as T & { error?: string }
    return r.ok ? { ok: true, veri: j } : { ok: false, mesaj: j.error ?? `HTTP ${r.status}` }
  } catch { return { ok: false, mesaj: 'Sunucuya ulaşılamadı.' } }
}

export function istatistikGetir(konum: Konum, acikDosya: string) {
  const q = new URLSearchParams({ haric: acikDosya })
  for (const [k, v] of Object.entries(konum)) if (v) q.set(k, v)
  return istek<IstatistikYaniti>(`?${q}`)
}
export const istatistikKayitlari = () => istek<{ kayitlar: YoneticiSatiri[] }>('?islem=kayitlar')
export const kaydiHaricTut = (id: string, haric: boolean) => istek<{ ok: true }>('?islem=haric', { id, haric })
