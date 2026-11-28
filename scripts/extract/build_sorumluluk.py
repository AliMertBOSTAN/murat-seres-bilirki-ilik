#!/usr/bin/env python3
"""Sorumluluk Puanlaması içeriği — Trafik Kazası Bilirkişiliği 001.xlsb.

Sayfalar ve zincir (ayrıntı: docs/sorumluluk-puanlamasi.md):
  SRNK (normatif toplam N = (1+KD)·ΣP)  →  SKKİ (kaçınma puanı S)  →  TKSR (suçun nevi + kaza hareketleri → çarpan)
  →  KŞDZ (şiddet düzeyi)  →  KNAT (kanaat: AA = S·(1+KD·Ç) − S·W/100; sıra → ASLİ / TALİ; oran = AA / ΣAA)

Bu betik yalnız METİNLERİ ve sabitleri çıkarır (sorular, ölçek etiketleri, sınıf bantları, çarpan katsayısı, notlar,
TCK maddeleri); hesap src/modules/sorumluluk/compute.ts'tedir. Çıktı: content/modules/sorumluluk/content.json
pyxlsb2 yoksa adım atlanır ve mevcut JSON korunur (normatif adımıyla aynı).
Kullanım: python3 scripts/extract/build_sorumluluk.py   (pyxlsb2 kurulu bir Python ile)
"""
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
XLSB = "Trafik Kazası Bilirkişiliği  001.xlsb"
OUT = "content/modules/sorumluluk/content.json"
SHEETS = ["TKSR", "KNAT", "SKKİ", "KŞDZ"]


def _col(i):
    s = ""
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def _load(path):
    from pyxlsb2 import open_workbook  # isteğe bağlı bağımlılık
    wb = open_workbook(path)
    out = {}
    for n in SHEETS:
        d = {}
        for row in wb.get_sheet_by_name(n).rows():
            for c in row:
                if c.value is None or c.value == "":
                    continue
                d[f"{_col(c.col + 1)}{c.row.num + 1}"] = c.value
        out[n] = d
    return out


def _t(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return re.sub(r"[\s ]+", " ", str(v)).strip()


def _bant(s):
    """'Yükseltici Taksir        9-17' → {ad, min, max}"""
    m = re.match(r"(.+?)\s+(\d+)\s*-\s*(\d+)$", _t(s))
    return {"ad": m.group(1).strip(), "min": int(m.group(2)), "max": int(m.group(3)), "kaynak": "TKSR!AA148:AJ148"}


def build(note=print):
    path = os.path.join(ROOT, XLSB)
    if not os.path.exists(path):
        note(f"[sorumluluk] {XLSB} yok; atlandı.")
        return None
    try:
        W = _load(path)
    except ImportError:
        note("[sorumluluk] pyxlsb2 kurulu değil; mevcut sorumluluk içeriği korundu (pip install pyxlsb2).")
        return None
    T, K, S, D = W["TKSR"], W["KNAT"], W["SKKİ"], W["KŞDZ"]
    olcek = [{"puan": 5, "ad": "Evet"}, {"puan": 4, "ad": "Yeterli"}, {"puan": 3, "ad": "Normatif"}, {"puan": 2, "ad": "Yetersiz"}, {"puan": 1, "ad": "Hayır"}]
    # başlık hücrelerinden doğrula: "EVET 5", "Yeterli", "Normatif 3", "Yetersiz 2", "HAYIR 1"
    assert _t(T["AA12"]).startswith("EVET") and _t(T["AM12"]).startswith("HAYIR"), (T["AA12"], T["AM12"])
    madde = lambda d, r: {"kod": _t(d[f"B{r}"]).split(" ")[0].rstrip("-"), "metin": re.sub(r"^\d+(\.\d+)?-\s*", "", _t(d[f"B{r}"]))}
    data = {
        "kaynak": XLSB,
        "sucunNevi": {
            "baslik": _t(T["B12"]),
            "olcek": olcek,
            "aciklama": _t(T["B11"]),
            "surucuSorulari": [_t(T[f"C{r}"]) for r in range(13, 20)],
            "zilyetSorulari": [_t(T[f"C{r}"]) for r in range(67, 74)],
            "bilincliTaksirTanimi": _t(T.get("AW30")),
            "not": _t(T["B21"]),
            "kaynakHucre": "TKSR!C13:AP20 (sürücü), C67:AP74 (zilyet)",
        },
        "kazaHareketi": {
            "baslik": _t(T["B76"]),
            "talimat": _t(T["Q77"]),
            "surucuOlcek": [_t(T[c]) for c in ("AA77", "AD77", "AG77", "AJ77", "AM77")],
            "kurumOlcek": [_t(T[c]) for c in ("AA127", "AD127", "AG127", "AJ127", "AM127")],
            "gruplar": [{"baslik": _t(T["B79"]), "maddeler": [madde(T, 80), madde(T, 81)]}, {"baslik": _t(T["B83"]), "maddeler": [madde(T, 84), madde(T, 85), madde(T, 86)]}],
            "kurumGruplari": [{"baslik": _t(T["B129"]), "maddeler": [madde(T, 130), madde(T, 131)]}, {"baslik": _t(T["B133"]), "maddeler": [madde(T, 134), madde(T, 135), madde(T, 136)]}],
            "delilSecenekleri": [_t(T[c]) for c in ("AA87", "AD87", "AG87", "AJ87", "AM87")],
            "delilBaslik": _t(T["B88"]),
            "kaynakHucre": "TKSR!B76:AP89 (sürücü), B126:AP137 (kurum / zilyet)",
        },
        "carpan": {
            "baslik": _t(T["B147"]),
            "katsayi": float(T["Y148"]),
            "aciklama": _t(T["Q148"]),
            "siniflar": [_bant(T[c]) for c in ("AA148", "AD148", "AG148", "AJ148")],
            "notlar": [_t(T["B153"]), _t(T["B155"])],
            "kaynakHucre": "TKSR!Y148, AR148 = AVERAGE(suçun nevi, kaza hareketleri) × Y148",
        },
        "kacinma": {
            "baslik": "SÜRÜCÜ KAZADAN KAÇINMA HESAPLAMASI",
            "not": _t(S.get("B23")),
        },
        "siddet": {
            "baslik": _t(D["B7"]),
            "etiketler": [_t(K[f"AX{r}"]) for r in range(12, 17)],  # 1 Ölümlü … 5 Maddi Hasarlı (KNAT!N18 formülü ile aynı sıra)
            "ulkeBaslik": _t(K["B18"]),
            "olusumBaslik": _t(K["B20"]),
            "karsilastirma": ["Normatif Kaza", "Şiddet Düzeyi Yüksek", "Şiddet Düzeyi Düşük"],  # KNAT!X20
            "kaynakHucre": "KŞDZ!AQ (taraf başına şiddet), KNAT!AR7 / AS7, N18, X20",
        },
        "kanaat": {
            "baslik": _t(K["B7"]),
            "kusurEtiketleri": ["ASLİ KUSUR", "1. TALİ KUSUR", "2. TALİ KUSUR", "3. TALİ KUSUR"],  # KNAT!AL (RANK.EQ)
            "kusursuz": "KUSURSUZ",
            "hakimNotu": _t(K["B16"]),
            "riskNotu": _t(K["B17"]),
            "kaynakHucre": "KNAT!AA9:AL16 (tablo 1), AA33:AL40 (yüzde), AA56:AL63 (şiddet ağırlıklı yüzde)",
        },
        "hukuk": {
            "tck22": [_t(K[f"AZ{r}"]) for r in range(12, 18)],
            "tck137": [_t(K[f"AU{r}"]) for r in range(5, 10) if _t(K.get(f"AU{r}"))],
            "tck137Baslik": _t(K["AU2"]),
        },
    }
    os.makedirs(os.path.dirname(os.path.join(ROOT, OUT)), exist_ok=True)
    with open(os.path.join(ROOT, OUT), "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    note(f"[sorumluluk] {len(data['sucunNevi']['surucuSorulari'])} suçun nevi sorusu, {sum(len(g['maddeler']) for g in data['kazaHareketi']['gruplar'])} kaza hareketi, {len(data['carpan']['siniflar'])} sınıf bandı → {OUT}")
    return data


if __name__ == "__main__":
    build()
