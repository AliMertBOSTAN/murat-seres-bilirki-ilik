/**
 * Araç şemalarının çizimleri. Her görünüş kendi kutusunda (vb), her şekil bir parçaya bağlıdır; parça kimliği boş olan şekil yalnız çizgidir.
 * Kurallar: sağ yan görünüşte ön taraf sağdadır; sol yan onun aynasıdır (sag-… → sol-…). Önden bakışta aracın sağı solda, arkadan ve üstten bakışta sağdadır.
 * Çizimi olmayan parçalar şemanın altında liste olarak seçilir.
 */
import { AILE, type AileId } from './veri.ts'

export type GorunusId = 'sag' | 'sol' | 'on' | 'arka' | 'ust'
export const GORUNUSLER: Record<GorunusId, string> = { sag: 'Sağ yan', sol: 'Sol yan', on: 'Ön', arka: 'Arka', ust: 'Üst' }
export interface Sekil { p: string; d: string; /** kutunun dikey eksenine göre aynalanır */ ayna?: true }
export interface Gorunus { id: GorunusId; ad: string; en: number; boy: number; sekiller: Sekil[] }

/* ---- çizim yardımcıları ---- */
const k = (x: number, y: number, w: number, h: number, r = 3) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
const d = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`
const n1 = (x: number) => Math.round(x * 10) / 10
/** İki nokta arasında kalın çubuk */
const c = (x1: number, y1: number, x2: number, y2: number, w: number) => { const u = Math.hypot(x2 - x1, y2 - y1), a = ((y2 - y1) / u) * w / 2, b = ((x2 - x1) / u) * w / 2; return `M${n1(x1 + a)} ${n1(y1 - b)}L${n1(x2 + a)} ${n1(y2 - b)}L${n1(x2 - a)} ${n1(y2 + b)}L${n1(x1 - a)} ${n1(y1 + b)}Z` }
/** Teker üstü çamurluk yayı; açı derece, 180 = sol, 270 = üst */
const y = (cx: number, cy: number, r1: number, r2: number, a1: number, a2: number) => { const n = (r: number, a: number) => `${n1(cx + r * Math.cos((a * Math.PI) / 180))} ${n1(cy + r * Math.sin((a * Math.PI) / 180))}`; return `M${n(r2, a1)}A${r2} ${r2} 0 0 1 ${n(r2, a2)}L${n(r1, a2)}A${r1} ${r1} 0 0 0 ${n(r1, a1)}Z` }

/** [parça, çizim, sol yandaki karşılığı (null: solda yok)] */
type S = [string, string, (string | null)?]
interface Cizim { yan?: [number, number, S[]]; /** yalnız sol yanda */ solEk?: S[]; on?: [number, number, S[]]; arka?: [number, number, S[]]; ust?: [number, number, S[]]; tekYan?: true }

const kabinYan = (x: number): S[] => [
  ['kabin', `M${x} 40Q${x} 32 ${x + 10} 32H${x + 68}Q${x + 78} 32 ${x + 82} 48L${x + 92} 94V140H${x}Z`],
  ['kabin-tavan-ruzgarlik', `M${x + 2} 31Q${x + 6} 9 ${x + 34} 9Q${x + 56} 11 ${x + 72} 31Z`],
  ['sag-kapi', `M${x + 22} 46H${x + 62}Q${x + 69} 46 ${x + 72} 56L${x + 80} 94V122H${x + 22}Z`],
  ['', `M${x + 28} 53H${x + 62}L${x + 71} 88H${x + 28}Z`], ['', k(x + 26, 100, 12, 4, 2)],
  ['sag-basamak-camurluk', `M${x + 10} 124H${x + 92}V151H${x + 77}A25 25 0 0 0 ${x + 27} 151H${x + 10}Z`],
  ['on-tampon', k(x + 82, 130, 20, 24, 5)], ['sag-far', k(x + 82, 111, 13, 16, 3)], ['sag-dis-ayna', k(x + 80, 50, 11, 28, 4)],
  ['sag-on-teker', d(x + 52, 152, 20)], ['', d(x + 52, 152, 9)],
]
const kabinOn: S[] = [
  ['sag-on-teker', k(46, 178, 26, 27, 4)], ['kabin', k(38, 30, 144, 132, 10)], ['kabin-tavan-ruzgarlik', 'M48 32Q110 -4 172 32Z'], ['on-cam', k(50, 44, 120, 48, 7)],
  ['sag-dis-ayna', k(14, 46, 18, 38, 5)], ['on-panjur-kaput', k(62, 98, 96, 34, 4)], ['', 'M70 107H150M70 115H150M70 123H150'],
  ['sag-basamak-camurluk', k(30, 112, 14, 44, 4)], ['on-tampon', k(34, 158, 152, 25, 6)], ['sag-far', k(46, 136, 32, 18, 5)],
]
const CIZIM: Record<AileId, Cizim> = {
  otomobil: {
    yan: [400, 145, [
      ['sag-direk-marspiyel', 'M118 70L150 36Q155 31 165 31H232Q242 31 250 36L290 70Z'], ['sag-direk-marspiyel', k(110, 106, 176, 9, 3)],
      ['sag-yan-camlar', 'M131 67L156 41Q159 38 164 38H196V67ZM203 38H231Q239 38 245 42L275 67H203Z'],
      ['sag-arka-camurluk', 'M28 78Q30 70 42 70H128V104H113A29 29 0 0 0 57 110H28Z'], ['sag-arka-kapi', 'M130 70H198V105H130Z'], ['sag-on-kapi', 'M200 70H276L282 84V105H200Z'], ['', k(136, 78, 13, 4, 2)], ['', k(206, 78, 13, 4, 2)],
      ['sag-on-camurluk', 'M278 70L346 76Q364 80 368 92V110H343A29 29 0 0 0 287 106H284V84Z'],
      ['arka-tampon', k(12, 92, 22, 22, 6)], ['on-tampon', k(358, 95, 28, 20, 6)], ['sag-stop-lambasi', k(22, 74, 14, 15, 3)], ['sag-far', 'M346 79Q366 82 372 94L350 93Z'],
      ['sag-dis-ayna', k(264, 57, 15, 11, 4)], ['sag-arka-teker', d(85, 114, 23)], ['', d(85, 114, 12)], ['sag-on-teker', d(315, 114, 23)], ['', d(315, 114, 12)],
    ]],
    on: [200, 160, [
      ['sag-on-teker', k(26, 126, 25, 24, 4)], ['tavan-saci', 'M60 30Q100 10 140 30L134 35Q100 24 66 35Z'], ['on-cam', 'M52 64L66 36Q100 26 134 36L148 64Q100 56 52 64Z'],
      ['sag-on-camurluk', 'M46 66L38 90H22Q24 72 46 66Z'], ['motor-kaputu', 'M48 67Q100 58 152 67L160 90Q100 84 40 90Z'], ['sag-dis-ayna', k(24, 50, 22, 13, 5)],
      ['on-tampon', k(20, 92, 160, 40, 10)], ['', 'M66 100H134M66 106H134M60 120H140'], ['sag-far', 'M24 94H62L56 108Q36 110 25 104Z'],
    ]],
    arka: [200, 160, [
      ['sag-arka-teker', k(149, 126, 25, 24, 4)], ['tavan-saci', 'M60 30Q100 10 140 30L134 35Q100 24 66 35Z'], ['arka-cam', 'M54 62L66 36Q100 27 134 36L146 62Q100 56 54 62Z'],
      ['sag-arka-camurluk', 'M150 62Q174 70 178 100H152Z'], ['bagaj-kapagi', 'M50 64Q100 57 150 64V102H50Z'], ['', k(82, 80, 36, 11, 2)], ['arka-tampon', k(20, 104, 160, 28, 9)], ['sag-stop-lambasi', 'M142 72H168Q174 78 176 90H142Z'],
    ]],
    ust: [170, 310, [
      ['on-tampon', 'M31 42Q34 15 85 13Q136 15 139 42L128 35Q85 26 42 35Z'], ['motor-kaputu', 'M46 39Q85 31 124 39L127 97Q85 87 43 97Z'], ['sag-on-camurluk', 'M126 39Q138 44 139 54V108L129 100Z'],
      ['on-cam', 'M45 101Q85 91 125 101L116 128Q85 121 54 128Z'], ['tavan-saci', k(54, 132, 62, 82, 9)], ['', 'M50 134V210M120 134V210'], ['sag-on-kapi', k(124, 112, 14, 50, 4)], ['sag-arka-kapi', k(124, 165, 14, 47, 4)],
      ['arka-cam', 'M54 218Q85 225 116 218L122 240Q85 248 48 240Z'], ['bagaj-kapagi', 'M48 244Q85 252 122 244L120 281Q85 288 50 281Z'], ['sag-arka-camurluk', 'M125 242L138 215V272Q134 282 124 281Z'],
      ['arka-tampon', 'M33 279Q85 297 137 279L132 297Q85 307 38 297Z'], ['sag-dis-ayna', k(141, 106, 18, 12, 5)],
    ]],
  },
  minibus: {
    yan: [400, 160, [
      ['sag-yan-panel', 'M20 38Q22 26 36 26H128V126H110A30 30 0 0 0 52 128H20Z'], ['sag-surgulu-kapi', k(130, 28, 82, 96, 2), 'sol-yan-panel'],
      ['sag-direk-marspiyel', 'M128 125H292V133H128ZM212 26H262Q276 28 286 44L304 74L298 76L280 46Q274 34 262 32H212Z'], ['sag-on-kapi', 'M214 33H260Q271 34 278 46L297 76V104L288 124H214Z'],
      ['sag-yan-camlar', 'M34 40H122V74H34ZM138 40H206V74H138ZM222 42H258Q266 42 270 48L287 76H222Z'], ['', k(190, 84, 13, 4, 2)], ['', k(220, 84, 13, 4, 2)],
      ['motor-kaputu', 'M292 58Q334 62 356 84L304 76Z'], ['sag-on-camurluk', 'M301 78L352 86Q370 90 374 104V128H347A30 30 0 0 0 291 124L300 106Z'],
      ['tavan-saci', k(32, 15, 232, 10, 5)], ['stop-lambalari', k(13, 60, 11, 30, 3)], ['arka-tampon', k(8, 110, 20, 20, 5)], ['on-tampon', k(360, 109, 28, 21, 6)], ['sag-far', 'M350 87Q370 91 376 106L356 104Z'],
      ['sag-dis-ayna', k(290, 46, 13, 24, 5)], ['sag-arka-teker', d(81, 130, 23)], ['', d(81, 130, 12)], ['sag-on-teker', d(319, 130, 23)], ['', d(319, 130, 12)],
    ]],
    on: [200, 185, [
      ['sag-on-teker', k(28, 152, 24, 25, 4)], ['tavan-saci', 'M40 24Q100 4 160 24L154 30Q100 20 46 30Z'], ['on-cam', 'M34 82L48 32Q100 22 152 32L166 82Q100 72 34 82Z'], ['sag-on-camurluk', 'M32 86L30 116H18Q18 92 32 86Z'],
      ['motor-kaputu', 'M36 86Q100 76 164 86L168 108Q100 102 32 108Z'], ['sag-dis-ayna', k(8, 54, 18, 28, 5)], ['sogutma-on-panel', k(66, 109, 68, 18, 3)], ['', 'M72 115H128M72 121H128'], ['on-tampon', k(18, 129, 164, 28, 8)], ['sag-far', 'M22 110H62L56 126H24Z'],
    ]],
    arka: [200, 185, [
      ['sag-arka-teker', k(148, 152, 24, 25, 4)], ['tavan-saci', 'M36 22Q100 6 164 22V28H36Z'], ['arka-kapi', k(34, 29, 132, 104, 5)], ['', 'M100 30V132M44 40H92V74H44ZM108 40H156V74H108Z'], ['sag-yan-panel', k(168, 30, 12, 104, 4)],
      ['stop-lambalari', k(20, 78, 12, 38, 3)], ['stop-lambalari', k(168, 78, 12, 38, 3)], ['arka-tampon', k(18, 135, 164, 22, 7)],
    ]],
    ust: [170, 340, [
      ['on-tampon', 'M30 36Q34 13 85 11Q136 13 140 36L130 30Q85 22 40 30Z'], ['motor-kaputu', 'M42 34Q85 26 128 34L132 66Q85 56 38 66Z'], ['on-cam', 'M37 70Q85 60 133 70L128 102Q85 94 42 102Z'], ['tavan-saci', k(38, 106, 94, 216, 8)], ['', 'M50 130H120M50 170H120M50 210H120M50 250H120M50 290H120'],
      ['sag-dis-ayna', k(140, 74, 20, 13, 5)], ['arka-tampon', k(34, 325, 102, 10, 4)],
    ]],
  },
  kamyonet: {
    yan: [420, 155, [
      ['sag-kasa-yan-panel', 'M20 64H150V116H118A31 31 0 0 0 58 122H20Z'], ['', 'M26 71H146'], ['sag-direk-marspiyel', 'M151 66L158 30Q160 23 170 23H238Q246 23 253 29L292 66Z'], ['sag-direk-marspiyel', k(120, 118, 176, 9, 3)],
      ['sag-arka-kapi', 'M154 64L164 30H201V116H154Z'], ['sag-on-kapi', 'M204 30H238Q244 30 248 34L278 64L284 78V116H204Z'], ['', 'M163 60L170 36H196V60ZM210 36H237Q241 36 245 40L266 60H210Z'], ['', k(160, 72, 13, 4, 2)], ['', k(210, 72, 13, 4, 2)],
      ['sag-on-camurluk', 'M287 67L368 73Q384 77 386 90V122H362A31 31 0 0 0 302 116H288Z'], ['motor-kaputu', 'M292 65Q344 58 378 74L368 72Z'], ['kabin-tavan', k(166, 12, 78, 10, 5)], ['arka-kasa-kapagi', k(9, 64, 10, 38, 2)],
      ['stop-lambalari', k(20, 72, 11, 22, 3)], ['arka-tampon', k(5, 104, 20, 18, 4)], ['on-tampon', k(376, 99, 28, 24, 6)], ['sag-far', 'M364 77Q384 81 389 95L368 92Z'], ['sag-dis-ayna', k(268, 48, 16, 14, 4)],
      ['sag-arka-teker', d(88, 124, 24)], ['', d(88, 124, 12)], ['sag-on-teker', d(332, 124, 24)], ['', d(332, 124, 12)],
    ]],
    on: [200, 170, [
      ['sag-on-teker', k(22, 132, 28, 30, 4)], ['kabin-tavan', 'M56 26Q100 10 144 26L138 32Q100 22 62 32Z'], ['on-cam', 'M46 64L62 33Q100 24 138 33L154 64Q100 56 46 64Z'], ['sag-on-camurluk', 'M42 66L38 92H18Q20 72 42 66Z'], ['motor-kaputu', 'M44 67Q100 57 156 67L160 90H40Z'],
      ['sag-dis-ayna', k(18, 46, 24, 17, 5)], ['gogus-on-panel', k(64, 92, 72, 22, 4)], ['', 'M70 99H130M70 107H130'], ['on-tampon', k(16, 116, 168, 26, 7)], ['sag-far', k(20, 93, 41, 20, 5)],
    ]],
    arka: [200, 170, [
      ['sag-arka-teker', k(150, 132, 28, 30, 4)], ['kabin-tavan', 'M56 24Q100 10 144 24V29H56Z'], ['kabin-sirt', 'M48 66L58 30H142L152 66Z'], ['', 'M62 58L68 36H132L138 58Z'], ['sag-kasa-yan-panel', k(164, 68, 14, 54, 4)], ['arka-kasa-kapagi', k(38, 68, 124, 50, 4)], ['', k(86, 78, 28, 7, 2)],
      ['stop-lambalari', k(22, 74, 14, 36, 3)], ['stop-lambalari', k(164, 74, 14, 36, 3)], ['arka-tampon', k(20, 122, 160, 18, 5)],
    ]],
    ust: [170, 350, [
      ['on-tampon', 'M28 40Q32 15 85 13Q138 15 142 40L130 33Q85 25 40 33Z'], ['motor-kaputu', 'M44 37Q85 29 126 37L129 98Q85 90 41 98Z'], ['sag-on-camurluk', 'M128 37Q141 42 142 54V106L131 100Z'], ['on-cam', 'M43 102Q85 93 127 102L120 126Q85 120 50 126Z'], ['kabin-tavan', k(48, 130, 74, 70, 7)], ['kabin-sirt', k(42, 203, 86, 10, 3)],
      ['kasa-taban', k(43, 216, 84, 108, 2)], ['', 'M57 218V322M71 218V322M85 218V322M99 218V322M113 218V322'], ['sag-kasa-yan-panel', k(129, 216, 13, 108, 3)], ['arka-kasa-kapagi', k(30, 326, 110, 11, 3)], ['sag-dis-ayna', k(144, 104, 20, 13, 5)],
    ]],
  },
  otobus: {
    yan: [460, 170, [
      ['sag-yan-iskelet', k(16, 26, 426, 52, 8)], ['sag-yan-panel', k(16, 78, 428, 62, 4)], ['sag-yan-camlar', [24, 82, 140, 256, 314].map((x) => k(x, 34, 54, 40, 4)).join('')], ['sag-yan-camlar', k(200, 34, 8, 40, 2), 'sol-yan-camlar'], ['sol-yan-camlar', k(200, 34, 50, 40, 4), 'sol-yan-camlar'],
      ['sag-bagaj-kapaklari', k(126, 104, 80, 32, 3)], ['sag-bagaj-kapaklari', k(256, 104, 66, 32, 3)], ['', 'M166 105V135M289 105V135'],
      ['orta-arka-yolcu-kapisi', k(212, 32, 38, 104, 4), null], ['on-yolcu-kapisi', k(380, 32, 40, 104, 4), null], ['tavan', k(26, 14, 404, 11, 5)], ['klima-unitesi', k(160, 4, 110, 11, 5)],
      ['on-panel', k(434, 34, 14, 72, 4)], ['arka-tampon-stop', k(6, 108, 20, 30, 5)], ['motor-kapagi', k(6, 74, 11, 32, 3)], ['on-tampon', k(428, 122, 24, 20, 5)], ['sag-far', k(438, 104, 12, 16, 3)], ['sag-dis-ayna', k(444, 40, 12, 30, 4)],
      ['sag-arka-teker', d(92, 142, 21)], ['', d(92, 142, 10)], ['sag-on-teker', d(352, 142, 21)], ['', d(352, 142, 10)],
    ]],
    solEk: [['surucu-cami', k(380, 34, 44, 40, 4)]],
    on: [220, 205, [
      ['sag-on-teker', k(44, 172, 26, 26, 4)], ['on-iskelet', k(32, 12, 156, 164, 14)], ['on-cam', k(42, 34, 136, 64, 8)], ['', 'M110 34V98M72 22H148'], ['on-panel', k(42, 102, 136, 34, 5)], ['sag-dis-ayna', k(10, 30, 18, 42, 5)], ['on-tampon', k(30, 156, 160, 24, 7)], ['sag-far', k(40, 137, 38, 17, 6)],
    ]],
    arka: [220, 205, [
      ['sag-arka-teker', k(146, 172, 32, 26, 4)], ['arka-iskelet-panel', k(32, 12, 156, 164, 12)], ['arka-cam', k(50, 26, 120, 44, 7)], ['motor-kapagi', k(54, 80, 112, 62, 4)], ['', 'M64 94H156M64 104H156M64 114H156M64 124H156'], ['arka-tampon-stop', k(30, 154, 160, 24, 7)], ['arka-tampon-stop', k(36, 96, 14, 44, 3)], ['arka-tampon-stop', k(170, 96, 14, 44, 3)],
    ]],
    ust: [170, 400, [['tavan', k(26, 14, 118, 372, 14)], ['', k(66, 60, 38, 30, 3)], ['', k(66, 320, 38, 30, 3)], ['klima-unitesi', k(54, 150, 62, 110, 6)], ['', 'M62 176H108M62 204H108M62 232H108'], ['on-cam', 'M34 22Q85 8 136 22L134 14Q85 0 36 14Z']]],
  },
  kamyon: {
    yan: [460, 180, [
      ['', k(20, 126, 320, 6, 1)], ['kasa-taban-on-duvar', k(16, 117, 312, 9, 2)], ['kasa-taban-on-duvar', k(326, 34, 8, 92, 2)], ['sag-kasa-yan', k(22, 42, 302, 74, 2)], ['', 'M72 42V116M122 42V116M173 42V116M223 42V116M274 42V116'], ['arka-kapak', k(11, 42, 10, 74, 2)], ['arka-tampon-koruma', k(8, 130, 14, 24, 3)],
      ['sag-yan-koruma', k(148, 134, 72, 20, 2)], ['', 'M148 144H220'], ['egzoz-emisyon', k(224, 133, 30, 24, 5)], ['yakit-deposu', k(258, 132, 66, 28, 7)],
      ['sag-arka-teker', d(66, 152, 20) + d(112, 152, 20)], ['', d(66, 152, 9)], ['', d(112, 152, 9)], ...kabinYan(340),
    ]],
    on: [220, 210, kabinOn],
    arka: [220, 210, [['sag-arka-teker', k(140, 150, 46, 54, 4)], ['', 'M163 152V202'], ['arka-kapak', k(34, 22, 152, 112, 3)], ['', 'M110 22V134M44 60H176M44 98H176'], ['arka-tampon-koruma', k(34, 140, 152, 20, 4)], ['', 'M66 141V159M154 141V159']]],
    ust: [170, 370, [['kabin', k(32, 16, 106, 70, 7)], ['kabin-tavan-ruzgarlik', k(40, 26, 90, 54, 9)], ['on-tampon', k(30, 6, 110, 10, 4)], ['sag-dis-ayna', k(144, 26, 16, 12, 4)], ['kasa-taban-on-duvar', k(38, 94, 94, 252, 1)], ['', 'M38 136H132M38 178H132M38 220H132M38 262H132M38 304H132'], ['sag-kasa-yan', k(133, 94, 10, 252, 2)], ['arka-kapak', k(27, 348, 116, 11, 2)]]],
  },
  cekici: {
    yan: [330, 180, [
      ['ana-sasi', k(18, 122, 200, 11, 2)], ['besinci-teker', 'M62 121L70 107H132L122 121Z'], ['arka-camurluk-stop', y(58, 152, 25, 31, 190, 350) + y(118, 152, 25, 31, 190, 350)], ['arka-camurluk-stop', k(8, 124, 12, 18, 3)],
      ['yakit-deposu', k(152, 118, 58, 24, 6)], ['sag-yan-etek', k(152, 144, 66, 18, 3)], ['egzoz-emisyon', k(196, 34, 12, 82, 5)], ['sag-arka-teker', d(58, 152, 21) + d(118, 152, 21)], ['', d(58, 152, 9)], ['', d(118, 152, 9)], ...kabinYan(212),
    ]],
    on: [220, 210, kabinOn],
    arka: [220, 210, [['kabin', k(38, 32, 144, 104, 8)], ['kabin-tavan-ruzgarlik', 'M48 32Q110 -4 172 32Z'], ['', k(76, 48, 68, 34, 4)], ['sag-arka-teker', k(140, 152, 46, 52, 4)], ['', 'M163 154V202'], ['ana-sasi', k(84, 150, 52, 22, 2)], ['besinci-teker', k(74, 130, 72, 17, 4)], ['arka-camurluk-stop', k(136, 138, 52, 13, 3)], ['arka-camurluk-stop', k(32, 138, 52, 13, 3)]]],
    ust: [170, 310, [['kabin', k(32, 16, 106, 84, 7)], ['kabin-tavan-ruzgarlik', k(40, 26, 90, 68, 9)], ['on-tampon', k(30, 6, 110, 10, 4)], ['sag-dis-ayna', k(144, 26, 16, 12, 4)], ['ana-sasi', k(62, 104, 46, 194, 2)], ['arka-camurluk-stop', k(114, 188, 28, 104, 5)], ['arka-camurluk-stop', k(28, 188, 28, 104, 5)], ['yakit-deposu', k(112, 112, 30, 58, 5)], ['yakit-deposu', k(28, 112, 30, 58, 5)], ['besinci-teker', d(85, 226, 25)], ['', 'M85 228V252']]],
  },
  romork: {
    yan: [460, 180, [
      ['tavan-branda', k(30, 20, 404, 11, 3)], ['sag-yan-panel-arka', k(30, 32, 201, 84, 2)], ['sag-yan-panel-on', k(233, 32, 201, 84, 2)], ['', 'M80 32V116M130 32V116M181 32V116M283 32V116M333 32V116M384 32V116'], ['on-duvar', k(435, 24, 11, 92, 2)], ['ana-sasi', k(28, 118, 410, 10, 2)],
      ['kingpin-ceki', k(404, 129, 16, 11, 2)], ['mekanik-ayak', k(336, 129, 13, 34, 2) + k(328, 162, 29, 6, 2)], ['sag-yan-koruma', k(206, 134, 112, 20, 2)], ['', 'M206 144H318'], ['dingil-suspansiyon', k(34, 129, 162, 10, 3)],
      ['sag-camurluk', [62, 114, 166].map((x) => y(x, 153, 23, 29, 200, 340)).join('')], ['arka-tampon-koruma', k(14, 128, 14, 28, 3)], ['isaret-lambalari-reflektor', k(40, 104, 44, 9, 2) + k(214, 104, 44, 9, 2) + k(380, 104, 44, 9, 2)],
      ['sag-teker-grubu', [62, 114, 166].map((x) => d(x, 153, 20)).join('')], ['', d(62, 153, 9)], ['', d(114, 153, 9)], ['', d(166, 153, 9)],
    ]],
    on: [220, 210, [['on-duvar', k(34, 16, 152, 120, 3)], ['', 'M72 16V136M110 16V136M148 16V136'], ['elektrik-hava-ebs', k(74, 106, 72, 20, 4)], ['kingpin-ceki', k(94, 139, 32, 16, 3)], ['mekanik-ayak', k(56, 140, 14, 56, 2) + k(150, 140, 14, 56, 2)]]],
    arka: [220, 210, [['sag-teker-grubu', k(142, 156, 44, 48, 4)], ['', 'M164 158V202'], ['sag-arka-kapi', k(111, 16, 75, 116, 2)], ['', 'M120 24V124M176 24V124'], ['arka-tampon-koruma', k(34, 152, 152, 15, 3)], ['sag-stop-lambasi', k(146, 135, 40, 15, 3)]]],
    ust: [170, 400, [['tavan-branda', k(30, 24, 110, 352, 3)], ['', 'M30 74H140M30 124H140M30 174H140M30 224H140M30 274H140M30 324H140'], ['on-duvar', k(28, 12, 114, 11, 2)]]],
  },
  motosiklet: {
    yan: [360, 220, [
      ['arka-teker', d(76, 160, 46)], ['', d(76, 160, 32)], ['on-teker', d(286, 160, 46)], ['', d(286, 160, 32)], ['on-camurluk', y(286, 160, 49, 58, 215, 320)],
      ['on-furs', c(286, 160, 246, 62, 12)], ['salincak-arka-amortisor', c(76, 160, 164, 146, 13)], ['salincak-arka-amortisor', c(108, 152, 126, 94, 9)], ['sasi', 'M116 90L236 74L244 92L204 150H150L136 108L112 104Z'],
      ['motor-sanziman', k(148, 110, 62, 50, 10)], ['', 'M156 122H202M156 131H202M156 140H202'], ['egzoz', 'M200 150L208 162L156 184L44 194Q38 184 44 174L150 168Z'], ['sag-yan-grenaj', 'M206 98L244 84L266 104L242 146L212 144Z'],
      ['sele-kuyruk-stop', 'M44 74L92 74Q120 82 164 80L166 98H112L58 90Z'], ['yakit-deposu', 'M160 90Q164 56 206 56Q232 58 240 78L226 94H168Z'], ['kafa-demiri-gidon', 'M214 40L252 36L258 60L240 66L236 50L216 52Z'], ['far-on-grenaj', 'M250 58Q278 54 284 82L262 98L246 78Z'], ['kumanda-kollari-gosterge', k(196, 38, 24, 11, 4)], ['sag-ayna-sinyal', k(224, 12, 24, 17, 6)], ['', 'M236 29L238 40'], ['ayak-ayakliklar', k(146, 163, 36, 9, 4)],
    ]],
    on: [170, 220, [
      ['on-teker', k(69, 124, 32, 88, 14)], ['on-furs', k(56, 72, 11, 104, 4) + k(103, 72, 11, 104, 4)], ['on-camurluk', k(64, 106, 42, 30, 10)], ['kafa-demiri-gidon', k(24, 46, 122, 11, 5)], ['kumanda-kollari-gosterge', k(6, 42, 28, 18, 6) + k(136, 42, 28, 18, 6)], ['sag-ayna-sinyal', k(16, 12, 32, 20, 7)], ['', 'M34 32L42 46'], ['sag-yan-grenaj', 'M52 90L40 128L56 140L62 96Z'], ['far-on-grenaj', 'M52 42Q85 20 118 42L110 88Q85 102 60 88Z'], ['', d(85, 66, 14)],
    ]],
    arka: [170, 220, [
      ['kafa-demiri-gidon', k(24, 50, 122, 9, 4)], ['arka-teker', k(67, 122, 36, 90, 14)], ['salincak-arka-amortisor', k(54, 126, 11, 62, 3) + k(105, 126, 11, 40, 3)], ['egzoz', k(118, 124, 24, 62, 9)], ['sag-ayna-sinyal', k(122, 14, 32, 20, 7)], ['', 'M136 34L128 50'], ['sele-kuyruk-stop', 'M54 74Q85 58 116 74L104 118H66Z'], ['', k(70, 90, 30, 11, 3)],
    ]],
    ust: [170, 310, [
      ['on-teker', k(72, 10, 26, 66, 11)], ['on-camurluk', k(66, 40, 38, 34, 9)], ['arka-teker', k(70, 236, 30, 64, 12)], ['kafa-demiri-gidon', k(18, 80, 134, 11, 5)], ['kumanda-kollari-gosterge', k(6, 78, 30, 15, 6) + k(134, 78, 30, 15, 6) + k(64, 68, 42, 18, 5)], ['sag-ayna-sinyal', k(126, 52, 32, 15, 6)],
      ['sag-yan-grenaj', k(113, 98, 15, 58, 5)], ['yakit-deposu', 'M58 104Q85 92 112 104L107 160Q85 170 63 160Z'], ['sele-kuyruk-stop', 'M63 164Q85 172 107 164L100 244Q85 256 70 244Z'], ['egzoz', k(110, 200, 16, 74, 6)],
    ]],
  },
  bisiklet: { tekYan: true, yan: [360, 220, [
    ['arka-teker', d(80, 150, 56)], ['', d(80, 150, 48)], ['on-teker', d(282, 150, 56)], ['', d(282, 150, 48)], ['aydinlatma-camurluk', y(80, 150, 59, 67, 200, 300) + y(282, 150, 59, 67, 235, 330)],
    ['kadro', c(80, 150, 172, 150, 9) + c(80, 150, 152, 74, 8) + c(172, 154, 147, 60, 10) + c(148, 74, 240, 68, 10) + c(172, 152, 242, 76, 11)], ['on-catal', c(282, 150, 243, 70, 11)], ['zincir-vites', c(80, 140, 172, 134, 6) + c(80, 160, 172, 168, 6) + d(80, 150, 14)], ['aynakol-pedal', d(172, 151, 18) + c(172, 151, 186, 184, 7) + k(172, 182, 32, 9, 3)],
    ['frenler', k(108, 92, 22, 14, 4) + k(238, 92, 22, 14, 4)], ['gidon-bogaz', c(241, 70, 234, 42, 10) + c(222, 44, 262, 38, 10)], ['fren-vites-kollari', k(254, 40, 24, 16, 5)], ['sele', k(112, 44, 58, 14, 6) + c(146, 72, 143, 56, 8)], ['aydinlatma-camurluk', k(250, 60, 22, 15, 4)],
  ]] },
  'e-scooter': { tekYan: true, yan: [320, 240, [
    ['camurluklar', y(56, 196, 29, 38, 190, 320) + y(256, 196, 29, 38, 215, 340)], ['ayak-platformu', k(70, 178, 146, 20, 7)], ['', 'M82 183H204'], ['on-catal', c(256, 196, 238, 146, 13)], ['ayak-platformu', c(210, 188, 232, 158, 14)], ['arka-teker', d(56, 196, 26)], ['on-teker', d(256, 196, 26)], ['motor', d(256, 196, 13)], ['', d(56, 196, 8)],
    ['gidon-direk', c(238, 146, 212, 44, 12)], ['katlama-mekanizmasi', k(222, 132, 28, 26, 7)], ['gidon-direk', c(186, 44, 222, 38, 11)], ['gosterge-kumanda', k(196, 22, 34, 17, 5)], ['far-stop', k(220, 58, 21, 16, 4) + k(24, 168, 18, 14, 4)],
  ]] },
  traktor: {
    yan: [390, 230, [
      ['motor-kaputu', 'M192 82H318Q338 84 340 104V136H192Z'], ['', 'M204 98H300M204 108H300'], ['motor-sogutma', k(194, 138, 130, 30, 4)], ['kabin', 'M80 22H184L196 138H124Q110 100 76 88Z'], ['sag-kapi-cam', 'M106 36H174L183 130H134Q124 98 106 88Z'], ['', k(172, 92, 5, 14, 2)],
      ['sag-basamak-yakit', k(164, 142, 58, 40, 5)], ['farlar', k(326, 90, 17, 20, 4)], ['on-agirlik-tampon', k(334, 136, 32, 34, 5)], ['sag-ayna-sinyal', k(192, 46, 18, 28, 5)], ['hidrolik-uc-nokta', c(12, 156, 60, 142, 10) + c(12, 180, 60, 168, 10)],
      ['sag-arka-teker', d(96, 154, 60)], ['', d(96, 154, 30)], ['sag-arka-camurluk', y(96, 154, 63, 76, 200, 330)], ['sag-on-teker', d(302, 178, 35)], ['', d(302, 178, 17)], ['sag-on-camurluk', y(302, 178, 38, 47, 205, 325)],
    ]],
    on: [230, 230, [
      ['sag-arka-teker', k(8, 96, 36, 124, 6)], ['kabin', 'M58 14H172L178 118H52Z'], ['on-cam', k(68, 26, 94, 52, 5)], ['sag-ayna-sinyal', k(30, 40, 20, 28, 5)], ['on-aks', k(52, 178, 126, 15, 4)], ['motor-kaputu', k(78, 84, 74, 74, 9)], ['', 'M90 126H140M90 134H140M90 142H140'], ['farlar', k(84, 98, 22, 15, 4) + k(124, 98, 22, 15, 4)], ['sag-on-teker', k(44, 158, 28, 64, 6)], ['sag-on-camurluk', k(42, 144, 32, 12, 4)], ['on-agirlik-tampon', k(84, 160, 62, 24, 4)],
    ]],
    arka: [230, 230, [
      ['kabin', 'M58 14H172L178 118H52Z'], ['arka-cam', k(70, 26, 90, 62, 5)], ['farlar', k(72, 2, 22, 11, 3) + k(136, 2, 22, 11, 3)], ['sag-arka-teker', k(174, 96, 44, 124, 6)], ['sag-arka-camurluk', k(164, 80, 54, 15, 5)], ['sag-ayna-sinyal', k(180, 42, 20, 28, 5)], ['sanziman-arka-aks', k(58, 124, 114, 42, 6)], ['', d(115, 145, 9)], ['hidrolik-uc-nokta', k(70, 170, 90, 28, 5)],
    ]],
    ust: [230, 330, [
      ['on-agirlik-tampon', k(84, 8, 62, 18, 4)], ['motor-kaputu', k(82, 28, 66, 116, 9)], ['sag-on-teker', k(162, 50, 28, 68, 6)], ['kabin', k(66, 148, 98, 118, 8)], ['', k(76, 158, 78, 98, 6)], ['sag-arka-teker', k(174, 176, 40, 118, 7)], ['sag-arka-camurluk', k(165, 172, 13, 98, 4)],
    ]],
  },
  'is-makinesi': {
    yan: [430, 230, [
      ['sase', k(92, 138, 206, 24, 4)], ['sag-yan-kapak', k(78, 88, 88, 50, 3)], ['', 'M90 100H154M90 110H154M90 120H154'], ['motor-kaputu', 'M78 86Q82 70 98 70H166V86Z'], ['karsi-agirlik-arka-tampon', k(42, 88, 35, 64, 8)], ['kabin', 'M168 22H240L252 136H168Z'], ['sag-yan-cam-kapi', 'M178 34H231L240 96H178Z'], ['sag-camurluk-basamak', k(172, 138, 62, 42, 4)], ['', 'M176 152H230M176 166H230'],
      ['bom-kol', c(250, 98, 356, 146, 20)], ['hidrolik-silindir-hortum', c(252, 132, 346, 162, 11) + c(268, 88, 348, 118, 8)], ['kepce-atasman', 'M350 120L404 110L418 196H360Q340 160 350 120Z'], ['', 'M418 196L424 200'], ['sag-ayna-lamba', k(246, 36, 18, 26, 4)], ['sag-yuruyus-arka', d(124, 182, 36)], ['', d(124, 182, 17)], ['sag-yuruyus-on', d(284, 182, 36)], ['', d(284, 182, 17)],
    ]],
    on: [230, 230, [
      ['sag-yuruyus-on', k(16, 122, 38, 98, 6)], ['kabin', 'M62 14H168L174 124H56Z'], ['on-cam', k(72, 26, 86, 66, 5)], ['sag-ayna-lamba', k(32, 34, 22, 28, 5)], ['bom-kol', k(76, 96, 17, 62, 3) + k(137, 96, 17, 62, 3)], ['hidrolik-silindir-hortum', k(106, 100, 18, 56, 4)], ['kepce-atasman', 'M10 156H220V206Q115 220 10 206Z'], ['', 'M30 208V216M60 211V219M90 213V221M140 213V221M170 211V219M200 208V216'],
    ]],
    arka: [230, 230, [
      ['kabin', 'M62 12H168L172 76H58Z'], ['', k(74, 24, 82, 42, 4)], ['sag-ayna-lamba', k(176, 34, 22, 28, 5)], ['motor-kaputu', k(56, 78, 118, 22, 5)], ['motor-sogutma', k(66, 102, 98, 48, 4)], ['', 'M74 112H156M74 122H156M74 132H156M74 142H156'], ['sag-yuruyus-arka', k(176, 122, 38, 98, 6)], ['karsi-agirlik-arka-tampon', k(54, 152, 122, 38, 8)],
    ]],
    ust: [230, 390, [
      ['kepce-atasman', k(20, 10, 190, 50, 6)], ['bom-kol', k(74, 62, 20, 92, 3) + k(136, 62, 20, 92, 3)], ['hidrolik-silindir-hortum', k(106, 62, 18, 86, 4)], ['sag-yuruyus-on', k(172, 118, 40, 84, 7)], ['kabin', k(66, 158, 98, 82, 7)], ['motor-kaputu', k(68, 244, 94, 92, 6)], ['sag-yuruyus-arka', k(172, 250, 40, 84, 7)], ['karsi-agirlik-arka-tampon', k(58, 340, 114, 36, 9)],
    ]],
  },
}

const sol = (p: string) => p.replace(/^sag-/, 'sol-')
/** Simetrik görünüş: sag-… şeklinin aynası sol-… parçasıdır */
const cift = (l: S[], varMi: (p: string) => boolean): Sekil[] => l.flatMap(([p, cizim]) => (p.startsWith('sag-') ? [{ p, d: cizim }, ...(varMi(sol(p)) ? [{ p: sol(p), d: cizim, ayna: true as const }] : [])] : [{ p, d: cizim }]))

export function gorunusler(aile: AileId): Gorunus[] {
  const z = CIZIM[aile], idler = new Set(AILE[aile].parcalar.map((p) => p.id)), out: Gorunus[] = []
  const varMi = (p: string) => idler.has(p)
  if (z.yan) {
    const [en, boy, l] = z.yan
    out.push({ id: 'sag', ad: z.tekYan ? 'Yan görünüş' : GORUNUSLER.sag, en, boy, sekiller: l.filter(([p]) => !p.startsWith('sol-')).map(([p, cizim]) => ({ p, d: cizim })) })
    if (!z.tekYan) out.push({ id: 'sol', ad: GORUNUSLER.sol, en, boy, sekiller: [...l, ...(z.solEk ?? [])].filter(([, , s]) => s !== null).map(([p, cizim, s]) => ({ p: s ?? sol(p), d: cizim, ayna: true as const })) })
  }
  for (const g of ['on', 'arka', 'ust'] as const) { const x = z[g]; if (x) out.push({ id: g, ad: GORUNUSLER[g], en: x[0], boy: x[1], sekiller: cift(x[2], varMi) }) }
  return out
}
export const cizilenParcalar = (aile: AileId) => new Set(gorunusler(aile).flatMap((g) => g.sekiller.map((s) => s.p)).filter(Boolean))
