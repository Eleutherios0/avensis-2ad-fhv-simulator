# Architecture Plan — Toyota 2AD-FHV 3D Wireframe Engine & Diagnostic Simulator

## 1. Folder Structure & Separation of Concerns

```text
avens sm/
├── docs/
│   ├── 2ad-fhv-reference.md       # Verified 2AD-FHV specs, TSB EG-0170T-0311-EN, real Avensis baseline
│   └── architecture.md            # This architecture document
├── src/
│   ├── engine/                    # PURE TypeScript — ZERO React or Three.js dependencies
│   │   ├── types.ts               # FaultState, EngineControls, TelemetryFrame, DiagnosticScenarioJSON
│   │   ├── kinematics.ts          # Exact 720° slider-crank, 1-3-4-2 firing, DOHC 16V lift curves, balance shafts
│   │   ├── simulation.ts          # 60Hz thermodynamics, fluid flow, ECU control loops, TSB tests, DTC engine
│   │   ├── techstreamCsvParser.ts # Native Toyota Techstream tab-delimited CSV parser (EU comma decimals)
│   │   └── scenarioValidator.ts   # Strict JSON fault scenario validator + real Avensis JSON template
│   ├── data/                      # Static metadata, presets, parts manifest, narrator scripts
│   │   ├── dimensions.ts          # Shared 3D coordinate & dimension constants (mm-scaled to meters/scene units)
│   │   ├── partsManifest.ts       # 26+ engine components, teardown order, explode vectors, repair guidance
│   │   ├── faultPresets.ts        # Flagship "My Avensis Real Case" + 13 verified 2AD-FHV fault scenarios
│   │   └── narratorSteps.ts       # Step-by-step diagnostic & repair narrator with camera targets
│   ├── store/
│   │   └── useSimulatorStore.ts   # Zustand global state (controls, faults, telemetry history, UI, CSV playback)
│   ├── scene/                     # Modular React Three Fiber 3D wireframe subsystems
│   │   ├── EngineScene.tsx        # Canvas, camera rig, lighting, clipping plane manager, OrbitControls
│   │   ├── WireframeHelpers.tsx   # Reusable CAD wireframe primitives (EdgesGeometry + ghost translucent mesh)
│   │   ├── MechanicalSubsystem.tsx    # Block, bores, head, crank, rods, pistons, cams, 16 valves, chain, balance shafts, alternator/battery bus
│   │   ├── IntakeTurboSubsystem.tsx   # Airbox, MAF, VNT compressor, intercooler, diesel throttle shutter, intake manifold + soot crust
│   │   ├── FuelSubsystem.tsx          # Tank/filter/LP line, Denso HP3 pump + SCV, common rail + FRP, 4 piezo injectors + spray cones
│   │   ├── ExhaustDCATSubsystem.tsx   # Exhaust manifold, EGR cooler/valve, VNT turbine/vanes, 5th injector, DPNR, B1S1/B1S2, Diff Sensor + Pipe 1 & 2, TSB visualizers
│   │   ├── FlowEffects.tsx            # InstancedMesh particle streams along CatmullRomCurve3 splines
│   │   └── MicroCutawayModal.tsx      # Interactive SVG/3D cutaway exploders (Piezo Injector, VNT Turbo, DPF Diff Sensor Pipe No.1)
│   ├── ui/                        # Dark engineering HUD
│   │   ├── TopBar.tsx             # Status badge, DTC pills, 12.1V alert banner, crank angle/strokes, camera presets
│   │   ├── LeftPanel.tsx          # Controls, TSB EG-0170T-0311-EN Interactive Test Bench, Teardown & Visibility
│   │   ├── RightPanel.tsx         # Tabbed ECU Oscilloscopes, Fault Presets, Narrator, JSON Loader, Techstream CSV Player
│   │   ├── OscilloscopePanel.tsx  # 4× smooth 60fps HTML5 Canvas real-time charts
│   │   └── PartInspectorCard.tsx  # Click-to-inspect overlay card with live telemetry & repair guidance
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 2. 3D Coordinate Convention (Strict Engine-Wide Standard)

All 3D geometry in `src/scene/` and explode vectors in `src/data/partsManifest.ts` follow a single **right-handed Y-up** coordinate system (`1 scene unit = 100 mm = 0.1 m`):

- **Origin `(0, 0, 0)`**: Center of crankshaft axis midway between Cylinder 2 and Cylinder 3.
- **`+X` Axis (Front-to-Rear along Crankshaft)**:
  - Cylinder centers along X (bore spacing `96 mm = 0.96` units):
    - Cyl 1 (Timing Chain / Belt Front End): `x = -1.44`
    - Cyl 2: `x = -0.48`
    - Cyl 3: `x = +0.48`
    - Cyl 4 (Flywheel / 5th Injector End): `x = +1.44`
  - Timing chain & accessory belt / **Alternator**: Front (`x = -2.25`)
  - Flywheel & Clutch Housing: Rear (`x = +2.35`)
- **`+Y` Axis (Vertical — Oil Pan to Valve Cover)**:
  - Balance Shafts: `y = -0.85`
  - Crankshaft Centerline: `y = 0.00`
  - Piston TDC / BDC: Crank radius `r = 0.48`, rod length `l = 1.52` → wrist pin travels `y = 1.04` (BDC) to `y = 2.00` (TDC)
  - Deck Surface: `y = 2.35`
  - Cylinder Head & Combustion Chambers: `y = 2.35` to `y = 3.25`
  - Camshafts & Valves: `y = 3.25` to `y = 3.85`
  - Common Rail & Piezo Injectors: `y = 3.60` to `y = 4.35`
- **`+Z` Axis (Intake Side) / `-Z` Axis (Exhaust & Turbo Side)**:
  - **Intake Side (`+Z`, Front/Side of Engine Bay):**
    - Intake Manifold Runners: `z = +1.05`
    - Diesel Throttle Shutter: `x = -1.65, y = 2.75, z = +1.65`
    - Intercooler (front-low): `x = -0.2, y = 0.4, z = +2.85`
    - Airbox & MAF Sensor: `x = -2.8, y = 2.2, z = +1.5`
    - Denso HP3 Pump + SCV: `x = -1.85, y = 2.1, z = +1.25`
    - Alternator & Battery/Charging Bus: `x = -2.35, y = 1.15, z = +1.45` (Battery at `x = -3.4, y = 1.6, z = +2.2`)
  - **Exhaust & D-CAT Side (`-Z`, Firewall Side):**
    - Exhaust Manifold: `z = -1.10, y = 2.65`
    - Water-Cooled EGR Cooler & Electric EGR Valve: wrapping around `x = +1.65 -> +0.8, y = 2.85, z = -1.25 -> +0.95`
    - VNT Turbocharger (Turbine & Compressor): `x = -0.35, y = 1.85, z = -1.85`
    - 5th Exhaust Fuel Addition Injector: `x = +1.65, y = 2.35, z = -1.55`
    - DPNR Catalyst Canister: `x = +0.95` to `+2.85`, `y = 0.75`, `z = -2.35` (angled/horizontal under-floor/close-coupled assembly)
    - EGT `B1S1` (inlet): `x = +0.85, y = 1.05, z = -2.35`; EGT `B1S2` (outlet): `x = +2.55, y = 1.05, z = -2.35`
    - **DPF Differential Pressure Sensor** (mounted high near firewall): `x = +1.70, y = 3.65, z = -2.65`
    - **`Pipe No.1` (Upstream/Inlet)** & **`Pipe No.2` (Downstream/Outlet)**: twin color-highlighted metal+rubber lines running from DPNR inlet/outlet taps up to the Differential Pressure Sensor.

---

## 3. Kinematics & Simulation Design

- **Slider-Crank (`kinematics.ts`):**
  $$y(\theta) = r \cos(\theta) + \sqrt{l^2 - r^2 \sin^2(\theta)}$$
  where $r = 48.0\text{ mm}$ ($0.48$ units) and $l = 152.0\text{ mm}$ ($1.52$ units).
  - Firing order `1-3-4-2` over $720^\circ$ cycle:
    - Cyl 1: $\theta_1 = \theta$ (TDC combustion at $0^\circ$)
    - Cyl 3: $\theta_3 = (\theta + 540^\circ) \bmod 720^\circ$ (fires $180^\circ$ after Cyl 1)
    - Cyl 4: $\theta_4 = (\theta + 360^\circ) \bmod 720^\circ$ (fires $360^\circ$ after Cyl 1)
    - Cyl 2: $\theta_2 = (\theta + 180^\circ) \bmod 720^\circ$ (fires $540^\circ$ after Cyl 1)
  - Wait — let's verify firing order timing!
    - At $\theta = 0^\circ$: Cyl 1 is at $0^\circ$ (Fires! Power stroke $0^\circ..180^\circ$).
    - At $\theta = 180^\circ$: Cyl 3 must be at $0^\circ$ (Fires!). So $\theta_{\text{cyl3}} = (\theta - 180^\circ + 720^\circ) \bmod 720^\circ = (\theta + 540^\circ) \bmod 720^\circ$. Check: when $\theta = 180^\circ$, $\theta_{\text{cyl3}} = 0^\circ$.
    - At $\theta = 360^\circ$: Cyl 4 must be at $0^\circ$ (Fires!). So $\theta_{\text{cyl4}} = (\theta + 360^\circ) \bmod 720^\circ$. Check: when $\theta = 360^\circ$, $\theta_{\text{cyl4}} = 0^\circ$.
    - At $\theta = 540^\circ$: Cyl 2 must be at $0^\circ$ (Fires!). So $\theta_{\text{cyl2}} = (\theta + 180^\circ) \bmod 720^\circ$. Check: when $\theta = 540^\circ$, $\theta_{\text{cyl2}} = 0^\circ$.
    - Notice crank throws: Cyl 1 & 4 are $360^\circ$ apart in cycle = same physical crank pin angle ($0^\circ$); Cyl 2 & 3 are $360^\circ$ apart in cycle = opposite crank pin angle ($180^\circ$). Exact flat-plane inline-4 geometry!

- **Simulation Loop (`simulation.ts`):**
  - Runs at 60 Hz via `requestAnimationFrame` (driven inside R3F `useFrame` or dedicated tick) updating a ring buffer of 240 samples (4 seconds of smooth 60fps oscilloscope data).
  - Supports **Live Physics Mode** AND **Techstream CSV Playback Mode** (where recorded CSV samples override telemetry and drive 3D RPM, throttle shutter, EGR, MAP, MAF, differential pressure, and EGT heat glow directly!).

---

## 4. Teardown Sequence (Outside-In, Orders 1–10)

1. `1` — Airbox, MAF Sensor & Intake Ducting
2. `2` — Battery & Charging Bus / Alternator
3. `3` — DPF Differential Pressure Sensor, Pipe No.1 & Pipe No.2, EGT B1S1/B1S2
4. `4` — Intercooler & Boost Pipes + Diesel Throttle Shutter
5. `5` — DPNR Catalyst Canister & 5th Exhaust Injector
6. `6` — EGR Cooler & Electric EGR Valve + Intake Manifold
7. `7` — VNT Turbocharger & Exhaust Manifold
8. `8` — Fuel Filter, Denso HP3 Pump + SCV, Common Rail & 4× Piezo Injectors
9. `9` — Valve Cover, Timing Chain, Camshafts, 16 Valves & Cylinder Head
10. `10` — Engine Block, Crankshaft, Pistons, Rods, Balance Shafts & Flywheel

---

## 5. JSON Scenario Bridge & Techstream CSV Parser

- **`DiagnosticScenarioJSON`**: Strict schema validated by `scenarioValidator.ts` supporting partial `faults` overrides, `controls` overrides, `title`, `description`, `dtcs`, and optional `narratorSteps`.
- **`techstreamCsvParser.ts`**: Parses real Toyota Techstream tab-delimited `.CSV` files (UTF-8 / UTF-16LE / Latin-1), converts European comma decimals (`80,92` → `80.92`), extracts `DTC Information`, `Freeze Frame Data`, `Monitor`, and `Tester Snapshot Data` rows into playable `TechstreamLog` objects.
