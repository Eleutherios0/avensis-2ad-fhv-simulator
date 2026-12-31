# Toyota Avensis T25 (2006–2007) 2.2 D-CAT (`2AD-FHV`) — 3D Engineering & Diagnostic Simulator

Interactive browser-based **3D CAD, physics, and Toyota Techstream diagnostic simulator** for the **LHD Toyota Avensis T25 Station Wagon (ADT251, pre-June 2007 `0604–0706`)** equipped with the **2AD-FHV (2.2 D-CAT, 177 PS / 400 Nm)** diesel engine and **EA60 6-speed manual transaxle (FWD)**.

> **Moving this repo to another PC or AI coding assistant?** Read [`AI_HANDOFF.md`](./AI_HANDOFF.md) first for the complete architecture map, 3D coordinate standard, real-vehicle Techstream diagnostic findings, and engineering invariants.

---

## Key Features

- **1:100 mm Scale Sculpted 3D CAD Vehicle & Engine (`src/scene/`):**
  - Full mechanical core: aluminum block + bore sleeves, DOHC 16V head, twin-cam valve cover, omega-bowl diesel pistons, forged connecting rods, counterweighted crankshaft, dual balance shafts, timing chains + guides, 48T flywheel + animated 10T Starter Bendix, 6PK flat serpentine belt & spinning pulleys, ceramic glow plugs (`950°C`) + busbar, MLS gasket + rockers/HLAs.
  - Complete induction, fuel & D-CAT exhaust: airbox, MAF, water-cooled **IHI RHF5V (`VB13/VB15`)** VNT turbocharger + variable vanes, front-mount intercooler, diesel throttle shutter, `18.8 mm` EGR cooler/valve, 60 L saddle tank → filter → Denso HP3 pump/SCV → Common Rail (`PRD` discharge valve) → 4× 10-hole Denso Piezo injectors (`180 MPa`), Cylinder #4 port **Double Slit-nozzle 5th exhaust injector** (`~1 MPa` feed pump), NSR+DPNR catalyst, **Pipe No.1 / No.2** + Diff Pressure Sensor + **TSB Step 9B M8 bolts**, DOC, center resonator, rear oval muffler, and chrome tailpipe.
  - Full EA60 6MT & Chassis: animated LuK SAC clutch + concentric slave cylinder (CSC), twin output shafts with toothed gears & sliding synchronizers, 42T differential + spider bevels, 2-piece CV driveshafts, front/rear hydroformed subframes, MacPherson struts, rear double-wishbone suspension, steering rack/column, ABS/VSC block + 4 brake lines, and 4× rotating 205/55 R16 5-twin-spoke Avensis alloy wheels.
  - Toggleable **1:1 2006–2008 Toyota Avensis T25 Facelift Station Wagon Body** with permanently propped-open hood (`Kapot Açıq`).
- **Coupled Real-Time Physics & Audio (`src/engine/`):**
  - 60 Hz slider-crank kinematics (`1-3-4-2` firing), 3-stage diesel startup (`Glow Preheat` → `245 RPM Starter Bendix` → `Cold/Warm Idle`), LuK clutch bite/slip/stall physics, 8-zone live thermal warm-up (`20°C → 82°C Thermostat → 89°C`), 3D **FLIR Thermal Heatmap**, `0.02×–1.00× Real-Time` speed control, and procedural Web Audio diesel + turbo + starter synthesizer.
- **Real Avensis Techstream Diagnostic Lab (`My Avensis Real Case Dec 2026`):**
  - Reproduces real Freeze Frame & Live Data: **12.1 V Alternator failure** (+ `B2799` Immobiliser), **TSB `EG-0170T-0311-EN`** pre-June 2007 narrow `Pipe No.1` soot plug + `-0.83 kPa` drifted diff sensor (`P2002`), and **`P0400`** soot-choked EGR passage forcing `89.8%` EGR / `89%` throttle closure / `94–95 kPa` MAP vacuum — while highlighting confirmed healthy core systems (4× Piezo, HP3/SCV, VNT turbo, 5th injector `FB = 1.26`).
  - Interactive **TSB Test Lab** (Test 1 hose disconnect pulsation/zero check, Step 9B M8-bolt forced regen `>600°C`, Test 3 `3000 RPM` MAF carbon test), 4× 60 FPS Canvas oscilloscopes, native Techstream EU-comma `.CSV` playback, JSON scenario bridge, 5-step guided narrator tour, and full-screen mobile landscape driving cockpit with multi-touch analog pedals + clutch/gas locks.
- **Technical Research Archive (`docs/`):**
  - Comprehensive OEM/TSB/forum/YouTube/RuTube/Filmot research notes, 117 exact Techstream PIDs ([`docs/my-avensis-techstream-datalist.md`](./docs/my-avensis-techstream-datalist.md)), **1,652 indexed reference HD photos, OEM slides & EWD diagrams** ([`docs/reference-media/INDEX.md`](./docs/reference-media/INDEX.md)), **563 fully extracted `2AD-FHV / Avensis T25 / D-CAT` mechanical & OEM training videos** (including Toyota AD Training `EJK3mGRQ5dI`, 15,148 scanned YouTube+RuTube videos across 102 channels + Filmot.org spoken-transcript search + 132 transcripts: [`docs/youtube-mega-catalog-all-videos.md`](./docs/youtube-mega-catalog-all-videos.md)), and the 83-page compiled master encyclopedia PDF ([`docs/Toyota-Avensis-T25-2AD-FHV-Master-Book.pdf`](./docs/Toyota-Avensis-T25-2AD-FHV-Master-Book.pdf)).

---

## Tech Stack

- **Frontend:** React 18 + TypeScript + Vite 5
- **3D Graphics:** Three.js + React Three Fiber (`@react-three/fiber`) + `@react-three/drei` (Studio HDRI, ACES Filmic, PBR + translucent CAD contour shading, clipping-plane cutaways)
- **State & Audio:** Zustand 5, zero-re-render 60 FPS `liveSim` runtime bridge, HTML5 Canvas oscilloscopes, Web Audio API

---

## Quick Start (Any PC — Windows / Linux / macOS)

```bash
git clone https://github.com/Eleutherios0/avensis-2ad-fhv-simulator.git
cd avensis-2ad-fhv-simulator
npm install
npm run dev
```

Open `http://localhost:5173` (or your LAN IP on `:5173` to drive from a phone in landscape mode).

### Production Build & Preview

```bash
npm run build
npm run preview
```

---

## Project Structure

```text
├── AI_HANDOFF.md                   # Complete onboarding brief for AI assistants
├── docs/                           # OEM/TSB/YouTube/Techstream dossiers, PDF book & reference media
├── src/
│   ├── data/                       # Factory 1:100mm dimensions, parts manifest, 13 presets, narrator steps
│   ├── engine/                     # Pure TS kinematics, 60Hz simulation, CSV parser, JSON validator, Web Audio
│   ├── scene/                      # Modular R3F 3D CAD subsystems, Wagon body, laminar flow & micro-cutaways
│   ├── store/                      # Zustand global simulator store
│   └── ui/                         # TopBar, LeftPanel (TSB Lab), RightPanel, Oscilloscopes, Mobile Cockpit
├── index.html
├── package.json
└── vite.config.ts
```
