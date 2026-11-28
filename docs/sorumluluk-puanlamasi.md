# Sorumluluk Puanlaması — spec reverse-engineered from the workbook

Source: `Trafik Kazası Bilirkişiliği  001.xlsb` (read-only). Dumps: `scratchpad/xlsb/*.tsv`.
New dumps added for this spec: `SRNK.tsv`, `ISRNK.tsv` (İŞRNK), `Giriş.tsv`, `Tanim.tsv`, `KSRSC.tsv` (KSRSÇ), `cezaMd.tsv`, `Sayfa1/3/5.tsv`, `mesyet.tsv`.
Helper scripts: `scratchpad/dump_more.py`, `scratchpad/getcells.py` (full text of a cell), `scratchpad/shrfmla.py` (decodes shared formulas).

Notation: **[C]** means the workbook computes it with a formula. **[S]** means static text or a typed number. **(çıkarım)** means my inference.

---

## 0. Two reader artefacts (read this first)

1. **`=#PTG1!` is not broken in Excel.** PTG 0x01 is *PtgExp*, a pointer to a **shared formula** (BrtShrFmla). pyxlsb2 skips those records. I decoded them with `shrfmla.py`. Every `#PTG1!` cell in the sheets that matter now has a known formula (see the sections below). The only real broken reference is `SKKİ!AR62 = #REF!`.
2. **`=X:Y` with no function means `SUM(X:Y)`.** Excel stores `SUM(range)` as *tAttrSum*, and pyxlsb2 drops that token. Cached values confirm it: TKSR `AP20 "=AP13:AS19"` = 10 = 1+2+1+2+2+1+1, and KNAT `AE16 "=AE9:AE15"` = 0.75 = 0.375+0.375. Read every `=A1:B2` and `IF(AR13:AR17=0,…)` in the dumps as `SUM(...)`.

---

## 1. Sheets and how they connect

```
Giriş (party names: C112/D112/E112 drivers, G108-G111 yol zilyetliği, H108-H111 arsa zilyetliği, I110/I112 5th)
  │
  ├─ 1.SRC81!AR17 / 2.SRC82!AR16  ── KD "Kusur Değeri" multiplier (typed; list Tanım!G28:G62 = 0.80…2.50)
  │        │
  │        ▼
  ├─ SRNK  (normatif kurallar): AS47 / AS97 = KD·ΣP + ΣP  ("Toplam ceza")    ── AI10 / AI60 = KD
  ├─ İŞRNK (işaret levhaları normatif): AS25 = ΣAS13:AS24 (if Giriş!G8="X") ── used for kurum (X1)
  ├─ Srcgz (bahçe duvarı risk formu): AI119 = AG119·ΣAJ111:AJ118            ── used for arsa (X2)
  ├─ BRYR  (bariyer risk): AQ38                                              ── alternative for kurum (X2)
  │
  ├─ SKKİ (kazadan kaçınma)  driver: AM20/AM43 = Σ scenario puan (based on SRNK total)
  │                          kurum : AR90 / AR122 = base × time factor
  ├─ TKSR (suçun nevi + kaza hareketleri) → AR148..AR151 "Çarpan" = AVG(…)×0.05
  ├─ KŞDZ (kazanın şiddet düzeyi; typed AQ/AS numbers)
  │
  └─ KNAT (TESPİT KANAAT): 3 tables → AA = S·(1+KD·Çarpan) − S·W/100 ; RANK → ASLİ / TALİ ; % = AA/ΣAA
```

These sheets are text only and take no part in the calculation: BLRKŞ (bilirkişi list), İSTEM (sonuç ve istem paragraphs), KZND7 (Temel / Olası / Gerçek neden), illi (illiyet bağı definitions), KSRSÇ and mesyet (TCK and regulation text), cezaMd (TCK table).
1.SRC81 is mostly an *etkenlik* checklist (ETKEN / ETKEN DEĞİL / İNCELENMELİ text formulas). For liability, only `AR17` (KD) matters.

---

## 2. TKSR — "İHMAL-KAST BAĞI / HAREKETİNDE SUÇUN NEVİ" + "SÜRÜCÜ KAZA HAREKETLERİ"

**Purpose.** For each party, a 7-question scale assesses the *suçun nevi* (taksir ↔ bilinçli taksir ↔ olası kast), and a second block scores the party's actions at and after the crash ("kaçınma" column). The two totals are averaged and multiplied by 0.05, which gives a **"Çarpan"** that goes to KNAT as *Sorumsuz KUSUR* (AE). Every page carries the label "Bilgi amaçlı, bilirkişilik yerine geçmez".

### 2.1 Parties (4 blocks)
| Block | rows | Name cells (formula) |
|---|---|---|
| 1. sürücü | 12–20 | J12=`Giriş!$C$110` (TC), O12=`Giriş!$C$112` (ad), W12=`Giriş!$C$87` (plaka) |
| 2. sürücü | 30–38 | J30=`Giriş!$D$110`, O30=`Giriş!$D$112`, W30=`Giriş!$D$87` |
| Yol zilyetliği (sorumlu kurum) | 48–56 | J48=`Giriş!$G$108`, N48=`Giriş!$G$109` (KAYSERİ BÜYÜK ŞEHİR), T48=`Giriş!$G$110` (Kocasinan Belediyesi) |
| Arsa zilyetliği | 66–74 | J66=`Giriş!$H$108`, N66=`Giriş!$H$109` (Müteahit firma), T66=`Giriş!$H$110` (Apartman Sakinleri) |

There is no 3rd driver, yaya or yolcu block in TKSR.

### 2.2 Suçun nevi — 7 questions (same in every block; zilyet blocks say "Zilyet sahibi" instead of "Sürücü")
Answer columns (header row 12/30/48/66): **AA "EVET 5" · AD "Yeterli" (=4) · AG "Normatif 3" · AJ "Yetersiz 2" · AM "HAYIR 1"**.
The user types the number into the column of the chosen answer. **Score cell = AP** [C] `AP13 = SUM(AA13:AO13)` (shared formula over AP13:AP19, AP31:37, AP49:55, AP67:73).

| # | Row (1.src) | Question (exact) |
|---|---|---|
| 1 | 13 | Sürücü asıl amacından hareketle, yan neticeyi göze almışmı?. |
| 2 | 14 | Sürücünün maksadı, yani gerçekleştirmeyi amaçladığı netice bakımından kararlımı? |
| 3 | 15 | Sürücünün asıl amacını gerçekleştirme kararlılığının, başka yan neticeleri ciddi olarak gündeme getirme ihtimalini bilmesine rağmen hareket etme noktası varmı? ( Evet ise olası kastından bahsedilebilebilir.) |
| 4 | 16 | Sürücü asıl amacına güçlü bir tutkuyla bağlılığı varmı? ( Evet ise sürücnün kast sahasında olmadığı söylenebilir.) |
| 5 | 17 | Eğer somut bir tehlike yoksa, yani tehlike soyutsa ya da sürücü kabul edilebilir şekilde somut bir tehlikenin bulunmadığı şeklinde bir yanılsamaya düşmüşmü? (Evet ise sürücü bilinçli taksirle hareket ettiği sonucuna ulaşılabilir.) |
| 6 | 18 | Sürücü, özen yükümlülüğünü yerine getirmemeye karar verdiği sırada, somut bir tehlikenin bulunup bulunmadığı farkındamı? |
| 7 | 19 | Eğer ortada somut bir tehlike varsa, sürücü neticenin gerçekleşmeyeceğine güven duyarak eylemi ne olmuştur. ( Hareketine devam etmişmi? ) |

**Total** [C]: `AP20 = SUM(AP13:AS19)` (2nd driver `AP38`, yol `AP56`, arsa `AP74`). The range is 7–35.
Label [C]: `B20 = CONCATENATE(O12," - ",W12)` (ad - plaka).
Mütalaa text (J20, J38, F56, J74) [S] is typed per case. The template wording is: "Sürücü; Somut olayın gerçekleşme koşullarına ilişkin bir yanılgı halinde olmayıp, sürüşcü normatif olarak hareketini yapmıştır. … Taksir - Biliçli taksir olabilecek değerlendirmeler belirlenmiştir. Yapılan bu değerlendirme ile UZMAN GÖRÜŞ DEĞERLENDİRMESİ OLARAK YAPILAMAZ. Bilgi amaçlı yapılmıştır. BU KISIM DAVADAKİ İFADELER DOĞRULTUSUNDA HAKİM TARAFINDAN DOLDURARAK DEĞER VERECEKTİR."
Intro paragraphs B7/B9/B11/B29 and the side definition AW30 ("Bilinçli taksir ; failin isteyerek yaptığı hareketten istemediği, fakat öngördüğü… dikkat ve özen yükümlülüğüne aykırı davranış") are static. B11 states the scale: "1-5 arasında 5 çok iyi ( Evet ) den başlayarak 1 çok kötü ( Hayır )".

Cached answers: 1.src [1,2,1,2,2,1,1] → 10 · 2.src [1,2,1,2,2,1,1] → 10 · yol [3×7] → 21 · arsa [1×7] → 7.

### 2.3 Sürücü kaza hareketleri ("KAÇINMA" column), rows 76–89 / 93–106 / 110–123 / 126–139
Instruction Q77 reads: "Eylemine uyan bölümü 1 ile 5 arasında doldurunuz. Kesin ve net olan harekete en yüksek değeri 5 veriniz".
- Driver columns: AA "Çok Kararlı (Evet)", AD "Kararlı", AG "Normatif", AJ "Az Kararsız", AM "Çok Kararsız (Hayır)".
- Kurum/arsa columns: "Çok Fazla Bilgi var / çok bilgi var / Bilgisi var / Az Bigilisi var / Çok Az Bilgisi var".
- The user types 1–5 in **any** column (example: AM84 = 3). Row score: `AP = SUM(AA:AO)`.

| Row (1.src) | Item |
|---|---|
| 80 | 1.1- Kaza mahalli gerçek yerinde durarak nedensellik bağını durdurmak |
| 81 | 1.2- … durdurmak tekrar seyir haline geçmek. |
| 84 | 2.1- Kaza sonrası frene basar, ileride durarak nedensellik bağını durdurmak |
| 85 | 2.2- Kaza sonrası frene basar ancak sürücü aracını sürümeye devam eder. |
| 86 | 2.3- Kaza sonrası frene basmadan sürümeye devam eder. |
| 88 | "Sürücü kaza hareketi inceleme delili": a marker 1 under Kamera/Tanık/Beyan/Olay yeri/İnceleme (AA87..AM87). **Not used in any formula.** |

Kurum/arsa variants: 1.1 "Kaza mahalli gerçek araştırma yaparak…", 2.1 "Kaza sonrası ekip gönrerek…", 2.2 "…ekipler kaza mahaline gitmezler", 2.3 "…ekiplerini yönlendirmeyerek inceleme başlatmaz".
**Total** [C]: `AP87 = SUM(AP80:AS81, AP84:AS86)`. The 2nd driver total is `AP104`, kurum `AP121`, arsa `AP137`.
Cached: AP87 = 8 (5+3), AP104 = 8 (5+3), AP121 = 8 (5+3), AP137 = 2.

### 2.4 "SÜRÜCÜ KAZA HAREKETLERİ SONUCU" → Çarpan (rows 147–151)
Columns: AN "Uz.Grş" · AP "Çkn Sn" · AR "Çarpan" · Y = 0.05 ("sürücüler, Yaya, yolcu, sorumlu ve zilliyetliler için Ön görülen çarpan").
| Row | Party | AN (Uz.Grş) | AP (Çkn Sn) | AR [C] | cached |
|---|---|---|---|---|---|
| 148 | `Giriş!C110 / C112` | `=AP20` (10) | `=AP20` (10) **bug: should be AP87** | `=AVERAGE(AN148:AQ148)*Y148` | 0.5 |
| 149 | `Giriş!D110 / D112` | `=AP38` (10) | `=AP38` (10) **bug: should be AP104** | same | 0.5 |
| 150 | `Giriş!G109 / G110` | `=AP74` (7) **bug: should be AP56** | `=AP87` (8) **bug: should be AP121** | same | 0.375 |
| 151 | `Giriş!H109 / H110` | 8 typed | `=AP74` (7) **bug: should be AP137** | same | 0.375 |

So, as intended (çıkarım): **Çarpan = ((SuçunNevi_toplam + KazaHareketi_toplam)/2) × 0.05.**
Class bands are **static labels only, with no formula picking one** (AA148…AJ148): "Taksir 0-8 · Yükseltici Taksir 9-17 · Takdir Bilinçli 18-26 · Bilinçli taksir 27-35". Rows 149–151 repeat them with drifting typos (18-27/27-36, 27-37, 0-9/9-18/18-28/27-38). Treat row 148 as canonical.
B153 [S] explains the columns: "Uz.Grş sekmeleri kusurun taksirli durumu nu artırıcı etkenlikleri … Çkn.Sn ise Kazanın 0-5, Maddi hasarlı 6-10, Yaralama belki Maddi hasarlı, 11-15, Yaralamalı Maddi hasarlı, 16-20 Ölümlü belki Yaralamalı maddi hasarlı, 21-25 Ölümlü kesin olarak çarpan alınmıştır." B155 [S]: "Belirlenen kabahat nevindeki suçlar kazada kusur etkeni olarak durduğundan taraflara çarpan olarak gelecektir."
Rows 159–184 [S]: a TCK reference list (md. 31 yaş, 38, 39, 53/6, 54, 58, 60, 179, 180…), not scored.

---

## 3. SRNK — normatif rule total (already implemented in the app; only the hooks are given here)

- Per rule row r (12–45 for 1.src, 62–95 for 2.src): `AS_r = IF(AK_r ∈ {"Belirsiz","","Evet","Aranmadı"}, "", IF($AP$8>=90, AM·AP, IF($AP$8>50, AN·AQ, IF($AP$8=50, AO·AR))))`. AK is the Evet/Hayır answer, `AP8 = Giriş!E49` (yol hızı). AM/AN/AO = TEHLİKE for >90 / 51–90 / 0–50, and AP/AQ/AR = Olası Risk for the same bands. Note that for speeds <50 no branch matches, which gives FALSE.
- **KD**: `AI10 = '1.SRC81'!AR17` (and `AI60 = '2.SRC82'!AR16`). The value is typed (1.0 here). The valid values are `Tanım!G28:G62` = 0.80, 0.85 … 2.50 in 0.05 steps, shown next to the vehicle-type list in `Tanım!H28:H60` (çıkarım: chosen by vehicle type / profession; SRNK!AV46 [S] says "13 madde kusurun 1,50 ile çarpımlı verilmesi … eğitiminden kaynaklanmaktadır").
- **Total** [C]: `AS47 = IF(S9="","", AI10*SUM(AS12:AS46) + SUM(AS12:AS46))`, i.e. **(1+KD)·ΣP**. Cached: ΣP = 140+56+75+70+56+105+0 = 502, KD = 1, so **1004**. The 2nd driver is `AS97` = **892**. Counters: H47 = COUNTA(answers) = 5, N47 = COUNTIF "Hayır" = 5, S47 = COUNTIF "Evet" = 0.
- İŞRNK (traffic signs, used for the kurum): `AS25 = IF(Giriş!G8="X", SUM(AS13:AS24), "")` = **426**. Rows use `LARGE(AE:AN,1) × (AP|AQ|AR by AS11 speed)`.

---

## 4. SKKİ — "SÜRÜCÜ KAZADAN KAÇINMA HESAPLAMASI ( MÜTEALASI )"

**Purpose.** For each driver, 5 avoidance scenarios are scored. The SRNK normatif total is the "puan" pool, and each scenario takes a share of it depending on how avoidable the crash was. Kurum blocks use a "how long did the institution know" factor instead.

### 4.1 Driver blocks
| Block | rows | Names | Pool (AR12-like) |
|---|---|---|---|
| 1. sürücü | 6–23 | B9=`Giriş!C110`, B10=`Giriş!C112`, J10=`Giriş!C87`, J9=`Tanım!H22` | `AR12 = SRNK!AS47` (1004) |
| 2. sürücü | 29–45 | B32/B33/J33 = Giriş D110/D112/D87 | `AR35 = SRNK!AS97` (892) |
| 3. sürücü | 57–72 | Giriş E110/E112/E87 | `AR62 = #REF!` **(really broken; intended: SRNK 3rd-driver total, çıkarım)** |

Speed helper [C] (text input only, not part of liability): `AF10 = ((R10*3600)/V10)/1000` (km/h), `AI10 = R10/V10` (m/s), with `R10 = ZMN5!AV144` (distance, m) and `V10 = ZMN5!AV150` (time, s). Cached 7.5 m / 0.67 s gives 40.30 km/h.

Scenarios (rows 13–17 / 36–40 / 63–67), H column: 1- SOLA Kaçarak · 2- SAĞA kaçarak · 3- Durup - Fren yolu kontrol ederek · 4- İleri Hızlanarak hareket etmesi · 5- Normatif Hızla Hareket etmesi. The L column is per-scenario mütalaa [S], for example "Sürücü: Diğer sürücülerin çarpışması azami 1 ( bir ) saniye zamanı vardır. Sola hareketini yapsa bile kazadan KAÇINAMAYACAKTIR."
**Input: AS (0–5) per scenario.**

Status label [C] `AM = IF(AS=0,"KAZADAN KAÇINAMAZ", IF(AS=5,"KAZADAN KAÇINMA", IF(AS>0,"KAZADAN KAÇINABİLİRDİ","")))`.

Puan [C], drivers 1 and 2:
`AR = IF(AS=0,0, IF(AS=5,0, IF(AS=1,(Pool/5)*5, IF(AS=2,(Pool/5)*2, IF(AS=3,(Pool/5)*3, IF(AS=4,(Pool/5)*4,""))))))`
→ **AS 0 → 0 · AS 1 → 100% · AS 2 → 40% · AS 3 → 60% · AS 4 → 80% · AS 5 → 0**.
Driver 3 uses a different formula (rows 63–67): `AS=5 → Pool`, `AS=1 → Pool/5`, 2–4 → k/5, 0 → 0. **The two versions are inconsistent.**
Legend (AF/AG, V column) [S]: "KAZADAN KAÇINMA – Puanın Tamamı (1)", "KAZADAN KAÇINABİLİRDİ – Puanın belirlenen oranda alınması (2–4)", "KAZADAN KAÇINAMAZ – Puan Verilemez (0 / 5)". The legend agrees with the driver 1/2 puan formula (1 = full) but **conflicts with the AM text formula**, which calls AS=1 "KAÇINABİLİRDİ" and AS=5 "KAZADAN KAÇINMA".
Driver 2 also has an unused column `AU = 2287` (typed) with `AV = IF(AS=5,0,IF(AS=1,AU,…k/5·AU))`.

**Total** [C]: `AM20 = IF(SUM(AR13:AR17)=0, 0, SUM(AR13:AR17)*AH22)` and `AM43 = SUM(AR36:AR40)*AH45`, where AH22 = AH45 = 1 is the "Bilinçli Taksirde kusur değeri" multiplier (typed).
Cached: 1.src AS = [0,0,1,0,(blank)] gives AR15 = 1004 and **AM20 = 1004**. 2.src AS = [0,0,1,2,(blank)] gives 892 + 356.8 = **AM43 = 1248.8**. 3.src AS = [0,4,5,0,5] gives #REF!.

Text templates (all [S], typed by hand and stale):
- F18: "Yapılan incelemeye göre 5 senaryodan KAZADAN KAÇINAMAZ, durumu mevcuttur. Bu durumda sürücünün kazadan kaçınabilecek hareketi olmadığının tespiti vardır."
- F41: "Yapılan incelemeye göre 5 senaryodan 4 tanesinde KAZADAN KAÇINAMAZ, 1 tanesinde KAZADAN KAÇINABİLİRDİ, durumu mevcuttur. Bu durumda sürücünün kazadan kaçınabilmesi için normatif kurallara göre yavaşlama durma frene göre hareket etmesi gerekmektedir."
- F68: "…5 senaryodan 2 adet KAZADAN KAÇINAMAZ, 2 adet KAZADAN KAÇINMA,1 Adet KAZADAN KAÇINABİLİRİDİ durumu mevcuttur. Bu durumda sürücünün kazadan kaçınabilecek hareketi vardır."
- K19/K42/K69: "Bu kazada sürücünün kazadan kaçınma senaryosundan toplamda {X} değer almştır." K42 shows 2704 while the computed value is 1248.8, so the texts are not linked.
- G11 (mütalaa): "Sürücü ( 7,5 ) metre geriden kazadan kaçınma durumu değerlendirme yapılmıştır. Aracının … azami 40 asgari 41 km hızlı olduğu kanaati oluşmuştur…"
- B23: "Kaçınabilirdi cevabı hakimin takdirinde … 0-20 arası indirme veya yükseltme hakkı hakimin takdirindedir. Bilinçli taksirlerde kanunun vermiş olduğu kusur artırma değeri verilecektir."

### 4.2 Kurum / zilyet blocks ("SORUMLU KURUM KURULUŞ KAZADAN KAÇINMALARI")
| Block | rows | Names | Code |
|---|---|---|---|
| Yol zilyetliği | 84–101 | J86=`Giriş!G109`, J87=`Giriş!G110`, B88=`Giriş!G108` | `O87 = Giriş!G111` ("X1") |
| Arsa zilyetliği | 116–133 | J118=`Giriş!H109`, J119=`Giriş!H110`, B120=`Giriş!H112` | `O119 = Giriş!H111` ("X2") |

- Base [C]: `O88 = IF(O87="X1", İŞRNK!AS25, IF(O87="X2", BRYR!AQ38, ""))` gives 426. `O120 = IF(O119="X1", İŞRNK!AS57, IF(O119="X2", Srcgz!AI119, …))` gives 280.
- Time-knowledge factor (typed): R "1 Ay dır bilgili" 1.1 · W "3 Ay" 1.3 · AB "6 Ay" 1.5 · AG "12 Ay" 1.7 · AL "Bilgili Henüz işleme almamış" 2.0. The selector is AQ87 / AQ119, with values "Belirsiz", "İşleme alınmamış", "12 Ay", "6 Ay", "3 Ay", "1 Ay" (or blank).
- [C] `AR90 = IF(AQ87="Belirsiz", O88, IF(AQ87="İşleme alınmamış", 2.0*O88, …"1 Ay" → 1.1*O88))`. Cached 426 (Belirsiz). `AR122` works the same way (blank → O120) and gives 280.
- The 5 rows (91–95, 123–127) are status options. G column is the AS code hint: "Karayolu sorunundan bilgisi Yok" (5), "…Projeye almış (6 AY içinde)" (2-3), "…çalışmalar başlanmış (1 AY içinde)" (1), "…(Yapım içinde)" (0), "…çalışma yapmıyor" (4). `AR9x = IF(AS="", "", AR90)` (the whole base, whatever the code), and `AM98 = AVERAGE(AR91:AR95)*AH100`, which gives 426 or 280. The AM label mapping in row 93 is swapped compared with rows 91, 92, 94 and 95.
- **KNAT reads `AR90` / `AR122` directly, not AM98 / AM130.**

Srcgz (arsa base): for each risk row `AJ = IF(AD="Evet", $AH$111*AI)` (olasılık 8 × şiddet), then `AI119 = AG119*SUM(AJ111:AJ118)` = 1×(72+72+72+64) = **280**.

---

## 5. KŞDZ — "KAZANIN ŞİDDET DÜZEYİ"
Per party there is one typed number, `AQ` ("Kazanın Şiddet Düzeyi"), and a typed add-on `AS` (shown after "+"). There are no formulas except the names.
| Row | Party (names) | AQ | AS |
|---|---|---|---|
| 9 | 1. sürücü (Giriş C110/C112/C87) | 5 | 11 |
| 12 | 2. sürücü (D…) | 5 | 7 |
| 15 | 3. sürücü (E…) | 13 | – |
| 18 | Yoldan sorumlu kuruluş (G109/G110) | 9 | – |
| 21 | Yolcu (Giriş C126/C127) | – | – |
| 23 | Çevre (H108/H109) | 9 | – |
| 25 | Hava | 0 | – |

Mütalaa paragraphs (H10, H13, L16/L17, G19/G20, G22, G24, G26, G31, B37) are typed. Example H10: "Yapmış olduğum incelemeler sonucunda sürücü istikametinde, Normal şartlar halinde seyire girmiş… Bu kazanın bu şartlar halinde Maddi hasarlı olması gerekirken. Yaralamalı ve maddi hasarlı trafik yaşanmıştır."
(çıkarım) The scale probably follows the TKSR B153 bands 0–25 (0-5 maddi hasarlı … 21-25 ölümlü).

---

## 6. KNAT — "TESPİT KANAAT / TARAFLAR SORUMLULUK BAĞLARI" (the final oran)

### 6.1 Switches (typed) and header
- `AO7 = 1`: table 3 uses the weighted AA. If blank, it uses raw P.
- `AP7 = 1`: include *Sorumsuz KUSUR* (TKSR çarpan). If blank, AE = 0.
- `AQ7 = 1`: include *Sorumlu KUSUR* (KD). If blank, AH = "" and the formula falls back to S.
- `AR7 = Giriş!E53` (ülke geneli şiddet, 1..5) and `AS7 = Giriş!C53` (oluşum şekli şiddet).
- [C] `N18 = IF(AR7=1,"Ölümlü",IF(AR7=2,"Ölümlü Yaralamalı",IF(AR7=3,"Yaralamalı",IF(AR7=4,"Maddi Hasarlı Yaralamalı",IF(AR7=5,"Maddi Hasarlı","")))))`. AJ18 does the same from AS7.
- [C] `X20 = IF(AR7=AS7,"Normatif Kaza", IF(AR7>AS7,"Şiddet Düzeyi Yüksek", IF(AS7>AR7,"Şiddet Düzeyi Düşük","")))`. Cached "Şiddet Düzeyi Yüksek" because AS7 is blank (0).

### 6.2 Table 1 — "TARAFLAR SORUMLULUK BAĞLARI" (rows 8–16)
Columns: B Sorumlular · G Sürücünün Adı Soyadı · M Sorumluluk Maddesi · S Toplam Sorumluluğu · W **Hakim Kanaat +-20** (typed %) · AA Hakim Kanaat sonucu kusur · AE Sorumsuz KUSUR · AH Sorumlu KUSUR · AL KUSUR DURUMU.
| Row | B / G (names) | M | S | AE | AH |
|---|---|---|---|---|---|
| 9 | Giriş C110 / C112 | `IF(B8="","",SRNK!B10)` ("KTY 2918") | `SKKİ!AM20` | `IF($AP$7="",0,TKSR!AR148)` | `IF($AQ$7="","",SRNK!AI10)` |
| 10 | Giriş D110 / D112 | SRNK!$B$60 | `SKKİ!AM43` | TKSR!AR149 | SRNK!AI60 |
| 11 | Giriş G109 / G110 | SRNK!$B$60 | `SKKİ!AR90` | TKSR!AR150 | SRNK!AI101 (blank → 0) |
| 12 | Giriş H109 / H110 | SRNK!$B$60 | `SKKİ!AR122` | TKSR!AR151 | SRNK!AI102 (blank → 0) |
| 13–15 | Giriş G112 / I110 / I112 … | | SKKİ!AR16/AR18/AR19 (**wrong refs**) | TKSR!AR155-157 (text rows) | SRNK!AJ63/AJ64/X65 (**wrong**) |
Every column is wrapped in `IF(B="","",…)`. If the party's TC/ad cell in Giriş is empty, the whole row is blank. **That is why both driver rows are blank in the cached file: Giriş C110 and D110 are empty.**

**Core formula** [C] (shared AA9:AA14, written out in AA12 and AA15):
```
AA = IF(B="", "",
      IF(AH="", S,
        IF(AH>0, AH*AE*S - (W*S)/100 + S,
          IF(S="", S, S - (W*S)/100))))
```
That is, **AA = S · (1 + KD·Çarpan) − S·W/100** when KD > 0, and **S·(1 − W/100)** otherwise.
Note: W *subtracts* (a positive W lowers the score). The label says "+-20" and B16 says "Hakim inceleme içinde ifadeler doğrultusunda kendi inisiyafini 0 ile 20 arasında kullanabilir."

**Classification** [C] (shared AL9:AL15, decoded):
```
AL = IF(AA="", "", IF(AA=0, "KUSURSUZ",
      IF(RANK.EQ(AA,$AA$9:$AD$15,0)=1, "ASLİ KUSUR",
      IF(RANK.EQ(...)=2, "1. TALİ KUSUR",
      IF(RANK.EQ(...)=3, "2. TALİ KUSUR",
      IF(RANK.EQ(...)=4, "3. TALİ KUSUR"))))))
```
The labels come from the descending rank only. No ratio thresholds exist, and ties share a rank.
Sums: `AE16 = SUM(AE9:AE15)` and `AH16 = SUM(AH9:AK15)`.

### 6.3 Table 2 — "TARAFLARIN YÜZDE ÜZERİNDEN SORUMLULUK BAĞLARI" (rows 32–40)
- P = Table-1 S (`=$S$9` …), T = KŞDZ AQ (shown only), AE = `$AE$9`…, AH = `$AH$9`…, M = `$M$9`….
- **Bug**: `AH35 = SKKİ!AR90` instead of `$AH$11`. This gives 426 instead of 0.
- AA (shared AA33:AA38) is the same core formula with P in place of S. `AA39` is a variant without AE: `AH*P − W*P/100 + P`.
- `AP33 = SUM(AA33:AD39)` (Toplam KUSUR).
- **Kusur Yüzdesi** [C]: `AL = IF(B="","", IF(W="", AA/$AP$33, IF(W>0, AA/$AP$33)))`. A **negative W gives FALSE**. `AL40 = SUM(AL33:AL39)`, which is 1.

### 6.4 Table 3 — "TARAFLARIN YÜZDE ÜZERİNDEN ŞİDDET DÜZEYLERİ" (rows 55–63)
- T = `KŞDZ!AQ9/AQ12/AQ18/AQ23`, V = `KŞDZ!AS9/AS12/AS18/AS23`.
- AA (shared AA56:AA61): **core formula × T**. `AA57` alone is overridden to `× IF(V57="",T57,V57)`, and V57 = 7 replaces T.
- `AP56 = IF(AO7="", SUM(P56:S61), IF(AO7=1, SUM(AA56:AD62)))`.
- `AL = IF(B="","", IF(AO7="", P/$AP$56, IF(W="", AA/$AP$56, IF(W>0, AA/$AP$56))))`, with `AL63 = SUM(AL56:AO62)`.
- `V61 = IF(T61>1, $AL$63-AL61, "")` is leftover or experimental.
- (çıkarım) This severity-weighted table is the final "kusur oranı" table, and table 2 is the unweighted one.

### 6.5 Static legal side text (KNAT AU/AZ, KSRSÇ) [S]
- "Eğitimli sürücüler için verilen kusurda artırıcı madde – TCK Nitelikli haller Madde 137 (1) a) Kamu görevlisi… b) Belli bir meslek ve sanatın sağladığı kolaylıktan… İşlenmesi halinde, verilecek ceza yarı oranında artırılır."
- TCK md. 22 (1)–(6), taksir / bilinçli taksir ("…ceza üçte birden yarısına kadar artırılır").
- B17: "Riskler Dosya üzerinden inceleme olarak yapılmıştır…"
- Şiddet lookup: AX/AY 1 Ölümlü … 5 Maddi Hasarlı.

---

## 7. Golden values

### 7.1 As cached (drivers blank because Giriş C110/D110 are empty)
| | S / P | AE | AH | W | AA | AL |
|---|---|---|---|---|---|---|
| T1 row 11 (KAYSERİ BŞ / Kocasinan) | 426 | 0.375 | 0 | – | **426** | **ASLİ KUSUR** |
| T1 row 12 (Müteahit / Apartman) | 280 | 0.375 | 0 | – | **280** | **1. TALİ KUSUR** |
| T2 row 35 | 426 | 0.375 | 426 (bug) | – | 426·0.375·426+426 = **68479.5** | 68479.5/68759.5 = **0.99593** |
| T2 row 36 | 280 | 0.375 | 0 | – | **280** | **0.00407** |
| T2 AP33 | | | | | **68759.5** | AL40 = 1 |
| T3 row 58 (T=9, V=0) | 426 | | 0 | – | 426·9 = **3834** | 3834/6354 = **0.603399** |
| T3 row 59 (T=9) | 280 | | 0 | – | **2520** | **0.396601** |
| T3 AP56 | | | | | **6354** | AL63 = 1 |

Upstream: TKSR AP20 = 10, AP38 = 10, AP56 = 21, AP74 = 7. AP87, AP104 and AP121 are 8, AP137 = 2. AR148 = 0.5, AR149 = 0.5, AR150 = 0.375, AR151 = 0.375. SRNK AS47 = 1004 and AS97 = 892. SKKİ AM20 = 1004, AM43 = 1248.8, AR90 = 426, AR122 = 280. Srcgz AI119 = 280. İŞRNK AS25 = 426.

### 7.2 If the driver names were filled (my recomputation with the workbook formulas, W = 0)
| Party | S | KD (AH) | Çarpan (AE) | AA = S(1+KD·AE) | Rank → AL | T2 % | T3 (×T) |
|---|---|---|---|---|---|---|---|
| 1. sürücü | 1004 | 1 | 0.5 | 1506 | 1. TALİ KUSUR | 36.86% | ×5 = 7530 |
| 2. sürücü | 1248.8 | 1 | 0.5 | 1873.2 | ASLİ KUSUR | 45.85% | ×V57=7 → 13112.4 (×T=5 → 9366) |
| Kurum | 426 | 0 | 0.375 | 426 | 2. TALİ KUSUR | 10.43% | ×9 = 3834 |
| Arsa | 280 | 0 | 0.375 | 280 | 3. TALİ KUSUR | 6.85% | ×9 = 2520 |
T2 assumes AH35 is fixed to $AH$11 (0): Σ = 4085.2. T3 with the V57 override: Σ = 26996.4, giving 27.89% / 48.57% / 14.20% / 9.33%.

---

## 8. Broken, inconsistent or ambiguous items (with likely intent)
1. `SKKİ!AR62 = #REF!` is the 3rd-driver pool. Intended: the SRNK 3rd-driver total (çıkarım).
2. TKSR AN/AP refs in rows 148–151 are crossed or duplicated (see §2.4). Intended: AN = suçun nevi total, AP = kaza hareketleri total.
3. KNAT `AH35 = SKKİ!AR90` should be `$AH$11`.
4. KNAT `AA57` uses V (KŞDZ add-on) while the other rows use T. Undecided: multiply by T, by V, or by T+V (KŞDZ shows "AQ + AS").
5. KNAT rows 13–15 reference unrelated cells (SKKİ AR16/18/19, SRNK AJ63/AJ64/X65, TKSR AR155–157).
6. SKKİ status label vs puan legend: AS=1 is "full puan" in the formula and legend but labelled "KAÇINABİLİRDİ". AS=5 is labelled "KAZADAN KAÇINMA" but scores 0 for drivers 1/2 and full for driver 3. Kurum row 93 has a swapped label mapping.
7. Higher kaçınma puan means more avoidable, which means more kusur. Fully unavoidable (0) and fully avoided (5) both give 0 (drivers 1/2).
8. KNAT W (hakim ±20) lowers the score when positive. In the % formula a negative W gives FALSE.
9. A party with KD = 0 or blank (kurum/arsa) skips the çarpan entirely, so AE has no effect for them.
10. TKSR class bands (Taksir / Yükseltici / Takdir Bilinçli / Bilinçli) are never computed, and the label rows disagree.
11. The magnitude scales are incomparable: driver S comes from SRNK (hundreds to thousands), kurum S from İŞRNK/BRYR/Srcgz. The % split depends on these arbitrary scales.
12. Only "Kusur Yüzdesi" exists. There is no rounding to 5% or 25% steps, no "asli %75 / tali %25" convention, and nothing forces a sum of 100 other than normalisation.

---

## 9. Önerilen uygulama modeli

### 9.1 Data model
```ts
type PartyKind = 'surucu' | 'yaya' | 'yolcu' | 'kurum' | 'zilyet' | 'diger';
interface Party { id; kind: PartyKind; ad: string; plaka?: string; girisRef?: string }

interface SucunNevi { answers: (1|2|3|4|5|null)[7] }            // TKSR Q1..Q7 (EVET5/Yeterli4/Normatif3/Yetersiz2/HAYIR1)
interface KazaHareketi { items: Record<'1.1'|'1.2'|'2.1'|'2.2'|'2.3', 1|2|3|4|5|null>; delil?: 'Kamera'|'Tanık'|'Beyan'|'Olay yeri'|'İnceleme' }

interface KacinmaScenario { yon: 'SOLA'|'SAĞA'|'FREN'|'HIZLANMA'|'NORMATIF'; kod: 0|1|2|3|4|5; metin?: string }
interface KurumKacinma { taban: number /*İŞRNK, BRYR or Srcgz total*/; bilgiSuresi: 'Belirsiz'|'1 Ay'|'3 Ay'|'6 Ay'|'12 Ay'|'İşleme alınmamış' }

interface PartyScoring {
  partyId;
  normatifToplam: number;   // ΣP from the existing normatif module (SRNK-like), before KD
  kd: number;               // Kusur Değeri, 0.80..2.50 step 0.05 (0 = not applicable)
  sucunNevi?: SucunNevi; kazaHareketi?: KazaHareketi;
  kacinma?: KacinmaScenario[]; kurum?: KurumKacinma;
  siddet: number;           // KŞDZ AQ
  siddetEk?: number;        // KŞDZ AS (optional)
  hakimKanaatW: number;     // -20..+20 (%)
  override?: number;        // bilirkişi's final %; overrides the computed value
}
interface SorumlulukSettings { useCarpan: boolean /*AP7*/; useKD: boolean /*AQ7*/; siddetAgirlikli: boolean /*AO7*/; siddetCarpani: 'T'|'T+V'|'V' }
```

### 9.2 Calculation steps (pure function; the app already has the normatif and kaçınma inputs)
1. **Normatif puan** (SRNK): `N = (1 + KD) · normatifToplam`. Use the existing module's total. If the module already applies KD, do not apply it twice.
2. **Kaçınma puanı S**
   - Driver (SKKİ 1/2 semantics): `S = Σ_s f(kod_s) · N`, with `f(0)=0, f(1)=1, f(2)=.4, f(3)=.6, f(4)=.8, f(5)=0`. Use one shared mapping for all drivers. The driver-3 variant is a bug.
   - If the app's own "Kazadan Kaçınma" module returns a categorical result per scenario, map it: KAÇINAMAZ → 0, KAÇINMA → 0 (or 1, see the decision list), KAÇINABİLİRDİ → a 0.4–1.0 fraction chosen by the bilirkişi.
   - Kurum/zilyet: `S = taban × {Belirsiz:1, '1 Ay':1.1, '3 Ay':1.3, '6 Ay':1.5, '12 Ay':1.7, 'İşleme alınmamış':2.0}`.
3. **Suçun nevi**: `SN = Σ answers` (7..35). Class: 0–8 Taksir, 9–17 Yükseltici Taksir, 18–26 Takdir Bilinçli, 27–35 Bilinçli taksir. These bands are labels in the workbook; computing the class is a new feature.
4. **Kaza hareketi**: `KH = Σ items` (sum of 1.1, 1.2, 2.1, 2.2, 2.3).
5. **Çarpan**: `C = ((SN + KH)/2) × 0.05`, applied only if `useCarpan`.
6. **Hakim kanaat skoru**: `AA = KD>0 && useKD ? S·(1 + KD·C) − S·W/100 : S·(1 − W/100)`.
7. **Şiddet ağırlığı** (optional, KNAT table 3): `AA' = AA × siddet` (or the chosen T / T+V / V variant).
8. **Ratios**: `oran_i = AA'_i / Σ AA'`. Show them with 1 decimal, or rounded to 5% (decision).
9. **Classification**: rank by AA' descending. Rank 1 → "ASLİ KUSUR", 2 → "1. TALİ KUSUR", 3 → "2. TALİ KUSUR", 4 → "3. TALİ KUSUR". AA = 0 → "KUSURSUZ".
10. **Override**: the bilirkişi may enter a final % per party. Validate Σ = 100 (or auto-fill the last party with the remainder, as KNAT V61 hints). Keep both the computed and the final value, and recompute the labels from the final %.

### 9.3 Report text (templates; fill from computed values instead of the workbook's hand-typed text)
- Kaçınma: "Yapılan incelemeye göre 5 senaryodan {nKacinamaz} tanesinde KAZADAN KAÇINAMAZ, {nKacinabilirdi} tanesinde KAZADAN KAÇINABİLİRDİ{, nKacinma tanesinde KAZADAN KAÇINMA} durumu mevcuttur. Bu durumda sürücünün kazadan kaçınabilecek hareketi {vardır | olmadığının tespiti vardır}." + "Bu kazada sürücünün kazadan kaçınma senaryosundan toplamda {S} değer almıştır."
- Suçun nevi: "{ad} - {plaka}: suçun nevi değerlendirmesi 7 madde üzerinden {SN} puan ({sınıf})." + the TKSR mütalaa template (J20) and the static disclaimer B21.
- Şiddet: "KAZANIN ÜLKE GENELİ ŞİDDET DÜZEYİ: {N18}; KAZANIN OLUŞUM ŞEKLİ: {AJ18}; {Normatif Kaza | Şiddet Düzeyi Yüksek | Şiddet Düzeyi Düşük}."
- Kanaat table: one row per party: Sorumlular · Ad · Sorumluluk Maddesi ("KTY 2918") · Toplam Sorumluluğu (S) · Hakim Kanaat (W) · Sonuç kusur (AA) · KUSUR DURUMU (ASLİ/TALİ) · Kusur Yüzdesi. Then the fixed sentences "Hakim inceleme içinde ifadeler doğrultusunda kendi inisiyafini 0 ile 20 arasında kullanabilir." and "Bilgi amaçlıdır, bilirkişilik yerine geçmez."
- Optional legal notes: TCK 22/3 (bilinçli taksir: ceza 1/3–1/2 artırılır) and TCK 137 (meslek/eğitim: yarı oranında artırım), shown when the class is Bilinçli or KD > 1.

### 9.4 Decisions for the product owner
(a) T vs V vs T+V for severity weighting, and whether to weight at all.
(b) Kaçınma code semantics: does code 5 ("KAZADAN KAÇINMA") give 0 or full puan, and does 1 mean full?
(c) Should W raise or lower the score (sign convention)?
(d) Do kurum/zilyet get KD and Çarpan (the workbook gives them KD = 0, so no çarpan)?
(e) Rounding of the final % and whether ASLİ/TALİ labels follow the computed or the overridden %.
(f) Should SN/KH be required, or default to the "Normatif 3" answer (SN = 21)?
