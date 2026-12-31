# Toyota 2AD-FHV (2.2 D-CAT) Technical & Diagnostic Reference

**Target Vehicle Baseline:** 2006–2007 Toyota Avensis T25 (`ADT251` / `0604–0706` LHD, pre-June 2007 production)  
**Engine Code:** `2AD-FHV` (2.2L D-CAT — Diesel Clean Advanced Technology)  
**Reference TSBs:** Toyota `EG-0170T-0311-EN` (P2002 / DPNR / Pipe No.1 / 5th Injector), 2AD-FHV EGR & Intake Carbon Diagnostics

---

## 1. Mechanical Architecture

| Parameter | Specification | Notes |
|---|---|---|
| Configuration | Inline-4, DOHC 16-valve | Transverse front-wheel drive (Avensis T25) |
| Displacement | **2,231 cc** (2.231 L) | Bore $\times$ Stroke: **86.0 mm $\times$ 96.0 mm** |
| Compression Ratio | **15.8:1** (sometimes rounded to 15.7:1) | Lower than early 2AD-FTV (**16.8:1**) to lower peak combustion temp & NOx alongside D-CAT |
| Firing Order | **1 – 3 – 4 – 2** | Crank phases across $720^\circ$: Cyl 1 = $0^\circ$, Cyl 3 = $180^\circ$, Cyl 4 = $540^\circ$, Cyl 2 = $360^\circ$ |
| Connecting Rod Length | ~152 mm (center-to-center; $l/r \approx 3.17$, $r = 48.0\text{ mm}$) | Used in exact slider-crank kinematics |
| Block & Cylinder Head | Open-deck die-cast aluminum alloy block (cast-iron liners), aluminum DOHC 16V head | Lightweight thermal expansion characteristics |
| Valvetrain | 16 valves (4/cyl), roller rocker arms with hydraulic lash adjusters (HLA) | Dual camshafts driven at $0.5\times$ crank speed |
| Timing Drive | Primary/secondary **timing chain** with hydraulic tensioner + gear drive to HP pump & cams | Alignment marks on yellow/gold links |
| Balance Mechanism | **Twin gear-driven balance shafts** with **Scissors Gear** in lower block | Counter-rotating at $2\times$ crank speed to cancel secondary 4-cylinder vibration |
| Oil Capacity | **5.9 L** (service w/ filter) / **6.7 L** (dry fill, OEM `EJK3mGRQ5dI`) | Use Low-SAPS ACEA C2 5W-30; element-replacing oil filter; oil reminder `30,000 km` or soot limit |
| Valve Timing (`NCF288E p.71`) | Intake: **2° BTDC – 31° ABDC**; Exhaust: **51° BBDC – 2° ATDC** | Authoritative Avensis T25 `ADT251` polar diagram `288EG03Y` *(note: Corolla/Auris slide `EJK3mGRQ5dI` prints IN 5°/51°, EX 31°/2°)* |
| Rated Output (Avensis T25) | 130 kW (177 PS / 175 hp) @ 3,600 RPM; 400 Nm @ 2,000–2,600 RPM | High-output 10-hole piezo (`180 MPa` max) D-CAT variant; **without fuel cooler**; alternator pulley with overrunning clutch (OAP) |
| Cooling System | Pressurized liquid cooling, wax thermostat (82°C opening; normal operating **86–92 °C**) | Owner vehicle verified **89 °C** under load (Healthy) |

---

## 2. Air Induction, VNT Turbocharger & Diesel Throttle Shutter

Flow path: **Air Filter Box → Hot-Wire MAF Sensor → VNT Turbo Compressor → Air-to-Air Intercooler → Diesel Throttle Shutter Valve (Intake Shutter) → Intake Manifold (No.1 / No.2) & Swirl/Intake Ports → Cylinders**.

- **MAF Sensor (Hot-Wire):** Measures fresh intake air mass (`g/s`). ECU calculates EGR mass flow indirectly by comparing expected fresh air flow vs. actual MAF drop when the EGR valve opens.
  - **0 RPM Key-On Spec:** `~0.0–0.4 g/s` (Owner vehicle: `0.60–0.65 g/s`, slight soot/oil film contamination).
  - **Idle (warm, EGR closed):** `~12–16 g/s`; **Idle (EGR open):** `~6–10 g/s`.
  - **3,000 RPM No-Load, EGR Open (TSB Spec):** **`49–60 g/s`** — falls below spec when intake manifold carbon layer exceeds **`> 3 mm`** (Owner vehicle recorded `47.75 g/s` at `2,774 RPM`).
  - **Load (~2,600 RPM, ~70% load, 200 kPa MAP):** `80–115 g/s` (Owner vehicle recorded `80.92–104.34 g/s` — Turbo healthy).
- **VNT Turbocharger (`IHI RHF5V`, Toyota `VB13/VB15`, Water-Cooled):** Water-and-oil-cooled variable-nozzle turbocharger (unlike the oil-cooled `IHI RHF4V` used on `1AD-FTV`). Driven on Avensis T25 by a vacuum actuator + `E-VRV` duty solenoid to adjust exhaust gas incidence angle, build rapid low-RPM boost, and prevent high-RPM overboost.
  - Normal `VN Turbo Command`: ~`70–85%` (closed vanes for spool) dropping to `45–60%` as boost stabilizes (`MAP` `185–230 kPa` abs under load; Owner vehicle `188–207 kPa`, `VN Turbo Command` `74% -> 55%` — Healthy).
- **Diesel Throttle Shutter (Intake Shutter Valve):** Unlike a gasoline throttle, stays mostly open (`~0–15%` closed) during normal load. Used for:
  1. Smooth engine shutdown (anti-shudder).
  2. **EGR Vacuum Assist:** Partially closes during idle/light-load EGR demand to create slight intake manifold depression (`MAP < 101 kPa`) to draw exhaust gas through the EGR cooler/valve. Under severe EGR passage clogging (`P0400`), the ECU drives the shutter to **`68%–89%` closed**, pulling `MAP` down to **`94–95 kPa`** vacuum.
  3. **DPNR Regeneration:** Throttles airflow to elevate exhaust gas temperatures and control air-fuel lambda.

---

## 3. High-Pressure Fuel System (Denso Common Rail + Piezo Injectors)

Flow path: **Fuel Tank → Fuel Filter (sedimenter, vacuum side — vulnerable to air ingress) → Denso HP3 High-Pressure Supply Pump (with SCV) → Common Rail (with FRP Sensor & Pressure Discharge Valve) → 4× Denso Piezo Injectors + 5th Exhaust Injector Feed**.

- **Denso HP3 Supply Pump & SCV (Suction Control Valve):**
  - Duty-cycle solenoid metering valve on the low-pressure inlet side of the HP3 pump (`Target Pump SCV Current` ~`1300–1650 mA`; Owner vehicle `1355.7–1406.1 mA` — Healthy).
  - Rail pressure operating range: **28–38 MPa** at warm idle; **90–180 MPa** (up to ~1,800–2,000 bar) under heavy load (Owner vehicle `98.96–111.46 MPa` at 70.5% load — Healthy).
  - Sticking SCV causes classic cold-start idle hunting, pressure oscillation (`±10–25 MPa`), and stalling.
- **4× Denso Piezo Injectors (10-Hole, Max `180 MPa`):**
  - **Operating Principle:** A multi-layer piezoelectric crystal stack expands in microseconds when energized (`~100–150 V` driver pulse from EDU/ECU), actuating a **hydraulic 3-way valve** that vents the **control chamber** above the nozzle needle. Rail pressure underneath the needle overcomes the dropped control pressure and lifts the needle rapidly. When de-energized, the 3-way valve restores rail pressure to the control chamber, snapping the needle shut. (10-hole nozzle vs. 6-hole `170 MPa` solenoid injectors on `1AD-FTV`; Common Rail uses an electronic **Discharge Valve (PRD)** vs. mechanical Pressure Limiter on `1AD-FTV`.)
  - **EEPROM Coding (`DTC P1601`):** Missing or incorrect 30-digit QR injector compensation codes (or uninitialized/untransferred DPNR thermal degradation history after ECU/DPNR swap) trigger **`DTC P1601`** (1-trip for unregistered/wrong code or initial catalyst value; 2-trip for corrupted catalyst history). Diagnose via Techstream `DATA LIST`: **`Injector Memory Error`** and **`Catalyst Memory Error`**, and use `Catalyst Record Read / Clear / Transferring`.
  - Supports **up to 5 injections per cycle** (pilot 1, pilot 2, main, after, post) for quiet combustion and low NOx/PM.
  - **Injection Feedback Value (Trim / Correction):** ECU balances cylinder angular acceleration at idle/load (`mm³/st`). Spec: **`±3.0 mm³/st`** (healthy `< ±2.0 mm³/st`). Owner vehicle: `-0.2, -0.2, +0.4, -0.4 mm³/st` under load; `-0.2, +0.3, +1.4, -1.6 mm³/st` idle memory; `Injector Memory Error: No Error` — **Verified Healthy**.

---

## 4. Exhaust, EGR & D-CAT / DPNR Aftertreatment System

Flow path: **Exhaust Manifold → [Branch A: Water-Cooled EGR Cooler → Electric EGR Valve → Intake Manifold] + [Branch B: VNT Turbine → 5th Exhaust Fuel Addition Injector (at exhaust port #4 / manifold outlet) → DPNR Catalyst (with EGT B1S1 inlet, EGT B1S2 outlet, A/F Lambda Sensor, Differential Pressure Pipe No.1 & Pipe No.2 → Differential Pressure Sensor) → Tailpipe]**.

### 4.1 EGR System & `P0400` Soot-Clogged Passage Mechanism
- **Electric EGR Valve (`18.8 mm` diameter vs. `14.5 mm` on `1AD-FTV`):** Linear solenoid + lift position sensor (`EGR Lift Sensor Volt %`, `EGR Close Lrn. Val.` ~`3.92–3.95 V`).
- **Owner Vehicle Real Data (5-min live log, 114 samples, `ECT 43–62 °C`):**
  - `EGR / VVT OBD Monitor = Fail` (`P0400`).
  - Motor & lift sensor are **electrically healthy** (`Target EGR` moved `13.7% -> 0.0%` in P2002 FFD while `EGR Lift Sensor Volt %` tracked `71.8% -> 78.5%`).
  - At idle (`1,000 RPM`), ECU commands **`Target EGR Position = 70.1–89.8%`** AND closes the **Diesel Throttle Shutter to `68% -> 89%`**, pulling `MAP` into **`94–95 kPa` vacuum**, yet EGR carbon crust (`> 3 mm` in manifold & EGR port) chokes actual exhaust gas flow.
  - Active `P0400` also inhibits normal closed-loop DPNR regeneration efficiency.

### 4.2 D-CAT / DPNR & Toyota TSB `EG-0170T-0311-EN` (`P2002`)
- **DPNR (Diesel Particulate-NOx Reduction) & NSR Dual-Monolith Manifold Converter:** Upper **NSR** (NOx Storage Reduction) + lower **DPNR** (wall-flow Diesel Particulate-NOx Reduction) bricks simultaneously trap PM/soot and store/reduce NOx using periodic lean/rich pulses and 2-stage exothermic regeneration (**Stage 1:** in-cylinder **Post Injection** heats the substrate to **`≥ 550 °C`** — below `550 °C`, 5th-injector fuel does not burn; **Stage 2:** **Post Injection + 5th Exhaust Port Injection** oxidize PM on Pt substrate into $\text{H}_2\text{O} + \text{CO}_2$).
- **OEM `DTC P2002` 1-Trip Detection Logic (`EJK3mGRQ5dI`):** ECU illuminates MIL and stores `P2002` when either: (1) `DPF Differential Pressure` exceeds threshold for **`> 10 seconds`**, OR (2) `Exhaust Gas Temperature` fails to rise during regeneration and accumulates past the threshold in the **`DPF/DPNR Thermal Degradation Record`** (must run `Catalyst Record Clear` when replacing DPNR, or `Transfer` when replacing Engine ECU, otherwise `P1601` triggers).
- **5th Injector (`Exhaust Fuel Addition Injector`, #4 Exhaust Port):**
  - **Construction & Pressure:** **Double Slit-nozzle** tip for fine atomization, gasoline-port-injector-style solenoid actuation, fed at **~`1.0 MPa` (`10.2 kgf/cm²`)** from the **feed pump portion** of the `HP3` supply pump.
  - TSB `EG-0170T-0311-EN` OK threshold: **`< 1.4`**.
  - Owner vehicle recorded **`1.26` (OK)** — proving the 5th injector can deliver fuel and is **not** the primary root cause.
- **Pre-June 2007 (`0604–0706`) Narrow `Pipe No.1` Countermeasure:**
  - Early T25 `2AD-FHV` production used a narrow-bore metal upstream differential pressure tube (`Pipe No.1`) prone to solidifying with damp carbon soot. Toyota released a wider-bore countermeasure `Pipe No.1` + adapter from June 2007 (`0706+`).
- **Real Freeze Frame Smoking Gun (`P2002` + `B2799` FFD):**
  - **Engine OFF (`0 RPM`, `B2799` FFD):** `DPF Differential Pressure = -0.829 kPa` (spec `0.00 ± 0.15 kPa`) → **proves Differential Pressure Sensor zero-point drift / failure**.
  - **Under Load (`2,600–2,693 RPM`, `70.5%` load, `104.34 g/s` MAF, `P2002` FFD):** `DPF Differential Pressure = -0.329, -0.079, -2.708, +0.300, -0.329 kPa` (strongly **negative** instead of normal `+3 to +15 kPa`) → upstream `Pipe No.1` blocked (sees `~0 kPa` gauge) while downstream `Pipe No.2` still sees tailpipe backpressure, producing $\Delta P = P_{\text{up}} - P_{\text{down}} < 0$ (exacerbated by sensor negative offset or swapped hoses).
  - **Aborted Regeneration Thermal Signature:** `Exhaust Temp B1S1` (inlet) = **`575.6–576.8 °C`**, while `Exhaust Temp B1S2` (outlet) = **`518.7–524.3 °C`** (~55 °C colder instead of climbing past **`600 °C`** during healthy exothermic regen). `AF Lambda B1S1` stuck at `1.998`, `DPF PM Block = Block`, `DPF No Activate = Activate`.
- **TSB `EG-0170T-0311-EN` Interactive Field Tests:**
  1. **Test 1 — Idle Hose Pulsation & Sensor Zero Check:** Disconnect both rubber hoses at the Differential Pressure Sensor with engine idling. Healthy pipes emit clear exhaust gas pulsations; blocked `Pipe No.1` has zero/dead pulsation. Simultaneously read sensor live data open to atmosphere: healthy sensor reads **`0.00 ± 0.15 kPa`**, faulty sensor stays stuck at **`-0.83 kPa`**.
  2. **Test 2 — TSB Step 9B Plugged-Hose Forced Regen (M8 Bolts):** Plug both sensor hoses with M8 bolts (isolating corrupted $\Delta P$ pipe feedback) and run Techstream forced PM regeneration. If `B1S2` rapidly climbs above **`+600 °C`** and completes regen (`OK`), the expensive DPNR catalyst core is healthy and only `Pipe No.1` / sensor / calibration needs repair.

---

## 5. Electrical & Charging System (`12.1 V` Hidden Fault & `B2799`)

- **Normal Voltage:** Engine OFF (KOEO): `12.4–12.6 V`; Engine Running (idle or cruise): **`13.8–14.4 V`**.
- **Owner Vehicle Critical Finding (No DTC Set!):**
  - After 35 minutes of driving (`Engine Run Time = 2101–2103 s`, `2426–2693 RPM`, `63–65 km/h`, `A/C OFF`), `Battery Voltage` dropped **`12.2 → 12.3 → 12.2 → 12.1 → 12.1 V`**.
  - Indicates failed alternator regulator / rectifier / worn brushes / high-resistance B+ or ground cable.
- **Secondary `B2799` (Engine Immobiliser System):**
  - Recorded at `0 RPM`, `Engine Run Time = 0 s`, `Battery = 12.5 V` (~600 km after `P2002`). Undervoltage during cranking/key-on causes ECU ↔ Transponder Key ECU communication dropouts (`B2799`) and reference-voltage sensor instability. Must repair charging system FIRST, then clear and monitor `B2799`.

---

## 6. Sensor & Diagnostic Matrix

| Parameter | Unit | Normal Idle (Warm) | Normal Load (~2600 RPM / 70%) | Owner Avensis Real Case | Spec / Alert Threshold |
|---|---|---|---|---|---|
| Engine Speed (RPM) | RPM | 750–850 | 2,400–2,800 | 1,000 idle / 2,693 load | Cold idle up to 1,000–1,100 |
| Battery Voltage | V | **13.8–14.4** | **13.8–14.4** | **12.1–12.3 (FAULT)** | Alert `< 13.5 V` running |
| Coolant Temp (ECT) | °C | 84–90 | 86–92 | **89 (HEALTHY)** | Normal 82–95 °C |
| MAF | g/s | 7–15 | 80–115 | 80.92–104.34 load / 47.75 @2774 | 3000 RPM EGR open: 49–60 g/s |
| MAP (Absolute) | kPa | 98–103 | 185–225 | 94–95 idle vac / 188–207 load | `< 97 kPa` idle = throttle choke |
| Target / Actual Rail Press | MPa | 30–36 | 95–135 | **98.96–111.46 (HEALTHY)** | Deviation `> 8 MPa` = SCV/leak |
| Target Pump SCV Current | mA | 1450–1650 | 1320–1450 | **1355.7–1406.1 (HEALTHY)** | Oscillation = sticking SCV |
| Injector Feedback #1–#4 | mm³/st | ±0.0 to ±1.5 | ±0.0 to ±1.2 | **-0.2, -0.2, +0.4, -0.4 (HEALTHY)** | Limit `±3.0 mm³/st` |
| Target EGR Position | % | 20–45 | 0–15 | **70.1–89.8 idle (P0400)** | Maxed out while flow fails |
| EGR Lift Sensor Volt % | % | Tracks target | Tracks target | 71.8–78.5% (motor OK) | `Close Lrn = 3.92–3.95 V` |
| Actual Throttle Position | % | 0–25 | 0–5 | **68–89% closed idle (P0400)** | Choking intake to pull EGR |
| VNT Turbo Command | % | 75–85 | 50–65 | **74 → 55% (HEALTHY)** | Stuck vane = P0299 / P0234 |
| DPF Differential Pressure | kPa | +0.3 to +1.5 | +3.0 to +15.0 | **-0.83 @0RPM / -2.71 load (FAULT)** | `< 0` = Pipe 1 / Sensor / Hoses |
| Exhaust Temp B1S1 (Inlet) | °C | 180–260 | 350–480 (575 regen) | **576.8 (regen start)** | Regen inlet 550–620 °C |
| Exhaust Temp B1S2 (Outlet) | °C | 170–240 | 330–450 (**>600 regen**) | **518.7–524.3 (ABORTED)** | Must exceed `600 °C` in regen |
| Exhaust Fuel Addition FB | ratio | 0.95–1.15 | 0.95–1.25 | **1.26 (TSB OK < 1.4)** | `> 1.4` = clogged 5th injector |

---

## 7. Verified Fault Library (14 Scenarios)

0. **FLAGSHIP — My Avensis Real Case (Dec 2026: P2002 + P0400 + B2799 + 12.1V):** Combined real freeze-frame & live-data fault profile (Alternator `12.1V`, Blocked `Pipe No.1` + `-0.83 kPa` drifted sensor → `-2.71 kPa` load & aborted regen `576→522°C`, Clogged EGR passage + `4.5 mm` manifold carbon → `89.8%` EGR / `89%` throttle / `95 kPa` MAP, `B2799` low-voltage alert; 4× Piezo injectors, HP3 pump, VNT turbo, 5th injector `1.26`, coolant `89°C` all **Verified Healthy**).
1. **Intercooler / Boost Hose Leak (`P0299`):** High MAF vs. collapsed MAP, escaping orange boost plume, smoky rich exhaust.
2. **Sticking SCV Valve (`P0087` / Hunting Idle):** Cold-start rail pressure oscillation (`±18 MPa`), RPM hunting, potential stall.
3. **Air Ingress in Fuel Supply Line / Filter:** Bubbles in low-pressure feed, erratic rail pressure drops, hard start & stalling.
4. **EGR Valve Stuck Open (`P0400`):** Exhaust floods intake at all loads, collapsed MAF, weak combustion, heavy smoke, stall risk.
5. **EGR Passage & Intake Manifold Carbon Clog (`P0400`):** Motor alive, ECU maxes EGR (`89.8%`) and closes throttle shutter (`89%`), pulling `MAP` to `94–95 kPa` vacuum while purple EGR stream is choked to a trickle.
6. **Pre-June 2007 Blocked DPF `Pipe No.1` & Faulty Diff Sensor (`P2002` — TSB `EG-0170T-0311-EN`):** Solid carbon plug in upstream tap, `-0.83 kPa` at 0 RPM, `-2.71 kPa` under load, aborted regen (`576→522°C`), healthy DPNR core confirmed by Step 9B test.
7. **Truly Clogged DPNR Catalyst (`P2002`):** High positive differential pressure (`+25 to +45 kPa`), severe exhaust backpressure, sluggish turbo spool, choked tailpipe flow.
8. **Large Fuel Rail Leak (`P0093`):** Actual rail pressure collapses below target, ECU enters limp/shutdown, weak injector spray.
9. **Piezo Injector Clog / Excessive Leak-Off (Cyl #3):** High correction (`+3.8 mm³/st` on Cyl 3), uneven spray cone, combustion imbalance & knock.
10. **VNT Turbo Vanes Stuck (`P0299` / `P0234`):** Vane ring frozen open (chronic underboost) or frozen closed (high-RPM overboost).
11. **5th Exhaust Injector Clogged (`P2002` / `P1386`):** `Exhaust Fuel Addition FB > 1.4` (`1.68`), missing dosing spray during regen, `B1S2` fails to climb above `420°C`.
12. **Alternator / Charging Failure (`12.1V` + `B2799`):** Running voltage flatlines at `12.1 V`, pulsing red alternator/electrical bus, sensor voltage drift, immobilizer communication fault.
13. **Single-Cylinder Compression Loss (Cyl #2):** Weak compression flash in Cylinder 2, crank speed dip on Cyl #2 firing stroke, elevated trim correction (`+2.9 mm³/st`).
