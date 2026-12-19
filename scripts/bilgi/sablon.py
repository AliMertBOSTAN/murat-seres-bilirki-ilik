#!/usr/bin/env python3
"""Bilgi bankası doldurma şablonu (Excel) — bankanın kendisinden üretilir, kart kimliğiyle geri okunur.

  npm run bilgi:disa                    → bilgi-bankasi/SERES_bilgi_bankasi_doldurma.xlsx
  npm run bilgi:ice -- "Dosya.xlsx"     → denetler, data/source/bilgi-bankasi/<tarih>-<dosya>.json yazar (karta henüz dokunmaz)
  npm run bilgi:uygula                  → katmanları kartlara uygular (boşsa yazar; doluysa yalnız bugünkü metin değişmemişse)

Yalnız sarı "Yeni …" sütunu okunur; satır sırası, filtre ve silinen satırlar önemsizdir (eşleme kimlikle).
"""
import datetime
import json
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path[:0] = [os.path.join(ROOT, "scripts/extract")]
from bilgi_bankasi import GRUPLAR, KATMAN_DIZINI, V1_ALANLARI, norm  # noqa: E402

CIKTI = os.path.join(ROOT, "bilgi-bankasi/SERES_bilgi_bankasi_doldurma.xlsx")
BOLUM = {"yol-elemanlari": "Yol ve çevre", "arac-st02": "Araçlar", "arac": "Araç ek tespitleri", "surucu": "Sürücüler", "yolcu": "Yolcular", "yaya": "Yayalar", "dorse": "Dorse", "iz": "İzler", "olu-yarali": "Ölü-yaralı izleri", "kaza-nedeni": "Kaza nedeni"}
ALAN_AD = {"tanim": "Tanım", "aranan": "Aranan", "nedensellikTanimi": "Nedensellik tanımı", "nedensellikBagi": "Nedensellik bağı", "sonuc": "Sonuç", "sorumlular": "Sorumlular", "tespitYontemi": "Tespit yöntemi",
           "aciklama": "Açıklama", "nedensellik": "Nedensellik", "sorun": "Sorun / sonuç açıklaması"}
SAYFA = {"Metinler": ["Kart kimliği", "Bölüm", "Kart", "Alan", "Bugünkü metin", "Yeni metin", "Durum"],
         "Seçenekler": ["Kart kimliği", "Bölüm", "Kart", "Alt grup", "Kod", "Seçenek", "Bugünkü açıklama", "Yeni açıklama", "Durum"],
         "Tedbirler": ["Kart kimliği", "Bölüm", "Kart", "Kod", "Bugünkü tedbir", "Yeni tedbir"]}
GENISLIK = {"Kart kimliği": 30, "Bölüm": 14, "Kart": 34, "Alan": 20, "Alt grup": 22, "Kod": 12, "Seçenek": 34, "Durum": 9}
SUPHELI = [(re.compile(r"ister misiniz|istersiniz|let me know|sunmuş olduğunuz|aşağıda (alt alta )?sıralanmıştır", re.I), "yapay zekâ sohbetinden kalan cümle"), (re.compile(r"#(REF|N/A|VALUE|NAME)"), "Excel hata değeri"),
           (re.compile(r"\$\\?\w|\\\("), "formül kodu (LaTeX)"), (re.compile(r"\bSürücü [A-ZÇĞİÖŞÜ]\.\s?[A-ZÇĞİÖŞÜ]\."), "belirli bir olaya ait kişi"), (re.compile(r"\(\s*\)|\($|^\)"), "yarım / boş parantez")]


def ad(f):
    return re.sub(r"^\s*[\d.]+\s*[-–.]*\s*", "", " ".join(f["title"].split()))


def kartlar():
    for g in GRUPLAR:
        with open(os.path.join(ROOT, f"content/core/factors/{g}.json"), encoding="utf-8") as fh:
            for f in json.load(fh)["factors"]:
                if not f.get("legacy"):
                    yield g, f


def satirlar():
    m, s, t = [], [], []
    for g, f in kartlar():
        st, bas = f.get("st02"), [f["id"], BOLUM[g], ad(f)]
        if not st:
            for a in V1_ALANLARI:
                x = (f.get("fields") or {}).get(a)
                if not x or x.get("kind") == "text":
                    v = (x or {}).get("text") or ""
                    m.append(bas + [ALAN_AD[a], v, None, "dolu" if norm(v) else "BOŞ"])
            continue
        for a in ("tanim", "aranan", "nedensellikTanimi", "nedensellikBagi", "sonuc", "sorumlular", "tespitYontemi"):
            m.append(bas + [ALAN_AD[a], st.get(a) or "", None, "dolu" if norm(st.get(a)) else "BOŞ"])
        for x in st["siniflar"]:
            if not re.search(r"\.{4}", x["ad"]):
                s.append(bas + [x.get("grup") or "", x["kod"], x["ad"], x["aciklama"], None, "dolu" if norm(x["aciklama"]) else "BOŞ"])
        dolu = [x for x in st.get("tedbirler") or [] if norm(x["metin"])]
        t += [bas + [x["kod"], x["metin"], None] for x in dolu] + [bas + ["", "", None]] * 5
    return {"Metinler": m, "Seçenekler": s, "Tedbirler": t}


def disa(yol):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter as L
    wb, koyu, sari, kirmizi = Workbook(), PatternFill("solid", fgColor="11284D"), PatternFill("solid", fgColor="FFF6CC"), PatternFill("solid", fgColor="FBE3E0")
    ws = wb.active
    ws.title = "Nasıl doldurulur"
    veri = satirlar()
    bos = {k: sum(1 for r in v if r[-1] == "BOŞ") for k, v in veri.items()}
    for i, t in enumerate(["SERES bilgi bankası doldurma şablonu", f"Bankadan üretildi: {datetime.date.today():%d.%m.%Y}", "",
                           "1. Yalnız sarı “Yeni …” sütununa yazın; öteki sütunlar bilgidir.", "2. “Durum” sütununu BOŞ’a süzerek eksikleri görün.",
                           "3. Bir metni düzeltmek için “Yeni …” sütununa metnin tamamını yazın; boş bırakılan satır değişmez.", "4. Kart kimliği ve Seçenek sütunlarını değiştirmeyin: eşleme bunlarla yapılır. Satırları sıralamak ya da silmek serbesttir.",
                           "5. Tedbirler: boş satırlara yeni tedbir yazın; daha fazlası için satırı kopyalayın.", "6. Belirli bir dosyaya ait isim, hız, mesafe yazmayın; metinler bütün raporlarda kullanılır.", "",
                           f"Boş metin alanı: {bos['Metinler']} · açıklaması boş seçenek: {bos['Seçenekler']}"], 1):
        ws.cell(i, 1, t).font = Font(bold=i == 1, size=14 if i == 1 else 11)
    ws.column_dimensions["A"].width = 120
    for sayfa, bas in SAYFA.items():
        ws = wb.create_sheet(sayfa)
        ws.append(bas)
        for r in veri[sayfa]:
            ws.append(r)
        yeni = next(i for i, b in enumerate(bas, 1) if b.startswith("Yeni"))
        for i, b in enumerate(bas, 1):
            ws.cell(1, i).font, ws.cell(1, i).fill = Font(bold=True, color="FFFFFF"), koyu
            ws.column_dimensions[L(i)].width = GENISLIK.get(b, 70)
        for row in ws.iter_rows(min_row=2):
            for c in row:
                c.alignment = Alignment(wrap_text=True, vertical="top")
            row[yeni - 1].fill = sari
            if row[-1].value == "BOŞ":
                row[-1].fill = kirmizi
        ws.freeze_panes, ws.auto_filter.ref = "D2", ws.dimensions
    wb.save(yol)
    print(f"{os.path.relpath(yol, ROOT)}: " + ", ".join(f"{k} {len(v)} satır ({bos[k]} boş)" if k != "Tedbirler" else f"{k} {len(v)} satır" for k, v in veri.items()))


def ice(yol):
    from openpyxl import load_workbook
    wb = load_workbook(yol, data_only=True, read_only=True)
    kb, kod = {f["id"]: f for _, f in kartlar()}, {v: k for k, v in ALAN_AD.items()}
    kayit, hata, uyari, kullanim, ted = [], [], [], defaultdict(set), defaultdict(list)
    for sayfa, beklenen in SAYFA.items():
        if sayfa not in wb.sheetnames:
            hata.append(f"'{sayfa}' sayfası yok")
            continue
        it = wb[sayfa].iter_rows(values_only=True)
        bas = [norm(x) for x in next(it)]
        if any(b not in bas for b in beklenen):
            hata.append(f"{sayfa}: başlık satırı değişmiş, eksik: {[b for b in beklenen if b not in bas]}")
            continue
        for no, r in enumerate(it, 2):
            d = dict(zip(bas, r))
            deger = str(next(v for b, v in d.items() if b.startswith("Yeni")) or "").strip()
            if not deger:
                continue
            kart, yer = norm(d["Kart kimliği"]), f"{sayfa} satır {no}"
            if kart not in kb:
                hata.append(f"{yer}: kart bulunamadı: {kart!r}")
                continue
            sup = [n for rx, n in SUPHELI if rx.search(deger)]
            if sup:
                uyari.append(f"{yer} ({d['Kart']}): {', '.join(sup)} → alınmadı: {deger[:80]}")
                continue
            kullanim[norm(deger)].add((kart, yer))
            k = {"kart": kart, "kaynak": f"{os.path.basename(yol)} › {yer}"}
            if sayfa == "Tedbirler":
                # dolu satırın yanına yazılan yeni tedbir, o satırın kodunu almaz (iki tedbir aynı kodu taşımasın)
                ted[kart].append({"kod": "" if norm(d["Bugünkü tedbir"]) else norm(d["Kod"]), "metin": deger})
                continue
            if sayfa == "Metinler":
                eski, k["alan"] = norm(d["Bugünkü metin"]), kod.get(norm(d["Alan"]))
                if not k["alan"]:
                    hata.append(f"{yer}: bilinmeyen alan {d['Alan']!r}")
                    continue
            else:
                eski, k["alan"], k["anahtar"] = norm(d["Bugünkü açıklama"]), "siniflar", norm(d["Seçenek"])
                if norm(d["Alt grup"]):
                    k["grup"] = norm(d["Alt grup"])
                if sum(norm(s["ad"]) == k["anahtar"] and s.get("grup", "") == k.get("grup", "") for s in kb[kart]["st02"]["siniflar"]) != 1:
                    hata.append(f"{yer}: seçenek kartta yok: {k['anahtar']!r}")
                    continue
            if norm(deger) != eski:
                kayit.append({**k, "deger": deger, "kural": "degistir" if eski else "bos", **({"eski": eski} if eski else {})})
    kayit += [{"kart": k, "alan": "tedbirler", "deger": v, "kural": "ekle", "kaynak": f"{os.path.basename(yol)} › Tedbirler"} for k, v in ted.items()]
    for t, xs in kullanim.items():
        if len({k for k, _ in xs}) >= 4:
            uyari.append(f"aynı metin {len({k for k, _ in xs})} ayrı kartta (kopyala-yapıştır dolgusu olabilir): {t[:80]}")
    for x in hata:
        print("HATA ", x)
    for x in uyari:
        print("UYARI", x)
    if hata:
        sys.exit("Hata var; katman yazılmadı.")
    if not kayit:
        sys.exit("Yeni metin yok; katman yazılmadı.")
    ek = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(os.path.basename(yol))[0].lower().translate(str.maketrans("çğıöşü", "cgiosu"))).strip("-")
    out = os.path.join(KATMAN_DIZINI, f"{datetime.date.today():%Y-%m-%d}-{ek}.json")
    with open(out, "w", encoding="utf-8") as fh:
        json.dump({"kaynak": os.path.basename(yol), "uretici": "scripts/bilgi/sablon.py", "kayitlar": kayit}, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print(f"{len(kayit)} kayıt ({sum(k['kural'] == 'bos' for k in kayit)} boşluk, {sum(k['kural'] == 'degistir' for k in kayit)} değişiklik, {len(ted)} karta tedbir) → {os.path.relpath(out, ROOT)}\nKartlara yazmak için: npm run bilgi:uygula")


if __name__ == "__main__":
    if sys.argv[1:2] == ["ice"] and len(sys.argv) == 3:
        ice(sys.argv[2])
    elif sys.argv[1:2] == ["disa"]:
        disa(sys.argv[2] if len(sys.argv) > 2 else CIKTI)
    else:
        sys.exit(__doc__)
