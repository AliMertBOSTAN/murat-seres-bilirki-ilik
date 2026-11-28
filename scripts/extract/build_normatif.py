#!/usr/bin/env python3
"""Normatif kurallar — "Trafik Kazası Bilirkişiliği  001.xlsb" (28.11.2026).

Her liste aynı modele çıkarılır (content/core/knowledge/normatif.json › listeler[]):
  kapsam   surucu | yaya | yolcu | dosya (yol ve çevre)
  tur      ikili (Evet/Hayır) | olcekli (Hayır + seviye 1 Çok iyi … 5 Çok kötü; puan = seviye × bant ağırlığı)
  ihlal    puanı doğuran cevap ("Hayır"; yolcuda yasak davranış yapıldı → "Evet")
  bant     hiz (≥90 → 91>, 51–89 → 51–90, ≤50 → 0–50) | sabit (tek sütun)
  kd       kusur değerinin uygulanışı: madde (her puan × KD) | toplam1 (Σ × (1+KD)) | toplam (Σ × KD) | grup (KD × Σ grup + Σ diğer)
  toplam   toplam | ortalama
  maddeler {key, no, metin, baslik, grup, tehlike[3], risk[3], kaynak}

Kaynaklar (sayfa › aralık):
  SRNK     sürücü; kural setleri Tanım!O250:AZ254, slot ağırlıkları SRNK!AM12:AR45, toplam AS47 = Σ × (1 + AI10)
  MTSKLT   motosiklet: hareketler B12:AR40 (AS42 = Σ; her puan × AJ10), koruyucu ekipman B64:AR69 (AS70 = Σ / "Hayır" sayısı)
  PRKN     park: B12:AR49 ölçekli, AS50 = Σ × AM9 (levhanın kusuru)
  YLC 8    yolcu: B59:AR75, "Evet" → AM × AP, AS77 = Σ
  YYNK01   yaya: kavşak C12:C33, çocuk C35:C47, AS48 = AJ10 × Σ kavşak + Σ çocuk
  ÇVNK     çevre: çöp konteyneri (C12:C25), elektrik panosu (C48:…), PTT panosu (C83:C96); "Hayır" → AO × AR, toplam Σ
  İŞRNK    trafik işaret levhası: B12:AR24 ölçekli (AS25 = Σ), işaretleme malzemeleri B64:AR77 ölçekli (AS79 = ortalama)
  Tanım    kusur değeri seçim listesi G28:G59 (0,80 … 2,35), sürücü meslekleri D32:D36

.xlsb dosyası pyxlsb2 ile okunur (pip install pyxlsb2). Paket kurulu değilse bu adım atlanır ve mevcut JSON korunur.
Metinler elle kopyalanmaz; her madde kaynak hücresiyle taşınır.
"""
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
XLSB = "Trafik Kazası Bilirkişiliği  001.xlsb"
OUT = "content/core/knowledge/normatif.json"
SHEETS = ["SRNK", "YYNK01", "Tanım", "MTSKLT", "PRKN", "YLC 8", "ÇVNK", "İŞRNK"]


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
    s = re.sub(r"[  ]+", " ", str(v)).strip()
    return "" if s in ("0", "#ERR!23") else s


def _n(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def _w(S, r, cols):
    return [_n(S.get(f"{c}{r}")) for c in cols]


def _is_heading(metin, has_weights):
    """Ara başlık: ":"/";" ile biten kısa satır ("Duraklamanın Yasak Olduğu Yerler:", "1. Çöp Konteynerı ;") ya da
    ağırlığı olmayan numaralı kısa satır ("7- Yoldaki İhtiyaç Belirlenmesi"). Ağırlıksız diğer satırlar 0 puanlı maddedir."""
    if re.search(r"[;:]\s*$", metin) and len(metin) <= 60:
        return True
    return not has_weights and bool(re.match(r"^\d+\s*[-.]\s+\S", metin)) and len(metin) <= 45


def build(note=print, inconsistency=None):
    path = os.path.join(ROOT, XLSB)
    if not os.path.exists(path):
        note(f"[normatif] {XLSB} yok; atlandı.")
        return None
    try:
        W = _load(path)
    except ImportError:
        note("[normatif] pyxlsb2 kurulu değil; mevcut normatif.json korundu (pip install pyxlsb2).")
        return None
    S, Y, T = W["SRNK"], W["YYNK01"], W["Tanım"]
    M, P, YL, C, I = W["MTSKLT"], W["PRKN"], W["YLC 8"], W["ÇVNK"], W["İŞRNK"]
    listeler = []

    # --- Sürücü: SRNK kural setleri ---
    slot_w = {k + 1: (_w(S, r, ("AM", "AN", "AO")), _w(S, r, ("AP", "AQ", "AR")), f"SRNK!AM{r}:AR{r}") for k, r in enumerate(range(12, 46))}
    for r in range(250, 281):
        sid, ad = T.get(f"O{r}"), _t(T.get(f"P{r}"))
        if sid is None or not ad:
            continue
        raw = [_t(T.get(f"{_col(17 + k)}{r}")) for k in range(34)]
        isaretli = any(x.startswith(("·", "•")) for x in raw)
        maddeler = []
        for k, metin in enumerate(raw):
            if not metin:
                continue
            baslik = (bool(re.match(r"^\d+\.\s+\S", metin)) and len(metin) <= 80 and "?" not in metin) or (isaretli and not metin.startswith(("·", "•")) and len(metin) <= 80)
            t_, r_, src = slot_w[k + 1]
            maddeler.append({"key": str(k + 1), "metin": re.sub(r"^[·•]\s*", "", metin), "baslik": baslik, "tehlike": t_, "risk": r_, "kaynak": f"Tanım!{_col(17 + k)}{r} · {src}"})
        listeler.append({"id": f"srnk-{int(_n(sid))}", "kapsam": "surucu", "ad": ad.rstrip(": "), "baslik": _t(S.get("B8")), "kaynak": f"Tanım!P{r} › SRNK",
                         "dayanak": [{"kod": _t(S.get("B10")), "metin": _t(S.get("D10"))}], "tur": "ikili", "ihlal": "Hayır", "bant": {"tur": "hiz"}, "hizKaynagi": "yol",
                         "kd": {"varsayilan": _n(S.get("AI10")) or 1, "uygulama": "toplam1", "kaynak": "SRNK!AI10"}, "toplam": "toplam", "maddeler": maddeler,
                         "formul": "SRNK!AS12: Hayır → tehlike × risk (hız bandı); AS47 = Σ × (1 + KD)"})

    def satirlar(sh, sheet, r0, r1, metin_col, no_col=None, tcols=("AM", "AN", "AO"), rcols=("AP", "AQ", "AR"), aciklama_col=None, grup=None):
        out = []
        for r in range(r0, r1 + 1):
            metin = _t(sheet.get(f"{metin_col}{r}"))
            if not metin:
                continue
            t_, r_ = _w(sheet, r, tcols) if tcols else [0, 0, 0], _w(sheet, r, rcols)
            has = any(t_) or any(r_)
            m = {"key": str(r), "no": _t(sheet.get(f"{no_col}{r}")).rstrip(".") if no_col else "", "metin": metin, "baslik": _is_heading(metin, has),
                 "tehlike": t_, "risk": r_, "kaynak": f"{sh}!{metin_col}{r}"}
            if aciklama_col and _t(sheet.get(f"{aciklama_col}{r}")):
                m["aciklama"] = _t(sheet.get(f"{aciklama_col}{r}"))
            if grup:
                m["grup"] = grup
            out.append(m)
        return out

    # --- Motosiklet (MTSKLT) ---
    listeler.append({"id": "mtsklt-hareket", "kapsam": "surucu", "ad": "Motosiklet sürücülerinin normatif hareketleri", "baslik": _t(M.get("B7")), "kaynak": "MTSKLT!B12:AR40",
                     "dayanak": [{"kod": "", "metin": _t(M.get("D9"))}], "tur": "ikili", "ihlal": "Hayır", "bant": {"tur": "hiz"}, "hizKaynagi": "arac",
                     "kd": {"varsayilan": _n(M.get("AJ10")) or 1, "uygulama": "madde", "kaynak": "MTSKLT!AJ10"}, "toplam": "toplam",
                     "maddeler": satirlar("MTSKLT", M, 12, 40, "C", "B"), "formul": "MTSKLT!AS12: Hayır → tehlike × risk × KD (hız bandı); AS42 = Σ"})
    listeler.append({"id": "mtsklt-ekipman", "kapsam": "surucu", "ad": "Motosiklet koruyucu ekipmanları", "baslik": _t(M.get("C63")), "kaynak": "MTSKLT!B64:AR69",
                     "dayanak": [{"kod": "", "metin": _t(M.get("D61"))}], "tur": "ikili", "ihlal": "Hayır", "bant": {"tur": "hiz"}, "hizKaynagi": "arac",
                     "kd": {"varsayilan": _n(M.get("AJ62")) or 1, "uygulama": "madde", "kaynak": "MTSKLT!AJ62"}, "toplam": "ortalama",
                     "maddeler": satirlar("MTSKLT", M, 64, 69, "C", "B", aciklama_col="G"), "formul": "MTSKLT!AS64: Hayır → tehlike × risk × KD; AS70 = Σ / Hayır sayısı"})
    # --- Park (PRKN) ---
    listeler.append({"id": "prkn", "kapsam": "surucu", "ad": "Park ve duraklama normatifi", "baslik": _t(P.get("B7")), "kaynak": "PRKN!B12:AR49",
                     "dayanak": [{"kod": _t(P.get("B8")), "metin": _t(P.get("D8"))}], "tur": "olcekli", "ihlal": "Hayır", "bant": {"tur": "hiz"}, "hizKaynagi": "arac",
                     "kd": {"varsayilan": _n(P.get("AM9")) or 1, "uygulama": "toplam", "kaynak": "PRKN!AM9", "etiket": "Levhanın kusuru"}, "toplam": "toplam",
                     "maddeler": satirlar("PRKN", P, 12, 49, "B", tcols=None), "formul": "PRKN!AS23: Hayır → seviye × risk (hız bandı); AS50 = Σ × AM9"})
    # --- Yolcu (YLC 8) ---
    listeler.append({"id": "ylc", "kapsam": "yolcu", "ad": "Yolcunun normatif kuralı", "baslik": _t(YL.get("B56")), "kaynak": "YLC 8!B59:AR75",
                     "dayanak": [{"kod": _t(YL.get("B57")), "metin": _t(YL.get("D57"))}, {"kod": _t(YL.get("B58")), "metin": _t(YL.get("D58"))}],
                     "tur": "ikili", "ihlal": "Evet", "bant": {"tur": "sabit", "indeks": 0}, "hizKaynagi": "yol",
                     "kd": None, "toplam": "toplam", "maddeler": satirlar("YLC 8", YL, 59, 75, "B"),
                     "formul": "YLC 8!AS59: Evet (yasak davranış yapıldı) → AM × AP; AS77 = Σ", "not": "Maddeler yapılmaması gereken davranışlardır: 'Evet' = davranış yapıldı (kurala aykırı)."})
    # --- Yaya (YYNK01) ---
    yaya = satirlar("YYNK01", Y, 12, 33, "C", "B", tcols=("AO", "AO", "AO"), rcols=("AR", "AR", "AR"), grup="kavsak") + satirlar("YYNK01", Y, 35, 47, "C", "B", tcols=("AO", "AO", "AO"), rcols=("AR", "AR", "AR"), grup="cocuk")
    for m in yaya:
        m["key"] = f"{m['grup']}.{m['no']}"  # sürüm 1 cevap anahtarlarıyla uyumlu
    listeler.append({"id": "yynk", "kapsam": "yaya", "ad": "Yaya normatif kuralı", "baslik": _t(Y.get("B8")), "kaynak": "YYNK01!B12:AR47",
                     "dayanak": [{"kod": _t(Y.get("B9")), "metin": _t(Y.get("D9"))}, {"kod": _t(Y.get("B10")), "metin": _t(Y.get("D10"))}],
                     "tur": "ikili", "ihlal": "Hayır", "bant": {"tur": "sabit", "indeks": 2}, "hizKaynagi": "yol",
                     "kd": {"varsayilan": _n(Y.get("AJ10")) or 1, "uygulama": "grup", "grup": "kavsak", "kaynak": "YYNK01!AJ10"}, "toplam": "toplam",
                     "gruplar": [{"id": "kavsak", "ad": _t(Y.get("C11")), "kd": True}, {"id": "cocuk", "ad": _t(Y.get("C34")), "kd": False}],
                     "maddeler": yaya, "formul": "YYNK01!AS12: Hayır → AO × AR; AS48 = KD × Σ kavşak + Σ çocuk"})
    # --- Çevre koşulları (ÇVNK) — dosya düzeyi, nesne başına liste ---
    for bas, r0, r1 in ((9, 12, 25), (45, 48, 62), (80, 83, 96)):
        nesne = _t(C.get(f"AD{bas}")) or f"Nesne {bas}"
        listeler.append({"id": f"cvnk-{re.sub(r'[^a-z]+', '-', nesne.lower().replace('ç', 'c').replace('ö', 'o').replace('ü', 'u').replace('ş', 's').replace('ı', 'i').replace('ğ', 'g')).strip('-')}",
                         "kapsam": "dosya", "ad": f"Çevre koşulları — {nesne}", "baslik": _t(C.get(f"B{bas - 1}")), "kaynak": f"ÇVNK!C{r0}:AR{r1}",
                         "dayanak": [{"kod": _t(C.get(f"B{bas}")), "metin": _t(C.get(f"D{bas}"))}, {"kod": _t(C.get(f"B{bas + 1}")), "metin": _t(C.get(f"D{bas + 1}"))}],
                         "tur": "ikili", "ihlal": "Hayır", "bant": {"tur": "sabit", "indeks": 2}, "hizKaynagi": "yol", "kd": None, "toplam": "toplam", "sorumluKurum": True,
                         "maddeler": satirlar("ÇVNK", C, r0, r1, "C", "B", tcols=("AO", "AO", "AO"), rcols=("AR", "AR", "AR")), "formul": f"ÇVNK!AS{r0}: Hayır → AO × AR; toplam Σ"})
    # --- Trafik işaret levhası (İŞRNK) — dosya düzeyi ---
    listeler.append({"id": "isrnk-levha", "kapsam": "dosya", "ad": "Trafik işaret levhası", "baslik": _t(I.get("B8")), "kaynak": "İŞRNK!B12:AR24",
                     "dayanak": [{"kod": _t(I.get("B10")), "metin": _t(I.get("D10"))}], "tur": "olcekli", "ihlal": "Hayır", "bant": {"tur": "hiz"}, "hizKaynagi": "yol",
                     "kd": None, "toplam": "toplam", "sorumluKurum": True, "maddeler": satirlar("İŞRNK", I, 12, 24, "B", tcols=None), "formul": "İŞRNK!AS12: Hayır → seviye × risk (hız bandı); AS25 = Σ"})
    listeler.append({"id": "isrnk-isaretleme", "kapsam": "dosya", "ad": "Yol işaretleme malzemeleri", "baslik": _t(I.get("B60")), "kaynak": "İŞRNK!B64:AR77",
                     "dayanak": [{"kod": _t(I.get("B61")), "metin": _t(I.get("D61"))}, {"kod": _t(I.get("B62")), "metin": _t(I.get("D62"))}], "tur": "olcekli", "ihlal": "Hayır",
                     "bant": {"tur": "hiz"}, "hizKaynagi": "yol", "kd": None, "toplam": "ortalama", "sorumluKurum": True,
                     "maddeler": satirlar("İŞRNK", I, 64, 77, "B", tcols=None), "formul": "İŞRNK!AS64: Hayır → seviye × risk; AS79 = ortalama"})

    kd_listesi = [round(_n(T.get(f"G{r}")), 2) for r in range(28, 60) if T.get(f"G{r}") is not None]
    data = {"version": "2.0.0", "kaynak": f"{XLSB} (28.11.2026)", "cevaplar": ["Evet", "Hayır", "Belirsiz", "Aranmadı"],
            "seviyeler": [{"deger": 1, "ad": "Çok iyi"}, {"deger": 2, "ad": "İyi"}, {"deger": 3, "ad": "Orta"}, {"deger": 4, "ad": "Kötü"}, {"deger": 5, "ad": "Çok kötü"}],
            "kusurDegerleri": kd_listesi, "kusurDegerleriKaynak": "Tanım!G28:G59",
            "meslekler": [_t(T.get(f"D{r}")) for r in range(32, 37) if _t(T.get(f"D{r}"))],
            "kapsamlar": {"surucu": "Sürücü", "yaya": "Yaya", "yolcu": "Yolcu", "dosya": "Yol ve çevre"},
            "listeler": listeler}
    full = os.path.join(ROOT, OUT)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    note(f"[normatif] {len(listeler)} liste ({', '.join(l['id'] for l in listeler)}), {sum(len(l['maddeler']) for l in listeler)} madde → {OUT}")
    if inconsistency:
        for code, title, detail, cells in (
            ("NORMATIF-HIZ-BANDI", "Normatif puan 50 km/s altında hesaplanmıyor", "SRNK!AS12 hız < 50 için FALSE; PRKN/İŞRNK '= 50' durumunu kapsamaz. Uygulama ≤ 50 → 0–50 bandı kullanır.", ["SRNK!AS12", "PRKN!AS23"]),
            ("NORMATIF-YAYA-REF", "Yaya normatif özetinde #REF! hataları", "YYNK01!H48, S48, AM48:AR48 silinmiş aralığa bakıyor.", ["YYNK01!H48"]),
            ("NORMATIF-LEVHA-TOPLAM", "Levha toplamı ilk maddeyi dışarıda bırakıyor", "İŞRNK!AS25 = Σ AS13:AS24; AS12 ('Yeterince dikkat çekici olmalı') toplama girmiyor. Uygulama tüm maddeleri toplar.", ["İŞRNK!AS25"]),
            ("NORMATIF-YOLCU-BELIRSIZ", "Yolcu normatifinde 'Belirsiz' cevabı puan alıyor", "YLC 8!AS59 yalnız boş/Hayır/Aranmadı'yı dışlar; 'Belirsiz' de AM × AP alır. Uygulamada yalnız 'Evet' puanlanır.", ["YLC 8!AS59"]),
            ("NORMATIF-ISARETLEME-REF", "İşaretleme malzemeleri hız başvurusu kırık", "İŞRNK!AS64:AS77 hız için #REF! hücresine bakıyor; uygulama yol hızını kullanır.", ["İŞRNK!AS64"]),
        ):
            inconsistency(code, title, detail, cells)
    return data


if __name__ == "__main__":
    build()
    sys.exit(0)
