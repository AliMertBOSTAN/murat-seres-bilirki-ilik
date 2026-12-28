"""'İllere göre kaza tehlikesi.xlsx' › giriş + km → data/reference/il-tehlike-2025.json (il çarpanının girdileri).

Çalıştırma: python3 scripts/extract/build_il_tehlike.py   (Excel depoda tutulmaz, proje kökünde durmalıdır)
İl toplamları Excel'in toplam satırıyla, hesap da Excel'in kendi sonuçlarıyla (km!AH, km!AN) karşılaştırılır; uymazsa dosya yazılmaz.
"""
import json, unicodedata
from pathlib import Path
import openpyxl

KOK = Path(__file__).resolve().parents[2]
kaynak = next(p for p in KOK.glob('*.xlsx') if unicodedata.normalize('NFC', p.name) == 'İllere göre kaza tehlikesi.xlsx')
wb = openpyxl.load_workbook(kaynak, data_only=True)
g, km = wb['giriş'], wb['km']
ALAN = {'kaza': 'B', 'arac': 'C', 'olumluYaralanmali': 'D', 'olu': 'E', 'yarali': 'H', 'nufus': 'L'}
adlar = {a.lower(): a for a in json.loads((KOK / 'data/reference/il-ilce.json').read_text('utf-8'))['data']}
veri, fark = [], []
for r in range(7, 88):
    ad = unicodedata.normalize('NFC', str(g[f'A{r}'].value)).strip()
    assert ad == unicodedata.normalize('NFC', str(g[f'K{r}'].value)).strip(), (r, ad, g[f'K{r}'].value)
    s = {'il': ad, **{k: g[f'{c}{r}'].value for k, c in ALAN.items()}}
    assert all(isinstance(s[k], int) and s[k] >= 0 for k in ALAN), s
    for h, k in (('AH', 'olu'), ('AN', 'yarali')):
        x = km[f'{h}{r + 4}'].value
        assert abs(s['kaza'] * s[k] / s['arac'] - x) < 1e-9 * max(1, x), (ad, h, x)
    veri.append(s)
assert len({s['il'] for s in veri}) == 81
for k, c in ALAN.items():
    if k != 'nufus' and sum(s[k] for s in veri) != g[f'{c}5'].value: fark.append((k, sum(s[k] for s in veri), g[f'{c}5'].value))
assert not fark, fark
bilinmeyen = [s['il'] for s in veri if s['il'].lower() not in adlar]
print('81 il; Excel ortalaması ölüm', km['AH10'].value, 'yaralanma', km['AN10'].value, '| il listesinde ad farkı:', bilinmeyen)
out = {'version': '2025', 'kaynak': 'İllere göre kaza tehlikesi.xlsx › giriş (İllere göre trafik kaza, ölü ve yaralı sayısı, 2025)', 'data': veri}
(KOK / 'data/reference/il-tehlike-2025.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', 'utf-8')
