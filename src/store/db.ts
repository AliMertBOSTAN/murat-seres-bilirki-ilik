import Dexie, { type EntityTable } from 'dexie'
import type { CaseData } from '@/model/case'

/** `owner`: dosyayı bu tarayıcıda oluşturan / açan oturumdaki kullanıcı (sunucu eşitlemesi yalnız sahibininkini yükler). */
export interface CaseRow { id: string; title: string; updatedAt: string; data: CaseData; owner?: string }
/** Ek içeriği. `yedek`: sunucuya (/api/case-files) yükleyen kullanıcı; `yedekHata`: yüklenemez (ör. 'buyuk'). Dizinsiz alanlar, şema sürümü değişmez. */
export interface BlobRow { id: string; caseId: string; name: string; type: string; size: number; blob: Blob; yedek?: string; yedekHata?: string }

export const db = new Dexie('seres-bilirkisilik') as Dexie & { cases: EntityTable<CaseRow, 'id'>; blobs: EntityTable<BlobRow, 'id'> }
db.version(1).stores({ cases: 'id, updatedAt', blobs: 'id, caseId' })

/** Kaydeder. Var olan satırın sahibi korunur; sahipsiz (eski) satır ya da yeni dosya `owner`'a geçer. */
export async function saveCase(c: CaseData, owner?: string): Promise<void> {
  try {
    const prev = await db.cases.get(c.id)
    await db.cases.put({ id: c.id, title: c.title, updatedAt: c.updatedAt ?? new Date().toISOString(), data: c, owner: prev?.owner ?? owner })
  } catch { /* IndexedDB kullanılamıyor */ }
}
export async function listCases(): Promise<CaseRow[]> {
  try { return await db.cases.orderBy('updatedAt').reverse().toArray() } catch { return [] }
}
export async function loadCaseById(id: string): Promise<CaseData | undefined> {
  try { return (await db.cases.get(id))?.data } catch { return undefined }
}
export async function getCaseRow(id: string): Promise<CaseRow | undefined> {
  try { return await db.cases.get(id) } catch { return undefined }
}
export async function deleteCase(id: string): Promise<void> {
  try { await db.cases.delete(id); await db.blobs.where('caseId').equals(id).delete() } catch { /* yok say */ }
}
