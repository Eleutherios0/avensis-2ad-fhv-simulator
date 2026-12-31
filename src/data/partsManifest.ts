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
  | 'alternator_charging'
  | 'balance_shaft_timing'
  | 'head_gasket_cyl2'
  | 'drivetrain_diff'
  | 'suspension_loads';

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
    name: 'Air Cleaner Box & Filter Element (Driver Side +X)',
    subsystem: 'intake_turbo',
    teardownOrder: 1,
    explodeVector: [2.4, 1.4, 1.8],
    functionSummary:
      'Draws ambient atmospheric air into the 2AD-FHV induction tract and traps dust before the hot-wire MAF sensor and VNT compressor.',
    faultSymptoms: ['Restricted filter lowers high-RPM MAF', 'Unsealed housing contaminates MAF filament'],
    relatedSensors: ['MAF Sensor (g/s)', 'Intake Air Temp (IAT)'],
    repairGuidance: 'Inspect airbox seals and replace paper filter element every 15–30k km.',
  },
  {
    id: 'maf_sensor',
    name: 'Hot-Wire MAF Sensor (Driver Side +X Airbox Outlet)',
    subsystem: 'intake_turbo',
    teardownOrder: 1,
    explodeVector: [1.9, 1.8, 1.0],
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
  {
    id: 'pcv_turbo_duct',
    name: 'Corrugated Airbox-to-Turbo Duct, Rubber Sleeve & PCV Breather Hose',
    subsystem: 'intake_turbo',
    teardownOrder: 2,
    explodeVector: [2.0, 1.9, -1.1],
    functionSummary:
      'Routes metered post-MAF air from the driver-side (+X) airbox backward into the VNT compressor inlet via a soft rubber sleeve gasket, while drawing crankcase blow-by vapor from the rear-right valve cover PCV breather hose.',
    faultSymptoms: [
      'PCV rubber breather hose hardens like brittle plastic and cracks open (spraying oil mist & leaking post-MAF air)',
      'Torn soft rubber coupler sleeve inside turbo compressor mouth leaks unmeasured air AFTER the MAF sensor',
    ],
    relatedSensors: ['MAF (g/s)', 'Fuel Trim / EGR Flow Monitor (P0400)'],
    repairGuidance:
      'Squeeze-check both the short rear-right PCV hose and the corrugated turbo duct: if rock-hard or oil-soaked at the turbo clamp, install a new OEM hose & inner rubber coupler (never install brittle used rubber).',
  },

  // Order 2: Electrical & Charging Circuit
  {
    id: 'battery_bus',
    name: '12V Battery (Driver Corner +X), B31 Hall-IC Sensor (IB/THB) & 140A Bus',
    subsystem: 'mechanical',
    teardownOrder: 2,
    explodeVector: [3.2, 1.3, 2.6],
    functionSummary:
      'Supplies cranking current (>9.6V min) and houses the + terminal B31 Hall-IC Battery Current (IB B32-116: -100..+100A) & Temp (THB B32-115: 1.5–2.5 kΩ @20–30°C) sensor used by ECM RLO Smart Charging.',
    faultSymptoms: [
      'Weak battery (<9.6V cranking) corrupts IMO/IMI (A12-15/16) handshake → B2799 Immobiliser fault',
      'Drifted B31 current sensor skews RLO fuel-economy voltage target (P1550–P1552 / P1602)',
    ],
    relatedSensors: ['Battery Voltage (V)', 'Battery Current IB (A)', 'Battery Temp THB (°C)', 'B2799'],
    repairGuidance:
      'Verify cranking voltage >9.6V and B31 resistances (VC5–E2: 3–10 kΩ, THB–E2: 1.5–2.5 kΩ). For B2799 resync: attach charger & bridge DLC3 Pin 4 (CG) to Pin 13 (TC) with IG-ON for 30–35 min.',
    realCaseStatus: 'fault',
    realCaseNote: 'B2799 recorded at 0 RPM (12.5V); running bus sagged to 12.1V after 35 min drive.',
    microCutaway: 'alternator_charging',
  },
  {
    id: 'starter_motor',
    name: 'Denso 2.2 kW Starter Motor, Solenoid & Bendix Pinion Gear (28100-26010)',
    subsystem: 'mechanical',
    teardownOrder: 3,
    explodeVector: [1.8, -0.9, 2.1],
    functionSummary:
      'Maşını ilk hərəkətə gətirən əsas elektrik mühərrikidir! Açarı START-a çevirəndə 12V akkumulyatordan ~185 A cərəyan alır: üstündəki Solenoid Bendix dişlisini (10 diş) irəli (+X) itələyib Nazimçarxın (Flywheel, 48 diş) halqasına keçirir və dirsəkli valı ~245 RPM sürətlə fırladır. Mühərrik öz-özünə alışan kimi (800+ RPM) Bendix dişlisi avtomatik geri çəkilib nazimçarxdan ayrılır!',
    faultSymptoms: [
      'Zəif akkumulyator (<10V) starteri yavaş fırladır (<160 RPM) → HP3 28 MPa yığa bilmir və B2799 xətası düşür',
      'Yeyilmiş Bendix muftası boşa fırlanır (vızıltı gəlir, amma nazimçarx və porşenlər fırlanmır)',
      'Solenoid kontaktlarının yanması START vuranda tək "şıqqıltı" səsi verir',
    ],
    relatedSensors: ['Starter Signal (STA)', 'Battery Voltage (V)', 'Engine Speed (CKP RPM)'],
    repairGuidance:
      'START vuranda Battery Voltage 9.6V-dan aşağı düşməməli, starter mühərriki ən azı 200–250 RPM fırlatmalıdır.',
  },
  {
    id: 'alternator',
    name: 'Denso SE0 100A Smart Alternator (RLO + OAD Clutch Pulley)',
    subsystem: 'mechanical',
    teardownOrder: 2,
    explodeVector: [-2.6, 0.5, 2.4],
    functionSummary:
      'OEM 27060-26030 Joined-Segment-Conductor 100A generator with INA One-Way Clutch Pulley (110.5 N·m) and ECM-controlled RLO Smart Charging (RM01N3E unloaded spec @2000 RPM: 12.1–15.4V; with load >=30A: 13.6–14.4V).',
    faultSymptoms: [
      'NO OBD DTC set at 12.1–12.3V because 12.1–15.4V is inside RLO unloaded fuel-economy window!',
      'True brush wear (<4.5 mm min vs 10.5 mm std) fails Techstream Active Test (stays 12.1V @ 98% ALT duty)',
      'Seized OAD freewheel pulley causes 22mm tensioner belt chirp and rattle',
    ],
    relatedSensors: ['Battery Voltage (V)', 'Alternator Output Duty (ALT B32-54 %)', 'Alt Vol Active Test'],
    repairGuidance:
      '30-SEC ZERO-WRENCH TEST: Run Techstream Active Test "Control the Voltage of Alternator" -> command 14.8V at idle! If it jumps to 14.5–14.8V, alternator is HEALTHY (RLO eco mode). If stuck at 12.1V, replace brushes (min 4.5mm) / slip ring (min 14.0mm, rotor 2.3–2.7 kΩ) / OAD pulley.',
    realCaseStatus: 'fault',
    realCaseNote: '12.1–12.3V @ 2,426–2,693 RPM: verify immediately with Techstream RLO 14.8V Active Test!',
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
      'Disconnect both hoses at idle (TSB Test 1): if sensor reads -0.83 kPa open to atmosphere instead of 0.00 kPa, replace strictly with genuine Denso OEM 89480-20030 (aftermarket sensors misread on 2AD-FHV!) and reset learned values via Techstream.',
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
      '10-SEC WRENCH CHECK (Avensis-Forum.de): Pre-June 2007 narrow Pipe No.1 uses a 14mm union nut; upgraded wide Toyota countermeasure pipe (OEM 25706-26010 + adapter) uses a 17mm nut! Clear carbon or upgrade to 25706-26010 and confirm strong idle pulsation.',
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
    name: 'Diesel Throttle Shutter & Dual Plugs (Front-Left -X Inlet)',
    subsystem: 'intake_turbo',
    teardownOrder: 4,
    explodeVector: [-1.8, 1.4, 2.2],
    functionSummary:
      'Motorized butterfly plate on the front-passenger (-X) intake manifold inlet with TWO electrical connectors (side actuator plug + hidden bottom position plug!). Softens shutdown, throttles air for EGR draw, and aids DPNR regen.',
    faultSymptoms: [
      'Unplugged hidden BOTTOM connector throws P0488 (misleadingly labeled EGR!), kills turbo & caps engine at 2,000 RPM!',
      'Slams closed to 68–89% at idle during P0400 clogged EGR, pulling MAP down to 94–95 kPa vacuum',
    ],
    relatedSensors: ['Actual Throttle Position (%)', 'MAP (kPa)', 'P0488 / P0400'],
    repairGuidance:
      'Never force butterfly open by hand (loses calibration), and ALWAYS verify the hidden underneath electrical plug clicks in from below when reassembling!',
    realCaseStatus: 'warning',
    realCaseNote: 'Actuated to 68→89% closed at 1,000 RPM idle (pulling 94–95 kPa vacuum) trying to force EGR flow.',
    microCutaway: 'egr_throttle_choke',
  },

  // Order 5: DPNR Catalyst & 5th Exhaust Injector
  {
    id: 'fifth_injector',
    name: '5th Exhaust Fuel Addition Injector (#4 Exhaust Port)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 5,
    explodeVector: [2.1, 0.9, -1.8],
    functionSummary:
      'OEM 23710-26010/26011 Double Slit-nozzle injector (7.1–7.9 Ω @20°C, gasoline-injector-type solenoid actuation, 29 N·m, ECM pin FIV B32-105) fed at ~1.0 MPa (10.2 kgf/cm²) from the HP3 feed pump portion. Because injected fuel does not burn below 550°C substrate temp, ECU uses in-cylinder Post Injection to pre-heat DPNR before firing 5th-injector PM (>600°C) & SOx (650–700°C) regen, plus rich spikes every 1–2 min for NOx reduction.',
    faultSymptoms: [
      'Clogged nozzle or coked 25–30 cm exhaust port channel pushes FB > 1.4 (P1386 @ >=1.99, 80 km/h limp)',
      'Stuck open causes thick white smoke, AFR < 12.0:1, and DPNR > 800°C runaway',
    ],
    relatedSensors: ['Exhaust Fuel Addition FB', 'EGT B1S1/B1S2 (214.8 kΩ @20°C)', 'Planar A/F'],
    repairGuidance:
      'Verify resistance 7.1–7.9 Ω and FB < 1.4. Mounted blindly behind #4 exhaust port with a U-clip (not bolts!): CRITICAL — the spray passage curves TOWARD THE TURBO (rightward when facing hood), so bend cleaning wire/cable accordingly and dab grease to hold the seal washer.',
    realCaseStatus: 'healthy',
    realCaseNote: 'VERIFIED HEALTHY: Exhaust Fuel Addition FB = 1.26 (< 1.4 Toyota TSB OK threshold).',
  },
  {
    id: 'dpnr_catalyst',
    name: 'D-CAT Manifold Converter (NSR + DPNR) & Underfloor DOC',
    subsystem: 'exhaust_dcat',
    teardownOrder: 5,
    explodeVector: [1.9, -1.2, -2.6],
    functionSummary:
      'NCF288E dual-monolith manifold converter (upstream NSR + downstream Pt/Rh + BaCO3 wall-flow DPNR) followed by an underfloor Oxidation Catalyst (DOC). Continuously oxidizes PM via active oxygen, reduces Ba(NO3)2 -> N2 every 1–2 min, and desorbs BaSO4 sulfur at 650–700°C.',
    faultSymptoms: [
      'True core blockage (soot + incombustible non-ACEA-C2 oil ash) drives HIGH POSITIVE ΔP (+25..+45 kPa)',
      'False P2002 from blocked pre-0706 Pipe No.1 shows NEGATIVE ΔP (-2.71 kPa) instead',
    ],
    relatedSensors: ['DPF Diff Pressure (Vp = 0.75 + 0.039×ΔP)', 'EGT B1S1/B1S2', 'Planar A/F (1.8–3.4 Ω)'],
    repairGuidance:
      'DO NOT cut or replace DPNR on negative-ΔP P2002! OEM 1-trip P2002 triggers on ΔP > threshold for >10 s OR failure of EGT to rise during regen (Thermal Degradation Record). Install wide Pipe No.1 kit (25706-26010) + sensor (89480-20030) and run TSB Step 9B (>600°C). If DPNR is replaced, run IT-II/Techstream Catalyst Record Clear (or Transfer on ECU swap) to avoid P1601 Catalyst Memory Error. Always use Low-SAPS ACEA C2 5W-30 oil.',
    realCaseStatus: 'warning',
    realCaseNote: 'Regen aborted at 522°C by false negative ΔP; Step 9B proves core heats >600°C cleanly.',
  },

  // Order 6: EGR System & Intake Manifold
  {
    id: 'egr_valve',
    name: 'Dual-Valve Linear-Solenoid EGR (B54, Front-Left -X Manifold)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 6,
    explodeVector: [-1.9, 2.1, 1.8],
    functionSummary:
      'OEM 25620-26090/0R012 18.8 mm (vs 14.5 mm on 1AD-FTV) twin-poppet pressure-balanced linear solenoid (coil 6.5–7.5 Ω, sensor 3.5–6.5 kΩ, Close Learn 3.5–4.5V, 24 N·m). Healthy warm idle open EGR drops fresh MAF to 2.8–5.2 g/s (RM01N3E TIM_05)!',
    faultSymptoms: [
      '3 hidden breather ports under valve clog shut -> idle MAF stays high (13.16 g/s!) despite 89.8% EGR command (P0400)',
      'Stuck open poppet (fails light-tightness check) causes black smoke and idle stall',
    ],
    relatedSensors: ['Target EGR (%)', 'MAF (spec 2.8–5.2 g/s warm idle)', 'EGR Close Learn (3.5–4.5V)'],
    repairGuidance:
      'Remove 6× 12mm bolts (tape socket for lower nut!). CRITICAL: vacuum simultaneously while scraping the 3 intake ports (loose soot chunk under an intake valve causes instant compression loss / no-start!). Verify zero light leak past closed poppets, then pull EFI fuse for >=1 min (or Techstream) to reset EGR learn values!',
    realCaseStatus: 'fault',
    realCaseNote: 'Coil & sensor healthy (3.94V), but idle MAF = 13.16 g/s proves 3 intake ports are physically plugged!',
    microCutaway: 'egr_throttle_choke',
  },
  {
    id: 'egr_cooler',
    name: 'Su Soyuduculu 5-Qatlı EGR Soyuducu & Bypass VSV (Mühərrikin Arxası)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 6,
    explodeVector: [-2.1, 1.5, -1.7],
    functionSummary:
      'NƏDİR VƏ NİYƏ ORADADIR? Çıxış kollektorundan gələn ~450°C qaynar egzoz qazını 89°C mühərrik antifrizi ilə ~120°C-ə qədər soyudan 5-qatlı paslanmaz istilik dəyişdiricidir (soyuyan qaz sıxlaşır, silindr istiliyini aşağı salıb zəhərli NOx qazını kəskin azaldır). Soyuq işə salmada vakuum bypass klapanı (ECBV VSV 28.3–31.1 Ω) qazı qısa yolla buraxır ki, mühərrik tez qızsın. Soyudulmuş qaz başlığın +X kanalından və ön qofra borudan (25611-26010) ön EGR klapanına gedir; buradan çıxan antifriz isə birbaşa su-soyuduculu IHI RHF5V turbosunu soyudur!',
    faultSymptoms: [
      '5 daxili kanal hislə tutulduqda P0400 xətası verir (TSB EG-0041T-0412 / EG-0130T-1014)',
      'Daxili su köynəyi çatladıqda ağ tüstü və antifriz itkisi verərək yanmış başlıq araqatı (GBC) kimi aldadır!',
    ],
    relatedSensors: ['Target EGR (%)', 'Coolant Temp (°C)', 'MAF (g/s)'],
    repairGuidance:
      'Başlıq araqatını sökməzdən əvvəl EGR soyuducusunu təzyiqlə yoxlayın. KRİTİK: EGR soyuducunun antifriz şlanqlarını heç vaxt bağlamayın (tıxamayın) — onun çıxışı su-soyuduculu IHI RHF5V turbosunu qidalandırır!',
    realCaseStatus: 'fault',
    realCaseNote: 'EGR soyuducu/kanal hislənməsi P0400 axın çatışmazlığına səbəb olur.',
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
      'Mechanically remove & scrape ~1L soot buildup. Tip: the front-left PAS reservoir blocks removal unless you move the PAS tank aside or unscrew the upper-left intake manifold stud completely; bleed fuel primer after reassembly.',
    realCaseStatus: 'fault',
    realCaseNote: 'Soot restriction (>3 mm estimated); 2,774 RPM MAF was 47.75 g/s vs 49–60 g/s spec.',
    microCutaway: 'egr_throttle_choke',
  },

  // Order 7: VNT Turbocharger & Exhaust Manifold
  {
    id: 'vnt_turbo',
    name: 'IHI RHF5V (VB13/VB15) Water+Oil-Cooled VNT Turbo (E-VRV Vacuum)',
    subsystem: 'intake_turbo',
    teardownOrder: 7,
    explodeVector: [-1.1, 0.3, -2.7],
    functionSummary:
      'OEM IHI RHF5V (17201-26010/0R020, VB13/VB15) water-and-oil-cooled variable-nozzle turbocharger (unlike oil-cooled RHF4V on 1AD-FTV), driven on Avensis T25 ADT251 by a vacuum diaphragm & E-VRV duty solenoid (VN B32-84, 11.1–12.5 Ω; idle vacuum 42.2 kPa, rod travel 5.5 -> 2.0 mm).',
    faultSymptoms: [
      'Carbon-seized unison ring causes P0299 underboost / P0234 overboost (or clogged E-VRV filter)',
      'Turbine shaft play exceeding axial 0.08 mm or radial 0.110 mm passes oil into intercooler',
    ],
    relatedSensors: ['VN Turbo Command (%)', 'E-VRV Vacuum (42.2 kPa idle)', 'MAP (kPa)'],
    repairGuidance: 'Check E-VRV coil (11.1–12.5 Ω), verify 42.2 kPa idle vacuum pulling rod smoothly, torque manifold nuts to 60 N·m.',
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
    name: 'Fuel Filter, Hand Primer & Water Sedimenter (Driver-Rear +X)',
    subsystem: 'fuel',
    teardownOrder: 8,
    explodeVector: [2.5, 2.0, -1.8],
    functionSummary:
      'Tucked in the driver-rear (+X, -Z) firewall corner beside the turbo duct and brake reservoir; features 4 top hose ports, a hand primer diaphragm, and a bottom water-level sedimenter sensor plug.',
    faultSymptoms: [
      'Air leak between filter and HP3 pump causes morning no-start (return loop recirculates air bubbles back into filter!)',
      'Over-torqued spin-on bowl or unseated bottom sedimenter O-ring leaks vacuum',
    ],
    relatedSensors: ['Actual Rail Pressure (MPa)', 'Fuel Filter Water Sedimenter Switch'],
    repairGuidance:
      'Fit a clear test hose from filter outlet to HP3 to spot morning air bubbles (Auto Challenge test); tighten filter bowl strictly by hand with oiled O-ring and reconnect bottom sedimenter plug.',
  },
  {
    id: 'hp_pump_scv',
    name: 'Denso HP3 Supply Pump & SCV (Intake-Cam Driven, Cyl #4 +X End)',
    subsystem: 'fuel',
    teardownOrder: 8,
    explodeVector: [2.3, 1.5, 0.9],
    functionSummary:
      'Driven directly off the driver-side (+X, Cylinder #4) end of the intake camshaft right beside the airbox & battery! Generates 28–180 MPa rail pressure plus <=1.0 MPa feed for the nearby #4-port 5th exhaust injector.',
    faultSymptoms: [
      'Sticking SCV produces cold-start idle RPM hunting and ±15–25 MPa rail oscillations',
      'SCV current fluctuates wildly outside 1300–1650 mA',
    ],
    relatedSensors: ['Fuel Rail Pressure (MPa)', 'Target Pump SCV Current (mA)'],
    repairGuidance: 'Verify SCV coil resistance (1.5–2.7 Ω @20°C, Denso 294200 series) and Target vs. Actual Rail Pressure at cold idle; replace SCV and run Techstream fuel pump learn reset if hunting.',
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
    repairGuidance:
      'Unplug Common Rail PRD electrical connector during cranking (ydaXBdzBYcI): if diesel still gushes out the return line, the mechanical PRD seat is worn; if dry, check ECU/fueling.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Tracks target rail pressure accurately (~100–111 MPa under load).',
  },
  {
    id: 'piezo_injectors',
    name: '4× Denso G2P Piezo Injectors (IDLO Quiet Idle Mode)',
    subsystem: 'fuel',
    teardownOrder: 8,
    explodeVector: [0.0, 3.2, 0.2],
    functionSummary:
      'OEM 23670-26011/29105/0R040 (Denso 295900-0010/0110) 10-hole Piezo nozzle (max 180 MPa, vs 6-hole 170 MPa solenoid on 1AD-FTV). Internal Piezo Stack -> Piston #1/#2 -> 3-Way Valve -> Needle (0.9–1.1 MΩ bleed resistor). At warm idle, ECM activates IDLO (B32-62 -> EDU IJEN, 4.8V) to soften piezo voltage and clatter! Uncoded/wrong 30-digit QR codes trigger P1601 (Injector Memory Error).',
    faultSymptoms: [
      'Insulation breakdown (<300 MΩ @ 250V megohmmeter to body) shuts down EDU with P0200 / P1238',
      'Internal back-leakage causes hard hot/cold starts & P0093 without external drips; trim > ±3.0 mm³/st',
    ],
    relatedSensors: ['Injection Feedback #1–#4 (±3.0 mm³/st)', 'EDU INJF (B32-51)', 'IDLO (B32-62)'],
    repairGuidance:
      'CRITICAL (СТО Ковш OG8zpZszoRk): NEVER twist/rock seized 2AD-FHV piezo injectors left-right with a wrench — even unbroken ones suffer internal back-leakage and engine will not start (use axial puller only!). Disassembly (p3rDJRbPUlA): 5 mm hex; bleed internal hydraulic coupler submerged in clean diesel until rock-solid; lock 2 alignment pins. Factory copper washers strictly 3.0 mm (NEVER double-stack!); mill burned well seats (pfX6oLti6-A) and ALWAYS code 30-digit IDs in Techstream (GDqpOX4VV8A).',
    realCaseStatus: 'healthy',
    realCaseNote: 'VERIFIED HEALTHY: Load trims -0.2, -0.2, +0.4, -0.4 mm³/st (spec ±3.0); No Memory Error.',
    microCutaway: 'piezo_injector',
  },
  {
    id: 'glow_plugs_busbar',
    name: '4× Denso Ceramic Glow Plugs & Single Metal Power Busbar',
    subsystem: 'mechanical',
    teardownOrder: 5,
    explodeVector: [0.0, 2.1, 1.5],
    functionSummary:
      'Angled into the front (+Z) face of the cylinder head above the intake manifold and tied together on ONE common metal power busbar (шина) fed by a single heavy wire (pre-heats cold cylinders and cycles periodically while driving below 0°C).',
    faultSymptoms: [
      'CRITICAL TRAP: Even with 3 out of 4 glow plugs burned open, the Avensis 2AD-FHV ECM sets ZERO OBD fault codes!',
      'Starts fine all summer, then suddenly cranks 4 times to start at -10°C frost',
    ],
    relatedSensors: ['Glow Plug Relay Voltage (11–13V active)', 'Coolant Temp (°C)'],
    repairGuidance:
      'Unbolt the common busbar to test each plug individually with a 12V bulb from Battery (+). Always loosen AND tighten with a torque wrench (15–20 N·m) and apply light copper spray ONLY to lower body threads (never top terminal stub!).',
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
    repairGuidance:
      'CRITICAL (0L3dQgq8eP8 / f_RyUEq8aPs): Before removing balance shaft housing, insert an M6 locking bolt into the threaded hole aligned with letter "B" at Cyl #1 TDC! Clean sludge from oil wells and ALWAYS pre-load ("взводить") the anti-backlash scissor gear ("разрезная шестерня") before reinstalling to prevent loud gear whine.',
    microCutaway: 'balance_shaft_timing',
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
    name: 'EA60 6-Pilləli Qutu, LuK DMF/Mufta & ÖN DİFERENSİAL (FWD)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 5,
    explodeVector: [3.2, -0.3, 0.0],
    functionSummary:
      'Mühərrikdən gələn 400 Nm tork əvvəlcə LuK 415 0284 10 ikikütləli nazimçarxdan (DMF) və 240mm SAC muftadan keçib EA60 giriş valına ötürülür. Val #1 (1–4-cü pillələr, baş ötürmə 3.777) və Val #2 (5–6–R, baş ötürmə 3.238) 42-dişli ÖN DİFERENSİAL tac dişlisini fırladır. QEYD: Avensis T25 2.2 D-CAT ön çəkişlidir (FWD) — diferensial arxada deyil, məhz bu qutunun daxilində öndə yerləşir!',
    faultSymptoms: [
      'Aşınmış LuK DMF boş gedişdə taqqıldayır və mühərrik sönəndə zərbə verir',
      'Qatı 75W-90 yağ soyuqda 1/2-ci pilləni sərtləşdirir (yalnız 2.3 L SAE 75W API GL-4 LV tələb olunur!)',
    ],
    relatedSensors: ['Vehicle Speed SPD (A12-14)', 'Neutral Position Switch'],
    repairGuidance:
      'Yalnız 2.2–2.3 L Toyota Gear Oil LV SAE 75W GL-4 tökün. 24 mm boşaltma tıpası sağ tərəfdə, 24 mm doldurma tıpası ön üzdədir. "Kəsik" düyməsindən tam mühərrik→diferensial→təkər zəncirinə baxın!',
    microCutaway: 'drivetrain_diff',
  },
  {
    id: 'front_wheels_axles',
    name: 'Ön Qranat Aksları (Sol Qısa + Sağ 2-Hissəli Aralıq Val) & 205/55 R16 Ön Təkərlər',
    subsystem: 'drivetrain_aux',
    teardownOrder: 4,
    explodeVector: [0.0, -1.4, -1.6],
    functionSummary:
      'EA60 ön diferensialından çıxan fırlanma momentini hər iki ön təkərə (50/50) ötürür. Sol tərəfdə (+X) qısa yarımox, sağ tərəfdə (-X) isə 400 Nm tork zamanı sükanı yana çəkməməsi ("torque steer" olmaması) üçün mühərrik blokuna bərkidilmiş Dayaq Podşipnikli (64 N·m) 2-hissəli bərabər bucaqlı aralıq val + daxili 3-pərli Tripod və xarici Rzeppa/Birfield qranatları işləyir!',
    faultSymptoms: [
      'Cırılmış xarici qranat pılniki tam sükan dönəndə "tıq-tıq" səsi yaradır',
      'Aşınmış daxili Tripod oynağı 60–90 km/saat sürətlənmədə gövdədə titrəmə yaradır',
      'Sağ aralıq valın dayaq podşipniki aşınanda sürətlə artan uğultu verir',
    ],
    relatedSensors: ['Ön Sol/Sağ ABS Təkər Sürət Sensorları (Tone Ring)', 'Vehicle Speed (km/h)'],
    repairGuidance:
      'Daxili və xarici pılnikləri müntəzəm yoxlayın; sağ aralıq val podşipnikini 64 N·m ilə bərkidin. Qutuda pilləni (1–6, R) dəyişib asqının necə oynaqla işlədiyini canlı izləyin.',
    microCutaway: 'drivetrain_diff',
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
  {
    id: 'pas_reservoir_dipstick',
    name: 'Power Steering (PAS) Fluid Reservoir & Yellow Engine Oil Dipstick (-X)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [-2.3, 1.5, 2.3],
    functionSummary:
      'Mounted at the front-passenger (-X, +Z) corner right behind the coolant expansion tank and beside Cylinder #1, paired with the yellow-ring engine oil dipstick tube rising from the front oil sump.',
    faultSymptoms: [
      'Physically blocks intake manifold removal unless PAS reservoir is unbolted or upper-left manifold stud is extracted',
      'Rising oil level above FULL mark on dipstick warns of diesel dilution from aborted P2002 DPNR regenerations!',
    ],
    relatedSensors: ['Oil Sump Level Sensor (Front Sump Face)'],
    repairGuidance:
      'Check yellow dipstick regularly for rising oil level / diesel smell whenever P2002 occurs, and unclip PAS reservoir aside before pulling the intake manifold.',
  },

  // --- GROUP A: MISSING ENGINE-BAY MECHANICALS & ALL ENGINE SENSORS ---
  {
    id: 'belt_tensioner_pas_pump',
    name: '22mm Auto Belt Tensioner, Idler Pulley & Hydraulic PAS Pump (-X)',
    subsystem: 'mechanical',
    teardownOrder: 3,
    explodeVector: [-2.8, 0.2, 0.4],
    functionSummary:
      'Spring-loaded 22mm serpentine belt auto-tensioner, grooved idler pulley, and belt-driven vane-type Power Steering (PAS) hydraulic pump mounted on the passenger (-X) front-accessory face of the 2AD-FHV block.',
    faultSymptoms: [
      'Worn tensioner damper or seized alternator OAD clutch causes belt chirp/rattle at idle',
      'Low PAS fluid or worn vane pump whines when turning steering wheel at lock',
    ],
    relatedSensors: ['Power Steering Pressure Switch'],
    repairGuidance:
      'Release belt tension with a 22mm long wrench on the tensioner hex boss; inspect belt ribs and OAD pulley freewheel together.',
  },
  {
    id: 'mls_head_gasket_rockers',
    name: 'MLS Head Gasket, 16× Roller Rockers & Hydraulic Lash Adjusters (HLA)',
    subsystem: 'mechanical',
    teardownOrder: 9,
    explodeVector: [0.0, 2.0, 0.0],
    functionSummary:
      'Multi-Layer Steel (MLS) head gasket sealing the open-deck aluminum 2AD-FHV block (famous weak point on early pre-2009 2AD engines) plus 16 low-friction needle-roller rocker arms and oil-pressurized HLAs.',
    faultSymptoms: [
      'Breached 2AD MLS head gasket pushes combustion gases into coolant (overflowing expansion tank, CO2 test turns green!)',
      'Sludged HLA lifters cause cold valvetrain ticking',
    ],
    relatedSensors: ['Coolant Temp ECT (°C)', 'Cylinder Compression Balance'],
    repairGuidance:
      'Classic 200k–350k km 2AD-FHV failure (ZB8mi-9ECXs / YECtn5Xcdk4 / lyJqZ4c_6Ew): MLS gasket burns at Cylinder #2 into the cooling jacket, pressurizing hoses like soda. Always pressure-test EGR cooler first; if head is pulled, inspect Cyl #2 crescent erosion, skim cylinder head, AND straightedge-check aluminum block deck drop ("просел блок").',
    realCaseStatus: 'healthy',
    realCaseNote: 'Coolant holds steady 89 °C under 70.5% load — head gasket seal verified healthy.',
    microCutaway: 'head_gasket_cyl2',
  },
  {
    id: 'engine_bay_sensors',
    name: 'Engine-Bay Sensors (CKP, CMP, ECT, MAP, IAT2, Oil Press, E-VRV, ECBV VSV, Fuel Temp)',
    subsystem: 'mechanical',
    teardownOrder: 2,
    explodeVector: [0.0, 2.6, 0.0],
    functionSummary:
      'All 9 core engine-operation sensors & vacuum solenoids at exact 2AD-FHV locations (clean sensor bodies without wiring clutter): CKP (lower -X crank), CMP (+X rear cam), ECT (-X coolant outlet), MAP & IAT2 (intake manifold), Oil Pressure Switch (-X lower block), Fuel Temp (HP3), E-VRV VNT solenoid (+X rear), and ECBV EGR bypass VSV (-X rear).',
    faultSymptoms: [
      'Failed CKP/CMP prevents injection sync (crank no-start, P0335/P0340)',
      'Faulty E-VRV solenoid (11.1–12.5 Ω) kills VNT turbo vacuum below 3,000 RPM',
    ],
    relatedSensors: ['CKP', 'CMP', 'ECT', 'MAP', 'IAT2', 'Oil Press', 'E-VRV', 'ECBV VSV', 'Fuel Temp'],
    repairGuidance:
      'Check live readings in Techstream Data List: cold-soaked ECT/IAT/Fuel Temp should all match ambient within ±3 °C.',
  },
  {
    id: 'ac_condenser_lines',
    name: 'Front A/C Condenser Radiator & Aluminum Refrigerant Lines',
    subsystem: 'cooling',
    teardownOrder: 1,
    explodeVector: [0.0, 0.5, 3.6],
    functionSummary:
      'Parallel-flow aluminum A/C condenser mounted directly ahead of the engine coolant radiator (Z = +4.92), paired with high/low-pressure hard lines running to the belt-driven -X A/C compressor.',
    faultSymptoms: [
      'Stone damage on front condenser fins leaks R134a refrigerant',
      'Clogged condenser/radiator sandwich restricts airflow and raises coolant temp in summer traffic',
    ],
    relatedSensors: ['A/C Refrigerant Pressure Sensor'],
    repairGuidance:
      'Rinse debris gently between condenser and coolant radiator fins whenever servicing the front cooling stack.',
  },
  {
    id: 'engine_mounts_shift_cables',
    name: '4× Engine/EA60 Mounts, Hydraulic Clutch Slave (CSC) & Shift Cables',
    subsystem: 'drivetrain_aux',
    teardownOrder: 5,
    explodeVector: [1.4, -1.2, 0.8],
    functionSummary:
      '4-point rubber-hydraulic powertrain mounts (front/rear torque mounts on subframe + right timing mount + left EA60 gearbox mount), concentric hydraulic clutch slave cylinder (CSC) inside the bellhousing, and twin mechanical gearshift selector cables.',
    faultSymptoms: [
      'Torn front/rear subframe torque mounts cause cabin diesel vibration and gearshift clunk on throttle',
      'Leaking concentric CSC drops clutch pedal to floor and drips brake fluid from bellhousing seam',
    ],
    relatedSensors: ['Clutch Pedal Switch', 'Neutral Position Switch'],
    repairGuidance:
      'Inspect front and rear torque mounts from underneath; replace concentric CSC whenever servicing the LuK DMF/SAC clutch.',
  },

  // --- GROUP B: TRUE 1:1 SCALE AVENSIS T25 CHASSIS (STEERING, SUSPENSION, REAR WHEELS & BRAKES) ---
  {
    id: 'steering_system',
    name: '3-Qollu Sükan, Kardan U-Joint Valı, Hidravlik Reyka & Ackermann Tiyaqaları (±36.5°)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 4,
    explodeVector: [0.0, -1.6, -1.6],
    functionSummary:
      'Avensis T25-in tam işlək hidravlik sükan və Ackermann dönmə mexanizmi: 3-qollu sükan çarxı (±540°, 3 tam dövr), 2 ədəd fırlanan kardan oynaqlı (U-joint) teleskopik sükan valı, hidravlik paylayıcı klapan və helikal şesternya (pinion), şəffaf korpus daxilində ±68 mm sağa-sola sürüşən dişli xrom reyka mili, sıxılıb-açılan qarmon rezin körüklər, daxili/xarici sükan tiyaqaları (şarovoy ucluqlar) və dönmə yumruğunun (kulakın) arxa döymə qolları. Ackermann həndəsəsi sayəsində döngədə daxili təkər 36.5°, xarici təkər isə 29.5° dönür (R_min = 5.4 m)!',
    faultSymptoms: [
      'Aşınmış daxili tiyaqa ("yabloko") və ya reyka vtulkası çuxurlarda sükan boşluğu və taqqıltı yaradır',
      'Cırılmış qarmon rezin körük reyka milinə su/qum buraxaraq hidravlik salnikləri sıradan çıxarır',
      'Teleskopik ara sükan valının şlis aşınması tam dönüşlərdə taqqıltı verir (Toyota T25 geri-çağırma bülleteni)',
    ],
    relatedSensors: ['VSC Sükan Bucağı Sensoru', 'Hidravlik PAS Nasosu (8–85 bar)'],
    repairGuidance:
      'A / D düymələri və ya ekrandakı sükan çarxı ilə təkərləri tam sola/sağa çevirib "Kilid" vurun, sonra "Sükan & Reyka" kamerası ilə kardan U-joint-lərin fırlanmasını, dişli reykanın sürüşməsini və qranatların (CV joint) əyilməsini canlı izləyin.',
  },
  {
    id: 'front_suspension_subframe',
    name: 'Ön MacPherson Asqısı, Podramnik, L-Şəkilli Alt Qollar & Stabilizator (61% Statik Yük)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 4,
    explodeVector: [0.0, -2.0, 1.4],
    functionSummary:
      'Avensis T25 2.2 D-CAT avtomobilinin ~61% çəkisini (~930 kg) daşıyan müstəqil MacPherson ön asqısı: hidroformlanmış polad podramnik (4 rezin yastıqla), ştamplanmış L-şəkilli alt qollar (ön üfüqi + arxa şaquli "saylentblok" + şarovoy), çuqun dönmə yumruğu (kulak), canlı sıxılan 6.5-dövrəli spiral yaylar + amortizatorlar + stoyka rezinləri və D-vtulkalı ön stabilizator ("stoykalar" ilə amortizatora bağlıdır).',
    faultSymptoms: [
      'Aşınmış stabilizator stoykaları və ya şarovoy çuxurlarda kəskin taqqıltı verir',
      'Cırılmış arxa şaquli saylentblok əyləcdə ön təkərin geriyə oynamasına səbəb olur',
      'Yağ buraxan MacPherson amortizator əyləcdə burnun həddən artıq çökməsinə ("dive") səbəb olur',
    ],
    relatedSensors: ['Ön Sol/Sağ ABS Təkər Sürət Sensorları'],
    repairGuidance:
      'Əyləcə basdıqda və ya enişdə çəkinin ön oxa necə yükləndiyini (61% → 75%+) və ön MacPherson yaylarının sıxılmasını 3D-də canlı izləyin. "Kəsik" düyməsi ilə tam yük sxemini açın.',
    microCutaway: 'suspension_loads',
  },
  {
    id: 'rear_suspension_wheels',
    name: 'Arxa Double-Wishbone Müstəqil Asqı (4-Qollu IRS) & Sərbəst Fırlanan FWD Arxa Təkərlər',
    subsystem: 'drivetrain_aux',
    teardownOrder: 3,
    explodeVector: [0.0, -1.4, -3.2],
    functionSummary:
      'Avensis T25-in real fotoşəkillərlə təsdiqlənmiş 4-qollu müstəqil Double-Wishbone arxa asqısı (2,700 mm baza, ~39% statik çəki / ~595 kg): arxa polad podramnik (51206-05060) + 4 böyük saylentblok, düz ştamplanmış aşağı eninə qol (eksantrik razval boltu ilə), koaksial (iç-içə) arxa yay+amortizator stoykasının ətrafını qucaqlayan U-şəkilli yuxarı kamber qolu (48770/48790), altıbucaqlı muftalı tənzimlənən sxojdeniye ("toe") qolu, önə uzanan uzununa Trailing Arm (48710/48720 — birbaşa alt gövdə yuvasına bağlanır), 14mm vtulkalı arxa stabilizator + şaquli stoykalar və əl əyləci trosları. VACİB: FWD olduğu üçün arxada diferensial və kardan YOXDUR!',
    faultSymptoms: [
      'Paslanıb tutulmuş sarı eksantrik razval/sxojdeniye boltları 4-təkərli razval tənzimləməsinə mane olur',
      'Aşınmış uzununa trailing arm saylentbloku yoxuşda/çuxurda arxa hissəni yellədir',
      'Tutulmuş baraban-içi (drum-in-hat) əl əyləci bəndləri arxa topu qızdırır',
    ],
    relatedSensors: ['Arxa Sol/Sağ ABS/VSC Təkər Sürət Sensorları'],
    repairGuidance:
      'Yoxuşa (+15%) qalxanda və ya qaz verəndə çəkinin ön oxdan arxa Double-Wishbone yaylarına necə keçdiyini canlı görün. Arxa qollar yolla gələn yan və şaquli yükləri təkərləri bir-birindən müstəqil saxlayaraq udur.',
    microCutaway: 'suspension_loads',
  },
  {
    id: 'hydraulic_brake_system',
    name: 'Master Cylinder, ABS/VSC Hydraulic Actuator Block & 4-Wheel Brake Lines',
    subsystem: 'drivetrain_aux',
    teardownOrder: 3,
    explodeVector: [2.4, 1.4, -2.2],
    functionSummary:
      'Tandem brake master cylinder on the driver-side (+X) vacuum booster feeding the nearby ABS/VSC Hydraulic Actuator Block (+X rear engine bay), which distributes independent modulated hydraulic pressure through rigid steel lines to all 4 front and rear disc brake calipers.',
    faultSymptoms: [
      'Air in hydraulic lines or worn master cylinder seals cause spongy brake pedal',
      'Rusted rear underbody brake hard-lines risk sudden pressure loss',
    ],
    relatedSensors: ['Brake Fluid Level Switch', 'ABS/VSC Pressure & 4× Wheel Speed Sensors'],
    repairGuidance:
      'Flush DOT 4 brake fluid every 2 years and inspect rear underbody brake hard-lines for corrosion.',
  },

  // --- STRUCTURAL MONOCOQUE UNIBODY CHASSIS (BODY-IN-WHITE, NO INTERIOR) ---
  {
    id: 'unibody_front_frame',
    name: 'Ön Monokok Şassi: Lonjeronlar, MacPherson Stakanları, Televizor & Motor Şiti',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [0.0, 1.6, 2.2],
    functionSummary:
      'Avensis T25 kuzovunun əsas ön yükdaşıyıcı polad karkası: ön bamper balkası + zərbə qutuları (crush cans), radiator dəstək çərçivəsi ("televizor"), sağ/sol qutu-profilli ön lonjeronlar (mühərrik və EA60 qutu yastıqları məhz bu lonjeronların üstünə bərkidilir!), ön MacPherson amortizator "stakanları" (üst 3 bolt buraya oturur) və mühərrik bölməsini salondan ayıran polad motor şiti (firewall).',
    faultSymptoms: [
      'Ağır ön zərbədən sonra əyilmiş lonjeron ön razval/kaster bucağını pozur',
      'Paslanmış stakan yuxarı dayağı amortizatorun üstündə taqqıltı və çat yaradır',
    ],
    relatedSensors: ['Ön SRS Zərbə Sensorları'],
    repairGuidance:
      'Kuzovu gizlədib yalnız Şassi karkasını açıq saxlayın — mühərrik yastıqlarının, ön podramnikin və MacPherson stoykalarının polad karkasa birə-bir necə bağlandığını görün.',
    microCutaway: 'suspension_loads',
  },
  {
    id: 'unibody_floor_sills',
    name: 'Alt Döşəmə, Mərkəzi Egzoz Tuneli, Poroqlar & Arxa Trailing-Arm Yuvaları',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [0.0, -1.8, 0.0],
    functionSummary:
      'Avtomobilin bütün bükülmə və burulma sərtliyini təmin edən ştamplanmış alt gövdə: güclü sağ/sol qutu-profilli poroqlar (4 domkrat yeri ilə), mərkəzi egzoz/tros tuneli, 3 eninə döşəmə balkası, arxa oturacaq pilləsi (60L yanacaq çəninin önündə) və arxa uzununa "Trailing Arm" qollarının birbaşa bərkidildiyi iki-qulaqlı polad şassi yuvaları.',
    faultSymptoms: [
      'Domkrat yerlərində və poroq kənarlarında paslanma alt gövdə sərtliyini azaldır',
      'Zədələnmiş trailing-arm şassi yuvası arxa oxun həndəsəsini pozur',
    ],
    relatedSensors: ['Alt Gövdə ABS & Yanacaq Xətləri'],
    repairGuidance:
      'Avtomobili qaldırarkən yalnız poroqların altındakı 4 sarı gücləndirilmiş domkrat nöqtəsindən istifadə edin.',
    microCutaway: 'suspension_loads',
  },
  {
    id: 'unibody_rear_structure',
    name: 'Arxa Lonjeronlar, Yay/Amortizator Stakanları, Zapaska Çuxuru & Çən Kəmərləri',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [0.0, 1.4, -2.6],
    functionSummary:
      'Arxa Double-Wishbone asqısını və 60L yanacaq çənini daşıyan arxa şassi karkası: arxa podramnikin 4 böyük saylentblokunun bağlandığı şaquli polad qüllələr, arxa spiral yayların yuxarı oturduğu qaynaqlı polad yay kasaları, arxa amortizatorların yuxarı stakanları, baqaj döşəməsi + ehtiyat təkər (zapaska) çuxuru, 2 polad yanacaq çəni kəməri, 3 rezin egzoz asqısı və arxa bamper balkası.',
    faultSymptoms: [
      'Paslanmış yanacaq çəni kəmərləri 60L çənin sallanmasına səbəb ola bilər',
      'Qırılmış rezin egzoz asqıları səsboğucunun alt gövdəyə dəyib səs salmasına səbəb olur',
    ],
    relatedSensors: ['Arxa Park/ABS Kabelləri'],
    repairGuidance:
      'Arxa asqı qolları və amortizatorların yuxarı uclarının arxa lonjeron və təkər tağı stakanlarına necə oturduğunu "Arxa IRS" kamerasından yoxlayın.',
    microCutaway: 'suspension_loads',
  },
  {
    id: 'unibody_roof_cage',
    name: 'Üst Polad Dam Karkası: A/B/C/D Dirəkləri, Dam Lonjeronları & 4 Eninə Qövs',
    subsystem: 'drivetrain_aux',
    teardownOrder: 1,
    explodeVector: [0.0, 2.8, -0.4],
    functionSummary:
      'Avensis T25 Universal (ADT251) kuzovunun üst təhlükəsizlik qəfəsi və tavan skeleti: motor şitindən qalxan qutu-profilli A-dirəkləri, bütöv yan dam lonjeronları (cantrails), ön alın şüşəsi və arxa baqaj qapağı tavan balkaları, poroqlardan tavana qaynaqlanan B/C/D dirəkləri və tavan vərəqini saxlayan 4 ədəd ştamplanmış eninə polad tavan qövsü (roof bows).',
    faultSymptoms: [
      'Aşma və ya yan zərbə zamanı B-dirəyi və 4 eninə tavan qövsü salon həcmini qoruyur',
      'Tavan reylinqlərinin yükü birbaşa yan dam lonjeronlarına (cantrails) ötürülür',
    ],
    relatedSensors: ['Yan Pərdə Hava Yastıqları (SRS Curtain Airbags)'],
    repairGuidance:
      'Kuzovu gizlətdikdə belə Şassi Karkası açıq ikən tavanın 4 eninə polad qövsü və bütün dirəklərin alt poroqlara necə bağlandığı aydın görünür.',
    microCutaway: 'suspension_loads',
  },

  // --- PHOTO-VERIFIED UNDER-HOOD AVENSIS T25 (2AD-FHV) SENSORS, HARNESS & BAY MODULES ---
  {
    id: 'map_sensor_filter',
    name: 'MAP Boost Sensoru (89421-20200) & Ağ Vakuum Qaz Filtri (90917-11036)',
    subsystem: 'intake_turbo',
    teardownOrder: 3,
    explodeVector: [-1.4, 1.5, 1.8],
    functionSummary:
      'EGR klapanının düz yanında (-X ön tərəf) yerləşən Denso 89421-20200 mütləq təzyiq (boost) sensoru və onu yağ buxarı/hisdən qoruyan ağ silindrik 90917-11036 qaz filtri. Giriş kollektorundakı təzyiqi (boş dövriyyədə ~99–101 kPa, yükdə 185–230 kPa) ECM-ə ötürür.',
    faultSymptoms: [
      'Ağ 90917-11036 qaz filtri yağlı hislə tutulduqda turbo doldurma cavabı gecikir və P0105/P0299 yaranır',
      'P0400 zamanı drossel 89% bağlandığı üçün MAP boş dövriyyədə 94–95 kPa vakuuma düşür',
    ],
    relatedSensors: ['MAP (kPa)', 'Baro Pressure (kPa)', 'VN Turbo Command (%)'],
    repairGuidance:
      'EGR-i açarkən yanındakı ağ qaz filtrini və şlanqını üfürüb yoxlayın — yağla dolubsa 90917-11036 yenisi ilə dəyişin.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Sensor sağlamdır: yük altında 188–207 kPa boost göstərir; boş dövriyyədə 94–95 kPa düşməsi P0400 drossel bağlanmasıdır.',
  },
  {
    id: 'evrv_vacuum_solenoid',
    name: 'Qəhvəyi Denso E-VRV VNT Solenoidi (25819-27050) & ECBV Bypass VSV',
    subsystem: 'intake_turbo',
    teardownOrder: 3,
    explodeVector: [1.6, 1.4, -1.8],
    functionSummary:
      'Mühərrik arxasında yerləşən qəhvəyi Denso 25819-27050 PWM vakuum tənzimləyici klapanı (11.1–12.5 Ω): vakuum nasosundan və arxa vakuum çənindən ("бочонок") gələn vakuumu tənzimləyib IHI RHF5V VNT turbo kürəklərini idarə edir. Yanındakı ECBV VSV (90910-12259) isə EGR soyuducu bypass klapanını açır.',
    faultSymptoms: [
      'Şişmiş/çatlamış rezin vakuum şlanqı və ya sızan vakuum çəni boş dövriyyə vakuumunu 42 kPa-dan ~3 kPa-a salır (qəfil P0299 güc itkisi)',
      'E-VRV altındakı kiçik atmosfer filtri tutulduqda turbo təzyiqi dalğalanır',
    ],
    relatedSensors: ['VN Turbo Command (%)', 'E-VRV Vacuum (42.2 kPa idle)', 'MAP (kPa)'],
    repairGuidance:
      'E-VRV sarğısını ölçün (11.1–12.5 Ω) və arxa vakuum çəninin ("бочонок") bütün nazik rezin şlanqlarını vakuum pompası ilə yoxlayın.',
    realCaseStatus: 'healthy',
    realCaseNote: 'Sağlam: VNT Command 74% → 55% düzgün idarə olunur.',
  },
  {
    id: 'engine_wiring_harness',
    name: 'Mühərrik Kabel Kanalı (82121-05xxx), 4× Piezo Fişləri & Qapaq Şpilkaları',
    subsystem: 'mechanical',
    teardownOrder: 2,
    explodeVector: [0.0, 2.2, 1.2],
    functionSummary:
      'Klapan qapağının ön (+Z) və sürücü (+X) tərəfindən keçən sərt qara plastik kabel kanalı: 4 ədəd Denso Piezo farsunka 2-pinli fişini, közərmə şamı şinası xəttini, FRP reyka sensorunu və üst plastik D-CAT səsboğucu qapağının oturduğu 2 şaquli şpilkalı kronşteyni daşıyır.',
    faultSymptoms: [
      'İstidən sərtləşmiş Piezo fiş kilidləri qırıldıqda vibrasiyadan kontakt kəsilir (P0200 / silindr atması)',
      'Zədələnmiş izolyasiya yüksək gərginlikli EDU (~150V) qısaqapanmasına səbəb olur',
    ],
    relatedSensors: ['EDU INJF (B32-51)', 'Injector #1–#4 Pulse'],
    repairGuidance:
      'Piezo fişlərini çıxararkən qızmış plastik kilidi zorlamayın; mütləq "klik" səsi eşidənədək yerinə oturdun.',
  },
  {
    id: 'ac_lines_service_ports',
    name: 'Kondisioner Alüminium Boruları, H/L Servis Portları & Təzyiq Sensoru (88719-33020)',
    subsystem: 'cooling',
    teardownOrder: 2,
    explodeVector: [-2.2, 1.8, -1.6],
    functionSummary:
      'Motor şiti (firewall) boyunca uzanıb sərnişin (-X) qanadından A/C kondensator və kompressora gedən qoşa parlaq alüminium soyuducu qaz boruları (R134a), mavi L (aşağı təzyiq) / qırmızı H (yüksək təzyiq) dolum portları və 88719-33020 təzyiq sensoru.',
    faultSymptoms: [
      'Qaz təzyiqi 2 bar-dan aşağı düşdükdə 88719-33020 sensoru kompressor muftasını qorumaq üçün bağlayır',
      'Servis portu qapaqları itdikdə nippeldən R134a sızması yaranır',
    ],
    relatedSensors: ['A/C Pressure Sensor (88719-33020)', 'Cooling Fan Request'],
    repairGuidance:
      'Kapot altında motor şiti üstündə parıldayan 2 nazik alüminium boru məhz kondisioner xəttidir — üstündəki H və L qapaqları həmişə bağlı olmalıdır.',
  },
  {
    id: 'glow_relay_box2',
    name: 'Mühərrik Bölməsi Rele Qutusu №2 & Közərmə Şamı Relesi (28610-67010)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [-2.8, 1.4, 1.2],
    functionSummary:
      'Sərnişin (-X) qanadında yerləşən əlavə rele bloku və ayrıca alüminium gövdəli Denso 28610-67010 (156700-0671) közərmə şamı güc relesi — soyuq işə salmada 4 şama ~60–80 A cərəyan verir.',
    faultSymptoms: [
      'Yanmış/yapışmış 28610-67010 relesi şaxtalı havada uzun starter fırlatmasına və ya akkumulyatorun boşalmasına səbəb olur',
    ],
    relatedSensors: ['Glow Plug Relay Output', 'Battery Voltage (V)'],
    repairGuidance:
      'Soyuq səhər açarı IG-ON edəndə şam şinasında 12V yoxdursa, ilk növbədə bu -X qanaddakı 28610-67010 relesini və 80A GLOW qoruyucusunu yoxlayın.',
  },
  {
    id: 'washer_tank',
    name: 'Ön Şüşə Yuyan Maye Çəni & Mavi Qapaq (85315-05xxx)',
    subsystem: 'cooling',
    teardownOrder: 2,
    explodeVector: [-2.8, 1.2, 2.4],
    functionSummary:
      'Ön-sol (-X, sərnişin tərəf) qanad boşluğunda, antifriz genişlənmə çəninin və HPS sükan yağı çəninin düz yanında yerləşən şüşə yuyan (və ksenon fara yuyan) su çəni.',
    faultSymptoms: [
      'Qışda donmayan maye tökülmədikdə alt hissədəki nasos motoru çatlayır',
    ],
    relatedSensors: ['Washer Level Switch'],
    repairGuidance:
      'Kapotun sol-ön (-X) küncündəki 3 qapaq ardıcıllığı: mavi qapaq = Şüşə yuyan su, sarı qapaq = Antifriz (SLLC), qara yumru qapaq = Sükan hidravlikası (PAS/ATF).',
  },
  {
    id: 'brake_master_reservoir',
    name: 'Əyləc Vakuum Gücləndiricisi, Baş Silindr & Şəffaf Maye Çəni (47201-05xxx)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 3,
    explodeVector: [2.2, 1.4, -2.2],
    functionSummary:
      'Sürücü (+X) tərəfdə hava filtri qutusunun arxasında, motor şitinə bərkidilmiş iri qara vakuum gücləndirici barabanı, baş əyləc silindri (DOT 4 şəffaf çən + qara qapaq + səviyyə sensoru) və paylayıcı valdan işləyən vakuum nasosundan gələn əks-klapanlı vakuum borusu.',
    faultSymptoms: [
      'Vakuum nasosu və ya əks-klapan sızdıqda əyləc pedalı daş kimi sərtləşir',
      'DOT 4 səviyyəsi MIN-ə düşdükdə paneldə qırmızı əyləc xəbərdarlıq işığı yanır',
    ],
    relatedSensors: ['Brake Fluid Level Switch', 'Brake Pedal Switch'],
    repairGuidance:
      'DOT 4 əyləc mayesi hər 2 ildən bir dəyişdirilməlidir (eyni çən EA60 hidravlik mufta silindrini də qidalandırır!).',
  },

  // --- 1:1 STUDIO CAD EXPANSION: EVERY THIN PIPE, BRACKET, COOLER, SENSOR & BAY MODULE (27 NEW OEM ENTRIES) ---
  {
    id: 'hp_injector_lines_clamps',
    name: '5× 6mm Yüksək Təzyiq Polad Boruları & Rezin-Yastıqlı P-Klamlar (23701–23704 / 23801)',
    subsystem: 'fuel',
    teardownOrder: 2,
    explodeVector: [0.0, 2.5, 0.9],
    functionSummary:
      'Common Rail (23810-0R010) reykasından 1,800 bar təzyiq altında 4 Piezo forsunkaya gedən 4 ədəd CNC-əyilmiş 6.0mm polad boru (23701–23704-26010) + HP3 nasosundan reykanın 5-ci radial girişinə gələn 6.4mm qida borusu (23801-26010) və vibrasiya çatlarının qarşısını alan 3 ədəd rezin-yastıqlı sinklənmiş polad P-klamı (23769). #2 boru qara yağ qapağının solundan S-döngə ilə fırlanır.',
    faultSymptoms: [
      'P-klamlar sökülüb yenidən taxılmadıqda 1,800 bar pulsasiya polad boruda mikro-çat yaradıb yanacaq püskürdür',
      '17mm qaykalar normadan az sıxıldıqda (35 N·m) reyka təzyiqi düşür və P0093 yanır',
    ],
    relatedSensors: ['Fuel Rail Pressure (FRP 30–180 MPa)'],
    repairGuidance:
      'Bütün 5 polad borunun rezin-yastıqlı P-klamlarını mütləq yerinə bərkidin; 17mm birləşmə qaykalarını 35 N·m momentlə sıxın.',
  },
  {
    id: 'injector_return_rail',
    name: '4.5mm Lehimli Polad Forsunka "Obratka" Magistralı & 4 Banjo Boltu (23760-26010)',
    subsystem: 'fuel',
    teardownOrder: 2,
    explodeVector: [0.4, 2.6, -0.5],
    functionSummary:
      '4 Denso Piezo forsunkanın arxasını birləşdirən incə 4.5mm zeytuni-sinklənmiş polad geri-qayıdış magistralı (4 halqavari banjo + M8 deşikli bolt + mis şaybalar). Piezo klapanının idarəetmə yanacağını +X qayıdış kollektoru və EPDM şlanqı vasitəsilə yanacaq filtrinə/çənə qaytarır.',
    faultSymptoms: [
      'Bir Piezo forsunkanın daxili geri-qayıdışı həddən artıq artdıqda (şpris testi >40 mL/dəq) motor gec işə düşür',
      'Əzilmiş banjo mis şaybası klapan qapağı vadisində dizel sızıntısı yaradır',
    ],
    relatedSensors: ['Actual Rail Pressure (MPa)', 'Injector Feedback Val (#1–#4)'],
    repairGuidance:
      'Hər forsunka sökülüşündə obratka banjo boltlarının bir-dəfəlik alüminium/mis araqat şaybalarını yenisi ilə dəyişin.',
  },
  {
    id: 'top_vacuum_hardlines',
    name: 'Üst-Arxa Qoşa Polad Vakuum Magistralı & Toxunma Corablı VNT Şlanqı (25715-26010)',
    subsystem: 'intake_turbo',
    teardownOrder: 2,
    explodeVector: [0.0, 2.3, -1.3],
    functionSummary:
      '+X eksantrik vallı Vakuum Nasosundan çıxaraq klapan qapağının arxa kənarı boyu uzanan qoşa paralel 4.0mm polad borular və 3.5mm EPDM / toxunma istilik-corablı vakuum şlanqları. Vakuum resiverini, E-VRV turbo solenoidini, IHI RHF5V VNT göbələyini və EGR soyuducu Bypass klapanını bəsləyir.',
    faultSymptoms: [
      'VNT göbələyinə gedən nazik şlanqın çatlaması və ya çıxması boş dövriyyə vakuumunu 42 kPa-dan ~3 kPa-a salıb P0299 verir',
    ],
    relatedSensors: ['E-VRV Vacuum (kPa)', 'MAP Boost (kPa)'],
    repairGuidance:
      'Toxunma qoruyucu corabın altındakı 3.5mm rezin vakuum şlanqını vakuum manometri ilə sızmaya yoxlayın.',
  },
  {
    id: 'front_egr_pipe_bellows',
    name: 'Ön Büzməli Paslanmayan EGR Borusu, Toxunma Tor & 90° Tökmə Dirsək (25611-26010)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 3,
    explodeVector: [0.4, 1.8, 2.4],
    functionSummary:
      'Silindr başlığının ön (+Z, +X) 2-boltlu dairəvi EGR portundan çıxaraq sorma kollektorunun qarşısı ilə üfüqi (+X → -X) uzanan, üzərində 7-qabırğalı hidroform körük və toxunma paslanmayan tor olan 25611-26010 borusu; -X ucunda tünd 90° tökmə dirsək və 2× M8 flans qaykası ilə EGR klapanının üstünə oturur.',
    faultSymptoms: [
      'Körükdə yaranan çat kapot altında kəskin egzoz iyi və qara his izi yaradır',
      'İçi qalın hislə tutulduqda P0400 EGR axın çatışmazlığı xətası düşür',
    ],
    relatedSensors: ['MAF (g/s)', 'Target EGR Position (%)'],
    repairGuidance:
      'EGR təmizləyərkən bu borunu da 2 ön bolt + 2 üst dirsək qaykasını açıb yuyun və metal araqatlarını yeniləyin.',
  },
  {
    id: 'internal_head_egr_passage',
    name: 'Silindr Başlığı Daxili +X Su-Köynəkli EGR Kanalı (NCF288E 288EG100Y)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 6,
    explodeVector: [1.6, 1.2, 0.0],
    functionSummary:
      '2AD-FHV silindr başlığının +X (#4 silindr) divarının İÇİNDƏ tökmə zamanı yaradılmış düz arxadan-önə (-Z → +Z) daxili EGR tuneli! Arxa EGR soyuducunun +X çıxışından daxil olan soyudulmuş qaz xarici borusuz birbaşa alüminium başlığın içindən keçib ön 2-boltlu Ø26mm dəlikdən 25611-26010 borusuna çıxır.',
    faultSymptoms: [
      'Ön Ø26mm dəliyin ağzında 5–10mm qalınlıqda bərk his tıxacı yığılaraq EGR axınını tam boğa bilər (P0400)',
    ],
    relatedSensors: ['MAF Drop at Idle (g/s)', 'EGR Actual Flow (%)'],
    repairGuidance:
      'Ön EGR borusunu sökdükdə başlığın +X üzündəki dairəvi dəliyin içini tozsoranla birlikdə ehtiyatla təmizləyin.',
  },
  {
    id: 'valeo_oil_cooler',
    name: 'Ön Blok Çox-Lövhəli Valeo Su-Yağ Soyuducusu (15710-26010)',
    subsystem: 'lubrication',
    teardownOrder: 5,
    explodeVector: [-0.2, 0.5, 2.2],
    functionSummary:
      'Sorma kollektorunun düz altında, alüminium mühərrik blokunun ön (+Z) mərkəzinə üfüqi boltlanan Valeo çox-lövhəli alüminium istilik dəyişdiricisi (ad_cooling.png #6). İsti mühərrik yağını antifrizlə soyudur (soyuq startda isə əksinə yağı tez qızdırır).',
    faultSymptoms: [
      'Daxili lövhələrin və ya O-ring kipləşdiricilərin sızması antifriz çəninə yağ qarışmasına (və ya çöldən yağ axmasına) səbəb olur',
    ],
    relatedSensors: ['Coolant Temp ECT (°C)', 'Oil Temp (°C)'],
    repairGuidance:
      'Antifriz çənində yağ filmi görünərsə silindr başlığı araqatından əvvəl məhz bu Valeo yağ soyuducusunu təzyiqlə yoxlayın.',
  },
  {
    id: 'cartridge_oil_filter',
    name: 'Alt Kartric Yağ Filtri Stəkanı (15620-26010, 64.5mm 14-Qabırğa)',
    subsystem: 'lubrication',
    teardownOrder: 4,
    explodeVector: [-1.4, -1.6, 1.5],
    functionSummary:
      'Blokun ön-alt -X küncündən şaquli aşağı baxan 14-qabırğalı qara kompozit yağ filtri korpusu. Daxilində kağız kartric element (04152-YZZA5) və 3/8" drenaj tıxacı yerləşir.',
    faultSymptoms: [
      'Səhv oturdulmuş O-ring rezin halqası yüksək yağ təzyiqində dərhal yağ sızdırır',
    ],
    relatedSensors: ['Oil Pressure Switch (83530-60020)'],
    repairGuidance:
      '64.5mm 14-dişli Toyota açarı ilə açın, hər yağ dəyişməsində (ACEA C2 5W-30, 5.9 L) O-ringləri yağlayıb 25 N·m sıxın.',
  },
  {
    id: 'oil_level_sensor',
    name: 'Karter Ön Yağ Səviyyə Xəbərdarlıq Sensoru (89491-26080)',
    subsystem: 'lubrication',
    teardownOrder: 5,
    explodeVector: [0.0, -1.5, 1.4],
    functionSummary:
      'Aşağı polad yağ karterinin ön üzünə 4 boltla bərkidilmiş üzgəcli yağ səviyyə sensoru. Yağ səviyyəsi MIN həddinə düşdükdə cihazlar panelində "LOW OIL LEVEL" xəbərdarlığı verir.',
    faultSymptoms: [
      'Karterə dəyən zərbə və ya yağ sızması sensor fişini korlayıb yalançı xəbərdarlıq yaradır',
    ],
    relatedSensors: ['Oil Level Warning Switch'],
    repairGuidance:
      'Yağ dəyişərkən sensorun 4 boltunun ətrafında tərləmə olub-olmadığını və 2-pinli boz fişi yoxlayın.',
  },
  {
    id: 'turbo_water_oil_lines',
    name: 'IHI RHF5V Turbo Su Soyutma (16281/16282) & Yağ Boruları (15407/15471)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 5,
    explodeVector: [0.8, 0.8, -2.2],
    functionSummary:
      '2AD-FHV-nin fərqli cəhəti: IHI RHF5V turbosu həm yağ (üst polad banjo 15407 + alt büzməli drenaj 15471), həm də EGR soyuducusundan qalxan bərk polad su soyutma boruları (16281/16282) ilə 650°C DPNR regenerasiyası zamanı CHRA podşipnikini soyudur!',
    faultSymptoms: [
      'Qızmış yağın kokslaşması üst yağ banjo xəttini daraldıb turbo valını yandıra bilər',
      'Büzməli alt drenaj borusunun araqatından arxa blok boyunca yağ sızması',
    ],
    relatedSensors: ['Oil Pressure (bar)', 'Coolant Temp (°C)'],
    repairGuidance:
      'Ağır yükdən və ya DPNR regenerasiyasından sonra mühərriki 30–60 saniyə boş dövriyyədə saxlayın ki, su/yağ dövrəsi CHRA-nı soyutsun.',
  },
  {
    id: 'belt_hydraulic_tensioner',
    name: '6PK Avtomatik Tarımlayıcı & Maili Hidravlik Amortizator (16620-0R010)',
    subsystem: 'mechanical',
    teardownOrder: 3,
    explodeVector: [-2.6, 0.4, 1.2],
    functionSummary:
      '-X qayış tərəfində 6PK serpantin qayışının gərginliyini sabit saxlayan tökmə alüminium qol, 19mm açar çıxıntısı və ona maili bağlanan gümüşü hidravlik yay-amortizator silindri (16620-0R010).',
    faultSymptoms: [
      'Yağı axmış hidravlik amortizator və ya tutulmuş generator OAD muftası boş dövriyyədə kəskin metal tıqqıltı/cırıltı verir',
    ],
    relatedSensors: ['Alternator OAD Pulley'],
    repairGuidance:
      'Qayış çırpınırsa əvvəlcə generatorun birtərəfli INA muftasını, sonra bu hidravlik amortizatorun burçlarını yoxlayın.',
  },
  {
    id: 'pas_pump',
    name: 'Hidravlik Sükan Nasosu HPS (44310-05090, -X Arxa-Alt Qayış)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 4,
    explodeVector: [-2.6, 0.2, -1.2],
    functionSummary:
      '6PK qayışla fırlanan qanadlı hidravlik sükan nasosu: sükan reykasına 8–85 bar arası DEXRON III hidravlik təzyiq verir.',
    faultSymptoms: [
      'Yağ səviyyəsi aşağı düşdükdə sükanı çevirərkən kəskin uğultu səsi gəlir',
    ],
    relatedSensors: ['PAS Pressure Switch'],
    repairGuidance:
      'Yalnız təmiz DEXRON II/III ATF istifadə edin və yüksək təzyiq banjo birləşməsini sızmaya yoxlayın.',
  },
  {
    id: 'ac_compressor',
    name: 'Denso Kondisioner Kompressoru & Elektromaqnit Mufta (88310-05100)',
    subsystem: 'cooling',
    teardownOrder: 4,
    explodeVector: [-2.6, -1.1, 1.6],
    functionSummary:
      '-X ön-alt hissədə 6PK qayışla idarə olunan Denso R134a kompressoru. A/C düyməsi basıldıqda elektromaqnit mufta bağlanıb qazı kondensatora vurur.',
    faultSymptoms: [
      'Aşınmış mufta podşipniki A/C bağlı olanda belə uğultu verir',
    ],
    relatedSensors: ['A/C Pressure Sensor (88719-33020)'],
    repairGuidance:
      'Kompressor muftasının hava boşluğunu (0.35–0.65mm) və kondisioner təzyiqini yoxlayın.',
  },
  {
    id: 'upper_water_outlet',
    name: '+X Ön Üst Radiator Su Çıxış Boğazı & ECT Sensoru (16331-26010)',
    subsystem: 'cooling',
    teardownOrder: 4,
    explodeVector: [1.6, 0.6, 1.4],
    functionSummary:
      'Silindr başlığının +X (#4 silindr) ön üzündə, düz dairəvi EGR portunun altında yerləşən tökmə su çıxış dirsəyi (ad_cooling.png #5) və bürünc ECT antifriz temperatur sensoru (89422-33030). İsti antifrizi üst radiator şlanqı ilə radiatora göndərir.',
    faultSymptoms: [
      'Səhv oxuyan ECT sensoru (89422-33030) soyuq startda şamların yanmamasına və ya ventilyatorların daimi işləməsinə səbəb olur',
    ],
    relatedSensors: ['Coolant Temp ECT (°C)'],
    repairGuidance:
      'Soyuq mühərrikdə ECT göstəricisi ətraf hava temperaturu (IAT) ilə ±3°C daxilində eyni olmalıdır.',
  },
  {
    id: 'thermostat_inlet',
    name: '-X Alt Termostat Giriş Gövdəsi (82°C, 16321-26010)',
    subsystem: 'cooling',
    teardownOrder: 4,
    explodeVector: [-1.8, -0.5, 1.8],
    functionSummary:
      'Blokun -X ön-alt tərəfində, su nasosunun girişində yerləşən 82°C termostat gövdəsi (ad_cooling.png #7/#8). Mühərrik 82°C-ə çatana qədər radiatorun soyuq alt şlanqını bağlı saxlayır.',
    faultSymptoms: [
      'Açıq ilişmiş termostat trasda temperaturu 65–72°C-də saxlayıb DPNR regenerasiyasını bloklayır!',
    ],
    relatedSensors: ['Coolant Temp ECT (°C)', 'Radiator Temp (°C)'],
    repairGuidance:
      '20°C soyuq startda ECT 82°C-ə çatana qədər alt radiator şlanqı tam soyuq qalmalıdır.',
  },
  {
    id: 'coolant_expansion_tank',
    name: 'SLLC Antifriz Genişlənmə Çəni & 108 kPa Sarı Qapaq (16470-26030)',
    subsystem: 'cooling',
    teardownOrder: 2,
    explodeVector: [-2.4, 1.4, 2.4],
    functionSummary:
      'Ön-sol (-X) radiator dəstəyində yerləşən yarım-şəffaf polipropilen genişlənmə çəni. İçində çəhrayı Toyota Super Long Life Coolant (SLLC) dövr edir; 108 kPa (1.1 bar) qapağı sistem təzyiqini qoruyur.',
    faultSymptoms: [
      'Silindr #2 baş araqatı (GBC) sızdıqda bu çəndə yanma qazı qabarcıqları yaranır və təzyiq artaraq antifrizi daşırdır!',
    ],
    relatedSensors: ['Coolant Pressure (bar)', 'Coolant Temp (°C)'],
    repairGuidance:
      'Yalnız Toyota Pink SLLC istifadə edin; qaz qabarcığı şübhəsində CO2 kimyəvi indikator testi edin.',
    microCutaway: 'head_gasket_cyl2',
  },
  {
    id: 'pas_fluid_reservoir',
    name: 'HPS Sükan Hidravlik Yağ Çəni (44360-05030, Qara Qapaq)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [-2.4, 1.3, 1.8],
    functionSummary:
      '-X ön tərəfdə sarı yağ çubuğu ilə antifriz çəni arasında yerləşən qara silindrik sükan yağı çəni (DEXRON III ATF).',
    faultSymptoms: ['Köpüklənən yağ sorma şlanqından hava çəkildiyini göstərir'],
    relatedSensors: ['HPS Steering Pressure'],
    repairGuidance: 'Səviyyəni HOT/COLD nişanları arasında saxlayın.',
  },
  {
    id: 'oil_dipstick',
    name: 'Mühərrik Yağ Səviyyə Çubuğu (Dipstick 15301-26020, Sarı Halqa)',
    subsystem: 'lubrication',
    teardownOrder: 2,
    explodeVector: [-1.6, 2.0, 1.4],
    functionSummary:
      'Kapotun ön-sol (-X) hissəsində sarı dartma halqalı yağ ölçü çubuğu. 2AD-FHV-də uğursuz DPNR regenerasiyaları zamanı dizelin karterə qarışması nəticəsində yağ səviyyəsinin "X" nişanından yuxarı qalxıb-qalxmadığını yoxlamaq üçün əsas vasitədir.',
    faultSymptoms: ['Yağ səviyyəsinin artması (dizel qarışması) motorun "raznos" riski yaratdığını bildirir!'],
    relatedSensors: ['Oil Level Sensor (89491-26080)'],
    repairGuidance: 'Səviyyəni həftədə bir düz yerdə yoxlayın; MAX nöqtəsindən yuxarı qalxıbsa dərhal yağı dəyişin.',
  },
  {
    id: 'edu_piezo_driver',
    name: 'Qabırğalı Alüminium EDU Yüksək-Gərginlik (150V) Piezo Sürücüsü (89871-20080)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [-3.2, 1.4, -1.2],
    functionSummary:
      '-X sərnişin qanad önlüyünə bərkidilmiş soyutma qabırğalı tökmə alüminium modul. 12V bort gərginliyini daxili DC-DC çevirici ilə ~150V-a qaldıraraq 4 Piezo forsunkanı mikro-saniyə dəqiqliyi ilə (pilot + əsas + post) idarə edir.',
    faultSymptoms: [
      'EDU sıradan çıxdıqda və ya INJF geri-əlaqə siqnalı kəsildikdə mühərrik dərhal sönür (P0200 / P062D)',
    ],
    relatedSensors: ['EDU INJF (B32-51)', 'Injector #1–#4 Drive'],
    repairGuidance: 'EDU yüksək gərginlik (150V!) çıxarır — mühərrik işləyərkən Piezo fişlərinə əl vurmayın.',
  },
  {
    id: 'fuse_box_no1',
    name: 'Mühərrik Bölməsi Qoruyucu & Rele Bloku №1 (82720-05xxx, +X Qanad)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [3.2, 1.4, 1.2],
    functionSummary:
      'Akkumulyator və hava qutusunun düz yanında (+X) yerləşən əsas güc paylama qutusu: EFI MAIN, EDU 25A, ALT 140A, GLOW 80A, ABS/VSC və ventilyator relelərini saxlayır.',
    faultSymptoms: ['Yanmış EFI və ya EDU qoruyucusu starterin fırlanmasına baxmayaraq mühərrikin işə düşməməsinə səbəb olur'],
    relatedSensors: ['Battery Voltage (+B)', 'IGSW'],
    repairGuidance: 'Qapağın iç tərəfində bütün qoruyucu və relelərin sxemi həkk olunub.',
  },
  {
    id: 'ecm_engine_ecu',
    name: 'Denso 2AD-FHV Mühərrik İdarəetmə Bloku ECM (89661-05A60)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 2,
    explodeVector: [-2.8, 1.2, -2.0],
    functionSummary:
      'Bütün yanacaq xəritələrini, VNT turbo təzyiqini, EGR dövrəsini, DPNR 5-ci forsunka regenerasiyasını və RLO ağıllı şarj sistemini idarə edən əsas Denso 32-bit kompüter.',
    faultSymptoms: ['Zəif akkumulyator (<9.6V) zamanı İmmobilayzer (IMO/IMI) əlaqəsi pozulub B2799 yarada bilər'],
    relatedSensors: ['All Engine PIDs (Techstream)'],
    repairGuidance: 'B2799 halında 12V şarj cihazı qoşub DLC3 Pin 4–13 35 dəqiqə sinxronizasiya edin.',
  },
  {
    id: 'abs_vsc_modulator_lines',
    name: 'Advics ABS/VSC Hidravlik Modulyatoru & 6× Polad Əyləc Borusu (44050-05xxx)',
    subsystem: 'drivetrain_aux',
    teardownOrder: 3,
    explodeVector: [2.8, 1.2, -1.8],
    functionSummary:
      '+X sürücü tərəf motor şitində yerləşən Advics ABS/VSC/TRC hidravlik klapan bloku + 12V nasos motoru + baş silindrdən gələn 2 əsas və 4 təkərə paylanan 4 çıxış (cəmi 6 ədəd) CNC-əyilmiş 4.75mm zeytuni polad əyləc borusu.',
    faultSymptoms: ['Köhnəlmiş nəmli DOT 4 mayesi daxili solenoid klapanlarını paslandırıb C12xx xətaları yaradır'],
    relatedSensors: ['4× ABS Wheel Speed Sensors', 'Yaw / G Sensor'],
    repairGuidance: 'Əyləc mayesini 2 ildən bir dəyişin və 6 polad borunun giriş fitinqlərini pas/sızmaya yoxlayın.',
  },
  {
    id: 'ea60_shift_tower_linkage',
    name: 'EA60 6MT Üst Seçici Qüllə, Əks-Çəki Topuzu & Hidravlik Mufta Xətti',
    subsystem: 'drivetrain_aux',
    teardownOrder: 3,
    explodeVector: [2.2, 1.6, 0.2],
    functionSummary:
      'Kapot altında hava qutusunun altından görünən EA60 6-pilləli sürətlər qutusunun üst seçici mexanizmi: ötürmə keçidlərini yumşaldan ağır tökmə əks-çəki (counterweight) qolu, 2 buraz kronşteyni, sapun qapağı və hidravlik mufta borusu.',
    faultSymptoms: ['Aşınmış seçici qol burçları və ya buraz tənzimləməsi 1-ci və arxa (R) ötürmənin çətin keçməsinə səbəb olur'],
    relatedSensors: ['Reverse Lamp Switch (84210)'],
    repairGuidance: 'Seçici qolun oynaqlarını və mufta xəttinin havalandırma ştutserini yoxlayın.',
  },
  {
    id: 'dcat_acoustic_cover',
    name: 'Çıxarıla Bilən TOYOTA D-CAT Üst Akustik Mühərrik Qapağı (12601-26010)',
    subsystem: 'mechanical',
    teardownOrder: 1,
    explodeVector: [0.0, 3.2, 0.4],
    functionSummary:
      'Zavodda mühərrikin üstünə 2 ön şpilka və 2 arxa rezin yuva ilə oturan səsboğucu plastik/köpük qapaq. Piezo forsunka və HP3 mexaniki səsini udur. Menyudan "Üst Qapaq" düyməsi ilə istədiyiniz vaxt taxıb çıxara bilərsiniz!',
    faultSymptoms: ['Qırılmış rezin yuva boş dövriyyədə qapağın titrəyib səs salmasına səbəb olur'],
    relatedSensors: ['Acoustic NVH Attenuation'],
    repairGuidance: 'Mühərrikin üstündəki bütün 5 polad yanacaq borusunu və Piezo fişlərini görmək üçün qapağı açıq saxlayın.',
  },
  {
    id: 'af_lambda_sensor',
    name: 'Genişzolaqlı Planar A/F Oksigen/Lambda Sensoru (89467-26010)',
    subsystem: 'exhaust_dcat',
    teardownOrder: 3,
    explodeVector: [1.0, 1.0, -2.4],
    functionSummary:
      'NSR+DPNR konverterinin giriş boğazına bağlanan planar genişzolaqlı A/F (Air-Fuel Ratio) sensoru (NCF288E s.1207). 5-ci forsunka ilə NOx bərpası ("rich spike") zamanı egzoz lambda nisbətini dəqiq ölçür.',
    faultSymptoms: ['Çirklənmiş A/F sensoru 5-ci forsunka dozalamasını pozub ağ tüstü və ya P2002 yaradır'],
    relatedSensors: ['AF Lambda B1S1 (1.0–5.0)'],
    repairGuidance: 'Boş dövriyyədə AF Lambda ~3.5–4.5 (arıq dizel qarışığı), rich NOx spike zamanı < 1.0 düşməlidir.',
  },
  {
    id: 'vacuum_pump',
    name: 'Eksantrik Vallı Qanadlı Vakuum Nasosu (29300-26010, +X Arxa)',
    subsystem: 'mechanical',
    teardownOrder: 4,
    explodeVector: [2.2, 1.2, -0.8],
    functionSummary:
      'Dizel mühərriklərdə sorma vakuumu olmadığı üçün buraxılış eksantrik valının +X ucundan mexaniki fırlanan yağ-möhürlü qanadlı vakuum nasosu. Həm əyləc vakuum gücləndiricisini, həm də VNT turbo + EGR bypass vakuum dövrəsini bəsləyir.',
    faultSymptoms: ['Zəifləmiş vakuum nasosu həm sərt əyləc pedalı, həm də turbo gecikməsi (P0299) yaradır'],
    relatedSensors: ['VNT Vacuum (kPa)'],
    repairGuidance: 'Çıxışda sabit -80..-90 kPa vakuum yaratmalıdır.',
  },
  {
    id: 'vacuum_reservoir_tank',
    name: 'Arxa Vakuum Resiver Çəni ("Бочонок", 25719-26010)',
    subsystem: 'intake_turbo',
    teardownOrder: 3,
    explodeVector: [-0.8, 1.8, -1.6],
    functionSummary:
      'Klapan qapağının arxa-üst kronşteynində E-VRV və ECBV solenoidlərinin yanında yerləşən qara silindrik vakuum akkumulyator çəni. Turbo VNT idarəetməsi zamanı vakuum dalğalanmalarını hamarlayır.',
    faultSymptoms: ['Çatlamış resiver çəni və ya boşalmış şlanq qəfil boost itkisi yaradır'],
    relatedSensors: ['E-VRV Vacuum (kPa)'],
    repairGuidance: 'Əl vakuum pompası ilə çənin sızdırmazlığını yoxlayın.',
  },
  {
    id: 'hood_prop_hinges_framing',
    name: 'Mühərrik Bölməsi Çərçivəsi, Stakanlar, Motor Şiti Keçəsi & Kapot Dayağı',
    subsystem: 'drivetrain_aux',
    teardownOrder: 1,
    explodeVector: [0.0, 2.2, 1.4],
    functionSummary:
      'Assetto Corsa Avensis T25 kuzovunun kapotu açıldıqda ətrafı tam bağlayan boya-rəngli daxili qanad önlükləri, 3-şpilkalı MacPherson stakan günbəzləri, motor şiti termo-akustik keçəsi (55770), silecek su novu, CAUTION etiketli radiator örtüyü (53295), kapot petlələri və polad kapot dayaq çubuğu (53440).',
    faultSymptoms: ['Kuzov açıq ikən kapot dayaq çubuğu kapotla birlikdə avtomatik açılıb-bağlanır'],
    relatedSensors: ['Hood Open Switch'],
    repairGuidance: 'Kuzov düyməsini açın və Kapot Açıq/Bağlı rejimi ilə tam 1:1 mühərrik bölməsinə baxın.',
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
  teardownProgress: number,
  partSpreadFactor: number = 0
): [number, number, number] {
  const part = PARTS_BY_ID[partId];
  if (!part || (teardownProgress <= 0.001 && partSpreadFactor <= 0.001)) return [0, 0, 0];

  // 1. Staggered step-by-step teardown (outer order 1 -> inner order 10)
  let easedTeardown = 0;
  if (teardownProgress > 0.001) {
    const orderStart = ((part.teardownOrder - 1) / 10) * 0.65;
    const orderSpan = 0.35;
    const localT = Math.max(0, Math.min(1, (teardownProgress - orderStart) / orderSpan));
    easedTeardown = localT * localT * (3 - 2 * localT) * 0.68;
  }

  // 2. Simultaneous uniform part separation ("Parçaları Ayır" slider) so every component separates cleanly at once!
  const spreadMult = partSpreadFactor * 0.92;
  const totalMult = easedTeardown + spreadMult;

  return [
    part.explodeVector[0] * totalMult,
    part.explodeVector[1] * totalMult,
    part.explodeVector[2] * totalMult,
  ];
}
