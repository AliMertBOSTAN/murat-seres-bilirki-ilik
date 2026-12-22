/**
 * SERES veri şablonu örnekleri: tamamen dolu örnek dosya + boş şablon.
 *   npx vite-node scripts/sablon/ornek-dolu.ts            (ardından: python3 scripts/sablon/bicimle.py)
 * Çıktı: ornek-dosyalar/SERES_ornek_dolu.xlsx, ornek-dosyalar/SERES_veri_sablonu_bos.xlsx
 * Değerler içerikten (alan seçenekleri, listeler, kart sınıfları, normatif listeler) seçilir; serbest metinler kurgusaldır.
 */
import { mrtOzetiniGuncelle } from '@/lib/markaRenkTip'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import { listItems, effectiveProfiles } from '@/content'
import { DEFAULT_SETTINGS } from '@/store/settingsStore'
import { effectiveFactors, evaluateAll } from '@/engine/selectors'
import { newCase, normalizeCase, type CaseData, type EntityKind } from '@/model/case'
import { setPath } from '@/engine/path'
import { INCELEME_DURUMLARI, type FactorEntry } from '@/engine/types'
import { NORMATIF, type NormatifVeri, type NormatifKayit, type NormatifCevap } from '@/engine/normatif'
import { caseToSheets, dosyaAlanlari, varlikAlanlari, VARLIK_SAYFALARI } from '@/lib/veriSablonu'
import type { IzKaydi } from '@/modules/iz-analizi/compute'
import ankara from '@data/reference/mahalle/ankara.json'
import { KATEGORI_AD } from '@/modules/ayna/ayar'

const OUT = 'ornek-dosyalar'
const ADET: Record<EntityKind, number> = { araclar: 3, suruculer: 3, yayalar: 3, yolcular: 3 }
const h = (s: string) => { let x = 7; for (const ch of s) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x }
/** Seçenek listesinden kararlı ama alan/varlık başına değişen seçim (başlık/boş satırlar atlanır). */
const sec = (opts: string[], key: string, i = 0) => { const o = opts.filter((x) => x.trim() && !/:\s*$/.test(x) && !/^-+$/.test(x)); return o.length ? o[(h(key) + i * 3) % o.length] : '' }

const baslik = (d: { title: string }) => d.title.replace(/^[\d. ]+/, '').trim()
const TEDBIR = ['Uyarı levhası ve yatay işaretleme yenilenmeli', 'Hız sınırı denetimi artırılmalı', 'Aydınlatma ve görüş engelleri giderilmeli', 'Sürücü eğitimi ve bilgilendirme yapılmalı']
const ISIM = ['Ahmet Yılmaz', 'Ayşe Demir', 'Mehmet Kaya', 'Fatma Çelik', 'Mustafa Şahin', 'Zeynep Arslan', 'Emre Koç', 'Elif Aydın', 'Burak Öztürk', 'Selin Kılıç']
const MAH = (ankara as { ilceler: Record<string, string[]> }).ilceler['Çankaya'] ?? ['Kızılay Mahallesi']

const TARAF: Record<string, string> = {
  'DOSYA NO': '2025/418 ESAS', 'MÜŞTEKİ/MAĞDUR': ISIM[1], '/KATILAN': ISIM[3], 'VEKİLİ': 'Av. Kerem Güneş', 'SANIK': ISIM[0], 'SANIK VEKİLİ': 'Av. Deniz Ural',
  'SUÇ TARİHİ': '2025-06-14', 'GÖREVLENDİRME': 'Ankara 12. Asliye Ceza Mahkemesi', 'TARİHİ': '2025-07-02', 'VERİLEN SÜRE': '30 gün', 'KEŞİF TARİHİ': '2025-07-10', 'RAPOR TARİHİ': '2025-07-28',
}
const SABIT: Record<string, unknown> = {
  'kazaYeri.yerlesim': 'Meskûn mahal içi', 'yolEkipman.otoKorkuluk': 'Yok', 'yolEkipman.yayaYolu': 'Var, iki yönde kaldırım', 'yolEkipman.emniyetSeridi': 'Yok', 'yolEkipman.isikliSesliIsaret': 'Var, çalışır durumda', 'yolEkipman.yolAydinlatmasi': 'Var, yeterli', 'yolEkipman.trafikGorevlisi': 'Yok', 'yolEkipman.goruseEngelCisim': 'Yok', 'yolEkipman.yoldaCalisma': 'Yok', 'yolEkipman.yoldaCalismaIsaretleme': 'Gerekmiyor', 'yolEkipman.yolSorunu': 'Yok', 'yolEkipman.yolSorunuIsaretleme': 'Gerekmiyor', 'yolCevre.yatayDikeyEgim': 'Düz, eğimsiz', 'kaza.yayaGecidiOzellikleri': 'Yaya geçidi yok', 'kaza.gecitDurumu': 'Geçit yok', 'kaza.ilkYardim': '112 ekiplerince yapıldı', 'kaza.digerOzellik': 'Yok', 'kaza.fotoKameraKayitlari': 'Olay yeri fotoğrafları ve MOBESE kaydı mevcut',
  title: 'Örnek dolu dosya — SERES veri şablonu', 'dosya.firma': 'SERESLER BİLİRKİŞİLİK', 'dosya.raporTuru': 'BİLİRKİŞİ RAPORUDUR', 'dosya.il': 'Ankara', 'dosya.ilce': 'Çankaya',
  'dosya.mahalle': MAH[3] ?? MAH[0], 'kazaYeri.mahalle': MAH[3] ?? MAH[0], 'dosya.mahkemeNo': 2, 'dosya.dosyaNo': '2025/418 ESAS', 'dosya.dosyaTuru': 'ceza',
  'bilirkisi.uzmanlik': 'Trafik Kazaları ve Kusur Tespiti', 'bilirkisi.sicilNo': 'BLK-06-2741',
  'gorevlendirme.konu': 'Kavşakta meydana gelen iki araçlı yaralamalı trafik kazasında tarafların kusur durumunun tespiti',
  'gorevlendirme.sorular': '1) Kazanın oluş şekli nedir? 2) Tarafların kusur oranları nedir? 3) Kazayı önleme imkânı var mıdır?',
  // Seçime bağlı ayrıntı kartlarının (2.23.3 Düz / 2.23.4 Eğimli / 2.23.6 Virajlı …) hepsi açık ve dolu olsun
  'guzergah.yatayDikey': 'Birleşik karakteristik yapı',
  'kazaYeri.tarih': '2025-06-14', 'kazaYeri.saat': '18:35', 'kazaYeri.caddeSokak': 'Atatürk Bulvarı', 'kazaYeri.noKmMevki': '120', 'kazaYeri.adres': 'Atatürk Bulvarı No: 120', 'kazaYeri.istikametinden': 'Kızılay', 'kazaYeri.istikametine': 'Ulus',
  'kazaYeri.onunde': 'Opera Meydanı', 'kazaYeri.tamAdres': 'Atatürk Bulvarı No: 120, Çankaya / Ankara', 'istatistik.saatler.olay': '18:35', 'istatistik.saatler.incelemeBaslama': '19:20',
  'istatistik.saatler.ambulans': '18:52', 'kazaYeri.azamiHiz': 50,
  // İstatistik ve Risk modülü: KGM kesimi ve kesim kaza verisi (kurgusal sayılar)
  'istatistik.yolKesimNo': '750-09.0', 'istatistik.risk.kgmKaraNokta': 'TALEP CEVAPSIZ BIRAKILDI', 'istatistik.risk.kgmKaraNoktaBelge': 'KGM 4. Bölge Müdürlüğüne yazı yazıldı, yanıt bekleniyor',
  'istatistik.risk.donemBaslangic': '2022-01-01', 'istatistik.risk.donemBitis': '2024-12-31', 'istatistik.risk.yilSayisi': 3, 'istatistik.risk.analizUzunlukKm': 1,
  'istatistik.risk.kazaOlumlu': 1, 'istatistik.risk.kazaYaralanmali': 7, 'istatistik.risk.kazaMaddi': 15, 'istatistik.risk.kazaVeriKaynagi': 'EGM / JGK yazısı',
  'istatistik.risk.buKazaDahil': 'Hayır', 'istatistik.risk.yogtElle': 10221, 'istatistik.risk.yogtKaynagi': 'KGM trafik sayımı, kesim 750-09.0', 'istatistik.risk.ebKullan': 'Hayır',
  'istatistik.risk.siddetElle': 4, 'istatistik.risk.degerlendirme': 'Kesim istatistiği bağlam bilgisi olarak değerlendirilmiştir.', 'kazaYeri.azamiHizOnerisi': 40, 'kazaYeri.konum.lat': 39.9255, 'kazaYeri.konum.lon': 32.8597,
}
function varlikMetni(path: string, label: string, i: number, kind: EntityKind): unknown {
  const p = path.split('[].')[1]
  const k = ISIM[(i * 2 + VARLIK_SAYFALARI.findIndex((v) => v.kind === kind) * 3) % ISIM.length]
  const map: Record<string, unknown> = {
    // 5.3 Marka – Renk – Tip kayıt alanları (seçimler listeden gelir)
    'markaRenkTipAyrinti.marka': ['Renault', 'Ford', 'Honda'][i % 3], 'markaRenkTipAyrinti.model': ['Clio', 'Cargo 1846', 'PCX 125'][i % 3], 'markaRenkTipAyrinti.modelYili': [2018, 2015, 2021][i % 3],
    'markaRenkTipAyrinti.versiyon': ['1.5 dCi Touch', '1846T', 'ABS'][i % 3], 'markaRenkTipAyrinti.uretici': ['Oyak Renault', 'Ford Otosan', 'Honda Motor'][i % 3], 'markaRenkTipAyrinti.ticariTanim': ['Clio Hatchback', 'Cargo Çekici', 'PCX'][i % 3],
    'markaRenkTipAyrinti.ruhsatRengi': ['Beyaz', 'Kırmızı', 'Siyah'][i % 3], 'markaRenkTipAyrinti.fiiliRenk': ['Beyaz', 'Kırmızı', 'Siyah'][i % 3], 'markaRenkTipAyrinti.goruntudeAlgilananRenk': ['Açık gri', 'Kırmızı', 'Siyah'][i % 3],
    adi: k, adSoyad: k, tckn: String(10000000146 + i * 1111 + h(kind) % 1000), dogumTarihi: ['1984-03-12', '1991-11-05', '1976-07-21'][i % 3], cinsiyet: i % 2 ? 'Kadın' : 'Erkek',
    boy: [178, 165, 182][i % 3], kilo: [82, 61, 90][i % 3], tenGozRengi: ['Buğday / Kahverengi', 'Beyaz / Yeşil', 'Esmer / Siyah'][i % 3], belgeDurumu: ['Belgesi var', 'Belge yetersiz', 'Belgesi var'][i % 3],
    belgeIlcesi: ['Çankaya', 'Keçiören', 'Yenimahalle'][i % 3], belgeNo: `06-${384920 + i * 77}`, frenSistemleri: 'Hidrolik çift devreli, ABS',
    kazaSonucu: ['Yaralı', 'Hafif yaralı'][i % 2], kurallar: 'Yaya geçidini kullanmadı', kazaOncesiHareket: 'Yolun karşısına geçiyordu', giysi: 'Koyu renk giysi, yansıtıcı yok',
    alkol: '0,00 promil', kusurlar: 'Kontrolsüz karşıya geçiş', meslek: ['Öğretmen', 'Öğrenci'][i % 2], aractaYer: ['Ön yolcu koltuğu', 'Arka sağ koltuk'][i % 2], guvenlikEkipmani: ['Emniyet kemeri takılı', 'Emniyet kemeri takılı değil'][i % 2],
  }
  // v1 araç alanları (yaya alanlarıyla aynı adlılar araçta bunlarla değiştirilir)
  const aracV1: Record<string, unknown> = kind !== 'araclar' ? {} : {
    aracNo: i + 1, plaka: ['06 ABC 123', '34 KLM 456', '06 XY 789'][i % 3], modelYili: [2018, 2015, 2021][i % 3], tescilUlkesi: 'Türkiye', kameraKaydi: ['Araç içi kamera yok', 'Ön kamera kaydı mevcut', 'Kask kamerası yok'][i % 3],
    kullanimSekli: ['Hususi kullanım', 'Ticari yük taşıma', 'Hususi kullanım'][i % 3], kazaOncesiHareket: ['Düz seyir', 'Sola dönüş', 'Düz seyir'][i % 3], frenUzunlugu: [12.4, 18.6, 0][i % 3],
    ilkDarbeBolumu: ['Ön sağ köşe', 'Ön tampon', 'Sol yan'][i % 3], sigortaTuru: 'Zorunlu Mali Sorumluluk (Trafik)', sigortaSirketi: ['Örnek Sigorta A.Ş.', 'Deneme Sigorta A.Ş.', 'Örnek Sigorta A.Ş.'][i % 3], policeNo: `TR-${2026000 + i * 17}`,
    sigortaBitis: ['2026-12-31', '2027-03-15', '2026-09-30'][i % 3], etkenAksamlar: 'Tespit edilmedi', hasarDerecesi: ['Orta hasarlı', 'Hafif hasarlı', 'Ağır hasarlı'][i % 3], yakitCinsi: ['Dizel', 'Dizel', 'Benzin'][i % 3],
    lastikDurumu: 'Normal', lastikDisDerinligi: ['Yaz lastiği, 5 mm', 'Kış lastiği, 7 mm', '3 mm'][i % 3], camDurumu: 'Sağlam', dikizAynaDurumu: 'Sağlam', firmaIsletme: ['Yok (hususi)', 'Örnek Nakliyat Ltd. Şti.', 'Yok (hususi)'][i % 3], kazaSonrasiKonum: ['Kavşak içinde', 'Sağ şeritte', 'Kaldırım kenarında'][i % 3],
  }
  return aracV1[p] ?? map[p] ?? `Örnek: ${label.replace(/^[\d.\- ]+/, '')} (${i + 1})`
}

function doldur(): CaseData {
  const c = newCase('2.0.0', 'paket') as unknown as Record<string, unknown>
  for (const f of dosyaAlanlari()) {
    let v: unknown = SABIT[f.path]
    if (v === undefined && f.path.startsWith('taraflar.')) v = TARAF[f.label.trim()] ?? `Örnek ${f.label}`
    if (v === undefined && f.options.length) v = sec(f.options, f.path)
    if (v === undefined && f.path === 'bilirkisi.ad') v = sec(listItems('bil-list-c2-c6724'), 'personel') || 'Örnek Bilirkişi'
    if (v === undefined && f.path === 'dosya.mahkemeAdi') v = listItems('mahkeme').find((m) => /ASLİYE CEZA/i.test(m)) ?? 'ASLİYE CEZA MAHKEMESİ' // dosya türü ceza
    if (v === undefined) v = `Örnek: ${f.label.replace(/^[\d.\- ]+/, '')}`
    setPath(c, f.path, v)
  }
  for (const vs of VARLIK_SAYFALARI) {
    const arr: Record<string, unknown>[] = Array.from({ length: ADET[vs.kind] }, () => ({}))
    for (const f of varlikAlanlari(vs.kind)) arr.forEach((ent, i) => setPath(ent, f.path.split('[].')[1], f.options.length ? sec(f.options, f.path, i) : varlikMetni(f.path, f.label, i, vs.kind)))
    c[vs.kind] = arr
  }
  const cd = normalizeCase(c as unknown as CaseData)
  // Kartlar: etkin (taslak olmayan) kartlar; derece / inceleme durumu dağıtılarak karışık sonuçlar
  const defs = effectiveFactors(DEFAULT_SETTINGS).filter((d) => !d.draft)
  const profiller = effectiveProfiles(DEFAULT_SETTINGS)
  /** Kartın kural profilinde tanımlı (boş olmayan) inceleme durumları — "kural tanımsız" sonuç üretmesin */
  const tanimli = (profil: string) => INCELEME_DURUMLARI.filter((x) => { const m = profiller.get(profil)?.mapping; return m && m[x] !== undefined && m[x] !== '' })
  const sorumlu = listItems('sorumlu'), hakim = listItems('hakim-savci-tespit'), yontem = listItems('tespit-yontemi'), dogrulama = listItems('tespit-dogrulama')
  const entries: FactorEntry[] = []
  defs.forEach((d, n) => {
    const kind = d.perEntity ? VARLIK_SAYFALARI.find((v) => v.factorKind === d.perEntity)!.kind : null
    const adet = kind ? ADET[kind] : 1
    for (let i = 0; i < adet; i++) {
      const idx = kind ? i : null
      const ortak = { muteala: `${d.title.replace(/^[\d. ]+/, '')} yönünden yapılan incelemede dosya kapsamındaki deliller değerlendirilmiştir${kind ? ` (${i + 1}. ${kind === 'araclar' ? 'araç' : kind === 'suruculer' ? 'sürücü' : kind === 'yayalar' ? 'yaya' : 'yolcu'})` : ''}.`,
        sorumlu: sec(sorumlu, d.id, i) || null, hakimSavciTespit: sec(hakim, d.id, i) || null }
      if (d.template === 'st02' && d.st02) {
        const st = d.st02
        const dereceler = st.dereceler.map((x) => x.ad)
        const vs = d.valueSource as { kind: string }
        entries.push({ factorId: d.id, entityIndex: idx, incelemeDurumu: '', tespit: { yontemler: [], puanlar: [] }, ...ortak,
          st02: { derece: dereceler[(n + i) % dereceler.length] ?? 'Bağ yok', sinif: vs.kind === 'input' ? undefined : sec(st.siniflar.map((s) => s.ad || s.kod), d.id, i),
            // Excel bloğunda liste yoksa (ör. 2.23.3 Düz Yol inceleme durumu, çoğu blokta tedbir) elle yazılmış değer — sistem elle girişi destekler
            incelemeDurumu: st.incelemeDurumlari[(n + i) % Math.max(1, st.incelemeDurumlari.length)]?.metin || 'Tespit edildi',
            somutTespitler: (() => { const x = st.somutTespitler.slice((n + i) % Math.max(1, st.somutTespitler.length)).slice(0, 2).map((y) => y.metin).filter(Boolean); return x.length ? x : [`${baslik(d)} olay yerinde tespit edildi`] })(),
            tedbirler: (() => { const x = st.tedbirler.filter((y) => y.metin).slice(0, 1).map((y) => y.metin); return x.length ? x : [TEDBIR[(n + i) % TEDBIR.length]] })(),
            delilKodlari: (() => { const x = st.delilKodlama.slice(0, 2).map((y) => y.kod || y.alan).filter(Boolean); return x.length ? x : ['D-001 / FOT-01', 'D-002 / TUT-01'] })() } })
      } else {
        const vs = d.valueSource as { kind: string }
        const dereceli = profiller.get(d.statusProfile)?.input === 'nedensellikDerecesi', DERECELER = listItems('st02-derece').map(String)
        const secenek = dereceli ? INCELEME_DURUMLARI : tanimli(d.statusProfile).length ? tanimli(d.statusProfile) : INCELEME_DURUMLARI
        const e: FactorEntry = { factorId: d.id, entityIndex: idx, incelemeDurumu: secenek[(n + i) % secenek.length], ...ortak,
          tespit: { yontemler: [sec(yontem, d.id, i), sec(yontem, d.id, i + 1)].filter((x, j, a) => x && a.indexOf(x) === j), delilKodu: `D-${String(100 + n).padStart(3, '0')}`, puanlar: [], dogrulama: sec(dogrulama, d.id, i) || null } }
        // Durumu nedensellik derecesinin belirlediği kartlar (22.12.2026); bulguyla çelişmeyen derece
        if (dereceli) e.st02 = { derece: ['Aranmadı', 'Belirsiz'].includes(String(e.incelemeDurumu)) ? 'Belirlenemedi' : DERECELER[(n + i) % DERECELER.length], somutTespitler: [`${baslik(d)} dosyada incelendi`], tedbirler: [TEDBIR[(n + i) % TEDBIR.length]] }
        if (vs.kind === 'cardSelect') e.selectedValue = sec(d.options.map((o) => o.label.trim()), d.id, i) || `${baslik(d)}: dosyadaki tespit`
        entries.push(e)
      }
    }
  })
  cd.factorEntries = entries
  // Normatif: tüm listeler, tüm maddeler cevaplı
  const DONGU: NormatifCevap[] = ['Evet', 'Hayır', 'Evet', 'Belirsiz', 'Hayır', 'Aranmadı']
  const kayit = (listeId: string, n: number, extra: Partial<NormatifKayit> = {}): NormatifKayit => {
    const l = NORMATIF.listeler.find((x) => x.id === listeId)!
    const cevaplar: Record<string, NormatifCevap> = {}, seviyeler: Record<string, number> = {}
    l.maddeler.filter((m) => !m.baslik).forEach((m, j) => { cevaplar[m.key] = DONGU[(j + n) % DONGU.length]; if (l.tur === 'olcekli') seviyeler[m.key] = ((j + n) % 5) + 1 })
    return { cevaplar, ...(l.tur === 'olcekli' ? { seviyeler } : {}), ...(l.kd ? { kd: NORMATIF.kusurDegerleri[(n * 5 + 4) % NORMATIF.kusurDegerleri.length] } : {}),
      mutalaa: `${l.ad} yönünden yapılan değerlendirmede kurala aykırı hareketler yukarıda gösterilmiştir.`, ...extra }
  }
  const veri = (ids: string[], n: number, extra: (id: string) => Partial<NormatifKayit> = () => ({})): NormatifVeri => ({ listeler: ids, kayit: Object.fromEntries(ids.map((id) => [id, kayit(id, n, extra(id))])) })
  const surucuSet = [['srnk-4', 'prkn'], ['srnk-2', 'mtsklt-hareket', 'mtsklt-ekipman'], ['srnk-1', 'srnk-5']]
  // Hız: motosiklet / park listelerinde araç hızı, sürücü setlerinde kaza yeri hızı (her listede açıkça yazılı)
  cd.suruculer.forEach((s, i) => { (s as Record<string, unknown>).normatif = veri(surucuSet[i % 3], i, (id) => ({ hiz: id.startsWith('mtsklt') || id === 'prkn' ? [30, 60, 95][i % 3] : 50 })) })
  cd.yayalar.forEach((y, i) => { (y as Record<string, unknown>).normatif = veri(['yynk'], i) })
  cd.yolcular.forEach((y, i) => { (y as Record<string, unknown>).normatif = veri(['ylc'], i) })
  // Görüş – Fren izi – Hız: 1.–2. sürücü Excel örnek satırları (Sürücü Analizi 5–6), 3. sürücü yokuş aşağı, durma mesafesi görüşü aşan örnek
  const gfhGirdi = [
    // μ yazılmaz: sistem araç cinsi × yol yüzeyinden belirler (Islak: otomobil 0,50 · kamyon 0,40 · motosiklet 0,40)
    { gorusMesafesi: 50, frenIzi: 12, tepkiSuresi: 1.5, egim: 0, kameraMesafe: 7.5, kameraSure: 3.6 },
    { gorusMesafesi: 60, frenIzi: 10, tepkiSuresi: 1.5, egim: 0, kameraMesafe: 8.5, kameraSure: 4.11 },
    { gorusMesafesi: 35, frenIzi: 28, tepkiSuresi: 1.2, egim: -4, kameraMesafe: 18, kameraSure: 0.9 },
  ]
  const gfhInceleme = (i: number) => ({
    muDayanak: ['Islak asfalt; lastik diş derinliği yeterli', 'Islak asfalt; ağır vasıta, yüklü', 'Islak asfalt; motosiklet, ABS yok'][i],
    tepkiDayanak: ['Genel kabul 1,5 sn (beklenmeyen tehlike)', 'Genel kabul 1,5 sn', 'Tehlike önceden görülebilir: 1,2 sn'][i],
    egimDayanak: ['Keşifte dijital eğim ölçer: %0', 'Proje profili: düz kesim', 'Keşif ölçümü: %4 yokuş aşağı (iniş)'][i],
    gorusOlcum: ['Olay yerinde algılama mesafesi ölçüldü', 'Kamera / görüntüden belirlendi', 'Keşif / deneme sürüşüyle'][i],
    kameraDogrulama: ['Doğrulandı', 'Kısmen doğrulandı', 'Doğrulandı'][i],
    kameraNot: ['MOBESE 25 kare/sn; iki yer işareti arası 7,5 m', 'Araç içi kamera; zaman damgası 1 sn çözünürlüklü', 'İşyeri kamerası; kare sayımıyla 0,90 sn'][i],
    frenIziNitelik: ['Etkin frenleme izi (tek evre)', 'Kesintili / kısmi iz', 'Etkin frenleme izi (tek evre)'][i],
    frenIziNot: ['ABS yok; iz kesintisiz, lastikler uygun', 'ABS var; iz kesintili, ölçülen uzunluk alt sınırdır', 'ABS yok; ıslak zeminde düz iz'][i],
    hizKarsilastirma: ['Kamera hızı fren izi hızından düşük: kamera ölçümü frenleme sonrası evreye ait', 'Fren izi hızı kesintili iz nedeniyle alt sınırdır', 'Kamera ve fren izi hızları yakın; görüşe göre azami hız aşılmış'][i],
    degerlendirme: ['Durma mesafesi görüş içinde; algılama ve müdahale olanağı birlikte değerlendirildi', 'Ölçüm verileri sınırlı güvenilirliktedir; sonuç teknik inceleme amaçlıdır', 'Durma mesafesi görüşü aşıyor; tek başına kusur sonucu oluşturmaz, çarpışma geometrisi ayrıca incelendi'][i],
  })
  cd.suruculer.forEach((s, i) => { (s as Record<string, unknown>).gfh = { ...gfhGirdi[i % 3], inceleme: gfhInceleme(i % 3) } })
  // μ tablosunun satır / sütununu belirleyen alanlar: araç cinsi (5.1) ve yol yüzeyi (3.5) / hava durumu (2.3)
  cd.araclar.forEach((a, i) => { Object.assign(a as Record<string, unknown>, { cinsi: ['Otomobil', 'Kamyon', 'Motosiklet'][i % 3], seyirYonu: [265, 85, 180][i % 3], hiz: [62, 48, 35][i % 3] }) }) // seyir yönü / hız: Güneş Etkenliği
  // 5.3 Marka – Renk – Tip: renk / tip araç cinsiyle uyumlu; özet (Grş 1!D118) ayrıntıdan
  cd.araclar.forEach((a, i) => { const r = a as Record<string, unknown>; Object.assign(r.markaRenkTipAyrinti as object, { renk: ['Beyaz', 'Kırmızı', 'Siyah'][i % 3], aracTipiGovdeTipi: ['Hatchback', 'Çekici', 'Motosiklet'][i % 3] }); mrtOzetiniGuncelle(r) })
  cd.yolCevre.yolYuzeyi = 'Islak'; cd.yolCevre.havaDurumu = 'Yağmur'
  // Ayna Görüş Analizi (Veri Girişi › Araçlar): 1. otomobil sola şerit değiştirme (motosiklet), 2. çekici sağa dönüş (bisikletli), 3. motosiklet (R46 kapsamı dışı)
  const I = 'Mevcut — işlevsel, uygun ayarlı', Y = 'Yok'
  const aynaOrnek = [
    { kategori: KATEGORI_AD('M1'), ilkTescil: '2019-05-14', direksiyon: 'Solda', genislik: 1.8, uzunluk: 4.5, gozYan: 0.4, gozOn: 2.1, gozYukseklik: 1.15, pencereAlt: 0.95, aSutunuYon: 30, aSutunuAci: 6,
      s1: I, s2Sol: Y, s2Sag: Y, s3Sol: I, s3Sag: I, s4Sol: Y, s4Sag: Y, s5Sol: Y, s5Sag: Y, s6: Y, cms: 'Yok', bsis: 'Yok', mois: 'Yok',
      hedef: '3. Araç (motosiklet)', hedefTur: 'Motosiklet', manevra: 'Sol şerit değişimi', x0: -8, y0: 3, vx: 20, vy: 0, hedefYukseklik: 1.5, pencere: 3,
      x0Min: -10, x0Max: -6, y0Min: 2.5, y0Max: 3.5, vxMin: 15, vxMax: 25, veriKaynagi: 'Kamera / görüntü', not: 'Motosikletin konumu MOBESE görüntüsünden kare sayımıyla belirlendi.' },
    { kategori: KATEGORI_AD('N3'), ilkTescil: '2016-09-01', direksiyon: 'Solda', genislik: 2.55, uzunluk: 16.5, gozYan: 0.6, gozOn: 1.2, gozYukseklik: 2.4, pencereAlt: 1.9, aSutunuYon: -35, aSutunuAci: 8,
      s1: Y, s2Sol: I, s2Sag: I, s3Sol: Y, s3Sag: Y, s4Sol: I, s4Sag: 'Mevcut — ayarı yetersiz / görüş alanı dışına yönelmiş', s5Sol: Y, s5Sag: 'Kırık / çatlak / görüntü bozuk', s6: I, cms: 'Yok', bsis: 'Yok', mois: 'Belirlenemedi',
      hedef: 'Bisikletli (1. Yaya kaydı)', hedefTur: 'Bisikletli', manevra: 'Sağa dönüş', x0: -1, y0: -2.85, vx: 5, vy: 0, hedefYukseklik: 1.7, pencere: 3,
      x0Min: -1.5, x0Max: -0.5, y0Min: -3.2, y0Max: -2.5, vxMin: 3, vxMax: 8, veriKaynagi: 'Keşif / ölçüm', not: 'Sağ yakın alan aynası olay yerinde kırık bulundu; kaza öncesi durumu fotoğraflarla doğrulanmalı.' },
    { kategori: KATEGORI_AD('L'), ilkTescil: '2021', direksiyon: 'Solda', genislik: 0.8, uzunluk: 2.1, gozYan: 0.4, gozOn: 0.9, gozYukseklik: 1.6, pencereAlt: 0, aSutunuYon: 0, aSutunuAci: 0,
      s1: Y, s2Sol: Y, s2Sag: Y, s3Sol: Y, s3Sag: Y, s4Sol: Y, s4Sag: Y, s5Sol: Y, s5Sag: Y, s6: Y, cms: 'Yok', bsis: 'Yok', mois: 'Yok',
      hedef: '1. Araç (otomobil)', hedefTur: 'Araç', manevra: 'Düz seyir', x0: 6, y0: -3, vx: -20, vy: 0, hedefYukseklik: 1.4, pencere: 3,
      x0Min: 5, x0Max: 7, y0Min: -3.5, y0Max: -2.5, vxMin: -25, vxMax: -15, veriKaynagi: 'Tanık / beyan', not: 'Motosiklet R46 kapsamı dışında; değerlendirme bilgi amaçlıdır.' },
  ]
  cd.araclar.forEach((a, i) => { (a as Record<string, unknown>).ayna = aynaOrnek[i % 3] })
  // Kavşak Analizi: dört kollu ışıklı kavşak (Atatürk Bulvarı ana yol), 2. araç sarıda ikilem bölgesinde, kırmızıda giriş
  cd.modules.kavsak = {
    kollar: [
      { ad: 'Atatürk Bulvarı (güney)', yon: 180, yolTuru: 'Ana yol (işaretle belirlenmiş)', bolunmus: 'Evet', kontrol: 'Işık', flasor: 'Sarı' },
      { ad: 'Kumrular Caddesi (doğu)', yon: 90, yolTuru: 'Tali yol', bolunmus: 'Hayır', kontrol: 'Işık', flasor: 'Kırmızı' },
      { ad: 'Atatürk Bulvarı (kuzey)', yon: 0, yolTuru: 'Ana yol (işaretle belirlenmiş)', bolunmus: 'Evet', kontrol: 'Işık', flasor: 'Sarı' },
      { ad: 'Ziya Gökalp Caddesi (batı)', yon: 270, yolTuru: 'Tali yol', bolunmus: 'Hayır', kontrol: 'Işık', flasor: 'Kırmızı' },
    ],
    donel: 'Hayır', isikDurumu: 'Normal çalışıyor', tikaniklik: 'Hayır', anaYolSerit: 4, ciftKonum: 'Sağdan',
    sinyal: { sari: 3, tumKirmizi: 1, W: 20, egim: 0, hiz: 50, kaynak: 'Belediye faz planı' },
    inceleme: { olcumYontemi: 'Keşifte lazer metre ile ölçüldü; kroki ölçekli plana işlendi', gorusEngeli: 'Güneydoğu köşesinde reklam panosu; karar noktası kenar çizgisinden 4,4 m geride', sinyalKaynakNotu: 'Büyükşehir Belediyesi faz planı (sarı 3 s, tüm kırmızı 1 s); MOBESE kaydıyla doğrulandı', degerlendirme: 'Geçiş hakkı, görüş ve sinyal süreleri birlikte değerlendirildi' },
  }
  const kavsakArac = [
    { kol: 1, hareket: 'Düz', isik: 'Yeşil', gorevliIsareti: 'Görevli yok', sariMesafe: 70, girisZamani: 0.5, gorusMesafesi: 40, ucgenGorus: 90, gecisUstunlugu: 'Hayır', rayli: 'Hayır' },
    { kol: 2, hareket: 'Düz', isik: 'Sarı', gorevliIsareti: 'Görevli yok', sariMesafe: 44, girisZamani: 3.4, gorusMesafesi: 30, ucgenGorus: 60, gecisUstunlugu: 'Hayır', rayli: 'Hayır' },
    { kol: 3, hareket: 'Sola dönüş', isik: 'Yeşil', gorevliIsareti: 'Görevli yok', sariMesafe: 25, girisZamani: 1.2, gorusMesafesi: 35, ucgenGorus: 75, gecisUstunlugu: 'Hayır', rayli: 'Hayır' },
  ]
  cd.araclar.forEach((a, i) => { (a as Record<string, unknown>).kavsak = kavsakArac[i % 3] })
  cd.yayalar.forEach((y, i) => { (y as Record<string, unknown>).kavsak = { kol: [4, 2, 1][i % 3], isik: ['Yaya yeşil', 'Yaya kırmızı', 'Işık yok'][i % 3], gecitte: ['Evet', 'Hayır', 'Evet'][i % 3] } })
  // Veri girişinde "etkili olabilir" işaretleri (kartlarda / bölüm sayfalarında uyarı)
  cd.etkili = ['yolCevre.gunDurumu', 'yolCevre.havaDurumu', 'suruculer[0].alkol', 'suruculer[2].gfh.gorusMesafesi', 'suruculer[1].psikoFizikselSuphe', 'araclar[0].cinsi', 'yayalar[1].kazaSonucu']
  cd.normatif = veri(NORMATIF.listeler.filter((l) => l.kapsam === 'dosya').map((l) => l.id), 0, (id) => ({ sorumluKurum: 'Çankaya Belediyesi', ...(NORMATIF.listeler.find((l) => l.id === id)!.bant.tur === 'hiz' ? { hiz: 50 } : {}) }))
  // İz Analizi: her iz türünden bir kayıt; uygulanabilir tüm alanlar dolu (hesaplı türler literatür örnekleri S1–S6)
  const kaynak = (i: number) => ({ kaynakBelge: ['Kroki', 'Kaza tespit tutanağı', 'Fotoğraf', 'Keşif', 'Bilirkişi ölçümü'][i % 5], kaynakRef: `Ek-${i + 1} / sayfa ${(i % 3) + 1}`, olcumYontemi: ['Şerit metre', 'Tekerlekli metre', 'Ölçekli kroki', 'Fotogrametri'][i % 4], guven: ['Yüksek', 'Orta', 'Düşük'][i % 3], poiMesafe: [3.2, 0.5, 6.8, 12.5, 1.4][i % 5], referans: ['ÇN', 'Sağ kenar çizgisi', 'Elektrik direği E-14'][i % 3], ekIds: [`ek-ornek-${i + 1}`], not: `Örnek iz kaydı ${i + 1}` })
  const izler: IzKaydi[] = [
    { id: 'iz-ornek-1', tur: 'savrulma', sahipTur: 'arac', sahipNo: 1, kiris: { deger: 20, min: 19.9, max: 20.1 }, ortaOrdinat: { deger: 1, min: 0.98, max: 1.02 }, izGenisligi: 1.5, izTarafi: 'dis', dever: 2, kirisBastan: 'evet', frenUygulaniyor: 'hayir', mu: { deger: 0.5 } },
    { id: 'iz-ornek-2', tur: 'fren-bilesik', sahipTur: 'arac', sahipNo: 2, bolumler: [{ uzunluk: { deger: 12 }, kosulId: 'islak' }, { uzunluk: { deger: 8 }, mu: { deger: 0.4 } }], egim: -2, vSon: { deger: 0 }, vSonKaynak: 'Araç iz sonunda durdu (kroki)', mu: { deger: 0.45, min: 0.4, max: 0.5 } },
    { id: 'iz-ornek-3', tur: 'fren-kesintili', sahipTur: 'arac', sahipNo: 2, bolumler: [{ uzunluk: { deger: 6 } }, { uzunluk: { deger: 2 }, frenVar: false }, { uzunluk: { deger: 7 } }], egim: 0, vSon: { min: 15, max: 20 }, vSonKaynak: 'Çarpma sonrası sürüklenmeden (4. kayıt)', mu: { deger: 0.4 } },
    { id: 'iz-ornek-4', tur: 'abs', sahipTur: 'arac', sahipNo: 1, uzunluk: { deger: 18 }, egim: 0, vSon: { deger: 0 }, vSonKaynak: 'Durdu', mu: { deger: 0.5 }, izBaslangiciBelirsiz: 'hayir' },
    { id: 'iz-ornek-5', tur: 'carpma-sonrasi', sahipTur: 'arac', sahipNo: 2, uzunluk: { deger: 15 }, fElle: { min: 0.25, max: 0.45 }, fGerekce: 'Araç dönerek durdu; tekerlekler serbest' },
    { id: 'iz-ornek-6', tur: 'motosiklet-kayma', sahipTur: 'arac', sahipNo: 3, uzunluk: { deger: 25, min: 24.5, max: 25.5 }, motosikletTipi: 'genel', fElle: { min: 0.35, max: 0.61 }, fGerekce: 'Asfalt; Bartlett 2007 aralığı' },
    { id: 'iz-ornek-7', tur: 'yaya-firlatma', sahipTur: 'yaya', sahipNo: 1, firlatma: { min: 19, max: 21 }, yayaZemin: 'asfalt', yayaMu: { min: 0.6, max: 0.7 }, carpismaTipi: 'sarma', yayaGrubu: 'yetiskin' },
    { id: 'iz-ornek-8', tur: 'kazima', sahipTur: 'arac', sahipNo: 1, uzunluk: { deger: 0.6 } },
    { id: 'iz-ornek-9', tur: 'dokuntu', sahipTur: 'belirsiz', sahipNo: 1 },
    { id: 'iz-ornek-10', tur: 'kan-doku', sahipTur: 'yaya', sahipNo: 1 },
  ].map((k, i) => ({ ...kaynak(i), ...k }) as IzKaydi)
  cd.modules['iz-analizi'] = { izler }
  cd.rapor = { bolumler: {}, haricKartlar: [] }
  return cd
}

function yaz(file: string, c: CaseData) {
  const defs = effectiveFactors(DEFAULT_SETTINGS).filter((d) => !d.draft)
  const wb = XLSX.utils.book_new()
  for (const [name, aoa] of Object.entries(caseToSheets(c, defs))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name)
  writeFileSync(file, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }))
}

mkdirSync(OUT, { recursive: true })
const dolu = doldur()
yaz(`${OUT}/SERES_ornek_dolu.xlsx`, dolu)
const bos = normalizeCase({ ...newCase('2.0.0', 'paket'), title: 'Boş SERES veri şablonu', araclar: [{}, {}, {}], suruculer: [{}, {}, {}], yayalar: [{}], yolcular: [{}] } as CaseData)
yaz(`${OUT}/SERES_veri_sablonu_bos.xlsx`, bos)
const sonuc = evaluateAll(dolu, DEFAULT_SETTINGS)
const dur: Record<string, number> = {}
for (const k of sonuc.values()) { const d = k.result.durum || '(boş)'; dur[d] = (dur[d] ?? 0) + 1 }
console.log(`dolu: ${dolu.factorEntries.length} kart girişi, ${dolu.araclar.length} araç / ${dolu.suruculer.length} sürücü / ${dolu.yayalar.length} yaya / ${dolu.yolcular.length} yolcu`)
console.log('durum dağılımı:', JSON.stringify(dur))
if (process.env.DEBUG_TANIMSIZ) for (const k of sonuc.values()) if (!k.result.durumDefined) console.log('TANIMSIZ', k.def.id, k.def.template, k.def.statusProfile, JSON.stringify(k.result.incelemeDurumu))
