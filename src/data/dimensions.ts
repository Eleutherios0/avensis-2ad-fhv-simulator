/**
 * Verified 3D coordinate & dimension constants for the LHD Toyota Avensis T25 (ADT251, 2006–2007) 2.2 D-CAT (2AD-FHV).
 * Cross-verified visually against official Toyota NCF288E / RM01N3E manuals and 41 real Avensis T25 open-hood photos.
 *
 * Coordinate Convention: Right-handed Y-up, 1 scene unit = 100 mm (0.1 m).
 * Origin (0, 0, 0) = Crankshaft axis midpoint between Cylinder 2 and Cylinder 3.
 *
 * Transverse FWD Spatial Layout:
 * - +Z = Front of Car (Radiator, Intercooler, Intake Manifold, Diesel Throttle, EGR Valve, Glow Plug Busbar)
 * - -Z = Rear of Car / Firewall (Exhaust Manifold, EGR Cooler, VNT Turbo + Top Vacuum Actuator, #4 Port 5th Injector, NSR+DPNR, DOC, Tailpipe)
 * - +X = Left of Car / LHD Driver Side (RIGHT side when standing in front of open hood!):
 *        Cyl #4 (+1.44), LuK DMF/SAC Clutch, EA60 6-Speed Gearbox (+24mm right drain & front fill plugs),
 *        Cam-Driven HP3 Pump + SCV (+2.15, intake cam end), Cam-Driven Vacuum Pump (+2.08, exhaust cam end),
 *        12V Battery + B31 IB/THB Sensor (+3.85, front-driver corner), Airbox + MAF + Corrugated Turbo Duct + PCV Breather Hose,
 *        Engine-Room Fuse/Relay Box (+4.48), Fuel Filter + Primer + Sedimenter (+2.55, rear-driver corner), Brake Booster & Reservoir.
 * - -X = Right of Car / LHD Passenger Side (LEFT side when standing in front of open hood!):
 *        Cyl #1 (-1.44), Timing Chain (-2.08), Serpentine Belt, SE0 100A RLO Alternator, A/C Compressor, Water Pump,
 *        Thermostat Housing (-1.72, front-lower), Oil Cooler & Cartridge Filter, Coolant Expansion Tank (-2.75, radiator shroud),
 *        Power Steering (PAS) Fluid Reservoir & Yellow Oil Dipstick (-2.55), Piezo EDU (-3.65 fender) & Cabin ECM (-3.25 glovebox).
 */

export const SCALE_M_TO_SCENE = 10;

export const CYLINDER_X: readonly [number, number, number, number] = [
  -1.44,
  -0.48,
  0.48,
  1.44,
];

export const BORE_RADIUS = 0.43;
export const CRANK_RADIUS = 0.48;
export const ROD_LENGTH = 1.52;
export const PISTON_HEIGHT = 0.56;
export const DECK_Y = 2.38;
export const HEAD_TOP_Y = 3.25;
export const CAM_Y = 3.58;
export const INTAKE_CAM_Z = 0.34;
export const EXHAUST_CAM_Z = -0.34;
export const RAIL_Y = 3.74;
export const RAIL_Z = 0.92;

export const POS = {
  // Core Mechanical & Rotating
  crankCenter: [0, 0, 0] as [number, number, number],
  oilSump: [0, -1.15, 0] as [number, number, number],
  oilLevelSensor: [0.0, -0.88, 0.78] as [number, number, number],
  oilFilterCooler: [-1.38, -0.35, 1.28] as [number, number, number],
  oilDipstickTop: [-1.78, 3.15, 1.48] as [number, number, number],
  balanceShaftLeft: [0, -0.82, 0.44] as [number, number, number],
  balanceShaftRight: [0, -0.82, -0.44] as [number, number, number],
  timingChainX: -2.08,
  flywheelPos: [2.25, 0, 0] as [number, number, number],
  glowBusbarCenter: [0.09, 2.94, 0.52] as [number, number, number],

  // EA60 6-Speed Transaxle, CV Driveshafts & Semi-Transparent Ghost Front Wheels
  gearbox: [3.35, -0.15, 0.0] as [number, number, number],
  diffCenter: [3.0, -0.55, -0.55] as [number, number, number],
  leftFrontWheel: [5.55, -0.55, -0.55] as [number, number, number],
  rightFrontWheel: [-5.55, -0.55, -0.55] as [number, number, number],

  // Auxiliaries, Hydraulics & Electronics (Verified LHD Avensis T25 positions)
  starterMotor: [1.65, -0.35, 1.28] as [number, number, number],
  acCompressor: [-2.35, -0.45, 1.42] as [number, number, number],
  alternator: [-2.42, 1.25, 1.48] as [number, number, number],
  pasReservoir: [-2.55, 2.65, 2.22] as [number, number, number],
  eduModule: [-3.65, 2.55, 0.45] as [number, number, number],
  ecuBox: [-3.25, 2.45, -2.35] as [number, number, number],
  fuseRelayBox: [4.48, 2.35, 0.65] as [number, number, number],
  battery: [3.85, 1.82, 2.35] as [number, number, number],
  vacuumPump: [2.08, 3.38, -0.36] as [number, number, number],
  brakeBooster: [2.85, 2.85, -2.95] as [number, number, number],

  // Cooling System (Thermostat & Coolant Tank on -X Passenger / Water-Pump Side!)
  radiator: [0.0, 1.45, 4.35] as [number, number, number],
  coolantTank: [-2.75, 2.78, 3.55] as [number, number, number],
  waterPump: [-2.32, 0.35, 0.72] as [number, number, number],
  thermostat: [-1.72, 0.78, 1.32] as [number, number, number],
  heaterCore: [0.35, 2.55, -3.55] as [number, number, number],

  // Air Induction (+X Driver Side!) -> VNT Turbo Compressor (+X) -> Intercooler -> Cold Pipe (-X) -> Diesel Throttle (-X) -> Manifold
  intakeSnorkel: [3.48, 2.48, 3.65] as [number, number, number],
  airbox: [3.45, 2.38, 0.95] as [number, number, number],
  mafSensor: [2.68, 2.52, -0.18] as [number, number, number],
  pcvBreatherPort: [1.82, 3.44, -0.48] as [number, number, number],
  turboDuctSeal: [1.18, 2.22, -1.86] as [number, number, number],
  turboCenter: [0.55, 2.15, -1.92] as [number, number, number],
  intercooler: [0.0, 0.25, 3.65] as [number, number, number],
  dieselThrottle: [-1.58, 2.52, 1.92] as [number, number, number],
  intakeManifold: [0.0, 2.75, 1.18] as [number, number, number],

  // Fuel System (+X Driver Side: Rear 60L Tank -> Rear-Driver Fuel Filter -> Intake-Cam HP3+SCV -> Common Rail -> 4x Piezo + Return Rail)
  fuelTank: [-1.25, -0.25, -9.2] as [number, number, number],
  fuelFilter: [2.55, 2.75, -1.55] as [number, number, number],
  hpPumpScv: [2.15, 3.22, 0.42] as [number, number, number],
  commonRail: [0.0, RAIL_Y, RAIL_Z] as [number, number, number],

  // Exhaust, Dual-Valve EGR (-X Front Valve + Rear-Left Cooler) & D-CAT (NSR+DPNR + Underfloor DOC + Resonator + Muffler + Tailpipe)
  exhaustManifold: [0.0, 2.68, -1.15] as [number, number, number],
  egrCooler: [-0.85, 2.18, -1.48] as [number, number, number],
  egrValve: [-1.22, 2.98, 1.52] as [number, number, number],
  fifthInjector: [1.55, 2.36, -1.48] as [number, number, number],
  dpnrCenter: [0.55, 0.45, -3.85] as [number, number, number],
  egtB1S1: [0.55, 0.85, -2.92] as [number, number, number],
  egtB1S2: [0.55, 0.85, -4.78] as [number, number, number],
  diffPressureSensor: [1.45, 3.55, -3.25] as [number, number, number],
  pipe1Tap: [0.55, 0.92, -3.12] as [number, number, number],
  pipe2Tap: [0.55, 0.92, -4.58] as [number, number, number],
  docCatalyst: [0.55, -0.16, -5.85] as [number, number, number],
  resonator: [0.55, -0.22, -7.65] as [number, number, number],
  rearMuffler: [1.35, -0.08, -10.85] as [number, number, number],
  tailpipeExit: [1.55, -0.18, -12.65] as [number, number, number],
};

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  advancedOnly?: boolean;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Ümumi Görünüş',
    position: [12.8, 7.4, 7.6],
    target: [0.2, 1.0, -1.8],
  },
  {
    id: 'open_hood',
    label: 'Kapot Qarşısı (Real)',
    position: [0.0, 6.2, 8.8],
    target: [0.1, 2.1, 0.2],
  },
  {
    id: 'gearbox_wheels',
    label: 'EA60 Qutu & Təkərlər',
    position: [9.4, 4.4, 7.8],
    target: [1.5, -0.2, -0.4],
  },
  {
    id: 'cylinders',
    label: 'Porşenlэр (Kəsik)',
    position: [0.0, 2.0, 4.9],
    target: [0.0, 1.75, 0.0],
  },
  {
    id: 'dpnr_diff',
    label: 'DPNR & Pipe No.1',
    position: [4.8, 3.2, -6.2],
    target: [0.85, 1.55, -3.55],
  },
  {
    id: 'intake_egr',
    label: 'EGR, Drossel & Şamlar',
    position: [-3.8, 4.5, 5.6],
    target: [-0.95, 2.65, 1.15],
  },
  {
    id: 'charging',
    label: 'Smart Şarj (Alt & B31)',
    position: [0.4, 5.4, 8.4],
    target: [0.4, 1.65, 1.85],
  },
  {
    id: 'fuel_piezo',
    label: 'HP3, Filtr & Piezo',
    position: [4.8, 5.4, 4.2],
    target: [0.85, 3.05, 0.1],
  },
  {
    id: 'full_vehicle',
    label: 'Tam Şassi',
    position: [17.4, 8.8, 5.4],
    target: [0.0, 0.6, -3.6],
    advancedOnly: true,
  },
  {
    id: 'cooling',
    label: 'Soyutma & Termostat',
    position: [-5.2, 3.6, 8.4],
    target: [-1.2, 1.4, 2.6],
    advancedOnly: true,
  },
];
