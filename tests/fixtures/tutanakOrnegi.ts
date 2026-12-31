/** Uydurma verili kaza tespit tutanağı: formun basılı sözcükleri şablondan, doldurulan kutular aşağıdan. Gerçek kişi / araç bilgisi içermez. */
import { ALANLAR, BOY, capalar, EN, type SayfaTuru } from '../../src/lib/tutanakOku/sablon'

export interface OrnekSozcuk { s: string; x: number; y: number; w: number; h: number }
const HARF = 0.52
/** 10000000146: denetim haneleri doğru, herkesin bildiği örnek numara */
export const DEGERLER: Record<SayfaTuru, Record<string, string>> = {
  yer: {
    birimIl: '- ANKARA', birim: 'Trafik Denetleme Birimi', kazaSiraNo: '1234', koordX: '32.85411', koordY: '39.92077', tarih: '14.05.2024', gun: 'Pazartesi', saat: '21:15', il: 'ANKARA', ilce: 'AYAŞ', mahalle: 'OLTAN',
    yolTipi: '1', kaplama: '1', yolSinifi: '4 Devlet Yolu', yerlesim: '2', hizLimiti: '90', seritSayisi: '2', seritGenisligi: '350', yonunden: 'AYAŞ', yonune: 'ANKARA', devletYoluNo: '140-05', kkKm: '12', kkM: '300',
    korkuluk: '1', yayaYolu: '2', banket: '1', banketEn: '150', levha: '1', isik: '3', aydinlatma: '3', gorevli: '2', engel: '2', calisma: '2-Yok', gunDurumu: '2', hava: '3', yuzey: '2', ilkYardim: '1',
    yatay: '2', dusey: '1', kavsak: '8', gecit: '5', digerOzellik: '8', yayaGecidi: '6', olus1: '1', olus2: '12', ilkCarpisma: '1', aracSayisiTuru: '2', aracSayisi: '2', yolSorunu: '8', fotoVar: 'A', fotoTuru: '1',
    surucuOlu: '1', surucuYarali: '1', yolcuOlu: '0', yolcuYarali: '1', yayaOlu: '0', yayaYarali: '0',
  },
  arac: {
    '0.no': '1', '0.konum': '1', '0.konumM': '12 m', '0.plaka': '06 ABC 123', '0.marka': 'RENAULT', '0.yil': '2015', '0.cins1': '5', '0.cins2': '1', '0.kullanim': '16', '0.hareket': '1-Dogru istikamette gidiyor', '0.hiz': '-', '0.fren': '18,5',
    '0.darbe': '1', '0.sigortaTuru': '1', '0.sigorta': 'ÖRNEK SIGORTA', '0.police': '5550001', '0.sigortaBitis': '01.03.2025', '0.muayene': '01.03.2024', '0.hasar1': '5', '0.hasar2': '1', '0.yakit': 'Dizel', '0.lastik1': '1', '0.lastik2': '1', '0.sahibi': 'DENEME BIR',
    '1.no': '2', '1.konum': '1', '1.plaka': '34XYZ45', '1.marka': 'FORD', '1.yil': '2030', '1.cins1': '8', '1.cins2': '2', '1.kullanim': '22', '1.hareket': '2', '1.darbe': '6', '1.hasar1': '3',
    's0.arac': '2', 's0.tckn': '10000000146', 's0.ad': 'DENEME BIR', 's0.dogum': '1980', 's0.cins': 'E', 's0.sonuc': '2', 's0.belge': '1', 's0.belgeDurumu': '1', 's0.verildigi': 'KONYA', 's0.belgeNo': '998877', 's0.sinif': 'B', 's0.aday': 'Hayir', 's0.ogrenim': 'LISE VE DENGI', 's0.alkolKontrol': '1', 's0.promil': '0,35', 's0.kemer': '1', 's0.ihlal1': '84/g',
    's1.arac': '1', 's1.tckn': '12345678901', 's1.ad': 'DENEME IKI', 's1.dogum': '1975', 's1.cins': 'K', 's1.sonuc': '1', 's1.belge': '2', 's1.promil': 'ALKOLSÜZ',
  },
  kisi: { 'k0.arac': '1', 'k0.tckn': '10000000146', 'k0.ad': 'DENEME ÜÇ', 'k0.dogum': '2001', 'k0.cins': 'K', 'k0.tur': '1', 'k0.sonuc': '2', 'k0.yer': '1', 'k0.kemer': '1', ozet: 'Uydurma kaza anlatimi: arac virajda karsi seride gecmistir.' },
  kroki: { 'p0.ad': 'MEMUR ÖRNEK', 'p0.rutbe': 'Memur', 'p0.sicil': '111222', tanzimTarihi: '15.05.2024', tanzimSaati: '01:10' },
}
const PUNTO: Record<string, number> = { ozet: 8 }
/** Sayfanın sözcükleri (punto, y yukarıdan): basılı yazılar 5, doldurulanlar 7 punto */
export function sayfaSozcukleri(tur: SayfaTuru, deger: Record<string, string> = DEGERLER[tur]): OrnekSozcuk[] {
  const out: OrnekSozcuk[] = capalar(tur).map((c) => ({ s: c.k, w: c.k.length * 5 * HARF, x: c.x - (c.k.length * 5 * HARF) / 2, y: c.y - 2.5, h: 5 }))
  for (const [id, s] of Object.entries(deger)) {
    const a = ALANLAR[tur].find((x) => x.id === id)
    if (!a) throw new Error(`Şablonda kutu yok: ${id}`)
    const h = PUNTO[id] ?? 7, w = s.length * h * HARF, [x0, y0, x1, y1] = a.b
    out.push({ s, w, h, x: Math.max(x0 + 1, (x0 + x1 - w) / 2), y: a.tur === 'blok' && id === 'ozet' ? y0 + 20 : (y0 + y1 - h) / 2 })
  }
  return out
}
/** Metin katmanlı küçük PDF (Helvetica, Latin-1) */
export function pdfYap(sayfalar: OrnekSozcuk[][]): Buffer {
  const nesne: string[] = [], ids = sayfalar.map((_, i) => 4 + i * 2)
  nesne[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  nesne[2] = `<< /Type /Pages /Kids [${ids.map((i) => `${i} 0 R`).join(' ')}] /Count ${ids.length} >>`
  nesne[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  sayfalar.forEach((l, i) => {
    const ic = l.map((w) => `BT /F1 ${w.h} Tf 1 0 0 1 ${w.x.toFixed(2)} ${(BOY - w.y - w.h * 0.83).toFixed(2)} Tm (${w.s.replace(/[\\()]/g, '\\$&')}) Tj ET`).join('\n')
    nesne[ids[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${EN} ${BOY}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${ids[i] + 1} 0 R >>`
    nesne[ids[i] + 1] = `<< /Length ${Buffer.byteLength(ic, 'latin1')} >>\nstream\n${ic}\nendstream`
  })
  let s = '%PDF-1.4\n'
  const yer: number[] = []
  for (let i = 1; i < nesne.length; i++) { yer[i] = Buffer.byteLength(s, 'latin1'); s += `${i} 0 obj\n${nesne[i]}\nendobj\n` }
  const x = Buffer.byteLength(s, 'latin1')
  s += `xref\n0 ${nesne.length}\n0000000000 65535 f \n${yer.slice(1).map((y) => `${String(y).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${nesne.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`
  return Buffer.from(s, 'latin1')
}
