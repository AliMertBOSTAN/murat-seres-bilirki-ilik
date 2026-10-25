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
import type { FactorDef, FactorEntry, FactorResult, ProvenanceStep, St02Content } from './types'
import { DEFAULT_ENGINE_SETTINGS } from './types'
import type { EvalContext } from './factor'
import { eqTR, excelText } from './excel-compat'
import { getPath, withEntity } from './path'
import { decideStatus } from './status'

const norm = (v: unknown) => String(v ?? '').trim()

/** Sınıf eşlemesi: kod ya da ad (Excel'de B{t+15} bazen kod, bazen ad içerir; eşleşme büyük/küçük harf duyarsız, kırpılmış). */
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
  const sinifKey = norm(e.sinif) || norm(entry?.selectedValue) || norm(input)
  const sinif = findSinif(st, sinifKey)
  prov.push({ step: 'Durum sınıflandırması', detail: sinifKey ? (sinif ? `"${sinifKey}" → ${sinif.kod || '—'} ${sinif.ad}` : `"${sinifKey}" sınıf listesinde yok (#N/A)`) : '(seçilmedi)', source: cell('B', 15) })

  // Nedensellik derecesi → durum
  const derece = norm(e.derece)
  const d = st.dereceler.find((x) => eqTR(x.ad, derece))
  prov.push({ step: 'Nedensellik derecesi', detail: derece || '(boş)', source: cell('V', 5) })
  const profileId = settings.statusProfileOverride && settings.statusProfileOverride !== 'birlesik' ? settings.statusProfileOverride : def.statusProfile
  const profile = ctx.profiles.get(profileId) ?? ctx.profiles.get(def.statusProfile)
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
  const somut = findKodlu(st.somutTespitler, e.somutTespit)
  const inc = findKodlu(st.incelemeDurumlari, e.incelemeDurumu)
  const ted = findKodlu(st.tedbirler, e.tedbir)
  prov.push({ step: 'Kütüphane', detail: `İçerik v${ctx.contentVersion ?? '2.0.0'} › ${def.id} (Tanım bloğu C${def.sourceRef.block ?? '?'})`, source: `${def.sourceRef.library.sheet}!${def.sourceRef.library.cell}` })

  const st02 = {
    derece, teknikTanim: d?.teknikTanim ?? '', uygulama: d?.uygulama ?? '',
    sinifKod: sinif?.kod ?? '', sinifAd: sinif?.ad ?? (sinifKey || ''), sinifAciklama: sinifAciklamasi(st, sinif, sinifKey),
    somutTespit: somut?.metin ?? norm(e.somutTespit), somutKod: somut?.kod ?? '', incelemeDurumu: inc?.metin ?? norm(e.incelemeDurumu), incelemeKod: inc?.kod ?? '',
    tedbir: ted?.metin ?? norm(e.tedbir), tedbirKod: ted?.kod ?? '',
  }
  const extra: { label: string; text: string }[] = []
  if (st02.somutTespit) extra.push({ label: '6. Somut tespit', text: `${st02.somutKod ? st02.somutKod + ' — ' : ''}${st02.somutTespit}` })
  if (st02.incelemeDurumu) extra.push({ label: '7. İnceleme durumu', text: `${st02.incelemeKod ? st02.incelemeKod + ' — ' : ''}${st02.incelemeDurumu}` })
  if (st02.tedbir) extra.push({ label: '8. Tedbir alma durumu', text: `${st02.tedbirKod ? st02.tedbirKod + ' — ' : ''}${st02.tedbir}` })
  return {
    factorId: def.id, entityIndex: entry?.entityIndex ?? null, value: sinifKey, valueText: sinif ? `${sinif.kod ? sinif.kod + ' ' : ''}${sinif.ad}`.trim() : sinifKey,
    incelemeDurumu: derece, durum, durumDefined, ekDosyaBayragi: ekDosya, degerDurumMetni: st.uygulamaBasligi,
    kazadaDurumu: st02.sinifAciklama, aciklama: st.tanim, nedensellik: st.nedensellikTanimi,
    sorunAciklama: [st02.teknikTanim, st02.uygulama].filter(Boolean).join(' · '), extra, provenance: prov, st02,
  }
}
