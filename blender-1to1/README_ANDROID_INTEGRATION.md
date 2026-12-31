# Toyota Avensis T25 (`ADT251`, `2AD-FHV` 2.2 D-CAT + `EA60` 6MT) — 1:1 Blender & Android Native `.glb` Model

## 1. Fayllar və İxraclar (`exports/`)

- **Master Blender 5.3.1 Səhnəsi:** [Avensis_T25_2AD_FHV_Complete_1to1.blend](Avensis_T25_2AD_FHV_Complete_1to1.blend) (`1.6 MB`, 9 mühəndislik kolleksiyası, 135 ayrı detallı PBR obyekt, 25 glTF-uyğun Principled BSDF material).
- **Tam 1:1 Android / glTF 2.0 Binary (`.glb`):**
  - `exports/Avensis_T25_2AD_FHV_Complete_1to1.glb` (`5.1 MB`, `104,700` təpə nöqtəsi, `204,452` üçbucaq, `export_yup=True`).
  - Həmçinin birbaşa simulyator üçün kopyalanıb: `../public/models/Avensis_T25_2AD_FHV_Complete_1to1.glb`.
- **9 Modulyar Alt-Sistem `.glb` Faylı (`exports/`):**
  1. `01_Unibody_BIW_Chassis.glb` (`579 KB`) — Monokok polad gövdə, lonjeronlar, açıq MacPherson stəkanları, döşəmə, açıq egzoz tuneli, paroqlar, ehtiyat təkər vannası, 60L çən.
  2. `02_Front_Suspension_HPS_Brakes.glb` (`907 KB`) — Ön H-podramnik, ştamplanmış L-qollar (arxa şaquli stəkan + alt bolt ilə), MacPherson yay/amortizator/pılnik, stabilizator + stoyka, HPS hidravlik sükan reykası, şplintli nakoneçniklər, `5×114.3` stupitsa, `295 mm` 36-kanallı ventilyasiyalı disk və C-körpülü suportlar.
  3. `03_Rear_Suspension_Brakes_Wheels.glb` (`1.3 MB`) — Arxa podramnik, foto-təsdiqli koaksial yay+amortizator, geniş U-şəkilli üst razval qolu, sarı QC nişanlı və ekssentrik boltlu düz alt qol, hex-turnbuckle toe-link, trailing arm, `280 mm` baraban-içində-disk (`drum-in-hat`) mexaniki tros əl əyləci və 4 ədəd 5-qoşa-qollu zavod `5×114.3` lehimli disk + `205/55 R16` protektorlu təkər.
  4. `04_Engine_2AD_FHV_Core_BeltDrive.glb` (`708 KB`) — Açıq-göyərtəli alüminium blok + 4 çuqun gilza (`86 mm`), 5-dayaqlı dirsəkli val (`96 mm` gediş), 4 şatun, 4 omeqa-yanma kameralı porşen, qoşa balans valları, 16V başlıq, 2 paylayıcı val + 16 klapan, ikiqat zəncir, 2-hissəli karter, yağ soyuducu/filtr, 4 hidravlik mühərrik/qutu yastığı və tam `6PK` kəmər ötürməsi (dempfer, su nasosu, Denso 100A alternator + mis stator, A/C kompressor, HPS nasos, avtomatik tarımlayıcı).
  5. `05_EA60_Transaxle_Clutch_CV_Axles.glb` (`830 KB`) — 48-dişli DMF ikikütləli volan, LuK diafraqma mufta, Denso `2.2 kW` starter (`10` dişli Bendix), qabırğalı `EA60` 6-pilləli korpus, daxili 3-vallı 6-pilləli helikoidal dişli çarxlar, inteqrasiya olunmuş ön açıq diferensial və asimmetrik sol (qısa) / sağ (2-hissəli + aralıq podşipnikli) Tripod/Rzeppa CV qranat valları.
  6. `06_Turbo_Intercooler_EGR_Intake.glb` (`531 KB`) — Hava qutusu + MAF + büzməli boru, 4-to-1 çuqun çıxış kollektoru, su soyuduculu `IHI RHF5V` (`VB13/VB15`) VNT turbo + vakuum aktüatoru, ön bar-and-plate interkuler + borular, tökmə alüminium giriş kollektoru + drossel + `18.8 mm` xətti EGR klapan + **kollektor altında üfüqi su-soyuduculu EGR soyuducu** + büzməli paslanmaz EGR borusu + 4 közərmə şamı və mis şina.
  7. `07_Fuel_HP3_CommonRail_Piezo.glb` (`76 KB`) — Denso `HP3` nasos + `SCV` + vakuum nasosu, yanacaq filtri, 1,800-bar Common-Rail, 4 ədəd `Denso 23670-0R040` pyezo farsunka + polad borular + 4 mis od şaybası.
  8. `08_Exhaust_DPNR_5thInjector.glb` (`108 KB`) — 5-ci egzoz injektoru, şaquli `DPNR` katalizatoru, Pipe No.1/No.2 + Denso diferensial təzyiq sensoru, büzməli qofra, alt DOC katalizatoru, mərkəzi rezonator, arxa podramnik üzərindən aşan boru və **sağ (`-X`) arxa oval səsboğucu qazan**.
  9. `09_Cooling_Brakes_Electrical_Bay.glb` (`127 KB`) — A/C kondensator, əsas radiator, qoşa elektrik ventilyatorları, şlanqlar, termostat, soba radiatoru boruları, SLLC genişlənmə çəni, HPS yağ çəni, vakuum əyləc gücləndiricisi, Advics ABS bloku, 75Ah akkumulyator + `B31` Hall-IC sensoru, qoruyucu qutusu, `EDU` və `ECM`.

---

## 2. Ölçü Doğrulaması (`qa_audit_report.json`)

- **Miqyas:** `1.0 vahid = 1.000 metr` (1:1 metrik)
- **Təkər bazası (Wheelbase):** `2.7000 m` (`2,700 mm`)
- **Ön / Arxa təkər izi (Track):** `1.5160 m` (`1,516 mm`)
- **Ön əyləc diski:** `295.0 mm` (`ADT251` 2.2 D-CAT zavod ölçüsü, `5×114.3` PCD)
- **Arxa əyləc diski:** `280.0 mm` (`drum-in-hat`, `5×114.3` PCD)
- **Həndəsi təmizlik:** `0` NaN təpə nöqtəsi, `0` boş mesh.

---

## 3. Android Native APK Kinematik Fırlanma / Hərəkət Oxları (glTF `Y-up`)

Bütün hərəkətli hissələrin lokal mərkəzi (`origin / pivot`) öz real mexaniki fırlanma oxuna qoyulub:

- **Təkərlər & Əyləc Diskləri (`X` oxu ətrafında fırlanma):**
  - `Wheel_FL_Tire_205_55R16`, `Wheel_FL_AlloyRim_5x114`, `Brake_Front_L_Rotor295mm_Hub5x114`
  - `Wheel_FR_Tire_205_55R16`, `Wheel_FR_AlloyRim_5x114`, `Brake_Front_R_Rotor295mm_Hub5x114`
  - `Wheel_RL_Tire_205_55R16`, `Wheel_RL_AlloyRim_5x114`, `Brake_Rear_L_Rotor280mm_DrumInHat`
  - `Wheel_RR_Tire_205_55R16`, `Wheel_RR_AlloyRim_5x114`, `Brake_Rear_R_Rotor280mm_DrumInHat`
- **Ön Sükan Dönməsi (`Y` şaquli/kingpin oxu ətrafında `±0.58 rad`):**
  - `Susp_Front_L_SteeringKnuckle`, `Susp_Front_R_SteeringKnuckle` (+ ön təkər/disk/suport qrupu)
- **Asqı Qolları və Yay Sıxılması (`Z` uzununa ox ətrafında qol bucağı + `Y` yay scale):**
  - Ön: `Susp_Front_L_LowerControlArm`, `Susp_Front_R_LowerControlArm`, `Susp_Front_L_CoilSpring`, `Susp_Front_R_CoilSpring`
  - Arxa: `Susp_Rear_L_LowerTransverseArm`, `Susp_Rear_L_UpperWishbone_U`, `Susp_Rear_L_CoaxialSpring` (və `R` tərəf)
- **Mühərrik & Sürət Qutusu Daxili Fırlanma (`X` oxu ətrafında):**
  - `Engine_2AD_Crankshaft_96mmStroke`, `Clutch_DualMass_Flywheel_48T`, `Clutch_LuK_PressurePlate_Disc`
  - `Engine_2AD_Piston_Cyl1..4` (`Y` oxu üzrə porşen gedişi), `Engine_2AD_ConRod_Cyl1..4`
  - `Belt_6PK_Crank_HarmonicDamper`, `Cooling_2AD_WaterPump_Pulley`, `EA60_Internal_3Shaft_6Speed_Gears`, `EA60_Front_OpenDifferential_Assembly`, `Drivetrain_CV_Axle_Left_Short`, `Drivetrain_CV_Axle_Right_2Piece_CarrierBearing`
