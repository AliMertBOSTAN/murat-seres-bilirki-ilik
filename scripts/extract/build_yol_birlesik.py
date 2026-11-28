#!/usr/bin/env python3
""""2. Yol Elemanları" (ST-02) ile "Yol ve Çevre" (v1 '3' sayfası şablonu) tek bölümde birleşir: 2. Yol ve Çevre Elemanları.

İki bölüm aynı konuları işler (aynı Grş 1 / Veri Girişi alanları). Birleşmede:
  - Ana kart ST-02 kartıdır. Karşılığı olan v1 kartının metinleri (seçeneğe özel Açıklama / Nedensellik / Sorun tabloları,
    etken düzeyi metinler, İnceleme Durumu'na bağlı koşullu metinler) ST-02 kartına "tamamlayıcı" olarak eklenir; kartta
    seçilen sınıfa karşılık gelen metin gösterilir ve rapora girer.
  - v1 kartı kimliğiyle korunur (eski dosyalardaki girişler bozulmaz), bölümü 'yol-elemanlari' olur ve legacy kalır:
    Ayarlar › "v1 şablonu kartlarını göster" açıkken ST-02 karşılığının hemen ardında görünür.
  - ST-02'de taslak kalan 2.2 Saat/Dakika yerine v1'in tam "Saat/Dakika" kartı 2.2 olarak bölümde yer alır.
  - Karşılığı olmayan ST-02 bloğu "3.3 Yolun Tipi" 2.5.1 olarak araya alınır.
Eşleme aşağıda açıkça yazılıdır (metin elle kopyalanmaz; her tamamlayıcı v1 kaynak hücresini taşır).
"""
import re
from collections import OrderedDict

GROUP = "yol-elemanlari"
TITLE = "2. Yol ve Çevre Elemanları"

# v1 (yol-cevre.<x>) → ST-02 (yol-elemanlari.<y>)
ESLEME = {
    "gun-durumu": "gun-durumu", "hava-durumu": "hava-durumu", "yolun-sinifi": "yolun-sinifi", "yolun-akis-yonu": "yolun-akis-yonu",
    "yolun-kaplama-tipi": "yolun-kaplama-cinsi", "yolun-yuzeyi": "yolun-yuzeyi", "kazaya-etki-eden-yol-yuzey-hatalari": "kazaya-etki-eden-yol-yuzey-hatalari",
    "kazanin-meydana-geldigi-yerin-konumu": "kazanin-meydana-geldigi-yerin-konumu", "yolun-cevre-ozelligi": "yolun-cevre-ozelligi",
    "yolun-serit-sayisi": "yolun-serit-sayisi", "serit-cizgisi": "yolun-serit-cizgisi", "yolun-platformu": "yolun-platformu", "yol-elemanlari": "yol-elemanlari",
    "kaza-yeri-yatay-dikey-egimi": "karakteristik-yol-yapisi", "kaza-yeri-isaretleme": "kaza-yeri-isaretleme", "isikli-sesli-uyarilar": "isikli-ve-sesli-uyarilar",
    "kor-nokta-ve-gorus-engelleri": "kor-nokta-ve-gorus-engelleri", "yolda-calisma": "yolda-calisma", "yolda-calisma-isaretleme-durumu": "yolda-calisma-isaretleme",
    "gecit-ozellikleri": "gecitler", "yaya-gecidi": "gecitler", "aydinlatma-durumu": "yolda-aydinlatma-durumu", "cevre-ve-diger-ozellikler": "cevre-ve-diger-ozellikler",
    "yolun-ozelligi": "yolun-yuzeyi-2", "yolun-yapi-ozelligi": "yolun-yapi-ozelligi", "viraj": "virajli-yol", "duz-yol": "duz-yol",
    "isikli-kontrol": "isikli-kontrollu-yol-alan", "egimli-yol": "egimli-yol", "diger": "diger-karakteristik-yol-yapisi",
}
SAAT_V1, SAAT_ST02 = "saat-dakika", "saat-dakika"
YOLUN_TIPI = ("yolun-tipi", "2.5.1")


def _clean(t):
    return re.sub(r"\s+", " ", str(t or "")).strip()


def _key(t):
    return re.sub(r"^\s*\d+[.)]?\s*", "", _clean(t)).strip(" :")


def tamamlayici(v1):
    """v1 kartının metinlerini seçenek ve durum bazında toplar."""
    secenek = OrderedDict()
    genel, kosullu = OrderedDict(), []
    for alan in ("aciklama", "nedensellik", "sorun", "sonuc"):
        src = (v1.get("fields") or {}).get(alan)
        if not src:
            continue
        kind = src.get("kind")
        if kind == "option":
            for row in src.get("table") or []:
                ad, metin = _key(row.get("key")), _clean(row.get("text"))
                if ad and metin and not ad.endswith(":"):
                    secenek.setdefault(ad, OrderedDict(ad=ad))[alan] = metin
        elif kind == "text" and _clean(src.get("text")):
            genel[alan] = _clean(src.get("text"))
        elif kind == "conditional":
            for b in src.get("branches") or []:
                then = b.get("then") or {}
                metin = _clean(then.get("text"))
                if metin:
                    kosullu.append(OrderedDict(alan=alan, kosul=f"{src.get('on')} = {b.get('when')}", metin=metin))
            els = src.get("else") or {}
            if _clean(els.get("text")):
                kosullu.append(OrderedDict(alan=alan, kosul="diğer", metin=_clean(els.get("text"))))
    for o in v1.get("options") or []:  # options tablosunda olup fields tablosunda olmayan metinler
        ad = _key(o.get("label"))
        if not ad or ad.endswith(":"):
            continue
        for alan in ("aciklama", "nedensellik", "sorun"):
            if _clean(o.get(alan)) and alan not in secenek.get(ad, {}):
                secenek.setdefault(ad, OrderedDict(ad=ad))[alan] = _clean(o.get(alan))
    lib = (v1.get("sourceRef") or {}).get("library") or {}
    return OrderedDict(id=v1["id"], baslik=_clean(re.sub(r"^\s*[\d.]+\s*", "", v1.get("title", ""))), kaynak=f"{lib.get('sheet', 'Tanım')}!{lib.get('cell', '')}",
                       aranan=_clean(v1.get("aranan")), secenekler=list(secenek.values()), genel=genel, kosullu=kosullu)


def apply(factors_by_group, note, inconsistency):
    yc = factors_by_group.pop("yol-cevre", [])
    ye = factors_by_group.get(GROUP, [])
    by = {f["id"].split(".", 1)[1]: f for f in ye}
    after = OrderedDict()  # ST-02 id → ardına gelecek v1 kartları
    saat = None
    rep = {"tamamlanan": [], "tasinan": [], "eslesmeyen": []}
    for f in yc:
        suf = f["id"].split(".", 1)[1]
        f["group"] = GROUP
        if suf == SAAT_V1:
            saat = f
            f["legacy"] = False
            f["displayCode"], f["title"] = "2.2.", "2.2 SAAT/DAKİKA"
            # Excel v1 numarası (1.4.) alt başlıkta ve ek dosya metninde de 2.2 olur
            f["subTitle"] = re.sub(r"^\s*1\.4\.?", "2.2.", f.get("subTitle") or "")
            ek = f.get("ekDosya") or {}
            if ek.get("kod"):
                ek["kod"] = re.sub(r"^\s*1\.4\.?", "2.2.", ek["kod"])
            for part in ek.get("parts") or []:
                if part.get("text"):
                    part["text"] = re.sub(r"^\s*1\.4\.?", "2.2.", part["text"])
            rep["tasinan"].append(f["id"])
            continue
        hedef = by.get(ESLEME.get(suf, ""))
        f["legacy"] = True
        if not hedef:
            rep["eslesmeyen"].append(f["id"])
            inconsistency("YOL-BIRLESIK-ESLESMEDI", f"Yol ve Çevre kartı eşleşmedi: {f['title']}", f"{f['id']} için ST-02 karşılığı tanımlı değil; eski şablon kartı olarak bölümde kalır.", [])
            after.setdefault("__son__", []).append(f)
            continue
        hedef.setdefault("tamamlayicilar", []).append(tamamlayici(f))
        f["birlesikHedef"] = hedef["id"]
        after.setdefault(hedef["id"], []).append(f)
        rep["tamamlanan"].append((hedef["id"], f["id"]))
    # 3.3 Yolun Tipi → 2.5.1
    yt = by.get(YOLUN_TIPI[0])
    if yt and not yt["displayCode"].startswith("2."):
        name = re.sub(r"^\s*[\d.]+\s*", "", yt["title"])
        yt["displayCode"], yt["title"] = YOLUN_TIPI[1] + ".", f"{YOLUN_TIPI[1]} {name}"
    # Sıra: ST-02 sırası; 2.2 yerine v1 Saat/Dakika (ST-02 2.2 taslak olarak hemen ardında), eşleşen v1 kartları karşılığının ardında
    out = []
    for f in ye:
        suf = f["id"].split(".", 1)[1]
        if suf == SAAT_ST02 and saat is not None:
            out.append(saat)
        out.append(f)
        out.extend(after.get(f["id"], []))
    out.extend(after.get("__son__", []))
    factors_by_group[GROUP] = out
    note(f"[Yol birleşik] {len(rep['tamamlanan'])} ST-02 kartına v1 tamamlayıcısı eklendi; v1 Saat/Dakika 2.2 olarak taşındı; eşleşmeyen {len(rep['eslesmeyen'])}.")
    return rep
