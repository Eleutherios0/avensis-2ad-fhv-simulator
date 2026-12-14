# Toyota Avensis T25 (`ADT251`) `2AD-FHV` (2.2 D-CAT 177 PS / 130 kW) — Tam Çoxmənbəli Mühəndislik Ensiklopediyası

Bu sənəd internetdə bir mühəndisin, dizel laboratoriyasının, kalibratorun və ya Toyota ustasının tapa biləcəyi **bütün rəsmi zavod mənbələrini, elektrik sxemlərini (EWD), 9 dildə beynəlxalq forum təcrübələrini, rəsmi Avropa TSB/Kampaniya bülletenlərini və katalizator kimyasını** çarpaz yoxlama (cross-verification) ilə birləşdirən yekun texniki ensiklopediyadır.

---

## 1. İstifadə Olunan Mənbələr və Çarpaz Yoxlama Matrisi

| Kateqoriya | Mənbə / Sənəd Kodu | Əhatə Dairəsi və Təsdiqlənən Faktlar |
|---|---|---|
| **Toyota Rəsmi Avensis T25 NCF** | **`NCF288E`** (`2003-2008-Avensis-NCF.pdf`, səh. `1114–1226`) | Sırf **Avensis T25 `ADT251` (`2AD-FHV` və `2AD-FTV`)** üçün Toyota Motor Europe zavod sənədi: `SE0` Smart Alternator (`RLO` + `IB/THB`), `E-VRV` vakuum VNT turbo, `NSR + DPNR + DOC` ardıcıllığı, `IDLO → IJEN` sakit boş dövriyyə rejimi, yanacaq soyuducusunun olmaması, `EA60` iki çıxış vallı 6-pilləli ötürmələr qutusu |
| **Toyota Zavod Servis Manualı (FSM)** | **`RM01N3E`** (`2005–2008 ALA30 2AD-FHV`, `6,726` sənəd + `SDS` + `SB 14020703`) | `2AD-FHV` tam mexaniki ölçülər, sıxma momentləri (`N·m`), `TI5` ECM `A12`/`B32` pinout, `12` rəsmi osiloskop etalon siqnalı, `TIM_05` Techstream Data List & Active Test, bütün DTC alqoritmləri (`P2002`, `P1386`, `P0400`, `P0488`, `P1550–P1552`, `P1601`, `P1602`, `P1625`, `B2799` və s.) |
| **Toyota Zavod FSM (Avropa C-seqment)** | **`RM04F0E`** (`2006–2008 ADE157 2AD-FHV`, `5,917` sənəd + `SDS`) | Avropa `2AD-FHV` servis göstəricilərinin və D-CAT parametrlərinin çarpaz təsdiqi |
| **Toyota Təlim Manualı (Rusca)** | **`Toyota 1AZ-FE / 2AZ-FE / 2AD`** (səh. `59–145`) | AD-seriyası mühərrik konstruksiyası, balans valları, yağlama, HP3 və D-CAT təlim sxemləri |
| **Rəsmi Rəngli Vektor EWD Sxemləri** | **`RM01N3E/ewd/`**, **`EM015BE`** (`ALE20`), **`EM04FDE`** (`ADE157`), **`EM25H4E`** | Rəngli vektor elektrik sxemləri: `ECS-2ADFHV` (17 səh.), `CS-DIE` Smart Şarj (4 səh.), `EIS` İmmobilayzer `IMO/IMI` (5 səh.) |
| **Peşəkar Osiloskop və Dizel Laboratoriyaları** | **`PicoAuto`** (Toyota DMT mövzusu), **`DTE Poland`** (`dte.com.pl`), **`forum.alflash.com.ua`** (V. Leşenko) | Denso G2P Piezo injektorların **`250 V` meqommetr izolyasiya testi (`> 300 MΩ`)**, EDU cərəyan/gərginlik profilləri, Toyota Motor Europe rəsmi TSB və servis kampaniyaları (`7K1E-0616`, `EG-0170T-0311`, `EG-0041T-0412`, `EG-0014T-0311`, `EG-0130T-1215`) |
| **ECU Kalibrasiya Bazaları** | **`svedit.ru`**, **`dencodiesel.com`**, **`dieseldb.info`** | `148` ədəd rəsmi Avensis `89663-05xxx` Denso proqram kalibrasiya nömrəsi, Denso HP3 / G2P Piezo ehtiyat hissə çarpaz kataloqu |
| **Beynəlxalq Forumlar (9 Dildə)** | `toyotaownersclub.com` (UK), `toyota-club.net`, `4rav.ru`, `club-lexus.ru`, `drive2.ru`, `elektroda.pl`, `toyotaklub.org.pl`, `motor-talk.de`, `caradisiac.com`, `toyotabg.eu` | Real istismar statistikası, `WB553/WA539/ZG602` blok/başlıq kampaniyaları, `Eberspächer Hydronic D5Z-H` (`PWR HEAT`) soyuq iqlim qızdırıcısı, `LuK` ikikütləli nazimçarx (DMF) və `EA60` qutu təcrübələri |
| **Akademik / SAE Katalizator Ədəbiyyatı** | SAE Technical Papers (`DPNR` / `NSR`) | Məsaməli kordierit monolit üzərində `Pt/Rh + BaO/BaCO3` NOx saxlama-reduksiya, aktiv oksigen (`O*`) ilə fasiləsiz his oksidləşməsi və `SOx` (`BaSO4`) kükürd zəhərlənməsi (`650–700°C` desorbsiya) |

---

## 2. KRİTİK KƏŞF: Sənin Avtomobilindəki `12.1–12.3V` (DTC-siz) Şarj Düşməsinin Rəsmi Zavod İzahı

Əvvəlki forum araşdırmalarında bir çox usta `12.1–12.3V` gərginliyi birbaşa "alternator nasazlığı" kimi qiymətləndirsə də, **`NCF288E` (səh. 1158–1159, 1173–1174)** və **`RM01N3E` (`CHG_ONVEH`, `TI5`, `TIM_05`, `P1550–P1552`, `P1602`)** zavod sənədləri tam fərqli mühəndislik həqiqətini ortaya çıxardı:

### 2.1. Avensis T25 `ADT251` (`2AD-FHV`) Adi Alternator Yox, ECU İdarəetməli **`RLO` Smart Charging** İstifadə Edir!
- **Alternator:** **Denso `SE0` seriyalı `12V / 100A`** yastı seqment-keçiricili (*Joined-Segment-Conductor*) stator dolaqlı və **birtərəfli muftalı qasnaqlı (*One-Way Clutch Pulley / OAD*)** generator (`27060-26030`).
- **Hall-IC Akkumulyator Cərəyan və Temperatur Sensoru (`B31`):** Müsbət (`+`) akkumulyator klemması üzərində (`140A ALT` əsas qoruyucusu ilə birlikdə) yerləşir və ECM-ə 4 naqillə qoşulur:
  - `VCIB` (`B32-70`): `4.5–5.0 V` qida
  - `IB` (`B32-116`): Hall-IC şarj/deşarj cərəyan siqnalı (**`-100 A = 0 V`**, **`0 A = 2.5 V`**, **`+100 A = 5.0 V`**; daxili müqavimət `VC5–E2: 3–10 kΩ`, `VC5–IB: < 0.5 kΩ`, `IB–E2: 3–10 kΩ`)
  - `THB` (`B32-115`): Akkumulyator elektrolit temperaturu termistoru (`0°C → ~6 kΩ`, **`20–30°C → 1.5–2.5 kΩ`**, `60°C → ~0.7 kΩ`)
  - `EIB` (`B32-93`): Sensor şassisi
- **ECM İdarəetmə Xətləri:**
  - `RLO` (Regulator Voltage Request): ECM tənzimləyiciyə hədəf gərginliyi (`12.5–14.8 V`, yük altında olmayan rejimdə `12.1–15.4 V`) əmr edir.
  - `ALT` (`B32-54`, *Alternator Output Duty*): Generatorun faktiki təsirlənmə faizini (`0–100%`) ECM-ə geri bildirir (Osiloskop `Waveform 9`: `5 V/DIV, 5 ms/DIV`).

### 2.2. Niyə `12.1–12.3 V` Heç Bir DTC Yazmır?
1. **`RM01N3E` Rəsmi Zavod Norması (`CHG_ONVEH` sətr 413–417):** Yüksüz rejimdə (`2,000 RPM`, cərəyan `≤ 10 A`) standart gərginlik diapazonu rəsmən **`12.1 – 15.4 V`**-dur!
2. **Yanacağa Qənaət Alqoritmi (`NCF288E` səh. 1173):** Sabit sürətdə və ya sürətlənmə zamanı (`IB` sensoru akkumulyatoru dolu gördükdə və faralar/peç sönülü olduqda) ECM yanacağa qənaət və mexaniki yükü azaltmaq üçün `RLO` vasitəsilə şarj gərginliyini bilərəkdən **`12.1–12.8 V`** səviyyəsinə endirir; əyləcləmə/yavaşlama (deceleration) və ya elektrik yükü (`ELS`: uzaq işıqlar + salon ventilyatoru `HI`, cərəyan **`≥ 30 A`**) zamanı isə **`13.8–14.8 V`**-a qaldırır!
3. **DTC Yalnız Bu Hallarda Yazılır:**
   - `P1550 / P1551 / P1552`: `IB` və ya `THB` sensor dövrəsində qırılma/qısaqapanma olduqda (bu halda sistem qəza rejimində sabit ~`13.8–14.0 V` saxlayır).
   - `P1602` (* Deteriorated Battery*): Start (cranking) anında və ya boş dövriyyədə akkumulyator daxili müqaviməti yüksək olub sistem şərtini pozduqda.

### 2.3. Açar Vurmadan 30 Saniyəlik Qəti Techstream Testi (`TIM_05` sətr 1174)
Alternatoru sökməzdən əvvəl **Techstream** qoş və boş dövriyyədə:
1. **`Powertrain → Engine and ECT → Data List`** bölməsində bu 5 parametri ekrana çıxar:
   - `Battery Voltage`
   - `Battery Current` (`-100 A` .. `+100 A`)
   - `Battery Temperature`
   - `Alternator Output Duty` (`10–80%` yüksüz)
   - `Alt Vol - Non Active Test` / `Alt Vol - Active Test`
2. **`Active Test → Control the Voltage of Alternator`** testini işə sal və gərginliyi əllə **`14.8 V`** əmr et (`12.5 V – 14.8 V` aralığında dəyiş):
   - **Nəticə A (`Battery Voltage` dərhal `14.5–14.8 V`-a qalxırsa):** Alternatorun sarğısı, diod körpüsü və kömürləri **SAĞLAMDIR**! `12.1–12.3 V` ya `RLO` Smart Charging-in normal yanacaq-qənaət rejimidir, ya da `+` klemmadakı `B31` cərəyan sensoru / zəif akkumulyator SOC-u yanlış qiymətləndirir (uzaq işıq + peç `HI` qoşanda da gərginlik qalxmalıdır).
   - **Nəticə B (`14.8 V` əmr edilməsinə və `Alternator Output Duty` `>90%` olmasına baxmayaraq gərginlik `12.1–12.3 V`-da ilişib qalırsa):** Fiziki nasazlıq təsdiqləndi — Denso `SE0` kömürləri (**standart `10.5 mm`, minimum limit `4.5 mm`**), kollektor halqaları (`standart 14.2–14.4 mm`, `min 14.0 mm`, rotor müqaviməti `2.3–2.7 kΩ`), OAD birtərəfli qasnaq muftası və ya `B+` güc naqili (`9.8 N·m`) yoxlanmalıdır!

---

## 3. Avensis T25 `ADT251` (`NCF288E`) Arxitektura Həqiqətləri və Forum Miflərinin Düzəlişi

1. **Model Kodları (`NCF288E` səh. 1114, 1124):**
   - `ADT251L-AEFEXW / AEFGXW` (Sedan), `ALFEXW / ALFGXW` (Liftback), `AWFEXW / AWFGXW` (Wagon).
   - Sondakı `X` hərfi = **`2AD-FHV` (`130 kW / 400 N·m`) + `EA60` 6-pilləli mexaniki qutu**; `Y` hərfi = `2AD-FTV` (`110 kW / 310 N·m`) + `EA61` 6-pilləli qutu.
2. **Mif 1 — "Bütün 2AD-FHV turboları elektriklidir": YANLIŞ!**
   - `NCF288E` (səh. 1190) və `RM01N3E` (`TIM_05`: `VNT Type = 2: Vacuum`) təsdiq edir ki, **Avensis T25 `ADT251` (`2005–2008`) `2AD-FHV`** mühərrikindəki `IHI VB13/VB15` su+yağ soyutmalı VNT turbokompressorun pərləri **vakuum aktuatoru və `E-VRV` (`VN` pini `B32-84`, `11.1–12.5 Ω`)** ilə idarə olunur! (DC-motorlu elektrikli VNT sonrakı T27 / `'08-AD` nəslində tətbiq edilib.)
3. **Mif 2 — "2AD-FHV altında qayıdan yanacaq radiatoru (fuel cooler) var": YANLIŞ!**
   - `NCF288E` (səh. 1191–1192): elektromaqnit injektorlu `2AD-FTV`-dən fərqli olaraq, **`2AD-FHV` Piezo sistemində qayıdan yanacaq temperaturu daha aşağı olduğundan avtomobilin altındakı yanacaq soyuducusu (`fuel cooler`) zavoddan ləğv edilib!**
4. **Mif 3 — "DPNR tək bir filtrdir": NATAMAM!**
   - `NCF288E` (səh. 1183, 1190): Mühərrik kollektorundakı gövdənin (*Manifold Converter*) içində ardıcıl **2 katalizator blok-monoliti** yerləşir: **yuxarıda `NSR` (*NOx Storage Reduction*) + aşağıda `DPNR` (*Diesel Particulate-NOx Reduction*)**, avtomobilin döşəməsi altında isə əlavə **Oksidləşmə Katalizatoru (`DOC` / `CCO`)** dayanır (regenerasiya zamanı artıq qalan HC/CO yanacağını yandırmaq üçün)!
5. **Piezo Sakit Boş Dövriyyə Rejimi (`IDLO → IJEN`, `NCF288E` səh. 1196):**
   - Boş dövriyyədə dizel səsini azaltmaq üçün ECM `IDLO` (`B32-62`) pinindən EDU-nun `IJEN` (`B51-2`) pininə `4.0–5.5 V` siqnal göndərərək Piezo kristallara verilən yüksək gərginliyi və açılma sürətini aşağı salır (`P1625` xətası bu xəttə aiddir).

---

## 4. Tam Zavod Mexaniki Spesifikasiyalar, Ölçü Limitləri və Sıxma Momentləri (`RM01N3E` & `NCF288E`)

### 4.1. Əsas Mühərrik və Qazpaylama Göstəriciləri
- **Həcm / Silindr ölçüsü:** `2,231 sm³` (`4` silindr, `86.0 × 96.0 mm`, atəş sırası `1–3–4–2`)
- **Sıxılma dərəcəsi:** **`15.8 : 1`** (`2AD-FTV`: `16.8 : 1` — `FHV` porşen çökəkliyi pilləsiz, geniş profillidir)
- **Güc və Fırlanma anı:** `130 kW (177 PS) @ 3,600 RPM` · **`400 N·m @ 2,000–2,600 RPM`**
- **Dövriyyə limitləri:** Boş dövriyyə **`750–850 RPM`** (A/C sönülü) · Maksimum yüksüz dövriyyə **`5,100–5,250 RPM`**
- **Kompressiya təzyiqi (`≥ 250 RPM`, isti mühərrik, SST `09992-00025` şam yuvasından):**
  - Standart: **`2,700 kPa` (`27.5 bar` / `391 psi`)**
  - Minimum limit: **`2,200 kPa` (`22.5 bar` / `320 psi`)**
  - Silindrlərarası maksimum fərq: **`≤ 500 kPa` (`5.0 bar`)**
- **Klapan fazaları (`NCF288E` səh. 1181):**
  - Sorma (`IN`): **`2° BTDC`** açılır → **`31° ABDC`** bağlanır (`213°` davametmə)
  - Egzoz (`EX`): **`51° BBDC`** açılır → **`2° ATDC`** bağlanır (`233°` davametmə, `4°` overlap; hidravlik kompensatorlu rolikli rokerlər)
- **Zəncir (`9.525 mm` rolikli):** Maksimum uzanma limiti **`144.3 mm`**; başmaq/damper yeyilmə limiti `1.0 mm`.

### 4.2. Silindr Bloku, Başlıq Əyriliyi və 5 Qalınlıqlı MLS Araqatı (`A–E`)
- **Blok konstruksiyası:** Yüksək təzyiqli tökmə alüminium **açıq-göyərtəli (*open-deck*)** blok, tökmə daxili tikanlı çuqun gilzalarla (*spiny liners*, divar `1.5 mm` — **yonulmur / təmir ölçüsü yoxdur!**).
- **Maksimum səth əyriliyi (Warpage):** Silindr bloku **`0.05 mm`** · Silindr başlığı **`0.05 mm`** · Sorma kollektoru `0.10 mm` · Egzoz kollektoru `0.40 mm`.
- **Porşen çıxıntısına (*Piston Protrusion*: standart `0.300–0.560 mm`) görə 5 polad qatlı MLS başlıq araqatı seçimi:**

| Kəsik nişanı (Cutout Mark) | Porşen çıxıntısı (`mm`) | MLS Araqat Qalınlığı (`mm`) |
|---|---|---|
| **Mark `A`** | `0.300 – 0.355` | **`1.00 – 1.10 mm`** |
| **Mark `B`** | `0.355 – 0.405` | **`1.05 – 1.15 mm`** |
| **Mark `C`** | `0.405 – 0.455` | **`1.10 – 1.20 mm`** |
| **Mark `D`** | `0.455 – 0.505` | **`1.15 – 1.25 mm`** |
| **Mark `E`** | `0.505 – 0.560` | **`1.20 – 1.30 mm`** |

- **Silindr başlığı boltları (`std Ø 11.8–12.0 mm`, `min Ø 11.20 mm`):**
  - **YENİ bolt sıxma qaydası (4 mərhələli!):** **`50 N·m` → `+270°` sıx → `-180°` geri aç → `+270°` yenidən sıx**!
  - **İşlənmiş bolt (`≥ 11.20 mm`):** **`50 N·m` → `+270°`**.

### 4.3. Əsas Zavod Sıxma Momentləri Cədvəli (`RM01N3E`)

| Qovşaq / Birləşmə | Sıxma Momenti (`N·m`) | Qeyd |
|---|---|---|
| Silindr başlığı × Silindr bloku (Yeni bolt) | **`50 N·m → +270° → -180° → +270°`** | Min. bolt diametri `11.20 mm` |
| Dirsəkli val əsas yataq qapaqları (Main cap) | **`60 N·m → +90°`** (+ yan boltlar `18 N·m`) | Min. bolt diametri `10.4 mm` |
| Sürgüqolu qapağı (Connecting rod cap) | **`40 N·m → +90°`** | Min. bolt diametri `8.5 mm` |
| Balans valı gövdəsi × Blok | **`50 N·m → +90°`** | Yan boşluq `std 0.09 / max 0.11 mm` |
| Dirsəkli val qasnağı (Crankshaft pulley) | **`250 N·m`** | — |
| İkikütləli nazimçarx (DMF Flywheel) × Dirsəkli val | **`70.5 N·m`** | Maks. vurma `0.10 mm` |
| İlişmə səbəti (Clutch cover) × Nazimçarx | **`19 N·m`** | SAC özütənzimlənən |
| Piezo injektor sıxıcı çəngəl boltu (Nozzle holder clamp) | **`25 N·m`** (və ya `29 N·m` emissiya cədvəli; oturacaq `11 N·m`) | Yeni mis şayba + O-ring mütləqdir! |
| Yüksək təzyiq yanacaq boruları (Rail ↔ İnjektor / HP3) | **`27 N·m`** (SST ilə) | Qayıdış rampası `18 N·m` / `20.5 N·m` |
| 5-ci injektor (`Exhaust Fuel Addition Injector`) × Başlıq | **`29 N·m`** | #4 silindr egzoz çıxışında |
| Egzoz kollektoru × Silindr başlığı | **`47 N·m`** | Turbokompressor × Kollektor: **`60 N·m`** |
| DPNR kollektor dayaqları (No.1 / No.2 Manifold Stay) | **`25 N·m` / `56 N·m`** | Çatlamaması üçün ardıcıllıqla sıxılır |
| EGT temperatur sensorları (`THCI` / `THCO`) × DPNR | **`27 N·m`** (SST ilə) | `Pipe No.1 / No.2` ştuser qaykaları: **`27 N·m`** |
| Planar A/F (Lambda) sensoru × Ön egzoz borusu | **`44 N·m`** (SST ilə) | — |
| EGR klapanı və EGR boruları (`No.1 / No.2`) | **`24 N·m`** (Soyuducu: `21 N·m` / `16 N·m`) | Dizel drosseli: **`21 N·m`** |
| Karter yağ boşaltma tıxacı / Yağ filtri qapağı | **`38 N·m` / `40 N·m`** | Yağ təzyiq datçiki: `15 N·m` (ThreeBond 1344, 1 saat gözlə) |
| Alternator × Blok / `B+` güc klemması / OAD qasnaq | **`25 N·m` / `9.8 N·m` / `110.5 N·m`** | ECM və EDU gövdə boltları: `6.5 N·m` |

---

## 5. Komponentlərin Elektrik Müqavimət, Gərginlik və Stend Test Cədvəli (`20°C`)

| Komponent | Pinlər | Zavod Norması (`RM01N3E` / Dizel Lab) | Kritik Qeyd |
|---|---|---|---|
| **Denso G2P Piezo İnjektorlar (`#1–#4`)** | `1 – 2` | **`0.9 – 1.1 MΩ`** (`1,000 kΩ` daxili boşaltma rezistoru) | **DTE Poland / PicoAuto Lab:** `100–250 V` meqommetr ilə pin ↔ gövdə izolyasiyası **`> 300 MΩ`** olmalıdır! `<10 MΩ` olduqda EDU `P0200/P1238` ilə sönür. **Heç vaxt işlək mühərrikdə fişini çəkmə (açıq qalıb porşeni əridir)!** |
| **5-ci İnjektor (`Exhaust Fuel Addition`)** | `1 – 2` | **`7.1 – 7.9 Ω`** @ `20°C` | Stend axını: `0.29 MPa` (`2.9 bar`) altında **`~25 sm³ / 10 san`**, bağlı halda `1 dəq` sızma `= 0` damcı |
| **HP3 Nasos `SCV` Klapanı (`PCV+ / PCV-`)** | `1 – 2` | **`1.9 – 2.3 Ω`** @ `20°C` | Normal-açıq (NO) tip; fiş çıxanda təzyiq sıçrayır |
| **HP3 Yanacaq Temperatur Sensoru (`THF`)** | `1 – 2` | **`2.32 – 2.59 kΩ`** @ `20°C` · **`0.310 – 0.326 kΩ`** @ `80°C` | — |
| **Common Rail Təzyiq Boşaltma Klapanı (`PRD`)** | `1 – 2` | **`0.85 – 1.05 Ω`** @ `20°C` | EDU tərəfindən sürülür (`P1271/P1272`) |
| **Common Rail İkikanallı Təzyiq Sensoru (`B60`)** | `PR–E2` / `VC–PR` | `≤ 16.4 kΩ` / `≤ 3 kΩ` | Boş dövriyyə: **`PCR1` (Əsas) `1.8–2.1 V`**, **`PCR2` (Ehtiyat) `1.2–1.5 V`** (`37–43 MPa`) |
| **EGR Xətti Solenoid Klapanı (`B54`)** | `1(+B)–5(EGRS)` / `3(VC)–2(E2)` | Sarğı: **`6.5 – 7.5 Ω`** · Sensor: **`3.5 – 6.5 kΩ`** | Bağlı öyrənmə gərginliyi (`EGR Close Learning`): **`3.5 – 4.5 V`** (IG-ON `EGLS`: `0.6–1.4 V`) |
| **EGR Soyuducu Bypass VSV Klapanı (`ECBV`)** | `1 – 2` | **`28.3 – 31.1 Ω`** @ `20°C` | Gövdəyə izolyasiya `≥ 10 MΩ` |
| **VNT Turbo Vakuum Klapanı (`E-VRV`)** | `1 – 2` | **`11.1 – 12.5 Ω`** @ `20°C` | Boş dövriyyə vakuumu `42.2 kPa`, ştok hərəkəti `5.5 mm` (dayanmış) → `2.0 mm` (idle); mil люftü: oxboyu `≤ 0.08 mm`, radial `≤ 0.110 mm` |
| **Dizel Drossel Gövdəsi (`B33`)** | `1(DUTY) – Gövdə` | **`2 – 10 kΩ`** | Tam açıq IG-ON `VLU`: `2.8–3.8 V`; **IG-OFF-dan 5 saniyə sonra** tam bağlı bucağı (`14.25°–21.25°`) öyrənir |
| **EGT Temperatur Sensorları (`THCI` / `THCO`)** | `1 – 2` | **`214.8 kΩ`** @ `20°C` (`~100 Ω` @ `900°C`) | NTC termistor; isti boş dövriyyədə `4.6–4.9 V`; qırılma zamanı Techstream `1,000°C` göstərir |
| **DPNR Diferensial Təzyiq Sensoru (`B61`)** | `PEX (B32-120)` | **`Vp = 0.75 + 0.039 × ΔP`** (`0.75 V @ 0 kPa`, `4.65 V @ 100 kPa`) | `< 0.4 V` → `P1427`, `> 4.8 V` → `P1428` |
| **Planar A/F (Lambda) Sensoru (`B62`)** | `1(HT) – 2(+B)` | Qızdırıcı: **`1.8 – 3.4 Ω`** @ `20°C` (`HT–AF- ≥ 10 kΩ`) | Xarakteristika: `2.2 V @ AFR 11` → `4.2 V @ AFR 19` |
| **Keramik Közərmə Şamları (`4× Glow Plug`)** | Terminal – Şassi | **`0.95 Ω`** @ `20°C` (`0.84 Ω @ -20°C`, `1.06 Ω @ 60°C`) | Kövrək keramik ucluq — yerə salmaq və ya yağlı saxlamaq olmaz! |
| **Dirsəkli (`36-2`) və Paylayıcı (`1-diş`) Val Sensorları** | `1 – 2` | **`835 – 1,400 Ω`** (`-10..50°C`) · `1,060 – 1,645 Ω` (`50..100°C`) | — |
| **Soyuducu Maye (`THW`) və Hava (`THA`) Sensorları** | `1 – 2` | `THW`: **`2.32–2.59 kΩ`** @ `20°C` (`0.310–0.326 kΩ` @ `80°C`) · `THA`: **`2.21–2.65 kΩ`** @ `20°C` | Termostat açılması: **`80–84°C`** (`90°C`-də `≥ 10 mm` qalxma); qapaq `93.3–122.7 kPa` |
| **Yağ Təzyiqi və Həcmi** | Mexaniki manometr | Boş dövriyyə: **`≥ 29 kPa`** (`0.3 bar`) · `4,500 RPM`: **`≥ 245 kPa`** (`2.5 bar`) | Həcm: **`5.9 L`** (filtrlə), `5.5 L` (filtrsiz), quru `6.6 L`. **Yalnız Low-SAPS `ACEA C2 5W-30`!** |

---

## 6. D-CAT (`NSR + DPNR + DOC`) Katalitik Kimyası və 3 Rejimli İdarəetmə

1. **Fasiləsiz Aktiv-Oksigen və Dövri NOx Reduksiyası (`1–2` dəqiqədən bir):**
   - Kordierit *wall-flow* məsaməli divarlar üzərindəki **`Pt / Rh` + Barium karbonat (`BaCO3 / BaO`)** örtüyü kasıb (*lean*) dizel rejimində `NO`-nu `NO2`-yə çevirib **Barium nitrat `Ba(NO3)2`** şəklində udur; bu zaman ayrılan aktiv oksigen (`O*`) və `NO2` his hissəciklərini (`PM`) `350–450°C`-də belə fasiləsiz oksidləşdirir.
   - Udma tutumu dolduqda (**isti boş dövriyyədə belə hər `1–2 dəqiqədən bir`!** `TI5` sətr 242) ECM `FIV` (`B32-105`) vasitəsilə 5-ci injektordan qısa zəngin impuls (*rich spike*, `AFR ~ 13.5:1`) vurur: `Ba(NO3)2` parçalanır, `NOx` → zararsız **`N2`** qazına reduksiya olunur və səthdə yenidən aktiv oksigen yaranır!
2. **Aktiv PM Regenerasiyası (`> 600°C`):**
   - `ΔP` və ya yürüş sayğacı dolduqda ECM *After-injection* + 5-ci injektor vasitəsilə DPNR yatağını **`600–650°C`**-yə çatdırıb yığılmış hisi tam yandırır (`> 700°C`-də termiki qoruma dozalamanı kəsir; `> 800°C` → `P1386` qəza rejimi).
3. **Kükürd (`SOx`) Zəhərlənməsindən Təmizlənmə (*Sulfur Poison Recovery* — `DPNR Rejuvenate (S)`):**
   - Yanacaqdakı kükürd Barium qatında `Ba(NO3)2`-dən daha davamlı **Barium sulfat (`BaSO4`)** əmələ gətirərək NOx tutumunu öldürür. ECM sərf olunan ümumi yanacaq həcmini hesablayır və DPNR-i **`650–700°C`**-yə qaldırıb ardıcıl zəngin/kasıb (*rich/lean*) impulslarla `BaSO4`-ü parçalayır (Techstream Active Test: `Activate the DPNR Rejuvenate (S)`).
4. **ECM EEPROM-da `DPNR Thermal Deterioration Record`:**
   - Katalizatorun ömrü boyu məruz qaldığı istilik yaşlanması ECM yaddaşında saxlanılır. ECM dəyişdirildikdə `Utility → Catalyst Record Transferring` ilə köhnə ECM-dən yenisinə köçürülməli, yeni DPNR qoyulduqda isə `Catalyst Record Clear` edilməlidir (əks halda `P1601` yazılır).

---

## 7. ECM (`A12` və `B32` Konnektorları) Əsas Pinout və 12 Etalon Osiloskop Dalğası (`RM01N3E TI5`)

*(Tam vizual konnektor diaqramı və 12 osiloskop şəkli [`docs/reference-media/toyota-ewd-and-waveforms/`](./reference-media/toyota-ewd-and-waveforms/) qovluğundadır.)*

| Pin Kodu | Siqnal Adı | Təyinatı | Etalon Gərginlik / Osiloskop Rejimi |
|---|---|---|---|
| `A12-1` / `A12-2` / `A12-25` | `+B` / `BATT` / `IGSW` | ECM əsas qida, daimi yaddaş və alışma açarı | `9 – 14 V` (IG-ON; `BATT` həmişə) |
| `A12-15` / `A12-16` | **`IMO` / `IMI`** | **İmmobilayzer (`B2799`)** ↔ ID Code Box `E51-5/6` və ya Transponder ECU `E50-12/13` | İmpuls mübadiləsi; naqil müqaviməti `< 1 Ω`, şassiyə `≥ 10 kΩ` |
| `A12-26` / `A12-12` | `TC` / `W` | DLC3 Pin 13 (`TC`) / Check Engine (`MIL`) | `TC`: `9–14 V` (DLC3 `Pin 4 CG – Pin 13 TC` 30–35 dəq körpüsü `B2799` sinxronizasiyası üçündür!) |
| `A12-38` / `A12-46` | `CANH` / `CANL` | Yüksək sürətli CAN şini | **Waveform 11 & 12:** `1 V/DIV, 10 μs/DIV` (IG-ON) |
| `A12-44` / `A12-45` | `IREL` / `MREL` | EDU relesi / EFI MAIN relesi | `IREL` idle: `0–1.5 V` · `MREL` IG-ON: `9–14 V` |
| `A12-53..58` | `VPA, VPA2, VCPA, VCP2` | İkikanallı qaz pedalı Hall sensoru | Buraxılmış: `VPA 0.5–1.1 V`, `VPA2 0.9–2.3 V` · Basılmış: `VPA 3.0–4.6 V`, `VPA2 3.4–5.0 V` |
| `B32-41` / `B32-42` | `PCV-` / `PCV+` | HP3 nasos `SCV` dozalama klapanı | **Waveform 1:** `10 V/DIV, 5 ms/DIV` (isti idle) |
| `B32-50, 47, 49, 48` | `#1, #2, #3, #4` | ECM → EDU Piezo injektor əmr impulsları | **Waveform 2:** `5 V/DIV, 20 ms/DIV` (`1–3–4–2` sırası) |
| `B32-51` / `B32-62` | `INJF` / **`IDLO`** | EDU püskürmə təsdiqi / **Piezo Sakit Idle Rejimi** | **Waveform 3 (`INJF`):** `2 V/DIV, 20 ms/DIV` · `IDLO` idle: `4.0–5.5 V` |
| `B32-52` | `PRD` | Common Rail təzyiq boşaltma klapanı (EDU üzərindən) | IG-OFF: `4.0–5.5 V` (`P1271/P1272`) |
| `B32-54` | **`ALT`** | Smart Alternator təsirlənmə duty siqnalı | **Waveform 9:** `5 V/DIV, 5 ms/DIV` (idle) |
| `B32-65` / `B32-110` | `VG` / `THA` | MAF hava kütləölçəni və giriş hava temp. | Idle `VG`: `0.5–3.4 V` (`2.8–5.2 g/s` EGR açıq olduqda!) |
| `B32-67` / `B32-114` | `PCR1` / `PCR2` | Common Rail ikikanallı təzyiq sensoru | Idle (`37–43 MPa`): **`PCR1 1.8–2.1 V`**, **`PCR2 1.2–1.5 V`** (`VCS 4.5–5.5 V`) |
| `B32-70, 116, 115, 93` | **`VCIB, IB, THB, EIB`** | **Akkumulyator Cərəyan və Temp. Sensoru (`B31`)** | `VCIB`: `4.5–5.0 V` · `IB` & `THB`: `0.5–4.5 V` |
| `B32-78/77` & `B32-80/79` | `NE+/NE-` & `G+/G-` | Dirsəkli (`36-2`) və Paylayıcı (`1-diş`) val sensorları | **Waveform 4:** `5 V/DIV, 20 ms/DIV` |
| `B32-84` | `VN` | VNT turbo `E-VRV` vakuum modulyatoru | **Waveform 5:** `5 V/DIV, 1 ms/DIV` |
| `B32-85` / `B32-118` | `EGRS` / `EGLS` | EGR xətti solenoid PWM və mövqe sensoru | **Waveform 10:** `5 V/DIV, 5 ms/DIV` · IG-ON `EGLS`: `0.6–1.4 V` |
| `B32-86` / `B32-119` | `LUSL` / `VLU` | Dizel drossel PWM və Hall TPS sensoru | **Waveform 6:** `1 V/DIV, 2 ms/DIV` · Tam açıq `VLU`: `2.8–3.8 V` |
| `B32-105` | **`FIV`** | **5-ci İnjektor (`Exhaust Fuel Addition`)** | İsti boş dövriyyədə hər `1–2 dəq`-dən bir NOx reduksiya impulsları! |
| `B32-117` | `PIM` | `MAP` kollektor mütləq təzyiq sensoru | Atmosfer (`~101 kPa`): `0.8–1.4 V` · `+69 kPa` boost: `1.6–2.2 V` |
| `B32-120` | `PEX` | DPNR Diferensial təzyiq sensoru (`B61`) | `0.75 V @ 0 kPa` (`0.4–4.8 V` işçi pəncərə) |
| `B32-122` / `B32-121` | `THCI` / `THCO` | DPNR Giriş (Upper) və Çıxış (Lower) EGT sensorları | İsti idle: `4.6–4.9 V` (`80–150°C`) |
| `B32-103, 126, 104` | `AF2+, AF2-, HAF2` | Çıxış Planar A/F (Lambda) sensoru və qızdırıcısı | IG-ON: `2.0–2.5 V`, `HAF2`: `9–14 V` |

---

## 8. Techstream `Data List` Etalon Göstəriciləri vs Sənin Avtomobilinin Müqayisəsi (`TIM_05`)

| Techstream PID | Zavod Etalonu (İsti Boş Dövriyyə `750–850 RPM`) | Zavod Etalonu (`2,500–3,000 RPM` Yüksüz) | Sənin Avtomobilin (`Real Case Dec 2026`) | Diaqnostik Nəticə |
|---|---|---|---|---|
| **`MAF`** | **`2.8 – 5.2 g/s`** *(EGR açıq olduğu üçün təmiz hava azalır!)* | `27.5 – 32.5 g/s` (`2,500 RPM`) | **`13.16 g/s`** @ `814 RPM` | **100% Fiziki EGR Tutulması Sübutu!** EGR `89.8%` açıq əmr olunsa da, egzoz qazı keçmədiyi üçün mühərrik yalnız təmiz hava (`13.16 g/s`) udur → `P0400`! |
| **`MAP`** | **`85 – 93 kPa`** | `105–120 kPa` (`2.5k`) · `120–140 kPa` (`3k`) | **`94 – 95 kPa`** | EGR tutulanda ECM qaz çəkmək üçün drosseli sıxır, vakuum yaranır |
| **`EGR Position`** | **`0 – 60 %`** (`Close Learn: 3.5–4.5 V`) | Bağlanır | **`89.8 %`** (`Learn: 3.94 V` OK) | Klapan və sensor sağlamdır, kanal hislə bağlıdır |
| **`Throttle Position`** | **`81 – 95 %`** (`Fully Closed: 14.25–21.25°`) | `~100%` | **`89 %` bağlanma istiqaməti** | EGR kompensasiyası üçün ECM drosseli boğur |
| **`Fuel Press`** | **`37 – 43 MPa`** (`Target: 35–45 MPa`) | `57–63 MPa` (`2.5k`) · `60–66 MPa` (`3k`) | **Normal (`~38–40 MPa`)** | HP3 və SCV sağlamdır |
| **`Injection Volume`** | **`3.9 – 7.0 mm³/st`** (`Pilot 2: 148–194 μs`, `Main: 173–368 μs`) | — | Normal | Yanma balansı yaxşıdır |
| **`Injection Feedback Val #1..#4`** | **`-3.0 .. +3.0 mm³/st`** | — | Normal həddə | **4× Denso Piezo injektor sağlamdır** |
| **`Exhaust Fuel Addition FB`** | **`~1.0`** (`TSB limit < 1.4`, `P1386 ≥ 1.99`) | — | **`1.26`** (`< 1.4`) | **5-ci injektor sağlamdır** |
| **`DPNR Differential Pressure`** | **`-3 .. +3 kPa`** (`0 RPM`-də **`0.0 kPa`**!) | `< MAF × 0.31` (və `< 15–20 kPa` yükdə) | **`-0.83 kPa` @ 0 RPM**, **`-2.71 kPa` yükdə** | **Sıfır nöqtəsi sürüşmüş diff sensor + dar `Pipe No.1` his tutulması → yalançı `P2002`!** |
| **`Alt Vol - Non Active Test` / `Battery Voltage`** | `12.5 – 14.8 V` (`2,000 RPM` yüksüz: **`12.1 – 15.4 V`**) | Yük altında (`≥30 A`): `13.6 – 14.4 V` | **`12.1 – 12.3 V`** | **Dərhal `Active Test → Control the Voltage of Alternator (14.8 V)` ilə yoxla!** |

---

## 9. Transmissiya (`EA60` + `LuK DMF/SAC`) və Soyuq İqlim Qızdırıcıları (`PTC` + `Eberspächer`)

### 9.1. İkikütləli Nazimçarx (DMF), SAC İlişmə və `EA60` 6-Pilləli Mexaniki Qutu (`NCF288E` səh. 1218–1226)
- **`400 N·m` Fırlanma Anı Üçün Gücləndirilmiş İlişmə:**
  - **İkikütləli Nazimçarx (DMF):** OEM `13450-0R010 / 13450-0R020` ↔ **LuK `415 0284 10`** (burulma rəqslərini sönümləndirir; boş dövriyyədə şaqqıltı və söndürəndə metal zərbəsi yeyilmə əlamətidir).
  - **`240 mm` Özütənzimlənən İlişmə Səbəti (*DST / SAC*):** Sıxma qüvvəsi **`10,800 N`** (`2AD-FTV`-də `8,800 N`-dur!) — OEM dəst `31250-05101 / 31210-05101` ↔ **LuK `624 3562 00` / `624 3299 00`**, hidravlik muftalı rulman (CSC) `31400-09010`. SAC səbəti quraşdırılarkən ulduz şəkilli ön-gərilmə sıxac aləti tələb olunur.
- **`EA60` İki Çıxış Vallı (*Twin-Output-Shaft*) Kompakt 6-Pilləli Qutu:**
  - Uzunluğu 5-pilləli qutu qədər qısa saxlamaq üçün 3-vallı sxem istifadə olunur:
    - `Output Shaft No.1` (**Baş ötürmə `3.777`**): `1-ci (3.538)`, `2-ci (1.913)`, `3-cü (1.218)`, `4-cü (0.860)`
    - `Output Shaft No.2` (**Baş ötürmə `3.238`**): `5-ci (0.790)`, `6-cı (0.638 — 100 km/s-də ~1,800 RPM!)`, `Arxa gediş (3.831)`
  - `1–2–3`-cü pillələrdə **üçqat konuslu (*triple-cone*) sinxronizatorlar** var.
  - **Yağ tələbi:** **`2.3 L` Toyota Genuine Gear Oil LV `SAE 75W` (monograde!) `API GL-4`** — qatı `75W-90` töküldükdə qışda 1-ci və 2-ci pilləyə keçid sərtləşir!

### 9.2. İkiqat Qış Qızdırıcı Sistemi (`NCF288E` + Şimali Avropa Forumları)
1. **Elektrik `PTC` Salon Qızdırıcısı (Bütün Avropa modellərində):** Peç radiatorunun yanında `3` pilləli elektrik qızdırıcı element (`~1 kW`); yalnız alternator ehtiyat gücü icazə verdikdə qoşulur (şarj zəiflədikdə ECM ilk olaraq PTC-ni kəsir!).
2. **`PWR HEAT` — `Eberspächer Hydronic D5Z-H` (`25 2421`, `5 kW`) Dizel Maye Qızdırıcısı (Skandinaviya / Soyuq İqlim paketlərində):**
   - Şturman tərəfdə mühərrik arakəsməsində yerləşir, yanacağı birbaşa çəndən götürüb soyuducu mayeni qızdırır (antifriz həcmi `8.0 L` əvəzinə **`8.2 L` Toyota SLLC** olur).
   - Xarici temperatur **`< +5°C`**, antifriz `< 69°C` və salonda `PWR HEAT` düyməsi aktiv olduqda avtomatik işə düşür (`75°C`-də dayanır). Qısa məsafəli sürüşlərdə şam toru (*glow pin screen*) qurumla tutulub ağ tüstü verir.

---

## 10. Rəsmi Toyota Motor Europe TSB-lər, Kampaniyalar və `89663-05xxx` ECU Kalibrasiyaları

| Bülleten / Kampaniya Kodu | Mövzu və Rəsmi Həll |
|---|---|
| **Kampaniya `7K1E-0616`** | *Engine ECU Reprogramming on AD Engines with DPNR, DPF or CCO* (`ADT250/251, ALA30, ADE150/157, AUR10`) — bütün erkən AD dizelləri üçün rəsmi ECU yeniləmə kampaniyası |
| **`EG-0170T-0311` (33 səh.)** | **`P2002` DPNR Efficiency Below Threshold:** Pre-June 2007 dar `Pipe No.1`-in geniş boru dəsti (**`25706-26010`** / `25707-26010`) + yenilənmiş diff sensorla əvəzlənməsi, `DPNR No Activate = 1` olduqda böyüdülmüş yanacaq filtri (**`23390-26140`**), ECU-nun son `89663-055xx` kalibrasiyasına yazılması (injektor öyrənmə gözləmə müddətini **1 saatdan 2 dəqiqəyə** endirir!) |
| **`EG-0041T-0412`** | **`05-AD` Güc İtkisi / `P0400` (və ya DTC-siz boğulma!):** Təkmilləşdirilmiş EGR klapanı, geniş kanallı `'08-AD` sorma kollektoru və EGR soyuducusu + ECU yeniləməsi |
| **`EG-0014T-0311` (Rev 2015)** | **Piezo `2AD-FHV`-də Yalançı `P1386` Güc İtkisi:** 5-ci injektor sağlam olduğu halda həddindən artıq həssas `FB` alqoritminin ECU reflash ilə düzəldilməsi |
| **`EG-0096T-1011` & `EG-0001L-0110`** | **Fasiləli Ağ Tüstü və Soyuq İşədüşmə Titrəməsi:** Regenerasiya və soyuq püskürmə xəritələrinin yenilənməsi (`Avensis ADT251` son kalibrasiya ailələri: `89663-05514 / 05517 / 05525 / 05528`) |
| **`EG-0130T-1014` & `EG-0130T-1215`** | EGR soyuducusunun rəsmi yuyulma proseduru (`1014`) və Denso G2P Piezo injektorların təkmilləşdirilmiş zavod istehsal prosesi (`1215`) |
| **`EG-0072T` / `EG-0067T` / `WB553` / `WA539` / `ZG602`** | **Yağ Yemə və Başlıq Araqatı Goodwill Proqramı (`7 il / 180,000 km`):** Yenilənmiş yağsıyırıcı halqalı porşenlər (4 yağ boşaltma deşikli) və MLS başlıq araqatı ilə *3/4 short-block* əvəzlənməsi (`>0.5 L / 1,000 km` yağ sərfi meyarı; başlıq qaz sızması şturman tərəfdə çəhrayı SLLC izi ilə tanınır) |

---

## 11. Tam OEM və İstehsalçı (Denso / IHI / LuK) Ehtiyat Hissə Kataloqu (`ADT251 2AD-FHV`)

| Hissə Adı | Toyota OEM Nömrəsi | İstehsalçı (Denso / IHI / LuK) Nömrəsi |
|---|---|---|
| **Denso G2P Piezo İnjektor (`#1–#4`)** | `23670-26011` → `23670-26020` → `23670-29055` → `23670-29105` / `23670-0R040` / `23670-0R041` | Denso **`295900-0010` / `0050` / `0110` / `0130`** (`DCRI200110` / `DCRI200430`) |
| **5-ci İnjektor (`Exhaust Fuel Addition`)** | `23710-26010` → **`23710-26011`** (`23710-26012`) | Denso `7.1–7.9 Ω` aşağı təzyiq (`≤1.0 MPa`) |
| **Denso HP3 Yüksək Təzyiq Nasosu** | `22100-0R020` / `22100-0R021` / `22100-26010` | Denso `294000-0310` / `294000-0314` (`SCV: 294200-0040 / 0300`) |
| **Common Rail Rampası (FRP + PRD ilə)** | `23810-0R010` / `23810-26010` | Denso ikikanallı FRP + EDU PRD klapanlı |
| **Piezo EDU (İnjektor Sürücü Bloku)** | `89871-20070` / `89871-20080` | Denso yüksək gərginlikli Piezo EDU |
| **VNT Turbokompressor (Vakuum aktuatorlu)** | `17201-26010` → `17201-26011` / `17201-0R020` | **IHI `VB13` / `VB15`** (su + yağ soyutmalı) |
| **EGR Xətti Solenoid Klapanı** | `25620-26090` → `25620-26092` / `25620-0R012` | Denso ikiklapanlı (*Dual-Valve*) xətti solenoid |
| **DPNR Diferensial Təzyiq Sensoru** | `89480-20020` → **`89480-20030`** / `89480-42010` | Denso `Vp = 0.75 + 0.039×ΔP` |
| **TSB `EG-0170T` Geniş `Pipe No.1` Boru Dəsti** | **`25706-26010`** (LHD dəst) / `25707-26010` | Toyota yenilənmiş geniş diametrli DPNR ön borusu |
| **TSB Böyüdülmüş Yanacaq Filtri Kartrici** | `23390-30180` → **`23390-26140`** | Denso yüksək tutumlu dizel filtri |
| **Denso `SE0` `100A` Smart Alternator** | `27060-26030` / `27060-0R020` | Denso `104210-4570` / `DAN932` (**INA OAD qasnaq: `535 0139 10`**) |
| **Akkumulyator Cərəyan/Temp Sensoru (`B31`)** | `28850-26010` / `28850-0R010` | Hall-IC (`IB` + `THB`) `+` klemma modulu |
| **Keramik Közərmə Şamı (`Glow Plug`)** | `19850-26010` / `19850-0R010` | Denso `DG-600` (`0.95 Ω @ 20°C`, `11V` keramik) |
| **İkikütləli Nazimçarx (DMF) + SAC İlişmə** | DMF: `13450-0R010 / 0R020` · Dəst: `31250-05101 + 31210-05101` | **LuK `415 0284 10`** (DMF) + **LuK `624 3562 00`** (`240 mm`, `10,800 N` SAC) |

---

## 12. Real Avtomobilin Üçün Yenilənmiş Ən Optimal Təmir Sırası və 3D Simulyator Təkmilləşdirmə Planı

### 12.1. Real Avtomobil (`My Avensis Real Case Dec 2026`) Üçün Dəqiqləşdirilmiş Addımlar
1. **Addım 1 (30 saniyə, pulsuz):** Techstream ilə boş dövriyyədə **`Active Test → Control the Voltage of Alternator`** (`14.8 V`) testini et və `Battery Current` / `Alternator Output Duty` oxu:
   - `14.8 V`-a qalxırsa → alternator sağlamdır (`RLO` smart-charging rejimidir; yalnız akkumulyatorun start anında `>9.6 V` saxlamasını və `B31` klemma təmizliyini yoxla).
   - Qalxmırsa → Denso `SE0` kömür tutacağını (`min 4.5 mm`), kollektor halqalarını və OAD qasnağını təmir et; sonra `B2799`-u sil (lazım olarsa **DLC3 Pin 4–13** ilə `30–35 dəq` immobilayzer sinxronizasiyası, mütləq xarici şarj cihazı qoşulu halda!).
2. **Addım 2 (`P0400` həlli):** EGR klapanı (`24 N·m`), `No.1/No.2` EGR borularını, dizel drosselini (`21 N·m`) və **sorma kollektorunun EGR paylama pəncərələrini** söküb `>3 mm` his qatından tam təmizlə. Yığdıqdan sonra Techstream-də isti boş dövriyyədə **`MAF`-ın `13.16 g/s`-dən zavod norması olan `2.8–5.2 g/s`-ə düşdüyünü** və `EGR Position`-un `89.8%`-dən `25–45%`-ə endiyini təsdiqlə!
3. **Addım 3 (`P2002` həlli — DPNR-i kəsmədən/dəyişmədən!):**
   - Pre-June 2007 dar `Pipe No.1`-i söküb hisdən tam aç və ya rəsmi geniş boru dəsti **`25706-26010`** quraşdır (`27 N·m`).
   - Sıfırı sürüşmüş (`-0.83 kPa` @ `0 RPM`) diferensial təzyiq sensorunu (**`89480-20030`**) dəyiş və KOEO (`0 RPM`) rejimində **`0.0 ± 0.2 kPa`** (`~0.75 V`) oxunuşunu təsdiqlə.
   - Yanacaq filtrini **`23390-26140`** ilə yenilə, imkan varsa ECU kalibrasiya ID-sini `89663-055xx` seriyasına yoxla və `Active Test → Activate the DPNR Rejuvenate (PM)` ilə tam `>600°C` regenerasiyanı tamamla!

### 12.2. 3D Simulyator Üçün Növbəti Mühəndislik Yeniləmələri (Hazır Texniki Baza)
Toplanmış bu zavod məlumatları əsasında simulyatora növbəti mərhələdə əlavə edilə biləcək dəqiq modullar:
1. **`RLO` Smart Charging + `B31` Hall-IC Sensor Fizikası & Techstream Active Test (`12.5–14.8 V`):** Sürətlənmədə qənaət rejimi (`12.2 V`) vs yavaşlamada/yükdə (`14.4 V`) vs kömür yeyilməsi (`<4.5 mm`) fərqinin canlı simulyasiyası.
2. **12 Rəsmi `RM01N3E` Osiloskop Rejimi:** Mövcud 4 kanallı osiloskopa `PCV+/-`, `#1–#4` Piezo + `INJF`, `NE/G (36-2)`, `ALT duty`, `EGRS`, `LUSL`, `VN (E-VRV)` və `CANH/CANL` zavod etalon dalğalarının əlavə edilməsi.
3. **`NSR + DPNR + DOC` Üçlü Katalizator & `1–2 dəq` NOx Rich-Spike + `SOx` (`650–700°C`) Rejimi:** İsti boş dövriyyədə `FIV` NOx reduksiya impulslarının və `IDLO → IJEN` Piezo sakit boş dövriyyə rejiminin simulyasiyası.
4. **`EA60` İki Çıxış Vallı 6-Pilləli Qutu və `LuK` DMF/SAC (`10,800 N`) Burulma Rəqsi Modeli.**
