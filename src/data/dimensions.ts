/**
 * TRUE 1:100mm SCALE (1 scene unit = 100 mm = 0.1 m) coordinate & dimension constants for the
 * LHD Toyota Avensis T25 (ADT251, 2006–2007) 2.2 D-CAT (2AD-FHV + EA60 6MT, FWD).
 *
 * Factory Avensis T25 Dimensions (Verified):
 * - Wheelbase:         2,700 mm = 27.00 units (Front Axle Z = -0.55 -> Rear Axle Z = -27.55)
 * - Front/Rear Track:  1,515 mm = 15.15 units (Left Wheel X = +7.58, Right Wheel X = -7.58)
 * - Tires (205/55R16): Outer Diameter 632 mm -> Radius = 3.16 units, Width = 2.05 units
 * - Ground Plane:      Y = -0.55 - 3.16 = -3.71 (Subframe bottom Y = -2.18 -> ~153 mm factory ground clearance!)
 * - Overall Length:    ~4,645 mm (Front Bumper Z = +7.8 .. Rear Tailpipe Exit Z = -35.8)
 * - Engine Core:       86 mm bore (R=0.43), 96 mm stroke (CRANK_RADIUS=0.48), 405 mm aluminum block
 *
 * Coordinate Convention (Right-handed Y-up, Origin = Crankshaft midpoint between Cyl 2 & Cyl 3):
 * - +Z = Front of Car (A/C Condenser, Radiator, Intercooler, Intake Manifold, Throttle, EGR, Glow Busbar)
 * - -Z = Rear of Car (Exhaust, VNT Turbo, 5th Injector, DPNR, DOC, Resonator, 60L Tank, Rear Double Wishbone, Tailpipe)
 * - +X = Left of Car / LHD Driver Side (RIGHT side when standing in front of open hood!)
 * - -X = Right of Car / LHD Passenger Side (LEFT side when standing in front of open hood!)
 */

export const SCALE_M_TO_SCENE = 10;

export const CYLINDER_X: readonly [number, number, number, number] = [
  -1.44,
  -0.48,
  0.48,
  1.44,
];

// True-Scale Avensis T25 Chassis Constants (1 unit = 100 mm)
export const WHEELBASE = 27.0; // 2,700 mm
export const TRACK_HALF = 7.58; // 1,516 mm track width
export const TIRE_RADIUS = 3.16; // 205/55 R16 -> 632 mm OD
export const TIRE_WIDTH = 2.05; // 205 mm tread width
export const RIM_RADIUS = 2.03; // 16-inch alloy rim (~406 mm OD)
export const FRONT_AXLE_Z = -0.55;
export const REAR_AXLE_Z = FRONT_AXLE_Z - WHEELBASE; // -27.55
export const AXLE_Y = -0.55;
export const GROUND_Y = AXLE_Y - TIRE_RADIUS; // -3.71 (~153 mm clearance under subframe!)

export const BORE_RADIUS = 0.43;
export const CRANK_RADIUS = 0.48;
export const ROD_LENGTH = 1.52;
export const PISTON_HEIGHT = 0.56;
export const DECK_Y = 2.38;
export const HEAD_TOP_Y = 3.25;
export const CAM_Y = 3.58;
export const INTAKE_CAM_Z = 0.34;
export const EXHAUST_CAM_Z = -0.34;
export const RAIL_Y = 3.30;
export const RAIL_Z = 0.74;

export const POS = {
  // Core Mechanical & Rotating
  crankCenter: [0, 0, 0] as [number, number, number],
  oilSump: [0, -1.15, 0] as [number, number, number],
  oilLevelSensor: [0.0, -0.92, 0.86] as [number, number, number],
  valeoOilCooler: [-0.12, 1.58, 1.08] as [number, number, number],
  oilFilterCooler: [-1.38, -0.38, 1.18] as [number, number, number],
  oilDipstickTop: [-1.78, 3.18, 1.48] as [number, number, number],
  balanceShaftLeft: [0, -0.82, 0.44] as [number, number, number],
  balanceShaftRight: [0, -0.82, -0.44] as [number, number, number],
  timingChainX: -2.08,
  flywheelPos: [2.25, 0, 0] as [number, number, number],
  glowBusbarCenter: [0.09, 2.94, 0.52] as [number, number, number],

  // Group A New Engine-Bay Mechanicals (Belt Tensioner, PAS Pump, A/C Condenser, Mounts, Shift Cables)
  beltTensioner: [-2.34, 0.78, 0.95] as [number, number, number],
  pasPump: [-2.35, 0.52, -0.78] as [number, number, number],
  acCondenser: [0.0, 1.48, 4.92] as [number, number, number],
  mountFront: [0.1, -1.35, 1.85] as [number, number, number],
  mountRear: [0.2, -1.35, -1.95] as [number, number, number],
  mountRight: [-2.65, 1.65, 0.0] as [number, number, number],
  mountLeft: [4.35, 0.95, 0.0] as [number, number, number],

  // Engine-Bay Sensors (Photo-verified Avensis T25 2AD-FHV positions — ig_buscapiezas_014 & DPAMFMIPVFE_001!)
  ckpSensor: [-1.85, -0.22, -0.68] as [number, number, number],
  cmpSensor: [1.52, 3.68, -0.58] as [number, number, number],
  ectSensor: [1.74, 2.52, 0.94] as [number, number, number],
  mapSensor: [-1.42, 3.22, 1.44] as [number, number, number],
  mapGasFilter: [-1.54, 3.04, 1.56] as [number, number, number],
  iat2Sensor: [-1.56, 2.18, 1.68] as [number, number, number],
  oilPressureSwitch: [-1.52, 0.18, -0.75] as [number, number, number],
  evrvTurboSolenoid: [0.12, 3.68, -0.86] as [number, number, number],
  vacuumReservoirTank: [-0.68, 3.66, -0.86] as [number, number, number],
  ecbvEgrVsv: [-0.28, 3.68, -0.86] as [number, number, number],
  fuelTempSensor: [2.22, 3.08, 0.12] as [number, number, number],
  acPressureSensor: [-3.68, 2.55, 2.65] as [number, number, number],

  // EA60 6-Speed Transaxle, True-Scale CV Half-Shafts & All 4 Ghost Wheels (205/55 R16, Track 1,516 mm, Wheelbase 2,700 mm)
  gearbox: [3.35, -0.15, 0.0] as [number, number, number],
  diffCenter: [3.0, AXLE_Y, FRONT_AXLE_Z] as [number, number, number],
  leftFrontWheel: [TRACK_HALF, AXLE_Y, FRONT_AXLE_Z] as [number, number, number],
  rightFrontWheel: [-TRACK_HALF, AXLE_Y, FRONT_AXLE_Z] as [number, number, number],
  leftRearWheel: [TRACK_HALF, AXLE_Y, REAR_AXLE_Z] as [number, number, number],
  rightRearWheel: [-TRACK_HALF, AXLE_Y, REAR_AXLE_Z] as [number, number, number],

  // Group B Chassis: Subframes, Steering Rack, ABS/VSC Hydraulic Block
  frontSubframe: [0.0, -1.88, -0.85] as [number, number, number],
  rearSubframe: [0.0, -0.95, REAR_AXLE_Z] as [number, number, number],
  steeringRack: [0.0, -0.95, -2.05] as [number, number, number],
  absHydraulicBlock: [4.25, 2.45, -2.25] as [number, number, number],

  // Auxiliaries, Hydraulics & Electronics (Verified LHD Avensis T25 positions)
  // Starter pinion shaft at (Y=-0.32, Z=+1.084) sits at exact 1.13u pitch-tangency to Flywheel (R=0.96 + Pinion R=0.17)!
  starterMotor: [1.62, -0.32, 1.084] as [number, number, number],
  acCompressor: [-2.35, -0.45, 1.42] as [number, number, number],
  alternator: [-2.42, 1.25, 1.48] as [number, number, number],
  pasReservoir: [-2.65, 2.65, 2.35] as [number, number, number],
  eduModule: [-4.45, 2.68, -1.65] as [number, number, number],
  ecuBox: [-3.85, 2.45, -2.45] as [number, number, number],
  fuseRelayBox: [5.15, 2.42, 1.45] as [number, number, number],
  relayBoxNo2Glow: [-4.35, 2.62, 1.25] as [number, number, number],
  washerTank: [-4.35, 2.45, 3.65] as [number, number, number],
  battery: [3.95, 1.82, 2.45] as [number, number, number],
  vacuumPump: [2.08, 3.38, -0.36] as [number, number, number],
  brakeBooster: [3.15, 2.85, -3.15] as [number, number, number],
  brakeFluidReservoir: [3.15, 3.45, -2.55] as [number, number, number],

  // Cooling System (Verified ad_cooling.png: +X Upper Water Outlet #5, -X Lower Thermostat #7/#8 & Water Pump!)
  radiator: [0.0, 1.45, 4.35] as [number, number, number],
  coolantTank: [-3.05, 2.82, 3.55] as [number, number, number],
  waterPump: [-2.32, 0.35, 0.72] as [number, number, number],
  thermostat: [-1.72, 0.78, 1.32] as [number, number, number],
  upperWaterOutlet: [1.68, 2.46, 0.86] as [number, number, number],
  heaterCore: [0.35, 2.55, -3.75] as [number, number, number],

  // Air Induction (+X Driver Side) -> VNT Turbo -> Intercooler -> Cold Pipe (-X) -> Vertical Diesel Throttle -> Box Plenum Manifold
  intakeSnorkel: [3.48, 2.48, 3.75] as [number, number, number],
  airbox: [3.55, 2.38, 0.95] as [number, number, number],
  mafSensor: [2.72, 2.52, -0.18] as [number, number, number],
  pcvBreatherPort: [1.82, 3.44, -0.48] as [number, number, number],
  turboDuctSeal: [1.28, 2.48, -1.78] as [number, number, number],
  turboCenter: [0.68, 2.48, -1.78] as [number, number, number],
  intercooler: [0.0, 0.25, 3.65] as [number, number, number],
  dieselThrottle: [-1.52, 2.34, 1.52] as [number, number, number],
  intakeManifold: [0.0, 2.80, 1.12] as [number, number, number],

  // Fuel System (+X Driver Side: True-Scale 60L Tank under Rear Seats Z=-22.8 -> Fuel Filter -> HP3+SCV -> Common Rail)
  fuelTank: [-1.45, -0.35, -22.8] as [number, number, number],
  fuelFilter: [2.55, 2.75, -1.75] as [number, number, number],
  hpPumpScv: [2.15, 3.22, 0.42] as [number, number, number],
  commonRail: [0.0, RAIL_Y, RAIL_Z] as [number, number, number],

  // Exhaust, Real Front-Mounted 25620-26090 Dual-Valve EGR, Internal +X Cylinder-Head Bore & Rear 5-Layer Cooler!
  exhaustManifold: [0.0, 2.68, -1.15] as [number, number, number],
  egrCooler: [-0.05, 1.82, -1.36] as [number, number, number],
  egrBypassPod: [0.88, 1.88, -1.36] as [number, number, number],
  egrHeadRearPort: [1.82, 2.76, -0.82] as [number, number, number],
  egrHeadFrontPort: [1.82, 2.86, 0.76] as [number, number, number],
  egrValve: [-1.12, 2.86, 1.48] as [number, number, number],
  fifthInjector: [1.52, 2.74, -1.04] as [number, number, number],
  dpnrCenter: [0.55, 0.45, -3.95] as [number, number, number],
  egtB1S1: [0.55, 0.85, -3.02] as [number, number, number],
  egtB1S2: [0.55, 0.85, -4.88] as [number, number, number],
  diffPressureSensor: [1.45, 3.55, -3.35] as [number, number, number],
  pipe1Tap: [0.55, 0.92, -3.22] as [number, number, number],
  pipe2Tap: [0.55, 0.92, -4.68] as [number, number, number],
  docCatalyst: [0.55, -0.85, -8.2] as [number, number, number],
  resonator: [0.55, -0.95, -16.8] as [number, number, number],
  rearMuffler: [2.45, -0.45, -32.4] as [number, number, number],
  tailpipeExit: [2.95, -0.58, -35.6] as [number, number, number],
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
    label: 'Ümumi',
    position: [15.5, 8.2, 10.5],
    target: [0.4, 0.8, -1.8],
  },
  {
    id: 'starter_startup',
    label: 'Starter',
    position: [5.6, 2.4, 6.2],
    target: [1.35, 0.65, 0.35],
  },
  {
    id: 'open_hood',
    label: 'Kapot',
    position: [0.0, 6.8, 10.2],
    target: [0.2, 2.1, 0.2],
  },
  {
    id: 'full_vehicle',
    label: 'Tam 1:1',
    position: [31.5, 11.8, 13.5],
    target: [0.0, 2.2, -14.8],
  },
  {
    id: 'underbody',
    label: 'Alt Şassi',
    position: [15.0, -9.5, -11.5],
    target: [0.0, -1.1, -13.5],
  },
  {
    id: 'road_slope',
    label: 'Yoxuş & Yük',
    position: [36.0, 5.2, -14.0],
    target: [0.0, 0.6, -14.05],
  },
  {
    id: 'suspension_front',
    label: 'Ön Asqı/Aks',
    position: [13.2, 2.2, 8.6],
    target: [2.4, -0.5, -0.55],
  },
  {
    id: 'steering_rack',
    label: 'Sükan & Reyka',
    position: [11.6, 3.8, -6.8],
    target: [2.2, -0.2, -2.2],
  },
  {
    id: 'rear_axle',
    label: 'Arxa IRS',
    position: [14.5, 4.2, -36.5],
    target: [0.0, -0.8, -27.55],
  },
  {
    id: 'gearbox_wheels',
    label: 'EA60 & Dif.',
    position: [13.5, 4.8, 9.8],
    target: [2.2, -0.4, -0.5],
  },
  {
    id: 'sensors_bay',
    label: 'Sensorlar',
    position: [-6.5, 6.4, 7.2],
    target: [0.2, 2.1, -0.2],
  },
  {
    id: 'cylinders',
    label: 'Porşen',
    position: [0.0, 2.0, 5.2],
    target: [0.0, 1.75, 0.0],
  },
  {
    id: 'dpnr_diff',
    label: 'DPNR',
    position: [5.2, 3.2, -6.5],
    target: [0.85, 1.55, -3.75],
  },
  {
    id: 'intake_egr',
    label: 'EGR',
    position: [-4.2, 4.6, 5.8],
    target: [-0.95, 2.65, 1.15],
  },
  {
    id: 'charging',
    label: 'Şarj',
    position: [0.4, 5.6, 9.2],
    target: [0.4, 1.65, 1.85],
  },
  {
    id: 'fuel_piezo',
    label: 'HP3/Piezo',
    position: [5.2, 5.4, 4.4],
    target: [0.85, 3.05, 0.1],
  },
  {
    id: 'cooling',
    label: 'Soyutma',
    position: [-5.8, 3.8, 9.5],
    target: [-1.0, 1.4, 3.0],
    advancedOnly: true,
  },
];
