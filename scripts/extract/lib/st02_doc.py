"""ST-02 "belge" düzeni: bir etkenin tüm bölümleri tek bir sayfada alt alta (ST.02 SERESLER BİLİRKİŞİLİK.xlsx —
4.27.1 … 4.33 araç sayfaları ve 2.34 kaza mahalli kapanış çeklisti).

    B1   "4.27.1 — ŞANZIMAN, HİDROLİK VE ŞAFT ARIZALARI"
    B3   "1. TANIM"            → paragraflar ve "ü " madde işaretli satırlar
    B63  "2. KAÇ NEDENSELLİĞİ VAR" → paragraf + Kod | Bağlantı tablosu (+ "A — …" mekanizma satırları)
    …    "5. DURUM SINIFLANDIRMASI" → "5.1 — …" alt başlıkları ve her birinin Kod | Durum tablosu,
         kod içermeyen kontrol tabloları ("5.7 — Güç Aktarım Zinciri Kontrolü": Aşama | Teknik Durum | …)
    …    "6. SOMUT TESPİTLER", "7. İNCELEME DURUMU", "8. İNCELEME ALANI DELİL KODLAMASI", "9. ÖRNEK UYGULAMA"

Sütunlar birleştirilmiş hücrelere göre kayabilir (çeklistte B / F / G / O / X); bu yüzden her satır "dolu hücreler
soldan sağa" listesi olarak okunur. Çıktı St02Parser.parse_block ile aynı biçimdedir (+ ekTablolar, ekMetinler).
"""
import re
from collections import OrderedDict
from openpyxl.utils import column_index_from_string as col_idx

from .st02 import SECTION_PATTERNS, CODE_RE, GROUP_RE, SUBHEADER_WORDS, DERECE_KNOWN, MARKERS, _s

TITLE_RE = re.compile(r"^\s*\d+(?:\.\d+)+\.?\s*(?:[—–-]\s*)?\S")
BULLET = re.compile(r"^\s*ü[\s ]+")
GROUP_DOC_RE = re.compile(r"^\s*\d+\.\d+\s*[—–-]\s*\S")  # "5.1 — İncelenen Sistem"
PLACEHOLDER = re.compile(r"^\.{3,}$")


def _clean(t: str) -> str:
    t = BULLET.sub("• ", t)
    return re.sub(r"[  ]+", " ", t).strip()


def _rows(sheet):
    """Satır → [(sütun, metin)] (yalnız dolu hücreler, soldan sağa)."""
    out = {}
    for a1, c in sheet.cells.items():
        m = re.match(r"^([A-Z]{1,3})(\d+)$", a1)
        v = c.get("cached") if "f" in c else c.get("v")
        t = _s(v)
        if not t:
            continue
        out.setdefault(int(m.group(2)), []).append((col_idx(m.group(1)), _clean(t)))
    return {r: [t for _, t in sorted(cells)] for r, cells in sorted(out.items())}


SECTION_NAMES = [
    ("tanim", re.compile(r"^TANIM\b")), ("adet", re.compile(r"^KAÇ NEDENSELL")), ("nedTanim", re.compile(r"^NEDENSELLİK TANIMI")),
    ("derece", re.compile(r"^NEDENSELLİK DERECESİ")), ("sinif", re.compile(r"^DURUM SINIFLANDIRMASI")), ("somut", re.compile(r"^SOMUT TESPİTLER")),
    ("inceleme", re.compile(r"^İNCELEME DURUMU")), ("delil", re.compile(r"^İNCELEME ALANI DELİL")), ("ornek", re.compile(r"^ÖRNEK UYGULAMA")),
    ("tedbir", re.compile(r"^(TEDBİR AL[MI]+[AN]* DURUMU|ALINABİLECEK TEDBİR)", re.I)),
]
SECTION_HEAD = re.compile(r"^(\d{1,2})\.\s+(\S.*)$")


def _section_of(text):
    """Bölüm başlığı → anahtar. Numara yazardan yazara kayabildiği için (4.28'de "2. İLK İNCELEME BAŞLIKLARI" araya
    girmiş, sonrakiler bir kaymış) yalnız ad eşlenir. Bilinmeyen büyük harfli numaralı başlık → "ek:<ad>"."""
    m = SECTION_HEAD.match(text)
    if not m:
        return None
    name = m.group(2).strip()
    for key, rx in SECTION_NAMES:
        if rx.match(name):
            return key
    letters = re.sub(r"[^A-Za-zÇĞİÖŞÜçğıöşü]", "", name)
    if len(letters) >= 8 and name.upper() == name:
        return f"ek:{name}"
    return None


def parse_document(book, sheet_name):
    rows = _rows(book[sheet_name])
    order = sorted(rows)
    title = next((rows[r][0] for r in order if TITLE_RE.match(rows[r][0]) and not _section_of(rows[r][0])), "")
    # Bölümlere ayır
    sections, cur, headers = OrderedDict(), None, OrderedDict()
    for r in order:
        first = rows[r][0]
        key = _section_of(first)
        if key and key not in sections:
            cur = key
            sections[cur] = []
            headers[cur] = f"{sheet_name}!B{r}"
            continue
        if cur:
            sections[cur].append((r, rows[r]))

    ek_tablolar, ek_metinler = [], []

    def tables(key):
        """Bölüm içeriği → (kodlu maddeler, kontrol tabloları, paragraflar)."""
        items, aux, paras = [], [], []
        grup, mode, aux_cur, aux_title, pending_title = "", None, None, "", ""
        for r, cells in sections.get(key, []):
            first = cells[0]
            if GROUP_DOC_RE.match(first) and len(cells) == 1:
                grup, mode, pending_title = first, None, first
                if aux_cur: aux.append(aux_cur); aux_cur = None
                continue
            if first in ("Kod", "kod"):
                mode = "kod"
                if aux_cur: aux.append(aux_cur); aux_cur = None
                continue
            is_header = len(cells) >= 2 and all(len(c) <= 45 and not CODE_RE.match(c) and not PLACEHOLDER.match(c) for c in cells) and not mode == "aux"
            if mode == "kod" and CODE_RE.match(first):
                item = OrderedDict(row=r, kod=first)
                if len(cells) > 1: item["ad"] = cells[1]
                if len(cells) > 2: item["aciklama"] = cells[2]
                if grup: item["grup"] = grup
                items.append(item)
                continue
            if is_header and (mode != "kod" or not CODE_RE.match(first)) and key not in ("derece",):
                # Kontrol tablosu başlığı ("Aşama | Teknik Durum | Delil") — başlığı bir önceki tek hücreli satırdan
                if aux_cur: aux.append(aux_cur)
                aux_cur = OrderedDict(bolum=key, baslik=pending_title or aux_title, sutunlar=cells, satirlar=[])
                mode, pending_title = "aux", ""
                continue
            if mode == "aux" and aux_cur is not None and len(cells) >= 2:
                aux_cur["satirlar"].append(cells)
                continue
            # Tek hücreli satır: paragraf ya da sonraki tablonun başlığı
            if aux_cur: aux.append(aux_cur); aux_cur = None
            mode = None
            if len(cells) == 1:
                pending_title = first if len(first) <= 70 else ""
                aux_title = pending_title
                paras.append(first)
            else:
                paras.append(" — ".join(cells))
        if aux_cur: aux.append(aux_cur)
        # Bir sonraki tablonun başlığı olarak kullanılan kısa satırlar paragraf sayılmaz
        used = {t["baslik"] for t in aux if t["baslik"]}
        paras = [p for p in paras if p not in used and not GROUP_DOC_RE.match(p)]
        return items, aux, paras

    out = OrderedDict(base=None, sheet=sheet_name, title=title, titleFormula="", code="", headers=headers)
    out["libraryRows"] = [{"row": r, "cells": {str(i): t for i, t in enumerate(rows[r])}} for r in order]

    # 1. TANIM
    tanim_paras = [c[0] if len(c) == 1 else " ".join(c) for _, c in sections.get("tanim", [])]
    texts = OrderedDict()
    for p in tanim_paras:
        for name, rx in MARKERS:
            if rx.match(p) and name not in texts:
                texts[name] = p
    tanim_paras = [p for p in tanim_paras if not any(rx.match(p) for _, rx in MARKERS)]
    out["tanim"] = tanim_paras[0] if tanim_paras else ""
    # Madde işaretli satırları tek paragrafta topla (okunurluk)
    ek, buf = [], []
    for p in tanim_paras[1:]:
        if p.startswith("• "):
            buf.append(p)
            continue
        if buf:
            ek.append("\n".join(buf)); buf = []
        ek.append(p)
    if buf:
        ek.append("\n".join(buf))
    out["tanimEk"], out["secenekler"], out["aranan"] = ek, [], texts.get("aranan", "")

    # 2. KAÇ NEDENSELLİĞİ VAR
    items, aux, paras = tables("adet")
    out["nedensellikAdedi"] = OrderedDict(metin=paras[0] if paras else "", maddeler=[OrderedDict(row=i["row"], kod=i["kod"], metin=i.get("ad", "")) for i in items])
    ek_metinler += [{"bolum": "adet", "metin": p} for p in paras[1:]]
    ek_tablolar += aux

    # 3. NEDENSELLİK TANIMI
    _, aux, paras = tables("nedTanim")
    out["nedensellikTanimi"] = paras[0] if paras else ""
    out["nedensellikBagi"] = texts.get("nedensellikBagi", "")
    ek_metinler += [{"bolum": "nedTanim", "metin": p} for p in paras[1:]]
    ek_tablolar += aux

    # 4. NEDENSELLİK DERECESİ (başlık satırı "Nedensellik Derecesi | Temel/teknik anlam | …")
    dereceler, uyg = [], ""
    for r, cells in sections.get("derece", []):
        if cells[0] == "Nedensellik Derecesi":
            uyg = cells[2] if len(cells) > 2 else ""
            continue
        if cells[0] in DERECE_KNOWN and len(cells) >= 2:
            dereceler.append(OrderedDict(ad=cells[0], teknikTanim=cells[1], uygulama=cells[2] if len(cells) > 2 else "", row=r))
        elif not (cells[0] in DERECE_KNOWN):
            ek_metinler.append({"bolum": "derece", "metin": " ".join(cells)})
    out["dereceler"], out["uygulamaBasligi"] = dereceler, uyg

    # 5–10
    siniflar, aux, paras = tables("sinif")
    out["siniflar"] = siniflar
    ek_tablolar += aux; ek_metinler += [{"bolum": "sinif", "metin": p} for p in paras]
    for key, field in (("somut", "somutTespitler"), ("inceleme", "incelemeDurumlari"), ("tedbir", "tedbirler")):
        items, aux, paras = tables(key)
        for i in items:  # çeklistteki boş onay kutusu sütunu metin değildir
            if i.get("aciklama") in ("☐", "□"):
                i.pop("aciklama")
        if not items:
            # 4.28: "İncelendi / Tespit Edildi / Uygun / …" tek satırlık seçenek listesi
            opts = next((p for p in paras if p.count(" / ") >= 3), None)
            if opts:
                items = [OrderedDict(row=0, kod="", ad=o.strip().rstrip(".")) for o in opts.split(" / ") if o.strip()]
                paras = [p for p in paras if p is not opts]
        out[field] = items
        ek_tablolar += aux; ek_metinler += [{"bolum": key, "metin": p} for p in paras]
    _, aux, paras = tables("delil")
    is_delil = lambda a: len(a["sutunlar"]) >= 2 and "Delil Kodu" in a["sutunlar"][1]
    out["delilKodlama"] = [OrderedDict(alan=t[0], kod=t[1] if len(t) > 1 else "", kaynak=t[2] if len(t) > 2 else "", row=0) for a in aux if is_delil(a) for t in a["satirlar"]]
    ek_tablolar += [a for a in aux if not is_delil(a)]
    ek_metinler += [{"bolum": "delil", "metin": p} for p in paras]
    _, aux, paras = tables("ornek")
    out["ornekUygulama"] = [OrderedDict(alan=t[0], kayit=t[1] if len(t) > 1 else "", row=0) for a in aux for t in a["satirlar"] if a["sutunlar"][:1] == ["Alan"]]
    ek_metinler += [{"bolum": "ornek", "metin": p} for p in paras]

    # Şablon dışı bölümler (ör. 4.28 "İLK İNCELEME BAŞLIKLARI — TUTANAK STANDARDI")
    for key in [k for k in sections if k.startswith("ek:")]:
        items, aux, paras = tables(key)
        name = key[3:]
        ek_tablolar += [OrderedDict(bolum=name, baslik=a["baslik"], sutunlar=a["sutunlar"], satirlar=a["satirlar"]) for a in aux]
        if items:
            ek_tablolar.append(OrderedDict(bolum=name, baslik=name, sutunlar=["Kod", "Alan", "Açıklama"], satirlar=[[i.get("kod", ""), i.get("ad", ""), i.get("aciklama", "")] for i in items]))
        ek_metinler += [{"bolum": name, "metin": p} for p in paras]

    out["sonuc"], out["sorumlular"], out["tespitYontemi"] = texts.get("sonuc", ""), texts.get("sorumlular", ""), texts.get("tespitYontemi", "")
    out["ekDosya"] = OrderedDict()
    out["ekTablolar"], out["ekMetinler"] = ek_tablolar, ek_metinler
    score = {"tanim": bool(out["tanim"]), "derece": len(dereceler) >= 4, "sinif": len(siniflar) >= 2, "somut": len(out["somutTespitler"]) >= 1, "inceleme": len(out["incelemeDurumlari"]) >= 1}
    out["tamlik"], out["complete"] = score, all(score.values())
    return out
