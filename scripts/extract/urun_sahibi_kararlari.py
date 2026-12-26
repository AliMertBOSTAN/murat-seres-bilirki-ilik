"""
Ürün sahibi kararları: Excel'den üretilen içerik üzerinde bilinçli düzeltmeler (Excel'deki hata / karışıklık).
build_content.py sonunda çalışır; tek başına da çalıştırılabilir (`python3 scripts/extract/urun_sahibi_kararlari.py`).
İdempotenttir: aynı içerik üzerinde tekrar çalışması bir şey değiştirmez.

17.12.2026 — 3.1 YOLUN SINIFI / 3.3 YOLUN TİPİ ayrımı
  Excel'de 3.1 sınıf listesi idari sınıflarla (otoyol, devlet yolu…) yol tiplerini (cadde, sokak, bulvar…) karıştırıyordu;
  3.3 tip listesi ise başka sorularla mükerrer maddeler (tek/çift yönlü = 3.2, bölünmüş = 3.24/3.26, çok şeritli = 3.9,
  eğim/viraj = 3.13/3.14/3.25, yüzey = 3.5, aydınlatma = 3.21, yol çalışması = 3.18) ve iki kez "Belirlenemedi" içeriyordu.
  Sınıf = idari sınıf (yolun ait olduğu ağ / sorumlu kurum); Tip = yolun türü (arter, cadde, sokak…).
  Veri Girişi seçenekleri ile ST-02 kartlarının (2.4 / 2.5.1) sınıf listeleri birlikte güncellenir.

18.12.2026 — "D-R Plakası Modeli" (Araç Ek Tespitleri) kartının değer etiketi
  Excel'de bu kartın değer etiketi başka bir kartın başlığıydı ("4.34.2. Çarpışmadan sonra aracın durumu");
  kartın kendi konusuna göre "Plakası / modeli" yapılır.

19.12.2026 — Aynı başlıklı kartların birleştirilmesi (mantık çevresinde)
  - 2.2 SAAT/DAKİKA: ST-02 kopyası içeriksiz taslaktı (yalnız "Aranmadı"); eski şablonlu görünen kart kalır, ST-02 kopyası
    kaldırılır (legacy + birlestigiKart). Veri Girişi'nde saat yalnız Kaza Yer ve Zamanı'nda (ayna alan gösterilmez).
  - YOLUN YÜZEYİ: Excel'de iki ayrı blok (3.5 ve 3.23; tutarsızlık #40) ve iki giriş alanı (yolYuzeyi, yolunOzelligi).
    Tek kart (yolun-yuzeyi) ve tek alan (yolYuzeyi) kalır; ikinci bloğun bulunmayan sınıfları (Kırağılı / donmuş,
    Kirlenmiş / yabancı madde bulunan) ve tamamlayıcı metni birinci karta eklenir. Eski dosyalarda değer ve kart
    kaydı taşınır (src/model/case.ts › normalizeCase).
  - Taslak kopyalar: yolcu "İniş-biniş anındaki hareketler" ve iz "Lastik İmal" ikinci kopyaları kaldırılır.

19.12.2026 — Sürücü belgesi durumu seçenek listesi
  Excel'de serbest metindi; adlandırılmış liste "surucu-belge-durumu" (Ayarlar › Listeler'den düzenlenir) ve alan bu
  listeye bağlanır. Eski serbest değerler normalizeCase'te en yakın seçeneğe çevrilir ("Yeterli Belge" → "Belgesi var").

19.12.2026 — Cinsiyet alanları mevcut cinsiyet listesine bağlanır
  Excel'de yaya cinsiyet hücresinin listesi (grs-1-i137-m137: ERKEK / KADIN / …) sürücü ve yaya cinsiyet alanlarına
  bağlanır; liste Ayarlar › Listeler'den düzenlenir (yönetici değişikliği bu listenin üstüne yazılır).

19.12.2026 — Rapor türü seçenekleri
  Excel listesinde (Tanım!E2:E7) iki tür ile anlamsız 1–4 sayıları vardı. Bilirkişi raporu, uzman görüşü, mahkeme istemi
  ve kolluk istemi kalır; metin kapakta ve sayfa başlığında aynen yazıldığı için resmî yazı diliyle verilir.

19.12.2026 — Mahkeme listesine CUMHURİYET BAŞSAVCILIĞI
  Taraf başlıklarında (Tanımlar.xlsx E24) savcılık sütunu var ama mahkeme listesinde savcılık yoktu; seçilemiyordu.

22.12.2026 — Sürücü / yolcu / yaya durum kuralı ("kisi" profili)
  Excel'de "Belirsiz" ÖZEL İSTEMLİ veriyordu, "Davranış" için kural yoktu (FALSE). Test geri bildirimi: ÖZEL İSTEMLİ
  "Davranış"a atanır; "Belirsiz", yol ve çevre kartlarındaki gibi İNCELENMELİ olur. Excel formülü (excelFormula) kaynak
  bilgisi olarak değişmeden durur.

22.12.2026 — Durumu nedensellik derecesi belirler (sürücü, yolcu, yaya, Araç Ek Tespitleri ve 2.2 Saat / Dakika)
  Excel'de bu kartların durumu İnceleme Durumu'ndan (yeterli / yetersiz / var / yok…) hesaplanıyordu. Ürün sahibi: ST-02
  kartlarındaki gibi nedensellik derecesi belirler (profil "st02"); İnceleme Durumu bulgu olarak kayda, rapora ve hazır
  mütalaaya girer. "Ek dosya hazırla" da ST-02'deki gibi duruma bağlanır. Excel kuralı kaybolmaz: kartın oncekiKural
  alanında durur; bu karardan önce alınmış raporların suretleri onunla değerlendirilir. Eski şablon (legacy) kartlar ve
  diğer taslak bölümler Excel kuralında kalır.

26.12.2026 — Nedensellik derecesine "Aranmadı"
  Olayla illiyet bağına işaret eden bulgu bulunmadığı için araştırılmayan husus: durum ÖZEL İNCELEMELİ (gri). Excel'de yoktu;
  excelFormula kaynak bilgisi olarak değişmeden durur. Kartlardaki teknik tanımı src/engine/durumKurali.ts verir.

22.12.2026 — Yolcu ve yaya kartlarının sırası (test geri bildirimi)
  Yolcu: Adı Soyadı ve T.C. Nosu başa alınır; "a. Maddesi" ve "Baba Adı" kaldırılır (legacy); sonraki dört kartın başlığı ve
  içeriği boşaltılır (kart kimlikleri durur, ileride doldurulabilir; eski başlık `eskiBaslik` alanında saklanır).
  Yaya: Baba Adı kaldırılır; T.C. Nosu, Adı Soyadı ve Cinsiyeti başa alınır; kalan kartların hepsi görünür.
  Yaya Veri Girişi: "sorumluluğunu kuran illiyet" kartına (6.16) kadar olan başlıkların alanları vardır, sonrakilerin yoktur.
26.12.2026 — İstatistik sayfası "Metin blokları (seçilebilir)": tam seçenek listeleri (bilgi-bankasi/Kitap1.xlsx)
  Excel formundan (2.!B34:Z81) yalnız o an seçili duran değerler geliyordu. Kitap1'in 1-15 ve 20 numaralı sayfaları listelerin
  tamamını verir; scripts/bilgi/istatistik_metinleri_2026_12_26.py bunları (yazım düzeltme tablosuyla) okuyup
  data/source/istatistik-metinleri/2026-12-26-kitap1.json'a yazar. Burada o JSON'dan iki dosya üretilir (Excel gerekmez):
  knowledge/istatistik-metinleri.json blokları (id, title, liste, kaynak, agirlik) ve lists/index.json'da her blok için
  adlandırılmış "ist-<id>" listesi (seçenekler; yönetici sunucuda düzenler). footnote ve basliklar Excel'den geldiği gibi kalır.
"""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

YOL_SINIFI = [
    # (kod, ad, eski Excel kodu — açıklama oradan taşınır, varsayılan açıklama)
    ("YOL-01.01", "Otoyol", "YOL-01.01", ""),
    ("YOL-01.02", "Devlet yolu", "YOL-01.02", ""),
    ("YOL-01.03", "İl yolu", "YOL-01.03", "İl merkezlerini ilçe merkezlerine, ilçe merkezlerini birbirine bağlayan; Karayolları Genel Müdürlüğü ağındaki yollardır."),
    ("YOL-01.11", "Köy yolu", "YOL-01.11", "Köyleri ilçe / il yollarına bağlayan, il özel idaresi veya ilgili idare sorumluluğundaki yollardır."),
    ("YOL-01.04", "Belediye yolu (şehir içi)", "YOL-01.04", "Belediye sınırları içinde kalan, yapımı ve bakımı belediyeye ait yollardır."),
    ("YOL-01.15", "Orman yolu", None, "Orman alanlarında orman idaresince yapılan ve bakılan yollardır."),
    ("YOL-01.12", "Özel kullanım / tesis içi yol", "YOL-01.12", ""),
    ("YOL-01.13", "Diğer", "YOL-01.13", ""),
    ("YOL-01.14", "Belirlenemedi", "YOL-01.14", ""),
]
YOL_TIPI = [
    ("YOL-02.01", "Ana arter", "YOL-01.04", "Şehir içinde yüksek trafik hacmini taşıyan, bölgeleri birbirine bağlayan ana yollardır."),
    ("YOL-02.02", "Bulvar", "YOL-01.05", "Genellikle orta refüjlü, geniş ve çok şeritli, şehir içi ana yollardır."),
    ("YOL-02.03", "Cadde", "YOL-01.06", ""),
    ("YOL-02.04", "Sokak", "YOL-01.07", ""),
    ("YOL-02.05", "Toplayıcı / dağıtıcı yol", "YOL-01.08", "Yerel yollardan gelen trafiği ana arterlere toplayan ve dağıtan yollardır."),
    ("YOL-02.06", "Servis yolu", "YOL-01.09", ""),
    ("YOL-02.07", "Bağlantı yolu / kavşak kolu", "YOL-01.10", ""),
    ("YOL-02.08", "Şehirlerarası / kırsal yol kesimi", None, "Yerleşim yeri dışında kalan, şehirlerarası veya kırsal karayolu kesimidir."),
    ("YOL-02.09", "Diğer", None, "Yukarıdaki tiplere girmeyen yol."),
    ("YOL-02.10", "Belirlenemedi", None, ""),
]
KARARLAR = {
    # input-fields yolu → (ST-02 kart kimliği, liste)
    "yolCevre.yolSinifi": ("yol-elemanlari.yolun-sinifi", YOL_SINIFI),
    "yolCevre.yolTipi": ("yol-elemanlari.yolun-tipi", YOL_TIPI),
}


def _oku(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
        raw = fh.read()
    return raw, json.loads(raw)


def _yaz(rel, raw, data):
    indent = 1 if raw.startswith('{\n "') else 2
    txt = json.dumps(data, ensure_ascii=False, indent=indent) + ("\n" if raw.endswith("\n") else "")
    if txt != raw:
        with open(os.path.join(ROOT, rel), "w", encoding="utf-8") as fh:
            fh.write(txt)
        return True
    return False


def apply(note=print):
    # Eski Excel açıklamaları (her iki kartın ilk hâlinden; idempotent olması için yeni kodlar da okunur)
    raw_f, fdata = _oku("content/core/factors/yol-elemanlari.json")
    by_id = {f["id"]: f for f in fdata["factors"]}
    eski = {}
    for fid, _ in KARARLAR.values():
        for s in by_id[fid]["st02"]["siniflar"]:
            if s.get("aciklama"):
                eski.setdefault(s["kod"], s["aciklama"])
    satir = {fid: by_id[fid]["st02"]["siniflar"][0].get("row") for fid, _ in KARARLAR.values()}
    for path, (fid, liste) in KARARLAR.items():
        f = by_id[fid]
        siniflar, options = [], []
        for i, (kod, ad, eski_kod, varsayilan) in enumerate(liste):
            ac = varsayilan or (eski.get(eski_kod, "") if eski_kod else "") or eski.get(kod, "")
            r = (satir[fid] or 0) + i if satir[fid] else None
            siniflar.append({"kod": kod, "ad": ad, "aciklama": ac, "grup": "", "row": r})
            options.append({"label": ad, "kod": kod, "nedensellik": ac, "row": r})
        f["st02"]["siniflar"] = siniflar
        f["st02"]["kademeli"] = None
        if "options" in f:
            f["options"] = options
        f["urunSahibiKarari"] = "17.12.2026: 3.1 Yolun sınıfı (idari) / 3.3 Yolun tipi ayrımı — scripts/extract/urun_sahibi_kararlari.py"
    if _yaz("content/core/factors/yol-elemanlari.json", raw_f, fdata):
        note("[ürün sahibi] yol-elemanlari: 2.4 Yolun sınıfı / 2.5.1 Yolun tipi sınıf listeleri ayrıldı")

    raw_i, idata = _oku("content/core/input-fields.json")
    for f in idata["grs1"]:
        if f.get("path") in KARARLAR:
            f["options"] = [ad for _, ad, _, _ in KARARLAR[f["path"]][1]]
            f["listId"] = None
    if _yaz("content/core/input-fields.json", raw_i, idata):
        note("[ürün sahibi] input-fields: 3.1 / 3.3 seçenekleri güncellendi")

    raw_a, adata = _oku("content/core/factors/arac.json")
    for f in adata["factors"]:
        if f["id"] == "arac.d-r-plakasi-plakasi-modeli":
            f["subTitle"] = "Plakası / modeli"
            f["urunSahibiKarari"] = "18.12.2026: değer etiketi başka kartın başlığıydı — scripts/extract/urun_sahibi_kararlari.py"
    if _yaz("content/core/factors/arac.json", raw_a, adata):
        note("[ürün sahibi] arac: D-R plakası kartının değer etiketi düzeltildi")

    _birlestir(note)
    _belge_durumu(note)
    _rapor_turu(note)
    _uzmanlik(note)
    _gorevlendirme_tarihi(note)
    _kisi_profili(note)
    _kisi_kartlari(note)
    _yaya_alanlari(note)
    _kart_veri_alanlari(note)
    _derece_belirler(note)
    _kart_metinleri(note)
    _aranmadi_derecesi(note)
    _istatistik_metinleri(note)


# Excel'de eksik ya da bozuk kart metinleri (22.12.2026)
METIN_KARAR = "22.12.2026: ürün sahibi isteği — scripts/extract/urun_sahibi_kararlari.py"
SAAT_TANIMI = (
    "Açıklama: Kazanın meydana geldiği saat ve dakikadır. Olay anındaki gün ışığının, güneşin konumunun, görüş koşullarının ve "
    "trafik yoğunluğunun belirlenmesinde esas alınır. Saat bilgisi; kaza tespit tutanağı, kamera kayıtları ve ihbar kayıtları gibi "
    "kaynaklarla karşılaştırılarak değerlendirilir. Kaza saati tek başına kazanın nedeni sayılmaz; görüş koşulları ve sürücünün "
    "dikkat durumu üzerindeki etkisiyle birlikte incelenir."
)


def _kart_metinleri(note):
    """2.2 Saat / Dakika'nın boş Tanım'ı yazılır; 4.2 Boy-Kilo'nun Kazada Durumu'ndaki kırık başvuru (#REF!) öteki kartlardaki gibi kartın değeri olur."""
    rel = "content/core/factors/yol-elemanlari.json"
    raw, data = _oku(rel)
    saat = next(f for f in data["factors"] if f["id"] == "yol-cevre.saat-dakika")
    saat["fields"]["aciklama"] = {"kind": "text", "text": SAAT_TANIMI, "source": METIN_KARAR}
    if _yaz(rel, raw, data):
        note("[ürün sahibi] 2.2 Saat / Dakika: Tanım metni eklendi")
    rel = "content/core/factors/surucu.json"
    raw, data = _oku(rel)
    boy = next(f for f in data["factors"] if f["id"] == "surucu.boyu-kilosu-ten-rengi")
    parcalar = boy["kazadaDurumu"]["else"]
    boy["kazadaDurumu"]["else"] = [{"kind": "value"} if p.get("kind") == "error" else p for p in parcalar]
    if _yaz(rel, raw, data):
        note("[ürün sahibi] 4.2 Boy-Kilo: Kazada Durumu'ndaki #REF! kartın değeriyle değiştirildi")


# Nedensellik derecesinin durumu belirlediği eski şablon kartları (22.12.2026)
DERECE_KARAR = "22.12.2026: durumu nedensellik derecesi belirler (ST-02 kartları gibi) — scripts/extract/urun_sahibi_kararlari.py"
DERECE_GRUPLARI = ["surucu", "yolcu", "yaya", "arac"]
DERECE_KARTLARI = {"yol-elemanlari": ["yol-cevre.saat-dakika"]}


def _derece_kurali(f):
    """Kartın kuralını "st02" profiline bağlar; önceki kural oncekiKural'da kalır (eski suretler onunla değerlendirilir)."""
    if "oncekiKural" not in f:
        ek = f["ekDosya"]
        f["oncekiKural"] = {"statusProfile": f["statusProfile"], "ekDosya": {k: ek[k] for k in ("on", "hideWhen") if k in ek}}
    f["statusProfile"] = "st02"
    if f["ekDosya"].get("kind") == "rule":
        f["ekDosya"]["on"] = "durum"
        f["ekDosya"]["hideWhen"] = []
        f["ekDosya"]["showWhen"] = ["ETKEN", "İNCELENMELİ"]
    f["dereceKarari"] = DERECE_KARAR


def _derece_belirler(note):
    for grup in DERECE_GRUPLARI + list(DERECE_KARTLARI):
        rel = f"content/core/factors/{grup}.json"
        raw, data = _oku(rel)
        for f in data["factors"]:
            if not f.get("legacy") and f.get("template") != "st02" and (grup in DERECE_GRUPLARI or f["id"] in DERECE_KARTLARI[grup]):
                _derece_kurali(f)
        if _yaz(rel, raw, data):
            note(f"[ürün sahibi] {grup}: durumu nedensellik derecesi belirler")


KISI_KARAR = "22.12.2026: test geri bildirimi — scripts/extract/urun_sahibi_kararlari.py"
KISI_KART_DUZENI = {
    "yolcu": {
        "bas": ["yolcu.adi-soyadi", "yolcu.t-c-nosu"],
        "kaldir": ["yolcu.a-maddesi", "yolcu.baba-adi"],
        "bosalt": [
            "yolcu.yolcuda-inis-binis-anindaki-hareketler-oturma-esnasinda-yer-degistirme",
            "yolcu.ayakta-durma-veya-kalkmaya-calisma-hareketleri",
            "yolcu.yolcunun-aractan-inme-binme-kurallarina-uymamasi",
            "yolcu.elinde-veya-kucaginda-tuttugu-esyanin-hareket-ettirici-etkisi",
        ],
        "hepsiGorunur": False,
    },
    "yaya": {
        "bas": ["yaya.t-c-nosu", "yaya.adi-soyadi", "yaya.cinsiyeti"],
        "kaldir": ["yaya.baba-adi"],
        "bosalt": [],
        "hepsiGorunur": True,
    },
}
# KART_VERI_ALANLARI: kişi kartının başında gösterilen Veri Girişi alanları (FactorDef.veriAlanlari)
YAYA_YENI_ALANLAR = [
    # (yol, etiket)
    ("boy", "YAYANIN BOYU (cm)"),
    ("kilo", "YAYANIN KİLOSU (kg)"),
    ("carpilmaNoktasi", "YAYANIN ÇARPILMA NOKTASI"),
    ("saglikDurumu", "YAYANIN SAĞLIK DURUMU"),
    ("kazadakiIzler", "YAYANIN KAZADAKİ İZLERİ"),
    ("tespitler", "YAYA TESPİTLERİ"),
    ("sorumlulukKuranIlliyet", "YAYANIN SORUMLULUĞUNU KURAN İLLİYET"),
]
VERI_KOKU = {"surucu": "suruculer", "yolcu": "yolcular", "yaya": "yayalar"}
KART_VERI_ALANLARI = {
    "surucu.surucunun-cinsiyeti-yasi": ["cinsiyet", "dogumTarihi"],
    "surucu.boyu-kilosu-ten-rengi": ["boy", "kilo", "tenGozRengi"],
    "surucu.egitimi-calistigi-kurumu-veya-kurulusu-meslegi-gorevi": ["ogrenim", "meslek"],
    "surucu.psikoteknik": ["psikoFizikselSuphe"],
    "surucu.ticari-resmi-arac-kullanma-ehliyeti": ["belgeDurumu", "belgeNo", "adaylik"],
    "surucu.surucu-kisisel-koruyucu-ekipmanlari": ["koruyucuTertibat", "ozelTertibat"],
    "surucu.emniyet-kemeri": ["koruyucuTertibat"],
    "surucu.surucunun-alkol-kontrolu": ["alkol"],
    "surucu.src-tasidigi-yolcu-yuk-hakkinda-egitimi-mevcutmu": ["egitim"],
    "surucu.carpmadan-sonra-surucu-durumu": ["kazaSonucu"],
    "surucu.surucunun-surucu-belgesi-herhangi-bir-suctan-geri-alinma-islemi-varmi": ["belgeDurumu"],
    "yolcu.adi-soyadi": ["adSoyad"],
    "yolcu.t-c-nosu": ["tckn"],
    "yolcu.yolcunun-yasi": ["dogumTarihi"],
    "yolcu.yolcunun-bulundugu-arac": ["aractaYer"],
    "yolcu.yolcunun-emniyet-kemeri": ["guvenlikEkipmani"],
    "yolcu.carpmadan-sonra-yolcularin-durumu": ["kazaSonucu"],
    "yolcu.yolcu-oturma-pozisyonu-ve-sirt-dayama-durumu-durumu": ["aractaYer"],
    "yaya.t-c-nosu": ["tckn"],
    "yaya.adi-soyadi": ["adSoyad"],
    "yaya.cinsiyeti": ["cinsiyet"],
    "yaya.dogum-tarihi-yasi": ["dogumTarihi"],
    "yaya.yayanin-boyu": ["boy"],
    "yaya.yayanin-kilosu": ["kilo"],
    "yaya.yayanin-giysi-rengi": ["giysi"],
    "yaya.yayanin-carpilma-noktasi": ["carpilmaNoktasi"],
    "yaya.yayanin-alkol-durumu": ["alkol"],
    "yaya.yayanin-saglik-durumu": ["saglikDurumu"],
    "yaya.carpmadan-sonra-yayalarin-durumu": ["kazaSonucu"],
    "yaya.yayanin-kazadaki-izleri": ["kazadakiIzler"],
    "yaya.yaya-tespitleri": ["tespitler"],
    "yaya.yaya-ihlalleri": ["kurallar", "kusurlar"],
    "yaya.kaza-oncesi-aani-ve-sonrasi-hareketi": ["kazaOncesiHareket"],
    "yaya.yayanin-sorumlulugunu-kuran-illiyet": ["sorumlulukKuranIlliyet"],
}


def _aranmadi_derecesi(note):
    raw, data = _oku("content/core/rules/status-profiles.json")
    p = next(x for x in data["profiles"] if x.get("id") == "st02")
    p["mapping"]["Aranmadı"] = "ÖZEL İNCELEMELİ"
    p["urunSahibiKarari"] = "26.12.2026: Aranmadı → ÖZEL İNCELEMELİ — scripts/extract/urun_sahibi_kararlari.py"
    a = _yaz("content/core/rules/status-profiles.json", raw, data)
    raw, data = _oku("content/core/lists/index.json")
    liste = data["lists"]["st02-derece"]["items"]
    if "Aranmadı" not in liste:
        liste.append("Aranmadı")
    if _yaz("content/core/lists/index.json", raw, data) or a:
        note("[ürün sahibi] nedensellik derecesi: Aranmadı → ÖZEL İNCELEMELİ")


def _kisi_profili(note):
    raw, data = _oku("content/core/rules/status-profiles.json")
    liste = data if isinstance(data, list) else data.get("profiles", data)
    profiller = liste if isinstance(liste, list) else list(liste.values())
    p = next(x for x in profiller if isinstance(x, dict) and x.get("id") == "kisi")
    p["mapping"]["Davranış"] = "ÖZEL İSTEMLİ"
    p["mapping"]["Belirsiz"] = "İNCELENMELİ"
    p["urunSahibiKarari"] = KISI_KARAR
    # Excel'deki yazım hatası ("İNCELEMELİ"): kart İNCELENMELİ sayacına girmiyordu
    arac = next(x for x in profiller if isinstance(x, dict) and x.get("id") == "arac")
    arac["mapping"]["Belirsiz"] = "İNCELENMELİ"
    arac["urunSahibiKarari"] = "22.12.2026: 'İNCELEMELİ' yazım hatası düzeltildi — scripts/extract/urun_sahibi_kararlari.py"
    if _yaz("content/core/rules/status-profiles.json", raw, data):
        note("[ürün sahibi] kisi profili: Davranış → ÖZEL İSTEMLİ, Belirsiz → İNCELENMELİ; arac profili: Belirsiz → İNCELENMELİ (yazım)")


def _kisi_kartlari(note):
    for grup, d in KISI_KART_DUZENI.items():
        rel = f"content/core/factors/{grup}.json"
        raw, data = _oku(rel)
        by_id = {f["id"]: f for f in data["factors"]}
        for fid in d["kaldir"]:
            by_id[fid]["legacy"] = True
            by_id[fid]["urunSahibiKarari"] = KISI_KARAR
        for fid in d["bas"]:
            by_id[fid]["draft"] = False
            by_id[fid].update(showInReport=True, doluysaRaporda=True)
            by_id[fid]["urunSahibiKarari"] = KISI_KARAR
        for fid in d["bosalt"]:
            f = by_id[fid]
            if "eskiBaslik" not in f:
                f["eskiBaslik"] = f["title"]
            f.update(title=f"{f['displayCode']} (Boş başlık)", subTitle="", aranan="", fields={}, texts={}, options=[], extraBlocks=[], showInReport=False, doluysaRaporda=True,
                     kazadaDurumu={"kind": "none"}, degerDurum=None, urunSahibiKarari=KISI_KARAR)
        if d["hepsiGorunur"]:
            for f in data["factors"]:
                if not f.get("legacy") and f.get("draft"):
                    f["draft"] = False
                    f.update(showInReport=True, doluysaRaporda=True)
            # Kaynakta 9.9'un alt maddesiydi (9.9.2); alkol durumundan ayrı bir başlık olarak numaralanır
            by_id["yaya.yayanin-saglik-durumu"]["displayCode"] = "9.9b."
        bas = [by_id[i] for i in d["bas"]]
        data["factors"] = bas + [f for f in data["factors"] if f["id"] not in d["bas"]]
        if _yaz(rel, raw, data):
            note(f"[ürün sahibi] {grup}: kart sırası, kaldırılan ve boşaltılan kartlar güncellendi")


def _kart_veri_alanlari(note):
    for grup, kok in VERI_KOKU.items():
        rel = f"content/core/factors/{grup}.json"
        raw, data = _oku(rel)
        for f in data["factors"]:
            alanlar = KART_VERI_ALANLARI.get(f["id"])
            if alanlar:
                f["veriAlanlari"] = [f"{kok}[].{a}" for a in alanlar]
        if _yaz(rel, raw, data):
            note(f"[ürün sahibi] {grup}: kartlar Veri Girişi alanlarına bağlandı")
    # Bölüm dizini: taslak sayıları
    raw, data = _oku("content/core/factors/index.json")
    for g in data["groups"]:
        if g["group"] in VERI_KOKU:
            g["drafts"] = sum(1 for f in by_id_all(g["group"]) if f.get("draft"))
    if _yaz("content/core/factors/index.json", raw, data):
        note("[ürün sahibi] bölüm dizini: taslak sayıları güncellendi")


def _yaya_alanlari(note):
    raw, data = _oku("content/core/input-fields.json")
    mevcut = {f.get("path") for f in data["grs1"]}
    son = max(i for i, f in enumerate(data["grs1"]) if str(f.get("path", "")).startswith("yayalar[]."))
    ornek = data["grs1"][son]
    yeni = []
    for ad, etiket in YAYA_YENI_ALANLAR:
        yol = f"yayalar[].{ad}"
        if yol in mevcut:
            continue
        yeni.append({**ornek, "row": None, "path": yol, "label": etiket, "labelSource": None, "listId": None, "options": None, "st02FactorId": None, "urunSahibiKarari": KISI_KARAR})
    data["grs1"][son + 1:son + 1] = yeni
    if _yaz("content/core/input-fields.json", raw, data):
        note("[ürün sahibi] input-fields: yaya alanları eklendi")


CINSIYET_LISTESI = "grs-1-i137-m137"
SURUCU_BELGE_DURUMU = ["Belgesi var", "Belge yetersiz", "Belgesi yok", "Geçici alımda", "Daimi iptal", "Belirsiz"]


RAPOR_TURLERI = ["BİLİRKİŞİ RAPORUDUR", "UZMAN GÖRÜŞÜDÜR", "MAHKEME İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR", "KOLLUK İSTEMİ ÜZERİNE DÜZENLENEN RAPORDUR", "KOLLUK KUVVETLER YARALAMALI ÖLÜMLÜ KAZA TUTANAĞI"]
# Kaza tutanağında trafik büro önerileri; {İL} / {İLÇE} Giriş sayfasında seçilen yerle doldurulur (src/lib/raporTuru.ts)
TRAFIK_BURO = ["{İLÇE} TRAFİK BÜRO MÜDÜRLÜĞÜ", "{İL} TRAFİK BÜRO MÜDÜRLÜĞÜ", "{İL} TRAFİK DENETLEME ŞUBE MÜDÜRLÜĞÜ", "{İL} BÖLGE TRAFİK DENETLEME ŞUBE MÜDÜRLÜĞÜ", "{İLÇE} TRAFİK DENETLEME BÜRO AMİRLİĞİ", "{İLÇE} İLÇE JANDARMA KOMUTANLIĞI"]


def _gorevlendirme_tarihi(note):
    """Excel'de "GÖREVLENDİRME" / "TARİHİ" tek başlığın iki satırıydı; ikinci alan yalnız "TARİHİ" görünüyordu (19.12.2026)."""
    raw, data = _oku("content/core/party-labels.json")
    for s in data["sets"]:
        s["labels"] = ["GÖREVLENDİRME TARİHİ" if l.strip() == "TARİHİ" else l for l in s["labels"]]
    if _yaz("content/core/party-labels.json", raw, data):
        note("[ürün sahibi] taraf başlıkları: TARİHİ → GÖREVLENDİRME TARİHİ")
    raw, data = _oku("content/core/input-fields.json")
    for f in data["grs1"]:
        if f.get("path") == "taraflar.slot9":
            f["label"] = "GÖREVLENDİRME TARİHİ"
    if _yaz("content/core/input-fields.json", raw, data):
        note("[ürün sahibi] input-fields: görevlendirme tarihi etiketi")


# Mühendislik alanları (19.12.2026): kartlardaki "Ek bilirkişi gerekli" seçeneklerini besler; "Ad: kapsam"
UZMANLIK_ALANLARI = [
    "Makine Mühendisliği: Araç kinematiği, hız (v), duruş/fren mesafesi, çarpışma dinamiği, fren-ABS-lastik davranışı, deformasyon analizi ve araç bakım/teknik arıza incelemeleri.",
    "İnşaat Mühendisliği: Yol geometrisi, kurp/eğim/dever, üstyapı ve kaplama (BSK, parke, taş, karma, toprak), zemin/şev/drenaj, sanat yapıları (köprü, tünel, menfez), yüzey hataları ve proje–uygulama uygunluğu.",
    "Harita / Geomatik Mühendisliği: Kaza yeri rölövesi, koordinatlı kroki, eğim-kot profilleri, görüş üçgeni/hattı ölçümü, ortofoto ve kadastro/mülkiyet sınırı çakıştırmaları.",
    "Elektrik / Elektronik Mühendisliği: Sinyalizasyon fazları, kavşak kontrolör kayıtları, yol aydınlatması, kamera/ADAS/telemetri sistemleri ve enerji/altyapı arızaları.",
    "Jeoloji / Jeofizik Mühendisliği: Heyelan, kaya düşmesi, şev stabilitesi, zemin oturması ve fay/yeraltı suyu etkileri.",
    "Endüstri / Ulaştırma Mühendisliği: Trafik etüdü, kapasite/işletme planlaması, kritik taşımacılık/lojistik akışı, kaza kara noktası analizi ve kentsel/bölgesel ulaşım sistemleri.",
    "Çevre Mühendisliği: Tehlikeli madde sızıntıları, atık/kirlenme, gürültü ve çevresel etki değerlendirmeleri.",
    "Kimya / Malzeme Mühendisliği: Bitüm/asfalt karışım analizi, yağ-yakıt-sıvı kalıntıları, boya/kaplama transferi ve metalurjik kırılma incelemeleri.",
]


def _uzmanlik(note):
    raw, data = _oku("content/core/lists/index.json")
    data["lists"]["uzmanlik-alani"] = {"id": "uzmanlik-alani", "source": "Ürün sahibi kararı (19.12.2026)", "items": UZMANLIK_ALANLARI, "usedBy": [], "named": True}
    # Ek Bilirkişiler tablosu (Excel "23. Bu kazanın bilirkişileri", 19.12.2026)
    for lid, items in (("ek-bilirkisi-turu", ["Trafik Bilirkişisi", "Sağlık Bilirkişisi", "Yol Bilirkişisi"]), ("bilirkisi-gorevi", ["Sekreterya", "Komisyon"])):
        data["lists"][lid] = {"id": lid, "source": "Ürün sahibi kararı (19.12.2026)", "items": items, "usedBy": [], "named": True}
    if _yaz("content/core/lists/index.json", raw, data):
        note("[ürün sahibi] listeler: uzmanlik-alani, ek-bilirkisi-turu, bilirkisi-gorevi eklendi")


def _rapor_turu(note):
    raw_l, ldata = _oku("content/core/lists/index.json")
    ldata["lists"]["rapor-turu"].update(items=RAPOR_TURLERI, source="Ürün sahibi kararı (19.12.2026)")
    ldata["lists"]["trafik-buro"] = {"id": "trafik-buro", "source": "Ürün sahibi kararı (26.12.2026)", "items": TRAFIK_BURO, "usedBy": [], "named": True}
    mahkeme = ldata["lists"]["mahkeme"]["items"]
    if "CUMHURİYET BAŞSAVCILIĞI" not in mahkeme:
        mahkeme.append("CUMHURİYET BAŞSAVCILIĞI")
    if _yaz("content/core/lists/index.json", raw_l, ldata):
        note("[ürün sahibi] listeler: rapor türü ve mahkeme seçenekleri güncellendi")


def _belge_durumu(note):
    raw_l, ldata = _oku("content/core/lists/index.json")
    liste = {"id": "surucu-belge-durumu", "source": "Ürün sahibi kararı (19.12.2026)", "items": SURUCU_BELGE_DURUMU, "usedBy": [], "named": True}
    if ldata["lists"].get("surucu-belge-durumu", {}).get("items") is None:
        ldata["lists"]["surucu-belge-durumu"] = liste
    if _yaz("content/core/lists/index.json", raw_l, ldata):
        note("[ürün sahibi] listeler: surucu-belge-durumu eklendi")
    raw_i, idata = _oku("content/core/input-fields.json")
    for f in idata["grs1"]:
        if f.get("path") == "suruculer[].belgeDurumu":
            f["listId"] = "surucu-belge-durumu"
            f["options"] = None
        if f.get("path") in ("suruculer[].cinsiyet", "yayalar[].cinsiyet", "yolcular[].cinsiyet"):
            f["listId"] = CINSIYET_LISTESI
            f["options"] = None
    if _yaz("content/core/input-fields.json", raw_i, idata):
        note("[ürün sahibi] input-fields: sürücü belgesi durumu ve cinsiyet listeye bağlandı")


# Kaldırılan kopya → korunan kart (19.12.2026)
BIRLESEN_KARTLAR = {
    "yol-elemanlari": {"yol-elemanlari.saat-dakika": "yol-cevre.saat-dakika", "yol-elemanlari.yolun-yuzeyi-2": "yol-elemanlari.yolun-yuzeyi"},
    "yolcu": {"yolcu.yolcuda-inis-binis-anindaki-hareketler-oturma-esnasinda-yer-degistirme-2": "yolcu.yolcuda-inis-binis-anindaki-hareketler-oturma-esnasinda-yer-degistirme"},
    "iz": {"iz.lastik-imal-2": "iz.lastik-imal"},
}
# Yolun yüzeyi: ikinci bloktan eklenen sınıflar (kod, ad, ikinci bloktaki ad)
# YÜZ-13 / YÜZ-14 kitapta "Diğer" / "Belirlenemedi"; eklenenler 15 ve 16 (ilk birleştirmede kodlar çakışıyordu, 19.12.2026 düzeltildi)
YUZEY_EK_SINIFLAR = [("YÜZ-15", "Kırağılı / donmuş", "Kırağılı / donmuş"), ("YÜZ-16", "Kirlenmiş / yabancı madde bulunan", "Kirlenmiş / yabancı madde bulunan")]


# İstatistik metin blokları (26.12.2026) — kaynak JSON'u scripts/bilgi/istatistik_metinleri_2026_12_26.py üretir
ISTATISTIK_KAYNAK = "data/source/istatistik-metinleri/2026-12-26-kitap1.json"
ISTATISTIK_NOT = (
    "26.12.2026: bloklar ve seçenek listeleri bilgi-bankasi/Kitap1.xlsx'ten (sayfa 1-15, 16!G4:G11, 19!E57:E63, 20); seçenekler "
    "lists/index.json › ist-<id> listelerinde, blokta yalnız liste kimliği durur. Önceki içerik (2.!B34:Z81, v2) formda seçili "
    "duran değerlerdi; Kitap1'de bulunmayanları ilgili listeye eklendi. footnote ve basliklar 2. sayfasından (v2) gelir. "
    "Üretim: scripts/extract/urun_sahibi_kararlari.py › _istatistik_metinleri."
)


def _istatistik_metinleri(note):
    kaynak = _oku(ISTATISTIK_KAYNAK)[1]
    raw_l, ldata = _oku("content/core/lists/index.json")
    bloklar = []
    for b in kaynak["blocks"]:
        lid = f"ist-{b['id']}"
        ldata["lists"][lid] = {"id": lid, "source": f"Kitap1.xlsx › {b['kaynak']}", "items": b["items"], "usedBy": [], "named": True}
        blok = {"id": b["id"], "title": b["title"], "liste": lid, "kaynak": b["kaynak"]}
        if b.get("agirlik"):
            blok["agirlik"] = b["agirlik"]
        bloklar.append(blok)
    if _yaz("content/core/lists/index.json", raw_l, ldata):
        note(f"[ürün sahibi] listeler: istatistik metin bloklarının {len(bloklar)} listesi (ist-…) yazıldı")
    rel = "content/core/knowledge/istatistik-metinleri.json"
    raw, eski = _oku(rel)
    yeni = {"source": f"{kaynak['kaynak']}; footnote / basliklar: 2.!B34:Z81 (v2)", "blocks": bloklar,
            "footnote": eski.get("footnote"), "basliklar": eski.get("basliklar"), "note": ISTATISTIK_NOT}
    if _yaz(rel, raw, yeni):
        note("[ürün sahibi] istatistik-metinleri: bloklar Kitap1 listelerine bağlandı")


def _birlestir(note):
    for grup, esleme in BIRLESEN_KARTLAR.items():
        rel = f"content/core/factors/{grup}.json"
        raw, data = _oku(rel)
        by_id = {f["id"]: f for f in data["factors"]}
        for kopya, hedef in esleme.items():
            f = by_id.get(kopya)
            if not f:
                continue
            f["legacy"] = True
            f["birlestigiKart"] = hedef
        if grup == "yol-elemanlari":
            ana, ikinci = by_id["yol-elemanlari.yolun-yuzeyi"], by_id["yol-elemanlari.yolun-yuzeyi-2"]
            ikinci_siniflar = {s["ad"]: s for s in ikinci["st02"]["siniflar"]}
            mevcut = {s["ad"] for s in ana["st02"]["siniflar"]}
            son_row = max([s.get("row") or 0 for s in ana["st02"]["siniflar"]] or [0])
            for i, (kod, ad, kaynak_ad) in enumerate(YUZEY_EK_SINIFLAR):
                if ad in mevcut:
                    for x in [*ana["st02"]["siniflar"], *(ana.get("options") or [])]:
                        if ad in (x.get("ad"), x.get("label")):
                            x["kod"] = kod
                    continue
                ac = ikinci_siniflar.get(kaynak_ad, {}).get("aciklama", "")
                r = son_row + i + 1 if son_row else None
                ana["st02"]["siniflar"].append({"kod": kod, "ad": ad, "aciklama": ac, "grup": "", "row": r})
                if isinstance(ana.get("options"), list):
                    ana["options"].append({"label": ad, "kod": kod, "nedensellik": ac, "row": r})
            basliklar = {t.get("baslik") for t in (ana.get("tamamlayicilar") or [])}
            for t in ikinci.get("tamamlayicilar") or []:
                if t.get("baslik") not in basliklar:
                    ana.setdefault("tamamlayicilar", []).append(t)
            ana["urunSahibiKarari"] = "19.12.2026: iki YOLUN YÜZEYİ bloğu birleştirildi — scripts/extract/urun_sahibi_kararlari.py"
        if _yaz(rel, raw, data):
            note(f"[ürün sahibi] {grup}: aynı başlıklı kopya kartlar birleştirildi")

    raw_i, idata = _oku("content/core/input-fields.json")
    yuzey = next(c for c in by_id_all("yol-elemanlari") if c["id"] == "yol-elemanlari.yolun-yuzeyi")
    for f in idata["grs1"]:
        if f.get("path") == "kazaYeri.saat":
            f["st02FactorId"] = "yol-cevre.saat-dakika"
        if f.get("path") == "yolCevre.yolYuzeyi":
            f["options"] = [s["ad"] for s in yuzey["st02"]["siniflar"]]
            f["listId"] = None
        if f.get("path") == "yolCevre.yolunOzelligi":
            f["st02FactorId"] = "yol-elemanlari.yolun-yuzeyi"
            f["birlestigiAlan"] = "yolCevre.yolYuzeyi"
    if _yaz("content/core/input-fields.json", raw_i, idata):
        note("[ürün sahibi] input-fields: saat / yolun yüzeyi alanları birleştirildi")


def by_id_all(grup):
    return _oku(f"content/core/factors/{grup}.json")[1]["factors"]


if __name__ == "__main__":
    apply()
