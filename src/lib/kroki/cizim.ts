/**
 * Krokinin tek çizicisi: ekran, PDF, Word ve UYAP aynı SVG'yi kullanır. Birim metredir. Girdi krokiOku'dan geçmiş öğelerdir;
 * metinler kaçışlanır (çıktı sayfaya HTML olarak konur).
 */
import { ORAN, TANIM, type Kroki, type Oge } from './model'
import { cizgiParcalari, dunyaya, komsular, koseler, yumusat, type AgYolu, type N } from './yolAgi'
import type { AileId } from '@/modules/arac-hasar/veri'

const n = (v: number) => String(Math.round(v * 1000) / 1000)
const esc = (s: string) => s.replace(/[&<>"']/g, (m) => `&#${m.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
const ASFALT = '#8A9099', KALDIRIM = '#D3D0C8', ZEMIN = '#F1F4EA', KOYU = '#1F2937', CAM = '#CFE5F5', YESIL = '#A9C79A'
const KALDIRIM_EN = 2, REFUJ_EN = 2
const dik = (x: number, y: number, w: number, h: number, r: number, fill: string, ek = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${fill}"${ek}/>`
const cizgi = (d: string, renk: string, en: number, ek = '') => `<path d="${d}" fill="none" stroke="${renk}" stroke-width="${n(en)}"${ek}/>`
const metin = (s: string, x: number, y: number, boy: number, renk = KOYU, ek = '') => `<text x="${n(x)}" y="${n(y)}" font-size="${n(boy)}" fill="${renk}" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-weight="700"${ek}>${esc(s)}</text>`

/* ---- yol ---- */
export const yolEni = (o: Oge) => (o.serit ?? 2) * (o.seritEn ?? 3.5) + (o.refuj && (o.serit ?? 2) > 1 ? REFUJ_EN : 0)
/** Yolun boyuna çizgileri; `yol(kayma)` eksene paralel eğriyi verir. Çizgiler yolun ortasına göre yerleşir */
function seritler(o: Oge, yol: (kayma: number) => string): string {
  const s = o.serit ?? 2, w = o.seritEn ?? 3.5, W = yolEni(o), refuj = !!o.refuj && s > 1, orta = Math.ceil(s / 2)
  let out = cizgi(yol(-W / 2 + 0.25), '#fff', 0.14) + cizgi(yol(W / 2 - 0.25), '#fff', 0.14)
  for (let i = 1; i < s; i++) {
    const x = -W / 2 + i * w + (refuj && i >= orta ? REFUJ_EN : 0)
    if (i !== orta) out += cizgi(yol(x), '#fff', 0.14, ' stroke-dasharray="3 3"')
    else if (refuj) out += cizgi(yol(x - REFUJ_EN / 2), '#fff', REFUJ_EN) + cizgi(yol(x - REFUJ_EN / 2), YESIL, REFUJ_EN - 0.4)
    else if (o.cizgi === 'cift') out += cizgi(yol(x - 0.18), '#fff', 0.14) + cizgi(yol(x + 0.18), '#fff', 0.14)
    else if (o.cizgi !== 'yok') out += cizgi(yol(x), '#fff', 0.16, o.cizgi === 'duz' ? '' : ' stroke-dasharray="3 3"')
  }
  return out
}
const zebra = (en: number, boy: number) => { const a = Math.max(1, Math.round((en - 0.5) / 1)); const g = (en - 0.4) / a; return Array.from({ length: a }, (_, i) => dik(-en / 2 + 0.2 + i * g + g * 0.2, -boy / 2, g * 0.6, boy, 0, '#fff')).join('') }
const don = (aci: number, ic: string) => `<g transform="rotate(${n(aci)})">${ic}</g>`

/** Kavşak kolu (yukarı bakan): `bas` merkezden başlangıç. Durma çizgisi kavşağa gelen şeritlerdedir (sağdan akan trafik) */
function kol(o: Oge, bas: number, duraksiz = false): string {
  const W = yolEni(o), g = o.gecit ? 4.2 : 0, ilk = bas + g + (duraksiz ? 0.4 : 1.2), s = o.serit ?? 2
  const gelen = s > 1 ? Math.ceil(s / 2) * (o.seritEn ?? 3.5) : W
  return (o.boy > ilk ? seritler(o, (x) => `M${n(x)} ${n(-ilk)}V${n(-o.boy)}`) : '')
    + (o.gecit ? `<g transform="translate(0 ${n(-(bas + 2.2))})">${zebra(W, 3)}</g>` : '')
    + (duraksiz ? '' : dik(-W / 2 + 0.3, -(ilk), gelen - 0.6, 0.45, 0, '#fff'))
}
function kavsak(o: Oge, kollar: number[]): string {
  const W = yolEni(o), h = W / 2, R = 4, kk = o.kaldirim ? KALDIRIM_EN : 0
  const govde = (en: number) => kollar.map((a) => don(a, dik(-en / 2, -o.boy, en, o.boy, 0, 'currentColor'))).join('')
  // Köşe yuvarlatması: komşu iki kol arasındaki sağ üst çeyrek
  const kose = (b: number, r: number) => kollar.filter((a) => kollar.includes((a + 90) % 360)).map((a) => don(a, `<path d="M${n(b - 0.1)} ${n(0.1 - b)}V${n(-(b + r))}H${n(b)}A${n(r)} ${n(r)} 0 0 0 ${n(b + r)} ${n(-b)}V${n(0.1 - b)}Z" fill="currentColor"/>`)).join('')
  const merkez = (e: number) => dik(-e / 2, -e / 2, e, e, 0, 'currentColor')
  const ucu = kollar.length === 3
  return (kk ? `<g color="${KALDIRIM}">${govde(W + 2 * kk)}${kose(h + kk, R - kk)}${ucu ? merkez(W + 2 * kk) : ''}</g>` : '')
    + `<g color="${ASFALT}">${govde(W)}${kose(h, R)}${ucu ? merkez(W) : ''}</g>`
    + kollar.map((a) => don(a, kol(o, h + R))).join('')
    // T kavşakta karşı kenar çizgisi kesilmez
    + (ucu ? cizgi(`M${n(-(h + R + 1.2))} ${n(-h + 0.25)}H${n(h + R + 1.2)}`, '#fff', 0.14) : '')
}
function donel(o: Oge): string {
  const W = yolEni(o), ada = Math.min((o.en ?? 16) / 2, o.boy - 6), halka = Math.max(5, (o.seritEn ?? 3.5) * Math.max(1, Math.ceil((o.serit ?? 2) / 2)) + 1.5), R = ada + halka, kk = o.kaldirim ? KALDIRIM_EN : 0, kollar = [0, 90, 180, 270]
  const kat = (ek: number) => `<circle r="${n(R + ek)}" fill="currentColor"/>${kollar.map((a) => don(a, dik(-W / 2 - ek, -o.boy, W + 2 * ek, o.boy, 0, 'currentColor'))).join('')}`
  return (kk ? `<g color="${KALDIRIM}">${kat(kk)}</g>` : '') + `<g color="${ASFALT}">${kat(0)}</g>` + kollar.map((a) => don(a, kol(o, R + 0.3, true) + cizgi(`M${n(-W / 2 + 0.3)} ${n(-(R + 0.2))}H0`, '#fff', 0.4, ' stroke-dasharray="0.8 0.6"'))).join('')
    + `<circle r="${n(ada)}" fill="${YESIL}" stroke="#fff" stroke-width="0.5"/>`
    + kollar.map((a) => don(a + 45, cizgi(`M${n(-1.6)} ${n(-(ada + halka / 2))}H1.2M1.6 ${n(-(ada + halka / 2))}`, '#fff', 0.2) + `<path d="M-1.6 ${n(-(ada + halka / 2))}l1.1 -0.7v1.4z" fill="#fff"/>`)).join('')
}
function viraj(o: Oge): string {
  const W = yolEni(o), kk = o.kaldirim ? KALDIRIM_EN : 0, y = ((o.donus ?? 90) * Math.PI) / 360
  const yay = (kayma: number) => { const r = Math.max(0.5, o.boy - kayma); return `M${n(o.boy - r * Math.cos(y))} ${n(r * Math.sin(y))}A${n(r)} ${n(r)} 0 0 1 ${n(o.boy - r * Math.cos(y))} ${n(-r * Math.sin(y))}` }
  return (kk ? cizgi(yay(0), KALDIRIM, W + 2 * kk) : '') + cizgi(yay(0), ASFALT, W) + seritler(o, yay)
}

/* ---- noktalı yol: kavşaklar öteki noktalı yollara bakılarak kurulur (yolAgi) ---- */
const hatYolu = (p: N[]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('')
const agYolu = (o: Oge): AgYolu => ({ id: o.id, eksen: yumusat(o.noktalar!).map((p) => dunyaya(o, p)), yari: yolEni(o) / 2, kaldirim: !!o.kaldirim })
export const yolAgi = (ogeler: Oge[]): AgYolu[] => ogeler.filter((o) => o.tur === 'hat').map(agYolu)
const hatCiz = (o: Oge, ag: AgYolu[]) => { const komsu = komsular(o.id, ag); return cizgi(hatYolu(yumusat(o.noktalar!)), ASFALT, yolEni(o), ' stroke-linejoin="round"') + seritler(o, (k) => cizgiParcalari(o, k, komsu).map(hatYolu).join('')) }
/** Bütün yolların altına bir kez çizilen kaldırım ve kavşak köşeleri */
export function yolAltligi(ag: AgYolu[]): string {
  const kk = ag.filter((y) => y.kaldirim), dolgu = (l: string[], r: string) => (l.length ? `<path d="${l.join('')}" fill="${r}"/>` : '')
  return kk.map((y) => cizgi(hatYolu(y.eksen), KALDIRIM, 2 * (y.yari + KALDIRIM_EN), ' stroke-linejoin="round"')).join('') + dolgu(koseler(kk, KALDIRIM_EN), KALDIRIM) + dolgu(koseler(ag), ASFALT)
}

/* ---- araçlar: ön taraf yukarı, L boy, W en ---- */
const kenar = ` stroke="${KOYU}" stroke-width="0.07"`
const teker = (x: number, y: number, w: number, h: number) => dik(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.25, KOYU)
const farlar = (L: number, W: number) => dik(-W * 0.44, -L / 2 + 0.04, W * 0.2, L * 0.025 + 0.06, 0.05, '#FDE68A') + dik(W * 0.24, -L / 2 + 0.04, W * 0.2, L * 0.025 + 0.06, 0.05, '#FDE68A') + dik(-W * 0.44, L / 2 - 0.14, W * 0.18, 0.1, 0.03, '#EF4444') + dik(W * 0.26, L / 2 - 0.14, W * 0.18, 0.1, 0.03, '#EF4444')
const aynalar = (W: number, y: number) => dik(-W / 2 - 0.2, y, 0.24, 0.16, 0.06, KOYU) + dik(W / 2 - 0.04, y, 0.24, 0.16, 0.06, KOYU)
const cam = (W: number, y: number, h: number, ust: number, alt: number) => `<path d="M${n(-W * ust)} ${n(y)}Q0 ${n(y - h * 0.25)} ${n(W * ust)} ${n(y)}L${n(W * alt)} ${n(y + h)}Q0 ${n(y + h * 0.8)} ${n(-W * alt)} ${n(y + h)}Z" fill="${CAM}"${kenar}/>`
const gidon = (W: number, y: number) => cizgi(`M${n(-W / 2)} ${n(y + 0.08)}Q0 ${n(y - 0.12)} ${n(W / 2)} ${n(y + 0.08)}`, KOYU, 0.1, ' stroke-linecap="round"')
const ARAC: Record<AileId, (L: number, W: number, r: string) => string> = {
  otomobil: (L, W, r) => aynalar(W, -L * 0.17) + dik(-W / 2, -L / 2, W, L, W * 0.28, r, kenar) + cam(W, -L * 0.2, L * 0.13, 0.42, 0.34) + cam(W, L * 0.24, L * 0.09, 0.33, 0.4) + dik(-W * 0.36, -L * 0.05, W * 0.72, L * 0.27, 0.15, 'none', kenar) + farlar(L, W),
  minibus: (L, W, r) => aynalar(W, -L * 0.3) + dik(-W / 2, -L / 2, W, L, W * 0.18, r, kenar) + cam(W, -L * 0.36, L * 0.1, 0.42, 0.38) + dik(-W * 0.4, -L * 0.22, W * 0.8, L * 0.66, 0.15, 'none', kenar) + farlar(L, W),
  kamyonet: (L, W, r) => aynalar(W, -L * 0.17) + dik(-W / 2, -L / 2, W, L, W * 0.2, r, kenar) + cam(W, -L * 0.22, L * 0.11, 0.42, 0.36) + dik(-W * 0.36, -L * 0.1, W * 0.72, L * 0.16, 0.1, 'none', kenar) + dik(-W * 0.4, L * 0.1, W * 0.8, L * 0.36, 0.06, '#E5E7EB', kenar) + farlar(L, W),
  otobus: (L, W, r) => aynalar(W, -L * 0.47) + dik(-W / 2, -L / 2, W, L, 0.35, r, kenar) + dik(-W * 0.44, -L / 2 + 0.25, W * 0.88, 0.7, 0.15, CAM, kenar) + dik(-W * 0.25, -L * 0.3, W * 0.5, 0.9, 0.1, 'none', kenar) + dik(-W * 0.3, -L * 0.06, W * 0.6, L * 0.16, 0.1, 'none', kenar) + dik(-W * 0.25, L * 0.28, W * 0.5, 0.9, 0.1, 'none', kenar) + farlar(L, W),
  kamyon: (L, W, r) => aynalar(W, -L * 0.42) + dik(-W * 0.47, -L / 2, W * 0.94, L * 0.24, 0.3, r, kenar) + dik(-W * 0.42, -L / 2 + 0.3, W * 0.84, 0.55, 0.12, CAM, kenar) + dik(-W * 0.3, -L * 0.3, W * 0.6, L * 0.1, 0.05, KOYU) + dik(-W / 2, -L * 0.24, W, L * 0.74, 0.08, '#E5E7EB', ` stroke="${r}" stroke-width="0.22"`) + farlar(L, W),
  cekici: (L, W, r) => teker(-W * 0.4, L * 0.3, 0.6, 1.1) + teker(W * 0.4, L * 0.3, 0.6, 1.1) + dik(-W * 0.2, -L * 0.1, W * 0.4, L * 0.6, 0.05, '#6B7280', kenar) + `<circle cx="0" cy="${n(L * 0.28)}" r="0.5" fill="#9CA3AF"${kenar}/>` + aynalar(W, -L * 0.36) + dik(-W / 2, -L / 2, W, L * 0.45, 0.3, r, kenar) + dik(-W * 0.44, -L / 2 + 0.3, W * 0.88, 0.55, 0.12, CAM, kenar) + farlar(L * 1, W).replace(/<rect[^>]*#EF4444"\/>/g, ''),
  romork: (L, W, r) => dik(-W / 2, -L / 2, W, L, 0.08, '#E5E7EB', ` stroke="${r}" stroke-width="0.24"`) + Array.from({ length: 5 }, (_, i) => cizgi(`M${n(-W / 2 + 0.15)} ${n(-L / 2 + ((i + 1) * L) / 6)}H${n(W / 2 - 0.15)}`, '#9CA3AF', 0.07)).join('') + dik(-W * 0.44, L / 2 - 0.16, W * 0.18, 0.1, 0.03, '#EF4444') + dik(W * 0.26, L / 2 - 0.16, W * 0.18, 0.1, 0.03, '#EF4444'),
  motosiklet: (L, W, r) => teker(0, -L * 0.36, 0.2, L * 0.28) + teker(0, L * 0.36, 0.24, L * 0.28) + gidon(W, -L * 0.2) + `<ellipse cx="0" cy="${n(-L * 0.04)}" rx="${n(W * 0.24)}" ry="${n(L * 0.2)}" fill="${r}"${kenar}/>` + dik(-W * 0.17, L * 0.1, W * 0.34, L * 0.24, 0.1, KOYU),
  bisiklet: (L, W, r) => teker(0, -L * 0.32, 0.1, L * 0.36) + teker(0, L * 0.32, 0.1, L * 0.36) + cizgi(`M0 ${n(-L * 0.3)}V${n(L * 0.3)}`, r, 0.16) + gidon(W, -L * 0.2) + `<ellipse cx="0" cy="${n(L * 0.14)}" rx="0.12" ry="0.17" fill="${KOYU}"/>`,
  'e-scooter': (L, W, r) => teker(0, -L * 0.4, 0.1, L * 0.2) + teker(0, L * 0.42, 0.1, L * 0.16) + dik(-0.11, -L * 0.3, 0.22, L * 0.68, 0.08, r, kenar) + gidon(W, -L * 0.28),
  traktor: (L, W, r) => teker(-W * 0.36, -L * 0.3, W * 0.16, L * 0.2) + teker(W * 0.36, -L * 0.3, W * 0.16, L * 0.2) + teker(-W * 0.38, L * 0.24, W * 0.24, L * 0.42) + teker(W * 0.38, L * 0.24, W * 0.24, L * 0.42) + dik(-W * 0.19, -L / 2, W * 0.38, L * 0.55, 0.12, r, kenar) + dik(-W * 0.27, 0, W * 0.54, L * 0.42, 0.12, r, kenar) + dik(-W * 0.2, L * 0.04, W * 0.4, L * 0.3, 0.08, CAM, kenar),
  'is-makinesi': (L, W, r) => teker(-W * 0.4, -L * 0.1, W * 0.2, L * 0.2) + teker(W * 0.4, -L * 0.1, W * 0.2, L * 0.2) + teker(-W * 0.4, L * 0.28, W * 0.2, L * 0.2) + teker(W * 0.4, L * 0.28, W * 0.2, L * 0.2) + dik(-W * 0.24, -L * 0.4, W * 0.1, L * 0.3, 0, '#6B7280', kenar) + dik(W * 0.14, -L * 0.4, W * 0.1, L * 0.3, 0, '#6B7280', kenar) + dik(-W / 2, -L / 2, W, L * 0.13, 0.08, '#9CA3AF', kenar) + dik(-W * 0.3, -L * 0.18, W * 0.6, L * 0.68, 0.15, r, kenar) + dik(-W * 0.22, -L * 0.06, W * 0.44, L * 0.2, 0.08, CAM, kenar),
}

/* ---- ötekiler ---- */
const egriYol = (o: Oge, kayma = 0) => { const h = o.boy / 2; return o.egri ? `M${n(kayma)} ${n(h)}Q${n(o.egri * 2 + kayma)} 0 ${n(kayma)} ${n(-h)}` : `M${n(kayma)} ${n(h)}V${n(-h)}` }
function okCiz(o: Oge): string {
  const r = o.renk ?? '#DC2626', b = Math.min(2, o.boy * 0.4), h = o.boy / 2, a = o.egri ? (Math.atan2(-o.egri * 2, h) * 180) / Math.PI : 0
  // Gövde ucun içinde biter; uç, eğrinin son yönüne bakar
  return cizgi(egriYol(o), '#fff', 0.8) + cizgi(egriYol(o), r, 0.42) + `<g transform="translate(0 ${n(-h)}) rotate(${n(a)})"><path d="M0 ${n(-b * 0.35)}L${n(b * 0.5)} ${n(b * 0.65)}H${n(-b * 0.5)}Z" fill="${r}" stroke="#fff" stroke-width="0.16"/></g>`
}
const yildiz = (R: number) => Array.from({ length: 20 }, (_, i) => { const a = (i * Math.PI) / 10, r = i % 2 ? R * 0.52 : R * (i % 4 ? 0.82 : 1); return `${i ? 'L' : 'M'}${n(Math.sin(a) * r)} ${n(-Math.cos(a) * r)}` }).join('') + 'Z'
function levha(o: Oge): string {
  const R = o.boy / 2, ucgen = (r: number) => `M0 ${n(-r)}L${n(r * 0.95)} ${n(r * 0.7)}H${n(-r * 0.95)}Z`
  const sekizgen = (r: number) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return `${i ? 'L' : 'M'}${n(Math.cos(a) * r)} ${n(Math.sin(a) * r)}` }).join('') + 'Z'
  switch (o.levha) {
    case 'yolver': return `<g transform="rotate(180)"><path d="${ucgen(R)}" fill="#fff" stroke="#DC2626" stroke-width="${n(R * 0.24)}" stroke-linejoin="round"/></g>`
    case 'girilmez': return `<circle r="${n(R)}" fill="#DC2626" stroke="#fff" stroke-width="${n(R * 0.08)}"/>${dik(-R * 0.65, -R * 0.17, R * 1.3, R * 0.34, 0, '#fff')}`
    case 'hiz': return `<circle r="${n(R * 0.87)}" fill="#fff" stroke="#DC2626" stroke-width="${n(R * 0.24)}"/>${metin((o.yazi ?? '').slice(0, 3), 0, 0, R * ((o.yazi ?? '').length > 2 ? 0.75 : 0.95), '#111827')}`
    case 'yaya': return dik(-R, -R, 2 * R, 2 * R, R * 0.15, '#1D4ED8') + `<path d="${ucgen(R * 0.85)}" fill="#fff"/><circle cy="${n(-R * 0.28)}" r="${n(R * 0.11)}" fill="#111827"/>` + cizgi(`M0 ${n(-R * 0.15)}V${n(R * 0.15)}L${n(-R * 0.18)} ${n(R * 0.48)}M0 ${n(R * 0.15)}L${n(R * 0.18)} ${n(R * 0.48)}M${n(-R * 0.18)} ${n(R * 0.08)}L0 ${n(-R * 0.1)}L${n(R * 0.18)} ${n(R * 0.06)}`, '#111827', R * 0.1)
    case 'tehlike': return `<path d="${ucgen(R)}" fill="#fff" stroke="#DC2626" stroke-width="${n(R * 0.2)}" stroke-linejoin="round"/>${metin('!', 0, R * 0.2, R * 1.05, '#111827')}`
    default: return `<path d="${sekizgen(R)}" fill="#DC2626" stroke="#fff" stroke-width="${n(R * 0.09)}"/>${metin('DUR', 0, 0, R * 0.68, '#fff')}`
  }
}
/** Yazılan sayı metre sayılır ("12" → "12 m"); boşken çizilen uzunluk yazılır */
export const olcuYazisi = (o: Oge) => { const s = o.yazi?.trim(); return s ? (/^\d+([.,]\d+)?$/.test(s) ? `${s} m` : s) : `${o.boy.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} m` }

/** Öğenin kendi eksenindeki çizimi (açı ve konum uygulanmamış) */
function govde(o: Oge, ag: AgYolu[]): string {
  const h = o.boy / 2, r = o.renk ?? '#475569'
  switch (o.tur) {
    case 'yol': { const W = yolEni(o), kk = o.kaldirim ? KALDIRIM_EN : 0; return (kk ? dik(-W / 2 - kk, -h, W + 2 * kk, o.boy, 0, KALDIRIM) : '') + dik(-W / 2, -h, W, o.boy, 0, ASFALT) + seritler(o, (x) => `M${n(x)} ${n(h)}V${n(-h)}`) }
    case 'hat': return hatCiz(o, ag)
    case 'viraj': return viraj(o)
    case 'kavsak-t': return kavsak(o, [90, 180, 270])
    case 'kavsak-4': return kavsak(o, [0, 90, 180, 270])
    case 'donel': return donel(o)
    case 'gecit': return zebra(o.en ?? 7, o.boy)
    case 'arac': return ARAC[o.aile ?? 'otomobil'](o.boy, o.en ?? 1.8, r)
    case 'yaya': return cizgi(`M${n(-h * 0.75)} ${n(h * 0.1)}Q0 ${n(-h * 0.35)} ${n(h * 0.75)} ${n(h * 0.1)}`, '#7C2D12', o.boy * 0.3, ' stroke-linecap="round"') + `<circle r="${n(h * 0.42)}" fill="#FCD9B6"${kenar}/><path d="M0 ${n(-h)}l${n(h * 0.22)} ${n(h * 0.3)}h${n(-h * 0.44)}z" fill="#7C2D12"/>`
    case 'carpisma': return `<path d="${yildiz(h)}" fill="#FACC15" stroke="#DC2626" stroke-width="${n(o.boy * 0.07)}" stroke-linejoin="round"/>`
    case 'ok': return okCiz(o)
    case 'iz': return [-1, 1].map((y) => cizgi(egriYol(o, (y * (o.en ?? 1.5)) / 2), '#111827', 0.24, ' stroke-dasharray="1.1 0.25" opacity="0.85"')).join('')
    case 'isik': return dik(-o.boy * 0.19, -h, o.boy * 0.38, o.boy, o.boy * 0.08, KOYU) + ['#EF4444', '#FACC15', '#22C55E'].map((x, i) => `<circle cy="${n((i - 1) * o.boy * 0.3)}" r="${n(o.boy * 0.12)}" fill="${x}"/>`).join('')
    case 'levha': return levha(o)
    case 'agac': return `<circle r="${n(h)}" fill="#6FA35B"/><circle cx="${n(-h * 0.25)}" cy="${n(-h * 0.25)}" r="${n(h * 0.55)}" fill="#86B873"/><circle r="${n(h * 0.13)}" fill="#7C4A21"/>`
    case 'direk': return `<circle r="${n(h)}" fill="#9CA3AF" stroke="${KOYU}" stroke-width="${n(o.boy * 0.12)}"/><circle r="${n(h * 0.25)}" fill="${KOYU}"/>`
    case 'bariyer': return cizgi(`M0 ${n(h)}V${n(-h)}`, '#4B5563', 0.4) + Array.from({ length: Math.min(200, Math.floor(o.boy / 2) + 1) }, (_, i, l = Math.min(200, Math.floor(o.boy / 2) + 1)) => dik(-0.4, -h + (l > 1 ? (i * (o.boy - 0.4)) / (l - 1) : 0), 0.8, 0.4, 0, KOYU)).join('')
    case 'bina': { const w = o.en ?? 12; return dik(-w / 2, -h, w, o.boy, 0, '#E7D8C3', ' stroke="#8B6F4E" stroke-width="0.25"') + cizgi(`M${n(-w / 2)} ${n(-h)}L${n(w / 2)} ${n(h)}M${n(w / 2)} ${n(-h)}L${n(-w / 2)} ${n(h)}`, '#D3BFA2', 0.15) }
    case 'olcu': return cizgi(`M0 ${n(h)}V${n(-h)}M-0.8 ${n(h)}H0.8M-0.8 ${n(-h)}H0.8`, KOYU, 0.16) + `<path d="M0 ${n(-h)}l0.35 0.9h-0.7zM0 ${n(h)}l0.35 -0.9h-0.7z" fill="${KOYU}"/>`
    case 'yazi': return metin(o.yazi ?? '', 0, 0, o.boy, o.renk ?? KOYU, ` stroke="#fff" stroke-width="${n(o.boy * 0.12)}" paint-order="stroke"`)
    case 'kuzey': return `<circle r="${n(h)}" fill="#fff" stroke="${KOYU}" stroke-width="${n(o.boy * 0.03)}"/><path d="M0 ${n(-h * 0.45)}L${n(h * 0.32)} ${n(h * 0.75)}L0 ${n(h * 0.5)}Z" fill="${KOYU}"/><path d="M0 ${n(-h * 0.45)}L${n(-h * 0.32)} ${n(h * 0.75)}L0 ${n(h * 0.5)}Z" fill="#fff" stroke="${KOYU}" stroke-width="${n(o.boy * 0.025)}"/>${metin('K', 0, -h * 0.7, h * 0.46)}`
  }
}
/** Öğeyle birlikte dönmeyen yazılar: araç / yaya numarası, bina adı, ölçü değeri */
function etiket(o: Oge, kat: number): string {
  const s = o.tur === 'olcu' ? olcuYazisi(o) : (o.yazi ?? '').trim()
  if (!s || !['arac', 'yaya', 'bina', 'olcu', 'carpisma'].includes(o.tur)) return ''
  if (o.tur === 'bina') return metin(s, 0, 0, Math.min(2 * kat, o.boy * 0.3, ((o.en ?? 12) * 1.5) / s.length))
  const b = (o.tur === 'olcu' ? 1.5 : 1.15) * kat, w = Math.max(b * 1.45, s.length * b * 0.6 + b * 0.5)
  let x = 0
  let y = o.tur === 'yaya' ? -(o.boy / 2 + b) : o.tur === 'carpisma' ? o.boy / 2 + b : 0
  // Ölçünün yazısı çizgiye sığmıyorsa yanına (üstüne ya da sağına) yazılır; çizgi ve uçları görünür kalır
  if (o.tur === 'olcu') {
    const a = (o.aci * Math.PI) / 180, nx = Math.cos(a), ny = Math.sin(a)
    if (w * Math.abs(ny) + b * 1.44 * Math.abs(nx) > o.boy * 0.7) {
      const yonu = Math.abs(ny) > 0.3 ? -Math.sign(ny) : Math.sign(nx), d = (Math.abs(nx) * w) / 2 + Math.abs(ny) * b * 0.72 + 0.9
      x = nx * d * yonu; y = ny * d * yonu
    }
  }
  return dik(x - w / 2, y - b * 0.72, w, b * 1.44, b * 0.7, '#fff', o.tur === 'olcu' ? '' : ` stroke="${KOYU}" stroke-width="${n(b * 0.08)}"`) + metin(s, x, y, b)
}
/** Öğenin yerleştirilmiş çizimi; `alan` yalnız etiketlerin okunur kalması, `ag` noktalı yolların kavşakları içindir */
export const ogeSvg = (o: Oge, alan = 60, ag: AgYolu[] = []): string => `<g${o.soluk ? ' opacity="0.45"' : ''}><g transform="translate(${n(o.x)} ${n(o.y)})"><g transform="rotate(${n(o.aci)})">${govde(o, ag)}</g>${etiket(o, Math.max(1, alan / 60))}</g></g>`

/** Öğenin kendi eksenindeki sınır kutusu (seçim çerçevesi ve tıklama alanı) */
export function sinir(o: Oge): { x: number; y: number; w: number; h: number } {
  const kutu = (w: number, h: number) => ({ x: -w / 2, y: -h / 2, w, h })
  switch (o.tur) {
    case 'yol': return kutu(yolEni(o), o.boy)
    case 'hat': { const W = yolEni(o) / 2, X = o.noktalar!.map((p) => p[0]), Y = o.noktalar!.map((p) => p[1]), x = Math.min(...X) - W, y = Math.min(...Y) - W; return { x, y, w: Math.max(...X) + W - x, h: Math.max(...Y) + W - y } }
    case 'viraj': { const W = yolEni(o) / 2, y = ((o.donus ?? 90) * Math.PI) / 360, dis = (o.boy + W) * Math.sin(Math.min(y, Math.PI / 2)), sag = o.boy - Math.max(0, o.boy - W) * Math.cos(y); return { x: -W, y: -dis, w: sag + W, h: 2 * dis } }
    case 'kavsak-t': { const u = yolEni(o) / 2; return { x: -o.boy, y: -u, w: 2 * o.boy, h: u + o.boy } }
    case 'kavsak-4': case 'donel': return kutu(o.boy * 2, o.boy * 2)
    case 'arac': case 'bina': case 'gecit': return kutu(o.en ?? 2, o.boy)
    case 'ok': case 'iz': { const e = o.egri ?? 0, w = (o.tur === 'iz' ? (o.en ?? 1.5) : 0.4) + 0.6; return { x: -w / 2 + Math.min(0, e), y: -o.boy / 2, w: w + Math.abs(e), h: o.boy } }
    case 'bariyer': case 'olcu': return kutu(1.6, o.boy)
    case 'isik': return kutu(o.boy * 0.38, o.boy)
    case 'yazi': return kutu(Math.max(1, (o.yazi ?? '').length) * o.boy * 0.62, o.boy * 1.2)
    default: return kutu(o.boy, o.boy)
  }
}
/** Yollar altta; aynı katmanda ekleme sırası */
export const cizimSirasi = (ogeler: Oge[]) => ogeler.map((o, i) => ({ o, i })).sort((a, b) => TANIM[a.o.tur].katman - TANIM[b.o.tur].katman || a.i - b.i).map((x) => x.o)
export const gorusKutusu = (alan: number) => `${n(-alan / 2)} ${n((-alan * ORAN) / 2)} ${n(alan)} ${n(alan * ORAN)}`
export const zemin = (alan: number) => dik(-alan / 2, (-alan * ORAN) / 2, alan, alan * ORAN, 0, ZEMIN)
/** Bütün kroki (bağımsız SVG belgesi) */
export function krokiSvg(k: Pick<Kroki, 'alan' | 'ogeler'>, genislik = 1000): string {
  const ag = yolAgi(k.ogeler)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${gorusKutusu(k.alan)}" width="${genislik}" height="${Math.round(genislik * ORAN)}">${zemin(k.alan)}${yolAltligi(ag)}${cizimSirasi(k.ogeler).map((o) => ogeSvg(o, k.alan, ag)).join('')}</svg>`
}
