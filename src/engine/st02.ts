/**
 * ST-02 kart motoru (EĞİTİM 001 v2 — '3.' sayfası / Tanım 40 satırlık bloklar).
 *
 * Excel karşılıkları (t = kart başlık satırı):
 *   B{t+15}  seçilen durum sınıfı            → entry.st02.sinif (Grş 1 değeri varsayılan)
 *   F{t+13}  VLOOKUP(sınıf, Tanım!…)          → sınıf açıklaması
 *   V{t+5}   nedensellik derecesi (liste)     → entry.st02.derece
 *   V{t+2}   IF zinciri (derece → durum)      → profil "st02"
 *   V{t}     ek dosya bayrağı                 → durum ETKEN/İNCELENMELİ ise başlık
 *   F{t+16} / F{t+18} / F{t+20}               → somut tespit / inceleme durumu / tedbir (liste seçimleri)
 */
import { delilMetni } from '@/lib/delilMetni'
import type { FactorDef, FactorEntry, FactorResult, ProvenanceStep, St02Content, St02Entry, TamamlayiciEslesme } from './types'
import { DEFAULT_ENGINE_SETTINGS } from './types'
import type { EvalContext } from './factor'
import { eqTR, excelText } from './excel-compat'
import { getPath, withEntity } from './path'
import { decideStatus } from './status'
import { ARANMADI_DERECESI, gecerliProfil } from './durumKurali'

const norm = (v: unknown) => String(v ?? '').trim()

/** Sınıf eşlemesi: kod ya da ad (Excel'de B{t+15} bazen kod, bazen ad içerir; eşleşme büyük/küçük harf duyarsız, kırpılmış). */
/** Çoklu seçim değeri: "A; B; C" (Veri Girişi çoklu seçimli alanları "; " ile birleştirir). Tek değer tek parçadır. */
export const COKLU_AYRAC = '; '
export const coklaParcala = (v: unknown): string[] => norm(v).split(/\s*;\s*/).map((x) => x.trim()).filter(Boolean)

export function findSinif(st: St02Content, key: unknown) {
  const k = norm(key)
  if (!k) return undefined
  return st.siniflar.find((s) => eqTR(s.kod, k) || eqTR(s.ad, k)) ?? st.siniflar.find((s) => eqTR(s.ad.replace(/^\s*\d+[\.)]?\s*/, ''), k.replace(/^\s*\d+[\.)]?\s*/, '')))
}

/**
 * Sınıf açıklaması = Excel F{t+13} VLOOKUP sonucu. Yazar bloktan bloğa farklı tabloya bakar:
 * 2.1 → 1. TANIM alt tablosu (C94:E99, 3. sütun = nedensellik metni), 2.2 → 2. bölüm maddeleri (D/E), 2.3 → [kod, ad] tablosu (ad döner),
 * 3.1+ → [ad, açıklama] / [kod, ad, açıklama]. Zincir: sınıf açıklaması → seçenek (ad) → madde (ad) → ad.
 */
export function sinifAciklamasi(st: St02Content, sinif: { kod: string; ad: string; aciklama: string } | undefined, key: string): string {
  if (sinif?.aciklama) return sinif.aciklama
  const k = norm(key)
  const sec = st.secenekler.find((x) => eqTR(x.ad, k) || (sinif && eqTR(x.ad, sinif.ad)))
  if (sec) return sec.nedensellik || sec.aciklama
  const mad = st.nedensellikAdedi.maddeler.find((x) => x.ad && (eqTR(x.ad, k) || (sinif && eqTR(x.ad, sinif.ad))))
  if (mad?.metin) return mad.metin
  return sinif && eqTR(sinif.kod, k) ? sinif.ad : ''
}

/** Seçili somut tespitler: yeni liste alanı; yoksa eski tek değer. */
export function somutListesi(e: St02Entry | undefined): string[] {
  if (!e) return []
  if (Array.isArray(e.somutTespitler)) return e.somutTespitler.map((x) => norm(x)).filter(Boolean)
  const v = norm(e.somutTespit)
  return v ? [v] : []
}

/** Seçili tedbirler: yeni liste alanı; yoksa eski tek değer. */
export function tedbirListesi(e: St02Entry | undefined): string[] {
  if (!e) return []
  if (Array.isArray(e.tedbirler)) return e.tedbirler.map((x) => norm(x)).filter(Boolean)
  const v = norm(e.tedbir)
  return v ? [v] : []
}
/** Seçili delil kodları (liste kodu ya da elle yazılan). */
export const delilListesi = (e: St02Entry | undefined): string[] => (e?.delilKodlari ?? []).map((x) => norm(x)).filter(Boolean)

const findKodlu = (items: { kod: string; metin: string }[], key: unknown) => {
  const k = norm(key)
  if (!k) return undefined
  return items.find((x) => eqTR(x.metin, k) || eqTR(x.kod, k))
}

export function evaluateSt02(def: FactorDef, entry: FactorEntry | undefined, ctx: EvalContext): FactorResult {
  const settings = ctx.settings ?? DEFAULT_ENGINE_SETTINGS
  const st = def.st02!
  const prov: ProvenanceStep[] = []
  const sheet = def.sourceRef.sheet
  const t = def.sourceRef.titleRow ?? 0
  const cell = (c: string, off: number) => (sheet ? `${sheet}!${c}${t + off}` : undefined)
  const e = entry?.st02 ?? {}

  // Girdi (Grş 1) ve sınıf seçimi
  const vs = def.valueSource as { kind: string; path?: string; cell?: string }
  let input: unknown = ''
  if (vs.kind === 'input' && vs.path) {
    const path = withEntity(vs.path, entry?.entityIndex ?? 0)
    input = getPath(ctx.caseData, path)
    prov.push({ step: 'Girdi', detail: `${path} = ${excelText(input) || '(boş)'}`, source: vs.cell })
  }
  // Veri Girişi'nde çoklu seçim varsa (ör. 2.3 Hava durumu) o geçerlidir: kartın tek sınıf seçimi bunu temsil edemez
  const sinifKey = (coklaParcala(input).length > 1 ? norm(input) : '') || norm(e.sinif) || norm(entry?.selectedValue) || norm(input)
  // Çoklu seçimli Veri Girişi alanı (ör. 2.3 Hava durumu: "Yağmur; Kar yağışı; Sis / Pus"): her parça ayrı sınıf
  const parcalar = coklaParcala(sinifKey)
  const coklu = parcalar.length > 1
  const sinif = coklu ? undefined : findSinif(st, sinifKey)
  const cokluSiniflar = coklu ? parcalar.map((k) => ({ key: k, s: findSinif(st, k) })) : []
  if (coklu) for (const x of cokluSiniflar) prov.push({ step: 'Durum sınıflandırması', detail: x.s ? `"${x.key}" → ${x.s.kod || '—'} ${x.s.ad}` : `"${x.key}" sınıf listesinde yok (#N/A)`, source: cell('B', 15) })
  else prov.push({ step: 'Durum sınıflandırması', detail: sinifKey ? (sinif ? `"${sinifKey}" → ${sinif.kod || '—'} ${sinif.ad}` : `"${sinifKey}" sınıf listesinde yok (#N/A)`) : '(seçilmedi)', source: cell('B', 15) })

  // Nedensellik derecesi → durum
  const derece = norm(e.derece)
  const d = st.dereceler.find((x) => eqTR(x.ad, derece)) ?? (eqTR(derece, ARANMADI_DERECESI.ad) ? ARANMADI_DERECESI : undefined)
  prov.push({ step: 'Nedensellik derecesi', detail: derece || '(boş)', source: cell('V', 5) })
  const profile = gecerliProfil(def, ctx.profiles, settings)
  let durum = '', durumDefined = true
  if (profile) {
    const r = decideStatus(profile, derece)
    durum = r.durum; durumDefined = r.defined
    prov.push({ step: 'Kural', detail: `${profile.id} profili: "${r.matchedKey ?? derece}" ⇒ ${durum}${r.defined ? '' : ' (Excel: FALSE)'}`, source: cell('V', 2) ?? profile.firstSeen })
  }
  // Ek dosya bayrağı: durum ETKEN / İNCELENMELİ ise başlık
  const showWhen = def.ekDosya.showWhen ?? ['ETKEN', 'İNCELENMELİ']
  const ekDosya = showWhen.some((w) => eqTR(w, durum)) ? def.title : ''
  prov.push({ step: 'Ek dosya', detail: ekDosya ? `durum ${durum} → "${def.title}"` : 'gizli', source: cell('V', 0) })
  const somutlar = somutListesi(e).map((v) => { const hit = findKodlu(st.somutTespitler, v); return { kod: hit?.kod ?? '', metin: hit?.metin ?? v } })
  const inc = findKodlu(st.incelemeDurumlari, e.incelemeDurumu)
  const tedbirler = tedbirListesi(e).map((v) => { const hit = findKodlu(st.tedbirler, v); return { kod: hit?.kod ?? '', metin: hit?.metin ?? v } })
  const deliller = delilListesi(e).map((v) => { const hit = st.delilKodlama.find((d) => (d.kod && eqTR(d.kod, v)) || eqTR(d.alan, v)); return hit ? `${hit.kod || hit.alan}${hit.kod && hit.alan ? ` (${hit.alan}${hit.kaynak ? ` · ${hit.kaynak}` : ''})` : ''}` : delilMetni(v) })
  prov.push({ step: 'Kütüphane', detail: `İçerik v${ctx.contentVersion ?? '2.0.0'} › ${def.id} (${def.sourceRef.library.sheet ?? "Tanım"}!${def.sourceRef.library.cell ?? "?"})`, source: `${def.sourceRef.library.sheet}!${def.sourceRef.library.cell}` })

  // Birleşik bölüm: eski şablonun (v1 Yol ve Çevre) seçilen sınıfa ait metinleri
  const yalin = (t: unknown) => norm(t).replace(/^\s*\d+[.)]?\s*/, '')
  const tamamlayici: TamamlayiciEslesme[] = []
  for (const t of def.tamamlayicilar ?? []) {
    const hits = coklu
      ? cokluSiniflar.map((x) => t.secenekler.find((o) => eqTR(yalin(o.ad), yalin(x.s?.ad ?? x.key)) || eqTR(yalin(o.ad), yalin(x.key)))).filter((o): o is NonNullable<typeof o> => !!o)
      : [t.secenekler.find((o) => eqTR(yalin(o.ad), yalin(sinif?.ad ?? sinifKey)) || eqTR(yalin(o.ad), yalin(sinifKey)) || (input !== '' && eqTR(yalin(o.ad), yalin(input))))]
    for (const hit of hits.length ? hits : [undefined]) {
      const m: TamamlayiciEslesme = { baslik: t.baslik, kaynak: t.kaynak, ad: hit?.ad ?? '', ...t.genel, ...(hit ? { aciklama: hit.aciklama, nedensellik: hit.nedensellik, sorun: hit.sorun, sonuc: hit.sonuc } : {}) }
      if (m.aciklama || m.nedensellik || m.sorun || m.sonuc) { tamamlayici.push(m); prov.push({ step: 'Tamamlayıcı (eski şablon)', detail: `${t.baslik}${hit ? ` › "${hit.ad}"` : ' › etken düzeyi metin'}`, source: t.kaynak }) }
    }
  }

  const st02 = {
    derece, teknikTanim: d?.teknikTanim ?? '', uygulama: d?.uygulama ?? '',
    ...(coklu ? {
      sinifKod: cokluSiniflar.map((x) => x.s?.kod).filter(Boolean).join(', '), sinifAd: cokluSiniflar.map((x) => x.s?.ad ?? x.key).join('; '),
      sinifAciklama: [...new Set(cokluSiniflar.map((x) => sinifAciklamasi(st, x.s, x.key)).filter(Boolean))].join(' '),
    } : { sinifKod: sinif?.kod ?? '', sinifAd: sinif?.ad ?? (sinifKey || ''), sinifAciklama: sinifAciklamasi(st, sinif, sinifKey) }),
    somutTespit: somutlar.map((x) => x.metin).join('; '), somutKod: somutlar.map((x) => x.kod).filter(Boolean).join(', '), incelemeDurumu: inc?.metin ?? norm(e.incelemeDurumu), incelemeKod: inc?.kod ?? '',
    tedbir: tedbirler.map((x) => x.metin).join('; '), tedbirKod: tedbirler.map((x) => x.kod).filter(Boolean).join(', '),
    delilKodlari: deliller.join('; '),
    // Eski seçim: yalnız dondurulmuş suretin önizlemesinde gösterilir (RaporOnizlemePage)
    ...(e?.uzmanlik?.length ? { uzmanlik: e.uzmanlik.join(', ') } : {}),
    ...(tamamlayici.length ? { tamamlayici } : {}),
  }
  const extra: { label: string; text: string }[] = []
  if (somutlar.length) extra.push({ label: somutlar.length > 1 ? '6. Somut tespitler' : '6. Somut tespit', text: somutlar.map((x) => `${x.kod ? x.kod + ' — ' : ''}${x.metin}`).join('; ') })
  if (st02.incelemeDurumu) extra.push({ label: '7. İnceleme durumu', text: `${st02.incelemeKod ? st02.incelemeKod + ' — ' : ''}${st02.incelemeDurumu}` })
  if (tedbirler.length) extra.push({ label: '8. Tedbir alma durumu', text: tedbirler.map((x) => `${x.kod ? x.kod + ' — ' : ''}${x.metin}`).join('; ') })
  if (deliller.length) extra.push({ label: 'Delil kodları', text: st02.delilKodlari })
  return {
    factorId: def.id, entityIndex: entry?.entityIndex ?? null, value: sinifKey, valueText: coklu ? cokluSiniflar.map((x) => (x.s ? `${x.s.kod ? x.s.kod + ' ' : ''}${x.s.ad}`.trim() : x.key)).join('; ') : sinif ? `${sinif.kod ? sinif.kod + ' ' : ''}${sinif.ad}`.trim() : sinifKey,
    incelemeDurumu: derece, durumGirdisi: 'derece', durumSecimi: derece, durum, durumDefined, ekDosyaBayragi: ekDosya, degerDurumMetni: st.uygulamaBasligi,
    kazadaDurumu: st02.sinifAciklama, aciklama: st.tanim, nedensellik: st.nedensellikTanimi,
    sorunAciklama: [st02.teknikTanim, st02.uygulama].filter(Boolean).join(' · '), extra, provenance: prov, st02,
  }
}
