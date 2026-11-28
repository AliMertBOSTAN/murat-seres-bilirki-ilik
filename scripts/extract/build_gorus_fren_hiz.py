#!/usr/bin/env python3
"""Görüş Mesafesi – Fren İzi – Hız Analizi modülünün içeriğini Excel'den çıkarır.

Kaynak : Gorus_Mesafesi_Fren_Izi_Hiz_Analiz_Sistemi.xlsx (depo kökü)
         'Sürücü Analizi' (girdi/çıktı sütunları, doğrulama sınırları, hücre yorumları, formüller, örnek satırlar),
         'Açıklamalar' (kullanım ve teknik sınırlar), 'Hız Kontrol Tablosu' (parametreli örnek tablo)
Çıktı  : content/modules/gorus-fren-hiz/content.json
         tests/golden/expected-gorus-fren-hiz.json  (Excel'in önbellekteki hesap sonuçları — altın test)
Metinler elle kopyalanmaz; renk (mavi = ölçüm girdisi, sarı = ayarlanabilir parametre, gri = hesap) Excel dolgusundan okunur.
Kullanım: /usr/bin/python3 scripts/extract/build_gorus_fren_hiz.py
"""
import json
import os
import re

from openpyxl import load_workbook

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "Gorus_Mesafesi_Fren_Izi_Hiz_Analiz_Sistemi.xlsx")

# Sütun → kalıcı anahtar (uygulama veri yolu suruculer[i].gfh.<anahtar>)
ANAHTAR = {
    "B": "gorusMesafesi", "C": "frenIzi", "D": "mu", "E": "tepkiSuresi", "F": "egim", "G": "kameraMesafe", "H": "kameraSure",
    "I": "kameraHiz", "J": "frenIziHiz", "K": "etkinYavaslama", "L": "tepkiMesafesi", "M": "frenMesafesi", "N": "durmaMesafesi",
    "O": "gorusAzamiHiz", "P": "gorusMarji", "Q": "onDegerlendirme",
}
RENK = {"FFD9EAF7": "olcum", "FFFFF2CC": "parametre", "FFF2F2F2": "hesap"}


def clean(v):
    if v is None:
        return None
    if isinstance(v, str):
        return re.sub(r"[ \t]+", " ", v.replace("\r", "")).strip()
    return v


def birim(label):
    m = re.search(r"\(([^()]*(?:m|sn|km/sa|%|m/sn²))\)", label or "")
    return m.group(1) if m else None


def main():
    wb = load_workbook(SRC)
    wv = load_workbook(SRC, data_only=True)
    ws, sv = wb["Sürücü Analizi"], wv["Sürücü Analizi"]

    sinir = {}
    for dv in ws.data_validations.dataValidation:
        for rng in str(dv.sqref).split():
            col = rng[0]
            for c in sorted({rng[0], rng.split(":")[-1][0]}):
                for cc in [chr(x) for x in range(ord(rng[0]), ord(rng.split(":")[-1][0]) + 1)]:
                    lo = float(dv.formula1) if dv.formula1 is not None else None
                    hi = float(dv.formula2) if dv.formula2 is not None else None
                    sinir[cc] = {"min": lo, "max": hi, "operator": dv.operator, "kaynak": f"'Sürücü Analizi'!{rng}"}
            del col

    sutunlar = []
    for col in "BCDEFGHIJKLMNOPQ":
        h = ws[f"{col}4"]
        label = clean(h.value)
        tur = RENK.get(ws[f"{col}5"].fill.fgColor.rgb, "hesap")
        s = {
            "sutun": col, "key": ANAHTAR[col], "label": label.replace("\n", " "), "labelSatirli": label, "birim": birim(label.replace("\n", " ")),
            "tur": tur, "yorum": clean(h.comment.text) if h.comment else None, "kaynak": f"'Sürücü Analizi'!{col}4",
        }
        if col in sinir:
            s["sinir"] = sinir[col]
        f5 = ws[f"{col}5"].value
        if isinstance(f5, str) and f5.startswith("="):
            s["excelFormul"] = f5
        if tur == "parametre":
            s["varsayilan"] = ws[f"{col}9"].value  # boş satırda (9) yalnız varsayılan kalır
        sutunlar.append(s)

    kosullu = []
    for k, rules in ws.conditional_formatting._cf_rules.items():
        for r in rules:
            kosullu.append({"aralik": str(k.sqref), "operator": r.operator, "deger": r.formula[0], "dolgu": r.dxf.fill.fgColor.rgb if r.dxf and r.dxf.fill else None})

    satirlar = []
    beklenen = []
    for r in range(5, ws.max_row + 1):
        ad = clean(ws[f"A{r}"].value)
        if not ad:
            continue
        g = {ANAHTAR[c]: ws[f"{c}{r}"].value for c in "BCDEFGH"}
        satirlar.append({"satir": r, "ad": ad, "girdi": g})
        beklenen.append({"satir": r, "girdi": g, "cikti": {ANAHTAR[c]: sv[f"{c}{r}"].value for c in "IJKLMNOPQ"}})

    # Q: IF(I="", <kameraYok>, IF(B="", <gorusYok>, IF(N<=B, <gorusIcinde>, <gorusuAsiyor>)))
    metinler = [m for m in re.findall(r'"([^"]*)"', ws["Q5"].value) if m and not m.startswith(",")]
    on_deg = dict(zip(["kameraYok", "gorusYok", "gorusIcinde", "gorusuAsiyor"], metinler))
    assert len(on_deg) == 4, metinler

    a = wb["Açıklamalar"]
    aciklamalar = []
    for r in range(3, a.max_row + 1):
        k, m = clean(a[f"A{r}"].value), clean(a[f"B{r}"].value)
        if not k:
            continue
        mm = re.match(r"(\d+)\.\s*(.*)", k)
        aciklamalar.append({"no": int(mm.group(1)) if mm else None, "baslik": mm.group(2) if mm else k, "metin": m, "kaynak": f"Açıklamalar!A{r}:B{r}"})

    h = wb["Hız Kontrol Tablosu"]
    hv = wv["Hız Kontrol Tablosu"]
    hizlar = [h[f"A{r}"].value for r in range(5, h.max_row + 1) if isinstance(h[f"A{r}"].value, (int, float))]
    hiz_basliklar = [clean(h.cell(4, c).value) for c in range(1, 9)]
    gorus_m = re.search(r"=(\d+(?:\.\d+)?)-", h["H5"].value)
    mu_m = re.search(r"\*([\d.]+)$", h["E5"].value)
    g_m = re.search(r"=([\d.]+)\*", h["E5"].value)
    kontrol = {
        "baslik": clean(h["A1"].value), "not": clean(h["A2"].value), "basliklar": hiz_basliklar, "hizlar": hizlar,
        "gorusMesafesi": float(gorus_m.group(1)), "mu": float(mu_m.group(1)), "tepkiSuresi": h["C5"].value, "g": float(g_m.group(1)),
        "formuller": {c: h[f"{c}5"].value for c in "BCDEFGH"}, "kaynak": "'Hız Kontrol Tablosu'!A4:H29",
    }
    kontrol_beklenen = [{"hiz": hv[f"A{r}"].value, **{k: hv[f"{c}{r}"].value for c, k in zip("BDEFGH", ["hizMs", "tepkiMesafesi", "etkinYavaslama", "frenMesafesi", "durmaMesafesi", "marj"])}} for r in range(5, h.max_row + 1)]

    g_sabit = float(re.search(r"9\.81", ws["K5"].value).group(0))
    data = {
        "kaynak": os.path.basename(SRC),
        "baslik": clean(ws["A1"].value), "not": clean(ws["A2"].value),
        "aciklamaBaslik": clean(a["A1"].value),
        "sutunlar": sutunlar, "kosulluBicim": kosullu, "onDegerlendirmeMetinleri": on_deg,
        "excelSatirSayisi": len(satirlar), "ornekSatirlar": [s for s in satirlar if any(v is not None for k, v in s["girdi"].items() if k not in ("mu", "tepkiSuresi", "egim"))],
        "g": g_sabit, "minYavaslama": float(re.search(r"MAX\(([\d.]+)", ws["K5"].value).group(1)),
        "aciklamalar": aciklamalar, "kontrolTablosu": kontrol,
    }
    os.makedirs(os.path.join(ROOT, "content/modules/gorus-fren-hiz"), exist_ok=True)
    with open(os.path.join(ROOT, "content/modules/gorus-fren-hiz/content.json"), "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    with open(os.path.join(ROOT, "tests/golden/expected-gorus-fren-hiz.json"), "w", encoding="utf-8") as fh:
        json.dump({"kaynak": os.path.basename(SRC), "surucuAnalizi": beklenen, "hizKontrol": kontrol_beklenen}, fh, ensure_ascii=False, indent=1)
    print(f"  ✓ görüş–fren–hız: {len(sutunlar)} sütun, {len(aciklamalar)} açıklama, {len(hizlar)} hız satırı, {len(beklenen)} Excel satırı (altın)")


if __name__ == "__main__":
    main()
