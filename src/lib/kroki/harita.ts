/**
 * "Yolu haritadan getir": OpenStreetMap yol hatları (lib/egimVeri) + Veri Girişi'ndeki yol bilgisi → krokinin düzenlenebilir öğeleri.
 * Saf hesap. Haritadan yolun şekli, adı ve tek yön bilgisi gelir; şerit sayısı, refüj, kaldırım, geçit ve ışık Veri Girişi'nden.
 * Kaza koordinatı krokinin ortasıdır (koordinat yolun dışına düşüyorsa en yakın yol ortalanır), kuzey yukarıdadır. Gelen her öğe `harita` işaretlidir; yeniden getirince yalnız onlar yenilenir.
 */
import type { CaseData } from '@/model/case'
import { yolAdaylari, yolAdi, type Nokta, type YolParcasi } from '@/engine/egim'
import { ogeId, ORAN, yeniOge, type Oge } from './model'
import { yolEni } from './cizim'
import { boyunca, izdusum, type N } from './yolAgi'

const uz = (a: Nokta, b: Nokta) => Math.hypot(b[0] - a[0], b[1] - a[1])
const yuvarla = (v: number) => Math.round(v * 100) / 100
const PAY = 8
/** Koordinat yola bu kadar yakınsa (m) çizim yola ortalanır; daha uzaktaysa hangi yolun kastedildiği bilinemez */
const ORTALAMA = 25

/** Hattın dikdörtgen içindeki parçaları */
export function kirp(hat: Nokta[], [x0, y0, x1, y1]: [number, number, number, number]): Nokta[][] {
  const out: Nokta[][] = []
  let par: Nokta[] = []
  const bitir = () => { if (par.length > 1) out.push(par); par = [] }
  for (let i = 0; i + 1 < hat.length; i++) {
    const [a, b] = [hat[i], hat[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1]
    let t0 = 0, t1 = 1, disarida = false
    for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
      if (p === 0) { if (q < 0) disarida = true; continue }
      const t = q / p
      if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t)
    }
    if (disarida || t0 >= t1) { bitir(); continue }
    if (t0 > 0) bitir()
    if (!par.length) par.push([a[0] + t0 * dx, a[1] + t0 * dy])
    par.push([a[0] + t1 * dx, a[1] + t1 * dy])
    if (t1 < 1) bitir()
  }
  bitir()
  return out
}
/** Gereksiz ara noktalar atılır (Douglas–Peucker): düzenlerken tutulacak nokta az olsun */
export function sadelestir(p: Nokta[], pay = 0.4): Nokta[] {
  if (p.length < 3) return p
  let en = 0, k = 0
  for (let i = 1; i + 1 < p.length; i++) { const d = izdusum([p[0], p[p.length - 1]], p[i]).d; if (d > en) { en = d; k = i } }
  // Kapalı halkada (dönel kavşak) ilk ve son nokta aynıdır: en uzak noktadan bölünür
  if (uz(p[0], p[p.length - 1]) < 0.5) { en = 0; p.forEach((q, i) => { const d = uz(p[0], q); if (d > en) { en = d; k = i } }) }
  return en <= pay ? [p[0], p[p.length - 1]] : [...sadelestir(p.slice(0, k + 1), pay).slice(0, -1), ...sadelestir(p.slice(k), pay)]
}
const ayniYol = (a: YolParcasi, b: YolParcasi) => a.ad === b.ad && a.sinif === b.sinif && !!a.tekYon === !!b.tekYon && a.yapi === b.yapi
/** Harita aynı yolu parça parça verir: uç uca gelenler birleşir, kavşakta doğrultusu en az değişen parça seçilir */
export function birlestir(yollar: YolParcasi[]): YolParcasi[] {
  const l = yollar.filter((y) => y.hat.length > 1).map((y) => ({ ...y }))
  for (;;) {
    let en: { i: number; j: number; ti: boolean; tj: boolean; f: number } | null = null
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      if (!ayniYol(l[i], l[j])) continue
      for (const ti of [false, true]) for (const tj of [false, true]) {
        // Tek yönlü yol tersine çevrilmez: birinin sonu ötekinin başına gelmeli
        if (l[i].tekYon && ti === tj) continue
        const A = ti ? [...l[i].hat].reverse() : l[i].hat, B = tj ? l[j].hat : [...l[j].hat].reverse()
        // A'nın sonu, B'nin başı
        const u = A[A.length - 1], v = B[0]
        if (uz(u, v) > 1 || uz(A[0], B[B.length - 1]) < 1) continue
        const a = A[A.length - 2], b = B[1], f = Math.abs(Math.atan2((u[0] - a[0]) * (b[1] - v[1]) - (u[1] - a[1]) * (b[0] - v[0]), (u[0] - a[0]) * (b[0] - v[0]) + (u[1] - a[1]) * (b[1] - v[1])))
        const kavsak = l.some((y, k) => k !== i && k !== j && izdusum(y.hat, u).d < 1)
        if (f < (kavsak ? 0.7 : 1.9) && (!en || f < en.f)) en = { i, j, ti, tj, f }
      }
    }
    if (!en) return l
    const A = en.ti ? [...l[en.i].hat].reverse() : l[en.i].hat, B = en.tj ? l[en.j].hat : [...l[en.j].hat].reverse()
    l[en.i].hat = [...A, ...B.slice(1)]; l.splice(en.j, 1)
  }
}

export interface YolBilgisi { serit?: number; bolunmus?: boolean; tekYon?: boolean; ciftYon?: boolean; kaldirim?: boolean; yayaGecidi?: boolean; gecitte?: boolean; isik?: boolean; hiz?: string }
const SERIT: [RegExp, number][] = [[/gidi[sş].*tek şerit/, 2], [/gidi[sş].*çok şerit/, 4], [/^tek şerit/, 1], [/^iki şerit/, 2], [/^üç şerit/, 3], [/^dört şerit/, 4], [/^beş/, 5]]
/** Veri Girişi'ndeki yol alanlarından krokide karşılığı olanlar; boş ya da belirsiz alan hiçbir şey söylemez */
export function yolBilgisi(c: Pick<CaseData, 'yolCevre' | 'kazaYeri'>): YolBilgisi {
  const y = (c.yolCevre ?? {}) as Record<string, unknown>, m = (k: string) => String(y[k] ?? '').toLocaleLowerCase('tr-TR').trim()
  const parca = (k: string) => m(k).split(/\s*;\s*/).filter(Boolean), b: YolBilgisi = {}
  for (const p of parca('seritSayisi')) {
    const s = SERIT.find(([r]) => r.test(p))?.[1] ?? (/^\d+(\s*şerit.*)?$/.test(p) ? parseInt(p, 10) : 0)
    if (s >= 1 && s <= 8) { b.serit = s; break }
  }
  const kesit = ['akisYonu', 'yolunYapiOzelligi', 'kesitselDuzen', 'platform', 'yolElemanlari'].flatMap(parca)
  if (kesit.some((p) => /^bölünmüş|orta refüj|bariyer.*ayrılmış|^karşı yönler fiziksel olarak ayrılmış|^fiziksel ayırıcıyla/.test(p))) b.bolunmus = true
  else if (kesit.some((p) => /^bölünmemiş|ayrılmamış/.test(p))) b.bolunmus = false
  if (parca('akisYonu').includes('tek yönlü')) b.tekYon = true
  if (parca('akisYonu').includes('çift yönlü')) b.ciftYon = true
  const eleman = [...parca('platform'), ...parca('yolElemanlari')]
  if (eleman.some((p) => p.includes('kaldırım'))) b.kaldirim = true
  if (parca('gecitOzellikleri').some((p) => /yaya geçidi|okul geçidi|yaya \+/.test(p))) b.yayaGecidi = true
  if (parca('yerinKonumu').some((p) => /^yaya geçidi|^okul geçidi/.test(p))) b.yayaGecidi = b.gecitte = true
  if ([...parca('isikliKontrolluAlan'), ...parca('kavsak')].some((p) => /^araç trafik ışığı|sinyalizasyon|^ışıklı kontrollü/.test(p))) b.isik = true
  const hiz = /^\d{2,3}/.exec(String((c.kazaYeri as Record<string, unknown> | undefined)?.azamiHiz ?? '').trim())?.[0]
  if (hiz && parca('hizRejimi').some((p) => p.startsWith('levhayla'))) b.hiz = hiz
  return b
}

export interface HaritaSonucu { ogeler: Oge[]; ozet: string; notlar: string[] }
const seritAdi = (o: Oge) => `${o.serit} şerit${o.refuj ? ', refüjlü' : ''}`

/** Hiç yol yoksa null */
export function haritaOgeleri(ham: YolParcasi[], c: Pick<CaseData, 'yolCevre' | 'kazaYeri'>, alan: number, kuzeyVar = false): HaritaSonucu | null {
  const gx = alan / 2, gy = (alan * ORAN) / 2, kutu: [number, number, number, number] = [-gx - PAY, -gy - PAY, gx + PAY, gy + PAY]
  const b = yolBilgisi(c), notlar: string[] = []
  // Uzaklık ve ad kararları kırpılmamış hatla verilir
  let birlesik = birlestir(ham), yakin = yolAdaylari(birlesik)[0]
  if (yakin && yakin.uzaklik <= ORTALAMA && yakin.uzaklik > ((b.serit ?? 2) * 3.5) / 2 + 1) {
    const [dx, dy] = izdusum(yakin.parca.hat, [0, 0]).nokta
    notlar.push(`Koordinat «${yakin.ad}» yolunun ortasına ${Math.round(yakin.uzaklik)} m uzakta; çizim yola ortalandı.`)
    birlesik = birlesik.map((y) => ({ ...y, hat: y.hat.map(([x, z]): Nokta => [x - dx, z - dy]) })); yakin = yolAdaylari(birlesik)[0]
  }
  const aday = yakin?.parca
  // Ekseni karenin az dışında kalan yolun yüzeyi görünür: 3 m payla alınır
  const yollar = birlesik.flatMap((y) => kirp(y.hat, kutu).map((hat) => ({ y, hat: sadelestir(hat).slice(0, 60).map(([a, b]): N => [a, -b]) })))
    .filter(({ hat }) => hat.length > 1 && hat.slice(1).reduce((t, p, i) => t + uz(hat[i], p), 0) > 3 && hat.some((_, i) => i + 1 < hat.length && kirp([hat[i], hat[i + 1]], [-gx - 3, -gy - 3, gx + 3, gy + 3]).length))
  if (!yollar.length) return null
  const anaMi = (y: YolParcasi) => y === aday || (!!aday?.ad && y.ad === aday.ad)
  const ana = yollar.some(({ y }) => anaMi(y))
  const ogeler: Oge[] = yollar.map(({ y, hat }): Oge => {
    const asil = anaMi(y), kucuk = /^(service|track)$/.test(y.sinif), tek = !!y.tekYon
    let serit = kucuk ? 1 : tek ? (y.sinif === 'minor' ? 1 : 2) : 2, refuj = false
    if (asil) {
      // Bölünmüş yolu harita iki ayrı tek yönlü hat olarak verir: toplam şerit ikisine bölünür, refüj aradaki boşluktur
      if (b.serit) serit = b.bolunmus && tek ? Math.max(1, Math.ceil(b.serit / 2)) : b.serit
      if (b.bolunmus && !tek) { refuj = true; serit = Math.max(2, serit) }
    }
    // Öğenin tutma noktası hattın ortaya en yakın yeridir
    const m = izdusum(hat, [0, 0]).nokta.map(yuvarla) as N
    return { ...yeniOge('hat', alan, []), id: ogeId(), x: m[0], y: m[1], aci: 0, noktalar: hat.map((p): N => [yuvarla(p[0] - m[0]), yuvarla(p[1] - m[1])]), serit, seritEn: kucuk || y.sinif === 'minor' ? 3 : 3.5, cizgi: 'kesik', refuj: refuj || undefined, kaldirim: (b.kaldirim && !kucuk) || undefined, ad: yolAdi(y), harita: true }
  })
  const eksen = (o: Oge): N[] => o.noktalar!.map((p) => [p[0] + o.x, p[1] + o.y])
  const icerde = ([x, y]: N, pay: number) => Math.abs(x) < gx - pay && Math.abs(y) < gy - pay
  /** Noktanın yolların (kaldırım dahil) kenarına uzaklığı; `haric` sayılmaz */
  const bosluk = (p: N, haric?: Oge) => Math.min(99, ...ogeler.filter((q) => q !== haric).map((q) => izdusum(eksen(q), p).d - yolEni(q) / 2 - (q.kaldirim ? 2 : 0)))
  const anaOge = ogeler.filter((_, i) => anaMi(yollar[i].y)).sort((p, q) => izdusum(eksen(p), [0, 0]).d - izdusum(eksen(q), [0, 0]).d)[0]

  /* Veri Girişi'nde olup yeri bilinmeyenler: ana yolun yanına / üstüne temsilî konur */
  const ekler: Oge[] = [], temsili: string[] = [], sigmayan: string[] = [], isaret = Math.min(3, alan / 14)
  // Önce kuzey oku en boş köşeye (eşitlikte sağ üst); öteki işaretler ve yazılar ondan kaçar
  if (!kuzeyVar) {
    const k = yuvarla(Math.max(2, alan / 13)), pay = (p: N) => Math.min(k * 0.6, bosluk(p))
    const [x, y] = ([[1, -1], [-1, -1], [1, 1], [-1, 1]] as N[]).map(([a, e]): N => [a * (gx - k * 0.75), e * (gy - k * 0.75)]).reduce((en, p) => (pay(p) > pay(en) + 0.01 ? p : en))
    ekler.push(yeniOge('kuzey', alan, [], { x: yuvarla(x), y: yuvarla(y), boy: k, harita: true }))
  }
  if (anaOge) {
    const h = eksen(anaOge), z = izdusum(h, [0, 0]), en = yolEni(anaOge), L = z.toplam
    type Yer = { nokta: N; yon: N }
    /** İstenen yere en yakın uygun nokta; `t`: eksenden yana kayma */
    const yer = (d: number, pay: number, t = 0): (Yer & { p: N }) | null => {
      let en: { u: number; y: Yer & { p: N } } | null = null
      for (let s = 0; s <= L; s += 0.5) {
        const y = boyunca(h, s), p: N = [y.nokta[0] - y.yon[1] * t, y.nokta[1] + y.yon[0] * t], u = Math.abs(s - z.s - d)
        if ((!en || u < en.u) && icerde(p, t ? pay : 0.5) && bosluk(p, anaOge) > pay && ekler.every((q) => Math.hypot(q.x - p[0], q.y - p[1]) > (q.boy + isaret) / 2 + 0.3)) en = { u, y: { ...y, p } }
      }
      return en?.y ?? null
    }
    const aci = (u: N) => yuvarla(((Math.atan2(u[0], -u[1]) * 180) / Math.PI + 360) % 360)
    const kenar = en / 2 + (anaOge.kaldirim ? 2 : 0) + isaret * 0.6
    if (b.yayaGecidi) { const p = yer(b.gecitte ? 0 : alan * 0.22, 2); if (!p) sigmayan.push('yaya geçidi'); else { ekler.push(yeniOge('gecit', alan, [], { x: yuvarla(p.nokta[0]), y: yuvarla(p.nokta[1]), aci: aci(p.yon), en: yuvarla(en), harita: true })); temsili.push('yaya geçidi') } }
    if (b.isik) { const p = yer(alan * 0.16, isaret * 0.6, kenar); if (!p) sigmayan.push('trafik ışığı'); else { ekler.push(yeniOge('isik', alan, [], { x: yuvarla(p.p[0]), y: yuvarla(p.p[1]), boy: yuvarla(isaret * 1.2), harita: true })); temsili.push('trafik ışığı') } }
    if (b.hiz) { const p = yer(-alan * 0.3, isaret * 0.5, kenar); if (!p) sigmayan.push('hız levhası'); else { ekler.push(yeniOge('levha', alan, [], { x: yuvarla(p.p[0]), y: yuvarla(p.p[1]), boy: yuvarla(isaret), levha: 'hiz', yazi: b.hiz, harita: true })); temsili.push('hız levhası') } }
  }

  /* Yol adları: yolun yanında, çizim alanının içinde, öteki yollardan en uzak yere */
  const boy = yuvarla(Math.min(4, Math.max(0.7, alan / 36))), yazilan = new Set<string>()
  ogeler.forEach((o, i) => {
    const ad = yollar[i].y.ad
    if (!ad || yazilan.has(ad)) return
    const h = eksen(o), L = izdusum(h, [0, 0]).toplam, w = ad.length * boy * 0.6
    let en: { puan: number; x: number; y: number; aci: number } | null = null
    for (let s = 0; s <= L; s += Math.max(0.5, alan / 40)) for (const t of [1, -1]) {
      const p = boyunca(h, s), k = yolEni(o) / 2 + (o.kaldirim ? 2 : 0) + boy * 0.9, m: N = [p.nokta[0] - p.yon[1] * k * t, p.nokta[1] + p.yon[0] * k * t]
      const uclar = [-0.5, -0.33, -0.17, 0, 0.17, 0.33, 0.5].map((f): N => [m[0] + p.yon[0] * w * f, m[1] + p.yon[1] * w * f])
      if (!uclar.every((u) => icerde(u, boy * 0.8))) continue
      const puan = Math.min(12, ...uclar.flatMap((u) => [bosluk(u, o) - boy * 0.6, izdusum(h, u).d - yolEni(o) / 2 - (o.kaldirim ? 2 : 0) - boy * 0.6, ...ekler.map((q) => Math.hypot(q.x - u[0], q.y - u[1]) - q.boy)])) - Math.hypot(...m) / 1000
      if (puan > 0 && (!en || puan > en.puan)) { const a = (Math.atan2(p.yon[1], p.yon[0]) * 180) / Math.PI; en = { puan, x: m[0], y: m[1], aci: a > 90 ? a - 180 : a <= -90 ? a + 180 : a } }
    }
    if (!en) return
    yazilan.add(ad); ekler.push(yeniOge('yazi', alan, [], { x: yuvarla(en.x), y: yuvarla(en.y), aci: yuvarla((en.aci + 360) % 360), boy, yazi: ad.slice(0, 80), harita: true }))
  })

  const adlar = new Map<string, string>()
  ogeler.forEach((o, i) => { const ad = o.ad!; if (!adlar.has(ad)) adlar.set(ad, `${ad} (${seritAdi(o)}${anaMi(yollar[i].y) && b.serit ? ', Veri Girişi' : ', varsayılan'})`) })
  if (!ana) notlar.push('Koordinata yakın bir yol bulunamadı; Veri Girişi\'ndeki yol bilgisi uygulanmadı.')
  else if (!b.serit) notlar.push('Veri Girişi\'nde şerit sayısı boş ya da belirsiz; şerit sayısını yola tıklayıp düzeltin.')
  if (temsili.length) notlar.push(`Veri Girişi'nden eklenen ${temsili.join(', ')} temsilî yerdedir; sürükleyip yerine koyun.`)
  if (sigmayan.length) notlar.push(`Bu genişlikte ${sigmayan.join(', ')} için uygun yer bulunamadı; gerekirse elle ekleyin.`)
  if (b.kaldirim && ogeler.length > 1) notlar.push('Kaldırım, Veri Girişi\'nde kayıtlı olduğu için bütün yollara kondu; olmayan yoldan kaldırın.')
  if (aday?.tekYon && b.ciftYon && !b.bolunmus) notlar.push('Haritada bu yol tek yönlü, Veri Girişi\'nde çift yönlü kayıtlı; kontrol edin.')
  if (yollar.some(({ y }) => y.yapi)) notlar.push('Haritada burada köprü ya da tünel var; üst üste geçen yollar krokide kavşak gibi görünebilir.')
  return { ogeler: [...ogeler, ...ekler], ozet: [...adlar.values()].join(' · '), notlar }
}
