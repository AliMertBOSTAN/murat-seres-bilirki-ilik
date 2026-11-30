#!/usr/bin/env python3
"""ST.02 SERESLER BİLİRKİŞİLİK.xlsx (28.11.2026) — ST-02 içerik güncellemesi.

Bu kitap EĞİTİM 001 v2'nin yerini tam olarak almaz: Grş 1 / Bil List / '3.' sayfaları yoktur, Tanım sayfası v1 düzenindedir.
Güncel ST-02 içeriği iki yerdedir:
  - vtbn1: v2 Tanım'ındaki ST-02 bloklarının düzeltilmiş hâli (bloklar 40 satırlık ızgaradan kaymış, bölümler AA'nın
    ötesine taşmış, 5. bölüm yan yana alt tablolar, yeni kontrol tabloları) + yeni 4.27 bloğu
  - belge düzenli sayfalar: 4.27.1 … 4.33 araç etkenleri, 2.34 kaza mahalli kapanış çeklisti

Yöntem (üçüncü kaynak katmanı): v2'den üretilen ST-02 etkenleri korunur (kimlik, Veri Girişi bağı, '3.' kart haritası,
örnek dosya), içerikleri ST.02'deki karşılıklarıyla değiştirilir; yeni bloklar yeni etken olarak eklenir. Yeni kitapta
karşılığı olmayan etkenler değiştirilmeden kalır ve rapora yazılır. Metinler elle kopyalanmaz.
"""
import os
import re
from collections import OrderedDict

from lib.cards import slugify, tr_upper
from lib.st02 import St02Parser
from lib.st02_doc import parse_document, TITLE_RE

ST02_FILE = "ST.02 SERESLER BİLİRKİŞİLİK.xlsx"
ST02_SHEET = "vtbn1"
ST02_FIELDS = ("tanim", "tanimEk", "aranan", "secenekler", "nedensellikAdedi", "nedensellikTanimi", "nedensellikBagi", "dereceler", "uygulamaBasligi",
               "siniflar", "somutTespitler", "incelemeDurumlari", "delilKodlama", "ornekUygulama", "tedbirler", "sonuc", "sorumlular", "tespitYontemi")
# Bir bölüm yeni kitapta hiç yoksa (başlık eksik) v2 içeriği korunur; kart taslağa düşmesin.
KEEP_IF_MISSING = ("dereceler", "siniflar", "somutTespitler", "incelemeDurumlari")

# v1 '4' sayfası kartlarından ST-02 karşılığı olanlar (ST.02 kitabında '4' sayfası kaldırıldı; araç kartlarının tamamı
# ST-02'ye taşındı). Bunlar legacy olur — silinmez, Ayarlar › Genel › "v1 şablonu kartlarını göster" ile görünür.
# Karşılığı olmayanlar (4.21 Araç İçi Kamera, 4.33 Diğerleri, 4.35.1 D-R Plakası, 4.34.x, 4.36 …) görünür kalır.
V1_ARAC_TO_ST02 = {
    "4.2.": "4.2", "4.3.": "4.3", "4.4.1.": "4.4", "4.5.": "4.5", "4.6.": "4.6", "4.7.": "4.7", "4.8.": "4.8", "4.9.": "4.9", "4.10.": "4.10",
    "4.11.": "4.11", "4.12.": "4.12", "4.13.1.": "4.13.1", "4.13.2.": "4.13.2", "4.13.3.": "4.13.3", "4.13.4.": "4.13.4", "4.14.": "4.17",
    "4.15.1.": "4.15", "4.15.2.": "4.15.2", "4.15.3.": "4.15.3", "4.16.": "4.16", "4.17.": "4.17", "4.18.": "4.18", "4.19.": "4.19", "4.20.": "4.20",
    "4.22.1.": "4.21", "4.22.2.": "4.22", "4.22.3.": "4.23", "4.23.": "4.24", "4.24.1.": "4.25", "4.24.2.": "4.25.1", "4.25.": "4.26",
    "4.26.1.": "4.27", "4.26.2.": "4.27.1", "4.27.": "4.27.2", "4.28.": "4.28", "4.29.": "4.28", "4.30.": "4.28", "4.31.": "4.29", "4.32.": "4.30",
}

_NUM = re.compile(r"^\s*(\d+(?:\.\d+)*)\.?\s*")
_CODEPFX = re.compile(r"^[A-ZÇĞİÖŞÜ]{2,5}(?:-[A-Z0-9ÇĞİÖŞÜ]+)?\s*[—–]\s*")


def split_title(title: str):
    """'2.4. YOL-01 — YOLUN SINIFI' → ('2.4', 'YOLUN SINIFI'); '3.1-YOLUN SINIFI' → ('3.1', 'YOLUN SINIFI')."""
    t = re.sub(r"\s+", " ", str(title or "")).strip()
    m = _NUM.match(t)
    code = m.group(1) if m else ""
    rest = t[m.end():] if m else t
    rest = re.sub(r"^[-—–]\s*", "", rest)
    rest = re.sub(r"^ST-02\s+", "", rest)
    rest = _CODEPFX.sub("", rest, count=1)
    return code, rest.strip()


def code_key(code: str):
    return tuple(int(x) for x in code.split(".") if x.isdigit()) or (999,)


def doc_sheets(book):
    """Belge düzenli ST-02 sayfaları: başta numaralı başlık ve B sütununda alt alta en az 6 bölüm başlığı
    ("1. TANIM", "2. KAÇ NEDENSELLİĞİ VAR" …). Kart/baskı düzenleri (ör. '3', 'Sayfa13') bu ölçüte uymaz."""
    from lib.st02_doc import _section_of
    out = []
    for name in book.sheets:
        if name in (ST02_SHEET, "Tanım"):
            continue
        sh = book[name]
        firsts = [str(sh.text(f"B{r}")).strip() for r in range(1, 5)]
        if not any(TITLE_RE.match(t) for t in firsts):
            continue
        keys = {_section_of(str(c.get("v") or c.get("cached") or "").strip()) for a1, c in sh.cells.items() if re.match(r"^B\d+$", a1)}
        keys.discard(None)
        if len({k for k in keys if not k.startswith("ek:")}) >= 6:
            out.append(name)
    return out


def _st02_from_block(blk):
    st = OrderedDict()
    st["tanim"], st["tanimEk"], st["aranan"], st["secenekler"] = blk["tanim"], blk["tanimEk"], blk["aranan"], blk.get("secenekler", [])
    st["nedensellikAdedi"], st["nedensellikTanimi"], st["nedensellikBagi"] = blk["nedensellikAdedi"], blk["nedensellikTanimi"], blk["nedensellikBagi"]
    st["dereceler"], st["uygulamaBasligi"] = blk["dereceler"], blk["uygulamaBasligi"]
    st["siniflar"] = [OrderedDict(kod=s.get("kod", ""), ad=s.get("ad", ""), aciklama=s.get("aciklama", ""), grup=s.get("grup", ""), row=s.get("row", 0)) for s in blk["siniflar"]]
    kodlu = lambda xs: [OrderedDict(kod=x.get("kod", ""), metin=x.get("ad", "") or x.get("aciklama", ""), row=x.get("row", 0)) for x in xs]
    st["somutTespitler"], st["incelemeDurumlari"], st["tedbirler"] = kodlu(blk["somutTespitler"]), kodlu(blk["incelemeDurumlari"]), kodlu(blk["tedbirler"])
    st["delilKodlama"], st["ornekUygulama"] = blk["delilKodlama"], blk["ornekUygulama"]
    st["sonuc"], st["sorumlular"], st["tespitYontemi"], st["ekDosyaMetinleri"] = blk["sonuc"], blk["sorumlular"], blk["tespitYontemi"], blk.get("ekDosya", {})
    st["headers"], st["tamlik"] = blk["headers"], blk["tamlik"]
    st["ekTablolar"], st["ekMetinler"] = blk.get("ekTablolar", []), blk.get("ekMetinler", [])
    return st


KOD_RE = re.compile(r"^[A-ZÇĞİÖŞÜ]{2,4}-\d+$")
METIN_ALAN_RE = re.compile(r"^(.+?):\s*\.{3,}\s*$")


def _yan_yana_siniflar(parser, base):
    """4.4 Marka – Renk – Tip: '5. DURUM SINIFLANDIRMASI' üç yan yana tablodur (K/L 5.1 Marka/Model kayıt alanları,
    M/N 5.2 Renk kodları + 'Ruhsat rengi: ....' metin alanları, O/P 5.3 Araç Tipi kodları). Genel çözümleyici bunları
    tek sütun gibi okuyup kodları kaydırıyordu; burada hücreler doğrudan okunur. Dönüş: (siniflar, girdiAlanlari) ya da None."""
    r0 = next((r for r in range(base, base + 8) if parser.cell("K", r).startswith("5. DURUM SINIFLANDIRMASI")), None)
    if r0 is None:
        return None
    son = r0 + 40
    for r in range(r0 + 1, r0 + 40):
        if any(parser.cell(c, r).startswith("İnceleme açıklaması") for c in ("K", "M", "O")):
            son = r
            break
    rows = range(r0 + 1, son)
    grup_k = next((parser.cell("K", r) for r in rows if re.match(r"^5\.1\s*[—–-]", parser.cell("K", r))), "5.1 — Marka / Model")
    grup_m = next((parser.cell("K", r) for r in rows if re.match(r"^5\.2\s*[—–-]", parser.cell("K", r))), "5.2 — Renk")
    grup_o = next((parser.cell("O", r) for r in range(r0, son) if re.match(r"^5\.3\s*[—–-]", parser.cell("O", r))), "5.3 — Araç Tipi / Gövde Tipi")
    siniflar, kayit, renk_metin = [], [], []
    for r in rows:
        k, l = parser.cell("K", r), parser.cell("L", r)
        if k and l.startswith("..."):
            kayit.append(k)
        m, n = parser.cell("M", r), parser.cell("N", r)
        if KOD_RE.match(m) and n:
            siniflar.append(OrderedDict(kod=m, ad=n, aciklama="", grup=grup_m, row=r))
        elif METIN_ALAN_RE.match(m):
            renk_metin.append(METIN_ALAN_RE.match(m).group(1).strip())
    for r in rows:
        o, p = parser.cell("O", r), parser.cell("P", r)
        if KOD_RE.match(o) and p:
            siniflar.append(OrderedDict(kod=o, ad=p, aciklama="", grup=grup_o, row=r))
    if len(siniflar) < 4 or not kayit:
        return None
    alanlar = [OrderedDict(grup=grup_k, alanlar=kayit)]
    if renk_metin:
        alanlar.append(OrderedDict(grup=grup_m, alanlar=renk_metin))
    return siniflar, alanlar


def _options(siniflar):
    return [{"label": s["ad"] or s["kod"], "kod": s["kod"], "nedensellik": s["aciklama"], "row": s["row"]} for s in siniflar if (s["ad"] or s["kod"])]


def _norm(v):
    if isinstance(v, (list, tuple)):
        return [_norm(x) for x in v]
    if isinstance(v, dict):
        return {k: _norm(x) for k, x in v.items() if k != "row"}
    return " ".join(str(v).split()) if v is not None else ""


def apply(st02_groups, factors_by_group, book, note, inconsistency):
    """st02_groups yerinde güncellenir. Dönüş: rapor (docs/st02-guncelleme.md için)."""
    rep = OrderedDict(updated=[], added=[], unmatched=[], legacy=[], kept=[])
    parser = St02Parser(book, ST02_SHEET, wide=True)
    blocks = [parser.parse_block(b) for b in parser.block_bases_dynamic()]
    for b in blocks:
        b["_src"] = (ST02_SHEET, f"{'C' if parser.cell('C', b['base']) else 'B'}{b['base']}")
    docs = []
    for sh in doc_sheets(book):
        d = parse_document(book, sh)
        d["_src"] = (sh, "B1")
        docs.append(d)
    note(f"[ST.02] {ST02_SHEET}: {len(blocks)} blok; belge düzenli {len(docs)} sayfa ({', '.join(d['_src'][0] for d in docs)}).")

    # Eşleştirme: ad (numara ve kod öneki atılmış) + aynı adlı bloklarda sıra
    existing = [f for g in ("yol-elemanlari", "arac-st02") for f in st02_groups.get(g, [])]
    by_name = OrderedDict()
    for f in existing:
        by_name.setdefault(tr_upper(split_title(f["title"])[1]), []).append(f)
    matched = set()
    new_factors = []
    seen_names = set()
    for blk in blocks + docs:
        code, name = split_title(blk["title"])
        if not code:
            continue
        if blk.get("base") is None and tr_upper(name) in seen_names:
            note(f"[ST.02] {blk['_src'][0]}: {code} {name} vtbn1'de zaten var; belge sayfası atlandı.")
            continue
        seen_names.add(tr_upper(name))
        cands = [f for f in by_name.get(tr_upper(name), []) if f["id"] not in matched]
        st = _st02_from_block(blk)
        sheet, cell = blk["_src"]
        if blk.get("base") is not None and all(w in tr_upper(name) for w in ("MARKA", "RENK", "TİP")):
            yy = _yan_yana_siniflar(parser, blk["base"])
            if yy:
                st["siniflar"], st["girdiAlanlari"] = yy
                st["kademeli"] = "Sınıflandırma alanı"
                inconsistency("ST02-YAN-YANA-SINIF", f"ST.02: {code} {name} durum sınıflandırması üç yan yana tablo",
                              f"{sheet}!{cell} bloğunda 5.1 Marka/Model kayıt alanları, 5.2 Renk ve 5.3 Araç Tipi tabloları yan yana; "
                              f"kodlar hücrelerden doğrudan okundu ({len(st['siniflar'])} sınıf), kayıt alanları Veri Girişi'nde ayrı form.", [f"{sheet}!{cell}"])
        if cands:
            f = cands[0]
            matched.add(f["id"])
            old = f["st02"]
            changed = [k for k in ST02_FIELDS if _norm(old.get(k)) != _norm(st.get(k))]
            for k in KEEP_IF_MISSING:
                if not st[k] and old.get(k):
                    st[k] = old[k]
                    changed = [c for c in changed if c != k]
                    rep["kept"].append((f["id"], k))
                    inconsistency("ST02-GUNCEL-BOLUM-EKSIK", f"ST.02: {code} {name} bloğunda bir bölüm yok",
                                  f"{sheet}!{cell} bloğunda '{k}' bölümü bulunamadı; EĞİTİM 001 v2'deki içerik korundu.", [f"{sheet}!{cell}"])
            # Sınıf açıklaması (raporda "Kazada durumu" metni): yeni blokta sütun silinmişse eşleşen sınıfın v2 açıklaması korunur
            olds = {}
            for o in old.get("siniflar", []):
                if o.get("aciklama"):
                    # Yalnız ad ile: yazar kodları yeniden dağıtmış olabilir (2.6'da YOL-KPL-03 artık başka sınıf)
                    k_ = re.sub(r"^\s*\d+[.)]?\s*", "", o.get("ad") or "").strip()
                    if k_: olds.setdefault(tr_upper(k_), o["aciklama"])
            n_keep = 0
            for s_ in st["siniflar"]:
                if not s_["aciklama"]:
                    hit = olds.get(tr_upper(re.sub(r"^\s*\d+[.)]?\s*", "", s_["ad"] or "").strip()))
                    if hit:
                        s_["aciklama"] = hit; n_keep += 1
            if n_keep:
                rep["kept"].append((f["id"], f"sınıf açıklaması ×{n_keep}"))
                inconsistency("ST02-GUNCEL-ACIKLAMA", f"ST.02: {code} {name} sınıf açıklamaları silinmiş",
                              f"{sheet}!{cell} bloğunda {n_keep} sınıfın açıklama sütunu boş; EĞİTİM 001 v2'deki açıklamalar korundu (raporda 'Kazada durumu' metni).", [f"{sheet}!{cell}"])
            st["tamlik"] = {**st["tamlik"], **{"derece": len(st["dereceler"]) >= 4, "sinif": len(st["siniflar"]) >= 2, "somut": len(st["somutTespitler"]) >= 1, "inceleme": len(st["incelemeDurumlari"]) >= 1}}
            complete = all(st["tamlik"].values())
            old_code, old_title = f["displayCode"], f["title"]
            f["displayCode"], f["title"] = code + ".", f"{code} {name}"
            f["aranan"] = st["aranan"]
            f["st02"] = st
            f["options"] = _options(st["siniflar"])
            f["sourceRef"] = {**f["sourceRef"], "library": {"sheet": sheet, "cell": cell}, "block": blk["base"], "v2Library": f["sourceRef"]["library"]}
            f["libraryRows"] = blk["libraryRows"]
            f["showInReport"], f["draft"] = complete, not complete
            rep["updated"].append({"id": f["id"], "eski": f"{old_code} {split_title(old_title)[1]}", "yeni": f["title"], "kaynak": f"{sheet}!{cell}", "alanlar": changed, "ekTablo": len(st["ekTablolar"])})
        else:
            group = "arac-st02" if code.startswith("4.") or code.startswith("5.") else "yol-elemanlari"
            fid = f"{group}.{slugify(name)}"
            complete = blk["complete"]
            f = OrderedDict(
                id=fid, group=group, template="st02", displayCode=code + ".", title=f"{code} {name}", subTitle="Durum sınıflandırması", aranan=st["aranan"],
                perEntity="arac" if group == "arac-st02" else None,
                sourceRef={"sheet": None, "titleRow": None, "statusRow": None, "library": {"sheet": sheet, "cell": cell}, "block": blk["base"], "bilList": None},
                valueSource={"kind": "cardSelect"}, degerDurum=None, statusProfile="st02",
                ekDosya={"kind": "rule", "on": "durum", "showWhen": ["ETKEN", "İNCELENMELİ"], "hideWhen": [], "parts": [{"kind": "title"}], "formula": "=IF(durum=\"ETKEN\",başlık,IF(durum=\"İNCELENMELİ\",başlık,\"\"))"},
                kazadaDurumu={"kind": "none"}, textLevel="factor", fields={}, options=_options(st["siniflar"]), extraBlocks=[],
                showInReport=complete, draft=not complete, libraryRows=blk["libraryRows"], excelSample=None, st02=st,
            )
            new_factors.append(f)
            rep["added"].append({"id": fid, "title": f["title"], "kaynak": f"{sheet}!{cell}", "complete": complete, "ekTablo": len(st["ekTablolar"])})
    for f in existing:
        if f["id"] not in matched:
            rep["unmatched"].append({"id": f["id"], "title": f["title"]})
            inconsistency("ST02-GUNCEL-YOK", f"ST.02 kitabında karşılığı yok: {f['title']}",
                          f"{f['title']} (EĞİTİM 001 v2 Tanım!{f['sourceRef']['library']['cell']}) ST.02 SERESLER BİLİRKİŞİLİK.xlsx içinde bulunamadı; v2 içeriği değiştirilmeden korundu. Silindi mi, taşındı mı?", [])

    # Gruplara ekle ve yeni numaralara göre sırala (karşılığı olmayanlar eski komşusunun ardında kalır)
    for f in new_factors:
        st02_groups.setdefault(f["group"], []).append(f)
    for g, fs in st02_groups.items():
        keys, prev = {}, (0,)
        for f in fs:
            if f["id"] in matched or f in new_factors:
                prev = code_key(f["displayCode"].rstrip("."))
                keys[f["id"]] = prev
            else:
                keys[f["id"]] = prev + (0, 5)
        fs.sort(key=lambda f: keys[f["id"]])

    # v1 '4' kartları → legacy (ST-02 karşılığı olanlar)
    st02_codes = {f["displayCode"].rstrip(".") for f in st02_groups.get("arac-st02", [])}
    for f in factors_by_group.get("arac", []):
        target = V1_ARAC_TO_ST02.get(f["displayCode"])
        if target and target in st02_codes:
            f["legacy"] = True
            rep["legacy"].append({"id": f["id"], "title": f["title"], "st02": target})
    note(f"[ST.02] güncellenen {len(rep['updated'])}, eklenen {len(rep['added'])}, karşılıksız {len(rep['unmatched'])}, legacy v1 araç kartı {len(rep['legacy'])}.")
    return rep


def write_report(path, rep):
    L = ["# ST.02 SERESLER BİLİRKİŞİLİK.xlsx — ST-02 güncellemesi (otomatik)", "",
         "Üretici: `scripts/extract/build_st02_guncelleme.py` (`npm run build:content` adım [1d]). Kaynak: `ST.02 SERESLER BİLİRKİŞİLİK.xlsx` → `scripts/extract/out/st02`.", "",
         f"- Güncellenen etken: **{len(rep['updated'])}**", f"- Yeni eklenen etken: **{len(rep['added'])}**",
         f"- Yeni kitapta karşılığı olmayan (v2 içeriği korundu): **{len(rep['unmatched'])}**", f"- ST-02 karşılığı olduğu için legacy yapılan v1 araç kartı: **{len(rep['legacy'])}**", ""]
    L += ["## Yeni etkenler", "", "| Etken | Kaynak | Tam | Kontrol tablosu |", "|---|---|---|---|"]
    L += [f"| {a['title']} | `{a['kaynak']}` | {'evet' if a['complete'] else 'HAYIR (taslak)'} | {a['ekTablo']} |" for a in rep["added"]]
    L += ["", "## Karşılığı olmayan etkenler", ""] + [f"- {u['title']} (`{u['id']}`)" for u in rep["unmatched"]]
    L += ["", "## Korunan bölümler (yeni blokta bölüm yok)", ""] + [f"- `{i}` › {k}" for i, k in rep["kept"]]
    L += ["", "## Güncellenen etkenler", "", "| Eski | Yeni | Kaynak | Değişen alanlar |", "|---|---|---|---|"]
    for u in rep["updated"]:
        alanlar = ", ".join(u["alanlar"]) or "— (yalnız numara/başlık)"
        ek = f" · +{u['ekTablo']} kontrol tablosu" if u["ekTablo"] else ""
        L.append(f"| {u['eski']} | {u['yeni']} | `{u['kaynak']}` | {alanlar}{ek} |")
    L += ["", "## Legacy yapılan v1 araç kartları ('4' sayfası)", "", "| v1 kartı | ST-02 karşılığı |", "|---|---|"]
    L += [f"| {l['title']} | {l['st02']} |" for l in rep["legacy"]]
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(L) + "\n")
