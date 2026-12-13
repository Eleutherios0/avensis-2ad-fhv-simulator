# Toyota Avensis T25 `2AD-FHV` (2.2 D-CAT) — Dərin Texniki Dosye, Forum Tədqiqatı və Simulyator İnkişaf Planı

**Toplanma tarixi:** Dekabr 2026  
**Mənbələr (Canlı Google Chrome tədqiqatı):**
1. **Rəsmi Toyota Zavod Servis Manualı `RM01N3E`** (`2005–2008 ALA30 2AD-FHV D-CAT`, `jdmfsm.info`)
2. **Rəsmi Toyota Elektrik Sxemləri `EM25H4E`** (`ADT271 2AD-FHV`, `jdmfsm.info`) və **`T250 RM1018E`**
3. **`toyotaownersclub.com` (UK Avensis Club — `forum/51-avensis-club/`)** — real `T180` (`2AD-FHV`) sahibləri və Toyota Master Tech (`Devon Aygo`) diaqnostika keysləri
4. **`toyota-club.net` AD-seriyası mühəndislik arxivi** — 33 zavod diaqramı və 25 rəsmi Toyota AD TSB-si
5. **Əvvəlki çoxdilli forum sintezi:** [`forum-knowledge-base.md`](./forum-knowledge-base.md)

Bütün 40 zavod diaqramının tam kataloqu: [`reference-media/INDEX.md`](./reference-media/INDEX.md)

---

## 1. Rəsmi Toyota `RM01N3E` Zavod Diaqnostika Spesifikasiyaları (Exact `2AD-FHV` 2005–2007)

Bu spesifikasiyalar birbaşa rəsmi Toyota `RM01N3E` servis manualının `2AD-FHV` bölməsindən çıxarılıb (`P2002`, `P1425`, `P1426`, `P1427`, `P1428`).

### 1.1 `P2002` — DPNR / Particulate Trap Efficiency Below Threshold
- **Rəsmi Riyazi Hədd (Step 6 — Rəsmi Təzyiq Testi):**
  - Şərt: Avtomobil dayanıb, mühərrik qızmış halda, yüksüz **`3,000 RPM`**.
  - Normal hədd:
    $$\Delta P_{\text{DPNR}} < \text{MAF (g/s)} \times 0.31\ \text{kPa}$$
  - Məsələn, sağlam `2AD-FHV`-də `3,000 RPM` yüksüz rejimdə `MAF ≈ 55–56 g/s` olduqda kritik hədd **`~17.05–17.36 kPa`**-dır.
  - Diferensial təzyiq **`10 saniyədən çox`** `MAF × 0.31` həddini aşarsa, ECM **`P2002`** yazır.
- **Rəsmi Termal Regenerasiya Şərti (`DPNR No Activate`):**
  - 5-ci injektor (`Exhaust Fuel Addition`) işə düşdükdə DPNR egzoz temperaturu **`~300°C`-dən minimum `≥ 600°C`-yə** qalxmalıdır.
  - Temperatur `600°C`-yə çatmırsa (sənin real Avensis keysin kimi `522°C`-də yarımçıq qalırsa), ECM regenerasiyanı uğursuz sayır və `P2002` qeyd edir.
- **Rəsmi Şlanq Pulsasiya Yoxlaması (Step 3 / Step 4):**
  - Hər iki kauçuk şlanqı diferensial təzyiq sensorundan (`B61`) ayır, mühərriki boş dövriyyədə (idle) işlət və hər iki boruda (`Pipe No.1` giriş və `Pipe No.2` çıxış) egzoz nəbzini/pulsasiyasını əl ilə yoxla.
  - Girişdə (`Pipe No.1`) pulsasiya zəif və ya yoxdursa → boru hislə tutulub (`TSB EG-0170T-0311-EN`).
- **İstinad diaqramları:** [`rm01n3e_p2002_dpnr_wallflow.png`](./reference-media/toyota-rm01n3e/rm01n3e_p2002_dpnr_wallflow.png), [`rm01n3e_p2002_diff_press_graph.png`](./reference-media/toyota-rm01n3e/rm01n3e_p2002_diff_press_graph.png), [`rm01n3e_diff_sensor_pipes_layout.png`](./reference-media/toyota-rm01n3e/rm01n3e_diff_sensor_pipes_layout.png), [`rm01n3e_p2002_inspection.png`](./reference-media/toyota-rm01n3e/rm01n3e_p2002_inspection.png)

### 1.2 `P1425`, `P1426`, `P1427`, `P1428` — Diferensial Təzyiq Sensoru (`B61` ↔ ECM `B32`)
- **Normal çıxış gərginliyi:** **`0.4 V – 4.8 V`**
  - `P1427` (Low Input): gərginlik **`< 0.4 V`** (≥ 3 saniyə) — qısa qapanma (GND) və ya 5V qida kəsilib.
  - `P1428` (High Input): gərginlik **`> 4.8 V`** (≥ 3 saniyə) — siqnal/kütlə açıq dövrə və ya +B qısa qapanma.
- **Ignition ON (`0 RPM`):** Normalda **`~0 kPa`** olmalıdır.
  - Sabit `3 kPa` donub qalıbsa → açıq/qısa elektrik dövrəsi.
  - Sənin maşınında `0 RPM`-də **`-0.83 kPa`** göstərməsi sensorun sıfır nöqtəsinin sürüşdüyünü (zero-offset drift) təsdiqləyir.
- **`P1426` (1-trip logic — mənfi diferensial təzyiq):**
  - `3,000 RPM` yüksüz rejimdə `ΔP` mənfi oxunursa → giriş (`Pipe No.1`) və çıxış (`Pipe No.2`) şlanqları səhv (tərs) taxılıb **və ya** giriş `Pipe No.1` borusu hislə tam tutulub (sənin yükdəki `-2.71 kPa` göstəricinlə üst-üstə düşür!).
- **Konnektorlar:** Sensor **`B61`** ↔ ECM **`B32`**.
- **İstinad diaqramları:** [`rm01n3e_diff_sensor_chambers.png`](./reference-media/toyota-rm01n3e/rm01n3e_diff_sensor_chambers.png), [`rm01n3e_diff_sensor_wiring_b61_b32.png`](./reference-media/toyota-rm01n3e/rm01n3e_diff_sensor_wiring_b61_b32.png), [`rm01n3e_diff_sensor_pinout.png`](./reference-media/toyota-rm01n3e/rm01n3e_diff_sensor_pinout.png)

### 1.3 `2AD-FHV` vs `2AD-FTV` Konstruktiv Fərqlər (`toyota-club.net` Arxivi)
1. **Su+Yağ Soyutmalı VNT Turbo:** `2AD-FHV`-də VNT turbokompressor həm yağ, həm də antifriz (soyutma mayesi) ilə soyudulur (`2AD-FTV` yalnız yağla soyudulur).
2. **Elektron Pressure Discharge Valve (Rampada):** `2AD-FHV` Common Rail rampasında sadə mexaniki klapan əvəzinə **EDU tərəfindən idarə olunan elektron təzyiq boşaltma klapanı** + **ikikanallı FRP sensoru** var (`35–200 MPa` sürətli təzyiq düşürmə/tənzimləmə, HP3 SCV ilə sinxron işləyir).
3. **A/F Ratio Sensoru (Lambda / AFS) yeri:** D-CAT sistemində A/F sensoru DPNR katalizatorundan **sonra (downstream)** quraşdırılıb və 5-ci injektorun püskürmə korrektəsini (`Exhaust Fuel Addition FB`) tənzimləyir.
4. **Paylayıcı mexanizm (GRM):** `9.525 mm` addımlı tək zəncir **egzoz paylayıcı valını** fırladır; **sorma paylayıcı valı** egzoz valından dişli çarxla ötürülür. Vakuum nasosu sorma valının önündə, **HP3 yanacaq nasosu** isə egzoz valının arxasında quraşdırılıb.
5. **EGR Soyuducu Bypass Klapanı + VSV:** Aşağı yük və soyuq mühərrikdə egzoz qazı EGR soyuducusundan yan keçir (bypass) ki, katalizatorun qızması ləngiməsin və kondensat/his çöküntüsü azalsın.

---

## 2. `Toyota Owners Club UK` (`Avensis Club T180`) Real Sahib & Master Tech Keysləri

Canlı Chrome ilə `toyotaownersclub.com/forums/forum/51-avensis-club/` bölməsindən çıxarılan praktik təcrübələr:

| Mövzu / İstifadəçi | Real Problem | Kritik Texniki Tapıntı |
|---|---|---|
| **Topic `235025`** (`GabrielP.` — *2AD-FHV long crank*) | Soyuq/isti startda 3–4 saniyə uzun fırlanma (long crank) | Techstream injektor korreksiyaları (`-0.8, +0.6, +0.4, -0.7 mm³/st`), rail təzyiqi (`38 MPa` idle / `153 MPa` WOT) və Techstream Fuel Leak Test **tam normal** görünürdü! Yalnız **4-butulkalı mexaniki əks-axın (leak-off) testi** 3-cü Piezo injektorun daxili qayıdış sızmasını aşkar etdi. |
| **Topic `155228` / `97493` / `143220`** (`Devon Aygo` — Toyota Master Tech) | `P2002` + `C1201` + `2000 RPM` limp mode | `P2002` yanan kimi ABS/VSC blokuna `C1201` düşür və mühərrik `2000 RPM`-lə məhdudlaşır. Qeyri-**ACEA C2** yüksək küllü yağ DPNR-i sürətlə doldurur; zəif yanma (injektor/EGR) hisi qat-qat artırır. |
| **Topic `143220`** (`Phil_1985` — Avensis T25 T180) | Diferensial təzyiq sensorunun fiziki yeri | T25 Avensis-də sensor ön şüşə altındakı **plastik suötürücü qapağın (windscreen cowl)** altında, əyləc mayesi çəninin sağında yerləşir — çatmaq üçün şüşəsilənləri (wipers) və cowl panelini çıxarmaq lazımdır. |
| **Topic `97493`** (`Aurissimo`) | Erkən T25-lərdə `P2002` + yanacaq filtri TSB-si | `Toyota-tech.eu` TSB-lərindən biri erkən istehsal kiçik yanacaq filtrinin yüksək yükdə təzyiq çatışmazlığı və dolayısı ilə `P2002` yaratdığını göstərir (tədbir: daha böyük tutumlu yenilənmiş OEM yanacaq filtri). |
| **Topic `234713`** (`Konrad C` — *Alternator change*) | **Sənin `12.1–12.3V` gizli şarj problemin üçün birbaşa praktik xəbərdarlıq!** | `2AD` dizel mühərrikində alternator **mühərrikin arxa tərəfində** yerləşir. Çıxarmaq üçün **sağ ön təkər və sağ yarıox (driveshaft)** sökülməlidir. Sökülmüşkən mütləq **sərbəst gedişli şkifi (OAD / clutch pulley)** də yoxla/dəyiş (tutulmuş OAD şkifi qayış titrəməsi və vaxtından əvvəl alternator sıradan çıxması yaradır). |
| **Topic `160781`** (`My T180 Is Smoking`) | Yağ intervalı və tüstü diaqnostikası | Low-SAPS **ACEA C2/C3** yağlarının qələvi ədədi aşağıdır (`TBN ≈ 7`), ona görə 20,000 mil deyil, **hər 10,000 km (6–8k mil)** dəyişilməlidir. İdle / 2-ci pillədə ağ-boz tüstü: həddindən artıq yanacaq verən Piezo injektor, 5-ci injektorun kokslaşması/ECU proqramı, və ya silindr başlığı araqatı (ZKD). |

---

## 3. Rəsmi Onlayn Zavod Sənəd Linkləri (`jdmfsm.info`)

- **Toyota `ALA30` (`2AD-FHV` 2005–2008) Tam Zavod Servis Manualı (`RM01N3E`):**  
  `https://jdmfsm.info/Auto/Japan/Toyota/RAV4/XA30%20RAV4%20(2005-2012)/2005-2008%20RAV4%20ACA30%20ACA31%20ACA33%20ACA38%20ALA30%20GSA33%20Service%20Manual%20General%20(RM01N3E)/rm01n3e/site/index.html`
- **Toyota Avensis `T250` Servis Manualı (`RM1018E`):**  
  `https://jdmfsm.info/Auto/Japan/Toyota/Avensis/`
- **Toyota Avensis `ADT271` (`2AD-FHV`) Elektrik Sxemləri (`EM25H4E`):**  
  `https://jdmfsm.info/Auto/Japan/Toyota/Avensis/`

---

## 4. Real Avensis T25 (`My Avensis Dec 2026`) Üçün Təsdiqlənmiş Təmir Sırası

1. **Prioritet 1 — Alternator & Şarj Sistemi (`12.1–12.3V`, `B2799`):**
   - Akü klemmaları + mühərrik kütlə (ground) kabeli + alternator B+ çıxışında gərginlik düşməsini ölç.
   - Alternator sökülərsə (sağ ön təkər + driveshaft çıxarılaraq), gərginlik tənzimləyicisi (regulator/kömürlər), diod körpüsü və **OAD sərbəst şkifi** birlikdə yenilənsin.
2. **Prioritet 2 — `P0400` (EGR Kanalı & Sorma Kollektoru):**
   - `P0400` aktiv olduqca ECU DPNR regenerasiyasını bloklayır!
   - EGR klapanı + EGR soyuducu boruları + **sorma kollektorunun içərisi** (xüsusilə EGR giriş dəlikləri və dizel drossel gövdəsi) tam mexaniki təmizlənməli, sonra `3,000 RPM` yüksüz MAF testi (`~55–56 g/s`) ilə yoxlanmalıdır.
3. **Prioritet 3 — `P2002` (`TSB EG-0170T-0311-EN` & `RM01N3E`):**
   - Ön şüşə altı cowl panelinin altındakı diferensial təzyiq sensorunu (`B61`) və şlanqlarını yoxla: `0 RPM`-də `-0.83 kPa` drift göstərən sensoru OEM Denso ilə əvəz et.
   - `Pipe No.1` borusunu geniş diametrli yenilənmiş boru ilə əvəz et və ya mexaniki məftil + hava ilə tam aç; `RM01N3E` Step 3/4 pulsasiya testi ilə təsdiqlə.
   - Təmizlikdən sonra `RM01N3E` Step 6 (`3,000 RPM` yüksüz: `ΔP < MAF × 0.31`) və məcburi regenerasiya (`≥ 600°C`) icra et, ardınca `DPF Reset` (və ya `EFI-MAIN` 60 san. reset) et.

---

## 5. Simulyatorun Növbəti Mərhələ İnkişaf Planı (Roadmap)

Bu tədqiqatdan əldə olunan rəsmi `RM01N3E` və `toyota-club.net` məlumatları əsasında simulyatora əlavə ediləcək yüksək dəyərli təkmilləşdirmələr:

1. **Fizika & DTC Mühərriki (`src/engine/simulation.ts`):**
   - `RM01N3E` rəsmi `P2002` düsturunu birbaşa tətbiq et: `ΔP > MAF * 0.31` (>10 san. @ 3,000 RPM).
   - Yeni real DTC-lər: **`P1426`** (mənfi ΔP / tərs şlanq / tam tutulmuş `Pipe No.1`, 1-trip), **`P1427`/`P1428`** (`<0.4V` / `>4.8V` sensor dövrəsi), **`C1201`** (`VSC/TRC` + `2000 RPM` limp mode indikatoru), **`P0488`** (drossel ilişməsi), **`P1251`** (VNT turbo həddindən artıq təzyiq).
   - **4-Butulkalı İnjektor Əks-Axın (Leak-Off) Testi** rejimi (`GabrielP.` real keysi: Techstream trim normal olsa belə 3-cü Piezo injektorda daxili sızma + uzun start simulyasiyası).
2. **3D CAD Mühərrik Dəqiqliyi (`src/scene/`):**
   - **A/F Ratio (Lambda) sensorunun** yerini `ad_dcat.png` zavod sxeminə uyğun olaraq DPNR çıxışına (downstream) köçür.
   - **Su-soyutmalı VNT turbo** antifriz borularını və **EGR soyuducu bypass klapanı + VSV** düyününü əlavə et.
   - Common Rail rampasında **elektron Pressure Discharge Valve** və **ikikanallı FRP sensoru** etiketlərini dəqiqləşdir.
   - Alternatoru real `2AD-FHV` mövqeyinə (mühərrikin arxa-sağ hissəsi) uyğunlaşdır və **OAD freewheel şkifi** inspektor məlumatını əlavə et.
3. **Zavod Diaqramları Qalereyası (HUD):**
   - `PartInspectorCard` içində seçilən hissəyə uyğun rəsmi zavod kəsik sxemini (`docs/reference-media/` → `public/reference-media/`) 1 kliklə böyüdüb baxmaq imkanı.
