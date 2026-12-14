/**
 * Shared 3D coordinate & dimension constants for the Toyota Avensis T25 (ADT251) 2AD-FHV powertrain layout.
 * Coordinate Convention: Right-handed Y-up, 1 scene unit = 100 mm (0.1 m).
 * Origin (0, 0, 0) = Crankshaft axis midpoint between Cylinder 2 and Cylinder 3.
 *
 * Transverse FWD Spatial Separation (Front of Car = +Z, Rear of Car = -Z, Left/Driver = +X, Right/Passenger = -X):
 * - Front Bumper Zone (+Z = +3.6 to +4.6): Radiator + Dual Cooling Fans, Front-Mount Intercooler
 * - Front-Right Zone (-X, +Z): Intake Snorkel + Airbox + MAF, Battery (w/ B31 IB/THB sensor) + ECM/EDU, Coolant Tank
 * - Engine Core (X = -2.0..+2.0, Z = -0.8..+0.8): Open-Deck Aluminum Block, Sump, 16V Head, Pistons, Cams, G2P Piezo, HP3
 * - Driver Side (+X = +2.25..+4.2): LuK DMF/SAC Clutch + Semi-Transparent EA60 Twin-Output-Shaft 6-Speed Transaxle
 * - Front Axle & Semi-Transparent Ghost Wheels (Y = -0.55, Z = -0.55, X = -5.55 Right Wheel .. +5.55 Left Wheel)
 * - Exhaust & D-CAT (-Z = -1.2 to -12.65):
 *     Exhaust Manifold -> IHI VNT Turbo (E-VRV Vacuum) + EGR Bypass Cooler -> #4 Port 5th Injector ->
 *     NSR + DPNR Dual Catalyst -> Underfloor DOC Catalyst -> Center Resonator -> Rear Muffler -> Tailpipe!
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
  oilFilterCooler: [-1.45, -0.35, 1.35] as [number, number, number],
  balanceShaftLeft: [0, -0.82, 0.44] as [number, number, number],
  balanceShaftRight: [0, -0.82, -0.44] as [number, number, number],
  timingChainX: -2.08,
  flywheelPos: [2.25, 0, 0] as [number, number, number],

  // EA60 6-Speed Transaxle, CV Driveshafts & Semi-Transparent Ghost Front Wheels
  gearbox: [3.35, -0.15, 0.0] as [number, number, number],
  diffCenter: [3.0, -0.55, -0.55] as [number, number, number],
  leftFrontWheel: [5.55, -0.55, -0.55] as [number, number, number],
  rightFrontWheel: [-5.55, -0.55, -0.55] as [number, number, number],

  // Auxiliaries & Electronics
  starterMotor: [1.65, -0.35, 1.28] as [number, number, number],
  acCompressor: [-2.35, -0.45, 1.42] as [number, number, number],
  vacuumPump: [2.05, 3.35, -0.35] as [number, number, number],
  ecuBox: [-4.1, 2.55, 0.95] as [number, number, number],
  alternator: [-2.42, 1.25, 1.48] as [number, number, number],
  battery: [-3.95, 1.65, 2.35] as [number, number, number],

  // Cooling System (Advanced Mode)
  radiator: [0.0, 1.45, 4.35] as [number, number, number],
  coolantTank: [-3.25, 2.95, 2.65] as [number, number, number],
  waterPump: [-2.32, 0.35, 0.72] as [number, number, number],
  thermostat: [1.95, 2.15, 0.98] as [number, number, number],
  heaterCore: [0.35, 2.55, -3.55] as [number, number, number],

  // Air Induction & VNT Turbo
  intakeSnorkel: [-3.35, 2.45, 3.75] as [number, number, number],
  airbox: [-3.45, 2.35, 1.85] as [number, number, number],
  mafSensor: [-2.55, 2.42, 0.55] as [number, number, number],
  turboCenter: [-0.35, 1.85, -2.05] as [number, number, number],
  intercooler: [0.0, 0.25, 3.65] as [number, number, number],
  dieselThrottle: [-1.45, 2.75, 1.82] as [number, number, number],
  intakeManifold: [0.0, 2.75, 1.18] as [number, number, number],

  // Fuel System (60L Saddle Tank -> Filter -> HP3 -> Rail -> Piezo; no underbody cooler on 2AD-FHV per NCF288E!)
  fuelTank: [-1.25, -0.25, -9.2] as [number, number, number],
  fuelFilter: [-3.15, 2.75, -0.55] as [number, number, number],
  hpPumpScv: [-1.85, 2.08, 1.25] as [number, number, number],
  commonRail: [0.0, RAIL_Y, RAIL_Z] as [number, number, number],

  // Exhaust, Dual-Valve EGR & D-CAT (NSR+DPNR + Underfloor DOC + Resonator + Muffler + Tailpipe)
  exhaustManifold: [0.0, 2.68, -1.15] as [number, number, number],
  egrCooler: [1.65, 2.92, -1.35] as [number, number, number],
  egrValve: [1.52, 3.05, 0.52] as [number, number, number],
  fifthInjector: [1.68, 2.28, -1.78] as [number, number, number],
  dpnrCenter: [0.65, 0.45, -3.85] as [number, number, number],
  egtB1S1: [0.65, 0.85, -2.92] as [number, number, number],
  egtB1S2: [0.65, 0.85, -4.78] as [number, number, number],
  diffPressureSensor: [1.65, 3.55, -3.25] as [number, number, number],
  pipe1Tap: [0.65, 0.92, -3.12] as [number, number, number],
  pipe2Tap: [0.65, 0.92, -4.58] as [number, number, number],
  docCatalyst: [0.65, -0.16, -5.85] as [number, number, number],
  resonator: [0.65, -0.22, -7.65] as [number, number, number],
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
    position: [13.6, 7.2, 6.4],
    target: [0.2, 0.8, -2.6],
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
    position: [4.8, 3.0, -6.2],
    target: [0.95, 1.55, -3.75],
  },
  {
    id: 'intake_egr',
    label: 'EGR & Kollektor',
    position: [-3.4, 4.4, 5.8],
    target: [-0.2, 2.6, 1.1],
  },
  {
    id: 'charging',
    label: 'Smart Şarj (RLO)',
    position: [-6.0, 2.7, 5.2],
    target: [-2.8, 1.35, 1.7],
  },
  {
    id: 'fuel_piezo',
    label: 'HP3 & Piezo',
    position: [-2.6, 5.2, 3.8],
    target: [-0.3, 3.2, 0.55],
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
    label: 'Soyutma & Rad',
    position: [4.6, 3.2, 9.2],
    target: [-0.4, 1.5, 3.2],
    advancedOnly: true,
  },
];
