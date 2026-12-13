export type SubsystemId =
  | 'mechanical'
  | 'intake_turbo'
  | 'fuel'
  | 'exhaust_dcat'
  | 'cooling'
  | 'lubrication'
  | 'drivetrain_aux';

export type MicroCutawayType =
  | 'piezo_injector'
  | 'vnt_turbo'
  | 'dpf_diff_sensor'
  | 'egr_throttle_choke'
  | 'alternator_charging';

export interface PartManifestEntry {
  id: string;
  name: string;
  subsystem: SubsystemId;
  teardownOrder: number; // 1 (outermost) .. 10 (innermost core)
  explodeVector: [number, number, number];
  functionSummary: string;
  faultSymptoms: string[];
  relatedSensors: string[];
  repairGuidance: string;
  realCaseStatus?: 'fault' | 'healthy' | 'warning';
  realCaseNote?: string;
  microCutaway?: MicroCutawayType;
}

export const PARTS_MANIFEST: PartManifestEntry[] = [
  // Order 1: Outermost Air Induction
  {
    id: 'airbox_filter',
    name: 'Air Cleaner Box & Filter Element',
    subsystem: 'intake_turbo',
    teardownOrder: 1,
    explodeVector: [-2.4, 1.4, 1.8],
    functionSummary:
      'Draws ambient atmospheric air into the 2AD-FHV induction tract and traps dust before the hot-wire MAF sensor and VNT compressor.',
    faultSymptoms: ['Restricted filter lowers high-RPM MAF', 'Unsealed housing contaminates MAF filament'],
    relatedSensors: ['MAF Sensor (g/s)', 'Intake Air Temp (IAT)'],
    repairGuidance: 'Inspect airbox seals and replace paper filter element every 15–30k km.',
  },
  {
    id: 'maf_sensor',
    name: 'Hot-Wire MAF Sensor',
    subsystem: 'intake_turbo',
    teardownOrder: 1,
    explodeVector: [-1.8, 1.8, 1.2],
    functionSummary:
      'Measures fresh intake air mass (g/s). The ECU uses MAF drop when opening the EGR valve to verify EGR flow (P0400 monitor).',
    faultSymptoms: [
      '0 RPM baseline drifted to 0.60–0.65 g/s (contaminated filament)',
      'Under-reads airflow, skewing EGR and smoke-limiter calculations',
    ],
    relatedSensors: ['MAF (g/s)', 'Target EGR Position (%)', 'MAP (kPa)'],
    repairGuidance:
      'Clean delicately with dedicated MAF sensor spray (never brake cleaner). Verify 0 RPM baseline drops toward 0.0–0.4 g/s and 3,000 RPM EGR-open reads 49–60 g/s.',
    realCaseStatus: 'warning',
    realCaseNote: 'Recorded 0.60–0.65 g/s at 0 RPM (slight oil/soot film) and 47.75 g/s at 2,774 RPM.',
  },

  // Order 2: Electrical & Charging Circuit
  {
    id: 'battery_bus',
    name: '12V Battery & ECU Power Bus',
    subsystem: 'mechanical',
    teardownOrder: 2,
    explodeVector: [-2.8, 1.2, 2.4],
    functionSummary:
      'Supplies cranking current and stabilizes 12V reference bus for ECU, EDU piezo driver, immobilizer transponder, and differential pressure sensors.',
    faultSymptoms: [
      'Running voltage below 13.5V drains battery reserve during driving',
      'Low cranking/key-on voltage triggers B2799 Immobiliser communication errors',
    ],
    relatedSensors: ['Battery Voltage (V)', 'Immobiliser Status (B2799)'],
    repairGuidance: 'Load-test battery and inspect B+ terminal & engine-to-chassis ground straps after alternator repair.',
    realCaseStatus: 'fault',
    realCaseNote: 'B2799 recorded at 0 RPM (12.5V); running bus sagged to 12.1V after 35 min drive.',
    microCutaway: 'alternator_charging',
  },
  {
    id: 'alternator',
    name: 'Belt-Driven Alternator (Denso 12V)',
    subsystem: 'mechanical',
    teardownOrder: 2,
    explodeVector: [-2.2, 0.4, 2.2],
    functionSummary:
      'Driven by the front serpentine belt to maintain 13.8–14.4V across the vehicle electrical bus while the 2AD-FHV is running.',
    faultSymptoms: [
      'NO OBD DTC triggered despite complete charging loss!',
      'Running voltage drops 12.2 → 12.1V at 2,600 RPM',
      'Secondary B2799 immobilizer & sensor voltage drift',
    ],
    relatedSensors: ['Battery Voltage (V)'],
    repairGuidance:
      'PRIORITY #1 REPAIR: Measure voltage at alternator B+ stud vs. battery post at 2,000 RPM. Replace worn brushes, voltage regulator, rectifier diode pack, or alternator assembly to restore 13.8–14.4V.',
    realCaseStatus: 'fault',
    realCaseNote: 'CRITICAL HIDDEN FAULT: 12.1–12.3V at 2,426–2,693 RPM after 35 min (spec 13.8–14.4V).',
    microCutaway: 'alternator_charging',
  },

  // Order 3: DPF Diff Pressure Sensor, Pipe No.1 & No.2, EGT Sensors
  {
    id: 'dpf_diff_pressure_sensor',
    name: 'DPF Differential Pressure Sensor',
    subsystem: 'exhaust_dcat',
    teardownOrder: 3,
    explodeVector: [0.4, 2.2, -2.0],
    functionSummary:
      'Firewall-mounted piezoresistive transducer comparing upstream (Pipe No.1) vs. downstream (Pipe No.2) DPNR exhaust pressure to measure soot load and supervise regeneration.',
    faultSymptoms: [
      'Zero-point drift at 0 RPM (-0.829 kPa instead of 0.00 ± 0.15 kPa)',
      'False negative ΔP under load (-2.71 kPa) triggers P2002 and aborts regen',
    ],
    relatedSensors: ['DPF Differential Pressure (kPa)', 'DPF PM Block Status'],
    repairGuidance:
      'Disconnect both hoses at idle (TSB Test 1): if sensor reads -0.83 kPa open to atmosphere instead of 0.00 kPa, replace sensor and reset learned values via Techstream.',
    realCaseStatus: 'fault',
    realCaseNote: 'Reads -0.829 kPa at 0 RPM (B2799 FFD) and -2.708 kPa at 2,693 RPM load — sensor drifted!',
    microCutaway: 'dpf_diff_sensor',
  },
  {
    id: 'dpf_pipe_no1',
    name: 'DPF Diff Pressure Pipe No.1 (Upstream — Pre-0706 Narrow)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 3,
    explodeVector: [-0.4, 1.5, -2.2],
    functionSummary:
      'Metal+rubber sensing line tapping exhaust pressure BEFORE the DPNR catalyst inlet. Pre-June 2007 (0604–0706) factory pipes used a narrow bore prone to solid carbon plugging (TSB EG-0170T-0311-EN).',
    faultSymptoms: [
      'Zero exhaust pulsation at idle when hose disconnected',
      'Upstream tap reads ~0 kPa while downstream Pipe No.2 sees backpressure → NEGATIVE ΔP (-2.71 kPa)',
      'Aborts DPNR regeneration prematurely & throws P2002',
    ],
    relatedSensors: ['DPF Differential Pressure (kPa)', 'Exhaust Temp B1S2 (°C)'],
    repairGuidance:
      'Remove and mechanically rod/clear carbon or install Toyota countermeasure wider-bore Pipe No.1 + adapter (June 2007+ spec per TSB EG-0170T-0311-EN). Confirm strong idle pulsation.',
    realCaseStatus: 'fault',
    realCaseNote: 'Pre-June 2007 narrow-bore factory pipe plugged with carbon — drives negative ΔP under load.',
    microCutaway: 'dpf_diff_sensor',
  },
  {
    id: 'dpf_pipe_no2',
    name: 'DPF Diff Pressure Pipe No.2 (Downstream / Outlet)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 3,
    explodeVector: [1.2, 1.5, -2.2],
    functionSummary:
      'Metal+rubber sensing line tapping exhaust pressure AFTER the DPNR catalyst outlet. Remains clean because soot is filtered upstream.',
    faultSymptoms: [
      'When Pipe No.1 is blocked, Pipe No.2 positive pressure makes sensor read negative ΔP',
      'Swapped Pipe No.1 & No.2 rubber hoses also invert ΔP sign',
    ],
    relatedSensors: ['DPF Differential Pressure (kPa)'],
    repairGuidance: 'Verify hose routing is not swapped with Pipe No.1 and confirm steady exhaust pulsation at idle.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Transmits downstream pressure normally, exposing blocked Pipe No.1 via negative ΔP.',
  },
  {
    id: 'egt_b1s1',
    name: 'EGT Sensor B1S1 (DPNR Inlet Temperature)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 3,
    explodeVector: [-0.2, 0.9, -2.4],
    functionSummary:
      'Monitors exhaust gas temperature entering the DPNR catalyst (normally 180–450 °C, rising to ~575 °C when 5th injector initiates regeneration).',
    faultSymptoms: ['Stuck reading prevents regen initiation', '576 °C inlet with cool outlet signals aborted regen'],
    relatedSensors: ['Exhaust Temperature B1S1 (°C)', 'AF Lambda B1S1'],
    repairGuidance: 'Compare B1S1 and B1S2 cold-soaked readings (should match ambient within ~10 °C).',
    realCaseStatus: 'healthy',
    realCaseNote: 'Reached 575.6–576.8 °C during regen start — sensor responding normally.',
  },
  {
    id: 'egt_b1s2',
    name: 'EGT Sensor B1S2 (DPNR Outlet Temperature)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 3,
    explodeVector: [1.6, 0.9, -2.4],
    functionSummary:
      'Monitors exothermic catalyst bed outlet temperature. During healthy DPNR regeneration, B1S2 must climb ABOVE B1S1 (> 600 °C).',
    faultSymptoms: [
      'Stalls ~55 °C colder than inlet (518.7–524.3 °C) when regen aborts early',
      'Climbs past 620 °C during TSB Step 9B M8-bolt test if DPNR core is healthy',
    ],
    relatedSensors: ['Exhaust Temperature B1S2 (°C)', 'DPF PM Block Status'],
    repairGuidance: 'Use TSB Step 9B plugged-hose forced regen to confirm B1S2 exceeds 600 °C before condemning the DPNR.',
    realCaseStatus: 'warning',
    realCaseNote: 'Stalled at 518.7–524.3 °C (55 °C below inlet) due to negative-ΔP regen abort.',
  },

  // Order 4: Intercooler, Boost Piping & Diesel Throttle Shutter
  {
    id: 'intercooler',
    name: 'Air-to-Air Intercooler & Charge Pipes',
    subsystem: 'intake_turbo',
    teardownOrder: 4,
    explodeVector: [0.0, -0.8, 3.0],
    functionSummary:
      'Cools hot compressed boost air from the VNT turbo compressor to increase oxygen density before entering the diesel throttle shutter.',
    faultSymptoms: [
      'Split hose/end-tank leaks orange boost air (hissing whine)',
      'MAF reads high while MAP drops (P0299) and exhaust smokes black',
    ],
    relatedSensors: ['MAP (kPa)', 'MAF (g/s)'],
    repairGuidance: 'Smoke-test charge piping to 1.5 bar; inspect silicone couplers and bottom intercooler seams for oil mist.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Holds 188–207 kPa MAP smoothly under 70.5% load — no boost leak.',
  },
  {
    id: 'diesel_throttle',
    name: 'Diesel Throttle Shutter (Intake Shutter Valve)',
    subsystem: 'intake_turbo',
    teardownOrder: 4,
    explodeVector: [-1.4, 1.4, 2.2],
    functionSummary:
      'Motorized butterfly plate that closes softly at shutdown (anti-shudder), throttles intake air to create vacuum for EGR draw, and assists DPNR regen heating.',
    faultSymptoms: [
      'Slams closed to 68–89% at idle during P0400 clogged EGR, pulling MAP down to 94–95 kPa vacuum',
      'Heavy oily carbon ring around butterfly edge',
    ],
    relatedSensors: ['Actual Throttle Position (%)', 'MAP (kPa)', 'Target EGR Position (%)'],
    repairGuidance:
      'Clean carbon deposits from throttle body bore while removing intake manifold. Shutter closing to 89% is an ECU symptom of choked EGR flow, not a bad throttle motor.',
    realCaseStatus: 'warning',
    realCaseNote: 'Actuated to 68→89% closed at 1,000 RPM idle (pulling 94–95 kPa vacuum) trying to force EGR flow.',
    microCutaway: 'egr_throttle_choke',
  },

  // Order 5: DPNR Catalyst & 5th Exhaust Injector
  {
    id: 'fifth_injector',
    name: '5th Exhaust Fuel Addition Injector',
    subsystem: 'exhaust_dcat',
    teardownOrder: 5,
    explodeVector: [1.8, 0.8, -1.8],
    functionSummary:
      'Low-pressure fuel dosing injector mounted in the #4 exhaust port / collector that sprays raw diesel directly into the exhaust stream for DPNR PM/NOx regeneration.',
    faultSymptoms: [
      'Carbon-coked nozzle pushes Exhaust Fuel Addition FB > 1.4 (TSB fail)',
      'Prevents B1S1/B1S2 from reaching regeneration temperature (P2002 / P1386)',
    ],
    relatedSensors: ['Exhaust Fuel Addition FB', 'Exhaust Temp B1S1/B1S2 (°C)'],
    repairGuidance:
      'Check Exhaust Fuel Addition FB in Techstream: < 1.4 passes TSB EG-0170T-0311-EN. If > 1.4, clean exhaust port tip and flow-test injector.',
    realCaseStatus: 'healthy',
    realCaseNote: 'VERIFIED HEALTHY: Exhaust Fuel Addition FB = 1.26 (< 1.4 Toyota TSB OK threshold).',
  },
  {
    id: 'dpnr_catalyst',
    name: 'D-CAT / DPNR Catalyst Assembly',
    subsystem: 'exhaust_dcat',
    teardownOrder: 5,
    explodeVector: [1.6, -1.2, -2.5],
    functionSummary:
      '4-way Diesel Particulate-NOx Reduction ceramic monolith that simultaneously traps soot (PM) and stores/reduces NOx using periodic 5th-injector dosing.',
    faultSymptoms: [
      'True core blockage causes VERY HIGH POSITIVE ΔP (+25 to +45 kPa) and sluggish boost',
      'False P2002 from blocked Pipe No.1 shows NEGATIVE ΔP (-2.7 kPa) instead',
    ],
    relatedSensors: ['DPF Differential Pressure (kPa)', 'EGT B1S1 & B1S2 (°C)', 'AF Lambda B1S1'],
    repairGuidance:
      'DO NOT replace DPNR blindly on P2002! Run TSB Step 9B (M8 bolts plugged-hose forced regen) first — if B1S2 climbs >600 °C cleanly, the catalyst core is salvageable.',
    realCaseStatus: 'warning',
    realCaseNote: 'Regen aborted by false negative ΔP; run TSB Step 9B to verify core health before replacement.',
  },

  // Order 6: EGR System & Intake Manifold
  {
    id: 'egr_valve',
    name: 'Electric EGR Valve & Lift Position Sensor',
    subsystem: 'exhaust_dcat',
    teardownOrder: 6,
    explodeVector: [1.6, 2.0, 0.8],
    functionSummary:
      'DC motor-driven poppet valve with integrated lift feedback sensor metering cooled exhaust gas into the intake manifold to reduce combustion temperature and NOx.',
    faultSymptoms: [
      'Stuck open pintle floods intake with exhaust → low MAF, smoke, stall',
      'Clogged passage (motor healthy) → ECU commands 89.8% open yet P0400 persists',
    ],
    relatedSensors: ['Target EGR Position (%)', 'EGR Lift Sensor Volt %', 'EGR Close Lrn. Val. (V)'],
    repairGuidance:
      'Remove valve, verify smooth pintle travel, and scrape carbon from seat and mating intake port. Check Close Lrn. Val. (~3.92–3.95V).',
    realCaseStatus: 'fault',
    realCaseNote: 'Motor & lift sensor healthy (3.94V Close Lrn), but soot-clogged port chokes flow → P0400.',
    microCutaway: 'egr_throttle_choke',
  },
  {
    id: 'egr_cooler',
    name: 'Water-Cooled EGR Cooler',
    subsystem: 'exhaust_dcat',
    teardownOrder: 6,
    explodeVector: [2.2, 1.5, -1.4],
    functionSummary:
      'Heat exchanger using engine coolant to drop recirculated exhaust gas temperature before it enters the EGR valve and intake plenum.',
    faultSymptoms: ['Internal fins pack solid with damp soot, causing chronic P0400 despite working EGR valve'],
    relatedSensors: ['Target EGR Position (%)', 'MAF (g/s)'],
    repairGuidance: 'Flush or ultrasonically clean EGR cooler passages whenever decarbonizing a P0400 2AD-FHV.',
    realCaseStatus: 'fault',
    realCaseNote: 'Prime carbon bottleneck contributing to P0400 insufficient EGR flow.',
    microCutaway: 'egr_throttle_choke',
  },
  {
    id: 'intake_manifold',
    name: 'Intake Manifold & Port Runners',
    subsystem: 'intake_turbo',
    teardownOrder: 6,
    explodeVector: [0.0, 1.6, 2.2],
    functionSummary:
      'Distributes boosted fresh air mixed with recirculated EGR gas into the 8 intake ports of the 16-valve cylinder head.',
    faultSymptoms: [
      'EGR soot + PCV oil mist forms tar-like crust (>3 mm narrows ports severely)',
      '3,000 RPM no-load MAF drops below Toyota 49–60 g/s spec',
    ],
    relatedSensors: ['MAF (g/s)', 'MAP (kPa)'],
    repairGuidance:
      'Mechanically remove manifold and scrape/soak clean (never spray in-situ chemical foam on heavy buildup — loosened chunks can damage valves/DPNR).',
    realCaseStatus: 'fault',
    realCaseNote: 'Soot restriction (>3 mm estimated); 2,774 RPM MAF was 47.75 g/s vs 49–60 g/s spec.',
    microCutaway: 'egr_throttle_choke',
  },

  // Order 7: VNT Turbocharger & Exhaust Manifold
  {
    id: 'vnt_turbo',
    name: 'VNT Variable-Nozzle Turbocharger',
    subsystem: 'intake_turbo',
    teardownOrder: 7,
    explodeVector: [-0.8, 0.2, -2.5],
    functionSummary:
      'Exhaust-driven turbine with ECU-actuated variable nozzle vanes coupled to an intake compressor wheel, producing up to ~2.1–2.3 bar absolute boost.',
    faultSymptoms: [
      'Carbon-seized VNT vanes cause P0299 underboost (stuck open) or P0234 overboost (stuck closed)',
      'Worn shaft seals cause excessive oil mist in intercooler',
    ],
    relatedSensors: ['VN Turbo Command (%)', 'MAP (kPa)', 'MAF (g/s)'],
    repairGuidance: 'Verify actuator rod sweeps smoothly at key-on and boost tracks 188–215 kPa under 70% load.',
    realCaseStatus: 'healthy',
    realCaseNote: 'VERIFIED HEALTHY: MAP 188–207 kPa, MAF 80.9–104.3 g/s, VNT Cmd 74% → 55%.',
    microCutaway: 'vnt_turbo',
  },
  {
    id: 'exhaust_manifold',
    name: 'Cast Exhaust Manifold',
    subsystem: 'exhaust_dcat',
    teardownOrder: 7,
    explodeVector: [0.0, 0.9, -2.0],
    functionSummary:
      'Collects high-enthalpy exhaust pulses from cylinders 1–4 and routes them to the VNT turbine scroll, EGR cooler tap, and 5th exhaust injector port.',
    faultSymptoms: ['Warped flange/gasket leak reduces turbo spool and emits soot smell in cabin'],
    relatedSensors: ['MAP (kPa)', 'EGT B1S1 (°C)'],
    repairGuidance: 'Inspect studs and multi-layer steel gasket for black soot tracks.',
  },

  // Order 8: Denso High-Pressure Fuel System
  {
    id: 'fuel_filter',
    name: 'Fuel Filter & Primer Assembly (Vacuum Side)',
    subsystem: 'fuel',
    teardownOrder: 8,
    explodeVector: [-2.4, 2.0, 2.2],
    functionSummary:
      'Removes water and micron particulates on the suction side before the Denso HP3 high-pressure pump.',
    faultSymptoms: [
      'Cracked O-ring or primer diaphragm draws air bubbles into fuel line',
      'Causes hard cold starts, erratic rail pressure drops, and stalling',
    ],
    relatedSensors: ['Actual Rail Pressure (MPa)'],
    repairGuidance: 'Install temporary clear fuel line before HP3 inlet to check for air bubbles; replace filter & seals.',
  },
  {
    id: 'hp_pump_scv',
    name: 'Denso HP3 Supply Pump & Suction Control Valve (SCV)',
    subsystem: 'fuel',
    teardownOrder: 8,
    explodeVector: [-1.8, 0.9, 1.8],
    functionSummary:
      'Cam/gear-driven radial-piston pump generating up to 180–200 MPa rail pressure. The electronic SCV meters inlet fuel volume to hold exact target rail pressure.',
    faultSymptoms: [
      'Sticking SCV produces cold-start idle RPM hunting and ±15–25 MPa rail oscillations',
      'SCV current fluctuates wildly outside 1300–1650 mA',
    ],
    relatedSensors: ['Fuel Rail Pressure (MPa)', 'Target Pump SCV Current (mA)'],
    repairGuidance: 'Monitor Target vs. Actual Rail Pressure at cold idle; replace SCV and perform Techstream fuel pump learn reset if hunting.',
    realCaseStatus: 'healthy',
    realCaseNote: 'VERIFIED HEALTHY: 98.96–111.46 MPa steady under load; SCV 1355.7–1406.1 mA.',
  },
  {
    id: 'common_rail',
    name: 'Common Rail Accumulator & FRP Sensor',
    subsystem: 'fuel',
    teardownOrder: 8,
    explodeVector: [0.0, 2.4, 1.5],
    functionSummary:
      'Forged high-pressure manifold damping pump pulsations and supplying 28–180 MPa diesel to all 4 piezo injectors, monitored by the FRP sensor and protected by a pressure discharge valve.',
    faultSymptoms: [
      'Leaking pressure discharge valve collapses actual rail pressure below target (P0093)',
    ],
    relatedSensors: ['Target vs Actual Fuel Press (MPa)'],
    repairGuidance: 'Verify zero leak-off from rail discharge valve during cranking/idle if P0093 occurs.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Tracks target rail pressure accurately (~100–111 MPa under load).',
  },
  {
    id: 'piezo_injectors',
    name: '4× Denso Piezoelectric Injectors',
    subsystem: 'fuel',
    teardownOrder: 8,
    explodeVector: [0.0, 3.0, 0.2],
    functionSummary:
      'Microsecond-response piezo crystal stack drives a hydraulic 3-way valve and control chamber for up to 5 injections per cycle (pilot, main, post) at up to 2,000 bar.',
    faultSymptoms: [
      'Feedback correction exceeding ±3.0 mm³/st indicates clogged nozzle or excessive internal leak-off',
      'Causes diesel knock, white/black smoke, and uneven idle',
    ],
    relatedSensors: ['Injection Feedback Val #1–#4 (mm³/st)', 'Injector Memory Error'],
    repairGuidance:
      'Always enter 30-digit Denso QR compensation codes in Techstream after replacement and renew copper crush washers.',
    realCaseStatus: 'healthy',
    realCaseNote: 'VERIFIED HEALTHY: Load trims -0.2, -0.2, +0.4, -0.4 mm³/st (spec ±3.0); No Memory Error.',
    microCutaway: 'piezo_injector',
  },

  // Order 9: Valvetrain, Timing Chain & Cylinder Head
  {
    id: 'timing_chain',
    name: 'DOHC Timing Chain & Sprockets',
    subsystem: 'mechanical',
    teardownOrder: 9,
    explodeVector: [-2.2, 0.8, 0.0],
    functionSummary:
      'Synchronizes crankshaft rotation to the dual overhead camshafts (0.5× speed) and HP3 pump gear with a hydraulic tensioner.',
    faultSymptoms: ['Rattle on cold start indicates worn tensioner/guides', 'Stretched chain shifts cam/crank correlation'],
    relatedSensors: ['Crankshaft Position (CKP)', 'Camshaft Position (CMP)'],
    repairGuidance: 'Align yellow/gold chain links to sprocket marks whenever servicing cylinder head.',
  },
  {
    id: 'camshafts_valves',
    name: 'Twin Camshafts, Roller Rockers & 16 Valves',
    subsystem: 'mechanical',
    teardownOrder: 9,
    explodeVector: [0.0, 2.3, 0.0],
    functionSummary:
      'Dual overhead camshafts rotating at 0.5× crank speed actuate 8 intake and 8 exhaust valves via low-friction roller rockers and hydraulic lash adjusters.',
    faultSymptoms: ['Carbon buildup on intake valve stems restricts breathing', 'Sticking HLA causes valvetrain tick'],
    relatedSensors: ['CMP Sensor', 'MAF (g/s)'],
    repairGuidance: 'Inspect valve seats and clean intake ports whenever cylinder head is removed.',
  },
  {
    id: 'cylinder_head',
    name: 'Aluminum 16V DOHC Cylinder Head',
    subsystem: 'mechanical',
    teardownOrder: 9,
    explodeVector: [0.0, 1.7, 0.0],
    functionSummary:
      'Houses combustion chamber roofs, coolant jackets, glow plugs, piezo injector bores, and intake/exhaust ports (15.8:1 compression ratio).',
    faultSymptoms: [
      'Known 2AD head gasket breach pressurizes coolant reservoir and lowers cylinder compression',
    ],
    relatedSensors: ['Coolant Temp (°C)', 'Injection Feedback Val #1–#4'],
    repairGuidance: 'Check coolant system pressure stability and verify steady 86–92 °C operating temp.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Coolant steady at 89 °C under 70.5% load — cooling/head seal healthy.',
  },

  // Order 10: Core Engine Block & Rotating Assembly
  {
    id: 'engine_block',
    name: '2AD-FHV Aluminum Engine Block (86×96 mm, 2,231 cc)',
    subsystem: 'mechanical',
    teardownOrder: 10,
    explodeVector: [0.0, -0.2, 0.0],
    functionSummary:
      'Open-deck aluminum alloy cylinder block with cast-iron liners (86.0 mm bore × 96.0 mm stroke = 2,231 cc) supporting crankshaft mains and twin balance shafts.',
    faultSymptoms: ['Liner scuffing or ring wear drops cylinder compression & spikes trim correction'],
    relatedSensors: ['CKP Sensor', 'Coolant Temp (°C)'],
    repairGuidance: 'Verify cylinder balance via Techstream compression test if a single cylinder trim exceeds +2.5 mm³/st.',
  },
  {
    id: 'rotating_assembly',
    name: 'Crankshaft, 4× Pistons/Rods, Balance Shafts & Flywheel',
    subsystem: 'mechanical',
    teardownOrder: 10,
    explodeVector: [0.0, -1.6, 0.0],
    functionSummary:
      'Forged crankshaft (1-3-4-2 firing order) with re-entrant piston bowls for 15.8:1 swirl combustion, plus twin gear-driven 2× counter-rotating balance shafts.',
    faultSymptoms: ['Dual-mass flywheel chatter at idle', 'Uneven crank angular velocity on misfire/compression loss'],
    relatedSensors: ['Engine Speed (RPM)', 'CKP Sensor'],
    repairGuidance: 'Always align balance shaft gear marks strictly with crankshaft timing mark during bottom-end assembly.',
  },

  // --- FULL EXHAUST SYSTEM (RESONATOR, MUFFLER & TAILPIPE) ---
  {
    id: 'exhaust_tailpipe',
    name: 'Mid-Exhaust Pipe, Center Resonator & Rear Muffler / Tailpipe',
    subsystem: 'exhaust_dcat',
    teardownOrder: 4,
    explodeVector: [0.8, -1.0, -2.8],
    functionSummary:
      'Routes post-DPNR scrubbed exhaust gases under the vehicle floor through an acoustic center resonator, over-axle pipe, rear muffler box, and final tailpipe exit.',
    faultSymptoms: [
      'Visible black smoke exiting tailpipe on EGR stuck open or boost leak',
      'Rusted flex joint or hanger leak before rear muffler creates exhaust drone',
    ],
    relatedSensors: ['DPF Differential Pressure Pipe No.2 (backpressure)'],
    repairGuidance: 'Check braided flex pipe and flange gaskets before DPNR/mid-pipe for soot streaks.',
  },

  // --- COOLING SYSTEM (ADVANCED MODE) ---
  {
    id: 'radiator_fans',
    name: 'Front Aluminum Radiator & Dual Electric Cooling Fans',
    subsystem: 'cooling',
    teardownOrder: 1,
    explodeVector: [0.0, 0.4, 2.8],
    functionSummary:
      'Finned cross-flow aluminum heat exchanger rejecting engine combustion and EGR cooler heat to ambient air; dual electric fans ramp up above 88 °C.',
    faultSymptoms: ['Blocked fins or dead fan relay pushes ECT above 98 °C in traffic'],
    relatedSensors: ['Coolant Temperature (ECT °C)'],
    repairGuidance: 'Flush with Toyota Super Long Life Coolant (pink) and verify both fan speeds engage.',
    realCaseStatus: 'healthy',
    realCaseNote: 'VERIFIED HEALTHY: Coolant holds steady 89 °C under 70.5% highway load.',
  },
  {
    id: 'coolant_pump_thermostat',
    name: 'Water Pump, Thermostat, Expansion Tank & Heater Core',
    subsystem: 'cooling',
    teardownOrder: 3,
    explodeVector: [-1.4, 1.4, 2.0],
    functionSummary:
      'Belt-driven impeller circulates pressurized coolant through the aluminum block, head jackets, EGR cooler, cabin heater core, and wax thermostat (opens ~82 °C).',
    faultSymptoms: [
      'Stuck-open thermostat keeps ECT below 75 °C, inhibiting DPNR regeneration',
      'Blown 2AD head gasket forces exhaust bubbles into expansion tank overflow',
    ],
    relatedSensors: ['Coolant Temperature (ECT °C)'],
    repairGuidance: 'Monitor expansion tank level and verify warm-up reaches 86–90 °C steadily.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Steady 89 °C in Freeze Frame confirms thermostat and circulation are healthy.',
  },

  // --- LUBRICATION SYSTEM (ADVANCED MODE) ---
  {
    id: 'lubrication_system',
    name: 'Oil Sump Pan, Oil Pump, Cartridge Filter & Oil Cooler',
    subsystem: 'lubrication',
    teardownOrder: 9,
    explodeVector: [0.0, -2.0, 0.6],
    functionSummary:
      'Stores 5.9 L of low-SAPS ACEA C2 5W-30 oil, pumps pressurized oil through the water-to-oil cooler and cartridge filter to crankshaft mains, VNT turbo bearings, and DOHC HLA lifters.',
    faultSymptoms: [
      'Fuel dilution from aborted DPNR regenerations raises oil dipstick level!',
      'Non-low-SAPS oil accelerates DPNR ash clogging',
    ],
    relatedSensors: ['Oil Pressure Switch', 'Oil Level Sensor'],
    repairGuidance: 'Always use ACEA C2 low-SAPS 5W-30 oil and check dipstick for diesel dilution whenever P2002 regen aborts occur.',
  },

  // --- REAR FUEL TANK & UNDERBODY LINES (ADVANCED MODE) ---
  {
    id: 'fuel_tank_lines',
    name: '60L Rear Diesel Fuel Tank & Underbody Supply / Return Lines',
    subsystem: 'fuel',
    teardownOrder: 2,
    explodeVector: [-1.5, -1.2, -2.4],
    functionSummary:
      'Saddle-shaped diesel tank with in-tank pickup strainer and level sender feeding vacuum-drawn supply fuel forward to the engine-bay filter, plus cooled return line from rail & injectors.',
    faultSymptoms: ['Corroded underbody supply line pinholes allow suction-side air ingress'],
    relatedSensors: ['Fuel Level Sender', 'Actual Rail Pressure (MPa)'],
    repairGuidance: 'Inspect quick-connect fittings and underbody steel lines for damp diesel seepage.',
  },

  // --- DRIVETRAIN & AUXILIARIES (ADVANCED MODE) ---
  {
    id: 'gearbox_transaxle',
    name: '6-Speed Manual Transaxle Gearbox (EA60) & Clutch',
    subsystem: 'drivetrain_aux',
    teardownOrder: 5,
    explodeVector: [2.6, -0.4, 0.0],
    functionSummary:
      'Bolts directly to the 2AD-FHV rear bellhousing via dual-mass flywheel & hydraulic clutch, delivering 400 Nm torque through 6 forward ratios to the front differential.',
    faultSymptoms: ['Worn dual-mass flywheel vibrates at idle', 'Slipping clutch under 2,000 RPM peak torque'],
    relatedSensors: ['Vehicle Speed Sensor (km/h)', 'Clutch Switch'],
    repairGuidance: 'Inspect DMF play whenever replacing clutch assembly.',
  },
  {
    id: 'ecu_edu_auxiliaries',
    name: 'Engine ECU, Piezo EDU Driver, Starter, A/C & Vacuum Pump',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [-2.2, 1.5, 1.6],
    functionSummary:
      'Engine ECU calculates boost/EGR/DPNR maps; high-voltage EDU fires the 4 piezo injectors; starter cranks flywheel; A/C compressor cools cabin; cam-driven vacuum pump powers brake booster.',
    faultSymptoms: [
      '12.1V undervoltage starves ECU/EDU/immobilizer bus (B2799 risk)',
      'Weak cam-driven vacuum pump causes hard brake pedal',
    ],
    relatedSensors: ['Battery Voltage (V)', 'Immobiliser Bus (B2799)'],
    repairGuidance: 'Protect ECU & Piezo EDU from voltage sag by keeping charging voltage strictly 13.8–14.4 V.',
  },
];

export const PARTS_BY_ID: Record<string, PartManifestEntry> = Object.fromEntries(
  PARTS_MANIFEST.map((p) => [p.id, p])
);

/**
 * Computes smoothly eased world explode offset for a part given master teardownProgress (0..1).
 * Outer parts (order 1) move out first; innermost core (order 10) moves last.
 */
export function computePartExplodeOffset(
  partId: string,
  teardownProgress: number
): [number, number, number] {
  const part = PARTS_BY_ID[partId];
  if (!part || teardownProgress <= 0.001) return [0, 0, 0];

  // Stagger start across teardownOrder 1..10
  const orderStart = ((part.teardownOrder - 1) / 10) * 0.65;
  const orderSpan = 0.35;
  const localT = Math.max(0, Math.min(1, (teardownProgress - orderStart) / orderSpan));
  // Smoothstep easing
  const eased = localT * localT * (3 - 2 * localT);

  const scale = 0.68;
  return [
    part.explodeVector[0] * eased * scale,
    part.explodeVector[1] * eased * scale,
    part.explodeVector[2] * eased * scale,
  ];
}
