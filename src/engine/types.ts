export interface FaultState {
  boostLeakRatio: number;              // 0..1
  scvSticking: number;                 // 0..1
  airInFuelLine: number;               // 0..1
  egrStuckOpen: number;                // 0..1
  egrPassageClogRatio: number;         // 0..1 (P0400 soot blockage while linear solenoid works)
  intakeManifoldSootMm: number;        // 0..8 mm (>3 mm restricts MAF per TSB EG-0041T / EG-0170T)
  vntVaneStuckPosition: number | null; // null or 0..1 (0=open underboost, 1=closed overboost)
  dpnrClogRatio: number;               // 0..1 (true DPNR soot + incombustible oil ash blockage)
  diffPressurePipe1Clog: number;       // 0..1 (TSB EG-0170T-0311-EN Pipe No.1 plug)
  diffPressureSensorOffsetKpa: number; // e.g. -0.83 kPa zero-point drift
  diffPressureHosesSwapped: boolean;   // inverted hose test
  railLeakRatio: number;               // 0..1 (P0093 internal injector return leak-off or PRD leak)
  fifthInjectorFault: number;          // 0..1 (clogged -> pushes Exhaust Fuel Addition FB > 1.4 -> P1386)
  fifthInjectorLeak: number;           // 0..1 (dripping/leaking 5th injector -> dense white vapor smoke, TSB EG-0096T-1011)
  vacuumLeakRatio: number;             // 0..1 (cracked rear VNT vacuum tank "бочонок" / E-VRV hose -> 0 kPa boost loss)
  headGasketCyl2Leak: number;          // 0..1 (classic 2AD-FHV Cyl #2 MLS gasket burn-through -> coolant bubbles & overheat)
  piezoUncodedOrDoubleWasher: number;  // 0..1 (uncoded 30-digit piezo IDs or double 3.0mm copper washer -> low-end torque loss)
  alternatorFailure: number;           // 0..1 (worn brushes <4.5 mm / slip ring / OAD slip -> stuck 12.1V)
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
  fifthInjectorLeak: 0,
  vacuumLeakRatio: 0,
  headGasketCyl2Leak: 0,
  piezoUncodedOrDoubleWasher: 0,
  alternatorFailure: 0,
  injectorFaults: [0, 0, 0, 0],
  compressionLoss: [0, 0, 0, 0],
};

/**
 * EA60 Twin-Output-Shaft 6-Speed Manual Transaxle gear selection:
 * -1 = Reverse (3.831 on Output Shaft #2, Final 3.238)
 *  0 = Neutral
 * 1..4 = Forward gears on Output Shaft #1 (Final 3.777)
 * 5..6 = Forward gears on Output Shaft #2 (Final 3.238)
 */
export type GearSelection = -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type IgnitionState = 'off' | 'ig_on' | 'glow_preheat' | 'cranking' | 'running' | 'stalled';
export type DrivePhysicsMode = 'realistic' | 'dyno_lock';

export interface EngineControls {
  driveMode: DrivePhysicsMode;      // 'realistic' = real gas/clutch/gear/stall physics; 'dyno_lock' = Freeze Frame RPM lock
  ignitionKey: 'off' | 'ig_on' | 'start'; // Key switch: OFF, IG-ON (KOEO), START (glow pre-heat -> crank starter)
  autoWarmupEnabled: boolean;       // True = engine dynamically warms up from cold/current temp & cools when off
  targetRpm: number;                // Used ONLY in dyno_lock / Freeze Frame mode (0 or 750..4400 RPM)
  throttle: number;                 // 0..1 Gas pedal position (drives RPM, torque & load naturally in realistic mode!)
  brakePedalPct: number;            // 0..1 Foot brake pedal (slows wheels & heats brake rotors!)
  roadGradePct: number;             // -8..+15 % road slope (uphill increases real engine load & heat!)
  engineTempC: number;              // Manual / initial coolant temperature target (15..98 °C)
  coldStartMode: boolean;
  dpnrRegenActive: boolean;
  soxSulfurRegenActive: boolean;    // Techstream Active Test: DPNR Rejuvenate (S) 650-700°C BaSO4 recovery
  electricalLoadOn: boolean;        // RM01N3E CHG_ONVEH: High beams + Blower HI + PTC (>=30 A load test)
  activeTestAltVoltageV: number | null; // Techstream Active Test: Control the Voltage of Alternator (12.5..14.8 V)
  selectedGear: GearSelection;      // EA60 6-speed gearbox gear (-1=R, 0=N, 1..6)
  clutchPedalPct: number;           // 0 = engaged (released), 1 = fully pressed (disengaged)
  tsbHosesDisconnected: boolean;    // TSB Test 1: Idle hose pulsation & zero check
  tsbPluggedHoseRegenTest: boolean; // TSB Step 9B: M8 bolt plugged-hose forced regen
  tsbMaf3000Test: boolean;          // TSB Test 3: 3,000 RPM no-load MAF carbon check (49-60 g/s)
  piezoLeakOffTestActive: boolean;  // 4-bottle return leak-off bench test ("обратка" mL/min, HUPmE1wa5x8 / AkIdl6mwhno)
  prdUnpluggedTest: boolean;        // Unplug Common Rail PRD electrical connector test (ydaXBdzBYcI)
  keyOnEngineOff: boolean;          // 0 RPM KOEO diagnostic mode
}

export const DEFAULT_ENGINE_CONTROLS: EngineControls = {
  driveMode: 'realistic',
  ignitionKey: 'ig_on',
  autoWarmupEnabled: true,
  targetRpm: 800,
  throttle: 0.0,
  brakePedalPct: 0.0,
  roadGradePct: 0,
  engineTempC: 24, // Starts cool (24°C) so you immediately see cold idle (1,000 RPM) warming up naturally to 88°C (800 RPM)!
  coldStartMode: false,
  dpnrRegenActive: false,
  soxSulfurRegenActive: false,
  electricalLoadOn: false,
  activeTestAltVoltageV: null,
  selectedGear: 0, // Neutral idle at ~800 RPM!
  clutchPedalPct: 0,
  tsbHosesDisconnected: false,
  tsbPluggedHoseRegenTest: false,
  tsbMaf3000Test: false,
  piezoLeakOffTestActive: false,
  prdUnpluggedTest: false,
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
  ignitionState: IgnitionState;
  crankingActive: boolean;
  calculatedLoadPct: number;        // True ECU Calculated Load (%) derived from torque/fuel demand
  engineTorqueNm: number;           // Live 2AD-FHV flywheel torque (0..400 Nm)
  clutchSlipPct: number;            // Live LuK SAC clutch slip (0..100%)
  stallReason: string | null;       // Clear Azerbaijani stall / start warning message
  stallShudder: number;             // 0..1 physical 3D engine-mount shudder intensity
  startupStageLabel: string;        // Step-by-step live Azerbaijani explanation of how the engine starts & runs
  starterBendixEngagement: number;  // 0 (retracted) .. 1 (meshed into flywheel ring-gear teeth!)
  starterCurrentA: number;          // ~185 A starter draw during cranking
  // Multi-Zone Live Thermal Physics (°C) for 3D Thermal Heatmap Visualization
  thermostatOpenPct: number;        // 0% (<81°C closed) .. 100% (>=89°C open to radiator)
  radiatorTempC: number;            // Stays cool (~22-30°C) until 82°C thermostat opens!
  oilTempC: number;                 // Sump & block oil temp (20..110°C)
  cylinderWallTempC: number;        // Piston/liner thermal state (20..290°C; ~560°C air compression peak)
  exhaustManifoldTempC: number;     // Exhaust manifold & VNT turbine scroll (20..680°C)
  intakePreIcTempC: number;         // Hot boosted air out of VNT compressor before intercooler (20..145°C)
  intakePostIcTempC: number;        // Cooled charge air after intercooler (20..44°C)
  glowPlugTipTempC: number;         // Ceramic glow plug tip (20..960°C)
  brakeRotorTempC: number;          // Disc brake rotor friction temperature (20..360°C)
  // Electrical & RLO Smart Charging (NCF288E p.1159/1173 & RM01N3E TI5/TIM_05)
  batteryVoltageV: number;
  rloTargetVoltageV: number;        // ECM RLO requested voltage (12.1..15.4 V)
  alternatorDutyPct: number;        // ALT B32-54 duty ratio (0..100%)
  batteryCurrentIbA: number;        // B31 Hall-IC IB current (-100..+100 A)
  smartChargingEcoMode: boolean;    // True when low voltage (12.2-12.8V) is intentional RLO eco mode, NOT fault!
  chargingFaultActive: boolean;
  piezoQuietIdleIdloActive: boolean;// NCF288E p.1196 IDLO (B32-62) -> EDU IJEN quiet idle mode (4.8V)
  // Thermal, Air, Fuel & Exhaust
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
  vntVacuumKpa: number;             // E-VRV vacuum actuator pressure (42.2 kPa idle per RM01N3E)
  dpfDiffPressureKpa: number;
  dpfDiffSensorVoltV: number;       // NCF288E Vp = 0.75 + 0.039 * dP
  dpfUpstreamKpa: number;
  dpfDownstreamKpa: number;
  exhaustTempB1S1C: number;
  exhaustTempB1S2C: number;
  afLambdaB1S1: number;
  exhaustFuelAdditionFb: number;    // < 1.4 = TSB OK
  fifthInjectorDosing: boolean;
  noxRichSpikeActive: boolean;      // Periodic 1-2 min FIV rich spike for Ba(NO3)2 -> N2 reduction
  dpfPmBlockStatus: 'Normal' | 'Block' | 'Regenerating' | 'SOx Recovery' | 'TSB Step 9B OK';
  dpfRegenAborted: boolean;
  pipe1PulsationStrength: number;   // 0..1 for TSB Test 1
  pipe2PulsationStrength: number;   // 0..1 for TSB Test 1
  glowPlugPowerPct: number;         // 0..100% ceramic glow plug heating (0.95 Ohm @ 20°C)
  tsbMaf3000Status: 'off' | 'stabilizing' | 'pass' | 'fail';
  // EA60 Twin-Output-Shaft 6-Speed Transaxle & Front Wheels
  selectedGear: GearSelection;
  gearLabel: string;                // 'R' | 'N' | '1'..'6'
  activeOutputShaft: 0 | 1 | 2;     // 1 = Shaft No.1 (1-4, final 3.777), 2 = Shaft No.2 (5-6-R, final 3.238)
  gearOverallRatio: number;         // Total crank-to-wheel reduction ratio
  wheelRpm: number;                 // Signed wheel RPM (+ forward, - reverse)
  vehicleSpeedKmh: number;          // Absolute vehicle road speed (km/h, 205/55 R16)
  cylinderCombustionQuality: [number, number, number, number]; // 0..1
  // Real Mechanic Diagnostic Telemetry (562-video research additions)
  injectorLeakOffMlMin: [number, number, number, number];      // 4-bottle return flow (16-22 mL/min healthy, >55 failed!)
  coolantPressureBar: number;                                  // 0.85-1.05 bar normal; >1.45 bar = Cyl #2 head gasket gas!
  tailpipeSmokeType: 'none' | 'white_diesel' | 'black_soot';   // White vapor (5th inj leak) vs black soot (boost/EGR)
  tailpipeSmokeIntensity: number;                              // 0..1
  prdLeakMlMin: number;                                        // Rail PRD return leak-off (ydaXBdzBYcI test)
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
