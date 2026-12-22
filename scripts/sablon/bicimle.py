#!/usr/bin/env python3
"""SERES veri şablonu dosyalarını Excel'de doldurmaya hazır hâle getirir (ornek-dolu.ts çıktısı üzerinde çalışır):
  - Listeli alanlara açılır liste (Dosya!D, varlık sayfalarında değer sütunları → "Listeler" sayfasındaki ilgili sütun)
  - Kartlar › Nedensellik Derecesi, Normatif › Cevap / Seviye için açılır liste
  - Başlık satırı kalın + dondurulmuş, sütun genişlikleri, uzun metinlerde satır kaydırma
Kullanım: python3 scripts/sablon/bicimle.py [dosya.xlsx ...]   (varsayılan: ornek-dosyalar/*.xlsx)
"""
import glob
import sys

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

BASLIK = PatternFill("solid", fgColor="0F2A44")
BASLIK_YAZI = Font(bold=True, color="FFFFFF")
EK_LISTELER = {"_derece": ["Bağ yok", "Ortam belirleyici", "Katkı sağlayıcı", "Doğrudan etkili", "Kritik / zorunlu bağ", "Belirlenemedi"],
               "_cevap": ["Evet", "Hayır", "Belirsiz", "Aranmadı"], "_seviye": [1, 2, 3, 4, 5],
               "_inceleme": ["Yeterli", "Yetersiz", "Var", "Yok", "Yapıldı", "Aranmadı", "Belirsiz", "Davranış"]}


def baslik(ws, freeze="A2"):
    for c in ws[1]:
        if c.value is not None:
            c.fill, c.font = BASLIK, BASLIK_YAZI
            c.alignment = Alignment(vertical="center", wrap_text=True)
    ws.freeze_panes = freeze


def genislik(ws, widths):
    for col, w in widths.items():
        ws.column_dimensions[col].width = w


def kolon(ws, ad):
    for c in ws[1]:
        if str(c.value or "").strip() == ad:
            return c.column
    return None


def isle(path):
    wb = load_workbook(path)
    L = wb["Listeler"]
    # ek listeler
    keys = [str(c.value) for c in L[1] if c.value is not None]
    for k, items in EK_LISTELER.items():
        if k not in keys:
            col = len(keys) + 1
            L.cell(row=1, column=col, value=k)
            for i, v in enumerate(items):
                L.cell(row=i + 2, column=col, value=v)
            keys.append(k)
    ref = {}
    for j, k in enumerate(keys, start=1):
        n = 1
        while L.cell(row=n + 1, column=j).value not in (None, ""):
            n += 1
        ref[k] = f"Listeler!${get_column_letter(j)}$2:${get_column_letter(j)}${max(2, n)}"
    baslik(L)

    def dv(ws, formula, rng, uyari=True):
        d = DataValidation(type="list", formula1=f"={formula}", allow_blank=True, showErrorMessage=uyari, errorStyle="warning",
                           errorTitle="Listede olmayan değer", error="Bu değer seçenek listesinde yok. Yine de kaydetmek için Evet'i seçin.")
        ws.add_data_validation(d)
        d.add(rng)

    # Dosya
    D = wb["Dosya"]
    baslik(D)
    genislik(D, {"A": 34, "B": 12, "C": 42, "D": 60, "E": 22})
    lc = kolon(D, "Liste")
    for r in range(2, D.max_row + 1):
        key = D.cell(row=r, column=lc).value
        D.cell(row=r, column=4).alignment = Alignment(wrap_text=True, vertical="top")
        if key and str(key) in ref:
            dv(D, ref[str(key)], f"D{r}")
    # Varlık sayfaları
    for ad in ("Araçlar", "Sürücüler", "Yayalar", "Yolcular"):
        ws = wb[ad]
        baslik(ws, "D2")
        genislik(ws, {"A": 32, "B": 40, "C": 20, **{get_column_letter(c): 34 for c in range(4, ws.max_column + 1)}})
        last = get_column_letter(ws.max_column)
        for r in range(2, ws.max_row + 1):
            key = ws.cell(row=r, column=3).value
            if key and str(key) in ref:
                dv(ws, ref[str(key)], f"D{r}:{last}{r}")
    # Kartlar (ST-02 / v1)
    K = wb["Kartlar ST-02"]
    baslik(K, "F2")
    genislik(K, {"A": 40, "B": 14, "C": 9, "D": 46, "E": 9, "F": 34, "G": 34, "H": 22, "I": 30, "J": 50, "K": 40, "L": 30, "M": 60, "N": 26, "O": 26})
    dc = kolon(K, "Nedensellik Derecesi")
    if dc and K.max_row > 1:
        dv(K, ref["_derece"], f"{get_column_letter(dc)}2:{get_column_letter(dc)}{K.max_row}")
    V = wb["Kartlar v1"]
    baslik(V, "F2")
    genislik(V, {"A": 40, "B": 14, "C": 9, "D": 46, "E": 9, "F": 34, "G": 18, "H": 60, "I": 26, "J": 26, "K": 34, "L": 16, "M": 22})
    ic = kolon(V, "İnceleme Durumu")
    if ic and V.max_row > 1:
        dv(V, ref["_inceleme"], f"{get_column_letter(ic)}2:{get_column_letter(ic)}{V.max_row}")
    vdc = kolon(V, "Nedensellik Derecesi")
    if vdc and V.max_row > 1:
        dv(V, ref["_derece"], f"{get_column_letter(vdc)}2:{get_column_letter(vdc)}{V.max_row}")
    # Normatif
    N = wb["Normatif"]
    baslik(N, "G2")
    genislik(N, {"A": 12, "B": 9, "C": 18, "D": 40, "E": 14, "F": 80, "G": 12, "H": 8})
    if N.max_row > 1:
        dv(N, ref["_cevap"], f"G2:G{N.max_row}")
        dv(N, ref["_seviye"], f"H2:H{N.max_row}")
    A = wb["Normatif Ayar"]
    baslik(A)
    genislik(A, {"A": 12, "B": 9, "C": 18, "D": 40, "E": 13, "F": 8, "G": 26, "H": 70})
    if "İzler" in wb.sheetnames:
        Z = wb["İzler"]
        baslik(Z, "D2")
        genislik(Z, {"A": 18, "B": 9, "C": 32, **{get_column_letter(c): 24 for c in range(4, Z.max_column + 1)}})
        for c in range(1, Z.max_column + 1):
            h = Z.cell(row=1, column=c).value
            key = f"iz:{h}"
            if h and key in ref:
                col = get_column_letter(c)
                dv(Z, ref[key], f"{col}2:{col}{max(2, Z.max_row + 50)}")
    if "Etkili Maddeler" in wb.sheetnames:
        E = wb["Etkili Maddeler"]
        baslik(E)
        genislik(E, {"A": 34, "B": 10, "C": 50, "D": 80})
    B = wb["Bilgi"]
    B["A1"].font = Font(bold=True, size=16, color="0F2A44")
    genislik(B, {"A": 110, "B": 20})
    wb.active = wb.sheetnames.index("Bilgi")
    wb.save(path)
    print(f"  ✓ {path}: {len(ref)} liste, açılır listeler eklendi")


if __name__ == "__main__":
    for p in (sys.argv[1:] or sorted(glob.glob("ornek-dosyalar/*.xlsx"))):
        isle(p)
