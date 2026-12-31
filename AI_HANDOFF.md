# AI Handoff Guide — Toyota Avensis T25 2AD-FHV 3D Simulator

> **Read this file first** when continuing development on a new computer or with a new AI model (Claude, GPT, Gemini, Cursor, Codex, etc.). It contains the exact domain context, architecture rules, coordinate conventions, and real-vehicle diagnostic truths so you do not have to rediscover them.

---

## 1. Mission & Owner Context

- **Vehicle:** LHD **Toyota Avensis T25 Station Wagon (ADT251, 2006–2007 pre-June 2007 `0604–0706` facelift)**, **2AD-FHV (2.2 D-CAT, 177 PS / 400 Nm)** diesel engine, **EA60 6-speed manual transaxle (FWD)**.
- **User's Language:** Azerbaijani (`az`) for UI labels/explanations and user conversation; technical terms/OEM codes/Techstream PID names stay in standard English.
- **Primary Goals:**
  1. Visually explain every mechanical & fluid/gas component from air intake snorkel to rear chrome tailpipe (and full FWD drivetrain/chassis + optional open-hood T25 Wagon body) with **realistic sculpted CAD geometry** (no primitive boxes or cartoon flow bubbles).
  2. Faithfully simulate and explain the owner's **real Toyota Techstream Freeze Frame & Live Data** (**"My Avensis Real Case Dec 2026"**) alongside realistic driving physics (ignition startup, cold warm-up, gas/clutch/brake/6MT, stall).

---

## 2. Verified Real-Vehicle Diagnostic Baseline ("My Avensis Real Case Dec 2026")

All diagnostic logic in `src/engine/simulation.ts`, `src/data/faultPresets.ts`, and `src/data/narratorSteps.ts` reflects these real Techstream captures (see `docs/2ad-fhv-reference.md` and `docs/my-avensis-techstream-datalist.md`):

1. **Priority #1 — Hidden Alternator / Charging Failure (`NO DTC` + `B2799`):**
   - Battery voltage drops `12.2 → 12.3 → 12.2 → 12.1 V` running at `2,600 RPM` (spec `13.8–14.4 V`), causing secondary `B2799` Immobiliser communication errors without setting a charging DTC.
2. **Priority #2 — `P2002` (TSB `EG-0170T-0311-EN`):**
   - Pre-June 2007 narrow upstream **`Pipe No.1`** is carbon-plugged AND the DPF Differential Pressure Sensor (`89480-20030`) drifted to **`-0.829 kPa` at `0 RPM`** (`-2.708 kPa` under load).
   - This false negative `ΔP` aborts DPNR regeneration early at **`EGT B1S2 = 522°C`**.
   - **5th Exhaust Injector is HEALTHY** (`Exhaust Fuel Addition FB = 1.14–1.26 < 1.40` TSB spec).
   - **TSB Step 9B (M8-bolt plugged-hose forced regen)** proves the DPNR core climbs cleanly past **`600°C`**.
3. **Priority #3 — `P0400` (EGR Passage & Intake Manifold Carbon Clog):**
   - Electric EGR motor & lift sensor are healthy (`EGR Close Learn Val = 3.93–3.94 V`, `OK`).
   - Heavy soot (`>3 mm`) blocks the EGR passage/manifold, causing the ECU at idle to command `Target EGR Position = 89.8%`, slam `Actual Throttle Position = 89%` closed, and pull `MAP` down to `94–95 kPa` vacuum.
4. **Confirmed Healthy Core Systems (Do NOT mark faulty in Real Case):**
   - 4× Denso G2P Piezo Injectors (`-0.2 / -0.2 / +0.4 / -0.4 mm³/st`, spec `±3.0`)
   - Denso HP3 Supply Pump & SCV (`99–111 MPa`, `1356–1406 mA`)
   - IHI RHF5V (VB13/VB15) Water-Cooled VNT Turbocharger (`188–207 kPa MAP`, `81–104 g/s MAF`)
   - Cooling System & `82°C` Thermostat (`89°C` steady)
   - 5th Exhaust Injector (`FB = 1.14–1.26 < 1.4`)

> **Important rule when suggesting Live Data tests:** Use **ONLY** the exact 117 Techstream parameter names listed in [`docs/my-avensis-techstream-datalist.md`](./docs/my-avensis-techstream-datalist.md) (e.g., `MAF` in `gm/sec`, `Fuel Press` in `kPag`, `DPF Differential Pressure` in `kPa`).

---

## 3. Codebase Map & Separation of Concerns

### Pure Physics & Data (`src/engine/` — ZERO React/Three.js imports)
- `src/engine/types.ts` — `FaultState`, `EngineControls`, `TelemetryFrame`, `CylinderKinematics`, `GearSelection`, `IgnitionState`.
- `src/engine/kinematics.ts` — Exact `720°` slider-crank (`r = 48 mm`, `l = 152 mm`), `1-3-4-2` firing order, DOHC 16V valve lift & cam lobe angles, EA60 twin-output-shaft gear ratios.
- `src/engine/simulation.ts` — 60 Hz coupled thermodynamics, 3-stage startup (`glow_preheat` → `cranking` → `running`), LuK clutch bite & engine stall, 8-zone thermal warmup (`thermostatOpenPct`, `radiatorTempC`, `oilTempC`, `cylinderWallTempC`, `exhaustManifoldTempC`, `brakeRotorTempC`), ECU control loops, TSB active tests, and DTC engine.
- `src/engine/liveState.ts` — Mutable `liveSim` singleton updated at 60 FPS inside R3F `useFrame` so high-frequency 3D animations and Canvas oscilloscopes run smoothly **without triggering React re-renders**.
- `src/engine/engineAudio.ts` — Procedural Web Audio API synthesizer (inline-4 diesel firing rumble, piezo clatter, VNT turbo spool whistle, starter cranking chug, boost leak hiss).
- `src/engine/techstreamCsvParser.ts` — Parses real European-decimal (comma) Toyota Techstream `.CSV` logs for live 3D playback.
- `src/engine/scenarioValidator.ts` — Strict JSON scenario import/export bridge.

### Static Factory Data (`src/data/`)
- `src/data/dimensions.ts` — **Single source of truth** for all 1:100 mm coordinates (`POS`), chassis geometry (`WHEELBASE = 27.0`, `TRACK_HALF = 7.58`, `TIRE_RADIUS = 3.16`, `GROUND_Y = -3.71`), and all 14 `CAMERA_PRESETS`.
- `src/data/partsManifest.ts` — 30+ inspectable components with OEM codes, subsystem IDs, teardown order (`1..10`), explode vectors, and repair notes.
- `src/data/faultPresets.ts` — Flagship `my-avensis-real-case` + 12 additional 2AD-FHV fault scenarios.
- `src/data/narratorSteps.ts` — 5-step guided Real Avensis diagnostic walkthrough.

### 3D Scene & Procedural CAD (`src/scene/`)
- `src/scene/EngineScene.tsx` — R3F `<Canvas>`, Studio HDRI `<Environment>` with `<Lightformer>` softboxes, ACES Filmic tone mapping, smooth `CameraRig`, engine-mount stall shudder, and 3D cutaway clipping plane.
- `src/scene/SculptedGeometries.ts` — Procedural Three.js CAD builders (stepped block, DOHC head, twin-cam valve cover, oil sump, omega-bowl diesel piston, forged I-beam conrod, counterweighted crank webs, 48T/10T/EA60/42T toothed gears, spiral turbo volute, 5-twin-spoke Avensis alloy rim, radial tire, ribbed CV boots, flat 6PK serpentine belt, tapered DPNR/DOC/resonator canisters, aerodynamic teardrop flow streaks).
- `src/scene/avensisBodyBuilder.ts` & `src/scene/AvensisWagonBody.tsx` — 1:1 sculpted 2006–2008 Avensis T25 Facelift Wagon shell built from 14 real reference photos (propped-open V-creased hood, wheel-arch cutouts, twin-barrel projector headlights, vertical 2-circle wagon taillights, chrome V-grille + Toyota emblem, roof rails).
- `src/scene/MechanicalSubsystem.tsx` — Block, bore sleeves, rotating assembly, 48T flywheel + animated 10T Starter Bendix, 16V DOHC valvetrain, 4× glowing ceramic glow plugs + busbar, MLS gasket, dual timing chains, 6PK belt + pulleys, 9 clean engine-bay sensors, alternator, 12V battery + B31 sensor.
- `src/scene/IntakeTurboSubsystem.tsx` — Cold-air snorkel, airbox, MAF, corrugated pre-turbo duct + PCV hose, VNT compressor, under-sump hot charge pipe, front intercooler, cold pipe, animated diesel throttle shutter, intake manifold + soot crust.
- `src/scene/FuelSubsystem.tsx` — Rear 60 L saddle tank + left (+X) filler neck, underbody lines, firewall fuel filter + primer, intake-cam-driven Denso HP3 pump + SCV, Common Rail + FRP, 4× Piezo injectors + live spray cones + return rail.
- `src/scene/ExhaustDCATSubsystem.tsx` — 4-to-1 exhaust manifold, VNT turbine + 8 variable vanes + vacuum actuator, EGR cooler + stainless pipe + animated EGR valve, **5th injector seated on Cyl #4 exhaust port boss** spraying inside the #4 runner, DPNR + glowing honeycomb, EGT B1S1/B1S2, Diff Sensor + Pipe No.1/No.2 + TSB M8 bolts, DOC, resonator, over-axle pipe, rear oval muffler, chrome tailpipe.
- `src/scene/CoolingSubsystem.tsx` — Front radiator + 2 spinning fans, A/C condenser, expansion tank, `-X` thermostat & water pump, EGR/turbo/heater coolant loop.
- `src/scene/LubricationAndDrivetrainSubsystem.tsx` — Oil sump, oil pump/pickup, 4× piston cooling jets, oil cooler/filter, PAS reservoir, yellow dipstick, semi-transparent EA60 6MT with animated LuK clutch/CSC, sliding synchros, toothed gears, 42T diff + spider bevels, 2-piece right intermediate shaft + left CV half-shaft, rotating front wheels.
- `src/scene/ChassisSubsystem.tsx` — Front & rear hydroformed subframes, wishbones, MacPherson struts, steering rack/column/wheel, rear double-wishbone + free-rolling FWD rear wheels, handbrake cables, ABS/VSC actuator + 4 brake lines.
- `src/scene/FlowEffects.tsx` — Instanced laminar aerodynamic teardrop streaks locked to pipe curve tangents (replaces sphere bubbles).
- `src/scene/WireframeHelpers.tsx` — `WireMesh` (translucent shaded PBR + subtle `EdgesGeometry` contours + FLIR Ironbow thermal ramp + ghost-dim isolation) and `PartGroup` (explode/teardown + click-to-inspect).
- `src/scene/MicroCutawayModal.tsx` — High-detail interactive cutaways (Piezo Injector, VNT Turbo, DPF Diff Sensor Pipe No.1).

### UI & Controls (`src/ui/` & `src/store/`)
- `src/store/useSimulatorStore.ts` — Zustand store coordinating controls, faults, visibility, teardown, cutaway, thermal view, camera presets, CSV playback, and narrator state.
- `src/ui/DrivingCockpitOverlay.tsx` — Full-screen landscape driving HUD (analog tachometer, 6MT shifter, multi-touch analog Clutch with `TUTMA` bite zone + Lock, Brake, Gas + Lock, Start/Stop, Settings drawer with `0.02×–1.00×` speed slider).
- `src/ui/TopBar.tsx`, `src/ui/LeftPanel.tsx`, `src/ui/RightPanel.tsx`, `src/ui/OscilloscopePanel.tsx`, `src/ui/PartInspectorCard.tsx`, `src/ui/ViewportQuickDock.tsx` — Desktop engineering workstation UI.

---

## 4. Strict 3D Coordinate System & Engineering Invariants

**NEVER break these conventions when adding or moving parts:**

- **Scale:** `1 scene unit = 100 mm = 0.1 m`, Right-Handed Y-Up.
- **Origin `(0, 0, 0)`:** Crankshaft centerline midway between Cylinder #2 and Cylinder #3 (`CYLINDER_X = [-1.44, -0.48, +0.48, +1.44]`).
- **`+Z` = Front of Car** (Bumper `+7.8`, Condenser `+4.92`, Radiator `+4.35`, Intercooler `+3.65`, Intake Manifold `+1.18`).
- **`-Z` = Rear of Car** (Exhaust/Turbo `-1.92`, DPNR `-3.95`, DOC `-8.2`, Resonator `-16.8`, 60L Tank `-22.8`, Rear Axle `-27.55`, Rear Muffler `-32.4`, Tailpipe `-35.6`).
- **`+X` = LHD Driver Side / Left of Car** (EA60 Gearbox, Battery, Airbox, MAF, Fuel Filter, HP3 Pump, 5th Injector on Cyl #4, Brake Booster, ABS, Fuel Filler Flap).
- **`-X` = LHD Passenger Side / Right of Car** (Timing Chains, 6PK Belt Plane at `X = -2.60`, Alternator, Water Pump, Thermostat, PAS Pump/Reservoir, A/C Compressor, EGR Valve, Diesel Throttle).
- **Performance rule:** Keep 60 FPS animations inside `useFrame` reading `liveSim` directly — do **not** call Zustand `setState` every frame for piston/crank/wheel angles.
- **Visual rule:** Avoid loose wiring harnesses (keep sensor bodies clean), ensure pipes connect cleanly with end fittings (`PipeEndFittings`) without clipping through the block/belts, and always keep outer housings translucent enough (`fillOpacity <= 0.16`) to reveal internal moving pistons/gears.

---

## 5. Development Commands

```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server on :5173 (LAN accessible)
npm run build        # Strict TypeScript check (tsc -b) + Vite production build
npm run preview      # Preview built dist/ on :5173
```

---

## 6. Reference Documentation Inside `docs/`

- `docs/2ad-fhv-reference.md` — Factory specs, TSB `EG-0170T-0311-EN`, real Avensis Freeze Frame data.
- `docs/2ad-fhv-master-encyclopedia.md` & `docs/Toyota-Avensis-T25-2AD-FHV-Master-Book.pdf` — Complete 83-page compiled technical encyclopedia (Edition 2.0, 148 images).
- `docs/my-avensis-techstream-datalist.md` — Exact 117 Techstream PIDs from the owner's car.
- `docs/avensis-t25-3d-spatial-blueprint.md` & `docs/avensis-t25-dcat-bay-locations.md` — Verified engine-bay spatial layout.
- `docs/avensis-t25-oem-tsb-recalls-forums.md`, `docs/forum-knowledge-base.md`, `docs/avensis-t25-exhaustive-youtube-archive.md` — Forum, OEM/TSB, and deep YouTube teardown findings.
- `docs/youtube-mega-catalog-all-videos.md` — Exhaustive 100% zero-cap catalog of **563 fully extracted** `2AD-FHV / 2AD-FTV / Avensis T25 / D-CAT` mechanical/diagnostic & OEM training videos (including Toyota AD Series Training `EJK3mGRQ5dI`, discovered from **15,148** scanned YouTube + RuTube videos across **102 channels**, 272 multilingual/OEM/typo/historical `2007–2026`/playlist/shorts/watch-next-graph queries, **Filmot.org spoken-transcript search**, and **132 captured transcripts**).
- `docs/reference-media/INDEX.md` — Master index of **1,652** real HD teardown photos & OEM training slides (`youtube-mega-archive/` [1,473 frames] + `youtube-deep-2ad-fhv/` + `youtube-exhaustive/`), NCF288E/RM01N3E diagrams, and EWD pages.

---

## Latest 2026-12-27 Multi-Platform Ecosystem & Handoff

All simulation editions on this machine are synced to GitHub under `@Eleutherios0`:

1. **Web 3D + Capacitor Android (`Eleutherios0/avensis-2ad-fhv-simulator`)** — This repository:
   - Interactive React + Three.js 2AD-FHV 2.2 D-CAT engine & chassis cutaway simulator, realistic physics/thermal/damage (`Money Shift`, clutch burn, brake fade, overheat), procedural diesel audio, landscape mobile HUD menus, "Problemim" real `99-KG-680` diagnostic + OEM parts panel, `blender-1to1/` CAD scripts, full `docs/` + `docs/techstream-captures-2026-12/` raw Techstream `.CSV`/`.TSE` captures.
   - Pre-built APK attached to GitHub Releases (`Avensis-2AD-FHV-3D.apk`).
2. **Godot 4.8 Vulkan 1.3 + Jolt 3D AAA Open-World X-Ray Simulator (`Eleutherios0/avensis-aaa-godot`, private)**
   - Real 1:1 studio Toyota Avensis Estate MK2 Facelift (`AZ 99-KG-680`, Toyota `8S6` Deep Dark Blue Mica), 120Hz Jolt 3D physics, animated 3D MacPherson/multi-link X-Ray suspension rig, 44.1 kHz studio DSP diesel/turbo/tire/bump WAVs, 700×700m open-world map with Poly Haven 2K PBR + 4K HDRIs + 3D architectural buildings, 12-stage headless verification (`tests/verify_sim.gd`), and signed `Avensis-99KG680-AAA-v2.3-120FPS.apk` (383 MB) on GitHub Releases.
3. **Kotlin + OpenGL ES 3.0 Native Android (`Eleutherios0/avensis-native-android`, private)**
   - Custom Kotlin/GLES30 120Hz native Android engine, Blender procedural pipeline, and `legacy-v1-prototype/`, with compiled APKs on GitHub Releases.
