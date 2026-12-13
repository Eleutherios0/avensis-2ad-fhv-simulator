export interface FaultState {
  boostLeakRatio: number;              // 0..1
  scvSticking: number;                 // 0..1
  airInFuelLine: number;               // 0..1
  egrStuckOpen: number;                // 0..1
  egrPassageClogRatio: number;         // 0..1 (P0400 soot blockage while motor works)
  intakeManifoldSootMm: number;        // 0..8 mm (>3 mm restricts MAF per TSB)
  vntVaneStuckPosition: number | null; // null or 0..1 (0=open underboost, 1=closed overboost)
  dpnrClogRatio: number;               // 0..1 (true DPNR core blockage)
  diffPressurePipe1Clog: number;       // 0..1 (TSB EG-0170T-0311-EN Pipe No.1 plug)
  diffPressureSensorOffsetKpa: number; // e.g. -0.83 kPa zero-point drift
  diffPressureHosesSwapped: boolean;   // inverted hose test
  railLeakRatio: number;               // 0..1
  fifthInjectorFault: number;          // 0..1 (pushes Exhaust Fuel Addition FB > 1.4)
  alternatorFailure: number;           // 0..1 (drops running voltage toward 12.1V)
  injectorFaults: [number, number, number, number];
  compressionLoss: [number, number, number, number];
}

export const DEFAULT_FAULT_STATE: FaultState = {
  boostLeakRatio: 0,
  scvSticking: 0,
  airInFuelLine: 0,
  egrStuckOpen: 0,
  egrPassageClogRatio: 0,
  intakeManifoldSootMm: 0.4,
  vntVaneStuckPosition: null,
  dpnrClogRatio: 0.08,
  diffPressurePipe1Clog: 0,
  diffPressureSensorOffsetKpa: 0,
  diffPressureHosesSwapped: false,
  railLeakRatio: 0,
  fifthInjectorFault: 0,
  alternatorFailure: 0,
  injectorFaults: [0, 0, 0, 0],
  compressionLoss: [0, 0, 0, 0],
};

export interface EngineControls {
  targetRpm: number;                // 0 (KOEO) or 750..4200 RPM
  throttle: number;                 // 0..1 (load / accelerator)
  engineTempC: number;              // 10..95 °C
  coldStartMode: boolean;
  dpnrRegenActive: boolean;
  tsbHosesDisconnected: boolean;    // TSB Test 1: Idle hose pulsation & zero check
  tsbPluggedHoseRegenTest: boolean; // TSB Step 9B: M8 bolt plugged-hose forced regen
  tsbMaf3000Test: boolean;          // TSB Test 3: 3,000 RPM no-load MAF carbon check (49-60 g/s)
  keyOnEngineOff: boolean;          // 0 RPM KOEO diagnostic mode
}

export const DEFAULT_ENGINE_CONTROLS: EngineControls = {
  targetRpm: 820,
  throttle: 0.12,
  engineTempC: 89,
  coldStartMode: false,
  dpnrRegenActive: false,
  tsbHosesDisconnected: false,
  tsbPluggedHoseRegenTest: false,
  tsbMaf3000Test: false,
  keyOnEngineOff: false,
};

export type DtcSeverity = 'critical' | 'warning' | 'info';

export interface ActiveDtc {
  code: string;
  title: string;
  severity: DtcSeverity;
  system: string;
  note?: string;
}

export type StrokePhase = 'INTAKE' | 'COMPRESSION' | 'POWER' | 'EXHAUST';

export interface CylinderKinematics {
  cylinderIndex: number;       // 0..3 (Cyl 1..4)
  cycleAngleDeg: number;       // 0..720 deg (0 = TDC Combustion)
  crankPinAngleRad: number;    // radians
  pistonY: number;             // meters (exact slider-crank y from crank centerline)
  pistonNormalized: number;    // 0 (BDC) .. 1 (TDC)
  rodAngleRad: number;         // connecting rod swing angle
  intakeValveLiftMm: number;   // 0..9.2 mm
  exhaustValveLiftMm: number;  // 0..9.2 mm
  intakeCamLobeRad: number;    // exact cam lobe angle so lobe nose points down at peak lift
  exhaustCamLobeRad: number;   // exact cam lobe angle so lobe nose points down at peak lift
  stroke: StrokePhase;
  injectionActive: boolean;
  pilotInjectionActive: boolean;
  postInjectionActive: boolean;
  combustionIntensity: number; // 0..1
  compressionGlow: number;     // 0..1
}

export interface TelemetryFrame {
  timestampSec: number;
  crankAngleDeg: number;
  rpm: number;
  stalled: boolean;
  batteryVoltageV: number;
  chargingFaultActive: boolean;
  coolantTempC: number;
  mafGs: number;
  mapKpa: number;
  targetRailPressureMpa: number;
  actualRailPressureMpa: number;
  targetScvCurrentMa: number;
  injectorCorrections: [number, number, number, number];
  targetEgrPct: number;
  actualEgrFlowPct: number;
  egrLiftSensorVoltPct: number;
  egrCloseLrnValV: number;
  actualThrottlePct: number;        // 0% = wide open, 89% = heavily closed (Toyota Techstream convention)
  vntVanePct: number;
  dpfDiffPressureKpa: number;
  dpfUpstreamKpa: number;
  dpfDownstreamKpa: number;
  exhaustTempB1S1C: number;
  exhaustTempB1S2C: number;
  afLambdaB1S1: number;
  exhaustFuelAdditionFb: number;    // < 1.4 = TSB OK
  fifthInjectorDosing: boolean;
  dpfPmBlockStatus: 'Normal' | 'Block' | 'Regenerating' | 'TSB Step 9B OK';
  dpfRegenAborted: boolean;
  pipe1PulsationStrength: number;   // 0..1 for TSB Test 1
  pipe2PulsationStrength: number;   // 0..1 for TSB Test 1
  glowPlugPowerPct: number;         // 0..100% ceramic glow plug heating (cold start / warm-up)
  tsbMaf3000Status: 'off' | 'stabilizing' | 'pass' | 'fail';
  cylinderCombustionQuality: [number, number, number, number]; // 0..1
  activeDtcs: ActiveDtc[];
  statusLevel: 'healthy' | 'fault' | 'charging_alert' | 'stalled';
  statusLabel: string;
}

export interface DiagnosticScenarioJSON {
  schemaVersion: '1.0';
  id?: string;
  title: string;
  description: string;
  vehicleContext?: string;
  controls?: Partial<EngineControls>;
  faults: Partial<FaultState>;
  expectedDtcs?: string[];
  verifiedHealthySystems?: string[];
  notes?: string[];
}

export interface TechstreamSample {
  sampleIndex: number;
  sampleTimeSec: number;
  engineSpeedRpm?: number;
  coolantTempC?: number;
  batteryVoltageV?: number;
  mafGs?: number;
  mapKpa?: number;
  fuelPressMpa?: number;
  targetEgrPct?: number;
  egrLiftSensorVoltPct?: number;
  egrCloseLrnValV?: number;
  actualThrottlePct?: number;
  vntCommandPct?: number;
  dpfDiffPressureKpa?: number;
  exhaustTempB1S1C?: number;
  exhaustTempB1S2C?: number;
  exhaustFuelAdditionFb?: number;
  dpfStatusText?: string;
  injectorFeedback?: [number, number, number, number];
  raw: Record<string, string>;
}

export interface TechstreamLog {
  fileName: string;
  dtcs: Array<{ code: string; description: string; status?: string }>;
  monitors: Array<{ name: string; status: string }>;
  freezeFrames: Array<{ label: string; sample: TechstreamSample }>;
  snapshotSamples: TechstreamSample[];
}
