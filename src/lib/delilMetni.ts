/** Delil değerinin metin biçimi: "KOD" ya da "KOD — açıklama" (içerik paketinden bağımsız; motor da kullanır). */
export const DELIL_AYRAC = ' — '

/** "FOT-01 — Jant görünümü" → { kod, ad }; açıklamasız kodda ad boş */
export function delilCoz(v: string): { kod: string; ad: string } {
  const i = v.indexOf(DELIL_AYRAC)
  return i < 0 ? { kod: v.trim(), ad: '' } : { kod: v.slice(0, i).trim(), ad: v.slice(i + DELIL_AYRAC.length).trim() }
}
/** Liste ayırıcıları (";" veri şablonu, "|" kart kaydı) açıklamada kalmasın */
export const delilYaz = (kod: string, ad: string): string => [kod, ad].map((x) => x.replace(/\s*[;|]\s*/g, ', ').replace(/\s+/g, ' ').trim()).filter(Boolean).join(DELIL_AYRAC)

/** Rapordaki yazım: "GRŞ-01 (Görüşü kesen …)" */
export const delilMetni = (v: string, ad?: string): string => { const d = delilCoz(v); const a = d.ad || ad; return a ? `${d.kod} (${a})` : d.kod }
