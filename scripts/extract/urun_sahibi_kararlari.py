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


if __name__ == "__main__":
    apply()
