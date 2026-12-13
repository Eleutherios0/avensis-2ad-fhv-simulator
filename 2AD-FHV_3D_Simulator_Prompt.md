# Project: Toyota 2AD-FHV (2.2 D-CAT) Interactive 3D Wireframe Engine & Diagnostic Simulator

## Role & Primary Objective
You are a senior automotive systems engineer, 3D graphics programmer, and full-stack TypeScript architect. Build a local browser-based, interactive **3D wireframe engineering & diagnostic simulator** for the **Toyota 2AD-FHV (2.2L D-CAT)** diesel engine (specifically modeled on a **2006–2007 pre-June 2007 Toyota Avensis T25 `ADT` `0604-0706 LHD`**, which includes the DPNR catalyst, 5th exhaust injector, and pre-countermeasure differential pressure pipe architecture).

The application serves three core purposes:
1. **Complete Visual Understanding:** Visualize the entire engine process from air intake to exhaust exit—air compression, intercooling, diesel throttle shutter, fuel pressurization, piezo injection, combustion, EGR recirculation, VNT turbocharging, 5th-injector dosing, D-CAT/DPNR aftertreatment, differential pressure sensing pipes, and charging/alternator circuit—with nothing skipped, plus interactive **step-by-step disassembly (teardown)** from outside to inside.
2. **Visual Fault Diagnosis (Built-In + JSON Bridge):** Allow the user to trigger built-in fault codes/symptoms OR paste a structured **JSON fault scenario** (generated from external AI troubleshooting chats) and immediately observe the exact physical cause-and-effect inside the engine synchronized with live ECU telemetry graphs.
3. **Real Vehicle Case Visualization & Techstream CSV Playback (PRIORITY FEATURE):** Include a dedicated, one-click **"My Avensis Real Case (P2002 + P0400 + B2799 + 12.1V)"** flagship preset built from real Toyota Techstream Freeze Frame & Live Data, plus a native **Toyota Techstream Tab-Delimited CSV Importer** (supporting European comma decimals like `80,92`) so real recorded driving logs from this exact car can drive the 3D engine and oscilloscope live.

---

## Real-World Vehicle Baseline & Field Diagnostic Findings (MUST BE INTEGRATED INTO MODEL, PHYSICS & PRESETS)

The simulator MUST accurately represent and visualize the following **real recorded diagnostic data** from the owner's **Toyota Avensis T25 `2AD-FHV` (`0604–0706`, pre-June 2007 production)** alongside **Toyota Official TSB `EG-0170T-0311-EN`**:

### A. Confirmed Healthy Systems (Baseline Proof — Shown Green in "My Avensis" Mode)
- **4× Main Denso Piezo Injectors:** Healthy under load (`Injection Feedback Val #1..#4` = `-0.2, -0.2, +0.4, -0.4 mm³/st` at 2,600–2,693 RPM / 70.5% load; idle memory `-0.2, +0.3, +1.4, -1.6 mm³/st`; spec limit `±3.0 mm³/st`, `Injector Memory Error: No Error`).
- **Denso High-Pressure Supply Pump & SCV:** Healthy (`Fuel Press` = `98.96–111.46 MPa` / `98,960–111,460 kPa` under load, `Target Pump SCV Current` = `1355.7–1406.1 mA`).
- **VNT Turbocharger:** Healthy (`MAP` = `188–207 kPa` abs, `MAF` = `80.92–104.34 g/s`, `VN Turbo Command` = `74% -> 55%`).
- **Cooling System / Thermostat:** Healthy (`Coolant Temp` = `89 °C` at operating load).
- **5th Exhaust Fuel Addition Injector (`Exhaust Fuel Addition FB`):** Recorded **`1.26`**, which is **within Toyota TSB `EG-0170T-0311-EN` OK threshold (`< 1.4`)** — meaning the 5th injector itself is NOT the primary root cause; regen aborts because of false differential pressure feedback.

### B. Real Active Faults & Physical Mechanisms to Visualize Clearly
1. **HIDDEN CRITICAL FAULT — Alternator / Charging Voltage Drop (No DTC, High Risk):**
   - Recorded in `P2002` Freeze Frame after 35 minutes of driving (`Engine Run Time = 2101–2103 s`, `2426–2693 RPM`, `63–65 km/h`, `A/C OFF`): **`Battery Voltage = 12.2 -> 12.3 -> 12.2 -> 12.1 -> 12.1 V`** (normal charging must be **`13.8–14.4 V`**).
   - **Visual & HUD Behavior:** Render a visible wireframe **Alternator & Battery/Charging Bus** with animated electrical flow; when charging fails (`< 13.5 V` while running), pulse the alternator red, show dimming electrical bus, trigger a prominent red HUD banner (`CHARGING FAULT: 12.1V`), and show secondary sensor/immobilizer voltage vulnerability (`B2799`).

2. **`P2002` — Particulate Trap Efficiency Below Threshold (Bank 1) + Toyota TSB `EG-0170T-0311-EN`:**
   - **Pre-June 2007 Production Quirk (`0604–0706`):** Narrow upstream **Differential Pressure Pipe No.1** is a known factory bottleneck that plugs solid with carbon soot (Toyota issued a wider-bore replacement Pipe No.1 + adapter countermeasure from June 2007).
   - **Real Freeze Frame Evidence:**
     - At **0 RPM (Engine OFF, `B2799` FFD):** `DPF Differential Pressure` = **`-0.829 kPa`** (must be `0.00 ± 0.15 kPa` → proves sensor zero-point drift / faulty sensor).
     - At **2,600–2,693 RPM, 70.5% load, 104.34 g/s MAF (`P2002` FFD):** `DPF Differential Pressure` = **`-0.329, -0.079, -2.708, +0.300, -0.329 kPa`** (goes **strongly negative** under load instead of normal `+3 to +15 kPa` → classic signature of blocked upstream Pipe No.1, swapped hoses, and/or faulty differential pressure sensor).
     - **Aborted Regeneration Thermal Signature:** `Exhaust Temp B1S1` (DPNR inlet) = **`575.6–576.8 °C`**, while `Exhaust Temp B1S2` (DPNR outlet) = **`518.7–524.3 °C`** (~55 °C colder instead of rising above `600 °C` during exothermic regen), `AF Lambda B1S1` stuck at `1.998`, `DPF PM Block = Block`, `DPF No Activate = Activate`.
   - **Required 3D Visualization & Interactive TSB Tests:**
     - Clearly render the **DPF Differential Pressure Sensor** (mounted high near firewall/brake reservoir area) connected via **two distinct color-highlighted tubes: `Pipe No.1` (Upstream/Inlet)** and **`Pipe No.2` (Downstream/Outlet)**, plus **`EGT Sensor B1S1`** (inlet) and **`EGT Sensor B1S2`** (outlet).
     - Show solid dark soot blockage inside `Pipe No.1`, animated pressure-gauge comparison (`Upstream blocked -> 0` vs `Downstream pressure > Upstream` producing **`-2.71 kPa`** negative reading!), and premature regen abort at `522 °C`.
     - Include **two interactive diagnostic test toggles** inside the UI based on TSB `EG-0170T-0311-EN`:
       - **Test 1 — Idle Hose Pulsation & Sensor Zero Check:** Visually disconnects both hoses at the sensor in 3D, showing exhaust gas pulsation puffs from unobstructed pipes vs. dead/zero pulsation from clogged `Pipe No.1`, while revealing whether the sensor reads `0.00 kPa` (sensor OK) or stays stuck at `-0.83 kPa` (sensor faulty).
       - **Test 2 — TSB Step 9B Plugged-Hose Forced Regen (M8 Bolts):** Visually plugs both hoses with M8 bolts during Techstream forced regen — demonstrating how a healthy DPNR rapidly climbs above `+600 °C` (`OK`) when bad differential-pressure feedback is isolated, vs. failing and throwing `P2002` when reconnected (saving the owner from unnecessary DPF replacement).

3. **`P0400` — Exhaust Gas Recirculation Flow (Soot-Clogged Passage, NOT Dead Motor):**
   - **Real Live Data Evidence (5-min recording, 114 samples, `ECT 43–62 °C`, `1000 RPM` idle & `2774 RPM` revs):**
     - `EGR / VVT OBD Monitor` = **`Fail`**.
     - EGR motor & lift sensor are **electrically alive**: in `P2002` FFD, `Target EGR` moved `13.7% -> 0.0%` and `EGR Lift Sensor Volt %` tracked `71.8% -> 78.5%` (`EGR Close Lrn. Val. = 3.92–3.95 V`, `OK`).
     - Under idle (`1000 RPM`, `ECT 43–62 °C`), ECU desperately commands **`Target EGR Position = 70.1–89.8%`** AND closes the **Diesel Throttle Shutter to `Actual Throttle Position = 68% -> 89%`** (pulling intake `MAP` down into **`94–95 kPa` vacuum** below `101 kPa` atmospheric!) trying to force exhaust gas through the EGR passage, yet flow remains insufficient (`P0400`).
     - Also note `0 RPM` MAF baseline = **`0.60–0.65 g/s`** (slightly dirty MAF) and TSB `2AD-FHV` spec at `3,000 RPM` no-load EGR open = **`49–60 g/s`** (drops when intake manifold carbon exceeds **`> 3 mm`**; recorded `47.75 g/s` at `2774 RPM`).
   - **Required 3D Visualization:** Distinguish clearly between **`egrStuckOpen`** AND **`egrPassageClogRatio`** + **`intakeManifoldSootMm`**. In `P0400` clogged-passage mode, show the EGR valve pintle physically opening to `89.8%` AND the diesel throttle butterfly closing to `89%` (starving intake air into vacuum), while dense dark carbon buildup inside the EGR port & intake manifold chokes the purple EGR particle stream down to a trickle—and show how active `P0400` inhibits proper DPNR regeneration.

4. **`B2799` — Engine Immobiliser System (Low-Voltage / Key-On Event):**
   - Recorded at `0 RPM`, `Engine Run Time = 0 s`, `Battery = 12.5 V` (`2202 km` after DTC clear, ~600 km after `P2002`). Visually link this in the narrator/HUD to the `12.1 V` charging fault as a likely low-voltage communication glitch to clear and monitor after alternator repair.

---

## Visual Style & Design Philosophy
- **Wireframe / Technical Cutaway Aesthetic (No Photorealism Required):** Clarity and mechanical comprehension are the highest priority. Render all components on a dark engineering viewport (`#0b0f14` to `#111827`) using crisp CAD-style wireframes (`THREE.EdgesGeometry` + line segments) combined with subtle, semi-transparent shaded surfaces so internal motion and flows remain clearly visible at all times.
- **Color-Coded Fluid & Energy Flows (InstancedMesh particles + animated flow lines/shaders):**
  - **Light Blue:** Atmospheric intake air (air filter -> MAF -> turbo compressor).
  - **Orange / Amber:** Pressurized boost air (compressor -> intercooler -> diesel throttle shutter -> intake manifold), shifting cooler after the intercooler and showing vacuum tint if the throttle shutter chokes to 89%.
  - **Bright Green:** High-pressure diesel fuel (tank/filter -> HP pump + SCV -> common rail -> piezo injectors + 5th exhaust injector feed), with line pulse/thickness reflecting rail pressure stability.
  - **Yellow -> White/Red Flash:** In-cylinder compression heating and combustion event (dimming, delaying, or flickering on misfire/compression/fuel faults).
  - **Purple:** Recirculated exhaust gas (exhaust manifold -> water-cooled EGR cooler -> EGR valve -> intake mixing), visibly choked to a thin trickle when `egrPassageClogRatio` is high even while the valve is commanded open.
  - **Dark Red / Gray:** Post-combustion exhaust gas (exhaust manifold -> VNT turbine -> 5th exhaust injector -> DPNR catalyst -> tailpipe), visually slowing and glowing when backpressure/clogging increases, plus animated thermal glow at `B1S1` vs `B1S2` during regeneration.
  - **Cyan / Gold (Electrical Bus):** Alternator -> Battery -> ECU/Sensors power lines, turning flashing red when charging voltage drops below `13.5 V` (`12.1 V` fault).
- **Visual Fault Manifestations:**
  - Active faulty components pulse with a high-contrast red wireframe outline; confirmed healthy components can optionally display a subtle green "Verified Healthy" badge in the real-case diagnostic mode.
  - Boost leaks emit escaping orange particle plumes directly from the leaking hose/joint with reduced downstream particle density.
  - Sticking SCV / air in fuel causes visible pulsing in the rail, bubbles/gaps in the low-pressure line, and uneven injector spray cones.
  - Blocked `Pipe No.1` shows a solid dark carbon plug inside the upstream pressure tap with red negative-pressure warning markers (`-2.71 kPa`) at the differential pressure sensor.
  - Clogged EGR passage shows dark carbon crust inside the EGR port/intake manifold with the throttle butterfly shut to `89%` and purple particles backing up.

---

## Tech Stack & Strict Architectural Rules
- **Stack:** `Vite` + `React` + `TypeScript` + `Three.js` (`@react-three/fiber`, `@react-three/drei`) + `Zustand` + smooth real-time HTML5 Canvas oscilloscope charts (avoid heavy charting libraries that drop FPS at 60Hz).
- **Strict Separation of Concerns:**
  1. `src/engine/` — Pure TypeScript physics, kinematics, thermodynamics, Techstream CSV parser, and fault-modeling engine. Zero React or Three.js dependencies.
  2. `src/data/` — Static engine metadata, `partsManifest.ts` (teardown order, explode vectors, descriptions, symptom mapping), and `faultPresets.ts` (including the flagship **"My Avensis Real Case"** preset).
  3. `src/scene/` — Modular R3F 3D wireframe subsystems, cutaway clipping plane controller, flow particle systems, TSB diagnostic test visualizers, and micro-detail cutaway views.
  4. `src/ui/` — Clean dark engineering HUD (Controls, Live ECU Telemetry Oscilloscope, Teardown Panel, Fault Presets, TSB Interactive Test Panel, JSON Scenario Loader, Techstream CSV Player, Step-by-Step Diagnostic Narrator, Part Inspector Card).

---

## Execution Protocol (Follow Strictly Phase by Phase)
Do NOT skip research or try to dump the entire app in one unverified pass. Complete each phase thoroughly, verify your work, and proceed sequentially through all phases.

### Phase 1: Deep Web Research & Technical Specification (`docs/2ad-fhv-reference.md`)
Search and verify accurate technical specifications for the **Toyota 2AD-FHV (2.2 D-CAT)** engine and document everything in `docs/2ad-fhv-reference.md`:
- **Mechanical Architecture:** 2,231 cc inline-4, aluminum block and 16-valve DOHC aluminum cylinder head, 86.0 mm bore × 96.0 mm stroke, 15.8:1 / 15.7:1 compression ratio (verify exact FHV vs FTV difference), 1-3-4-2 firing order, timing chain drive, roller rockers with hydraulic lash adjusters, twin balance shafts.
- **Air & Turbo System:** Air cleaner -> hot-wire MAF sensor -> Variable Nozzle Turbocharger (VNT) compressor -> intercooler -> intake shutter / diesel throttle valve -> intake manifold & swirl/port flow.
- **Fuel System (Denso Common Rail):** Fuel tank & filter (note air-ingress vulnerability) -> Denso high-pressure supply pump with Suction Control Valve (SCV) -> common rail with fuel rail pressure (FRP) sensor & pressure limiter -> 4× Denso Piezo injectors (explain piezo stack, control chamber, 3-way valve, needle lift, and multi-stage pilot/main/post injection).
- **Exhaust, EGR & D-CAT System:** Exhaust manifold -> water-cooled EGR cooler + electric EGR valve -> VNT turbine & actuator vanes -> 5th exhaust-port fuel injector -> DPNR (Diesel Particulate-NOx Reduction) catalyst -> differential pressure sensor + `Pipe No.1` / `Pipe No.2` (document Toyota TSB `EG-0170T-0311-EN` pre-June 2007 narrow-pipe soot blockage & `< 1.4` 5th-injector FB threshold & `49–60 g/s` MAF spec at 3,000 RPM no-load EGR open), exhaust gas temperature sensors (`B1S1` inlet & `B1S2` outlet), and A/F sensor.
- **Electrical / Charging System:** Alternator, battery voltage normal range (`12.4–12.6 V` engine off, `13.8–14.4 V` running), and how undervoltage (`12.1 V`) affects ECU sensors & immobilizer (`B2799`).
- **Sensor & Diagnostic Matrix:** Document normal idle vs. load ranges for RPM, Battery Voltage (V), MAF (g/s), MAP/Boost (kPa), Target vs. Actual Rail Pressure (MPa), Injector Feedback/Correction (mm³/st), Target EGR Position (%), EGR Lift Sensor Volt %, Diesel Throttle Position (%), DPF Differential Pressure (kPa), Exhaust Temp `B1S1` / `B1S2` (°C), and `Exhaust Fuel Addition FB`.
- **Fault Library (At least 12 verified 2AD-FHV fault scenarios):**
  0. **FLAGSHIP PRESET — "My Avensis Real Case (Dec 2026: P2002 + P0400 + B2799 + 12.1V)"** combining: Alternator failure (`12.1 V`), Blocked `Pipe No.1` + Drifted Diff Pressure Sensor (`-0.83 kPa` at 0 RPM, `-2.71 kPa` under load, aborted regen `576°C -> 522°C`, `Exhaust Fuel Addition FB = 1.26` OK), Clogged EGR Passage + `>3 mm` Manifold Soot (`P0400`, EGR open `89.8%`, Throttle closed `89%`, `MAP 95 kPa`), `B2799` Immobiliser warning, while 4 main injectors, pump, turbo & coolant remain **Verified Healthy**.
  1. Intercooler / Boost Hose Leak (`P0299` / turbo whine + high MAF vs low MAP)
  2. Sticking SCV Valve (cold-start idle RPM hunting, stalling, rail pressure oscillation)
  3. Air Ingress in Fuel Supply Line / Filter (hard start, unstable idle, stalling)
  4. EGR Valve Stuck Open (`P0400` / low MAF, smoky/weak combustion, stalling)
  5. EGR Passage & Intake Manifold Carbon Clog (`P0400` / motor healthy, throttle chokes to 89%, MAP drops to vacuum)
  6. Pre-June 2007 Blocked DPF `Pipe No.1` & Faulty Diff Pressure Sensor (`P2002` / negative kPa, aborted regen, healthy DPNR core — TSB `EG-0170T-0311-EN`)
  7. Truly Clogged DPNR Catalyst (`P2002` / very high positive differential pressure, sluggish turbo spool, high backpressure)
  8. Large Fuel Rail Leak (`P0093` / actual rail pressure collapsing below target)
  9. Piezo Injector Clog or Excessive Leak-Off (high ±mm³/st correction on one cylinder, rough idle/knock)
  10. VNT Turbo Vanes Stuck (overboost or underboost across RPM range)
  11. 5th Exhaust Injector Clogged (`Exhaust Fuel Addition FB > 1.4` / failed DPNR regeneration)
  12. Alternator / Charging Failure (`12.1 V` running + secondary `B2799` / sensor drift)
  13. Single-Cylinder Compression Loss (weak compression flash, uneven crank speed/RPM dip)

### Phase 2: Architecture Plan & Core Simulation Engine (`docs/architecture.md` + `src/engine/`)
1. Write `docs/architecture.md` detailing the folder layout, state store shape, coordinate convention (right-handed Y-up, engine crankshaft along X or Z axis—enforce consistently across all parts), teardown sequence, JSON scenario schema, and Techstream CSV parser specification.
2. Scaffold the `Vite + React + TypeScript` project and install dependencies.
3. Build `src/engine/kinematics.ts`:
   - Exact slider-crank piston displacement over a full $720^\circ$ 4-stroke cycle:
     $$y(\theta) = r \cos(\theta) + \sqrt{l^2 - r^2 \sin^2(\theta)}$$
   - Sync all 4 cylinders using firing order **1-3-4-2** (crank phases $0^\circ, 180^\circ, 540^\circ, 360^\circ$ across $720^\circ$).
   - Drive intake and exhaust camshafts at $0.5\times$ crank speed with realistic lift curves for all 16 valves.
   - Include a slow-motion / time-scale multiplier (`0.01x` to `1.0x` and single-degree crank step mode).
4. Build `src/engine/simulation.ts`:
   - Accept user controls (`targetRpm`, `throttle`, `engineTempC`, `coldStartMode`, `dpnrRegenActive`, `tsbHosesDisconnected`, `tsbPluggedHoseRegenTest`) and a normalized `FaultState` object:
     ```ts
     export interface FaultState {
       boostLeakRatio: number;             // 0..1
       scvSticking: number;                // 0..1
       airInFuelLine: number;              // 0..1
       egrStuckOpen: number;               // 0..1
       egrPassageClogRatio: number;        // 0..1 (P0400 soot blockage while motor works)
       intakeManifoldSootMm: number;       // 0..8 mm (>3 mm restricts MAF per TSB)
       vntVaneStuckPosition: number | null;// null or 0..1
       dpnrClogRatio: number;              // 0..1 (true DPNR core blockage)
       diffPressurePipe1Clog: number;      // 0..1 (TSB EG-0170T-0311-EN Pipe No.1 plug)
       diffPressureSensorOffsetKpa: number;// e.g. -0.83 kPa zero-point drift
       diffPressureHosesSwapped: boolean;  // inverted hose test
       railLeakRatio: number;              // 0..1
       fifthInjectorFault: number;         // 0..1 (pushes Exhaust Fuel Addition FB > 1.4)
       alternatorFailure: number;          // 0..1 (drops running voltage toward 12.1V)
       injectorFaults: [number, number, number, number];
       compressionLoss: [number, number, number, number];
     }
     ```
   - Compute realistic 60Hz telemetry: `rpm`, `batteryVoltageV`, `mafGs`, `mapKpa`, `targetRailPressureMpa`, `actualRailPressureMpa`, `injectorCorrections: [n,n,n,n]`, `targetEgrPct`, `egrLiftSensorVoltPct`, `actualThrottlePct`, `vntVanePct`, `dpfDiffPressureKpa`, `exhaustTempB1S1C`, `exhaustTempB1S2C`, `exhaustFuelAdditionFb`, `dpfPmBlockStatus`, `activeDtcs`, and per-cylinder combustion quality.
   - Ensure physics accurately models:
     - Blocked `Pipe No.1` + sensor offset producing negative `dpfDiffPressureKpa` (`-0.83 kPa` at 0 RPM, `-2.71 kPa` under load) and aborting regen (`B1S1 ~576°C`, `B1S2 ~522°C`, `P2002`).
     - Enabling `tsbPluggedHoseRegenTest` (Step 9B M8 bolts) allowing a healthy DPNR to reach `+600°C` and complete regeneration normally.
     - High `egrPassageClogRatio` causing ECU to drive `targetEgrPct` up to `89.8%` and `actualThrottlePct` up to `89%` (pulling `MAP` down to `94–95 kPa`), triggering `P0400`.
     - `alternatorFailure = 1` holding `batteryVoltageV` at `12.1–12.3 V` regardless of RPM.
5. Build `src/engine/techstreamCsvParser.ts`:
   - Parse real **Toyota Techstream `.CSV` exports** (tab-delimited, European comma decimals like `80,92`, multiple sections: `DTC Information`, `Freeze Frame Data`, `Monitor`, and `Tester Snapshot Data` rows with `Sample Time`, `Coolant Temp`, `Engine Speed`, `MAF`, `MAP`, `Target EGR Position`, `Actual Throttle Position`, `EGR Close Lrn. Val.`, `Exhaust Temperature B1S1`, `Exhaust Temperature B1S2`, `DPNR/DPF Status Reju(PM)`, `Exhaust Fuel Addition FB`).
   - Support playing back parsed Freeze Frame snapshots AND scrubbing/playing back the live `Tester Snapshot Data` timeline directly on the 3D engine!
6. Define a strict TypeScript schema & validator for the **External JSON Fault Scenario Bridge** (`DiagnosticScenarioJSON`) including an example JSON template for the owner's real Avensis case.

### Phase 3: Modular 3D Wireframe Engine & Animated Flows (`src/scene/`)
Build every subsystem cleanly in its own component using shared dimensional constants:
- `MechanicalSubsystem.tsx`: Engine block wireframe with 4 bore sleeves, cylinder head, crankshaft with counterweights & throws, 4 connecting rods & pistons (with piston bowl geometry), timing chain loop, twin camshafts with lobes, 16 valves + springs, balance shafts, flywheel, plus **belt-driven Alternator & Battery/Charging Bus**.
- `IntakeTurboSubsystem.tsx`: Airbox/filter, MAF housing, VNT compressor housing + spinning impeller, animated intercooler core, **animated Diesel Throttle Shutter valve** (visually closing to `89%` during `P0400` idle!), intake manifold runners (showing internal carbon soot crust when `intakeManifoldSootMm > 3`).
- `FuelSubsystem.tsx`: Low-pressure supply line & filter, Denso HP pump with SCV body, common rail tube + FRP sensor, 4 high-pressure pipes, 4 Denso Piezo injectors with animated pilot/main spray cones synced to crank angle.
- `ExhaustDCATSubsystem.tsx`: Exhaust manifold runners, water-cooled EGR cooler + electric EGR valve (showing internal passage carbon restriction vs. valve pintle motion), VNT turbine housing + animated variable vane ring, 5th exhaust port injector (dosing spray during regen), DPNR catalyst housing with internal honeycomb wireframe, **`EGT Sensor B1S1` (inlet) & `B1S2` (outlet)** with live temperature heat-glow, and **`DPF Differential Pressure Sensor` + `Pipe No.1` (upstream) & `Pipe No.2` (downstream)** with animated soot plug, hose-disconnect pulsation visual, and M8-bolt Step 9B visual.
- `FlowEffects.tsx`: High-performance `InstancedMesh` particle streams following spline paths (`THREE.CatmullRomCurve3`) dynamically modulated by `simulation.ts` outputs.
- **Cutaway & Visibility Controls:** Interactive 3D clipping plane slider (X/Y/Z axis) + Subsystem visibility toggles (All, Mechanical & Charging, Air & Turbo, Fuel & Piezo, Exhaust / EGR / D-CAT, X-Ray Mode).
- **Micro-Detail Cutaway Modal/Inset:** Clicking the Denso Piezo Injector, VNT Turbo, OR **DPF Differential Pressure Sensor (`Pipe No.1` blockage physics)** opens an interactive micro-cutaway explainer.

### Phase 4: Interactive Step-by-Step Teardown & Part Inspector (`src/data/partsManifest.ts`)
- Assign every major component (including `alternator`, `dpf_diff_pressure_sensor`, `dpf_pipe_no1`, `dpf_pipe_no2`, `egt_b1s1`, `egt_b1s2`, `fifth_injector`, `egr_valve`, `egr_cooler`, `diesel_throttle`, `intake_manifold`, `maf_sensor`, `piezo_injectors`, `hp_pump_scv`, `vnt_turbo`, `dpnr_catalyst`, etc.) a unique `id`, `name`, `subsystem`, `teardownOrder`, `explodeVector`, `functionSummary`, `faultSymptoms`, `relatedSensors`, and `repairGuidance`.
- Master Teardown Slider (`0%–100%`) + "Auto-Step Disassemble / Reassemble" + clickable Part Inspector Card showing real-time telemetry and repair tips.

### Phase 5: Diagnostic HUD, Live Telemetry, TSB Lab & Techstream CSV Player (`src/ui/`)
Design a crisp, uncluttered dark engineering interface:
- **Top Bar:** Engine status badge (Normal / Fault Active / Charging Alert / Stalled), Active DTC pills (`P2002`, `P0400`, `B2799`), Play/Pause, Crank Angle (`0°–720°` with stroke badges), Time-Scale slider, Camera Presets (`Overview`, `Charging`, `Intake/EGR`, `Fuel/Piezo`, `Cylinders`, `DPNR & Diff Sensor`), and Cutaway Plane toggle.
- **Left Panel (Controls, Teardown & TSB Diagnostic Lab):**
  - Engine Controls: RPM, Throttle/Load, Engine Temp, Cold-Start, DPNR Regen.
  - **TSB `EG-0170T-0311-EN` Interactive Test Bench:** Buttons for *"Idle Hose Pulsation & Sensor Zero Test"* and *"Step 9B: M8-Bolt Plugged-Hose Forced Regen Test"* with instant Pass/Fail diagnosis readout.
  - Teardown Slider + Subsystem Filter checkboxes.
- **Right Panel (Virtual ECU, Presets, CSV Player & Narrator):**
  - **Live 60fps Oscilloscope Graphs:**
    1. RPM & **Battery Voltage (V)** (red warning line `< 13.5 V`)
    2. Target vs. Actual Rail Pressure (MPa) & Per-Cylinder Injector Corrections (`mm³/st`)
    3. MAF (`g/s`) vs. MAP (`kPa`) + EGR Target (`%`) & Diesel Throttle (`%`)
    4. **DPF Differential Pressure (`kPa`, highlighting negative anomalies!) & Exhaust Temp `B1S1` vs `B1S2` (`°C`)** + `Exhaust Fuel Addition FB` gauge (green `< 1.4` TSB OK!)
  - **Fault Presets Selector** with **"My Avensis Real Case (Dec 2026)"** pinned at the top, showing a clear **"Healthy vs. Faulty" checklist** + manual fault sliders.
  - **Step-by-Step Repair & Cause-Effect Narrator** (Prev/Next step) that moves the camera to: (1) Alternator `12.1V`, (2) DPF Diff Pressure Sensor & `Pipe No.1` (`-0.83 / -2.71 kPa`), (3) EGR Passage & `89%` Throttle Choke (`P0400`), (4) Healthy 4× Piezo Injectors & Turbo verification, (5) Step-by-step repair sequence.
  - **JSON Scenario Loader Tab** + **Techstream CSV File Importer & Playback Scrubber** (drag-and-drop real `.CSV` logs with Play/Pause/Scrub).

### Phase 6: Build, Runtime & Visual Browser Verification
- Run `npx tsc --noEmit` and `npm run build` — resolve all TypeScript and bundling issues.
- Start the dev server and open the running app in your browser tool.
- Verify zero console errors, zero WebGL warnings, and smooth frame rates.
- Capture and visually inspect screenshots across at least 5 states:
  1. Default assembled healthy running state.
  2. **"My Avensis Real Case (Dec 2026)"** active — verifying red alternator `12.1V` alert, blocked `Pipe No.1` with negative `-2.7 kPa` differential pressure, choked EGR + `89%` closed throttle, and green healthy injectors.
  3. **TSB Step 9B Plugged-Hose Test** showing DPNR reaching `+600°C` healthy regen.
  4. Active cutaway view zoomed into the 4 cylinders showing piston/valve timing and combustion.
  5. Mid-teardown (50%) and full-teardown (100%) states verifying clean geometry and alignment.
- Fix any visual, alignment, or UX defects discovered during inspection and re-verify before presenting the final result.
