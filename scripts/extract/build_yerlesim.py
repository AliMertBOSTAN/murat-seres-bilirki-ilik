#!/usr/bin/env python3
"""
Güncel il → ilçe → mahalle/köy referansı.

Kaynak : data/source/turkiye-il-ilce-mahalle-koy.json (81 il, 973 ilçe, ~74 bin mahalle/köy/mezra).
Çıktı  : data/reference/il-ilce.json, data/reference/mahalle/index.json, data/reference/mahalle/<il>.json

Kaynak dosyadaki adlar Türkçe yerel ayar olmadan küçültülmüş (İ → "i̇" = i + U+0307, I → "i").
Burada tersine çevrilir: "i̇" → "i", kalan "i" → "ı". Baş harfler kaynakta zaten büyük olduğundan
(İstanbul, Isparta, Iğdır) dokunulmaz.

İlçe nüfusu / il istatistikleri / KGM tabloları Excel'den (build_v2.build_reference_v2) gelmeye devam eder;
bu betik yalnızca yerleşim adlarını üretir ve Excel'in il→ilçe listesindeki her adın yeni listeye
çözümlendiğini (bkz. src/engine/yerlesim.ts kuralları) doğrular.
"""
import json
import os
import re
import sys
from collections import OrderedDict

sys.path.insert(0, os.path.dirname(__file__))
from lib.cards import slugify, tr_upper  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SOURCE = "data/source/turkiye-il-ilce-mahalle-koy.json"
VERSION = "2025"
TR_ALPHABET = "abcçdefgğhıijklmnoöprsştuüvyz"

# Excel (v1 Tanım!AG:AI) ilçe adlarından güncel ada eşleme — src/engine/yerlesim.ts ILCE_ALIAS ile aynı tutulur.
ILCE_ALIAS = {"KAZAN": "KAHRAMANKAZAN", "EYÜP": "EYÜPSULTAN", "EMİNÖNÜ": "FATİH"}


def fix_tr(s: str) -> str:
    s = s.replace("i\u0307", "\x00").replace("i", "ı").replace("\x00", "i")
    return re.sub(r"\s+", " ", s).strip()


def tr_key(s: str):
    return [TR_ALPHABET.index(ch) if ch in TR_ALPHABET else 100 + ord(ch) for ch in s.lower().replace("İ", "i").replace("I", "ı")]


def fold_tr(s: str) -> str:
    """Noktalı/noktasız I farkını yok sayan gevşek anahtar (Excel'de 'Bahşili' ↔ güncel 'Bahşılı')."""
    return tr_upper(s).replace("İ", "I")


def resolve_ilce(il: str, ilce: str, candidates):
    """Excel'deki '06 Gölbaşı', 'Gölbaşı / Adıyaman', 'Adıyaman Merkez', 'Kazan', 'Bahşili' biçimlerini
    güncel listedeki ada çözümler; bulunamazsa None. src/engine/yerlesim.ts resolveIlce ile aynı sıra."""
    by_up = {tr_upper(c): c for c in candidates}
    by_fold = {fold_tr(c): c for c in candidates}
    s = re.sub(r"\s+", " ", str(ilce or "")).strip()
    forms = [s]
    forms.append(re.sub(r"\s*/\s*.*$", "", s))
    m = re.match(r"^(.*?)\s+MERKEZ$", tr_upper(s))
    if m and m.group(1) == tr_upper(il.strip()):
        forms.append("Merkez")
    forms.append(re.sub(r"^\d+\s+", "", s))
    for f in forms:
        u = ILCE_ALIAS.get(tr_upper(f), tr_upper(f))
        if u in by_up:
            return by_up[u]
        if fold_tr(u) in by_fold:
            return by_fold[fold_tr(u)]
    return None


def build(out, note=print, inconsistency=None):
    src = os.path.join(ROOT, SOURCE)
    with open(src, encoding="utf-8") as fh:
        raw = json.load(fh)
    il_ilce = OrderedDict()
    mah = OrderedDict()
    dropped = 0
    n_mah = 0
    for il_raw, ilceler in raw.items():
        il = fix_tr(il_raw)
        ilce_map = OrderedDict()
        for ilce_raw, items in ilceler.items():
            ilce = fix_tr(ilce_raw)
            seen = OrderedDict()
            for m in items:
                name = fix_tr(m)
                if len(name) < 2:
                    dropped += 1
                    continue
                seen.setdefault(name, None)
            names = sorted(seen, key=tr_key)
            ilce_map[ilce] = names
            n_mah += len(names)
        mah[il] = OrderedDict(sorted(ilce_map.items(), key=lambda kv: tr_key(kv[0])))
        il_ilce[il] = list(mah[il].keys())
    iller = sorted(il_ilce, key=tr_key)
    il_ilce = OrderedDict((il, il_ilce[il]) for il in iller)
    mah = OrderedDict((il, mah[il]) for il in iller)

    # çıktı: eski il başına dosyalar temizlenir (Excel'den gelen bozuk il adları: KİRAZLIDERE, KOZA …)
    mdir = os.path.join(ROOT, "data/reference/mahalle")
    os.makedirs(mdir, exist_ok=True)
    for f in os.listdir(mdir):
        if f.endswith(".json"):
            os.remove(os.path.join(mdir, f))
    source_label = f"{SOURCE} (güncel il/ilçe/mahalle-köy listesi; adlar Türkçe büyük/küçük harfe göre düzeltildi)"
    n_ilce = sum(len(v) for v in il_ilce.values())
    out("data/reference/il-ilce.json", {"version": VERSION, "source": source_label, "count": n_ilce, "ilCount": len(il_ilce), "data": il_ilce})
    index = OrderedDict()
    for il, ilceler in mah.items():
        fname = f"data/reference/mahalle/{slugify(il)}.json"
        out(fname, {"il": il, "version": VERSION, "ilceler": ilceler})
        index[il] = fname.split("/")[-1]
    out("data/reference/mahalle/index.json", {"version": VERSION, "source": source_label, "rowCount": n_mah, "ilceCount": n_ilce, "files": index})

    # Excel'in eski il→ilçe adları yeni listeye çözümleniyor mu? (ilçe nüfusu tablosu da aynı adlarla eşleşmeli)
    problems = []
    excel_path = os.path.join(ROOT, "data/reference/il-ilce-excel-v1.json")
    if os.path.exists(excel_path):
        with open(excel_path, encoding="utf-8") as fh:
            excel = json.load(fh)["data"]
        up = {tr_upper(il): v for il, v in il_ilce.items()}
        for il, ilceler in excel.items():
            cur = up.get(tr_upper(il.strip()))
            if cur is None:
                problems.append(f"il yok: {il!r}")
                continue
            for ilce in ilceler:
                if resolve_ilce(il.strip(), ilce, cur) is None:
                    problems.append(f"{il.strip()}/{ilce}")
    nuf_path = os.path.join(ROOT, "data/reference/ilce-nufus-2023.json")
    nuf_missing = []
    if os.path.exists(nuf_path):
        with open(nuf_path, encoding="utf-8") as fh:
            rows = {(tr_upper(r["il"].strip()), tr_upper(r["ilce"].strip())) for r in json.load(fh)["data"]}
        nuf_missing = [f"{il}/{ic}" for il, v in il_ilce.items() for ic in v if (tr_upper(il), tr_upper(ic)) not in rows]
    note(f"[yerleşim] {SOURCE}: {len(il_ilce)} il, {n_ilce} ilçe, {n_mah} mahalle/köy (boş/tek harf atılan: {dropped}); "
         f"Excel ilçe adı çözümlenemeyen: {problems or 'yok'}; ilçe nüfusu olmayan: {nuf_missing or 'yok'}")
    if problems and inconsistency:
        inconsistency("ILCE-AD-ESKI", "Excel il→ilçe listesindeki ad güncel listede yok (kaldırılmış 'X Merkez' ilçeleri vb.)", "; ".join(problems), ["Tanım!AG3:AI997"])
    return len(il_ilce), n_ilce, n_mah, problems, nuf_missing


def _out(path, data):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    print(f"  ✓ {path}  ({os.path.getsize(full)//1024} KB)")


if __name__ == "__main__":
    build(_out)
