#!/usr/bin/env python3
"""Tanımlar.xlsx (19.12.2026) → data/source/bilgi-bankasi/2026-12-19-tanimlar.json

Kullanım: önce `python3 scripts/extract/extract_workbook.py "Tanımlar.xlsx" scripts/extract/out/tanimlar`, sonra bu betik,
sonra `npm run bilgi:uygula`. Metinler hücreden okunur, elle kopyalanmaz; hangi hücrenin hangi karta / seçeneğe ait olduğu
burada açıkça yazılıdır. Kitapta açıklamalar çoğu yerde yanındaki satıra ait DEĞİLDİR (kaymış, yer değiştirmiş); satır
hizasına güvenilmez, her eşleme `bas` (beklenen ilk sözcükler) ile doğrulanır — tutmazsa betik durur.

Bilerek alınmayanlar: docs/tanimlar-aktarimi.md.
"""
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path[:0] = [os.path.join(ROOT, "scripts/extract")]
from lib.book import Book  # noqa: E402

S = Book(os.path.join(ROOT, "scripts/extract/out/tanimlar"))["Sayfa1"]
KB = {}
for g in ("yol-elemanlari", "arac-st02"):
    with open(os.path.join(ROOT, f"content/core/factors/{g}.json"), encoding="utf-8") as fh:
        KB.update({f["id"]: f for f in json.load(fh)["factors"] if f.get("st02")})
KAYIT = []
Y, A = "yol-elemanlari.", "arac-st02."
FORMUL = [(r"\\\(m\^\{3\}\\\)", "m³"), (r"\$\\mu\$", "μ"), (r"\$t_r\$", "tepki süresi"), (r"\s*\(\$t_\{kullanılabilir\}\$\)", ""), (r"\bKAP-\d+ ", ""), (r"\s*\(\s*\)", ""), (r'"\*$', '"')]


def h(a1, bas=None):
    """Hücre metni (tek satır, LaTeX artıkları okunur hâlde). bas: beklenen başlangıç — eşleme güvencesi."""
    t = " ".join(str(S.val(a1) or "").split())
    if not t:
        sys.exit(f"{a1} boş")
    if bas and not t.startswith(bas):
        sys.exit(f"{a1}: '{bas}' bekleniyordu, '{t[:60]}' bulundu")
    for p, y in FORMUL:
        t = re.sub(p, y, t)
    return t


def sade(t):
    """Başlık önekini atar: 'Tanım: …', 'Teknik Tanım: …', 'Tedbir: …', 'Mütalaa: …', '1. OtomobilTanım: …'."""
    return re.sub(r"^(?:\d+\.\s*[^:]{0,60}?)?(?:Teknik )?(?:Tanım|Tedbir Alınabilirlik|Tedbir|Mütalaa)\s*:\s*", "", t).strip()


def etiketsiz(a1, etiket):
    t = h(a1, etiket)
    return t[len(etiket):].lstrip(" :").strip()


def kisa(t):
    """Bilirkişiye yönelik talimat cümleleri ('Bilirkişi, …') rapora giden açıklamaya alınmaz."""
    c = re.split(r"(?<=[.!?])\s+", t)
    return " ".join(x for x in c if not re.match(r"^(Bir b|B)ilirkişi\b", x))


def numarasiz(t):
    return re.sub(r"^\d+\.\s*", "", t)


def birles(*hucre):
    """Formül yüzünden bölünmüş cümleyi birleştirir: '… katsayısının (' + ') düşmemesi …'."""
    t = ""
    for p in hucre:
        t = re.sub(r"\s*\(\s*$", "", t) + " " + re.sub(r"^\)\s*", "", p) if t else p
    return " ".join(t.split())


def yaz(kart, alan, deger, kaynak, kural="bos", **ek):
    KAYIT.append({"kart": kart, "alan": alan, **ek, "deger": deger, "kural": kural, "kaynak": f"Tanımlar.xlsx › {kaynak}"})


def sinif(kart, ad, metin, kaynak, kural="bos", **ek):
    if sum(s["ad"] == ad and (not ek.get("grup") or s["grup"] == ek["grup"]) for s in KB[kart]["st02"]["siniflar"]) != 1:
        sys.exit(f"{kart}: '{ad}' sınıfı tek değil / yok")
    yaz(kart, "siniflar", metin, kaynak, kural, anahtar=ad, **ek)


def tedbirler(kart, liste, kaynak, kural="bos", **ek):
    yaz(kart, "tedbirler", [{"kod": k, "metin": m} for k, m in liste], kaynak, kural, **ek)


def tablo(kart, bolum, baslik, sutunlar, satirlar, kaynak):
    yaz(kart, "ekTablolar", {"bolum": bolum, "baslik": baslik, "sutunlar": sutunlar, "satirlar": satirlar}, kaynak, "ekle")


def metin(kart, bolum, deger, kaynak):
    yaz(kart, "ekMetinler", {"bolum": bolum, "metin": deger}, kaynak, "ekle")


# ───────── Yol ve çevre ─────────
# 2.1 Gün durumu: cümleler kesin tespit içerir ("engelin bulunmadığı anlaşılmıştır") → sınıf açıklaması değil, hazır cümle tablosu
k = Y + "gun-durumu"
GUN = [("Gündüz", 54, [53, 54, 55], [54, 55]), ("Gün doğumu / alacakaranlık", 55, [56, 57, 58], [56, 57, 58]), ("Gün batımı / alacakaranlık", 56, [59, 60, 61, 62], [59, 60, 61]),
       ("Gece – yapay aydınlatma mevcut", 57, [63, 64, 65, 66], [63, 64, 65]), ("Gece – yapay aydınlatma yok", 58, [67, 68, 69, 70], [67, 68, 69]),
       ("Gece – yapay aydınlatma yetersiz / düzensiz", 59, [71, 72, 73, 74], [71, 72, 73]), ("Gün durumu belirlenemedi", 60, [75, 76, 77], [75, 76])]
for ad, r, _, _ in GUN:
    h(f"C{r}", ad)
tablo(k, "mutalaa", "Duruma göre hazır tespit ve mütalaa cümleleri", ["Durum", "Tespit cümlesi", "Mütalaa"],
      [[ad, h(f"D{r}").strip('"'), " ".join(h(f"Y{x}") for x in ys).strip('"')] for ad, r, ys, _ in GUN], "D54:D60, Y53:Y77")
tedbirler(k, [(f"ST.TBR{3 + i:02d}", m) for i, m in enumerate(f"{ad} — {h(f'X{x}')}" for ad, _, _, xs in GUN for x in xs)], "X54:X76", "ekle")

# 2.3 Hava durumu
k = Y + "hava-durumu"
yaz(k, "nedensellikBagi", h("C133", "Nedensellik bağı sürücü"), "C133")
yaz(k, "sonuc", h("C146", "Sonuç:"), "C146")
yaz(k, "sorumlular", h("E145", "Sorumlular:"), "E145")
yaz(k, "tespitYontemi", h("C148", "Tespit Yöntemi:"), "C148")

# 2.4 Yolun sınıfı
k = Y + "yolun-sinifi"
h("K184", "13 Tesis/mülk")
sinif(k, "Özel kullanım / tesis içi yol", h("L184", "Bir işletmenin"), "L184")
yaz(k, "nedensellikBagi", h("K187", "Nedensellik Bağı:"), "K187")
yaz(k, "sorumlular", h("C179", "Sorumlular:"), "C179")
yaz(k, "tespitYontemi", "Tespit Yöntemi: " + " ".join(h(f"C{r}") for r in (176, 177, 178)), "C175:C178")
tedbirler(k, [("", h(f"X{r}")) for r in (173, 174, 175, 176)] + [("", numarasiz(h(f"X{r}", f"{r - 176}."))) for r in range(177, 200)], "X173:X199")
for c in ("V173", "V174"):
    metin(k, "tedbir", h(c), c)
metin(k, "tedbir", numarasiz(h("X210", "24. İnceleme sonucu")), "X210")

# 2.5 Yolun akış yönü: "Geçici trafik düzenine bağlı yön"de "Diğer / belirlenemedi" metni duruyordu
k = Y + "yolun-akis-yonu"
eski = next(s["aciklama"] for s in KB[k]["st02"]["siniflar"] if s["ad"] == "Geçici trafik düzenine bağlı yön")
ESKI_GECICI = "Tanım: Standart geometrik sınıflamalara girmeyen, özel tasarlanmış geçiş yolları, şantiye sahası içi güzergâhlar veya mevcut fiziki delillerle akış karakteristiği net olarak saptanamayan yol kesimleridir."
assert eski in (ESKI_GECICI, h("G216"))
sinif(k, "Geçici trafik düzenine bağlı yön", h("G216", "Yol çalışması, kaza"), "G216", "degistir", eski=ESKI_GECICI)
sinif(k, "Fiilî akış ile belirlenmiş yön farklı", h("G219", "Yolun tescilli"), "G219")
sinif(k, "Diğer", h("G220", "Mevcut standart"), "G220")
sinif(k, "Belirlenemedi", h("G221", "Dosyadaki delillerin"), "G221")
tedbirler(k, [("", numarasiz(h(f"Y{r}", f"{r - 212}."))) for r in range(213, 249)], "Y213:Y248")
tablo(k, "tedbir", "Akış yönüne göre tedbir alınabilirlik", ["Akış yönü", "Tedbir alınabilirlik"],
      [[ad, sade(h(c, "Tedbir Alınabilirlik: " + b))] for ad, c, b in (("Tek yönlü", "AB212", "Kentsel dar"), ("Çift yönlü", "AB213", "Karşı yönlü şerit"), ("Bölünmüş yol – tek yönlü taşıt yolu", "AB214", "Karşı yönlü kafa"), ("Değişken / zaman kontrollü yön", "AB215", "Sürücülerin yanılgıya"))], "AB212:AB215")
for c in ("X213", "X214"):
    metin(k, "tedbir", h(c), c)
metin(k, "tedbir", numarasiz(h("Y249", "37. İnceleme durumu")), "Y249")
metin(k, "mutalaa", "\n".join([h("AD213"), h("Z212"), h("Z213"), h("Z214"), h("Z215"), h("Z216"), birles(h("Z217"), h("Z218")), h("Z219"), h("Z220"), h("Z221"), h("Z222")]), "AD213, Z212:Z222")

# 2.5.1 Yolun tipi: sınıf listesi 17.12.2026 kararıyla (arter / cadde / sokak) ayrı; kitaptaki geometri tanımları rehber tablo.
# Tedbir listesinde mütalaa metninin parçaları (yarım cümleler) duruyordu → gerçek tedbirlerle değiştirildi.
k = Y + "yolun-tipi"
TIP = [("Tek yönlü yol", 253, 254), ("Çift yönlü yol", 254, 255), ("Bölünmüş yol", 255, 256), ("Çok şeritli yol", 256, 257), ("Kavşak kolu / bağlantı kolu", 257, 258), ("Eğimli yol / rampalı yol", 258, 259)]
for x, b in ((253, "Kentsel dar"), (254, "Karşı yönlü kafa"), (255, "Karşı yönlü şerit"), (256, "Şerit genişliklerinin"), (257, "Geometrik yarıçapı"), (258, "Ağır vasıtaların")):
    h(f"X{x}", "Tedbir Alınabilirlik: " + b)
kurp = sade(birles(h("X259", "Tedbir Alınabilirlik: Kurp"), h("Y266", ")")))
tip_satir = [[ad, sade(h(f"M{m}", "Tanım:")), sade(h(f"X{x}"))] for ad, x, m in TIP] + [["Yatay kurp / viraj", sade(h("M260", "Tanım: Güzergâhın yatay")), kurp]]
tablo(k, "sinif", "Yol geometrisine göre tanım ve tedbir", ["Yol geometrisi", "Tanım", "Tedbir alınabilirlik"], tip_satir, "M254:M260, X253:X259, Y266")
TIP_ESKI = ["8.ALINABİLECEK TEDBİR",
            "Dosya kapsamındaki olay yeri incelemeleri, kroki ve teknik veriler neticesinde; kaza mahallindeki yol kesiminin [İlgili Geometrik Unsur: Örn. Yatay Kurp / Eğimli Yol / Bölünmüş Yol / Kavşak Kolu] niteliğinde olduğu, ancak yolun geometrisinin gerektirdiğifiziksel ve normatif standartların (görüş mesafesi, dever, şerit genişliği veya uyarı düzeni) olay tarihindeki koşulları karşılamadığı saptanmıştır.",
            "2. Teknik ve Fiziksel İlliyet Bağı Analizi (SERES ZMN5 / ÇVNK Entegrasyonu)",
            "Karayolu geometrik unsurları, sürücünün hız ve manevra limitlerini belirleyen temel emniyet sınırlarıdır. İnceleme konusu olayda söz konusu geometrik unsurun standart dışı veya kusurlu olması:",
            "Sürücünün ilk teknik görülebilir an ile tehlikeyi algılama arasındaki geometrik zaman penceresini daraltmıştır.",
            "Sürücünün ani bir tehlike karşısında başvurduğu manevra ve frenleme anında sahip olduğu kullanılabilir süre (", ") ile güvenli durma mesafesi arasındaki fiziksel dengeyi bozmuştur.", "3. Karşı-Olgusal (ZMN-K) Değerlendirme"]
tedbirler(k, [("", f"{ad} — {t}") for ad, _, t in tip_satir] + [("", h("Z262", "Sürücü Tedbirleri:")), ("", h("Z263", "Yol/İdare Tedbirleri:"))], "X253:X259, Z262:Z263", "degistir", eski=TIP_ESKI)
for bas, govde in (("Z252", ["Z253"]), ("Z254", ["Z255"]), ("Z256", ["Z257", "Z258"]), ("Z259", ["Z260"])):
    metin(k, "tanim", re.sub(r"^10\.\d\.\s*", "", h(bas)) + ": " + birles(*[h(x) for x in govde]), ", ".join([bas] + govde))
metin(k, "mutalaa", "\n".join([h("Y265"), h("Y252"), h("Y253"), h("Y254"), h("Y255"), h("Y256"), birles(h("Y257"), h("Y258")), h("Y259"), h("Y260"), h("Y261"), h("Y262")]), "Y252:Y265")

# 2.6 Kaplama cinsi: tedbirler bir satır kaymış, iki cümle bölünüp aşağı düşmüş
k = Y + "yolun-kaplama-cinsi"
sinif(k, "Kilitli parke / parke taşı", sade(h("M293", "Tanım: Kentsel dokularda")), "M293")
h("C307", "Toprak")
sinif(k, "Toprak", h("D307", "Doğal haliyle"), "D307")
KAP = [("Beton", sade(h("X292", "Tedbir Alınabilirlik: Yüksek tonajlı"))), ("Asfalt", sade(birles(h("X293", "Tedbir Alınabilirlik: Karayolları teknik"), h("X299", ") düşmemesi")))),
       ("Kilitli parke / parke taşı", re.sub(r"göstermesi kaybı\) nedeniyle", "göstermesi nedeniyle", sade(re.sub(r"\s*\($", "", h("X294", "Tedbir Alınabilirlik: Özellikle yağışlı")) + " " + h("X300", "kaybı)")))),
       ("Stabilize", sade(h("X295", "Tedbir Alınabilirlik: Tozuma"))), ("Toprak / gevşek yüzey", sade(h("X296", "Tedbir Alınabilirlik: Düşük taşıma")))]
tedbirler(k, [("", f"{ad} — {t}") for ad, t in KAP] + [("", f"{kim} — {h(c, b)}") for kim, c, b in (("Sürücü", "W295", "Kaplama Mukavemetine"), ("Sürücü", "W296", "Takip Mesafesinin"), ("Yol / idare", "W298", "Yüzey Sürtünme"), ("Yol / idare", "W299", "Fiziksel Kısıtlara"))], "X292:X300, W295:W299")
metin(k, "mutalaa", "\n".join([h("Y291"), birles(h("Y292"), h("Y293")), h("Y294"), birles(h("Y295"), h("Y296")), h("Y297"), birles(h("Y298"), h("Y299")), h("Y300"), h("Y301"), h("Y302"), h("Y303")]), "Y291:Y303")

# 2.7 Yolun yüzeyi (ikinci bir tanım sütunu daha var: X; bankadaki diğer sınıflar M sütunundan olduğu için M seçildi)
k = Y + "yolun-yuzeyi"
sinif(k, "Yağ / akaryakıt / kaygan madde mevcut", sade(h("M341", "Tanım: Kazaya karışan")), "M341")
sinif(k, "Kum / mıcır / gevşek malzeme mevcut", sade(h("M342", "Tanım: Yol imalatı")), "M342")
yaz(k, "aranan", "Aranan: Yolun yüzeyinin ıslak, buzlu, karlı, çamurlu veya tozlu olmaması." if h("C333", "Aranan : Yolun Yüzeyinin Yolun ıslak") else "", "C333")
def bul(kalip, r0, r1):
    """Satır aralığında (A–Z sütunları) metni kalıba uyan ilk hücre."""
    return next(c for c in S.cells if re.match(r"^[A-Z]\d+$", c) and r0 <= int(c[1:]) <= r1 and re.match(kalip, " ".join(str(S.val(c)).split())))


nb = bul(r"Nedensellik Bağı ?: ?Sürücünün aracıyla", 330, 369)
yaz(k, "nedensellikBagi", h(nb), nb)
so = bul(r"Sonuç ?:.{40}", 330, 369)
yaz(k, "sonuc", h(so), so)
yaz(k, "sorumlular", "Sorumlular: " + " ".join(h(f"C{r}", b) for r, b in ((347, "Yol Bakım"), (348, "Sürücüler:"), (349, "İnşaat"), (350, "Diğer:"))), "C347:C350")
YUZ = []
for r in range(333, 360):
    if S.val(f"Y{r}"):
        YUZ.append((h(f"Z{r}", "ST.TED."), f"{numarasiz(h(f'W{r}'))} — {h(f'Y{r}')}"))
tedbirler(k, YUZ, "W333:Z358")
metin(k, "mutalaa", "\n".join([h("AA333"), h("AB333"), birles(h("AB334"), h("AB335")), h("AB336"), birles(h("AB337"), h("AB338")), h("AB339"), birles(h("AB340"), h("AB341")), h("AB342"), h("AB343"), h("AB344"), h("AB345"), h("AB346")]), "AA333, AB333:AB346")

# 2.8 Yol yüzey hataları: Y'de başlık, altında iki tedbir satırı
k = Y + "kazaya-etki-eden-yol-yuzey-hatalari"
HATA = [("Çukur", "1. Çukur"), ("Çökme / oturma", "2. Çökme"), ("Kabarma", "3. Kabarma"), ("Çatlak", "4. Çatlak"), ("Yüzey ayrışması / malzeme kaybı", "5. Yüzey"), ("Tekerlek izi / oluklaşma", "6. Tekerlek"), ("Ondülasyon / dalgalanma", "7. Ondülasyon"),
        ("Seviye farkı / basamak", "8. Seviye"), ("Bozuk yama / onarım yüzeyi", "9. Bozuk"), ("Rögar / kapak seviye bozukluğu", "10. Rögar"), ("Kenar kırılması / kaplama kenarı bozukluğu", "11. Kenar"), ("Birden fazla yüzey hatası", "12. Birden"), ("Diğer", "13. Diğer")]
ted = []
for i, (ad, b) in enumerate(HATA):
    r = 373 + 3 * i
    h(f"Y{r}", b)
    sinif(k, ad, sade(h(f"Z{r}", "Teknik Tanım:")), f"Z{r}")
    if ad != "Diğer":
        ted += [("", f"{ad} — {h(f'Z{r + 1}', 'Sürücü:')}"), ("", f"{ad} — {h(f'Z{r + 2}', 'Yol/İdare:').replace(':*', ':')}")]
tedbirler(k, ted, "Z374:Z408")
h("Z410", "Teknik Tanım: Kaza sonrasında yolun fiziksel deformasyon")
sinif(k, "Belirlenemedi", sade(h("Z410")), "Z410 (3.7 bloğuna taşmış)")

# 2.10 Yolun çevre özelliği: standart tanımlar kitapta 3.7 Konum bloğuna yazılmış (iki bloğun listesi yer değiştirmiş)
k = Y + "yolun-cevre-ozelligi"
for ad, r, b in (("Okul / eğitim alanı", 413, "Eğitim"), ("Sağlık tesisi çevresi", 414, "Sağlık"), ("Kamu / hizmet alanı", 415, "Kamu"), ("Ticari alan", 416, "Ticaret"), ("Toplu taşıma / terminal çevresi", 417, "Terminal"),
                 ("Rekreasyon / park / spor alanı", 419, "Spor"), ("Orman / doğal alan", 424, "Korunan"), ("Karma kullanım alanı", 426, "Karma")):
    h(f"L{r}", b)
    sinif(k, ad, h(f"M{r}"), f"M{r}")
h("C473", "Akaryakıt")
sinif(k, "Akaryakıt / dinlenme tesisi çevresi", h("E473", "Yakıt almak"), "E473")
tablo(k, "sinif", "Standart çevre tanımları (listede ayrı seçeneği olmayanlar)", ["Çevre", "Standart tanım"], [[h(f"L{r}"), h(f"M{r}")] for r in (418, 420, 421, 422, 423, 425)], "L418:M425")

# 2.11.1 Şerit çizgisi: "Aranan" ve nedensellik metni kitapta 3.9 Şerit sayısı bloğunda
k = Y + "yolun-serit-cizgisi"
for ad, r, e in (("Kesik çizgi", 533, "Kesik çizgi (Şerit/Bölüm çizgisi)"), ("Devamlı çizgi", 534, "Devamlı (düz) çizgi"), ("Çift devamlı çizgi", 535, "Çift devamlı çizgi"), ("Devamlı + kesik çizgi", 546, "Yan yana kesik ve devamlı çizgi"),
                 ("Kenar çizgisi", 536, "Yol kenar çizgisi (Banket/Refüj çizgisi)"), ("Birleşme / ayrılma çizgisi", 537, "Taralı alan / Kavşak ve yönlendirme çizgileri"), ("Geçici şerit çizgisi", 542, "Geçici çizgi (Sarı / Turuncu işaretleme)"),
                 ("Silinmiş / aşınmış", 541, "Silik / Aşınmış / Eksik çizgi"), ("Eski ve yeni çizgiler birlikte görünür", 543, "Çakışan / Hatalı / Yanıltıcı çizgi"), ("Diğer", 554, "Diğer"), ("Belirlenemedi", 555, "Belirlenemedi")):
    sinif(k, ad, etiketsiz(f"M{r}", e), f"M{r}")
tablo(k, "sinif", "Diğer yatay işaretleme türleri", ["İşaretleme", "Tanım"], [[e, etiketsiz(f"M{r}", e)] for r, e in ((538, "Yaya / Okul geçidi çizgileri"), (539, "Yavaşlama / Uyarı (Tırtıklı / Zikzak) çizgileri"), (540, "Yön okları ve yazı işaretlemeleri"),
      (544, "Hız kesici (Kasis / Hız kesici tümsek – kabartma ve enine uyarı şeridi)"), (545, "Sis çizgisi (Reflektif kenar/eksene yardımcı sis işaretlemesi)"))], "M538:M545")
yaz(k, "aranan", h("D493", "Aranan :"), "D493 (3.9 bloğunda)")
yaz(k, "nedensellikBagi", h("H542", "Nedensellik Bağı: Yatay işaretlemenin"), "H542")
yaz(k, "sonuc", h("C547", "Sonuç :"), "C547")
yaz(k, "sorumlular", "Sorumlular: " + " ".join(h(f"D{r}", b) for r, b in ((548, "Yol Bakım"), (549, "Sürücüler:"), (550, "Diğer:"))), "D548:D550")
metin(k, "nedTanim", h("F493", "Nedensellik Bağı : Şerit"), "F493 (3.9 bloğunda)")
metin(k, "nedTanim", h("F533", "Nedensellik Bağı: Hız kesici"), "F533")
for c, e in (("O558", "Hız kesici — "), ("O559", "Sis çizgisi — ")):
    metin(k, "mutalaa", e + h(c, "Teknik / Mütalaa Etkisi:"), c)
for c in ("Z538", "M566"):
    metin(k, "mutalaa", h(c, "Hukuki ve Takdir Notu:"), c)

# 2.13 Yol elemanları
k = Y + "yol-elemanlari"
for ad, r, e in (("Banket", 613, "Banket"), ("Orta refüj", 614, "Orta Refüj / Yan Refüj"), ("Yan refüj", 614, "Orta Refüj / Yan Refüj"), ("Bordür", 616, "Bordür"), ("Kaldırım / yaya yolu", 617, "Kaldırım / Yaya Yolu"), ("Bisiklet yolu / bisiklet şeridi", 618, "Bisiklet Yolu / Bisiklet Şeridi"),
                 ("Trafik adası", 619, "Trafik Adası / Kanalize Edici Ada"), ("Kanalize edici ada", 620, "Kanalize Edici Ada"), ("Otokorkuluk / çelik bariyer", 621, "Oto Korkuluk / Çelik Bariyer & Beton Bariyer (Ayırıcı)"), ("Beton bariyer / ayırıcı", 621, "Oto Korkuluk / Çelik Bariyer & Beton Bariyer (Ayırıcı)"),
                 ("Yaya korkuluğu / koruyucu korkuluk", 633, "Yaya Korkuluğu / Koruyucu Korkuluk"), ("Drenaj kanalı / yağmur suyu elemanı", 624, "Drenaj Kanalı / Yağmur Memezleri / Yol Altı Drenajı"), ("Menfez / yol altı drenaj elemanı", 625, "Menfez / Yol Altı Drenaj Elemanı"),
                 ("Şev / yarma / dolgu sınırı", 626, "Şev / Yarma / Dolgu Sınırı"), ("Delinatör / fiziksel yönlendirme elemanı", 627, "Delineatör / Fiziksel Yönlendirici & Esnek/Sabit Düşey İşaretleme Elemanı"), ("Esnek / sabit ayırıcı eleman", 628, "Esnek / Sabit Ayırıcı Eleman"),
                 ("Acil kaçış / güvenlik alanı", 629, "Acil Kaçış / Güvenlik Alanı"), ("Diğer yol elemanı", 630, "Diğer Yol Elemanı"), ("Yol elemanı bulunmuyor", 631, "Yol Elemanı Bulunmuyor")):
    sinif(k, ad, etiketsiz(f"M{r}", e), f"M{r}")
yaz(k, "aranan", h("D627", "Aranan :").rstrip(",") + ".", "D627")
yaz(k, "nedensellikBagi", h("D628", "Nedensellik Bağı :"), "D628")
yaz(k, "sonuc", h("F628", "Sonuç :"), "F628")
yaz(k, "sorumlular", "Sorumlular: " + " ".join(h(f"G{r}", b) for r, b in ((629, "Yol Bakım"), (630, "İnşaat"), (631, "Sürücüler:"), (632, "Diğer:"))), "G629:G632")
metin(k, "mutalaa", "\n".join(h(c) for c in ("AB639", "AB643", "AB645", "AB647", "AB649", "AB651", "AB653", "AB655", "AB657", "AB659", "AB661", "AB663")), "AB639:AB663")

# Eski şablon seçenek metinlerinin ST-02 sınıfıyla birebir örtüşenleri
k = Y + "kor-nokta-ve-gorus-engelleri"
for ad, r, c in (("Bina / yapı kaynaklı", 828, "Bina/Duvar"), ("Duvar / çit kaynaklı", 828, "Bina/Duvar"), ("Ağaç / bitki örtüsü kaynaklı", 829, "Ağaç"), ("Park etmiş araç kaynaklı", 830, "Park"), ("Düşey kurp / tepe kaynaklı", 831, "Tepe"), ("Yatay kurp / viraj kaynaklı", 832, "Viraj"), ("Büyük / ağır taşıt kaynaklı", 834, "Büyük")):
    h(f"C{r}", c)
    sinif(k, ad, h(f"E{r}"), f"E{r}")
k = Y + "yolda-calisma"
for ad, r, c in (("Yol yapım çalışması", 868, "Yol Çalışması"), ("Bakım / onarım çalışması", 870, "Onarım"), ("Temizlik / bakım faaliyeti", 869, "Bakım"), ("Diğer", 873, "Diğer")):
    h(f"C{r}", c)
    sinif(k, ad, kisa(h(f"D{r}")), f"D{r}")
yaz(k, "nedensellikBagi", h("D867", "NEDENSELLİK BAĞI :").replace("NEDENSELLİK BAĞI :", "Nedensellik Bağı:"), "D867")
k = Y + "yolda-calisma-isaretleme"
for ad, r, c in (("Koni / duba / delineatör mevcut", 907, "İşaretlemeli"), ("İşaretleme tam ve süreklilik gösteriyor", 909, "Tam"), ("İşaretleme eksik", 910, "eksik"), ("İşaretleme bulunmuyor", 911, "İşaretleme Yok")):
    h(f"C{r}", c)
    sinif(k, ad, h(f"E{r}"), f"E{r}")
k = Y + "yolda-aydinlatma-durumu"
for ad, r, c in (("Yetersiz aydınlatma", 989, "Görüş Mesafesinin"), ("Aşırı aydınlatma / kamaşma", 990, "Parıltı"), ("Düzensiz / homojen olmayan aydınlatma", 993, "Işık Homojenliği")):
    h(f"C{r}", c)
    sinif(k, ad, kisa(h(f"E{r}")), f"E{r}")
sinif(Y + "isikli-ve-sesli-uyarilar", "Acil durum / özel trafik uyarısı", h("E786", "Acil durum araçlarının"), "E786")

# ───────── Araç ─────────
# 3.1 Araç cinsi: 21–24. satırların tedbirleri kaymış (metnin içeriğine göre yerine kondu)
k = A + "arac-cinsi"
ARC = [s["ad"] for s in KB[k]["st02"]["siniflar"]][:25]
KAYMIS = {"Taksi": (1836, "Şehiriçi yolcu"), "Toplu taşıma aracı": (1833, "Durak yaklaşım"), "Yük taşıma aracı": (1834, "İstihap haddi"), "Tehlikeli madde taşıyan araç": (1835, "Turuncu levha")}
ted = []
for i, ad in enumerate(ARC):
    r = 1813 + i
    if not re.sub(r"\W", "", h(f"L{r}", f"{i + 1}.").lower()).startswith(re.sub(r"\W", "", f"{i + 1}" + ad.split("/")[0].split("+")[0].lower())[:9]):
        sys.exit(f"araç cinsi {ad}: {h(f'L{r}')}")
    sinif(k, ad, sade(h(f"M{r}", "Tanım:")), f"M{r}")
    t, b = KAYMIS.get(ad, (r, ""))
    ted.append((f"TEBCİN{i + 1:02d}", f"{ad} — {sade(h(f'Z{t}', 'Tedbir Alınabilirlik: ' + b))}"))
tedbirler(k, ted, "Z1813:Z1837 (21–24. satırlar yeniden eşlendi)")

# 3.3 Marka – renk – tip
k = A + "aracin-marka-renk-tip-bilgileri"
tedbirler(k, [("", h(f"X{r}", b)) for r, b in ((1895, "Otomotiv Boya"), (1896, "Tip ve Gövde"), (1897, "KGYS"))], "X1895:X1897")
metin(k, "tanim", h("Z1894", "Bilirkişilik pratiklerinde"), "Z1894")
metin(k, "mutalaa", "\n".join(re.sub(r"^\d\.\s*", "", h(f"Y{r}")) for r in (1897, 1898, 1899)), "Y1897:Y1899")
for c, b in (("H1900", "derece"), ("D1902", "adet"), ("D1904", "adet"), ("P1906", "inceleme"), ("N1912", "somut"), ("I1928", "sinif")):
    metin(k, b, h(c), c)

# 3.4 Kullanım amacı: açıklamalar satıra değil, başındaki ada göre
k = A + "aracin-kullanim-amaci"
for ad, r, e in (("Hususi", 1933, "Hususi Kullanım"), ("Ticari", 1934, "Ticari Kullanım"), ("Yolcu taşımacılığı", 1935, "Yolcu Taşımacılığı"), ("Servis taşımacılığı", 1938, "Servis Taşımacılığı"), ("Toplu taşıma", 1939, "Toplu Taşıma"), ("Taksi taşımacılığı", 1940, "Taksi / Faaliyet Amaçlı Kullanım"),
                 ("Acil sağlık hizmeti", 1941, "Acil / Görev Amaçlı Kullanım"), ("İtfaiye/acil müdahale", 1941, "Acil / Görev Amaçlı Kullanım"), ("Kolluk/güvenlik görevi", 1941, "Acil / Görev Amaçlı Kullanım"), ("Tarımsal faaliyet", 1942, "Tarımsal Kullanım"),
                 ("İnşaat/şantiye faaliyeti", 1943, "İş / Şantiye Kullanımı"), ("Özel amaçlı faaliyet", 1944, "Özel Amaçlı Kullanım")):
    sinif(k, ad, etiketsiz(f"M{r}", e), f"M{r}")
sinif(k, "Yük/eşya taşımacılığı", birles(etiketsiz("M1936", "Yük Taşımacılığı (Lojistik)"), h("M1937", ") kaza şiddetini")), "M1936:M1937")
for r, e in ((1945, "Kullanım Amacı – Fiilî Kullanım Farklılığı"), (1946, "Birleşik / Ortak Kullanım Nedenselliği")):
    metin(k, "adet", h(f"M{r}", e), f"M{r}")
tedbirler(k, [("", h(f"X{r}", b)) for r, b in ((1934, "Fiili Kullanım"), (1935, "Amaç Odaklı"), (1936, "Altyapı"))], "X1934:X1936")
metin(k, "mutalaa", "\n".join(numarasiz(h(f"Y{r}")) for r in (1936, 1937, 1938)), "Y1936:Y1938")
for c, b in (("H1942", "derece"), ("P1946", "inceleme"), ("D1948", "adet"), ("N1953", "somut"), ("K1967", "sinif")):
    metin(k, b, h(c), c)

# 3.5 Fenni muayene: sınıf listesinin üstüne araç grubu başlıkları yazılmış → rehber tablo; sınıf listesi korunur
k = A + "aracin-fenni-muayenesi"
GRUP = [(1975, "Özel Araçlar (Şahsi Binek)"), (1976, "Özel Araçlar - Ticari Kol (Taksi, Servis, Dolmuş)"), (1977, "Tüzel Araçlar - Tehlikeli Madde ve Özel Yük Taşımacılığı (ADR'li Araçlar)"), (1978, "Tüzel Araçlar - Kamu Filoları ve Resmi Araçlar"), (1979, "Tüzel Araçlar - Özel Sektör Filoları (Şirket Araçları ve Lojistik)")]
tablo(k, "sinif", "Araç grubuna göre muayene / denetim", ["Araç grubu", "Muayene ve denetim"], [[e, etiketsiz(f"M{r}", e)] for r, e in GRUP], "M1975:M1979")
for c, b in (("H1982", "derece"), ("P1989", "inceleme"), ("N1996", "somut")):
    metin(k, b, h(c), c)

# 3.11 Gabari ve yükleme: tanım / tedbir / mütalaa 20 nedensellik maddesine ait (sınıflara değil); 20. satırda tanım ile tedbir yer değiştirmiş
k = A + "gabari-ve-yukleme"
NED = [m["metin"] for m in KB[k]["st02"]["nedensellikAdedi"]["maddeler"] if str(m.get("kod", "")).startswith("NED-GBY-")]
sat = []
for i, ad in enumerate(NED):
    r = 2213 + i
    h(f"X{r}", f"{i + 1}. {ad.split('/')[0].split()[0].capitalize()[:4]}")
    t, d = (f"M{r}", f"Y{r}") if i < 19 else (f"Y{r}", f"M{r}")
    sat.append([ad, sade(h(t, "Tanım:")), sade(h(d, "Tedbir:")), sade(h(f"Z{r}", "Mütalaa:"))])
tablo(k, "adet", "Nedensellik maddelerine göre tanım, tedbir ve mütalaa", ["Madde", "Tanım", "Tedbir", "Mütalaa"], sat, "M2213:Z2232")
tedbirler(k, [("", f"{s[0]} — {s[2]}") for s in sat], "Y2213:Y2231, M2232")
for c, b in (("H2222", "derece"), ("P2232", "inceleme"), ("N2239", "somut")):
    metin(k, b, h(c), c)

# 3.13 Yükün değeri: 20 nedensellik maddesi
k = A + "yukun-degeri"
NED = [m["metin"] for m in KB[k]["st02"]["nedensellikAdedi"]["maddeler"] if str(m.get("kod", "")).startswith("NED-YDG-")]
sat = []
for i, ad in enumerate(NED):
    r = 2813 + i
    h(f"E{r}", f"{i + 1}. {ad.split('/')[0].split()[0].capitalize()[:4]}")
    sat.append([ad, sade(h(f"J{r}", "Tanım:")), sade(h(f"X{r}", "Tedbir:")), sade(h(f"Z{r}", "Mütalaa:"))])
tablo(k, "adet", "Nedensellik maddelerine göre tanım, tedbir ve mütalaa", ["Madde", "Tanım", "Tedbir", "Mütalaa"], sat, "J2813:Z2832")
tedbirler(k, [("", f"{s[0]} — {s[2]}") for s in sat], "X2813:X2832")
metin(k, "sinif", h("K2837", "Sigorta beyan"), "K2837")

# 3.24 Fren sistemleri: 24 araç türüne göre
k = A + "arac-fren-sistemleri"
sat = []
for i in range(24):
    r = 3373 + i
    ad = numarasiz(h(f"F{r}", f"{i + 1}."))
    sat.append([ad, sade(h(f"Y{r}")), sade(h(f"X{r}", "Tedbir:")), sade(h(f"Z{r}", "Mütalaa:"))])
assert "havalı" in sat[2][1] and "Retarder" in sat[2][2] and "Tank" in sat[17][3], "fren satırları kaymış"
tablo(k, "tedbir", "Araç türüne göre fren sistemi: tanım, tedbir ve mütalaa", ["Araç türü", "Tanım", "Tedbir", "Mütalaa"], sat, "F3373:Z3396")
tedbirler(k, [("", f"{s[0]} — {s[2]}") for s in sat], "X3373:X3396")
metin(k, "derece", " ".join(h(c) for c in ("H3382", "H3383")), "H3382:H3383")

# 3.12.6 Tehlikeli madde: bankadaki tek boş "nedensellik tanımı" (tam tanım E sütununda)
k = A + "tehlikeli-madde-ve-ozel-yuk-sigortalari"
yaz(k, "nedensellikTanimi", h("E2473", "Tehlikeli madde veya özel yükün teknik nedenselliği"), "E2473")

# Diğer araç kartlarının bölüm notları (bilirkişiye rehber; rapora girmez)
NOT = {
    "tasit-sahibi": [("J2022", "derece"), ("P2031", "inceleme"), ("M2036", "somut"), ("K2046", "sinif")],
    "aracin-emniyet-kemeri": [("H2062", "derece"), ("D2069", "adet"), ("E2069", "adet"), ("M2076", "somut"), ("K2081", "sinif")],
    "yolcu-adedi": [("H2102", "derece"), ("P2109", "inceleme"), ("M2115", "somut")],
    "araca-ait-ozel-tertibatlar": [("H2142", "derece"), ("D2149", "adet"), ("E2149", "adet"), ("P2152", "inceleme"), ("M2158", "somut")],
    "aracin-istihap-haddi": [("H2182", "derece"), ("P2192", "inceleme"), ("M2197", "somut")],
    "zorunlu-trafik-sigortasi": [("H2252", "derece"), ("E2268", "adet"), ("P2270", "inceleme")],
    "kasko-sigortasi": [("E2308", "adet"), ("D2308", "adet"), ("P2310", "inceleme")],
    "ihtiyari-mali-sorumluluk-sigortasi": [("E2346", "adet"), ("D2346", "adet"), ("N2354", "somut")],
    "zorunlu-koltuk-ferdi-kaza-sigortasi": [("H2381", "derece"), ("G2386", "nedTanim"), ("G2387", "nedTanim")],
    "tasimacilik-ve-yuk-sigortalari": [("H2421", "derece"), ("O2439", "somut")],
    "yesil-kart-sigortasi": [("E2508", "adet"), ("D2508", "adet"), ("H2501", "derece")],
    "sinir-sigortasi": [("E2549", "adet"), ("D2549", "adet")],
    "guvence-hesabi": [("H2581", "derece")],
    "sigorta-onarim-ve-parca-degisim-gecmisi": [("E2670", "adet"), ("P2677", "inceleme")],
    "yukun-cinsi": [("H2861", "derece")],
    "yukun-son-hali": [("E2915", "adet"), ("K2929", "sinif")],
    "aracin-avadanliklari": [("I2941", "derece")],
}
for kart, xs in NOT.items():
    for c, b in xs:
        metin(A + kart, b, h(c), c)
for kart, c, b in (("yolda-aydinlatma-durumu", "P986", "inceleme"), ("kaza-yeri-isaretleme", "I739", "derece"), ("yolun-dikey-egimi", "K708", "sinif"), ("egimli-yol", "K1270", "sinif"), ("virajli-yol", "K1355", "sinif"), ("gecici-sonradan-degisen-olay-yeri-durumu", "H1692", "derece"), ("kazanin-meydana-geldigi-yerin-konumu", "E412", "adet")):
    metin(Y + kart, b, h(c), c)

YASAK = re.compile(r"ister misiniz|istersiniz|let me know|sunmuş olduğunuz|geliştirdiğimiz|görselde yer alan|\$|\\\(|Güneş gözlüğü|#REF", re.I)
for kayit in KAYIT:
    t = json.dumps(kayit["deger"], ensure_ascii=False)
    if YASAK.search(t):
        sys.exit(f"alınmaması gereken metin: {kayit['kart']} {kayit['kaynak']}: {YASAK.search(t).group(0)}")
out = os.path.join(ROOT, "data/source/bilgi-bankasi/2026-12-19-tanimlar.json")
with open(out, "w", encoding="utf-8") as fh:
    json.dump({"kaynak": "Tanımlar.xlsx (19.12.2026)", "uretici": "scripts/bilgi/tanimlar_2026_12_19.py", "kayitlar": KAYIT}, fh, ensure_ascii=False, indent=1)
    fh.write("\n")
print(f"{len(KAYIT)} kayıt, {len({x['kart'] for x in KAYIT})} kart → {os.path.relpath(out, ROOT)}")
