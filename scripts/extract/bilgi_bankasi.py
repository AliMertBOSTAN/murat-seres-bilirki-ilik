"""
Bilgi bankası katmanları — Excel'den üretilen kart içeriğinin üstüne yazılan, kaynağı kayıtlı metinler.

Katman dosyaları: data/source/bilgi-bankasi/*.json (ad sırasıyla uygulanır). build_content.py sonunda çalışır; tek başına da
çalışır: `npm run bilgi:uygula`. İdempotenttir (ikinci çalıştırma bir şey değiştirmez).

Kayıt: {"kart", "alan", "anahtar"?, "deger", "kural", "eski"?, "kaynak"}
  alan    siniflar (anahtar = sınıf adı; değer = açıklama) · tedbirler (değer = {kod, metin} listesi) ·
          ekTablolar / ekMetinler (değer = tek tablo / metin) · diğer düz metin alanları (tanim, aranan, sonuc …)
  kural   bos      → yalnız alan boşsa yazılır; doluysa dokunulmaz ve bildirilir
          degistir → yalnız bugünkü metin `eski` ile aynıysa değiştirilir (bankada sonradan yapılan düzeltme ezilmez)
          ekle     → listeye eklenir (aynısı varsa eklenmez)
"""
import glob
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
KATMAN_DIZINI = os.path.join(ROOT, "data/source/bilgi-bankasi")
V1_ALANLARI = ("aciklama", "nedensellik", "sorun")  # eski şablonlu kartlar (sürücü, yolcu, yaya …): fields.<alan>.text
GRUPLAR = ("yol-elemanlari", "arac-st02", "arac", "surucu", "yolcu", "yaya", "dorse", "iz", "olu-yarali", "kaza-nedeni")
METIN_ALANLARI = ("tanim", "aranan", "nedensellikTanimi", "nedensellikBagi", "sonuc", "sorumlular", "tespitYontemi")


def norm(v):
    return " ".join(str(v or "").split())


def esit(a, b):
    return json.dumps(a, ensure_ascii=False, sort_keys=True) == json.dumps(b, ensure_ascii=False, sort_keys=True)


def _oku(yol):
    with open(yol, encoding="utf-8") as fh:
        raw = fh.read()
    return raw, json.loads(raw)


def _yaz(yol, raw, data):
    indent = 1 if raw.startswith('{\n "') else 2
    txt = json.dumps(data, ensure_ascii=False, indent=indent) + ("\n" if raw.endswith("\n") else "")
    if txt == raw:
        return False
    with open(yol, "w", encoding="utf-8") as fh:
        fh.write(txt)
    return True


def kayit_uygula(f, k):
    """Tek kaydı karta uygular. Dönüş: 'yazildi' | 'ayni' | 'dolu' | 'eski-farkli' | 'anahtar-yok'."""
    st, alan, deger, kural = f.get("st02"), k["alan"], k["deger"], k.get("kural", "bos")

    def karar(bugun):
        if norm(bugun) == norm(deger):
            return "ayni"
        if kural == "degistir":
            return "yazildi" if norm(bugun) in ("", norm(k.get("eski"))) else "eski-farkli"
        return "dolu" if norm(bugun) else "yazildi"

    if not st:
        x = (f.get("fields") or {}).get(alan)
        if alan not in V1_ALANLARI or (x and x.get("kind") != "text"):
            return "anahtar-yok"  # seçeneğe göre değişen metin (tablo) şablondan yazılmaz
        r = karar((x or {}).get("text"))
        if r == "yazildi":
            f.setdefault("fields", {})[alan] = {**(x or {"kind": "text"}), "text": deger}
        return r
    if alan == "siniflar":
        hedef = [s for s in st["siniflar"] if norm(s["ad"]) == norm(k["anahtar"]) and (not k.get("grup") or s.get("grup") == k["grup"])]
        if len(hedef) != 1:
            return "anahtar-yok"
        r = karar(hedef[0].get("aciklama"))
        if r == "yazildi":
            hedef[0]["aciklama"] = deger
            for o in f.get("options") or []:  # seçenek listesi sınıfın aynasıdır
                if o.get("kod") == hedef[0]["kod"] and norm(o.get("label")) == norm(hedef[0]["ad"]):
                    o["nedensellik"] = deger
        return r
    if alan == "tedbirler":
        bugun = [t for t in st.get("tedbirler") or [] if norm(t.get("metin"))]
        yeni = [{"kod": t.get("kod", ""), "metin": t["metin"], "row": t.get("row", 0)} for t in deger]
        metinler = {norm(t["metin"]) for t in bugun}
        eksik = [t for t in yeni if norm(t["metin"]) not in metinler]
        if not eksik:
            return "ayni"
        if kural == "bos" and bugun:
            return "dolu"
        if kural == "degistir":
            if bugun and [norm(t["metin"]) for t in bugun] != [norm(x) for x in k.get("eski") or []]:
                return "eski-farkli"
            st["tedbirler"] = yeni
        else:
            st["tedbirler"] = bugun + eksik
        return "yazildi"
    if alan in ("ekTablolar", "ekMetinler"):
        liste = st.get(alan) or []
        if any(esit(x, deger) for x in liste):
            return "ayni"
        if alan == "ekTablolar" and any(norm(x.get("baslik")) == norm(deger["baslik"]) for x in liste):
            return "dolu"
        st[alan] = liste + [deger]
        return "yazildi"
    if alan in METIN_ALANLARI:
        r = karar(st.get(alan))
        if r == "yazildi":
            st[alan] = deger
            if alan == "aranan":
                f["aranan"] = deger
        return r
    raise ValueError(f"bilinmeyen alan: {alan}")


def uygula(note=print, kuru=False):
    """Tüm katmanları uygular. Dönüş: sorunlu kayıtlar [(dosya, kart, alan, anahtar, sonuç)]."""
    dosyalar = {g: os.path.join(ROOT, f"content/core/factors/{g}.json") for g in GRUPLAR}
    ham = {g: _oku(y) for g, y in dosyalar.items()}
    kart = {f["id"]: f for _, d in ham.values() for f in d["factors"]}
    sorun = []
    for yol in sorted(glob.glob(os.path.join(KATMAN_DIZINI, "*.json"))):
        ad, say = os.path.basename(yol), {}
        for k in _oku(yol)[1]["kayitlar"]:
            f = kart.get(k["kart"])
            r = kayit_uygula(f, k) if f else "kart-yok"
            say[r] = say.get(r, 0) + 1
            if r not in ("yazildi", "ayni"):
                sorun.append((ad, k["kart"], k["alan"], k.get("anahtar", ""), r))
        note(f"[bilgi bankası] {ad}: " + ", ".join(f"{a} {n}" for a, n in sorted(say.items())))
    for s in sorun:
        note("  ! " + " · ".join(x for x in s if x))
    if not kuru:
        for g, y in dosyalar.items():
            _yaz(y, *ham[g])
    return sorun


if __name__ == "__main__":
    sys.exit(1 if uygula(kuru="--kuru" in sys.argv) else 0)
