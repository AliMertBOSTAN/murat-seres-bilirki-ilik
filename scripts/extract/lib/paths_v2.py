"""Grş 1 (v2, Bil List numaralı şablon) giriş satırları ↔ Dosya (Case) alan yolları.

Yapısal eşleme: metin içermez; etiketler Excel'den ('Bil List') okunur. Aynı anlamdaki alanlar v1 yollarını korur
(ör. kazaYeri.tarih, yolCevre.gunDurumu, araclar[].cinsi) ki v1 kartları ve modüller çalışmaya devam etsin.
Yeni alanlar yeni yollar alır. Excel'de artık bulunmayan v1 alanları `LEGACY_FIELDS` ile korunur.
"""

# Grş 1 v2 satır → (alan yolu, tür, bölüm). Tür: scalar | derived | mirror | arac | surucu | yaya | yolcu
GRS1_V2_ROWS = {
    # Taraflar (etiketler Tanım!C64:F79 setinden; satır 6 = set başlığı)
    6: ("", "header", "taraflar"), 7: ("taraflar.slot1", "scalar", "taraflar"), 8: ("taraflar.slot2", "scalar", "taraflar"),
    9: ("taraflar.slot3", "scalar", "taraflar"), 10: ("taraflar.slot4", "scalar", "taraflar"), 11: ("taraflar.slot5", "scalar", "taraflar"),
    12: ("taraflar.slot6", "scalar", "taraflar"), 13: ("taraflar.slot7", "scalar", "taraflar"), 14: ("taraflar.slot8", "scalar", "taraflar"),
    15: ("taraflar.slot9", "scalar", "taraflar"), 16: ("taraflar.slot10", "scalar", "taraflar"), 17: ("taraflar.slot11", "scalar", "taraflar"),
    18: ("taraflar.slot12", "scalar", "taraflar"),
    19: ("bilirkisi.ad", "scalar", "taraflar"), 20: ("bilirkisi.uzmanlik", "scalar", "taraflar"), 21: ("bilirkisi.sicilNo", "scalar", "taraflar"),
    22: ("gorevlendirme.incelemeTuru", "scalar", "taraflar"), 23: ("gorevlendirme.dayanak", "scalar", "taraflar"),
    24: ("gorevlendirme.konu", "scalar", "taraflar"), 25: ("gorevlendirme.sorular", "scalar", "taraflar"),
    # 1.x Kaza yer ve zamanı
    27: ("kazaYeri.tarih", "scalar", "yer-zaman"), 28: ("kazaYeri.haftaninGunu", "derived", "yer-zaman"), 29: ("kazaYeri.saat", "scalar", "yer-zaman"),
    30: ("dosya.il", "scalar", "yer-zaman"), 31: ("dosya.ilce", "scalar", "yer-zaman"), 32: ("kazaYeri.mahalle", "scalar", "yer-zaman"), 33: ("kazaYeri.adres", "scalar", "yer-zaman"),
    34: ("kazaYeri.daireNo", "scalar", "yer-zaman"), 35: ("kazaYeri.istikametinden", "scalar", "yer-zaman"), 36: ("kazaYeri.istikametine", "scalar", "yer-zaman"),
    37: ("kazaYeri.onunde", "scalar", "yer-zaman"), 38: ("kazaYeri.tamAdres", "scalar", "yer-zaman"),
    39: ("istatistik.saatler.olay", "scalar", "yer-zaman"), 40: ("istatistik.saatler.incelemeBaslama", "scalar", "yer-zaman"),
    41: ("istatistik.saatler.ambulans", "scalar", "yer-zaman"), 42: ("istatistik.saatler.ihbar", "scalar", "yer-zaman"),
    # 2.x Gün / saat / hava
    44: ("yolCevre.gunDurumu", "scalar", "yol-cevre"), 45: ("kazaYeri.saat", "mirror", "yol-cevre"), 46: ("yolCevre.havaDurumu", "scalar", "yol-cevre"),
    # 3.x Yol elemanları (ST-02)
    47: ("yolCevre.yolSinifi", "scalar", "yol-cevre"), 48: ("yolCevre.akisYonu", "scalar", "yol-cevre"), 49: ("yolCevre.yolTipi", "scalar", "yol-cevre"),
    50: ("yolCevre.kaplamaTipi", "scalar", "yol-cevre"), 51: ("yolCevre.yolYuzeyi", "scalar", "yol-cevre"), 52: ("yolCevre.yolYuzeyHatalari", "scalar", "yol-cevre"),
    53: ("yolCevre.yerinKonumu", "scalar", "yol-cevre"), 54: ("yolCevre.cevreOzelligi", "scalar", "yol-cevre"), 55: ("yolCevre.seritSayisi", "scalar", "yol-cevre"),
    56: ("yolEkipman.yolSeritCizgisi", "scalar", "yol-cevre"), 57: ("yolCevre.platform", "scalar", "yol-cevre"), 58: ("yolCevre.yolElemanlari", "scalar", "yol-cevre"),
    59: ("guzergah.yatay", "scalar", "yol-cevre"), 60: ("guzergah.dikey", "scalar", "yol-cevre"), 61: ("yolCevre.kazaYeriIsaretleme", "scalar", "yol-cevre"),
    62: ("yolCevre.isikliSesliUyari", "scalar", "yol-cevre"), 63: ("yolCevre.korNokta", "scalar", "yol-cevre"), 64: ("yolCevre.yoldaCalisma", "scalar", "yol-cevre"),
    65: ("yolCevre.yoldaCalismaIsaretleme", "scalar", "yol-cevre"), 66: ("yolCevre.gecitOzellikleri", "scalar", "yol-cevre"), 67: ("yolCevre.aydinlatma", "scalar", "yol-cevre"),
    68: ("yolCevre.cevreDiger", "scalar", "yol-cevre"), 69: ("yolCevre.yolunOzelligi", "scalar", "yol-cevre"), 70: ("yolCevre.yolunYapiOzelligi", "scalar", "yol-cevre"),
    71: ("guzergah.yatayDikey", "scalar", "yol-cevre"), 72: ("yolCevre.kesitselDuzen", "scalar", "yol-cevre"), 73: ("yolCevre.duzYol", "scalar", "yol-cevre"),
    74: ("yolCevre.egimliYol", "scalar", "yol-cevre"), 75: ("yolCevre.isikliKontrolluAlan", "scalar", "yol-cevre"), 76: ("yolCevre.virajliYol", "scalar", "yol-cevre"),
    77: ("yolCevre.digerKarakteristik", "scalar", "yol-cevre"), 78: ("yolCevre.hizRejimi", "scalar", "yol-cevre"), 79: ("yolEkipman.trafikIsaretLevhasi", "scalar", "yol-cevre"),
    80: ("yolEkipman.yatayIsaretleme", "scalar", "yol-cevre"), 81: ("yolCevre.kavsak", "scalar", "yol-cevre"), 82: ("yolCevre.gorusMesafesi", "scalar", "yol-cevre"),
    83: ("yolCevre.drenaj", "scalar", "yol-cevre"), 84: ("yolCevre.yolKenariGuvenlik", "scalar", "yol-cevre"), 85: ("yolCevre.geciciDurum", "scalar", "yol-cevre"),
    86: ("yolCevre.olcuReferans", "scalar", "yol-cevre"), 87: ("yolCevre.veriYeterliligi", "scalar", "yol-cevre"),
    # 4.x Sürücüler (D / H / K)
    90: ("suruculer[].adi", "surucu", "suruculer"), 91: ("suruculer[].tckn", "surucu", "suruculer"), 92: ("suruculer[].dogumTarihi", "surucu", "suruculer"),
    93: ("suruculer[].cinsiyet", "surucu", "suruculer"), 94: ("suruculer[].boy", "surucu", "suruculer"), 95: ("suruculer[].kilo", "surucu", "suruculer"),
    96: ("suruculer[].tenGozRengi", "surucu", "suruculer"), 97: ("suruculer[].belgeDurumu", "surucu", "suruculer"), 98: ("suruculer[].belgeIli", "surucu", "suruculer"),
    99: ("suruculer[].belgeIlcesi", "surucu", "suruculer"), 100: ("suruculer[].belgeNo", "surucu", "suruculer"), 101: ("suruculer[].ogrenim", "surucu", "suruculer"),
    102: ("suruculer[].adaylik", "surucu", "suruculer"), 103: ("suruculer[].kazaSonucu", "surucu", "suruculer"), 104: ("suruculer[].alkol", "surucu", "suruculer"),
    105: ("suruculer[].psikoFizikselSuphe", "surucu", "suruculer"), 106: ("suruculer[].koruyucuTertibat", "surucu", "suruculer"), 107: ("suruculer[].ozelTertibat", "surucu", "suruculer"),
    108: ("suruculer[].egitim", "surucu", "suruculer"), 109: ("suruculer[].meslek", "surucu", "suruculer"),
    # 5.x Araçlar (D / G / K)
    116: ("araclar[].cinsi", "arac", "araclar"), 117: ("araclar[].motorGucu", "arac", "araclar"), 118: ("araclar[].markaRenkTip", "arac", "araclar"),
    119: ("araclar[].kullanimAmaci", "arac", "araclar"), 120: ("araclar[].fenniMuayeneBitis", "arac", "araclar"), 121: ("araclar[].sahibi", "arac", "araclar"),
    122: ("araclar[].emniyetKemeri", "arac", "araclar"), 123: ("araclar[].yolcuAdedi", "arac", "araclar"), 124: ("araclar[].ozelTertibat", "arac", "araclar"),
    125: ("araclar[].istihapAsimi", "arac", "araclar"), 126: ("araclar[].gabariYukleme", "arac", "araclar"), 127: ("araclar[].zorunluTrafikSigortasi", "arac", "araclar"),
    128: ("araclar[].kasko", "arac", "araclar"), 129: ("araclar[].ihtiyariMaliSorumluluk", "arac", "araclar"), 130: ("araclar[].koltukFerdiKaza", "arac", "araclar"),
    131: ("araclar[].tasimacilikYukSigortasi", "arac", "araclar"), 132: ("araclar[].tehlikeliMaddeSigortasi", "arac", "araclar"), 133: ("araclar[].yesilKart", "arac", "araclar"),
    134: ("araclar[].sinirSigortasi", "arac", "araclar"), 135: ("araclar[].guvenceHesabi", "arac", "araclar"), 136: ("araclar[].hasarEkspertizKayitlari", "arac", "araclar"),
    137: ("araclar[].onarimGecmisi", "arac", "araclar"), 138: ("araclar[].teknikGecmis", "arac", "araclar"), 139: ("araclar[].veriCeliskileri", "arac", "araclar"),
    140: ("araclar[].bulgularAktarimi", "arac", "araclar"), 141: ("araclar[].yukDegeri", "arac", "araclar"), 142: ("araclar[].yukCinsi", "arac", "araclar"),
    143: ("araclar[].yukSonHali", "arac", "araclar"), 144: ("araclar[].avadanlik", "arac", "araclar"), 145: ("araclar[].yetkiBelgesi", "arac", "araclar"),
    146: ("araclar[].bakim", "arac", "araclar"), 147: ("araclar[].servisRehber", "arac", "araclar"), 148: ("araclar[].eskortluk", "arac", "araclar"),
    149: ("araclar[].farSisAydinlatma", "arac", "araclar"), 150: ("araclar[].parkFrenLambalari", "arac", "araclar"), 151: ("araclar[].sinyalLambalari", "arac", "araclar"),
    152: ("araclar[].camFilmi", "arac", "araclar"), 153: ("araclar[].amortisorMakas", "arac", "araclar"), 154: ("araclar[].direksiyonRot", "arac", "araclar"),
    155: ("araclar[].frenSistemleri", "arac", "araclar"),
    # 6.x Yayalar
    162: ("yayalar[].adSoyad", "yaya", "yayalar"), 163: ("yayalar[].tckn", "yaya", "yayalar"), 164: ("yayalar[].dogumTarihi", "yaya", "yayalar"),
    165: ("yayalar[].cinsiyet", "yaya", "yayalar"), 166: ("yayalar[].kazaSonucu", "yaya", "yayalar"), 167: ("yayalar[].kurallar", "yaya", "yayalar"),
    168: ("yayalar[].kazaOncesiHareket", "yaya", "yayalar"), 169: ("yayalar[].giysi", "yaya", "yayalar"), 170: ("yayalar[].alkol", "yaya", "yayalar"),
    171: ("yayalar[].kusurlar", "yaya", "yayalar"), 172: ("yayalar[].meslek", "yaya", "yayalar"),
    # 7.x Yolcular
    178: ("yolcular[].adSoyad", "yolcu", "yolcular"), 179: ("yolcular[].tckn", "yolcu", "yolcular"), 180: ("yolcular[].dogumTarihi", "yolcu", "yolcular"),
    181: ("yolcular[].kazaSonucu", "yolcu", "yolcular"), 182: ("yolcular[].kurallar", "yolcu", "yolcular"), 183: ("yolcular[].aractaYer", "yolcu", "yolcular"),
    184: ("yolcular[].guvenlikEkipmani", "yolcu", "yolcular"), 185: ("yolcular[].kusurlar", "yolcu", "yolcular"), 186: ("yolcular[].meslek", "yolcu", "yolcular"),
}

# Varlık sütunları (Excel'deki fiilî düzen: sürücü D/H/K, araç D/G/K; yaya/yolcu için örnek veri yok → D/H/K)
ENTITY_COLS_V2 = {"surucu": ["D", "H", "K"], "arac": ["D", "G", "K"], "yaya": ["D", "H", "K"], "yolcu": ["D", "H", "K"]}

# Bölüm başlıkları ve satır aralıkları (Grş 1 v2)
SECTIONS_V2 = [
    {"id": "taraflar", "title": "Taraflar ve Görevlendirme", "rows": list(range(6, 26)), "headerRow": None},
    {"id": "yer-zaman", "title": "1. Kaza Yer ve Zamanı", "rows": list(range(27, 44)), "headerRow": 26},
    {"id": "yol-cevre", "title": "2–3. Gün, Hava ve Yol Elemanları", "rows": list(range(44, 89)), "headerRow": None},
    {"id": "suruculer", "title": "4. Sürücüler", "rows": list(range(90, 115)), "headerRow": 89},
    {"id": "araclar", "title": "5. Araçlar", "rows": list(range(116, 161)), "headerRow": 115},
    {"id": "yayalar", "title": "6. Yayalar", "rows": list(range(162, 177)), "headerRow": 161},
    {"id": "yolcular", "title": "7. Yolcular", "rows": list(range(178, 193)), "headerRow": 177},
]

# Yeni Excel'de bulunmayan v1 alanları: (yol, bölüm, v1 Grş 1 satırı). Etiketleri v1 input-fields'tan alınır.
LEGACY_FIELDS = [
    ("kazaYeri.yerlesim", "yer-zaman", 38), ("kazaYeri.azamiHiz", "yer-zaman", 39), ("kazaYeri.azamiHizOnerisi", "yer-zaman", 40),
    ("yolCevre.yatayDikeyEgim", "yol-cevre", 54), ("yolEkipman.otoKorkuluk", "yol-cevre", 75), ("yolEkipman.yayaYolu", "yol-cevre", 76), ("yolEkipman.emniyetSeridi", "yol-cevre", 77),
    ("yolEkipman.isikliSesliIsaret", "yol-cevre", 80), ("yolEkipman.yolAydinlatmasi", "yol-cevre", 81), ("yolEkipman.trafikGorevlisi", "yol-cevre", 82), ("yolEkipman.goruseEngelCisim", "yol-cevre", 83),
    ("yolEkipman.yoldaCalisma", "yol-cevre", 85), ("yolEkipman.yoldaCalismaIsaretleme", "yol-cevre", 86), ("yolEkipman.yolSorunu", "yol-cevre", 87), ("yolEkipman.yolSorunuIsaretleme", "yol-cevre", 88),
    ("kaza.olusSekli", "yol-cevre", 89), ("kaza.aracSayisinaGore", "yol-cevre", 90), ("kaza.ilkCarpismaYeri", "yol-cevre", 91), ("kaza.yayaGecidiOzellikleri", "yol-cevre", 92),
    ("kaza.gecitDurumu", "yol-cevre", 93), ("kaza.ilkYardim", "yol-cevre", 94), ("kaza.digerOzellik", "yol-cevre", 95), ("kaza.fotoKameraKayitlari", "yol-cevre", 96),
    ("araclar[].aracNo", "araclar", 100), ("araclar[].plaka", "araclar", 101), ("araclar[].modelYili", "araclar", 102), ("araclar[].tescilUlkesi", "araclar", 103),
    ("araclar[].kameraKaydi", "araclar", 107), ("araclar[].kullanimSekli", "araclar", 108), ("araclar[].kazaOncesiHareket", "araclar", 109), ("araclar[].hiz", "araclar", 110),
    ("araclar[].frenUzunlugu", "araclar", 111), ("araclar[].ilkDarbeBolumu", "araclar", 114), ("araclar[].sigortaTuru", "araclar", 115), ("araclar[].sigortaSirketi", "araclar", 116),
    ("araclar[].policeNo", "araclar", 117), ("araclar[].sigortaBitis", "araclar", 118), ("araclar[].etkenAksamlar", "araclar", 119), ("araclar[].hasarDerecesi", "araclar", 121),
    ("araclar[].yakitCinsi", "araclar", 122), ("araclar[].lastikDurumu", "araclar", 123), ("araclar[].lastikDisDerinligi", "araclar", 124), ("araclar[].camDurumu", "araclar", 125),
    ("araclar[].dikizAynaDurumu", "araclar", 126), ("araclar[].firmaIsletme", "araclar", 129), ("araclar[].kazaSonrasiKonum", "araclar", 132),
    ("yolcular[].adi", "yolcular", 166),
]

GIRIS_CELLS_V2 = {
    "J2": "dosya.firma", "J4": "dosya.raporTuru", "M7": "dosya.personel", "M8": "dosya.il", "M9": "dosya.ilce", "M10": "dosya.mahalle",
    "M11": "dosya.mahkemeNo", "N11": "dosya.mahkemeAdi", "M12": "dosya.dosyaNo", "M13": "dosya.suc",
}
# Dosya türü (taraf etiket seti) yeni Excel'de Grş 1!B1 (1 Ceza, 2 Hukuk, 3 Savcılık, 4 İcra) — Giriş!M11'den ayrıldı.
DOSYA_TURU_CELL = ("Grş 1", "B1")
DOSYA_TURU_MAP = {1: "ceza", 2: "hukuk", 3: "savcilik", 4: "icra"}


def grs1_v2_path(col: str, row: int):
    spec = GRS1_V2_ROWS.get(row)
    if not spec:
        return None
    path, kind, _sec = spec
    if kind == "header" or not path:
        return None
    if kind in ("scalar", "derived", "mirror"):
        return (path, kind, None) if col == "D" else None
    cols = ENTITY_COLS_V2.get(kind, ["D", "H", "K"])
    if col not in cols:
        return None
    idx = cols.index(col)
    return (path.replace("[]", f"[{idx}]"), kind, idx)
