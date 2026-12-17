#!/usr/bin/env python3
"""EĞİTİM 001.xlsx v2 (25 Ekim 2026) için içerik üreticileri.

v1 arşivi (docs/excel-arsiv/EGITIM_001_v1.xlsx → out/core-v1) ile birlikte çalışır:
  - ST-02 etken kartları (Tanım 40 satırlık bloklar + '3.' sayfası)      → content/core/factors/{yol-elemanlari,arac-st02}.json
  - Listeler: v1 + v2 veri doğrulamaları birleşik; adlandırılmış listeler yeni koordinatlarına otomatik taşınır
  - Referans veriler yeni sütun konumlarından (BA:BU, CN:DR, DS:EH, CD:CE, EO:ET, EX:FC); önceki çıktıyla birebir karşılaştırılır
  - Grş 1 v2 giriş alanları ('Bil List' numaralı etiketler), Giriş v2, örnek dosya v2, altın beklentiler v2
Metinler elle kopyalanmaz; her alan hücre referansıyla taşınır.
"""
import json
import os
import re
from collections import Counter, OrderedDict

from lib.book import split_a1
from lib.cards import slugify, tr_upper
from lib.paths_v2 import GRS1_V2_ROWS, ENTITY_COLS_V2, SECTIONS_V2, LEGACY_FIELDS, GIRIS_CELLS_V2, DOSYA_TURU_MAP
from lib.st02 import St02Parser, status_rule_from_formula, DERECE_KNOWN
from openpyxl.utils import column_index_from_string as col_idx, get_column_letter as col_letter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GROUP_TITLES_V2 = {"yol-elemanlari": "3. Yol Elemanları (ST-02)", "arac-st02": "5. Araç (ST-02)"}
ST02_PROFILE_ID = "st02"


def clean(v):
    if v is None or v == 0 or v is False:
        return ""
    return str(v)


def norm_title(title: str):
    """'2.1-GÜN DURUMU' → ('2.1', 'GÜN DURUMU', '2.1 GÜN DURUMU')"""
    t = re.sub(r"\s+", " ", str(title)).strip()
    m = re.match(r"^(\d+)[\.,](\d+)\s*[-—–]?\s*(.*)$", t)
    if not m:
        return "", t, t
    code = f"{m.group(1)}.{m.group(2)}"
    name = m.group(3).strip() or t
    return code, name, f"{code} {name}"


# ----------------------------------------------------------------------------
# 1. ST-02 ETKENLERİ
# ----------------------------------------------------------------------------
def build_st02(V2, out, note, inconsistency, lists_usage):
    parser = St02Parser(V2)
    blocks = [parser.parse_block(b) for b in parser.block_bases()]
    cards = parser.parse_cards()
    aligned = {c["base"]: c for c in cards if c["aligned"]}
    misaligned = [c for c in cards if not c["aligned"]]
    if misaligned:
        first = misaligned[0]
        inconsistency("ST02-KART-HIZA", "'3.' sayfasındaki kartlar 9+ Tanım bloklarıyla hizasız",
                      f"'3.'!B{first['titleRow']} =Tanım!C{first['base']} okuyor; 40 satırlık blok düzeninde C{90 + 40 * (len(aligned))} beklenir. {len(misaligned)} kart hizasız (kart 9'dan itibaren 30'ar satır kayıyor). İlk 8 kart (2.1–3.5) doğru.",
                      [f"'3.'!B{c['titleRow']}" for c in misaligned[:6]])
    # Durum kuralı: '3.'!V10 IF zinciri (nedensellik derecesi → durum)
    raw_rule = status_rule_from_formula(aligned[90]["formulas"]["durum"]) if 90 in aligned else OrderedDict()
    canon = {tr_upper(k): k for k in DERECE_KNOWN}
    mapping = OrderedDict()
    for k, v in raw_rule.items():
        mapping[canon.get(tr_upper(k.strip()), k)] = v
    profile = {"id": ST02_PROFILE_ID, "mapping": mapping, "else": "FALSE", "rawKeys": raw_rule, "excelFormula": aligned[90]["formulas"]["durum"] if 90 in aligned else "",
               "firstSeen": "'3.'!V10", "sheets": ["3."], "input": "nedensellikDerecesi", "template": "st02"}
    if mapping.get("Kritik / zorunlu bağ") == "İNCELENMELİ" and mapping.get("Doğrudan etkili") == "ETKEN":
        inconsistency("ST02-KRITIK-BAG", "ST-02 durum kuralı: 'Kritik / zorunlu bağ' → İNCELENMELİ, 'Doğrudan etkili' → ETKEN",
                      "'3.'!V10 formülünde en güçlü nedensellik derecesi (kritik/zorunlu bağ) ETKEN değil İNCELENMELİ üretir; 'Doğrudan etkili' ise ETKEN. Sıralama kasıtlı mı? Excel kuralı korunur.", ["'3.'!V10"])

    # 'Bil List' bağı: Tanım!C{base} formülü ↔ Grş 1!B{row} formülü aynı hücreyi okuyorsa alan yolu bilinir
    G = V2["Grş 1"]
    bil_to_row = {}
    for row in GRS1_V2_ROWS:
        f = (G.formula(f"B{row}") or "").replace("$", "")
        m = re.match(r"='Bil List'!([A-Z]+\d+)$", f)
        if m:
            bil_to_row[m.group(1)] = row

    def list_for(col, row):
        for u in lists_usage:
            if u["sheet"] != "Grş 1":
                continue
            for ref in str(u["cells"]).split():
                a, _, b = ref.partition(":")
                ca, ra = re.match(r"([A-Z]+)(\d+)", a).groups()
                if not b:
                    if ca == col and int(ra) == row:
                        return u["listId"]
                    continue
                cb, rb = re.match(r"([A-Z]+)(\d+)", b).groups()
                if col_idx(ca) <= col_idx(col) <= col_idx(cb) and int(ra) <= row <= int(rb):
                    return u["listId"]
        return None

    ids = Counter()
    factors = {"yol-elemanlari": [], "arac-st02": []}
    card_map = []
    sample_entries = []
    inventory = []
    for blk in blocks:
        code, name, title = norm_title(blk["title"])
        if not code:  # başlıksız blok
            continue
        group = "arac-st02" if (code.startswith("5.") or blk["base"] >= 1850) else "yol-elemanlari"
        fid_base = f"{group}.{slugify(name)}"
        ids[fid_base] += 1
        fid = fid_base if ids[fid_base] == 1 else f"{fid_base}-{ids[fid_base]}"
        if ids[fid_base] > 1:
            inconsistency("ST02-DUP", "Aynı başlıklı iki ST-02 bloğu", f"{title!r} (Tanım!C{blk['base']}) daha önceki bir blokla aynı adı taşıyor.", [f"Tanım!C{blk['base']}"])
        m = re.match(r"='Bil List'!([A-Z]+\d+)$", (blk["titleFormula"] or "").replace("$", ""))
        grs_row = bil_to_row.get(m.group(1)) if m else None
        path = (GRS1_V2_ROWS[grs_row][0] or None) if grs_row in GRS1_V2_ROWS else None
        card = aligned.get(blk["base"])
        siniflar = [OrderedDict(kod=s.get("kod", ""), ad=s.get("ad", ""), aciklama=s.get("aciklama", ""), grup=s.get("grup", ""), row=s["row"]) for s in blk["siniflar"]]
        options = [{"label": s["ad"] or s["kod"], "kod": s["kod"], "nedensellik": s["aciklama"], "row": s["row"]} for s in siniflar if (s["ad"] or s["kod"])]
        st02 = OrderedDict(
            tanim=blk["tanim"], tanimEk=blk["tanimEk"], aranan=blk["aranan"], secenekler=blk["secenekler"],
            nedensellikAdedi=blk["nedensellikAdedi"], nedensellikTanimi=blk["nedensellikTanimi"], nedensellikBagi=blk["nedensellikBagi"],
            dereceler=blk["dereceler"], uygulamaBasligi=blk["uygulamaBasligi"],
            siniflar=siniflar, somutTespitler=[OrderedDict(kod=x.get("kod", ""), metin=x.get("ad", "") or x.get("aciklama", ""), row=x["row"]) for x in blk["somutTespitler"]],
            incelemeDurumlari=[OrderedDict(kod=x.get("kod", ""), metin=x.get("ad", "") or x.get("aciklama", ""), row=x["row"]) for x in blk["incelemeDurumlari"]],
            delilKodlama=blk["delilKodlama"], ornekUygulama=blk["ornekUygulama"],
            tedbirler=[OrderedDict(kod=x.get("kod", ""), metin=x.get("ad", "") or x.get("aciklama", ""), row=x["row"]) for x in blk["tedbirler"]],
            sonuc=blk["sonuc"], sorumlular=blk["sorumlular"], tespitYontemi=blk["tespitYontemi"], ekDosyaMetinleri=blk["ekDosya"],
            headers=blk["headers"], tamlik=blk["tamlik"],
        )
        card_cells = card["cells"] if card else None
        factor = OrderedDict(
            id=fid, group=group, template="st02", displayCode=code + ".", title=title, subTitle="Durum sınıflandırması", aranan=blk["aranan"],
            perEntity="arac" if group == "arac-st02" else None,
            sourceRef={"sheet": "3." if card else None, "titleRow": card["titleRow"] if card else None, "statusRow": card["titleRow"] + 2 if card else None,
                       "library": {"sheet": "Tanım", "cell": f"C{blk['base']}"}, "block": blk["base"], "bilList": m.group(1) if m else None},
            valueSource=({"kind": "input", "path": path, "cell": f"'Grş 1'!D{grs_row}", "listId": list_for("D", grs_row)} if path else {"kind": "cardSelect"}),
            degerDurum=None, statusProfile=ST02_PROFILE_ID,
            ekDosya={"kind": "rule", "on": "durum", "showWhen": ["ETKEN", "İNCELENMELİ"], "hideWhen": [], "parts": [{"kind": "title"}], "formula": card["formulas"]["ekDosya"] if card else "=IF(V{t+2}=\"etken\",B{t},IF(V{t+2}=\"İNCELENMELİ\",B{t},\"\"))"},
            kazadaDurumu={"kind": "none"}, textLevel="factor", fields={}, options=options, extraBlocks=[],
            showInReport=blk["complete"], draft=not blk["complete"], libraryRows=blk["libraryRows"],
            excelSample=({"derece": card["sample"]["derece"], "sinif": card["sample"]["sinif"], "durum": card["sample"]["durum"], "muteala": card["sample"]["muteala"], "sorumlu": card["sample"]["sorumlu"], "hakimSavci": card["sample"]["hakimSavci"]} if card else None),
            st02=st02,
        )
        factors[group].append(factor)
        if card:
            card_map.append({"factorId": fid, "sheet": "3.", "titleRow": card["titleRow"], "statusRow": card["titleRow"] + 2, "block": blk["base"], "cells": card_cells})
            s = card["sample"]
            sample_entries.append({"factorId": fid, "entityIndex": 0 if group == "arac-st02" else None, "selectedValue": clean(s["sinif"]).strip() or None,
                                   "incelemeDurumu": "", "muteala": "", "excelMuteala": clean(s["muteala"]) or None,
                                   "st02": {"derece": clean(s["derece"]), "sinif": clean(s["sinif"]).strip(), "somutTespit": clean(s["somutTespit"]), "incelemeDurumu": clean(s["incelemeDurumu"]), "tedbir": clean(s["tedbir"])},
                                   "tespit": {"yontemler": [], "puanlar": []}, "sorumlu": clean(s["sorumlu"]) or None, "hakimSavciTespit": clean(s["hakimSavci"]) or None})
        inventory.append({"base": blk["base"], "code": code, "title": title, "group": group, "complete": blk["complete"], "card": card["titleRow"] if card else None, "path": path,
                          "counts": {k: len(st02[k]) for k in ("dereceler", "siniflar", "somutTespitler", "incelemeDurumlari", "delilKodlama", "ornekUygulama", "tedbirler")}, "tamlik": blk["tamlik"]})
    for w in parser.warnings:
        note(f"[ST-02] {w}")
    note(f"[ST-02] {len(blocks)} Tanım bloğu, {sum(1 for b in blocks if b['complete'])} tam; '3.' sayfasında {len(cards)} kart, {len(aligned)} hizalı.")
    return factors, profile, card_map, sample_entries, inventory, cards


# ----------------------------------------------------------------------------
# 2. LİSTELER (v1 + v2 birleşik; adlandırılmış listeler otomatik taşınır)
# ----------------------------------------------------------------------------
NAMED_V1 = {
    "inceleme-durumu": "Tanım!D23:D32", "hakim-savci-tespit": "Tanım!D37:D45", "sorumlu": "Tanım!E40:E60",
    "tespit-yontemi": "Tanım!C96:C110", "tespit-dogrulama": "Tanım!B107:B111", "delil-kodu": "Tanım!C2000:C2080",
    "skala-5": "BİLGİ HESAP!B71:B75", "gun-skala": "Tanım!G97:G103", "siklik": "Tanım!AB2:AB27", "yol-kesim": "Tanım!AP2:AP53",
    "mahkeme": "Tanım!B46:B61", "rapor-turu": "Tanım!E2:E7", "firma": "Tanım!E86:E113", "personel": "Tanım!E86:E108", "suc-turu": "Tanım!D60:D76",
    "il": "Tanım!G4:G85", "inceleme-turu": "Tanım!C83:C88", "gorevlendirme-dayanagi": "Tanım!C90:C96",
}
# v2'de doğrudan bilinen yeni kaynaklar (Excel'deki veri doğrulamalarından)
NAMED_V2_OVERRIDE = {
    "personel": "Bil List!C2:C4", "suc-turu": "Bil List!Y1:Y39", "il": "Tanım!DS4:DS85", "hakim-savci-tespit": "Tanım!F10:F19",
    "sorumlu": "Tanım!H26:H43", "mahkeme": "Tanım!C41:C55", "inceleme-durumu": "Tanım!D23:D30",
}
# v2'de bozuk olduğu için v1 arşivinden korunanlar (bkz. REF-VERI-BOZUK): il listesi DS4:DS85 eksik (Kahramanmaraş, Şanlıurfa, Yalova yok)
NAMED_KEEP_V1 = {"il": "Tanım!DS4:DS85 (v2) eksik il içeriyor"}
NAMED_V2_NEW = {
    "st02-derece": "Tanım!H93:H98", "gun-durumu-v2": "Sayfa6!L43:L49", "ogrenim": "Bil List!Z2:Z7", "adaylik": "Bil List!Z10:Z11", "kaza-sonucu": "Bil List!Z14:Z18",
    "alkol-derecesi": "Bil List!Z20:Z420", "psiko-fiziksel": "Bil List!AA2:AA6", "surucu-egitimi": "Bil List!AA8:AA12", "meslek": "Bil List!AA14:AA33",
    "koruyucu-ekipman-kategori": "Bil List!AB2:AB6", "koruyucu-ekipman": "Bil List!AB10:AB58", "dosya-turu-no": "Tanım!I3:I12", "yol-sinifi-v2": "Tanım!K212:K226",
}


def _dv_lists(book, inconsistency, tag):
    lists, usage = OrderedDict(), []
    for sname, sh in book.sheets.items():
        for dv in sh.data.get("x14DataValidations", []) + sh.data.get("dataValidations", []):
            f1 = dv.get("formula1")
            if not f1 or dv.get("type") not in ("list", None) or "#REF" in f1:
                if f1 and "#REF" in f1:
                    inconsistency("DV-REF", f"Veri doğrulaması kırık ({tag})", f"{sname} {dv.get('sqref')} → {f1}", [f"{sname}!{dv.get('sqref')}"])
                continue
            ref = f1 if "!" in f1 else f"'{sname}'!{f1}"
            try:
                src_sheet, rng, vals = book.list_from_ref(ref)
            except Exception as e:  # noqa: BLE001
                inconsistency("DV-REF", f"Veri doğrulaması çözümlenemedi ({tag})", f"{sname} {dv.get('sqref')} → {f1} ({e})", [f"{sname}!{dv.get('sqref')}"])
                continue
            lid = f"{slugify(src_sheet)}-{rng.replace(':', '-').lower()}"
            items = [str(v).strip() if isinstance(v, str) else v for v in vals]
            if src_sheet == "Bil List" and items:
                hdr = clean(book.val("Bil List", f"{re.match(r'[A-Z]+', rng).group(0)}1")).strip()
                items = [i for i in items if str(i).strip() != hdr]
            if lid not in lists:
                lists[lid] = {"id": lid, "source": f"{src_sheet}!{rng}", "items": items, "usedBy": [], "excel": tag}
            lists[lid]["usedBy"].append({"sheet": sname, "cells": dv.get("sqref")})
            usage.append({"sheet": sname, "cells": dv.get("sqref"), "listId": lid})
    return lists, usage


def _find_run(sheet, items, min_match=3):
    """items[0..2] alt alta hangi sütun/satırda geçiyor? → (col, row0) ya da None."""
    want = [str(x).strip() for x in items[:min_match]]
    if len(want) < min(min_match, len(items)) or not want:
        return None
    cands = []
    for a1, c in sheet.cells.items():
        v = c.get("cached") if "f" in c else c.get("v")
        if isinstance(v, (str, int, float)) and str(v).strip() == want[0]:
            cands.append(a1)
    for a1 in cands:
        col, r = split_a1(a1)
        ok = True
        for i, w in enumerate(want[1:], 1):
            v = sheet.val(f"{col}{r + i}")
            if str(v).strip() != w:
                ok = False
                break
        if ok:
            return col, r
    return None


# Ürün sahibi kararları: Excel'deki seçenek metinleri üzerinde yapılan değişiklikler (17.12.2026).
# Görevlendirme / talep dayanağı: "Vekil talebi" kaldırıldı, yerine "Mahkeme talebi"; "Ara karar" → "Mahkeme ara kararı".
# Eşleme: eski metin → yeni metin (None = kaldır). Yeni dosyada olmayan metin listeye eklenmez; sıra korunur.
LISTE_KARARLARI = {
    "gorevlendirme-dayanagi": {"Ara karar": "Mahkeme ara kararı", "Vekil talebi": "Mahkeme talebi"},
    "tanim-c90-c96": {"Ara karar": "Mahkeme ara kararı", "Vekil talebi": "Mahkeme talebi"},
}

# Ürün sahibi kararı (17.12.2026): Excel'de serbest metin olan alanlara seçenek listesi.
ALAN_SECENEK_KARARLARI = {
    "kazaYeri.yerlesim": ["Meskûn mahal içi", "Meskûn mahal dışı"],
}


def liste_kararlarini_uygula(lists, note):
    for nid, esle in LISTE_KARARLARI.items():
        if nid not in lists:
            continue
        eski = lists[nid]["items"]
        yeni = [esle.get(x, x) for x in eski if esle.get(x, x) is not None]
        if yeni != eski:
            lists[nid]["items"] = yeni
            lists[nid]["urunSahibiKarari"] = {k: v for k, v in esle.items()}
            note(f"[listeler] {nid}: ürün sahibi kararı uygulandı ({', '.join(f'{k} → {v}' for k, v in esle.items())})")


def build_lists_v2(V1, V2, note, inconsistency):
    l1, u1 = _dv_lists(V1, lambda *a: None, "v1")
    l2, u2 = _dv_lists(V2, inconsistency, "v2")
    lists = OrderedDict(l1)
    for k, v in l2.items():
        lists[k] = v
    V2_SHEETS = {"Grş 1", "Giriş", "3.", "2.", "1.", "Bil List"}
    usage = [u for u in u1 if u["sheet"] not in V2_SHEETS] + u2
    remap = []
    for nid, src1 in NAMED_V1.items():
        s1, rng1, vals1 = V1.list_from_ref(src1)
        entry = {"id": nid, "v1": src1}
        if nid in NAMED_KEEP_V1:
            s2, rng2, vals2 = s1, rng1, vals1
            entry.update(v2=None, how="v1-arşiv (v2 bozuk)", neden=NAMED_KEEP_V1[nid])
        elif nid in NAMED_V2_OVERRIDE:
            src2 = NAMED_V2_OVERRIDE[nid]
            s2, rng2, vals2 = V2.list_from_ref(src2)
            entry.update(v2=src2, how="excel-dv")
        else:
            hit = _find_run(V2["Tanım"], vals1) if s1 == "Tanım" else (_find_run(V2[s1], vals1) if s1 in V2.sheets else None)
            if hit and s1 in V2.sheets:
                col, r0 = hit
                src2 = f"{s1}!{col}{r0}:{col}{r0 + len(vals1) - 1}"
                s2, rng2, vals2 = V2.list_from_ref(src2)
                entry.update(v2=src2, how="otomatik")
            else:
                s2, rng2, vals2 = s1, rng1, vals1
                entry.update(v2=None, how="v1-arşiv")
        items = [str(v).strip() if isinstance(v, str) else v for v in vals2]
        if s2 == "Bil List":
            hdr = clean(V2.val("Bil List", f"{re.match(r'[A-Z]+', rng2).group(0)}1")).strip()
            items = [i for i in items if str(i).strip() != hdr]
        entry["degisti"] = [str(x) for x in items] != [str(x) for x in vals1]
        lists[nid] = {"id": nid, "source": f"{s2}!{rng2}" + ("" if entry["v2"] else " (v1 arşivi)"), "items": items, "usedBy": lists.get(nid, {}).get("usedBy", []), "named": True, "excel": "v2" if entry["v2"] else "v1-arşiv"}
        remap.append(entry)
    for nid, src2 in NAMED_V2_NEW.items():
        s2, rng2, vals2 = V2.list_from_ref(src2)
        items = [str(v).strip() if isinstance(v, str) else v for v in vals2]
        lists[nid] = {"id": nid, "source": f"{s2}!{rng2}", "items": items, "usedBy": [], "named": True, "excel": "v2"}
    frozen = [e["id"] for e in remap if e["how"].startswith("v1-arşiv")]
    if frozen:
        inconsistency("LISTE-V1-ARSIV", "Yeni Tanım'da bulunamayan adlandırılmış listeler", f"{', '.join(frozen)} listeleri yeni Excel'de yok; v1 arşivinden taşındı (Ayarlar › Listeler'den düzenlenebilir).", [])
    note(f"[listeler] v1 DV {len(l1)}, v2 DV {len(l2)}, birleşik {len(lists)}; adlandırılmış taşıma: " + ", ".join(f"{e['id']}→{e['how']}" for e in remap))
    liste_kararlarini_uygula(lists, note)
    return lists, usage, remap


# ----------------------------------------------------------------------------
# 3. REFERANS VERİLER (yeni konumlar) + önceki çıktıyla karşılaştırma
# ----------------------------------------------------------------------------
V1_REF_COLS = {"off": 0, "ilIlce": ("AG", "AI"), "mah": ("CU", "CW", "CX", "CZ"), "label": "v1 (Tanım!G:AA, AG:AI, AT:BX, BY:CN, CU:CZ, DD:DI)"}
V2_REF_COLS = {"off": 46, "ilIlce": ("CD", "CE"), "mah": ("EO", "EQ", "ER", "ET"), "label": "v2 (Tanım!BA:BU, CD:CE, CN:DR, DS:EH, EO:ET, EX:FC)"}


def extract_reference(T, cols):
    """Tanım'dan referans tabloları okur (sütun haritasına göre). Dönen sözlük JSON'a yazılmaya hazırdır."""
    OFF = cols["off"]
    def sh(col):
        return col_letter(col_idx(col) + OFF)
    ilc, ilcec = cols["ilIlce"]
    il_ilce = OrderedDict()
    r = 3
    while True:
        il = T.val(f"{ilc}{r}")
        if il is None:
            break
        il_ilce.setdefault(str(il), []).append(str(T.val(f"{ilcec}{r}")))
        r += 1
    mc_il, mc_ilce, mc_mah, mc_belde = cols["mah"]
    mah = OrderedDict()
    r, n, bozuk = 3, 0, 0
    empty = 0
    while empty < 50:
        il = T.val(f"{mc_il}{r}")
        if il is None:
            empty += 1
            if T.val(f"{col_letter(col_idx(mc_il) - 3)}{r}") is not None or T.val(f"{col_letter(col_idx(mc_il) - 1)}{r}") is not None:
                bozuk += 1
            r += 1
            continue
        empty = 0
        ilce = str(T.val(f"{mc_ilce}{r}") or "")
        m = str(T.val(f"{mc_mah}{r}") or "")
        belde = str(T.val(f"{mc_belde}{r}") or "")
        mah.setdefault(str(il), OrderedDict()).setdefault(ilce, []).append({"mahalle": m, "belde": belde} if belde and belde != f"{ilce}-İLÇE MERKEZİ" else m)
        r += 1
        n += 1
    headers_g = {c: clean(T.val(f"{sh(c)}2")) for c in "GHIJKLMNOPQRSTUVWXYZ"}
    headers_g["AA"] = clean(T.val(f"{sh('AA')}2"))
    il_stats = []
    for rr in range(3, 86):
        il = T.val(f"{sh('G')}{rr}")
        if il is None:
            continue
        V = lambda c: T.val(f"{sh(c)}{rr}")  # noqa: E731
        rec = OrderedDict(il=str(il), nufus2023=V("H"),
                          tasit={"toplam": V("I"), "otomobil": V("J"), "minibus": V("K"), "otobus": V("L"), "kamyonet": V("M"), "kamyon": V("N"), "motosiklet": V("O"), "ozelAmacli": V("P"), "traktor": V("Q")},
                          kaza={"toplam": V("R"), "aracSayisi": V("S"), "olumluYaralanmali": V("T"), "olu": {"toplam": V("U"), "kazaYerinde": V("V"), "kazaSonrasi": V("W")},
                                "yarali": V("X"), "her100Kisi": V("Y"), "otomobilSayisi": V("Z"), "nufusOtomobil": V("AA")})
        if V("BY") is not None:
            rec["by"] = {"il": V("BY"), "kaza2023": V("BZ"), "aracSayisi": V("CA"), "olumluYaralanmali": V("CB"), "oluToplam": V("CC"), "oluYerinde": V("CD"), "oluSonrasi": V("CE"), "yarali": V("CF"), "nufus": V("CH"),
                         "oran": {"kazaAracPct": V("CI"), "olumluAracPct": V("CJ"), "oluOlumluPct": V("CK"), "yaraliOlumluPct": V("CL"), "yaraliOran": V("CM"), "fark": V("CN")}}
        il_stats.append(rec)
    al_rows = []
    for rr in range(3, 90):
        il = T.val(f"{sh('AL')}{rr}")
        if il is None:
            continue
        al_rows.append({"il": str(il), "row": rr, "bw_ilceKazaSayisi": T.val(f"{sh('BW')}{rr}"), "bx_yolKazaSayisi": T.val(f"{sh('BX')}{rr}")})
    ilce = []
    for rr in range(2, 980):
        il = T.val(f"{sh('DD')}{rr}")
        if il is None:
            continue
        ilce.append({"il": str(il), "ilce": str(T.val(f"{sh('DE')}{rr}")), "nufus2023": T.val(f"{sh('DF')}{rr}"), "dg": T.val(f"{sh('DG')}{rr}"), "dh": T.val(f"{sh('DH')}{rr}"), "di": T.val(f"{sh('DI')}{rr}")})
    kgm = []
    hdr1 = {c: clean(T.val(f"{sh(c)}1")) for c in [col_letter(i) for i in range(col_idx("AT"), col_idx("BX") + 1)]}
    hdr2 = {c: clean(T.val(f"{sh(c)}2")) for c in hdr1}
    rr = 3
    while rr <= 4200:
        key = T.val(f"{sh('AT')}{rr}")
        if key is None and T.val(f"{sh('AU')}{rr}") is None:
            rr += 1
            continue
        cls = []
        for base in ("BB", "BF", "BJ", "BN", "BR"):
            b = col_idx(base) + OFF
            cls.append({"yogt": T.val(f"{col_letter(b)}{rr}"), "ortHiz": T.val(f"{col_letter(b+1)}{rr}"), "p85": T.val(f"{col_letter(b+2)}{rr}"), "hizPct": T.val(f"{col_letter(b+3)}{rr}")})
        kgm.append({"key": str(key) if key is not None else None, "blNo": T.val(f"{sh('AU')}{rr}"), "il": T.val(f"{sh('AV')}{rr}"), "kkno": T.val(f"{sh('AW')}{rr}"), "dilimNo": T.val(f"{sh('AX')}{rr}"),
                    "uzunlukKm": T.val(f"{sh('AY')}{rr}"), "sayimTuru": T.val(f"{sh('AZ')}{rr}"), "toplam": T.val(f"{sh('BA')}{rr}"), "siniflar": cls, "agirTasitPct": T.val(f"{sh('BV')}{rr}"),
                    "ilceKazaSayisi": T.val(f"{sh('BW')}{rr}"), "yolKazaSayisi": T.val(f"{sh('BX')}{rr}"), "row": rr})
        rr += 1
    return {"il_ilce": il_ilce, "mah": mah, "mahN": n, "mahBozuk": bozuk, "headers_g": headers_g, "il_stats": il_stats, "al_rows": al_rows, "ilce": ilce, "kgm": kgm, "hdr1": hdr1, "hdr2": hdr2,
            "consts": {"CI1": T.val(f"{sh('CI')}1"), "CJ1": T.val(f"{sh('CJ')}1")}}


def _ref_diff(a, b):
    """İki çıkarımın farklarını kısa metinlerle döndürür."""
    out = []
    for il in a["il_ilce"]:
        if a["il_ilce"].get(il) != b["il_ilce"].get(il):
            out.append(f"il→ilçe: {il} ({len(a['il_ilce'][il])}→{len(b['il_ilce'].get(il, []))})")
            break
    if a["mahN"] != b["mahN"]:
        out.append(f"mahalle satırı {a['mahN']}→{b['mahN']} (boş/kaymış satır: {b['mahBozuk']})")
    ka = [r["key"] for r in a["kgm"]]; kb = [r["key"] for r in b["kgm"]]
    missing = [k for k in ka if k not in kb]
    if missing or len(ka) != len(kb):
        out.append(f"KGM {len(ka)}→{len(kb)}; eksik kesim: {missing[:5]}")
    ia = [(x["il"], x["ilce"]) for x in a["ilce"]]; ib = [(x["il"], x["ilce"]) for x in b["ilce"]]
    missing = [k for k in ia if k not in ib]
    if missing or len(ia) != len(ib):
        out.append(f"ilçe nüfusu {len(ia)}→{len(ib)}; eksik: {missing[:5]}")
    if len(a["il_stats"]) != len(b["il_stats"]) or any(x.get("by") != y.get("by") for x, y in zip(a["il_stats"], b["il_stats"])):
        out.append(f"il istatistik {len(a['il_stats'])}→{len(b['il_stats'])} (DS:EH bloğu kaymış)")
    return out


def build_reference_v2(V1, V2, out, note, inconsistency):
    """Referans tabloları her iki Excel'den okunur; v2 tabloları v1 ile birebir değilse (satır silinmesiyle bozulmuş) v1 arşivi yazılır."""
    r1 = extract_reference(V1["Tanım"], V1_REF_COLS)
    r2 = extract_reference(V2["Tanım"], V2_REF_COLS)
    diffs = _ref_diff(r1, r2)
    use, label = (r1, V1_REF_COLS["label"]) if diffs else (r2, V2_REF_COLS["label"])
    if diffs:
        inconsistency("REF-VERI-BOZUK", "Yeni Tanım'daki referans tabloları bozuk (satır kayması)",
                      "v2 Tanım'da BA:BU / CD:CE / CN:DR / DS:EH / EO:ET / EX:FC tabloları v1 ile birebir değil; bazı sütunlarda satır silinmiş: " + "; ".join(diffs) +
                      ". Excel'in kendi il→ilçe açılır listesi de bu yüzden yanlış ilçe gösterir (Giriş!M9). Uygulama referans verileri v1 arşivinden alır.", ["Tanım!CD3:CE997", "Tanım!CN3:DR4099", "Tanım!EX2:FC975", "Tanım!EO3:ET33524"])
    src = f"EĞİTİM 001.xlsx {label}"
    # il→ilçe ve mahalle listeleri artık güncel kaynaktan üretilir (build_yerlesim.py); Excel'in il→ilçe listesi
    # yalnızca eski ad eşlemesinin doğrulanması için arşivlenir (Tanım!CU:CZ mahalle tablosu kullanılmaz).
    out("data/reference/il-ilce-excel-v1.json", {"version": "2024", "source": f"{src} › il→ilçe (arşiv; uygulama data/reference/il-ilce.json kullanır)", "count": sum(len(v) for v in use["il_ilce"].values()), "data": use["il_ilce"]})
    out("data/reference/il-istatistik-2023.json", {"version": "2023/2024", "source": f"{src} › il istatistikleri", "headers": use["headers_g"], "constants": use["consts"], "ilceKazaLookupAL": use["al_rows"], "data": use["il_stats"]})
    out("data/reference/ilce-nufus-2023.json", {"version": "2023", "source": f"{src} › ilçe nüfusu", "headers": {"DD": "İL ADI", "DE": "İLÇELERİ", "DF": "NÜFUS SAYISI (2023)"}, "data": use["ilce"]})
    out("data/reference/kgm-trafik-sayim.json", {"version": "KGM (yıl belirtilmemiş)", "source": f"{src} › KGM trafik sayımı", "headers": {"row1": use["hdr1"], "row2": use["hdr2"]},
                                                 "columnIndexNote": "VLOOKUP sütun indeksleri (v1 AT=1 / v2 CN=1): 6=uzunlukKm, 8=toplam, 26=siniflar[4].ortHiz, 27=siniflar[4].p85, 31=yolKazaSayisi", "data": use["kgm"]})
    out("data/reference/tasit-sayilari-2024.json", {"version": "2024", "source": f"{src} › taşıt sayıları", "data": [{"il": s["il"], **s["tasit"]} for s in use["il_stats"]]})
    note(f"[referans] kaynak: {label}; v2 farkları: {diffs or 'yok'}")
    counts = (len(use["il_ilce"]), use["mahN"], len(use["il_stats"]), len(use["ilce"]), len(use["kgm"]))
    return counts, diffs


# ----------------------------------------------------------------------------
# 4. GRŞ 1 v2 GİRİŞ ALANLARI
# ----------------------------------------------------------------------------
def build_input_fields_v2(V2, V1, out, lists, usage, st02_factors, v1_fields, inconsistency=lambda *a: None):
    G = V2["Grş 1"]
    Gi = V2["Giriş"]
    use = [(u["sheet"], u["cells"], u["listId"]) for u in usage]

    def list_for(sheet, col, row):
        for sname, cells, lid in use:
            if sname != sheet:
                continue
            for ref in str(cells).split():
                a, _, b = ref.partition(":")
                ca, ra = re.match(r"([A-Z]+)(\d+)", a).groups()
                if not b:
                    if ca == col and int(ra) == row:
                        return lid
                    continue
                cb, rb = re.match(r"([A-Z]+)(\d+)", b).groups()
                if col_idx(ca) <= col_idx(col) <= col_idx(cb) and int(ra) <= row <= int(rb):
                    return lid
        return None

    dv_wrong = []
    by_path = {}
    for f in st02_factors:
        vs = f["valueSource"]
        if vs.get("kind") == "input":
            by_path[vs["path"]] = f
    # Grş 1 v2'de etiketi boş kalan görevlendirme satırları (Tanım!C80:C83 boş) için v1 etiketleri
    v1_label = {f["path"]: f["label"] for f in v1_fields}
    fields = []
    for row, (path, kind, section) in sorted(GRS1_V2_ROWS.items()):
        label = clean(G.val(f"B{row}")).strip()
        lf = G.formula(f"B{row}")
        label_from_v1 = False
        if (not label or label == "0") and path in v1_label:
            label, label_from_v1 = v1_label[path], True
        lid = list_for("Grş 1", "D", row)
        if lid and kind != "header":
            items = lists.get(lid, {}).get("items", [])
            if path in ("bilirkisi.sicilNo", "bilirkisi.uzmanlik") or (items and all(isinstance(i, (int, float)) or str(i).strip().isdigit() for i in items) and not re.search(r"No$|Adedi|hiz|Hiz|boy|kilo|motorGucu", path)):
                lid = None  # Excel'in kaydığı anlamsız doğrulamalar (ör. D21:G21 → rapor türü, D24:G24 → 4..7)
        if kind == "header":
            lid = None
        linked = by_path.get(path)
        if lid:
            src = lists.get(lid, {}).get("source", "")
            mm = re.match(r"Tanım!([A-Z]+)(\d+):", src)
            if not lists.get(lid, {}).get("items"):
                lid = None  # boş liste (ör. D117 → Tanım!I1436:I1442)
            elif mm and linked and 90 <= int(mm.group(2)) <= 3450 and ((int(mm.group(2)) - 90) // 40) * 40 + 90 != linked["sourceRef"]["block"]:
                dv_wrong.append(f"'Grş 1'!D{row} → {src} ({linked['id']} bloğu C{linked['sourceRef']['block']} değil)")
                lid = None  # başka bir ST-02 bloğunun satırlarına işaret eden kaymış doğrulama (ör. D116 araç cinsi → 3.31 bloğu)
        options = None
        if not lid and linked:
            options = [o["label"] for o in linked["options"] if o.get("label")]
        if not lid and not options:
            local = [clean(G.val(f"{c}{row}")) for c in "LMNOP" if clean(G.val(f"{c}{row}"))]
            options = local or None
        if not lid and not options and path in ("gorevlendirme.incelemeTuru", "gorevlendirme.dayanak"):
            lid = {"gorevlendirme.incelemeTuru": "inceleme-turu", "gorevlendirme.dayanak": "gorevlendirme-dayanagi"}[path]
        fields.append(OrderedDict(row=row, path=path, kind=kind, section=section, label=label, labelSource=lf, labelFromV1=label_from_v1, listId=lid, options=options,
                                  st02FactorId=linked["id"] if linked else None, entityCols=ENTITY_COLS_V2.get(kind)))
    sections = []
    for s in SECTIONS_V2:
        hdr = clean(G.val(f"B{s['headerRow']}")).strip() if s.get("headerRow") else ""
        sections.append({"id": s["id"], "title": s["title"], "excelHeader": hdr, "rows": [r for r in s["rows"] if r in GRS1_V2_ROWS]})
    legacy = []
    v1_by_path = {f["path"]: f for f in v1_fields}
    kayik = []
    for path, section, v1row in LEGACY_FIELDS:
        f1 = v1_by_path.get(path)
        lid = f1["listId"] if f1 else None
        # v1 varlık (araç) alanlarının liste kimlikleri v1 kitabının Bil List / Tanım aralıklarıdır; v2 kitabında aynı aralıklar
        # başka listelere kaymıştır (ör. plaka → öğrenim düzeyi, sigorta şirketi → yol yapısı). Bu alanlar serbest metin olur.
        if lid and "[]" in path:
            kayik.append(f"{path} ({lid})")
            lid = None
        legacy.append({"path": path, "section": section, "v1Row": v1row, "label": f1["label"] if f1 else path, "listId": lid, "localOptions": ALAN_SECENEK_KARARLARI.get(path) or (f1.get("localOptions") if f1 else None),
                       "kind": f1["kind"] if f1 else ("scalar" if "[]" not in path else path.split("[")[0])})
    if kayik:
        inconsistency("V1-LISTE-KAYIK", "v1 varlık alanlarının liste kimlikleri v2 kitabında başka listelere işaret ediyor", "; ".join(kayik) + ". Uygulama bu alanları serbest metin olarak gösterir.", [k.split(" ")[0] for k in kayik])
    if dv_wrong:
        inconsistency("DV-YANLIS-BLOK", "Grş 1 veri doğrulamaları başka ST-02 bloğuna işaret ediyor", "; ".join(dv_wrong) + ". Uygulama ilgili bloğun durum sınıflandırmasını seçenek olarak kullanır.", [d.split(" → ")[0] for d in dv_wrong])
    giris = []
    for cell, path in GIRIS_CELLS_V2.items():
        label_cell = "J" + re.sub(r"\D", "", cell)
        giris.append({"cell": cell, "path": path, "label": clean(Gi.val(label_cell)).strip(), "listId": list_for("Giriş", re.match(r"[A-Z]+", cell).group(0), int(re.sub(r"\D", "", cell)))})
    giris.append({"cell": "'Grş 1'!B1", "path": "dosya.dosyaTuru", "label": "Dosya türü (taraf etiket seti)", "listId": list_for("Grş 1", "B", 1), "map": DOSYA_TURU_MAP})
    out("content/core/input-fields.json", {"version": "2", "source": "Grş 1 v2 (B sütunu etiketleri 'Bil List'ten), x14 veri doğrulamaları; v1 alanları legacy", "grs1": fields, "sections": sections, "legacy": legacy, "giris": giris,
                                           "entityCols": ENTITY_COLS_V2, "yerZamanEkEtiketleri": {f"K{r}": clean(V2.val("Tanım", f"K{r}")) for r in range(44, 55)}})
    return fields, legacy


# ----------------------------------------------------------------------------
# 5. ÖRNEK DOSYA v2
# ----------------------------------------------------------------------------
def build_sample_case_v2(V2, out, st02_entries, v1_sample, note, inconsistency):
    G = V2["Grş 1"]
    Gi = V2["Giriş"]
    S2 = V2["2."]

    def set_path(obj, path, value):
        parts = re.split(r"\.(?![^\[]*\])", path)
        cur = obj
        for i, p in enumerate(parts):
            m = re.match(r"(\w+)\[(\d+)\]$", p)
            last = i == len(parts) - 1
            if m:
                name, idx = m.group(1), int(m.group(2))
                arr = cur.setdefault(name, [])
                while len(arr) <= idx:
                    arr.append({})
                if last:
                    arr[idx] = value
                else:
                    cur = arr[idx]
            else:
                if last:
                    cur[p] = value
                else:
                    cur = cur.setdefault(p, {})

    case = OrderedDict(id="ornek-excel", title="Excel örnek dosyası (EĞİTİM 001 v2)", createdAt="2025-09-01", excelCached=True, excelVersion="v2")
    for cell, path in GIRIS_CELLS_V2.items():
        v = Gi.val(cell)
        if v is not None:
            set_path(case, path, v)
    case["dosya"]["dosyaNo"] = clean(Gi.val("M12"))
    b1 = G.val("B1")
    case["dosya"]["dosyaTuru"] = DOSYA_TURU_MAP.get(b1 if isinstance(b1, int) else int(b1 or 1), "ceza")
    for row, (path, kind, _sec) in GRS1_V2_ROWS.items():
        if kind in ("derived", "mirror", "header") or not path:
            continue
        cols = ["D"] if kind == "scalar" else ENTITY_COLS_V2[kind]
        for ci, col in enumerate(cols):
            v = G.val(f"{col}{row}")
            if v is None or v == "":
                continue
            if isinstance(v, (int, float)) and "tckn" in path:
                v = str(v)
            set_path(case, path.replace("[]", f"[{ci}]"), v)
    # Grş 1 v2'de D20:D24 örnek değerleri bir satır kaymış (D20=109249 sicil no "Uzmanlık" satırında, D23="Trafik Kazaları", D24="Dosya Üzerinden"). Yalnız örnek dosyada düzeltilir.
    bk = case.setdefault("bilirkisi", {})
    gv = case.setdefault("gorevlendirme", {})
    if str(bk.get("uzmanlik", "")).isdigit():
        bk["sicilNo"], bk["uzmanlik"] = bk["uzmanlik"], gv.get("dayanak", "")
        gv["incelemeTuru"], gv["dayanak"], gv["konu"] = gv.get("konu", ""), gv.get("incelemeTuru", ""), ""
        inconsistency("GRS1-ORNEK-KAYMA", "Grş 1!D20:D24 örnek değerleri kaymış", "Uzmanlık satırında sicil no (109249), 'Dosya Üzerinden' ve 'Kurumsal talep' etiketsiz satırlarda; Tanım!C80:C83 etiketleri boş. Örnek dosyada düzeltildi, Excel'e dokunulmadı.", ["'Grş 1'!D20", "'Grş 1'!D21", "'Grş 1'!D22", "'Grş 1'!D23", "'Grş 1'!D24"])
    # Grş 1 v2'de 1.16 (D42) altında "MEKUN MAHAL" (yerleşim) ve 4.5/4.6 (D94:K95) altında eski satır değerleri (kaza sonucu, belge durumu) kalmış
    saat = case.get("istatistik", {}).get("saatler", {})
    for k in list(saat):
        if not re.match(r"^\d{1,2}:\d{2}", str(saat[k])):
            if k == "ihbar" and str(saat[k]).strip():
                case.setdefault("kazaYeri", {})["yerlesim"] = saat[k]
            saat.pop(k)
    for ent in case.get("suruculer", []):
        if isinstance(ent, dict):
            if str(ent.get("boy", "")).upper() in ("SAĞLAM", "YARALI", "EXS", "HAFİF YARALI", "TEDBİR AMAÇLI"):
                ent.pop("boy")
            if "Belge" in str(ent.get("kilo", "")):
                ent["belgeDurumu"] = ent.pop("kilo")
    inconsistency("GRS1-ORNEK-SURUCU", "Grş 1 v2 sürücü/yer örnek değerleri eski satırlarda kalmış", "D42 'MEKUN MAHAL' (1.16 Kaza İhbar Saati altında; yerleşim değeri), D94:K95 'SAĞLAM' / '1. Yeterli Belge' (4.5 Boyu / 4.6 Kilosu altında). Örnek dosyada düzeltildi.", ["'Grş 1'!D42", "'Grş 1'!D94:K95"])
    case["istatistik"] = OrderedDict(yolKesimNo=S2.val("I15"), yon=S2.val("T15"), hareket=S2.val("X15"), yayaKatsayi=S2.val("T17"), aracKatsayi=S2.val("X17"),
                                     siklikArac=S2.val("E60"), siklikYaya=S2.val("E61"), siklikAracCarpan=S2.val("I60"), siklikYayaCarpan=S2.val("I61"),
                                     saatler=saat, metinSecimleri={},
                                     dagitim={"geregiIcin": [clean(S2.val("E70"))], "bilgiIcin": [clean(S2.val(f"E{r}")) for r in range(71, 80) if clean(S2.val(f"E{r}"))]})
    case["modules"] = v1_sample.get("modules", {})
    # Kart girişleri: ST-02 (yeni '3.' sayfası) + v1 sayfaları 4/5/6/9Y ve eski yol-cevre (legacy) girişleri v1 örneğinden
    v1_entries = [e for e in v1_sample.get("factorEntries", []) if not e["factorId"].startswith("yol-cevre.") or True]
    case["factorEntries"] = st02_entries + v1_entries
    for key in ("suruculer", "yayalar", "yolcular"):
        for ent in case.get(key, []):
            if isinstance(ent, dict) and ent.get("tckn"):
                ent["tckn"] = "***********"
    out("content/core/sample-case.json", case)
    return case


# ----------------------------------------------------------------------------
# 6. ALTIN BEKLENTİLER v2
# ----------------------------------------------------------------------------
def build_expected_v2(V2, out):
    exp = {"source": "EĞİTİM 001.xlsx v2 (25.10.2026) önbelleğe alınmış hesap değerleri", "cells": []}
    for sname in ("Giriş", "Grş 1", "1.", "2.", "3.", "sonuç1"):
        sh = V2[sname]
        for a1, c in sorted(sh.cells.items(), key=lambda kv: (split_a1(kv[0])[1], col_idx(split_a1(kv[0])[0]))):
            if "f" in c:
                exp["cells"].append({"sheet": sname, "cell": a1, "formula": c["f"], "cached": c.get("cached"), **({"arrayRef": c["arrayRef"]} if c.get("arrayRef") else {})})
    out("tests/golden/expected-v2.json", exp)
    return len(exp["cells"])


# ----------------------------------------------------------------------------
# 7. BİLGİ BANKASI v2 PARÇALARI
# ----------------------------------------------------------------------------
def build_knowledge_v2(V1, V2, out, note, inconsistency, st02_factors):
    T = V2["Tanım"]
    # Rapor meta (Tanım B2:C23 konumları değişmedi)
    meta = OrderedDict(
        firma=clean(T.val("B2")), raporTuruVaryantlari=[clean(T.val(f"E{r}")) for r in range(2, 8) if clean(T.val(f"E{r}"))],
        birim=clean(T.val("C5")), konu=clean(T.val("C6")), dosyaYeri=clean(T.val("C7")), hazirlayan=clean(T.val("C8")), dokNo=clean(T.val("C9")),
        hazTarihi=clean(T.val("C11")), isoBelge=clean(T.val("C12")), bagOlAyGun=clean(T.val("C13")), revizyonNo=clean(T.val("C15")), revizyonTarihi=clean(T.val("C16")),
        klasorNo=clean(T.val("C17")), arsivYeri=clean(T.val("C18")), yenileyen=clean(T.val("C19")), onaylayan=clean(T.val("C20")),
        altbilgiNotu=clean(T.val("B23")), birimRapor=clean(V2.val("3.", "D5")), yenileyenRapor="",  # Yenileyen adı raporda gösterilmez (ürün sahibi kararı); Ayarlar › Rapor Meta
        etiketler={f"B{r}": clean(T.val(f"B{r}")) for r in range(2, 24) if clean(T.val(f"B{r}"))},
        basliklar={"dokNo": clean(T.val("B9")), "sayfaNo": clean(T.val("B10")), "hazTarihi": clean(T.val("B11")), "revizyonNo": clean(T.val("B15")), "revizyonTarihi": clean(T.val("B16")), "isoBelge": clean(T.val("B12")),
                   "bagOlAyGun": clean(T.val("B13")), "yil": clean(T.val("B14")), "klasorNo": clean(T.val("B17")), "arsivYeri": clean(T.val("B18")), "birim": clean(T.val("B5")), "konu": clean(T.val("B6")), "yenileyen": clean(T.val("B19"))},
        source="Tanım!B2:E23 (v2), 3.!B2:X6",
    )
    v1t = V1["Tanım"]
    if clean(v1t.val("C11")) != meta["hazTarihi"]:
        # Ürün sahibi kararı (25.10.2026): v2'deki 2015 yazım hatasıdır; v1 değeri (2025) kullanılır, Excel değeri hazTarihiExcelV2'de saklanır.
        meta["hazTarihiExcelV2"] = meta["hazTarihi"]
        meta["hazTarihi"] = clean(v1t.val("C11"))
        inconsistency("META-HAZ-TARIHI", "Haz.Tarihi v2'de 2015 (yazım hatası)", f"Tanım!C11 v1: {clean(v1t.val('C11'))[:10]} → v2: {meta['hazTarihiExcelV2'][:10]}. Ürün sahibi kararıyla v1 değeri kullanılır (report-meta.json › hazTarihiExcelV2 Excel değerini saklar); Excel düzeltilmeli.", ["Tanım!C11"])
    out("content/core/report-meta.json", meta)
    # Taraf etiket setleri (C64:F79, v1'de A64:D79)
    sets = []
    for col, key in (("C", "ceza"), ("D", "hukuk"), ("E", "savcilik"), ("F", "icra")):
        sets.append({"id": key, "title": clean(T.val(f"{col}64")), "labels": [clean(T.val(f"{col}{r}")) for r in range(65, 80)], "excelIndex": {"C": 1, "D": 2, "E": 3, "F": 4}[col]})
    out("content/core/party-labels.json", {"source": "Tanım!C64:F79 (v2; Grş 1!B6:B21 formülleri, seçici Grş 1!B1)", "selectorCell": "'Grş 1'!B1", "sets": sets,
                                           "note": "v2'de dosya türü seçici Grş 1!B1'e taşındı (1 Ceza, 2 Hukuk, 3 Savcılık, 4 İcra); Giriş!M11 yalnız mahkeme numarası. Grş 1 satır 6 set başlığını gösterir."})
    # Hukuki metinler: Tanım!B81:D94 v2'de yok; 1.!B9:B13 sabit metin. v1 arşivi esas alınır, v2 1. sayfası doğrulanır.
    legal = json.load(open(os.path.join(ROOT, "content/core/legal-texts.json"), encoding="utf-8"))
    v2_text = [clean(V2.val("1.", f"B{r}")) for r in range(8, 14)]
    legal["sheet1TextV2"] = v2_text
    legal["note"] = "v2 Tanım'da B81:D94 hukuki metin bloğu yok; 1. sayfa B9:B13 sabit metin. Blok metinleri v1 arşivinden (Tanım!B81:D94) taşınır."
    if [t.strip() for t in v2_text] != [t.strip() for t in legal.get("sheet1Text", [])]:
        inconsistency("HUKUKI-METIN-FARK", "1. sayfa açıklama metinleri v1'den farklı", "1.!B8:B13 metinleri v1 ile birebir değil.", ["1.!B8:B13"])
    out("content/core/legal-texts.json", legal)
    # Delil kodları: v1 listesi + ST-02 bloklarından kodlar (grup = ilk parça)
    ev = json.load(open(os.path.join(ROOT, "content/core/evidence-codes.json"), encoding="utf-8"))
    st_codes = OrderedDict()
    for f in st02_factors:
        s = f["st02"]
        for kind, items, key in (("sinif", s["siniflar"], "kod"), ("somut", s["somutTespitler"], "kod"), ("inceleme", s["incelemeDurumlari"], "kod"), ("tedbir", s["tedbirler"], "kod"), ("delil", s["delilKodlama"], "kod")):
            for it in items:
                k = clean(it.get(key)).strip()
                if not k:
                    continue
                for part in re.split(r"\s*;\s*", k):
                    part = part.strip()
                    if part and part not in st_codes:
                        st_codes[part] = {"kod": part, "ad": clean(it.get("ad") or it.get("metin") or it.get("alan")), "kaynak": f"{(f.get('sourceRef') or {}).get('library', {}).get('sheet') or 'Tanım'}!satır {it.get('row')}", "etken": f["id"], "tur": kind}
    ev["st02Codes"] = list(st_codes.values())
    ev["note"] = (ev.get("note") or "") + " v2: Tanım!C2000:E2080 merkezi liste ve Sayfa5 eşlemesi yeni Excel'de yok (v1 arşivi); ST-02 blok kodları st02Codes altında."
    out("content/core/evidence-codes.json", ev)
    # Bil List ham dökümü (bilgi bankası)
    BL = V2["Bil List"]
    rows = []
    for r in range(1, 61):
        cells = {c: (x.get("cached") if "f" in x else x.get("v")) for c, x in BL.row_cells(r).items()}
        cells = {k: v for k, v in cells.items() if v not in (None, "", 0)}
        if cells:
            rows.append({"row": r, "cells": cells})
    out("content/core/knowledge/bil-list.json", {"source": "Bil List!A1:AB60 (alkol derecesi Z20:Z420 hariç)", "rows": rows})
    # 2. sayfa metin blokları v2 (başlık sütunları B/N, madde sütunları E/Q, ağırlık Z)
    S2 = V2["2."]
    blocks = []
    for (hcol, icol) in (("B", "E"), ("N", "Q")):
        cur = None
        for r in range(34, 84):
            h = clean(S2.val(f"{hcol}{r}")).strip()
            item = clean(S2.val(f"{icol}{r}"))
            weight = S2.val(f"Z{r}") if icol == "Q" else None
            if h and not h.startswith("Yapılan") and h == tr_upper(h) and len(h) < 70:
                cur = {"title": h, "cell": f"{hcol}{r}", "items": []}
                blocks.append(cur)
            if item and cur is not None:
                cur["items"].append({"text": item, "cell": f"{icol}{r}", **({"weight": weight} if weight is not None else {}), **({"value": S2.val(f"I{r}")} if hcol == "B" and S2.val(f"I{r}") is not None else {})})
    basliklar = {f"B{r}": clean(S2.val(f"B{r}")) for r in range(26, 37) if clean(S2.val(f"B{r}"))}
    basliklar.update({a: clean(S2.val(a)) for a in ("B19", "I19", "Q19", "B20", "I20", "Q20", "B21", "I21", "Q21", "B22", "I22", "Q22", "Q23") if clean(S2.val(a))})
    out("content/core/knowledge/istatistik-metinleri.json", {"source": "2.!B34:Z81 (v2)", "blocks": blocks, "footnote": clean(S2.val("B81")), "basliklar": basliklar,
                                                             "note": "v2: başlık sütunları B/N, maddeler E/Q (v1: B/O, E/R); 'İNCELEMENİN TEKNİK KAPSAMI' başlığı kaldırıldı, sıklık girişleri E60:E61/I60:I61 (v1 E63:E64/J63:J64)."})
    # Sabitler: v1 esas; v2 farkları not
    consts = json.load(open(os.path.join(ROOT, "content/core/rules/constants.json"), encoding="utf-8"))
    consts["v2Notlar"] = {
        "sabitler": {"D23": S2.val("D23"), "J23": S2.val("J23"), "N23": S2.val("N23"), "not": "v2'de Sabit 2 (G23) kaldırıldı; Sabit 3/4 J23/N23'e taşındı (formüllerde kullanılmıyor)."},
        "onlenebilecekKazalarV2": [{"ad": clean(S2.val(f"Q{r}")), "agirlik": S2.val(f"Z{r}")} for r in (78, 79, 80)],
        "n17": "v2 2.!N17 = VLOOKUP(I15, Tanım!CN3:DP50000, 8, 0) → KGM 'Taşıt/Gün toplamı' (v1: VLOOKUP(il, AL3:BX5000, 38) → İlçe Kz Say). Anlam değişti; motor v1 davranışını korur (tutarsızlık #18/#36).",
        "ac17": "v2 2.!AC17 (kamyon hızı) #REF! — kırık; motor v1 davranışını korur.",
    }
    out("content/core/rules/constants.json", consts)
    inconsistency("S2-N17-ANLAM", "2.!N17 ilçe kazası formülü anlam değiştirdi", "v2: VLOOKUP(I15, Tanım!CN3:DP50000, 8, 0) → seçilen kesimin 'Taşıt/Gün toplamı' (CU); v1: il sırasına göre İlçe Kz Say (BW). AC17 ise #REF!. Motor v1 davranışını korur; düzeltme anahtarı Ayarlar'da.", ["2.!N17", "2.!AC17"])
    return meta


# ----------------------------------------------------------------------------
# 8. DOKÜMAN: v2 değişiklik envanteri (otomatik bölüm)
# ----------------------------------------------------------------------------
def write_v2_inventory(inventory, cards, remap, fields, legacy, ref_counts, ref_diffs, n_expected, profile):
    lines = ["<!-- Bu bölüm scripts/extract/build_v2.py tarafından üretilir; elle düzenlemeyin. -->", "", "## A. ST-02 blok envanteri (Tanım, 40 satırlık bloklar)", "",
             "| Blok | Kod | Başlık | Grup | Tam | '3.' kart satırı | Grş 1 alanı | derece/sınıf/somut/inceleme/delil/örnek/tedbir |", "|---|---|---|---|---|---|---|---|"]
    for i in inventory:
        c = i["counts"]
        lines.append(f"| C{i['base']} | {i['code']} | {i['title']} | {i['group']} | {'✓' if i['complete'] else '— ' + ','.join(k for k, v in i['tamlik'].items() if not v)} | {i['card'] or '—'} | `{i['path'] or '—'}` | {c['dereceler']}/{c['siniflar']}/{c['somutTespitler']}/{c['incelemeDurumlari']}/{c['delilKodlama']}/{c['ornekUygulama']}/{c['tedbirler']} |")
    lines += ["", f"Toplam {len(inventory)} blok, {sum(1 for i in inventory if i['complete'])} tam. Durum kuralı (`'3.'!V10`): `{json.dumps(profile['mapping'], ensure_ascii=False)}`.", "",
              "## B. '3.' sayfası kart hizası", "", "| Kart satırı | Okuduğu Tanım hücresi | Hizalı | Başlık |", "|---|---|---|---|"]
    for c in cards:
        lines.append(f"| {c['titleRow']} | C{c['base']} | {'✓' if c['aligned'] else '✗'} | {c['title'] or '(boş)'} |")
    lines += ["", "## C. Adlandırılmış listelerin taşınması", "", "| Liste | v1 kaynağı | v2 kaynağı | Yöntem | İçerik değişti |", "|---|---|---|---|---|"]
    for e in remap:
        lines.append(f"| `{e['id']}` | `{e['v1']}` | `{e['v2'] or '— (v1 arşivi)'}` | {e['how']} | {'evet' if e['degisti'] else 'hayır'} |")
    lines += ["", "## D. Grş 1 v2 giriş alanları", "", "| Satır | Bölüm | Etiket | Alan yolu | Liste / seçenek | ST-02 kartı |", "|---|---|---|---|---|---|"]
    for f in fields:
        src = f["listId"] or (f"{len(f['options'])} seçenek (blok)" if f.get("options") else "—")
        lines.append(f"| {f['row']} | {f['section']} | {f['label']}{' *(v1 etiketi)*' if f.get('labelFromV1') else ''} | `{f['path']}` | {src} | {f.get('st02FactorId') or '—'} |")
    lines += ["", f"Yeni Excel'de bulunmayan v1 alanları ({len(legacy)}; uygulamada 'v1 alanları' anahtarıyla görünür):", ""]
    lines += [f"- `{l['path']}` — {l['label']} (v1 Grş 1 satır {l['v1Row']})" for l in legacy]
    lines += ["", "## E. Referans veriler", "", f"- il→ilçe: {ref_counts[0]} il; mahalle satırı: {ref_counts[1]}; il istatistik: {ref_counts[2]}; ilçe nüfus: {ref_counts[3]}; KGM kesim: {ref_counts[4]}",
              f"- v1 çıktısıyla fark: {', '.join(ref_diffs) if ref_diffs else 'yok (yalnız sütun konumları değişti)'}", "", f"## F. Altın beklentiler v2", "", f"- `tests/golden/expected-v2.json`: {n_expected} formül hücresi (Giriş, Grş 1, 1., 2., 3., sonuç1)."]
    return "\n".join(lines) + "\n"
