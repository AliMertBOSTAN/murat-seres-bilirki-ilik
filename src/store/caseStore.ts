import { mahkemeTuru, taraflariTasi } from '@/lib/mahkeme'
import { create } from 'zustand'
import { GFH } from '@/modules/gorus-fren-hiz/compute'
import { varlikSilindi } from '@/engine/etkili'
import { nedenAnahtarlariniKaydir } from '@/engine/aranma'
import type { KazaProfili, ProfilPlani } from '@/engine/kazaProfili'
import { immer } from 'zustand/middleware/immer'
import type { CaseData, EntityKind } from '@/model/case'
import { newCase, newId, normalizeCase } from '@/model/case'
import type { FactorEntry } from '@/engine/types'
import { getPath, setPath } from '@/engine/path'
import { CONTENT_VERSION, SAMPLE_CASE } from '@/content'
import { saveCase } from './db'
import { esitlemeSahibi, kaydedildi } from '@/lib/caseSync'
import { useSettingsStore } from './settingsStore'

interface CaseStore {
  caseData: CaseData
  saving: boolean
  setField: (path: string, value: unknown) => void
  setFields: (patch: Record<string, unknown>) => void
  toggleEtkili: (path: string) => void
  toggleAranmadi: (path: string) => void
  aranmadiNedenYaz: (path: string, kayit: { neden?: string; rapor?: boolean }) => void
  /** Kaza Profili sihirbazı: varlık sayıları, Aranmadı işaretleri ve boş alanların doldurulması tek adımda */
  kazaProfiliUygula: (profil: KazaProfili, plan: ProfilPlani) => void
  updateEntry: (factorId: string, entityIndex: number | null, patch: Partial<FactorEntry>) => void
  addEntity: (kind: EntityKind) => void
  removeEntity: (kind: EntityKind, index: number) => void
  setModuleData: (moduleId: string, data: unknown) => void
  loadCase: (c: CaseData) => void
  loadSample: () => void
  newCase: () => void
  /** Kaza Profili sihirbazı açık mı (yeni dosyada kendiliğinden açılır; kalıcı değil) */
  profilSihirbazi: boolean
  profilSihirbaziAc: (acik: boolean) => void
  setTitle: (t: string) => void
}

export function findEntry(entries: FactorEntry[], factorId: string, entityIndex: number | null | undefined): FactorEntry | undefined {
  return entries.find((e) => e.factorId === factorId && (e.entityIndex ?? 0) === (entityIndex ?? 0))
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
/** 400 ms sonra dosyanın güncel hâlini kaydeder. Argüman yok sayılır: immer taslağı (draft) set() bitince geçersiz
 *  olduğundan zamanlayıcıda o nesneye değil deponun o anki hâline bakılır (aksi hâlde kayıt sessizce başarısız olur). */
function schedulePersist(_c?: CaseData) {
  clearTimeout(saveTimer)
  // Yerel kayıttan sonra (oturum sunucuya bağlıysa) sunucu eşitleme kuyruğuna (src/lib/caseSync.ts)
  saveTimer = setTimeout(() => { const c = useCaseStore.getState().caseData; void saveCase(c, esitlemeSahibi()).then(() => kaydedildi(c)).catch(() => {}) }, 400)
}

function sampleCase(): CaseData {
  const s = normalizeCase(JSON.parse(JSON.stringify(SAMPLE_CASE)) as Partial<CaseData>)
  s.id = 'ornek-excel'
  s.title = 'Örnek dosya (EĞİTİM 001 v2)'
  s.contentVersion = CONTENT_VERSION
  s.settingsVersionHash = useSettingsStore.getState().settings.lastHash
  s.updatedAt = new Date().toISOString()
  // v2: dosya türü Grş 1!B1 (=1 Ceza), mahkeme no Giriş!M11 (=1) ayrı alanlar
  s.dosya.dosyaTuru = (s.dosya.dosyaTuru as typeof s.dosya.dosyaTuru) ?? 'ceza'
  s.dosya.mahkemeNo = typeof s.dosya.mahkemeNo === 'number' ? s.dosya.mahkemeNo : 1
  s.dosya.dosyaNo = s.dosya.dosyaNo || '2025/216 ESAS'
  // Güneş Etkenliği örneği: Excel'de seyir yönü / hız yok — örnek değerler (konum aşağıda Ayaş için atanır)
  s.araclar.forEach((a, i) => { if (a.seyirYonu === undefined) a.seyirYonu = [270, 90, 180][i % 3]; if (a.hiz === undefined) a.hiz = [60, 45, 30][i % 3] })
  // Görüş – Fren izi – Hız: Excel'in kendi örnek satırları ('Sürücü Analizi' 5–6) ilk sürücülere
  GFH.ornekSatirlar.forEach((r, i) => {
    while (s.suruculer.length <= i) s.suruculer.push({})
    // μ alınmaz: sistem araç cinsi × yol yüzeyinden belirler
    const g = Object.fromEntries(Object.entries(r.girdi).filter(([k, v]) => k !== 'mu' && v !== null && v !== undefined))
    ;(s.suruculer[i] as Record<string, unknown>).gfh = { ...((s.suruculer[i] as Record<string, unknown>).gfh as object ?? {}), ...g }
  })
  s.kazaYeri.tarih = String(s.kazaYeri.tarih ?? '').slice(0, 10)
  s.kazaYeri.saat = String(s.kazaYeri.saat ?? '').slice(0, 5)
  for (const k of Object.keys((s.istatistik.saatler ?? {}) as Record<string, string>)) { const v = (s.istatistik.saatler as Record<string, string>)[k]; if (/T\d\d:/.test(String(v))) (s.istatistik.saatler as Record<string, string>)[k] = String(v).slice(11, 16) }
  // Ankara / Ayaş ilçe merkezi (Excel'de koordinat yok; güneş modülü için)
  s.kazaYeri.konum = s.dosya.il === 'Ankara' ? { lat: 40.0147, lon: 32.3329 } : { lat: 40.0806, lon: 29.5097 }
  s.araclar = (s.araclar ?? []).map((a, i) => ({ ...a, seyirYonu: i === 0 ? 270 : 90 }))
  s.ekler = []
  return s
}

export const useCaseStore = create<CaseStore>()(
  immer((set) => ({
    caseData: newCase(CONTENT_VERSION, useSettingsStore.getState().settings.lastHash),
    saving: false,
    setField: (path, value) => set((st) => {
      const oncekiPersonel = String(st.caseData.dosya.personel ?? '')
      const oncekiTur = st.caseData.dosya.dosyaTuru ?? 'ceza'
      setPath(st.caseData as unknown as Record<string, unknown>, path, value)
      // İl değişince ilçe/mahalle sıfırlanır (bağımlı liste)
      if (path === 'dosya.il') { st.caseData.dosya.ilce = ''; st.caseData.dosya.mahalle = '' }
      if (path === 'dosya.ilce') st.caseData.dosya.mahalle = ''
      // Mahkeme seçilince dosya türü (taraf başlıkları, Açıklamalar) ona göre gelir; elle de değiştirilebilir
      if (path === 'dosya.mahkemeAdi') { const tur = mahkemeTuru(value as string); if (tur) st.caseData.dosya.dosyaTuru = tur
        // Mahkeme seçilince rapor o mahkemenin şablonuyla düzenlenir; bilirkişi "bağımsız" seçtiyse dokunulmaz
        if (value) { const r = (st.caseData.rapor ??= { bolumler: {}, haricKartlar: [] }); r.sablon ??= 'mahkeme' } }
      const yeniTur = st.caseData.dosya.dosyaTuru ?? 'ceza'
      if (yeniTur !== oncekiTur) taraflariTasi(st.caseData as CaseData, oncekiTur, yeniTur)
      // Excel v2: Grş 1!D19 (Bilirkişi Ad Soyadı) = Giriş!M7 (personel) — bilirkişi adı boşsa ya da önceki personel adına eşitse birlikte değişir
      if (path === 'dosya.personel') { const prev = (st.caseData.bilirkisi.ad ?? '') as string; if (!prev || prev === oncekiPersonel) st.caseData.bilirkisi.ad = String(value ?? '') }
      st.caseData.updatedAt = new Date().toISOString()
      schedulePersist(st.caseData as CaseData)
    }),
    toggleEtkili: (path) => set((st) => {
      const a = st.caseData.etkili ?? []
      st.caseData.etkili = a.includes(path) ? a.filter((p) => p !== path) : [...a, path]
      schedulePersist(st.caseData as CaseData)
    }),
    toggleAranmadi: (path) => set((st) => {
      const a = st.caseData.aranmadi ?? []
      st.caseData.aranmadi = a.includes(path) ? a.filter((p) => p !== path) : [...a, path]
      st.caseData.updatedAt = new Date().toISOString()
      schedulePersist(st.caseData as CaseData)
    }),
    aranmadiNedenYaz: (path, kayit) => set((st) => {
      st.caseData.aranmadiNeden = { ...(st.caseData.aranmadiNeden ?? {}), [path]: { ...(st.caseData.aranmadiNeden?.[path] ?? {}), ...kayit } }
      st.caseData.updatedAt = new Date().toISOString()
      schedulePersist(st.caseData as CaseData)
    }),
    kazaProfiliUygula: (profil, plan) => set((st) => {
      const c = st.caseData
      // 1) Fazla (sondaki boş) kayıtlar silinir — işaret yolları yeniden numaralanır; 2) eksikler eklenir
      for (const v of plan.varliklar) {
        for (let n = 0; n < v.silinecek; n++) {
          const i = c[v.kind].length - 1
          c[v.kind].splice(i, 1)
          if (c.etkili?.length) c.etkili = varlikSilindi(c.etkili, v.kind, i)
          if (c.aranmadi?.length) c.aranmadi = varlikSilindi(c.aranmadi, v.kind, i)
          if (c.aranmadiNeden) c.aranmadiNeden = nedenAnahtarlariniKaydir(c.aranmadiNeden, v.kind, i)
        }
        for (let n = 0; n < v.eklenecek; n++) c[v.kind].push({})
      }
      const ar = new Set(c.aranmadi ?? [])
      for (const k of plan.kapatilacak) ar.add(k.yol)
      for (const y of plan.acilacak) ar.delete(y)
      c.aranmadi = [...ar]
      for (const d of plan.doldurulacak) setPath(c as unknown as Record<string, unknown>, d.yol, d.deger)
      // Modüller: yalnız bu dosyanın rapor bölümü (modül kapatılmaz); Sorumluluk Puanlaması ayrıca "rapora ekle" bayrağı
      for (const m of plan.moduller) {
        if (!c.rapor) c.rapor = { bolumler: {}, haricKartlar: [] }
        c.rapor.bolumler[`modul-${m.id}`] = m.dahil
        if (m.id === 'sorumluluk') c.modules.sorumluluk = { ...((c.modules.sorumluluk as Record<string, unknown> | undefined) ?? {}), raporaEkle: m.dahil }
      }
      c.kazaProfili = { ...profil, uygulandi: new Date().toISOString() }
      c.updatedAt = new Date().toISOString()
      schedulePersist(c as CaseData)
    }),
    setFields: (patch) => set((st) => {
      for (const [p, v] of Object.entries(patch)) setPath(st.caseData as unknown as Record<string, unknown>, p, v)
      st.caseData.updatedAt = new Date().toISOString()
      schedulePersist(st.caseData as CaseData)
    }),
    updateEntry: (factorId, entityIndex, patch) => set((st) => {
      let e = findEntry(st.caseData.factorEntries, factorId, entityIndex)
      if (!e) { e = { factorId, entityIndex: entityIndex ?? null, incelemeDurumu: '', muteala: '', tespit: { yontemler: [], puanlar: [] } }; st.caseData.factorEntries.push(e) }
      const once = { d: e.st02?.derece, s: e.st02?.sinif, i: e.st02?.incelemeDurumu, t: e.st02?.somutTespitler?.join('|'), v: e.incelemeDurumu, g: e.selectedValue }
      Object.assign(e, patch)
      // Mütalaa: bilirkişi (ya da modül önerisi) metin yazdıysa onundur. Kutu boşken seçim yapılırsa hazır metin gelir.
      if (patch.muteala && patch.mutalaaTaslak === undefined) e.mutalaaTaslak = null
      else if (!e.muteala && e.mutalaaTaslak === undefined) {
        const simdi = { d: e.st02?.derece, s: e.st02?.sinif, i: e.st02?.incelemeDurumu, t: e.st02?.somutTespitler?.join('|'), v: e.incelemeDurumu, g: e.selectedValue }
        if ((Object.keys(simdi) as (keyof typeof simdi)[]).some((x) => (simdi[x] || '') !== (once[x] || ''))) e.mutalaaTaslak = 'kisa'
      }
      st.caseData.updatedAt = new Date().toISOString()
      schedulePersist(st.caseData as CaseData)
    }),
    addEntity: (kind) => set((st) => {
      const limit = useSettingsStore.getState().settings.entityLimit
      if (st.caseData[kind].length >= limit) return
      st.caseData[kind].push({})
      schedulePersist(st.caseData as CaseData)
    }),
    removeEntity: (kind, index) => set((st) => {
      st.caseData[kind].splice(index, 1)
      if (st.caseData.etkili?.length) st.caseData.etkili = varlikSilindi(st.caseData.etkili, kind, index)
      if (st.caseData.aranmadi?.length) st.caseData.aranmadi = varlikSilindi(st.caseData.aranmadi, kind, index)
      if (st.caseData.aranmadiNeden) st.caseData.aranmadiNeden = nedenAnahtarlariniKaydir(st.caseData.aranmadiNeden, kind, index)
      const fk: Record<EntityKind, string> = { araclar: 'arac', suruculer: 'surucu', yayalar: 'yaya', yolcular: 'yolcu' }
      st.caseData.factorEntries = st.caseData.factorEntries.filter((e) => !(e.factorId.startsWith(fk[kind] + '.') && (e.entityIndex ?? 0) === index))
      schedulePersist(st.caseData as CaseData)
    }),
    profilSihirbazi: false,
    profilSihirbaziAc: (acik) => set((st) => { st.profilSihirbazi = acik }),
    setModuleData: (moduleId, data) => set((st) => { st.caseData.modules[moduleId] = data; schedulePersist(st.caseData as CaseData) }),
    loadCase: (c) => set((st) => { st.caseData = normalizeCase(c); localStorage.setItem('seres-last-case', c.id); schedulePersist() }),
    loadSample: () => set((st) => { st.caseData = sampleCase(); localStorage.setItem('seres-last-case', st.caseData.id); schedulePersist() }),
    newCase: () => set((st) => { st.caseData = newCase(CONTENT_VERSION, useSettingsStore.getState().settings.lastHash); st.caseData.id = newId(); localStorage.setItem('seres-last-case', st.caseData.id); schedulePersist() }),
    setTitle: (t) => set((st) => { st.caseData.title = t; schedulePersist(st.caseData as CaseData) }),
  })),
)

export const useCase = () => useCaseStore((s) => s.caseData)
export const readCaseValue = (c: CaseData, path: string) => getPath(c, path)
