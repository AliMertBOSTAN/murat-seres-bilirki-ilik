"""SERES TEKNİK ST-02 şablonu: Tanım sayfasındaki 40 satırlık etken bloklarını ve '3.' sayfasındaki 30 satırlık
kartları yapısal olarak çözümler.

Blok düzeni (base = 90 + 40k):
  C{base}            başlık (='Bil List'!…)
  base+1 (±1)        bölüm başlıkları: 1. TANIM | 2. KAÇ NEDENSELLİĞİ VAR | 3. NEDENSELLİK TANIMI | 4. NEDENSELLİK DERECESİ |
                     5. DURUM SINIFLANDIRMASI | 6. SOMUT TESPİTLER | 7. İNCELEME DURUMU | 8. İNCELEME ALANI DELİL KODLAMASI |
                     9. ÖRNEK UYGULAMA | 8./10. TEDBİR ALMA DURUMU
  Bölüm sütun genişliği = bir sonraki başlığın sütununa kadar. Yazar bloktan bloğa sütunları kaydırdığı için
  sütun rolleri (kod / etiket / açıklama) içerikten çıkarılır.

Kart düzeni ('3.', t = 8 + 30k):
  B{t} başlık (=Tanım!C{base}) · V{t} ek dosya bayrağı · V{t+2} durum (nedensellik derecesine göre) · V{t+5} derece
  F{t+13} sınıf açıklaması (VLOOKUP) · B{t+15} seçilen sınıf · F{t+16} somut tespit · F{t+18} inceleme durumu ·
  F{t+20} tedbir · F{t+22} mütalaa · F{t+25} sorumlu · S{t+25} hâkim/savcı tespiti
"""
import re
from collections import OrderedDict
from openpyxl.utils import column_index_from_string as col_idx, get_column_letter as col_letter

_A1 = re.compile(r"^([A-Z]{1,3})(\d+)$")
def split_row(a1): return int(_A1.match(a1).group(2))
def split_col(a1): return _A1.match(a1).group(1)

BLOCK_START, BLOCK_STRIDE = 90, 40
CARD_START, CARD_STRIDE = 8, 30
MAX_COL = col_idx("AA")  # AB+ sütunları çoğunlukla A..Z'nin kopyası

SECTION_PATTERNS = [
    ("tanim", re.compile(r"^1\.\s*TANIM")),
    ("adet", re.compile(r"^2\.\s*KAÇ NEDENSELL")),
    ("nedTanim", re.compile(r"^3\.\s*NEDENSELLİK TANIMI")),
    ("derece", re.compile(r"^4\.\s*NEDENSELLİK DERECESİ")),
    ("sinif", re.compile(r"^5\.\s*DURUM SINIFLANDIRMASI")),
    ("somut", re.compile(r"^6\.\s*SOMUT TESPİTLER")),
    ("inceleme", re.compile(r"^7\.\s*İNCELEME DURUMU")),
    ("delil", re.compile(r"^8\.\s*İNCELEME ALANI DELİL")),
    ("ornek", re.compile(r"^9\.\s*ÖRNEK UYGULAMA")),
    ("tedbir", re.compile(r"^(8|10)\.\s*(TEDBİR ALMA DURUMU|ALINABİLECEK TEDBİR|[Tt]edbir al[ıi]nma durumu|TEDBİR ALINMA DURUMU)")),
]
CODE_RE = re.compile(r"^(?:[A-ZÇĞİÖŞÜ]{1,5}[-.])+(?:[A-ZÇĞİÖŞÜ]{1,6}|[A-ZÇĞİÖŞÜ]{1,5}\d{1,3}|\d{1,3}(?:[.-]\d{1,3})?)$|^D-\d{3}(?:\s*/\s*[A-ZÇĞİÖŞÜ]{2,5}-\d{2})?$")
NUMBERED_RE = re.compile(r"^\s*\d{1,2}\.\s+\S")
GROUP_RE = re.compile(r"^\s*\d\.\d\s*[—-]\s*\S")
SUBHEADER_WORDS = {"Kod", "kod", "Durum", "Özellik", "Somut Tespit", "İnceleme Durumu", "İnceleme Alanı", "Delil Kodu Örneği", "Delil / Kaynak", "Alan", "Örnek Kayıt",
                   "Nedensellik Derecesi", "Teknik Tanım", "Teknik Anlam", "Temel/teknik anlam", "Olası Nedensellik", "İnceleme / Olası Teknik Bağlantı", "NEDENSELLİK ADEDİ"}
DERECE_KNOWN = ["Bağ yok", "Ortam belirleyici", "Katkı sağlayıcı", "Doğrudan etkili", "Kritik / zorunlu bağ", "Belirlenemedi"]
MARKERS = [
    ("sonuc", re.compile(r"^\s*Sonuç\s*:", re.I)), ("sorumlular", re.compile(r"^\s*Sorumlular\s*:", re.I)),
    ("tespitYontemi", re.compile(r"^\s*Tespit Yöntemi\s*:", re.I)), ("aranan", re.compile(r"^\s*Aranan\s*:", re.I)),
    ("nedensellikBagi", re.compile(r"^\s*Nedensellik Bağı\s*:", re.I)),
]
EKDOSYA_TEXTS = {
    "Ek dosya hazırla": "hazirla", "Yönetmeliğe uygun güvenlik önleminin alınması": "onlem", "Yönetmeliğe uygun güvenlik önlemi alınmıştır.": "onlemAlindi",
    "Ek dosya düzenlemesinde Nedensellik bağı bulunamamıştır.": "bagYok", "Ek dosya hazırlayınız": "hazirlayiniz",
}


def _s(v):
    if v is None or v is False or v == 0:
        return ""
    return str(v).strip()


def _is_long(t: str, n=60) -> bool:
    return len(t) >= n


def parse_code_prefix(title: str):
    m = re.match(r"^\s*(\d+)[\.,](\d+)", title)
    return (f"{m.group(1)}.{m.group(2)}") if m else ""


class St02Parser:
    def __init__(self, book, sheet="Tanım", wide=False):
        self.book = book
        self.T = book[sheet]
        self.sheet = sheet
        self.warnings = []
        # wide: ST.02 kitabı (vtbn1) — bölümler AA'nın ötesine taşar, 5. bölüm yan yana alt tablolardan oluşur,
        # bloklara kontrol tabloları eklenmiştir. v2 (Tanım) çıktısı değişmesin diye yalnız açıkça istenince etkin.
        self.wide = wide
        self.max_col = col_idx("AZ") if wide else MAX_COL
        # Blok uzunlukları (base → satır sayısı). Boşsa her blok BLOCK_STRIDE (40) satırdır.
        self.strides = {}

    def _end(self, base):
        return base + self.strides.get(base, BLOCK_STRIDE) - 1

    # -------- yardımcılar
    def cell(self, col, row):
        return _s(self.T.val(f"{col}{row}"))

    def row_cells(self, row, c0=1, c1=None):
        c1 = c1 or self.max_col
        return {col: _s(v if not isinstance(v, dict) else v.get("cached", v.get("v"))) for col, v in ((c, self.T.val(f"{c}{row}")) for c in (col_letter(i) for i in range(c0, c1 + 1))) if _s(v if not isinstance(v, dict) else "")}

    # -------- blok envanteri
    def block_bases(self):
        bases = []
        r = BLOCK_START
        last = self.T.max_row()
        while r <= last:
            if self.cell("C", r):
                bases.append(r)
            r += BLOCK_STRIDE
        return bases

    def block_bases_dynamic(self, max_len=45):
        """Blokları içerikten bulur: "1. TANIM" başlığının bir üst satırı blok başıdır. Blok, bir sonrakinin başına
        kadar sürer (en çok `max_len` satır). Sabit 40 satırlık ızgaradan kaymış kitaplar için (ör. ST.02 / vtbn1)."""
        rx = re.compile(r"^1\.\s*TANIM")
        rows = sorted({split_row(a1) for a1, c in self.T.cells.items() if rx.match(_s(c.get("cached") if "f" in c else c.get("v"))) and col_idx(split_col(a1)) <= MAX_COL})
        bases = [r - 1 for r in rows]
        for i, b in enumerate(bases):
            nxt = bases[i + 1] if i + 1 < len(bases) else b + BLOCK_STRIDE
            self.strides[b] = max(10, min(max_len, nxt - b))
        return bases

    def find_headers(self, base):
        """Bölüm başlıkları → {key: (col, row)} (A..AA içinde, en soldaki eşleşme)."""
        found = {}
        for rr in (base, base + 1, base + 2, base + 3):
            for ci in range(2, self.max_col + 1):
                if rr == base and ci == 3:
                    continue  # başlık hücresi
                txt = self.cell(col_letter(ci), rr)
                if not txt or len(txt) > 70:
                    continue
                for key, rx in SECTION_PATTERNS:
                    if rx.match(txt) and key not in found:
                        found[key] = (ci, rr)
        if "sinif" not in found:  # "5.1 — Poliçe Durumu" gibi alt grup başlığı 5. bölümün yerine yazılmış olabilir
            for rr in (base, base + 1, base + 2):
                for ci in range(2, self.max_col + 1):
                    txt = self.cell(col_letter(ci), rr)
                    if txt and GROUP_RE.match(txt) and txt.startswith("5.") and "sinif" not in found:
                        found["sinif"] = (ci, rr)
        return found

    def section_bounds(self, headers):
        """Her bölüm için [colStart, colEnd] — sonraki başlığın sütununa kadar."""
        order = sorted(headers.items(), key=lambda kv: kv[1][0])
        bounds = {}
        for i, (key, (ci, rr)) in enumerate(order):
            nxt = order[i + 1][1][0] if i + 1 < len(order) else self.max_col + 1
            bounds[key] = (ci, max(ci, nxt - 1), rr)
        return bounds

    def column_values(self, ci, r0, r1):
        return [(r, self.cell(col_letter(ci), r)) for r in range(r0, r1 + 1)]

    def table(self, c0, c1, hr, base):
        """Bölüm tablosu: alt başlık satırı + veri satırları (boş satır serisiyle biter)."""
        end = self._end(base)
        rows = []
        empty_run = 0
        for r in range(hr + 1, end + 1):
            vals = {col_letter(ci): self.cell(col_letter(ci), r) for ci in range(c0, c1 + 1)}
            vals = {k: v for k, v in vals.items() if v}
            if not vals:
                empty_run += 1
                if empty_run >= 2 and rows:
                    break
                continue
            empty_run = 0
            rows.append((r, vals))
        sub = None
        if rows:
            r, vals = rows[0]
            if all(len(v) <= 45 and not CODE_RE.match(v) and not re.match(r"^\d", v) for v in vals.values()) and r == hr + 1:
                sub = vals
                rows = rows[1:]
        return sub, rows

    @staticmethod
    def roles(rows, cols):
        """Sütun rolleri: kod (CODE_RE çoğunluk), aciklama (uzun metin çoğunluk), ad (kalan en soldaki)."""
        stats = {}
        for c in cols:
            vals = [v[c] for _, v in rows if c in v]
            if not vals:
                continue
            stats[c] = {"n": len(vals), "code": sum(1 for v in vals if CODE_RE.match(v)), "long": sum(1 for v in vals if _is_long(v)), "num": sum(1 for v in vals if NUMBERED_RE.match(v))}
        kind = {}
        for c in cols:
            if c not in stats:
                continue
            st = stats[c]
            if st["code"] >= max(1, st["n"] * 0.5):
                kind[c] = "code"
            elif st["num"] >= max(1, st["n"] * 0.5):
                kind[c] = "numbered"
            elif st["long"] >= max(1, st["n"] * 0.6):
                kind[c] = "long"
            else:
                kind[c] = "text"
        kod = next((c for c in cols if kind.get(c) == "code"), None)
        ad = next((c for c in cols if kind.get(c) == "numbered"), None) or next((c for c in cols if kind.get(c) == "text"), None)
        aciklama = next((c for c in cols if kind.get(c) == "long" and c != ad), None)
        if ad is None and aciklama is not None:
            ad, aciklama = aciklama, None
        return kod, ad, aciklama, stats

    def parse_list_section(self, key, bounds, base, roles_hint=None):
        if key not in bounds:
            return [], None, {}
        c0, c1, hr = bounds[key]
        cols = [col_letter(i) for i in range(c0, c1 + 1)]
        sub, rows = self.table(c0, c1, hr, base)
        kod, ad, aciklama, stats = self.roles(rows, cols)
        items, grup = [], None
        for r, v in rows:
            kv = v.get(kod, "") if kod else ""
            av = v.get(ad, "") if ad else ""
            dv = v.get(aciklama, "") if aciklama else ""
            if GROUP_RE.match(kv or av or dv):
                grup = kv or av or dv
                continue
            if all(t in SUBHEADER_WORDS for t in v.values()):
                continue
            if not (kv or av or dv):
                continue
            item = OrderedDict(row=r)
            if kv:
                item["kod"] = kv
            if av:
                item["ad"] = av
            if dv:
                item["aciklama"] = dv
            if grup:
                item["grup"] = grup
            other = {c: t for c, t in v.items() if c not in (kod, ad, aciklama)}
            if "ad" not in item and other:
                c0_, t0_ = next(iter(other.items()))
                if t0_ not in SUBHEADER_WORDS:
                    item["ad"] = t0_
                    other.pop(c0_)
            if item.get("ad") in SUBHEADER_WORDS and "kod" not in item:
                continue
            if other:
                item["diger"] = other
            items.append(item)
        meta = {"cols": cols, "kodCol": kod, "adCol": ad, "aciklamaCol": aciklama, "subHeader": sub, "headerRow": hr}
        return items, sub, meta

    # -------- geniş düzen (ST.02 / vtbn1): yan yana alt tablolar + kontrol tabloları
    def parse_wide_section(self, key, bounds, base):
        """Bölümdeki "Kod" sütunlarıyla başlayan alt tabloları (5.1, 5.2 … yan yana) ve kod içermeyen kontrol tablolarını
        ("Sağ–Sol Karşılaştırma", "Arıza–Hasar Ayrımı" …) ayrı ayrı okur. Dönüş: (maddeler, kontrol tabloları)."""
        if key not in bounds:
            return [], []
        c0, c1, hr = bounds[key]
        sub_r = hr + 1
        end = self._end(base)
        sub = {ci: self.cell(col_letter(ci), sub_r) for ci in range(c0, c1 + 1)}
        head = {ci: self.cell(col_letter(ci), hr) for ci in range(c0, c1 + 1)}
        kod_cols = [ci for ci, t in sub.items() if t in ("Kod", "kod")]
        if not kod_cols:
            items, _, _ = self.parse_list_section(key, bounds, base)
            return items, []
        # Segmentler: her "Kod" sütunu bir alt tablo başlatır; başlık satırında yeni bir başlık görülünce ya da alt başlık
        # boşalınca biter. Kalan, alt başlığı dolu sütun kümeleri kontrol tablosudur.
        segs, covered = [], set()
        for k in kod_cols:
            cols = [k]
            ci = k + 1
            while ci <= c1 and sub.get(ci) and sub.get(ci) not in ("Kod", "kod") and (ci == k + 1 or not head.get(ci)):
                cols.append(ci); ci += 1
            grup = next((head[c] for c in (k, k + 1) if head.get(c) and GROUP_RE.match(head[c])), "")
            segs.append((cols, grup)); covered.update(cols)
        aux_specs, cur = [], []
        for ci in range(c0, c1 + 1):
            if ci in covered or not sub.get(ci):
                if cur: aux_specs.append(cur); cur = []
                continue
            if cur and head.get(ci):
                aux_specs.append(cur); cur = []
            cur.append(ci)
        if cur: aux_specs.append(cur)

        def rows_of(cols):
            out, empty = [], 0
            for r in range(sub_r + 1, end + 1):
                vals = [self.cell(col_letter(c), r) for c in cols]
                if not any(vals):
                    empty += 1
                    if empty >= 2 and out: break
                    continue
                empty = 0
                out.append((r, vals))
            return out

        items = []
        for cols, grup in segs:
            g = grup
            for r, vals in rows_of(cols):
                kv, rest = vals[0], [v for v in vals[1:]]
                first = kv or next((v for v in rest if v), "")
                if GROUP_RE.match(first):
                    g = first; continue
                if all((v in SUBHEADER_WORDS) or not v for v in vals):
                    continue
                if not CODE_RE.match(kv) and items and not any(rest):
                    continue
                item = OrderedDict(row=r)
                if kv: item["kod"] = kv
                if len(rest) > 0 and rest[0]: item["ad"] = rest[0]
                if len(rest) > 1 and rest[1]: item["aciklama"] = rest[1]
                if g: item["grup"] = g
                if "ad" not in item and "kod" in item and not CODE_RE.match(kv):
                    item["ad"] = item.pop("kod")
                items.append(item)
        aux = []
        for cols in aux_specs:
            baslik = head.get(cols[0]) or ""
            rows = [[v for v in vals] for _, vals in rows_of(cols)]
            if rows:
                aux.append(OrderedDict(bolum=key, baslik=baslik, sutunlar=[sub[c] for c in cols], satirlar=rows))
        return items, aux

    # -------- blok
    def parse_block(self, base):
        title = self.cell("C", base) or self.cell("B", base)
        title_f = self.T.formula(f"C{base}") or ""
        headers = self.find_headers(base)
        bounds = self.section_bounds(headers)
        out = OrderedDict(base=base, title=title, titleFormula=title_f, code=parse_code_prefix(title), headers={k: f"{col_letter(c)}{r}" for k, (c, r) in headers.items()})
        end = self._end(base)

        # Tüm hücreler (eksiksiz taşıma) + işaretli metinler
        library_rows = []
        texts = OrderedDict()
        ek = OrderedDict()
        for r in range(base, end + 1):
            cells = {col: (c.get("cached") if "f" in c else c.get("v")) for col, c in self.T.row_cells(r).items()}
            cells = {k: v for k, v in cells.items() if v not in (None, "", 0)}
            if cells:
                library_rows.append({"row": r, "cells": cells})
            for col, v in cells.items():
                if col_idx(col) > self.max_col + 4:
                    continue
                t = _s(v)
                for name, rx in MARKERS:
                    if rx.match(t) and name not in texts:
                        texts[name] = t
                if t in EKDOSYA_TEXTS and EKDOSYA_TEXTS[t] not in ek:
                    ek[EKDOSYA_TEXTS[t]] = t
        out["libraryRows"] = library_rows

        # 1. TANIM
        tanim, tanim_ek, secenekler = "", [], []
        if "tanim" in bounds:
            c0, c1, hr = bounds["tanim"]
            tc = col_letter(c0)
            for r in range(hr + 1, end + 1):
                t = self.cell(tc, r)
                if not t:
                    continue
                if any(rx.match(t) for _, rx in MARKERS) or t in EKDOSYA_TEXTS:
                    continue
                d, e = self.cell(col_letter(c0 + 1), r), self.cell(col_letter(c0 + 2), r)
                if not tanim and _is_long(t, 40):
                    tanim = t
                elif len(t) <= 45 and (_is_long(d, 30) or _is_long(e, 30)) and not CODE_RE.match(t):
                    secenekler.append(OrderedDict(ad=t, aciklama=d, nedensellik=e, row=r))
                elif _is_long(t, 40):
                    tanim_ek.append(t)
            if not tanim:  # 3.3'te tanım B sütununda
                b = self.cell("B", hr + 1)
                if _is_long(b, 40):
                    tanim = b
        out["tanim"], out["tanimEk"], out["secenekler"] = tanim, tanim_ek, secenekler
        out["aranan"] = texts.get("aranan", "")

        # 2. KAÇ NEDENSELLİĞİ VAR
        adet = OrderedDict(metin="", maddeler=[])
        if "adet" in bounds:
            c0, c1, hr = bounds["adet"]
            cols = [col_letter(i) for i in range(c0, c1 + 1)]
            sub, rows = self.table(c0, c1, hr, base)
            adet["altBaslik"] = sub
            for r, v in rows:
                first = v.get(cols[0], "")
                rest = [v[c] for c in cols[1:] if c in v]
                if _is_long(first, 50) and not rest and not adet["metin"]:
                    adet["metin"] = first
                elif not first and rest and _is_long(rest[0], 50) and not adet["metin"]:
                    adet["metin"] = rest[0]
                elif (first and len(first) > 70 and not CODE_RE.match(first)):
                    continue
                elif first or rest:
                    item = OrderedDict(row=r)
                    if CODE_RE.match(first):
                        item["kod"] = first
                    elif first:
                        item["ad"] = first
                    if rest:
                        item["metin"] = rest[0]
                    adet["maddeler"].append(item)
        out["nedensellikAdedi"] = adet

        # 3. NEDENSELLİK TANIMI
        ned, g_notlar = "", []
        if "nedTanim" in bounds:
            c0, c1, hr = bounds["nedTanim"]
            fc = col_letter(c0)
            for r in range(hr + 1, end + 1):
                t = self.cell(fc, r)
                if t and _is_long(t, 40) and not any(rx.match(t) for _, rx in MARKERS):
                    ned = t
                    break
            if c1 > c0:
                for r in range(hr + 1, end + 1):
                    t = self.cell(col_letter(c0 + 1), r)
                    if _is_long(t, 50):
                        g_notlar.append({"row": r, "metin": t})
        out["nedensellikTanimi"], out["nedensellikBagi"], out["gNotlar"] = ned, texts.get("nedensellikBagi", ""), g_notlar

        # 4. NEDENSELLİK DERECESİ
        dereceler, uyg_baslik, derece_extra_siniflar = [], "", []
        if "derece" in bounds:
            c0, c1, hr = bounds["derece"]
            cols = [col_letter(i) for i in range(c0, c1 + 1)]
            sub, rows = self.table(c0, c1, hr, base)
            if sub:
                uyg_baslik = sub.get(cols[2], "") if len(cols) > 2 else ""
            extra_rows = []
            for i, (r, v) in enumerate(rows):
                ad = v.get(cols[0], "")
                if not ad and not any(v.values()):
                    continue
                if "...." in ad or GROUP_RE.match(ad) or CODE_RE.match(ad) or (ad and len(ad) > 45 and len(dereceler) >= 4):
                    extra_rows = rows[i:]
                    break
                if not ad or len(ad) > 45 or ad in SUBHEADER_WORDS or ad.rstrip().endswith(":"):  # tablo başlığı / not satırı derece değildir
                    continue
                dereceler.append(OrderedDict(ad=ad, teknikTanim=v.get(cols[1], "") if len(cols) > 1 else "", uygulama=v.get(cols[2], "") if len(cols) > 2 else "", row=r))
            # Derece sütunlarının altına yazılmış ek sınıf alt tabloları (ör. 5.27 "5.3 — Özel Risk Özelliği")
            grup = None
            for r, v in extra_rows:
                a = v.get(cols[0], ""); b = v.get(cols[1], "") if len(cols) > 1 else ""
                if GROUP_RE.match(a):
                    grup = a; continue
                if grup and CODE_RE.match(a) and b and b not in SUBHEADER_WORDS:
                    derece_extra_siniflar.append(OrderedDict(row=r, kod=a, ad=b, grup=grup))
        out["dereceler"], out["uygulamaBasligi"] = dereceler, uyg_baslik

        # 5..9 + tedbir
        siniflar, sub5, meta5 = self.parse_list_section("sinif", bounds, base)
        ek_tablolar = []
        if self.wide:
            siniflar, aux = self.parse_wide_section("sinif", bounds, base); ek_tablolar += aux
        if siniflar and not any("aciklama" in s for s in siniflar) and g_notlar and len(g_notlar) >= len(siniflar) - 1:
            # 3.1: açıklamalar G sütununda, sınıflar K/L'de aynı satırlarda
            by_row = {n["row"]: n["metin"] for n in g_notlar}
            for s in siniflar:
                if s["row"] in by_row:
                    s["aciklama"] = by_row[s["row"]]
        siniflar = siniflar + derece_extra_siniflar
        out["siniflar"], out["sinifMeta"] = siniflar, meta5
        out["somutTespitler"], _, out["somutMeta"] = self.parse_list_section("somut", bounds, base)
        out["incelemeDurumlari"], _, out["incelemeMeta"] = self.parse_list_section("inceleme", bounds, base)
        if self.wide:
            out["somutTespitler"], aux = self.parse_wide_section("somut", bounds, base); ek_tablolar += aux
            out["incelemeDurumlari"], aux = self.parse_wide_section("inceleme", bounds, base); ek_tablolar += aux
        delil, _, dmeta = self.parse_list_section("delil", bounds, base)
        out["delilKodlama"] = [OrderedDict(alan=d.get("ad", ""), kod=d.get("kod", ""), kaynak=(d.get("aciklama") or next(iter(d.get("diger", {}).values()), "")), row=d["row"]) for d in delil]
        ornek, _, _ = self.parse_list_section("ornek", bounds, base)
        out["ornekUygulama"] = [OrderedDict(alan=o.get("ad", "") or o.get("kod", ""), kayit=(o.get("aciklama") or next(iter(o.get("diger", {}).values()), "")), row=o["row"]) for o in ornek]
        tedbir, _, tmeta = self.parse_list_section("tedbir", bounds, base)
        if self.wide:
            tedbir, aux = self.parse_wide_section("tedbir", bounds, base); ek_tablolar += aux
        out["tedbirler"], out["tedbirMeta"] = tedbir, tmeta
        if self.wide:
            out["ekTablolar"] = ek_tablolar

        # Serbest metinler
        out["sonuc"], out["sorumlular"], out["tespitYontemi"] = texts.get("sonuc", ""), texts.get("sorumlular", ""), texts.get("tespitYontemi", "")
        out["ekDosya"] = ek
        # Tamlık
        score = {"tanim": bool(tanim), "derece": len(dereceler) >= 4, "sinif": len(siniflar) >= 2, "somut": len(out["somutTespitler"]) >= 1, "inceleme": len(out["incelemeDurumlari"]) >= 1}
        out["tamlik"] = score
        out["complete"] = all(score.values())
        return out

    # -------- '3.' kartları
    def parse_cards(self, sheet_name="3."):
        sh = self.book[sheet_name]
        cards = []
        t = CARD_START
        while t <= sh.max_row():
            f = sh.formula(f"B{t}") or ""
            m = re.match(r"=Tanım!\$?C\$?(\d+)$", f)
            if not m:
                if sh.val(f"B{t}") is None and sh.formula(f"V{t}") is None:
                    t += CARD_STRIDE
                    if t > sh.max_row():
                        break
                    continue
            base = int(m.group(1)) if m else None
            aligned = base is not None and base >= BLOCK_START and (base - BLOCK_START) % BLOCK_STRIDE == 0
            cards.append(OrderedDict(
                titleRow=t, base=base, aligned=aligned, title=_s(sh.val(f"B{t}")),
                cells={"ekDosya": f"V{t}", "durum": f"V{t+2}", "derece": f"V{t+5}", "teknikTanim": f"F{t+10}", "uygulama": f"S{t+10}", "sinifAciklama": f"F{t+13}", "sinifKod": f"X{t+13}",
                       "sinif": f"B{t+15}", "somutTespit": f"F{t+16}", "somutKod": f"U{t+16}", "incelemeDurumu": f"F{t+18}", "incelemeKod": f"U{t+18}", "tedbir": f"F{t+20}", "tedbirKod": f"U{t+20}",
                       "muteala": f"F{t+22}", "sorumlu": f"F{t+25}", "hakimSavci": f"S{t+25}"},
                sample={k: sh.val(a) for k, a in {"ekDosya": f"V{t}", "durum": f"V{t+2}", "derece": f"V{t+5}", "sinif": f"B{t+15}", "sinifAciklama": f"F{t+13}", "somutTespit": f"F{t+16}", "incelemeDurumu": f"F{t+18}", "tedbir": f"F{t+20}", "muteala": f"F{t+22}", "sorumlu": f"F{t+25}", "hakimSavci": f"S{t+25}"}.items()},
                formulas={k: sh.formula(a) for k, a in {"durum": f"V{t+2}", "ekDosya": f"V{t}", "sinifAciklama": f"F{t+13}"}.items()},
            ))
            t += CARD_STRIDE
        return cards


def status_rule_from_formula(formula: str):
    """'3.'!V10 IF zinciri → {anahtar: durum}; anahtarlar Excel'deki yazımıyla (büyük/küçük harf duyarsız karşılaştırılır)."""
    mapping = OrderedDict()
    for key, val in re.findall(r'IF\(V\d+="([^"]*)","([^"]*)"', formula or ""):
        mapping[key] = val
    return mapping
