#!/usr/bin/env python3
"""
İl / ilçe merkez koordinatları (yerel tablo) — "İl / ilçe merkezine git" düğmesi çevrimdışı çalışsın diye.

Kaynak : Wikidata (CC0 1.0) — SPARQL uç noktası https://query.wikidata.org/sparql
         · il      : ?p wdt:P31 wd:Q48336 (Türkiye'nin ili); koordinat = il merkezinin (P36) P625'i
         · ilçe    : ?d wdt:P31 wd:Q1147395 (Türkiye'nin ilçesi), P131 = il; koordinat = ilçe merkezinin (P36) P625'i,
                     yoksa ilçe öğesinin P625'i
         · 2. aşama: ilçe öğesinde koordinat yoksa / hatalıysa aynı Türkçe adlı, aynı ilde (P131+) bulunan yerleşim öğesi
         Sorgular genel niteliktedir (tüm iller / ilçeler, ilçe adları); kullanıcıya ait hiçbir veri gönderilmez.
Çıktı  : data/reference/ilce-koordinat.json
         { kaynak, lisans, tarih, ..., eksik, iller: { "<İl>": { lat, lon, ilceler: { "<İlçe>": { lat, lon } } } } }
         Anahtarlar data/reference/il-ilce.json'daki yazımla birebir aynıdır.

Kurallar:
  · "Merkez" ilçeleri → il merkezinin koordinatı (il merkezi = merkez ilçenin merkezi).
  · Wikidata'da bulunamayan ilçe → il merkezi (çıktıda "eksik" listesinde ve konsolda raporlanır).
  · Doğrulama: her nokta Türkiye sınır kutusunda (enlem 35.8–42.2, boylam 25.6–44.9) olmalı. İl merkezine
    HARD_KM'den uzak aday hatalı sayılıp elenir (ör. başka ildeki aynı adlı ilçenin koordinatı); MAX_KM'yi
    aşanlar "uzak" diye raporlanır ve elle doğrulanır (Anamur, Gazipaşa, Tufanbeyli… gerçekten uzaktır).

Kullanım:
  /usr/bin/python3 scripts/extract/build_ilce_koordinat.py             # Wikidata'dan çeker
  /usr/bin/python3 scripts/extract/build_ilce_koordinat.py --cache DIR  # DIR/il.json, ilce.json, ad.json (SPARQL JSON)
"""
import argparse
import datetime
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import OrderedDict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
IL_ILCE = os.path.join(ROOT, "data", "reference", "il-ilce.json")
OUT = os.path.join(ROOT, "data", "reference", "ilce-koordinat.json")
ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "seres-ilce-koordinat-build/1.0 (generic reference-data script)"

Q_IL = """SELECT ?p ?pLabel ?coord ?capCoord WHERE {
  ?p wdt:P31 wd:Q48336 .
  OPTIONAL { ?p wdt:P625 ?coord . }
  OPTIONAL { ?p wdt:P36 ?cap . ?cap wdt:P625 ?capCoord . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en". }
}"""

Q_ILCE = """SELECT ?d ?dLabel ?prov ?provLabel ?coord ?capCoord WHERE {
  ?d wdt:P31 wd:Q1147395 .
  OPTIONAL { ?d wdt:P131 ?prov . }
  OPTIONAL { ?d wdt:P625 ?coord . }
  OPTIONAL { ?d wdt:P36 ?cap . ?cap wdt:P625 ?capCoord . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en". }
}"""


def q_ad(adlar: list) -> str:
    """Genel ad sorgusu: verilen ilçe adlarıyla aynı Türkçe etiketli, koordinatlı ve bir il içinde (P131, en çok 3 adım) bulunan öğeler."""
    vals = " ".join(json.dumps(a, ensure_ascii=False) + "@tr" for a in adlar)
    return (
        "SELECT ?item ?label ?type ?coord ?prov WHERE { VALUES ?label { " + vals + " } "
        "?item rdfs:label ?label ; wdt:P625 ?coord ; wdt:P131/wdt:P131?/wdt:P131? ?prov .?prov wdt:P31 wd:Q48336 . "
        "OPTIONAL { ?item wdt:P31 ?type . } }"
    )


BBOX = (35.8, 42.2, 25.6, 44.9)
MAX_KM = 150.0  # bunun ötesi "uzak" olarak raporlanır (elle doğrulanır)
HARD_KM = 260.0  # bunun ötesindeki aday hatalı sayılır ve elenir

# 2. aşama için yerleşim türü önceliği (ilçe / şehir / kasaba önce, diğerleri sonra)
_WD = "http://www.wikidata.org/entity/"
TUR_SIRA = {_WD + "Q1147395": 0, _WD + "Q515": 1, _WD + "Q15974307": 1, _WD + "Q3957": 2, _WD + "Q486972": 3}

# Wikidata etiketi il-ilce.json'daki addan farklıysa: Wikidata etiketi → il-ilce.json adı
AD_ESLEME = {
    "Kazan (rayon)": "Kahramankazan",
    "Selçuklular": "Selçuklu",
    "Ondokuzmayıs İlçesi": "19 Mayıs",
    "Karadeniz Ereğli": "Ereğli",
    "Karadeniz Ereğli ilçesi": "Ereğli",
}
# Wikidata'da hiç / yanlış koordinatı olan ilçe için elle düzeltme: (il, ilçe) → (lat, lon, not)
MANUEL: dict = {}


def tr_lower(s: str) -> str:
    return s.replace("I", "ı").replace("İ", "i").lower()


def anahtar(s: str) -> str:
    """Büyük/küçük harf ve aksan duyarsız karşılaştırma anahtarı (tr-TR); ek / açıklama sözcükleri atılır."""
    s = tr_lower(s.strip())
    s = re.sub(r"\s*\(.*?\)\s*", " ", s)
    s = s.split(",")[0]
    s = re.sub(r"'(n?[ıiuü]n)\b", " ", s)
    s = re.sub(r"(?<!\w)(ilçesi|ilçe|ili|district|province|rayon|bölgesi)(?!\w)", " ", s)
    s = s.replace("ı", "i")
    s = "".join(ch for ch in unicodedata.normalize("NFKD", s) if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]", "", s)


def anahtarlar(s: str) -> list:
    """Etiketin olası adları: parantez dışı ve içi ("Ordu (Altınordu) ilçesi" → ordu, altinordu)."""
    out = [anahtar(s)]
    for m in re.findall(r"\((.*?)\)", s):
        k = anahtar(m)
        if k not in out:
            out.append(k)
    return [k for k in out if k]


def sparql(q: str) -> list:
    req = urllib.request.Request(
        ENDPOINT, data=urllib.parse.urlencode({"query": q}).encode(),
        headers={"Accept": "application/sparql-results+json", "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded"},
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)["results"]["bindings"]


def nokta(wkt: str):
    m = re.match(r"Point\(([-\d.eE]+) ([-\d.eE]+)\)", wkt)
    return (round(float(m.group(2)), 5), round(float(m.group(1)), 5)) if m else None


def km(a, b) -> float:
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(h))


def kutuda(p) -> bool:
    return BBOX[0] <= p[0] <= BBOX[1] and BBOX[2] <= p[1] <= BBOX[3]


def _v(r: dict, k: str) -> str:
    return r.get(k, {}).get("value", "")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", help="önceden indirilmiş il.json / ilce.json / ad.json (SPARQL JSON) klasörü")
    ap.add_argument("--save", help="çekilen SPARQL yanıtlarını bu klasöre yaz (yeniden üretim için)")
    args = ap.parse_args()

    def yukle(ad: str, q):
        if args.cache:
            return json.load(open(os.path.join(args.cache, ad + ".json"), encoding="utf-8"))["results"]["bindings"]
        rows = q() if callable(q) else sparql(q)
        if args.save:
            os.makedirs(args.save, exist_ok=True)
            json.dump({"results": {"bindings": rows}}, open(os.path.join(args.save, ad + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
        return rows

    il_rows, ilce_rows = yukle("il", Q_IL), yukle("ilce", Q_ILCE)
    ref = json.load(open(IL_ILCE, encoding="utf-8"))["data"]
    il_by_key = {anahtar(il): il for il in ref}

    # İl merkezleri: P36 (il merkezi şehir) koordinatı tercih; birden çok değer varsa sıralamada ilki (kararlı)
    il_koord: dict = {}
    il_qid: dict = {}
    for r in sorted(il_rows, key=lambda r: (_v(r, "p"), _v(r, "capCoord") == "", _v(r, "capCoord"), _v(r, "coord"))):
        il = il_by_key.get(anahtar(r["pLabel"]["value"]))
        if not il:
            continue
        il_qid.setdefault(r["p"]["value"], il)
        p = nokta(_v(r, "capCoord") or _v(r, "coord"))
        if p and kutuda(p) and il not in il_koord:
            il_koord[il] = p
    eksik_il = [il for il in ref if il not in il_koord]
    if eksik_il:
        print("HATA: il merkezi bulunamadı:", eksik_il, file=sys.stderr)
        return 1

    # 1. aşama — ilçe öğeleri: anahtar → [(il | None, nokta)] (P36 merkezi önce, sonra ilçe P625)
    adaylar: dict = {}
    for r in sorted(ilce_rows, key=lambda r: (_v(r, "d"), _v(r, "capCoord"), _v(r, "coord"))):
        il = il_qid.get(_v(r, "prov")) or il_by_key.get(anahtar(_v(r, "provLabel")))
        ad = r["dLabel"]["value"]
        for k in anahtarlar(AD_ESLEME.get(ad, ad)):
            lst = adaylar.setdefault(k, [])
            for f in ("capCoord", "coord"):
                p = nokta(_v(r, f))
                if p and (il, p) not in lst:
                    lst.append((il, p))

    def sec(il: str, ilce: str, kaynak: dict):
        """Aynı ildeki aday; yoksa ili çözülemeyen aday. Kutu dışı / il merkezine HARD_KM'den uzak olan elenir."""
        merkez = il_koord[il]
        tum = kaynak.get(anahtar(ilce), [])
        for grup in ([p for i, p in tum if i == il], [p for i, p in tum if i is None]):
            ps = [p for p in grup if kutuda(p) and km(p, merkez) <= HARD_KM]
            if ps:
                return ps, []
        return [], [p for i, p in tum if i in (il, None)]

    # Bir ilçe öğesinde birden çok P625 olabiliyor ve bazıları komşu ilçenin koordinatının kopyası (Wikidata hatası).
    # Bu yüzden aynı ildeki başka ilçelerin adaylarında geçmeyen nokta tercih edilir.
    sonuc: dict = {}
    elenen: dict = {}
    for il, ilceler in ref.items():
        liste = {}
        for ilce in ilceler:
            if ilce == "Merkez" or (il, ilce) in MANUEL:
                continue
            ps, red = sec(il, ilce, adaylar)
            if ps:
                liste[ilce] = ps
            elif red:
                elenen[(il, ilce)] = red
        say: dict = {}
        for ps in liste.values():
            for p in ps:
                say[p] = say.get(p, 0) + 1
        for ilce, ps in liste.items():
            sonuc[(il, ilce)] = (min(ps, key=lambda p: (say[p], ps.index(p))), "ilce")

    # Seçimden sonra hâlâ aynı ilde iki ilçe aynı noktadaysa (ör. Posof = Çıldır) ikisi de 2. aşamaya gönderilir
    cakisan: dict = {}
    for (il, ilce), (p, _) in sonuc.items():
        cakisan.setdefault((il, p), []).append(ilce)
    cakisma = {(il, c) for (il, _), cs in cakisan.items() if len(cs) > 1 for c in cs}

    # 2. aşama — aynı adlı, aynı ilde bulunan yerleşim öğesi (ilçe öğesinde koordinat yok / hatalı / çakışıyor)
    eksikler = [(il, c) for il, v in ref.items() for c in v
                if c != "Merkez" and (il, c) not in MANUEL and ((il, c) not in sonuc or (il, c) in cakisma)]
    if eksikler:
        adlar_list = sorted({c for _, c in eksikler})
        print(f"2. aşama: {len(adlar_list)} ilçe adı için yerleşim sorgusu", file=sys.stderr)
        def tek_tek():
            rows = []
            for ad in adlar_list:  # ad başına bir sorgu: birleşik sorgu WDQS'te zaman aşımına düşüyor
                try:
                    rows += sparql(q_ad([ad]))
                except Exception as e:  # noqa: BLE001
                    print(f"  uyarı: '{ad}' sorgusu başarısız ({e})", file=sys.stderr)
                time.sleep(1)
            return rows
        ad_rows = yukle("ad", tek_tek)
        adlar: dict = {}
        for r in sorted(ad_rows, key=lambda r: (TUR_SIRA.get(_v(r, "type"), 9), _v(r, "item"), _v(r, "coord"))):
            il = il_qid.get(_v(r, "prov"))
            p = nokta(_v(r, "coord"))
            if il and p:
                lst = adlar.setdefault(anahtar(r["label"]["value"]), [])
                if (il, p) not in lst:
                    lst.append((il, p))
        for il, ilce in eksikler:
            diger = {p for (i, c), (p, _) in sonuc.items() if i == il and c != ilce}
            ps = [p for p in sec(il, ilce, adlar)[0] if p not in diger]
            if ps:
                sonuc[(il, ilce)] = (ps[0], "yerlesim")

    iller: "OrderedDict[str, dict]" = OrderedDict()
    eksik, uzak, manuel, yerlesim = [], [], [], []
    for il, ilceler in ref.items():
        merkez = il_koord[il]
        out = OrderedDict()
        for ilce in ilceler:
            if (il, ilce) in MANUEL:
                p = MANUEL[(il, ilce)][:2]
                manuel.append(f"{il}/{ilce}")
            elif ilce == "Merkez":
                p = merkez
            elif (il, ilce) in sonuc:
                p, tur = sonuc[(il, ilce)]
                if tur == "yerlesim":
                    yerlesim.append(f"{il}/{ilce}")
            else:
                p = merkez
                eksik.append(f"{il}/{ilce}")
            d = km(p, merkez)
            if d > MAX_KM:
                uzak.append(f"{il}/{ilce} {d:.0f} km")
            out[ilce] = {"lat": p[0], "lon": p[1]}
        iller[il] = {"lat": merkez[0], "lon": merkez[1], "ilceler": out}

    toplam = sum(len(v) for v in ref.values())
    doc = OrderedDict()
    doc["kaynak"] = (
        "Wikidata (https://www.wikidata.org) — il: Q48336 öğelerinin merkezi (P36) koordinatı (P625); "
        "ilçe: Q1147395 öğelerinin merkezi (P36) koordinatı, yoksa ilçe öğesinin P625'i; bulunamazsa aynı ildeki aynı adlı "
        "yerleşim öğesi. 'Merkez' ilçeleri = il merkezi."
    )
    doc["lisans"] = "CC0 1.0 (Wikidata yapılandırılmış verisi kamu malıdır)"
    doc["tarih"] = datetime.date.today().isoformat()
    doc["betik"] = "scripts/extract/build_ilce_koordinat.py"
    doc["not"] = "Koordinatlar yaklaşıktır (il / ilçe merkezi); kaza noktası haritadan seçilmelidir."
    doc["kapsam"] = {"ilce": toplam, "ilceOgesi": toplam - len(eksik) - len(yerlesim) - len(manuel),
                     "yerlesimOgesi": len(yerlesim), "elle": len(manuel), "ilMerkeziYedek": len(eksik)}
    doc["eksik"] = eksik
    doc["iller"] = iller
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    print(f"İl: {len(iller)}  İlçe: {toplam}  " + "  ".join(f"{k}: {v}" for k, v in doc["kapsam"].items()))
    if yerlesim:
        print("Yerleşim öğesinden:", ", ".join(yerlesim))
    if eksik:
        print("İl merkezine düşenler:", ", ".join(eksik))
    if elenen:
        print("Elenen hatalı adaylar (kutu dışı / >%d km):" % HARD_KM, *(f"{k[0]}/{k[1]} {v}" for k, v in elenen.items()), sep="\n  ")
    if uzak:
        print(f"Uzak (>{MAX_KM:.0f} km, elle doğrulayın):", ", ".join(uzak))
    print("→", os.path.relpath(OUT, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
