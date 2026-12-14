# Toyota Avensis T25 (`ADT251`, 2006–2007 LHD) `2.2 D-CAT` (`2AD-FHV`) — 3D Fiziki Yerləşmə Blueprint-i və Simulyator Koordinat Auditi

> **Doğrulama metodologiyası:** Bütün yerləşmələr təkcə mətnlə deyil, **birbaşa vizual təsdiqlə** çarpaz yoxlanılıb:
> 1. **Real Avensis T25 `2.2 D-CAT` kapot-altı foto-kadrları:** `MB` (`RAM48RXRmPA`, `8vhA2UUHovY`, `oR77BnH7Ptg`, `1cDbT0ZnWtA`, `c3ky4c_q1HA`, `D0I-a1nDVKE`, `vwCZ5cuhlKo`, `mVaLlxMe2Dc`), `TrisFix` (`qHYRCQufuM8`), `bustler garage` (`Tao6GmJLtO8`), `Bildeler.no` (`EGtDR7JFO2Y`), `golf Wagen` (`2LqRFpemprQ`), `ModS.lv` (`K6MgGLlVvmQ`), `MARVAL21` (`F6k2IKJaKSA`), `Auto Challenge` (`8UUo4o4hN8k`), `Amateur Torque` (`RegtfuDByPg`), `АвтоСтронг-М` (`h48XCzfr-ls`).
> 2. **Toyota Zavod Sənədləri:** `NCF288E` (`p.1159–1221`), `RM01N3E` (`P2002` & diff sensor pipes), `toyota-club.net` kəsik diaqramları (`ad_cooling.png`, `ad_common_rail.png`).

---

## 1. Koordinat Sistemi Qaydası (`src/data/dimensions.ts`)

Simulyatorda `1 vahid = 100 mm`, mərkəz `(0, 0, 0)` = dirsəkli val oxunun 2-ci və 3-cü silindrlər arası orta nöqtəsi:
- **`+Z`** = Avtomobilin **ÖNÜ** (Radiator / Bamper / Qəbul kollektoru)
- **`-Z`** = Avtomobilin **ARXASI** (Salon divarı / Egzoz / Turbo / DPNR / Qlushitel)
- **`+X`** = Avtomobilin **SOLU = SÜRÜCÜ TƏRƏFİ (LHD)** = `EA60` 6-pilləli sürətlər qutusu / Silindr №4 tərəfi *(açıq kapotun qarşısında dayananda **SAĞ** əlin!)*
- **`-X`** = Avtomobilin **SAĞI = SƏRNİŞİN TƏRƏFİ (LHD)** = Zamanlama zənciri / Kəmər / Silindr №1 tərəfi *(açıq kapotun qarşısında dayananda **SOL** əlin!)*
- **`+Y`** = Yuxarı (Kapot tərəf), **`-Y`** = Aşağı (Karter / Yol tərəf)

---

## 2. Simulyator Koordinat Auditi — Tapılan 8 Kritik Yerləşmə Səhvi

Real fotoşəkillərlə `src/data/dimensions.ts` faylının müqayisəsi nəticəsində **8 ədəd sol/sağ (`+X` ↔ `-X`) güzgü xətası** aşkarlandı:

| # | Detal (`POS.*`) | İndiki Simulyator `[X, Y, Z]` | Real Avensis T25 `2.2 D-CAT` Yeri (Vizual Sübut) | Düzgün Yeni `[X, Y, Z]` |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **`hpPumpScv`** (`HP3` nasosu + `SCV`) | `[-1.85, 2.08, +1.25]` ❌ (`-X` zəncir tərəfi) | **`+X` (Sürətlər qutusu / Cyl #4 ucunda, qəbul paylayıcı valından hərəkət alır!)** — Sübut: `yt_22_hp3_scv_location.jpg`, `yt_2ad_engine_block_overview.jpg` | **`[+2.15, 3.10, +0.42]`** |
| **2** | **`battery`** (`+ B31 IB/THB`) | `[-3.95, 1.65, +2.35]` ❌ (`-X`) | **`+X` (Sürücü tərəfi ön künc, `EA60` üstü, hava filtrinin düz önü)** — Sübut: `mb_avensis_t25_top_bay_piezo_rail.jpg`, `yt_22_hp3_scv_location.jpg` | **`[+3.95, 1.75, +2.35]`** |
| **3** | **`intakeSnorkel`, `airbox`, `mafSensor`** | `[-3.35 .. -2.55]` ❌ (`-X`) | **`+X` (Sürücü tərəfi, akkumulyatorun arxası; qofra borusu `+X`-dən arxaya — turbo kompressor girişinə gedir)** — Sübut: `mb_avensis_t25_airbox_to_turbo_duct.jpg`, `yt_avensis_t25_egr_location_bay.jpg` | `intakeSnorkel: [+3.55, 2.45, +3.65]`<br>`airbox: [+3.45, 2.35, +0.95]`<br>`mafSensor: [+2.75, 2.50, -0.15]` |
| **4** | **`fuelFilter`** (əl pompası + su sensoru) | `[-3.15, 2.75, -0.55]` ❌ (`-X`) | **`+X, -Z` (Sürücü tərəfi arxa künc, turbo girişi ilə salon divarı / tormoz çəni arasında)** — Sübut: `mb_avensis_t25_airbox_to_turbo_duct.jpg`, `mb_avensis_t25_top_bay_piezo_rail.jpg` | **`[+2.65, 2.75, -1.55]`** |
| **5** | **`thermostat`** | `[+1.95, 2.15, +0.98]` ❌ (`+X`) | **`-X, +Z` (Sərnişin / su nasosu tərəfi, blokun ön-sol aşağı hissəsində, yağ soyuducusunun yanında)** — Sübut: `ad_cooling.png` (#8) | **`[-1.75, 0.75, +1.35]`** |
| **6** | **`egrValve` & `dieselThrottle`** | `egrValve: [+1.52]` vs `dieselThrottle: [-1.45]` ❌ (əks uclarda!) | **Hər ikisi birlikdə `-X, +Z` (Ön-sol / ön-mərkəz, qəbul kollektorunun girişində; paslanmaz qofra EGR borusu `-X`-dən gəlir)** — Sübut: `mb_avensis_t25_egr_bay_location.jpg`, `mb_avensis_t25_glow_plugs_busbar_location.jpg` | `egrValve: [-1.15, 2.95, +1.55]`<br>`dieselThrottle: [-1.65, 2.55, +1.95]` |
| **7** | **`egrCooler`** (Bypass klapanlı) | `[+1.65, 2.92, -1.35]` ❌ | **`-Z` (Blokun arxa-sol divarında, turbonun altında, ön-sol EGR borusunu qidalandırır)** — Sübut: `ad_cooling.png` (#1), `ncf288e_p1189` | **`[-0.85, 2.15, -1.45]`** |
| **8** | **`turboCenter`** (`IHI VNT`) & **`ecuBox`** | `turbo: [-0.35]`, `ecuBox: [-4.1]` ⚠️ | **Turbo** arxa-sağda (`+X` tərəfə baxan kompressor girişi + üstündə vakuum aktüatoru); **Qoruyucu/Rele qutusu** `+X`-də (hava filtrinin yanı), **`EDU`** isə `-X` qanadda! | `turboCenter: [+0.55, 2.25, -1.85]`<br>`fuseRelayBox: [+4.45, 2.35, +0.65]`<br>`eduModule: [-3.85, 2.45, +0.35]` |

---

## 3. Doğru Yerləşdirilmiş (Dəyişməyə Ehtiyac Olmayan) Əsas Hissələr

Aşağıdakı 11 əsas qovşaq artıq real Avensis T25 `2.2 D-CAT` həndəsəsi ilə **tam uyğundur**:
- `CYLINDER_X` (`Cyl 1 = -1.44` zəncir tərəf → `Cyl 4 = +1.44` qutu tərəf)
- `timingChainX` (`-2.08`), `alternator` (`-2.42, 1.25, +1.48`), `acCompressor` (`-2.35, -0.45, +1.42`), `waterPump` (`-2.32, 0.35, +0.72`)
- `flywheelPos` (`+2.25`), `gearbox` (`EA60`, `+3.35`), `diffCenter` (`+3.0, -0.55, -0.55`), `leftFrontWheel` / `rightFrontWheel`
- `starterMotor` (`+1.65, -0.35, +1.28` — `EGtDR7JFO2Y` ilə təsdiqləndi: ön bellhousing üzərində, antifriz çəninin alt/yanından çıxır!)
- `vacuumPump` (`+2.05, 3.35, -0.35` — `+X` egzoz paylayıcı valının ucunda, `HP3`-ün düz arxasında)
- `coolantTank` (`-3.25, 2.95, +2.65` — `EGtDR7JFO2Y` & `mb_avensis_t25_glow_plugs_busbar_location.jpg` ilə təsdiqləndi!)
- `oilSump` (`0, -1.15, 0`) & `oilFilterCooler` (`-1.45, -0.35, +1.35` — `mVaLlxMe2Dc` alt kadrı ilə təsdiqləndi!)
- `fifthInjector` (`+1.68, 2.28, -1.78` — `NCF288E p.86` `#4` egzoz portu!)
- `dpnrCenter`, `egtB1S1/S2`, `diffPressureSensor` (`-Z` salon divarı yuxarısı — `2LqRFpemprQ` & `RM01N3E`), `docCatalyst`, `resonator`, `rearMuffler`, `tailpipeExit`.

---

## 4. Simulyatora Əlavə Ediləcək Yeni Real Kapot-Altı Detalları (Növbəti Mərhələ)

Real videolardan çıxan, lakin simulyatorda hələ olmayan 6 vacib oriyentir detalı:
1. **Hidrogücləndirici (PAS) yağ çəni (`[-2.85, 2.55, +2.65]`)** — sarı yağ çubuğunun düz yanında.
2. **`PCV` karter qazları şlanqı (`[+1.85, 3.45, -0.65] → [+2.35, 2.85, -0.95]`)** — klapan qapağının sağ-arxasından turbo qofra borusuna (`vwCZ5cuhlKo`).
3. **`4× Qızdırıcı Şam + Vahid Mis Şina` (`X = -1.44..+1.44, Y = 2.95, Z = +0.72`)** — qəbul kollektorunun üst xəttində (`c3ky4c_q1HA`).
4. **Yağ səviyyəsi sensoru (`[0.0, -0.95, +0.85]`)** — karterin ön üzündə (`mVaLlxMe2Dc`).
5. **Tormoz mayesi çəni (`[+3.65, 3.15, -1.45]`)** — sürücü tərəfi arxa küncdə, yanacaq filtrinin yanında.
6. **Kamera preset-lərinin yenilənməsi** (`charging` kamerası `+X` akkumulyatoru və `-X` alternatoru göstərmək üçün, `intake_egr` `-X` EGR/drosselə, `fuel_piezo` `+X` `HP3`/`SCV`-yə yönəldiləcək).

---

## 5. Geniş YouTube Axtarışında Yeni Tapılan Əsas Mənbələr (69 unikal video)

| Video ID | Kanal | Mövzu | Təsdiqlədiyi Fiziki Yer |
| :--- | :--- | :--- | :--- |
| `qHYRCQufuM8` | *TrisFix* | `2.2 D-4D` `SCV` klapanı dəyişilməsi | **`HP3` & `SCV` məhz `+X` (hava filtri/akkumulyator yanı, Cyl #4 ucu)!** |
| `EGtDR7JFO2Y` | *Bildeler.no* | Avensis T25 diesel starter dəyişilməsi | Antifriz çəni radiator çərçivəsində (`-X`); starter ön bellhousing-də (`+X, +Z`) |
| `Tao6GmJLtO8` | *bustler garage* | Avensis `2.2` Alternator dəyişilməsi | Alternator `-X` ön kəmər xəttində, altdan/yandan sökülür |
| `2LqRFpemprQ` | *golf Wagen* | Avensis DPF diff sensor dəyişilməsi | Diff təzyiq sensoru arxa salon divarında yuxarıda, 2 rezin boru aşağı enir |
| `sgR_Cdg9BV0` | *PL DIY* | Avensis `2.2` Turbo dəyişilməsi | VNT turbo arxa-mərkəz/sağda, altdan və üstən sökülmə |
| `K6MgGLlVvmQ` | *ModS.lv* | `2.2 D-CAT` DPF, 5-ci injektor, EGR | Alt şassi egzoz xətti (`DPNR → DOC → Rezonator`) |
| `DOa6Z3f-DtI` | *RU DIY* | Avensis `2.2` (`2AD`) yanacaq boruları & yığım | Tam yanacaq xətti və mühərrik yığımı |
| `OHViOO2GCso` | *Car DIY Repair* | Avensis `D-4D` qəbul kollektoru & EGR təmizliyi | Ön kollektor, EGR və drossel kompleksi |
