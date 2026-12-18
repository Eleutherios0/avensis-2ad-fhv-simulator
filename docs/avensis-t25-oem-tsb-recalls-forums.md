# Toyota Avensis T25 (`ADT251`, 2006–2007) `2.2 D-CAT` (`2AD-FHV`) — OEM Parça Kodları, Denso Stend Normativləri, TSB-lər, Avropa Forumları və Geri Çağırışlar

> **Mənbələr:** `Amayama` / `Partsouq` / `ToyoDIY` OEM kataloqları, Denso `HP3` / `G2P Piezo` / `SCV` servis spesifikasiyaları, Toyota Avropa TSB arxivi, `Avensis-Forum.de` (Almaniya), `Avensis.info` (Polşa), `Drive2.ru` (Rusiya), `MHH Auto / Digital-Kaos / Cartechnology` (Denso `175822` / `NEC 76F0038` ECU), `GOV.UK` & `EU Safety Gate (RAPEX)` rəsmi geri çağırış bazaları.

---

## 1. Rəsmi `ADT251` (`2AD-FHV`) OEM Parça Kodları Kataloqu

| Detal | Toyota OEM Parça Kodu | Kritik Texniki Qeyd |
| :--- | :--- | :--- |
| **`Pipe No.1` (DPNR Ön Təzyiq Borusu — Genişləndirilmiş)** | **`25706-26010`** *(TSB dəsti)* | **Avensis-Forum.de 10 saniyəlik yoxlama:** Köhnə dar (`0604–0706`) borunun qaykası **`14 mm`**, yeni genişləndirilmiş borunun qaykası **`17 mm`** açardır! |
| **`DPF` Diferensial Təzyiq Sensoru** | **`89480-20030`** *(Denso)* | Yalnız orijinal **Denso** alın; ucuz analoqlar `2AD-FHV`-də səhv `ΔP` oxuyur. |
| **İkiklapanlı `EGR` Klapanı (`B54`)** | **`25620-26090` / `26091` / `26092` / `0R012`** | Təmizləmədən sonra **`EFI` qoruyucusunu ≥1 dəq çıxarmaq** (və ya Techstream) köhnə öyrənilmiş EGR dəyərlərini sıfırlayır! |
| **`5-ci` Egzoz İnjiektoru (`D-CAT`)** | **`23710-26010` / `26011` / `26012`** | `7.1–7.9 Ω @20°C`; bərkitmə `29 N·m`; püskürtmə kanalı sağa əyilir. |
| **`4× Denso G2P Piezo` İnjiektor** | **`23670-0R040` / `23670-26011`** *(Denso `295900`)* | Zavod mis şaybası **`3.0 mm`** (`3.5 mm` yalnız yataq frezələnibsə!). |
| **`Denso SE0 100A` Smart Alternator** | **`27060-26030`** | `RLO` ağıllı şarj + `INA` biristiqamətli `OAD` qasnaq muftası (`110.5 N·m`). |
| **Hava Filtri → Turbo Qofra Borusu** | **`17881-26050`** | Komplektdə turbo ağzındakı yumşaq rezin araqat (`проставка`) hazır gəlir. |
| **`PCV` Karter Qazları Şlanqı (`Сапун`)** | **`12261-26040`** | Qısa rezin boru daşa dönüb çatlayır — yalnız yeni alın. |
| **İsti-Məftil `MAF` Sensoru** | **`22204-0R010`** *(Denso)* | `0 RPM` norması `0.0–0.4 g/s`, boşda EGR açıq `2.8–5.2 g/s`. |
| **`HP3` `SCV` Klapanı** | **Denso `294200-0300` / `-0600` seriyası** | Bobin müqaviməti **`1.5–2.7 Ω @20°C`**. |
| **`EA60` 6-Pilləli Sürətlər Qutusu Yağı** | **Toyota Gear Oil LV `SAE 75W` (`API GL-4`)** | Həcm `2.2–2.3 L`; `75W-90` tökməyin (soyuqda 1/2-ci pillə sərtləşir). |

---

## 2. Denso Rəsmi Servis & Stend Normativləri (`G2P Piezo` & `HP3`)

- **Denso `G2P Piezo` İnjiektor (`23670-0R040` / `295900`):**
  - Statik DC müqaviməti (terminallar arası): **`~150–200 kΩ`** (boşalma rezistoru `~0.9–1.1 MΩ`)
  - Piezo tutumu (`Capacitance`): **`2.5 – 3.6 µF`**
  - İzolyasiya (Meqometr testi, `100–250V DC` gövdəyə): **`> 10 MΩ`** (zavod etalonu **`> 300 MΩ`** / `∞`). Aşağı düşərsə `EDU` bütün injektorları kəsir (`P0200 / P1238`).
- **Denso `HP3` `SCV` (`294200`):**
  - Bobin müqaviməti: **`1.5 – 2.7 Ω @20°C`**
  - İşçi PWM cərəyanı: `0–2800 mA` (sağlam boş/yükdə stabil `1300–1650 mA`).

---

## 3. Toyota Avropa `2AD-FHV` Rəsmi `TSB` (Texniki Servis Bülleteni) Siyahısı

| TSB Kodu | Problem / DTC | Zavod Həlli |
| :--- | :--- | :--- |
| **`EG-0170T-0311-EN`** | `P2002` (DPNR səmərəliliyi) | Dar `Pipe No.1` (`14 mm`) → geniş boru (`17 mm`, `25706-26010`), diff sensor yoxlaması, Step 9B M8 bolt testi & ECU yenilənməsi. |
| **`EG-0041T-0412`** | `P0400` / güc itkisi (EGR) | EGR klapanı, qəbul kollektoru və EGR soyuducusunun təmizlənməsi/yenilənməsi. |
| **`EG-0130T-1014 / -1215`** | EGR soyuducu tutulması & Piezo injektor (`P0201–P0208`) | Təkmilləşdirilmiş Piezo reviziyaları və EGR soyuducu yuyulma proseduru. |
| **`EG-00127T-TME`** | Həddindən artıq yağ yemə | Təkmilləşdirilmiş porşen + halqa dəsti (və 2009+ yenilənmiş blok/araqatı). |
| **`EG-0092T / EG-0046T`** | `P0088 / P0093` (`SCV`/rampa) & `P1386` (5-ci injektor) | `SCV` reviziyası, 5-ci injektor və ECU kalibrasiya yenilənməsi. |

---

## 4. Avropa Avensis Klubları (`Avensis-Forum.de`, `Avensis.info`, `Drive2.ru`) & ECU Forumları (`MHH Auto`, `Digital-Kaos`)

- **`Avensis-Forum.de` (Almaniya):**
  - `Pipe No.1` **`14 mm` vs `17 mm`** açar fərqini təsdiqləyir.
  - EGR təmizləndikdən sonra **`EFI` qoruyucusunu ≥1 dəq çıxarmaqla** öyrənilmiş dəyərlərin sıfırlanmasını tövsiyə edir.
  - Zəif alternator / gərginlik dalğalanmasının `T25` `2.2 D-CAT`-da `ABS/VSC` xətalarına və DPNR regenerasiyasının yarımçıq kəsilməsinə səbəb olduğunu təsdiqləyir.
- **`Avensis.info` (Polşa) & `Drive2.ru`:**
  - `P0400` (tutulmuş EGR/kollektor) his istehsalını kəskin artırıb birbaşa `P2002`-ni sürətləndirir; zəif akkumulyator/alternator isə starter anında gərginliyi çökdürüb **`B2799`** immobilayzer sinxronizasiyasını pozur.
- **Denso ECU (`175822` / `NEC 76F0038`) — `MHH Auto / Digital-Kaos / Cartechnology`:**
  - DPNR his modeli (`PM Accumulation`) təhlükəsizlik həddini keçib bloklanarsa, ECU məcburi regenerasiyanı rədd edir — yalnız fiziki təzyiq bərpa edilib Techstream-də *PM-Value Initialization* edildikdən sonra bərpa olunur.

---

## 5. Rəsmi Avropa / UK Geri Çağırışlar (`GOV.UK` & `EU Safety Gate` — 2006–2007 Avensis T25)

1. **Takata Ön Hava Yastığı İnflyatoru (Sürücü & Sərnişin):** Nəmdən zamanla partlama riski — rəsmi Toyota dilerində **ödənişsiz** dəyişdirilir!
2. **`SRS` Hava Yastığı Bloku (`18SMD103`):** Elektromaqnit səs-küydə `ASIC` qısaqapanma riski.
3. **Sükan Aralıq Şaftı Şlisləri (`Steering Intermediate Shaft`):** Tam dönmələrdə şlis yeyilməsi və taqqıltı.
4. **Yanacaq Buxarlanma / Çən Kanalı Mikro-Çatları:** Müəyyən `VIN` seriyalarında (öz 17-rəqəmli `VIN` kodunla `toyota.co.uk` və ya `gov.uk/check-vehicle-recalls` üzərindən pulsuz yoxlanılır).
