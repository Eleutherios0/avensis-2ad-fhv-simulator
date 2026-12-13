# Toyota Avensis T25 `2AD-FHV` (2.2 D-CAT 177 PS) — Beynəlxalq Forum Bilik Bazası

**Mənbələr:** `toyotaownersclub.com` (UK), `avensis-forum.de` / `toyota-verso-forum.de` (DE), `drive2.ru` / `toyota-club.net` / `toyota-corolla.ru` / `club-lexus.ru` (RU/CIS), `toyotabg.eu` (BG), `clublexus.fr` (FR), `alflash.com.ua` (UA), `jdmfsm.info`, `4x4earth.com` (Avensis T25, RAV4 XA30 D-CAT, Corolla Verso D-CAT, Lexus IS220d — hamısı eyni `2AD-FHV` mühərrikini işlədir).

---

## 1. Məlum Sistemli Konstruktiv Zəifliklər & Rəsmi Toyota TSB-lər

| TSB / Bülleten | Mövzu | Qısa Mahiyyət və Forum Konsensusu |
|---|---|---|
| **`EG-0170T-0311-EN`** | `P2002` — DPNR / `Pipe No.1` / 5-ci injektor | Pre-June 2007 (`0604–0706`) dar `Pipe No.1` hislə tutulur → mənfi ΔP, yarımçıq regenerasiya. Geniş diametrli boru + sensor yoxlaması + 5-ci injektor `FB < 1.4` yoxlaması + Step 9B M8 bolt testi + ECU kalibrasiya yeniləməsi. |
| **`EG-00127T-TME`** / **`EG-0067T`** | Yağ yemə (Oil Consumption) & Porşen/Halqalar | 2005–2008 2AD mühərriklərində porşen halqalarında kokslaşma → yüksək yağ sərfiyyatı (`>500 ml / 1,000 km` zəmanət həddi; `<300 ml / 1,000 km` Toyota-ya görə normal). Yenilənmiş porşen/halqa dəsti və ya tam short-block dəyişimi. |
| **`EG-0072T`** / **`WB553`** | Silindr başlığı araqatı (ZKD / Head Gasket) | Açıq-göyərtəli (open-deck) alüminium blokda yanma kameraları arasındakı arakəsmələrdə istilik deformasiyası/eroziyası ("sinking liners" / "Lochfraß"). Antifrizin çəndən daşması, şlanqların şişməsi, ağ tüstü. Avropada 7 il / 180,000 km goodwill (Kulanz) proqramı tətbiq olunub. **Forum xəbərdarlığı:** Blok səthini yoxlamadan/yonmadan sadəcə araqat dəyişmək problemi qısa müddətdə geri qaytarır! |

---

## 2. D-CAT / DPNR, `P2002`, `P1426` və 5-ci İnjektor (Forum Təcrübələri)

1. **`P2002` həmişə ölü DPNR demək deyil:**
   - Alman (`avensis-forum.de`) və UK (`toyotaownersclub.com`) forumlarında yekdil konsensus: **əvvəlcə diferensial təzyiq borularını (`Pipe No.1` və `Pipe No.2`) mexaniki məftil + sıxılmış hava ilə təmizlə**, kauçuk şlanqların çat/əriməsini yoxla.
   - **Ucuz eBay/aftermarket diferensial təzyiq sensorları** çox vaxt 0 nöqtəsində sürüşmə (drift) və səhv oxuma verir — yalnız OEM Denso/Toyota və ya yoxlanılmış marka tövsiyə olunur.
   - **Şlanqların tərs taxılması (`P1426`):** `Pipe No.1` (giriş) və `Pipe No.2` (çıxış) tərs taxıldıqda və ya `Pipe No.1` tam tutulduqda mənfi ΔP oxunur və `P1426` / `P2002` düşür.
2. **5-ci İnjektor (`Exhaust Fuel Addition Injector`) & Ağ Tüstü:**
   - Egzoz kollektorunda/portunda yerləşən 5-ci injektorun ucu və kanalının hislə dolması iki fərqli problem yaradır:
     - **Tutulubsa:** `Exhaust Fuel Addition FB` parametri `1.0`-dan **`> 1.40–1.45`**-ə qalxır → regenerasiya baş tutmur → `P2002` / `P1386`.
     - **Sızdırırsa / pis püskürürsə:** Şəhər içi sürüşdə (xüsusilə mühərrik qızanda) egzozdan qatı **ağ-boz, kəskin dizel qoxulu tüstü** çıxır və yağa dizel qarışır (oil dilution).
   - **Təmizlədikdən sonra mütləq reset:** `Exhaust Fuel Addition FB` adaptasiyasını sıfırlamaq üçün Techstream `DPF Reset` və ya akkumulyatorun mənfi qütbünü / `EFI-MAIN` & `EFI-MAIN No.2` qoruyucularını azı **60 saniyə** ayırmaq lazımdır.
3. **Domino Effekti (`P0400` → `P2002` + `VSC/TRC` Mil İşıqları):**
   - Toyota arxitekturasında hər hansı mühərrik/emissiya xətası limp-mode açan kimi paneldə **Check Engine + VSC + TRC** ("Milad ağacı" / "гирлянда") birlikdə yanır.
   - Aktiv **`P0400`** (EGR axını xətası) olduqda ECU normal avtomatik DPNR regenerasiyasını **bloklayır** — yəni EGR təmizlənmədən yalnız DPF təmizləmək `P2002`-nin qısa müddətdə qayıtmasına səbəb olur!
4. **Yağ Durulması (Oil Dilution — Həyati Risk!):**
   - Yarımçıq qalan regenerasiyalar zamanı yanmamış dizel porşen halqalarından karterə sızır. **Yağ çubuğunda (dipstick) səviyyənin QALXMASI** kritik siqnaldır (sürtkü qabiliyyəti düşür və ya "dizel runaway" riski yaradır). Yalnız **ACEA C2 Low-SAPS 5W-30** yağı istifadə olunmalıdır (adi yüksək küllü yağ DPNR-i geri dönməz kül ilə doldurur).

---

## 3. `P0400`, `P0488`, EGR, Sorma Kollektoru və PCV (Oil Catch Can)

- **Əsas səbəb:** EGR-dən gələn quru his + karter ventilyasiyasından (PCV) gələn isti yağ buxarı sorma kollektorunda birləşib **qatı qatran/palçıq qatı** yaradır.
- **Tək EGR klapanını təmizləmək bəs etmir:** `P0400` davam edirsə, **sorma kollektoru mütləq sökülüb mexaniki qaşınmalı/yuyulmalıdır** — EGR-in kollektora giriş dəlikləri çox vaxt iynə deşiyi boyda daralır; həmçinin su-soyutmalı **EGR soyuducusunun (cooler)** boruları da yoxlanılmalıdır.
- **Dizel Drossel (`P0488` / Intake Shutter Valve):** EGR axını az olduqda ECU drosseli bağlayıb vakuum yaradır; drossel gövdəsindəki yağlı his həm klapanı, həm də içindəki plastik/metal dişli çarxları (gears) sıradan çıxara bilər.
- **EGR Blanking & Oil Catch Can (Forum Konsensusu):**
  - `2AD-FHV` ECU-su MAF düşməsinə çox həssasdır — proqram dəyişikliyi olmadan sadə mexaniki bağlama (blanking plate) dərhal `P0400` + limp mode yaradır.
  - **Oil Catch Can (yağ tutucu):** PCV xəttinə qoşulduqda yağ buxarını tutaraq interkuleri və kollektoru yağlanmadan qoruyur — EGR aktiv olsa belə quru hisin qatrana çevrilməsini xeyli azaldır.

---

## 4. Elektrik, Alternator (`12.1V`), `B2799` və Starter

- **Alternator & `B2799` Əlaqəsi:**
  - Normal şarj: **`13.8–14.4 V`** (bəzi hallarda soyuqda `14.6–14.8 V`-dək).
  - Alternator requlyatoru / fırçaları / diod körpüsü sıradan çıxdıqda **`2AD-FHV` OBD-II DTC yazmaya bilər**, lakin gərginlik `12.1–12.3 V`-a düşür.
  - İşəsalma/alışma anında gərginlik düşməsi **ECM ↔ Transponder Key ECU** (`IMI` / `IMO` xətləri) rəqəmsal əl sıxışmasını pozur və **`B2799`** (Immobiliser Malfunction) yazır.
  - **Gizli T25 problemi:** **Karobka-kuzov torpaqlama kabelinin (ground strap)** və müsbət starter/alternator kabellərinin içdən korroziyası eyni anda həm zəif şarj, həm də ağır starter fırlanması yaradır.
- **Alternator Freewheel Pulley (OAD — sərbəst gediş şkivi):**
  - Daxili muftası kilidləndikdə boş dövriyyədə və söndürmə anında ön kəmərdən kəskin cırıltı/taqqıltı gəlir və kəmər gərgisi (tensioner) şiddətlə titrəyir.
- **Starter Motoru (`2.0–2.2 kW`, 11 diş):**
  - Yüksək sıxılmalı 2.2 dizel üçün güclü reduktorlu starter istifadə edir; zəif starter və ya zəif akkumulyator/torpaq isti və soyuq işəsalmanı uzadır.

---

## 5. Denso Yanacaq Sistemi (HP3, SCV, Piezo İnjektorlar) & VNT Turbo & EA60

- **Denso Piezo İnjektorlar (`200 MPa`-ya qədər):**
  - `2AD-FTV`-dəki solenoid injektorlardan fərqli olaraq `2AD-FHV` yalnız **piezo** işlədir — yanacaq keyfiyyətinə çox həssasdır, bərpası çətindir və dəyişdikdə mütləq **30 rəqəmli IMA/QR kompensasiya kodu** Techstream-lə ECU-ya yazılmalıdır.
- **SCV (Suction Control Valve):**
  - Yapışqan SCV soyuq boş dövriyyədə RPM-in oynaması (hunting), qəfil dartma kəsilməsi və `P0087` / `P0093` yaradır. Denso yenilənmiş (revised) SCV buraxıb.
- **Digər xarakterik `2AD-FHV` DTC-ləri:**
  - **`P1251`:** VNT Turbo addım motoru / hisdən kilidlənmiş VNT kürəkləri (variable vanes).
  - **`P0627`:** Yanacaq nasosu idarəetmə dövrəsi (Fuel Pump Relay / EDU / naqil kontaktı).
  - **`P0093`:** Böyük yanacaq sızması (rail təzyiq məhdudlaşdırıcısı, piezo geri-axın leak-off, SCV və ya tutulmuş yanacaq filtri).
- **Su Nasosu (Water Pump):**
  - Yüksək yürüşdə drenaj dəliyindən (weep hole) sızma və podşipnik boşluğu yaradır — `2AD-FHV`-də soyutma itkisi birbaşa başlıq araqatı riski deməkdir, buna görə preventiv izlənilməlidir.
- **EA60 6-Pilləli Mexaniki Karobka & İkikütləli Volan (DMF):**
  - `400 Nm` fırlanma anına görə DMF yüklənir; boş dövriyyədə metal taqqıltı və mufta pedalında titrəmə aşınma əlamətidir.

---

## 6. Mühüm OEM & Denso Hissə Nömrələri (Avensis T25 `2AD-FHV` Referans)
*(Sifarişdən əvvəl həmişə konkret VIN ilə yoxlayın!)*

| Komponent | Toyota OEM Kodları | Denso / Aftermarket Qarşılıqları |
|---|---|---|
| **DPF Diff Pressure `Pipe No.1` (Upstream)** | `25733-26011` | BM Catalysts `PP11025A` |
| **DPF Differential Pressure Sensor** | `89480-20030` / `89480-64010` / `89480-12040..12060` | Denso OEM (ucuz analog tövsiyə edilmir!) |
| **5-ci İnjektor (Exhaust Fuel Addition)** | `23710-26010` / `23710-26011` / `23710-26012` | Denso `297700-0030` |
| **Əsas Piezo İnjektorlar (4×)** | `23670-0R080` / `23670-26011` / `23670-26012` | Denso `295900-0011` |
| **HP3 Nasos SCV Klapanı** | `04226-26010` / `04226-26020` / `04226-26030` | Denso `294200-0610` / `294200-0300` / `294200-0611` |
| **HP3 Yüksək Təzyiq Nasosu** | `22100-0R020` / `22100-0R040` | Denso HP3 |
| **Közərmə Şamları (Glow Plugs)** | `19850-26020..26022` / `19850-0R010..0R020` | Denso `DG-211`, ERA `887041` |
| **Starter Motoru (2.0–2.2 kW)** | `28100-0R010` / `28100-0G040` | Denso `428000-3180` / `428000-4920` (`DSN984`) |
| **EA60 İkikütləli Volan (DMF) & Mufta** | `13450-0R010` / `13450-26010` | LuK RepSet DMF `600 0317 00` |

---

## 7. Vacib Toyota Techstream `Utility` Prosedurları (`Engine and ECT -> Utility`)

1. **`DPF Reset` / `DPNR Learning`:** DPNR, diff təzyiq sensoru və ya EGT sensoru dəyişdikdə / məcburi regenerasiyadan sonra (əvvəlcə yağ səviyyəsini durulmaya qarşı yoxla!).
2. **`Supply Pump Initialization`:** SCV və ya HP3 nasosu dəyişdikdən sonra mütləq aparılır (isti mühərrik, bütün elektrik yükləri sönülü).
3. **`Pilot Quantity Learning`:** İnjektor kodlaması (IMA) və ya kobud boş dövriyyə/dizel vurması zamanı (`ECT ≥ 80°C`, A/C/işıqlar sönülü, sabit akkumulyator gərginliyi!).
4. **`EGR Learning` / `EGR Valve Initialization`:** EGR təmizliyi və ya dəyişimi sonrası 0%–100% bağlanma gərginliyini (`Close Lrn. Val.`) yenidən öyrədir.
5. **Qızıl Qayda:** Gərginlik `12.1V` kimi aşağı olanda və ya aktiv hard DTC-lər qaldıqda Techstream `Pilot Quantity Learning` və `Supply Pump Initialization` prosedurlarını **yarımçıq kəsir** — əvvəl stabil `13.8V+` enerji / şarj cihazı qoşun və DTC-ləri təmizləyin.

---

## 8. Canlı Chrome-dan Əldə Olunan `2AD-FHV` Konstruktiv Detallar & Tam Rəsmi TSB Siyahısı (`toyota-club.net`)

### `2AD-FHV` vs `2AD-FTV` Dəqiq Mexaniki Fərqlər
- **Su-soyutmalı VNT Turbo:** `2AD-FTV`-də turbo yalnız yağla, **`2AD-FHV`-də isə həm yağ, həm də antifriz (su) ilə soyudulur.**
- **Elektron Rail Təzyiq Boşaltma Klapanı (Pressure Discharge Valve):** `2AD-FTV`-də mexaniki (`211 MPa`) məhdudlaşdırıcıdır; **`2AD-FHV`-də EDU tərəfindən elektron idarə olunur** və SCV ilə birlikdə cüt-dövrəli `35–200 MPa` təzyiq tənzimləməsi + fövqəladə boşaltma edir.
- **İki-kanallı (Dual-Channel) Rail Təzyiq Sensoru** (`-FHV`).
- **Eksantrik Ötürməsi:** `9.525 mm` addımlı zəncir yalnız **egzoz eksantrik valını** fırladır; **sorma eksantrik valı** egzoz valından dişli ilə hərəkət alır. Vakuum nasosu sorma valının önündən, HP3 yanacaq nasosu egzoz valının arxasından fırlanır.
- **Porşen və Blok:** İncədivarlı çuqun gilizlər alüminium açıq-göyərtəli bloka əridilib (yonulub təmir olunmur); porşenlərin üst halqa yuvacıqlarında *ni-resist* halqa, daxili yağ soyutma kanalı, ətəyində polimer örtük və altında yağ soyutma forsunkaları var.
- **EGR Cooler Bypass Klapanı + VSV:** Aşağı yükdə egzoz qazını həddən artıq soyutmamaq üçün EGR soyuducusunu yan keçir (DPF/D-CAT versiyalarda).
- **D-CAT 4-Mərhələli Kimya:** `NSR` + `DPNR` + arxa səsboğucuda oksidləşdirici katalizator; **A/F Ratio Sensor (AFS)** DPNR katalizatorundan **sonra** yerləşir. 4 rejim: (1) NOx yığılması, (2) NOx reduksiyası, (3) PM his yandırılması, (4) Kükürd (Desulphurization) təmizlənməsi.
- **Boş Dövriyyədə Səs Azaltma:** Boş dövriyyədə ECU piezo injektorlara verilən gərginliyi azaldaraq işləmə sürətini yumşaldır və dizel vurma səsini aşağı salır; ümumilikdə 4 mərhələyə qədər püskürür (2-mərhələli pilot + əsas + sonrakı).

### Hər `2AD-FHV` Sahibinin Bilməli Olduğu 25 Rəsmi Toyota TSB Bülleteni
- **`EG-0050T-1008`** — `DTC P1386` Exhaust injector malfunction (5-ci injektor)
- **`EG-0170T-0311-EN`** — `DTC P2002` DPNR / Pre-June 2007 dar `Pipe No.1` / 5-ci injektor `FB < 1.4` / Step 9B M8 bolt testi
- **`EG-0018T-0809`** & **`EG-0003L-0110`** — Turbocharger overboost (`DTC P1251`, VNT turbo)
- **`EG-0167T-0311`** — Qırıq dizel drossel dişlisi: anormal səs və `DTC P0488`
- **`EG-0041L-0310`** — MIL + `DTC P0088` və ya `P0093` (SCV klapanı)
- **`EG-0041T-0412`** & **`EG-0019L-0114`** — `05AD` (T25!) mühərriki: EGR nasazlığı səbəbindən güc itkisi (`P0400` ilə və ya DTC-siz; sorma kollektoru, EGR klapanı, EGR soyuducusu, injektor)
- **`EG-0018T-0212`** — `08-AD`: `P0400` EGR axını (silindr başlığı qapağı)
- **`EG-0067T-0510`**, **`EG-0038L-0412`**, **`EG-0061T-0712`**, **`EG-0034L-0511`**, **`EG-0009T-0311`**, **`EG-00127T-TME`** (2019) — Yağ sərfiyyatı (porşen/halqa dəstləri `13101-0R080 → 0R081`, short block `11410-09416 → 09417`)
- **`EG-0072T-0610`** & **`EG-0119T-1211`** — Mühərrik qızması / başlıq araqatı (ZKD) / porşenlərdə karbon səbəbindən antifriz itkisi
- **`EG-0076T-0710`** — Karter qatları arasından yağ sızması (yağ səviyyəsi sensoru)
- **`EG-0078T-0710`** — HP3 yanacaq nasosunun silindr elementlərində çat
- **`EG-0132T-1110`** — Soyuqda çətin işəsalma (SCV, injektor)
- **`EG-0144T-1210`** — **`2AD-FHV`**: Qeyri-sabit boş dövriyyə / çətin işəsalma (közərmə şamları / glow plugs)
- **`EG-0090T-1011`** — EDU sıradan çıxması səbəbindən işə düşməmə (`DTC P062D` / `P1604`)
- **`EG-0108T-1211`**, **`EG-0068T-0514`**, **`EG-0130T-1215`**, **`EG-0024T-0212`** — Piezo injektor vurması, deformasiya (`P0093`), `P0201–P0208`, `P062D`
