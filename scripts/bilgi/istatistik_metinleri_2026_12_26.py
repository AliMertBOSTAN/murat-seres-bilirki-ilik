#!/usr/bin/env python3
"""bilgi-bankasi/Kitap1.xlsx (26.12.2026) → data/source/istatistik-metinleri/2026-12-26-kitap1.json

İstatistik sayfasındaki "Metin blokları (seçilebilir)" bölümünün TAM seçenek listeleri. Eski içerik yalnız eski formda
o an seçili duran değerleri taşıyordu; Kitap1'in 1-15 ve 20 numaralı sayfaları (B sütunu) listelerin tamamını verir.

Kullanım: `python3 scripts/bilgi/istatistik_metinleri_2026_12_26.py`, sonra `python3 scripts/extract/urun_sahibi_kararlari.py`
(içerik dosyalarını bu JSON'dan üretir; Excel olmadan yeniden derleme aynı içeriği verir). Excel yalnız okunur.

Metinler hücreden okunur, elle kopyalanmaz. Hangi aralığın hangi bloğa gittiği BLOKLAR'da; yazım düzeltmelerinin tamamı
DUZELTME (eski → yeni) ve PARCALI tablolarındadır — mahkemeye giden raporda kullanıldığı için yalnız açık yazım hataları
düzeltilir, anlam değiştirilmez. Tabloda kullanılmayan bir satır kalırsa betik durur (Excel değişmiş demektir).
JSON bilerek data/source/bilgi-bankasi dışında durur: oradaki her JSON kart katmanı olarak uygulanır.
"""
import json
import os
import sys

import openpyxl

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
KITAP = os.path.join(ROOT, "bilgi-bankasi/Kitap1.xlsx")
CIKTI = os.path.join(ROOT, "data/source/istatistik-metinleri/2026-12-26-kitap1.json")

# Eski içerikte (2.!B34:Z81, v2) seçili duran ve Kitap1 listelerinde bulunmayan değerler — kaybolmasın diye eklenir.
KAZALAR = "1!B4:B19"
KURUMLAR = "15!B3:B27"
SIKLIK = "16!G4:G11"
BLOKLAR = [
    # (id, başlık, [aralık | ("mevcut", [metin…])])
    ("kaza-cesitleri", "YOLDA OLUŞABİLECEK KAZA ÇEŞİTLERİ", [KAZALAR]),
    ("yol-ozelligi", "YOL ÖZELLİKLERİNE GÖRE", ["15!B62:B66"]),
    ("yol-geometrisi", "GEOMETRİSİNE GÖRE", ["15!B68:B71"]),
    ("trafik-yogunlugu", "TRAFİK YOĞUNLUĞUNA GÖRE", ["15!B73:B75"]),
    ("yol-cevre-kullanim", "ÇEVRE VE KULLANIM AMACINA GÖRE", ["15!B77:B84"]),
    ("yolun-etkisi", "YOLUN KAZAYA ETKİSİ", ["12!B4:B42"]),
    ("yol-eksiklikleri", "YOLDAKİ EKSİKLİKLER", [("mevcut", ["EKSİK YOK"]), "14!B4:B7", "14!B41:B151", ("mevcut", ["diğerleri"])]),
    ("arac-cinsleri", "YOLUN YOĞUN ARAÇ CİNSLERİ", ["20!B3:B29"]),
    ("siklik-arac", "OLASI SIKLIK ARAÇ", [SIKLIK]),
    ("siklik-yaya", "OLASI SIKLIK YAYA", [SIKLIK]),
    ("acil-durum", "SABOTAJ, ACİL DURUMLAR VE DİNLENME / BEKLEME YERLERİ", ["4!B3:B18", ("mevcut", ["Uygun"]), "13!B4:B17"]),
    ("kayiplar", "KAZADA OLUŞABİLECEK MADDİ VE MANEVİ KAYIPLAR", ["2!B4:B51", "19!E57:E63"]),
    ("cevre-zarari", "KAZA SONRASI ÇEVREYE VERİLEBİLECEK ZARARLAR", ["5!B4:B20"]),
    ("cevre-egitimi", "KAZA ÖNCESİ, SONRASI ÇEVREYE VERİLEBİLECEK ZARARLAR EĞİTİMİ", ["6!B4:B31"]),
    ("isg-sonuclari", "KAZA SONRASI İŞ SAĞLIĞI VE GÜVENLİĞİ SONUÇLARI", ["11!B4:B29"]),
    ("isg-egitimi", "KAZA ÖNCESİ, SONRASI İSG EĞİTİMİ", ["7!B3:B39"]),
    ("egitim-sistemi", "EĞİTİM SİSTEMİ", ["10!B4:B21", ("mevcut", ["e DEVLET", "İlgili Bakanlık"])]),
    ("onleme-onerisi", "OLABİLECEK KAZALARI ÖNLEME ÖNERİMİZ", ["3!B4:B15"]),
    ("onlenebilecek-kazalar", "ÖNLENEBİLECEK KAZALAR", [KAZALAR]),
    ("kazaya-yardim", "KAZAYA YARDIM", ["8!B3:B5", ("mevcut", ["Afat - İtfaiye - Ambulans"])]),
    ("kazaya-guvenlik", "KAZAYA GÜVENLİK", ["8!B6:B9"]),
    ("yardim-zamanlama", "YARDIM ZAMANLAMA", ["9!B4:B8"]),
    ("geregi-icin", "GEREĞİ İÇİN", [KURUMLAR, ("mevcut", ["Bölge karayolları Müdürlüğü"])]),
    ("bilgi-icin", "BİLGİ İÇİN", [KURUMLAR, ("mevcut", [
        "İlçe Jandarma", "İl Trafik", "Emniyet Genel Müdürlüğü", "Ulaştırma Bakanlığı", "Çevre ve şehircilik bakanlığı", "Paydaş firma",
        "İç İşleri Bakanliği", "Arem ARAŞTIRMA ve ETÜTLER MERKEZİ ", "Polis Akadesi Trafik Ensitisü"])]),
]
# Eski içerikteki ağırlıklı üç madde (2.!Q78:Q80, v2) — anahtarlar da DUZELTME'den geçer.
AGIRLIK = {"onlenebilecek-kazalar": {"Yandan Çarpma": 1, "Sabit Cisme Çarpma": 1.25, "Yoldan-Baket Kaldırım Çıkma": 2.25}}

# Yazım düzeltmeleri: eski (boşlukları sadeleştirilmiş hücre metni) → yeni. Baştaki / sondaki ve çift boşluklar ayrıca atılır.
DUZELTME = {
    # 1 — kaza çeşitleri
    "Devrilme- Düşme": "Devrilme-Düşme",
    "Araçtan- Yukarıdan Düşen Cisim": "Araçtan-Yukarıdan Düşen Cisim",
    "Yoldan-Baket Kaldırım Çıkma": "Yoldan-Banket Kaldırım Çıkma",
    "Yaya ya Çarpma": "Yayaya Çarpma",
    "Tekerlek çıkması,": "Tekerlek çıkması",
    # 3
    "Yoldaki mataryeli kaldırma": "Yoldaki materyali kaldırma",
    # 4
    "Araçda Yangın veya Arıza olması": "Araçta Yangın veya Arıza olması",
    # 7
    "Sağa dönüş kuralaları eğitimi": "Sağa dönüş kuralları eğitimi",
    # 8
    "Afat - İtfaiye - Ambulans Kolluk kuvveti": "AFAD - İtfaiye - Ambulans - Kolluk Kuvveti",
    "Afat - İtfaiye - Ambulans": "AFAD - İtfaiye - Ambulans",
    "Emniyet Karayollar Bölge Müd.": "Emniyet Karayolları Bölge Müd.",
    # 12
    "sol tarafı Dar yol": "Sol tarafı dar yol",
    "Yol Satında Gevşek Malz": "Yol Sathında Gevşek Malzeme",
    # 14
    "Siyalize sistem": "Sinyalizasyon sistemi",
    "Dingil Başina ... Tondan Fazla Yük Düşen Taşıt Giremez": "Dingil Başına ... Tondan Fazla Yük Düşen Taşıt Giremez",
    "Duraklamak ve Parketmek Yasaktır": "Duraklamak ve Park Etmek Yasaktır",
    "Haftanın Çift Günlerinde Parketmek Yasaktır": "Haftanın Çift Günlerinde Park Etmek Yasaktır",
    "Haftanın Tek Günlerinde Parketmek Yasaktır": "Haftanın Tek Günlerinde Park Etmek Yasaktır",
    "Parketmek Yasaktır": "Park Etmek Yasaktır",
    "İki Yönlu Trafik": "İki Yönlü Trafik",
    "iş makinası çıkabilir": "İş makinası çıkabilir",
    "Otoyol Şerit Düzenleme Levhasi": "Otoyol Şerit Düzenleme Levhası",
    # 20 — taşıt cinsi adının sonunda kalmış iki nokta
    "Bisiklet:": "Bisiklet",
    "Kamu Hizmeti Taşıtı:": "Kamu Hizmeti Taşıtı",
    # eski içerikten gelenler
    "diğerleri": "Diğerleri",
    "e DEVLET": "e-Devlet",
    "Bölge karayolları Müdürlüğü": "Bölge Karayolları Müdürlüğü",
    "Çevre ve şehircilik bakanlığı": "Çevre ve Şehircilik Bakanlığı",
    "İç İşleri Bakanliği": "İçişleri Bakanlığı",
    "Polis Akadesi Trafik Ensitisü": "Polis Akademisi Trafik Enstitüsü",
}
# Sayfa 14'te levha adları parçalara bölünüp alfabetik sıralanmış: parçalar çıkarılır, tam ad ilk parçanın yerine konur.
PARCALI = [
    (["Belirli Miktardan", "Fazla Patlayıcı ve Parlayıcı Madde", "Fazla Su Kirletici Madde Taşıyan", "Giremez", "Taşıyan Taşıt"],
     ["Belirli Miktardan Fazla Patlayıcı ve Parlayıcı Madde Taşıyan Taşıt Giremez", "Belirli Miktardan Fazla Su Kirletici Madde Taşıyan Taşıt Giremez"]),
    (["Deniz veya Nehir", "Kıyısında Biten Yol"], ["Deniz veya Nehir Kıyısında Biten Yol"]),
]
# Aynı bloğun içinde, yalnız çoğul ekiyle ayrılan mükerrer
YAKIN_MUKERRER = {"Restoranlar veya kafeler": "Restoranlar veya kafe"}

WB = openpyxl.load_workbook(KITAP, data_only=True, read_only=True)
KULLANILAN = set()
CIKARILAN = []


def tr_kucuk(t):
    return t.replace("İ", "i").replace("I", "ı").lower()


def aralik(a):
    sayfa, hucreler = a.split("!")
    return [c.value for satir in WB[sayfa][hucreler] for c in satir]


def temiz(t):
    t = " ".join(str(t).split())
    if t in DUZELTME:
        KULLANILAN.add(t)
        return DUZELTME[t]
    return t


def blok(bid, baslik, parcalar):
    ham, kaynak = [], []
    for p in parcalar:
        if isinstance(p, tuple):
            ham += p[1]
            kaynak.append("önceki içerik (2.!B34:Z81)")
        else:
            ham += [v for v in aralik(p) if v is not None and str(v).strip()]
            kaynak.append(p)
    ham = [" ".join(str(v).split()) for v in ham]
    for parca, tam in PARCALI:
        if all(x in ham for x in parca):
            KULLANILAN.add(parca[0])
            i = ham.index(parca[0])
            ham[i:i + 1] = ["\0" + t for t in tam]  # \0: tam ad, parça temizliğinden korunur
            ham = [x for x in ham if x not in parca]
            ham = [x.lstrip("\0") for x in ham]
    items, gorulen = [], set()
    for v in ham:
        t = temiz(v)
        if t in YAKIN_MUKERRER and YAKIN_MUKERRER[t] in ham:
            KULLANILAN.add(t)
            CIKARILAN.append({"blok": bid, "metin": t, "neden": f"'{YAKIN_MUKERRER[t]}' ile mükerrer"})
            continue
        if tr_kucuk(t) in gorulen:
            CIKARILAN.append({"blok": bid, "metin": v, "neden": "mükerrer"})
            continue
        gorulen.add(tr_kucuk(t))
        items.append(t)
    b = {"id": bid, "title": baslik, "kaynak": " + ".join(dict.fromkeys(kaynak)), "items": items}
    if bid in AGIRLIK:
        b["agirlik"] = {temiz(k): w for k, w in AGIRLIK[bid].items()}
        eksik = [k for k in b["agirlik"] if k not in items]
        if eksik:
            sys.exit(f"{bid}: ağırlıklı madde listede yok: {eksik}")
    if not items:
        sys.exit(f"{bid}: liste boş")
    return b


def main():
    bloklar = [blok(*b) for b in BLOKLAR]
    bos = [k for k in [*DUZELTME, *YAKIN_MUKERRER, *(p[0][0] for p in PARCALI)] if k not in KULLANILAN]
    if bos:
        sys.exit(f"Düzeltme tablosunda kullanılmayan satır (Excel değişmiş olabilir): {bos}")
    veri = {
        "kaynak": "bilgi-bankasi/Kitap1.xlsx (26.12.2026)",
        "betik": "scripts/bilgi/istatistik_metinleri_2026_12_26.py",
        "duzeltmeler": [{"eski": e, "yeni": y} for e, y in DUZELTME.items()],
        "birlestirilenler": [{"parcalar": p, "tam": t} for p, t in PARCALI],
        "cikarilanlar": CIKARILAN,
        "blocks": bloklar,
    }
    os.makedirs(os.path.dirname(CIKTI), exist_ok=True)
    with open(CIKTI, "w", encoding="utf-8") as fh:
        fh.write(json.dumps(veri, ensure_ascii=False, indent=1) + "\n")
    for b in bloklar:
        print(f"{len(b['items']):4d}  {b['id']}")
    print(f"çıkarılan: {len(CIKARILAN)} → {os.path.relpath(CIKTI, ROOT)}")


if __name__ == "__main__":
    main()
